import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArchitectureStage } from './components/ArchitectureStage';
import { CodeDiffPanel } from './components/CodeDiffPanel';
import { ControlHeader } from './components/ControlHeader';
import { PhaseContext } from './components/PhaseContext';
import { ResponseComparisonStrip } from './components/ResponseComparisonStrip';
import { SizeLimitPanel } from './components/SizeLimitPanel';
import { SummarySheet } from './components/SummarySheet';
import { useElementSize } from './components/hooks';
import { PHASES, SUMMARY_STAGE, type Selection, type Stage } from './components/theme';
import { SectionHeading } from './components/ui';
import { simulatorEngine } from './engine';
import type { Evidence, Phase } from './types/simulator';

const phases = simulatorEngine.getAllPhases();
const nodes = simulatorEngine.getNodes();
const snapshots = PHASES.map((phase) => simulatorEngine.getSnapshot(phase));
const allEvidence = simulatorEngine.getAllEvidence();

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

export default function App() {
  const [stage, setStage] = useState<Stage>(0);
  const [unlocked, setUnlocked] = useState<Stage>(0);
  const [selection, setSelection] = useState<Selection>({ nodeId: 'auth', arch: 'simple' });
  const [headerRef, headerSize] = useElementSize<HTMLElement>();
  const labRef = useRef<HTMLElement>(null);

  const isSummary = stage === SUMMARY_STAGE;
  const activePhase: Phase = isSummary ? 3 : stage;
  const snapshot = snapshots[activePhase];
  const meta = phases[activePhase];

  const { diffId } = snapshot.nodes[selection.nodeId][selection.arch];
  const diff = useMemo(() => (diffId ? simulatorEngine.getDiff(diffId) : undefined), [diffId]);
  const phaseEvidence = useMemo(
    () =>
      meta.evidenceIds
        .map((id) => simulatorEngine.getEvidence(id))
        .filter((item): item is Evidence => item !== undefined),
    [meta],
  );

  // 고정 헤더 높이만큼 스크롤 위치를 보정한다.
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--header-h', `${headerSize.height}px`);
  }, [headerSize.height]);

  const goTo = useCallback(
    (next: Stage) => {
      if (next > unlocked && next !== stage + 1) return;
      // Phase 3에 도달하면 요약까지 모든 단계가 열린다.
      setUnlocked((prev) => Math.max(prev, next >= 3 ? SUMMARY_STAGE : next) as Stage);
      setStage(next);
      if (next === SUMMARY_STAGE || isSummary) window.scrollTo({ top: 0 });
    },
    [stage, unlocked, isSummary],
  );

  /** 다음 단계로 넘어가면 달라진 구조도가 먼저 보이도록 위로 올린다. */
  const advance = () => {
    goTo(isSummary ? 0 : ((stage + 1) as Stage));
    window.scrollTo({ top: 0, behavior: isSummary || stage === 3 ? 'auto' : scrollBehavior() });
  };

  /** 구조도에서 고르면 선택만 바꾸고, 코드 패널이 화면 밖일 때만 그 위치로 내려간다. */
  const inspect = (next: Selection) => {
    setSelection(next);
    const lab = labRef.current;
    if (lab && lab.getBoundingClientRect().top > window.innerHeight * 0.55) {
      lab.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
    }
  };

  return (
    <>
      <ControlHeader
        ref={headerRef}
        phases={phases}
        stage={stage}
        unlocked={unlocked}
        onSelect={goTo}
        onAdvance={advance}
        onUnlockAll={() => setUnlocked(SUMMARY_STAGE)}
      />

      {isSummary ? (
        <SummarySheet snapshots={snapshots} phases={phases} nodes={nodes} evidence={allEvidence} />
      ) : (
        <main className="mx-auto max-w-[1400px] px-4 pb-20 sm:px-6">
          <PhaseContext meta={meta} evidence={phaseEvidence} />
          <div className="space-y-9">
            <ArchitectureStage
              snapshot={snapshot}
              previous={activePhase > 0 ? snapshots[activePhase - 1] : undefined}
              nodes={nodes}
              selection={selection}
              onSelect={inspect}
            />
            <ResponseComparisonStrip snapshot={snapshot} nodes={nodes} onSelect={inspect} />
            <section ref={labRef} aria-label="직접 확인">
              <SectionHeading
                title="직접 확인"
                hint="같은 단계를 코드와 바이트 크기로 검증합니다."
              />
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <CodeDiffPanel
                  snapshot={snapshot}
                  nodes={nodes}
                  selection={selection}
                  onSelect={setSelection}
                  diff={diff}
                />
                <SizeLimitPanel
                  engine={simulatorEngine}
                  phase={activePhase}
                  arch={selection.arch}
                  onArchChange={(arch) => setSelection((prev) => ({ ...prev, arch }))}
                />
              </div>
            </section>
          </div>
        </main>
      )}
    </>
  );
}
