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
      className="no-print sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-xl"
    >
      <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2.5 px-4 sm:gap-x-4 py-2.5 sm:px-6 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:gap-x-8 xl:py-3">
        <div className="min-w-0">
          <h1 className="truncate text-sm leading-6 font-bold tracking-tight text-ink sm:text-base">
            암호 전환 시뮬레이터
          </h1>
          <p className="hidden truncate text-xs leading-4 text-muted sm:block">
            예측하기 어려운 알고리즘 교체 상황에서 두 구조의 대응 범위를 비교합니다.
          </p>
        </div>

        <div className="flex items-center gap-1 sm:gap-2.5">
          {unlocked < SUMMARY_STAGE && (
            <button
              type="button"
              onClick={onUnlockAll}
              className="rounded-md px-1.5 py-1.5 text-xs whitespace-nowrap sm:px-2 text-muted transition-colors hover:bg-raised hover:text-ink"
            >
              전체 단계 열기
            </button>
          )}
          <button
            type="button"
            onClick={onAdvance}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-agile px-3 text-13 font-bold whitespace-nowrap text-[#04131f] shadow-[0_0_0_1px_rgb(125_211_252/0.5),0_6px_24px_-6px_rgb(56_189_248/0.65)] transition-[background-color,box-shadow] hover:bg-[#7dd3fc] hover:shadow-[0_0_0_1px_rgb(186_230_253/0.7),0_8px_28px_-6px_rgb(56_189_248/0.85)] sm:min-w-[156px] sm:px-4"
          >
            {isSummary && <RotateCcw aria-hidden className="size-3.5" strokeWidth={2.5} />}
            {actionLabel}
            {!isSummary && <ArrowRight aria-hidden className="size-4" strokeWidth={2.5} />}
          </button>
        </div>

        <nav
          aria-label="전환 단계"
          className="col-span-2 xl:col-span-1 xl:col-start-2 xl:row-start-1"
        >
          <ol className="mx-auto flex max-w-[640px] items-start sm:items-center">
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

  return (
    <li className={cx('flex items-start sm:items-center', stop > 0 && 'flex-1')}>
      {stop > 0 && (
        <span
          aria-hidden
          className={cx(
            'mt-[11px] h-px flex-1 transition-colors duration-500 sm:mt-0',
            stop <= stage ? 'bg-agile/70' : reachable ? 'bg-edge' : 'bg-line',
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
            active && 'border-agile bg-agile/20 text-agile shadow-[0_0_0_3px_rgb(56_189_248/0.14)]',
            passed && 'border-agile/50 bg-agile/10 text-agile group-hover:border-agile',
            !active && !passed && reachable && 'border-edge text-soft group-hover:border-soft',
            !reachable && 'border-line text-muted/60',
          )}
        >
          {stop === SUMMARY_STAGE ? (
            <FileText aria-hidden className="size-3" strokeWidth={2.25} />
          ) : passed ? (
            <Check aria-label={`${stop}단계 완료`} className="size-3" strokeWidth={3} />
          ) : (
            stop
          )}
        </span>
        <span
          className={cx(
            'text-2xs whitespace-nowrap sm:text-13',
            active && 'font-semibold text-ink',
            !active && reachable && 'text-soft group-hover:text-ink',
            !reachable && 'text-muted/70',
          )}
        >
          {label}
        </span>
      </button>
    </li>
  );
}
