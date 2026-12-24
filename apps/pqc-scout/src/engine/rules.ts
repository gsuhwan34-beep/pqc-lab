import { algorithmAsset, curveInfo, defaultUsage, nativeAsset, nativeMarker, parseAlgorithm } from './algorithms'
import type { AlgorithmInfo } from './algorithms'
import type { Asset, Confidence, Usage } from './types'
import type { Token } from './lexer'

export type Emit = (asset: Asset, line: number, signal: string, confidence: Confidence) => void

const knownFactories = /^(?:KeyPairGenerator|KeyGenerator|SecretKeyFactory|KeyFactory|Cipher|Signature|MessageDigest|Mac|KeyAgreement|AlgorithmParameters|AlgorithmParameterGenerator)$/i
const cryptoCalls = /^(?:createHash|createHmac|createSign|createVerify|createCipher(?:iv)?|createDecipher(?:iv)?|createECDH|generateKeyPair(?:Sync)?|generateKey|generate_keypair|SecretKeySpec|ECGenParameterSpec|KeyEncapsulation|Signature|Cipher|MessageDigest|digest|sign|verify|encrypt|decrypt|deriveKey|deriveBits|importKey|exportKey|wrapKey|unwrapKey|getCipher|getHash|setAlgorithm|setCipher|setSignatureAlgorithm|setHashAlgorithm|setPasswordAlgorithm|setCurve|setNamedCurve|hash|newKey|newSignature|newKEM|KEM|EVP_get_cipherbyname|EVP_get_digestbyname|OQS_SIG_new|OQS_KEM_new|select_algorithm|load_algorithm|use_algorithm|register_algorithm)$/i
const algorithmField = /^(?:alg|algo|algorithm|algorithms|signatureAlgorithm|passwordAlgorithm|hashAlgorithm|cipherAlgorithm|keyAlgorithm|encryptionAlgorithm|keyType|keyExchange|cipher|cipherSuite|hash|digest|signature|kem|curve|namedCurve|named_curve|crypto_algorithm|signing_algorithm|hash_algorithm|signature_algorithm|kem_algorithm|cryptoAlgorithm|key_algorithm)$/i
const keyField = /^(?:modulusLength|modulus_length|key_?size|key_?bits|key_?length|primeLength|bits|length)$/i

function callName(tokens: Token[], open: number): string | undefined {
  const callee = tokens[open - 1]
  if (callee?.kind !== 'word') return
  if (callee.value === 'getInstance' && tokens[open - 2]?.value === '.' && knownFactories.test(tokens[open - 3]?.value)) {
    return tokens[open - 3].value + '.getInstance'
  }
  if (cryptoCalls.test(callee.value)) return callee.value
}

function assignment(tokens: Token[], i: number): string | undefined {
  const operator = tokens[i - 1]?.value
  if (operator === '=' || operator === ':') return tokens[i - 2]?.value
  return undefined
}

function readBits(token?: Token): number | undefined {
  if (token?.kind !== 'word' || !/^[1-9][0-9_]{1,6}$/.test(token.value)) return
  const value = Number(token.value.replaceAll('_', ''))
  if (value >= 32 && value <= 1_000_000) return value
}

/** Bind a Java initialize call to the generator assigned in the same block. */
function javaInitialization(tokens: Token[], open: number): number | undefined {
  const variable = tokens[open - 5]
  if (tokens[open - 4]?.value !== '=' || variable?.kind !== 'word' || tokens[open].end < 0) return
  const start = tokens[open].end + 1
  for (let j = start; j < Math.min(tokens.length, start + 180); j++) {
    if (tokens[j].value === '{' || tokens[j].value === '}') return
    if (tokens[j].value !== variable.value) continue
    if (tokens[j + 1]?.value === '=') return
    if (tokens[j + 1]?.value === '.' && /^(?:initialize|init)$/.test(tokens[j + 2]?.value)
      && tokens[j + 3]?.value === '(') return j + 3
  }
}

function bindCurve(info: AlgorithmInfo, token: Token | undefined): AlgorithmInfo | undefined {
  if (!token || !['ECC', 'ECDH', 'ECDSA'].includes(info.algorithm)) return
  const named = curveInfo(token.value)
  if (!named) return
  token.boundCurve = true
  return { ...info, keyBits: named.keyBits, curve: named.curve }
}

