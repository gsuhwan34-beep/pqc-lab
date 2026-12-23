import {
  Check,
  ChevronDown,
  RotateCcw,
  Server,
  Split,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useId, useMemo, useState, type CSSProperties } from 'react';
import type { Arch, NodeId, Phase, SizeCheck, SizeLimitKey } from '../types/simulator';
import { cargoPairs, type ArchOverrides, type Cargo, type CargoPair } from './cargo';
import { LIMIT_LABEL, cx, formatBytes } from './theme';
import { StatusChip } from './ui';

/* ── 한도 조절 상태: 두 칸이 함께 쓴다 ─────────────────── */

export interface LimitControls {
  open: boolean;
  toggle: () => void;
  overrides: ArchOverrides;
  change: (arch: Arch, key: SizeLimitKey, value: number | undefined) => void;
  reset: () => void;
}

/** 쿠키·헤더·패킷 한도는 두 구조가 같은 환경을 쓰므로 함께 움직인다. DB 칸만 따로 조절한다. */
export function useLimitControls(): LimitControls {
  const [open, setOpen] = useState(false);
  const [overrides, setOverrides] = useState<ArchOverrides>({ simple: {}, agile: {} });
  return {
    open,
    toggle: () => setOpen((value) => !value),
    overrides,
    change: (arch, key, value) =>
      setOverrides((prev) => {
        const next = { simple: { ...prev.simple }, agile: { ...prev.agile } };
        const targets: Arch[] = key === 'dbSignatureColumn' ? [arch] : ['simple', 'agile'];
        for (const target of targets) {
          if (value === undefined) delete next[target][key];
          else next[target][key] = value;
        }
        return next;
      }),
    reset: () => setOverrides({ simple: {}, agile: {} }),
  };
}

/* ── 구역 ─────────────────────────────────────────────── */

interface SizeSectionProps {
  phase: Phase;
  nodeId: NodeId;
  arch: Arch;
  limits: LimitControls;
}

/** 고른 서비스가 서명을 어떻게 나르는지 그림으로 보여준다. 한도 조절은 접어 둔다. */
export function SizeSection({ phase, nodeId, arch, limits }: SizeSectionProps) {
  const { open, overrides } = limits;
  const baseline = useMemo(() => cargoPairs(phase, nodeId), [phase, nodeId]);
  const pairs = useMemo(() => cargoPairs(phase, nodeId, overrides), [phase, nodeId, overrides]);
  if (pairs.length === 0) return null;
  const adjusted = Object.keys(overrides[arch]).length > 0;

  return (
    <div className="@container space-y-3.5 px-4 py-3 short:space-y-2.5 short:py-2.5">
      {pairs.map((pair, index) => {
        const cargo = pair[arch];
        const { limitKey } = cargo.check;
        const fallback = baseline[index][arch].check.limitBytes;
        return (
          <section key={limitKey} aria-label={LIMIT_LABEL[limitKey]}>
            <div className="flex min-h-6 items-center justify-between gap-3">
              <h4 className="text-15 leading-6 font-bold tracking-tight text-ink">
                {titleOf(pair)}
                {/* 국산 서명을 함께 쓰는 단계에서도 엔진은 미국 표준 서명의 크기만 계산한다. */}
                {phase >= 2 && cargo.kind !== 'packet' && (
                  <span className="ml-2 text-xs font-normal tracking-normal text-muted">
                    미국 표준 서명 기준
                  </span>
                )}
              </h4>
              {index === 0 && (
                <div className="flex shrink-0 items-center gap-1">
                  {adjusted && (
                    <button
                      type="button"
                      onClick={limits.reset}
                      className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-soft hover:bg-wash hover:text-ink"
                    >
                      <RotateCcw aria-hidden className="size-3" strokeWidth={2.25} />
                      기본값으로
                    </button>
                  )}
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={limits.toggle}
                    className="-mr-1.5 inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-muted hover:bg-wash hover:text-ink"
                  >
                    한도 직접 조절
                    <ChevronDown
                      aria-hidden
                      className={cx('size-3.5 transition-transform', open && 'rotate-180')}
                    />
                  </button>
                </div>
              )}
            </div>
            <CargoDiagram cargo={cargo} arch={arch} />
            {open && (
              <LimitControl
                check={cargo.check}
                fallback={fallback}
                onChange={(value) =>
                  limits.change(arch, limitKey, value === fallback ? undefined : value)
                }
              />
            )}
          </section>
        );
      })}
    </div>
  );
}

function titleOf({ simple, sameWay }: CargoPair): string {
  if (simple.kind === 'packet') return '첫 통신 크기';
  if (simple.kind === 'stored') return '같은 짐, 다른 칸';
  return sameWay ? '같은 짐, 같은 운반' : '같은 짐, 다른 운반';
}

/* ── 그림 ─────────────────────────────────────────────── */

