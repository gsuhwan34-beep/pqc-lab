import { clamp01, lerp } from './ease';
import {
  BOX,
  DOCK,
  HEAD_HEIGHT,
  LANE_COUNT,
  LANE_HEIGHT,
  MACHINE,
  PLATE,
  ROOMY_SLOT,
  STAMP_X,
  STUCK_X,
  TIGHT_SLOT,
  TRAY_HEIGHT,
  VIEW,
  laneY,
} from './geometry';
import { INK, NEW_COLOR, SPILL_COLOR, handle, newMark, oldMark, spiltMark } from './marks';
import type { Box, Lane, Panel, Plate, Scene, Side } from './timeline';

/*
 * 한 칸을 SVG로 그린다. 처음에 한 번 만들어 두고, 매 프레임 바뀌는 속성만 고친다.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

export const TITLE: Record<Side, string> = {
  left: '바뀔 때마다 고치기',
  right: '바꾸기 쉽게 준비하기',
};

/** 바닥에 쌓이는 두 줄의 이름 */
export const TRAY_LABEL = { fixed: '이번에 고친 곳', leaked: '그동안 나간 옛 도장' } as const;

export const SERVICES = ['결제', '인증', '문서', 'API'] as const;

const ICONS: readonly string[] = [
  '<rect x="-11" y="-8" width="22" height="16" rx="3"/><path d="M-11-2.500H11M-6.500 3.500H-2"/>',
  '<rect x="-9" y="-2" width="18" height="12" rx="3"/><path d="M-5.500-2V-5.500A5.500 5.500 0 0 1 5.500-5.500V-2M0 3V5"/>',
  '<path d="M-8-11H3L8.500-5.500V11H-8ZM3-11V-5.500H8.500M-3.500 1H4M-3.500 5.500H4"/>',
  '<circle cx="-7.500" r="3.500"/><circle cx="7.500" cy="-6.500" r="3.500"/><circle cx="7.500" cy="6.500" r="3.500"/><path d="M-4.300-1.400 4.300-5.200M-4.300 1.400 4.300 5.200"/>',
];

const THEME: Record<Side, Record<'ground' | 'belt' | 'tick' | 'block' | 'machine', string>> = {
  left: { ground: '#262b34', belt: '#14171d', tick: '#333a46', block: '#3a424f', machine: '#69758a' },
  right: { ground: '#1a5ce6', belt: '#0f3da3', tick: '#2a62cf', block: '#0f45bd', machine: '#0b2f7f' },
};

const TOOL_COLOR = '#ffc857';
/** 화면에 한꺼번에 보이는 상자보다 넉넉한 수 */
const POOL = 11;
const TICK = 28;
const HALF = { w: MACHINE.width / 2, h: MACHINE.height / 2 };
const CHIP = { x: 224, step: 24, size: 21, max: 18 } as const;

const f = (value: number) => value.toFixed(2);

function square(size: number, radius: number, attrs: string): string {
  return `<rect x="${f(-size / 2)}" y="${f(-size / 2)}" width="${f(size)}" height="${f(size)}" rx="${radius}" ${attrs}/>`;
}

function eachLane(draw: (lane: number) => string): string {
  return Array.from({ length: LANE_COUNT }, (_, lane) => draw(lane)).join('');
}

/* ── 만들기 ───────────────────────────────────────────── */

const BUNDLE_ID = Math.random().toString(36).slice(2, 6);
let nextId = 0;

export interface PanelView {
  svg: SVGSVGElement;
  update(scene: Scene): void;
}

