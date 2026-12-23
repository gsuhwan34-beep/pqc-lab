import { describe, expect, it } from 'vitest';
import type { NodeId, Phase, SizeLimitKey } from '../types/simulator';
import { cargoPairs, type ArchOverrides, type CargoPair } from './cargo';

const PHASES: Phase[] = [0, 1, 2, 3];
const NODES: NodeId[] = ['auth', 'api', 'storage', 'gateway', 'client', 'hsm'];

function pairFor(phase: Phase, node: NodeId, key: SizeLimitKey, overrides?: ArchOverrides): CargoPair {
  return cargoPairs(phase, node, overrides).find((pair) => pair.simple.check.limitKey === key)!;
}

describe('같은 짐, 다른 운반 그림', () => {
  it('서명 자체의 크기는 모든 단계에서 양쪽이 같다', () => {
    const sizes = PHASES.map((phase) => {
      for (const node of NODES) {
        for (const pair of cargoPairs(phase, node)) {
          expect(pair.simple.signatureBytes).toBe(pair.agile.signatureBytes);
        }
      }
      return pairFor(phase, 'auth', 'httpCookieLimit').simple.signatureBytes;
    });
    expect(sizes).toEqual([64, 3_309, 3_309, 16_224]);
  });

  it('NIST 전환의 쿠키: 왼쪽은 통째로 실어 넘치고 오른쪽은 번호표만 보낸다', () => {
    const { simple, agile, sameWay } = pairFor(1, 'auth', 'httpCookieLimit');
    expect([simple.kind, agile.kind, sameWay]).toEqual(['whole', 'ticket', false]);
    expect([simple.check.totalBytes, agile.check.totalBytes]).toEqual([4_674, 43]);
    expect(simple.load).toBeGreaterThan(simple.slot!);
    expect(agile.load).toBeLessThan(agile.slot!);
  });

  it('쿠키는 왼쪽도 고친 뒤로는 양쪽 모두 번호표를, 내부 헤더는 왼쪽만 통째로 보낸다', () => {
    for (const phase of [2, 3] as const) {
      const cookie = pairFor(phase, 'auth', 'httpCookieLimit');
      expect([cookie.simple.kind, cookie.agile.kind, cookie.sameWay]).toEqual(['ticket', 'ticket', true]);
      const header = pairFor(phase, 'api', 'httpHeaderLimit');
      expect([header.simple.kind, header.agile.kind, header.sameWay]).toEqual(['whole', 'ticket', false]);
    }
  });

  it('쿠키·헤더의 한도 칸은 좌우 폭이 같고, 어떤 그림도 폭을 벗어나지 않는다', () => {
    const tight = { httpCookieLimit: 64, httpHeaderLimit: 64, networkMtu: 576, dbSignatureColumn: 64 };
    const loose = { httpCookieLimit: 8_192, httpHeaderLimit: 32_768, networkMtu: 9_000, dbSignatureColumn: 65_535 };
    for (const overrides of [
      { simple: {}, agile: {} },
      { simple: tight, agile: tight },
      { simple: loose, agile: loose },
      { simple: loose, agile: tight },
    ]) {
      for (const phase of PHASES) {
        for (const pair of NODES.flatMap((node) => cargoPairs(phase, node, overrides))) {
          for (const { load, slot } of [pair.simple, pair.agile]) {
            expect(load).toBeLessThanOrEqual(1);
            if (slot !== null) expect(slot).toBeLessThanOrEqual(1);
          }
          if (pair.simple.check.limitBytes === pair.agile.check.limitBytes && pair.agile.slot !== null) {
            expect(pair.simple.slot).toBe(pair.agile.slot);
          }
        }
      }
    }
  });

  it('DB는 왼쪽만 끝이 있고, 오른쪽은 한도를 직접 낮춰 넘칠 때만 끝이 생긴다', () => {
    const pair = pairFor(1, 'storage', 'dbSignatureColumn');
    expect(pair.simple.load).toBeGreaterThan(pair.simple.slot!);
    expect(pair.agile.slot).toBeNull();
    const lowered = pairFor(1, 'storage', 'dbSignatureColumn', {
      simple: {},
      agile: { dbSignatureColumn: 1_000 },
    });
    expect(lowered.agile.load).toBeGreaterThan(lowered.agile.slot!);
  });

  it('TLS 첫 통신은 양쪽 그림이 완전히 같다', () => {
    for (const phase of PHASES) {
      const { simple, agile, sameWay } = pairFor(phase, 'gateway', 'networkMtu');
      expect(sameWay).toBe(true);
      expect([simple.load, simple.slot, simple.check.totalBytes]).toEqual([
        agile.load, agile.slot, agile.check.totalBytes,
      ]);
    }
  });
});
