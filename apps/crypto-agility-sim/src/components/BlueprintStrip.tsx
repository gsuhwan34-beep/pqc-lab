import { AlertTriangle, Check, ChevronDown, Layers, Minus } from 'lucide-react';
import type {
  Arch,
  ArchitectureBlueprint,
  NodeId,
  NodeMeta,
  NodeState,
  PhaseSnapshot,
} from '../types/simulator';
import { ARCH, ARCHS, cx, hasHardLimit } from './theme';
import { AlgorithmChips, ArchSwatch, Card, CardHeader } from './ui';

const ROW = 34;
const GAP = 6;
const WIRE = 36;
const BUS_X = 14;

type WorkTone = 'none' | 'policy' | 'edit' | 'shared';

/** 배치도는 '어디를 고쳐야 하는가'만 색으로 구분한다. */
const WORK: Record<WorkTone, { surface: string; mark: string }> = {
  none: { surface: 'border-line bg-white', mark: 'bg-slate-300' },
  policy: { surface: 'border-teal-300 bg-teal-50/70', mark: 'bg-config' },
  edit: { surface: 'border-amber-300 bg-amber-50/70', mark: 'bg-code' },
  shared: { surface: 'border-slate-400 bg-slate-50', mark: 'bg-slate-500' },
};

function workTone(state: NodeState): WorkTone {
  if (state.changes.length === 0) return 'none';
  const kinds = state.changes.map((change) => change.kind);
  if (kinds.every((kind) => kind === 'config')) return 'policy';
  if (kinds.every((kind) => kind === 'config' || kind === 'firmware')) return 'shared';
  return 'edit';
}

interface BlueprintStripProps {
  snapshot: PhaseSnapshot;
  nodes: NodeMeta[];
  open: boolean;
  onToggle: () => void;
  onOpenNode: (nodeId: NodeId, arch: Arch) => void;
}

