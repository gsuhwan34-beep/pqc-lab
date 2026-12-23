import { ArrowDown, Check, Layers, Minus } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import type {
  ArchitectureBlueprint,
  NodeMeta,
  NodeState,
  PhaseSnapshot,
} from '../types/simulator';
import { IMPACT, NODE, cx, splitLayers, type Selection } from './theme';
import { ArchSwatch, ImpactBadge, SectionHeading } from './ui';

/** 배선 좌표를 계산하려고 서비스 행 높이를 고정한다. 두 구조의 행도 같은 높이로 맞는다. */
const ROW = 66;
const GAP = 8;
const WIRE = 56;
const BUS_X = 24;
const CORNER = 8;

interface ArchitectureStageProps {
  snapshot: PhaseSnapshot;
  previous: PhaseSnapshot | undefined;
  nodes: NodeMeta[];
  selection: Selection;
  onSelect: (selection: Selection) => void;
}

export function ArchitectureStage({
  snapshot,
  previous,
  nodes,
  selection,
  onSelect,
}: ArchitectureStageProps) {
  const { simple, agile } = snapshot.blueprints;
  const diagram = { nodes, snapshot, selection, onSelect };
  return (
    <section aria-label="구조 비교">
      <SectionHeading
        title="구조 비교"
        hint="구성요소를 선택하면 아래 패널에 실제 코드 변경이 표시됩니다."
      />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <StagePanel blueprint={simple}>
          <EmbeddedDiagram {...diagram} />
        </StagePanel>
        <StagePanel blueprint={agile}>
          <CentralDiagram {...diagram} blueprint={agile} previous={previous} />
        </StagePanel>
      </div>
    </section>
  );
}

function StagePanel({
  blueprint,
  children,
}: {
  blueprint: ArchitectureBlueprint;
  children: ReactNode;
}) {
  return (
    <article className="panel @container flex min-w-0 flex-col">
      <header className="px-4 pt-4 pb-3 sm:px-5">
        <h3 className="flex items-center gap-2.5 text-[15px] leading-6 font-semibold tracking-tight text-ink">
          <ArchSwatch arch={blueprint.arch} />
          {blueprint.label}
        </h3>
        <p className="mt-0.5 text-13 text-muted">{blueprint.tagline}</p>
      </header>
      <div className="flex-1 px-4 pb-4 sm:px-5">{children}</div>
      <PillarStrip blueprint={blueprint} />
    </article>
  );
}

interface DiagramProps {
  nodes: NodeMeta[];
  snapshot: PhaseSnapshot;
  selection: Selection;
  onSelect: (selection: Selection) => void;
}

/** 단순 교체: 서비스마다 알고리즘 호출이 코드 안에 들어 있다. */
function EmbeddedDiagram({ nodes, snapshot, selection, onSelect }: DiagramProps) {
  const { services, infra } = splitLayers(nodes);
  const card = (node: NodeMeta) => (
    <NodeCard
      key={node.id}
      node={node}
      state={snapshot.nodes[node.id].simple}
      selected={selection.arch === 'simple' && selection.nodeId === node.id}
      onSelect={onSelect}
      detailed
    />
  );
  return (
    <>
      <Caption>서비스</Caption>
      <ul className="flex flex-col" style={{ gap: GAP }}>
        {services.map(card)}
      </ul>
      <div className="flex h-9 items-end pb-1.5">
        <Caption flush>하드웨어 인프라</Caption>
      </div>
      <ul>{infra.map(card)}</ul>
    </>
  );
}

const CENTRAL_COLUMNS = '@xl:grid @xl:grid-cols-[minmax(0,1.32fr)_56px_minmax(0,1fr)]';

