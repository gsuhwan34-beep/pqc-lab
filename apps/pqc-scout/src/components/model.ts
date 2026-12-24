import type {
  Asset, CbomAnalysis, Confidence, Diagnostic, Exclusion, ExclusionReason, IssueCode, Risk, SizeImpact, SizeLimits, SourceFile, Usage,
} from '../engine'

/** Display labels and small derivations over engine results. No DOM access. */

export const RISK_ORDER: readonly Risk[] = [
  'manual-review', 'quantum-vulnerable', 'legacy', 'quantum-strength-review', 'post-quantum', 'informational',
]

export const RISKS: Record<Risk, { label: string, hint: string }> = {
  'manual-review': { label: '수동 확인 필요', hint: '내부 알고리즘을 코드로 알 수 없는 모듈' },
  'quantum-vulnerable': { label: '양자 전환 대상', hint: 'RSA·ECC·KCDSA 등 공개키 암호' },
  legacy: { label: '구형 암호', hint: 'MD5·SHA-1 등, 양자와 별개로 교체' },
  'quantum-strength-review': { label: '강도 검토', hint: 'AES-128, 내부 정책에 따라 판단' },
  'post-quantum': { label: '양자내성암호', hint: 'NIST 표준과 국내 KpqC 알고리즘' },
  informational: { label: '참고', hint: '대칭키·해시·통신 설정' },
}

export const USAGES: Record<Usage, string> = {
  'key-exchange': '키 교환·암호화',
  signature: '전자서명',
  symmetric: '대칭키 암호화',
  hash: '해시',
  certificate: '인증서',
  config: '키 생성·설정',
  'native-wrapper': '외부 모듈',
}

/** Protocols and framework settings share the engine's "config" usage with key generation. */
export function usageLabel(asset: Pick<Asset, 'assetType' | 'usage'>): string {
  if (asset.assetType === 'protocol') return '통신 설정'
  if (asset.assetType === 'configuration') return '프레임워크 설정'
  return USAGES[asset.usage]
}

export const CONFIDENCES: Record<Confidence, string> = { high: '높음', medium: '보통', low: '낮음' }

export const EXCLUSIONS: Record<ExclusionReason, { label: string, why: string }> = {
  comment: { label: '주석', why: '실행되지 않는 설명과 옛 코드입니다.' },
  'html-attribute': { label: 'HTML 접근성 속성', why: 'aria-label의 aria는 국산 암호 ARIA가 아닙니다.' },
  'non-crypto-seed': { label: '일반 변수 seed', why: '난수 초깃값 이름입니다. 국산 암호 SEED를 호출하지 않습니다.' },
  identifier: { label: '이름만 비슷한 식별자', why: '문서 링크나 라벨에 쓴 변수 이름입니다.' },
  'unrelated-context': { label: '암호 호출이 아닌 문맥', why: '알고리즘 이름이 있지만 암호 API나 설정과 연결되지 않습니다.' },
  'test-path': { label: '테스트 경로', why: '운영 코드와 섞이지 않도록 테스트 파일을 뺐습니다.' },
  'documentation-path': { label: '문서·예제 경로', why: '설명 문서와 예제 폴더에 적힌 코드입니다.' },
}

const names = String.raw`rsa|ecdsa|ecdh|ecc|eddsa|ec-?kcdsa|kcdsa|dsa|md5|sha-?(?:1|224|256|384|512)|3des|desede|des|rc4|aes(?:-?\d{3})?|aria|seed|lea|ml-?kem|ml-?dsa|slh-?dsa|haetae|aimer|smaug-?t|ntru\+?`
const tokenPatterns: Partial<Record<ExclusionReason, string>> = {
  'html-attribute': String.raw`\baria-[a-z]+\b`,
  'non-crypto-seed': String.raw`\bseed\b`,
  identifier: String.raw`\b(?:${names})[_-][a-z]\w*`,
}
const anyToken = String.raw`\baria-[a-z]+\b|(?<![\w])(?:[\w]+with)?(?:${names})(?:[_-]?[\w]+)*`

export interface RejectedCandidate extends Exclusion {
  /** Recognized token only, so the report never repeats a whole source line. */
  token?: string
}

/** Finds the rejected word again in the files still held in memory. The engine reports only its position. */
export function rejectedCandidates(files: readonly SourceFile[], exclusions: readonly Exclusion[]): RejectedCandidate[] {
  const lines = new Map<string, string[]>()
  for (const file of files) if (!lines.has(file.path)) lines.set(file.path, splitLines(file.content))
  // Minified files put thousands of candidates on one line, so each line is searched once.
  const found = new Map<string, { words: string[], next: number }>()
  return exclusions.map(exclusion => {
    const key = [exclusion.path, exclusion.line, exclusion.reason].join('\0')
    let entry = found.get(key)
    if (!entry) {
      const text = lines.get(exclusion.path)?.[exclusion.line - 1] ?? ''
      entry = { words: text.match(new RegExp(tokenPatterns[exclusion.reason] ?? anyToken, 'gi')) ?? [], next: 0 }
      found.set(key, entry)
    }
    const word = entry.words[Math.min(entry.next++, entry.words.length - 1)]
    return { ...exclusion, token: word?.slice(0, 48) }
  })
}

export function splitLines(text: string): string[] {
  return text.split(/\r\n?|\n/)
}