export function createPanel(side: Side): PanelView {
  const uid = `ss-${BUNDLE_ID}-${(nextId += 1)}`;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 ${VIEW.top} ${VIEW.width} ${VIEW.height - VIEW.top}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('class', `ss-panel ss-${side}`);
  svg.innerHTML = panelMarkup(uid, side);

  const all = (selector: string) => [...svg.querySelectorAll<SVGElement>(selector)];

  const lanes = all('[data-lane]').map((lane) => ({
    beltIn: lane.querySelector('[data-belt-in]')!,
    beltOut: lane.querySelector('[data-belt-out]')!,
    busy: lane.querySelector('[data-busy]'),
    burst: lane.querySelector('[data-burst]'),
    clip: lane.querySelector('clipPath rect'),
    boxes: [...lane.querySelectorAll<SVGElement>('[data-box]')].map(boxRefs),
  }));
  const machines = all('[data-machine]').map(machineRefs);
  const oldPlates = all('[data-old-plate]');
  const newPlates = all('[data-new-plate]');
  const wrench = svg.querySelector('[data-wrench]');
  const dock = svg.querySelector('[data-dock]');
  const docked = dock && { old: dock.querySelector('[data-old]')!, fresh: dock.querySelector('[data-new]')! };
  const pulse = svg.querySelector('[data-pulse]');
  const tray = svg.querySelector('[data-tray]')!;
  const frame = svg.querySelectorAll('[data-frame]');
  const fixes = all('[data-fix]');
  const leaks = all('[data-leak]');

  return {
    svg,
    update(scene) {
      const panel: Panel = scene[side];
      put(svg, 'aria-label', describe(side, scene));
      put(svg, 'style', `--crack:${f(scene.crack)}`);

      panel.lanes.forEach((lane, index) => {
        const refs = lanes[index]!;
        shift(refs.beltIn, lane.beltIn % TICK);
        shift(refs.beltOut, lane.beltOut % TICK);
        if (refs.busy) put(refs.busy, 'opacity', f(lane.busy));
        if (refs.burst) put(refs.burst, 'opacity', f(clamp01(lane.bump * 1.4)));
        if (refs.burst) put(refs.burst, 'transform', `translate(${STUCK_X} 0) scale(${f(0.94 + 0.1 * lane.bump)})`);
        updateBoxes(refs.boxes, lane, refs.clip);
        updateMachine(machines[index]!, lane);
      });

      placePlates(oldPlates, panel.oldPlates);
      placePlates(newPlates, panel.newPlates);

      if (wrench) {
        const state = panel.wrench;
        put(wrench, 'opacity', f(state?.opacity ?? 0));
        if (state) put(wrench, 'transform', `translate(${f(state.x)} ${f(state.y)}) rotate(${f(state.rotate - 42)})`);
      }
      if (dock && docked && pulse) {
        show(docked.old, panel.dock.loaded === 'old');
        show(docked.fresh, panel.dock.loaded === 'new');
        put(dock, 'transform', `translate(${DOCK.x} ${f(DOCK.y + 5 * panel.dock.press)})`);
        put(pulse, 'opacity', f(panel.dock.glow));
      }

      show(tray, panel.tray > 0);
      for (const rect of frame) put(rect, 'height', f(VIEW.height - TRAY_HEIGHT * (1 - panel.tray)));
      fixes.forEach((chip, index) => popChip(chip, panel.fixed[index]?.shown ?? 0));
      leaks.forEach((chip, index) => popChip(chip, panel.leaked[index] ?? 0));
    },
  };
}

function panelMarkup(uid: string, side: Side): string {
  const theme = THEME[side];
  const machines = side === 'left' ? eachLane(boltedMachine) : pillarMarkup();
  const plates = side === 'left' ? LANE_COUNT : 1;
  return `
    <defs>
      <clipPath id="${uid}-panel"><rect data-frame width="${VIEW.width}" rx="20"/></clipPath>
      <pattern id="${uid}-tick" width="${TICK}" height="76" patternUnits="userSpaceOnUse">
        <rect x="12" y="0" width="3" height="76" fill="${theme.tick}"/>
      </pattern>
    </defs>
    <g clip-path="url(#${uid}-panel)">
      <rect data-frame width="${VIEW.width}" fill="${theme.ground}"/>
      ${eachLane((lane) => laneMarkup(uid, side, lane))}
      ${eachLane((lane) => serviceMarkup(side, lane))}
      ${trayMarkup(side)}
    </g>
    <text class="ss-title" x="20" y="54">${TITLE[side]}</text>
    ${machines}
    ${plateMarkup('old').repeat(plates)}${plateMarkup('new').repeat(plates)}
    ${side === 'left' ? wrenchMarkup() : ''}`;
}

