import type { Evidence, PhaseMeta } from '../types/simulator';
import { EvidencePopover } from './EvidencePopover';

interface PhaseContextProps {
  meta: PhaseMeta;
  evidence: Evidence[];
  /** 좁은 화면에서만 헤더 대신 여기에 노출된다. */
  onUnlockAll?: () => void;
}

/** 타임라인 바로 아래의 단계 맥락. 단계를 넘겨도 아래 콘텐츠가 밀리지 않게 줄 수를 고정한다. */
export function PhaseContext({ meta, evidence, onUnlockAll }: PhaseContextProps) {
  return (
    <section aria-label="현재 단계" className="pt-5 pb-4">
      <p className="mb-3 text-xs text-muted sm:hidden">
        같은 전환을 두 구조에 적용하고 변경 범위를 비교합니다.
      </p>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1" aria-live="polite">
        <span className="font-mono text-xs font-medium text-muted">Phase {meta.phase}</span>
        <h2 className="text-lg leading-7 font-semibold tracking-tight text-ink">{meta.title}</h2>
        {meta.isAssumption && (
          <span className="rounded border border-dashed border-slate-400 bg-white px-1.5 text-2xs leading-5 font-medium text-slate-700">
            {meta.assumptionBadge ?? '가정 시나리오'}
          </span>
        )}
        {onUnlockAll && (
          <button
            type="button"
            onClick={onUnlockAll}
            className="ml-auto text-xs text-muted underline underline-offset-4 sm:hidden"
          >
            전체 단계 열기
          </button>
        )}
      </div>
      <p className="mt-0.5 text-sm text-slate-700">{meta.summary}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <EvidencePopover key={meta.phase} evidence={evidence} />
        {meta.referenceNote && <p className="text-xs text-muted">{meta.referenceNote}</p>}
      </div>
    </section>
  );
}
