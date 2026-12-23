import { useMemo, useState } from 'react';
import { ComparePane } from './components/ComparePane';
import { ServiceRail } from './components/ServiceRail';
import { SummarySheet } from './components/SummarySheet';
import { ConclusionStrip, TopBar } from './components/TopBar';
import { PHASES, SUMMARY_STAGE, type Stage } from './components/theme';
import { simulatorEngine } from './engine';
import type { Evidence, NodeId } from './types/simulator';

const phases = simulatorEngine.getAllPhases();
const nodes = simulatorEngine.getNodes();
const snapshots = PHASES.map((phase) => simulatorEngine.getSnapshot(phase));
const allEvidence = simulatorEngine.getAllEvidence();

export default function App() {
  // 두 방식의 차이가 바로 보이는 첫 전환에서 시작한다. 준비 비용은 탭으로 언제든 볼 수 있다.
  const [stage, setStage] = useState<Stage>(1);
  const [nodeId, setNodeId] = useState<NodeId>('api');

  const meta = stage === SUMMARY_STAGE ? undefined : phases[stage];
  const evidence = useMemo(
    () =>
      meta
        ? meta.evidenceIds
            .map((id) => simulatorEngine.getEvidence(id))
            .filter((item): item is Evidence => item !== undefined)
        : allEvidence,
    [meta],
  );

  const goTo = (next: Stage) => {
    // 비교 화면끼리는 보던 위치를 유지하고, 요약을 드나들 때만 맨 위에서 시작한다.
    if ((next === SUMMARY_STAGE) !== (stage === SUMMARY_STAGE)) window.scrollTo({ top: 0 });
    setStage(next);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar stage={stage} onSelect={goTo} evidence={evidence} note={meta?.referenceNote} />
      {meta ? (
        <>
          <ConclusionStrip meta={meta} snapshot={snapshots[meta.phase]} />
          <main className="mx-auto grid w-full max-w-[1480px] flex-1 grid-cols-1 content-start gap-4 px-4 py-4 short:py-3 sm:px-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:content-stretch">
            <ServiceRail
              snapshot={snapshots[meta.phase]}
              selected={nodeId}
              onSelect={setNodeId}
            />
            <ComparePane snapshot={snapshots[meta.phase]} nodeId={nodeId} />
          </main>
        </>
      ) : (
        <SummarySheet snapshots={snapshots} phases={phases} nodes={nodes} evidence={allEvidence} />
      )}
    </div>
  );
}
