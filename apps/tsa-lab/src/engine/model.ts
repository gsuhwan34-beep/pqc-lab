import { getSignatureSpec, SIGNATURE_SPECS } from './algorithms'
import type {
  AlgorithmId,
  ScenarioInput,
  SimulationOutput,
  StrategyResult,
  TimelineEvent,
  TokenSizeBreakdown,
} from './types'

/**
 * Transparent RFC 3161 TimeStampToken (CMS SignedData) overhead constants (bytes).
 * These are structural ASN.1/DER framing estimates, NOT measured vendor binaries:
 * - TSTInfo: version, policy OID, SHA-256 MessageImprint, serial, genTime, nonce (~220 B)
 * - CMS SignedData + SignerInfo + ESSCertIDv2 + signedAttrs framing (~380 B)
 * - X.509 certificate metadata (TBS fields, DN, validity, extensions, OIDs) (~420 B)
 */
export const RFC3161_OVERHEAD = {
  tstInfoBytes: 220,
  cmsFramingBytes: 380,
  x509MetadataBytes: 420,
} as const

export function base64Bytes(rawBytes: number): number {
  if (!Number.isFinite(rawBytes) || rawBytes < 0) {
    throw new RangeError('rawBytes must be a non-negative finite number')
  }
  return Math.ceil(rawBytes / 3) * 4
}

/**
 * Estimates a single RFC 3161 TimeStampToken byte size for a given signature algorithm.
 * Assumes homogeneous chain (TSA leaf & issuing CA use the same signature family).
 */
export function estimateTokenSize(
  algorithmId: AlgorithmId,
  embedIntermediateCert: boolean,
): TokenSizeBreakdown {
  const spec = getSignatureSpec(algorithmId)
  const leafCertBytes =
    RFC3161_OVERHEAD.x509MetadataBytes + spec.publicKeyBytes + spec.signatureBytes
  const intermediateCertBytes = embedIntermediateCert ? leafCertBytes : 0
  const totalRawBytes =
    RFC3161_OVERHEAD.tstInfoBytes +
    RFC3161_OVERHEAD.cmsFramingBytes +
    spec.signatureBytes +
    leafCertBytes +
    intermediateCertBytes

  const ecdsaRaw = rawTokenBytes('ecdsa-p256', embedIntermediateCert)
  const rsaRaw = rawTokenBytes('rsa-2048', embedIntermediateCert)

  return {
    algorithmId,
    tstInfoBytes: RFC3161_OVERHEAD.tstInfoBytes,
    cmsFramingBytes: RFC3161_OVERHEAD.cmsFramingBytes,
    tsaSignatureBytes: spec.signatureBytes,
    leafCertBytes,
    intermediateCertBytes,
    totalRawBytes,
    totalBase64Bytes: base64Bytes(totalRawBytes),
    ratioVsEcdsa: Number((totalRawBytes / ecdsaRaw).toFixed(2)),
    ratioVsRsa2048: Number((totalRawBytes / rsaRaw).toFixed(2)),
  }
}

function rawTokenBytes(algorithmId: AlgorithmId, embedIntermediateCert: boolean): number {
  const spec = getSignatureSpec(algorithmId)
  const cert = RFC3161_OVERHEAD.x509MetadataBytes + spec.publicKeyBytes + spec.signatureBytes
  return (
    RFC3161_OVERHEAD.tstInfoBytes +
    RFC3161_OVERHEAD.cmsFramingBytes +
    spec.signatureBytes +
    cert +
    (embedIntermediateCert ? cert : 0)
  )
}

function validateInput(input: ScenarioInput): void {
  const checks: [string, number, number, number][] = [
    ['issueYear', input.issueYear, 2024, 2040],
    ['retentionYears', input.retentionYears, 1, 50],
    ['crqcYear', input.crqcYear, 2026, 2060],
    ['annualDocuments', input.annualDocuments, 1, 100_000_000],
    ['renewIntervalYears', input.renewIntervalYears, 1, 25],
  ]
  for (const [name, value, min, max] of checks) {
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new RangeError(`${name} must be an integer between ${min} and ${max}`)
    }
  }
}

