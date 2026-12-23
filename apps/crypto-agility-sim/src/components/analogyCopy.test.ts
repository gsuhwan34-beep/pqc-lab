import { describe, expect, it } from 'vitest';
import { SIGNATURE_BYTES } from '../../../stamp-swap/src/scene/geometry';
import { simulatorEngine } from '../engine';
import { ANALOGY } from './analogyCopy';
import { outcomeOf } from './plainCopy';

describe('① 비교 화면의 도장 비유', () => {
  it('승인된 문구를 그대로 쓴다', () => {
    expect(ANALOGY.invite).toBe('크립토 어질리티, 도장에 비유하면 쉽습니다');
    expect(ANALOGY.open).toBe('10초 보기');
    expect(ANALOGY.title).toBe('크립토 어질리티, 도장에 비유하면');
    expect(ANALOGY.mapping.map(({ stamp, real }) => `${stamp} = ${real}`).join(' · ')).toBe(
      '함께 쓰는 도장 하나 = 중앙 정책 · 넉넉한 도장 칸 = 큰 서명도 들어가는 DB 칸',
    );
    expect(ANALOGY.back).toBe('비교로 돌아가기');
  });

  it('장면 문장에 그림 자리나 줄바꿈 표시가 남지 않는다', () => {
    for (const text of Object.values(ANALOGY.caption)) expect(text).not.toMatch(/[{}|]|\s{2}/u);
  });

  it('비유가 가리키는 말이 바로 아래 비교 화면에 나온다', () => {
    expect(outcomeOf(simulatorEngine.getSnapshot(0), 'agile').notes).toContain('중앙 정책 신설');
  });

  it('도장 크기의 근거가 엔진의 서명 크기와 같다', () => {
    const sizes = JSON.stringify([0, 1, 2, 3].map((phase) => simulatorEngine.getSnapshot(phase as 0 | 1 | 2 | 3)));
    expect(sizes).toContain(String(SIGNATURE_BYTES.before));
    expect(sizes).toContain(String(SIGNATURE_BYTES.after));
  });
});