export function BlueprintStrip({ snapshot, nodes, open, onToggle, onOpenNode }: BlueprintStripProps) {
  return (
    <Card label="구조 비교" className="@container">
      <CardHeader
        title="구조 비교"
        hint="알고리즘이 어디에 묶여 있는지에 따라 변경 범위가 달라집니다."
        inline
      >
        <button
          type="button"
          aria-expanded={open}
          aria-controls="blueprint-body"
          onClick={onToggle}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs whitespace-nowrap text-muted transition-colors hover:bg-slate-100 hover:text-ink"
        >
          {open ? '접기' : '펼치기'}
          <ChevronDown
            aria-hidden
            className={cx('size-3.5 transition-transform duration-200', open && 'rotate-180')}
          />
        </button>
      </CardHeader>

      <div
        id="blueprint-body"
        className="grid grid-cols-1 divide-y divide-line @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
      >
        {ARCHS.map((arch) => {
          const blueprint = snapshot.blueprints[arch];
          return (
            <div key={arch} className={cx('@container min-w-0 px-4 sm:px-5', open ? 'py-4' : 'py-2.5')}>
              <PanelHeading blueprint={blueprint} showTagline={open} />
              {open && (
                <>
                  {blueprint.hasCentralLayer ? (
                    <CentralDiagram
                      arch={arch}
                      blueprint={blueprint}
                      nodes={nodes}
                      snapshot={snapshot}
                      onOpenNode={onOpenNode}
                    />
                  ) : (
                    <EmbeddedDiagram
                      arch={arch}
                      nodes={nodes}
                      snapshot={snapshot}
                      onOpenNode={onOpenNode}
                    />
                  )}
                  <PillarStrip blueprint={blueprint} />
                </>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function PanelHeading({
  blueprint,
  showTagline,
}: {
  blueprint: ArchitectureBlueprint;
  showTagline: boolean;
}) {
  const { arch, affectedServiceCount: affected } = blueprint;
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="flex items-center gap-2 text-13 font-semibold text-ink @sm:text-sm">
          <ArchSwatch arch={arch} />
          <span className="truncate">{ARCH[arch].label}</span>
        </h3>
        {showTagline && <p className="mt-0.5 text-xs text-muted">{blueprint.tagline}</p>}
      </div>
      <p className="flex shrink-0 items-baseline gap-1.5 text-xs text-muted">
        <span>
          <span className="hidden @sm:inline">이번 단계 </span>영향 서비스
        </span>
        <span
          className={cx(
            'font-mono text-lg leading-6 font-semibold',
            affected > 0 ? 'text-ink' : 'text-slate-400',
          )}
        >
          {affected}
        </span>
      </p>
    </div>
  );
}

function splitLayers(nodes: NodeMeta[]) {
  return {
    services: nodes.filter((node) => node.layer !== 'infra'),
    infra: nodes.filter((node) => node.layer === 'infra'),
  };
}

function Caption({ children, className }: { children: string; className?: string }) {
  return <p className={cx('truncate text-2xs text-muted', className)}>{children}</p>;
}

interface DiagramProps {
  arch: Arch;
  nodes: NodeMeta[];
  snapshot: PhaseSnapshot;
  onOpenNode: (nodeId: NodeId, arch: Arch) => void;
}

/** 단순 교체: 서비스마다 자기 암호 호출을 따로 들고 있다. */
function EmbeddedDiagram({ arch, nodes, snapshot, onOpenNode }: DiagramProps) {
  const { services, infra } = splitLayers(nodes);
  const columns = 'grid grid-cols-[126px_14px_minmax(0,1fr)] @sm:grid-cols-[130px_20px_minmax(0,1fr)] @md:grid-cols-[132px_36px_minmax(0,1fr)]';

  const row = (node: NodeMeta) => {
    const state = snapshot.nodes[node.id][arch];
    const tone = workTone(state);
    return (
      <li key={node.id} className={cx(columns, 'items-center')} style={{ height: ROW }}>
        <NameBox name={node.name} />
        <span
          aria-hidden
          className={cx('h-px w-full', WORK[tone].mark)}
        />
        <button
          type="button"
          onClick={() => onOpenNode(node.id, arch)}
          title={`${node.name} · ${state.statusLabel}`}
          className={cx(
            'flex h-full min-w-0 items-center gap-1.5 rounded-md border px-2 text-left @md:gap-2 @md:px-2.5 transition-colors duration-300 hover:border-slate-500',
            WORK[tone].surface,
          )}
        >
          <code className="min-w-0 flex-1 truncate font-mono text-2xs text-slate-700">
            {state.snippetPreview}
          </code>
          <ChangeMark state={state} />
        </button>
      </li>
    );
  };

  return (
    <div className="mt-3">
      <div className={cx(columns, 'mb-1.5')}>
        <Caption>서비스</Caption>
        <span />
        <Caption>서비스 안에 직접 작성된 암호 호출·고정 스키마</Caption>
      </div>
      <ul className="flex flex-col" style={{ gap: GAP }}>
        {services.map(row)}
      </ul>
      <ul className="mt-3.5 flex flex-col" style={{ gap: GAP }}>
        {infra.map(row)}
      </ul>
    </div>
  );
}

/** 계층 분리: 모든 서비스 배선이 중앙 계층 한 곳으로 모인다. */
function CentralDiagram({
  arch,
  blueprint,
  nodes,
  snapshot,
  onOpenNode,
}: DiagramProps & { blueprint: ArchitectureBlueprint }) {
  const { services, infra } = splitLayers(nodes);
  const height = services.length * ROW + (services.length - 1) * GAP;
  const centers = services.map((_, index) => index * (ROW + GAP) + ROW / 2);
  const mid = height / 2;
  const changed = blueprint.centralLayerChanged;
  const algorithms = [
    ...new Set(services.flatMap((node) => snapshot.nodes[node.id][arch].algorithms)),
  ];
  const columns =
    'grid grid-cols-[minmax(0,1.12fr)_36px_minmax(0,1fr)] @md:grid-cols-[minmax(0,1.5fr)_36px_minmax(0,1fr)]';

  return (
    <div className="mt-3">
      <div className={cx(columns, 'mb-1.5')}>
        <Caption>서비스 · 공통 인터페이스 호출</Caption>
        <span />
        <Caption>중앙 암호 계층</Caption>
      </div>

      <div className={columns}>
        <ul className="flex min-w-0 flex-col" style={{ gap: GAP }}>
          {services.map((node) => {
            const state = snapshot.nodes[node.id][arch];
            return (
              <li key={node.id} style={{ height: ROW }}>
                <button
                  type="button"
                  onClick={() => onOpenNode(node.id, arch)}
                  title={`${node.name} · ${state.statusLabel}\n${state.snippetPreview}`}
                  className={cx(
                    'flex h-full w-full min-w-0 items-center gap-1.5 rounded-md border px-2 text-left @md:gap-2 @md:px-2.5 transition-colors duration-300 hover:border-slate-500',
                    WORK[workTone(state)].surface,
                  )}
                >
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink @md:max-w-[114px] @md:min-w-[114px]">
                    {node.name}
                  </span>
                  <code className="hidden min-w-0 flex-1 truncate font-mono text-2xs text-slate-600 @md:block">
                    {state.snippetPreview}
                  </code>
                  <ChangeMark state={state} />
                </button>
              </li>
            );
          })}
        </ul>

        <svg aria-hidden width={WIRE} height={height} className="block">
          <g fill="none" stroke="#94a3b8" strokeWidth={1}>
            {centers.map((y) => (
              <path key={y} d={`M0 ${y}H${BUS_X}`} />
            ))}
            <path d={`M${BUS_X} ${centers[0]}V${centers[centers.length - 1]}`} />
          </g>
          <path
            d={`M${BUS_X} ${mid}H${WIRE - 5}`}
            fill="none"
            stroke={changed ? '#2563eb' : '#94a3b8'}
            strokeWidth={changed ? 2 : 1}
          />
          <path
            d={`M${WIRE - 6} ${mid - 4}L${WIRE} ${mid}L${WIRE - 6} ${mid + 4}Z`}
            fill={changed ? '#2563eb' : '#94a3b8'}
          />
        </svg>

        <div
          className={cx(
            'relative flex min-w-0 flex-col justify-center gap-2.5 rounded-md border px-3 py-2 transition-colors duration-300',
            changed ? 'border-agile bg-blue-50 ring-1 ring-agile' : 'border-blue-300 bg-blue-50/40',
          )}
        >
          <p className="flex items-start gap-1.5 text-xs leading-4 font-semibold text-ink">
            <Layers aria-hidden className="mt-px size-3.5 shrink-0 text-agile" strokeWidth={2.25} />
            {blueprint.centralLayerLabel ?? '중앙 암호 추상화 계층 · 정책/KMS'}
          </p>
          {blueprint.centralLayerPolicy && (
            <code
              key={blueprint.centralLayerPolicy}
              className={cx(
                'block rounded border px-2 py-1 font-mono text-2xs leading-4 break-words',
                changed ? 'border-agile bg-agile text-white' : 'border-blue-200 bg-white text-slate-700',
              )}
            >
              {blueprint.centralLayerPolicy}
            </code>
          )}
          <div className="hidden flex-wrap gap-1 @md:flex">
            <AlgorithmChips names={algorithms} max={4} outlined />
          </div>
          <p className={cx('text-2xs', changed ? 'font-semibold text-blue-800' : 'text-muted')}>
            {!changed
              ? '이 단계 정책 변경 없음'
              : snapshot.totals[arch].upfront > 0
                ? '이 단계에서 구축'
                : '이 단계에서 정책 변경'}
          </p>
        </div>
      </div>

      <div className={columns} aria-hidden>
        <span />
        <span />
        <span className="mx-auto h-3.5 w-px bg-slate-400" />
      </div>

      <ul className="flex flex-col" style={{ gap: GAP }}>
        {infra.map((node) => {
          const state = snapshot.nodes[node.id][arch];
          return (
            <li key={node.id} style={{ height: ROW }}>
              <button
                type="button"
                onClick={() => onOpenNode(node.id, arch)}
                title={`${node.name} · ${state.statusLabel}`}
                className={cx(
                  'flex h-full w-full min-w-0 items-center gap-3 rounded-md border px-2.5 text-left transition-colors duration-300 hover:border-slate-500',
                  WORK[workTone(state)].surface,
                )}
              >
                <span className="shrink-0 text-xs font-medium text-ink">{node.name}</span>
                <code className="min-w-0 flex-1 truncate font-mono text-2xs text-slate-600">
                  {state.snippetPreview}
                </code>
                <ChangeMark state={state} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function NameBox({ name }: { name: string }) {
  return (
    <span className="flex h-full items-center rounded-md border border-line bg-slate-50 px-2 @md:px-2.5">
      <span className="truncate text-xs font-medium text-ink">{name}</span>
    </span>
  );
}

function ChangeMark({ state }: { state: NodeState }) {
  const count = state.changes.length;
  const tone = workTone(state);
  if (count === 0) return null;
  return (
    <span className="flex shrink-0 items-center gap-1 text-2xs font-medium text-slate-700 @md:gap-1.5">
      {hasHardLimit(state) && (
        <AlertTriangle aria-label="크기 초과" className="size-3 text-blocked" strokeWidth={2.5} />
      )}
      {tone === 'shared' && <span className="hidden text-muted @md:inline">양쪽 공통</span>}
      <span aria-hidden className={cx('size-1.5 rounded-full', WORK[tone].mark)} />
      <span className="font-mono font-semibold">+{count}</span>
    </span>
  );
}
const TIP_ALIGN = [
  'left-0',
  'right-0 @sm:right-auto @sm:left-0',
  'left-0 @sm:left-auto @sm:right-0',
  'right-0',
];

function PillarStrip({ blueprint }: { blueprint: ArchitectureBlueprint }) {
  return (
    <ul className="mt-4 grid grid-cols-2 gap-1 @sm:grid-cols-4 @md:gap-1.5" aria-label="크립토 어질리티 4대 축">
      {blueprint.pillars.map((pillar, index) => (
        <li key={pillar.id} className="group relative min-w-0">
          <button
            type="button"
            aria-describedby={`pillar-${blueprint.arch}-${pillar.id}`}
            className={cx(
              'flex h-7 w-full cursor-default items-center justify-center gap-1 rounded-full border px-1 text-2xs font-medium',
              pillar.active
                ? 'border-blue-300 bg-white text-blue-800'
                : 'border-dashed border-slate-300 bg-white text-muted',
            )}
          >
            {pillar.active ? (
              <Check aria-label="적용" className="size-3 shrink-0" strokeWidth={3} />
            ) : (
              <Minus aria-label="미적용" className="size-3 shrink-0" strokeWidth={2.5} />
            )}
            <span className="truncate">{pillar.label}</span>
          </button>
          <span
            id={`pillar-${blueprint.arch}-${pillar.id}`}
            role="tooltip"
            className={cx(
              'pointer-events-none invisible absolute bottom-full z-20 mb-1.5 w-60 rounded-md bg-ink px-3 py-2 text-xs leading-5 text-white opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100',
              TIP_ALIGN[index % 4],
            )}
          >
            {pillar.detail}
          </span>
        </li>
      ))}
    </ul>
  );
}
