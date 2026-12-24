import type { Access, CbomRole, Group, Region, Tool, ToolType } from '../data/types';
import { ACCESS_LABEL, CBOM_LABEL, GROUP_LABEL, REGION_LABEL, TYPE_LABEL } from '../data/types';

export type CbomFilter = CbomRole | 'unknown';
export type SortKey = 'group' | 'recent' | 'name';

export interface Filters {
  group: Group | null;
  type: ToolType | null;
  region: Region | null;
  access: Access | null;
  cbom: CbomFilter | null;
  q: string;
  sort: SortKey;
}

export const EMPTY_FILTERS: Filters = {
  group: null,
  type: null,
  region: null,
  access: null,
  cbom: null,
  q: '',
  sort: 'group',
};

export type FacetKey = 'group' | 'type' | 'region' | 'access' | 'cbom';

const keysOf = <K extends string>(o: Record<K, string>): readonly K[] => Object.keys(o) as K[];

export const FACET_OPTIONS = {
  group: keysOf(GROUP_LABEL),
  type: keysOf(TYPE_LABEL),
  region: keysOf(REGION_LABEL),
  access: keysOf(ACCESS_LABEL),
  cbom: keysOf(CBOM_LABEL),
} as const;

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

const haystack = (t: Tool) =>
  normalize(
    [t.name, t.maker, t.summary, t.accessText, t.cbomText, ...t.facts.map((f) => f.text), ...t.types.map((k) => TYPE_LABEL[k])].join(' '),
  );

function matchesFacet(tool: Tool, key: FacetKey, value: string): boolean {
  switch (key) {
    case 'group':
      return tool.group === value;
    case 'type':
      return tool.types.some((t) => t === value);
    case 'region':
      return tool.region === value;
    case 'access':
      return tool.access === value;
    case 'cbom':
      return value === 'unknown' ? tool.cbom.length === 0 : tool.cbom.some((r) => r === value);
  }
}

const FACETS: readonly FacetKey[] = ['group', 'type', 'region', 'access', 'cbom'];

/** skip에 넣은 조건은 무시한다. 선택지 옆 개수를 셀 때 자기 자신을 빼기 위해 쓴다. */
function matches(tool: Tool, f: Filters, skip?: FacetKey): boolean {
  for (const key of FACETS) {
    const value = f[key];
    if (key !== skip && value !== null && !matchesFacet(tool, key, value)) return false;
  }
  const words = normalize(f.q).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const text = haystack(tool);
  return words.every((w) => text.includes(w));
}

/** 최근 소식순: 날짜가 자세할수록 우선하고, 날짜 없는 도구는 맨 뒤로 보낸다. */
const byRecent = (a: Tool, b: Tool) => (b.date?.iso ?? '').localeCompare(a.date?.iso ?? '');
const byName = (a: Tool, b: Tool) => a.name.localeCompare(b.name, 'ko');

export function applyFilters(tools: readonly Tool[], f: Filters): Tool[] {
  const hit = tools.filter((t) => matches(t, f));
  if (f.sort === 'recent') return hit.sort(byRecent);
  if (f.sort === 'name') return hit.sort(byName);
  return hit;
}

export function facetCount(tools: readonly Tool[], f: Filters, key: FacetKey, value: string | null): number {
  return tools.filter((t) => matches(t, f, key) && (value === null || matchesFacet(t, key, value))).length;
}

export const isFiltered = (f: Filters) => FACETS.some((k) => f[k] !== null) || f.q.trim() !== '';

const PARAM: Record<FacetKey, string> = { group: 'g', type: 't', region: 'r', access: 'a', cbom: 'c' };
const SORTS: readonly SortKey[] = ['group', 'recent', 'name'];

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  for (const key of FACETS) {
    const value = f[key];
    if (value !== null) p.set(PARAM[key], value);
  }
  if (f.q.trim()) p.set('q', f.q.trim());
  if (f.sort !== 'group') p.set('s', f.sort);
  return p.toString();
}

const pick = <T extends string>(options: readonly T[], raw: string | null): T | null =>
  options.find((o) => o === raw) ?? null;

/** 주소창은 누구나 고칠 수 있으므로 아는 값만 받아들인다. */
export function filtersFromQuery(query: string): Filters {
  const p = new URLSearchParams(query);
  return {
    group: pick(FACET_OPTIONS.group, p.get('g')),
    type: pick(FACET_OPTIONS.type, p.get('t')),
    region: pick(FACET_OPTIONS.region, p.get('r')),
    access: pick(FACET_OPTIONS.access, p.get('a')),
    cbom: pick(FACET_OPTIONS.cbom, p.get('c')),
    q: (p.get('q') ?? '').slice(0, 80),
    sort: pick(SORTS, p.get('s')) ?? 'group',
  };
}
