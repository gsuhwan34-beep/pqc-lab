import { ArrowRight, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AgilityPillar, Arch } from '../types/simulator';
import { ARCHS, ARCH_FILL, FRICTIONS, cx, type Friction } from './theme';
import { ArchTitle } from './ui';

/*
 * 표지 핵심 비교 그림. 가운데 4개 설명 줄을 없애고
 * 두 전환 방식의 차이를 직접 보여주는 핵심 2개 시각 카드만 깔끔하게 대조한다.
 */


const HANDS_ON = FRICTIONS.filter((friction) => friction.handsOn);

export function CoverVisual() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {ARCHS.map((arch) => (
        <section
          key={arch}
          className={cx(
            ARCH_FILL[arch],
            'flex flex-col gap-4 rounded-2xl p-5 sm:p-6',
            // 짙은 배경 위에서 숯색 판의 가장자리가 묻히지 않게 한다.
            arch === 'simple' && 'ring-1 ring-white/25',
          )}
        >
          <ArchTitle arch={arch} as="h2" />
          <ul className="space-y-2.5">
            {HANDS_ON.map((friction) => (
              <li key={friction.id}>
                <Answer friction={friction} arch={arch} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Answer({ friction, arch }: { friction: Friction; arch: Arch }) {
  const picture = PICTURE[friction.id]?.[arch];
  return (
    <div className="flex min-h-[76px] flex-col justify-center gap-2 rounded-xl bg-white px-4 py-3 text-ink sm:flex-row sm:items-center sm:justify-start sm:gap-4">
      {picture && (
        <span aria-hidden className="flex h-7 w-[118px] shrink-0 items-center">
          {picture}
        </span>
      )}
      <p className="text-15 font-bold tracking-tight sm:text-base">{friction.answer[arch]}</p>
    </div>
  );
}

const CHIP = 'rounded-md border px-1.5 text-13 leading-6 font-bold whitespace-nowrap';
const EDIT = 'border-edit-line bg-edit-wash text-edit';

const PICTURE: Partial<Record<AgilityPillar, Record<Arch, ReactNode>>> = {
  abstraction: {
    simple: <span className={cx(CHIP, EDIT, 'font-mono')}>sign('ES256')</span>,
    agile: (
      <>
        <span className={cx(CHIP, 'border-edge text-soft')}>“서명해 줘”</span>
        <ArrowRight className="mx-0.5 size-3.5 shrink-0 text-agile" strokeWidth={2.5} />
        <span className={cx(CHIP, EDIT, 'grid h-[26px] place-items-center')}>
          <SlidersHorizontal className="size-3.5" strokeWidth={2.5} />
        </span>
      </>
    ),
  },
  variableSizing: {
    simple: (
      <span className="relative h-full w-full">
        <span className="absolute inset-y-1 right-0 left-0 rounded-[4px] bg-spill" />
        <span className="absolute inset-y-1 left-0 w-[70%] rounded-l-[4px] bg-cargo" />
        <span className="absolute inset-y-0 left-0 w-[70%] rounded-md border-2 border-ink" />
      </span>
    ),
    agile: (
      <span className="relative h-full w-full">
        <span className="absolute inset-y-1 left-1 w-3 rounded-[3px] bg-cargo" />
        <span className="absolute inset-y-0 left-0 w-[70%] rounded-md border-2 border-ink" />
      </span>
    ),
  },
};
