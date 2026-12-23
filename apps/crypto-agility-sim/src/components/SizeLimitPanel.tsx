import { RotateCcw } from 'lucide-react';
import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type {
  Arch,
  Phase,
  SimulatorEngine,
  SizeCheck,
  SizeLimitKey,
  SizeLimitOverrides,
} from '../types/simulator';
import { LIMIT, LIMIT_ORDER, cx, formatBytes, formatNumber, sizeVerdict } from './theme';
import { ArchToggle, PanelHeader, ToneBadge } from './ui';

interface SizeLimitPanelProps {
  engine: SimulatorEngine;
  phase: Phase;
  arch: Arch;
  onArchChange: (arch: Arch) => void;
}

const SEGMENTS = [
  { key: 'raw', label: '표준 원본', className: 'bg-seg-raw' },
  { key: 'encoding', label: 'Base64url 증가분', className: 'bg-seg-encoding' },
  { key: 'overhead', label: '헤더·확장', className: 'bg-seg-overhead' },
] as const;

export function SizeLimitPanel({ engine, phase, arch, onArchChange }: SizeLimitPanelProps) {
  return (
    <article className="panel flex min-w-0 flex-col">
      <PanelHeader title="표준 크기 한도 충돌 실험기">
        <ArchToggle label="크기를 볼 구조" value={arch} onChange={onArchChange} />
      </PanelHeader>
      {/* 단계나 구조가 바뀌면 그 조건의 기본 한도에서 다시 시작한다. */}
      <LimitLab key={`${phase}-${arch}`} engine={engine} phase={phase} arch={arch} />
    </article>
  );
}

