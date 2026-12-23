import { clamp01, during, easeInOut, easeOut, easeOutBack, hermite, lerp, pulse, type Span } from './ease';
import { BOX, DOCK, LANE_COUNT, SPACING, STAMP_X, STUCK_X, laneY } from './geometry';

/*
 * 장면의 모든 상태를 시각 t(초)만으로 계산한다. DOM도 타이머도 모른다.
 *
 *   t < 0   버튼을 누르기 전. 벨트는 PERIOD마다 똑같은 모습으로 되풀이된다.
 *   t = 0   교체 이야기의 시작
 *   t = RUN 이야기의 끝. 그 뒤로는 새 도장을 찍으며 계속 흐른다.
 *
 * 버튼은 아무 때나 눌리므로 실제로 누른 시각(click)은 -PERIOD와 0 사이다.
 * 벨트가 튀지 않도록 남은 반 박자를 마저 흘린 뒤 t = 0을 맞는다.
 */

/** 상자 하나가 지나가는 시간 */
export const PERIOD = 1.2;
export const RUN = 10;

/* ── 왼쪽: 줄마다 도장과 칸을 따로 고친다 ─────────────── */

export interface Repair {
  /** 줄마다 상자가 오는 박자가 조금씩 다르다 */
  phase: number;
  /** 새 도장이 처음 찍히는 상자의 번호 */
  first: number;
  /** 벨트가 멈춘다 */
  stop: number;
  /** 나사를 다 풀었다 */
  loose: number;
  /** 옛 도장을 떼어 낸다 */
  out: Span;
  /** 새 도장을 끼운다 */
  in: Span;
  /** 새 도장을 찍는다 */
  thump: number;
  /** 상자가 나오다가 걸린다 */
  emerge: Span;
  /** 상자의 도장 칸을 넓힌다 */
  widen: Span;
  /** 다시 흐른다 */
  go: number;
}

/** 첫 줄은 무엇이 문제인지 볼 수 있게 천천히, 나머지 줄은 같은 일을 빠르게 되풀이한다. */
function quickRepair(phase: number, first: number, stop: number): Repair {
  return {
    phase,
    first,
    stop,
    loose: stop + 0.25,
    out: [stop + 0.22, stop + 0.42],
    in: [stop + 0.34, stop + 0.54],
    thump: stop + 0.6,
    emerge: [stop + 0.64, stop + 0.78],
    widen: [stop + 0.9, stop + 1.1],
    go: stop + 1.12,
  };
}

export const REPAIRS: readonly Repair[] = [
  {
    phase: 0,
    first: 1,
    stop: 1.2,
    loose: 1.7,
    out: [1.65, 2],
    in: [1.9, 2.25],
    thump: 2.42,
    emerge: [2.5, 2.76],
    widen: [3.95, 4.45],
    go: 4.55,
  },
  quickRepair(0.4, 4, 4.8),
  quickRepair(0.2, 5, 6.1),
  quickRepair(0.8, 7, 7.4),
];

/* ── 오른쪽: 한 번 꽂으면 네 줄이 함께 바뀐다 ──────────── */

export const PLUG = {
  /** 새 도장이 꽂힌다. 왼쪽에도 같은 순간 같은 새 도장이 도착한다. */
  docked: 0.85,
  /** 네 줄에 차례로 전해지는 간격 */
  ripple: 0.05,
  flip: 0.2,
  /** 새 도장이 처음 찍히는 상자의 번호. 네 줄이 한 박자로 움직인다. */
  first: 1,
  phase: 0,
} as const;

/* ── 상태 ─────────────────────────────────────────────── */

export type Side = 'left' | 'right';
export type Mark = 'none' | 'old' | 'new';

export interface Box {
  id: number;
  x: number;
  tilt: number;
  mark: Mark;
  /** 도장 칸의 크기. 0은 옛 도장에 딱 맞음, 1은 새 도장도 들어감 */
  slot: number;
  /** 새 도장이 칸을 넘친 상태 */
  spill: boolean;
}

export interface Plate {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  opacity: number;
  /** 손잡이가 보이는 정도. 왼쪽 기계에 끼우면 안으로 들어간다. */
  handle: number;
}

