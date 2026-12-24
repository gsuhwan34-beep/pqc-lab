import { X509Certificate } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { parsePemCertificate } from '../src/engine/certificates'
import { API_CERTIFICATE } from '../src/engine/sample-certificate'

const ecCertificate = `-----BEGIN CERTIFICATE-----
MIICHzCCAQegAwIBAgIEAQIDBTANBgkqhkiG9w0BAQsFADA1MQswCQYDVQQGEwJL
UjEQMA4GA1UEChMHRXhhbXBsZTEUMBIGA1UEAxMLRGVtbyBJc3N1ZXIwHhcNMjUw
MTAxMDAwMDAwWhcNMzAwMTAxMDAwMDAwWjA5MQswCQYDVQQGEwJLUjEQMA4GA1UE
ChMHRXhhbXBsZTEYMBYGA1UEAxMPZWMuZXhhbXBsZS50ZXN0MFkwEwYHKoZIzj0C
AQYIKoZIzj0DAQcDQgAEt4lYlSCxpnnwteDrMm6pVXuWIB8eluti5OBBPGgQsBL6
p2+TaRRauaJINNGHj6HCPVwIgKjlQ3lZVJLPToMZVDANBgkqhkiG9w0BAQsFAAOC
AQEAlONpdNWGX/vO8KwXUaxHchXhArFBmSFNLAnhBK3jLeiQpa1epImGr4ZWgEcd
8ECH04P3mIdYIqsv9vAw3W6b+zG2lShXZ/RGF+NlpKB3h+kBHHp9LnmwU+OI6KeV
Rhwp4BWD6NNR/PAtBB3eUslsbRovFw8DIwKFBDykbuTIEtIzAPhRuBmQd0NH58gq
VfphmMOA0tQ+o9wXaBGwmazVhn4RjLzmjGlru9kuQjXUZq2X2dRWpANV0i7SQxVv
YIHXWWC1jcIbo0FbYACID/T3u6xlaUfs7Rh5doi9jg1CoTr0wbyOifxbx2T9KukW
FiEYBDzipMWYJjbh6yyGd/l5xQ==
-----END CERTIFICATE-----`

describe('public X.509 metadata', () => {
  it.each([
    [API_CERTIFICATE, 'api.example.test', 'RSA', 2048, 'SHA256withECDSA'],
    [ecCertificate, 'ec.example.test', 'ECC', 256, 'SHA256withRSA'],
  ] as const)('separates the subject key and issuer signature (#%#)', (pem, cn, algorithm, bits, signature) => {
    const result = parsePemCertificate(pem.replaceAll('\n', '\r\n'))
    const oracle = new X509Certificate(pem)
    expect(oracle.subject).toContain('CN=' + cn)
    expect(result).toMatchObject({
      subject: 'CN=' + cn + ', O=Example, C=KR',
      issuer: 'CN=Demo Issuer, O=Example, C=KR',
      publicKeyAlgorithm: algorithm, keyBits: bits, signatureAlgorithm: signature,
    })
    if (algorithm === 'RSA') {
      expect(result?.keyBits).toBe(oracle.publicKey.asymmetricKeyDetails?.modulusLength)
    } else {
      expect(oracle.publicKey.asymmetricKeyDetails?.namedCurve).toBe('prime256v1')
      expect(result?.curve).toBe('P-256')
    }
  })

  it.each(['', 'not pem', '-----BEGIN CERTIFICATE-----', 'MIA=', 'MIIAAA==', 'MIUAAAAADA==', 'MAE=', '!!!'])(
    'returns no metadata for malformed input %s', data => {
      expect(parsePemCertificate('-----BEGIN CERTIFICATE-----\n' + data + '\n-----END CERTIFICATE-----')).toBeNull()
    },
  )

  it('rejects trailing bytes and truncation within a PEM block', () => {
    const b64 = API_CERTIFICATE.split('\n').slice(1, -1).join('')
    const der = Buffer.from(b64, 'base64')
    for (const data of [der.subarray(0, -10), Buffer.concat([der, Buffer.from([0])])]) {
      expect(parsePemCertificate('-----BEGIN CERTIFICATE-----' + data.toString('base64') + '-----END CERTIFICATE-----')).toBeNull()
    }
  })
})
