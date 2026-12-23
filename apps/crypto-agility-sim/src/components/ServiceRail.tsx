import { ChevronRight, RotateCcw } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Arch, NodeId, PhaseSnapshot } from '../types/simulator';
import { ASSUMED_LABEL, isAssumed, statusOf, type Status, type StatusKind } from './plainCopy';
import { ARCH, NODE, NODE_ORDER, cx } from './theme';

interface ServiceRailProps {
  snapshot: PhaseSnapshot;
  selected: NodeId;
  onSelect: (nodeId: NodeId) => void;
  onReplay: () => void;
}

/** 제목 줄과 서비스 줄이 같은 세로줄을 쓴다: 이름 · 일회성 교체 · 크립토 어질리티 기반 전환 · 화살표 */
const COLUMNS = 'lg:grid-cols-[minmax(0,1fr)_66px_84px_16px] lg:gap-x-1.5 lg:px-3';

/** 넓은 화면에서는 왼쪽 세로 목록, 좁은 화면에서는 위쪽 가로 목록. 고르면 비교 칸의 내용만 바뀐다. */
export function ServiceRail({ snapshot, selected, onSelect, onReplay }: ServiceRailProps) {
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
    <aside className="min-w-0 lg:sticky lg:top-[calc(var(--bar)+1rem)] lg:self-start">
      <div className={cx('mb-2 items-center lg:grid lg:min-h-10 lg:border lg:border-transparent', COLUMNS)}>
        <h2 className="text-15 font-bold tracking-tight text-ink">서비스 선택</h2>
        <span aria-hidden className="hidden text-center text-xs leading-4 font-bold text-simple-solid lg:block">
          {ARCH.simple.label}
        </span>
        <span aria-hidden className="hidden text-center text-xs leading-4 font-bold tracking-tight text-agile lg:block">
          {ARCH.agile.label}
        </span>
      </div>

      <ul
        ref={listRef}
        aria-label="비교할 서비스"
        className="scroll-none -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:gap-2 lg:overflow-visible lg:p-0"
      >
        {NODE_ORDER.map((nodeId) => (
          <li key={nodeId} className="shrink-0">
            <RailItem
              nodeId={nodeId}
              snapshot={snapshot}
              active={nodeId === selected}
              onSelect={onSelect}
            />
          </li>
        ))}
      </ul>

      <div className="mt-2 flex items-center gap-2 lg:mt-3">
        <button
          type="button"
          onClick={onReplay}
          className="-ml-1 inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-13 font-semibold text-soft transition-colors hover:bg-surface hover:text-ink lg:ml-1"
        >
          <RotateCcw aria-hidden className="size-3.5" strokeWidth={2.5} />
          장면 다시 보기
        </button>
        {isAssumed(snapshot.phase) && (
          <span className="rounded border border-dashed border-muted px-1.5 text-xs leading-5 text-muted">
            {ASSUMED_LABEL}
          </span>
        )}
      </div>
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

  return (
    <button
      type="button"
      aria-current={active}
      onClick={() => onSelect(nodeId)}
      className={cx(
        'group grid h-full w-[236px] grid-cols-[minmax(0,1fr)_16px] items-center gap-y-1 rounded-xl border px-3 py-2.5 text-left transition-colors lg:min-h-14 lg:w-full',
        COLUMNS,
        active
          ? 'border-ink bg-surface text-ink ring-1 ring-ink'
          : 'border-line bg-surface text-ink hover:border-agile hover:bg-agile-wash',
      )}
    >
      <span className="flex min-w-0 items-center gap-2 text-sm font-bold tracking-tight whitespace-nowrap">
        <Icon
          aria-hidden
          className={cx('size-4 shrink-0', active ? 'text-ink' : 'text-muted group-hover:text-agile')}
          strokeWidth={2}
        />
        {short}
      </span>
      <ChevronRight
        aria-hidden
        className={cx(
          'size-4 transition-transform group-hover:translate-x-0.5 lg:order-last',
          active ? 'text-ink' : 'text-edge group-hover:text-agile',
        )}
        strokeWidth={2.5}
      />
      {simple.kind === 'shared' ? (
        <span className="col-span-2 self-start lg:self-center lg:text-center">
          <StatusText status={simple} />
        </span>
      ) : (
        <>
          <ArchStatus arch="simple" status={simple} />
          <ArchStatus arch="agile" status={agile} />
        </>
      )}
    </button>
  );
}

/** 좁은 화면에는 제목 줄이 없으므로 어느 방식의 상태인지 줄마다 적는다. */
function ArchStatus({ arch, status }: { arch: Arch; status: Status }) {
  return (
    <span className="col-span-2 flex items-center justify-between gap-2 lg:col-span-1 lg:justify-center">
      <span className="text-xs whitespace-nowrap text-soft lg:sr-only">{ARCH[arch].label}</span>
      <StatusText status={status} />
    </span>
  );
}

/** 주황은 고칠 곳에만, 파랑은 중앙 정책만 바꾸는 곳에만 쓴다. 나머지는 색을 뺀다. */
const TONE: Record<StatusKind, string> = {
  edit: 'font-bold text-edit',
  central: 'font-bold text-agile',
  same: 'font-medium text-muted',
  shared: 'font-medium text-muted',
};

function StatusText({ status }: { status: Status }) {
  return <span className={cx('text-13 whitespace-nowrap', TONE[status.kind])}>{status.short}</span>;
}
