import { useState } from 'react';
import type { Arch, Phase, PhaseMeta, PhaseSnapshot } from '../types/simulator';
import { useElementSize } from './hooks';
import { ARCH, ARCHS, PHASES, cx, formatDelta } from './theme';
import { ArchSwatch, Card, CardHeader } from './ui';

const HEIGHT = 272;
const MARGIN = { top: 34, right: 12, bottom: 36, left: 34 };
/** 두 선의 수직 구간이 겹치지 않도록 좌우로 벌리는 폭. */
const RISER_GAP = 3;

interface StepChartProps {
  snapshots: PhaseSnapshot[];
  phases: PhaseMeta[];
  activePhase: Phase;
  unlockedPhase: Phase;
  onSelectPhase: (phase: Phase) => void;
}

export interface Crossover {
  phase: Phase;
  value: number;
}

/** 단순 교체의 누적이 계층 분리를 처음 넘어서는 단계. */
export function findCrossover(snapshots: PhaseSnapshot[]): Crossover | null {
  for (const phase of PHASES) {
    if (phase === 0) continue;
    const previous = snapshots[phase - 1].totals;
    const current = snapshots[phase].totals;
    if (
      previous.simple.cumulative <= previous.agile.cumulative &&
      current.simple.cumulative > current.agile.cumulative
    ) {
      return { phase, value: previous.agile.cumulative };
    }
  }
  return null;
}

function tickStep(max: number): number {
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(Math.max(rough, 1)));
  const step = [1, 2, 5, 10].map((m) => m * power).find((candidate) => candidate >= rough);
  return Math.max(1, step ?? power * 10);
}

export function StepChart({
  snapshots,
  phases,
  activePhase,
  unlockedPhase,
  onSelectPhase,
}: StepChartProps) {
  const crossover = findCrossover(snapshots);

  return (
    <Card label="누적 변경 지점 추이">
      <CardHeader title="누적 변경 지점" hint="단계별로 쌓인 변경 지점 수">
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
          {ARCHS.map((arch) => (
            <li key={arch} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className={cx('h-0.5 w-4 rounded-full', ARCH[arch].swatch)}
              />
              {ARCH[arch].short}
            </li>
          ))}
        </ul>
      </CardHeader>
      <div className="@container">
        <div className="grid grid-cols-1 @3xl:grid-cols-[minmax(0,1fr)_348px]">
          <Plot
            snapshots={snapshots}
            phases={phases}
            activePhase={activePhase}
            unlockedPhase={unlockedPhase}
            crossover={crossover}
            onSelectPhase={onSelectPhase}
          />
          <PhaseTable
            snapshots={snapshots}
            phases={phases}
            activePhase={activePhase}
            unlockedPhase={unlockedPhase}
          />
        </div>
      </div>
      <p className="border-t border-line px-4 py-2.5 text-xs text-muted sm:px-5">
        변경 지점은 코드·정책·스키마·펌웨어·재배포·초기구축 항목 수를 합산한 지표이며, 개별 작업 규모
        차이는 동일 가중치(1건)로 표기합니다.
      </p>
    </Card>
  );
}

