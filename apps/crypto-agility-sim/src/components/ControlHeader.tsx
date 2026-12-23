import { ArrowRight, Check, FileText, RotateCcw } from 'lucide-react';
import type { Ref } from 'react';
import type { PhaseMeta } from '../types/simulator';
import { SUMMARY_STAGE, cx, trimArrow, type Stage } from './theme';

interface ControlHeaderProps {
  ref?: Ref<HTMLElement>;
  phases: PhaseMeta[];
  stage: Stage;
  unlocked: Stage;
  onSelect: (stage: Stage) => void;
  onAdvance: () => void;
  onUnlockAll: () => void;
}

export function ControlHeader({
  ref,
  phases,
  stage,
  unlocked,
  onSelect,
  onAdvance,
  onUnlockAll,
}: ControlHeaderProps) {
  const isSummary = stage === SUMMARY_STAGE;
  const actionLabel = isSummary ? '처음부터 다시 보기' : trimArrow(phases[stage].actionLabel);

  return (
    <header
      ref={ref}
      className="no-print sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-sm"
    >
      <div className="mx-auto grid max-w-[1360px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 px-4 py-2.5 sm:px-6 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:gap-x-10 xl:py-3">
        <div className="min-w-0">
          <h1 className="truncate text-base font-bold leading-6 tracking-tight text-ink">
            암호 전환 시뮬레이터
          </h1>
          <p className="hidden text-xs leading-4 text-muted sm:block">
            같은 전환을 두 구조에 적용하고 변경 범위를 비교합니다.
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3">
          {unlocked < SUMMARY_STAGE && (
            <button
              type="button"
              onClick={onUnlockAll}
              className="hidden rounded px-1.5 py-1 text-xs text-muted underline-offset-4 transition-colors hover:text-ink hover:underline sm:block"
            >
              전체 단계 열기
            </button>
          )}
          <button
            type="button"
            onClick={onAdvance}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-ink px-3 text-13 font-semibold text-white transition-colors hover:bg-slate-700 active:bg-slate-800 sm:min-w-[164px] sm:justify-center sm:px-4"
          >
            {isSummary && <RotateCcw aria-hidden className="size-3.5" strokeWidth={2.25} />}
            {actionLabel}
            {!isSummary && <ArrowRight aria-hidden className="size-4" strokeWidth={2.25} />}
          </button>
        </div>

        <nav
          aria-label="전환 단계"
          className="col-span-2 xl:col-span-1 xl:col-start-2 xl:row-start-1"
        >
          <ol className="flex items-start sm:items-center">
            {phases.map((meta) => (
              <TimelineStop
                key={meta.phase}
                stop={meta.phase}
                label={meta.shortLabel}
                stage={stage}
                unlocked={unlocked}
                onSelect={onSelect}
              />
            ))}
            <TimelineStop
              stop={SUMMARY_STAGE}
              label="요약"
              stage={stage}
              unlocked={unlocked}
              onSelect={onSelect}
            />
          </ol>
        </nav>
      </div>
    </header>
  );
}

function TimelineStop({
  stop,
  label,
  stage,
  unlocked,
  onSelect,
}: {
  stop: Stage;
  label: string;
  stage: Stage;
  unlocked: Stage;
  onSelect: (stage: Stage) => void;
}) {
  const active = stop === stage;
  const reachable = stop <= unlocked;
  const passed = reachable && stop < stage;
  const isSummary = stop === SUMMARY_STAGE;

  return (
    <li className={cx('flex items-start sm:items-center', stop > 0 && 'flex-1')}>
      {stop > 0 && (
        <span
          aria-hidden
          className={cx(
            'mt-[11px] h-px flex-1 transition-colors duration-300 sm:mt-0',
            reachable ? 'bg-slate-500' : 'bg-line',
          )}
        />
      )}
      <button
        type="button"
        disabled={!reachable}
        aria-current={active ? 'step' : undefined}
        title={reachable ? undefined : '앞 단계를 먼저 적용하면 열립니다'}
        onClick={() => onSelect(stop)}
        className="group flex flex-col items-center gap-1 rounded-md px-1.5 sm:flex-row sm:gap-2 sm:px-2 sm:py-1"
      >
        <span
          className={cx(
            'grid size-[22px] shrink-0 place-items-center rounded-full border font-mono text-2xs font-semibold transition-colors',
            active && 'border-ink bg-ink text-white',
            !active && reachable && 'border-slate-500 bg-white text-slate-700 group-hover:border-ink group-hover:bg-slate-100',
            !reachable && 'border-line bg-white text-slate-400',
          )}
        >
          {isSummary ? (
            <FileText aria-hidden className="size-3" strokeWidth={2.25} />
          ) : passed ? (
            <Check aria-label={`${stop}단계 완료`} className="size-3" strokeWidth={3} />
          ) : (
            stop
          )}
        </span>
        <span
          className={cx(
            'whitespace-nowrap text-2xs sm:text-13',
            active && 'font-semibold text-ink',
            !active && reachable && 'text-slate-600 group-hover:text-ink',
            !reachable && 'text-slate-400',
          )}
        >
          {label}
        </span>
      </button>
    </li>
  );
}
