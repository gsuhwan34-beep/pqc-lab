import { BASE_YEAR, PRESETS, calculate, readScenario, shareUrl, downloadCard } from './logic.js';

// 빌드가 logic.js와 한 파일로 합치므로 화면 코드의 이름은 모두 이 함수 안에 둔다.
(() => {
  const byId = (id) => document.getElementById(id);
  if (location.protocol !== 'file:') document.querySelectorAll('[data-portal]').forEach((a) => { a.href = '../portal/'; });
  const KEYS = ['x', 'y', 'z'];
  const LIMIT = { x: 50, y: 20, z: 50 };
  const COLOR = { ink: '#14283c', soft: '#485f72', card: '#ffffff', line: '#dde5ea', seal: '#0f6f62', sealInk: '#a5e3cd', open: '#fae47b', openEdge: '#a08014', tear: '#a43720', safe: '#006856' };
  const FONT = "Pretendard,'Malgun Gothic','Apple SD Gothic Neo',sans-serif";
  const CODE = "Consolas,'SF Mono',Menlo,monospace";

  // 봉투가 뜯기면 드러나는 글자. 모두 지어낸 자료 이름이다.
  const SECRETS = [
    [/금융|은행|financ|bank/i, ['고객 계좌 목록', '거래 내역', '대출 심사 자료', '신용 정보', '투자 계약서']],
    [/의료|병원|medic|health/i, ['진료 기록', '유전자 검사 결과', '처방 내역', '수술 기록', '영상 판독 자료']],
    [/국방|군사|defen[cs]e|milit/i, ['작전 계획', '장비 설계 자료', '배치 현황', '통신 기록', '훈련 보고서']],
    [/./, ['신제품 설계도', '계약서', '인사 기록', '고객 명단', '연구 노트']],
  ];
  const secretsFor = (preset) => SECRETS.find(([re]) => re.test(preset ? preset.id + ' ' + preset.label : '일반'))[1];

  // 줄마다 늘 같은 암호문이 보이도록 고정된 난수를 쓴다.
  const cipherRows = Array.from({ length: LIMIT.y + 1 }, (_, row) => {
    let n = 7919 * (row + 3), s = '';
    for (let i = 0; i < 190; i++) {
      n = (n * 48271) % 2147483647;
      s += '0123456789ABCDEF#%&/+=XZ'[n % 24];
    }
    return s;
  });

  const clampKey = (key, n) => Math.min(LIMIT[key], Math.max(1, Math.round(Number(n)) || 1));
  const pick = (s) => ({ x: clampKey('x', s.x), y: clampKey('y', s.y), z: clampKey('z', s.z) });
  const same = (a, b) => KEYS.every((k) => a[k] === b[k]);

  let state = pick(readScenario());
  let sector = PRESETS.find((p) => same(p, state)) || null;

  /* ---------- 타임라인 ---------- */
  const svg = byId('timeline');
  const chart = byId('chart');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const spanOf = (s) => Math.max(s.x + s.y, s.z, 9) * 1.05;
  let shown = { ...state, span: spanOf(state) };
  let frame = 0;

  const f1 = (n) => n.toFixed(1);

  // 뜯긴 가장자리. dir 1이면 아래로, -1이면 위로 그린다.
  function tornEdge(x, top, height, dir) {
    const teeth = Math.max(2, Math.round(height / 5));
    let d = '';
    for (let i = 1; i <= teeth; i++) {
      const at = dir > 0 ? i : teeth - i;
      const off = i === teeth ? 0 : i % 2 ? 3 : -2;
      d += `L${f1(x + off)} ${f1(top + (height * at) / teeth)}`;
    }
    return d;
  }

  function draw() {
    const W = chart.clientWidth, H = chart.clientHeight;
    if (!W || !H) return;
    const now = calculate(state);
    const late = now.margin < 0;
    const gutter = W < 520 ? 38 : 48;
    const small = W < 520 ? 11 : 13;
    const top = 60, bottom = H - 26;
    const X = (years) => gutter + (years / shown.span) * (W - gutter - 2);
    const rows = state.y + 1;
    const step = Math.min((bottom - top - 6) / (shown.y + 1), 62);
    const bar = Math.max(step - Math.max(2, step * .16), 3);
    const first = top + Math.max(0, (bottom - top - 6 - step * rows) / 2);
    const quantumX = X(shown.z);
    const endX = X(shown.x + shown.y);
    const words = secretsFor(sector);
    let out = '';

    // 연도 눈금
    const perYear = X(1) - X(0);
    const gap = [1, 2, 5, 10, 20].find((n) => n * perYear >= 46) || 20;
    out += `<text x="${gutter}" y="${H - 6}" font-size="${small}" font-weight="700" fill="${COLOR.ink}">${BASE_YEAR}</text>`;
    for (let year = Math.ceil((BASE_YEAR + 1) / gap) * gap; X(year - BASE_YEAR) < W - 16; year += gap) {
      const at = X(year - BASE_YEAR);
      out += `<path d="M${f1(at)} ${top}V${bottom}" stroke="${COLOR.line}"/>`;
      if (at - gutter > 50) out += `<text x="${f1(at)}" y="${H - 6}" text-anchor="middle" font-size="${small}" fill="${COLOR.soft}">${year}</text>`;
    }
    out += `<path d="M${gutter} ${bottom}H${W}" stroke="${COLOR.ink}" stroke-width="1.5"/>`;

    // 한 줄 = 그해에 만든 자료
    const labelEvery = Math.ceil((small + 3) / step);
    const size = Math.min(17, bar * .6);
    for (let i = 0; i < rows; i++) {
      const y = first + i * step;
      const from = X(i), to = X(i + shown.x);
      const cut = Math.min(Math.max(quantumX, from), to);
      const baseline = bar / 2 + size * .36;
      if ((rows - 1 - i) % labelEvery === 0) out += `<text x="${gutter - 8}" y="${f1(y + bar / 2 + small * .36)}" text-anchor="end" font-size="${small}" fill="${COLOR.soft}">${BASE_YEAR + i}</text>`;
      const torn = to - cut > 1;
      if (cut - from > 1) {
        const edge = torn ? cut - 3 : cut;
        const right = torn ? `L${f1(edge)} ${f1(y)}${tornEdge(edge, y, bar, 1)}` : `H${f1(edge)}V${f1(y + bar)}`;
        out += `<path d="M${f1(from)} ${f1(y)}${right}H${f1(from)}Z" fill="${COLOR.seal}"/>`;
        if (bar >= 9) out += `<svg x="${f1(from)}" y="${f1(y)}" width="${f1(Math.max(0, edge - from - 3))}" height="${f1(bar)}" overflow="hidden"><text x="5" y="${f1(baseline)}" font-family="${CODE}" font-size="${f1(size)}" fill="${COLOR.sealInk}" xml:space="preserve">${cipherRows[i].replace(/&/g, '&amp;')}</text></svg>`;
      }
      if (torn) {
        const left = cut + 3;
        const start = cut - from > 1 ? `${tornEdge(left, y, bar, -1)}Z` : 'Z';
        out += `<path d="M${f1(left)} ${f1(y)}H${f1(Math.max(left, to))}V${f1(y + bar)}H${f1(left)}${start}" fill="${COLOR.open}"${bar >= 9 ? ` stroke="${COLOR.openEdge}"` : ''}/>`;
        if (bar >= 9) {
          const word = words[i % words.length];
          const available = to - left - 12;
          const labelSize = Math.min(size, Math.max(11, available / word.length));
          const line = [word, ...word.split(' '), '자료'].find(s => s.length * labelSize <= available) || '';
          out += `<svg x="${f1(left)}" y="${f1(y)}" width="${f1(Math.max(0, to - left - 3))}" height="${f1(bar)}" overflow="hidden"><text x="6" y="${f1(bar / 2 + labelSize * .36)}" font-size="${f1(labelSize)}" font-weight="700" fill="${COLOR.ink}" xml:space="preserve">${line}</text></svg>`;
        }
      }
    }

    // 뜯는 선과 차이
    out += `<path d="M${f1(quantumX)} 24V${bottom}" stroke="${COLOR.tear}" stroke-width="2.5" stroke-dasharray="1 6" stroke-linecap="round"/>`;
    out += `<g data-flag><rect y="0" height="25" rx="8" fill="${COLOR.tear}"/><text y="17" text-anchor="middle" font-size="${small}" font-weight="700" fill="#fff">${now.threatYear}년 양자 해독 가정</text></g>`;
    if (now.margin !== 0) {
      const a = Math.min(quantumX, endX), b = Math.max(quantumX, endX);
      const tone = late ? COLOR.tear : COLOR.safe;
      const label = late ? `${-now.margin}년 초과` : `${now.margin}년 여유`;
      out += `<path d="M${f1(a)} 38v12M${f1(a)} 44H${f1(b)}M${f1(b)} 38v12" fill="none" stroke="${tone}" stroke-width="2"/>`;
      const wide = b - a > 84;
      const lx = wide ? (a + b) / 2 : a > 84 ? a - 8 : b + 8;
      out += `<text x="${f1(lx)}" y="49" text-anchor="${wide ? 'middle' : a > 84 ? 'end' : 'start'}" font-size="${small + 1}" font-weight="700" fill="${tone}" stroke="${COLOR.card}" stroke-width="8" paint-order="stroke" stroke-linejoin="round">${label}</text>`;
    }

    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('font-family', FONT);
    svg.innerHTML = out;

    const flag = svg.querySelector('[data-flag]');
    const text = flag.lastChild, box = flag.firstChild;
    const width = text.getComputedTextLength() + 20;
    const center = Math.min(Math.max(quantumX, width / 2), W - width / 2);
    text.setAttribute('x', f1(center));
    box.setAttribute('x', f1(center - width / 2));
    box.setAttribute('width', f1(width));
  }

  function animate() {
    cancelAnimationFrame(frame);
    const goal = { ...state, span: spanOf(state) };
    const tick = () => {
      let moving = false;
      for (const k in goal) {
        const d = goal[k] - shown[k];
        if (calm.matches || Math.abs(d) < .02) shown[k] = goal[k];
        else { shown[k] += d * .24; moving = true; }
      }
      draw();
      if (moving) frame = requestAnimationFrame(tick);
    };
    tick();
  }

  /* ---------- 문구 ---------- */
  function setText(id, value) {
    const el = byId(id);
    if (el.textContent !== value) el.textContent = value;
  }

  function setHeadline(strong, rest) {
    const h = byId('headline');
    if (h.textContent === strong + rest) return;
    const em = document.createElement('em');
    em.textContent = strong;
    h.replaceChildren(em, rest);
  }

  function describe(r) {
    const { x, z } = state;
    if (r.margin < 0) {
      setHeadline(`${-r.margin}년`, ' 늦었습니다');
      setText('detail', `${BASE_YEAR}년에 전환을 시작하면 전환 직전 자료를 ${r.protectedUntil}년까지 보호해야 합니다. 양자 해독이 가능하다고 가정한 ${r.threatYear}년보다 ${-r.margin}년 더 필요합니다.`);
      setText('tip', z > x
        ? `전환을 ${z - x}년 안에 끝내면 제때 맞출 수 있습니다.`
        : z === x ? '기준 연도에 만든 자료부터 여유가 없습니다. 장기 기밀 자료를 먼저 살펴보세요.'
          : `${BASE_YEAR}년에 만든 자료도 기밀 유지 기간이 가정한 위협 시점을 넘습니다.`);
    } else if (r.margin === 0) {
      setHeadline(`${BASE_YEAR}년`, '이 기한입니다');
      setText('detail', `${r.startYear}년에 시작하면 마지막 자료의 기밀 유지 기간이 끝나는 해와 양자 해독을 가정한 해가 ${r.protectedUntil}년으로 같습니다.`);
      setText('tip', '한 해만 미뤄도 읽힐 수 있는 자료가 생깁니다.');
    } else {
      setHeadline(`${r.margin}년`, ' 안에 시작하세요');
      setText('detail', `늦어도 ${r.startYear}년에 전환을 시작하면 마지막 자료의 기밀 유지 기간이 양자 해독을 가정한 ${r.threatYear}년까지 끝납니다.`);
      setText('tip', `${r.startYear}년보다 늦게 시작하면 읽힐 수 있는 자료가 생깁니다.`);
    }
    setText('d-start', `${r.startYear}년`);
    setText('d-finish', `${r.finishYear}년`);
    setText('d-until', `${r.protectedUntil}년`);
    svg.setAttribute('aria-label', `${BASE_YEAR}년부터 ${r.finishYear}년 전환 직전까지 만든 자료는 길게는 ${r.protectedUntil}년까지 비밀로 지켜야 합니다. 양자 해독은 ${r.threatYear}년에 가능하다고 가정했습니다.`);
  }

  /* ---------- 조작 ---------- */
  const presetBox = byId('presets');
  const presetButtons = PRESETS.map((preset) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = preset.label;
    b.addEventListener('click', () => { sector = preset; update(preset, true); });
    presetBox.append(b);
    return b;
  });

  function update(next, commit) {
    state = pick({ ...state, ...next });
    const exact = sector && same(sector, state) ? sector : PRESETS.find((p) => same(p, state));
    sector = exact || null;
    presetButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(PRESETS[i] === exact)));
    setText('example', exact ? `예시 · ${exact.example}` : '직접 정한 숫자로 계산하고 있습니다.');
    for (const k of KEYS) {
      const input = byId('in-' + k);
      input.value = state[k];
      input.setAttribute('aria-valuetext', `${state[k]}년`);
      input.style.setProperty('--p', `${((state[k] - 1) / (LIMIT[k] - 1)) * 100}%`);
      setText('out-' + k, `${state[k]}년`);
    }
    document.querySelectorAll('[data-step]').forEach((b) => {
      const k = b.dataset.key;
      b.disabled = clampKey(k, state[k] + Number(b.dataset.step)) === state[k];
    });
    const result = calculate(state);
    byId('stage').dataset.tone = result.margin < 0 ? 'late' : 'ok';
    describe(result);
    byId('manual').hidden = true;
    setText('status', '');
    animate();
    if (commit) remember();
  }

  // 새로고침해도 같은 숫자가 남도록 주소만 바꾼다.
  function remember() {
    try { history.replaceState(null, '', new URL(shareUrl(state), location.href).hash || '#'); } catch { /* 주소를 못 바꿔도 계산은 된다 */ }
  }

  for (const k of KEYS) {
    const input = byId('in-' + k);
    input.addEventListener('input', () => update({ [k]: input.value }));
    input.addEventListener('change', remember);
  }
  document.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.key;
    update({ [k]: state[k] + Number(b.dataset.step) }, true);
  }));
  addEventListener('hashchange', () => update(readScenario()));

  byId('copy').addEventListener('click', async () => {
    const url = shareUrl(state);
    const manual = byId('manual');
    try {
      await navigator.clipboard.writeText(url);
      manual.hidden = true;
      setText('status', '링크를 복사했습니다. 붙여 넣어 공유하세요.');
    } catch {
      manual.hidden = false;
      manual.value = url;
      manual.focus();
      manual.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch { /* 아래 안내로 대신한다 */ }
      setText('status', copied ? '링크를 복사했습니다. 붙여 넣어 공유하세요.' : '자동으로 복사하지 못했습니다. 아래 링크를 직접 복사해 주세요.');
    }
  });

  byId('save').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    if (button.getAttribute('aria-busy') === 'true') return;
    button.setAttribute('aria-busy', 'true');
    try {
      await downloadCard({ ...state });
      setText('status', '결과 이미지를 저장했습니다.');
    } catch {
      setText('status', '이미지를 저장하지 못했습니다. 다시 눌러 주세요.');
    } finally {
      button.removeAttribute('aria-busy');
    }
  });

  new ResizeObserver(draw).observe(chart);
  update(state);
})();
