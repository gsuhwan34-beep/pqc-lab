import type {
  Arch, ArchPhaseSummary, CodeDiff, NodeId, NodeImpact, NodeMeta, NodeState,
  Phase, PhaseMeta, PhaseSnapshot, SimulatorEngine, SizeCheck,
} from '../types/simulator';
import { blueprint, nodes, nodeStates, phases, responses } from './data';
import { makeDiff } from './diffs';
import { getAllEvidence, getEvidence } from './evidence';
import { evaluateCustomSizeChecks } from './sizeChecks';

export { getAllEvidence, getEvidence, evaluateCustomSizeChecks };

function summarize(
  phase: Phase, arch: Arch, states: Record<NodeId, NodeState>, checks: SizeCheck[],
): ArchPhaseSummary {
  const affected = (...impacts: NodeImpact[]) => nodes
    .map(node => node.id)
    .filter(id => impacts.includes(states[id].impact));

  return {
    phase, arch,
    // The initial adapters and schema are real service changes, visible in phase 0.
    codeTouchNodes: affected('upfront_design', 'code_redeploy', 'schema_break'),
    policyTouchNodes: affected('policy_only'),
    sharedConstraintNodes: affected('shared_infra'),
    // Multiple nodes can encounter the same limit. Each boundary is tested once.
    sizeExceededCount: checks.filter(check => check.result === 'exceeded').length,
    ...responses[arch][phase],
  };
}

function buildSnapshot(meta: PhaseMeta): PhaseSnapshot {
  const { phase } = meta;
  const sizeChecks = {
    simple: evaluateCustomSizeChecks({}, phase, 'simple'),
    agile: evaluateCustomSizeChecks({}, phase, 'agile'),
  };
  const simple = nodeStates(phase, 'simple', sizeChecks.simple);
  const agile = nodeStates(phase, 'agile', sizeChecks.agile);
  const pair = (id: NodeId) => ({ simple: simple[id], agile: agile[id] });
  return {
    phase, meta, sizeChecks,
    nodes: {
      client: pair('client'), gateway: pair('gateway'), auth: pair('auth'),
      api: pair('api'), storage: pair('storage'), hsm: pair('hsm'),
    },
    summaries: {
      simple: summarize(phase, 'simple', simple, sizeChecks.simple),
      agile: summarize(phase, 'agile', agile, sizeChecks.agile),
    },
    blueprints: {
      simple: blueprint(phase, 'simple', simple),
      agile: blueprint(phase, 'agile', agile),
    },
  };
}

// No dependence on navigation order or on the user's what-if limits.
const snapshots = phases.map(buildSnapshot);
const diffs = new Map<string, CodeDiff>();
for (const snapshot of snapshots) {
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

export function getDiff(id: string): CodeDiff | undefined {
  const diff = diffs.get(id);
  return diff && { ...diff };
}

export const simulatorEngine: SimulatorEngine = {
  getAllPhases, getPhaseMeta, getNodes, getSnapshot,
  getDiff, getEvidence, getAllEvidence, evaluateCustomSizeChecks,
};
