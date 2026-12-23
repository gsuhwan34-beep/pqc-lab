import { useEffect, useRef } from 'react';
import type { NodeId, PhaseSnapshot } from '../types/simulator';
import { statusOf } from './plainCopy';
import { ARCH, ARCHS, NODE, NODE_ORDER, cx } from './theme';
import { ArchSwatch, StatusChip } from './ui';

interface ServiceRailProps {
  snapshot: PhaseSnapshot;
  selected: NodeId;
  onSelect: (nodeId: NodeId) => void;
}

/** 넓은 화면에서는 왼쪽 표, 좁은 화면에서는 위쪽 가로 목록. 고르면 비교 칸의 내용만 바뀐다. */
export function ServiceRail({ snapshot, selected, onSelect }: ServiceRailProps) {
  const listRef = useRef<HTMLUListElement>(null);

  // 가로 목록일 때 고른 항목이 화면 밖에 걸쳐 있으면 목록만 옆으로 민다. 페이지는 움직이지 않는다.
  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>('[aria-current="true"]')?.parentElement;
    if (!list || !item || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({
      left: item.offsetLeft - list.offsetLeft - (list.clientWidth - item.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }, [selected]);

  return (
    <aside className="min-w-0 lg:self-start">
      <div className="mb-2 flex gap-4 text-xs font-medium text-soft lg:hidden">
        {ARCHS.map((arch) => (
          <span key={arch} className="flex items-center gap-1.5">
            <ArchSwatch arch={arch} />
            {ARCH[arch].short}
          </span>
        ))}
      </div>

      <div className="lg:overflow-hidden lg:rounded-xl lg:border lg:border-edge lg:bg-surface">
        <div aria-hidden className="hidden grid-cols-[minmax(0,1fr)_92px_102px] text-xs font-bold lg:grid">
          <span className="bg-surface px-3 py-2.5 text-muted">서비스</span>
          <span className="bg-simple-wash py-2.5 text-center text-simple-ink">
            {ARCH.simple.short}
          </span>
          <span className="bg-agile-wash py-2.5 text-center text-agile-ink">
            {ARCH.agile.short}
          </span>
        </div>

        <ul
          ref={listRef}
          aria-label="비교할 서비스"
          className="scroll-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 sm:-mx-6 sm:px-6 lg:mx-0 lg:block lg:overflow-visible lg:p-0"
        >
          {NODE_ORDER.map((nodeId) => (
            <li key={nodeId} className="shrink-0 lg:border-t lg:border-line">
              <RailItem
                nodeId={nodeId}
                snapshot={snapshot}
                active={nodeId === selected}
                onSelect={onSelect}
              />
            </li>
          ))}
        </ul>
      </div>

      <dl className="mt-3 hidden space-y-1.5 px-1 text-13 text-soft lg:block">
        <div className="flex items-baseline gap-2">
          <dt className="w-[92px] shrink-0 font-semibold text-edit">주황색</dt>
          <dd>서비스를 직접 고쳐야 합니다</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="w-[92px] shrink-0 font-semibold text-agile-ink">중앙 정책만</dt>
          <dd>서비스는 두고 중앙 파일만 바꿉니다</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="w-[92px] shrink-0 font-semibold text-ink">양쪽 모두 필요</dt>
          <dd>어느 쪽을 골라도 해야 합니다</dd>
        </div>
      </dl>
    </aside>
  );
}

function RailItem({
  nodeId,
  snapshot,
  active,
  onSelect,
}: {
  nodeId: NodeId;
  snapshot: PhaseSnapshot;
  active: boolean;
  onSelect: (nodeId: NodeId) => void;
}) {
  const { short, icon: Icon } = NODE[nodeId];
  const simple = statusOf(snapshot, nodeId, 'simple');
  const agile = statusOf(snapshot, nodeId, 'agile');
  const shared = simple.kind === 'shared';

  return (
    <button
      type="button"
      aria-current={active}
      onClick={() => onSelect(nodeId)}
      className={cx(
        'group relative grid w-[196px] grid-cols-2 overflow-hidden rounded-lg border bg-surface text-left lg:w-full lg:grid-cols-[minmax(0,1fr)_92px_102px] lg:rounded-none lg:border-0',
        active ? 'border-navy' : 'border-edge',
      )}
    >
      <span
        className={cx(
          'col-span-2 flex items-center gap-2 px-3 py-2 text-sm font-semibold transition-colors lg:col-span-1 lg:py-[17px]',
          active ? 'bg-navy text-white' : 'text-ink group-hover:bg-wash',
        )}
      >
        <Icon
          aria-hidden
          className={cx('size-4 shrink-0', active ? 'text-white' : 'text-muted')}
          strokeWidth={2}
        />
        {short}
      </span>
      {shared ? (
        <span className="col-span-2 grid place-items-center bg-wash py-1.5">
          <StatusChip kind="shared">{simple.short}</StatusChip>
        </span>
      ) : (
        <>
          <span className="grid place-items-center bg-simple-wash/60 py-1.5">
            <span className="sr-only">{ARCH.simple.short}: </span>
            <StatusChip kind={simple.kind}>{simple.short}</StatusChip>
          </span>
          <span className="grid place-items-center bg-agile-wash/60 py-1.5">
            <span className="sr-only">{ARCH.agile.short}: </span>
            <StatusChip kind={agile.kind}>{agile.short}</StatusChip>
          </span>
        </>
      )}
      {active && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 hidden border-2 border-navy lg:block"
        />
      )}
    </button>
  );
}
