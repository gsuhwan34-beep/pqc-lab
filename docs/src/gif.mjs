// 스크린샷(PNG) 여러 장을 움직이는 GIF 하나로 묶는다. 다른 프로그램 없이 노드만으로 돈다.
import { inflateSync } from 'node:zlib'

/** 8비트 RGB·RGBA PNG를 픽셀로 푼다. 반환값의 rgb는 0xRRGGBB 배열. */
export function readPng(file) {
  let width, height, channels
  const parts = []
  for (let at = 8; at < file.length;) {
    const size = file.readUInt32BE(at)
    const type = file.toString('latin1', at + 4, at + 8)
    const data = file.subarray(at + 8, at + 8 + size)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      channels = { 2: 3, 6: 4 }[data[9]]
      if (data[8] !== 8 || !channels || data[12]) throw new Error('지원하지 않는 PNG 형식')
    } else if (type === 'IDAT') parts.push(data)
    at += size + 12
  }
  const raw = inflateSync(Buffer.concat(parts))
  const stride = width * channels
  const out = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x
      const a = x >= channels ? out[i - channels] : 0
      const b = y ? out[i - stride] : 0
      const c = x >= channels && y ? out[i - stride - channels] : 0
      let guess = 0
      if (filter === 1) guess = a
      else if (filter === 2) guess = b
      else if (filter === 3) guess = (a + b) >> 1
      else if (filter === 4) {
        const p = a + b - c
        const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)]
        guess = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      out[i] = raw[y * (stride + 1) + 1 + x] + guess
    }
  }
  const rgb = new Uint32Array(width * height)
  for (let i = 0; i < rgb.length; i++) rgb[i] = (out[i * channels] << 16) | (out[i * channels + 1] << 8) | out[i * channels + 2]
  return { width, height, rgb }
}

const gap = (a, b) => {
  const [r, g, bl] = [(a >> 16) - (b >> 16), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255)]
  return 2 * r * r + 4 * g * g + 3 * bl * bl
}

/** 많이 쓴 색부터 서로 충분히 다른 색을 COLORS개 고른다. 나머지 한 자리는 '바뀌지 않음' 표시. */
const COLORS = 128
function pickPalette(frames) {
  const count = new Map()
  for (const { rgb } of frames) for (const c of rgb) count.set(c, (count.get(c) || 0) + 1)
  const colors = [...count].sort((a, b) => b[1] - a[1]).map(([c]) => c)
  for (let apart = 1500; ; apart *= 0.7) {
    const picked = []
    for (const c of colors) {
      if (picked.every((p) => gap(p, c) >= apart)) picked.push(c)
      if (picked.length === COLORS) return picked
    }
    if (apart < 1) return picked
  }
}

function lzw(pixels) {
  const bytes = []
  let bits = 0, held = 0, size = 9, next = 258, table = new Map()
  const put = (code) => {
    bits |= code << held
    held += size
    while (held >= 8) { bytes.push(bits & 255); bits >>>= 8; held -= 8 }
  }
  put(256)
  let run = pixels[0]
  for (let i = 1; i < pixels.length; i++) {
    const key = run * 256 + pixels[i]
    const known = table.get(key)
    if (known !== undefined) { run = known; continue }
    put(run)
    if (next === 4096) {
      put(256)
      table = new Map(); size = 9; next = 258
    } else {
      if (next === 1 << size) size++
      table.set(key, next++)
    }
    run = pixels[i]
  }
  put(run)
  put(257)
  if (held) bytes.push(bits & 255)
  return Buffer.from(bytes)
}

/** frames: [{ width, height, rgb, delay(1/100초) }] → 되풀이되는 GIF. 네 귀퉁이는 round만큼 둥글게, 아래는 bottom만큼 비운다. */
export function makeGif(frames, { round = 0, bottom = 0 } = {}) {
  const { width, height } = frames[0]
  const palette = pickPalette(frames)
  const nearest = new Map()
  const index = (c) => {
    let hit = nearest.get(c)
    if (hit === undefined) {
      let best = Infinity
      for (let i = 0; i < palette.length; i++) { const d = gap(c, palette[i]); if (d < best) { best = d; hit = i } }
      nearest.set(c, hit)
    }
    return hit
  }
  const u16 = (n) => [n & 255, n >> 8]
  const table = Buffer.alloc(768)
  palette.forEach((c, i) => { table[i * 3] = c >> 16; table[i * 3 + 1] = (c >> 8) & 255; table[i * 3 + 2] = c & 255 })
  const out = [Buffer.from('GIF89a', 'latin1'), Buffer.from([...u16(width), ...u16(height), 0xf7, 0, 0]), table,
    Buffer.from([0x21, 0xff, 11]), Buffer.from('NETSCAPE2.0', 'latin1'), Buffer.from([3, 1, 0, 0, 0])]
  const empty = (x, y) => {
    const end = height - bottom
    if (y >= end) return true
    const dx = Math.max(round - x - 0.5, x + 0.5 - width + round, 0)
    const dy = Math.max(round - y - 0.5, y + 0.5 - end + round, 0)
    return dx > 0 && dy > 0 && dx * dx + dy * dy > round * round
  }
  let before = null
  for (const frame of frames) {
    const now = Uint8Array.from(frame.rgb, (c, i) => empty(i % width, Math.floor(i / width)) ? 255 : index(c))
    // 앞 그림과 달라진 네모만 저장하고, 그 안에서도 같은 점은 비워 둔다.
    let [l, t, r, b] = [width, height, -1, -1]
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (before && before[y * width + x] === now[y * width + x]) continue
      if (x < l) l = x
      if (x > r) r = x
      if (y < t) t = y
      if (y > b) b = y
    }
    if (r < 0) [l, t, r, b] = [0, 0, 0, 0]
    const w = r - l + 1, h = b - t + 1
    const part = new Uint8Array(w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y + t) * width + x + l
      part[y * w + x] = before && before[i] === now[i] ? 255 : now[i]
    }
    out.push(Buffer.from([0x21, 0xf9, 4, 0x05, ...u16(frame.delay), 255, 0, 0x2c, ...u16(l), ...u16(t), ...u16(w), ...u16(h), 0, 8]))
    const data = lzw(part)
    for (let i = 0; i < data.length; i += 255) { const block = data.subarray(i, i + 255); out.push(Buffer.from([block.length]), block) }
    out.push(Buffer.from([0]))
    before = now
  }
  out.push(Buffer.from([0x3b]))
  return Buffer.concat(out)
}
