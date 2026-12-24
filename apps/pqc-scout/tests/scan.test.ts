import { describe, expect, it } from 'vitest'
import { scanFiles } from '../src/engine/scan'
import { API_CERTIFICATE } from '../src/engine/sample-certificate'

const scan = (content: string) => scanFiles([{ path: 'src/app', content }])

describe('lexing and exclusion accounting', () => {
  it('blocks the three traps independently and records the source coordinates', () => {
    const result = scan('<button aria-label="저장">OK</button>\nseed = 42\nrsa_docs = true')
    expect(result.findings).toEqual([])
    expect(result.excludedFalsePositives).toBe(3)
    expect(result.exclusions.map(e => [e.reason, e.line])).toEqual([
      ['html-attribute', 1], ['non-crypto-seed', 2], ['identifier', 3],
    ])
  })

  it('handles four comment forms, CRLF, inline code, strings, and original line numbers', () => {
    const result = scan([
      '// Cipher.getInstance("RSA")',
      '/* createHash("MD5")',
      'hashlib.sha1() */ Signature.getInstance("SHA256withECDSA");',
      '# algorithms.SEED(key)',
      '<!-- KeyAgreement.getInstance("DH") -->',
      'url = "https://demo.test/#key"; crypto.createHash("md5") // DES',
      'log("/* RSA */");',
      'Cipher.getInstance(',
      ' "AES-128-GCM");',
    ].join('\r\n'))
    expect(result.findings.map(f => [f.algorithm, f.line])).toEqual([['ECDSA', 3], ['MD5', 6], ['AES-128', 9]])
    expect(result.excludedByReason.comment).toBeGreaterThanOrEqual(5)
    expect(result.excludedFalsePositives).toBe(result.exclusions.length)
  })

  it.each(['docs/rsa.js', 'README.md', 'manual.rst', 'src/__tests__/keys.ts', 'src\\test\\Crypto.java',
    'src/main/SignerTest.java', 'test_auth.py', 'crypto.spec.ts', 'backend/auth_test.py'])('separates %s', path => {
    const result = scanFiles([{ path, content: 'Cipher.getInstance("RSA")' }])
    expect(result).toMatchObject({ findings: [], fileCount: 1, scannedFileCount: 0, excludedFalsePositives: 1 })
    expect(result.skippedFiles).toHaveLength(1)
    expect(result.exclusions[0].reason).toBe(result.skippedFiles[0].reason)
  })

  it('does not match prose, arbitrary assignments, identifiers, URLs, or random seeds', () => {
    const result = scan([
      'const title = "RSA"; const terms = ["SEED", "ARIA", "LEA"];',
      'const rsa_docs = "https://example.test/RSA";',
      'random.seed(42); const label="aria-label";',
      'log("Cipher.getInstance(\\"DES\\")");',
      'const password = "RSA";',
      'notCrypto.getInstance("RSA");',
      'document.querySelector("#seed");',
      '"""hashlib.md5(value)"""',
    ].join('\n'))
    expect(result.findings).toEqual([])
  })
})