/**
 * Computes periodic re-timestamp years strictly between issueYear and expiryYear.
 */
function resealYears(issueYear: number, expiryYear: number, interval: number): number[] {
  const years: number[] = []
  for (let y = issueYear + interval; y < expiryYear; y += interval) {
    years.push(y)
  }
  return years
}

/**
 * Steady-state archive storage across all active cohorts (age 0 .. retentionYears - 1):
 * A cohort of age a (0..retentionYears-1) carries initial token + floor(a / interval) reseals.
 */
function cohortArchiveBytes(
  annualDocs: number,
  retentionYears: number,
  initialBytes: number,
  resealBytes: number,
  interval: number,
): number {
  let sumPerAnnualUnit = 0
  for (let age = 0; age < retentionYears; age += 1) {
    const reseals = Math.floor(age / interval)
    sumPerAnnualUnit += initialBytes + reseals * resealBytes
  }
  return sumPerAnnualUnit * annualDocs
}

export function simulateTsa(input: ScenarioInput): SimulationOutput {
  validateInput(input)
  const expiryYear = input.issueYear + input.retentionYears
  const baselineToken = estimateTokenSize(input.baselineAlgorithm, input.embedIntermediateCert)
  const targetToken = estimateTokenSize(input.targetAlgorithm, input.embedIntermediateCert)
  const allBreakdowns = SIGNATURE_SPECS.map((s) =>
    estimateTokenSize(s.id, input.embedIntermediateCert),
  )

  const periodicReseals = resealYears(input.issueYear, expiryYear, input.renewIntervalYears)
  const exposedYearsRaw = Math.max(0, expiryYear - Math.max(input.issueYear, input.crqcYear))
  const classicalExposed = expiryYear > input.crqcYear

  // Strategy 1: Keep classical TSA throughout retention
  const keepInitial = baselineToken.totalRawBytes
  const keepLifecycle = keepInitial + periodicReseals.length * baselineToken.totalRawBytes
  const keepArchive = cohortArchiveBytes(
    input.annualDocuments,
    input.retentionYears,
    keepInitial,
    baselineToken.totalRawBytes,
    input.renewIntervalYears,
  )
  const keepEvents: TimelineEvent[] = (
    [
      {
        year: input.issueYear,
        kind: 'issue',
        label: `최초 타임스탬프 (${getSignatureSpec(input.baselineAlgorithm).name})`,
        algorithmId: input.baselineAlgorithm,
        tokenBytes: keepInitial,
      },
      ...periodicReseals.map<TimelineEvent>((year) => ({
        year,
        kind: 'reseal',
        label: `고전 재타임스탬프 (${getSignatureSpec(input.baselineAlgorithm).name})`,
        algorithmId: input.baselineAlgorithm,
        tokenBytes: baselineToken.totalRawBytes,
      })),
      ...(classicalExposed
        ? [
            {
              year: input.crqcYear,
              kind: 'crqc' as const,
              label: 'CRQC 가정 시점 — 고전 TSA 키 위조 위험 구간 시작',
            },
          ]
        : []),
      { year: expiryYear, kind: 'expire', label: `보존 기간 종료 (${input.retentionYears}년)` },
    ] satisfies TimelineEvent[]
  ).sort((a, b) => a.year - b.year)

  // Strategy 2: Existing classical token + PQC archive re-timestamping (RFC 4998 / PAdES-LTA)
  // If CRQC arrives before expiry and before the first periodic reseal, an extra pre-CRQC PQC reseal is required.
  const pqcResealYears = [...periodicReseals]
  const preCrqcTargetYear = input.crqcYear - 1
  const hasPreCrqcReseal = pqcResealYears.some((y) => y < input.crqcYear)
  const canResealBeforeCrqc = preCrqcTargetYear > input.issueYear
  const extra = input.advanceRenewal !== false && classicalExposed && canResealBeforeCrqc && !hasPreCrqcReseal
  if (extra) {
    pqcResealYears.push(preCrqcTargetYear)
    pqcResealYears.sort((a, b) => a - b)
  }
  const resealProtected = !classicalExposed || (canResealBeforeCrqc && pqcResealYears.some((y) => y < input.crqcYear))
  const resealLifecycle = keepInitial + pqcResealYears.length * targetToken.totalRawBytes
  // Every cohort uses the same document-age schedule, including the optional extra renewal.
  const resealArchive = cohortArchiveBytes(
    input.annualDocuments,
    input.retentionYears,
    keepInitial,
    targetToken.totalRawBytes,
    input.renewIntervalYears,
  )
  const extraArchive = extra ? (expiryYear - preCrqcTargetYear) * input.annualDocuments * targetToken.totalRawBytes : 0
  const resealEvents: TimelineEvent[] = (
    [
      {
        year: input.issueYear,
        kind: 'issue',
        label: `기존 발급 유지 (${getSignatureSpec(input.baselineAlgorithm).name})`,
        algorithmId: input.baselineAlgorithm,
        tokenBytes: keepInitial,
      },
      ...pqcResealYears.map<TimelineEvent>((year) => ({
        year,
        kind: 'reseal',
        label: `PQC 아카이브 재봉인 (${getSignatureSpec(input.targetAlgorithm).name})`,
        algorithmId: input.targetAlgorithm,
        tokenBytes: targetToken.totalRawBytes,
      })),
      ...(classicalExposed
        ? [
            {
              year: input.crqcYear,
              kind: 'crqc' as const,
              label: resealProtected
                ? 'CRQC 가정 시점 — 이전 PQC 재봉인으로 존재 시점 입증 유지'
                : 'CRQC 가정 시점 — 재봉인 전에 도달해 보호 실패',
            },
          ]
        : []),
      { year: expiryYear, kind: 'expire', label: `보존 기간 종료 (${input.retentionYears}년)` },
    ] satisfies TimelineEvent[]
  ).sort((a, b) => a.year - b.year)

  // Strategy 3: Issue with PQC TSA from day one
  const pqcInitial = targetToken.totalRawBytes
  const pqcLifecycle = pqcInitial + periodicReseals.length * targetToken.totalRawBytes
  const pqcArchive = cohortArchiveBytes(
    input.annualDocuments,
    input.retentionYears,
    pqcInitial,
    targetToken.totalRawBytes,
    input.renewIntervalYears,
  )
  const pqcEvents: TimelineEvent[] = (
    [
      {
        year: input.issueYear,
        kind: 'issue',
        label: `신규 발급부터 PQC TSA (${getSignatureSpec(input.targetAlgorithm).name})`,
        algorithmId: input.targetAlgorithm,
        tokenBytes: pqcInitial,
      },
      ...periodicReseals.map<TimelineEvent>((year) => ({
        year,
        kind: 'reseal',
        label: `주기적 PQC 재봉인 (${getSignatureSpec(input.targetAlgorithm).name})`,
        algorithmId: input.targetAlgorithm,
        tokenBytes: targetToken.totalRawBytes,
      })),
      ...(classicalExposed
        ? [
            {
              year: input.crqcYear,
              kind: 'crqc' as const,
              label: 'CRQC 가정 시점 — 발급 시점부터 양자 내성 무결성 유지',
            },
          ]
        : []),
      { year: expiryYear, kind: 'expire', label: `보존 기간 종료 (${input.retentionYears}년)` },
    ] satisfies TimelineEvent[]
  ).sort((a, b) => a.year - b.year)

  const strategies: StrategyResult[] = [
    {
      id: 'keep-classical',
      title: '고전 TSA 그대로 유지',
      verdict: classicalExposed ? 'exposed-to-backdating' : 'protected-from-issue',
      vulnerableBeforeExpiry: classicalExposed,
      exposedYears: exposedYearsRaw,
      initialTokenBytes: keepInitial,
      perDocLifecycleBytes: keepLifecycle,
      resealCount: periodicReseals.length,
      annualNewIssueBytes: keepInitial * input.annualDocuments,
      totalArchiveTokenBytes: keepArchive,
      deltaArchiveBytesVsBaseline: 0,
      events: keepEvents,
      summary: classicalExposed
        ? `보존 기간 중 ${exposedYearsRaw}년이 기존 서명을 신뢰하기 어렵다고 가정한 구간과 겹칩니다.`
        : '보존 기간이 가정한 위험 구간과 겹치지 않습니다.',
    },
    {
      id: 'archive-reseal',
      title: '기존 문서 + PQC 아카이브 재봉인',
      verdict: resealProtected ? 'protected-by-reseal' : 'exposed-to-backdating',
      vulnerableBeforeExpiry: !resealProtected,
      exposedYears: resealProtected ? 0 : exposedYearsRaw,
      initialTokenBytes: keepInitial,
      perDocLifecycleBytes: resealLifecycle,
      resealCount: pqcResealYears.length,
      annualNewIssueBytes: keepInitial * input.annualDocuments,
      totalArchiveTokenBytes: resealArchive + extraArchive,
      deltaArchiveBytesVsBaseline: resealArchive + extraArchive - keepArchive,
      events: resealEvents,
      summary: !classicalExposed ? '보존 기간이 가정한 위험 구간과 겹치지 않습니다.'
        : resealProtected
          ? `${pqcResealYears[0]}년에 기존 증거를 검증하고 PQC 타임스탬프를 추가하는 조건입니다.`
          : '가정한 시점 전에 PQC 재봉인이 없습니다. 이후의 갱신만으로 기존 시점의 신뢰를 복구할 수 없습니다.',
    },
    {
      id: 'pqc-from-day-one',
      title: '신규 발급부터 PQC TSA 적용',
      verdict: 'protected-from-issue',
      vulnerableBeforeExpiry: false,
      exposedYears: 0,
      initialTokenBytes: pqcInitial,
      perDocLifecycleBytes: pqcLifecycle,
      resealCount: periodicReseals.length,
      annualNewIssueBytes: pqcInitial * input.annualDocuments,
      totalArchiveTokenBytes: pqcArchive,
      deltaArchiveBytesVsBaseline: pqcArchive - keepArchive,
      events: pqcEvents,
      summary: `발급 시점부터 ${getSignatureSpec(input.targetAlgorithm).name} 서명을 적용합니다. 단일 토큰은 ${baselineToken.totalRawBytes.toLocaleString()} B → ${targetToken.totalRawBytes.toLocaleString()} B(${(targetToken.totalRawBytes / baselineToken.totalRawBytes).toFixed(1)}배)로 커집니다.`,
    },
  ]

  return {
    input,
    expiryYear,
    baselineToken,
    targetToken,
    allBreakdowns,
    strategies,
    threatDistinction: {
      hndlTitle: 'HNDL (지금 수집, 나중 해독)',
      hndlTarget: '지금 수집한 암호문이 미래에 해독될 수 있다는 기밀성 문제입니다.',
      tsaTitle: 'TSA 장기 무결성 (과거 시점 위조)',
      tsaTarget: '시간이 지나도 문서가 존재했던 시점을 입증할 수 있도록 증거를 검증하고 갱신하는 문제입니다.',
    },
  }
}

export function formatBytes(bytes: number): string {
  const abs = Math.abs(bytes)
  const sign = bytes < 0 ? '-' : ''
  if (abs < 1024) return `${sign}${Math.round(abs).toLocaleString()} B`
  if (abs < 1024 ** 2) return `${sign}${(abs / 1024).toFixed(1)} KB`
  if (abs < 1024 ** 3) return `${sign}${(abs / 1024 ** 2).toFixed(1)} MB`
  if (abs < 1024 ** 4) return `${sign}${(abs / 1024 ** 3).toFixed(2)} GB`
  return `${sign}${(abs / 1024 ** 4).toFixed(2)} TB`
}
