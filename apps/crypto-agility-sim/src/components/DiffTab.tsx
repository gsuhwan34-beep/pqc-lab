import { FileCode2 } from 'lucide-react';
import { useMemo } from 'react';
import type { CodeDiff } from '../types/simulator';
import { diffLines, tokenize, type DiffLine, type TokenType } from './diff';
import { cx } from './theme';
import { EmptyNote } from './ui';

const TOKEN: Record<TokenType, string | undefined> = {
  plain: undefined,
  comment: 'text-slate-500',
  string: 'text-teal-800',
  keyword: 'text-blue-800',
  number: 'text-amber-800',
};

const LINE: Record<DiffLine['type'], { row: string; gutter: string; sign: string }> = {
  same: { row: '', gutter: 'text-slate-400', sign: ' ' },
  removed: { row: 'bg-red-50', gutter: 'bg-red-100/70 text-red-800', sign: '−' },
  added: { row: 'bg-emerald-50', gutter: 'bg-emerald-100/70 text-emerald-900', sign: '+' },
};

export function DiffTab({ diff }: { diff: CodeDiff | undefined }) {
  const lines = useMemo(() => (diff ? diffLines(diff.before, diff.after) : []), [diff]);

  if (!diff || lines.length === 0) {
    return <EmptyNote>이 단계에서 바뀌는 코드나 설정이 없습니다.</EmptyNote>;
  }

  const added = lines.filter((line) => line.type === 'added').length;
  const removed = lines.filter((line) => line.type === 'removed').length;

  return (
    <div>
      <figure className="overflow-hidden rounded-md border border-line">
        <figcaption className="flex items-center gap-2 border-b border-line bg-slate-50 px-3 py-2">
          <FileCode2 aria-hidden className="size-3.5 shrink-0 text-muted" />
          <span className="min-w-0 flex-1 truncate font-mono text-xs font-medium text-ink">
            {diff.filename}
          </span>
          {added + removed > 0 ? (
            <span className="shrink-0 font-mono text-xs">
              <span className="text-emerald-800">+{added}</span>{' '}
              <span className="text-red-800">−{removed}</span>
            </span>
          ) : (
            <span className="shrink-0 text-xs text-muted">변경 없음</span>
          )}
        </figcaption>
        <div className="overflow-x-auto" tabIndex={0} aria-label={`${diff.filename} 변경 전후`}>
          <table className="w-full min-w-max border-collapse font-mono text-xs leading-5">
            <tbody>
              {lines.map((line, index) => {
                const style = LINE[line.type];
                return (
                  <tr key={index} className={style.row}>
                    <td
                      className={cx(
                        'tnum w-8 px-1.5 text-right align-top text-2xs leading-5 select-none',
                        style.gutter,
                      )}
                    >
                      {line.before}
                    </td>
                    <td
                      className={cx(
                        'tnum w-8 px-1.5 text-right align-top text-2xs leading-5 select-none',
                        style.gutter,
                      )}
                    >
                      {line.after}
                    </td>
                    <td className="w-5 text-center align-top text-slate-600 select-none">
                      {style.sign}
                    </td>
                    <td className="pr-4 whitespace-pre text-slate-800">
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
      </figure>
      <p className="mt-3 text-13 text-slate-600">{diff.note}</p>
    </div>
  );
}
