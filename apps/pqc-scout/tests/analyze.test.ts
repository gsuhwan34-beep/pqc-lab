import { describe, expect, it } from 'vitest'
import { analyzeCbom } from '../src/engine'

const bom = (components: unknown, version = '1.6') => JSON.stringify({ bomFormat: 'CycloneDX', specVersion: version, components })
const algorithm = (name: string, algorithmProperties: object = {}, ref?: string) => ({
  type: 'cryptographic-asset', name, 'bom-ref': ref, cryptoProperties: { assetType: 'algorithm', algorithmProperties },
})
const codes = (input: string) => analyzeCbom(input).errors.map(error => error.code)

describe('external CBOM structure', () => {
  it.each([
    ['{bad json', 'invalid-json'],
    ['null', 'invalid-root'],
    ['[]', 'invalid-root'],
    ['{}', 'invalid-format'],
    ['{"bomFormat":"CycloneDX","specVersion":"1.6"}', 'invalid-components'],
    [bom(null), 'invalid-components'],
    [bom([], '1.5'), 'unsupported-version'],
    [bom([null]), 'invalid-component'],
    [bom([{ type: 'library' }]), 'invalid-component'],
    [bom([{ type: 'library', name: 'module', components: {} }]), 'invalid-components'],
    [bom([{ type: 'cryptographic-asset', name: 'RSA' }]), 'invalid-crypto-properties'],
    [bom([{ type: 'cryptographic-asset', name: 'RSA', cryptoProperties: { assetType: 'bogus' } }]), 'invalid-crypto-properties'],
    [bom([algorithm('RSA', { parameterSetIdentifier: 2048 })]), 'invalid-crypto-properties'],
    [bom([{ ...algorithm('RSA'), 'bom-ref': '' }]), 'invalid-bom-ref'],
    [bom([algorithm('RSA', {}, 'duplicate'), algorithm('DH', {}, 'duplicate')]), 'duplicate-bom-ref'],
  ])('diagnoses input #%#', (input, code) => {
    expect(analyzeCbom(input).valid).toBe(false)
    expect(codes(input)).toContain(code)
  })

  it('returns all missing root fields together without echoing parse failures', () => {
    expect(codes('{}')).toEqual(['invalid-format', 'unsupported-version', 'invalid-components'])
    expect(JSON.stringify(analyzeCbom('{"secret":"private-sentinel"'))).not.toContain('private-sentinel')
  })

  it('accepts UTF-8 BOMs, ordinary software and nested cryptographic assets in either version', () => {
    for (const version of ['1.6', '1.7']) {
      const report = analyzeCbom('\uFEFF' + bom([
        { type: 'application', name: 'app', components: [{ type: 'library', name: 'RSA' }, algorithm('RSA-3072')] },
      ], version))
      expect(report).toMatchObject({ valid: true, specVersion: version, componentCount: 3, cryptoAssetCount: 1 })
      expect(report.assets).toHaveLength(1)
      expect(report.assets[0]).toMatchObject({ keyBits: 3072, location: '$.components[0].components[1]' })
    }
  })

  it('checks metadata, services and nested evidence for globally duplicate refs', () => {
    const input = JSON.stringify({
      bomFormat: 'CycloneDX', specVersion: '1.7',
      metadata: { component: { type: 'application', name: 'app', 'bom-ref': 'app' } },
      services: [{ name: 'api', 'bom-ref': 'api' }],
      components: [{ ...algorithm('DH', {}, 'app'), evidence: { occurrences: [{ location: 'a', 'bom-ref': 'api' }] } }],
    })
    expect(codes(input)).toEqual(['duplicate-bom-ref', 'duplicate-bom-ref'])
  })

  it('keeps structural validity separate from missing inventory coverage', () => {
    const analysis = analyzeCbom(bom([{ type: 'library', name: 'other' }]))
    expect(analysis.valid).toBe(true)
    expect(analysis.blindSpots.map(s => s.code)).toEqual([
      'no-crypto-assets', 'missing-certificate', 'missing-protocol', 'native-coverage-unknown',
    ])
  })
})

