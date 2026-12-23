import { Check, Equal, PencilLine, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import type { Arch } from '../types/simulator';
import type { StatusKind } from './plainCopy';
import { cx } from './theme';

export function ArchSwatch({ arch, className }: { arch: Arch; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-block size-2.5 shrink-0 rounded-[3px]',
        arch === 'simple' ? 'bg-simple' : 'bg-agile',
        className,
      )}
    />
  );
}

const STATUS: Record<StatusKind, { icon: LucideIcon; className: string }> = {
  same: { icon: Check, className: 'border-transparent bg-surface/80 text-soft' },
  edit: { icon: PencilLine, className: 'border-edit-line bg-edit-wash text-edit' },
  central: { icon: SlidersHorizontal, className: 'border-agile-line bg-surface text-agile-ink' },
  shared: { icon: Equal, className: 'border-dashed border-edge bg-surface text-soft' },
};

/** 색에만 기대지 않도록 아이콘과 글자를 함께 쓴다. */
export function StatusChip({
  kind,
  children,
  size = 'sm',
}: {
  kind: StatusKind;
  children: string;
  size?: 'sm' | 'lg';
}) {
  const { icon: Icon, className } = STATUS[kind];
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-1 rounded-md border whitespace-nowrap',
        size === 'sm' ? 'h-6 px-1.5 text-xs font-semibold' : 'h-7 px-2.5 text-13 font-bold',
        className,
      )}
    >
      <Icon aria-hidden className={size === 'sm' ? 'size-3' : 'size-3.5'} strokeWidth={2.5} />
      {children}
    </span>
  );
}
