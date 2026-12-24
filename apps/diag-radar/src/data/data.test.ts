import { describe, expect, it } from 'vitest';
import { CBOM_TASKS, EXPERIMENT, REFERENCES, TRIO_COLUMNS, TRIO_ROWS, TRY_NOW, TYPE_CARDS } from './guide';
import { CONTEXT, EDITION, EVENTS, STORIES } from './news';
import { TOOLS, toolById } from './tools';
import type { Source } from './types';

const allSources: Source[] = [
  ...TOOLS.flatMap((t) => t.sources),
  ...EVENTS.map((e) => e.source),
  ...STORIES.flatMap((s) => s.sources),
  ...CONTEXT.map((c) => c.source),
  ...CBOM_TASKS.flatMap((t) => t.tools),
  ...REFERENCES,
  ...TRY_NOW.map((t) => t.link),
  ...TRIO_COLUMNS.map((c) => c.link),
  EXPERIMENT.source,
];

describe('도구 목록', () => {
  it('조사 범위의 묶음별 개수를 지킨다', () => {
    const count = (group: string) => TOOLS.filter((t) => t.group === group).length;
    expect(count('kr')).toBe(8);
    expect(count('web')).toBe(9);
    expect(TOOLS.length).toBe(count('kr') + count('web') + count('oss') + count('net') + count('ent'));
  });

  it('id가 겹치지 않는다', () => {
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length);
  });

  it('국내 묶음과 지역 표시가 서로 맞는다', () => {
    for (const t of TOOLS) expect(t.region === 'kr', t.id).toBe(t.group === 'kr');
  });

  it('모든 도구에 근거 문장과 출처가 있다', () => {
    for (const t of TOOLS) {
      expect(t.facts.length, t.id).toBeGreaterThan(0);
      expect(t.sources.length, t.id).toBeGreaterThan(0);
      expect(t.types.length, t.id).toBe(new Set(t.types).size);
    }
  });

  it('기준일 이후의 소식을 싣지 않는다', () => {
    for (const t of TOOLS) if (t.date?.iso) expect(t.date.iso <= EDITION.asOf, t.id).toBe(true);
    for (const e of EVENTS) expect(e.date <= EDITION.asOf, e.id).toBe(true);
  });
});

describe('사실과 회사 발표의 구분', () => {
  it('라온의 F1 수치는 자체 평가로만 적는다', () => {
    const texts = [...(toolById('raon')?.facts ?? []), ...(STORIES.find((s) => s.id === 'raon')?.facts ?? [])].filter((f) =>
      f.text.includes('0.999'),
    );
    expect(texts).toHaveLength(2);
    for (const f of texts) {
      expect(f.mark).toBe('claim');
      expect(f.text).toContain('자체 평가');
      expect(f.text).toContain('138개');
    }
  });

  it('원문을 못 연 출처만 있는 도구에는 “문서로 확인”을 붙이지 않는다', () => {
    for (const t of TOOLS) {
      if (t.sources.every((s) => s.unopened)) expect(t.facts.some((f) => f.mark === 'doc'), t.id).toBe(false);
    }
  });

  it('CBOM을 확인하지 못한 도구는 그렇게 적는다', () => {
    for (const t of TOOLS) if (t.cbom.length === 0) expect(t.cbomText, t.id).toContain('확인 안 됨');
  });
});

describe('출처 링크', () => {
  it('모두 https이고 주소 형식이 올바르다', () => {
    for (const s of allSources) {
      expect(new URL(s.url).protocol, s.url).toBe('https:');
      expect(s.label.trim(), s.url).not.toBe('');
    }
  });
});

describe('연결', () => {
  it('소식·기사·비교표가 가리키는 도구가 실제로 있다', () => {
    const ids = [...EVENTS.map((e) => e.toolId), ...STORIES.map((s) => s.toolId), ...TRIO_COLUMNS.map((c) => c.toolId)];
    for (const id of ids) if (id) expect(toolById(id), id).toBeDefined();
  });

  it('국내 3종 비교표는 줄마다 세 칸이다', () => {
    expect(TRIO_COLUMNS).toHaveLength(3);
    for (const r of TRIO_ROWS) expect(r.cells, r.label).toHaveLength(3);
  });

  it('종류 카드는 네 장이고 도구가 하나 이상 있다', () => {
    expect(TYPE_CARDS).toHaveLength(4);
    for (const c of TYPE_CARDS) expect(TOOLS.some((t) => t.types.includes(c.type))).toBe(true);
  });
});

describe('도식의 숫자', () => {
  it('배경 지표의 도식이 적힌 값과 맞는다', () => {
    const figure = (id: string) => CONTEXT.find((c) => c.id === id);
    const pkic = figure('pkic');
    if (pkic?.figure.kind !== 'split') throw new Error('pkic');
    expect(pkic.value).toBe(`${pkic.figure.parts.reduce((n, p) => n + p.n, 0)}개`);
    const gao = figure('gao');
    if (gao?.figure.kind !== 'count') throw new Error('gao');
    expect(gao.value).toBe(`${gao.figure.whole}곳 중 ${gao.figure.part}곳`);
    const traffic = figure('traffic');
    if (traffic?.figure.kind !== 'share') throw new Error('traffic');
    expect(traffic.value).toContain(`${traffic.figure.percent}%`);
  });

  it('실험 도식은 논문 합계를 넘지 않는다', () => {
    expect(EXPERIMENT.views.find((v) => v.id === 'truth')?.found).toBe(EXPERIMENT.pqcServers);
    for (const v of EXPERIMENT.views) expect(v.found).toBeLessThanOrEqual(EXPERIMENT.pqcServers);
    expect(EXPERIMENT.pqcServers).toBeLessThanOrEqual(EXPERIMENT.servers);
  });
});
