import { Check, CornerLeftUp, PencilLine } from 'lucide-react';
import { Fragment } from 'react';
import { changedLineCount, type DiffLine } from './diff';
import type { CodeBlock } from './plainCopy';
import { cx } from './theme';

/** 바뀐 줄은 주황, 안 바뀌는 이유가 되는 줄은 파랑. 나머지 코드는 색을 쓰지 않는다. */
export function CodeCard({ block }: { block: CodeBlock }) {
  const changed = changedLineCount(block.lines);
  return (
    <figure className="overflow-hidden rounded-lg border border-line bg-surface">
      <figcaption className="flex items-center gap-2 border-b border-line bg-wash px-3 py-1.5 short:py-1">
        <span className="text-13 font-semibold whitespace-nowrap text-ink">{block.role}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">
          {block.filename}
        </span>
        {changed > 0 ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-edit">
            <PencilLine aria-hidden className="size-3" strokeWidth={2.5} />
            {block.isNew ? '새로 만듦' : `${changed}줄 바뀜`}
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-agile-ink">
            <Check aria-hidden className="size-3" strokeWidth={3} />
            바뀐 줄 없음
          </span>
        )}
      </figcaption>
      <ol className="py-1.5 font-mono text-xs leading-5 [font-variant-ligatures:none] short:py-1 short:leading-[18px]">
        {block.lines.map((line, index) => {
          const isKey = block.key?.match.test(line.text) ?? false;
          return (
            <li key={index}>
              <CodeLine line={line} isKey={isKey} quiet={changed > 0} />
              {isKey && (
                <p className="flex items-center gap-1 bg-agile-wash/70 pb-0.5 pl-[22px] font-sans text-xs font-semibold text-agile-ink">
                  <CornerLeftUp aria-hidden className="size-3 shrink-0" strokeWidth={2.5} />
                  {block.key?.note}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

const LINE = {
  same: { sign: '', label: '', className: '' },
  removed: { sign: '−', label: '지운 줄: ', className: 'text-muted' },
  added: { sign: '+', label: '새 줄: ', className: 'bg-edit-wash text-ink' },
} as const;

function CodeLine({ line, isKey, quiet }: { line: DiffLine; isKey: boolean; quiet: boolean }) {
  const { sign, label, className } = LINE[line.type];
  return (
    <div
      className={cx(
        'grid grid-cols-[22px_minmax(0,1fr)] pr-2.5',
        className,
        line.type === 'same' && (quiet ? 'text-muted' : 'text-soft'),
        isKey && 'bg-agile-wash/70 font-semibold text-ink',
      )}
    >
      <span
        aria-hidden
        className={cx('text-center select-none', line.type === 'added' && 'font-bold text-edit')}
      >
        {sign}
      </span>
      <code className="font-[inherit] break-words whitespace-pre-wrap">
        {label && <span className="sr-only">{label}</span>}
        <LineText line={line} />
      </code>
    </div>
  );
}

function LineText({ line }: { line: DiffLine }) {
  if (line.type === 'same') return line.text;
  // 짝이 없는 줄은 통째로 지웠거나 새로 쓴 줄이다. 들여쓰기에는 취소선을 긋지 않는다.
  const indent = line.text.search(/\S|$/u);
  const pieces = line.pieces ?? [
    { text: line.text.slice(0, indent), changed: false },
    { text: line.text.slice(indent), changed: line.type === 'removed' },
  ];
  return pieces.map((piece, index) => {
    if (!piece.changed) return <Fragment key={index}>{piece.text}</Fragment>;
    return line.type === 'removed' ? (
      <del key={index} className="decoration-edge">
        {piece.text}
      </del>
    ) : (
      <span key={index} className="rounded-[3px] bg-edit-mark font-semibold">
        {piece.text}
      </span>
    );
  });
}
