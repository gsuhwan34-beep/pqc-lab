import type { Arch, NodeId, NodeMeta, PhaseSnapshot, PhaseTotals } from '../types/simulator';
import { ARCH, ARCHS, KIND, KIND_ORDER, cx } from './theme';
import { ArchSwatch, Card } from './ui';

interface KpiStripProps {
  snapshot: PhaseSnapshot;
  nodes: NodeMeta[];
  onJump: (nodeId: NodeId) => void;
}

export function KpiStrip({ snapshot, nodes, onJump }: KpiStripProps) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2 @4xl:grid-cols-3 @4xl:gap-4">
        {ARCHS.map((arch) => (
          <CumulativeCard key={arch} arch={arch} totals={snapshot.totals[arch]} />
        ))}
        <ConstraintCard snapshot={snapshot} nodes={nodes} onJump={onJump} />
      </div>
    </div>
  );
}

function CumulativeCard({ arch, totals }: { arch: Arch; totals: PhaseTotals }) {
  const upfront = totals.cumulativeByKind.upfront;
  return (
    <Card label={`${ARCH[arch].short} 누적 변경 지점`} className="flex flex-col px-4 py-3.5 sm:px-5">
      <h2 className="flex items-center gap-2 text-13 font-medium text-slate-700">
        <ArchSwatch arch={arch} />
        <span className="truncate">{ARCH[arch].short} — 누적 변경 지점</span>
      </h2>
      <div className="mt-1.5 flex items-baseline gap-2.5">
        <span className="font-mono text-3xl leading-10 font-semibold tracking-tight text-ink">
          {totals.cumulative}
        </span>
        <span
          className={cx(
            'rounded border px-1.5 font-mono text-xs leading-5 font-medium',
            totals.delta > 0
              ? 'border-slate-300 bg-slate-100 text-ink'
              : 'border-line bg-white text-slate-500',
          )}
        >
          {totals.delta > 0 ? `+${totals.delta}` : '±0'}
        </span>
        <span className="truncate text-xs text-muted">
          이 단계{upfront > 0 && ` · 초기 구축 ${upfront}건 포함`}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-[repeat(5,minmax(0,1fr))_auto] border-t border-line pt-2.5">
        {KIND_ORDER.map((kind) => {
          const count = totals.cumulativeByKind[kind];
          return (
            <div key={kind} className="min-w-0" title={KIND[kind].long}>
              <dt className="truncate text-2xs text-muted">{KIND[kind].short}</dt>
              <dd
                className={cx(
                  'tnum font-mono text-13 leading-5',
                  count > 0 ? 'font-semibold text-ink' : 'text-slate-400',
                )}
              >
                {count}
              </dd>
            </div>
          );
        })}
      </dl>
    </Card>
  );
}

function ConstraintCard({ snapshot, nodes, onJump }: KpiStripProps) {
  const affected = nodes
    .map((node) => ({
      node,
      archs: ARCHS.filter((arch) => {
        const state = snapshot.nodes[node.id][arch];
        return state.status === 'blocked' || state.hasSizeExceeded;
      }),
    }))
    .filter((entry) => entry.archs.length > 0);

  return (
    <Card
      label="현재 단계 제약 및 크기 초과"
      className="flex flex-col px-4 py-3.5 sm:px-5 @2xl:col-span-2 @4xl:col-span-1"
    >
      <h2 className="text-13 font-medium text-slate-700">현재 단계 제약 · 크기 초과</h2>
      <div className="mt-1.5 flex items-baseline gap-6">
        {ARCHS.map((arch) => {
          const count = snapshot.totals[arch].blockedNodes;
          return (
            <div key={arch} className="flex min-w-0 items-baseline gap-2">
              <span
                className={cx(
                  'font-mono text-3xl leading-10 font-semibold tracking-tight',
                  count > 0 ? 'text-red-700' : 'text-slate-400',
                )}
              >
                {count}
              </span>
              <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
                <ArchSwatch arch={arch} size="sm" />
                <span className="truncate">{arch === 'simple' ? '단순 교체' : '계층 분리'}</span>
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex @4xl:min-h-[65px] flex-wrap content-start items-start gap-1.5 border-t border-line pt-2.5">
        {affected.length === 0 && (
          <p className="text-xs leading-6 text-muted">이 단계에서 확인된 제약이 없습니다.</p>
        )}
        {affected.map(({ node, archs }) => (
          <button
            key={node.id}
            type="button"
            onClick={() => onJump(node.id)}
            title={`${archs.map((arch) => ARCH[arch].short).join(', ')} · 비교표에서 보기`}
            className="inline-flex h-6 items-center gap-1.5 rounded border border-slate-300 bg-white px-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-500 hover:text-ink"
          >
            <span className="flex gap-0.5">
              {archs.map((arch) => (
                <ArchSwatch key={arch} arch={arch} size="xs" />
              ))}
            </span>
            {node.name}
          </button>
        ))}
      </div>
    </Card>
  );
}
