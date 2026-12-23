import { ArrowRight, Undo2 } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import type { Arch, Phase, PhaseSnapshot } from '../types/simulator';
import { ART_PANEL, SceneArt, type Beat } from './SceneArt';
import {
  ASSUMED_LABEL,
  ENTER_COMPARE,
  PHASE_COPY,
  REWIND_COPY,
  SCENE_COPY,
  outcomeOf,
} from './plainCopy';
import { ARCHS, ARCH_FILL, cx } from './theme';
import { ArchTitle, StageButton } from './ui';

interface SceneScreenProps {
  phase: Phase;
  snapshots: PhaseSnapshot[];
  onEnter: () => void;
}

/** 비교에 들어가기 전에 보는 한 장면. 무슨 일이 생겼는지만 보여주고, 할 일은 버튼 하나다. */
export function SceneScreen({ phase, snapshots, onEnter }: SceneScreenProps) {
  return phase === 0 ? (
    <RewindScene snapshots={snapshots} onEnter={onEnter} />
  ) : (
    <EventScene phase={phase} onEnter={onEnter} />
  );
}

function Stage({
  title,
  children,
  onEnter,
  cta = ENTER_COMPARE,
}: {
  title: ReactNode;
  children: ReactNode;
  onEnter: () => void;
  cta?: string;
}) {
  // 장면이 바뀌면 화면 낭독기도 새 제목부터 읽는다.
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);
  return (
    <main className="on-navy flex flex-1 flex-col bg-navy px-4 text-white sm:px-6">
      <div className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col justify-center gap-[clamp(1.25rem,4.4vh,2.75rem)] pt-[clamp(1.25rem,4vh,2.5rem)] lg:pb-[clamp(1.25rem,5vh,3.5rem)] low:gap-4 low:py-4">
        <h1 ref={titleRef} tabIndex={-1} className="text-center font-bold tracking-tight outline-none">
          {title}
        </h1>
        {children}
        <div className="flex justify-center max-lg:sticky max-lg:bottom-0 max-lg:-mx-4 max-lg:border-t max-lg:border-navy-line max-lg:bg-navy max-lg:py-3 sm:max-lg:-mx-6">
          <StageButton onClick={onEnter}>{cta}</StageButton>
        </div>
      </div>
    </main>
  );
}

const BEATS: { beat: Beat; label: string; delay: string }[] = [
  { beat: 'now', label: '지금 상태', delay: '0ms' },
  { beat: 'event', label: '벌어진 일', delay: '320ms' },
  { beat: 'todo', label: '해야 할 일', delay: '640ms' },
];

function EventScene({ phase, onEnter }: { phase: Exclude<Phase, 0>; onEnter: () => void }) {
  const copy = SCENE_COPY[phase];
  return (
    <Stage
      onEnter={onEnter}
      title={<span className="text-[30px] leading-tight sm:text-[clamp(36px,5.6vh,52px)]">{copy.title}</span>}
    >
      <ol className="grid grid-cols-1 gap-x-14 gap-y-12 max-lg:mx-auto max-lg:w-full max-lg:max-w-[440px] lg:grid-cols-3">
        {BEATS.map(({ beat, label, delay }, index) => (
          <li key={beat} className="animate-beat" style={{ animationDelay: delay }}>
            <div className={ART_PANEL(beat)}>
              <SceneArt scene={phase} beat={beat} />
              {index > 0 && (
                <ArrowRight
                  aria-hidden
                  className="absolute bottom-full left-1/2 mb-2 size-8 -translate-x-1/2 rotate-90 text-white lg:top-1/2 lg:right-full lg:bottom-auto lg:left-auto lg:mr-3 lg:mb-0 lg:translate-x-0 lg:-translate-y-1/2 lg:rotate-0"
                  strokeWidth={2.75}
                />
              )}
            </div>
            <p className="mt-4 flex items-center justify-center gap-2 text-15 font-semibold text-navy-soft">
              {label}
              {beat === 'event' && copy.assumed && (
                <span className="rounded border border-dashed border-navy-soft/70 px-1.5 text-xs leading-5 font-medium">
                  {ASSUMED_LABEL}
                </span>
              )}
            </p>
            <p className="mt-0.5 text-center text-xl leading-8 font-bold tracking-tight text-balance xl:text-[22px] min-[87rem]:text-2xl">
              {copy[beat]}
            </p>
          </li>
        ))}
      </ol>
    </Stage>
  );
}

/* ── 마지막 장면: 세 번의 결과를 놓고 처음으로 돌아간다 ── */

const PLAYED: readonly Phase[] = [1, 2, 3];

function RewindScene({ snapshots, onEnter }: Omit<SceneScreenProps, 'phase'>) {
  return (
    <Stage
      onEnter={onEnter}
      cta="처음으로 돌아가 확인하기"
      title={
        <>
          <span className="block text-lg leading-7 font-semibold text-white/85 sm:text-2xl sm:leading-9">
            {REWIND_COPY.claim}
          </span>
          <span className="mt-1 block text-[38px] leading-tight sm:text-[clamp(44px,7vh,64px)]">
            {REWIND_COPY.question}
          </span>
        </>
      }
    >
      <div className="mx-auto w-full max-w-[960px]">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
          {ARCHS.map((arch) => (
            <ScoreCard key={arch} arch={arch} snapshots={snapshots} />
          ))}
        </div>
        <p className="mt-5 low:mt-3 flex items-center justify-center gap-2.5 text-center text-lg font-bold tracking-tight sm:text-[22px] sm:leading-8">
          <Undo2 aria-hidden className="size-6 shrink-0" strokeWidth={2.75} />
          {REWIND_COPY.todo}
        </p>
      </div>
    </Stage>
  );
}

function ScoreCard({ arch, snapshots }: { arch: Arch; snapshots: PhaseSnapshot[] }) {
  const agile = arch === 'agile';
  return (
    <section
      className={cx(
        ARCH_FILL[arch],
        'flex flex-col rounded-2xl p-3.5 sm:p-6 low:p-4.5',
        !agile && 'ring-1 ring-white/25',
      )}
    >
      <ArchTitle arch={arch} as="h2" size="sm" />
      <dl className="mt-auto pt-3 sm:pt-4 low:pt-2.5">
        <div
          className={cx(
            'mb-1.5 flex h-12 items-center justify-between rounded-lg px-2.5 sm:h-14 sm:px-3.5 low:h-11',
            agile ? 'bg-white text-agile-ink' : 'bg-white/10 text-white',
          )}
        >
          <dt className="text-13 font-bold sm:text-base">{REWIND_COPY.before}</dt>
          <dd className={agile ? 'text-[32px] leading-none font-extrabold sm:text-[40px]' : 'text-13 font-semibold sm:text-base'}>
            {agile ? '?' : '준비 없음'}
          </dd>
        </div>
        {PLAYED.map((phase) => {
          const { count, verb } = outcomeOf(snapshots[phase], arch);
          return (
            <div
              key={phase}
              className="flex h-10 items-center justify-between border-b border-white/20 px-2.5 last:border-0 sm:h-12 sm:px-3.5 low:h-10"
            >
              <dt className="text-13 font-medium sm:text-base">{PHASE_COPY[phase].tab}</dt>
              <dd className="tnum text-lg font-bold tracking-tight sm:text-2xl">
                <span className={cx(count > 0 && 'text-edit-glow')}>{count}곳</span>
                <span className="max-sm:sr-only"> {verb}</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
