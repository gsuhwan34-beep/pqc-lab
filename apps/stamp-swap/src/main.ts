import './style.css';
import { APP_GIST, APP_NAME, BUTTON, HEADLINE, INTRO_TIME, SHARED_WORK, plain } from './copy';
import { simulatorHref } from './link';
import { mountScene, type Phase, type StillMoment } from './scene';
import { RUN } from './scene/timeline';
import { inlineMark } from './scene/marks';

/*
 * 주소 뒤에 붙이는 값(영상·정지 그림을 뽑을 때 쓴다)
 *   ?mode=loop   버튼 없이 되풀이
 *   ?t=3.5       교체를 누른 뒤 3.5초의 모습에서 멈춤
 */

const PHASES: readonly Phase[] = ['steady', 'cracked', 'swapping', 'done'];
const ARROW =
  '<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

const app = document.querySelector<HTMLDivElement>('#app')!;
const params = new URLSearchParams(location.search);
const frozen = params.get('t');

app.innerHTML = `
  <header class="bar">
    <h1>${APP_NAME}</h1>
    <p>${APP_GIST}</p>
  </header>
  <main></main>`;
const main = app.querySelector('main')!;

const parsedFrozen = frozen !== null && frozen.trim() !== '' ? Number(frozen) : NaN;
if (Number.isFinite(parsedFrozen)) showStage({ at: Math.max(0, Math.min(RUN + 10, parsedFrozen)) });
else if (params.get('mode') === 'loop') showStage({ loop: true });
else if (matchMedia('(prefers-reduced-motion: reduce)').matches) showStills();
else showStage({});

function headline(phase: Phase): string {
  return HEADLINE[phase]
    .split('|')
    .map((part) => `<span>${part}</span>`)
    .join(' ')
    .replace('{old}', inlineMark('old'))
    .replace('{cracked}', inlineMark('cracked'))
    .replace('{new}', inlineMark('new'));
}

function simulatorLink(): string {
  return `<a class="button light" href="${simulatorHref(location.pathname)}">${BUTTON.simulator}${ARROW}</a>`;
}

/* ── 움직이는 화면 ─────────────────────────────────────── */

function showStage({ loop = false, at }: { loop?: boolean; at?: number }): void {
  main.className = 'stage';
  main.innerHTML = `
    <div class="talk">
      ${PHASES.map(
        (phase) => `
        <div class="line" data-phase="${phase}">
          <p class="headline">${headline(phase)}</p>
          ${loop || phase === 'steady' ? '' : `<div class="actions">${actions(phase)}</div>`}
        </div>`,
      ).join('')}
    </div>
    <p class="hear" role="status"></p>
    <div class="scene"></div>
    <p class="shared line" data-phase="done">${SHARED_WORK}</p>`;

  const lines = [...main.querySelectorAll<HTMLElement>('.line')];
  const hear = main.querySelector<HTMLElement>('.hear')!;
  const fill = main.querySelector<HTMLElement>('.fill');

  const stage = main.querySelector<HTMLElement>('.scene')!;
  const view = followScene(stage);
  /** 키보드로 누른 사람은 다음 버튼으로 이어 준다. 버튼이 바뀌면 초점이 사라지기 때문이다. */
  let byKeyboard = false;
  const scene = mountScene(stage, {
    crackAt: INTRO_TIME,
    ...(at === undefined ? { mode: loop ? 'loop' : 'interactive' } : { mode: 'still', at }),
    onPhase(phase) {
      for (const line of lines) line.inert = line.dataset['phase'] !== phase;
      main.dataset['phase'] = phase;
      hear.textContent = plain(HEADLINE[phase]);
      if (phase === 'done') view.back();
      if (byKeyboard) main.querySelector<HTMLElement>(`.line[data-phase="${phase}"] button`)?.focus({ preventScroll: true });
    },
    onProgress(progress) {
      fill?.style.setProperty('transform', `scaleX(${progress.toFixed(4)})`);
    },
  });

  main.querySelector('[data-swap]')?.addEventListener('click', (event) => {
    byKeyboard = (event as MouseEvent).detail === 0;
    scene.play();
    view.enter();
  });
  main.querySelector('[data-again]')?.addEventListener('click', (event) => {
    byKeyboard = (event as MouseEvent).detail === 0;
    if (at !== undefined) {
      scene.destroy();
      showStage({});
      return;
    }
    scene.reset();
  });
}

/**
 * 작은 휴대폰에서는 두 칸이 버튼과 함께 한 화면에 들어오지 않는다.
 * 재생하는 동안만 두 칸이 다 보이게 내렸다가, 끝나면 마지막 문장으로 돌아온다.
 * 그사이 직접 스크롤했다면 건드리지 않는다.
 */
function followScene(el: HTMLElement): { enter(): void; back(): void } {
  let from: number | null = null;
  let to = 0;
  return {
    enter() {
      const hidden = el.getBoundingClientRect().bottom + 8 - innerHeight;
      if (hidden <= 0) return;
      from = scrollY;
      to = scrollY + hidden;
      scrollTo({ top: to, behavior: 'smooth' });
    },
    back() {
      if (from !== null && Math.abs(scrollY - to) < 24) scrollTo({ top: from, behavior: 'smooth' });
      from = null;
    },
  };
}

function actions(phase: Exclude<Phase, 'steady'>): string {
  switch (phase) {
    case 'cracked':
      return `<button type="button" class="button alarm" data-swap>${BUTTON.swap}</button>`;
    case 'swapping':
      return `<span class="button waiting"><span class="fill"></span><span class="word">${BUTTON.swapping}</span></span>`;
    case 'done':
      return `<button type="button" class="button quiet" data-again>${BUTTON.again}</button>${simulatorLink()}`;
  }
}

/* ── 동작 줄이기 설정: 전·중·후 정지 그림 3장 ─────────── */

function showStills(): void {
  const cuts: readonly { at: StillMoment; phase: Phase }[] = [
    { at: 'before', phase: 'cracked' },
    { at: 'during', phase: 'swapping' },
    { at: 'after', phase: 'done' },
  ];
  main.className = 'stills';
  main.innerHTML = `
    <p class="headline intro">${headline('steady')}</p>
    <ol>
      ${cuts.map(({ phase }) => `<li><div class="above"><p class="headline">${headline(phase)}</p></div><div class="scene"></div></li>`).join('')}
    </ol>
    <p class="shared">${SHARED_WORK}</p>
    <div class="actions">
      <button type="button" class="button quiet" data-animate>${BUTTON.animate}</button>
      ${simulatorLink()}
    </div>`;
  const scenes = [...main.querySelectorAll<HTMLElement>('.scene')].map((el, index) =>
    mountScene(el, { mode: 'still', at: cuts[index]!.at }),
  );
  main.querySelector('[data-animate]')!.addEventListener('click', () => {
    for (const scene of scenes) scene.destroy();
    showStage({});
    scrollTo(0, 0);
  });
}
