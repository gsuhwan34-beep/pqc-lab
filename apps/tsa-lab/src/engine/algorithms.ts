import type { AlgorithmId, SignatureSpec } from './types'

/**
 * Exact standard byte sizes for classical and NIST-standardized PQC signatures.
 * - ML-DSA: NIST FIPS 204 Table 2 (Aug 2024)
 * - SLH-DSA: NIST FIPS 205 Table 2 (Aug 2024)
 * - ECDSA P-256: RFC 5480 / SEC1 DER typical max signature (72 B), SPKI (91 B)
 * - RSA-2048: PKCS#1 v1.5 / PSS raw signature (256 B), SPKI (294 B)
 */
export const SIGNATURE_SPECS: readonly SignatureSpec[] = [
  {
    id: 'ecdsa-p256',
    name: 'ECDSA P-256',
    family: 'classical',
    standard: 'FIPS 186-5 / RFC 5480',
    nistLevel: null,
    signatureBytes: 72,
    publicKeyBytes: 91,
    quantumResistant: false,
    note: '현재 가장 작은 고전 전자서명. CRQC 등장 시 개인키 복원으로 과거 시점 위조 가능.',
  },
  {
    id: 'rsa-2048',
    name: 'RSA-2048',
    family: 'classical',
    standard: 'RFC 8017 (PKCS#1)',
    nistLevel: null,
    signatureBytes: 256,
    publicKeyBytes: 294,
    quantumResistant: false,
    note: '국내 기존 TSA·공동인증서에서 널리 쓰이는 고전 서명. 양자컴퓨터(Shor)에 취약.',
  },
  {
    id: 'ml-dsa-44',
    name: 'ML-DSA-44',
    family: 'lattice-pqc',
    standard: 'NIST FIPS 204',
    nistLevel: 2,
    signatureBytes: 2420,
    publicKeyBytes: 1312,
    quantumResistant: true,
    note: '격자 기반 PQC 표준 서명(보안 수준 2). 크기와 검증 속도의 균형이 좋음.',
  },
  {
    id: 'ml-dsa-65',
    name: 'ML-DSA-65',
    family: 'lattice-pqc',
    standard: 'NIST FIPS 204',
    nistLevel: 3,
    signatureBytes: 3309,
    publicKeyBytes: 1952,
    quantumResistant: true,
    note: '격자 기반 PQC 표준 주력 파라미터(보안 수준 3). 장기 문서 TSA 1순위 후보.',
  },
  {
    id: 'ml-dsa-87',
    name: 'ML-DSA-87',
    family: 'lattice-pqc',
    standard: 'NIST FIPS 204',
    nistLevel: 5,
    signatureBytes: 4627,
    publicKeyBytes: 2592,
    quantumResistant: true,
    note: '최고 보안 수준(레벨 5) 격자 서명. 초장기 공공·국방 문서 보관용.',
  },
  {
    id: 'slh-dsa-sha2-128s',
    name: 'SLH-DSA-SHA2-128s',
    family: 'hash-pqc',
    standard: 'NIST FIPS 205',
    nistLevel: 1,
    signatureBytes: 7856,
    publicKeyBytes: 32,
    quantumResistant: true,
    note: '해시 기반 보수적 서명(작은 서명 프로필). 공개키는 32B로 매우 작으나 서명이 큼.',
  },
  {
    id: 'slh-dsa-sha2-192s',
    name: 'SLH-DSA-SHA2-192s',
    family: 'hash-pqc',
    standard: 'NIST FIPS 205',
    nistLevel: 3,
    signatureBytes: 16224,
    publicKeyBytes: 48,
    quantumResistant: true,
    note: '격자 계열에 결함이 발견될 때 대비하는 해시 기반 대안. 서명 용량과 생성 지연을 고려해야 함.',
  },
] as const

const SPEC_MAP = new Map<AlgorithmId, SignatureSpec>(
  SIGNATURE_SPECS.map((spec) => [spec.id, spec]),
)

export function getSignatureSpec(id: AlgorithmId): SignatureSpec {
  const spec = SPEC_MAP.get(id)
  if (!spec) throw new RangeError(`Unknown signature algorithm: ${id}`)
  return spec
}
