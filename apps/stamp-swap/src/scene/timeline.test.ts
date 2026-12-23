import { describe, expect, it } from 'vitest';
import {
  BOX,
  DIAMETER_RATIO,
  LANE_COUNT,
  NEW_RADIUS,
  OLD_RADIUS,
  ROOMY_SLOT,
  SIGNATURE_BYTES,
  STAMP_X,
  TIGHT_SLOT,
} from './geometry';
import {
  FIX_TIMES,
  PERIOD,
  PLUG,
  REPAIRS,
  RUN,
  arriving,
  heldFlow,
  idle,
  oldStampTimes,
  sceneAt,
  type Lane,
  type Scene,
} from './timeline';

const run = (t: number, click = 0): Scene => sceneAt({ t, click, crack: 1 });
const loaded = (lanes: Lane[]) => lanes.map((lane) => lane.loaded);
const jammedLanes = (scene: Scene) =>
  scene.left.lanes.flatMap((lane, index) => (lane.boxes.some((box) => box.spill) ? [index] : []));
const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, index) => from + index * step);

describe('도장 크기', () => {
  it('면적 비율이 앱 #1 긴급 교체의 서명 크기 비율과 같다', () => {
    expect(SIGNATURE_BYTES).toEqual({ before: 3309, after: 16224 });
    expect(NEW_RADIUS ** 2 / OLD_RADIUS ** 2).toBeCloseTo(16224 / 3309, 10);
    expect(DIAMETER_RATIO).toBeCloseTo(2.21, 2);
  });

  it('왼쪽 칸은 옛 도장에 딱 맞고 새 도장은 넘친다', () => {
    expect(TIGHT_SLOT).toBeGreaterThan(OLD_RADIUS * 2);
    expect(TIGHT_SLOT).toBeLessThan(NEW_RADIUS * 2);
  });

  it('오른쪽 칸은 새 도장도 들어가고 상자를 벗어나지 않는다', () => {
    expect(ROOMY_SLOT).toBeGreaterThan(NEW_RADIUS * 2);
    expect(ROOMY_SLOT).toBeLessThan(BOX);
  });
});

describe('누르기 전', () => {
  it('양쪽 모두 옛 도장만 찍고, 고친 곳도 새어 나간 상자도 없다', () => {
    for (const t of range(-PERIOD, 0, 0.1)) {
      const scene = sceneAt({ t, click: null, crack: 0 });
      for (const panel of [scene.left, scene.right]) {
        expect(loaded(panel.lanes)).toEqual(['old', 'old', 'old', 'old']);
        expect(panel.lanes.flatMap((lane) => lane.boxes).some((box) => box.mark === 'new')).toBe(false);
        expect(panel).toMatchObject({ fixed: [], leaked: [], newPlates: [], oldPlates: [], tray: 0 });
      }
    }
  });

  it('준비의 차이는 처음부터 보인다', () => {
    const scene = sceneAt({ t: -0.5, click: null, crack: 0 });
    expect(new Set(scene.left.lanes.flatMap((lane) => lane.boxes.map((box) => box.slot)))).toEqual(new Set([0]));
    expect(new Set(scene.right.lanes.flatMap((lane) => lane.boxes.map((box) => box.slot)))).toEqual(new Set([1]));
    expect(scene.right.dock.loaded).toBe('old');
  });

  it('한 박자가 끊김 없이 되풀이된다', () => {
    expect(idle(0)).toBe(0);
    for (let beat = 1; beat < 200; beat += 1) expect(idle(PERIOD * beat)).toBe(0);
    const xs = (t: number) =>
      sceneAt({ t, click: null, crack: 1 }).left.lanes.map((lane) =>
        lane.boxes.map((box) => box.x).filter((x) => x > 0 && x < 640).sort((a, b) => a - b),
      );
    const before = xs(-1e-5);
    const after = xs(-PERIOD + 1e-5);
    before.forEach((lane, index) => {
      expect(after[index]).toHaveLength(lane.length);
      lane.forEach((x, box) => expect(after[index]![box]).toBeCloseTo(x, 1));
    });
  });

  it('언제 눌러도 벨트가 튀지 않는다', () => {
    for (const click of range(-1.15, 0, 0.23)) {
      const before = sceneAt({ t: click, click: null, crack: 1 });
      const after = run(click, click);
      for (const side of ['left', 'right'] as const) {
        after[side].lanes.forEach((lane, index) => {
          for (const box of lane.boxes.filter(({ x }) => x > 0 && x < 640)) {
            const same = before[side].lanes[index]!.boxes.find(({ id }) => id === box.id)!;
            expect(box.x).toBeCloseTo(same.x, 6);
            expect(box.mark).toBe(same.mark);
          }
        });
      }
    }
  });
});

