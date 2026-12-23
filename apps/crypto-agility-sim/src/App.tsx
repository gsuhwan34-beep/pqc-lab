import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BlueprintStrip } from './components/BlueprintStrip';
import { ComparisonMatrix, rowDomId } from './components/ComparisonMatrix';
import { ControlHeader } from './components/ControlHeader';
import { DetailDrawer, type DrawerTab, type Selection } from './components/DetailDrawer';
import { KpiStrip } from './components/KpiStrip';
import { PhaseContext } from './components/PhaseContext';
import { StepChart } from './components/StepChart';
import { SummarySheet } from './components/SummarySheet';
import { useElementSize } from './components/hooks';
import { PHASES, SUMMARY_STAGE, cx, isTouched, type Stage } from './components/theme';
import { simulatorEngine } from './engine';
import type { Arch, Evidence, NodeId, Phase, SizeLimitOverrides } from './types/simulator';

const FLASH_MS = 400;
const NO_FLASH: ReadonlySet<NodeId> = new Set();

const phases = simulatorEngine.getAllPhases();
const nodes = simulatorEngine.getNodes();
const snapshots = PHASES.map((phase) => simulatorEngine.getSnapshot(phase));
const allEvidence = simulatorEngine.getAllEvidence();

export default function App() {
  const [stage, setStage] = useState<Stage>(0);
  const [unlocked, setUnlocked] = useState<Stage>(0);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [blueprintOpen, setBlueprintOpen] = useState(true);
  const [overrides, setOverrides] = useState<SizeLimitOverrides>({});
  const [flashing, setFlashing] = useState<ReadonlySet<NodeId>>(NO_FLASH);
  const [headerRef, headerSize] = useElementSize<HTMLElement>();
  const returnFocus = useRef<HTMLElement | null>(null);

  const isSummary = stage === SUMMARY_STAGE;
  const activePhase: Phase = isSummary ? 3 : stage;
  const unlockedPhase = Math.min(unlocked, 3) as Phase;
  const snapshot = snapshots[activePhase];
  const meta = phases[activePhase];

  const phaseEvidence = useMemo(
    () =>
      meta.evidenceIds
        .map((id) => simulatorEngine.getEvidence(id))
        .filter((item): item is Evidence => item !== undefined),
    [meta],
  );

  useEffect(() => {
    if (flashing.size === 0) return;
    const timer = window.setTimeout(() => setFlashing(NO_FLASH), FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [flashing]);

  // 드로어 위치와 html의 scroll-padding이 같은 값을 쓴다.
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--header-h', `${headerSize.height}px`);
  }, [headerSize.height]);

  const goTo = useCallback(
    (next: Stage) => {
      const advancing = next === stage + 1;
      if (next > unlocked && !advancing) return;

      // Phase 3에 도달하면 요약까지 모든 단계가 열린다.
      setUnlocked((prev) => Math.max(prev, next >= 3 ? SUMMARY_STAGE : next) as Stage);
      setStage(next);

      if (next === SUMMARY_STAGE || stage === SUMMARY_STAGE) {
        setSelection(null);
        window.scrollTo({ top: 0 });
        return;
      }
      if (advancing) {
        const { nodes: states } = snapshots[next as Phase];
        setFlashing(
          new Set(
            nodes
              .filter(({ id }) => isTouched(states[id].simple) || isTouched(states[id].agile))
              .map(({ id }) => id),
          ),
        );
      }
    },
    [stage, unlocked],
  );

  const open = useCallback((nodeId: NodeId, arch: Arch, tab?: DrawerTab) => {
    setSelection((prev) => {
      if (!prev) returnFocus.current = document.activeElement as HTMLElement | null;
      return { nodeId, arch, tab: tab ?? prev?.tab ?? 'changes' };
    });
  }, []);

  const close = useCallback(() => {
    setSelection(null);
    returnFocus.current?.focus({ preventScroll: true });
    returnFocus.current = null;
  }, []);

  const jumpToRow = useCallback((nodeId: NodeId) => {
    const row = document.getElementById(rowDomId(nodeId));
    if (!row) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    row.querySelector('button')?.focus({ preventScroll: true });
    setFlashing(new Set([nodeId]));
  }, []);

  return (
    <div>
      <ControlHeader
        ref={headerRef}
        phases={phases}
        stage={stage}
        unlocked={unlocked}
        onSelect={goTo}
        onAdvance={() => goTo(isSummary ? 0 : ((stage + 1) as Stage))}
        onUnlockAll={() => setUnlocked(SUMMARY_STAGE)}
      />

      {isSummary ? (
        <SummarySheet snapshots={snapshots} phases={phases} nodes={nodes} evidence={allEvidence} />
      ) : (
        <div className={cx('transition-[padding] duration-200', selection && 'xl:pr-[480px]')}>
          <main className="mx-auto max-w-[1360px] px-4 pb-16 sm:px-6">
            <PhaseContext
              meta={meta}
              evidence={phaseEvidence}
              onUnlockAll={unlocked < SUMMARY_STAGE ? () => setUnlocked(SUMMARY_STAGE) : undefined}
            />
            <div className="space-y-4">
              <BlueprintStrip
                snapshot={snapshot}
                nodes={nodes}
                open={blueprintOpen}
                onToggle={() => setBlueprintOpen((value) => !value)}
                onOpenNode={open}
              />
              <KpiStrip snapshot={snapshot} nodes={nodes} onJump={jumpToRow} />
              <ComparisonMatrix
                snapshots={snapshots}
                nodes={nodes}
                activePhase={activePhase}
                selectedNode={selection?.nodeId ?? null}
                selectedArch={selection?.arch ?? null}
                flashing={flashing}
                onOpen={open}
                onOpenSize={(nodeId, arch) => open(nodeId, arch, 'size')}
              />
              <StepChart
                snapshots={snapshots}
                phases={phases}
                activePhase={activePhase}
                unlockedPhase={unlockedPhase}
                onSelectPhase={goTo}
              />
            </div>
          </main>
        </div>
      )}

      {selection && !isSummary && (
        <DetailDrawer
          engine={simulatorEngine}
          selection={selection}
          node={nodes.find((node) => node.id === selection.nodeId)!}
          snapshot={snapshot}
          phases={phases}
          unlockedPhase={unlockedPhase}
          overrides={overrides}
          onOverridesChange={setOverrides}
          onChange={setSelection}
          onSelectPhase={goTo}
          onClose={close}
        />
      )}
    </div>
  );
}
