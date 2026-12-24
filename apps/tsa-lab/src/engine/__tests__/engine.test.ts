import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SCENARIO,
  DOCUMENT_PRESETS,
  RFC3161_OVERHEAD,
  SIGNATURE_SPECS,
  base64Bytes,
  estimateTokenSize,
  formatBytes,
  getSignatureSpec,
  simulateTsa,
} from '../index'

describe('SIGNATURE_SPECS (NIST FIPS 204 / 205 & classical)', () => {
  it('matches exact NIST FIPS 204 & 205 byte lengths', () => {
    expect(getSignatureSpec('ml-dsa-44')).toMatchObject({ signatureBytes: 2420, publicKeyBytes: 1312, quantumResistant: true })
    expect(getSignatureSpec('ml-dsa-65')).toMatchObject({ signatureBytes: 3309, publicKeyBytes: 1952, quantumResistant: true })
    expect(getSignatureSpec('ml-dsa-87')).toMatchObject({ signatureBytes: 4627, publicKeyBytes: 2592, quantumResistant: true })
    expect(getSignatureSpec('slh-dsa-sha2-128s')).toMatchObject({ signatureBytes: 7856, publicKeyBytes: 32, quantumResistant: true })
    expect(getSignatureSpec('slh-dsa-sha2-192s')).toMatchObject({ signatureBytes: 16224, publicKeyBytes: 48, quantumResistant: true })
    expect(getSignatureSpec('rsa-2048').quantumResistant).toBe(false)
    expect(getSignatureSpec('ecdsa-p256').quantumResistant).toBe(false)
  })

  it('rejects unknown algorithm ids', () => {
    expect(() => getSignatureSpec('unknown' as never)).toThrow(RangeError)
  })
})

describe('estimateTokenSize (RFC 3161 CMS SignedData model)', () => {
  it('equals exact additive sum of documented components', () => {
    const ml65 = estimateTokenSize('ml-dsa-65', true)
    const spec = getSignatureSpec('ml-dsa-65')
    const expectedCert = RFC3161_OVERHEAD.x509MetadataBytes + spec.publicKeyBytes + spec.signatureBytes
    const expectedRaw =
      RFC3161_OVERHEAD.tstInfoBytes +
      RFC3161_OVERHEAD.cmsFramingBytes +
      spec.signatureBytes +
      expectedCert * 2
    expect(ml65.leafCertBytes).toBe(expectedCert)
    expect(ml65.intermediateCertBytes).toBe(expectedCert)
    expect(ml65.totalRawBytes).toBe(expectedRaw)
    expect(ml65.totalBase64Bytes).toBe(base64Bytes(expectedRaw))
  })

  it('omits intermediate cert when embedIntermediateCert is false', () => {
    const withChain = estimateTokenSize('ml-dsa-65', true)
    const leafOnly = estimateTokenSize('ml-dsa-65', false)
    expect(leafOnly.intermediateCertBytes).toBe(0)
    expect(withChain.totalRawBytes - leafOnly.totalRawBytes).toBe(withChain.leafCertBytes)
  })

  it('scales monotonically from ECDSA to ML-DSA to SLH-DSA-192s', () => {
    const sizes = ['ecdsa-p256', 'rsa-2048', 'ml-dsa-44', 'ml-dsa-65', 'ml-dsa-87', 'slh-dsa-sha2-192s'].map(
      (id) => estimateTokenSize(id as never, true).totalRawBytes,
    )
    for (let i = 1; i < sizes.length; i += 1) {
      expect(sizes[i]!).toBeGreaterThan(sizes[i - 1]!)
    }
  })
})

describe('simulateTsa', () => {
  it('detects backdating exposure when retention outlives CRQC and protects via pre-CRQC reseal', () => {
    const out = simulateTsa(DEFAULT_SCENARIO)
    expect(out.expiryYear).toBe(2041)
    expect(out.allBreakdowns).toHaveLength(SIGNATURE_SPECS.length)

    const [keep, reseal, dayOne] = out.strategies
    expect(keep!.vulnerableBeforeExpiry).toBe(true)
    expect(keep!.exposedYears).toBe(7)
    expect(keep!.verdict).toBe('exposed-to-backdating')

    expect(reseal!.vulnerableBeforeExpiry).toBe(false)
    expect(reseal!.exposedYears).toBe(0)
    expect(reseal!.verdict).toBe('protected-by-reseal')

    expect(dayOne!.vulnerableBeforeExpiry).toBe(false)
    expect(dayOne!.verdict).toBe('protected-from-issue')
    expect(dayOne!.totalArchiveTokenBytes).toBeGreaterThan(reseal!.totalArchiveTokenBytes)
    expect(reseal!.totalArchiveTokenBytes).toBeGreaterThan(keep!.totalArchiveTokenBytes)
  })

  it('reports zero exposure when expiry precedes CRQC year', () => {
    const out = simulateTsa({ ...DEFAULT_SCENARIO, retentionYears: 5, crqcYear: 2035 })
    expect(out.strategies[0]!.vulnerableBeforeExpiry).toBe(false)
    expect(out.strategies[0]!.exposedYears).toBe(0)
  })

  it('inserts a pre-CRQC reseal if periodic interval would miss CRQC', () => {
    const out = simulateTsa({
      ...DEFAULT_SCENARIO,
      issueYear: 2026,
      retentionYears: 20,
      crqcYear: 2030,
      renewIntervalYears: 10,
    })
    const reseal = out.strategies[1]!
    expect(reseal.vulnerableBeforeExpiry).toBe(false)
    expect(reseal.events.some((e) => e.kind === 'reseal' && e.year < 2030)).toBe(true)
  })

  it('handles every document preset cleanly', () => {
    for (const preset of DOCUMENT_PRESETS) {
      const out = simulateTsa({
        ...DEFAULT_SCENARIO,
        retentionYears: preset.retentionYears,
        annualDocuments: preset.annualDocuments,
        renewIntervalYears: preset.renewIntervalYears,
      })
      expect(out.strategies).toHaveLength(3)
      expect(out.targetToken.totalRawBytes).toBeGreaterThan(out.baselineToken.totalRawBytes)
    }
  })

  it('rejects out-of-range parameters', () => {
    expect(() => simulateTsa({ ...DEFAULT_SCENARIO, retentionYears: 0 })).toThrow(RangeError)
    expect(() => simulateTsa({ ...DEFAULT_SCENARIO, annualDocuments: -5 })).toThrow(RangeError)
    expect(() => base64Bytes(-1)).toThrow(RangeError)
  })

  it('formats byte sizes cleanly across units', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatBytes(5 * 1024 ** 2)).toBe('5.0 MB')
    expect(formatBytes(3 * 1024 ** 3)).toBe('3.00 GB')
    expect(formatBytes(2 * 1024 ** 4)).toBe('2.00 TB')
  })
})
