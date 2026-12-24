import { curveInfo, publicOids, signatureOids } from './algorithms'
import type { CertificateInfo } from './types'

/** A bounded DER reader for the X.509 fields in RFC 5280 §4.1. No trust or validity checks. */
interface Element {
  tag: number
  body: Uint8Array
}

function requireDer(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid X.509 DER')
}

class Reader {
  private offset = 0
  private readonly bytes: Uint8Array

  constructor(bytes: Uint8Array) { this.bytes = bytes }

  get remaining() { return this.bytes.length - this.offset }
  get tag() { return this.bytes[this.offset] }

  read(expected?: number): Element {
    requireDer(this.remaining >= 2)
    const tag = this.bytes[this.offset++]
    requireDer((tag & 31) !== 31 && (expected === undefined || tag === expected))
    let size = this.bytes[this.offset++]
    if (size & 128) {
      const n = size & 127
      requireDer(n >= 1 && n <= 4 && this.remaining >= n && this.tag !== 0)
      size = 0
      for (let i = 0; i < n; i++) size = size * 256 + this.bytes[this.offset++]
      requireDer(size >= 128)
    }
    requireDer(size <= this.remaining)
    const body = this.bytes.subarray(this.offset, this.offset + size)
    this.offset += size
    return { tag, body }
  }

  sequence(tag = 0x30): Reader { return new Reader(this.read(tag).body) }

  oid(): string {
    const { body } = this.read(6)
    requireDer(body.length && body.length <= 128 && !(body[body.length - 1] & 128))
    const parts: number[] = []
    let part = 0
    for (const byte of body) {
      requireDer(part !== 0 || byte !== 128)
      part = part * 128 + (byte & 127)
      requireDer(Number.isSafeInteger(part))
      if (!(byte & 128)) {
        if (!parts.length) {
          const first = Math.min(2, Math.floor(part / 40))
          parts.push(first)
          part -= first * 40
        }
        parts.push(part)
        part = 0
      }
    }
    return parts.join('.')
  }

  bitString(): Uint8Array {
    const { body } = this.read(3)
    requireDer(body.length > 1 && body[0] === 0)
    return body.subarray(1)
  }

  positiveBits(): number {
    const { body } = this.read(2)
    requireDer(body.length && !(body[0] & 128))
    const start = body[0] === 0 ? 1 : 0
    requireDer(start < body.length && (!start || (body[1] & 128)))
    return (body.length - start - 1) * 8 + 32 - Math.clz32(body[start])
  }
}

const names: Record<string, string> = {
  '2.5.4.3': 'CN', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST',
  '2.5.4.10': 'O', '2.5.4.11': 'OU', '2.5.4.5': 'serialNumber',
  '1.2.840.113549.1.9.1': 'emailAddress', '0.9.2342.19200300.100.1.25': 'DC',
}

function distinguishedName(rdn: Reader): string {
  const fields: string[] = []
  while (rdn.remaining) {
    const group = rdn.sequence(0x31)
    while (group.remaining) {
      const attribute = group.sequence()
      const name = names[attribute.oid()]
      const { body, tag } = attribute.read()
      if (!name || ![12, 18, 19, 20, 22, 30].includes(tag)) continue
      const encoding = tag === 30 ? 'utf-16be' : tag === 12 ? 'utf-8' : 'latin1'
      const value = new TextDecoder(encoding, { fatal: true }).decode(body)
      if (/private key|(?:password|passphrase|secret)\s*[:=]/i.test(value)) continue
      fields.push(name + '=' + value.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/[,=+<>#;"\\]/g, '\\$&'))
    }
  }
  return fields.reverse().join(', ')
}

const namedCurves: Record<string, string> = {
  '1.2.840.10045.3.1.1': 'P-192', '1.3.132.0.33': 'P-224',
  '1.2.840.10045.3.1.7': 'P-256', '1.3.132.0.10': 'secp256k1',
  '1.3.132.0.34': 'P-384', '1.3.132.0.35': 'P-521',
}

function parseDer(bytes: Uint8Array): CertificateInfo {
  const root = new Reader(bytes)
  const certificate = root.sequence()
  requireDer(!root.remaining)
  const tbs = certificate.sequence()
  if (tbs.tag === 0xa0) tbs.sequence(0xa0).read(2) // explicit version, omitted in v1
  tbs.read(2) // serial number
  const innerSignature = tbs.sequence().oid()
  const issuer = distinguishedName(tbs.sequence())
  const validity = tbs.sequence()
  for (let i = 0; i < 2; i++) requireDer([23, 24].includes(validity.read().tag))
  const subject = distinguishedName(tbs.sequence())
  const spki = tbs.sequence()
  const identifier = spki.sequence()
  const publicKeyOid = identifier.oid()
  const publicKeyAlgorithm = publicOids[publicKeyOid] ?? signatureOids[publicKeyOid] ?? publicKeyOid
  const key = spki.bitString()
  requireDer(!spki.remaining)
  const signatureOid = certificate.sequence().oid()
  requireDer(innerSignature === signatureOid)
  certificate.bitString()
  requireDer(!certificate.remaining)
  const signatureAlgorithm = signatureOids[signatureOid] ?? signatureOid
  const result: CertificateInfo = { subject, issuer, publicKeyOid, publicKeyAlgorithm, signatureOid, signatureAlgorithm }

  if (publicKeyAlgorithm.startsWith('RSA')) {
    const reader = new Reader(key)
    const rsa = reader.sequence()
    result.keyBits = rsa.positiveBits() // modulus, excluding DER sign octet
    rsa.positiveBits() // exponent
    requireDer(!reader.remaining && !rsa.remaining)
  } else if (publicKeyAlgorithm === 'ECC' && identifier.tag === 6) {
    const curve = curveInfo(namedCurves[identifier.oid()] ?? '')
    if (curve) {
      result.curve = curve.curve
      result.keyBits = curve.keyBits
    }
  } else if (['DSA', 'DH'].includes(publicKeyAlgorithm) && identifier.tag === 0x30) {
    result.keyBits = identifier.sequence().positiveBits()
  } else {
    const curve = curveInfo(publicKeyAlgorithm)
    if (curve) {
      result.curve = curve.curve
      result.keyBits = curve.keyBits
    }
  }
  return result
}

export const CERT_BEGIN = '-----BEGIN CERTIFICATE-----'
export const CERT_END = '-----END CERTIFICATE-----'

/** Reads the first PEM certificate. Invalid, unsupported or non-certificate inputs return null. */
export function parsePemCertificate(pem: string): CertificateInfo | null {
  const start = pem.indexOf(CERT_BEGIN)
  if (start < 0) return null
  const offset = start + CERT_BEGIN.length
  const end = pem.indexOf(CERT_END, offset)
  // Bound allocations for untrusted pasted input. Typical leaf certificates are a few KB.
  if (end < 0 || end - offset > 2_000_000) return null
  const encoded = pem.slice(offset, end).replace(/\s/g, '')
  if (encoded.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return null
  try {
    const binary = atob(encoded)
    return parseDer(Uint8Array.from(binary, c => c.charCodeAt(0)))
  } catch {
    // Parsing errors must never include input fragments.
    return null
  }
}
