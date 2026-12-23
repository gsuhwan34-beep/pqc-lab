import { Play, RotateCcw, Stamp, Undo2, X } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
// 앱 #2는 따로 설치하고 따로 빌드한다. 장면과 문구는 기대는 라이브러리가 없어 소스를 그대로 가져온다.
import { mountScene, type Phase, type SceneHandle, type StillMoment } from '../../../stamp-swap/src/scene';
import { ANALOGY } from './analogyCopy';
import { cx } from './theme';

/** 창이 열리고 도장에 금이 가기까지, 금이 간 뒤 교체가 시작되기까지의 시간 */
const CRACK_AT_SECONDS = 2.4;
const SWAP_AFTER_MS = 1800;

/** ① 비교 칸 바로 위의 한 줄. 궁금한 사람만 눌러서 본다. */
export function AnalogyStrip() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <div className="flex items-center justify-between gap-3 rounded-xl border border-agile-line bg-agile-wash py-1.5 pr-1.5 pl-4">
        <p className="flex min-w-0 items-center gap-2.5 text-15 leading-5 font-bold tracking-tight text-ink sm:text-base">
          <Stamp aria-hidden className="size-5 shrink-0 text-agile" strokeWidth={2.25} />
          {ANALOGY.invite}
        </p>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-navy px-3.5 text-sm font-bold whitespace-nowrap text-white transition-colors hover:bg-navy-raised"
        >
          <Play aria-hidden className="size-3.5 fill-current" />
          {ANALOGY.open}
        </button>
      </div>
      {open && <AnalogyDialog onClose={close} />}
    </>
  );
}

/**
 * 도장 장면을 큰 창으로 보여준다. 초점 가두기와 되돌리기, ESC는 브라우저의 dialog가 맡는다.
 * 어떻게 닫든 dialog의 close 이벤트 하나로 모이고, 그때 창이 사라지면서 장면도 함께 정리된다.
 */
function AnalogyDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [phase, setPhase] = useState<Phase>('steady');
  /** 동작 줄이기 설정에서는 정지 그림부터 보여주고, 원하면 움직이게 한다. */
  const [moving, setMoving] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  /** 다시 볼 때마다 장면을 새로 붙인다. */
  const [take, setTake] = useState(0);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const ended = !moving || phase === 'done';

  // 휴대폰에서는 끝 문구가 그림 아래에 있으므로 끝나면 보이게 내린다.
  useEffect(() => {
    if (moving && phase === 'done') dialogRef.current?.scrollTo({ top: 9999, behavior: 'smooth' });
  }, [moving, phase]);

  const close = () => dialogRef.current?.close();
  const replay = () => {
    setPhase('steady');
    setMoving(true);
    setTake((value) => value + 1);
    // 누른 버튼이 곧 숨으므로 초점을 닫기 버튼으로 옮긴다.
    closeRef.current?.focus({ preventScroll: true });
    dialogRef.current?.scrollTo({ top: 0 });
  };

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        // 안쪽은 모두 아래 div가 덮고 있어, dialog가 직접 눌렸다면 바깥 배경이다.
        if (event.target === event.currentTarget) close();
      }}
      className="on-navy scroll-thin m-auto max-h-[calc(100dvh-1.5rem)] w-[min(1240px,calc(100vw-1.5rem))] max-w-none overflow-y-auto overscroll-contain rounded-2xl bg-navy p-0 text-white shadow-2xl backdrop:bg-ink/70"
    >
      <div className="px-4 pt-3 pb-4 sm:px-6 sm:pt-4 sm:pb-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-base font-bold tracking-tight text-navy-soft sm:text-lg">
            {ANALOGY.title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            aria-label="닫기"
            onClick={close}
            className="-mr-2 grid size-10 shrink-0 place-items-center rounded-lg text-navy-soft transition-colors hover:bg-navy-raised hover:text-white"
          >
            <X aria-hidden className="size-5" strokeWidth={2.5} />
          </button>
        </div>

        <p role="status" className={cx(CAPTION, 'mt-1 mb-3')}>
          {moving ? ANALOGY.caption[phase] : ANALOGY.caption.steady}
          {moving && ended && <span className="sr-only"> {MAPPING_TEXT}</span>}
        </p>

        {moving ? <MovingScene key={take} onPhase={setPhase} /> : <StillScenes />}

        {/* 재생 중에도 자리를 잡아 두어, 끝 문구가 나올 때 그림이 밀리지 않게 한다. */}
        <div
          className={cx(
            'mt-4 flex flex-col items-center gap-x-6 gap-y-3 transition-opacity duration-300 lg:flex-row lg:justify-between',
            !ended && 'invisible opacity-0',
          )}
        >
          <Mapping />
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={replay}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3.5 text-15 font-bold whitespace-nowrap text-white inset-ring-2 inset-ring-navy-soft/50 transition-colors hover:bg-navy-raised"
            >
              {moving ? (
                <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} />
              ) : (
                <Play aria-hidden className="size-3.5 fill-current" />
              )}
              {moving ? ANALOGY.replay : ANALOGY.animate}
            </button>
            <button
              type="button"
              onClick={close}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-white px-4.5 text-15 font-bold whitespace-nowrap text-navy transition-colors hover:bg-agile-wash"
            >
              <Undo2 aria-hidden className="size-4" strokeWidth={2.5} />
              {ANALOGY.back}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

