import { algorithmAsset, curveInfo, parseAlgorithm } from './algorithms'
import type { Token } from './lexer'
import type { Emit } from './rules'

function protocol(version: string | undefined, line: number, signal: string, emit: Emit) {
  const obsolete = version === '1.0' || version === '1.1' || version?.startsWith('SSL')
  emit({
    name: version?.startsWith('SSL') ? version : version ? 'TLS ' + version : 'TLS',
    algorithm: null, assetType: 'protocol', usage: 'config', status: 'detected',
    risk: obsolete ? 'legacy' : 'informational', protocolVersion: version,
  }, line, signal, 'high')
}

export function detectConfig(tokens: Token[], i: number, emit: Emit): number | undefined {
  const { value, kind, line } = tokens[i]
  if (kind !== 'word') return
  if (value === 'egov-crypto' && tokens[i - 1]?.value === '<' && tokens[i + 1]?.value === ':') {
    emit({
      name: 'egov-crypto', algorithm: null, assetType: 'configuration',
      usage: 'config', status: 'detected', risk: 'informational',
    }, line, 'egov-crypto XML', 'high')
    return i + 2
  }
  const apache = /^SSLOpenSSLConfCmd$/i.test(value)
  const directive = apache ? tokens[i + 1]?.value : value
  const isCurve = apache ? /^(?:Curves|Groups)$/i.test(directive) : /^ssl_ecdh_curve$/i.test(directive)
  const isProtocol = apache ? /^Protocol$/i.test(directive) : /^(?:SSLProtocol|ssl_protocols)$/i.test(directive)
  if (!isCurve && !isProtocol) return
  const first = i + (apache ? 2 : 1)
  const name = apache ? 'SSLOpenSSLConfCmd ' + directive : value
  let end = first
  const nginx = value.includes('_')
  while (end < Math.min(tokens.length, first + 100) && !/^[;{}]$/.test(tokens[end].value)
    && (tokens[end].line === line || (nginx && !/^(?:ssl_|location|listen)/i.test(tokens[end].value)))) end++
  const args = tokens.slice(first, end).map(t => t.value)
  if (isCurve) {
    let found = false
    for (const arg of args) {
      for (const item of arg.split(/[\s:,]+/)) {
        const curve = curveInfo(item)
        if (curve) {
          emit(algorithmAsset({ ...curve, algorithm: 'ECDH' }, 'key-exchange'), line, name, 'high')
          found = true
        } else if (/^X25519MLKEM768$/i.test(item)) {
          emit(algorithmAsset(curveInfo('X25519')!), line, name, 'high')
          emit(algorithmAsset(parseAlgorithm('ML-KEM-768')!), line, name, 'high')
          found = true
        }
      }
    }
    if (!found) emit({
      name: 'TLS groups', algorithm: null, assetType: 'configuration',
      usage: 'config', status: 'detected', risk: 'informational',
    }, line, name, 'medium')
  } else {
    const enabled = new Set<string>()
    const raw = args.join(' ').replace(/\s*\.\s*/g, '.').replace(/([+-])\s+/g, '$1')
    for (const match of raw.matchAll(/(?:^|[\s,])([+-]?)(SSLv[23]|TLSv1(?:\.[0-3])?|all)(?=$|[\s,])/gi)) {
      const version = /^ssl/i.test(match[2]) ? 'SSLv' + match[2].at(-1)
        : /^all$/i.test(match[2]) ? 'all' : match[2].slice(4) || '1.0'
      if (version === 'all') {
        if (match[1] === '-') enabled.clear()
      } else if (match[1] === '-') enabled.delete(version)
      else enabled.add(version)
    }
    if (!enabled.size) protocol(undefined, line, name, emit)
    for (const version of enabled) protocol(version, line, name, emit)
  }
  return end - 1
}