export interface Lane {
  boxes: Box[];
  /** 벨트가 흘러간 거리. 기계 앞쪽과 뒤쪽이 따로 멈춘다. */
  beltIn: number;
  beltOut: number;
  /** 기계에 끼워진 도장. none은 떼어 낸 상태 */
  loaded: Mark;
  /** 옛 도장에서 새 도장으로 뒤집히는 정도(오른쪽에서만 쓴다) */
  flip: number;
  /** 도장이 눌린 정도 */
  press: number;
  /** 나사가 풀린 정도 */
  loose: number;
  /** 이 줄을 고치는 중 */
  busy: number;
  /** 칸을 넓히는 중인 정도 0→1→0 */
  stretching: number;
  /** 걸린 상자가 부딪히는 세기 */
  bump: number;
}

export interface Wrench {
  x: number;
  y: number;
  rotate: number;
  opacity: number;
}

export interface Fix {
  what: 'stamp' | 'slot';
  shown: number;
}

export interface Panel {
  lanes: Lane[];
  /** 떼어 낸 옛 도장과 옮기는 새 도장 */
  oldPlates: Plate[];
  newPlates: Plate[];
  wrench: Wrench | null;
  /** 오른쪽 칸의 도장 꽂는 곳에 든 도장 */
  dock: { loaded: Mark; press: number; glow: number };
  /** 바닥이 열린 정도. 버튼을 누르면 서랍처럼 나온다. */
  tray: number;
  /** 이번에 손댄 곳. 끝난 순서대로 하나씩 나타난다. */
  fixed: Fix[];
  /** 버튼을 누른 뒤에도 옛 도장이 찍힌 상자들이 나타난 정도 */
  leaked: number[];
}

export interface Scene {
  t: number;
  /** 옛 도장에 금이 간 정도 */
  crack: number;
  left: Panel;
  right: Panel;
}

export interface Moment {
  t: number;
  /** 버튼을 누른 시각. 아직 누르지 않았으면 null */
  click: number | null;
  crack: number;
}

export function sceneAt({ t, click, crack }: Moment): Scene {
  return {
    t,
    crack,
    left: leftPanel(t, click),
    right: rightPanel(t, click),
  };
}

/* ── 벨트 ─────────────────────────────────────────────── */

/** 멈추지 않았을 때 도장 자리에 온 상자의 번호. 정수가 되는 순간 도장이 찍힌다. */
function flow(phase: number, t: number): number {
  return t / PERIOD + phase;
}

const STUCK = (STUCK_X - STAMP_X) / SPACING;
const BRAKE = 0.9;
const RAMP = 0.5;

/** 왼쪽 줄에서 새 도장이 찍힐 상자부터 그 뒤의 흐름. 멈춤과 걸림이 여기서 생긴다. */
export function heldFlow(repair: Repair, t: number): number {
  const { phase, first, stop, thump, emerge, go } = repair;
  const speed = 1 / PERIOD;
  const brake = stop - BRAKE;
  if (t <= brake) return flow(phase, t);
  if (t < stop) {
    return hermite([brake, stop], { at: flow(phase, brake), speed }, { at: first, speed: 0 }, t);
  }
  if (t < thump) return first;
  const stuck = first + STUCK;
  if (t < go) return lerp(first, stuck, easeOut(during(emerge, t)));
  const cruising = stuck + (RAMP * speed) / 2;
  if (t < go + RAMP) {
    return hermite([go, go + RAMP], { at: stuck, speed: 0 }, { at: cruising, speed }, t);
  }
  return cruising + (t - go - RAMP) * speed;
}