/** 계층 분리: 모든 서비스 배선이 중앙 계층 한 곳으로 모인다. */
function CentralDiagram({
  nodes,
  snapshot,
  selection,
  onSelect,
  blueprint,
  previous,
}: DiagramProps & { blueprint: ArchitectureBlueprint; previous: PhaseSnapshot | undefined }) {
  const { services, infra } = splitLayers(nodes);
  const card = (node: NodeMeta, detailed: boolean) => (
    <NodeCard
      key={node.id}
      node={node}
      state={snapshot.nodes[node.id].agile}
      selected={selection.arch === 'agile' && selection.nodeId === node.id}
      onSelect={onSelect}
      detailed={detailed}
    />
  );
  return (
    <>
      <div className={CENTRAL_COLUMNS}>
        <Caption>서비스</Caption>
        <span className="hidden @xl:block" />
        <span className="hidden @xl:block">
          <Caption>암호 계층</Caption>
        </span>
      </div>
      <div className={CENTRAL_COLUMNS}>
        <ul className="flex min-w-0 flex-col" style={{ gap: GAP }}>
          {services.map((node) => card(node, false))}
        </ul>
        <BusWires
          states={services.map((node) => snapshot.nodes[node.id].agile)}
          live={blueprint.centralLayerChanged}
        />
        <VerticalLink />
        <CentralLayer
          blueprint={blueprint}
          previousPolicy={previous?.blueprints.agile.centralLayerPolicy}
          algorithms={algorithmsOf(snapshot, services)}
          previousAlgorithms={previous && algorithmsOf(previous, services)}
        />
      </div>
      <div className={cx(CENTRAL_COLUMNS, 'h-9')}>
        <span className="flex h-full items-end pb-1.5 @max-xl:hidden">
          <Caption flush>하드웨어 인프라</Caption>
        </span>
        <span className="hidden @xl:block" />
        <span aria-hidden className="mx-auto block h-full w-px bg-agile/50" />
      </div>
      <ul>{infra.map((node) => card(node, true))}</ul>
    </>
  );
}

function algorithmsOf(snapshot: PhaseSnapshot, services: NodeMeta[]): string[] {
  return [...new Set(services.flatMap((node) => snapshot.nodes[node.id].agile.algorithms))];
}

function Caption({ children, flush = false }: { children: string; flush?: boolean }) {
  return <p className={cx('truncate text-xs text-muted', !flush && 'mb-2')}>{children}</p>;
}

function NodeCard({
  node,
  state,
  selected,
  onSelect,
  detailed,
}: {
  node: NodeMeta;
  state: NodeState;
  selected: boolean;
  onSelect: (selection: Selection) => void;
  /** 넓은 카드에는 코드와 영향 설명을 함께 싣는다. */
  detailed: boolean;
}) {
  const { icon: Icon } = NODE[node.id];
  const { tone } = IMPACT[state.impact];
  const quiet = state.impact === 'unchanged';

  return (
    <li className="@xl:h-(--row)" style={{ '--row': `${ROW}px` } as CSSProperties}>
      <button
        type="button"
        aria-pressed={selected}
        title={`${node.name} · ${state.actionSummary}`}
        onClick={() => onSelect({ nodeId: node.id, arch: state.arch })}
        className={cx(
          tone,
          'group relative grid h-full w-full content-center items-center gap-x-2.5 gap-y-1.5 rounded-[10px] border px-3 py-2.5 text-left transition-[background-color,border-color,box-shadow] duration-300 @xl:py-0',
          'grid-cols-[18px_minmax(0,1fr)_auto]',
          detailed && '@xl:grid-cols-[18px_142px_minmax(0,1fr)_104px]',
          quiet
            ? 'border-line bg-raised/55 hover:border-edge hover:bg-raised'
            : 'border-(color:--tone)/40 bg-linear-to-r from-(--tone)/14 to-(--tone)/4 hover:border-(color:--tone)/75',
          selected && 'ring-2 ring-ink/80 ring-offset-2 ring-offset-surface',
        )}
      >
        {!quiet && (
          <span
            key={state.phase}
            aria-hidden
            className="pointer-events-none absolute -inset-px animate-impact rounded-[10px] shadow-[inset_0_0_0_1px_var(--tone),0_0_28px_-2px_var(--tone)]"
          />
        )}
        <Icon
          aria-hidden
          className={cx('size-[18px]', quiet ? 'text-muted' : 'text-(color:--tone)')}
          strokeWidth={1.75}
        />
        <span className="truncate text-13 font-semibold text-ink">{node.name}</span>
        <code
          className={cx(
            'min-w-0 truncate font-mono text-xs text-soft @max-xl:col-span-2 @max-xl:col-start-2 @max-xl:row-start-2',
            detailed
              ? 'rounded-md border border-line bg-inset px-2 py-0.5 @xl:col-start-3 @xl:row-start-1'
              : 'col-span-2 col-start-2 row-start-2',
            detailed && !quiet && 'border-(color:--tone)/30',
          )}
        >
          {state.snippetPreview}
        </code>
        <span
          className={cx(
            'row-start-1 justify-self-end',
            detailed ? '@max-xl:col-start-3 @xl:col-start-4' : 'col-start-3',
          )}
        >
          <ImpactBadge state={state} />
        </span>
        {detailed && (
          <span className="col-start-2 -col-end-1 text-xs text-muted @xl:truncate">
            {state.actionSummary}
          </span>
        )}
      </button>
    </li>
  );
}

