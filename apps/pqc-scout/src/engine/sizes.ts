/** Each limit applies to a single value in bytes, before any framing or metadata. */
export interface SizeLimits {
  dbColumn: number
  cookie: number
  httpHeader: number
}

export const DEFAULT_LIMITS: Readonly<SizeLimits> = Object.freeze({
  dbColumn: 2048,
  cookie: 4096,
  httpHeader: 8192,
})

/** FIPS 204 Table 2, FIPS 205 Table 2 and FIPS 203 Table 3, respectively. */
export const SIZE_PROFILES = [
  { algorithm: 'ML-DSA-44', standard: 'FIPS 204', artifact: 'signature', rawBytes: 2420 },
  { algorithm: 'ML-DSA-65', standard: 'FIPS 204', artifact: 'signature', rawBytes: 3309 },
  { algorithm: 'ML-DSA-87', standard: 'FIPS 204', artifact: 'signature', rawBytes: 4627 },
  { algorithm: 'SLH-DSA-SHA2-192s', standard: 'FIPS 205', artifact: 'signature', rawBytes: 16224 },
  { algorithm: 'ML-KEM-768', standard: 'FIPS 203', artifact: 'public-key', rawBytes: 1184 },
  { algorithm: 'ML-KEM-768', standard: 'FIPS 203', artifact: 'ciphertext', rawBytes: 1088 },
] as const

export interface LimitCheck {
  limitBytes: number
  rawExceeded: boolean
  rawOverBytes: number
  base64Exceeded: boolean
  base64OverBytes: number
}

export type SizeImpact = (typeof SIZE_PROFILES)[number] & {
  base64Bytes: number
  checks: Record<keyof SizeLimits, LimitCheck>
}

function byteCount(n: number): number {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('바이트 수는 0 이상의 안전한 정수여야 합니다.')
  return n
}

/** RFC 4648 Base64 with padding and no line breaks. */
export function base64Size(rawBytes: number): number {
  return byteCount(4 * Math.ceil(byteCount(rawBytes) / 3))
}

/** Returns all six scenarios, independent of which assets appeared in a scan. */
export function calculateSizeImpacts(limits: Partial<SizeLimits> = {}): SizeImpact[] {
  return SIZE_PROFILES.map(profile => {
    const raw = profile.rawBytes
    const encoded = base64Size(raw)
    const compare = (field: keyof SizeLimits): LimitCheck => {
      const limitBytes = byteCount(limits[field] ?? DEFAULT_LIMITS[field])
      return {
        limitBytes,
        rawExceeded: raw > limitBytes,
        rawOverBytes: Math.max(0, raw - limitBytes),
        base64Exceeded: encoded > limitBytes,
        base64OverBytes: Math.max(0, encoded - limitBytes),
      }
    }
    return {
      ...profile,
      base64Bytes: encoded,
      checks: { dbColumn: compare('dbColumn'), cookie: compare('cookie'), httpHeader: compare('httpHeader') },
    }
  })
}
