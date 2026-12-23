import { describe, expect, it } from 'vitest';
import type {
  Arch, NodeId, NodeImpact, Phase, SizeLimitKey, SizeLimitOverrides,
} from '../../types/simulator';
import {
  evaluateCustomSizeChecks, getAllEvidence, getAllPhases, getDiff, getEvidence,
  getNodes, getPhaseMeta, getSnapshot, simulatorEngine,
} from '../index';
import { classifySize } from '../sizeChecks';

const phases = [0, 1, 2, 3] as const;
const architectures = ['simple', 'agile'] as const;
const nodeIds = ['client', 'gateway', 'auth', 'api', 'storage', 'hsm'] as const;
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
      getAllPhases, getPhaseMeta, getNodes, getSnapshot, getDiff,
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
      referenceNote: expect.stringMatching(/2022년.*SIKE.*가정/),
    });
    for (const phase of phases) {
      expect(getPhaseMeta(phase)).toEqual(timeline[phase]);
      expect(timeline[phase].triggerContext).toMatch(/^[^\r\n]+$/);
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
    expect(Object.keys(snapshot).sort()).toEqual(['blueprints', 'meta', 'nodes', 'phase', 'sizeChecks', 'summaries']);
    expect(Object.keys(snapshot.nodes)).toEqual(nodeIds);
    for (const nodeId of nodeIds) {
      const pair = snapshot.nodes[nodeId];
      expect(Object.keys(pair)).toEqual(architectures);
      const state = pair[arch];
      expect(state).toMatchObject({ phase, arch, nodeId });
      expect(Object.keys(state).sort()).toEqual([
        'actionSummary', 'algorithms', 'arch', 'constraints', 'diffId', 'hasSizeExceeded',
        'impact', 'impactLabel', 'nodeId', 'phase', 'snippetPreview',
      ]);
      expect(state.algorithms.length).toBeGreaterThan(0);
      expect(new Set(state.algorithms).size).toBe(state.algorithms.length);
      expect(state.impactLabel).toMatch(/[가-힣]/);
      expect(state.snippetPreview).toMatch(/^[^\r\n]+$/);
      expect(state.actionSummary).toMatch(/^[^\r\n]+$/);
      expect(state.constraints.every(item => item.id && item.label && item.detail)).toBe(true);
      expect(new Set(state.constraints.map(item => item.id)).size).toBe(state.constraints.length);
    }
    const bp = snapshot.blueprints[arch];
    const agile = arch === 'agile';
    expect(bp).toMatchObject({
      arch, phase, hasCentralLayer: agile,
      label: agile ? '암호 계층 분리 (Crypto-Agility)' : '단순 알고리즘 교체',
      centralLayerChanged: agile && snapshot.nodes.auth[arch].impact !== 'unchanged',
    });
    expect(bp.pillars.map(p => p.id)).toEqual(pillars);
    expect(bp.pillars.every(p => p.active === agile && p.detail.length > 0)).toBe(true);
    expect(Boolean(bp.centralLayerLabel)).toBe(agile);
    expect(Boolean(bp.centralLayerPolicy)).toBe(agile);
  });

  it('protects subsequent reads from caller mutations and navigation order', () => {
    const first = getSnapshot(1);
    const edited = getSnapshot(1);
    edited.nodes.auth.simple.impact = 'unchanged';
    edited.nodes.gateway.agile.constraints.length = 0;
    edited.nodes.storage.simple.algorithms.length = 0;
    edited.blueprints.agile.pillars[0].label = '';
    edited.meta.evidenceIds.length = 0;
    edited.sizeChecks.agile[0].limitBytes = 0;
    edited.summaries.simple.codeTouchNodes.length = 0;
    getAllPhases()[1].evidenceIds.splice(0);
    getPhaseMeta(1).evidenceIds.splice(0);
    getNodes()[0].name = '';
    getSnapshot(3);
    getSnapshot(0);
    expect(getSnapshot(1)).toEqual(first);
    expect(getNodes()[0].name).toBe('모바일·웹 클라이언트');
    expect(getAllPhases()[1]).toEqual(first.meta);
  });
});

