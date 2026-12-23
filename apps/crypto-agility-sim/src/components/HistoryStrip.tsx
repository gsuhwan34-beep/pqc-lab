import type { Arch, NodeId, Phase, PhaseSnapshot } from '../types/simulator';
import { PHASES, TONE, cx, isTouched, toneOf } from './theme';

const BLOCK = 'size-[18px]';
const GAP = 'gap-[3px]';

interface HistoryStripProps {
  snapshots: PhaseSnapshot[];
  nodeId: NodeId;
  arch: Arch;
  activePhase: Phase;
}

/** Phase 0~3에 대응하는 4칸 이력. 활성 단계 이후 칸은 비워 둔다. */
export function HistoryStrip({ snapshots, nodeId, arch, activePhase }: HistoryStripProps) {
  const cells = PHASES.map((phase) => ({
    phase,
    state: snapshots[phase].nodes[nodeId][arch],
    reached: phase <= activePhase,
  }));

  const summary = cells
    .filter((cell) => cell.reached)
    .map(({ phase, state }) => `Phase ${phase} ${state.statusLabel} ${state.changes.length}건`)
    .join(', ');

  return (
    <span role="img" aria-label={`단계별 이력: ${summary}`} className={cx('inline-flex shrink-0', GAP)}>
      {cells.map(({ phase, state, reached }) => {
        const filled = reached && isTouched(state);
        const tone = toneOf(state);
        return (
          <span
            key={phase}
            title={
              reached
                ? `Phase ${phase} · ${state.statusLabel}${state.changes.length ? ` · +${state.changes.length}` : ''}`
                : `Phase ${phase} · 적용 전`
            }
            className={cx(
              'relative grid place-items-center rounded-[3px] border transition-colors duration-200',
              BLOCK,
              !reached && 'border-dashed border-slate-200 bg-white',
              reached && !filled && TONE.unchanged.block,
              filled && TONE[tone].block,
            )}
          >
            {filled && (tone === 'blocked' || tone === 'constraint') && (
              <span className="font-mono text-[10px] leading-none font-semibold">!</span>
            )}
            {phase === activePhase && (
              <span className="absolute inset-x-0 -bottom-[5px] h-0.5 rounded-full bg-ink" />
            )}
          </span>
        );
      })}
    </span>
  );
}

/** 표 머리글에서 4칸 이력의 단계 번호를 맞춰 보여준다. */
export function HistoryScale({ activePhase }: { activePhase: Phase }) {
  return (
    <span aria-hidden className={cx('inline-flex', GAP)}>
      {PHASES.map((phase) => (
        <span
          key={phase}
          className={cx(
            'w-[18px] text-center font-mono text-2xs leading-4',
            phase === activePhase ? 'font-semibold text-ink' : 'font-normal text-slate-500',
          )}
        >
          {phase}
        </span>
      ))}
    </span>
  );
}
