export const BASE_YEAR = 2026

// 업종별 가상 사례입니다. 법정 보존 기간이나 공식 전환 기한을 뜻하지 않습니다.
export const PRESETS = [
  { id: 'enterprise', label: '일반기업', example: '신제품 설계도', x: 5, z: 8 },
  { id: 'finance', label: '금융', example: '대출 심사 자료', x: 10, z: 8 },
  { id: 'healthcare', label: '의료', example: '환자 진료 기록', x: 20, z: 8 },
  { id: 'defense', label: '국방', example: '작전 계획 문서', x: 30, z: 8 },
]

// 전환에 걸리는 기간은 묻지 않고, 이 기간들을 나란히 보여 줍니다. 단위는 개월입니다.
export const PLAN_MONTHS = [3, 6, 12, 36, 60]

const KEYS = ['x', 'z']
const MAX_YEARS = 50
const defaultScenario = { x: 5, z: 8 }
const publicUrl = 'https://gsuhwan34-beep.github.io/pqc-lab/hndl/'

function valid(scenario) {
  return KEYS.every(key => Number.isInteger(scenario[key]) && scenario[key] >= 1 && scenario[key] <= MAX_YEARS)
}

function checkDurations(scenario) {
  if (!valid(scenario)) throw new RangeError(`기밀 유지 기간과 양자 해독 시점은 1~${MAX_YEARS}년 사이의 정수로 입력하세요.`)
}

// budget은 전환을 끝내는 데 쓸 수 있는 햇수, slack은 착수를 미룰 수 있는 개월 수입니다.
export function calculate({ x, z }) {
  checkDurations({ x, z })
  const budget = z - x
  return {
    budget,
    dueYear: BASE_YEAR + budget,
    threatYear: BASE_YEAR + z,
    expiryYear: BASE_YEAR + x,
    plans: PLAN_MONTHS.map(months => ({ months, slack: budget * 12 - months })),
  }
}

// 지금 시작한 전환이 months개월 걸릴 때, 전환 직전에 만든 마지막 자료를 기준으로 나눈 구간입니다.
// 값은 지금부터의 개월 수이며, 양자 해독 시점을 지난 work와 exposed의 합이 부족한 기간과 같습니다.
export function segments({ x, z }, months = 0) {
  checkDurations({ x, z })
  const expiry = months + x * 12
  const threat = z * 12
  return {
    work: [0, months],
    sealed: [months, Math.max(months, Math.min(expiry, threat))],
    spare: [expiry, Math.max(expiry, threat)],
    exposed: [Math.min(expiry, Math.max(months, threat)), expiry],
  }
}

// 가장 오래 걸리는 경우까지 한 축에 담는 데 필요한 개월 수
export function spanMonths({ x, z }) {
  return Math.max(z * 12, x * 12 + Math.max(...PLAN_MONTHS))
}

export function periodText(months) {
  const years = Math.floor(months / 12)
  const rest = months % 12
  return [years && `${years}년`, rest && `${rest}개월`].filter(Boolean).join(' ')
}

export function slackText(slack) {
  return slack === 0 ? '지금 시작' : `${periodText(Math.abs(slack))} ${slack > 0 ? '여유' : '부족'}`
}

// '이 가정이라면 암호 전환을 완료할 시간이'에 이어지는 결론. 가운데 조각을 강조합니다.
export function headline(budget) {
  if (budget > 0) return ['최대 ', `${budget}년`, ' 남았습니다']
  if (budget === 0) return ['', '더는', ' 없습니다']
  return ['이미 ', `${-budget}년`, ' 부족합니다']
}

export function readScenario() {
  const params = new URLSearchParams(globalThis.location?.hash?.slice(1))
  params.delete('y') // 전환 기간까지 담았던 이전 공유 링크도 열리게 합니다.
  const scenario = {}
  for (const key of KEYS) {
    const value = params.get(key)
    if (!/^[1-9]\d?$/.test(value)) return { ...defaultScenario }
    scenario[key] = Number(value)
  }
  return params.size === KEYS.length && valid(scenario) ? scenario : { ...defaultScenario }
}

export function shareUrl({ x, z }) {
  checkDurations({ x, z })
  const here = globalThis.location
  const local = !/^https?:$/.test(here?.protocol) ||
    /^(?:localhost|.*\.localhost|127\..*|0\.0\.0\.0|\[::1\])$/.test(here.hostname)
  const url = new URL(local ? publicUrl : here.origin + here.pathname)
  url.hash = new URLSearchParams({ x, z }).toString()
  return url.href
}

