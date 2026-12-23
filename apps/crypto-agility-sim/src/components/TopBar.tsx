import { FileText } from 'lucide-react';
import type { Arch, Evidence, PhaseMeta, PhaseSnapshot } from '../types/simulator';
import { EvidencePopover } from './EvidencePopover';
import { PHASE_COPY, conclude } from './plainCopy';
import { ARCH, ARCHS, PHASES, SUMMARY_STAGE, cx, type Stage } from './theme';

interface TopBarProps {
  stage: Stage;
  visited: ReadonlySet<Stage>;
  onSelect: (stage: Stage) => void;
  onHome: () => void;
  evidence: Evidence[];
  note?: string;
}

const STEPS: { stage: Stage; label: string }[] = [
  ...PHASES.map((phase) => ({ stage: phase as Stage, label: PHASE_COPY[phase].step })),
  { stage: SUMMARY_STAGE, label: '요약' },
];

export function TopBar({ stage, visited, onSelect, onHome, evidence, note }: TopBarProps) {
  return (
    <header className="no-print on-navy sticky top-0 z-40 bg-navy text-white">
      <div className="mx-auto grid max-w-[1480px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 sm:px-6 lg:h-14 short:h-12 lg:grid-cols-[320px_minmax(0,1fr)_auto]">
        <h1 className="min-w-0 text-base font-bold tracking-tight lg:text-lg">
          <button
            type="button"
            onClick={onHome}
            title="표지로 돌아가기"
            className="-ml-2 block max-w-full truncate rounded-lg px-2 py-2 transition-colors hover:bg-navy-raised lg:py-1.5"
          >
            암호 전환 시뮬레이터
          </button>
        </h1>
        <nav aria-label="전환 단계" className="order-last col-span-2 pb-2 lg:order-none lg:col-span-1 lg:pb-0">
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
            reached ? 'bg-navy-soft' : 'bg-navy-line',
          )}
        />
      )}
      <button
        type="button"
        aria-current={active ? 'step' : undefined}
        onClick={() => onSelect(stage)}
        className={cx(
          'flex flex-col items-center gap-0.5 rounded-lg px-1 py-0.5 text-xs whitespace-nowrap transition-colors lg:mx-1 lg:h-9 lg:flex-row lg:gap-2 lg:rounded-full lg:py-0 lg:pr-3.5 lg:pl-1.5 lg:text-sm short:h-8',
          active
            ? 'font-bold text-white lg:bg-white lg:text-navy'
            : cx('font-medium hover:text-white lg:hover:bg-navy-raised', visited ? 'text-white' : 'text-navy-soft'),
        )}
      >
        <span
          className={cx(
            'tnum grid size-6 shrink-0 place-items-center rounded-full border text-xs font-bold',
            active
              ? 'border-white bg-white text-navy lg:border-navy lg:bg-navy lg:text-white'
              : visited
                ? 'border-navy-soft/60 bg-navy-soft/30 text-white'
                : 'border-navy-soft/50 text-navy-soft',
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

/** 이 단계의 사건과 결론. 두 결론은 바로 아래 두 비교 칸과 같은 세로줄에 놓인다. */
export function ConclusionStrip({ meta, snapshot }: { meta: PhaseMeta; snapshot: PhaseSnapshot }) {
  const copy = PHASE_COPY[meta.phase];
  return (
    <section aria-label="이 단계의 결론" className="bg-navy text-white">
      <div className="mx-auto grid max-w-[1480px] grid-cols-2 gap-x-4 gap-y-3 px-4 pt-2 pb-4 sm:px-6 lg:grid-cols-[320px_minmax(0,1fr)_minmax(0,1fr)] lg:border-t lg:border-navy-line lg:py-3 short:py-2">
        <div className="col-span-2 lg:col-span-1">
          <p className="text-lg leading-7 font-bold tracking-tight">{copy.event}</p>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white/90">
            {copy.title}
            {meta.isAssumption && (
              <span className="rounded border border-dashed border-navy-soft/70 px-1.5 text-2xs leading-[18px] font-medium text-navy-soft">
                {meta.assumptionBadge ?? '가정 시나리오'}
              </span>
            )}
          </h2>
          <p className="text-13 text-navy-soft">{copy.what}</p>
        </div>
        {ARCHS.map((arch) => (
          <ConclusionCell key={arch} arch={arch} snapshot={snapshot} />
        ))}
      </div>
    </section>
  );
}

function ConclusionCell({ arch, snapshot }: { arch: Arch; snapshot: PhaseSnapshot }) {
  const { lead, tail, edited } = conclude(snapshot, arch);
  return (
    <div
      className={cx(
        'min-w-0 lg:self-center lg:pl-4',
        edited.length > 0 ? '[--count:#ffb877]' : '[--count:#a9cdfb]',
      )}
    >
      <p className="text-xs font-medium text-navy-soft">{ARCH[arch].short}했을 때</p>
      <p className="flex flex-wrap items-baseline gap-x-2.5 text-lg leading-7 font-bold tracking-tight sm:text-[22px] sm:leading-8">
        <span>
          {lead.split(/(\d+곳)/u).map((part, index) =>
            /^\d+곳$/u.test(part) ? (
              <span key={index} className="tnum text-(--count)">
                {part}
              </span>
            ) : (
              part
            ),
          )}
        </span>
        {tail && <span className="text-13 leading-5 font-medium text-navy-soft sm:text-sm">{tail}</span>}
        {snapshot.phase >= 1 && (
          <span className="text-xs leading-5 font-normal text-navy-soft/80">· 장비·앱 준비는 별도</span>
        )}
      </p>
    </div>
  );
}
