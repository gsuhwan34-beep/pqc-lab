import { BookOpenCheck, ChevronDown, ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Evidence } from '../types/simulator';
import { cx } from './theme';

export const EVIDENCE_GROUPS: ReadonlyArray<{ title: string; types: Evidence['type'][] }> = [
  { title: '표준·공개 사례', types: ['standard', 'measured'] },
  { title: '모델 가정', types: ['assumption'] },
];

/** 현재 단계의 수치와 가정이 어디서 왔는지 보여주는 펼침 목록. */
export function EvidencePopover({ evidence, note }: { evidence: Evidence[]; note?: string }) {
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
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (evidence.length === 0) return null;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cx(
          'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors',
          open
            ? 'border-edge bg-raised text-ink'
            : 'border-line bg-surface/70 text-soft hover:border-edge hover:text-ink',
        )}
      >
        <BookOpenCheck aria-hidden className="size-3.5 text-muted" />
        근거 출처
        <span className="font-mono text-muted">{evidence.length}</span>
        <ChevronDown
          aria-hidden
          className={cx('size-3 text-muted transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div className="scroll-thin absolute top-full z-30 mt-2 max-h-[min(520px,64vh)] w-[min(460px,calc(100vw-32px))] animate-rise overflow-y-auto rounded-xl border border-edge bg-[#131c2e] shadow-2xl shadow-black/70 max-sm:left-0 sm:right-0">
          {note && (
            <p className="border-b border-line px-4 py-3 text-xs leading-5 text-soft">{note}</p>
          )}
          {EVIDENCE_GROUPS.map((group) => {
            const items = evidence.filter((item) => group.types.includes(item.type));
            if (items.length === 0) return null;
            return (
              <div key={group.title}>
                <p className="sticky top-0 border-b border-line bg-[#18233a] px-4 py-1.5 text-xs font-semibold text-soft">
                  {group.title}
                </p>
                <ul className="divide-y divide-line">
                  {items.map((item) => (
                    <li key={item.id} className="px-4 py-2.5">
                      <EvidenceSource item={item} className="text-xs font-semibold text-ink" />
                      <p className="mt-0.5 text-xs leading-5 text-muted">{item.claim}</p>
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
