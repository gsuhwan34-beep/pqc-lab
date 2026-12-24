import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from '../src/App'
import { decodeText, readPicked, safePath, skippedFolderOf, stripCommonRoot } from '../src/components/files'
import { coverage, excerpt, exceededCount, parseLimit, rejectedCandidates } from '../src/components/model'
import { analyzeCbom, calculateSizeImpacts, CBOM_SAMPLES, CODE_SAMPLES, generateCbom, scanFiles } from '../src/engine'

const root = join(import.meta.dirname, '..')
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replaceAll('&#x27;', "'").replace(/\s+/g, ' ')
const html = renderToStaticMarkup(<App />)
const page = text(html)

describe('screen', () => {
  it('states the three trust facts and both modes', () => {
    for (const fact of ['설치 없음', '서버 전송 0', '100% 브라우저 로컬 분석', '코드 검사', 'CBOM 분석']) expect(page).toContain(fact)
  })

  it('offers every sample, folder and file input', () => {
    for (const sample of [...CODE_SAMPLES, ...CBOM_SAMPLES]) expect(page).toContain(sample.title)
    expect(html).toMatch(/<input[^>]*id="pick-folder"[^>]*webkitdirectory/)
    expect(html).toMatch(/<input[^>]*id="pick-files"[^>]*multiple/)
  })

  it('shows the engine totals, manual reviews and excluded words of the first sample', () => {
    const scan = scanFiles(CODE_SAMPLES[0].files)
    expect(page).toContain(`암호 사용 ${scan.findings.length}건`)
    expect(page).toContain(`오탐으로 보고 뺀 후보 ${scan.excludedFalsePositives}건`)
    for (const word of ['MagicCrypto', 'INISAFE', '수동 확인 필요']) expect(page).toContain(word)
    for (const word of ['aria-label', 'seed', 'rsa_docs']) expect(html).toContain(`<del>${word}</del>`)
  })

  it('shows only the selected mode', () => {
    expect(html).toMatch(/<main><div><div class="wrap workspace">/)
    expect(renderToStaticMarkup(<App initialMode="cbom" />)).toMatch(/<main><div hidden="">/)
  })
})

describe('copy', () => {
  const sources = ['src/App.tsx', 'src/index.css', 'index.html', ...readdirSync(join(root, 'src/components')).map(f => 'src/components/' + f)]
    .map(file => readFileSync(join(root, file), 'utf8')).join('\n')

  it('uses the public product name and avoids private terms, invented scores and amounts', () => {
    expect(page).toContain('PQC-Scout')
    const copy = (sources + page).toLowerCase()
    for (const term of (process.env.SCOUT_PRIVATE_TERMS ?? '').split(',').filter(Boolean)) {
      expect(copy).not.toContain(term.toLowerCase())
    }
    expect(page).not.toMatch(/\d\s*점(?:\s|$)|\/\s*100|[₩$]\s*\d|\d\s*(?:만|억)?\s*원(?:\s|$)|위험 점수/)
  })

  it('has no code path that could send data', () => {
    expect(sources).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|new WebSocket|EventSource|dangerouslySetInnerHTML/)
    expect(sources.replaceAll('http://www.w3.org/2000/svg', '')).not.toMatch(/https?:\/\/[a-z]/i)
    expect(readFileSync(join(root, '.env.production'), 'utf8')).toContain("connect-src 'none'")
    expect(readFileSync(join(root, 'index.html'), 'utf8')).toContain('content="%VITE_CSP%"')
  })

  it('prefixes every stored key', () => {
    expect(sources.match(/localStorage\.\w+\(/g)).toHaveLength(2)
    expect(sources).toContain("LIMITS_KEY = 'pqc-scout:limits'")
  })
})

describe('excluded candidates', () => {
  it('names the word behind each exclusion without repeating the line', () => {
    const { files } = CODE_SAMPLES[0]
    const items = rejectedCandidates(files, scanFiles(files).exclusions)
    expect(items.map(i => [i.reason, i.token])).toEqual([
      ['comment', 'RSA'], ['comment', 'MD5'], ['html-attribute', 'aria-label'], ['non-crypto-seed', 'seed'],
      ['identifier', 'rsa_docs'], ['test-path', 'MD5'], ['documentation-path', 'DES'],
    ])
  })

  it('separates several words on one line', () => {
    const files = [{ path: 'a.js', content: '// RSA then MD5' }]
    expect(rejectedCandidates(files, scanFiles(files).exclusions).map(i => i.token)).toEqual(['RSA', 'MD5'])
  })
})

