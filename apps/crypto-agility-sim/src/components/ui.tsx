import { AlertTriangle } from 'lucide-react';
import type { ReactNode, Ref } from 'react';
import type { Arch, ChangeKind, NodeState } from '../types/simulator';
import { ARCH, KIND, TONE, cx, toneOf } from './theme';

export function Card({
  children,
  className,
  id,
  label,
  ref,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  label: string;
  ref?: Ref<HTMLElement>;
}) {
  return (
    <section
      ref={ref}
      id={id}
      aria-label={label}
      className={cx('rounded-lg border border-line bg-white', className)}
    >
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  hint,
  inline = false,
  children,
}: {
  title: string;
  hint?: string;
  /** 오른쪽 요소가 짧아서 좁은 화면에서도 같은 줄에 둘 때 */
  inline?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className={cx(
        'flex gap-x-4 gap-y-2 border-b border-line px-4 py-3 sm:px-5',
        inline ? 'items-start' : 'flex-wrap items-center',
      )}
    >
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      {children && <div className="ml-auto flex items-center gap-3">{children}</div>}
    </div>
  );
}

const SWATCH = { md: 'size-2.5 rounded-[3px]', sm: 'size-2 rounded-[2px]', xs: 'size-1.5 rounded-[1px]' };

export function ArchSwatch({ arch, size = 'md' }: { arch: Arch; size?: keyof typeof SWATCH }) {
  return <span aria-hidden className={cx('inline-block shrink-0', SWATCH[size], ARCH[arch].swatch)} />;
}

export function StatusBadge({ state, className }: { state: NodeState; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center whitespace-nowrap rounded border px-1.5 text-xs font-medium leading-5',
        TONE[toneOf(state)].badge,
        className,
      )}
    >
      {state.statusLabel}
    </span>
  );
}

export function CountPill({ count }: { count: number }) {
  return (
    <span
      className={cx(
        'tnum font-mono text-xs leading-5',
        count > 0 ? 'font-semibold text-ink' : 'text-slate-400',
      )}
      title={count > 0 ? `이 단계 변경 지점 ${count}건` : '이 단계 변경 지점 없음'}
    >
      {count > 0 ? `+${count}` : '0'}
    </span>
  );
}

/** max를 넘는 알고리즘은 '+N'으로 접고, 전체 목록은 드로어에서 보여준다. */
export function AlgorithmChips({
  names,
  max = Infinity,
  outlined = false,
}: {
  names: string[];
  max?: number;
  outlined?: boolean;
}) {
  const visible = names.length > max ? names.slice(0, max) : names;
  const rest = names.slice(visible.length);
  const chip = cx(
    'inline-flex max-w-full items-center rounded px-1.5 font-mono text-2xs text-slate-700',
    outlined ? 'border border-blue-200 bg-white leading-[18px]' : 'bg-slate-100 leading-5',
  );
  return (
    <>
      {visible.map((name) => (
        <span key={name} className={chip}>
          <span className="truncate">{name}</span>
        </span>
      ))}
      {rest.length > 0 && (
        <span className={chip} title={rest.join(', ')}>
          +{rest.length}
        </span>
      )}
    </>
  );
}

export function KindBadge({ kind }: { kind: ChangeKind }) {
  const { icon: Icon, label, badge } = KIND[kind];
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border px-1.5 text-2xs font-medium leading-5',
        badge,
      )}
    >
      <Icon aria-hidden className="size-3" strokeWidth={2} />
      {label}
    </span>
  );
}

const SIZE_CHIP =
  'inline-flex items-center gap-1 whitespace-nowrap rounded border border-red-300 bg-white px-1.5 text-2xs font-semibold leading-5 text-red-700';

/** onClick이 있으면 드로어의 크기 제한 탭으로 바로 여는 버튼이 된다. */
export function SizeExceededChip({ onClick, label }: { onClick?: () => void; label?: string }) {
  const body = (
    <>
      <AlertTriangle aria-hidden className="size-3" strokeWidth={2.25} />
      크기 초과
    </>
  );
  if (!onClick) return <span className={SIZE_CHIP}>{body}</span>;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={cx(SIZE_CHIP, 'transition-colors hover:border-red-600 hover:bg-red-600 hover:text-white')}
    >
      {body}
    </button>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-dashed border-slate-300 px-4 py-6 text-center text-13 text-muted">
      {children}
    </p>
  );
}
