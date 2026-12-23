import { RotateCcw } from 'lucide-react';
import { useEffect, useId, useMemo, useState, type CSSProperties } from 'react';
import type {
  NodeState,
  SimulatorEngine,
  SizeCheck,
  SizeLimitKey,
  SizeLimitOverrides,
} from '../types/simulator';
import { LIMIT, LIMIT_ORDER, SIZE_RESULT, cx, formatBytes, formatNumber } from './theme';

interface SizeTabProps {
  engine: SimulatorEngine;
  state: NodeState;
  overrides: SizeLimitOverrides;
  onOverridesChange: (overrides: SizeLimitOverrides) => void;
}

export function SizeTab({ engine, state, overrides, onOverridesChange }: SizeTabProps) {
  const { phase, arch } = state;
  const baseline = useMemo(
    () => engine.evaluateCustomSizeChecks({}, phase, arch),
    [engine, phase, arch],
  );
  const checks = useMemo(
    () => engine.evaluateCustomSizeChecks(overrides, phase, arch),
    [engine, overrides, phase, arch],
  );

  const ownKeys = new Set(state.sizeChecks.map((check) => check.limitKey));
  const own = LIMIT_ORDER.filter((key) => ownKeys.has(key));
  const others = LIMIT_ORDER.filter((key) => !ownKeys.has(key));
  const customized = Object.values(overrides).some((value) => value !== undefined);

  const setLimit = (key: SizeLimitKey, value: number, fallback: number) => {
    const next = { ...overrides };
    if (value === fallback) delete next[key];
    else next[key] = value;
    onOverridesChange(next);
  };

  const section = (key: SizeLimitKey) => (
    <LimitSection
      key={`${key}-${arch}-${phase}`}
      limitKey={key}
      checks={checks.filter((check) => check.limitKey === key)}
      baseline={baseline.find((check) => check.limitKey === key)}
      override={overrides[key]}
      onChange={(value, fallback) => setLimit(key, value, fallback)}
    />
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs leading-5 text-muted">
          한도를 바꾸면 바로 다시 판정합니다.
          <br />
          비교표와 집계에는 반영되지 않습니다.
        </p>
        <button
          type="button"
          disabled={!customized}
          onClick={() => onOverridesChange({})}
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-500 hover:text-ink disabled:border-line disabled:text-slate-400"
        >
          <RotateCcw aria-hidden className="size-3" strokeWidth={2.25} />
          기본값 복원
        </button>
      </div>

      {own.length > 0 && <div className="mt-4 space-y-3">{own.map(section)}</div>}
      {own.length === 0 && (
        <p className="mt-4 rounded-md border border-dashed border-slate-300 px-4 py-3 text-13 text-muted">
          이 구성요소에는 직접 적용되는 크기 한도가 없습니다.
        </p>
      )}
      {others.length > 0 && (
        <>
          <h3 className="mt-6 mb-2.5 text-xs font-medium text-muted">다른 구성요소의 한도</h3>
          <div className="space-y-3">{others.map(section)}</div>
        </>
      )}
    </div>
  );
}

