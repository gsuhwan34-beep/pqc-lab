import type { ReactNode } from 'react';
import type { Fact, Mark, Source } from '../data/types';
import { MARK_HELP, MARK_LABEL } from '../data/types';

/** 채운 원 = 문서로 확인, 반원 = 회사 발표·보도, 빈 원 = 확인 안 됨. 흑백 인쇄에서도 구별된다. */
export function MarkIcon({ mark, label = true }: { mark: Mark; label?: boolean }) {
  return (
    <span className={`mark mark-${mark}`}>
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
        <circle cx="8" cy="8" r="6.2" fill={mark === 'doc' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
        {mark === 'claim' && <path d="M8 1.8a6.2 6.2 0 0 0 0 12.4z" fill="currentColor" />}
      </svg>
      {label && <span className="sr-only">{MARK_LABEL[mark]}: </span>}
    </span>
  );
}

export function MarkLegend() {
  return (
    <dl className="legend" aria-label="근거 표시 읽는 법">
      {(['doc', 'claim', 'none'] as const).map((m) => (
        <div key={m}>
          <dt>
            <MarkIcon mark={m} label={false} />
            {MARK_LABEL[m]}
          </dt>
          <dd>{MARK_HELP[m]}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FactList({ facts }: { facts: readonly Fact[] }) {
  return (
    <ul className="facts">
      {facts.map((f) => (
        <li key={f.text} className={`fact-${f.mark}`}>
          <MarkIcon mark={f.mark} />
          <span>{f.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function SourceLink({ source, children }: { source: Source; children?: ReactNode }) {
  return (
    <a className="src" href={source.url} target="_blank" rel="noopener noreferrer">
      {children ?? source.label}
      <svg className="src-arrow" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true">
        <path d="M2.5 1.5h6v6M8.2 1.8 1.6 8.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
      <span className="sr-only"> (새 창)</span>
      {source.unopened && <span className="src-note">검색 요약</span>}
    </a>
  );
}

export function Sources({ sources }: { sources: readonly Source[] }) {
  return (
    <p className="sources">
      <span className="sources-label">출처</span>
      {sources.map((s) => (
        <SourceLink key={s.url} source={s} />
      ))}
    </p>
  );
}

export function SectionHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="section-head">
      <h2>{title}</h2>
      {children && <div className="section-lede">{children}</div>}
    </header>
  );
}
