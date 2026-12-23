import type { ReactNode } from 'react';
import type { Arch, NodeMeta, PhaseSnapshot } from '../types/simulator';
import {
  ARCH,
  ARCHS,
  IMPACT,
  NODE,
  RESPONSE,
  cx,
  responseScope,
  splitLayers,
  type ResponseKind,
  type Selection,
} from './theme';
import { ArchSwatch, SectionHeading } from './ui';

interface ResponseComparisonStripProps {
  snapshot: PhaseSnapshot;
  nodes: NodeMeta[];
  onSelect: (selection: Selection) => void;
}

/** 이 단계를 실제로 처리하려면 어디를 고쳐야 하는지 두 구조를 나란히 보여준다. */
export function ResponseComparisonStrip({
  snapshot,
  nodes,
  onSelect,
}: ResponseComparisonStripProps) {
  return (
    <section aria-label="대응 범위">
      <SectionHeading title="대응 범위" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {ARCHS.map((arch) => (
          <ResponseCard
            key={arch}
            arch={arch}
            snapshot={snapshot}
            nodes={nodes}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}

const HEADLINE: Record<ResponseKind, string> = {
  edit: '코드·스키마 수정 필요 서비스',
  build: '초기 분리 설계·구축 대상 서비스',
  policy: '코드·스키마 수정 필요 서비스',
  none: '코드·스키마 수정 필요 서비스',
};

function ResponseCard({
  arch,
  snapshot,
  nodes,
  onSelect,
}: ResponseComparisonStripProps & { arch: Arch }) {
  const summary = snapshot.summaries[arch];
  const { services } = splitLayers(nodes);
  const { kind, touched } = responseScope(snapshot, arch, services);
  const response = RESPONSE[kind];
  const shared = nodes.filter((node) => summary.sharedConstraintNodes.includes(node.id));

  return (
    <article className={cx('panel min-w-0 px-4 py-4 sm:px-5', response.tone)}>
      <h3 className="flex items-center gap-2 text-13 font-medium text-soft">
        <ArchSwatch arch={arch} />
        {ARCH[arch].short}
      </h3>

      <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          <p className="text-xs text-muted">{HEADLINE[kind]}</p>
          <p className="mt-0.5 flex items-baseline gap-2">
            <span
              className={cx(
                'text-[34px] leading-10 font-bold tracking-tight',
                kind === 'none' ? 'text-soft' : 'text-(color:--tone)',
              )}
            >
              {touched.length}곳
            </span>
            <span className="text-13 text-muted">/ {services.length}개 서비스</span>
          </p>
        </div>
        <div className="min-w-0 flex-1 basis-64">
          {touched.length === 0 && (
            <p className="mb-1.5 text-13 font-semibold text-(color:--tone)">{response.caption}</p>
          )}
          <ul className="flex flex-wrap gap-1.5">
            {services.map((node) => {
              const hit = touched.includes(node.id);
              return (
                <li key={node.id}>
                  <button
                    type="button"
                    onClick={() => onSelect({ nodeId: node.id, arch })}
                    title={snapshot.nodes[node.id][arch].actionSummary}
                    className={cx(
                      hit && IMPACT[snapshot.nodes[node.id][arch].impact].tone,
                      'inline-flex h-7 items-center rounded-md border px-2 text-xs font-medium whitespace-nowrap transition-colors',
                      hit
                        ? 'border-(color:--tone)/45 bg-(--tone)/14 text-ink hover:border-(color:--tone)'
                        : 'border-line text-muted hover:border-edge hover:text-soft',
                    )}
                  >
                    {NODE[node.id].short}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <dl className="mt-4 divide-y divide-line border-t border-line">
        <Fact term="대응 성격">{summary.responseProfile}</Fact>
        <Fact term="핵심 병목">{summary.bottleneck}</Fact>
        <Fact term="양쪽 공통 물리 제약">
          {shared.length === 0 ? (
            <span className="text-muted">이 단계에는 없음</span>
          ) : (
            <span className="flex flex-wrap gap-1.5">
              {shared.map((node) => (
                <span
                  key={node.id}
                  className={cx(
                    IMPACT.shared_infra.tone,
                    'inline-flex items-center rounded-md border border-(color:--tone)/35 bg-(--tone)/12 px-2 text-xs leading-[22px] font-medium text-ink',
                  )}
                >
                  {node.name}
                </span>
              ))}
            </span>
          )}
        </Fact>
      </dl>
    </article>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-0.5 py-2.5 last:pb-0 sm:grid-cols-[124px_minmax(0,1fr)]">
      <dt className="text-13 text-muted">{term}</dt>
      <dd className="text-13 text-ink">{children}</dd>
    </div>
  );
}