function withOptions(info: AlgorithmInfo, tokens: Token[], open: number, call: string): AlgorithmInfo {
  if (open < 0 || info.parameterSet || info.curve || info.keyBits) return info
  let keyBits: number | undefined
  if (/^(?:KeyPairGenerator|KeyGenerator|AlgorithmParameterGenerator)\.getInstance$/i.test(call)) {
    const init = javaInitialization(tokens, open)
    if (init !== undefined) {
      keyBits = readBits(tokens[init + 1])
      if (tokens[init + 2]?.value === 'ECGenParameterSpec') {
        const named = bindCurve(info, tokens[init + 4])
        if (named) return named
      }
    }
  }
  if (/^(?:generate|generate_private_key|generate_parameters|generateKeyPair(?:Sync)?|generateKey|RSA_generate_key(?:_ex)?|new_key)$/i.test(call)) {
    const stop = Math.min(tokens[open].end, open + 100)
    for (let j = open + 1; j < stop; j++) {
      if (call === 'generate_private_key' && tokens[j + 1]?.value === '(') {
        const named = bindCurve(info, tokens[j])
        if (named) return named
      }
      const field = assignment(tokens, j)
      if (!field) continue
      if (keyField.test(field)) keyBits = readBits(tokens[j]) ?? keyBits
      if (/^(?:curve|namedCurve|named_curve)$/i.test(field)) {
        const named = bindCurve(info, tokens[j])
        if (named) return named
      }
    }
    if (!keyBits && /^(?:generate|new_key|RSA_generate_key(?:_ex)?)$/i.test(call)) {
      keyBits = readBits(tokens[open + (call === 'RSA_generate_key_ex' ? 3 : 1)])
    }
  }
  if (keyBits && ['RSA', 'DSA', 'DH', 'AES', 'ARIA', 'LEA', 'SEED', 'RC4'].includes(info.algorithm)) {
    return parseAlgorithm(info.algorithm + '-' + keyBits) ?? info
  }
  return info
}

function usageInContext(info: AlgorithmInfo, call: string, value: string): Usage {
  if (call === 'import') return 'config'
  if (info.algorithm === 'RSA') {
    if (/cipher|encrypt|decrypt|wrapkey|oaep|exchange/i.test(call + ' ' + value)) return 'key-exchange'
    if (/^(?:KeyPairGenerator|generate|KeyFactory|rsa_generate)/i.test(call)) return 'config'
  }
  if (info.algorithm === 'ECC') {
    if (/signature|sign|verify/i.test(call)) return 'signature'
    if (!/ecdh|agreement|exchange/i.test(call)) return 'config'
  }
  return defaultUsage(info.algorithm)
}

function explicitWord(tokens: Token[], i: number): { info: AlgorithmInfo, call: string, open: number } | undefined {
  const value = tokens[i].value
  const after = tokens[i + 1]?.value
  const method = tokens[i + 2]?.value
  if (after === '.' && /^(?:generate_private_key|generate_parameters|generate|new|new_key|import_key|generate_key|public_key|sign|verify|encrypt|decrypt|construct|from_private_bytes|from_public_bytes)$/.test(method)
    && tokens[i + 3]?.value === '(') {
    const info = parseAlgorithm(value)
    if (info) return { info, open: i + 3, call: method }
  }
  if (after !== '(') return
  const cName = /^(?:EVP_)?(RSA|ECDSA|ECDH|DSA|DH|AES|SEED|LEA|ARIA|DES|RC4|SHA1|MD5|ML_DSA|ML_KEM|HAETAE|AIMer|NTRUplus|SMAUG_T)_(?:generate_key(?:_ex)?|new|sign|verify|encrypt|decrypt|keypair|encaps|decaps|init|set_encrypt_key|set_decrypt_key|compute_key|[0-9]{3}_(?:cbc|gcm|ctr|ecb))$/i.exec(value)
  if (cName) {
    const info = parseAlgorithm(value.replace(/^EVP_/i, '')) ?? parseAlgorithm(cName[1])
    if (info) return { info, call: value, open: i + 1 }
  }
  const info = parseAlgorithm(value.replace(/^EVP_/i, ''))
  if (!info) return
  // Avoid ordinary random.seed(), UI helpers, and function declarations.
  if (/^(?:function|def|class|void|fun)$/.test(tokens[i - 1]?.value)) return
  if (/^(?:seed|aria|lea|ec|dh|des)$/i.test(value) && value !== value.toUpperCase()
    && !/^(?:algorithms|ciphers|crypto|cipher)$/i.test(tokens[i - 2]?.value)) return
  return { info, call: 'API', open: i + 1 }
}

