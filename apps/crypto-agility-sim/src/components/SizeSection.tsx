import { Check, ChevronDown, RotateCcw, Split, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useMemo, useState, type CSSProperties } from 'react';
import { simulatorEngine } from '../engine';
import { checksForNode, signatureFor } from '../engine/sizeChecks';
import type { Arch, NodeId, Phase, SizeCheck, SizeLimitOverrides } from '../types/simulator';
import { LIMIT_LABEL, cx, formatBytes } from './theme';

interface SizeSectionProps {
  phase: Phase;
  nodeId: NodeId;
  arch: Arch;
}

/** 고른 서비스와 관련된 한도만 보여준다. 한도 조절은 접어 둔다. */
export function SizeSection({ phase, nodeId, arch }: SizeSectionProps) {
  const [open, setOpen] = useState(false);
  const [overrides, setOverrides] = useState<SizeLimitOverrides>({});
  const baseline = useMemo(
    () => checksForNode(nodeId, simulatorEngine.evaluateCustomSizeChecks({}, phase, arch)),
    [phase, nodeId, arch],
  );
  const checks = useMemo(
    () => checksForNode(nodeId, simulatorEngine.evaluateCustomSizeChecks(overrides, phase, arch)),
    [overrides, phase, nodeId, arch],
  );
  if (checks.length === 0) return null;
  // 국산 서명을 함께 쓰는 단계에서도 엔진은 미국 표준 서명의 크기만 계산한다.
  const signature = signatureFor(phase).algorithm;
  const nistOnly = phase >= 2 && checks.some((check) => check.algorithm === signature);

  return (
    <div className="px-4 py-3 short:py-2">
      <div className="flex h-6 items-center justify-between gap-3">
        <h4 className="text-13 font-semibold text-ink">
          크기가 들어가는지
          {nistOnly && (
            <span className="ml-1.5 font-normal text-muted">미국 표준 서명 기준</span>
          )}
        </h4>
        <div className="flex items-center gap-1">
          {Object.keys(overrides).length > 0 && (
            <button
              type="button"
              onClick={() => setOverrides({})}
              className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-soft hover:bg-wash hover:text-ink"
            >
              <RotateCcw aria-hidden className="size-3" strokeWidth={2.25} />
              기본값으로
            </button>
          )}
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className="-mr-1.5 inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-muted hover:bg-wash hover:text-ink"
          >
            한도 직접 조절
            <ChevronDown
              aria-hidden
              className={cx('size-3.5 transition-transform', open && 'rotate-180')}
            />
          </button>
        </div>
      </div>
      <div className="mt-1.5 space-y-3 short:mt-0.5 short:space-y-1.5">
        {checks.map((check, index) => (
          <div key={check.id}>
            <SizeBar check={check} arch={arch} />
            {open && (
              <LimitControl
                check={check}
                fallback={baseline[index].limitBytes}
                onChange={(value) =>
                  setOverrides((prev) => {
                    const next = { ...prev, [check.limitKey]: value };
                    if (value === baseline[index].limitBytes) delete next[check.limitKey];
                    return next;
                  })
                }
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function verdictOf(check: SizeCheck): { text: string; icon: LucideIcon; className: string } {
  if (check.result !== 'exceeded') {
    return {
      text: check.result === 'near' ? '거의 꽉 참' : '들어감',
      icon: Check,
      className: 'text-soft',
    };
  }
  // 패킷 크기는 넘어도 실패가 아니다. TCP가 나눠 보내므로 확인할 항목으로만 표시한다.
  if (check.limitKey === 'networkMtu') {
    return { text: '한 번에 안 들어가 나눠 보냄', icon: Split, className: 'text-soft' };
  }
  const ratio = check.totalBytes / check.limitBytes;
  return {
    text: ratio >= 1.5 && Number.isFinite(ratio) ? `한도의 ${formatRatio(ratio)}배` : '한도 초과',
    icon: TriangleAlert,
    className: 'text-breach',
  };
}

function formatRatio(ratio: number): string {
  return ratio >= 10 ? Math.round(ratio).toLocaleString('ko-KR') : ratio.toFixed(1);
}

function deliveryHint(check: SizeCheck, arch: Arch): string {
  if (check.limitKey === 'networkMtu') {
    return 'TLS 키 교환 크기는 양쪽 동일 · 패킷 한도를 넘으면 TCP가 나눠 전송';
  }
  if (check.limitKey === 'dbSignatureColumn') {
    return arch === 'simple'
      ? `서명 크기는 양쪽 동일(${formatBytes(check.rawBytes)}) · 고정 길이 컬럼에 저장`
      : `서명 크기는 양쪽 동일(${formatBytes(check.rawBytes)}) · 가변 길이(BLOB)로 저장`;
  }
  if (check.limitKey === 'httpCookieLimit' || check.limitKey === 'httpHeaderLimit') {
    return arch === 'simple'
      ? `서명 크기는 양쪽 동일(${formatBytes(check.rawBytes)}) · 서명을 통째로 실어 보냄`
      : '서명 크기는 양쪽 동일 · 서명은 서버에 두고 짧은 번호표(세션 ID)만 보냄';
  }
  return check.field;
}

/** 테두리가 한도(그릇), 채움이 실제 크기. 넘친 만큼 그릇 밖으로 나온다. */
function SizeBar({ check, arch }: { check: SizeCheck; arch: Arch }) {
  const { totalBytes, limitBytes } = check;
  const verdict = verdictOf(check);
  const Icon = verdict.icon;
  const over = totalBytes > limitBytes;
  const hard = check.limitKey !== 'networkMtu';
  const scale = Math.max(totalBytes, limitBytes, 1);
  const percent = (bytes: number) => `${(bytes / scale) * 100}%`;
  const label = LIMIT_LABEL[check.limitKey];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <p className="text-13 text-soft">
          {label}{' '}
          <span className="tnum ml-1 font-semibold text-ink">{formatBytes(totalBytes)}</span>
          <span className="tnum text-muted"> / 한도 {formatBytes(limitBytes)}</span>
        </p>
        <p className={cx('flex items-center gap-1 text-13 font-bold', verdict.className)}>
          <Icon aria-hidden className="size-3.5" strokeWidth={2.5} />
          {verdict.text}
        </p>
      </div>
      <p className="mt-0.5 text-xs text-muted">{deliveryHint(check, arch)}</p>
      <div
        role="img"
        aria-label={`${label}: 필요한 크기 ${formatBytes(totalBytes)}, 한도 ${formatBytes(limitBytes)}, ${verdict.text}`}
        title={`${check.field} · ${check.note}`}
        className="relative mt-1 h-3"
      >
        <span
          className="absolute inset-y-0 left-0 rounded-[3px] bg-canvas ring-1 ring-edge ring-inset"
          style={{ width: percent(limitBytes) }}
        />
        <span
          className={cx(
            'absolute inset-y-0 left-0 min-w-[3px] rounded-l-[3px]',
            arch === 'simple' ? 'bg-simple' : 'bg-agile',
            !over && 'rounded-r-[3px]',
          )}
          style={{ width: percent(Math.min(totalBytes, limitBytes)) }}
        />
        {over && (
          <span
            className={cx(
              'absolute inset-y-0 right-0 rounded-r-[3px] border-l-2 border-surface',
              hard ? 'bg-breach' : 'bg-edge',
            )}
            style={{ width: percent(totalBytes - limitBytes) }}
          />
        )}
      </div>
    </div>
  );
}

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