const CAPTION = 'text-center text-xl leading-8 font-extrabold tracking-tight max-[389px]:text-lg max-[389px]:leading-8 sm:text-[28px] sm:leading-10';
const MAPPING_TEXT = ANALOGY.mapping.map(({ stamp, real }) => `${stamp} = ${real}`).join(' · ');

/** 비유를 실제 용어로 바꿔 준다. 왼쪽은 그림에서 본 것, 오른쪽 굵은 글자는 비교 화면에 나오는 말이다. */
function Mapping() {
  return (
    <p className="flex flex-col gap-x-2.5 text-center text-base leading-7 text-navy-soft sm:flex-row sm:flex-wrap sm:justify-center lg:text-lg">
      {ANALOGY.mapping.map(({ stamp, real }, index) => (
        <span key={stamp}>
          {index > 0 && <span className="mr-2.5 max-sm:sr-only"> · </span>}
          {stamp} = <strong className="font-bold text-white">{real}</strong>
        </span>
      ))}
    </p>
  );
}

/** 두 칸이 좌우로 놓이는 넓이에서는 머리글·끝 문구까지 한 화면에 들어오게 폭을 높이에 맞춘다. */
const SCENE_BOX = 'mx-auto w-full md:max-w-[calc((100dvh-15.5rem)*2.42)]';

/** 창이 열리면 저절로 시작해 끝까지 한 번 재생한다. */
function MovingScene({ onPhase }: { onPhase: (phase: Phase) => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let timer: number | undefined;
    const scene: SceneHandle = mountScene(hostRef.current!, {
      mode: 'interactive',
      crackAt: CRACK_AT_SECONDS,
      onPhase(phase) {
        onPhase(phase);
        if (phase === 'cracked') timer = window.setTimeout(() => scene.play(), SWAP_AFTER_MS);
      },
      onProgress(progress) {
        barRef.current?.style.setProperty('transform', `scaleX(${progress.toFixed(4)})`);
      },
    });
    return () => {
      window.clearTimeout(timer);
      scene.destroy();
    };
  }, [onPhase]);
  return (
    <div className={SCENE_BOX}>
      <div ref={hostRef} />
      <div aria-hidden className="mt-3 h-1 overflow-hidden rounded-full bg-navy-raised">
        <div ref={barRef} className="h-full origin-left bg-navy-soft" style={{ transform: 'scaleX(0)' }} />
      </div>
    </div>
  );
}

const STILLS: readonly { at: StillMoment; phase: Phase }[] = [
  { at: 'before', phase: 'cracked' },
  { at: 'during', phase: 'swapping' },
  { at: 'after', phase: 'done' },
];

/** 동작 줄이기 설정: 전·중·후 정지 그림 3장 */
function StillScenes() {
  return (
    <ol className="grid grid-cols-1 gap-x-5 gap-y-8 lg:grid-cols-3">
      {STILLS.map(({ at, phase }) => (
        <li key={at}>
          <p className="mb-2 text-center text-base leading-6 font-bold tracking-tight">{ANALOGY.caption[phase]}</p>
          <StillScene at={at} />
        </li>
      ))}
    </ol>
  );
}

function StillScene({ at }: { at: StillMoment }) {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scene = mountScene(hostRef.current!, { mode: 'still', at });
    return () => scene.destroy();
  }, [at]);
  return <div ref={hostRef} />;
}
