import { Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import type {
  AgilityPillar,
  Evidence,
  NodeId,
  NodeMeta,
  Phase,
  PhaseMeta,
  PhaseSnapshot,
} from '../types/simulator';
import { EVIDENCE_GROUPS, EvidenceSource } from './EvidencePopover';
import { findCrossover } from './StepChart';
import { ARCH, ARCHS, KIND, KIND_ORDER, PHASES, cx, formatDelta } from './theme';
import { ArchSwatch } from './ui';

interface SummarySheetProps {
  snapshots: PhaseSnapshot[];
  phases: PhaseMeta[];
  nodes: NodeMeta[];
  evidence: Evidence[];
}

const CHECKPOINT: Record<AgilityPillar, string> = {
  abstraction: '서비스 코드가 알고리즘 이름 대신 공통 인터페이스만 호출하는가',
  variableSizing: '서명·키를 담는 컬럼과 토큰 형식에 고정 길이가 남아 있지 않은가',
  dualVersioning: '저장된 서명마다 alg_id와 키 버전이 있고 두 알고리즘을 함께 검증할 수 있는가',
  cbomVisibility: '특정 알고리즘을 쓰는 서비스·키·인증서 목록을 바로 조회할 수 있는가',
};

export function SummarySheet({ snapshots, phases, nodes, evidence }: SummarySheetProps) {
  const final = snapshots[snapshots.length - 1];
  const { simple, agile } = final.totals;
  const today = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long' }).format(new Date());

  const shared = nodes
    .map((node) => ({
      node,
      items: sharedConstraints(snapshots, node.id),
    }))
    .filter((entry) => entry.items.length > 0);

  return (
    <main className="sheet-frame mx-auto flex max-w-[210mm] flex-col px-4 pt-5 pb-12 min-[860px]:px-0">
      <div className="no-print mb-3 flex items-center justify-between gap-4">
        <p className="text-13 text-muted">A4 1쪽 분량의 보고용 요약입니다.</p>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-13 font-semibold text-ink transition-colors hover:border-slate-500 hover:bg-slate-50"
        >
          <Printer aria-hidden className="size-4" />
          PDF / 인쇄하기
        </button>
      </div>

      <article className="sheet rounded-lg border border-line bg-white text-[11px] leading-[1.5] text-slate-700">
        <header className="flex items-end justify-between gap-4 border-b-2 border-ink pb-2.5">
          <div>
            <h1 className="text-xl leading-7 font-bold tracking-tight text-ink">
              암호 전환 변경 범위 요약
            </h1>
            <p>
              {phases.map((meta) => meta.shortLabel).join(' → ')} 전환을 두 구조에 적용한 결과
            </p>
          </div>
          <p className="shrink-0 text-right text-muted">
            암호 전환 시뮬레이터
            <br />
            {today}
          </p>
        </header>

        <section aria-label="누적 변경 지점" className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 min-[640px]:grid-cols-[auto_auto_minmax(0,1fr)] print:grid-cols-[auto_auto_minmax(0,1fr)]">
          {ARCHS.map((arch) => {
            const totals = final.totals[arch];
            const { upfront } = totals.cumulativeByKind;
            return (
              <div key={arch}>
                <p className="flex items-center gap-1.5 font-medium text-ink">
                  <ArchSwatch arch={arch} size="sm" />
                  {ARCH[arch].short}
                </p>
                <p className="flex items-baseline gap-1.5">
                  <span className="font-mono text-[28px] leading-9 font-semibold tracking-tight text-ink">
                    {totals.cumulative}
                  </span>
                  <span className="text-muted">건{upfront > 0 && ` (초기 구축 ${upfront}건 포함)`}</span>
                </p>
              </div>
            );
          })}
          <p className="col-span-2 self-center border-line text-xs leading-5 text-ink min-[640px]:col-span-1 min-[640px]:border-l min-[640px]:pl-6 print:col-span-1 print:border-l print:pl-6">
            <Conclusion snapshots={snapshots} />
          </p>
        </section>

        <div className="mt-3.5 grid grid-cols-1 gap-x-6 gap-y-3.5 min-[640px]:grid-cols-2 print:grid-cols-2">
          <Block title="단계별 변경 지점">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-muted">
                  <Th align="left">단계</Th>
                  <Th>단순 증가</Th>
                  <Th>단순 누적</Th>
                  <Th>분리 증가</Th>
                  <Th>분리 누적</Th>
                </tr>
              </thead>
              <tbody>
                {PHASES.map((phase) => {
                  const { totals } = snapshots[phase];
                  return (
                    <tr key={phase} className="border-b border-slate-100">
                      <Th align="left" row>
                        <span className="mr-1.5 font-mono">{phase}</span>
                        {phases[phase].shortLabel}
                        {phases[phase].isAssumption && <span className="text-muted"> (가정)</span>}
                      </Th>
                      <Td>{formatDelta(totals.simple.delta)}</Td>
                      <Td strong>{totals.simple.cumulative}</Td>
                      <Td>{formatDelta(totals.agile.delta)}</Td>
                      <Td strong>{totals.agile.cumulative}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Block>

          <Block title="유형별 누적">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-muted">
                  <Th align="left">유형</Th>
                  <Th>단순</Th>
                  <Th>분리</Th>
                  <Th>차이</Th>
                </tr>
              </thead>
              <tbody>
                {KIND_ORDER.map((kind) => {
                  const a = simple.cumulativeByKind[kind];
                  const b = agile.cumulativeByKind[kind];
                  return (
                    <tr key={kind} className="border-b border-slate-100">
                      <Th align="left" row>
                        {KIND[kind].long}
                      </Th>
                      <Td>{a}</Td>
                      <Td>{b}</Td>
                      <Td strong>{b - a > 0 ? `+${b - a}` : b - a < 0 ? `−${a - b}` : '0'}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Block>

          <Block title="두 구조에 똑같이 남는 제약">
            <ul className="space-y-1.5">
              {shared.map(({ node, items }) => (
                <li key={node.id}>
                  <p className="font-semibold text-ink">{node.name}</p>
                  <ul>
                    {items.map((item) => (
                      <li key={item.label} className="flex gap-1.5">
                        <span className="w-[62px] shrink-0 font-mono text-muted">
                          Phase {item.from}
                          {item.to > item.from && `–${item.to}`}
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
            <ul className="space-y-1.5">
              {final.blueprints.agile.pillars.map((pillar) => (
                <li key={pillar.id} className="flex gap-2">
                  <span aria-hidden className="mt-[3px] size-2.5 shrink-0 rounded-[2px] border border-slate-500" />
                  <p>
                    <span className="font-semibold text-ink">{pillar.label}</span>
                    <br />
                    {CHECKPOINT[pillar.id]}
                  </p>
                </li>
              ))}
            </ul>
          </Block>
        </div>

        <section aria-label="근거와 가정" className="mt-3.5">
          {EVIDENCE_GROUPS.map((group) => {
            const items = evidence.filter((item) => group.types.includes(item.type));
            if (items.length === 0) return null;
            return (
              <div key={group.title} className="mt-2 first:mt-0">
                <h2 className="border-b border-slate-300 pb-1 text-xs font-semibold text-ink">
                  {group.title}
                </h2>
                <ul className="mt-1.5 gap-x-6 text-[9.5px] leading-[1.4] min-[640px]:columns-2 print:columns-2">
                  {items.map((item) => (
                    <li key={item.id} className="mb-1 break-inside-avoid">
                      <EvidenceSource item={item} className="font-semibold text-ink" />{' '}
                      <span className="text-slate-600">{item.claim}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>

        <p className="mt-2 border-t border-line pt-1.5 text-[9.5px] leading-[1.4] text-muted">
          변경 지점은 코드·정책·스키마·펌웨어·재배포·초기구축 항목 수를 합산한 지표이며, 개별 작업 규모
          차이는 동일 가중치(1건)로 표기합니다. 비용이나 기간을 뜻하지 않습니다.
        </p>
      </article>
    </main>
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

function Conclusion({ snapshots }: { snapshots: PhaseSnapshot[] }) {
  const first = snapshots[0].totals;
  const last = snapshots[snapshots.length - 1].totals;
  const crossover = findCrossover(snapshots);
  const initialGap = first.agile.cumulative - first.simple.cumulative;
  const finalGap = last.simple.cumulative - last.agile.cumulative;

  return (
    <>
      {initialGap > 0 && (
        <>
          Phase 0에서는 계층 분리의 변경 지점이 <strong>{initialGap}건</strong> 더 많습니다.{' '}
        </>
      )}
      {crossover ? (
        <>
          Phase {crossover.phase}부터 단순 교체의 누적이 더 많아지고, Phase 3 기준 차이는{' '}
          <strong>{finalGap}건</strong>입니다.
        </>
      ) : (
        <>
          Phase 3 기준 두 구조의 차이는 <strong>{Math.abs(finalGap)}건</strong>입니다.
        </>
      )}
    </>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-1 text-xs font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Th({
  children,
  align = 'right',
  row = false,
}: {
  children: ReactNode;
  align?: 'left' | 'right';
  row?: boolean;
}) {
  return (
    <th
      scope={row ? 'row' : 'col'}
      className={cx(
        'py-[3px] font-normal whitespace-nowrap print:py-[2px]',
        align === 'left' ? 'text-left' : 'pl-2 text-right',
        row && 'text-ink',
      )}
    >
      {children}
    </th>
  );
}

function Td({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return (
    <td className={cx('tnum py-[3px] pl-2 text-right font-mono print:py-[2px]', strong && 'font-semibold text-ink')}>
      {children}
    </td>
  );
}
