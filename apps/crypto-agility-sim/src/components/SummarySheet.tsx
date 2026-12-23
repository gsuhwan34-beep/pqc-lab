import { Check, PencilLine, Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import type {
  Arch,
  Evidence,
  NodeId,
  NodeMeta,
  Phase,
  PhaseMeta,
  PhaseSnapshot,
} from '../types/simulator';
import { EVIDENCE_GROUPS, EvidenceSource } from './EvidencePopover';
import { PHASE_COPY, conclude } from './plainCopy';
import { ARCH, ARCHS, ARCH_FILL, FOUNDATION, FRICTIONS, NODE, PHASES, cx } from './theme';
import { Marked } from './ui';

interface SummarySheetProps {
  snapshots: PhaseSnapshot[];
  phases: PhaseMeta[];
  nodes: NodeMeta[];
  evidence: Evidence[];
}

/** 화면에서는 종이 한 장처럼, 인쇄하면 A4 한 장이 된다. */
export function SummarySheet({ snapshots, phases, nodes, evidence }: SummarySheetProps) {
  const today = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long' }).format(new Date());
  const shared = nodes
    .map((node) => ({ node, items: sharedConstraints(snapshots, node.id) }))
    .filter((entry) => entry.items.length > 0);

  return (
    <main className="sheet mx-auto my-6 w-[calc(100%-2rem)] max-w-[960px] rounded-xl border border-edge bg-surface px-5 py-7 sm:px-9 print:m-0 print:w-full print:max-w-none print:rounded-none print:border-0 print:p-0 print:text-[10px] print:leading-[1.45]">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-[26px] leading-9 font-bold tracking-tight text-ink print:text-lg print:leading-6">
            암호를 바꾸려면 무엇이 준비돼 있어야 하나
          </h1>
          <p className="mt-1 max-w-[62ch] text-sm text-soft print:mt-0.5 print:max-w-none print:text-[10px]">
            처음 한 번 서비스 {conclude(snapshots[0], 'agile').edited.length}곳을 정비해 두면, 이후 암호가 세 번
            바뀌어도 서비스는 고치지 않고 중앙 정책만 바꿉니다. 장비와 앱 준비는 어느 쪽이든 따로 필요합니다. <span className="whitespace-nowrap">({today})</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy px-3.5 text-13 font-semibold text-white transition-colors hover:bg-navy-raised"
        >
          <Printer aria-hidden className="size-4" />
          인쇄 / PDF 저장
        </button>
      </header>

      <div className="mt-5 overflow-x-auto print:mt-2.5 print:overflow-visible">
        <table className="w-full min-w-[640px] table-fixed border-separate border-spacing-0 text-left print:min-w-0">
          <caption className="sr-only">단계별로 두 구조에서 고쳐야 하는 서비스</caption>
          <colgroup>
            <col className="w-[21%]" />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={cx(CELL, 'align-top text-13 font-semibold text-muted print:text-[10px]')}>
                단계
              </th>
              {ARCHS.map((arch) => (
                <th
                  key={arch}
                  scope="col"
                  className={cx(CELL, ARCH_FILL[arch], 'align-top font-normal text-white')}
                >
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-lg leading-6 font-bold tracking-tight print:text-[12px] print:leading-4">
                      {ARCH[arch].label}
                    </span>
                    <span lang="en" className="text-xs font-semibold text-white/80 print:text-[9px]">
                      {ARCH[arch].en}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-[18px] text-white/90 print:mt-0 print:text-[9px] print:leading-[1.4]">
                    {ARCH[arch].gist}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PHASES.map((phase) => (
              <tr key={phase} className="align-top">
                <th scope="row" className={cx(CELL, 'border-b border-line font-normal')}>
                  <span className="block font-semibold text-ink">
                    <Marked>{`${PHASE_COPY[phase].mark} ${PHASE_COPY[phase].title}`}</Marked>
                  </span>
                  {phases[phase].isAssumption && (
                    <span className="block text-xs text-muted print:text-[9px]">
                      {phases[phase].assumptionBadge ?? '가정 시나리오'}
                    </span>
                  )}
                </th>
                {ARCHS.map((arch) => (
                  <PhaseCell key={arch} snapshot={snapshots[phase]} arch={arch} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-x-9 gap-y-7 md:grid-cols-2 print:mt-3 print:grid-cols-2 print:gap-5">
        <Block title="어느 쪽을 골라도 해야 하는 일">
          <ul className="space-y-3 print:space-y-1.5">
            {shared.map(({ node, items }) => (
              <li key={node.id}>
                <p className="font-semibold text-ink">{node.name}</p>
                <ul className="mt-0.5 text-13 text-soft print:mt-0 print:text-[10px] print:leading-[14.5px]">
                  {items.map((item) => (
                    <li key={item.label}>
                      {item.label}{' '}
                      <span className="text-muted">
                        (
                        {item.from === item.to
                          ? PHASE_COPY[item.from].tab
                          : `${PHASE_COPY[item.from].tab}부터 ${PHASE_COPY[item.to].tab}까지`}
                        )
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </Block>

        <Block title="우리 시스템에서 확인할 것">
          <ol className="space-y-2.5 print:space-y-1.5">
            {FRICTIONS.map((friction, index) => (
              <CheckItem
                key={friction.id}
                name={`${index + 1}. ${friction.name}`}
                what={friction.what}
                // 시뮬레이션이 다루지 않은 항목은 이 점검표에서만 본다는 것을 밝힌다.
                tag={friction.handsOn ? '시뮬레이션에서 확인' : '여기서 점검'}
                check={friction.check}
              />
            ))}
            <CheckItem name="바탕" what={FOUNDATION.name} check={FOUNDATION.check} />
          </ol>
        </Block>
      </div>

      <div className="mt-7 print:mt-3">
        <Block title="근거 자료">
          {EVIDENCE_GROUPS.map((group) => {
            const items = evidence.filter((item) => group.types.includes(item.type));
            if (items.length === 0) return null;
            return (
              <div key={group.title} className="mt-4 first:mt-0 print:mt-1.5">
                <h3 className="mb-2 text-xs font-semibold text-muted print:mb-0.5 print:text-[9px]">
                  {group.title}
                </h3>
                <ul className="gap-x-9 text-xs leading-5 md:columns-2 print:columns-2 print:gap-x-5 print:text-[8.5px] print:leading-[1.38]">
                  {items.map((item) => (
                    <li key={item.id} className="mb-2 break-inside-avoid print:mb-[3px]">
                      <EvidenceSource item={item} className="font-semibold text-ink" />
                      <span className="block text-muted print:inline"> {item.claim}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </Block>
      </div>
    </main>
  );
}

const CELL = 'px-3.5 py-2.5 print:px-2 print:py-1.5';

function PhaseCell({ snapshot, arch }: { snapshot: PhaseSnapshot; arch: Arch }) {
  const { edited, centralFiles, lead, tail } = conclude(snapshot, arch);
  const needsEdit = edited.length > 0;
  const Icon = needsEdit ? PencilLine : Check;
  const where = [
    needsEdit && edited.map((id) => NODE[id].short).join(', '),
    centralFiles.length > 0 && centralFiles.join(', '),
  ].filter(Boolean);

  return (
    <td
      className={cx(
        CELL,
        'border-b border-line',
        arch === 'simple' ? 'bg-simple-wash/35' : 'bg-agile-wash/35',
      )}
    >
      <p
        className={cx(
          'flex items-center gap-1.5 text-15 font-bold print:text-[11px] print:leading-4',
          needsEdit ? 'text-edit' : arch === 'agile' ? 'text-agile-ink' : 'text-soft',
        )}
      >
        <Icon aria-hidden className="size-3.5 shrink-0 print:size-2.5" strokeWidth={2.5} />
        {lead}
      </p>
      {tail && <p className="text-13 font-semibold text-ink print:text-[10px] print:leading-[1.5]">{tail}</p>}
      {where.length > 0 && (
        <p className="text-13 text-soft print:text-[10px] print:leading-[1.5]">{where.join(' · ')}</p>
      )}
      <p className="mt-0.5 text-xs leading-[18px] text-muted print:mt-0 print:text-[9.5px] print:leading-[1.5]">
        {snapshot.summaries[arch].responseProfile}
      </p>
    </td>
  );
}

function CheckItem({
  name,
  what,
  tag,
  check,
}: {
  name: string;
  what: string;
  tag?: string;
  check: string;
}) {
  return (
    <li className="flex gap-2.5 print:gap-2">
      <span
        aria-hidden
        className="mt-[3px] size-3.5 shrink-0 rounded-[3px] border-[1.5px] border-muted print:mt-[2px] print:size-2.5 print:rounded-[2px] print:border"
      />
      <div className="min-w-0 flex-1 text-13 text-soft print:text-[10px] print:leading-[1.45]">
        <p className="flex items-baseline gap-x-1.5">
          <span className="font-bold text-ink">{name}</span>
          <span className="font-medium text-ink">{what}</span>
          {tag && (
            <span className="ml-auto shrink-0 text-xs text-muted print:text-[9px]">{tag}</span>
          )}
        </p>
        <p>{check}</p>
      </div>
    </li>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-3 border-b-2 border-ink pb-1.5 text-15 font-bold tracking-tight text-ink print:mb-1.5 print:border-b print:pb-0.5 print:text-[11px] print:leading-4">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** 같은 제약이 여러 단계에 이어지면 한 줄로 합친다. */
function sharedConstraints(snapshots: PhaseSnapshot[], nodeId: NodeId) {
  const merged = new Map<string, { label: string; from: Phase; to: Phase }>();
  for (const phase of PHASES) {
    for (const item of snapshots[phase].nodes[nodeId].agile.constraints) {
      if (!item.appliesToBoth) continue;
      const existing = merged.get(item.label);
      if (existing) existing.to = phase;
      else merged.set(item.label, { label: item.label, from: phase, to: phase });
    }
  }
  return [...merged.values()];
}
