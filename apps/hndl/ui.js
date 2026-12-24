import { BASE_YEAR, PLAN_MONTHS, PRESETS, calculate, downloadCard, headline, periodText, readScenario, segments, shareUrl, slackText, spanMonths } from './logic.js';

// 빌드가 logic.js와 한 파일로 합치므로 화면 코드의 이름은 모두 이 함수 안에 둔다.
(() => {
  const byId = (id) => document.getElementById(id);
  if (location.protocol !== 'file:') document.querySelectorAll('[data-portal]').forEach((a) => { a.href = '../portal/'; });
  const KEYS = ['x', 'z'];
  const LIMIT = 50;
  const SHARE_HINT = '링크에는 위에서 정한 숫자 두 개만 담깁니다.';

  const clampYears = (n) => Math.min(LIMIT, Math.max(1, Math.round(Number(n)) || 1));
  const same = (a, b) => KEYS.every((k) => a[k] === b[k]);

  let state = readScenario();
  // 뜯긴 막대에 드러나는 자료 이름. 숫자를 직접 바꿔도 마지막에 고른 업종의 예시를 쓴다.
  let sector = PRESETS.find((p) => same(p, state)) || null;

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function setText(target, value) {
    const el = typeof target === 'string' ? byId(target) : target;
    if (el.textContent !== value) el.textContent = value;
  }

  /* ---------- 막대 ---------- */
  const plot = byId('plot');
  const flag = byId('flag');
  const axis = byId('axis');

  // 줄마다 늘 같은 암호문이 보이도록 고정된 난수를 쓴다.
  function cipher(row) {
    let n = 7919 * (row + 3), s = '';
    for (let i = 0; i < 120; i++) {
      n = (n * 48271) % 2147483647;
      s += '0123456789ABCDEF#%&/+=XZ'[n % 24];
    }
    return s;
  }

  function buildBar(bar, row) {
    const parts = {};
    for (const kind of ['spare', 'work', 'sealed', 'exposed']) {
      parts[kind] = make('i', kind);
      bar.append(parts[kind]);
    }
    // 막대가 좁으면 짧은 글자로 바꾸고, 그것도 안 들어가면 비운다.
    const [label, word] = [parts.sealed, parts.exposed].map((part) => {
      const pair = [make('b', 'long'), make('b', 'short')];
      part.append(...pair);
      return pair;
    });
    parts.sealed.append(make('code', '', cipher(row)));
    return { bar, parts, label, word };
  }

  function setLabel([long, short], text) {
    setText(long, text);
    setText(short, text.split(' ').pop());
  }

  function drawBar({ bar, parts, word }, months, span) {
    const lengths = segments(state, months);
    for (const [kind, el] of Object.entries(parts)) {
      const [from, to] = lengths[kind];
      el.hidden = to <= from;
      el.style.setProperty('--from', from / span);
      el.style.setProperty('--size', (to - from) / span);
    }
    bar.classList.toggle('torn', !parts.sealed.hidden && !parts.exposed.hidden);
    setLabel(word, sector ? sector.example : '비밀 자료');
  }

  const now = { ...buildBar(byId('bar-now'), 0), slack: byId('slack-now') };
  const plans = PLAN_MONTHS.map((months, i) => {
    const item = make('li', 'row');
    const track = make('div', 'track');
    const bar = make('div', 'bar');
    const slack = make('strong', 'slack');
    track.setAttribute('aria-hidden', 'true');
    track.append(bar);
    item.append(make('span', 'name', `${periodText(months)} 걸리면`), track, slack);
    byId('plans').append(item);
    return { ...buildBar(bar, i + 1), months, slack };
  });

  function setSlack(el, value, text) {
    setText(el, text);
    el.dataset.state = value > 0 ? 'room' : value < 0 ? 'short' : 'now';
  }

  function draw(result) {
    const span = spanMonths(state) * 1.02;
    plot.style.setProperty('--quantum', (state.z * 12) / span);
    setText(flag, `${result.threatYear}년 양자 해독 가정`);

    drawBar(now, 0, span);
    setLabel(now.label, `비밀 유지 ${state.x}년`);
    setSlack(now.slack, result.budget, result.budget > 0 ? `${result.budget}년 남음` : result.budget < 0 ? `${-result.budget}년 부족` : '여유 없음');
    result.plans.forEach(({ months, slack }, i) => {
      drawBar(plans[i], months, span);
      setSlack(plans[i].slack, slack, slackText(slack));
    });
    drawAxis();
  }

  // 연도 글자가 겹치지 않는 간격을 폭에 맞춰 고른다.
  function drawAxis() {
    const width = axis.clientWidth;
    if (!width) return;
    plot.style.setProperty('--flag', `${flag.offsetWidth}px`);
    const span = (spanMonths(state) * 1.02) / 12;
    const perYear = width / span;
    const gap = [1, 2, 5, 10, 20].find((n) => n * perYear >= 48) || 20;
    const ticks = [make('b', '', `${BASE_YEAR} 지금`)];
    for (let year = Math.ceil((BASE_YEAR + 1) / gap) * gap; (year - BASE_YEAR) * perYear < width - 14; year += gap) {
      if ((year - BASE_YEAR) * perYear < 96) continue;
      const tick = make('span', '', String(year));
      tick.style.left = `${((year - BASE_YEAR) / span) * 100}%`;
      ticks.push(tick);
    }
    axis.replaceChildren(...ticks);
  }

  /* ---------- 문구 ---------- */
  function describe({ budget, dueYear, threatYear, expiryYear }) {
    const [before, strong, after] = headline(budget);
    const h = byId('headline');
    if (h.textContent !== before + strong + after) h.replaceChildren(before, make('em', '', strong), after);

    setText('detail', budget > 0
      ? `늦어도 ${dueYear}년까지 전환을 마치면, 그 직전에 만든 자료의 비밀 유지 기간이 양자 해독을 가정한 ${threatYear}년에 맞춰 끝납니다.`
      : budget === 0
        ? `지금 만든 자료의 비밀 유지 기간이 양자 해독을 가정한 ${threatYear}년에 끝납니다. 전환이 늦어지는 만큼 읽힐 수 있는 자료가 생깁니다.`
        : `지금 만든 자료는 ${expiryYear}년까지 비밀이어야 하지만, ${threatYear}년이면 해독될 수 있다고 가정했습니다. 전환을 빨리 끝낼수록 그런 자료가 덜 쌓입니다.`);
  }

  /* ---------- 조작 ---------- */
  const presetButtons = PRESETS.map((preset) => {
    const b = make('button', '', preset.label);
    b.type = 'button';
    b.addEventListener('click', () => { sector = preset; update(preset, true); });
    byId('presets').append(b);
    return b;
  });

  function update(next, commit) {
    state = { x: clampYears(next.x ?? state.x), z: clampYears(next.z ?? state.z) };
    const exact = sector && same(sector, state) ? sector : PRESETS.find((p) => same(p, state));
    if (exact) sector = exact;
    presetButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(PRESETS[i] === exact)));
    setText('example', exact ? `예시 · ${exact.example}` : '직접 정한 숫자로 계산하고 있습니다.');
    for (const k of KEYS) {
      const input = byId('in-' + k);
      input.value = state[k];
      input.setAttribute('aria-valuetext', `${state[k]}년`);
      input.style.setProperty('--p', (state[k] - 1) / (LIMIT - 1));
      setText('out-' + k, `${state[k]}년`);
    }
    document.querySelectorAll('[data-step]').forEach((b) => {
      const value = state[b.dataset.key];
      b.disabled = clampYears(value + Number(b.dataset.step)) === value;
    });
    const result = calculate(state);
    byId('stage').dataset.tone = result.budget > 0 ? 'ok' : 'late';
    describe(result);
    draw(result);
    byId('manual').hidden = true;
    setText('status', SHARE_HINT);
    if (commit) remember();
  }

  // 새로고침해도 같은 숫자가 남도록 주소만 바꾼다.
  function remember() {
    try { history.replaceState(null, '', new URL(shareUrl(state)).hash); } catch { /* 주소를 못 바꿔도 계산은 된다 */ }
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

  byId('save').addEventListener('click', () => {
    try {
      downloadCard(state);
      setText('status', '결과 이미지를 저장했습니다.');
    } catch {
      setText('status', '이미지를 저장하지 못했습니다. 다시 눌러 주세요.');
    }
  });

  update(state);
  new ResizeObserver(drawAxis).observe(axis);
})();