describe('algorithm evidence', () => {
  it.each([
    ['RSA/ECB/PKCS1Padding', 'RSA'], ['SHA256withECDSA', 'ECDSA'], ['SHA256withDSA', 'DSA'],
    ['DH', 'DH'], ['DiffieHellman', 'DH'], ['ECDH', 'ECDH'], ['EC', 'ECC'],
    ['MD5', 'MD5'], ['SHA1', 'SHA-1'], ['SHA-1', 'SHA-1'], ['DESede', '3DES'],
    ['TripleDES', '3DES'], ['DES', 'DES'], ['RC4', 'RC4'], ['ARC4', 'RC4'],
    ['AES-128-GCM', 'AES-128'], ['ARIA/CBC/PKCS5Padding', 'ARIA'], ['SEED', 'SEED'], ['LEA', 'LEA'],
    ['KCDSA', 'KCDSA'], ['EC-KCDSA', 'EC-KCDSA'], ['ECKCDSA', 'EC-KCDSA'],
    ['ML-DSA-44', 'ML-DSA'], ['SLH-DSA-SHA2-192s', 'SLH-DSA'], ['ML-KEM-768', 'ML-KEM'],
    ['HAETAE', 'HAETAE'], ['AIMer', 'AIMer'], ['SMAUG-T', 'SMAUG-T'], ['NTRU+', 'NTRU+'],
  ])('recognizes %s in a crypto API', (name, algorithm) => {
    const result = scan('Cipher.getInstance("' + name + '");')
    expect(result.findings).toHaveLength(1)
    expect(result.findings[0]).toMatchObject({ algorithm, confidence: 'high', status: 'detected', path: 'src/app', line: 1 })
  })

  it('binds Java generator sizes to the correct variable, without borrowing a nearby size', () => {
    const result = scan([
      'KeyPairGenerator a = KeyPairGenerator.getInstance("RSA");',
      'KeyPairGenerator b = KeyPairGenerator.getInstance("RSA");',
      'b.initialize(4096); a.initialize(2048);',
      'KeyPairGenerator c = KeyPairGenerator.getInstance("RSA");',
      'other.initialize(8192);',
    ].join('\n'))
    expect(result.findings.map(f => f.keyBits)).toEqual([2048, 4096, undefined])
  })

  it('distinguishes named curves, composite signatures and hashes', () => {
    const result = scan([
      'new ECGenParameterSpec("secp256r1");',
      'crypto.createECDH("secp256k1");',
      'curve = ec.SECP384R1()',
      'Signature.getInstance("SHA1withRSA");',
    ].join('\n'))
    expect(result.findings.map(f => f.curve)).toEqual(['P-256', 'secp256k1', 'P-384', undefined, undefined])
    expect(result.findings.slice(-2).map(f => f.algorithm)).toEqual(['RSA', 'SHA-1'])
  })

  it('supports multiline Node, Python, Web Crypto and OpenSSL calls', () => {
    const result = scan([
      'const pair = crypto.generateKeyPairSync("rsa", {',
      '  modulusLength: 3072,',
      '});',
      'rsa.generate_private_key(public_exponent=65537, key_size=2048)',
      'RSA.generate(4096)',
      'subtle.generateKey({name:"RSA-OAEP",modulusLength:2048,hash:"SHA-256"},true,[])',
      'hashlib.md5(b); hashes.SHA1(); algorithms.SEED(k)',
      'EVP_aes_128_cbc(); RSA_generate_key_ex(key, 3072, exp, cb);',
    ].join('\n'))
    expect(result.findings.map(f => [f.algorithm, f.keyBits])).toEqual([
      ['RSA', 3072], ['RSA', 2048], ['RSA', 4096], ['RSA', 2048], ['SHA-256', undefined],
      ['MD5', undefined], ['SHA-1', undefined], ['SEED', undefined], ['AES-128', 128], ['RSA', 3072],
    ])
    expect(result.riskCounts['quantum-strength-review']).toBe(1)
    expect(result.riskCounts.legacy).toBe(2)
  })

  it('treats native wrappers as opaque even when their names or arguments resemble algorithms', () => {
    const { findings } = scan([
      'System.loadLibrary("RSA");', 'System.loadLibrary("MagicCrypto");',
      'INISAFE.encrypt("AES-128");', 'MagicCrypto.sign("ECDSA");', 'ctypes.CDLL("foo.so");',
    ].join('\n'))
    expect(findings).toHaveLength(5)
    for (const hit of findings) expect(hit).toMatchObject({
      algorithm: null, usage: 'native-wrapper', risk: 'manual-review', status: 'manual-review-required',
    })
    expect(JSON.stringify(findings)).not.toMatch(/RSA|ECDSA|AES-128|foo\.so/)
  })

  it('extracts egov-crypto settings without credential attributes', () => {
    const result = scan('<egov-crypto:config id="cfg"\n algorithm="SHA-1"\n algorithmKey="secret-value" algorithmKeyHash="do-not-retain"/>')
    expect(result.findings.map(f => f.name)).toEqual(['egov-crypto', 'SHA-1'])
    expect(JSON.stringify(result)).not.toMatch(/secret-value|do-not-retain/)
  })

  it('reads Nginx and Apache, dropping disabled SSL versions and comments', () => {
    const result = scan([
      'ssl_protocols TLSv1.2 TLSv1.3; # TLSv1.0',
      'ssl_ecdh_curve X25519:secp256r1:secp256k1;',
      'SSLProtocol -all +TLSv1.2 +TLSv1.3 -SSLv3',
      'SSLOpenSSLConfCmd Curves prime256v1:secp384r1',
      'SSLOpenSSLConfCmd Protocol "-ALL, TLSv1.1"',
    ].join('\n'))
    expect(result.findings.map(f => f.name)).toEqual([
      'TLS 1.2', 'TLS 1.3', 'ECDH X25519', 'ECDH P-256', 'ECDH secp256k1',
      'TLS 1.2', 'TLS 1.3', 'ECDH P-256', 'ECDH P-384', 'TLS 1.1',
    ])
    expect(result.riskCounts.legacy).toBe(1)
  })

  it('handles a chain, malformed blocks and unrelated PEM data without leaking it', () => {
    const privateBlock = '-----BEGIN ENCRYPTED PRIVATE KEY-----\nCipher.getInstance("RSA"); canary\n-----END ENCRYPTED PRIVATE KEY-----'
    const result = scan([privateBlock, API_CERTIFICATE, '-----BEGIN CERTIFICATE-----\nBAD\n-----END CERTIFICATE-----', API_CERTIFICATE].join('\n'))
    expect(result.findings).toHaveLength(2)
    expect(result.findings[0]).toMatchObject({ assetType: 'certificate', keyBits: 2048, algorithm: 'RSA', line: 4 })
    expect(result.warnings).toHaveLength(1)
    expect(JSON.stringify(result)).not.toMatch(/canary|PRIVATE KEY|BEGIN CERTIFICATE/)
  })
})
