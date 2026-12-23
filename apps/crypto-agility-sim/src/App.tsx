import { useMemo, useState } from 'react';
import { ComparePane } from './components/ComparePane';
import { CoverScreen } from './components/CoverScreen';
import { NextBar } from './components/NextBar';
import { ServiceRail } from './components/ServiceRail';
import { SummarySheet } from './components/SummarySheet';
import { ConclusionStrip, TopBar } from './components/TopBar';
import { DEFAULT_NODE, PHASES, SUMMARY_STAGE, type Stage } from './components/theme';
import { simulatorEngine } from './engine';
import type { Evidence, NodeId } from './types/simulator';

const phases = simulatorEngine.getAllPhases();
const nodes = simulatorEngine.getNodes();
const snapshots = PHASES.map((phase) => simulatorEngine.getSnapshot(phase));
const allEvidence = simulatorEngine.getAllEvidence();

export default function App() {
  const [screen, setScreen] = useState<Stage | 'cover'>('cover');
  const [visited, setVisited] = useState<ReadonlySet<Stage>>(new Set());
  /** 사용자가 직접 고른 서비스. 고르기 전에는 단계마다 차이가 가장 잘 보이는 서비스를 연다. */
  const [picked, setPicked] = useState<NodeId | null>(null);

  const meta = screen === 'cover' || screen === SUMMARY_STAGE ? undefined : phases[screen];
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
    // 준비에서 첫 전환으로 넘어갈 때는 쿠키가 넘치는 인증·서명부터 보여준다.
    if (screen === 0 && next === 1) setPicked(null);
    setVisited((prev) => new Set(prev).add(next));
    setScreen(next);
  };
  /** 이야기를 따라 넘어갈 때는 새 상황 제목이 보이도록 맨 위에서 시작한다. */
  const openFromTop = (next: Stage) => {
    window.scrollTo({ top: 0 });
    goTo(next);
  };

  if (screen === 'cover') {
    return (
      <CoverScreen onStart={() => openFromTop(0)} onSummary={() => openFromTop(SUMMARY_STAGE)} />
    );
  }

  const nodeId = picked ?? DEFAULT_NODE[meta?.phase ?? 0];
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        stage={screen}
        visited={visited}
        // 비교 화면끼리는 보던 위치를 유지하고, 요약을 드나들 때만 맨 위에서 시작한다.
        onSelect={(next) =>
          (next === SUMMARY_STAGE) === (screen === SUMMARY_STAGE) ? goTo(next) : openFromTop(next)
        }
        onHome={() => {
          window.scrollTo({ top: 0 });
          setScreen('cover');
        }}
        evidence={evidence}
        note={meta?.referenceNote}
      />
      {meta ? (
        <>
          <ConclusionStrip meta={meta} snapshot={snapshots[meta.phase]} />
          <main className="mx-auto grid w-full max-w-[1480px] flex-1 grid-cols-1 content-start gap-4 px-4 py-4 short:py-3 sm:px-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:content-stretch">
            <ServiceRail
              snapshot={snapshots[meta.phase]}
              selected={nodeId}
              onSelect={setPicked}
            />
            <ComparePane
              key={`${meta.phase}-${nodeId}`}
              snapshot={snapshots[meta.phase]}
              nodeId={nodeId}
            />
          </main>
          <NextBar phase={meta.phase} onGo={openFromTop} />
        </>
      ) : (
        <SummarySheet snapshots={snapshots} phases={phases} nodes={nodes} evidence={allEvidence} />
      )}
    </div>
  );
}