export function downloadCard({ x, z }) {
  const { budget, threatYear, plans } = calculate({ x, z })
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 675
  const ctx = canvas.getContext('2d')
  const text = (line, left, top, size, weight, color, width, align = 'left') => {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.letterSpacing = `${-size * 0.035}px`
    ctx.font = `${weight} ${size}px Pretendard, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`
    ctx.fillText(line, left, top, width)
  }
  const box = (left, top, width, height, radius, fill, border) => {
    const right = left + width
    const bottom = top + height
    const r = Math.min(radius, width / 2, height / 2)
    ctx.beginPath()
    ctx.moveTo(left + r, top)
    ctx.arcTo(right, top, right, bottom, r)
    ctx.arcTo(right, bottom, left, bottom, r)
    ctx.arcTo(left, bottom, left, top, r)
    ctx.arcTo(left, top, right, top, r)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    if (border) {
      ctx.strokeStyle = border
      ctx.lineWidth = 2
      ctx.stroke()
    }
  }
  // 포털 로고와 같은 40×40 좌표를 배율만 바꿔 그립니다.
  const mark = (left, top, scale, color) => {
    ctx.strokeStyle = color
    ctx.lineWidth = 3 * scale
    ctx.beginPath()
    ctx.arc(left + 18 * scale, top + 18 * scale, 10 * scale, 0, Math.PI * 2)
    ctx.moveTo(left + 18 * scale, top + 18 * scale)
    ctx.lineTo(left + 31 * scale, top + 31 * scale)
    ctx.moveTo(left + 27 * scale, top + 27 * scale)
    ctx.lineTo(left + 31 * scale, top + 23 * scale)
    ctx.stroke()
  }

  ctx.fillStyle = '#f7f8fa'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  box(64, 30, 46, 46, 12.65, '#083f41')
  mark(64, 30, 1.15, '#b7f4d3')
  text('PQC Lab', 124, 63, 29, 800, '#14283c', 300)
  text(`HNDL 계산기   ·   ${BASE_YEAR}년 기준`, 1136, 62, 23, 600, '#506375', 600, 'right')

  box(64, 94, 1072, 170, 24, '#103e41')
  text('이 가정이라면 암호 전환을 완료할 시간이', 100, 146, 28, 600, '#b7f4d3', 700)
  text(headline(budget).join(''), 100, 226, 70, 800, budget > 0 ? '#ffffff' : '#fae47b', 700)
  text('입력한 가정', 1100, 143, 22, 600, '#b7f4d3', 300, 'right')
  text(`비밀 유지 ${x}년`, 1100, 187, 30, 700, '#ffffff', 300, 'right')
  text(`양자 해독까지 ${z}년`, 1100, 228, 30, 700, '#ffffff', 300, 'right')

  // 화면의 막대와 같은 구간을 그립니다.
  box(64, 280, 1072, 312, 24, '#ffffff', '#d6dfe5')
  const from = 244
  const scale = 616 / spanMonths({ x, z })
  const quantum = from + z * 12 * scale
  const flag = Math.min(Math.max(quantum, from + 110), from + 510)
  const bars = [
    ['work', '#14283c', '전환 작업'],
    ['sealed', '#0f6f62', '잠겨 있는 비밀'],
    ['spare', '#d3f3e2', '여유', '#9bd3b8'],
    ['exposed', '#fae47b', '읽힐 수 있는 비밀', '#a08014'],
  ]
  for (const [i, { months, slack }] of plans.entries()) {
    const top = 344 + i * 40
    const parts = segments({ x, z }, months)
    text(`${periodText(months)} 걸리면`, 92, top + 21, 23, 700, '#14283c', 140)
    for (const [kind, fill, , border] of bars) {
      const [start, end] = parts[kind]
      if (end > start) box(from + start * scale, top, Math.max(3, (end - start) * scale - 2), 27, 4, fill, kind === 'exposed' && border)
    }
    if (slack === 0) box(996, top - 5, 124, 37, 10, '#fae47b')
    text(slackText(slack), 1108, top + 22, 25, 800, slack > 0 ? '#006856' : slack === 0 ? '#14283c' : '#a43720', 230, 'right')
  }
  ctx.fillStyle = '#a43720'
  for (let y = 330; y < 536; y += 8) {
    ctx.beginPath()
    ctx.arc(quantum, y, 2, 0, Math.PI * 2)
    ctx.fill()
  }
  box(flag - 110, 294, 220, 33, 9, '#a43720')
  text(`${threatYear}년 양자 해독 가정`, flag, 318, 20, 700, '#ffffff', 204, 'center')
  let left = 92
  for (const [, fill, label, border] of bars) {
    box(left, 556, 24, 14, 4, fill, border)
    text(label, left + 33, 570, 20, 400, '#506375', 200)
    left += 33 + label.length * 18 + 26
  }
  text('입력한 가정으로 계산한 예시이며 공식 기한이나 실제 위협 시점을 예측하지 않습니다.', 64, 634, 21, 400, '#506375', 1072)
  const link = document.createElement('a')
  link.href = canvas.toDataURL('image/png')
  link.download = `pqc-hndl-${x}-${z}.png`
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
  }
}