interface CargoText {
  /** 화살표 위: 어떻게 보내는가 */
  way: string;
  /** 칸 위: 어디에 담는가 */
  slot: string;
  /** 크기 앞에 붙는 말 */
  amount?: string;
  /** 숫자를 읽는 데 필요한 한 줄 */
  foot?: string;
}

function textOf({ kind, check }: Cargo, arch: Arch): CargoText {
  switch (kind) {
    case 'whole':
      return {
        way: '통째로',
        slot: LIMIT_LABEL[check.limitKey],
        amount: '실제 전송',
        foot: '전송용으로 변환한 서명 + 로그인 정보',
      };
    case 'ticket':
      return {
        way: `번호표 ${formatBytes(check.totalBytes)}`,
        slot: LIMIT_LABEL[check.limitKey],
        foot: '번호표 = 서버에 둔 서명을 찾는 짧은 ID',
      };
    case 'stored':
      return arch === 'simple'
        ? { way: '저장', slot: '고정 칸', foot: '글자로 변환해 저장한 크기' }
        : { way: '저장', slot: '늘어나는 칸 (BLOB)', foot: '변환 없이 원본 그대로 저장' };
    case 'packet':
      return { way: '', slot: '한 번에 보내는 크기' };
  }
}

function verdictOf({ kind, check }: Cargo): { text: string; icon: LucideIcon; className: string } {
  // 패킷 크기는 넘어도 실패가 아니다. TCP가 나눠 보내므로 경고로 표시하지 않는다.
  if (kind === 'packet') {
    return check.result === 'exceeded'
      ? { text: 'TCP가 나눠 전송', icon: Split, className: 'text-soft' }
      : { text: '한 번에 전송', icon: Check, className: 'text-soft' };
  }
  if (check.result === 'exceeded') {
    return { text: '넘침', icon: TriangleAlert, className: 'text-edit' };
  }
  const text = check.result === 'near' ? '거의 꽉 참' : '여유';
  return { text, icon: Check, className: 'text-soft' };
}

/** 서명이 커질수록 상자도 커진다. 같은 단계라면 두 구조의 상자는 언제나 똑같다. */
function blockSize(bytes: number): string {
  if (bytes < 1_000) return 'h-6 w-[72%]';
  return bytes < 10_000 ? 'h-9 w-[92%]' : 'h-11 w-full';
}

function CargoDiagram({ cargo, arch }: { cargo: Cargo; arch: Arch }) {
  const { kind, check, signatureBytes } = cargo;
  const text = textOf(cargo, arch);
  const verdict = verdictOf(cargo);
  const Icon = verdict.icon;
  const packet = kind === 'packet';

  return (
    <div className="mt-0.5 grid grid-cols-[98px_72px_minmax(0,1fr)] gap-x-2 @min-[440px]:grid-cols-[116px_84px_minmax(0,1fr)]">
      {kind === 'ticket' && (
        <p className="col-start-1 row-start-1 flex items-center gap-1 text-xs leading-[18px] font-bold text-cargo">
          <Server aria-hidden className="size-3.5" strokeWidth={2.25} />
          서버 보관
        </p>
      )}
      <p className="col-start-3 row-start-1 truncate text-xs leading-[18px] font-semibold text-soft">
        {text.slot}
      </p>

      <div
        className={cx('col-start-1 row-start-2 flex items-center', packet ? 'h-7 col-span-2' : 'h-11')}
      >
        {packet ? (
          <StatusChip kind="shared">양쪽 동일</StatusChip>
        ) : (
          <span
            className={cx(
              'tnum grid place-items-center rounded-md bg-cargo text-xs font-bold whitespace-nowrap text-white @min-[440px]:text-13',
              blockSize(signatureBytes),
            )}
          >
            서명 {formatBytes(signatureBytes)}
          </span>
        )}
      </div>
      {!packet && <Way label={text.way} light={kind === 'ticket'} />}
      <Lane cargo={cargo} className={cx('col-start-3 row-start-2', packet ? 'h-5' : 'h-9')} />

      <div className="col-span-3 row-start-3 pt-1 @min-[440px]:col-span-1 @min-[440px]:col-start-3 @min-[440px]:pt-0">
        <p className="flex flex-wrap items-center justify-between gap-x-2 text-13">
          <span className="tnum text-muted">
            <span className="text-soft">
              {text.amount && `${text.amount} `}
              <span className="font-bold text-ink">{formatBytes(check.totalBytes)}</span>
            </span>
            {' / '}한도 {formatBytes(check.limitBytes)}
          </span>
          <span className={cx('flex items-center gap-1 font-bold', verdict.className)}>
            <Icon aria-hidden className="size-3.5" strokeWidth={2.5} />
            {verdict.text}
          </span>
        </p>
        {text.foot && <p className="text-xs leading-[18px] text-muted">{text.foot}</p>}
      </div>
    </div>
  );
}

