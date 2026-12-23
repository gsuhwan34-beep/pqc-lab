import { describe, expect, it } from 'vitest';
import type {
  Arch, ChangeKind, NodeId, Phase, SizeLimitKey, SizeLimitOverrides,
} from '../../types/simulator';
import {
  evaluateCustomSizeChecks, getAllEvidence, getAllPhases, getDiff, getEvidence,
  getNodes, getPhaseMeta, getSnapshot, getTotals, simulatorEngine,
} from '../index';
import { classifySize } from '../sizeChecks';

const phases = [0, 1, 2, 3] as const;
const architectures = ['simple', 'agile'] as const;
const nodeIds = ['client', 'gateway', 'auth', 'api', 'storage', 'hsm'] as const;
const kinds: ChangeKind[] = ['code', 'config', 'schema', 'firmware', 'deploy', 'upfront'];
const limitKeys: SizeLimitKey[] = ['dbSignatureColumn', 'httpCookieLimit', 'httpHeaderLimit', 'networkMtu'];
const pillars = ['abstraction', 'variableSizing', 'dualVersioning', 'cbomVisibility'];
const scenarios = phases.flatMap(phase => architectures.map(arch => ({ phase, arch })));
const allStates = scenarios.flatMap(({ phase, arch }) => {
  const { nodes } = getSnapshot(phase);
  return nodeIds.map(node => nodes[node][arch]);
});

function measure(
  key: SizeLimitKey, phase: Phase = 1, arch: Arch = 'simple', overrides: SizeLimitOverrides = {},
) {
  const checks = evaluateCustomSizeChecks(overrides, phase, arch);
  const match = checks.find(check => check.limitKey === key);
  if (!match) throw new Error(`Missing size check for ${key}`);
  return match;
}