/** 서비스 5곳의 호출이 하나의 버스로 모여 중앙 계층에 닿는 배선. */
function BusWires({ states, live }: { states: NodeState[]; live: boolean }) {
  const height = states.length * ROW + (states.length - 1) * GAP;
  const mid = height / 2;
  const wires = states.map((state, index) => {
    const y = index * (ROW + GAP) + ROW / 2;
    // 정책이나 초기 구축이 실제로 닿는 서비스 쪽으로만 흐름을 그린다.
    const reached = state.impact === 'policy_only' || state.impact === 'upfront_design';
    return { id: state.nodeId, y, path: wirePath(y, mid), reached };
  });

  return (
    <svg
      aria-hidden
      width={WIRE}
      height={height}
      className="hidden overflow-visible @xl:block"
      fill="none"
    >
      <g
        stroke="var(--color-agile)"
        strokeOpacity={live ? 0.55 : 0.34}
        strokeWidth={1.25}
        className={cx(live && 'drop-shadow-[0_0_5px_rgb(56_189_248/0.8)]')}
      >
        {wires.map((wire) => (
          <path key={wire.id} d={wire.path} />
        ))}
      </g>
      {live && (
        <g stroke="#e0f4ff" strokeWidth={2} strokeLinecap="round" strokeDasharray="5 27">
          {wires
            .filter((wire) => wire.reached)
            .map((wire) => (
              <path key={wire.id} d={wire.path} className="animate-flow" />
            ))}
        </g>
      )}
      {wires.map((wire) => (
        <circle
          key={wire.id}
          cx={0}
          cy={wire.y}
          r={3}
          fill="var(--color-surface)"
          stroke="var(--color-agile)"
          strokeWidth={1.5}
        />
      ))}
      <circle cx={WIRE} cy={mid} r={4} fill="var(--color-agile)" />
    </svg>
  );
}

/** 중앙에서 서비스 방향으로 그린다. 공통 구간의 점선이 모든 배선에서 같은 위상으로 겹친다. */
function wirePath(y: number, mid: number): string {
  if (Math.abs(y - mid) < 1) return `M${WIRE} ${mid}H0`;
  const turn = y < mid ? -CORNER : CORNER;
  return [
    `M${WIRE} ${mid}H${BUS_X + CORNER}`,
    `Q${BUS_X} ${mid} ${BUS_X} ${mid + turn}`,
    `V${y - turn}`,
    `Q${BUS_X} ${y} ${BUS_X - CORNER} ${y}`,
    'H0',
  ].join('');
}

/** 좁은 화면에서는 중앙 계층이 서비스 아래로 내려간다. */
function VerticalLink() {
  return <span aria-hidden className="mx-auto block h-5 w-px bg-agile/50 @xl:hidden" />;
}

