// README 그림을 공개 사이트 화면에서 다시 만든다. 사용법은 docs/README.md.
//   node make-images.mjs            전부
//   node make-images.mjs map 3 8    구성도와 3번, 8번만
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { TOOLS } from '../apps/portal/logic.js'
import { makeGif, readPng } from './src/gif.mjs'

const ROOT = 'https://gsuhwan34-beep.github.io/pqc-lab/'
const OUT = new URL('./images/', import.meta.url)
const RATIO = 390 / 572

const wanted = process.argv.slice(2)
const wants = (name) => !wanted.length || wanted.includes(String(name))

/** 화면에서 보이는 자리. 스크롤한 만큼 더해 문서 기준으로 돌려준다. */
const place = (locator) => locator.evaluate((el) => {
  const r = el.getBoundingClientRect()
  return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }
})

/*
 * 도구마다 찍을 장면. 결과가 나온 화면을 고른다.
 * open: 화면을 만드는 조작, from: 오려 낼 왼쪽 위와 폭(높이는 틀 비율로 정해진다)
 */
const SHOTS = {
  1: {
    view: [1185, 1400],
    async open(p) {
      await p.getByText('상황 시작').click()
      await p.locator('header button').filter({ hasText: '긴급 교체' }).click()
      await p.getByRole('button', { name: '두 방식으로 대응해 보기' }).click()
      await p.waitForTimeout(1500)
    },
    async from(p) {
      const left = await place(p.getByText('Rip-and-Replace').locator('xpath=ancestor::section[1]'))
      return { x: left.x - 10, y: left.y - 3, width: 1185 - 24 - left.x + 20 }
    },
  },
  3: {
    // 웹사이트(GeoTrust) 지도만 찍는다. 방문자 기기 칸은 오려 낼 자리 밖이고, 확인용 접속도 막는다.
    path: 'pqc-map/?lang=ko',
    view: [680, 1600],
    async open(p) { await p.locator('#country').selectOption('KR'); await p.waitForTimeout(800) },
    async from(p) {
      const title = await place(p.getByText('한국 웹사이트 중 양자내성암호를 지원하는 비율'))
      return { x: 14, y: title.y - 14, width: 652 }
    },
  },
  4: {
    view: [722, 1500],
    // 좁은 화면에서는 이 문서에 좌우 여백이 없어 조금 띄운다.
    async open(p) { await p.addStyleTag({ content: 'body { padding-inline: 16px !important }' }) },
    async from(p) {
      const head = await place(p.getByRole('heading', { name: /방식 비교/ }))
      return { x: 0, y: head.y - 14, width: 722 }
    },
  },
  5: {
    path: 'tool-5/diag-radar/?g=oss',
    view: [1100, 1200],
    async from(p) {
      const tab = await place(p.locator('#registry').getByText('오픈소스').first())
      return { x: 11, y: tab.y - 18, width: 742 }
    },
  },
  6: {
    view: [1100, 2600],
    async open(p) { await p.getByRole('button', { name: /양자 전환 대상/ }).first().click(); await p.waitForTimeout(300) },
    async from(p) {
      const head = await place(p.getByRole('heading', { name: /암호 사용 9건/ }))
      return { x: head.x - 14, y: head.y - 14, width: 1100 - 24 - head.x + 28 }
    },
  },
  7: {
    view: [600, 2400],
    async from(p) {
      const card = await place(p.getByRole('heading', { name: '문서 한 건의 보존 일정' }))
      return { x: 14, y: card.y - 24, width: 572 }
    },
  },
  8: {
    view: [1200, 1300],
    async from(p) {
      const card = await place(p.getByText('이 가정이라면 암호 전환을 완료할 시간이'))
      return { x: card.x - 32, y: card.y - 35, width: 700 }
    },
  },
  9: { path: 'portal/', view: [700, 1200], from: async () => ({ x: 12, y: 73, width: 676 }) },
}

const browser = await chromium.launch({ channel: 'chrome' })

async function newPage(options) {
  const context = await browser.newContext({ locale: 'ko-KR', colorScheme: 'light', ...options })
  // 3번 앱은 방문자의 접속 국가와 키 교환 방식을 물어본다. 그림에 남지 않게 막는다.
  await context.route(/cloudflare\.com/, (route) => route.abort())
  return context.newPage()
}