describe('누른 뒤 10초', () => {
  it('같은 새 도장이 같은 순간 같은 자리에 도착한다', () => {
    for (const t of [0.1, 0.4, 0.8]) {
      const { left, right } = run(t);
      expect(left.newPlates[0]).toMatchObject({ x: right.newPlates[0]!.x, y: right.newPlates[0]!.y });
    }
    expect(arriving(PLUG.docked, 0).y).toBeCloseTo(arriving(5, 0).y, 9);
  });

  it('1.5초: 오른쪽은 한 번에 네 줄이 바뀌고, 왼쪽은 첫 줄만 멈춘다', () => {
    const { left, right } = run(1.5);
    expect(loaded(right.lanes)).toEqual(['new', 'new', 'new', 'new']);
    expect(right.fixed).toHaveLength(1);
    expect(loaded(left.lanes)).toEqual(['old', 'old', 'old', 'old']);
    expect(left.lanes.map((lane) => lane.busy > 0)).toEqual([true, false, false, false]);
  });

  it('3.5초: 왼쪽 첫 줄은 새 도장이 칸을 넘쳐 걸리고, 나머지 줄은 여전히 옛 도장을 찍는다', () => {
    const scene = run(3.5);
    expect(jammedLanes(scene)).toEqual([0]);
    expect(loaded(scene.left.lanes)).toEqual(['new', 'old', 'old', 'old']);
    const stuck = scene.left.lanes[0]!.boxes.find((box) => box.spill)!;
    expect(stuck.slot).toBe(0);
    expect(stuck.x - BOX / 2).toBeGreaterThan(STAMP_X);
    expect(stuck.tilt).not.toBe(0);
  });

  it('7초: 두 줄을 마치고 셋째 줄을 고치는 중이다', () => {
    const scene = run(7);
    expect(jammedLanes(scene)).toEqual([2]);
    expect(loaded(scene.left.lanes)).toEqual(['new', 'new', 'new', 'old']);
    expect(scene.left.fixed.map((fix) => fix.what)).toEqual(['stamp', 'slot', 'stamp', 'slot', 'stamp']);
  });

  it('10초: 왼쪽도 결국 모두 바꾼다. 차이는 고친 곳과 새어 나간 상자에 남는다', () => {
    const { left, right } = run(RUN);
    for (const panel of [left, right]) {
      expect(loaded(panel.lanes)).toEqual(['new', 'new', 'new', 'new']);
      const visible = panel.lanes.flatMap((lane) => lane.boxes).filter((box) => box.x > STAMP_X && box.x < 640 + BOX / 2);
      expect(visible.every((box) => box.mark === 'new')).toBe(true);
    }
    expect(left.fixed).toHaveLength(LANE_COUNT * 2);
    expect(right.fixed).toHaveLength(1);
    expect(left.leaked).toHaveLength(14);
    expect(right.leaked).toHaveLength(LANE_COUNT);
    expect(jammedLanes(run(RUN))).toEqual([]);
    expect(left.wrench).toBeNull();
  });

  it('오른쪽에서는 한 번도 걸리지 않고 벨트가 멈추지 않는다', () => {
    let last = -Infinity;
    for (const t of range(0, RUN, 0.05)) {
      const { lanes } = run(t).right;
      expect(lanes.flatMap((lane) => lane.boxes).some((box) => box.spill || box.tilt !== 0)).toBe(false);
      expect(lanes[0]!.beltOut).toBeGreaterThan(last);
      last = lanes[0]!.beltOut;
    }
  });

  it('렌치는 한 번에 한 줄만 고친다', () => {
    REPAIRS.slice(1).forEach((repair, index) => {
      const before = REPAIRS[index]!;
      expect(repair.stop).toBeGreaterThan(before.go);
    });
    expect(REPAIRS.at(-1)!.go).toBeLessThan(RUN - 1);
  });
});