describe('excerpt', () => {
  it('returns nearby lines and hides long key data', () => {
    const files = [{ path: 'k.pem', content: 'a\r\nb\r\n' + 'A'.repeat(64) + '\nd' }]
    expect(excerpt(files, 'k.pem', 2, 1)).toEqual([
      { line: 1, text: 'a' }, { line: 2, text: 'b' }, { line: 3, text: '(긴 데이터 생략)' },
    ])
  })
})

describe('coverage', () => {
  const states = (json: string) => Object.fromEntries(coverage(analyzeCbom(json)).map(r => [r.id, r.state]))

  it('separates complete and incomplete samples', () => {
    expect(new Set(Object.values(states(CBOM_SAMPLES[0].json)))).toEqual(new Set(['ok']))
    expect(states(CBOM_SAMPLES[1].json)).toEqual({
      assets: 'ok', keys: 'gap', certificates: 'gap', protocols: 'gap', native: 'gap', references: 'ok',
    })
  })

  it('does not reassure when there is nothing to check', () => {
    const json = JSON.stringify({ bomFormat: 'CycloneDX', specVersion: '1.6', components: [{ type: 'library', name: 'x' }] })
    expect(Object.values(states(json))).not.toContain('ok')
  })

  it('represents every blind spot after a hand-over from the code scan', () => {
    for (const sample of CODE_SAMPLES) {
      const analysis = analyzeCbom(JSON.stringify(generateCbom(scanFiles(sample.files))))
      const shown = coverage(analysis).map(r => r.message ?? '').join(' ')
      expect(analysis.valid).toBe(true)
      for (const spot of analysis.blindSpots) expect(shown).toContain(spot.message)
    }
  })
})

describe('limits', () => {
  it('accepts whole byte counts only', () => {
    expect(['4,096', ' 0 ', '', '-1', '1.5', '1e3', '9'.repeat(20)].map(parseLimit)).toEqual([4096, 0, null, null, null, null, null])
  })

  it('counts exceeded scenarios as limits move', () => {
    const count = (dbColumn: number) => exceededCount(calculateSizeImpacts({ dbColumn }), 'dbColumn')
    expect([0, 2048, 4000, 21632].map(count)).toEqual([6, 4, 3, 0])
  })
})

describe('file intake', () => {
  it('removes the chosen folder name so it cannot hide its contents', () => {
    expect(stripCommonRoot(['examples/a.py', 'examples/src/b.py'])).toEqual(['a.py', 'src/b.py'])
    expect(stripCommonRoot(['one/a.py', 'two/b.py'])).toEqual(['one/a.py', 'two/b.py'])
    expect(stripCommonRoot([])).toEqual([])
  })

  it('keeps paths that contain a hash', () => {
    const [finding] = scanFiles([{ path: safePath('src/C#/Sign.cs'), content: 'Signature.getInstance("SHA256withRSA")' }]).findings
    expect(finding.path).toBe('src/C＃/Sign.cs')
  })

  it('recognizes dependency folders but not files with the same name', () => {
    expect(skippedFolderOf('web/node_modules/x/index.js')).toBe('web/node_modules')
    expect(skippedFolderOf('scripts/build')).toBeUndefined()
  })

  it('decodes UTF-8, UTF-16 and EUC-KR, and rejects binary data', () => {
    expect(decodeText(new TextEncoder().encode('서명'))).toBe('서명')
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0x41, 0x00]))).toBe('A')
    expect(decodeText(new Uint8Array([0xc7, 0xd1, 0xb1, 0xdb]))).toBe('한글')
    expect(decodeText(new Uint8Array([0x30, 0x82, 0x00, 0x01]))).toBeNull()
  })

  it('accounts for every file it does not read', async () => {
    const file = (path: string, data: BlobPart) => ({ path, file: new File([data], path) })
    const { files, omitted } = await readPicked([
      file('a.java', 'x'), file('node_modules/a.js', 'x'), file('node_modules/b.js', 'x'),
      file('logo.png', 'x'), file('server.cer', new Uint8Array([0x30, 0x82, 0])), file('big.sql', 'x'.repeat(2 * 1024 * 1024 + 1)),
    ])
    expect(files.map(f => f.path)).toEqual(['a.java'])
    expect(omitted).toEqual({
      folders: ['node_modules'], certificateStores: ['server.cer'], binary: 1, tooLarge: ['big.sql'], overBudget: 0, unreadable: [],
    })
  })
})
