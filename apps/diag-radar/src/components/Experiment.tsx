import { EXPERIMENT, THREE_QUESTIONS } from '../data/guide';
import { SectionHead, SourceLink } from './ui';

const { servers, pqcServers, tools, cbomAlgorithms, cbomPqc, views, others, source } = EXPERIMENT;

export function Experiment() {
  return (
    <section id="experiment" className="wrap section print-brief">
      <SectionHead title="“PQC 없음”은 도구가 못 본 것일 수 있다">
        <p>
          12월 21일 공개된 논문이 정답을 아는 서버 구성 {servers}종으로 점검 도구 {tools}개를 시험했습니다. 아직 초기 공개본입니다.{' '}
          <SourceLink source={source} />
        </p>
      </SectionHead>

      <div className="exp">
        <div className="exp-board">
          <h3 className="exp-title">PQC 키 교환이 확인된 서버 구성</h3>
          {views.map((v) => (
            <div key={v.id} className={`exp-row exp-${v.id}`}>
              <p className="exp-label">{v.label}</p>
              <div className="dots" aria-hidden="true">
                {Array.from({ length: servers }, (_, i) => (
                  <span key={i} className={i < v.found ? 'on' : i < pqcServers ? 'missed' : ''} />
                ))}
              </div>
              <p className="exp-count">
                <strong>{v.found}</strong>
                <span> / {servers}</span>
              </p>
              <p className="sr-only">{v.caption}</p>
            </div>
          ))}
          <ul className="dots dots-key" aria-hidden="true">
            <li>
              <span className="on" /> 찾음
            </li>
            <li>
              <span className="missed" /> 있는데 놓침
            </li>
            <li>
              <span /> PQC 키 교환이 없는 구성
            </li>
          </ul>
          <p className="footnote">논문 본문의 합계로 그렸습니다. 점의 순서는 특정 서버를 뜻하지 않습니다.</p>
        </div>

        <div className="exp-side">
          <h3>합친 CBOM에서도 빠졌다</h3>
          <p>
            스캔 결과를 하나로 합친 CBOM에는 알고리즘이 {cbomAlgorithms}건 있었지만 PQC 알고리즘은 {cbomPqc}건이었습니다.
          </p>
          <h3>잘 맞힌 도구도 있다</h3>
          <dl>
            {others.map((o) => (
              <div key={o.name}>
                <dt>{o.name}</dt>
                <dd>{o.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="questions">
        <h3>결과를 읽을 때는 세 질문을 따로 보세요</h3>
        <ul>
          {THREE_QUESTIONS.map((q) => (
            <li key={q.q}>
              <strong>{q.q}</strong>
              <span>{q.a}</span>
            </li>
          ))}
        </ul>
        <p>하나가 “예”라도 나머지는 따로 확인해야 합니다. 도구마다 답하는 질문이 다릅니다.</p>
      </div>
    </section>
  );
}
