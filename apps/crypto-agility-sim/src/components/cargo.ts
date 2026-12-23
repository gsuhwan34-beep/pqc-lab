import { simulatorEngine } from '../engine';
import { checksForNode, signatureFor } from '../engine/sizeChecks';
import type { Arch, NodeId, Phase, SizeCheck, SizeLimitOverrides } from '../types/simulator';

/*
 * ‘같은 짐, 다른 운반’ 그림의 계산. 바이트 수와 판정은 모두 엔진에서 가져오고,
 * 여기서는 두 구조를 같은 눈금 위에 올려놓는 일만 한다.
 */

/** whole: 서명을 통째로 실음 · ticket: 번호표만 보냄 · stored: DB에 저장 · packet: TLS 첫 통신 */
export type CargoKind = 'whole' | 'ticket' | 'stored' | 'packet';

export interface Cargo {
  kind: CargoKind;
  check: SizeCheck;
  /** 운반 방식과 상관없이 두 구조가 똑같이 만들어 내는 서명 원본의 크기 */
  signatureBytes: number;
  /** 그림 폭을 1로 볼 때 실제로 담기는 크기 */
  load: number;
  /** 그림 폭을 1로 볼 때 한도의 위치. 늘어나는 칸은 끝이 없으므로 null */
  slot: number | null;
}

export interface CargoPair {
  simple: Cargo;
  agile: Cargo;
  /** 두 구조가 같은 방식으로 나르는가 */
  sameWay: boolean;
}

export type ArchOverrides = Record<Arch, SizeLimitOverrides>;
const NO_OVERRIDES: ArchOverrides = { simple: {}, agile: {} };

/** 한도 칸이 그림에서 차지하는 최대 폭. 나머지는 넘친 만큼을 보여줄 자리다. */
const SLOT_SHARE = 0.74;

function kindOf(check: SizeCheck, phase: Phase): CargoKind {
  if (check.limitKey === 'networkMtu') return 'packet';
  if (check.limitKey === 'dbSignatureColumn') return 'stored';
  return check.algorithm === signatureFor(phase).algorithm ? 'whole' : 'ticket';
}

/** BLOB 칸은 넣는 만큼 늘어난다. 한도를 직접 낮춰서 넘치게 만들었을 때만 끝을 그린다. */
function isOpenEnded(check: SizeCheck, arch: Arch): boolean {
  return (
    arch === 'agile' &&
    check.limitKey === 'dbSignatureColumn' &&
    check.totalBytes <= check.limitBytes
  );
}

export function cargoPairs(
  phase: Phase,
  nodeId: NodeId,
  overrides: ArchOverrides = NO_OVERRIDES,
): CargoPair[] {
  const checksOf = (arch: Arch) =>
    checksForNode(nodeId, simulatorEngine.evaluateCustomSizeChecks(overrides[arch], phase, arch));
  const agileChecks = checksOf('agile');

  return checksOf('simple').map((simple, index) => {
    const agile = agileChecks[index];
    const limitOf = (check: SizeCheck, arch: Arch) =>
      isOpenEnded(check, arch) ? 0 : check.limitBytes / SLOT_SHARE;
    // 두 칸에 같은 눈금을 쓴다. 그래야 짐과 한도를 좌우로 바로 견줄 수 있다.
    const span = Math.max(
      simple.totalBytes,
      agile.totalBytes,
      limitOf(simple, 'simple'),
      limitOf(agile, 'agile'),
    );
    const toCargo = (check: SizeCheck, arch: Arch): Cargo => ({
      kind: kindOf(check, phase),
      check,
      signatureBytes: signatureFor(phase).rawBytes,
      load: check.totalBytes / span,
      slot: isOpenEnded(check, arch) ? null : check.limitBytes / span,
    });
    const pair = { simple: toCargo(simple, 'simple'), agile: toCargo(agile, 'agile') };
    return {
      ...pair,
      sameWay: pair.simple.kind === pair.agile.kind && pair.simple.kind !== 'stored',
    };
  });
}
