import assert from 'node:assert/strict'
import test from 'node:test'
import { BASE_YEAR, PRESETS, calculate, downloadCard, readScenario, shareUrl } from './logic.js'

const defaults = { x: 10, y: 3, z: 8 }

test('default scenario distinguishes latest start from finishing a migration started now', () => {
  assert.equal(BASE_YEAR, 2026)
  assert.deepEqual(calculate(defaults), {
    margin: -5, startYear: 2021, threatYear: 2034, finishYear: 2029, protectedUntil: 2039,
  })
  assert.deepEqual(calculate({ x: 1, y: 1, z: 2 }), {
    margin: 0, startYear: 2026, threatYear: 2028, finishYear: 2027, protectedUntil: 2028,
  })
  assert.equal(calculate({ x: 1, y: 1, z: 50 }).margin, 48)
  assert.equal(calculate({ x: 50, y: 20, z: 1 }).margin, -69)
})

test('all four example scenarios are usable', () => {
  assert.deepEqual(PRESETS.map(p => p.label), ['금융', '의료', '국방', '일반기업'])
  assert.equal(new Set(PRESETS.map(p => p.id)).size, 4)
  for (const preset of PRESETS) {
    assert.ok(preset.example.trim())
    const result = calculate(preset)
    assert.equal(result.margin, result.threatYear - result.protectedUntil)
  }
})

test('calculation and sharing reject non-integers and out-of-range durations', () => {
  for (const [key, max] of Object.entries({ x: 50, y: 20, z: 50 })) {
    for (const value of [0, -1, max + 1, 1.5, NaN, Infinity, '3', null, undefined]) {
      const input = { ...defaults, [key]: value }
      assert.throws(() => calculate(input), RangeError)
      assert.throws(() => shareUrl(input), RangeError)
    }
  }
})

test('a malformed or incomplete hash resets the whole scenario', t => {
  t.after(() => { delete globalThis.location })
  for (const hash of [
    '', '#x=6&y=2', '#x=6&y=0&z=9', '#x=51&y=1&z=1', '#x=6&y=21&z=1',
    '#x=6&y=2&z=51', '#x=6.5&y=2&z=9', '#x=6&y=2&z=1e1',
    '#x=6&y=2&z=9&x=1', '#x=6&y=2&z=9&extra=1', '#x=6&y=2&z=',
  ]) {
    globalThis.location = new URL('file:///hndl/index.html' + hash)
    assert.deepEqual(readScenario(), defaults, hash)
  }
  globalThis.location.hash = '#z=50&x=50&y=20'
  assert.deepEqual(readScenario(), { x: 50, y: 20, z: 50 })
})

test('sharing removes local paths, queries and other fields and round-trips the periods', t => {
  t.after(() => { delete globalThis.location })
  const input = { x: 1, y: 20, z: 50 }
  for (const url of ['file:///C:/lab/hndl/index.html', 'http://localhost:3000/', 'http://127.0.0.1/', 'http://[::1]/']) {
    globalThis.location = new URL(url)
    assert.equal(shareUrl(input), 'https://gsuhwan34-beep.github.io/pqc-lab/hndl/#x=1&y=20&z=50')
  }
  globalThis.location = new URL('https://example.org/hndl/?name=private#old')
  const shared = shareUrl({ ...input, label: 'private' })
  assert.equal(shared, 'https://example.org/hndl/#x=1&y=20&z=50')
  globalThis.location = new URL(shared)
  assert.deepEqual(readScenario(), input)
})

test('download card summarizes all three margin cases as assumptions and downloads a PNG', t => {
  t.after(() => { delete globalThis.document })
  const lines = []
  const ctx = {
    fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, arcTo() {},
    closePath() {}, fill() {}, stroke() {}, fillText(line) { lines.push(line) },
  }
  const canvas = { getContext: () => ctx, toDataURL: type => 'data:' + type }
  let clicks = 0
  const link = { click() { clicks++ }, remove() {} }
  globalThis.document = {
    createElement: tag => ({ canvas, a: link })[tag],
    body: { append() {} },
  }
  for (const [z, summary] of [[8, '5년 경과'], [13, '2026년이 전환 착수 시한'], [16, '3년 여유']]) {
    lines.length = 0
    downloadCard({ ...defaults, z })
    const text = lines.join(' ')
    for (const term of [summary, '2029년', '2039년', `${2026 + z}년`, '가정']) assert.ok(text.includes(term))
    assert.equal(link.href, 'data:image/png')
    assert.match(link.download, /\.png$/)
  }
  assert.equal(clicks, 3)
})
