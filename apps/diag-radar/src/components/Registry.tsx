import { Fragment } from 'react';
import { TOOLS } from '../data/tools';
import type { Group, Tool } from '../data/types';
import { ACCESS_LABEL, CBOM_LABEL, GROUP_LABEL, REGION_LABEL, TYPE_LABEL, TYPE_SHORT } from '../data/types';
import type { FacetKey, Filters, SortKey } from '../lib/filter';
import { EMPTY_FILTERS, FACET_OPTIONS, applyFilters, facetCount, isFiltered } from '../lib/filter';
import { MAX_PICKS } from '../lib/picks';
import { FactList, MarkIcon, SectionHead, Sources } from './ui';

/** 처음에는 국내 8개와 웹 도구 앞부분까지만 펼쳐 두고, 거르기 시작하면 결과를 전부 보여 준다. */
const PREVIEW_ROWS = 12;

const OPTION_LABEL: Record<FacetKey, Record<string, string>> = {
  group: GROUP_LABEL,
  type: TYPE_LABEL,
  region: REGION_LABEL,
  access: ACCESS_LABEL,
  cbom: CBOM_LABEL,
};

const SELECTS: readonly { key: Exclude<FacetKey, 'group'>; label: string }[] = [
  { key: 'type', label: '보는 곳' },
  { key: 'region', label: '지역' },
  { key: 'access', label: '비용·제공 방식' },
  { key: 'cbom', label: 'CBOM' },
];

const SORTS: readonly { key: SortKey; label: string }[] = [
  { key: 'group', label: '묶음순' },
  { key: 'recent', label: '최근 소식순' },
  { key: 'name', label: '이름순' },
];

interface Props {
  filters: Filters;
  onFilters: (next: Filters) => void;
  openIds: ReadonlySet<string>;
  onToggleOpen: (id: string) => void;
  picks: readonly string[];
  onTogglePick: (id: string) => void;
  showAll: boolean;
  onShowAll: () => void;
  onShare: () => void;
}

