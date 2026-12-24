import { TOOLS } from './logic.js';

// 빌드가 logic.js와 한 파일로 합치므로 화면 코드의 이름은 모두 이 함수 안에 둔다.
(() => {
  const byId = (id) => document.getElementById(id);

  // 도구별 그림판. panel은 바탕, on은 글자색. 5~7번 그림은 apps/hub에서 가져왔다.
  const ART = {
    // 새 암호 모듈로 갈아 끼우는 프로그램
    1: { panel: '#bdebd7', on: '#0a3a3b', svg: `<g fill="none" stroke="#0a3a3b" stroke-width="2.5" stroke-linejoin="round">
      <path fill="#f4fffa" d="M58 18h84a10 10 0 0 1 10 10v18h-42v44h42v22a10 10 0 0 1-10 10H58a10 10 0 0 1-10-10V28a10 10 0 0 1 10-10z"/>
      <path d="M63 34h56M63 59h30M63 77h22M63 106h68" stroke-width="5" stroke-linecap="round" opacity=".4"/>
      <rect x="172" y="46" width="62" height="44" rx="7" fill="#0a3a3b"/>
      <g stroke="#f7df60" stroke-width="3.5" stroke-linecap="round"><circle cx="190" cy="68" r="7"/><path d="M197 68h24m-1 0v7m-9-7v5"/></g>
      <path d="M162 68h-38m10-10-10 10 10 10" stroke-width="3.5" stroke-linecap="round"/>
      <rect x="172" y="102" width="62" height="20" rx="6" stroke-dasharray="5 4" opacity=".7"/></g>` },
    // 도장과 종이에 찍힌 자국
    2: { panel: '#ffcdbd', on: '#55200f', svg: `<g fill="none" stroke="#55200f" stroke-width="2.5" stroke-linejoin="round">
      <rect x="46" y="58" width="188" height="68" rx="7" fill="#fffaf7"/>
      <path d="M62 78h36M62 92h46M62 106h26" stroke-width="5" stroke-linecap="round" opacity=".3"/>
      <g stroke="#cf3d20" stroke-width="3.5" stroke-linecap="round"><rect x="178" y="72" width="40" height="40" rx="7"/><path d="M188 83h20m-10 0v18m-10 0h20m-20-9h20"/></g>
      <g transform="rotate(-13 142 92)"><path fill="#7a3019" d="M132 82V63c-13-9-12-43 10-43s23 34 10 43v19z"/><rect x="118" y="80" width="48" height="13" rx="4" fill="#fffaf7"/><rect x="121" y="93" width="42" height="8" rx="2" fill="#cf3d20"/><path d="M136 32c-5 5-5 14-2 20" stroke="#ffcdbd" stroke-linecap="round"/></g></g>` },
    // 두 나라를 골라 비교하는 지구본
    3: { panel: '#16375f', on: '#d5e8ff', svg: `<g fill="none" stroke="#a9d0ff" stroke-width="2.5">
      <circle cx="140" cy="71" r="53" fill="#24548a"/>
      <path d="M87 71h106M95 44h90M95 98h90M140 18c-31 30-31 76 0 106M140 18c31 30 31 76 0 106M140 18v106" opacity=".65"/>
      <g stroke-width="6" stroke-linecap="round"><path d="M46 42h32" stroke="#f7df60"/><path d="M46 56h19" stroke="#f7df60" opacity=".5"/><path d="M203 84h33" stroke="#8ff0c4"/><path d="M203 98h14" stroke="#8ff0c4" opacity=".5"/></g>
      <g stroke="#102a49"><path fill="#f7df60" d="M114 74c-6-11-15-17-15-28a15 15 0 0 1 30 0c0 11-9 17-15 28z"/><path fill="#8ff0c4" d="M168 111c-6-11-15-17-15-28a15 15 0 0 1 30 0c0 11-9 17-15 28z"/></g>
      <g fill="#102a49" stroke="none"><circle cx="114" cy="46" r="5"/><circle cx="168" cy="83" r="5"/></g></g>` },
    // 보류 도장이 찍힌 검토 메모
    4: { panel: '#e3e9ed', on: '#43576a', svg: `<g fill="none" stroke="#53687a" stroke-width="2.5" stroke-linejoin="round">
      <g transform="rotate(-3 140 72)"><path fill="#fff" d="M84 16h112v86l-22 22H84z"/><path fill="#cfd9df" d="M196 102h-22v22z"/>
      <rect x="99" y="33" width="28" height="28" rx="4"/><path d="M107 33v-6m12 6v-6m-12 40v-6m12 6v-6M99 41h-6m6 12h-6m40-12h-6m6 12h-6"/><rect x="108" y="42" width="10" height="10" rx="1"/>
      <path d="M145 36h36M145 48h28M145 60h34M100 80h32M100 94h22" stroke-width="4.5" stroke-linecap="round" opacity=".35"/></g>
      <g transform="rotate(-10 172 92)"><rect x="138" y="74" width="70" height="37" rx="6" fill="#fff" stroke="#b63a20" stroke-width="3.5"/><text x="173" y="101" text-anchor="middle" font-size="24" font-weight="800" fill="#b63a20" stroke="none">보류</text></g></g>` },
    5: { panel: '#fae47b', on: '#192b3c', svg: `<g stroke="#152d40" stroke-width="2.5" fill="none">
      <path d="M49 115h190M53 25h66M53 34h39"/><path fill="#fff8ce" d="M58 78h27v37H58zM104 57h27v58h-27zM150 69h27v46h-27z"/><path fill="#18354b" d="M196 33h27v82h-27z"/>
      <path d="m71 63 46-18 46 11 46-36"/><g fill="#f7df60"><circle cx="71" cy="63" r="4"/><circle cx="117" cy="45" r="4"/><circle cx="163" cy="56" r="4"/><circle cx="209" cy="20" r="4"/></g></g>` },
    6: { panel: '#103e41', on: '#c8f7e4', svg: `<g stroke="#baf6d8" stroke-width="2" fill="none"><rect x="48" y="16" width="168" height="106" rx="9"/><path d="M48 37h168M61 27h4m6 0h4m6 0h4"/><path d="M72 54h38m9 0h44M85 69h73M85 84h50M72 99h72" stroke-width="5" opacity=".55"/><circle cx="176" cy="77" r="36" fill="#103e41" stroke-width="4"/><path d="m202 103 23 23" stroke-width="9" stroke-linecap="round"/><path d="m165 67-10 10 10 10m22-20 10 10-10 10m-7-26-8 32" stroke-width="3" stroke="#f7e37d"/></g>` },
    7: { panel: '#dbe6ff', on: '#244479', svg: `<g stroke="#244479" stroke-width="2.5" fill="none"><path d="M73 15h76l24 24v85H73z" fill="#f7faff"/><path d="M149 15v24h24M91 42h39M91 57h57M91 72h45M91 96h37"/><circle cx="177" cy="83" r="41" fill="#294d88"/><circle cx="177" cy="83" r="32" stroke="#dbe6ff" stroke-dasharray="2 6.377"/><path d="M177 61v22l16 10" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="177" cy="83" r="3" fill="#fff" stroke="#fff"/></g>` },
    // 봉인된 봉투와 조절하는 기간 세 가지
    8: { panel: '#2b50c4', on: '#e6edff', svg: `<g fill="none" stroke="#132a78" stroke-width="2.5" stroke-linejoin="round">
      <rect x="44" y="30" width="112" height="82" rx="8" fill="#f3f6ff"/><path d="m47 108 38-37m68 37-38-37"/><path fill="#d3deff" d="M47 33c2-2 4-3 6-3h94c2 0 4 1 6 3l-47 45c-4 4-8 4-12 0z"/>
      <circle cx="100" cy="76" r="18" fill="#f7df60"/><path d="M93 75v-5a7 7 0 0 1 14 0v5" stroke-width="3"/><rect x="90" y="74" width="20" height="14" rx="3" fill="#132a78" stroke="none"/>
      <g stroke-width="5" stroke-linecap="round"><path d="M176 44h60M176 71h60M176 98h60" stroke="#7f9bf0"/><path d="M176 44h42" stroke="#b7f4d3"/><path d="M176 71h18" stroke="#f7df60"/><path d="M176 98h32" stroke="#ffb7a2"/></g>
      <g><circle cx="218" cy="44" r="8" fill="#b7f4d3"/><circle cx="194" cy="71" r="8" fill="#f7df60"/><circle cx="208" cy="98" r="8" fill="#ffb7a2"/></g></g>` },
  };

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  /* ---------- 카드 ---------- */
  const cards = TOOLS.map((tool) => {
    const memo = tool.status === 'memo';
    const art = ART[tool.id] || ART[1];
    const item = make('li', memo ? 'memo' : '');
    const link = make('a');
    link.href = tool.href;

    const figure = make('figure');
    figure.style.setProperty('--panel', art.panel);
    figure.style.setProperty('--on', art.on);
    const label = make('small');
    label.append(make('b', '', String(tool.id).padStart(2, '0')), make('span', memo ? 'state' : '', memo ? '제작 보류' : tool.category));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '38 8 204 126');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = art.svg;
    figure.append(label, svg);

    const desc = make('div', 'desc');
    const action = make('div', 'action');
    const arrow = make('b', '', '→');
    arrow.setAttribute('aria-hidden', 'true');
    action.append(make('span', '', memo ? '검토 메모 읽기' : '도구 열기'), arrow);
    desc.append(make('h3', '', tool.title), make('p', '', tool.description), action);

    link.append(figure, desc);
    item.append(link);
    byId('cards').append(item);
    return { item, tool };
  });

  // 본문에 적어 둔 바로가기도 목록과 같은 주소를 쓴다.
  for (const link of document.querySelectorAll('a[data-tool]')) {
    const tool = TOOLS.find((t) => String(t.id) === link.dataset.tool);
    if (tool) link.href = tool.href;
  }

  /* ---------- 분류 ---------- */
  const kinds = ['전체', ...new Set(TOOLS.map((t) => t.category))];
  const buttons = kinds.map((kind, i) => {
    const button = make('button', '', kind);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(i === 0));
    button.addEventListener('click', () => {
      buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
      let shown = 0;
      for (const { item, tool } of cards) {
        item.hidden = i !== 0 && tool.category !== kind;
        if (!item.hidden) shown++;
      }
      byId('count').textContent = `${kind} ${shown}개`;
    });
    return button;
  });
  byId('filter').append(...buttons);
  byId('filter').hidden = false;
})();
