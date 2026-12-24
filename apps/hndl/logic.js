export const BASE_YEAR = 2026

// 업종별 가상 사례입니다. 법정 보존 기간이나 공식 전환 기한을 뜻하지 않습니다.
export const PRESETS = [
  { id: 'finance', label: '금융', example: '대출 심사 자료', x: 10, y: 3, z: 8 },
  { id: 'healthcare', label: '의료', example: '환자 진료 기록', x: 20, y: 5, z: 8 },
  { id: 'defense', label: '국방', example: '작전 계획 문서', x: 30, y: 7, z: 8 },
  { id: 'enterprise', label: '일반기업', example: '신제품 설계도', x: 5, y: 2, z: 8 },
]

const limits = { x: 50, y: 20, z: 50 }
const defaultScenario = { x: 10, y: 3, z: 8 }
const publicUrl = 'https://gsuhwan34-beep.github.io/pqc-lab/hndl/'

function valid(scenario) {
  return Object.entries(limits).every(([key, max]) => {
    const value = scenario[key]
    return Number.isInteger(value) && value >= 1 && value <= max
  })
}

function checkDurations(scenario) {
  if (!valid(scenario)) throw new RangeError('기밀 유지와 양자 위협은 1~50년, 전환은 1~20년 사이의 정수로 입력하세요.')
}

export function calculate({ x, y, z }) {
  checkDurations({ x, y, z })
  const margin = z - x - y
  return {
    margin,
    startYear: BASE_YEAR + margin,
    threatYear: BASE_YEAR + z,
    finishYear: BASE_YEAR + y,
    protectedUntil: BASE_YEAR + y + x,
  }
}

export function readScenario() {
  const params = new URLSearchParams(globalThis.location?.hash?.slice(1))
  const scenario = {}
  for (const key of Object.keys(limits)) {
    const value = params.get(key)
    if (!/^[1-9]\d?$/.test(value)) return { ...defaultScenario }
    scenario[key] = Number(value)
  }
  return params.size === 3 && valid(scenario) ? scenario : { ...defaultScenario }
}

export function shareUrl({ x, y, z }) {
  checkDurations({ x, y, z })
  const here = globalThis.location
  const local = !/^https?:$/.test(here?.protocol) ||
    /^(?:localhost|.*\.localhost|127\..*|0\.0\.0\.0|\[::1\])$/.test(here.hostname)
  const url = new URL(local ? publicUrl : here.origin + here.pathname)
  url.hash = new URLSearchParams({ x, y, z }).toString()
  return url.href
}

export function downloadCard({ x, y, z }) {
  const { margin, startYear, threatYear, finishYear, protectedUntil } = calculate({ x, y, z })
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 675
  const ctx = canvas.getContext('2d')
  const text = (line, left, top, size, weight, color, width, align = 'left') => {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.font = `${weight} ${size}px Pretendard, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`
    ctx.fillText(line, left, top, width)
  }
  const box = (left, top, width, height, radius, fill, border) => {
    const right = left + width
    const bottom = top + height
    ctx.beginPath()
    ctx.moveTo(left + radius, top)
    ctx.arcTo(right, top, right, bottom, radius)
    ctx.arcTo(right, bottom, left, bottom, radius)
    ctx.arcTo(left, bottom, left, top, radius)
    ctx.arcTo(left, top, right, top, radius)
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
  box(64, 34, 46, 46, 12.65, '#083f41')
  mark(64, 34, 1.15, '#b7f4d3')
  text('PQC Lab', 124, 67, 29, 800, '#14283c', 300)
  text(`HNDL 계산기   ·   ${BASE_YEAR}년 기준`, 1136, 66, 23, 600, '#506375', 600, 'right')

  box(64, 104, 1072, 210, 24, '#103e41')
  mark(960, 120, 4.6, '#1d5557')
  const result = margin < 0 ? `전환 착수 시한 ${-margin}년 경과` :
    margin === 0 ? `${BASE_YEAR}년이 전환 착수 시한` : `전환 착수까지 ${margin}년 여유`
  text(result, 104, 210, 68, 800, margin < 0 ? '#ffc7b5' : margin === 0 ? '#fae47b' : '#b7f4d3', 860)
  text(`계산상 착수 시한 ${startYear}년   ·   양자 위협 가정 시점 ${threatYear}년`, 104, 268, 28, 600, '#ffffff', 860)

  for (const [left, label, years] of [[64, '기밀 유지', x], [436, '전환 소요', y], [808, '양자 위협까지', z]]) {
    box(left, 334, 328, 116, 19, '#ffffff', '#d6dfe5')
    text(label, left + 28, 401, 25, 600, '#506375', 160)
    text(`${years}년`, left + 300, 408, 46, 800, '#006856', 110, 'right')
  }
  text('+', 414, 402, 30, 700, '#506375', 40, 'center')
  text('/', 786, 402, 30, 700, '#506375', 40, 'center')

  box(64, 470, 1072, 114, 19, '#e7efef')
  text(`${BASE_YEAR}년에 시작하면 ${finishYear}년에 전환을 마칩니다.`, 92, 516, 26, 600, '#14283c', 1016)
  text(`전환 직전 자료는 ${protectedUntil}년까지 기밀을 유지해야 합니다.`, 92, 558, 26, 600, '#14283c', 1016)
  text('입력한 가정으로 계산한 예시이며 공식 기한이나 실제 위협 시점을 예측하지 않습니다.', 64, 630, 22, 400, '#506375', 1072)

  const link = document.createElement('a')
  link.href = canvas.toDataURL('image/png')
  link.download = `pqc-hndl-${x}-${y}-${z}.png`
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
  }
}
