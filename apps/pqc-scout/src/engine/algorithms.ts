import type { Algorithm, Asset, Risk, RiskCounts, Usage } from './types'

export function countRisks(assets: readonly Pick<Asset, 'risk'>[]): RiskCounts {
  const result: RiskCounts = {
    'quantum-vulnerable': 0, legacy: 0, 'quantum-strength-review': 0,
    'post-quantum': 0, informational: 0, 'manual-review': 0,
  }
  for (const asset of assets) result[asset.risk]++
  return result
}

const signature = ['RSA', 'ECDSA', 'DSA', 'EdDSA', 'KCDSA', 'EC-KCDSA'] as const
const agreement = ['ECC', 'ECDH', 'DH'] as const
const pqcSign = ['ML-DSA', 'SLH-DSA', 'HAETAE', 'AIMer'] as const
const pqcKem = ['ML-KEM', 'SMAUG-T', 'NTRU+'] as const
const legacy = new Set<Algorithm>(['MD5', 'SHA-1', '3DES', 'DES', 'RC4'])
const publicKey = new Set<Algorithm>([...signature, ...agreement])
const pqc = new Set<Algorithm>([...pqcSign, ...pqcKem])
const signers = new Set<Algorithm>([...signature, ...pqcSign])
const exchange = new Set<Algorithm>([...agreement, ...pqcKem])

export function algorithmRisk(algorithm: Algorithm): Risk {
  if (publicKey.has(algorithm)) return 'quantum-vulnerable'
  if (legacy.has(algorithm)) return 'legacy'
  if (algorithm === 'AES-128') return 'quantum-strength-review'
  if (pqc.has(algorithm)) return 'post-quantum'
  return 'informational'
}

export function expectsKeySize(algorithm: Algorithm): boolean {
  return publicKey.has(algorithm) || ['AES', 'ARIA', 'LEA', 'RC4'].includes(algorithm)
}

export function defaultUsage(algorithm: Algorithm): Usage {
  if (signers.has(algorithm)) return 'signature'
  if (exchange.has(algorithm)) return 'key-exchange'
  if (algorithm.startsWith('SHA-') || algorithm === 'MD5') return 'hash'
  return 'symmetric'
}

export interface AlgorithmInfo {
  algorithm: Algorithm
  keyBits?: number
  curve?: string
  parameterSet?: string
}

const curves: Record<string, [string, number]> = {
  P192: ['P-192', 192], SECP192R1: ['P-192', 192], PRIME192V1: ['P-192', 192],
  P224: ['P-224', 224], SECP224R1: ['P-224', 224],
  P256: ['P-256', 256], PRIME256V1: ['P-256', 256], SECP256R1: ['P-256', 256],
  SECP256K1: ['secp256k1', 256], P384: ['P-384', 384], SECP384R1: ['P-384', 384],
  P521: ['P-521', 521], SECP521R1: ['P-521', 521],
  X25519: ['X25519', 255], CURVE25519: ['X25519', 255], X448: ['X448', 448],
  ED25519: ['Ed25519', 255], ED448: ['Ed448', 448],
}

export function curveInfo(value: string): AlgorithmInfo | undefined {
  const key = value.split('/').at(-1)!.toUpperCase().replace(/[-_ ]/g, '')
  const pair = curves[key]
  if (!pair) return
  const [curve, keyBits] = pair
  return { algorithm: curve.startsWith('Ed') ? 'EdDSA' : curve.startsWith('X') ? 'ECDH' : 'ECC', curve, keyBits }
}

