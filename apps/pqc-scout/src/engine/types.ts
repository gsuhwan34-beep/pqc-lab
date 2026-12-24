import type { SizeImpact } from './sizes'

export interface SourceFile {
  /** Project-relative path. Avoid absolute paths or URLs with credentials. */
  path: string
  content: string
}

export type Confidence = 'high' | 'medium' | 'low'
export type Usage = 'key-exchange' | 'signature' | 'symmetric' | 'hash' | 'certificate' | 'config' | 'native-wrapper'
export type FindingStatus = 'detected' | 'manual-review-required'
export type Risk = 'quantum-vulnerable' | 'legacy' | 'quantum-strength-review' | 'post-quantum' | 'informational' | 'manual-review'
export type RiskCounts = Record<Risk, number>
export type Algorithm =
  | 'RSA' | 'ECDSA' | 'ECC' | 'DSA' | 'DH' | 'ECDH' | 'EdDSA' | 'KCDSA' | 'EC-KCDSA'
  | 'MD5' | 'SHA-1' | 'SHA-224' | 'SHA-256' | 'SHA-384' | 'SHA-512'
  | '3DES' | 'DES' | 'RC4' | 'AES' | 'AES-128' | 'AES-192' | 'AES-256' | 'ARIA' | 'SEED' | 'LEA'
  | 'ML-KEM' | 'ML-DSA' | 'SLH-DSA' | 'HAETAE' | 'AIMer' | 'SMAUG-T' | 'NTRU+'

/** Public metadata only. The certificate's issuer signature is independent of its subject key. */
export interface CertificateInfo {
  subject: string
  issuer: string
  publicKeyAlgorithm: string
  publicKeyOid: string
  keyBits?: number
  curve?: string
  signatureAlgorithm: string
  signatureOid: string
}

export type AssetType = 'algorithm' | 'protocol' | 'certificate' | 'related-crypto-material' | 'native-wrapper' | 'configuration'

export interface Asset {
  /** Safe display label. A null algorithm never implies an inferred primitive. */
  name: string
  algorithm: Algorithm | null
  assetType: AssetType
  usage: Usage
  risk: Risk
  status: FindingStatus
  keyBits?: number
  curve?: string
  /** For example "65" for ML-DSA-65. Never a security level or key length. */
  parameterSet?: string
  protocolVersion?: string
}

export interface Finding extends Asset {
  /** Stable for a fixed input order. Unique within one ScanResult. */
  id: string
  path: string
  /** 1-based original source line. */
  line: number
  /** Reconstructed from recognized tokens only. No raw source excerpts. */
  evidence: string
  confidence: Confidence
  certificate?: CertificateInfo
}

export type ExclusionReason = 'comment' | 'test-path' | 'documentation-path' | 'html-attribute' | 'non-crypto-seed' | 'identifier' | 'unrelated-context'
export interface Exclusion {
  path: string
  line: number
  reason: ExclusionReason
}

export interface ScanResult {
  findings: Finding[]
  riskCounts: RiskCounts
  fileCount: number
  scannedFileCount: number
  skippedFiles: { path: string, reason: 'test-path' | 'documentation-path' }[]
  /** Count of rejected candidate tokens, including those in skipped paths. */
  excludedFalsePositives: number
  excludedByReason: Record<ExclusionReason, number>
  exclusions: Exclusion[]
  warnings: { path: string, line: number, code: 'invalid-certificate' }[]
}

export interface ImportedAsset extends Asset {
  /** JSON location, independent of missing or duplicated bom-ref values. */
  location: string
  /** Certificate fields resolved through CBOM references, when available. */
  publicKeyAlgorithm?: string
  signatureAlgorithm?: string
}

export type IssueCode =
  | 'invalid-json' | 'invalid-root' | 'invalid-format' | 'unsupported-version' | 'invalid-components'
  | 'invalid-component' | 'invalid-crypto-properties' | 'invalid-bom-ref' | 'duplicate-bom-ref'
  | 'no-crypto-assets' | 'missing-key-size' | 'missing-certificate' | 'missing-protocol'
  | 'native-review-required' | 'native-coverage-unknown' | 'unresolved-reference'
  | 'unknown-algorithm' | 'missing-certificate-details'

export interface Diagnostic {
  code: IssueCode
  message: string
  /** JSON location such as $.components[2]. */
  location: string
}

export interface CbomAnalysis {
  /** Structural and reference-uniqueness checks for this importer, not full JSON Schema certification. */
  valid: boolean
  specVersion: '1.6' | '1.7' | null
  /** Includes ordinary and nested components. */
  componentCount: number
  /** Number of declared cryptographic-asset components. */
  cryptoAssetCount: number
  /** Recognized cryptographic assets and native review markers. */
  assets: ImportedAsset[]
  riskCounts: RiskCounts
  errors: Diagnostic[]
  blindSpots: Diagnostic[]
  /** Reference scenarios, never observations of the input's actual storage limits. */
  sizeImpacts: SizeImpact[]
}

export interface CodeSample {
  id: string
  title: string
  description: string
  files: SourceFile[]
}

export interface CbomSample {
  id: string
  title: string
  description: string
  json: string
}