/** Lines around a finding, for the screen only. Long key or certificate data is not repeated. */
export function excerpt(files: readonly SourceFile[], path: string, line: number, around = 2): { line: number, text: string }[] {
  const file = files.find(f => f.path === path)
  if (!file) return []
  const all = splitLines(file.content)
  const from = Math.max(1, line - around)
  return all.slice(from - 1, line + around).map((text, i) => ({
    line: from + i,
    text: /^\s*[A-Za-z0-9+/=]{48,}\s*$/.test(text) ? '(긴 데이터 생략)' : text.length > 200 ? text.slice(0, 200) + ' …' : text,
  }))
}

export type CoverageState = 'ok' | 'gap' | 'unknown'
export interface CoverageRow {
  id: string
  label: string
  state: CoverageState
  verdict: string
  /** What to do next. Present only when something is missing. */
  message?: string
  places: string[]
}

const coverageRows: { id: string, label: string, ok: string, codes: Partial<Record<IssueCode, string>> }[] = [
  { id: 'assets', label: '암호 자산', ok: '선언됨', codes: { 'no-crypto-assets': '선언 없음', 'unknown-algorithm': '분류 불가' } },
  { id: 'keys', label: '키 길이·곡선', ok: '누락 없음', codes: { 'missing-key-size': '누락' } },
  { id: 'certificates', label: '인증서', ok: '포함됨', codes: { 'missing-certificate': '없음', 'missing-certificate-details': '상세 누락' } },
  { id: 'protocols', label: '통신 프로토콜', ok: '포함됨', codes: { 'missing-protocol': '없음' } },
  { id: 'native', label: 'JNI·상용 모듈', ok: '조사 완료로 표시됨', codes: { 'native-review-required': '내부 알고리즘 미확인', 'native-coverage-unknown': '조사 여부 불명' } },
  { id: 'references', label: '참조 연결', ok: '끊긴 참조 없음', codes: { 'unresolved-reference': '연결 끊김' } },
]

/** Turns blind-spot diagnostics into a fixed checklist, so a covered area is visible too. */
export function coverage(analysis: CbomAnalysis): CoverageRow[] {
  const name = (d: Diagnostic) => {
    const asset = analysis.assets.find(a => a.location === d.location)
    return asset ? `${asset.name} (${d.location})` : d.location
  }
  const rows = coverageRows.map(({ id, label, ok, codes }): CoverageRow => {
    const hits = analysis.blindSpots.filter(d => d.code in codes)
    if (hits.length) {
      return {
        id, label, state: 'gap',
        verdict: [...new Set(hits.map(d => codes[d.code]!))].join(', '),
        message: [...new Set(hits.map(d => d.message))].join(' '),
        places: [...new Set(hits.filter(d => /\[/.test(d.location)).map(name))],
      }
    }
    // Without any asset, "nothing missing" would be an empty reassurance.
    if (!analysis.cryptoAssetCount) return { id, label, state: 'unknown', verdict: '확인할 자산 없음', places: [] }
    return { id, label, state: 'ok', verdict: ok, places: [] }
  })
  return [...rows.filter(row => row.state === 'gap'), ...rows.filter(row => row.state !== 'gap')]
}

export const LIMIT_FIELDS: readonly { id: keyof SizeLimits, label: string, hint: string, presets: readonly [number, string][] }[] = [
  { id: 'dbColumn', label: 'DB 컬럼', hint: '서명이나 키를 담는 컬럼 하나의 길이', presets: [[512, '512'], [2048, '2,048'], [4000, '4,000']] },
  { id: 'cookie', label: '쿠키', hint: '쿠키 하나의 값', presets: [[2048, '2,048'], [4096, '4,096']] },
  { id: 'httpHeader', label: 'HTTP 헤더', hint: '헤더 한 줄의 값', presets: [[4096, '4 KB'], [8192, '8 KB'], [16384, '16 KB']] },
]

/** Null for anything other than a whole, nonnegative number of bytes. */
export function parseLimit(text: string): number | null {
  const clean = text.replaceAll(',', '').trim()
  if (!/^\d+$/.test(clean)) return null
  const value = Number(clean)
  return Number.isSafeInteger(value) ? value : null
}

/** How many of the six scenarios exceed one limit when sent as Base64. */
export function exceededCount(impacts: readonly SizeImpact[], field: keyof SizeLimits): number {
  return impacts.filter(impact => impact.checks[field].base64Exceeded).length
}

export const ARTIFACTS: Record<SizeImpact['artifact'], string> = { signature: '서명', 'public-key': '공개키', ciphertext: '암호문' }

export const formatBytes = (n: number) => n.toLocaleString('ko-KR') + ' B'

const LIMITS_KEY = 'pqc-scout:limits'

/** Only the three limits are remembered. Source code and CBOM contents never are. */
export function loadLimits(fallback: Readonly<SizeLimits>): SizeLimits {
  try {
    const saved = JSON.parse(localStorage.getItem(LIMITS_KEY) ?? '{}') ?? {}
    const pick = (field: keyof SizeLimits) => parseLimit(String(saved[field] ?? '')) ?? fallback[field]
    return { dbColumn: pick('dbColumn'), cookie: pick('cookie'), httpHeader: pick('httpHeader') }
  } catch {
    return { ...fallback }
  }
}

export function saveLimits(limits: SizeLimits) {
  try {
    localStorage.setItem(LIMITS_KEY, JSON.stringify(limits))
  } catch {
    // Private windows may refuse storage. The calculator works without it.
  }
}
