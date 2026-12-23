import { describe, expect, it } from 'vitest';
import { CRACK_AT, LOOP_HOLD, STILL_MOMENTS, createClock, loopClickAt } from './clock';
import { PERIOD, RUN } from './timeline';

describe('interactive', () => {
  it('멀쩡히 찍다가 금이 가고, 누르면 10초 동안 바뀐 뒤 끝난다', () => {
    const clock = createClock();
    expect(clock.phase).toBe('steady');
    expect(clock.moment.crack).toBe(0);
    clock.advance(CRACK_AT - 0.01);
    expect(clock.phase).toBe('steady');
    clock.advance(0.02);
    expect(clock.phase).toBe('cracked');
    clock.advance(1);
    expect(clock.moment).toMatchObject({ click: null, crack: 1 });
    clock.play();
    expect(clock.phase).toBe('swapping');
    clock.advance(RUN - clock.moment.t - 0.01);
    expect(clock.phase).toBe('swapping');
    clock.advance(0.02);
    expect(clock.phase).toBe('done');
    expect(clock.progress).toBe(1);
  });

  it('첫 문장이 길면 금이 가는 때를 늦출 수 있다', () => {
    const clock = createClock({ crackAt: 5.4 });
    clock.advance(5.3);
    expect(clock.phase).toBe('steady');
    expect(clock.moment.crack).toBe(0);
    clock.advance(0.2);
    expect(clock.phase).toBe('cracked');
  });

  it('누르지 않으면 혼자 시작하지 않는다', () => {
    const clock = createClock();
    clock.advance(600);
    expect(clock.phase).toBe('cracked');
    expect(clock.moment.t).toBeLessThanOrEqual(0);
    expect(clock.moment.t).toBeGreaterThanOrEqual(-PERIOD);
  });

  it('금이 가기 전과 바꾸는 중에는 눌러도 아무 일이 없다', () => {
    const clock = createClock();
    clock.play();
    expect(clock.phase).toBe('steady');
    clock.advance(3);
    clock.play();
    clock.advance(4);
    const { t, click } = clock.moment;
    clock.play();
    expect(clock.moment).toMatchObject({ t, click });
  });

  it('누른 순간의 박자를 이어받는다', () => {
    for (const wait of [1.9, 2.4, 3.33, 7.01]) {
      const clock = createClock();
      clock.advance(wait);
      const before = clock.moment.t;
      clock.play();
      expect(clock.moment).toMatchObject({ t: before, click: before });
      expect(clock.progress).toBe(0);
    }
  });

  it('처음부터 다시 볼 수 있다', () => {
    const clock = createClock();
    clock.seek(RUN);
    expect(clock.phase).toBe('done');
    clock.reset();
    expect(clock.phase).toBe('steady');
    expect(clock.moment).toEqual({ t: 0, click: null, crack: 0 });
  });
});

describe('loop', () => {
  it('버튼 없이 전 과정을 되풀이한다', () => {
    const clock = createClock({ loop: true });
    const seen: string[] = [];
    for (let time = 0; time < (loopClickAt(CRACK_AT) + RUN + LOOP_HOLD) * 2; time += 1 / 30) {
      if (seen.at(-1) !== clock.phase) seen.push(clock.phase);
      clock.advance(1 / 30);
    }
    expect(seen.slice(0, 8)).toEqual([
      'steady', 'cracked', 'swapping', 'done', 'steady', 'cracked', 'swapping', 'done',
    ]);
  });
});

describe('자동 반복에서 누르는 때', () => {
  it('금이 간 것을 알아볼 틈을 두고 박자에 맞춰 누른다', () => {
    for (const crackAt of [CRACK_AT, 2.4, 5.4]) {
      const click = loopClickAt(crackAt);
      expect(click - crackAt).toBeGreaterThanOrEqual(1.6 - 1e-9);
      expect(click - crackAt).toBeLessThan(1.6 + PERIOD);
      expect(click / PERIOD).toBeCloseTo(Math.round(click / PERIOD), 9);
    }
  });
});

describe('still', () => {
  it('전·중·후 세 순간을 고른다', () => {
    expect(STILL_MOMENTS.before.click).toBeNull();
    expect(STILL_MOMENTS.during.t).toBe(3.5);
    expect(STILL_MOMENTS.after.t).toBe(RUN);
  });
});
