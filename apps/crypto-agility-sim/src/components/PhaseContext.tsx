import type { Evidence, PhaseMeta } from '../types/simulator';
import { EvidencePopover } from './EvidencePopover';
import { IMPACT } from './theme';
import { ToneBadge } from './ui';

/** 타임라인 바로 아래에서 '무엇을, 왜' 바꾸는 단계인지 알려준다. */
export function PhaseContext({ meta, evidence }: { meta: PhaseMeta; evidence: Evidence[] }) {
  return (
    <section
      aria-label="현재 단계"
      className="flex items-start justify-between gap-x-6 gap-y-3 py-5 max-sm:flex-col"
    >
      <div className="min-w-0" aria-live="polite">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h2 className="text-xl leading-7 font-bold tracking-tight text-ink">{meta.title}</h2>
          {meta.isAssumption && (
            <ToneBadge tone={IMPACT.code_redeploy.tone} className="border-dashed">
              {meta.assumptionBadge ?? '가정 시나리오'}
            </ToneBadge>
          )}
        </div>
        <p className="mt-1 text-sm text-soft">{meta.summary}</p>
        <p className="mt-0.5 text-13 text-muted">{meta.triggerContext}</p>
      </div>
      <EvidencePopover key={meta.phase} evidence={evidence} note={meta.referenceNote} />
    </section>
  );
}
