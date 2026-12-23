import { FileCode2 } from 'lucide-react';
import { useMemo } from 'react';
import type {
  CodeDiff,
  ConstraintItem,
  NodeMeta,
  NodeState,
  PhaseSnapshot,
} from '../types/simulator';
import { diffLines, tokenize, type DiffLine, type TokenType } from './diff';
import { IMPACT, NODE, cx, type Selection } from './theme';
import { ArchToggle, ImpactBadge, PanelHeader, ToneBadge } from './ui';

interface CodeDiffPanelProps {
  snapshot: PhaseSnapshot;
  nodes: NodeMeta[];
  selection: Selection;
  onSelect: (selection: Selection) => void;
  diff: CodeDiff | undefined;
}

export function CodeDiffPanel({ snapshot, nodes, selection, onSelect, diff }: CodeDiffPanelProps) {
  const { nodeId, arch } = selection;
  const state = snapshot.nodes[nodeId][arch];

  return (
    <article className="panel flex min-w-0 flex-col">
      <PanelHeader title="실제 코드 Diff 비교">
        <ArchToggle
          label="코드를 볼 구조"
          value={arch}
          onChange={(next) => onSelect({ nodeId, arch: next })}
        />
      </PanelHeader>

      <div className="flex flex-1 flex-col gap-3.5 p-4 sm:p-5">
        <div role="group" aria-label="구성요소" className="flex flex-wrap gap-1.5">
          {nodes.map((node) => (
            <NodePill
              key={node.id}
              node={node}
              state={snapshot.nodes[node.id][arch]}
              active={node.id === nodeId}
              onClick={() => onSelect({ nodeId: node.id, arch })}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <ImpactBadge state={state} />
          <p className="min-w-0 flex-1 basis-64 text-13 text-ink">{state.actionSummary}</p>
        </div>

        <DiffView diff={diff} />
        <Constraints items={state.constraints} />
      </div>
    </article>
  );
}

function NodePill({
  node,
  state,
  active,
  onClick,
}: {
  node: NodeMeta;
  state: NodeState;
  active: boolean;
  onClick: () => void;
}) {
  const { short, icon: Icon } = NODE[node.id];
  const quiet = state.impact === 'unchanged';
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        IMPACT[state.impact].tone,
        'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors',
        active
          ? 'border-ink/70 bg-raised text-ink'
          : 'border-line text-soft hover:border-edge hover:bg-raised/60 hover:text-ink',
      )}
    >
      <Icon
        aria-hidden
        className={cx('size-3.5', quiet ? 'text-muted' : 'text-(color:--tone)')}
        strokeWidth={2}
      />
      {short}
    </button>
  );
}

const TOKEN: Record<TokenType, string | undefined> = {
  plain: undefined,
  comment: 'text-[#7f8ea8] italic',
  string: 'text-[#a5d6ff]',
  keyword: 'text-[#c4a7ff]',
  number: 'text-[#ffb86b]',
};

const LINE: Record<DiffLine['type'], { row: string; gutter: string; sign: string; mark: string }> =
  {
    same: { row: '', gutter: 'text-muted/60', sign: '', mark: '' },
    removed: {
      row: 'bg-[#f43f5e]/14',
      gutter: 'bg-[#f43f5e]/12 text-[#fda4af]',
      sign: '−',
      mark: 'text-[#fda4af]',
    },
    added: {
      row: 'bg-[#10b981]/14',
      gutter: 'bg-[#10b981]/12 text-[#6ee7b7]',
      sign: '+',
      mark: 'text-[#6ee7b7]',
    },
  };

function DiffView({ diff }: { diff: CodeDiff | undefined }) {
  const lines = useMemo(() => (diff ? diffLines(diff.before, diff.after) : []), [diff]);
  if (!diff || lines.length === 0) {
    return (
      <p className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-edge/70 px-4 py-10 text-center text-13 text-muted">
        이 단계에서 바뀌는 코드나 설정이 없습니다.
      </p>
    );
  }

  const added = lines.filter((line) => line.type === 'added').length;
  const removed = lines.filter((line) => line.type === 'removed').length;

  return (
    <figure className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-line bg-inset">
        <div className="flex items-center gap-2 border-b border-line bg-raised/50 px-3 py-2">
          <FileCode2 aria-hidden className="size-3.5 shrink-0 text-muted" />
          <span className="min-w-0 flex-1 truncate font-mono text-xs font-medium text-ink">
            {diff.filename}
          </span>
          {added + removed > 0 ? (
            <span className="shrink-0 font-mono text-xs font-medium">
              <span className="text-[#6ee7b7]">+{added}</span>{' '}
              <span className="text-[#fda4af]">−{removed}</span>
            </span>
          ) : (
            <ToneBadge tone={IMPACT.policy_only.tone}>코드 변경 없음</ToneBadge>
          )}
        </div>
        <div
          key={diff.id}
          className="scroll-thin min-h-[230px] flex-1 basis-0 animate-rise overflow-auto py-1.5"
          tabIndex={0}
          role="region"
          aria-label={`${diff.filename} 변경 전후`}
        >
          <table className="w-full min-w-max border-collapse font-mono text-[12.5px] leading-[21px] [font-variant-ligatures:none]">
            <tbody>
              {lines.map((line, index) => {
                const style = LINE[line.type];
                return (
                  <tr key={index} className={style.row}>
                    <LineNumber value={line.before} className={style.gutter} />
                    <LineNumber value={line.after} className={style.gutter} />
                    <td className={cx('w-6 text-center align-top select-none', style.mark)}>
                      {style.sign}
                    </td>
                    <td className="pr-5 whitespace-pre text-[#dbe5f3]">
                      {tokenize(line.text, diff.language).map((token, i) => (
                        <span key={i} className={TOKEN[token.type]}>
                          {token.text}
                        </span>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <figcaption className="mt-2.5 text-13 text-soft">{diff.note}</figcaption>
    </figure>
  );
}

function LineNumber({ value, className }: { value: number | undefined; className: string }) {
  return (
    <td
      className={cx(
        'tnum w-9 px-2 text-right align-top text-2xs leading-[21px] select-none',
        className,
      )}
    >
      {value}
    </td>
  );
}

function Constraints({ items }: { items: ConstraintItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="divide-y divide-line border-t border-line">
      {items.map((item) => (
        <li key={item.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2.5 last:pb-0">
          <ToneBadge tone={item.appliesToBoth ? IMPACT.shared_infra.tone : IMPACT.schema_break.tone}>
            {item.appliesToBoth ? '양쪽 공통 제약' : '이 구조의 제약'}
          </ToneBadge>
          <p className="min-w-0 flex-1 basis-64 text-13 text-muted">
            <span className="font-semibold text-ink">{item.label}</span>
            <br />
            {item.detail}
          </p>
        </li>
      ))}
    </ul>
  );
}
