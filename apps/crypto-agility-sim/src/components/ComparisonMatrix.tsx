import { ChevronRight } from 'lucide-react';
import type { Arch, NodeId, NodeMeta, NodeState, Phase, PhaseSnapshot } from '../types/simulator';
import { HistoryScale, HistoryStrip } from './HistoryStrip';
import { ARCH, ARCHS, TONE, TONE_ORDER, cx } from './theme';
import {
  AlgorithmChips,
  ArchSwatch,
  Card,
  CardHeader,
  CountPill,
  SizeExceededChip,
  StatusBadge,
} from './ui';

export const rowDomId = (nodeId: NodeId) => `row-${nodeId}`;

interface ComparisonMatrixProps {
  snapshots: PhaseSnapshot[];
  nodes: NodeMeta[];
  activePhase: Phase;
  selectedNode: NodeId | null;
  selectedArch: Arch | null;
  flashing: ReadonlySet<NodeId>;
  onOpen: (nodeId: NodeId, arch: Arch) => void;
  onOpenSize: (nodeId: NodeId, arch: Arch) => void;
}

export function ComparisonMatrix({
  snapshots,
  nodes,
  activePhase,
  selectedNode,
  selectedArch,
  flashing,
  onOpen,
  onOpenSize,
}: ComparisonMatrixProps) {
  const snapshot = snapshots[activePhase];

  return (
    <Card label="구성요소별 변경 비교" className="@container">
      <CardHeader title="구성요소별 변경" hint="행을 선택하면 변경 내용과 코드가 열립니다.">
        <StatusLegend />
      </CardHeader>

      <table className="block w-full border-collapse text-left @2xl:table @2xl:table-fixed">
        <colgroup className="hidden @2xl:table-column-group">
          <col className="w-[22%]" />
          <col />
          <col />
        </colgroup>
        <thead className="sr-only @2xl:not-sr-only @2xl:table-header-group">
          <tr className="border-b border-line bg-slate-50/70">
            <th scope="col" className="px-5 py-2 align-bottom text-xs font-medium text-muted">
              구성요소
            </th>
            {ARCHS.map((arch) => (
              <th
                key={arch}
                scope="col"
                className="border-l border-line px-4 py-2 align-bottom text-xs font-semibold text-ink"
              >
                <span className="flex items-center gap-1.5">
                  <ArchSwatch arch={arch} />
                  <span className="truncate">{ARCH[arch].label}</span>
                </span>
                <span className="mt-1 flex">
                  <HistoryScale activePhase={activePhase} />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block divide-y divide-line @2xl:table-row-group">
          {nodes.map((node) => {
            const selected = node.id === selectedNode;
            return (
              <tr
                key={node.id}
                id={rowDomId(node.id)}
                data-selected={selected || undefined}
                onClick={() => onOpen(node.id, selectedArch ?? 'simple')}
                className={cx(
                  'group block cursor-pointer transition-colors @2xl:table-row',
                  selected ? 'bg-blue-50/60' : 'hover:bg-slate-50',
                  flashing.has(node.id) && 'row-flash',
                )}
              >
                <th
                  scope="row"
                  className={cx(
                    'block px-4 pt-3 text-left align-middle font-normal sm:px-5 @2xl:table-cell @2xl:py-3',
                    selected && 'shadow-[inset_2px_0_0_var(--color-ink)]',
                  )}
                >
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpen(node.id, selectedArch ?? 'simple');
                    }}
                    className="flex w-full items-center gap-2 rounded text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm leading-5 font-semibold text-ink">{node.name}</span>
                      <span className="block text-xs leading-4 text-muted">{node.role}</span>
                    </span>
                    <ChevronRight
                      aria-hidden
                      className={cx(
                        'size-4 shrink-0 transition-colors',
                        selected ? 'text-ink' : 'text-slate-300 group-hover:text-slate-600',
                      )}
                    />
                  </button>
                </th>
                {ARCHS.map((arch) => (
                  <td
                    key={arch}
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpen(node.id, arch);
                    }}
                    className={cx(
                      'block px-4 align-middle sm:px-5 @2xl:table-cell @2xl:border-l @2xl:border-line @2xl:px-4 @2xl:py-3',
                      arch === 'simple' ? 'pt-3 pb-2' : 'pt-2 pb-4',
                    )}
                  >
                    <span className="mb-1.5 flex items-center gap-1.5 text-xs text-muted @2xl:hidden">
                      <ArchSwatch arch={arch} size="sm" />
                      {ARCH[arch].label}
                    </span>
                    <MatrixCell
                      node={node}
                      state={snapshot.nodes[node.id][arch]}
                      snapshots={snapshots}
                      activePhase={activePhase}
                      onOpenSize={() => onOpenSize(node.id, arch)}
                    />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

function MatrixCell({
  node,
  state,
  snapshots,
  activePhase,
  onOpenSize,
}: {
  node: NodeMeta;
  state: NodeState;
  snapshots: PhaseSnapshot[];
  activePhase: Phase;
  onOpenSize: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 @4xl:gap-x-3">
        <HistoryStrip
          snapshots={snapshots}
          nodeId={node.id}
          arch={state.arch}
          activePhase={activePhase}
        />
        <span className="flex items-center gap-2">
          <StatusBadge state={state} />
          <CountPill count={state.changes.length} />
        </span>
        {state.hasSizeExceeded && (
          <SizeExceededChip
            onClick={onOpenSize}
            label={`${node.name} ${ARCH[state.arch].short} 크기 초과, 크기 제한 탭 열기`}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        <AlgorithmChips names={state.algorithms} max={4} />
      </div>
    </div>
  );
}

function StatusLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-slate-600">
      {TONE_ORDER.map((tone) => (
        <li key={tone} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={cx(
              'grid size-3 place-items-center rounded-[2px] border font-mono text-[8px] leading-none font-semibold',
              TONE[tone].block,
            )}
          >
            {(tone === 'blocked' || tone === 'constraint') && '!'}
          </span>
          {TONE[tone].legend}
        </li>
      ))}
    </ul>
  );
}
