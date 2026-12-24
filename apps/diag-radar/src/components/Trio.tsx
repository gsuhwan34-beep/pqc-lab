import { TRIO_COLUMNS, TRIO_ROWS } from '../data/guide';
import { MarkIcon, SectionHead, SourceLink } from './ui';

export function Trio() {
  return (
    <section id="trio" className="wrap section print-brief">
      <SectionHead title="국내 무료 3종, 무엇이 다른가">
        <p>셋 다 무료지만 하는 일이 다릅니다. 라온 열에 반원이 많은 것은 소개 문구 외에 직접 확인할 공개 자료가 적기 때문입니다.</p>
      </SectionHead>
      <div className="trio-scroll" tabIndex={0} role="region" aria-label="국내 3종 비교표">
        <table className="trio">
          <thead>
            <tr>
              <td />
              {TRIO_COLUMNS.map((c) => (
                <th key={c.toolId} scope="col">
                  <span className="trio-name">{c.name}</span>
                  <span className="trio-fit">{c.fit}</span>
                  <SourceLink source={c.link} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {TRIO_ROWS.map((r) => (
              <tr key={r.label}>
                <th scope="row">{r.label}</th>
                {r.cells.map((c, i) => (
                  <td key={TRIO_COLUMNS[i]?.toolId} className={`cell-${c.mark}`} data-tool={TRIO_COLUMNS[i]?.name}>
                    <MarkIcon mark={c.mark} />
                    <span>{c.text}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="footnote">
        라온은 CycloneDX 1.6, PQ-Proof는 1.7을 씁니다. 두 도구의 CBOM이 서로 읽히는지는 실제 파일로 확인해야 합니다.
      </p>
    </section>
  );
}
