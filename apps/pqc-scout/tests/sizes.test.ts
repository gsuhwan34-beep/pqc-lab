import { describe, expect, it } from 'vitest'
import { base64Size, calculateSizeImpacts, DEFAULT_LIMITS } from '../src/engine/sizes'

describe('size scenarios', () => {
  it('matches FIPS 203/204/205 and independently encoded Base64 sizes', () => {
    const impacts = calculateSizeImpacts()
    expect(impacts.map(i => [i.algorithm, i.artifact, i.rawBytes, i.base64Bytes])).toEqual([
      ['ML-DSA-44', 'signature', 2420, 3228],
      ['ML-DSA-65', 'signature', 3309, 4412],
      ['ML-DSA-87', 'signature', 4627, 6172],
      ['SLH-DSA-SHA2-192s', 'signature', 16224, 21632],
      ['ML-KEM-768', 'public-key', 1184, 1580],
      ['ML-KEM-768', 'ciphertext', 1088, 1452],
    ])
    for (const impact of impacts) {
      expect(impact.base64Bytes).toBe(Buffer.alloc(impact.rawBytes).toString('base64').length)
      for (const [key, limitBytes] of Object.entries(DEFAULT_LIMITS)) {
        expect(impact.checks[key as keyof typeof DEFAULT_LIMITS]).toEqual({
          limitBytes,
          rawExceeded: impact.rawBytes > limitBytes, rawOverBytes: Math.max(0, impact.rawBytes - limitBytes),
          base64Exceeded: impact.base64Bytes > limitBytes, base64OverBytes: Math.max(0, impact.base64Bytes - limitBytes),
        })
      }
    }
  })

  it('treats exact fits and zero-byte limits correctly with partial overrides', () => {
    const [row] = calculateSizeImpacts({ dbColumn: 2420, cookie: 3228, httpHeader: 0 })
    expect(row.checks.dbColumn).toMatchObject({ rawExceeded: false, rawOverBytes: 0, base64OverBytes: 808 })
    expect(row.checks.cookie.base64Exceeded).toBe(false)
    expect(row.checks.httpHeader.rawOverBytes).toBe(2420)
    expect(calculateSizeImpacts({ cookie: 0 })[0].checks.dbColumn.limitBytes).toBe(2048)
  })

  it.each([-1, 1.5, Infinity, NaN, 2 ** 54])('rejects invalid byte count %s', n => {
    expect(() => base64Size(n)).toThrow(RangeError)
    expect(() => calculateSizeImpacts({ cookie: n })).toThrow(RangeError)
  })

  it('includes padding without MIME line breaks', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(base64Size)).toEqual([0, 4, 4, 4, 8, 8, 8])
  })
})