function CentralLayer({
  blueprint,
  previousPolicy,
  algorithms,
  previousAlgorithms,
}: {
  blueprint: ArchitectureBlueprint;
  previousPolicy: string | undefined;
  algorithms: string[];
  previousAlgorithms: string[] | undefined;
}) {
  const live = blueprint.centralLayerChanged;
  const policy = blueprint.centralLayerPolicy;
  const swapped = live && previousPolicy !== undefined && previousPolicy !== policy;

  return (
    <div
      className={cx(
        'relative flex min-w-0 flex-col justify-between gap-4 rounded-xl border p-3.5 transition-[border-color,box-shadow] duration-500',
        'bg-[radial-gradient(120%_80%_at_0%_50%,rgb(56_189_248/0.2),transparent_70%),linear-gradient(180deg,#12253f,#0e1a30)]',
        live
          ? 'border-agile/80 shadow-[0_0_0_1px_rgb(56_189_248/0.35),0_0_44px_-6px_rgb(56_189_248/0.55)]'
          : 'border-agile/40 shadow-[0_0_30px_-12px_rgb(56_189_248/0.5)]',
      )}
    >
      <p className="flex items-start gap-2 text-13 leading-[1.4] font-semibold text-ink">
        <Layers aria-hidden className="mt-px size-4 shrink-0 text-agile" strokeWidth={2} />
        {blueprint.centralLayerLabel ?? '중앙 암호 추상화 계층 · 정책/KMS'}
      </p>

      {policy && (
        <div>
          <p className="mb-1.5 text-2xs text-muted">{live ? '이번 단계의 정책' : '현재 정책'}</p>
          {swapped && (
            <>
              <p className="font-mono text-2xs leading-4 break-words text-muted line-through decoration-muted/60">
                {previousPolicy}
              </p>
              <ArrowDown aria-hidden className="my-1 size-3 text-agile" strokeWidth={2.5} />
            </>
          )}
          <p
            key={policy}
            className={cx(
              'animate-rise rounded-md border px-2.5 py-1.5 font-mono text-xs leading-[1.45] font-medium break-words',
              live
                ? 'border-agile/60 bg-agile/18 text-[#e0f4ff]'
                : 'border-line bg-inset/70 text-soft',
            )}
          >
            {policy}
          </p>
        </div>
      )}

      <div>
        <p className="mb-1.5 text-2xs text-muted">연결된 알고리즘</p>
        <ul className="space-y-1">
          {algorithms.map((name) => {
            const added = previousAlgorithms !== undefined && !previousAlgorithms.includes(name);
            return (
              <li
                key={name}
                className={cx(
                  'flex h-[26px] items-center gap-2 rounded-md border px-2 font-mono text-2xs',
                  added
                    ? 'border-agile/45 bg-agile/12 text-[#e0f4ff]'
                    : 'border-line bg-inset/60 text-soft',
                )}
              >
                <span
                  aria-hidden
                  className={cx(
                    'size-1.5 shrink-0 rounded-full',
                    added ? 'bg-agile shadow-[0_0_8px_var(--color-agile)]' : 'bg-muted/70',
                  )}
                />
                <span className="min-w-0 flex-1 truncate">{name}</span>
                {added && <span className="shrink-0 font-sans font-semibold text-agile">추가</span>}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

const TIP_ALIGN = [
  'left-0',
  'right-0 @xl:right-auto @xl:left-0',
  'left-0 @xl:left-auto @xl:right-0',
  'right-0',
];

function PillarStrip({ blueprint }: { blueprint: ArchitectureBlueprint }) {
  const { arch, pillars } = blueprint;
  return (
    <ul
      aria-label="크립토 어질리티 4대 축"
      className="grid grid-cols-2 gap-1.5 border-t border-line px-4 py-3 sm:px-5 @xl:grid-cols-4"
    >
      {pillars.map((pillar, index) => {
        const tipId = `pillar-${arch}-${pillar.id}`;
        return (
          <li key={pillar.id} className="group relative min-w-0">
            <button
              type="button"
              aria-describedby={tipId}
              className={cx(
                'flex h-8 w-full cursor-default items-center justify-center gap-1.5 rounded-lg border px-1.5 text-xs font-medium',
                pillar.active
                  ? 'border-policy/30 bg-policy/8 text-ink'
                  : 'border-dashed border-edge/70 text-muted',
              )}
            >
              {pillar.active ? (
                <Check
                  aria-label="적용"
                  className="size-3.5 shrink-0 text-policy"
                  strokeWidth={2.75}
                />
              ) : (
                <Minus aria-label="미적용" className="size-3.5 shrink-0" strokeWidth={2.25} />
              )}
              <span className="truncate">{pillar.label}</span>
            </button>
            <span
              id={tipId}
              role="tooltip"
              className={cx(
                'pointer-events-none invisible absolute bottom-full z-20 mb-2 w-64 rounded-lg border border-edge bg-raised px-3 py-2 text-xs leading-5 text-ink opacity-0 shadow-xl shadow-black/60 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100',
                TIP_ALIGN[index % 4],
              )}
            >
              {pillar.detail}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
