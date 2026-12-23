import { useMemo, useState } from 'react';
import { AnalogyStrip } from './components/AnalogyDialog';
import { ComparePane } from './components/ComparePane';
import { CoverScreen } from './components/CoverScreen';
import { NextBar } from './components/NextBar';
import { SceneScreen } from './components/SceneScreen';
import { ServiceRail } from './components/ServiceRail';
import { SummarySheet } from './components/SummarySheet';
import { TopBar } from './components/TopBar';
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
  /** 비교 대신 그 단계의 장면을 보여주는 중인지. 처음 들어갈 때와 ‘장면 다시 보기’에서만 켠다. */
  const [scene, setScene] = useState(false);
  /** 사용자가 이 단계에서 직접 고른 서비스. 없으면 단계별 기본 서비스를 연다. */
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

  const show = (next: Stage | 'cover', withScene = false) => {
    // 비교 화면끼리 오갈 때만 보던 위치를 유지한다. 표지·장면·요약은 맨 위에서 시작한다.
    const comparing = (target: Stage | 'cover', asScene: boolean) =>
      target !== 'cover' && target !== SUMMARY_STAGE && !asScene;
    if (!comparing(screen, scene) || !comparing(next, withScene)) window.scrollTo({ top: 0 });
    setScene(withScene);
    setScreen(next);
  };
  /** 처음 가는 단계는 장면부터, 이미 본 단계는 바로 비교로 연다. */
  const goTo = (next: Stage) => {
    show(next, next !== SUMMARY_STAGE && !visited.has(next));
    setVisited((prev) => new Set(prev).add(next));
  };
  /** 버튼으로 차례차례 넘어갈 때는 그 단계의 차이가 가장 잘 보이는 서비스부터 다시 연다. */
  const followStory = (next: Stage) => {
    setPicked(null);
    window.scrollTo({ top: 0 });
    goTo(next);
  };
  /** 표지에서 시작하면 이야기를 처음부터 다시 들려준다. */
  const startStory = () => {
    setPicked(null);
    setVisited(new Set<Stage>([0]));
    show(0, true);
  };

  if (screen === 'cover') {
    return <CoverScreen onStart={startStory} onSummary={() => goTo(SUMMARY_STAGE)} />;
  }

  const nodeId = picked ?? DEFAULT_NODE[meta?.phase ?? 0];
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        stage={screen}
        visited={visited}
        onSelect={goTo}
        onHome={() => show('cover')}
        evidence={evidence}
        note={meta?.referenceNote}
      />
      {meta && scene ? (
        <SceneScreen
          key={meta.phase}
          phase={meta.phase}
          onEnter={() => show(meta.phase)}
        />
      ) : meta ? (
        <>
          <main className="mx-auto grid w-full max-w-[1480px] flex-1 grid-cols-1 content-start gap-4 px-4 py-4 short:py-3 sm:px-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:content-stretch">
            <ServiceRail
              snapshot={snapshots[meta.phase]}
              selected={nodeId}
              onSelect={setPicked}
              onReplay={() => show(meta.phase, true)}
            />
            {/* 비교 칸은 띠가 있든 없든 남은 높이를 모두 채운다. */}
            <div className="flex min-w-0 flex-col gap-3 short:gap-2.5 [&>section]:flex-1">
              {/* ‘뭘 대비했다는 거지?’가 궁금해지는 ①에서만 비유를 권한다. */}
              {meta.phase === 0 && <AnalogyStrip />}
              <ComparePane
                key={`${meta.phase}-${nodeId}`}
                snapshot={snapshots[meta.phase]}
                nodeId={nodeId}
              />
            </div>
          </main>
          <NextBar phase={meta.phase} onGo={followStory} />
        </>
      ) : (
        <SummarySheet snapshots={snapshots} phases={phases} nodes={nodes} evidence={allEvidence} />
      )}
    </div>
  );
}
