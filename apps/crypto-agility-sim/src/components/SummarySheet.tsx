import { Printer } from 'lucide-react';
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
import {
  ARCH,
  ARCHS,
  CHECKPOINT,
  IMPACT,
  NODE,
  PHASES,
  RESPONSE,
  cx,
  responseScope,
  splitLayers,
} from './theme';
import { ArchSwatch, ToneBadge } from './ui';

interface SummarySheetProps {
  snapshots: PhaseSnapshot[];
  phases: PhaseMeta[];
  nodes: NodeMeta[];
  evidence: Evidence[];
}

/** 화면에서는 어두운 요약 화면, 인쇄하면 흰 A4 한 장이 된다. */
export function SummarySheet({ snapshots, phases, nodes, evidence }: SummarySheetProps) {
  const today = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long' }).format(new Date());
  const { services } = splitLayers(nodes);
  const pillars = snapshots[snapshots.length - 1].blueprints.agile.pillars;
  const shared = nodes
    .map((node) => ({ node, items: sharedConstraints(snapshots, node.id) }))
    .filter((entry) => entry.items.length > 0);

  return (
    <main className="sheet mx-auto max-w-[1120px] px-4 pt-7 pb-16 sm:px-6 print:max-w-none print:p-0 print:text-[10px] print:leading-[1.45]">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 print:border-b-2 print:border-ink print:pb-2">
        <div>
          <h1 className="text-2xl leading-8 font-bold tracking-tight text-ink print:text-lg print:leading-6">
            암호 전환 대응 범위 요약
          </h1>
          <p className="mt-1 text-sm text-muted print:mt-0 print:text-[10px]">
            {phases.map((meta) => meta.shortLabel).join(' → ')} 전환을 두 구조에 적용한 결과 ·{' '}
            {today}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex h-9 items-center gap-1.5 rounded-lg border border-edge bg-raised px-3.5 text-13 font-semibold text-ink transition-colors hover:border-soft"
        >
          <Printer aria-hidden className="size-4" />
          인쇄 / PDF 저장
        </button>
      </header>

      <section aria-label="단계별 대응 범위" className="panel mt-5 overflow-x-auto print:mt-2 print:overflow-visible">
        <table className="w-full min-w-[720px] table-fixed border-collapse text-left print:min-w-0">
          <colgroup>
            <col className="w-[19%]" />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className={cx(CELL, 'text-13 font-medium text-muted print:text-[10px]')}>
                단계
              </th>
              {ARCHS.map((arch) => (
                <th
                  key={arch}
                  scope="col"
                  className={cx(CELL, 'text-13 font-semibold text-ink print:text-[10.5px]')}
                >
                  <span className="flex items-center gap-2">
                    <ArchSwatch arch={arch} />
                    {ARCH[arch].label}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PHASES.map((phase) => (
              <tr key={phase} className="border-b border-line align-top last:border-0">
                <th scope="row" className={cx(CELL, 'font-normal')}>
                  <span className="block font-semibold text-ink">
                    <span className="mr-2 font-mono text-muted">{phase}</span>
                    {phases[phase].shortLabel}
                  </span>
                  {phases[phase].isAssumption && (
                    <span className="mt-1 block text-xs text-muted print:mt-0 print:text-[9px]">
                      {phases[phase].assumptionBadge ?? '가정 시나리오'}
                    </span>
                  )}
                </th>
                {ARCHS.map((arch) => (
                  <PhaseCell
                    key={arch}
                    snapshot={snapshots[phase]}
                    arch={arch}
                    services={services}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 print:mt-2.5 print:grid-cols-2 print:gap-5">
        <Block title="두 구조에 똑같이 남는 제약">
          <ul className="space-y-3.5 print:space-y-1.5">
            {shared.map(({ node, items }) => (
              <li key={node.id}>
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  {node.name}
                  <ToneBadge tone={IMPACT.shared_infra.tone} className="print:text-[9px] print:leading-[14px]">
                    양쪽 공통
                  </ToneBadge>
                </p>
                <ul className="mt-1 space-y-0.5 text-13 text-soft print:mt-0 print:space-y-0 print:text-[10px] print:leading-[14.5px]">
                  {items.map((item) => (
                    <li key={item.label} className="flex gap-3">
                      <span className="w-[74px] shrink-0 font-mono text-xs leading-5 text-muted print:w-[58px] print:text-[9px] print:leading-[14.5px]">
                        {item.from === item.to
                          ? `Phase ${item.from}`
                          : `Phase ${item.from}–${item.to}`}
                      </span>
                      {item.label}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </Block>

        <Block title="크립토 어질리티 설계 체크포인트">
          <ul className="space-y-3 print:space-y-1.5">
            {pillars.map((pillar) => (
              <li key={pillar.id} className="flex gap-3 print:gap-2">
                <span
                  aria-hidden
                  className="mt-[3px] size-3.5 shrink-0 rounded-[4px] border border-policy/70 bg-policy/10 print:mt-[2px] print:size-2.5 print:rounded-[2px] print:border-muted print:bg-transparent"
                />
                <p className="text-13 text-soft print:text-[10px] print:leading-[1.45]">
                  <span className="text-sm font-semibold text-ink print:text-[10px] print:leading-[1.45]">
                    {pillar.label}
                  </span>
                  <br />
                  {CHECKPOINT[pillar.id]}
                </p>
              </li>
            ))}
          </ul>
        </Block>
      </div>

      <div className="mt-4 print:mt-2.5">
        <Block title="표준·근거 자료">
          {EVIDENCE_GROUPS.map((group) => {
            const items = evidence.filter((item) => group.types.includes(item.type));
            if (items.length === 0) return null;
            return (
              <div key={group.title} className="mt-5 first:mt-0 print:mt-1.5">
                <h3 className="mb-2.5 border-b border-line pb-1.5 text-xs font-medium text-muted print:mb-1 print:pb-0.5 print:text-[9px]">
                  {group.title}
                </h3>
                <ul className="gap-x-8 text-xs leading-5 md:columns-2 print:columns-2 print:gap-x-5 print:text-[8.5px] print:leading-[1.38]">
                  {items.map((item) => (
                    <li key={item.id} className="mb-2.5 break-inside-avoid print:mb-[3px]">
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

const CELL = 'px-4 py-3 sm:px-5 print:px-0 print:py-1.5 print:pr-4';

function PhaseCell({
  snapshot,
  arch,
  services,
}: {
  snapshot: PhaseSnapshot;
  arch: Arch;
  services: NodeMeta[];
}) {
  const { kind, touched } = responseScope(snapshot, arch, services);
  const { caption, tone } = RESPONSE[kind];
  const policy = snapshot.blueprints[arch].centralLayerPolicy;
  const where = touched.map((id) => NODE[id].short).join(', ');

  return (
    <td className={cx(CELL, tone)}>
      <p className="flex items-baseline gap-2 font-semibold text-ink">
        <span
          aria-hidden
          className="size-2 shrink-0 translate-y-[-1px] rounded-full bg-(--tone) print:size-1.5"
        />
        {caption}
        {touched.length > 0 && ` ${touched.length}곳`}
      </p>
      <div className="mt-0.5 pl-4 text-13 text-soft print:mt-0 print:pl-3.5 print:text-[10px] print:leading-[1.5]">
        {where && <p>{where}</p>}
        {kind === 'policy' && policy && (
          <p className="font-mono text-xs leading-5 print:text-[9px] print:leading-[1.5]">{policy}</p>
        )}
        <p className="text-muted">{snapshot.summaries[arch].responseProfile}</p>
      </div>
    </td>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="panel h-full px-4 py-4 sm:px-5 print:p-0">
      <h2 className="mb-3.5 text-[15px] leading-6 font-semibold tracking-tight text-ink print:mb-1 print:border-b print:border-edge print:pb-0.5 print:text-[11px] print:leading-4">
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
