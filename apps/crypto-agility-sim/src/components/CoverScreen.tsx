import { ArrowRight } from 'lucide-react';
import { CoverVisual } from './CoverVisual';

interface CoverScreenProps {
  onStart: () => void;
  onSummary: () => void;
}

/** 표지: 질문 하나, 그림 하나, 시작 버튼 하나. */
export function CoverScreen({ onStart, onSummary }: CoverScreenProps) {
  return (
    <div className="on-navy flex min-h-dvh flex-col bg-navy px-4 text-white sm:px-6">
      <p className="mx-auto w-full max-w-[1432px] py-3 text-base font-bold tracking-tight lg:py-3.5 lg:text-lg">
        암호 전환 시뮬레이터
      </p>
      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col items-center justify-center gap-[clamp(1.25rem,4vh,2.5rem)] pt-1 pb-[clamp(1rem,4vh,3rem)]">
        <h1 className="text-center text-[27px] leading-[1.35] font-bold tracking-tight sm:text-[clamp(32px,4.8vh,42px)]">
          <span className="block lg:inline">암호를 바꾸려면 </span>
          <span className="block lg:inline">무엇이 준비돼 있어야 할까?</span>
        </h1>
        <div className="w-full">
          <CoverVisual />
        </div>
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={onStart}
            className="group inline-flex h-13 items-center gap-2 rounded-xl bg-white px-8 text-lg font-bold text-navy transition-colors hover:bg-agile-wash"
          >
            상황 시작
            <ArrowRight
              aria-hidden
              className="size-5 transition-transform group-hover:translate-x-0.5"
              strokeWidth={2.5}
            />
          </button>
          <button
            type="button"
            onClick={onSummary}
            className="h-9 rounded-lg px-3 text-sm font-medium text-navy-soft underline-offset-4 hover:text-white hover:underline"
          >
            요약 바로 보기
          </button>
        </div>
      </main>
    </div>
  );
}