function laneMarkup(uid: string, side: Side, lane: number): string {
  const theme = THEME[side];
  const clip = side === 'left' ? `${uid}-slot${lane}` : null;
  const belt = (name: string, x: number, width: number) =>
    `<svg x="${x}" y="-38" width="${width}" height="76"><rect data-${name} x="${-TICK}" width="${width + TICK * 2}" height="76" fill="url(#${uid}-tick)"/></svg>`;
  return `
    <g data-lane transform="translate(0 ${laneY(lane)})">
      ${clip ? `<clipPath id="${clip}"><rect/></clipPath>` : ''}
      <rect x="20" y="-38" width="${VIEW.width}" height="76" fill="${theme.belt}"/>
      ${belt('belt-in', 20, STAMP_X - 20)}
      ${belt('belt-out', STAMP_X, VIEW.width - STAMP_X)}
      ${Array.from({ length: POOL }, () => boxMarkup(clip)).join('')}
      ${clip ? `<path data-busy opacity="0" d="M100-40H${VIEW.width}M100 40H${VIEW.width}" stroke="${TOOL_COLOR}" stroke-width="5"/>${burstMarkup()}` : ''}
    </g>`;
}

/** 걸린 상자가 부딪힐 때 튀는 선 */
function burstMarkup(): string {
  const lines = [-30, 0, 30]
    .map((angle) => `<path d="M48 0H62" transform="rotate(${angle})"/>`)
    .join('');
  return `<g data-burst opacity="0" stroke="${SPILL_COLOR}" stroke-width="6" stroke-linecap="round">${lines}</g>`;
}

function boxMarkup(clip: string | null): string {
  return `
    <g data-box>
      ${square(BOX, 7, 'fill="#e2bd82"')}
      <rect data-slot fill="#fff"/>
      <g data-old>${oldMark()}</g>
      <g data-new>${newMark()}</g>
      ${clip ? `<g data-spill>${spiltMark(clip, '<rect data-slot fill="none" stroke="#fff" stroke-width="3.5"/>')}</g>` : ''}
      <rect data-slot data-edge fill="none" stroke="${INK}" stroke-width="2.5"/>
    </g>`;
}

function serviceMarkup(side: Side, lane: number): string {
  return `
    <g transform="translate(56 ${laneY(lane)})">
      <rect x="-56" y="-43" width="100" height="86" fill="${THEME[side].ground}"/>
      <rect x="-36" y="-38" width="76" height="76" rx="10" fill="${THEME[side].block}"/>
      <g transform="translate(2 -14)" class="ss-icon">${ICONS[lane]}</g>
      <text class="ss-service" x="2" y="26">${SERVICES[lane]}</text>
    </g>`;
}

function face(): string {
  return `<g data-plate>${square(PLATE, 8, 'fill="#fff"')}<g data-old>${oldMark()}</g><g data-new>${newMark()}</g></g>`;
}

/** 왼쪽: 줄마다 따로, 나사로 박아 둔 도장 기계 */
function boltedMachine(lane: number): string {
  const theme = THEME.left;
  const screws = ['-1 -1', '1 -1', '-1 1', '1 1']
    .map((corner) => `<g data-screw="${corner}"><circle r="5.500" fill="#d9dfe8"/><path d="M-3 0H3" stroke="${INK}" stroke-width="2"/></g>`)
    .join('');
  return `
    <g data-machine transform="translate(${STAMP_X} ${laneY(lane)})">
      <rect x="${-HALF.w}" y="${-HALF.h}" width="${MACHINE.width}" height="${MACHINE.height}" rx="10" fill="${theme.machine}"/>
      ${square(PLATE, 8, `fill="${theme.belt}"`)}
      ${face()}
      ${screws}
    </g>`;
}

/** 오른쪽: 네 줄을 가로지르는 기둥 하나. 도장은 맨 위 한 곳에만 꽂는다. */
function pillarMarkup(): string {
  const top = DOCK.y - 38;
  const bottom = HEAD_HEIGHT + LANE_HEIGHT * LANE_COUNT - 3;
  const pillar = (attrs: string) =>
    `<rect x="${STAMP_X - HALF.w}" y="${top}" width="${MACHINE.width}" height="${bottom - top}" rx="12" ${attrs}/>`;
  return `
    ${pillar(`fill="${THEME.right.machine}"`)}
    <g data-pulse opacity="0">${pillar(`fill="none" stroke="${NEW_COLOR}" stroke-width="7"`)}</g>
    <path d="M${STAMP_X} ${DOCK.y}V${laneY(LANE_COUNT - 1)}" stroke="#7fb0ff" stroke-width="7"/>
    <g data-dock>${stamp('old', 'data-old')}${stamp('new', 'data-new')}</g>
    ${eachLane((lane) => `<g data-machine transform="translate(${STAMP_X} ${laneY(lane)})">${face()}</g>`)}`;
}

