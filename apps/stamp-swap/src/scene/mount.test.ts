// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CRACK_AT, type Phase } from './clock';
import { NEW_RADIUS, TIGHT_SLOT } from './geometry';
import { mountScene } from './mount';
import { RUN } from './timeline';

let frame: FrameRequestCallback | null;
let now: number;
let host: HTMLElement;

/** seconds초를 잘게 나눠 흘린다. */
function play(seconds: number): void {
  const end = now + seconds * 1000;
  while (now < end) {
    now += 50;
    const callback = frame;
    frame = null;
    callback?.(now);
  }
}

const visible = (selector: string) =>
  [...host.querySelectorAll(selector)].filter((node) => node.getAttribute('visibility') !== 'hidden');

beforeEach(() => {
  frame = null;
  now = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frame = callback;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    frame = null;
  });
  host = document.createElement('div');
  document.body.append(host);
});

afterEach(() => {
  vi.unstubAllGlobals();
  host.remove();
});

describe('interactive', () => {
  it('두 칸을 그리고, play부터 끝까지 단계를 순서대로 알린다', () => {
    const phases: Phase[] = [];
    const progress: number[] = [];
    const scene = mountScene(host, {
      mode: 'interactive',
      onPhase: (phase) => phases.push(phase),
      onProgress: (value) => progress.push(value),
    });
    expect(host.querySelectorAll('svg.ss-panel')).toHaveLength(2);
    play(CRACK_AT + 0.5);
    scene.play();
    play(RUN + 1.5);
    expect(phases).toEqual(['steady', 'cracked', 'swapping', 'done']);
    expect(progress.at(-1)).toBe(1);
    expect(visible('.ss-left [data-fix]')).toHaveLength(8);
    expect(visible('.ss-right [data-fix]')).toHaveLength(1);
    expect(visible('.ss-right [data-leak]')).toHaveLength(4);
    scene.reset();
    expect(scene.phase).toBe('steady');
    expect(visible('[data-fix]')).toHaveLength(0);
  });

  it('탭을 가렸다 돌아와도 이야기를 건너뛰지 않는다', () => {
    const scene = mountScene(host, { mode: 'interactive' });
    play(CRACK_AT + 0.5);
    scene.play();
    play(1);
    now += 60_000;
    play(1);
    expect(scene.phase).toBe('swapping');
  });

  it('떼어 내면 흔적과 타이머가 남지 않는다', () => {
    const scene = mountScene(host, { mode: 'interactive' });
    play(0.1);
    scene.destroy();
    expect(host.childElementCount).toBe(0);
    expect(frame).toBeNull();
  });

  it('onPhase 콜백 안에서 destroy()를 불러도 다음 프레임이 예약되지 않는다', () => {
    let handle: ReturnType<typeof mountScene> | null = null;
    handle = mountScene(host, {
      mode: 'interactive',
      onPhase(phase) {
        if (phase === 'cracked') handle?.destroy();
      },
    });
    play(CRACK_AT + 0.2);
    expect(frame).toBeNull();
    expect(host.childElementCount).toBe(0);
  });
});

describe('still', () => {
  it('타이머 없이 한 순간만 그린다', () => {
    const phases: Phase[] = [];
    const progress: number[] = [];
    mountScene(host, {
      mode: 'still',
      at: 'during',
      onPhase: (phase) => phases.push(phase),
      onProgress: (value) => progress.push(value),
    });
    expect(frame).toBeNull();
    expect(phases).toEqual(['swapping']);
    expect(progress.at(-1)).toBeCloseTo(0.35, 2);
    expect(visible('[data-spill]')).toHaveLength(1);
    const clip = host.querySelector('.ss-left clipPath[id$="slot0"] rect')!;
    expect(Number(clip.getAttribute('width'))).toBeCloseTo(TIGHT_SLOT, 1);
    expect(Number(host.querySelector('[data-spill] circle')!.getAttribute('r'))).toBeCloseTo(NEW_RADIUS, 1);
  });

  it('전과 후, 그리고 원하는 초를 고를 수 있고 seek 시 단계와 진행률도 갱신된다', () => {
    expect(mountScene(host, { mode: 'still', at: 'before' }).phase).toBe('cracked');
    expect(mountScene(host, { mode: 'still', at: 'after' }).phase).toBe('done');
    const phases: Phase[] = [];
    const progress: number[] = [];
    const still = mountScene(host, {
      mode: 'still',
      at: 5,
      onPhase: (phase) => phases.push(phase),
      onProgress: (value) => progress.push(value),
    });
    expect(still.phase).toBe('swapping');
    expect(progress.at(-1)).toBeCloseTo(0.5, 2);
    still.seek(RUN);
    expect(still.phase).toBe('done');
    expect(phases).toEqual(['swapping', 'done']);
    expect(progress.at(-1)).toBe(1);
  });
});

describe('loop', () => {
  it('play를 부르지 않아도 되풀이된다', () => {
    const phases: Phase[] = [];
    mountScene(host, { mode: 'loop', onPhase: (phase) => phases.push(phase) });
    play(20);
    expect(phases.slice(0, 5)).toEqual(['steady', 'cracked', 'swapping', 'done', 'steady']);
  });
});

it('한 화면에 여러 개 붙여도 id가 겹치지 않는다', () => {
  mountScene(host, { mode: 'still', at: 'before' });
  mountScene(host, { mode: 'still', at: 'during' });
  const ids = [...host.querySelectorAll('[id]')].map((node) => node.id);
  expect(new Set(ids).size).toBe(ids.length);
});

it('그림의 뜻을 말로도 전한다', () => {
  mountScene(host, { mode: 'still', at: 'during' });
  const [left, right] = [...host.querySelectorAll('svg.ss-panel')].map((svg) => svg.getAttribute('aria-label'));
  expect(left).toContain('새 도장이 칸보다 커서 상자가 걸렸습니다');
  expect(right).toContain('네 줄이 모두 새 도장');

  host.innerHTML = '';
  mountScene(host, { mode: 'still', at: 'after' });
  const [leftEnd, rightEnd] = [...host.querySelectorAll('svg.ss-panel')].map((svg) => svg.getAttribute('aria-label'));
  expect(leftEnd).toContain('이번에 고친 곳 8곳');
  expect(leftEnd).toContain('옛 도장 상자 14개');
  expect(rightEnd).toContain('이번에 고친 곳 1곳');
  expect(rightEnd).toContain('옛 도장 상자 4개');
});
