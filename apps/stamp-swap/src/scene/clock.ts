import { PERIOD, RUN, idle, type Moment } from './timeline';

/*
 * 화면의 시간을 센다. DOM을 모르므로 그대로 테스트할 수 있다.
 * 흐른 시간만 더해 받으니, 정지 그림이나 영상처럼 원하는 시각을 골라 그릴 수도 있다.
 */

export type Phase = 'steady' | 'cracked' | 'swapping' | 'done';
export type StillMoment = 'before' | 'during' | 'after';

/** 멀쩡히 도장을 찍는 모습을 먼저 보여준 뒤 금이 간다. 첫 문장이 길면 붙이는 쪽에서 늦춘다. */
export const CRACK_AT = 1.8;
const CRACK_TIME = 0.35;
/** 금이 간 것을 알아볼 시간 */
const CRACK_READ = 1.6;
/** 자동 반복에서 버튼을 누르는 시각. 벨트가 튀지 않게 박자에 맞춘다. */
export const loopClickAt = (crackAt: number): number => Math.ceil((crackAt + CRACK_READ) / PERIOD) * PERIOD;
/** 자동 반복에서 끝 화면을 보여주는 시간 */
export const LOOP_HOLD = 3.2;

/** 동작 줄이기 설정에서 보여줄 세 장면. during은 새 도장이 칸을 넘쳐 걸린 순간이다. */
export const STILL_MOMENTS: Record<StillMoment, Moment> = {
  before: { t: -0.5, click: null, crack: 1 },
  during: { t: 3.5, click: 0, crack: 1 },
  after: { t: RUN, click: 0, crack: 1 },
};

export interface Clock {
  readonly phase: Phase;
  readonly moment: Moment;
  /** 0→1. 교체 이야기가 얼마나 지났는가 */
  readonly progress: number;
  advance(seconds: number): void;
  play(): void;
  reset(): void;
  seek(t: number): void;
}

export function createClock({ loop = false, crackAt = CRACK_AT }: { loop?: boolean; crackAt?: number } = {}): Clock {
  const loopClick = loopClickAt(crackAt);
  /** 처음 화면이 뜬 뒤 흐른 시간 */
  let waited = 0;
  let run: { t: number; click: number } | null = null;

  const phase = (): Phase => {
    if (run) return run.t >= RUN ? 'done' : 'swapping';
    return waited >= crackAt ? 'cracked' : 'steady';
  };

  const clock: Clock = {
    get phase() {
      return phase();
    },
    get moment() {
      if (run) return { t: run.t, click: run.click, crack: 1 };
      return {
        t: idle(waited),
        click: null,
        crack: Math.min(1, Math.max(0, (waited - crackAt) / CRACK_TIME)),
      };
    },
    get progress() {
      if (!run) return 0;
      return Math.min(1, Math.max(0, (run.t - run.click) / (RUN - run.click)));
    },
    advance(seconds) {
      if (run) run.t += seconds;
      else waited += seconds;
      if (!loop) return;
      if (!run && waited >= loopClick) run = { t: waited - loopClick, click: 0 };
      else if (run && run.t >= RUN + LOOP_HOLD) {
        const extra = run.t - (RUN + LOOP_HOLD);
        clock.reset();
        waited = extra;
      }
    },
    play() {
      if (run || phase() !== 'cracked') return;
      const t = idle(waited);
      run = { t, click: t };
    },
    reset() {
      waited = 0;
      run = null;
    },
    seek(t) {
      waited = crackAt + CRACK_TIME;
      run = { t, click: 0 };
    },
  };
  return clock;
}
