import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Phase } from '../types/simulator';
import { PHASE_COPY } from './plainCopy';
import type { Stage } from './theme';

/** 화면 아래에 항상 보이는 줄. 다음 버튼은 다음에 벌어질 일을 이름으로 알려 준다. */
export function NextBar({ phase, onGo }: { phase: Phase; onGo: (stage: Stage) => void }) {
  const previous = phase === 0 ? undefined : ((phase - 1) as Phase);
  return (
    <div className="no-print sticky bottom-0 z-30 border-t border-edge bg-surface">
      <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-3 px-4 py-2 short:py-1.5 sm:px-6">
        {previous === undefined ? (
          <span />
        ) : (
          <button
            type="button"
            onClick={() => onGo(previous)}
            className="-ml-2 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted transition-colors hover:bg-wash hover:text-ink"
          >
            <ArrowLeft aria-hidden className="size-4" strokeWidth={2.25} />
            <span className="max-[380px]:sr-only">이전</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onGo((phase + 1) as Stage)}
          className="group inline-flex h-10 min-w-0 items-center gap-2 rounded-lg bg-navy px-4 text-sm font-bold text-white transition-colors hover:bg-navy-raised max-[380px]:px-3 max-[380px]:text-13 sm:px-5 sm:text-15"
        >
          <span className="truncate">{PHASE_COPY[phase].next}</span>
          <ArrowRight
            aria-hidden
            className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
            strokeWidth={2.5}
          />
        </button>
      </div>
    </div>
  );
}