describe('움직임의 이음새', () => {
  const clicks = [0, -0.35, -1.1];

  it('왼쪽 줄은 뒤로 가거나 건너뛰지 않는다', () => {
    const step = 1 / 120;
    for (const repair of REPAIRS) {
      let last = heldFlow(repair, -PERIOD);
      for (const t of range(-PERIOD + step, RUN + 3, step)) {
        const now = heldFlow(repair, t);
        expect(now - last).toBeGreaterThanOrEqual(-1e-9);
        expect(now - last).toBeLessThan(0.15);
        last = now;
      }
    }
  });

  it('상자는 순간이동하지 않고 서로 겹치지 않는다', () => {
    const step = 1 / 60;
    for (const click of clicks) {
      const last = new Map<string, number>();
      for (const t of range(click, RUN + 2, step)) {
        run(t, click).left.lanes.forEach((lane, index) => {
          const boxes = [...lane.boxes].sort((a, b) => a.id - b.id);
          boxes.forEach((box, order) => {
            const key = `${index}:${box.id}`;
            const before = last.get(key);
            if (before !== undefined) expect(Math.abs(box.x - before)).toBeLessThan(BOX / 2);
            last.set(key, box.x);
            const next = boxes[order + 1];
            if (next) expect(box.x - next.x).toBeGreaterThanOrEqual(BOX);
          });
        });
      }
    }
  });

  it('찍힌 도장은 바뀌지 않는다', () => {
    const seen = new Map<string, string>();
    for (const t of range(0, RUN, 0.05)) {
      const scene = run(t);
      for (const side of ['left', 'right'] as const) {
        scene[side].lanes.forEach((lane, index) => {
          for (const box of lane.boxes) {
            const key = `${side}${index}:${box.id}`;
            const before = seen.get(key);
            if (before && before !== 'none') expect(box.mark).toBe(before);
            seen.set(key, box.mark);
          }
        });
      }
    }
  });
});

describe('바닥에 쌓이는 것', () => {
  it('왼쪽은 줄마다 도장과 칸 두 번, 오른쪽은 한 번 고친다', () => {
    expect(FIX_TIMES.left).toHaveLength(8);
    expect(FIX_TIMES.right).toEqual([{ what: 'stamp', at: PLUG.docked }]);
  });

  it('누른 뒤 실제로 옛 도장이 찍힌 상자만 센다', () => {
    for (const click of [0, -0.3, -0.7, -1.19]) {
      const scenes = range(click, RUN, 0.02).map((t) => run(t, click));
      for (const side of ['left', 'right'] as const) {
        const marked = new Set<string>();
        const already = new Set<string>();
        scenes.forEach((scene, frame) =>
          scene[side].lanes.forEach((lane, index) => {
            for (const box of lane.boxes) {
              if (box.mark !== 'old') continue;
              (frame === 0 ? already : marked).add(`${index}:${box.id}`);
            }
          }),
        );
        const fresh = [...marked].filter((key) => !already.has(key));
        const atClick = oldStampTimes(side, click).filter((at) => at <= click + 1e-9).length;
        expect(oldStampTimes(side, click)).toHaveLength(fresh.length + atClick);
      }
    }
  });

  it('언제 눌러도 왼쪽이 훨씬 많고, 오른쪽은 줄마다 한 개다', () => {
    for (const click of [...range(-1.19, -0.09, 0.1), 0]) {
      expect(oldStampTimes('right', click)).toHaveLength(LANE_COUNT);
      const left = oldStampTimes('left', click).length;
      expect(left).toBeGreaterThanOrEqual(14);
      expect(left).toBeLessThanOrEqual(17);
    }
  });

  it('first 이후 상자에는 옛 도장 누름 동작이 일어나지 않고, 음수 시각에서도 NaN이 없다', () => {
    // 왼쪽 2·3번째 줄은 4.32초, 5.76초에 first 상자가 도달할 수 있으므로 옛 도장이 눌리면 안 된다.
    expect(run(4.32).left.lanes[1]!.press).toBe(0);
    expect(run(5.76).left.lanes[2]!.press).toBe(0);
    const farNegative = sceneAt({ t: -1000, click: 0, crack: 1 });
    for (const lane of farNegative.left.lanes) {
      expect(Number.isNaN(lane.bump)).toBe(false);
    }
  });
});