function Plot({
  snapshots,
  phases,
  activePhase,
  unlockedPhase,
  crossover,
  onSelectPhase,
}: StepChartProps & { crossover: Crossover | null }) {
  const [ref, { width }] = useElementSize<HTMLDivElement>();
  const [hovered, setHovered] = useState<Phase | null>(null);

  const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const band = innerWidth / PHASES.length;
  const bottom = MARGIN.top + innerHeight;

  const max = Math.max(
    1,
    ...snapshots.flatMap(({ totals }) => ARCHS.map((arch) => totals[arch].cumulative)),
  );
  const step = tickStep(max);
  const top = Math.ceil((max * 1.04) / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);

  const bandStart = (phase: number) => MARGIN.left + phase * band;
  const bandCenter = (phase: number) => bandStart(phase) + band / 2;
  const y = (value: number) => bottom - (value / top) * innerHeight;
  const cumulative = (phase: Phase, arch: Arch) => snapshots[phase].totals[arch].cumulative;

  // 더 높아지는 쪽이 먼저 올라가야 실제 교차점이 아닌 곳에서 선이 엇갈리지 않는다.
  const riserOffset = (phase: Phase, arch: Arch) => {
    const simpleLeads = cumulative(phase, 'simple') > cumulative(phase, 'agile');
    return (arch === 'simple') === simpleLeads ? -RISER_GAP : RISER_GAP;
  };

  const visible = PHASES.filter((phase) => phase <= unlockedPhase);
  const path = (arch: Arch) =>
    visible
      .map((phase) => {
        const level = y(cumulative(phase, arch)).toFixed(1);
        const riser =
          phase === 0
            ? `M${bandStart(0)} ${level}`
            : `H${(bandStart(phase) + riserOffset(phase, arch)).toFixed(1)}V${level}`;
        return phase === unlockedPhase ? `${riser}H${bandStart(phase + 1).toFixed(1)}` : riser;
      })
      .join('');

  // 초기 투자 구간: 구축이 시작된 단계부터 교차점 직전까지.
  const hasUpfront = snapshots.some(({ totals }) => totals.agile.byKind.upfront > 0);
  const upfrontEnd = hasUpfront
    ? Math.min(crossover ? crossover.phase - 1 : PHASES.length - 1, unlockedPhase)
    : null;
  const showCrossover = crossover !== null && crossover.phase <= unlockedPhase;

  const focus = hovered ?? activePhase;
  const compact = band < 110;

  return (
    <div ref={ref} className="relative min-w-0 px-0 py-3 sm:mx-2">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="group"
          aria-label="단계별 누적 변경 지점: 단순 알고리즘 교체와 암호 계층 분리 비교"
          className="block font-sans"
          onPointerLeave={() => setHovered(null)}
        >
          {upfrontEnd !== null && (
            <g>
              <rect
                x={MARGIN.left}
                y={MARGIN.top - 24}
                width={bandStart(upfrontEnd + 1) - MARGIN.left}
                height={innerHeight + 24}
                fill="#eff6ff"
              />
              <text x={MARGIN.left + 8} y={MARGIN.top - 8} fontSize={11} fontWeight={600} fill="#1e3a8a">
                초기 투자 구간
                {!compact && (
                  <tspan fontWeight={400} fill="#475569">
                    {`  Phase 0${upfrontEnd > 0 ? `–${upfrontEnd}` : ''}`}
                  </tspan>
                )}
              </text>
            </g>
          )}

          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={MARGIN.left}
                x2={MARGIN.left + innerWidth}
                y1={y(tick)}
                y2={y(tick)}
                stroke={tick === 0 ? '#cbd5e1' : '#e2e8f0'}
                strokeWidth={1}
              />
              <text
                x={MARGIN.left - 8}
                y={y(tick) + 4}
                textAnchor="end"
                fontSize={11}
                fill="#64748b"
                className="tnum font-mono"
              >
                {tick}
              </text>
            </g>
          ))}

          {/* 활성 단계 커서 */}
          <line
            x1={bandCenter(focus)}
            x2={bandCenter(focus)}
            y1={MARGIN.top}
            y2={bottom}
            stroke={hovered === null || hovered === activePhase ? '#0f172a' : '#94a3b8'}
            strokeWidth={1}
          />

          {ARCHS.map((arch) => (
            <path
              key={arch}
              d={path(arch)}
              fill="none"
              stroke={ARCH[arch].color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {showCrossover && (
            <CrossoverMark
              x={bandStart(crossover.phase) - RISER_GAP}
              y={y(crossover.value)}
              phase={crossover.phase}
              compact={compact}
            />
          )}

          {focus <= unlockedPhase && (
            <ActiveMarkers
              x={bandCenter(focus)}
              simple={{ value: cumulative(focus, 'simple'), y: y(cumulative(focus, 'simple')) }}
              agile={{ value: cumulative(focus, 'agile'), y: y(cumulative(focus, 'agile')) }}
              bottom={bottom}
            />
          )}

          {PHASES.map((phase) => {
            const locked = phase > unlockedPhase;
            const active = phase === activePhase;
            return (
              <g key={phase}>
                <text
                  x={bandCenter(phase)}
                  y={bottom + 20}
                  textAnchor="middle"
                  fontSize={compact ? 11 : 12}
                  fontWeight={active ? 600 : 400}
                  fill={active ? '#0f172a' : locked ? '#94a3b8' : '#475569'}
                >
                  <tspan className="font-mono" fontSize={11}>
                    {phase}
                  </tspan>
                  {`  ${phases[phase].shortLabel}`}
                </text>
                {/* 포인터·키보드 대상은 단계 폭 전체 */}
                <rect
                  x={bandStart(phase)}
                  y={0}
                  width={band}
                  height={HEIGHT}
                  fill="transparent"
                  role={locked ? undefined : 'button'}
                  tabIndex={locked ? undefined : 0}
                  aria-label={
                    locked
                      ? undefined
                      : `Phase ${phase} ${phases[phase].shortLabel}: 단순 ${cumulative(phase, 'simple')}건, 분리 ${cumulative(phase, 'agile')}건`
                  }
                  className={locked ? undefined : 'cursor-pointer'}
                  onPointerEnter={() => setHovered(locked ? null : phase)}
                  onFocus={() => setHovered(phase)}
                  onBlur={() => setHovered(null)}
                  onClick={() => !locked && onSelectPhase(phase)}
                  onKeyDown={(event) => {
                    if (!locked && (event.key === 'Enter' || event.key === ' ')) {
                      event.preventDefault();
                      onSelectPhase(phase);
                    }
                  }}
                />
              </g>
            );
          })}
        </svg>
      )}
      {hovered !== null && width > 0 && (
        <Tooltip
          x={bandCenter(hovered)}
          flip={bandCenter(hovered) > width / 2}
          snapshot={snapshots[hovered]}
          meta={phases[hovered]}
        />
      )}
    </div>
  );
}

