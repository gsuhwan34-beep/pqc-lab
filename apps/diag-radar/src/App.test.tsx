import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { EVENTS, STORIES } from './data/news';
import { TOOLS } from './data/tools';

// 처음 온 사람의 화면: 저장된 값이 하나도 없다.
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
afterAll(() => vi.unstubAllGlobals());

const html = renderToStaticMarkup(<App />);

describe('첫 화면', () => {
  it('소식, 기사, 도구가 모두 문서에 들어 있다', () => {
    for (const e of EVENTS) expect(html).toContain(e.short);
    for (const s of STORIES) expect(html).toContain(s.title);
    for (const t of TOOLS) expect(html, t.id).toContain(`id="tool-${t.id}"`);
  });

  it('접어 둔 도구도 인쇄할 수 있게 문서에는 남긴다', () => {
    expect(html.match(/<tr id="tool-[^>]*is-folded/g)).toHaveLength(TOOLS.length - 12);
  });

  it('id가 겹치지 않는다', () => {
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('새 창 링크에는 모두 noopener를 단다', () => {
    const blanks = html.match(/<a [^>]*target="_blank"[^>]*>/g) ?? [];
    expect(blanks.length).toBeGreaterThan(20);
    for (const a of blanks) expect(a).toContain('rel="noopener noreferrer"');
  });

  it('메뉴가 가리키는 섹션이 모두 있다', () => {
    for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) expect(html).toContain(`id="${id}"`);
  });
});