export function Registry(props: Props) {
  const { filters, onFilters, showAll, onShowAll, onShare } = props;
  const rows = applyFilters(TOOLS, filters);
  const filtered = isFiltered(filters);
  const collapsed = !filtered && !showAll && rows.length > PREVIEW_ROWS;
  const set = (patch: Partial<Filters>) => onFilters({ ...filters, ...patch });

  return (
    <section id="registry" className="wrap section">
      <SectionHead title={`전체 도구 ${TOOLS.length}개, 조건으로 걸러 보기`}>
        <p className="no-print">행을 펼치면 확인된 사실과 회사 발표를 나눠서 볼 수 있습니다. 세 개까지 골라 나란히 비교할 수 있습니다.</p>
      </SectionHead>

      <div className="filters no-print">
        <div className="tabs" role="group" aria-label="묶음">
          {[null, ...FACET_OPTIONS.group].map((g) => (
            <button key={g ?? 'all'} type="button" aria-pressed={filters.group === g} onClick={() => set({ group: g })}>
              {g ? GROUP_LABEL[g] : '전체'} <span className="n">{facetCount(TOOLS, filters, 'group', g)}</span>
            </button>
          ))}
        </div>
        <div className="controls">
          <label className="field field-search">
            <span>검색</span>
            <input
              id="tool-search"
              type="search"
              value={filters.q}
              maxLength={80}
              placeholder="이름, 회사, KpqC, SARIF…"
              onChange={(e) => set({ q: e.target.value })}
            />
          </label>
          {SELECTS.map(({ key, label }) => (
            <label key={key} className={`field${filters[key] ? ' is-set' : ''}`}>
              <span>{label}</span>
              <select
                id={`facet-${key}`}
                value={filters[key] ?? ''}
                onChange={(e) => {
                  const value = FACET_OPTIONS[key].find((o) => o === e.target.value) ?? null;
                  set({ [key]: value });
                }}
              >
                <option value="">전체</option>
                {FACET_OPTIONS[key].map((o) => (
                  <option key={o} value={o}>
                    {OPTION_LABEL[key][o]} ({facetCount(TOOLS, filters, key, o)})
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className="field">
            <span>정렬</span>
            <select
              id="sort"
              value={filters.sort}
              onChange={(e) => set({ sort: SORTS.find((s) => s.key === e.target.value)?.key ?? 'group' })}
            >
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="result-bar">
        <p aria-live="polite">
          <strong>{rows.length}개</strong>
          {filtered && <span className="active-filters"> {describe(filters)}</span>}
        </p>
        {filtered && (
          <span className="result-actions no-print">
            <button type="button" className="linkish" onClick={onShare}>
              이 결과 링크 복사
            </button>
            <button type="button" className="linkish" onClick={() => onFilters({ ...EMPTY_FILTERS, sort: filters.sort })}>
              조건 지우기
            </button>
          </span>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="empty">
          <p>조건에 맞는 도구가 없습니다.</p>
          <button type="button" className="btn" onClick={() => onFilters(EMPTY_FILTERS)}>
            조건 모두 지우기
          </button>
        </div>
      ) : (
        <table className="tools">
          <thead>
            <tr>
              <th scope="col" className="no-print">
                비교
              </th>
              <th scope="col">도구</th>
              <th scope="col">보는 곳</th>
              <th scope="col">비용·제공 방식</th>
              <th scope="col">CBOM</th>
              <th scope="col">시점</th>
              <th scope="col" className="no-print">
                <span className="sr-only">펼치기</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => {
              const startsGroup = filters.sort === 'group' && !filters.group && rows[i - 1]?.group !== t.group;
              return (
                <Fragment key={t.id}>
                  {startsGroup && <GroupRow group={t.group} n={rows.filter((r) => r.group === t.group).length} hidden={collapsed && i >= PREVIEW_ROWS} />}
                  <ToolRow {...props} tool={t} hidden={collapsed && i >= PREVIEW_ROWS} />
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}

      {collapsed && (
        <p className="more no-print">
          <button type="button" className="btn" onClick={onShowAll}>
            나머지 {rows.length - PREVIEW_ROWS}개 더 보기
          </button>
        </p>
      )}
    </section>
  );
}

function describe(f: Filters): string {
  const parts = (Object.keys(OPTION_LABEL) as FacetKey[]).flatMap((key) => {
    const value = f[key];
    if (value === null) return [];
    const label = OPTION_LABEL[key][value] ?? '';
    return key === 'cbom' && value === 'unknown' ? [`CBOM ${label}`] : [label];
  });
  if (f.q.trim()) parts.push(`“${f.q.trim()}”`);
  return parts.join(', ');
}

/** 접힌 행도 인쇄할 때는 나와야 하므로 빼지 않고 화면에서만 숨긴다. */
const foldClass = (hidden: boolean) => (hidden ? ' is-folded' : '');

function GroupRow({ group, n, hidden }: { group: Group; n: number; hidden: boolean }) {
  return (
    <tr className={`group-row${foldClass(hidden)}`}>
      <th scope="rowgroup" colSpan={7}>
        {GROUP_LABEL[group]} <span className="n">{n}</span>
      </th>
    </tr>
  );
}

function ToolRow({ tool: t, hidden, openIds, onToggleOpen, picks, onTogglePick }: Props & { tool: Tool; hidden: boolean }) {
  const open = openIds.has(t.id);
  const picked = picks.includes(t.id);
  const detailId = `detail-${t.id}`;
  const claims = t.facts.filter((f) => f.mark === 'claim').length;
  return (
    <>
      <tr id={`tool-${t.id}`} className={`tool${open ? ' is-open' : ''}${foldClass(hidden)}`}>
        <td className="c-pick no-print">
          <input
            type="checkbox"
            id={`pick-${t.id}`}
            checked={picked}
            aria-label={`${t.name} 비교에 담기`}
            title={!picked && picks.length >= MAX_PICKS ? `비교는 ${MAX_PICKS}개까지` : undefined}
            onChange={() => onTogglePick(t.id)}
          />
        </td>
        <td className="c-name">
          <button type="button" className="tool-name" aria-expanded={open} aria-controls={detailId} onClick={() => onToggleOpen(t.id)}>
            {t.name}
          </button>
          <span className="tool-maker">{t.maker}</span>
          <span className="tool-summary">{t.summary}</span>
        </td>
        <td className="c-type" data-label="보는 곳">
          <span className="chips">
            {t.types.map((k) => (
              <span key={k} className="chip">
                {TYPE_SHORT[k]}
              </span>
            ))}
          </span>
        </td>
        <td className="c-access" data-label="비용·제공">
          <span className={`access access-${t.access}`}>{ACCESS_LABEL[t.access]}</span>
          {t.accessText && <span className="sub">{t.accessText}</span>}
        </td>
        <td className="c-cbom" data-label="CBOM">
          {t.cbom.length > 0 ? (
            <span>{t.cbomText}</span>
          ) : (
            <span className="unknown">
              <MarkIcon mark="none" label={false} />
              {t.cbomText}
            </span>
          )}
        </td>
        <td className="c-date" data-label="시점">
          {t.date ? (
            <>
              {t.date.iso && <time dateTime={t.date.iso}>{t.date.iso.replaceAll('-', '.')}</time>}
              <span className="sub">{t.date.text}</span>
            </>
          ) : (
            <span className="unknown">
              <MarkIcon mark="none" label={false} />
              확인 안 됨
            </span>
          )}
        </td>
        <td className="c-open no-print">
          <button type="button" className="expander" aria-expanded={open} aria-controls={detailId} onClick={() => onToggleOpen(t.id)}>
            <span className="sr-only">{t.name} 근거 보기</span>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="m3.5 6 4.5 4.5L12.5 6" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
        </td>
      </tr>
      {open && (
        <tr id={detailId} className={`tool-detail${foldClass(hidden)}`}>
          <td className="no-print" />
          <td colSpan={6}>
            <FactList facts={t.facts} />
            {claims === t.facts.length && <p className="footnote">이 도구는 회사 발표나 보도 외에 따로 확인한 문서가 없습니다.</p>}
            <Sources sources={t.sources} />
          </td>
        </tr>
      )}
    </>
  );
}
