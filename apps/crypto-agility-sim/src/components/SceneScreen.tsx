import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Phase } from '../types/simulator';
import { ART_PANEL, SceneArt, type Beat } from './SceneArt';
import { ASSUMED_LABEL, SCENE_COPY } from './plainCopy';
import { ARCHS } from './theme';
import { StageButton } from './ui';

const BEATS: { beat: Beat; delay: string }[] = [
  { beat: 'now', delay: '0ms' },
  { beat: 'event', delay: '320ms' },
  { beat: 'todo', delay: '640ms' },
];

/** 비교에 들어가기 전에 보는 한 장면. 무슨 일이 생겼는지만 보여주고, 할 일은 버튼 하나다. */
export function SceneScreen({ phase, onEnter }: { phase: Phase; onEnter: () => void }) {
  const copy = SCENE_COPY[phase];
  // 장면이 바뀌면 화면 낭독기도 새 제목부터 읽는다.
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);
  return (
    <main className="on-navy flex flex-1 flex-col bg-navy px-4 text-white sm:px-6">
      <div className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col justify-center gap-[clamp(1.25rem,4.4vh,2.75rem)] pt-[clamp(1.25rem,4vh,2.5rem)] lg:pb-[clamp(1.25rem,5vh,3.5rem)] low:gap-4 low:py-4">
        <h1
          ref={titleRef}
          tabIndex={-1}
          className="text-center text-[30px] leading-tight font-bold tracking-tight outline-none sm:text-[clamp(36px,5.6vh,52px)]"
        >
          {copy.title}
        </h1>
        <ol className="grid grid-cols-1 gap-x-14 gap-y-12 max-lg:mx-auto max-lg:w-full max-lg:max-w-[440px] lg:grid-cols-3">
          {BEATS.map(({ beat, delay }, index) => (
            <li key={beat} className="animate-beat" style={{ animationDelay: delay }}>
              <div className={ART_PANEL(beat)}>
                <SceneArt scene={phase} beat={beat} />
                {index > 0 && (
                  <ArrowRight
                    aria-hidden
                    className="absolute bottom-full left-1/2 mb-2 size-8 -translate-x-1/2 rotate-90 text-white lg:top-1/2 lg:right-full lg:bottom-auto lg:left-auto lg:mr-3 lg:mb-0 lg:translate-x-0 lg:-translate-y-1/2 lg:rotate-0"
                    strokeWidth={2.75}
                  />
                )}
              </div>
              <p className="mt-4 flex items-center justify-center gap-2 text-15 font-semibold text-navy-soft">
                {copy.labels[beat]}
                {beat === 'event' && copy.assumed && (
                  <span className="rounded border border-dashed border-navy-soft/70 px-1.5 text-xs leading-5 font-medium">
                    {ASSUMED_LABEL}
                  </span>
                )}
              </p>
              <Caption text={copy[beat]} />
            </li>
          ))}
        </ol>
        <div className="flex justify-center max-lg:sticky max-lg:bottom-0 max-lg:-mx-4 max-lg:border-t max-lg:border-navy-line max-lg:bg-navy max-lg:py-3 sm:max-lg:-mx-6">
          <StageButton onClick={onEnter}>{copy.enter}</StageButton>
        </div>
      </div>
    </main>
  );
}

const CAPTION =
  'text-center text-xl leading-8 font-bold tracking-tight text-balance xl:text-[22px] min-[87rem]:text-2xl';

/** 두 회사의 선택이 갈리면 그림 속 왼쪽·오른쪽 회사 바로 아래에 한 문장씩 놓는다. */
function Caption({ text }: { text: (typeof SCENE_COPY)[Phase]['todo'] }) {
  if (typeof text === 'string') return <p className={`mt-0.5 ${CAPTION}`}>{text}</p>;
  return (
    <div className="mt-0.5 grid grid-cols-2 gap-x-2 px-3 sm:px-4">
      {ARCHS.map((arch) => (
        <p key={arch} className={CAPTION}>
          {text[arch]}
        </p>
      ))}
    </div>
  );
}