const simpleNames: Record<string, Algorithm> = {
  RSA: 'RSA', RSASSA: 'RSA', RSASSAPSS: 'RSA', RSASSAPKCS1: 'RSA', RSASSAPKCS1V15: 'RSA',
  RSAESOAEP: 'RSA', RSAESPKCS1: 'RSA', RSAENCRYPTION: 'RSA', RSAPSS: 'RSA', RSAOAEP: 'RSA',
  DSA: 'DSA', DH: 'DH', DHE: 'DH', FFDH: 'DH', DIFFIEHELLMAN: 'DH',
  EC: 'ECC', ECC: 'ECC', ECPUBLICKEY: 'ECC', ECDSA: 'ECDSA', ECDH: 'ECDH', ECDHE: 'ECDH', EDDSA: 'EdDSA',
  KCDSA: 'KCDSA', ECKCDSA: 'EC-KCDSA', MD5: 'MD5', SHA1: 'SHA-1',
  SHA224: 'SHA-224', SHA256: 'SHA-256', SHA384: 'SHA-384', SHA512: 'SHA-512',
  DES: 'DES', DESEDE: '3DES', TRIPLEDES: '3DES', '3DES': '3DES', DESEDE3: '3DES',
  RC4: 'RC4', ARC4: 'RC4', ARCFOUR: 'RC4', AES: 'AES', ARIA: 'ARIA', SEED: 'SEED', LEA: 'LEA',
  MLKEM: 'ML-KEM', MLDSA: 'ML-DSA', SLHDSA: 'SLH-DSA',
  HAETAE: 'HAETAE', AIMER: 'AIMer', SMAUGT: 'SMAUG-T', 'NTRU+': 'NTRU+', NTRUPLUS: 'NTRU+',
}

/** Parse an algorithm identifier, not arbitrary text. Callers establish cryptographic context. */
export function parseAlgorithm(value: string): AlgorithmInfo | undefined {
  if (value.length > 256) return
  const trimmed = value.trim()
  const curve = curveInfo(trimmed)
  if (curve) return curve
  const key = trimmed.split('/', 1)[0].toUpperCase().replace(/[\s_.()-]/g, '')
    .replace(/(?:CBC|GCM|CCM|CTR|ECB|CFB|OFB)(?:NOPADDING|PKCS[57]PADDING)?$/, '')
  const direct = simpleNames[key]
  if (direct) return { algorithm: direct }
  const composite = /^(?:SHA(?:1|224|256|384|512)|MD5)WITH(RSA|ECDSA|DSA|KCDSA|ECKCDSA)(?:ENCRYPTION|ANDMGF1|PSS)?$/.exec(key)
    ?? /^(RSA|ECDSA|DSA|KCDSA|ECKCDSA)(?:WITH)?(?:SHA(?:1|224|256|384|512)|MD5)$/.exec(key)
  if (composite) return { algorithm: simpleNames[composite[1]] }
  if (/^(?:RS|PS)(?:256|384|512)$/.test(key)) return { algorithm: 'RSA' }
  const jose = /^ES(256|384|512)$/.exec(key)
  if (jose) return { ...curveInfo(jose[1] === '512' ? 'P521' : 'P' + jose[1]), algorithm: 'ECDSA' }
  const ec = /^(ECDSA|ECDH|ECC|EC|ECKCDSA)(P?\d{3}|SECP\d{3}[KR]1|PRIME256V1)$/.exec(key)
  if (ec) {
    const named = curveInfo(ec[2]) ?? curveInfo('P' + ec[2])
    if (named) return { ...named, algorithm: simpleNames[ec[1]] }
  }
  const sized = /^(RSA|DSA|DH|FFDH|AES|ARIA|LEA|SEED|RC4)([1-9]\d{1,5})(?:BITS?)?$/.exec(key)
  if (sized) {
    const keyBits = Number(sized[2])
    const algorithm = simpleNames[sized[1]]
    if (algorithm === 'AES' && [128, 192, 256].includes(keyBits)) {
      return { algorithm: ('AES-' + keyBits) as Algorithm, keyBits }
    }
    return { algorithm, keyBits }
  }
  const pq = /^(MLKEM)(512|768|1024)$/.exec(key)
    ?? /^(MLDSA)(44|65|87)$/.exec(key)
    ?? /^(AIMER|SMAUGT|HAETAE|NTRU\+|NTRUPLUS)([1-9]\d{0,3}[A-Z]?)$/.exec(key)
  if (pq) return { algorithm: simpleNames[pq[1]], parameterSet: pq[2] }
  const slh = /^SLHDSA(SHA2|SHAKE)(128|192|256)(S|F)$/.exec(key)
  if (slh) return { algorithm: 'SLH-DSA', parameterSet: slh[1] + '-' + slh[2] + slh[3].toLowerCase() }
}

