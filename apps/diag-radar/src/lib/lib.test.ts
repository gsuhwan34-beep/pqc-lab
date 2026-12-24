import { afterEach, describe, expect, it, vi } from 'vitest';
import { STORIES } from '../data/news';
import { TOOLS } from '../data/tools';
import { shortDate, weekdayOf, weeksBetween } from './calendar';
import { buildDigest } from './digest';
import { EMPTY_FILTERS, applyFilters, facetCount, filtersFromQuery, filtersToQuery, isFiltered } from './filter';
import { MAX_PICKS, parsePicks, readStore, togglePick, writeStore } from './picks';

const ids = (f: Partial<typeof EMPTY_FILTERS>) => applyFilters(TOOLS, { ...EMPTY_FILTERS, ...f }).map((t) => t.id);

describe('거르기', () => {
  it('조건이 없으면 전부, 원래 순서로 나온다', () => {
    expect(ids({})).toEqual(TOOLS.map((t) => t.id));
  });

  it('여러 조건은 모두 만족해야 한다', () => {
    expect(ids({ region: 'kr', cbom: 'make', type: 'code' })).toEqual(['raon', 'pqproof']);
  });

  it('여러 곳을 보는 도구는 각 종류에서 모두 나온다', () => {
    for (const type of ['suite', 'conn', 'file', 'code'] as const) expect(ids({ type })).toContain('raon');
  });

  it('CBOM “확인 안 됨”은 만들거나 읽는 도구와 겹치지 않는다', () => {
    const unknown = new Set(ids({ cbom: 'unknown' }));
    for (const id of [...ids({ cbom: 'make' }), ...ids({ cbom: 'read' })]) expect(unknown.has(id)).toBe(false);
  });

  it('검색은 대소문자를 가리지 않고 낱말을 모두 찾는다', () => {
    expect(ids({ q: '  KPQC ' })).toEqual(['raon', 'pqproof']);
    expect(ids({ q: '이스트 ssh' })).toEqual(['est']);
    expect(ids({ q: '없는도구이름' })).toEqual([]);
  });

  it('최근 소식순은 날짜 없는 도구를 뒤로 보내고 원본을 바꾸지 않는다', () => {
    const before = TOOLS.map((t) => t.id);
    const sorted = applyFilters(TOOLS, { ...EMPTY_FILTERS, sort: 'recent' });
    expect(sorted[0]?.date?.iso).toBe('2026-12-23');
    const firstUndated = sorted.findIndex((t) => !t.date?.iso);
    expect(sorted.slice(firstUndated).every((t) => !t.date?.iso)).toBe(true);
    expect(TOOLS.map((t) => t.id)).toEqual(before);
  });

  it('선택지 옆 개수는 그 선택지를 눌렀을 때의 결과 수와 같다', () => {
    const f = { ...EMPTY_FILTERS, region: 'global' as const, type: 'code' as const };
    for (const access of ['web', 'install', 'apply', 'partial', 'paid'] as const) {
      expect(facetCount(TOOLS, f, 'access', access)).toBe(applyFilters(TOOLS, { ...f, access }).length);
    }
    expect(facetCount(TOOLS, f, 'type', null)).toBe(applyFilters(TOOLS, { ...f, type: null }).length);
  });
});

describe('주소로 공유', () => {
  it('걸러 놓은 상태가 주소를 거쳐 그대로 돌아온다', () => {
    const f = { ...EMPTY_FILTERS, group: 'web', type: 'cbom', access: 'web', cbom: 'read', q: 'CycloneDX 1.6', sort: 'name' } as const;
    expect(filtersFromQuery(filtersToQuery(f))).toEqual(f);
    expect(filtersToQuery(EMPTY_FILTERS)).toBe('');
  });

  it('모르는 값은 무시한다', () => {
    const f = filtersFromQuery('?g=zzz&t=constructor&s=1&x=y');
    expect(f).toEqual(EMPTY_FILTERS);
    expect(isFiltered(f)).toBe(false);
  });

  it('지나치게 긴 검색어는 자른다', () => {
    expect(filtersFromQuery(`?q=${'a'.repeat(500)}`).q).toHaveLength(80);
  });
});

describe('비교 담기', () => {
  it('넣고 빼고, 세 개가 차면 더 넣지 않는다', () => {
    expect(togglePick([], 'a')).toEqual({ picks: ['a'], full: false });
    expect(togglePick(['a', 'b'], 'a')).toEqual({ picks: ['b'], full: false });
    expect(togglePick(['a', 'b', 'c'], 'd')).toEqual({ picks: ['a', 'b', 'c'], full: true });
    expect(togglePick(['a', 'b', 'c'], 'c').picks).toEqual(['a', 'b']);
  });

  it('저장된 값이 깨졌거나 사라진 도구를 가리켜도 버틴다', () => {
    const known = new Set(['a', 'b', 'c', 'd']);
    expect(parsePicks(null, known)).toEqual([]);
    expect(parsePicks('{oops', known)).toEqual([]);
    expect(parsePicks('{"a":1}', known)).toEqual([]);
    expect(parsePicks('["a","a","gone",3,"b","c","d"]', known)).toEqual(['a', 'b', 'c']);
    expect(MAX_PICKS).toBe(3);
  });
});

describe('저장소', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('모든 키에 diag-radar: 접두사를 붙인다', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    writeStore('theme', 'dark');
    expect([...store.keys()]).toEqual(['diag-radar:theme']);
    expect(readStore('theme')).toBe('dark');
  });

  it('저장소가 막혀 있어도 오류를 내지 않는다', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    expect(readStore('theme')).toBeNull();
    expect(() => writeStore('theme', 'dark')).not.toThrow();
  });
});

describe('달력', () => {
  it('일요일에 시작해 토요일에 끝나는 다섯 주를 만든다', () => {
    const weeks = weeksBetween('2026-11-26', '2026-12-24');
    expect(weeks).toHaveLength(5);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0]?.[0]?.iso).toBe('2026-11-22');
    expect(weeks.at(-1)?.at(-1)?.iso).toBe('2026-12-26');
  });

  it('요일과 짧은 날짜가 맞다', () => {
    expect(weekdayOf('2026-12-24')).toBe('목');
    expect(shortDate('2026-12-06')).toBe('12.6');
  });
});

describe('요약 복사', () => {
  it('다섯 소식과 출처, 조사 한계가 들어간다', () => {
    const text = buildDigest('https://example.com/diag-radar/');
    for (const s of STORIES) expect(text).toContain(s.title);
    expect(text.match(/https:\/\//g)).toHaveLength(STORIES.length + 1);
    expect(text).toContain('직접 설치해 돌려 본 도구는 없습니다');
  });

  it('공유할 주소가 없으면 그 줄을 뺀다', () => {
    expect(buildDigest()).not.toContain('전체 보기');
  });
});
