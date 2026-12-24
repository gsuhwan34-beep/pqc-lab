import { Fragment, useState } from 'react';
import type { Lane, MarketEvent } from '../data/news';
import { EDITION, EVENTS, LANE_LABEL } from '../data/news';
import { WEEKDAYS, shortDate, weekdayOf, weeksBetween } from '../lib/calendar';
import { SUMMARY } from '../lib/digest';
import { SourceLink } from './ui';

const WEEKS = weeksBetween(EVENTS[0]?.date ?? EDITION.asOf, EDITION.asOf);
const LANES = Object.keys(LANE_LABEL) as Lane[];
const LATEST = EVENTS.find((e) => e.id === 'raon') ?? EVENTS[0];

export function Lead({ onOpenTool }: { onOpenTool: (id: string) => void }) {
  return (
    <section className="lead wrap" aria-labelledby="lead-title">
      <div className="lead-text">
        <h1 id="lead-title">
          12월, <mark>무료 PQC 진단툴</mark>이 잇따라 나왔다
        </h1>
        <ul className="lead-points">
          {SUMMARY.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p className="cta no-print">
          <a className="btn btn-primary" href="#registry">
            전체 도구 걸러 보기
          </a>
          <a className="btn" href="#trio">
            국내 3종 비교
          </a>
        </p>
      </div>
      <NewsCalendar onOpenTool={onOpenTool} />
    </section>
  );
}

function NewsCalendar({ onOpenTool }: { onOpenTool: (id: string) => void }) {
  const [lane, setLane] = useState<Lane | null>(null);
  const [selected, setSelected] = useState<MarketEvent | undefined>(LATEST);

  return (
    <div className="cal">
      <div className="cal-head">
        <h2>한 달 동안 나온 소식 {EVENTS.length}건</h2>
        <div className="lanes no-print" role="group" aria-label="달력에서 강조할 소식">
          <button type="button" aria-pressed={lane === null} onClick={() => setLane(null)}>
            전체
          </button>
          {LANES.map((l) => (
            <button key={l} type="button" aria-pressed={lane === l} onClick={() => setLane(lane === l ? null : l)}>
              {LANE_LABEL[l]} {EVENTS.filter((e) => e.lane === l).length}
            </button>
          ))}
        </div>
      </div>

      <div className="cal-grid">
        {WEEKDAYS.map((w) => (
          <span key={w} className="cal-weekday" aria-hidden="true">
            {w}
          </span>
        ))}
        {WEEKS.flat().map((d, i) => {
          const events = EVENTS.filter((e) => e.date === d.iso);
          const future = d.iso > EDITION.asOf;
          const classes = ['cal-day', events.length ? 'has-events' : 'is-quiet', future ? 'is-future' : ''];
          return (
            <div key={d.iso} className={classes.join(' ')}>
              <time dateTime={d.iso} className="cal-date">
                <span className={`cal-month${i === 0 || d.day === 1 ? ' is-first' : ''}`}>{d.month}.</span>
                {d.day}
                <span className="cal-dow"> {weekdayOf(d.iso)}</span>
                {d.iso === EDITION.asOf && <span className="cal-today">기준일</span>}
              </time>
              {events.map((e) => (
                <Fragment key={e.id}>
                  <button
                    type="button"
                    className={`cal-event lane-${e.lane}${lane && lane !== e.lane ? ' is-dim' : ''}`}
                    aria-pressed={selected?.id === e.id}
                    onClick={() => setSelected(e)}
                  >
                    <span className="sr-only">{LANE_LABEL[e.lane]} </span>
                    {e.short}
                  </button>
                  {selected?.id === e.id && (
                    <div className="cal-inline">
                      <EventDetail event={e} onOpenTool={onOpenTool} />
                    </div>
                  )}
                </Fragment>
              ))}
            </div>
          );
        })}
      </div>
      <p className="cal-key">
        <mark>노란 표시</mark>는 국내 소식입니다. <span className="no-print">소식을 누르면 내용이 나옵니다.</span>
      </p>

      {selected && (
        <div className="cal-detail" aria-live="polite">
          <p className="cal-detail-meta">
            {shortDate(selected.date)} <span>{LANE_LABEL[selected.lane]}</span>
          </p>
          <div>
            <EventDetail event={selected} onOpenTool={onOpenTool} />
          </div>
        </div>
      )}
    </div>
  );
}

/** 넓은 화면에서는 달력 아래에, 좁은 화면에서는 누른 소식 바로 밑에 나온다. */
function EventDetail({ event, onOpenTool }: { event: MarketEvent; onOpenTool: (id: string) => void }) {
  const { toolId } = event;
  return (
    <>
      <h3>{event.title}</h3>
      <p>{event.body}</p>
      <p className="cal-detail-links">
        <SourceLink source={event.source} />
        {toolId && (
          <button type="button" className="linkish no-print" onClick={() => onOpenTool(toolId)}>
            표에서 자세히
          </button>
        )}
      </p>
    </>
  );
}
