import type { Arch, Evidence, PhaseMeta, PhaseSnapshot } from '../types/simulator';
import { EvidencePopover } from './EvidencePopover';
import { PHASE_COPY, conclude } from './plainCopy';
import { ARCH, ARCHS, PHASES, SUMMARY_STAGE, cx, type Stage } from './theme';

interface TopBarProps {
  stage: Stage;
  onSelect: (stage: Stage) => void;
  evidence: Evidence[];
  note?: string;
}

const TABS: { stage: Stage; label: string }[] = [
  ...PHASES.map((phase) => ({ stage: phase as Stage, label: PHASE_COPY[phase].tab })),
  { stage: SUMMARY_STAGE, label: '요약' },
];

export function TopBar({ stage, onSelect, evidence, note }: TopBarProps) {
  return (
    <header className="no-print on-navy sticky top-0 z-40 bg-navy text-white">
      <div className="mx-auto grid max-w-[1480px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 sm:px-6 lg:h-14 short:h-12 lg:grid-cols-[320px_minmax(0,1fr)_auto]">
        <h1 className="truncate py-2 text-base font-bold tracking-tight lg:py-0 lg:text-lg">
          암호 전환 시뮬레이터
        </h1>
        <nav
          aria-label="전환 단계"
          className="scroll-none order-last col-span-2 -mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:order-none lg:col-span-1 lg:mx-0 lg:px-0 lg:pb-0"
        >
          <ul className="flex w-max gap-1">
            {TABS.map((tab) => {
              const active = tab.stage === stage;
              return (
                <li key={tab.stage}>
                  <button
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onSelect(tab.stage)}
                    className={cx(
                      'h-9 rounded-lg px-3 text-sm whitespace-nowrap transition-colors short:h-8',
                      active
                        ? 'bg-white font-bold text-navy'
                        : 'font-medium text-navy-soft hover:bg-navy-raised hover:text-white',
                    )}
                  >
                    {tab.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <EvidencePopover key={stage} evidence={evidence} note={note} />
      </div>
    </header>
  );
}

/** 이 단계의 결론. 두 결론은 바로 아래 두 비교 칸과 같은 세로줄에 놓인다. */
export function ConclusionStrip({ meta, snapshot }: { meta: PhaseMeta; snapshot: PhaseSnapshot }) {
  const copy = PHASE_COPY[meta.phase];
  return (
    <section aria-label="이 단계의 결론" className="bg-navy text-white">
      <div className="mx-auto grid max-w-[1480px] grid-cols-2 gap-x-4 gap-y-3 px-4 pt-2 pb-4 sm:px-6 lg:grid-cols-[320px_minmax(0,1fr)_minmax(0,1fr)] lg:border-t lg:border-navy-line lg:py-3 short:py-2">
        <div className="col-span-2 lg:col-span-1">
          <h2 className="flex items-center gap-2 text-15 font-bold">
            {copy.title}
            {meta.isAssumption && (
              <span className="rounded border border-dashed border-navy-soft/70 px-1.5 text-2xs leading-[18px] font-medium text-navy-soft">
                {meta.assumptionBadge ?? '가정 시나리오'}
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-navy-soft">{copy.what}</p>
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
      </p>
    </div>
  );
}