/** A declaration, API argument, named algorithm setting or concrete method is required. */
export function detectCode(tokens: Token[], i: number, emit: Emit): boolean {
  const token = tokens[i]
  if (token.boundCurve) return true
  const value = token.value
  const direct = token.kind === 'word' ? explicitWord(tokens, i) : undefined
  let info = direct?.info ?? parseAlgorithm(value)
  if (!info) return false
  const field = assignment(tokens, i)
  const open = direct?.open ?? token.parent
  const call = direct?.call ?? callName(tokens, open)
  const firstArgument = i === open + 1
  const byCall = call && (firstArgument || /^(?:SecretKeySpec|importKey|deriveKey|unwrapKey|wrapKey)$/i.test(call))
  const webCrypto = field === 'name' && !!call
  const xmlProperty = field === 'value' && tokens[i - 4]?.value === '=' && tokens[i - 5]?.value === 'name'
    && algorithmField.test(tokens[i - 3]?.value)
  const setting = field && (algorithmField.test(field) || webCrypto || xmlProperty)
  const imported = token.kind === 'word' && tokens[i - 1]?.value === 'import' &&
    tokens.slice(Math.max(0, i - 12), i).some(t => /^(?:Crypto|Cryptodome|cryptography|oqs|asymmetric|kpqc)$/i.test(t.value))
  if (!direct && !byCall && !setting && !imported) return false
  if (token.kind === 'word' && !direct && /^(?:seed|aria|lea|ec|dh|des)$/i.test(value) && value !== value.toUpperCase()) return false
  if (call === 'generateKey' && info.curve && field === 'namedCurve') {
    const stop = Math.min(tokens[open].end, open + 100)
    for (let j = i + 1; j < stop; j++) {
      if (assignment(tokens, j) === 'name' && /^(?:EC|ECDSA|ECDH)$/i.test(tokens[j].value)) return true
    }
  }
  info = withOptions(info, tokens, open, call ?? '')
  const signal = imported ? 'import' : call ?? (xmlProperty ? 'XML property' : field ?? 'config')
  const usage = usageInContext(info, signal, value)
  emit(algorithmAsset(info, usage), token.line, signal, imported ? 'low' : direct || byCall || webCrypto ? 'high' : 'medium')
  if (/^(?:sha-?1|md5)with/i.test(value)) {
    emit(algorithmAsset({ algorithm: /^md5/i.test(value) ? 'MD5' : 'SHA-1' }), token.line, signal, 'high')
  }
  return true
}

/** Returns the last consumed token index when the statement is an opaque native call. */
export function detectNative(tokens: Token[], i: number, emit: Emit, aliases: Map<string, string>): number | undefined {
  const token = tokens[i]
  const value = token.value
  const next = tokens[i + 1]?.value
  const loader = token.kind === 'word' && next === '(' && (
    (/^(?:loadLibrary|load)$/.test(value) && tokens[i - 1]?.value === '.' && /^(?:System|Runtime|\))$/.test(tokens[i - 2]?.value))
    || /^(?:dlopen|CDLL|LoadLibrary|LoadLibraryA|LoadLibraryW)$/.test(value))
  if (loader) {
    const marker = nativeMarker(tokens[i + 2]?.value ?? '') ?? (value === 'loadLibrary' ? 'System.loadLibrary' : 'JNI / native')
    emit(nativeAsset(marker), token.line, value === 'loadLibrary' ? 'System.loadLibrary' : 'native loader', 'high')
    const end = tokens[i + 1].end
    return end >= 0 ? end : i + 1
  }
  if (next === '=') aliases.delete(value)
  const marker = nativeMarker(value) ?? (next === '.' ? aliases.get(value) : undefined)
  if (!marker || (token.kind === 'string' && !/^(?:class|library|provider|module|driver)$/i.test(assignment(tokens, i) ?? ''))) return
  if (token.kind === 'word' && /^(?:loadLibrary|load)$/i.test(value)) return
  if (tokens[i - 1]?.value === 'new' && tokens[i - 2]?.value === '=' && tokens[i - 3]?.kind === 'word') {
    aliases.set(tokens[i - 3].value, marker)
  }
  emit(nativeAsset(marker), token.line, 'native module', 'medium')
  let end = i
  while (end < tokens.length - 1) {
    if (tokens[end + 1].value === '(' && tokens[end + 1].end >= 0) end = tokens[end + 1].end
    else if (tokens[end + 1].value === '.' && tokens[end + 2]?.kind === 'word') end += 2
    else break
  }
  return end
}
