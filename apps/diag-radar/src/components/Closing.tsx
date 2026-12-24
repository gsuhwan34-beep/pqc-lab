import { CBOM_TASKS, LIMITS, REFERENCES, SCAPE_SOURCE, TRY_NOW } from '../data/guide';
import { EDITION } from '../data/news';
import { MarkLegend, SectionHead, SourceLink } from './ui';

export function Handy() {
  return (
    <section className="wrap section handy" aria-label="바로 써 보기">
      <div>
        <h2>가볍게 써 본다면</h2>
        <ul className="try">
          {TRY_NOW.map((t) => (
            <li key={t.how}>
              <strong>{t.how}</strong>
              <span>{t.what}</span>
              <SourceLink source={t.link} />
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h2>CBOM 파일을 이미 받았다면</h2>
        <dl className="tasks">
          {CBOM_TASKS.map((t) => (
            <div key={t.task}>
              <dt>{t.task}</dt>
              <dd>
                {t.tools.map((s) => (
                  <SourceLink key={s.url} source={s} />
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <p className="footnote">
          CBOM 파일만으로 실제 시스템의 암호를 얼마나 쉽게 바꿀 수 있는지까지 판정할 수 있다는 근거는 찾지 못했습니다.
        </p>
      </div>
    </section>
  );
}

export function SourcesSection() {
  return (
    <section id="sources" className="wrap section print-brief">
      <SectionHead title="출처와 한계" />
      <div className="sources-grid">
        <div>
          <h3>이 자료를 읽을 때</h3>
          <ul className="limits">
            {LIMITS.map((l) => (
              <li key={l}>{l}</li>
            ))}
            <li className="limits-src">
              S-CAPE 보도: <SourceLink source={SCAPE_SOURCE} />
            </li>
          </ul>
        </div>
        <div className="refs">
          <h3>더 찾아볼 자료</h3>
          <ul>
            {REFERENCES.map((r) => (
              <li key={r.url}>
                <SourceLink source={r} />
                <span>{r.note}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <MarkLegend />
      <p className="colophon">
        {EDITION.title}, {EDITION.asOfText}. 도구 이름과 상표는 각 회사와 프로젝트의 것입니다.
      </p>
    </section>
  );
}
