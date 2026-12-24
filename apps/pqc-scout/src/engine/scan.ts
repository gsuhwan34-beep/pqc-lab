import { certificateRisk, countRisks, parseAlgorithm } from './algorithms'
import { parsePemCertificate } from './certificates'
import { detectConfig } from './config'
import { countDiscarded, excludedPath, rejectedReason, tokenize } from './lexer'
import { detectCode, detectNative } from './rules'
import type { Emit } from './rules'
import type { Exclusion, ExclusionReason, Finding, ScanResult, SourceFile } from './types'

/** Local, deterministic scan. No network, DOM, storage, or process access. */
export function scanFiles(files: readonly SourceFile[]): ScanResult {
  const findings: Finding[] = []
  const exclusions: Exclusion[] = []
  const skippedFiles: ScanResult['skippedFiles'] = []
  const warnings: ScanResult['warnings'] = []
  const excludedByReason: Record<ExclusionReason, number> = {
    'test-path': 0, 'documentation-path': 0, comment: 0, 'html-attribute': 0,
    'non-crypto-seed': 0, identifier: 0, 'unrelated-context': 0,
  }

  for (const file of files) {
    const path = file.path.replaceAll('\\', '/').replace(/[\r\n\0]/g, '').replace(/[?#].*$/, '') || 'input'
    const text = file.content.replace(/\r\n?/g, '\n')
    const reject = (line: number, reason: ExclusionReason) => {
      excludedByReason[reason]++
      exclusions.push({ path, line, reason })
    }
    const skip = excludedPath(path)
    if (skip) {
      skippedFiles.push({ path, reason: skip })
      countDiscarded(text, 1, skip, reject)
      continue
    }

    const tokens = tokenize(text, reject)
    const nativeLines = new Set<string>()
    const nativeAliases = new Map<string, string>()
    const emit: Emit = (asset, line, signal, confidence) => {
      if (asset.assetType === 'native-wrapper') {
        const key = line + '/' + asset.name
        if (nativeLines.has(key)) return
        nativeLines.add(key)
      }
      const evidence = signal === asset.name ? signal : signal + ' · ' + asset.name
      findings.push({ ...asset, id: 'finding-' + (findings.length + 1), path, line, evidence, confidence })
    }

    for (let i = 0; i < tokens.length; i++) {
      const { kind, value, line } = tokens[i]
      if (kind === 'certificate') {
        const certificate = parsePemCertificate(value)
        if (!certificate) {
          warnings.push({ path, line, code: 'invalid-certificate' })
          continue
        }
        const info = parseAlgorithm(certificate.publicKeyAlgorithm)
        const risk = certificateRisk(info?.algorithm, certificate.signatureAlgorithm)
        const { keyBits, curve } = certificate
        findings.push({
          id: 'finding-' + (findings.length + 1), path, line, assetType: 'certificate',
          name: 'X.509', algorithm: info?.algorithm ?? null, usage: 'certificate', confidence: 'high',
          status: risk === 'manual-review' ? 'manual-review-required' : 'detected',
          evidence: ['X.509', certificate.publicKeyAlgorithm, keyBits && keyBits + ' bit', certificate.signatureAlgorithm].filter(Boolean).join(' · '),
          risk, keyBits, curve, certificate,
        })
        continue
      }
      if (kind === 'symbol') continue
      const consumed = detectNative(tokens, i, emit, nativeAliases) ?? detectConfig(tokens, i, emit)
      if (consumed !== undefined) {
        i = consumed
        continue
      }
      if (!detectCode(tokens, i, emit)) {
        const reason = rejectedReason(value)
        if (reason) reject(line, reason)
      }
    }
  }
  return {
    findings, riskCounts: countRisks(findings), fileCount: files.length,
    scannedFileCount: files.length - skippedFiles.length, skippedFiles,
    excludedFalsePositives: exclusions.length, exclusions, excludedByReason, warnings,
  }
}
