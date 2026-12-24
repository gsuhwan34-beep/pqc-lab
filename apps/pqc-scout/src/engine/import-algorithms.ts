import {
  algorithmAsset, algorithmName, curveInfo, defaultUsage, expectsKeySize,
  parseAlgorithm, publicOids, signatureOids,
} from './algorithms'
import type { AlgorithmInfo } from './algorithms'
import { object, property, string } from './inventory'
import type { Entry } from './inventory'
import type { ImportedAsset, Usage } from './types'

export function readSize(...values: unknown[]): number | undefined {
  for (const value of values) {
    const s = typeof value === 'number' ? String(value) : string(value)
    if (!s) continue
    const match = /^([1-9]\d{1,6})(?:\s*[- ]?bits?)?$/i.exec(s)
    if (match) return Number(match[1])
  }
}

function usageOf(entry: Entry, info?: AlgorithmInfo): Usage {
  const usage = property(entry.node, /^pqc-scout:usage$/)
  if (usage && ['config', 'key-exchange', 'signature', 'hash', 'symmetric'].includes(usage)) return usage as Usage
  switch (object(entry.crypto.algorithmProperties)?.primitive) {
    case 'signature': return 'signature'
    case 'hash': return 'hash'
    case 'kem': case 'pke': case 'key-agree': return 'key-exchange'
    case 'block-cipher': case 'stream-cipher': case 'ae': return 'symmetric'
    default: return info ? defaultUsage(info.algorithm) : 'config'
  }
}

const sigNames = new Map(Object.values(signatureOids).map(name => [name.toLowerCase(), name]))

function identifier(value: string): AlgorithmInfo | undefined {
  const direct = parseAlgorithm(value)
  if (direct) return direct
  // Some producers include a mode, padding, or explanatory suffix.
  const prefix = /^(RSA|ECDSA|ECDH|ECC|DSA|FFDH|DH|AES|ARIA|SEED|LEA|ML-KEM|ML-DSA|SLH-DSA)(?:\b|_)/i.exec(value)
  if (!prefix) return
  const bits = /(?:^|[\s(_-])(\d{3,5})(?:[- ]?bits?)?(?:\b|_)/i.exec(value)?.[1]
  if (bits) {
    const sized = parseAlgorithm(prefix[1] + '-' + bits)
    if (sized) return sized
  }
  return parseAlgorithm(prefix[1])
}

function parameterized(info: AlgorithmInfo, parameter?: string): AlgorithmInfo {
  if (!parameter || info.parameterSet || info.keyBits) return info
  const parsed = parseAlgorithm(info.algorithm + '-' + parameter)
  if (parsed) return parsed
  const full = parseAlgorithm(parameter)
  return full?.algorithm === info.algorithm ? full : info
}

export function importAlgorithm(entry: Entry): ImportedAsset {
  const { node, crypto, location } = entry
  const props = object(crypto.algorithmProperties) ?? {}
  const name = string(node.name) ?? ''
  const oid = string(crypto.oid) ?? ''
  const mapped = signatureOids[oid] ?? publicOids[oid]
  const oidName = typeof mapped === 'string' ? mapped : ''
  const family = string(props.algorithmFamily) ?? ''
  const parameter = string(props.parameterSetIdentifier)
  let info = identifier(name) ?? identifier(family) ?? parseAlgorithm(oidName)
  const named = curveInfo(string(props.ellipticCurve) ?? '') ?? curveInfo(string(props.curve) ?? '')
    ?? curveInfo(parameter ?? '') ?? curveInfo(name.split(/[\s()]/).filter(Boolean).at(-1) ?? '')
  if (named && (!info || ['ECC', 'ECDSA', 'ECDH', 'EC-KCDSA', 'EdDSA'].includes(info.algorithm))) {
    info = { ...named, algorithm: info?.algorithm ?? named.algorithm }
  }
  if (!info) return {
    name: '미식별 알고리즘', algorithm: null, assetType: 'algorithm', usage: usageOf(entry),
    location, status: 'manual-review-required', risk: 'manual-review',
  }

  info = parameterized(info, parameter)
  if (expectsKeySize(info.algorithm) && !info.keyBits) {
    // Accept common producer extensions as well as the standard parameterSetIdentifier.
    const keyBits = readSize(props.keySize, props.keyLength, props.keySizeBits, crypto.keySize,
      node.keySize, property(node, /(?:^|[:._-])key[._-]?(?:length|size|bits)(?:[._-]?bits)?$/i), parameter)
    if (keyBits) info = parseAlgorithm(info.algorithm + '-' + keyBits) ?? { ...info, keyBits }
  }
  const asset = algorithmAsset(info, usageOf(entry, info))
  const signature = sigNames.get(name.toLowerCase()) ?? sigNames.get(oidName.toLowerCase())
  if (signature && /^(?:sha1|md5)with/i.test(signature)) asset.risk = 'legacy'
  return { ...asset, location, name: signature ?? algorithmName(info) }
}

export function importProtocol(entry: Entry): ImportedAsset {
  const props = object(entry.crypto.protocolProperties) ?? {}
  const version = string(props.version) ?? string(entry.node.name)?.match(/^(?:TLS|SSL)v?\s*(\d\.\d)$/i)?.[1]
  const safeVersion = version && /^(?:SSLv[23]|\d{1,2}(?:\.\d{1,2})?)$/.test(version) ? version : undefined
  const kind = string(props.type)?.toLowerCase()
  const tls = kind === 'tls' || /^TLS\b/i.test(string(entry.node.name) ?? '')
  const protocol = tls ? 'TLS' : kind && /^(?:ssh|ipsec|ike|sstp|wpa)$/.test(kind) ? kind.toUpperCase() : '프로토콜'
  return {
    location: entry.location, assetType: 'protocol', usage: 'config', status: 'detected',
    algorithm: null, name: [protocol, safeVersion].filter(Boolean).join(' '), protocolVersion: safeVersion,
    risk: (tls && /^(?:1|1\.0|1\.1)$/.test(safeVersion ?? '')) || safeVersion?.startsWith('SSL') ? 'legacy' : 'informational',
  }
}