function LimitLab({ engine, phase, arch }: Omit<SizeLimitPanelProps, 'onArchChange'>) {
  const [overrides, setOverrides] = useState<SizeLimitOverrides>({});
  const baseline = useMemo(
    () => engine.evaluateCustomSizeChecks({}, phase, arch),
    [engine, phase, arch],
  );
  const checks = useMemo(
    () => engine.evaluateCustomSizeChecks(overrides, phase, arch),
    [engine, overrides, phase, arch],
  );

  const setLimit = (key: SizeLimitKey, value: number, fallback: number) => {
    setOverrides((prev) => {
      const next = { ...prev };
      if (value === fallback) delete next[key];
      else next[key] = value;
      return next;
    });
  };

  return (
    <div className="flex flex-1 flex-col px-4 pt-3.5 pb-1 sm:px-5">
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {SEGMENTS.map((segment) => (
            <li key={segment.key} className="flex items-center gap-1.5">
              <span aria-hidden className={cx('size-2 rounded-[2px]', segment.className)} />
              {segment.label}
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={Object.keys(overrides).length === 0}
          onClick={() => setOverrides({})}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-edge bg-raised px-2.5 text-xs font-medium text-ink transition-colors hover:border-soft disabled:border-line disabled:bg-transparent disabled:text-muted/70"
        >
          <RotateCcw aria-hidden className="size-3" strokeWidth={2.25} />
          기본값 복원
        </button>
      </div>

      <div className="mt-1 flex flex-1 flex-col justify-between divide-y divide-line">
        {LIMIT_ORDER.map((key) => (
          <LimitRow
            key={key}
            limitKey={key}
            checks={checks.filter((check) => check.limitKey === key)}
            baseline={baseline.find((check) => check.limitKey === key)}
            override={overrides[key]}
            onChange={(value, fallback) => setLimit(key, value, fallback)}
          />
        ))}
      </div>
    </div>
  );
}

function LimitRow({
  limitKey,
  checks,
  baseline,
  override,
  onChange,
}: {
  limitKey: SizeLimitKey;
  checks: SizeCheck[];
  baseline: SizeCheck | undefined;
  override: number | undefined;
  onChange: (value: number, fallback: number) => void;
}) {
  const meta = LIMIT[limitKey];
  const fallback = baseline?.limitBytes ?? meta.fallback;
  const min = Math.min(baseline?.minLimit ?? meta.min, fallback);
  const max = Math.max(baseline?.maxLimit ?? meta.max, fallback);

  if (checks.length === 0) {
    return (
      <p className="py-3.5 text-13 text-muted">{meta.label} · 이 단계에 해당하는 항목이 없습니다.</p>
    );
  }
  return (
    <section aria-label={meta.label} className="py-3">
      {checks.map((check) => (
        <SizeBar key={check.id} check={check} title={meta.label} baselineLimit={fallback}>
          <LimitControl
            label={meta.label}
            min={min}
            max={max}
            value={override ?? fallback}
            fallback={fallback}
            disabled={!check.configurable}
            onChange={(next) => onChange(next, fallback)}
          />
        </SizeBar>
      ))}
    </section>
  );
}

function SizeBar({
  check,
  title,
  baselineLimit,
  children,
}: {
  check: SizeCheck;
  title: string;
  baselineLimit: number;
  children: ReactNode;
}) {
  const { rawBytes, encodedBytes, overheadBytes, totalBytes, limitBytes } = check;
  const verdict = sizeVerdict(check);
  const exceeded = check.result === 'exceeded';

  // 한도를 끌어도 축이 흔들리지 않게 기본 한도와 합계로 고정하고, 벗어날 때만 늘린다.
  const scale = Math.max(totalBytes * 1.18, baselineLimit * 1.1, limitBytes * 1.06);
  const percent = (bytes: number) => (bytes / scale) * 100;
  const limitAt = percent(limitBytes);

  const bytes = {
    raw: rawBytes,
    encoding: Math.max(0, encodedBytes - rawBytes),
    overhead: overheadBytes,
  };
  const segments = SEGMENTS.filter((segment) => bytes[segment.key] > 0);

  return (
    <div className={verdict.tone}>
      <div className="flex items-start justify-between gap-3">
        <h4 className="min-w-0 text-13 leading-5 font-semibold text-ink">
          {title}
          <span className="ml-2 font-normal text-muted">
            {check.field} · <span className="font-mono text-xs">{check.algorithm}</span>
          </span>
        </h4>
        <ToneBadge tone={verdict.tone}>{verdict.label}</ToneBadge>
      </div>



      <div
        role="img"
        aria-label={`${check.field} 합계 ${formatBytes(totalBytes)}, 한도 ${formatBytes(limitBytes)}, ${verdict.label}`}
        className="relative mt-1.5 pt-[18px] pb-1"
      >
        <div className="relative h-3.5 w-full rounded-[4px] bg-inset shadow-[inset_0_0_0_1px_var(--color-line)]">
          <div
            className="absolute inset-y-0 left-0 flex gap-0.5 transition-[width] duration-150"
            style={{ width: `${percent(totalBytes)}%` }}
          >
            {segments.map((segment, index) => (
              <span
                key={segment.key}
                title={`${segment.label} ${formatBytes(bytes[segment.key])}`}
                className={cx(
                  'h-full min-w-0.5',
                  segment.className,
                  index === 0 && 'rounded-l-[4px]',
                  index === segments.length - 1 && 'rounded-r-[4px]',
                )}
                style={{ flex: `${bytes[segment.key]} 0 0` }}
              />
            ))}
          </div>
        </div>
        {exceeded && (
          <span
            aria-hidden
            className="absolute bottom-0 h-[3px] rounded-full bg-(--tone) shadow-[0_0_10px_var(--tone)]"
            style={{ left: `${limitAt}%`, width: `${percent(totalBytes) - limitAt}%` }}
          />
        )}
        <span
          aria-hidden
          className={cx(
            'absolute top-3.5 bottom-0 w-0 border-l-2 border-dashed',
            exceeded ? 'border-(color:--tone)' : 'border-ink',
          )}
          style={{ left: `calc(${limitAt}% - 1px)` }}
        />
        <span
          className="tnum absolute top-0 font-mono text-2xs leading-3.5 font-medium whitespace-nowrap text-ink"
          style={
            limitAt > 55
              ? { right: `calc(${100 - limitAt}% - 1px)` }
              : { left: `calc(${limitAt}% - 1px)` }
          }
        >
          한도 {formatBytes(limitBytes)}
        </span>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-5">
        <p className="flex items-baseline gap-x-2 text-xs whitespace-nowrap text-muted">
          <span className="tnum font-mono text-base leading-7 font-semibold text-ink">
            {formatBytes(totalBytes)}
          </span>
          {segments.length > 1 && (
            <span className="tnum font-mono">
              = {segments.map((segment) => formatNumber(bytes[segment.key])).join(' + ')}
            </span>
          )}
        </p>
        {children}
      </div>
      <p className="mt-0.5 text-xs leading-[18px] text-muted">{withoutVerdict(check.note)}</p>
    </div>
  );
}

/** 판정은 배지에 이미 있으므로 설명 앞에 붙은 판정 문구는 뺀다. */
function withoutVerdict(note: string): string {
  return note.replace(/^한도[^·.]*·\s*/u, '');
}

/** 64 B부터 64 KB까지 한 슬라이더로 다루기 위한 배수 구간별 눈금. 기본값은 항상 눈금에 포함한다. */
function buildStops(min: number, max: number, fallback: number): number[] {
  const stops = new Set<number>([min, max, fallback]);
  for (let value = min; value < max; ) {
    const step = Math.max(1, 2 ** (Math.floor(Math.log2(value)) - 4));
    value = (Math.floor(value / step) + 1) * step;
    if (value < max) stops.add(value);
  }
  return [...stops].sort((a, b) => a - b);
}

function LimitControl({
  label,
  min,
  max,
  value,
  fallback,
  disabled,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  fallback: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const stops = useMemo(() => buildStops(min, max, fallback), [min, max, fallback]);
  const index = stops.reduce(
    (best, stop, i) => (Math.abs(stop - value) < Math.abs(stops[best] - value) ? i : best),
    0,
  );
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  const commit = () => {
    const parsed = Math.round(Number(draft));
    if (draft.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, parsed));
    setDraft(String(clamped));
    if (clamped !== value) onChange(clamped);
  };

  return (
    <div className="flex max-w-[340px] min-w-0 flex-1 basis-56 items-center gap-3">
      <label htmlFor={id} className="shrink-0 text-xs text-muted">
        한도
      </label>
      <input
        type="range"
        className="limit-range min-w-0 flex-1"
        aria-label={`${label} 한도 슬라이더`}
        aria-valuetext={formatBytes(value)}
        min={0}
        max={stops.length - 1}
        step={1}
        value={index}
        disabled={disabled}
        onChange={(event) => onChange(stops[Number(event.target.value)])}
        style={{ '--fill': `${(index / Math.max(1, stops.length - 1)) * 100}%` } as CSSProperties}
      />
      <span
        className={cx(
          'flex h-7 shrink-0 items-center rounded-md border bg-inset pr-2 focus-within:border-agile',
          value === fallback ? 'border-line' : 'border-soft',
        )}
      >
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={draft}
          disabled={disabled}
          onChange={(event) => {
            setDraft(event.target.value);
            // 범위 안의 값은 입력 즉시 판정하고, 벗어난 값은 포커스를 잃을 때 보정한다.
            const next = Number(event.target.value);
            if (Number.isInteger(next) && next >= min && next <= max && next !== value) {
              onChange(next);
            }
          }}
          onBlur={commit}
          onKeyDown={(event) => event.key === 'Enter' && commit()}
          className="limit-number tnum w-14 bg-transparent px-1.5 text-right font-mono text-xs text-ink outline-none"
        />
        <span className="font-mono text-2xs text-muted">B</span>
      </span>
    </div>
  );
}
