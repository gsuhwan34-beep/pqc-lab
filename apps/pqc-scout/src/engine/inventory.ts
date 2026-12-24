import type { Diagnostic, IssueCode } from './types'

export type JsonObject = Record<string, unknown>

export function object(value: unknown): JsonObject | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as JsonObject : undefined
}

export function string(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export function property(node: JsonObject, pattern: RegExp): string | undefined {
  if (!Array.isArray(node.properties)) return
  for (const item of node.properties) {
    const prop = object(item)
    if (prop && pattern.test(string(prop.name) ?? '')) return string(prop.value)
  }
}

export type ReportIssue = (code: IssueCode, location: string) => void

const messages: Record<IssueCode, string> = {
  'invalid-json': 'JSON을 읽을 수 없습니다. 괄호와 따옴표를 확인해 주세요.',
  'invalid-root': '최상위 값은 JSON 객체여야 합니다.',
  'invalid-format': 'bomFormat은 CycloneDX여야 합니다.',
  'unsupported-version': 'specVersion에 1.6 또는 1.7 문자열을 지정해 주세요.',
  'invalid-components': '이 분석에는 components 배열이 필요합니다.',
  'invalid-component': '구성요소에 유효한 type과 name이 필요합니다.',
  'invalid-crypto-properties': '암호 자산의 type, cryptoProperties, assetType 및 하위 속성 형식을 확인해 주세요.',
  'invalid-bom-ref': 'bom-ref는 비어 있지 않은 문자열이어야 합니다.',
  'duplicate-bom-ref': '같은 bom-ref가 여러 곳에서 선언되어 참조 대상을 식별할 수 없습니다.',
  'no-crypto-assets': '암호 자산 선언이 없습니다. 일반 소프트웨어 목록만 제공되었는지 확인해 주세요.',
  'missing-key-size': '키 길이나 곡선을 확인할 수 없습니다. 실제 설정과 공개키 정보를 확인해 주세요.',
  'missing-certificate': '인증서 자산이 없습니다. 인증서 조사 범위를 확인해 주세요.',
  'missing-protocol': '프로토콜 자산이 없습니다. TLS 등 통신 구성을 조사했는지 확인해 주세요.',
  'native-review-required': '네이티브 모듈의 내부 알고리즘은 공급자 자료와 실행 설정으로 확인해 주세요.',
  'native-coverage-unknown': 'JNI 및 동적 로딩 경로의 조사 여부를 확인할 수 없습니다.',
  'unresolved-reference': '참조 대상이 없거나 중복되었거나 자산 종류가 일치하지 않습니다.',
  'unknown-algorithm': '제공된 정보로 알고리즘을 분류할 수 없습니다.',
  'missing-certificate-details': '인증서의 공개키 또는 발급자 서명 정보를 확인할 수 없습니다.',
}

export function diagnostics(list: Diagnostic[]): ReportIssue {
  return (code, location) => { list.push({ code, location, message: messages[code] }) }
}

export interface Entry {
  node: JsonObject
  crypto: JsonObject
  location: string
  ref?: string
}

const assetFields = new Map([
  ['algorithm', 'algorithmProperties'], ['certificate', 'certificateProperties'],
  ['protocol', 'protocolProperties'], ['related-crypto-material', 'relatedCryptoMaterialProperties'],
])

/** Check identifiers across the BOM, including evidence, metadata, services, and nested components. */
function duplicateRefs(root: JsonObject, error: ReportIssue): Set<string> {
  const seen = new Set<string>()
  const duplicates = new Set<string>()
  const pending: [unknown, string][] = [[root, '$']]
  while (pending.length) {
    const [node, path] = pending.pop()!
    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) pending.push([node[i], path + '[' + i + ']'])
      continue
    }
    const obj = object(node)
    if (!obj) continue
    if ('bom-ref' in obj) {
      const ref = string(obj['bom-ref'])
      if (!ref) error('invalid-bom-ref', path)
      else if (seen.has(ref)) {
        duplicates.add(ref)
        error('duplicate-bom-ref', path)
      } else seen.add(ref)
    }
    for (const [key, child] of Object.entries(obj)) {
      if (child && typeof child === 'object') {
        // Diagnostics contain structural labels only, never arbitrary input keys.
        const label = /^(?:components?|metadata|services|evidence|occurrences|tools|vulnerabilities|formulation|annotations|definitions|licenses|properties)$/.test(key) ? key : '*'
        pending.push([child, path + '.' + label])
      }
    }
  }
  return duplicates
}

function checkCrypto(entry: Entry, error: ReportIssue) {
  const { node, crypto, location } = entry
  if (node.type !== 'cryptographic-asset' && !('cryptoProperties' in node)) return
  const field = assetFields.get(string(crypto.assetType) ?? '')
  if (node.type !== 'cryptographic-asset' || !field || (field in crypto && !object(crypto[field]))) {
    error('invalid-crypto-properties', location)
    return
  }
  const values = object(crypto[field])
  if (values && (['primitive', 'curve', 'ellipticCurve', 'algorithmFamily', 'parameterSetIdentifier',
    'subjectPublicKeyRef', 'signatureAlgorithmRef', 'algorithmRef', 'type', 'version']
    .some(key => key in values && typeof values[key] !== 'string')
    || ('size' in values && (!Number.isSafeInteger(values.size) || Number(values.size) < 0)))) {
    error('invalid-crypto-properties', location + '.cryptoProperties.' + field)
  }
}

/** Focused structural checks. A components array is an importer prerequisite. */
export function inventory(root: JsonObject, error: ReportIssue) {
  const duplicates = duplicateRefs(root, error)
  const entries: Entry[] = []
  const byRef = new Map<string, Entry>()
  const pending: [unknown, string][] = []
  function enqueue(list: unknown, path: string) {
    if (!Array.isArray(list)) {
      error('invalid-components', path)
      return
    }
    for (let i = list.length - 1; i >= 0; i--) pending.push([list[i], path + '[' + i + ']'])
  }
  enqueue(root.components, '$.components')
  const subject = object(root.metadata)?.component
  if (subject !== undefined) pending.push([subject, '$.metadata.component'])
  while (pending.length) {
    const [value, location] = pending.pop()!
    const node = object(value)
    if (!node || !string(node.name) || !string(node.type)) error('invalid-component', location)
    if (!node) continue
    const ref = string(node['bom-ref'])
    const entry = { node, location, ref, crypto: object(node.cryptoProperties) ?? {} }
    checkCrypto(entry, error)
    entries.push(entry)
    if (ref && !duplicates.has(ref)) byRef.set(ref, entry)
    if ('components' in node) enqueue(node.components, location + '.components')
  }
  return { entries, byRef }
}
