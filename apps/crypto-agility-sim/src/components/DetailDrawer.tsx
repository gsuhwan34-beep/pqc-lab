import { X } from 'lucide-react';
import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react';
import type {
  Arch,
  NodeId,
  NodeMeta,
  Phase,
  PhaseMeta,
  PhaseSnapshot,
  SimulatorEngine,
  SizeLimitOverrides,
} from '../types/simulator';
import { ChangesTab } from './ChangesTab';
import { DiffTab } from './DiffTab';
import { SizeTab } from './SizeTab';
import { ARCH, ARCHS, cx } from './theme';
import { AlgorithmChips, ArchSwatch, SizeExceededChip, StatusBadge } from './ui';

export type DrawerTab = 'changes' | 'diff' | 'size';

export interface Selection {
  nodeId: NodeId;
  arch: Arch;
  tab: DrawerTab;
}

const TABS: ReadonlyArray<{ id: DrawerTab; label: string }> = [
  { id: 'changes', label: '변경 내용' },
  { id: 'diff', label: '코드 Diff' },
  { id: 'size', label: '크기 제한' },
];

interface DetailDrawerProps {
  engine: SimulatorEngine;
  selection: Selection;
  node: NodeMeta;
  snapshot: PhaseSnapshot;
  phases: PhaseMeta[];
  unlockedPhase: Phase;
  overrides: SizeLimitOverrides;
  onOverridesChange: (overrides: SizeLimitOverrides) => void;
  onChange: (selection: Selection) => void;
  onSelectPhase: (phase: Phase) => void;
  onClose: () => void;
}

/**
 * 비모달 드로어. 데스크톱에서는 헤더 아래에 붙어 타임라인을 계속 쓸 수 있고,
 * 모바일에서는 전체 화면으로 열리며 자체 단계 전환 버튼을 제공한다.
 */
export function DetailDrawer({
  engine,
  selection,
  node,
  snapshot,
  phases,
  unlockedPhase,
  overrides,
  onOverridesChange,
  onChange,
  onSelectPhase,
  onClose,
}: DetailDrawerProps) {
  const { arch, tab } = selection;
  const states = snapshot.nodes[node.id];
  const state = states[arch];
  const closeRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const diff = useMemo(
    () => (state.diffId ? engine.getDiff(state.diffId) : undefined),
    [engine, state.diffId],
  );

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // 전체 화면으로 열릴 때만 뒤쪽 스크롤을 잠근다.
  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const apply = () => {
      document.body.style.overflow = query.matches ? 'hidden' : '';
    };
    apply();
    query.addEventListener('change', apply);
    return () => {
      query.removeEventListener('change', apply);
      document.body.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [node.id, tab]);

  const onTabKeyDown = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const index = TABS.findIndex((item) => item.id === tab);
    const next = TABS[(index + step + TABS.length) % TABS.length];
    onChange({ ...selection, tab: next.id });
    document.getElementById(`drawer-tab-${next.id}`)?.focus();
  };

  return (
    <aside
      role="dialog"
      aria-label={`${node.name} 상세`}
      className="no-print fixed inset-0 z-50 flex animate-drawer-in flex-col bg-white md:top-[var(--header-h)] md:left-auto md:z-30 md:w-[480px] md:border-l md:border-line md:shadow-xl md:shadow-slate-900/5"
    >
      <div className="border-b border-line px-5 pt-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-base leading-6 font-semibold text-ink">{node.name}</h2>
            <p className="text-xs text-muted">{node.role}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="상세 닫기"
            className="-mt-1 -mr-1.5 grid size-8 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-slate-100 hover:text-ink"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>

        <PhasePicker
          phases={phases}
          active={snapshot.phase}
          unlocked={unlockedPhase}
          onSelect={onSelectPhase}
        />

        <div
          role="radiogroup"
          aria-label="비교 구조"
          className="mt-3 grid grid-cols-2 gap-0.5 rounded-md bg-slate-100 p-0.5"
        >
          {ARCHS.map((option) => {
            const active = option === arch;
            const count = states[option].changes.length;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ ...selection, arch: option })}
                className={cx(
                  'flex h-8 items-center justify-center gap-1.5 rounded-[5px] text-xs font-medium transition-colors',
                  active
                    ? 'bg-white text-ink shadow-sm shadow-slate-900/10'
                    : 'text-slate-600 hover:text-ink',
                )}
              >
                <ArchSwatch arch={option} size="sm" />
                {ARCH[option].short}
                <span className={cx('font-mono', count > 0 ? 'font-semibold' : 'text-slate-500')}>
                  {count > 0 ? `+${count}` : '0'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <StatusBadge state={state} />
          {state.hasSizeExceeded && (
            <SizeExceededChip
              onClick={tab === 'size' ? undefined : () => onChange({ ...selection, tab: 'size' })}
              label="크기 제한 탭 열기"
            />
          )}
          <AlgorithmChips names={state.algorithms} />
        </div>

        <div role="tablist" aria-label="상세 항목" className="mt-3 flex gap-5" onKeyDown={onTabKeyDown}>
          {TABS.map((item) => {
            const active = item.id === tab;
            return (
              <button
                key={item.id}
                id={`drawer-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="drawer-panel"
                tabIndex={active ? 0 : -1}
                onClick={() => onChange({ ...selection, tab: item.id })}
                className={cx(
                  '-mb-px border-b-2 pb-2.5 text-13 transition-colors',
                  active
                    ? 'border-ink font-semibold text-ink'
                    : 'border-transparent text-muted hover:text-ink',
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        ref={bodyRef}
        id="drawer-panel"
        role="tabpanel"
        aria-labelledby={`drawer-tab-${tab}`}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"
      >
        {tab === 'changes' && (
          <ChangesTab
            state={state}
            counterpart={states[arch === 'simple' ? 'agile' : 'simple']}
            pillars={snapshot.blueprints.agile.pillars}
          />
        )}
        {tab === 'diff' && <DiffTab diff={diff} />}
        {tab === 'size' && (
          <SizeTab
            engine={engine}
            state={state}
            overrides={overrides}
            onOverridesChange={onOverridesChange}
          />
        )}
      </div>
    </aside>
  );
}

function PhasePicker({
  phases,
  active,
  unlocked,
  onSelect,
}: {
  phases: PhaseMeta[];
  active: Phase;
  unlocked: Phase;
  onSelect: (phase: Phase) => void;
}) {
  return (
    <div role="group" aria-label="단계 선택" className="mt-3 flex gap-1.5 md:hidden">
      {phases.map(({ phase, shortLabel }) => (
        <button
          key={phase}
          type="button"
          disabled={phase > unlocked}
          aria-pressed={phase === active}
          onClick={() => onSelect(phase)}
          className={cx(
            'h-7 flex-1 truncate rounded border px-1 text-2xs font-medium transition-colors',
            phase === active
              ? 'border-ink bg-ink text-white'
              : 'border-slate-300 bg-white text-slate-700 disabled:border-line disabled:text-slate-400',
          )}
        >
          <span className="mr-1 font-mono">{phase}</span>
          {shortLabel}
        </button>
      ))}
    </div>
  );
}
