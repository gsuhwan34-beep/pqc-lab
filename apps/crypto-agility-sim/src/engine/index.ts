import type {
  Arch, CodeDiff, NodeId, NodeMeta, NodeState, Phase, PhaseMeta, PhaseSnapshot,
  PhaseTotals, SimulatorEngine,
} from '../types/simulator';
import { blueprint, nodes, nodeStates, phases } from './data';
import { makeDiff } from './diffs';
import { getAllEvidence, getEvidence } from './evidence';
import { evaluateCustomSizeChecks } from './sizeChecks';

export { getAllEvidence, getEvidence, evaluateCustomSizeChecks };

function emptyCounts(): PhaseTotals['byKind'] {
  return { code: 0, config: 0, schema: 0, firmware: 0, deploy: 0, upfront: 0 };
}

function summarize(
  phase: Phase, arch: Arch, states: Record<NodeId, NodeState>, previous?: PhaseTotals,
): PhaseTotals {
  const rows = Object.values(states);
  const delta = rows.reduce((count, row) => count + row.changes.length, 0);
  const byKind = emptyCounts();
  const cumulativeByKind = previous ? { ...previous.cumulativeByKind } : emptyCounts();
  for (const row of rows) {
    for (const { kind } of row.changes) {
      byKind[kind]++;
      cumulativeByKind[kind]++;
    }
  }
  return {
    phase, arch, delta, cumulative: (previous?.cumulative ?? 0) + delta,
    byKind, cumulativeByKind, upfront: byKind.upfront,
    blockedNodes: rows.filter(row => row.status === 'blocked').length,
  };
}

function buildSnapshot(meta: PhaseMeta, previous?: PhaseSnapshot): PhaseSnapshot {
  const { phase } = meta;
  const simple = nodeStates(phase, 'simple');
  const agile = nodeStates(phase, 'agile');
  const pair = (id: NodeId) => ({ simple: simple[id], agile: agile[id] });
  return {
    phase, meta,
    nodes: {
      client: pair('client'), gateway: pair('gateway'), auth: pair('auth'),
      api: pair('api'), storage: pair('storage'), hsm: pair('hsm'),
    },
    totals: {
      simple: summarize(phase, 'simple', simple, previous?.totals.simple),
      agile: summarize(phase, 'agile', agile, previous?.totals.agile),
    },
    blueprints: {
      simple: blueprint(phase, 'simple', simple),
      agile: blueprint(phase, 'agile', agile),
    },
  };
}

// Compile the small scenario once. Mutable UI values never escape back into
// these templates, so revisiting a phase is independent of navigation order.
const snapshots: PhaseSnapshot[] = [];
const diffs = new Map<string, CodeDiff>();
for (const meta of phases) {
  const snapshot = buildSnapshot(meta, snapshots.at(-1));
  snapshots.push(snapshot);
  for (const pair of Object.values(snapshot.nodes)) {
    for (const state of [pair.simple, pair.agile]) {
      if (state.diffId) diffs.set(state.diffId, makeDiff(state.diffId, state));
    }
  }
}

export function getAllPhases(): PhaseMeta[] {
  return structuredClone(phases);
}

export function getPhaseMeta(phase: Phase): PhaseMeta {
  return structuredClone(phases[phase]);
}

export function getNodes(): NodeMeta[] {
  return structuredClone(nodes);
}

export function getSnapshot(phase: Phase): PhaseSnapshot {
  return structuredClone(snapshots[phase]);
}

export function getTotals(): PhaseTotals[] {
  return structuredClone(snapshots.flatMap(({ totals }) => [totals.simple, totals.agile]));
}

export function getDiff(id: string): CodeDiff | undefined {
  const diff = diffs.get(id);
  return diff && { ...diff };
}

export const simulatorEngine: SimulatorEngine = {
  getAllPhases, getPhaseMeta, getNodes, getSnapshot, getTotals,
  getDiff, getEvidence, getAllEvidence, evaluateCustomSizeChecks,
};
