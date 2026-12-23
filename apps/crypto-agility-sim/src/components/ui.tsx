import {
  ArrowRight,
  Check,
  Equal,
  PencilLine,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react';
import type { Arch } from '../types/simulator';
import type { StatusKind } from './plainCopy';
import { ARCH, cx } from './theme';

/** 방식의 이름표. 진한 고유색 면 위에 놓고, 어디서나 영문 → 한글 → 한 줄 설명 순서로 쓴다. */
export function ArchTitle({
  arch,
  as: Heading,
  size = 'lg',
}: {
  arch: Arch;
  as: 'h2' | 'h3';
  size?: 'sm' | 'lg';
}) {
  const { label, en, gist } = ARCH[arch];
  return (
    <div className="text-white">
      <p lang="en" className="text-13 leading-[18px] font-semibold text-white/80">
        {en}
      </p>
      <Heading
        className={cx(
          'font-bold tracking-tight',
          size === 'lg'
            ? 'text-[26px] leading-9 xl:text-[32px] xl:leading-10'
            : 'text-lg leading-6 sm:text-[26px] sm:leading-9',
        )}
      >
        {label}
      </Heading>
      <p className={cx('text-15 leading-[22px] text-white/90', size === 'sm' && 'max-sm:text-13 max-sm:leading-5')}>
        {gist}
      </p>
    </div>
  );
}

/** 이야기 화면(표지·장면)에서 앞으로 가는 단 하나의 버튼 */
export function StageButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex h-13 items-center gap-2 rounded-xl bg-white px-8 text-lg font-bold text-navy transition-colors hover:bg-agile-wash"
    >
      {children}
      <ArrowRight
        aria-hidden
        className="size-5 transition-transform group-hover:translate-x-0.5"
        strokeWidth={2.5}
      />
    </button>
  );
}

const STATUS: Record<StatusKind, { icon: LucideIcon; className: string }> = {
  same: { icon: Check, className: 'border-line bg-wash text-soft' },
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
