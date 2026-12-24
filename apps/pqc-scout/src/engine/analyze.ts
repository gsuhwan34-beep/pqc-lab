import { certificateRisk, countRisks, expectsKeySize, nativeAsset, nativeMarker } from './algorithms'
import { importAlgorithm, importProtocol, readSize } from './import-algorithms'
import { diagnostics, inventory, object, property, string } from './inventory'
import type { Entry, JsonObject, ReportIssue } from './inventory'
import { calculateSizeImpacts } from './sizes'
import type { SizeLimits } from './sizes'
import type { CbomAnalysis, ImportedAsset } from './types'

function publicKey(entry: Entry, algorithm?: ImportedAsset): ImportedAsset {
  const key = object(entry.crypto.relatedCryptoMaterialProperties)
  return {
    name: '공개키', assetType: 'related-crypto-material', algorithm: algorithm?.algorithm ?? null,
    keyBits: readSize(key?.size) ?? algorithm?.keyBits, curve: algorithm?.curve, location: entry.location,
    risk: algorithm?.risk ?? 'manual-review', status: algorithm?.status ?? 'manual-review-required',
    usage: algorithm?.usage ?? 'config',
  }
}

function certificate(entry: Entry, key?: ImportedAsset, signature?: ImportedAsset): ImportedAsset {
  const risk = certificateRisk(key?.algorithm ?? undefined, signature?.name)
  return {
    name: 'X.509', assetType: 'certificate', location: entry.location, usage: 'certificate',
    algorithm: key?.algorithm ?? null, keyBits: key?.keyBits, curve: key?.curve, risk,
    publicKeyAlgorithm: key?.algorithm ?? undefined, signatureAlgorithm: signature?.name,
    status: risk === 'manual-review' ? 'manual-review-required' : 'detected',
  }
}

function scanInventory(root: JsonObject, analysis: CbomAnalysis, error: ReportIssue, warn: ReportIssue) {
  const { entries, byRef } = inventory(root, error)
  analysis.componentCount = entries.length
  const resolved = new Map<Entry, ImportedAsset>()
  const signatures = new Set<Entry>()
  const sizedAlgorithms = new Set<Entry>()
  let nativeCount = 0
  const reference = (source: Entry, ref: unknown, types: string[]): Entry | undefined => {
    const id = string(ref)
    if (!id) return
    const target = byRef.get(id)
    if (target && types.includes(string(target.crypto.assetType) ?? '')) return target
    warn('unresolved-reference', source.location)
  }

  // Resolve in passes, independent of component order. No recursion through untrusted refs.
  for (const entry of entries) {
    const { node, crypto, location } = entry
    if (node.type === 'cryptographic-asset') analysis.cryptoAssetCount++
    const marker = nativeMarker(string(node.name) ?? '') ?? (property(node, /^(?:pqc-scout:)?usage$/i) === 'native-wrapper' ? 'JNI / native' : undefined)
    if (marker) {
      nativeCount++
      resolved.set(entry, { ...nativeAsset(marker), location })
      warn('native-review-required', location)
    } else if (crypto.assetType === 'algorithm') {
      const asset = importAlgorithm(entry)
      resolved.set(entry, asset)
      if (!asset.algorithm) warn('unknown-algorithm', location)
    } else if (crypto.assetType === 'protocol') {
      resolved.set(entry, importProtocol(entry))
      const refs = object(crypto.protocolProperties)?.cryptoRefArray
      if (Array.isArray(refs)) for (const ref of refs) reference(entry, ref, ['algorithm', 'certificate', 'related-crypto-material'])
    }
  }

  for (const entry of entries) {
    const key = object(entry.crypto.relatedCryptoMaterialProperties)
    // Never project names, values, properties or identifiers from passwords, seeds, or private keys.
    if (entry.crypto.assetType !== 'related-crypto-material' || key?.type !== 'public-key' || resolved.has(entry)) continue
    const target = reference(entry, key.algorithmRef, ['algorithm'])
    const asset = publicKey(entry, target && resolved.get(target))
    if (target && asset.keyBits) sizedAlgorithms.add(target)
    if (!target && !asset.keyBits) warn('missing-key-size', entry.location)
    if (!asset.algorithm) warn('unknown-algorithm', entry.location)
    resolved.set(entry, asset)
  }

  for (const entry of entries) {
    if (entry.crypto.assetType !== 'certificate' || resolved.has(entry)) continue
    const data = object(entry.crypto.certificateProperties)
    const key = reference(entry, data?.subjectPublicKeyRef, ['related-crypto-material', 'algorithm'])
    const signature = reference(entry, data?.signatureAlgorithmRef, ['algorithm'])
    if (signature) signatures.add(signature)
    const asset = certificate(entry, key && resolved.get(key), signature && resolved.get(signature))
    if (!asset.publicKeyAlgorithm || !asset.signatureAlgorithm) warn('missing-certificate-details', entry.location)
    resolved.set(entry, asset)
  }

  for (const entry of entries) {
    const asset = resolved.get(entry)
    if (!asset) continue
    if (asset.assetType === 'algorithm' && asset.algorithm && expectsKeySize(asset.algorithm)
      && !asset.keyBits && !signatures.has(entry) && !sizedAlgorithms.has(entry)) warn('missing-key-size', entry.location)
    analysis.assets.push(asset)
  }
  const has = (type: string) => analysis.assets.some(asset => asset.assetType === type)
  if (!analysis.cryptoAssetCount) warn('no-crypto-assets', '$.components')
  if (!has('certificate')) warn('missing-certificate', '$.components')
  if (!has('protocol')) warn('missing-protocol', '$.components')
  if (!nativeCount && property(root, /^pqc-scout:native-reviewed$/) !== 'true') warn('native-coverage-unknown', '$')
  analysis.riskCounts = countRisks(analysis.assets)
}

/**
 * Import an untrusted JSON string without returning its raw contents. Structural errors
 * make valid=false. Blind spots concern coverage and never invalidate a well-formed BOM.
 * Size scenarios are available even when the input cannot be decoded.
 */
export function analyzeCbom(input: string, limits: Partial<SizeLimits> = {}): CbomAnalysis {
  const analysis: CbomAnalysis = {
    valid: false, specVersion: null, componentCount: 0, cryptoAssetCount: 0,
    assets: [], riskCounts: countRisks([]), errors: [], blindSpots: [], sizeImpacts: calculateSizeImpacts(limits),
  }
  const error = diagnostics(analysis.errors)
  let root: JsonObject | undefined
  try {
    root = object(JSON.parse(input.replace(/^\uFEFF/, '')))
  } catch {
    error('invalid-json', '$')
    return analysis
  }
  if (!root) {
    error('invalid-root', '$')
    return analysis
  }
  if (root.bomFormat !== 'CycloneDX') error('invalid-format', '$.bomFormat')
  if (root.specVersion === '1.6' || root.specVersion === '1.7') analysis.specVersion = root.specVersion
  else error('unsupported-version', '$.specVersion')
  if (!Array.isArray(root.components)) error('invalid-components', '$.components')
  else if (analysis.specVersion && root.bomFormat === 'CycloneDX') {
    scanInventory(root, analysis, error, diagnostics(analysis.blindSpots))
  }
  analysis.valid = !analysis.errors.length
  return analysis
}
