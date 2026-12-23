import { FileText } from 'lucide-react';
import type { Evidence } from '../types/simulator';
import { EvidencePopover } from './EvidencePopover';
import { PHASE_COPY } from './plainCopy';
import { SUMMARY_STAGE, cx, type Stage } from './theme';

interface TopBarProps {
  stage: Stage;
  visited: ReadonlySet<Stage>;
  onSelect: (stage: Stage) => void;
  onHome: () => void;
  evidence: Evidence[];
  note?: string;
}

const STORY_PHASES = [1, 2, 3, 0] as const;

const STEPS: { stage: Stage; label: string }[] = [
  ...STORY_PHASES.map((phase) => ({ stage: phase as Stage, label: PHASE_COPY[phase].step })),
  { stage: SUMMARY_STAGE, label: '요약' },
];

/** 흰 바탕에 길 안내만 둔다. 진한 면은 아래 두 비교 머리글에만 쓴다. */
export function TopBar({ stage, visited, onSelect, onHome, evidence, note }: TopBarProps) {
  return (
    <header className="no-print sticky top-0 z-40 h-(--bar) border-b border-edge bg-surface text-ink">
      <div className="mx-auto grid h-full max-w-[1480px] grid-cols-[minmax(0,1fr)_auto] content-center items-center gap-x-4 px-4 sm:px-6 lg:grid-cols-[auto_minmax(0,1fr)_auto] xl:grid-cols-[320px_minmax(0,1fr)_auto]">
        <h1 className="min-w-0 text-base font-bold tracking-tight lg:text-lg">
          <button
            type="button"
            onClick={onHome}
            title="표지로 돌아가기"
            className="-ml-2 block max-w-full truncate rounded-lg px-2 py-1.5 transition-colors hover:bg-canvas lg:max-w-none"
          >
            암호 전환 시뮬레이터
          </button>
        </h1>
        <nav aria-label="전환 단계" className="order-last col-span-2 lg:order-none lg:col-span-1">
          <ol className="grid grid-cols-5 lg:flex lg:items-center">
            {STEPS.map((step, index) => (
              <Step
                key={step.stage}
                {...step}
                number={index + 1}
                active={step.stage === stage}
                visited={visited.has(step.stage)}
                reached={visited.has(step.stage) && visited.has(STEPS[index - 1]?.stage)}
                onSelect={onSelect}
              />
            ))}
          </ol>
        </nav>
        <EvidencePopover key={stage} evidence={evidence} note={note} />
      </div>
    </header>
  );
}

/** 좁은 화면에서는 동그라미 아래에, 넓은 화면에서는 옆에 이름을 둔다. 어느 단계든 바로 누를 수 있다. */
function Step({
  stage,
  label,
  number,
  active,
  visited,
  reached,
  onSelect,
}: {
  stage: Stage;
  label: string;
  number: number;
  active: boolean;
  visited: boolean;
  /** 앞 단계와 이어지는 선을 채울지 */
  reached: boolean;
  onSelect: (stage: Stage) => void;
}) {
  return (
    <li className="relative flex justify-center lg:items-center">
      {number > 1 && (
        <span
          aria-hidden
          className={cx(
            'absolute top-[13px] right-[calc(50%+17px)] left-[calc(-50%+17px)] h-0.5 rounded-full lg:static lg:w-4 xl:w-8',
            reached ? 'bg-ink' : 'bg-line',
          )}
        />
      )}
      <button
        type="button"
        aria-current={active ? 'step' : undefined}
        onClick={() => onSelect(stage)}
        className={cx(
          'flex flex-col items-center gap-0.5 rounded-lg px-1 py-0.5 text-xs whitespace-nowrap transition-colors hover:text-ink lg:mx-1 lg:h-9 lg:flex-row lg:gap-2 lg:rounded-full lg:py-0 lg:pr-3.5 lg:pl-1.5 lg:text-sm short:h-8',
          active
            ? 'font-bold text-ink lg:bg-canvas'
            : cx('font-medium lg:hover:bg-canvas', visited ? 'text-soft' : 'text-muted'),
        )}
      >
        <span
          className={cx(
            'tnum grid size-6 shrink-0 place-items-center rounded-full border text-xs font-bold',
            active
              ? 'border-ink bg-ink text-white'
              : visited
                ? 'border-ink bg-surface text-ink'
                : 'border-edge bg-surface text-muted',
          )}
        >
          {stage === SUMMARY_STAGE ? <FileText aria-hidden className="size-3" strokeWidth={2.5} /> : number}
        </span>
        {label}
        {visited && !active && <span className="sr-only"> (본 단계)</span>}
      </button>
    </li>
  );
}