export function algorithmName(info: AlgorithmInfo): string {
  const { algorithm, keyBits, parameterSet, curve } = info
  if (parameterSet) return algorithm + '-' + parameterSet
  if (curve) return algorithm + ' ' + curve
  if (keyBits && !algorithm.endsWith('-' + keyBits)) return algorithm + '-' + keyBits
  return algorithm
}

export function algorithmAsset(info: AlgorithmInfo, usage = defaultUsage(info.algorithm)): Asset {
  return { ...info, name: algorithmName(info), assetType: 'algorithm', usage, status: 'detected', risk: algorithmRisk(info.algorithm) }
}

/** Only known markers are retained. Never use a library name to infer an algorithm. */
export function nativeMarker(value: string): string | undefined {
  if (/magiccrypto/i.test(value)) return 'MagicCrypto'
  if (/inisafe/i.test(value)) return 'INISAFE'
  if (/^(?:system\.)?loadLibrary$/i.test(value)) return 'System.loadLibrary'
  if (/(?:\bjni\b|jniwrapper|native[-_ ]?(?:library|wrapper)|system\.load\b|dlopen|ctypes\.cdll)/i.test(value)) return 'JNI / native'
}

export function nativeAsset(name: string): Asset {
  return { name, algorithm: null, assetType: 'native-wrapper', usage: 'native-wrapper', risk: 'manual-review', status: 'manual-review-required' }
}

export const publicOids: Record<string, string> = {
  '1.2.840.113549.1.1.1': 'RSA', '1.2.840.113549.1.1.10': 'RSA-PSS',
  '1.2.840.10045.2.1': 'ECC', '1.2.840.10040.4.1': 'DSA',
  '1.2.840.113549.1.3.1': 'DH', '1.2.840.10046.2.1': 'DH',
  '1.3.101.110': 'X25519', '1.3.101.111': 'X448', '1.3.101.112': 'Ed25519', '1.3.101.113': 'Ed448',
  '2.16.840.1.101.3.4.4.1': 'ML-KEM-512', '2.16.840.1.101.3.4.4.2': 'ML-KEM-768',
  '2.16.840.1.101.3.4.4.3': 'ML-KEM-1024',
}

export const signatureOids: Record<string, string> = {
  '1.2.840.113549.1.1.4': 'MD5withRSA', '1.2.840.113549.1.1.5': 'SHA1withRSA',
  '1.2.840.113549.1.1.10': 'RSASSA-PSS', '1.2.840.113549.1.1.11': 'SHA256withRSA',
  '1.2.840.113549.1.1.12': 'SHA384withRSA', '1.2.840.113549.1.1.13': 'SHA512withRSA',
  '1.2.840.113549.1.1.14': 'SHA224withRSA', '1.2.840.10045.4.1': 'SHA1withECDSA',
  '1.2.840.10045.4.3.1': 'SHA224withECDSA', '1.2.840.10045.4.3.2': 'SHA256withECDSA',
  '1.2.840.10045.4.3.3': 'SHA384withECDSA', '1.2.840.10045.4.3.4': 'SHA512withECDSA',
  '1.2.840.10040.4.3': 'SHA1withDSA', '2.16.840.1.101.3.4.3.2': 'SHA256withDSA',
  '1.3.101.112': 'Ed25519', '1.3.101.113': 'Ed448',
  '2.16.840.1.101.3.4.3.17': 'ML-DSA-44', '2.16.840.1.101.3.4.3.18': 'ML-DSA-65',
  '2.16.840.1.101.3.4.3.19': 'ML-DSA-87',
}

export function certificateRisk(key?: Algorithm, signatureName?: string): Risk {
  if (/^(?:SHA-?1|MD5)with/i.test(signatureName ?? '')) return 'legacy'
  const signer = signatureName ? parseAlgorithm(signatureName)?.algorithm : undefined
  if ((key && publicKey.has(key)) || (signer && publicKey.has(signer))) return 'quantum-vulnerable'
  if (key && signer && pqc.has(key) && pqc.has(signer)) return 'post-quantum'
  return 'manual-review'
}
