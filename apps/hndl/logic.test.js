import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BASE_YEAR, PLAN_MONTHS, PRESETS, calculate, downloadCard, headline, periodText, readScenario, segments, shareUrl,
  slackText, spanMonths,
} from './logic.js'

const defaults = { x: 5, z: 8 }

test('the default scenario leaves three years and compares five migration lengths', () => {
  assert.equal(BASE_YEAR, 2026)
  const { plans, ...rest } = calculate(defaults)
  assert.deepEqual(rest, { budget: 3, dueYear: 2029, threatYear: 2034, expiryYear: 2031 })
  assert.deepEqual(plans.map(plan => [periodText(plan.months), slackText(plan.slack)]), [
    ['3개월', '2년 9개월 여유'],
    ['6개월', '2년 6개월 여유'],
    ['1년', '2년 여유'],
    ['3년', '지금 시작'],
    ['5년', '2년 부족'],
  ])
})

test('every migration length falls short once the secrecy period reaches the threat', () => {
  const zero = calculate({ x: 8, z: 8 })
  assert.equal(zero.budget, 0)
  assert.equal(zero.dueYear, BASE_YEAR)
  assert.deepEqual(zero.plans.map(plan => plan.slack), [-3, -6, -12, -36, -60])
  const late = calculate({ x: 10, z: 8 })
  assert.equal(late.budget, -2)
  assert.equal(slackText(late.plans[0].slack), '2년 3개월 부족')
  assert.equal(calculate({ x: 1, z: 50 }).budget, 49)
  assert.equal(calculate({ x: 50, z: 1 }).budget, -49)
})

test('bars split each plan into work, sealed, spare and exposed time', () => {
  assert.deepEqual(segments(defaults), { work: [0, 0], sealed: [0, 60], spare: [60, 96], exposed: [60, 60] })
  assert.deepEqual(segments(defaults, 3), { work: [0, 3], sealed: [3, 63], spare: [63, 96], exposed: [63, 63] })
  assert.deepEqual(segments(defaults, 36), { work: [0, 36], sealed: [36, 96], spare: [96, 96], exposed: [96, 96] })
  assert.deepEqual(segments(defaults, 60), { work: [0, 60], sealed: [60, 96], spare: [120, 120], exposed: [96, 120] })
  // 전환이 끝나기 전에 양자 해독이 먼저 가능해지는 경우
  assert.deepEqual(segments({ x: 5, z: 1 }, 60), { work: [0, 60], sealed: [60, 60], spare: [120, 120], exposed: [60, 120] })
  assert.throws(() => segments({ x: 0, z: 8 }), RangeError)
})

test('drawn bars always agree with the printed slack and stay on the shared axis', () => {
  for (let x = 1; x <= 50; x++) for (let z = 1; z <= 50; z++) {
    const span = spanMonths({ x, z })
    const { budget, plans } = calculate({ x, z })
    for (const { months, slack } of [{ months: 0, slack: budget * 12 }, ...plans]) {
      const parts = segments({ x, z }, months)
      for (const [from, to] of Object.values(parts)) assert.ok(from >= 0 && from <= to && to <= span)
      const pastThreat = ([from, to]) => Math.max(0, to - Math.max(from, z * 12))
      const spare = parts.spare[1] - parts.spare[0]
      assert.equal(spare - pastThreat(parts.work) - pastThreat(parts.exposed), slack, `${x}/${z}/${months}`)
      assert.equal(parts.sealed[1] - parts.sealed[0] + parts.exposed[1] - parts.exposed[0], x * 12)
    }
  }
  assert.equal(spanMonths(defaults), 60 + Math.max(...PLAN_MONTHS))
  assert.equal(spanMonths({ x: 1, z: 50 }), 600)
})

test('headline reads naturally for time left, no time and a shortfall', () => {
  assert.equal(headline(3).join(''), '최대 3년 남았습니다')
  assert.equal(headline(0).join(''), '더는 없습니다')
  assert.equal(headline(-2).join(''), '이미 2년 부족합니다')
})

test('all four example scenarios are usable', () => {
  assert.deepEqual(PRESETS.map(p => p.label), ['일반기업', '금융', '의료', '국방'])
  assert.equal(new Set(PRESETS.map(p => p.id)).size, 4)
  for (const preset of PRESETS) {
    assert.ok(preset.example.trim())
    const result = calculate(preset)
    assert.equal(result.budget, result.threatYear - result.expiryYear)
  }
})

test('calculation and sharing reject non-integers and out-of-range durations', () => {
  for (const key of ['x', 'z']) {
    for (const value of [0, -1, 51, 1.5, NaN, Infinity, '3', null, undefined]) {
      const input = { ...defaults, [key]: value }
      assert.throws(() => calculate(input), RangeError)
      assert.throws(() => shareUrl(input), RangeError)
    }
  }
})

test('a malformed or incomplete hash resets the whole scenario', t => {
  t.after(() => { delete globalThis.location })
  for (const hash of [
    '', '#x=6', '#x=6&z=0', '#x=51&z=1', '#x=6&z=51', '#x=6.5&z=9',
    '#x=6&z=1e1', '#x=6&z=9&x=1', '#x=6&z=9&extra=1', '#x=6&z=',
  ]) {
    globalThis.location = new URL('file:///hndl/index.html' + hash)
    assert.deepEqual(readScenario(), defaults, hash)
  }
  globalThis.location.hash = '#z=50&x=50'
  assert.deepEqual(readScenario(), { x: 50, z: 50 })
})

test('links shared while the calculator still asked for a migration length keep working', t => {
  t.after(() => { delete globalThis.location })
  globalThis.location = new URL('https://example.org/hndl/#x=10&y=3&z=8')
  assert.deepEqual(readScenario(), { x: 10, z: 8 })
  assert.equal(shareUrl(readScenario()), 'https://example.org/hndl/#x=10&z=8')
})

test('sharing removes local paths, queries and other fields and round-trips the periods', t => {
  t.after(() => { delete globalThis.location })
  const input = { x: 1, z: 50 }
  for (const url of ['file:///C:/lab/hndl/index.html', 'http://localhost:3000/', 'http://127.0.0.1/', 'http://[::1]/']) {
    globalThis.location = new URL(url)
    assert.equal(shareUrl(input), 'https://gsuhwan34-beep.github.io/pqc-lab/hndl/#x=1&z=50')
  }
  globalThis.location = new URL('https://example.org/hndl/?name=private#old')
  const shared = shareUrl({ ...input, label: 'private' })
  assert.equal(shared, 'https://example.org/hndl/#x=1&z=50')
  globalThis.location = new URL(shared)
  assert.deepEqual(readScenario(), input)
})

test('download card summarizes all three cases as assumptions and downloads a PNG', t => {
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
  for (const [x, terms] of [
    [5, ['최대 3년 남았습니다', '2년 9개월', '지금', '부족']],
    [8, ['더는 없습니다', '3개월', '부족']],
    [10, ['이미 2년 부족합니다', '2년 3개월', '부족']],
  ]) {
    lines.length = 0
    downloadCard({ x, z: 8 })
    const text = lines.join(' ')
    for (const term of [...terms, `비밀 유지 ${x}년`, '양자 해독까지 8년', '가정']) assert.ok(text.includes(term), term)
    assert.equal(link.href, 'data:image/png')
    assert.match(link.download, /\.png$/)
  }
  assert.equal(clicks, 3)
})