/** 손에 쥐는 도장 하나 */
function stamp(kind: 'old' | 'new', attrs: string): string {
  return `<g ${attrs}><g data-handle>${handle()}</g>${square(PLATE, 8, `fill="#fff" stroke="${INK}" stroke-width="2.5"`)}${kind === 'old' ? oldMark() : newMark()}</g>`;
}

function plateMarkup(kind: 'old' | 'new'): string {
  return stamp(kind, `data-${kind}-plate opacity="0"`);
}

const WRENCH = 'M14-6H64A6 6 0 0 1 64 6H14A16 16 0 0 1-12 9L-3 5V-5L-12-9A16 16 0 0 1 14-6Z';

function wrenchMarkup(): string {
  return `<g data-wrench opacity="0"><path d="${WRENCH}" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="${WRENCH}" fill="${TOOL_COLOR}"/></g>`;
}

/** 바닥: 이번에 손댄 곳과, 그동안 옛 도장이 찍혀 나간 상자가 하나씩 쌓인다. */
function trayMarkup(side: Side): string {
  const top = VIEW.height - TRAY_HEIGHT;
  const rows = [top + 24, top + 56] as const;
  const row = (y: number, count: number, attr: string, art: (index: number) => string, gap: (index: number) => number) =>
    Array.from(
      { length: count },
      (_, index) => `<g transform="translate(${CHIP.x + index * CHIP.step + gap(index)} ${y})"><g ${attr}>${art(index)}</g></g>`,
    ).join('');
  const tool = `<path d="${WRENCH}" fill="${INK}" transform="translate(-4.500 4.500) rotate(-45) scale(.22)"/>`;
  return `
    <g data-tray>
      <rect y="${top}" width="${VIEW.width}" height="${TRAY_HEIGHT}" fill="${THEME[side].belt}"/>
      <text class="ss-tray" x="20" y="${rows[0] + 8}">${TRAY_LABEL.fixed}</text>
      <text class="ss-tray" x="20" y="${rows[1] + 8}">${TRAY_LABEL.leaked}</text>
      ${row(rows[0], side === 'left' ? LANE_COUNT * 2 : 1, 'data-fix', () => square(CHIP.size, 5, `fill="${TOOL_COLOR}"`) + tool, (index) => (side === 'left' ? Math.floor(index / 2) * 10 : 0))}
      ${row(rows[1], CHIP.max, 'data-leak', () => `${square(CHIP.size, 4, 'fill="#fff"')}<g transform="scale(.6)">${oldMark()}</g>`, () => 0)}
    </g>`;
}

/* ── 고치기 ───────────────────────────────────────────── */

const written = new WeakMap<Element, Map<string, string>>();

/** 값이 바뀔 때만 쓴다. 한 프레임에 수백 곳을 훑어도 실제로 바뀌는 곳은 적다. */
function put(node: Element, name: string, value: string): void {
  let values = written.get(node);
  if (!values) written.set(node, (values = new Map()));
  if (values.get(name) === value) return;
  values.set(name, value);
  node.setAttribute(name, value);
}

function show(node: Element, visible: boolean): void {
  put(node, 'visibility', visible ? 'inherit' : 'hidden');
}

function shift(node: Element, x: number): void {
  put(node, 'transform', `translate(${f(x)} 0)`);
}

function popChip(chip: Element, shown: number): void {
  show(chip, shown > 0);
  if (shown > 0) put(chip, 'transform', `scale(${f(shown)})`);
}

function resize(rect: Element, side: number): void {
  put(rect, 'x', f(-side / 2));
  put(rect, 'y', f(-side / 2));
  put(rect, 'width', f(side));
  put(rect, 'height', f(side));
  put(rect, 'rx', '5');
}

function boxRefs(root: Element) {
  return {
    root,
    slots: [...root.querySelectorAll('[data-slot]')],
    edge: root.querySelector('[data-edge]')!,
    old: root.querySelector('[data-old]')!,
    fresh: root.querySelector('[data-new]')!,
    spill: root.querySelector('[data-spill]'),
  };
}