/** 짐을 통째로 보내면 굵은 화살표, 번호표만 보내면 가는 화살표. */
function Way({ label, light }: { label: string; light: boolean }) {
  return (
    <div className="col-start-2 row-start-2 flex h-11 flex-col justify-center text-cargo">
      <span className="h-4 text-center text-xs leading-4 font-bold whitespace-nowrap">{label}</span>
      <span aria-hidden className="flex h-3 items-center">
        <span className={cx('flex-1 bg-current', light ? 'h-0.5' : 'h-1.5')} />
        <svg viewBox="0 0 10 12" className={cx('-ml-px', light ? 'h-2' : 'h-3')}>
          <path d="M0 0 10 6 0 12Z" fill="currentColor" />
        </svg>
      </span>
      <span className="h-4" />
    </div>
  );
}

const percent = (share: number) => `${share * 100}%`;

/** 테두리가 한도(칸), 채움이 실제 크기. 넘친 만큼 칸 밖으로 튀어나온다. 숫자는 아래 글로 읽는다. */
function Lane({ cargo, className }: { cargo: Cargo; className: string }) {
  const { kind, load, slot, check } = cargo;
  const over = slot !== null && load > slot;

  if (kind === 'packet') {
    // 한 번에 들어가는 만큼씩 잘라 나란히 놓는다.
    const step = slot ?? 1;
    const parts = Array.from({ length: Math.ceil(load / step - 1e-9) }, (_, index) =>
      Math.min(step, load - index * step),
    );
    return (
      <div aria-hidden className={cx('relative self-center', className)}>
        <span
          className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-simple bg-canvas/60"
          style={{ width: `calc(${percent(step)} - 4px)` }}
        />
        {parts.map((width, index) => (
          <span
            key={index}
            className="absolute inset-y-0 min-w-2 rounded-[4px] bg-simple"
            style={{ left: percent(index * step), width: `calc(${percent(width)} - 4px)` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div aria-hidden className={cx('relative self-center', className)}>
      {slot === null ? (
        <span className="absolute inset-0 rounded-l-md border-2 border-r-0 border-dashed border-cargo bg-cargo-wash [mask-image:linear-gradient(to_right,#000_72%,transparent)]" />
      ) : (
        <span
          className="absolute inset-y-0 left-0 rounded-md bg-canvas/70"
          style={{ width: percent(slot) }}
        />
      )}
      <span
        className={cx('absolute inset-y-[5px] left-0 min-w-2 rounded-l-[4px] bg-cargo', !over && 'rounded-r-[4px]')}
        style={{ width: percent(over ? slot : load) }}
      />
      {over && (
        <span
          className="tnum absolute inset-y-[5px] right-auto grid min-w-2 place-items-center overflow-hidden rounded-r-[4px] bg-spill text-xs font-bold whitespace-nowrap text-white"
          style={{ left: percent(slot), width: percent(load - slot) }}
        >
          {load - slot > 0.4 && `한도의 ${formatRatio(check.totalBytes / check.limitBytes)}배`}
        </span>
      )}
      {slot !== null && (
        <span
          className="absolute inset-y-0 left-0 min-w-2.5 rounded-md border-2 border-ink"
          style={{ width: percent(slot) }}
        />
      )}
    </div>
  );
}

function formatRatio(ratio: number): string {
  return ratio >= 10 ? Math.round(ratio).toLocaleString('ko-KR') : ratio.toFixed(1);
}

/* ── 한도 조절 ─────────────────────────────────────────── */

/** 1 B부터 64 KB까지 한 슬라이더로 다루기 위한 배수 구간별 눈금. 기본값은 항상 눈금에 포함한다. */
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
  check,
  fallback,
  onChange,
}: {
  check: SizeCheck;
  fallback: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const value = check.limitBytes;
  const label = LIMIT_LABEL[check.limitKey];
  const min = Math.min(Math.max(check.minLimit ?? 64, 64), fallback);
  const max = Math.max(check.maxLimit ?? fallback, fallback);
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
    <div className="mt-1.5 flex items-center gap-3">
      <label htmlFor={id} className="shrink-0 text-xs text-muted">
        한도 바꾸기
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
        onChange={(event) => onChange(stops[Number(event.target.value)])}
        style={{ '--fill': `${(index / Math.max(1, stops.length - 1)) * 100}%` } as CSSProperties}
      />
      <span className="flex h-7 shrink-0 items-center rounded-md border border-edge bg-surface pr-2 focus-within:border-agile">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => event.key === 'Enter' && commit()}
          className="limit-number tnum w-14 bg-transparent px-1.5 text-right text-13 text-ink outline-none"
        />
        <span className="text-xs text-muted">B</span>
      </span>
    </div>
  );
}
