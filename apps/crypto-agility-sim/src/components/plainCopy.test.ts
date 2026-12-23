import { describe, expect, it } from 'vitest';
import { simulatorEngine } from '../engine';
import type { NodeId, Phase } from '../types/simulator';
import { changedLineCount } from './diff';
import {
  PHASE_COPY,
  SCENE_COPY,
  codeBlocks,
  conclude,
  isAssumed,
  isSharedNode,
  outcomeOf,
  placeOf,
  reasonOf,
  statusOf,
} from './plainCopy';
import { ARCH } from './theme';

const PHASES: Phase[] = [0, 1, 2, 3];
const snapshots = PHASES.map((phase) => simulatorEngine.getSnapshot(phase));
const nodeIds = simulatorEngine.getNodes().map((node) => node.id);
const changed = (phase: Phase, id: NodeId, arch: 'simple' | 'agile') =>
  codeBlocks(phase, id, arch).map((block) => changedLineCount(block.lines));

describe('화면 문구가 엔진 데이터와 일치하는지', () => {
  it('단계별 결론', () => {
    const lead = (phase: Phase, arch: 'simple' | 'agile') => conclude(snapshots[phase], arch).lead;
    expect(PHASES.map((phase) => lead(phase, 'simple'))).toEqual([
      '사전 정비 없음', '서비스 4곳 수정', '서비스 2곳 수정', '서비스 4곳 수정',
    ]);
    expect(PHASES.map((phase) => lead(phase, 'agile'))).toEqual([
      '최초 1회 서비스 4곳 정비', '서비스 0곳 수정', '서비스 0곳 수정', '서비스 0곳 수정',
    ]);
    expect(conclude(snapshots[1], 'agile').centralFiles).toEqual(['crypto/tls.conf', 'crypto/policy.yaml']);
    expect(conclude(snapshots[3], 'agile').centralFiles).toEqual(['crypto/policy.yaml']);
  });

  it('비교 머리글의 큰 글자와 덧붙이는 말: ①만 상태를, 나머지는 숫자를 크게 쓴다', () => {
    const head = (phase: Phase, arch: 'simple' | 'agile') => {
      const { headline, count, verb, notes } = outcomeOf(snapshots[phase], arch);
      return [headline ?? `${count}곳 ${verb}`, ...notes];
    };
    expect(PHASES.map((phase) => head(phase, 'simple'))).toEqual([
      ['그냥 둠', '암호 이름이 코드 곳곳에 박힌 채 그대로'],
      ['4곳 수정', '장비·앱 준비는 별도'],
      ['2곳 수정', '장비·앱 준비는 별도'],
      ['4곳 수정', '장비·앱 준비는 별도'],
    ]);
    expect(PHASES.map((phase) => head(phase, 'agile'))).toEqual([
      ['대비 완료', '처음 한 번, 서비스 4곳 정비', '중앙 정책 신설'],
      ['0곳 수정', '중앙 정책 파일 2개 변경', '장비·앱 준비는 별도'],
      ['0곳 수정', '중앙 정책 파일 1개 변경', '장비·앱 준비는 별도'],
      ['0곳 수정', '중앙 정책 파일 1개 변경', '장비·앱 준비는 별도'],
    ]);
  });

  it('장면에 나오는 암호 이름과 가정 표시가 엔진과 같다', () => {
    const algorithms = (phase: Phase) => snapshots[phase].nodes.auth.simple.algorithms.join(' ');
    for (const [phase, names] of [
      [1, ['ML-DSA']],
      [2, ['HAETAE', 'AIMer']],
      [3, ['SLH-DSA']],
    ] as const) {
      for (const name of names) {
        expect(SCENE_COPY[phase].todo).toContain(name);
        expect(algorithms(phase)).toContain(name);
      }
    }
    expect(PHASES.filter(isAssumed)).toEqual([2, 3]);
    for (const { phase, isAssumption } of simulatorEngine.getAllPhases()) {
      if (isAssumption) expect(isAssumed(phase)).toBe(true);
    }
  });

  it('이야기는 앞으로만 간다: 초기 준비 → NIST → KpqC → 긴급 교체 → 요약', () => {
    expect(PHASES.map((phase) => `${PHASE_COPY[phase].mark} ${PHASE_COPY[phase].step}`)).toEqual([
      '① 초기 준비', '② NIST', '③ KpqC', '④ 긴급 교체',
    ]);
    expect(PHASES.map((phase) => PHASE_COPY[phase].next)).toEqual([
      '다음: NIST PQC', '다음: KpqC 병행', '다음: 긴급 교체', '다음: 요약',
    ]);
  });

  it('① 장면은 두 회사의 선택으로 끝난다', () => {
    const { title, labels, todo, enter } = SCENE_COPY[0];
    expect(title).toBe('암호는 앞으로 또 바뀐다');
    expect(Object.values(labels)).toEqual(['지금 상태', '다가올 변화', '두 회사의 선택']);
    expect(todo).toEqual({ simple: '지금 잘 되니 그냥 둔다', agile: '바뀔 때를 대비해 둔다' });
    expect(enter).toBe('두 회사의 준비 보기');
  });

  it('두 방식의 이름', () => {
    expect([ARCH.simple.label, ARCH.simple.en]).toEqual(['일회성 교체', 'Rip-and-Replace']);
    expect([ARCH.agile.label, ARCH.agile.en]).toEqual(['크립토 어질리티 기반 전환', 'Crypto-Agile']);
  });

  it('‘그대로’라고 표시한 서비스의 코드는 한 줄도 바뀌지 않는다', () => {
    for (const phase of PHASES) {
      for (const id of nodeIds) {
        for (const arch of ['simple', 'agile'] as const) {
          const { kind } = statusOf(snapshots[phase], id, arch);
          const [service] = changed(phase, id, arch);
          if (kind === 'same' || kind === 'central') expect(service, `${phase}/${id}/${arch}`).toBe(0);
          if (kind === 'edit') expect(service, `${phase}/${id}/${arch}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('구조도의 강조 여부가 실제 코드 변경과 같다', () => {
    for (const phase of PHASES) {
      for (const id of nodeIds.filter((node) => !isSharedNode(node))) {
        for (const arch of ['simple', 'agile'] as const) {
          const place = placeOf(phase, id, arch)!;
          const [service, center] = changed(phase, id, arch);
          expect(place.service.changed, `${phase}/${id}/${arch}`).toBe(service > 0);
          if (place.center) expect(place.center.changed, `${phase}/${id}/${arch}`).toBe(center > 0);
        }
      }
    }
  });

  it('구조 덕분에 고치지 않은 곳에만 그 이유를 붙인다', () => {
    for (const phase of PHASES) {
      for (const id of nodeIds.filter((node) => !isSharedNode(node))) {
        const simple = statusOf(snapshots[phase], id, 'simple').kind;
        const agile = statusOf(snapshots[phase], id, 'agile').kind;
        const reason = reasonOf(snapshots[phase], id);
        if (agile === 'edit') expect(reason, `${phase}/${id}`).toBeUndefined();
        else if (simple === 'edit') expect(reason, `${phase}/${id}`).toMatch(/^①에서 준비한 .+ 덕분$/u);
        else expect(reason, `${phase}/${id}`).toBe('이번엔 양쪽 같음');
      }
    }
  });

  it('핵심 줄은 정확히 한 줄에만 붙는다', () => {
    for (const phase of PHASES) {
      for (const id of nodeIds) {
        for (const block of codeBlocks(phase, id, 'agile')) {
          if (!block.key) continue;
          const { match } = block.key;
          expect(block.lines.filter((line) => match.test(line.text))).toHaveLength(1);
        }
      }
    }
  });

  it('양쪽 공통 항목은 두 구조의 코드가 같다', () => {
    for (const phase of PHASES) {
      for (const id of nodeIds.filter(isSharedNode)) {
        expect(codeBlocks(phase, id, 'simple')).toEqual(codeBlocks(phase, id, 'agile'));
      }
    }
  });
});
