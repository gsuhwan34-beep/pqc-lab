import type { ContextFigure, Story } from '../data/news';
import { CONTEXT, STORIES } from '../data/news';
import { FactList, MarkLegend, SectionHead, SourceLink, Sources } from './ui';

export function Headlines({ onOpenTool }: { onOpenTool: (id: string) => void }) {
  return (
    <section id="headlines" className="wrap section print-brief">
      <SectionHead title="주요 소식 다섯 가지" />
      <MarkLegend />
      <div className="stories">
        {STORIES.map((s) => (
          <StoryCard key={s.id} story={s} onOpenTool={onOpenTool} />
        ))}
      </div>
      <ContextStrip />
    </section>
  );
}

function StoryCard({ story, onOpenTool }: { story: Story; onOpenTool: (id: string) => void }) {
  const { toolId } = story;
  return (
    <article className={`story story-${story.id}`}>
      <p className="story-meta">
        <strong>{story.kicker}</strong> {story.dateText}
      </p>
      <h3>
        <span>{story.title}</span>
      </h3>
      <p className="story-body">{story.body}</p>
      <FactList facts={story.facts} />
      <Sources sources={story.sources} />
      {story.more && (
        <a className="linkish no-print" href={story.more.href}>
          {story.more.label}
        </a>
      )}
      {toolId && (
        <button type="button" className="linkish no-print" onClick={() => onOpenTool(toolId)}>
          표에서 자세히
        </button>
      )}
    </article>
  );
}

function ContextStrip() {
  return (
    <div className="context">
      <h3 className="context-title">왜 지금 나오나</h3>
      <ul>
        {CONTEXT.map((c) => (
          <li key={c.id}>
            <p className="context-value">{c.value}</p>
            <Figure figure={c.figure} />
            <p className="context-label">{c.label}</p>
            <p className="context-note">
              {c.note}. <SourceLink source={c.source} />
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 숫자 바로 아래 붙는 작은 도식. 값은 위 숫자와 아래 설명에 글로도 적혀 있어 화면 낭독기에서는 숨긴다. */
function Figure({ figure }: { figure: ContextFigure }) {
  switch (figure.kind) {
    case 'share':
      return (
        <div className="fig fig-share" aria-hidden="true">
          <span style={{ width: `${figure.percent}%` }} />
        </div>
      );
    case 'count':
      return (
        <div className="fig fig-count" aria-hidden="true">
          {Array.from({ length: figure.whole }, (_, i) => (
            <span key={i} className={i < figure.part ? 'on' : ''} />
          ))}
        </div>
      );
    case 'split':
      return (
        <div className="fig fig-split">
          {figure.parts.map((p) => (
            <span key={p.label} style={{ flexGrow: p.n }} title={`${p.label} ${p.n}개`}>
              <i aria-hidden="true" />
              {p.label} {p.n}
            </span>
          ))}
        </div>
      );
    case 'none':
      return null;
  }
}