describe('normalization and missing evidence', () => {
  it('extracts standard parameters, 1.7 families, curve identifiers, OIDs, and producer extensions', () => {
    const report = analyzeCbom(bom([
      algorithm('RSA', { parameterSetIdentifier: '3072' }),
      algorithm('RSA-2048'),
      algorithm('ECDSA', { curve: 'secp256k1' }),
      algorithm('signer', { algorithmFamily: 'ECDSA', ellipticCurve: 'nist/P-384' }),
      algorithm('KEM', { algorithmFamily: 'ML-KEM', parameterSetIdentifier: '768' }),
      algorithm('AES', { parameterSetIdentifier: '128' }),
      { ...algorithm('RSA'), properties: [{ name: 'vendor:key-size-bits', value: '4096' }] },
      { ...algorithm('unknown'), cryptoProperties: { assetType: 'algorithm', oid: '1.2.840.113549.1.1.1', algorithmProperties: { keySize: 2048 } } },
      algorithm('SHA-256', { parameterSetIdentifier: '256' }),
    ], '1.7'))
    expect(report.assets.map(a => [a.algorithm, a.keyBits])).toEqual([
      ['RSA', 3072], ['RSA', 2048], ['ECDSA', 256], ['ECDSA', 384], ['ML-KEM', undefined],
      ['AES-128', 128], ['RSA', 4096], ['RSA', 2048], ['SHA-256', undefined],
    ])
    expect(report.assets[4].parameterSet).toBe('768')
    expect(report.blindSpots.map(b => b.code)).not.toContain('missing-key-size')
  })

  it('does not confuse security strength, PQC parameters and digest lengths with key sizes', () => {
    const report = analyzeCbom(bom([
      algorithm('RSA', { classicalSecurityLevel: 112 }),
      algorithm('ECDSA'), algorithm('ML-DSA-65'), algorithm('SHA-1'), algorithm('opaque'),
    ]))
    expect(report.assets.every(a => a.keyBits === undefined)).toBe(true)
    expect(report.blindSpots.filter(s => s.code === 'missing-key-size')).toHaveLength(2)
    expect(report.blindSpots.filter(s => s.code === 'unknown-algorithm')).toHaveLength(1)
    expect(report.riskCounts).toMatchObject({ 'quantum-vulnerable': 2, legacy: 1, 'post-quantum': 1, 'manual-review': 1 })
  })

  it('treats a missing or ambiguous certificate reference as missing evidence', () => {
    const cert = {
      type: 'cryptographic-asset', name: 'cert',
      cryptoProperties: { assetType: 'certificate', certificateProperties: { subjectPublicKeyRef: 'key', signatureAlgorithmRef: 'sig' } },
    }
    const result = analyzeCbom(bom([cert, algorithm('RSA', {}, 'key'), algorithm('ECDSA', {}, 'key')]))
    expect(result.assets[0].algorithm).toBeNull()
    expect(result.blindSpots.filter(s => s.code === 'unresolved-reference')).toHaveLength(2)
    expect(result.blindSpots.map(s => s.code)).toContain('missing-certificate-details')
  })

  it('avoids inferring any algorithm from a commercial library or JNI label', () => {
    const result = analyzeCbom(bom([
      { type: 'library', name: 'MagicCrypto-RSA' },
      { type: 'library', name: 'INISAFE' },
      { type: 'library', name: 'JNI wrapper' },
    ]))
    expect(result.assets).toHaveLength(3)
    for (const a of result.assets) expect(a).toMatchObject({ status: 'manual-review-required', algorithm: null })
    expect(result.blindSpots.filter(s => s.code === 'native-review-required')).toHaveLength(3)
  })

  it('never returns private material, passwords, or raw third-party metadata', () => {
    const components = ['private-key', 'secret-key', 'password', 'token', 'seed', 'public-key'].map(type => ({
      type: 'cryptographic-asset', name: 'sensitive-canary', 'bom-ref': type + '-sensitive-canary',
      properties: [{ name: 'secret', value: 'sensitive-canary' }],
      cryptoProperties: { assetType: 'related-crypto-material', relatedCryptoMaterialProperties: { type, value: 'sensitive-canary' } },
    }))
    const result = analyzeCbom(bom(components))
    expect(JSON.stringify(result)).not.toMatch(/sensitive-canary|private-key/)
    expect(result.assets).toHaveLength(1)
    expect(result.cryptoAssetCount).toBe(6)
  })

  it('recomputes size scenarios from caller limits without fabricated scores or currency', () => {
    const report = analyzeCbom(bom([]), { cookie: 4411 })
    expect(report.sizeImpacts[1].checks.cookie).toMatchObject({ rawExceeded: false, base64OverBytes: 1 })
    expect(JSON.stringify(report)).not.toMatch(/score|currency|cost|maturity/i)
  })
})
