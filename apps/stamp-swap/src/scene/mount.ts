import './scene.css';
import { STILL_MOMENTS, createClock, type Phase, type StillMoment } from './clock';
import { createPanel } from './draw';
import { sceneAt, type Moment } from './timeline';

/*
 * 장면을 화면에 붙인다. 두 칸만 그리므로 제목과 버튼은 붙이는 쪽에서 정한다.
 *
 *   mountScene(el, { mode: 'interactive' })            play()를 부르면 10초 이야기가 시작된다
 *   mountScene(el, { mode: 'loop' })                   버튼 없이 처음부터 끝까지 되풀이된다
 *   mountScene(el, { mode: 'still', at: 'during' })    한 순간만 그린다. at에 초를 넣어도 된다
 *
 * 폭이 넓으면 좌우, 좁으면 위아래로 놓인다. 화면이 아니라 el의 폭을 따른다.
 */

export type SceneMode = 'interactive' | 'loop' | 'still';

export interface SceneOptions {
  mode: SceneMode;
  /** still에서 그릴 순간. 기본은 during */
  at?: StillMoment | number;
  /** 붙인 뒤 도장에 금이 가기까지의 초. 첫 문장을 읽을 시간에 맞춘다. 기본은 1.8 */
  crackAt?: number;
  /** 장면의 단계가 바뀔 때마다. 붙인 직후에도 한 번 부른다. */
  onPhase?: (phase: Phase) => void;
  /** 매 프레임, 교체 이야기의 진행 정도 0→1 */
  onProgress?: (progress: number) => void;
}

export interface SceneHandle {
  readonly phase: Phase;
  /** 긴급 교체. 금이 간 뒤에만 시작되고, 진행 중에는 아무 일도 하지 않는다. */
  play(): void;
  reset(): void;
  /** 교체를 누른 뒤 t초의 모습으로 옮긴다. */
  seek(t: number): void;
  destroy(): void;
}

/** 탭을 가렸다 돌아왔을 때 이야기가 건너뛰지 않게 한다. */
const LONGEST_STEP = 0.1;

export function mountScene(el: HTMLElement, options: SceneOptions): SceneHandle {
  const { mode, crackAt, onPhase, onProgress } = options;
  const root = document.createElement('div');
  root.className = 'ss-scene';
  const stage = document.createElement('div');
  stage.className = 'ss-stage';
  const panels = [createPanel('left'), createPanel('right')];
  stage.append(...panels.map((panel) => panel.svg));
  root.append(stage);
  el.append(root);

  const draw = (moment: Moment) => {
    const scene = sceneAt(moment);
    for (const panel of panels) panel.update(scene);
  };

  if (mode === 'still') {
    const { at = 'during' } = options;
    const clock = createClock();
    let destroyed = false;
    let moment: Moment;
    let phase: Phase;
    if (typeof at === 'number') {
      clock.seek(at);
      moment = clock.moment;
      phase = clock.phase;
    } else {
      moment = STILL_MOMENTS[at];
      if (at === 'before') {
        phase = 'cracked';
      } else {
        clock.seek(moment.t);
        phase = clock.phase;
      }
    }
    draw(moment);
    onProgress?.(clock.progress);
    onPhase?.(phase);
    return {
      get phase() {
        return phase;
      },
      play() {},
      reset() {},
      seek(t) {
        if (destroyed) return;
        clock.seek(t);
        phase = clock.phase;
        draw(clock.moment);
        onProgress?.(clock.progress);
        onPhase?.(phase);
      },
      destroy() {
        destroyed = true;
        root.remove();
      },
    };
  }

  const clock = createClock({ loop: mode === 'loop', crackAt });
  let shown: Phase | null = null;
  let last: number | null = null;
  let request = 0;
  let destroyed = false;

  const onVisibility = () => {
    if (document.hidden) last = null;
  };
  document.addEventListener('visibilitychange', onVisibility);

  const refresh = () => {
    if (destroyed) return;
    draw(clock.moment);
    onProgress?.(clock.progress);
    if (clock.phase !== shown) {
      shown = clock.phase;
      onPhase?.(shown);
    }
  };

  const tick = (now: number) => {
    if (destroyed) return;
    if (last !== null) clock.advance(Math.min(LONGEST_STEP, (now - last) / 1000));
    last = now;
    refresh();
    if (!destroyed) request = requestAnimationFrame(tick);
  };

  refresh();
  if (!destroyed) request = requestAnimationFrame(tick);

  return {
    get phase() {
      return clock.phase;
    },
    play() {
      if (destroyed) return;
      clock.play();
      refresh();
    },
    reset() {
      if (destroyed) return;
      clock.reset();
      refresh();
    },
    seek(t) {
      if (destroyed) return;
      clock.seek(t);
      refresh();
    },
    destroy() {
      destroyed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(request);
      root.remove();
    },
  };
}