function CrossoverMark({
  x,
  y,
  phase,
  compact,
}: {
  x: number;
  y: number;
  phase: Phase;
  compact: boolean;
}) {
  return (
    <g>
      <path d={`M${x + 4} ${y + 5}L${x + 14} ${y + 29}H${x + 20}`} fill="none" stroke="#64748b" />
      <circle cx={x} cy={y} r={5} fill="#fff" stroke="#0f172a" strokeWidth={2} />
      <text
        x={x + 24}
        y={y + 33}
        fontSize={11}
        fontWeight={600}
        fill="#0f172a"
        stroke="#fff"
        strokeWidth={4}
        paintOrder="stroke"
      >
        교차점
        {!compact && (
          <tspan fontWeight={400} fill="#475569">
            {`  Phase ${phase}부터 단순 교체가 더 많음`}
          </tspan>
        )}
      </text>
    </g>
  );
}

interface MarkerPoint {
  value: number;
  y: number;
}

/** 활성 단계의 두 값만 직접 표기한다. 나머지는 오른쪽 표와 툴팁이 담당한다. */
function ActiveMarkers({
  x,
  simple,
  agile,
  bottom,
}: {
  x: number;
  simple: MarkerPoint;
  agile: MarkerPoint;
  bottom: number;
}) {
  const simpleOnTop = simple.value >= agile.value;
  return (
    <g>
      {([
        ['simple', simple, simpleOnTop],
        ['agile', agile, !simpleOnTop],
      ] as const).map(([arch, point, above]) => {
        const nearAxis = !above && point.y + 20 > bottom;
        const labelY = above ? point.y - 10 : nearAxis ? point.y - 7 : point.y + 20;
        return (
          <g key={arch}>
            <circle cx={x} cy={point.y} r={5} fill={ARCH[arch].color} stroke="#fff" strokeWidth={2} />
            <text
              x={x + 8}
              y={labelY}
              fontSize={13}
              fontWeight={600}
              fill="#0f172a"
              stroke="#fff"
              strokeWidth={3}
              paintOrder="stroke"
              className="font-mono"
            >
              {point.value}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function Tooltip({
  x,
  flip,
  snapshot,
  meta,
}: {
  x: number;
  flip: boolean;
  snapshot: PhaseSnapshot;
  meta: PhaseMeta;
}) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-12 z-10 w-52 rounded-md border border-line bg-white px-3 py-2.5 shadow-lg shadow-slate-900/8"
      style={flip ? { right: `calc(100% - ${x - 12}px)` } : { left: x + 12 }}
    >
      <p className="text-xs font-medium text-muted">
        <span className="font-mono">Phase {meta.phase}</span> · {meta.shortLabel}
      </p>
      <dl className="mt-1.5 space-y-1">
        {ARCHS.map((arch) => {
          const totals = snapshot.totals[arch];
          return (
            <div key={arch} className="flex items-baseline gap-2 text-xs">
              <dt className="flex flex-1 items-center gap-1.5 text-slate-600">
                <span aria-hidden className={cx('h-0.5 w-3 rounded-full', ARCH[arch].swatch)} />
                {ARCH[arch].short}
              </dt>
              <dd className="tnum font-mono text-13 font-semibold text-ink">{totals.cumulative}</dd>
              <dd className="tnum w-7 text-right font-mono text-muted">
                {formatDelta(totals.delta)}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function PhaseTable({
  snapshots,
  phases,
  activePhase,
  unlockedPhase,
}: Omit<StepChartProps, 'onSelectPhase'>) {
  return (
    <div className="border-t border-line px-4 py-3 sm:px-5 @3xl:border-t-0 @3xl:border-l">
      <table className="w-full border-collapse text-xs">
        <caption className="sr-only">단계별 증가분과 누적 변경 지점</caption>
        <thead className="text-muted">
          <tr>
            <th scope="col" rowSpan={2} className="py-1 text-left align-bottom font-medium">
              단계
            </th>
            {ARCHS.map((arch) => (
              <th key={arch} scope="colgroup" colSpan={2} className="pt-1 pl-3 text-right font-medium">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-700">
                  <ArchSwatch arch={arch} size="sm" />
                  {arch === 'simple' ? '단순 교체' : '계층 분리'}
                </span>
              </th>
            ))}
          </tr>
          <tr className="border-b border-line">
            {ARCHS.flatMap((arch) => [
              <th key={`${arch}-d`} scope="col" className="py-1 pl-3 text-right font-normal">
                증가
              </th>,
              <th key={`${arch}-c`} scope="col" className="py-1 pl-3 text-right font-normal">
                누적
              </th>,
            ])}
          </tr>
        </thead>
        <tbody className="tnum">
          {PHASES.map((phase) => {
            const locked = phase > unlockedPhase;
            const active = phase === activePhase;
            return (
              <tr
                key={phase}
                className={cx('border-b border-slate-100 last:border-0', active && 'bg-slate-50')}
              >
                <th
                  scope="row"
                  className={cx(
                    'py-2 text-left whitespace-nowrap',
                    active ? 'font-semibold text-ink' : 'font-normal text-slate-700',
                    locked && 'text-slate-400',
                  )}
                >
                  <span className="mr-1.5 font-mono">{phase}</span>
                  {phases[phase].shortLabel}
                </th>
                {ARCHS.flatMap((arch) => {
                  const totals = snapshots[phase].totals[arch];
                  return [
                    <td key={`${arch}-d`} className="py-2 pl-3 text-right font-mono text-muted">
                      {locked ? '–' : formatDelta(totals.delta)}
                    </td>,
                    <td
                      key={`${arch}-c`}
                      className={cx(
                        'py-2 pl-3 text-right font-mono',
                        locked ? 'text-slate-400' : 'font-semibold text-ink',
                      )}
                    >
                      {locked ? '–' : totals.cumulative}
                    </td>,
                  ];
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {(() => {
        const { upfront } = snapshots[unlockedPhase].totals.agile.cumulativeByKind;
        return upfront > 0 ? (
          <p className="mt-2 border-t border-line pt-2.5 text-xs text-muted">
            계층 분리 누적에는 초기 구축{' '}
            <span className="font-mono font-semibold text-ink">{upfront}</span>건이 포함됩니다.
          </p>
        ) : null;
      })()}
    </div>
  );
}