function LimitSection({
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
  const value = override ?? fallback;

  return (
    <section aria-label={meta.label} className="rounded-md border border-line">
      <div className="space-y-4 px-4 pt-3 pb-3.5">
        {checks.length === 0 && (
          <p className="text-13 text-muted">{meta.label} · 이 단계에 해당하는 항목이 없습니다.</p>
        )}
        {checks.map((check) => (
          <SizeBar key={check.id} check={check} title={meta.label} baselineLimit={fallback} />
        ))}
      </div>
      <LimitControl
        label={meta.label}
        hint={baseline?.limitSource ?? meta.hint}
        min={min}
        max={max}
        value={value}
        fallback={fallback}
        disabled={checks.length === 0 || !checks.some((check) => check.configurable)}
        onChange={(next) => onChange(next, fallback)}
      />
    </section>
  );
}

function SizeBar({
  check,
  title,
  baselineLimit,
}: {
  check: SizeCheck;
  title: string;
  baselineLimit: number;
}) {
  const { rawBytes, encodedBytes, overheadBytes, totalBytes, limitBytes, result } = check;
  const encodingGain = Math.max(0, encodedBytes - rawBytes);
  const exceeded = result === 'exceeded';
  const gap = Math.abs(totalBytes - limitBytes);

  // 한도를 끌어도 축이 흔들리지 않도록 기본 한도와 합계를 기준으로 고정하고, 벗어날 때만 늘린다.
  const scale = Math.max(totalBytes * 1.18, baselineLimit * 1.1, limitBytes * 1.06);
  const percent = (bytes: number) => (bytes / scale) * 100;
  const limitAt = percent(limitBytes);

  const segments = [
    { label: '원본', bytes: rawBytes, className: 'bg-slate-700' },
    { label: 'Base64url 증가', bytes: encodingGain, className: 'bg-slate-500' },
    { label: '헤더·확장', bytes: overheadBytes, className: 'bg-slate-300' },
  ].filter((segment) => segment.bytes > 0);

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-13 font-semibold text-ink">{title}</h4>
          <p className="text-xs text-muted">
            {check.field} · <span className="font-mono">{check.algorithm}</span>
          </p>
        </div>
        <span
          className={cx(
            'shrink-0 rounded border px-1.5 text-xs leading-5 font-medium',
            SIZE_RESULT[result].badge,
          )}
        >
          {SIZE_RESULT[result].label}
        </span>
      </div>

      <p className="mt-2 flex items-baseline gap-1.5 text-xs text-muted">
        <span className="font-mono text-lg leading-6 font-semibold text-ink">
          {formatBytes(totalBytes)}
        </span>
        <span className={cx('ml-auto', exceeded && 'font-medium text-red-700')}>
          한도보다 <span className="font-mono font-semibold">{formatBytes(gap)}</span>{' '}
          {exceeded ? '큼' : '작음'}
        </span>
      </p>

      <div
        role="img"
        aria-label={`${check.field} 합계 ${formatBytes(totalBytes)}, 한도 ${formatBytes(limitBytes)}, ${SIZE_RESULT[result].label}`}
        className="relative mt-1 pt-5 pb-1.5"
      >
        <div className="relative h-4 w-full rounded-[3px] bg-slate-100">
          <div className="absolute inset-y-0 left-0 flex gap-0.5" style={{ width: `${percent(totalBytes)}%` }}>
            {segments.map((segment, index) => (
              <span
                key={segment.label}
                title={`${segment.label} ${formatBytes(segment.bytes)}`}
                className={cx(
                  'h-full min-w-px',
                  segment.className,
                  index === segments.length - 1 && 'rounded-r-[3px]',
                )}
                style={{ flex: `${segment.bytes} 0 0` }}
              />
            ))}
          </div>
        </div>
        {exceeded && (
          <span
            aria-hidden
            className="absolute bottom-0 h-[3px] rounded-full bg-blocked"
            style={{ left: `${limitAt}%`, width: `${percent(totalBytes) - limitAt}%` }}
          />
        )}
        <span
          aria-hidden
          className={cx('absolute top-4 bottom-0 w-0 border-l-2', exceeded ? 'border-blocked' : 'border-ink')}
          style={{ left: `calc(${limitAt}% - 1px)` }}
        />
        <span
          className={cx(
            'absolute top-0 font-mono text-2xs leading-4 font-medium whitespace-nowrap',
            exceeded ? 'text-red-700' : 'text-ink',
          )}
          style={limitAt > 55 ? { right: `${100 - limitAt}%` } : { left: `${limitAt}%` }}
        >
          한도 {formatBytes(limitBytes)}
        </span>
      </div>

      <ul className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-0.5 text-2xs text-slate-600">
        {segments.map((segment, index) => (
          <li key={segment.label} className="flex items-center gap-1.5">
            <span aria-hidden className={cx('size-2 rounded-[2px]', segment.className)} />
            {segment.label}
            <span className="font-mono text-ink">
              {index > 0 && '+'}
              {formatNumber(segment.bytes)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs leading-5 text-slate-600">{check.note}</p>
    </div>
  );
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
  hint,
  min,
  max,
  value,
  fallback,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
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
    <div className="border-t border-line bg-slate-50/70 px-4 py-2.5">
      <div className="flex items-center gap-3">
        <label htmlFor={id} className="shrink-0 text-xs font-medium text-slate-700">
          한도
        </label>
        <input
          type="range"
          className="limit-range min-w-0 flex-1"
          aria-label={`${label} 슬라이더`}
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
            'flex h-7 shrink-0 items-center rounded border bg-white pr-2 focus-within:border-agile',
            value === fallback ? 'border-slate-300' : 'border-ink',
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
      <p className="mt-1 text-2xs text-muted">
        {value === fallback ? hint : `사용자 지정 · 기본값 ${formatBytes(fallback)}`}
      </p>
    </div>
  );
}