describe('public simulator contract', () => {
  it('exports each named function through the same engine object', () => {
    expect(simulatorEngine).toEqual({
      getAllPhases, getPhaseMeta, getNodes, getSnapshot, getTotals, getDiff,
      getEvidence, getAllEvidence, evaluateCustomSizeChecks,
    });
  });

  it('preserves the Korean timeline, actions and assumption boundary', () => {
    const timeline = getAllPhases();
    expect(timeline.map(meta => meta.phase)).toEqual(phases);
    expect(timeline.map(meta => meta.title)).toEqual([
      '현재 상태', 'NIST PQC 전환', 'KpqC 병행 지원', '긴급 알고리즘 교체',
    ]);
    expect(timeline.map(meta => meta.actionLabel)).toEqual([
      'NIST PQC 적용', 'KpqC 병행 추가', '긴급 교체 적용', '최종 요약 보기',
    ]);
    expect(timeline.map(meta => meta.isAssumption)).toEqual([false, false, false, true]);
    expect(getPhaseMeta(3)).toMatchObject({
      assumptionBadge: '가정 시나리오',
      referenceNote: '2022년 고전 컴퓨터로 해독된 NIST PQC 후보 SIKE 사례 참고 (가정 시나리오)',
    });
    for (const phase of phases) {
      expect(getPhaseMeta(phase)).toEqual(timeline[phase]);
      expect(getSnapshot(phase).meta).toEqual(timeline[phase]);
    }
  });

  it('keeps the six service names and roles in display order', () => {
    const nodes = getNodes();
    expect(nodes.map(node => node.id)).toEqual(nodeIds);
    expect(nodes.map(node => [node.name, node.role])).toEqual([
      ['모바일·웹 클라이언트', 'TLS 연결 · 토큰 보관 · 클라이언트 검증'],
      ['API 게이트웨이', 'TLS 1.3 종단 · 헤더/페이로드 정책'],
      ['인증·서명 서버', 'JWT 발급 · 전자서명 생성/검증'],
      ['결제·비즈니스 API', '서비스 간 서명 검증 · 내부 암호화'],
      ['DB·문서 스토리지', '서명/인증서/키 메타데이터 영구 저장'],
      ['HSM·키 관리 (KMS)', '루트 키 보관 · 하드웨어 서명 연산'],
    ]);
  });

  it.each(scenarios)('builds six complete $arch states and a blueprint in phase $phase', ({ arch, phase }) => {
    const snapshot = getSnapshot(phase);
    expect(snapshot.phase).toBe(phase);
    expect(Object.keys(snapshot.nodes)).toEqual(nodeIds);
    for (const nodeId of nodeIds) {
      const pair = snapshot.nodes[nodeId];
      expect(Object.keys(pair)).toEqual(architectures);
      const state = pair[arch];
      expect(state).toMatchObject({ phase, arch, nodeId });
      expect(state.algorithms.length).toBeGreaterThan(0);
      expect(state.statusLabel.trim()).not.toBe('');
      expect(state.snippetPreview).toMatch(/^[^\r\n]+$/);
      expect(state.hasSizeExceeded).toBe(state.sizeChecks.some(check => check.result === 'exceeded'));
      expect(state.status === 'blocked').toBe(state.hasSizeExceeded || state.constraints.length > 0);
      expect(state.constraints.every(item => item.label && item.detail)).toBe(true);
    }
    const bp = snapshot.blueprints[arch];
    const agile = arch === 'agile';
    expect(bp).toMatchObject({
      arch, phase, hasCentralLayer: agile,
      label: agile ? '암호 계층 분리 (Crypto-Agility)' : '단순 알고리즘 교체',
    });
    expect(bp.pillars.map(p => p.id)).toEqual(pillars);
    expect(bp.pillars.every(p => p.active === agile && p.detail.length > 0)).toBe(true);
    expect(Boolean(bp.centralLayerPolicy)).toBe(agile);
    expect(bp.affectedServiceCount).toBe(getNodes().filter(node =>
      node.layer !== 'infra' && snapshot.nodes[node.id][arch].changes.length > 0
    ).length);
  });

  it('protects subsequent reads from caller mutations and navigation order', () => {
    const first = getSnapshot(1);
    const edited = getSnapshot(1);
    edited.nodes.auth.simple.changes[0].label = 'mutated';
    edited.nodes.gateway.agile.sizeChecks[0].limitBytes = 0;
    edited.nodes.storage.simple.algorithms.length = 0;
    edited.blueprints.agile.pillars[0].label = '';
    edited.meta.evidenceIds.length = 0;
    edited.totals.simple.cumulativeByKind.code = -1;
    getAllPhases()[1].evidenceIds.splice(0);
    getNodes()[0].name = '';
    const totals = getTotals();
    const original = getTotals();
    totals[0].byKind.code = 999;
    getSnapshot(3);
    getSnapshot(0);
    expect(getSnapshot(1)).toEqual(first);
    expect(getNodes()[0].name).toBe('모바일·웹 클라이언트');
    expect(getAllPhases()[1]).toEqual(first.meta);
    expect(getTotals()).toEqual(original);
  });
});