/** 포털 카드에서 분류 색과 그림을 가져온다. */
async function readPortal() {
  const page = await newPage({ viewport: { width: 1200, height: 900 } })
  await page.goto(ROOT + 'portal/')
  const art = await page.locator('#cards figure').evaluateAll((all) => all.map((f) => ({
    panel: f.style.getPropertyValue('--panel'), on: f.style.getPropertyValue('--on'), svg: f.querySelector('svg').outerHTML,
  })))
  await page.context().close()
  return TOOLS.map((tool, i) => ({ ...tool, ...art[i] }))
}

async function save(name, data) {
  await writeFile(new URL(name, OUT), data)
  console.log(name, Math.round(data.length / 1024) + ' KB')
}

async function makeMap(tools) {
  const page = await newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })
  await page.addInitScript((data) => { window.TOOLS = data }, tools)
  for (const shape of ['wide', 'tall']) {
    await page.goto(new URL(`./src/diagram.html?${shape}`, import.meta.url).href)
    await page.evaluate(() => window.ready)
    await save(shape === 'wide' ? 'pqc-lab-map.png' : 'pqc-lab-map-phone.png', await page.locator('body').screenshot())
  }
  await page.context().close()
}

/** 찍은 화면을 포털 카드 모양 틀에 끼운다. */
async function openFrame(tool, scale, square) {
  const page = await newPage({ viewport: { width: 600, height: 480 }, deviceScaleFactor: scale })
  await page.goto(new URL('./src/frame.html', import.meta.url).href)
  await page.evaluate(async ({ tool, square }) => {
    const memo = tool.status === 'memo'
    const card = document.getElementById('card')
    card.style.setProperty('--panel', tool.panel)
    card.style.setProperty('--on', tool.on)
    card.classList.toggle('square', square)
    document.getElementById('num').textContent = tool.id
    document.getElementById('kind').textContent = memo ? '제작 보류' : tool.category
    document.getElementById('kind').classList.toggle('memo', memo)
    await document.fonts.load('700 18px "Pretendard Variable"', '가')
  }, { tool, square })
  return async (png) => {
    await page.evaluate(async (src) => { const img = document.getElementById('shot'); img.src = src; await img.decode() }, 'data:image/png;base64,' + png.toString('base64'))
    return page.locator('#out').screenshot({ omitBackground: !square })
  }
}

async function makeShot(tool) {
  const shot = SHOTS[tool.id]
  const url = shot.path ? ROOT + shot.path : tool.href
  // 폭을 먼저 알아낸 다음, 틀에 딱 맞는 배율로 다시 연다.
  let clip, png
  for (const scale of [1, 0]) {
    const page = await newPage({ viewport: { width: shot.view[0], height: shot.view[1] }, deviceScaleFactor: scale || 1144 / clip.width, reducedMotion: 'reduce' })
    await page.goto(url, { waitUntil: 'networkidle' })
    await shot.open?.(page)
    clip = await shot.from(page)
    clip.height = clip.width * RATIO
    if (!scale) png = await page.screenshot({ fullPage: true, clip })
    await page.context().close()
  }
  const put = await openFrame(tool, 2, false)
  await save(`tool-${tool.id}.png`, await put(png))
}

/** 2번은 움직이는 그림. ?t=초 로 한 장면씩 세워 놓고 찍는다. */
async function makeStamp(tool) {
  const viewport = { width: 736, height: 502 }
  const page = await newPage({ viewport, deviceScaleFactor: 1.5 })
  const put = await openFrame(tool, 1, true)
  const step = 0.15
  const frames = []
  for (let t = 0; t <= 10.5; t += step) {
    await page.goto(`${tool.href}?t=${t.toFixed(2)}`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(60)
    const framed = await put(await page.screenshot())
    frames.push({ ...readPng(framed), delay: Math.round(step * 100) })
  }
  frames[0].delay = 90
  frames.at(-1).delay = 260
  await save('tool-2.gif', makeGif(frames, { round: 22, bottom: 30 }))
  // 움직임을 줄여 달라고 한 사람에게 보여 줄 정지 그림
  await page.context().close()
  const still = await newPage({ viewport, deviceScaleFactor: 1144 / viewport.width })
  await still.goto(`${tool.href}?t=6`)
  await still.waitForTimeout(500)
  const putStill = await openFrame(tool, 2, false)
  await save('tool-2.png', await putStill(await still.screenshot()))
}

try {
  await mkdir(fileURLToPath(OUT), { recursive: true })
  const tools = await readPortal()
  if (wants('map')) await makeMap(tools)
  for (const tool of [...tools, { id: 9, category: '전체 포털', panel: '#083f41', on: '#b7f4d3' }]) {
    if (!wants(tool.id)) continue
    if (tool.id === 2) await makeStamp(tool)
    else await makeShot(tool)
  }
} finally {
  await browser.close()
}
