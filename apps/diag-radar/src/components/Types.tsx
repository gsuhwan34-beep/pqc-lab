import type { TypeCard } from '../data/guide';
import { TYPE_CARDS } from '../data/guide';
import { TOOLS } from '../data/tools';
import type { ToolType } from '../data/types';
import { TYPE_LABEL } from '../data/types';
import { SectionHead } from './ui';

const countOf = (type: ToolType) => TOOLS.filter((t) => t.types.includes(type)).length;

/** 카드 위에 그리는 경로 조각. 세 조각이 옆으로 이어져 사용자부터 소스코드까지 한 줄이 된다. */
const PATH: Record<TypeCard['type'], { node: string; wire?: string; look: 'node' | 'wire' } | null> = {
  conn: { node: '사용자', wire: 'TLS · SSH 접속', look: 'wire' },
  file: { node: '서버와 이미지', wire: '배포', look: 'node' },
  code: { node: '소스코드', look: 'node' },
  suite: null,
};

export function Types({ onPickType }: { onPickType: (type: ToolType) => void }) {
  return (
    <section id="types" className="wrap section">
      <SectionHead title="진단툴은 보는 곳에 따라 네 종류">
        <p>
          이름은 비슷해도 들여다보는 곳이 다릅니다. 노란 표시가 각 도구가 보는 곳입니다. 여러 곳을 보는 도구는 종류마다 한 번씩
          셌습니다.
        </p>
      </SectionHead>

      <div className="types">
        {TYPE_CARDS.map((c) => (
          <TypeItem key={c.type} card={c} onPick={onPickType} />
        ))}
      </div>

      <div className="cbom-note">
        <h3>CBOM은 도구가 아니라 결과물</h3>
        <p>
          스캔 결과를 적은 암호 자산 목록 파일입니다. 주로 CycloneDX 형식을 씁니다. 이 파일을 읽고, 검사하고, 비교하는 도구는 따로
          있습니다.
        </p>
        <button type="button" className="btn no-print" onClick={() => onPickType('cbom')}>
          CBOM 판독·관리 도구 {countOf('cbom')}개 보기
        </button>
      </div>
    </section>
  );
}

function TypeItem({ card, onPick }: { card: TypeCard; onPick: (t: ToolType) => void }) {
  const path = PATH[card.type];
  return (
    <article className={`type type-${card.type}`}>
      {path && (
        <p className="path" aria-hidden="true">
          <span className={`node${path.look === 'node' ? ' is-look' : ''}`}>{path.node}</span>
          {path.wire && (
            <span className="wire">
              <span className={path.look === 'wire' ? 'is-look' : ''}>{path.wire}</span>
            </span>
          )}
        </p>
      )}
      <div className="type-head">
        <h3>{TYPE_LABEL[card.type]}</h3>
        <p className="type-question">{card.question}</p>
      </div>
      <dl>
        <div>
          <dt>보는 것</dt>
          <dd>{card.sees}</dd>
        </div>
        <div>
          <dt>주의할 점</dt>
          <dd>{card.caution}</dd>
        </div>
        <div>
          <dt>예</dt>
          <dd>{card.examples}</dd>
        </div>
      </dl>
      <button type="button" className="btn no-print" onClick={() => onPick(card.type)}>
        {countOf(card.type)}개 보기
      </button>
    </article>
  );
}