describe('change accounting', () => {
  it('has one chronological total per phase and architecture', () => {
    expect(getTotals().map(({ phase, arch }) => ({ phase, arch }))).toEqual(scenarios);
  });

  it.each(architectures)('reconciles every delta, running total, category and blocked count for %s', arch => {
    const history = getTotals().filter(total => total.arch === arch);
    let cumulative = 0;
    const allKinds: ChangeKind[] = [];
    for (const phase of phases) {
      const snapshot = getSnapshot(phase);
      const rows = Object.values(snapshot.nodes).map(pair => pair[arch]);
      const changes = rows.flatMap(row => row.changes);
      const total = snapshot.totals[arch];
      cumulative += changes.length;
      allKinds.push(...changes.map(change => change.kind));
      expect(total).toEqual(history[phase]);
      expect(total.delta).toBe(changes.length);
      expect(total.cumulative).toBe(cumulative);
      expect(total.blockedNodes).toBe(rows.filter(row => row.status === 'blocked').length);
      expect(total.upfront).toBe(changes.filter(change => change.kind === 'upfront').length);
      expect(Object.keys(total.byKind).sort()).toEqual([...kinds].sort());
      for (const kind of kinds) {
        expect(total.byKind[kind]).toBe(changes.filter(change => change.kind === kind).length);
        expect(total.cumulativeByKind[kind]).toBe(allKinds.filter(value => value === kind).length);
      }
      expect(Object.values(total.byKind).reduce((a, b) => a + b, 0)).toBe(total.delta);
      expect(Object.values(total.cumulativeByKind).reduce((a, b) => a + b, 0)).toBe(total.cumulative);
    }
  });

  it('gives every task a distinct, reproducible ID and a reason', () => {
    const changes = allStates.flatMap(state => state.changes);
    const ids = changes.map(change => change.id);
    expect(new Set(ids).size).toBe(changes.length);
    expect(changes.every(change => change.id && change.label.trim() && change.reason.trim())).toBe(true);
    expect(changes.every(change => !change.pillar || pillars.includes(change.pillar))).toBe(true);
    for (const state of allStates) {
      expect(getSnapshot(state.phase).nodes[state.nodeId][state.arch].changes).toEqual(state.changes);
    }
  });

  it('exposes the initial investment, all four pillars, and the subsequent crossover', () => {
    const baseline = getSnapshot(0);
    const baselineRows = Object.values(baseline.nodes);
    const investment = baselineRows.flatMap(row => row.agile.changes);
    expect(baselineRows.every(row => row.simple.status === 'unchanged' && !row.simple.changes.length)).toBe(true);
    expect(baseline.totals.simple.cumulative).toBe(0);
    expect(baseline.totals.agile.cumulative).toBeGreaterThan(baseline.totals.simple.cumulative);
    expect(investment.every(change => change.kind === 'upfront')).toBe(true);
    expect(new Set(investment.map(change => change.pillar))).toEqual(new Set(pillars));
    expect(investment.map(change => change.label).join(' ')).toMatch(/CBOM/);
    const first = getSnapshot(1).totals;
    expect(first.agile.cumulative).toBeGreaterThanOrEqual(first.simple.cumulative);
    const last = getSnapshot(3).totals;
    expect(last.agile.cumulative).toBeLessThan(last.simple.cumulative);
    expect(last.agile.delta).toBeLessThan(last.simple.delta);
  });

  it.each([1, 2, 3] as const)('charges the same HSM and legacy mobile rollouts on both sides in phase %i', phase => {
    const { nodes } = getSnapshot(phase);
    for (const id of ['client', 'hsm'] as const) {
      const { simple, agile } = nodes[id];
      const shared = simple.constraints.filter(item => item.appliesToBoth);
      expect(shared.length).toBeGreaterThan(0);
      expect(agile.constraints.filter(item => item.appliesToBoth)).toEqual(shared);
      for (const state of [simple, agile]) {
        const updates = state.changes.filter(item => item.kind === 'firmware');
        expect(updates).toHaveLength(1);
        expect(shared.some(item => item.label === updates[0].label)).toBe(true);
      }
    }
  });

  it.each([2, 3] as const)('reopens each hardcoded business service but only central policy on the agile side in phase %i', phase => {
    const { nodes, totals } = getSnapshot(phase);
    const services: NodeId[] = ['client', 'gateway', 'auth', 'api', 'storage'];
    for (const node of services) {
      const work = nodes[node].simple.changes.map(change => change.kind);
      expect(work).toContain('code');
      expect(work).toContain('deploy');
    }
    expect(totals.agile.byKind).toMatchObject({ code: 0, deploy: 0, schema: 0 });
    expect(nodes.auth.agile.status).toBe('config');
    expect(nodes.auth.agile.changes.every(change => change.kind === 'config')).toBe(true);
    expect(nodes.storage.simple.changes.some(change => change.kind === 'schema')).toBe(true);
    expect(nodes.storage.agile.changes).toEqual([]);
  });

  it('keeps domestic signatures, key encapsulation and the emergency exception distinct', () => {
    for (const arch of architectures) {
      const classic = getSnapshot(0).nodes;
      expect(classic.hsm[arch].algorithms).toContain('RSA-2048');
      expect(classic.auth[arch].algorithms).toContain('ECDSA P-256');
      expect(classic.gateway[arch].algorithms).toContain('X25519');
      const domestic = getSnapshot(2).nodes;
      expect(domestic.auth[arch].algorithms).toEqual(expect.arrayContaining(['ML-DSA-65', 'HAETAE', 'AIMer']));
      expect(domestic.api[arch].algorithms).toEqual(expect.arrayContaining(['ML-KEM-768', 'SMAUG-T', 'NTRU+']));
      const emergency = getSnapshot(3).nodes;
      expect(emergency.hsm[arch].algorithms).toContain('SLH-DSA-SHA2-192s');
      expect(emergency.hsm[arch].algorithms).not.toContain('ML-DSA-65');
      expect(emergency.auth[arch].algorithms).toContain('ML-DSA-65 (기록 검증)');
    }
  });
});

