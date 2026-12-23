import type { AgilityPillar, ArchitectureBlueprint, NodeState } from '../types/simulator';
import { KIND, KIND_ORDER, uniqueBy } from './theme';
import { EmptyNote, KindBadge } from './ui';

interface ChangesTabProps {
  state: NodeState;
  /** 공통 제약은 두 구조 어느 쪽에서 열어도 같은 내용이 보여야 한다. */
  counterpart: NodeState;
  pillars: ArchitectureBlueprint['pillars'];
}

export function ChangesTab({ state, counterpart, pillars }: ChangesTabProps) {
  const pillarLabel = (id: AgilityPillar | undefined) =>
    pillars.find((pillar) => pillar.id === id)?.label;

  const shared = uniqueBy(
    [...state.constraints, ...counterpart.constraints].filter((item) => item.appliesToBoth),
    (item) => item.label,
  );
  // 공통 제약으로 이미 보여주는 작업은 유형별 목록에서 반복하지 않는다.
  const sharedLabels = new Set(shared.map((item) => item.label));
  const counted = state.changes.filter((change) => sharedLabels.has(change.label)).length;
  const groups = KIND_ORDER.map((kind) => ({
    kind,
    items: state.changes.filter((change) => change.kind === kind && !sharedLabels.has(change.label)),
  })).filter((group) => group.items.length > 0);
  const own = state.constraints.filter((item) => !item.appliesToBoth);

  return (
    <div className="space-y-5">
      {shared.length > 0 && (
        <div className="rounded-md border border-slate-300 bg-slate-50 px-4 py-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold text-ink">
            양쪽 공통 제약
            {counted > 0 && (
              <span className="ml-auto font-normal text-muted">
                두 구조에 각각 <span className="font-mono">{counted}</span>건으로 집계
              </span>
            )}
          </h3>
          <ul className="mt-1.5 space-y-2">
            {shared.map((item) => (
              <li key={item.id}>
                <p className="text-13 font-medium text-ink">{item.label}</p>
                <p className="text-xs leading-5 text-slate-600">{item.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {own.length > 0 && (
        <div className="rounded-md border border-red-200 px-4 py-3">
          <h3 className="text-xs font-semibold text-red-700">이 구조의 제약</h3>
          <ul className="mt-1.5 space-y-2">
            {own.map((item) => (
              <li key={item.id}>
                <p className="text-13 font-medium text-ink">{item.label}</p>
                <p className="text-xs leading-5 text-slate-600">{item.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {groups.length === 0 ? (
        <EmptyNote>
          {shared.length > 0
            ? '공통 제약 외에 이 구조에서 변경할 항목이 없습니다.'
            : '이 단계에서 변경할 항목이 없습니다.'}
        </EmptyNote>
      ) : (
        groups.map(({ kind, items }) => (
          <section key={kind} aria-label={KIND[kind].long}>
            <h3 className="flex items-center gap-2 border-b border-line pb-2">
              <KindBadge kind={kind} />
              <span className="text-xs text-muted">{KIND[kind].long}</span>
              <span className="ml-auto font-mono text-xs font-semibold text-ink">{items.length}</span>
            </h3>
            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.id} className="py-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-13 font-semibold text-ink">{item.label}</p>
                    {pillarLabel(item.pillar) && (
                      <span className="shrink-0 text-2xs text-muted">{pillarLabel(item.pillar)}</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-13 leading-5 text-slate-600">{item.reason}</p>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
