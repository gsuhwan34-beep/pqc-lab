/**
 * Browser-only, synchronous engine. Functions do not read files, persist input,
 * call a network service, or import React. Only the UI chooses files and saves exports.
 *
 * Mode A — scanFiles(files) returns one finding per observation with 1-based lines.
 * Use finding.name for display, algorithm for grouping and status for manual review.
 * A native wrapper always has algorithm === null. excludedFalsePositives counts
 * rejected candidates, not files. Warnings include unreadable PEM certificates.
 *
 * Mode B — analyzeCbom(json, limits?) returns normalized assets, structural errors,
 * coverage blind spots, and independent size scenarios. valid concerns structure.
 * Source findings and CBOM component counts differ because certificate references
 * are represented as additional components. Do not sum both inventories.
 *
 * generateCbom(report) and generateSarif(report) return plain objects. Serialize
 * with JSON.stringify(result, null, 2) when the user elects to save a file.
 * calculateSizeImpacts(limits?) is cheap to rerun on limit edits. Values must be
 * nonnegative safe integers in bytes. Invalid numbers throw RangeError.
 */
export { scanFiles } from './scan'
export { analyzeCbom } from './analyze'
export { generateCbom, generateSarif } from './export'
export { parsePemCertificate } from './certificates'
export { base64Size, calculateSizeImpacts, DEFAULT_LIMITS, SIZE_PROFILES } from './sizes'
export { CODE_SAMPLES, CBOM_SAMPLES } from './samples'
export type { CbomComponent, CycloneDxBom, SarifLog } from './export'
export type { LimitCheck, SizeImpact, SizeLimits } from './sizes'
export type {
  Algorithm, Asset, AssetType, CbomAnalysis, CbomSample, CertificateInfo, CodeSample,
  Confidence, Diagnostic, Exclusion, ExclusionReason, Finding, FindingStatus, ImportedAsset,
  IssueCode, Risk, RiskCounts, ScanResult, SourceFile, Usage,
} from './types'
