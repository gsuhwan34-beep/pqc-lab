import type { ReactNode } from 'react';
import type { Arch, NodeState } from '../types/simulator';
import { ARCH, ARCHS, IMPACT, cx } from './theme';

export function SectionHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
      <h2 className="text-base font-semibold tracking-tight text-ink">{title}</h2>
      {hint && <p className="text-13 text-muted">{hint}</p>}
    </div>
  );
}

export function PanelHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-b border-line px-4 py-3 sm:px-5">
      <h3 className="text-[15px] leading-6 font-semibold tracking-tight text-ink">{title}</h3>
      {children}
    </div>
  );
}

export function ArchSwatch({ arch }: { arch: Arch }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-block size-2.5 shrink-0 rounded-[3px]',
        ARCH[arch].swatch,
        arch === 'agile' && 'shadow-[0_0_10px_rgb(56_189_248/0.7)] print:shadow-none',
      )}
    />
  );
}

/** `--tone`으로 칠하는 공통 배지. */
export function ToneBadge({
  tone,
  children,
  className,
}: {
  tone: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        tone,
        'inline-flex shrink-0 items-center gap-1 rounded-md border border-(color:--tone)/35 bg-(--tone)/12 px-1.5 text-2xs leading-5 font-semibold whitespace-nowrap text-(color:--tone)',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ImpactBadge({ state }: { state: NodeState }) {
  const { tone, icon: Icon } = IMPACT[state.impact];
  if (state.impact === 'unchanged') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 px-1 text-2xs leading-5 whitespace-nowrap text-muted">
        <Icon aria-hidden className="size-3" strokeWidth={2.25} />
        {state.impactLabel}
      </span>
    );
  }
  return (
    <ToneBadge tone={tone}>
      <Icon aria-hidden className="size-3" strokeWidth={2.25} />
      {state.impactLabel}
    </ToneBadge>
  );
}

export function ArchToggle({
  value,
  onChange,
  label,
}: {
  value: Arch;
  onChange: (arch: Arch) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-lg border border-line bg-inset p-0.5"
    >
      {ARCHS.map((arch) => {
        const active = arch === value;
        return (
          <button
            key={arch}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(arch)}
            className={cx(
              'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors',
              active
                ? 'bg-raised text-ink shadow-[inset_0_0_0_1px_rgb(148_163_184/0.24)]'
                : 'text-muted hover:text-ink',
            )}
          >
            <span
              aria-hidden
              className={cx(
                'size-2 rounded-[2px] transition-opacity',
                ARCH[arch].swatch,
                !active && 'opacity-40',
              )}
            />
            {ARCH[arch].short}
          </button>
        );
      })}
    </div>
  );
}