describe('byte budgets', () => {
  it.each([
    [84, 'ok'], [85, 'ok'], [86, 'near'], [100, 'near'], [101, 'exceeded'],
  ] as const)('classifies %i bytes out of 100 as %s', (total, expected) => {
    expect(classifySize(total, 100)).toBe(expected);
  });

  it.each(scenarios)('reconciles the four unique $arch measurements with every node in phase $phase', ({ phase, arch }) => {
    const checks = evaluateCustomSizeChecks({}, phase, arch);
    expect(checks.map(check => check.limitKey)).toEqual(limitKeys);
    const { nodes } = getSnapshot(phase);
    const perNode = Object.values(nodes).flatMap(pair => pair[arch].sizeChecks);
    expect(new Set(perNode.map(check => check.id))).toEqual(new Set(checks.map(check => check.id)));
    for (const check of perNode) {
      expect(check).toEqual(checks.find(candidate => candidate.id === check.id));
      expect(check.totalBytes).toBe(check.encodedBytes + check.overheadBytes);
      expect(check.configurable).toBe(true);
      expect(check.minLimit).toBeLessThanOrEqual(check.limitBytes);
      expect(check.maxLimit).toBeGreaterThanOrEqual(check.limitBytes);
      expect(check.limitSource).toBeTruthy();
      expect(check.note).toBeTruthy();
      expect(check.algorithm).not.toMatch(/HAETAE|AIMer|SMAUG-T|NTRU\+/);
    }
  });

  it('matches actual unpadded Base64url output for each modelled signature', () => {
    for (const [phase, rawBytes, expected] of [[0, 64, 86], [1, 3309, 4412], [3, 16224, 21632]] as const) {
      const encoded = btoa('a'.repeat(rawBytes)).replace(/=+$/, '');
      expect(encoded.length).toBe(expected);
      expect(measure('dbSignatureColumn', phase)).toMatchObject({
        rawBytes, encodedBytes: encoded.length, totalBytes: expected, overheadBytes: 0,
      });
      expect(measure('dbSignatureColumn', phase, 'agile')).toMatchObject({
        rawBytes, encodedBytes: rawBytes, totalBytes: rawBytes, result: 'ok',
      });
    }
  });

  it('separates a signature, complete JWT, cookie capacity, and proxy header budget', () => {
    const cookie = measure('httpCookieLimit');
    expect(cookie).toMatchObject({
      algorithm: 'ML-DSA-65', rawBytes: 3309, encodedBytes: 4412, overheadBytes: 262,
      totalBytes: 4674, limitBytes: 4096, result: 'exceeded',
    });
    expect(cookie.encodedBytes).toBe(Math.ceil(3309 * 4 / 3));
    expect(cookie.encodedBytes).toBeGreaterThan(4096);
    expect(cookie.note).toContain('4,412 B');
    expect(measure('httpCookieLimit', 1, 'simple', { httpCookieLimit: 4600 }).note).not.toContain('서명만');
    expect(measure('httpCookieLimit', 1, 'simple', { httpCookieLimit: 6000 }).note).not.toContain('초과');
    expect(cookie.totalBytes).toBe(260 + 2 + 4412);
    expect(measure('httpHeaderLimit')).toMatchObject({
      rawBytes: 3309, encodedBytes: 4412, totalBytes: 4674, limitBytes: 8192, result: 'ok',
    });
    expect(measure('httpCookieLimit', 0)).toMatchObject({
      rawBytes: 64, encodedBytes: 86, totalBytes: 348, result: 'ok',
    });
    expect(measure('dbSignatureColumn')).toMatchObject({
      field: expect.stringContaining('VARCHAR(256)'), limitBytes: 256, result: 'exceeded',
    });
    const { nodes } = getSnapshot(1);
    for (const id of ['auth', 'client', 'storage'] as const) {
      expect(nodes[id].simple.hasSizeExceeded).toBe(true);
      expect(nodes[id].agile.hasSizeExceeded).toBe(false);
    }
    expect(nodes.client.simple.sizeChecks).toEqual([cookie]);
    expect(nodes.auth.simple.sizeChecks).toContainEqual(cookie);
    expect(nodes.storage.agile.sizeChecks[0].field).toContain('BLOB');
    expect(measure('httpCookieLimit', 1, 'agile')).toMatchObject({
      rawBytes: 32, encodedBytes: 43, totalBytes: 43, result: 'ok',
    });
  });

  it.each(architectures)('separates key share bytes from the modelled ClientHello on %s', arch => {
    expect(measure('networkMtu', 0, arch)).toMatchObject({
      algorithm: 'X25519', rawBytes: 32, totalBytes: 376, result: 'ok',
    });
    const hybrid = measure('networkMtu', 1, arch);
    expect(hybrid).toMatchObject({
      algorithm: 'X25519MLKEM768', rawBytes: 32 + 1184, encodedBytes: 1216,
      overheadBytes: 344, totalBytes: 1560, limitBytes: 1500, result: 'exceeded',
    });
    expect(getSnapshot(1).nodes.gateway[arch].sizeChecks).toContainEqual(hybrid);
    expect(getSnapshot(1).nodes.gateway[arch].constraints).toContainEqual(
      expect.objectContaining({ appliesToBoth: true, detail: expect.stringContaining('TCP') }),
    );
    expect(measure('networkMtu', 1, arch, { networkMtu: 1800 }).result).toBe('near');
    expect(measure('networkMtu', 1, arch, { networkMtu: 9000 }).result).toBe('ok');
  });

  it.each(limitKeys)('re-evaluates %s independently without mutating the default snapshot', key => {
    const initial = evaluateCustomSizeChecks({}, 1, 'simple');
    const { totalBytes } = measure(key);
    for (const [limit, result] of [
      [totalBytes - 1, 'exceeded'], [totalBytes, 'near'], [totalBytes + 1, 'near'], [totalBytes * 2, 'ok'],
    ] as const) {
      const overrides = Object.freeze({ [key]: limit });
      const checks = evaluateCustomSizeChecks(overrides, 1, 'simple');
      expect(checks.find(item => item.limitKey === key)).toMatchObject({ result, limitBytes: limit });
      expect(checks.filter(item => item.limitKey !== key)).toEqual(initial.filter(item => item.limitKey !== key));
    }
    expect(evaluateCustomSizeChecks({}, 1, 'simple')).toEqual(initial);
  });

  it('classifies all representable budgets around 85% and 100% using exact integer comparisons', () => {
    for (const { phase, arch } of scenarios) {
      for (const key of limitKeys) {
        const { totalBytes } = measure(key, phase, arch);
        const ok = Math.ceil(totalBytes * 100 / 85);
        for (const [limit, expected] of [
          [ok, 'ok'], [ok - 1, 'near'], [totalBytes, 'near'], [totalBytes - 1, 'exceeded'],
        ] as const) {
          expect(measure(key, phase, arch, { [key]: limit }).result).toBe(expected);
        }
      }
    }
  });

  it('handles zero, ignores invalid byte budgets, and supports simultaneous overrides', () => {
    const overrides = { dbSignatureColumn: 0, httpCookieLimit: 5000, httpHeaderLimit: 4500, networkMtu: 1900 };
    expect(evaluateCustomSizeChecks(overrides, 1, 'simple').map(check => check.result))
      .toEqual(['exceeded', 'near', 'exceeded', 'ok']);
    for (const invalid of [-1, 200.5, NaN, Infinity, -Infinity]) {
      expect(measure('networkMtu', 1, 'agile', { networkMtu: invalid })).toEqual(measure('networkMtu', 1, 'agile'));
    }
  });

  it('keeps Phase 1 fixes in later phases while rechecking the new NIST profile', () => {
    expect(measure('dbSignatureColumn', 2)).toMatchObject({ limitBytes: 8192, totalBytes: 4412, result: 'ok' });
    expect(measure('httpCookieLimit', 2)).toMatchObject({ totalBytes: 43, result: 'ok' });
    expect(measure('httpHeaderLimit', 2)).toMatchObject({ totalBytes: 4674, result: 'ok' });
    expect(measure('httpHeaderLimit', 3)).toMatchObject({ totalBytes: 21894, result: 'exceeded' });
    expect(measure('dbSignatureColumn', 3)).toMatchObject({ totalBytes: 21632, result: 'exceeded' });
    expect(measure('httpHeaderLimit', 3, 'agile')).toMatchObject({ totalBytes: 43, result: 'ok' });
  });
});

