import { ChevronDown, ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Evidence } from '../types/simulator';
import { cx } from './theme';

export const EVIDENCE_GROUPS: ReadonlyArray<{ title: string; types: Evidence['type'][] }> = [
  { title: '표준·공개 사례', types: ['standard', 'measured'] },
  { title: '모델 가정', types: ['assumption'] },
];

/** 현재 단계의 수치와 가정이 어디서 왔는지 보여주는 펼침 목록. */
export function EvidencePopover({ evidence }: { evidence: Evidence[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  if (evidence.length === 0) return null;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cx(
          'inline-flex items-center gap-1 rounded border px-1.5 text-xs leading-5 transition-colors',
          open
            ? 'border-slate-400 bg-white text-ink'
            : 'border-line bg-white text-slate-600 hover:border-slate-400 hover:text-ink',
        )}
      >
        근거·가정
        <span className="font-mono">{evidence.length}</span>
        <ChevronDown aria-hidden className={cx('size-3 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute top-full left-0 z-30 mt-1.5 max-h-[60vh] w-[min(440px,calc(100vw-32px))] overflow-y-auto rounded-lg border border-line bg-white shadow-lg shadow-slate-900/10">
          {EVIDENCE_GROUPS.map((group) => {
            const items = evidence.filter((item) => group.types.includes(item.type));
            if (items.length === 0) return null;
            return (
              <div key={group.title} className="border-b border-line last:border-0">
                <p className="sticky top-0 bg-slate-50 px-4 py-1.5 text-xs font-medium text-slate-600">
                  {group.title}
                </p>
                <ul className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <li key={item.id} className="px-4 py-2.5">
                      <EvidenceSource item={item} className="text-xs font-semibold text-ink" />
                      <p className="mt-0.5 text-xs leading-5 text-slate-600">{item.claim}</p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function EvidenceSource({ item, className }: { item: Evidence; className?: string }) {
  if (!item.sourceUrl) return <span className={className}>{item.sourceLabel}</span>;
  return (
    <a
      href={item.sourceUrl}
      target="_blank"
      rel="noreferrer"
      className={cx('underline-offset-4 hover:underline', className)}
    >
      {item.sourceLabel}
      <ExternalLink aria-hidden className="no-print ml-1 inline size-3 align-[-1px] text-muted" />
    </a>
  );
}
