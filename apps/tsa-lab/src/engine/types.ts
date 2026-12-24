export type SignatureFamily = 'classical' | 'lattice-pqc' | 'hash-pqc'

export type AlgorithmId =
  | 'ecdsa-p256'
  | 'rsa-2048'
  | 'ml-dsa-44'
  | 'ml-dsa-65'
  | 'ml-dsa-87'
  | 'slh-dsa-sha2-128s'
  | 'slh-dsa-sha2-192s'

export interface SignatureSpec {
  readonly id: AlgorithmId
  readonly name: string
  readonly family: SignatureFamily
  readonly standard: string
  readonly nistLevel: number | null
  /** Raw signature size in bytes (DER typical max for ECDSA P-256). */
  readonly signatureBytes: number
  /** Public key size in bytes (raw for FIPS 204/205; DER SPKI for RSA/ECDSA). */
  readonly publicKeyBytes: number
  readonly quantumResistant: boolean
  readonly note: string
}

export interface TokenSizeBreakdown {
  readonly algorithmId: AlgorithmId
  readonly tstInfoBytes: number
  readonly cmsFramingBytes: number
  readonly tsaSignatureBytes: number
  readonly leafCertBytes: number
  readonly intermediateCertBytes: number
  readonly totalRawBytes: number
  readonly totalBase64Bytes: number
  readonly ratioVsEcdsa: number
  readonly ratioVsRsa2048: number
}

export interface ScenarioInput {
  /** Base year the original document is signed & timestamped (e.g., 2026). */
  readonly issueYear: number
  /** Required legal/archival retention period in years (1..50). */
  readonly retentionYears: number
  /** Hypothetical year a cryptographically relevant quantum computer (CRQC) breaks RSA/ECDSA. */
  readonly crqcYear: number
  /** Annual count of timestamped documents (1..100_000_000). */
  readonly annualDocuments: number
  /** Archive re-timestamping interval in years (e.g., 5 years for PAdES-LTA / RFC 4998). */
  readonly renewIntervalYears: number
  /** Add a renewal one year before the assumed cutoff if the normal schedule misses it. */
  readonly advanceRenewal?: boolean
  /** Whether TSA embeds both leaf + intermediate CA cert in the CMS token (RFC 3161 ESSCertID + cert chain). */
  readonly embedIntermediateCert: boolean
  /** Baseline classical algorithm currently used by TSA. */
  readonly baselineAlgorithm: 'ecdsa-p256' | 'rsa-2048'
  /** Target PQC algorithm for transition or archive re-timestamping. */
  readonly targetAlgorithm: Exclude<AlgorithmId, 'ecdsa-p256' | 'rsa-2048'>
}

export type StrategyId = 'keep-classical' | 'archive-reseal' | 'pqc-from-day-one'

export type IntegrityVerdict = 'exposed-to-backdating' | 'protected-by-reseal' | 'protected-from-issue'

export interface TimelineEvent {
  readonly year: number
  readonly kind: 'issue' | 'reseal' | 'crqc' | 'expire'
  readonly label: string
  readonly algorithmId?: AlgorithmId
  readonly tokenBytes?: number
}

export interface StrategyResult {
  readonly id: StrategyId
  readonly title: string
  readonly verdict: IntegrityVerdict
  /** Whether a quantum attacker after crqcYear could forge a backdated timestamp before retention ends. */
  readonly vulnerableBeforeExpiry: boolean
  /** Years of unguarded exposure after crqcYear until retention expiry (0 if protected). */
  readonly exposedYears: number
  /** Initial RFC 3161 token size per document (raw bytes). */
  readonly initialTokenBytes: number
  /** Cumulative timestamp bytes attached to ONE document across its full retention period (including re-timestamps). */
  readonly perDocLifecycleBytes: number
  /** Number of archive re-timestamps added after initial issue. */
  readonly resealCount: number
  /** Annual storage for newly issued tokens alone (bytes/year). */
  readonly annualNewIssueBytes: number
  /** Steady-state total archive token overhead across all retained cohorts (bytes). */
  readonly totalArchiveTokenBytes: number
  /** Delta vs keep-classical steady-state archive storage (bytes). */
  readonly deltaArchiveBytesVsBaseline: number
  readonly events: readonly TimelineEvent[]
  readonly summary: string
}

export interface SimulationOutput {
  readonly input: ScenarioInput
  readonly expiryYear: number
  readonly baselineToken: TokenSizeBreakdown
  readonly targetToken: TokenSizeBreakdown
  readonly allBreakdowns: readonly TokenSizeBreakdown[]
  readonly strategies: readonly StrategyResult[]
  readonly threatDistinction: {
    readonly hndlTitle: string
    readonly hndlTarget: string
    readonly tsaTitle: string
    readonly tsaTarget: string
  }
}

export interface DocumentPreset {
  readonly id: string
  readonly title: string
  readonly domain: string
  readonly retentionYears: number
  readonly annualDocuments: number
  readonly renewIntervalYears: number
  readonly note: string
}
