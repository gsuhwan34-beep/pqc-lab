/**
 * Pure deterministic RFC 3161 TSA PQC long-term integrity engine.
 * No React, DOM, network, or localStorage dependencies.
 */
export { SIGNATURE_SPECS, getSignatureSpec } from './algorithms'
export { DOCUMENT_PRESETS, DEFAULT_SCENARIO } from './presets'
export { RFC3161_OVERHEAD, base64Bytes, estimateTokenSize, simulateTsa, formatBytes } from './model'
export type {
  AlgorithmId,
  DocumentPreset,
  IntegrityVerdict,
  ScenarioInput,
  SignatureFamily,
  SignatureSpec,
  SimulationOutput,
  StrategyId,
  StrategyResult,
  TimelineEvent,
  TokenSizeBreakdown,
} from './types'