describe('architectural impact', () => {
  it.each(scenarios)('derives the $arch phase $phase summary from the six nodes and unique checks', ({ arch, phase }) => {
    const { nodes, summaries, sizeChecks } = getSnapshot(phase);
    const states = nodeIds.map(node => nodes[node][arch]);
    const withImpact = (...impacts: NodeImpact[]) => states
      .filter(state => impacts.includes(state.impact))
      .map(state => state.nodeId);

    expect(summaries[arch]).toEqual({
      phase, arch,
      codeTouchNodes: withImpact('upfront_design', 'code_redeploy', 'schema_break'),
      policyTouchNodes: withImpact('policy_only'),
      sharedConstraintNodes: withImpact('shared_infra'),
      sizeExceededCount: sizeChecks[arch].filter(check => check.result === 'exceeded').length,
      responseProfile: expect.stringMatching(/^[^\r\n]+$/),
      bottleneck: expect.stringMatching(/^[^\r\n]+$/),
    });
  });

  it('represents the initial investment in all four pillars before any swap', () => {
    const { nodes, summaries } = getSnapshot(0);
    expect(Object.values(nodes).every(pair => pair.simple.impact === 'unchanged')).toBe(true);
    expect(summaries.simple.codeTouchNodes).toEqual([]);
    expect(summaries.agile.codeTouchNodes).toEqual(['gateway', 'auth', 'api', 'storage']);
    for (const id of summaries.agile.codeTouchNodes) {
      expect(nodes[id].agile.impact).toBe('upfront_design');
    }
    expect(nodes.auth.agile.actionSummary).toMatch(/추상화.*alg_id/);
    expect(nodes.api.agile.actionSummary).toContain('CBOM');
    expect(nodes.storage.agile.actionSummary).toContain('가변 길이 BLOB');
    expect(allStates.some(row => row.phase !== 0 && row.impact === 'upfront_design')).toBe(false);
  });

  it.each([1, 2, 3] as const)('shares legacy client and HSM requirements in phase %i', phase => {
    const { nodes, summaries } = getSnapshot(phase);
    for (const arch of architectures) {
      expect(summaries[arch].sharedConstraintNodes).toEqual(['client', 'hsm']);
    }
    for (const id of ['client', 'hsm'] as const) {
      const { simple, agile } = nodes[id];
      expect(simple.impact).toBe('shared_infra');
      expect(agile.impact).toBe('shared_infra');
      const shared = simple.constraints.filter(item => item.appliesToBoth);
      expect(shared).toHaveLength(1);
      expect(shared[0].label).toContain(id === 'hsm' ? '펌웨어' : '구형 클라이언트');
      expect(agile.constraints.filter(item => item.appliesToBoth)).toEqual(shared);
      expect(getDiff(simple.diffId!)?.after).toBe(getDiff(agile.diffId!)?.after);
    }
  });

  it.each([1, 2, 3] as const)('isolates the signing change to central policy in phase %i', phase => {
    const { nodes, summaries } = getSnapshot(phase);
    for (const id of ['auth', 'api'] as const) {
      expect(nodes[id].simple.impact).toBe('code_redeploy');
    }
    expect(nodes.auth.agile.impact).toBe('policy_only');
    expect(nodes.api.agile.impact).toBe('unchanged');
    expect(nodes.storage.agile.impact).toBe('unchanged');
    expect(summaries.agile.codeTouchNodes).toEqual([]);
    expect(summaries.agile.policyTouchNodes).toEqual(phase === 1 ? ['gateway', 'auth'] : ['auth']);
    expect(nodes.storage.simple.impact).toBe(phase === 2 ? 'unchanged' : 'schema_break');
    const gateway = { 1: 'policy_only', 2: 'unchanged', 3: 'schema_break' };
    expect(nodes.gateway.simple.impact).toBe(gateway[phase]);
  });

  it('makes the simulated emergency and its remaining deployment constraints explicit', () => {
    const { meta, nodes, summaries } = getSnapshot(3);
    expect(meta.triggerContext).toContain('긴급 교체');
    expect(summaries.simple.responseProfile).toMatch(/코드.*스키마.*QA.*재배포/);
    expect(summaries.agile.responseProfile).toMatch(/CBOM.*중앙 정책.*공급자/);
    expect(summaries.agile.bottleneck).toMatch(/HSM.*구형/);
    for (const arch of architectures) {
      expect(getSnapshot(0).nodes.api[arch].algorithms).toContain('RS256');
      expect(getSnapshot(0).nodes.auth[arch].algorithms).toContain('ECDSA P-256');
      expect(getSnapshot(2).nodes.auth[arch].algorithms).toEqual(['ML-DSA-65', 'HAETAE', 'AIMer']);
      expect(nodes.hsm[arch].algorithms).toEqual(['SLH-DSA-SHA2-192s', 'HAETAE', 'AIMer']);
      expect(nodes.gateway[arch].algorithms).toEqual(['X25519MLKEM768']);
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
    const { nodes, sizeChecks } = getSnapshot(phase);
    expect(sizeChecks[arch]).toEqual(checks);
    expect(new Set(checks.map(check => check.id)).size).toBe(4);
    const limits: Record<NodeId, SizeLimitKey[]> = {
      client: ['httpCookieLimit'],
      gateway: ['httpHeaderLimit', 'networkMtu'],
      auth: ['httpCookieLimit'],
      api: ['httpHeaderLimit'],
      storage: ['dbSignatureColumn'],
      hsm: [],
    };
    for (const node of nodeIds) {
      const exceeded = checks.filter(check => limits[node].includes(check.limitKey) && check.result === 'exceeded');
      const state = nodes[node][arch];
      expect(state.hasSizeExceeded).toBe(exceeded.length > 0);
      expect(state.constraints.filter(item => !item.appliesToBoth).map(item => item.id))
        .toEqual(exceeded.filter(check => check.limitKey !== 'networkMtu').map(check => check.id));
      if (state.impact === 'schema_break') {
        expect(exceeded.some(check => check.limitKey !== 'networkMtu')).toBe(true);
      }
    }
    for (const check of checks) {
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
    for (const [phase, rawBytes, expected] of [[0, 64, 86], [1, 3309, 4412], [2, 3309, 4412], [3, 16224, 21632]] as const) {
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
      limitSource: expect.stringContaining('VARCHAR(256)'), limitBytes: 256, result: 'exceeded',
    });
    const { nodes, sizeChecks, summaries } = getSnapshot(1);
    for (const id of ['auth', 'client', 'storage'] as const) {
      expect(nodes[id].simple.hasSizeExceeded).toBe(true);
      expect(nodes[id].agile.hasSizeExceeded).toBe(false);
    }
    expect(sizeChecks.simple).toContainEqual(cookie);
    expect(summaries.simple.sizeExceededCount).toBe(3);
    expect(summaries.agile.sizeExceededCount).toBe(1);
    expect(measure('dbSignatureColumn', 1, 'agile').field).toContain('BLOB');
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
    expect(getSnapshot(1).sizeChecks[arch]).toContainEqual(hybrid);
    expect(getSnapshot(1).nodes.gateway[arch].constraints).toContainEqual(
      expect.objectContaining({ appliesToBoth: true, detail: expect.stringContaining('TCP') }),
    );
    expect(measure('networkMtu', 1, arch, { networkMtu: 1800 }).result).toBe('near');
    expect(measure('networkMtu', 1, arch, { networkMtu: 9000 }).result).toBe('ok');
  });

  it.each(scenarios)('applies each $arch limit independently in phase $phase', ({ phase, arch }) => {
    const initial = getSnapshot(phase);
    for (const { limitKey: key, totalBytes } of initial.sizeChecks[arch]) {
      for (const [limit, result] of [
        [0, 'exceeded'], [totalBytes - 1, 'exceeded'], [totalBytes, 'near'],
        [totalBytes + 1, 'near'], [totalBytes * 2, 'ok'],
      ] as const) {
        const overrides = Object.freeze({ [key]: limit });
        const checks = evaluateCustomSizeChecks(overrides, phase, arch);
        const changed = checks.find(item => item.limitKey === key);
        expect(changed).toMatchObject({ result, totalBytes, limitBytes: limit });
        expect(checks.filter(item => item.limitKey !== key))
          .toEqual(initial.sizeChecks[arch].filter(item => item.limitKey !== key));
      }
    }
    expect(getSnapshot(phase)).toEqual(initial);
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
    for (const invalid of [-1, 200.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1]) {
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
      expect(diff.before === diff.after).toBe(state.impact === 'unchanged');
      const previous = phase === 0 ? getSnapshot(0).nodes[nodeId].simple
        : getSnapshot((phase - 1) as Phase).nodes[nodeId][arch];
      const priorDiff = getDiff(previous.diffId!)!;
      if (priorDiff.filename === diff.filename) {
        expect(diff.before).toBe(priorDiff.after);
      } else {
        expect(diff.language).toBe(arch === 'agile' && nodeId === 'auth' ? 'yaml' : 'nginx');
        expect(diff.before).toMatch(diff.language === 'yaml' ? /^profiles:/ : /^ssl_protocols/);
      }
      languages.add(diff.language);
      diff.after = 'tampered';
      expect(getDiff(diffId)?.after).not.toBe('tampered');
    }
    expect(languages).toEqual(new Set(['typescript', 'sql', 'nginx', 'yaml']));
  });

  it('keeps service code and versioned storage stable after the initial separation', () => {
    const schema = getDiff(getSnapshot(0).nodes.storage.agile.diffId!)!;
    expect(schema.after).toMatch(/alg_id[\s\S]*key_id[\s\S]*signature BLOB/);
    const api = getDiff(getSnapshot(0).nodes.api.agile.diffId!)!;
    expect(api.after).toContain('cryptoService.verify');
    for (const phase of [1, 2, 3] as const) {
      const { nodes } = getSnapshot(phase);
      expect(getDiff(nodes.api.agile.diffId!)?.after).toEqual(api.after);
      expect(getDiff(nodes.storage.agile.diffId!)?.after).toEqual(schema.after);
      expect(getDiff(nodes.auth.agile.diffId!)?.language).toBe('yaml');
      expect(getDiff(nodes.auth.simple.diffId!)?.language).toBe('typescript');
    }
    const dual = getDiff(getSnapshot(2).nodes.auth.agile.diffId!)!;
    expect(dual.after).toContain('alg_id');
    expect(dual.after).toContain('HAETAE');
    expect(dual.after).toContain('AIMer');
    const emergency = getDiff(getSnapshot(3).nodes.auth.agile.diffId!)!;
    expect(emergency.before).toBe(dual.after);
    expect(emergency.after).toContain('SLH-DSA-SHA2-192s');
    expect(emergency.after).not.toContain('ML-DSA-65');
    expect(emergency.after).toContain('HAETAE');
    expect(emergency.after).toContain('AIMer');
  });

  it('matches the trusted profiles, hardware requirements and software providers at each cutover', () => {
    const baseline = getSnapshot(0).nodes;
    const firstPolicy = getDiff(getSnapshot(1).nodes.auth.agile.diffId!)!;
    expect(getDiff(baseline.api.simple.diffId!)?.after).toContain('RS256');
    expect(getDiff(baseline.hsm.agile.diffId!)?.after).toContain('RS256');
    expect(firstPolicy.before).toContain('verify_only: [RS256]');
    expect(firstPolicy.after).not.toContain('RS256');
    for (const phase of [1, 2, 3] as const) {
      const { nodes } = getSnapshot(phase);
      const policy = getDiff(nodes.auth.agile.diffId!)!.after;
      expect(policy).toContain(phase === 3 ? 'provider: slh-dsa' : 'provider: ml-dsa');
      for (const name of nodes.auth.agile.algorithms) {
        expect(policy).toContain(`algorithm: ${name}`);
        expect(getDiff(nodes.hsm.agile.diffId!)?.after).toContain(name);
        expect(getDiff(nodes.client.agile.diffId!)?.after).toContain(name);
      }
    }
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
    for (const label of ['FIPS 203', 'FIPS 204', 'FIPS 205', 'CSWP 39', 'RFC 6265', 'RFC 7515', 'RFC 8446', 'RFC 9964', 'RFC 10024', 'KpqC', 'Castryck–Decru']) {
      expect(labels).toContain(label);
    }
    expect(getEvidence('fips-204')?.claim).toContain('1,952 B');
    expect(getEvidence('kpqc-selection')?.claim).toMatch(/2025년 1월.*SMAUG-T.*NTRU\+.*HAETAE.*AIMer/);
    expect(getEvidence('rfc-6265')?.claim).toMatch(/최소.*4,096 B.*권고/);
    for (const id of ['size-model', 'handshake-model', 'deployment-model', 'rollout-model', 'dual-policy']) {
      expect(getEvidence(id)?.type).toBe('assumption');
    }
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