function updateBoxes(pool: ReturnType<typeof boxRefs>[], lane: Lane, clip: Element | null): void {
  const used = new Map<number, Box>();
  for (const box of lane.boxes) used.set(((box.id % POOL) + POOL) % POOL, box);
  pool.forEach((refs, index) => {
    const box = used.get(index);
    show(refs.root, box !== undefined);
    if (!box) return;
    put(refs.root, 'transform', `translate(${f(box.x)} 0) rotate(${f(box.tilt)})`);
    const slot = lerp(TIGHT_SLOT, ROOMY_SLOT, box.slot);
    for (const rect of refs.slots) resize(rect, slot);
    const stretched = lane.stretching > 0 && box.slot > 0;
    put(refs.edge, 'stroke', stretched ? '#d97a00' : INK);
    put(refs.edge, 'stroke-width', stretched ? '4.5' : '2.5');
    show(refs.edge, !box.spill);
    show(refs.old, box.mark === 'old');
    show(refs.fresh, box.mark === 'new' && !box.spill);
    if (refs.spill) {
      show(refs.spill, box.spill);
      if (box.spill && clip) resize(clip, slot);
    }
  });
}

function machineRefs(root: Element) {
  return {
    plate: root.querySelector('[data-plate]')!,
    old: root.querySelector('[data-old]')!,
    fresh: root.querySelector('[data-new]')!,
    screws: [...root.querySelectorAll<SVGElement>('[data-screw]')].map((node) => {
      const [sx = 0, sy = 0] = node.dataset['screw']!.split(' ').map(Number);
      return { node, sx, sy };
    }),
  };
}

function updateMachine(refs: ReturnType<typeof machineRefs>, lane: Lane): void {
  show(refs.plate, lane.loaded !== 'none');
  const turning = lane.flip > 0 && lane.flip < 1;
  show(refs.old, lane.loaded === 'old' || turning);
  show(refs.fresh, lane.loaded === 'new');
  put(refs.old, 'transform', `scale(${f(1 - lane.flip)})`);
  put(refs.fresh, 'transform', `scale(${f(lerp(0.3, 1, lane.flip))})`);
  put(refs.plate, 'transform', `scale(${f(1 - 0.14 * lane.press)})`);
  for (const { node, sx, sy } of refs.screws) {
    const away = lane.loose * 9;
    put(node, 
      'transform',
      `translate(${f(sx * (HALF.w - 9 + away))} ${f(sy * (HALF.h - 9 + away * 0.4))}) rotate(${f(lane.loose * 300 + 35)})`,
    );
  }
}

function placePlates(nodes: Element[], plates: Plate[]): void {
  nodes.forEach((node, index) => {
    const plate = plates[index];
    put(node, 'opacity', f(plate?.opacity ?? 0));
    if (!plate) return;
    put(node, 
      'transform',
      `translate(${f(plate.x)} ${f(plate.y)}) rotate(${f(plate.rotate)}) scale(${f(plate.scale)})`,
    );
    const grip = node.querySelector('[data-handle]')!;
    put(grip, 'transform', `translate(0 ${f((1 - plate.handle) * 34)})`);
    show(grip, plate.handle > 0);
  });
}

/* ── 읽어 주는 설명 ───────────────────────────────────── */

export function describe(side: Side, scene: Scene): string {
  const { lanes, fixed, leaked } = scene[side];
  const changed = lanes.filter((lane) => lane.loaded === 'new').length;
  if (fixed.length === 0) {
    return side === 'left'
      ? `${TITLE.left}. 결제, 인증, 문서, API 네 줄에 도장 기계가 하나씩 박혀 있고, 상자의 도장 칸은 옛 도장에 딱 맞습니다.`
      : `${TITLE.right}. 도장 하나를 네 줄이 함께 쓰고, 상자의 도장 칸은 처음부터 넉넉합니다.`;
  }
  const tally = `이번에 고친 곳 ${fixed.length}곳, 그동안 나간 옛 도장 상자 ${leaked.length}개.`;
  if (side === 'right') return `${TITLE.right}. 도장 하나를 바꾸자 네 줄이 모두 새 도장을 찍습니다. ${tally}`;
  if (fixed.length === LANE_COUNT * 2) return `${TITLE.left}. 네 줄의 도장과 도장 칸을 하나씩 모두 고쳤습니다. ${tally}`;
  const jammed = lanes.some((lane) => lane.boxes.some((box) => box.spill));
  return `${TITLE.left}. ${changed}줄의 도장을 바꿨습니다.${jammed ? ' 새 도장이 칸보다 커서 상자가 걸렸습니다.' : ''} ${tally}`;
}