describe('drill-down references', () => {
  it('resolves all 48 distinct diff IDs and ties them to the correct node, phase and architecture', () => {
    expect(allStates).toHaveLength(48);
    expect(new Set(allStates.map(state => state.diffId))).toHaveLength(48);
    const languages = new Set<string>();
    for (const state of allStates) {
      const { nodeId, phase, arch, diffId } = state;
      if (!diffId) throw new Error(`Missing diff for ${nodeId}/${arch}/${phase}`);
      const diff = getDiff(diffId);
      if (!diff) throw new Error(`Dangling diff: ${diffId}`);
      expect(diff).toMatchObject({ id: diffId, nodeId, phase, arch });
      expect(diff.filename).toMatch(/\.[a-z]+$/);
      expect(diff.note.trim()).not.toBe('');
      expect(diff.before.trim().split('\n').length).toBeGreaterThan(1);
      expect(diff.after.trim().split('\n').length).toBeGreaterThan(1);
      expect(diff.before === diff.after).toBe(state.changes.length === 0);
      languages.add(diff.language);
      diff.after = 'tampered';
      expect(getDiff(diffId)?.after).not.toBe('tampered');
    }
    expect(languages).toEqual(new Set(['typescript', 'sql', 'nginx', 'yaml']));
  });

  it('shows the domestic and archive rules in the central policy diff', () => {
    const domestic = getDiff(getSnapshot(2).nodes.auth.agile.diffId!)!;
    expect(domestic.after).toContain('alg_id');
    expect(domestic.after).toContain('HAETAE');
    expect(domestic.after).toContain('NTRU+');
    const emergency = getDiff(getSnapshot(3).nodes.auth.agile.diffId!)!;
    expect(emergency.before).toBe(domestic.after);
    expect(emergency.after).toContain('SLH-DSA');
    expect(emergency.after).toContain('archive_only');
    expect(emergency.after).toContain('verify_until');
  });

  it('links every phase to known evidence with no duplicate or unused sources', () => {
    const evidence = getAllEvidence();
    const ids = evidence.map(item => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    const references = getAllPhases().flatMap(phase => phase.evidenceIds);
    expect(new Set(references)).toEqual(new Set(ids));
    for (const phase of getAllPhases()) {
      expect(new Set(phase.evidenceIds).size).toBe(phase.evidenceIds.length);
      expect(phase.evidenceIds.length).toBeGreaterThan(0);
    }
    for (const id of references) {
      const item = getEvidence(id);
      if (!item) throw new Error(`Dangling source: ${id}`);
      expect(item).toEqual(evidence.find(source => source.id === id));
      expect(item.claim.trim()).not.toBe('');
      expect(item.sourceLabel.trim()).not.toBe('');
      if (item.type !== 'assumption') expect(new URL(item.sourceUrl!).protocol).toBe('https:');
      item.claim = 'tampered';
      expect(getEvidence(id)?.claim).not.toBe('tampered');
    }
  });

  it('distinguishes standards, the 2022 case and the hypothetical exercise', () => {
    const labels = getAllEvidence().map(source => source.sourceLabel).join(' ');
    for (const label of ['FIPS 203', 'FIPS 204', 'FIPS 205', 'CSWP 39', 'RFC 6265', 'RFC 8446', 'RFC 10024', 'KpqC', 'Castryck–Decru']) {
      expect(labels).toContain(label);
    }
    expect(getEvidence('fips-204')?.claim).toContain('1,952 B');
    expect(getEvidence('kpqc-selection')?.claim).toContain('2025년 1월');
    expect(getEvidence('sike-2022')?.type).toBe('measured');
    expect(getEvidence('emergency-policy')?.type).toBe('assumption');
    expect(getPhaseMeta(3).evidenceIds).toEqual(expect.arrayContaining(['sike-2022', 'emergency-policy']));
  });

  it('returns undefined for missing references, including object prototype keys', () => {
    for (const key of ['', 'missing', 'constructor', '__proto__']) {
      expect(getDiff(key)).toBeUndefined();
      expect(getEvidence(key)).toBeUndefined();
    }
  });
});