/** 화면에 보이는 상자의 번호. 앞뒤로 여유를 둔다. */
function visibleIds(nearest: number, ahead: number): number[] {
  const from = Math.floor(nearest) - 3;
  const to = Math.ceil(nearest) + ahead;
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

function pressAt(position: number): number {
  const seconds = (position - Math.round(position)) * PERIOD;
  return pulse(seconds, 0, 0.13);
}

/* ── 왼쪽 칸 ──────────────────────────────────────────── */

function leftPanel(t: number, click: number | null): Panel {
  const started = click !== null;
  const lanes = REPAIRS.map((repair) => leftLane(repair, started ? t : idle(t)));
  const newPlates: Plate[] = [];
  const oldPlates: Plate[] = [];
  if (started) {
    REPAIRS.forEach((repair, lane) => {
      const removed = during(repair.out, t);
      if (removed > 0 && removed < 1) oldPlates.push(discarded(laneY(lane), removed));
      const carried = carriedPlate(repair, lane, t, click);
      if (carried) newPlates.push(carried);
    });
  }
  return {
    lanes,
    oldPlates,
    newPlates,
    wrench: started ? wrenchAt(t) : null,
    dock: { loaded: 'none', press: 0, glow: 0 },
    tray: trayAt(t, click),
    fixed: started ? fixedAt('left', t) : [],
    leaked: started ? leakedAt('left', t, click) : [],
  };
}

function leftLane(repair: Repair, t: number): Lane {
  const { phase, first, stop, thump, emerge, widen, go } = repair;
  const passed = flow(phase, t);
  const held = heldFlow(repair, t);
  const jammed = t >= emerge[1] ? 1 : 0;
  const widened = easeInOut(during(widen, t));
  const crowd = jammed * easeOut(during([emerge[1], emerge[1] + 0.45], t)) * (1 - easeInOut(during([go, go + 0.7], t)));

  const boxes = visibleIds(held, 7).map((id): Box => {
    const before = id < first;
    const position = before ? passed : held;
    let x = STAMP_X + (position - id) * SPACING;
    let tilt = 0;
    const behind = id - first;
    if (behind === 0 && jammed && t < go) {
      const { shift, turn } = struggle(t - emerge[1], widened);
      x += shift;
      tilt = turn;
    }
    // 걸린 상자 뒤로 상자들이 밀려 붙는다.
    if (behind >= 2) x = lerp(x, STAMP_X - 26 - (behind - 1) * (BOX + 5), crowd);
    const mark: Mark = before ? (id <= passed ? 'old' : 'none') : stampedNew(id, first, held, t, thump);
    return {
      id,
      x,
      tilt,
      mark,
      slot: before ? 0 : widened,
      spill: behind === 0 && mark === 'new' && widened < 1,
    };
  });

  const removed = t >= repair.out[0];
  const fitted = t >= repair.in[1];
  return {
    boxes,
    beltIn: held * SPACING,
    beltOut: (t < thump ? passed : held) * SPACING,
    loaded: fitted ? 'new' : removed ? 'none' : 'old',
    flip: fitted ? 1 : 0,
    press: t < stop - 0.2 ? (Math.round(passed) < first ? pressAt(passed) : 0) : t < go ? pulse(t, thump, 0.15) : pressAt(held),
    loose: during([stop, repair.loose], t) * (1 - during([repair.in[1], thump], t)),
    busy: easeInOut(during([stop - 0.15, stop + 0.1], t)) * (1 - easeInOut(during([go, go + 0.3], t))),
    stretching: during([widen[0] - 0.08, widen[0] + 0.05], t) * (1 - during([widen[1], widen[1] + 0.2], t)),
    bump: jammed ? (1 - widened) * Math.max(Math.exp(-(t - emerge[1]) * 2.5), Math.max(0, Math.sin((t - emerge[1]) * 11)) ** 2) : 0,
  };
}

function stampedNew(id: number, first: number, held: number, t: number, thump: number): Mark {
  if (id === first) return t >= thump ? 'new' : 'none';
  return id <= held ? 'new' : 'none';
}

/** 걸린 상자가 덜컹거리며 나가려고 애쓴다. */
function struggle(since: number, widened: number): { shift: number; turn: number } {
  const hit = Math.exp(-since * 5) * Math.sin(since * 38);
  const push = Math.max(0, Math.sin(since * 11)) ** 3;
  const free = 1 - widened;
  return { shift: (hit * 6 + push * 4) * free, turn: (-5 + hit * 3 - push * 1.5) * free };
}

/** 떼어 낸 옛 도장은 아래로 떨어지며 사라진다. */
function discarded(y: number, progress: number): Plate {
  const p = easeOut(progress);
  return { x: STAMP_X + 58 * p, y: y + 26 * p, rotate: 34 * p, scale: 1 - 0.25 * p, opacity: 1 - progress ** 3, handle: 0 };
}

/** 도착한 새 도장은 첫 줄로 들어가고, 다음 줄의 새 도장은 앞줄에서 내려온다. */
function carriedPlate(repair: Repair, lane: number, t: number, click: number): Plate | null {
  if (t >= repair.in[1]) return null;
  const p = easeInOut(during(repair.in, t));
  if (lane === 0) {
    const from = arriving(t, click);
    return { ...from, y: lerp(from.y, laneY(0), p), handle: 1 - p };
  }
  if (p === 0) return null;
  return { x: STAMP_X, y: lerp(laneY(lane - 1), laneY(lane), p), rotate: 0, scale: 1 + 0.12 * Math.sin(Math.PI * p), opacity: 1, handle: 0 };
}

/** 두 칸에 같은 새 도장이 같은 순간 도착한다. 누른 순간부터 내려오기 시작한다. */
export function arriving(t: number, click: number): Plate {
  const p = during([click, PLUG.docked], t);
  return { x: DOCK.x, y: lerp(-64, DOCK.y, easeOutBack(p)), rotate: 0, scale: 1, opacity: clamp01(p * 6), handle: 1 };
}

/* 렌치 하나가 네 줄을 차례로 돈다. */

interface Stop {
  at: number;
  x: number;
  y: number;
}

const ASIDE = { x: 556, y: 52 } as const;

const WRENCH_PATH: readonly Stop[] = REPAIRS.flatMap((repair, lane) => {
  const machine = { x: STAMP_X + 38, y: laneY(lane) - 26 };
  const box = { x: STUCK_X + 32, y: laneY(lane) - 26 };
  // 첫 줄에서는 잠시 물러나 걸린 상자를 가리지 않는다.
  const aside =
    lane === 0
      ? [
          { at: repair.thump, ...machine },
          { at: repair.emerge[1], ...ASIDE },
          { at: repair.widen[0] - 0.3, ...ASIDE },
        ]
      : [{ at: repair.widen[0] - 0.14, ...machine }];
  return [
    { at: repair.stop - (lane === 0 ? 0.1 : 0.02), ...machine },
    ...aside,
    { at: repair.widen[0], ...box },
    { at: repair.widen[1], ...box },
  ];
});

const WRENCH_SHOWN: Span = [REPAIRS[0]!.stop - 0.4, REPAIRS[LANE_COUNT - 1]!.widen[1]];

function wrenchAt(t: number): Wrench | null {
  const opacity = during([WRENCH_SHOWN[0], WRENCH_SHOWN[0] + 0.25], t) * (1 - during([WRENCH_SHOWN[1], WRENCH_SHOWN[1] + 0.3], t));
  if (opacity === 0) return null;
  const next = WRENCH_PATH.findIndex((stop) => stop.at > t);
  const to = next === -1 ? WRENCH_PATH[WRENCH_PATH.length - 1]! : WRENCH_PATH[next]!;
  const from = next === -1 ? to : (WRENCH_PATH[next - 1] ?? to);
  const p = from === to ? 1 : easeInOut(during([from.at, to.at], t));
  const turning = REPAIRS.some(
    ({ stop, loose, widen, in: fit, thump }) =>
      (t >= stop && t < loose) || (t >= fit[1] - 0.05 && t < thump) || (t >= widen[0] && t < widen[1]),
  );
  return {
    x: lerp(from.x, to.x, p),
    y: lerp(from.y, to.y, p),
    rotate: turning ? Math.sin(t * 22) * 20 : 0,
    opacity,
  };
}

/* ── 오른쪽 칸 ────────────────────────────────────────── */

function rightPanel(t: number, click: number | null): Panel {
  const started = click !== null;
  const now = started ? t : idle(t);
  const docked = started && t >= PLUG.docked;
  const lanes = Array.from({ length: LANE_COUNT }, (_, lane) => rightLane(lane, now));
  const ejected = started ? during([PLUG.docked - 0.12, PLUG.docked + 0.3], t) : 0;
  return {
    lanes,
    oldPlates:
      ejected > 0 && ejected < 1
        ? [{ x: DOCK.x + 96 * easeOut(ejected), y: DOCK.y - 6 * Math.sin(Math.PI * ejected), rotate: 24 * ejected, scale: 1 - 0.2 * ejected, opacity: 1 - ejected ** 3, handle: 1 }]
        : [],
    newPlates: started && !docked ? [arriving(t, click)] : [],
    wrench: null,
    dock: {
      loaded: docked ? 'new' : ejected > 0 ? 'none' : 'old',
      // 위의 도장 하나가 눌리면 네 줄이 함께 찍힌다.
      press: Math.max(pressAt(flow(PLUG.phase, now)), started ? pulse(t, PLUG.docked + 0.06, 0.16) : 0),
      glow: started ? during([PLUG.docked, PLUG.docked + 0.25], t) * (1 - during([PLUG.docked + 0.5, PLUG.docked + 1.1], t)) : 0,
    },
    tray: trayAt(t, click),
    fixed: started ? fixedAt('right', t) : [],
    leaked: started ? leakedAt('right', t, click) : [],
  };
}

function rightLane(lane: number, t: number): Lane {
  const position = flow(PLUG.phase, t);
  const turnAt = PLUG.docked + PLUG.ripple * lane;
  const flip = during([turnAt, turnAt + PLUG.flip], t);
  return {
    boxes: visibleIds(position, 4).map((id) => ({
      id,
      x: STAMP_X + (position - id) * SPACING,
      tilt: 0,
      mark: id > position ? 'none' : id < PLUG.first ? 'old' : 'new',
      slot: 1,
      spill: false,
    })),
    beltIn: position * SPACING,
    beltOut: position * SPACING,
    loaded: flip > 0 ? 'new' : 'old',
    flip,
    press: pressAt(position),
    loose: 0,
    busy: 0,
    stretching: 0,
    bump: 0,
  };
}

/* ── 이번에 손댄 곳 ───────────────────────────────────── */

export const FIX_TIMES: Record<Side, readonly { what: Fix['what']; at: number }[]> = {
  left: REPAIRS.flatMap((repair) => [
    { what: 'stamp' as const, at: repair.in[1] },
    { what: 'slot' as const, at: repair.widen[1] },
  ]),
  right: [{ what: 'stamp', at: PLUG.docked }],
};

function trayAt(t: number, click: number | null): number {
  return click === null ? 0 : easeOut(during([click, click + 0.45], t));
}

function fixedAt(side: Side, t: number): Fix[] {
  return FIX_TIMES[side]
    .filter(({ at }) => at <= t)
    .map(({ what, at }) => ({ what, shown: easeOutBack(during([at, at + 0.25], t)) }));
}

/* ── 누른 뒤에도 옛 도장이 찍힌 상자 ───────────────────── */

const LANE_RULES: Record<Side, readonly { phase: number; first: number }[]> = {
  left: REPAIRS,
  right: Array.from({ length: LANE_COUNT }, () => PLUG),
};

/** 버튼을 누른 뒤 옛 도장이 찍히는 시각을 이른 순서로 */
export function oldStampTimes(side: Side, click: number): number[] {
  return LANE_RULES[side]
    .flatMap(({ phase, first }) => {
      const from = Math.ceil(flow(phase, click) - 1e-9);
      return Array.from({ length: Math.max(0, first - from) }, (_, index) => (from + index - phase) * PERIOD);
    })
    .sort((a, b) => a - b);
}

function leakedAt(side: Side, t: number, click: number): number[] {
  return oldStampTimes(side, click)
    .filter((at) => at <= t)
    .map((at) => easeOutBack(during([at, at + 0.25], t)));
}

/** 누르기 전에는 한 박자가 되풀이된다. */
export function idle(t: number): number {
  const rest = ((t % PERIOD) + PERIOD) % PERIOD;
  // 나머지 셈의 오차로 한 박자 앞으로 밀리지 않게 한다.
  return rest < 1e-6 || PERIOD - rest < 1e-6 ? 0 : rest - PERIOD;
}
