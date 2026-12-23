import { ArrowRight, ClipboardCheck, Eye, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AgilityPillar, Arch } from '../types/simulator';
import { ARCH, ARCHS, FOUNDATION, FRICTIONS, cx, type Friction } from './theme';

/*
 * 표지 가운데 그림. 바깥에서 받는 값이 없고 부모의 폭을 그대로 채운다.
 * 가운데 줄이 네 걸림돌, 왼쪽 회색 판과 오른쪽 파란 판이 두 방식의 대답이다.
 * 왼쪽·오른쪽 자리와 색은 비교 화면의 두 칸과 같다.
 */

const ROW = 'grid grid-cols-2 gap-x-2 md:grid-cols-[minmax(0,1fr)_216px_minmax(0,1fr)] md:gap-x-0';

const PANEL: Record<Arch, string> = {
  simple: 'bg-[#46556c] md:col-start-1 md:row-start-1',
  agile: 'bg-agile md:col-start-3 md:row-start-1',
};

export function CoverVisual() {
  return (
    <div>
      <div className={ROW}>
        {ARCHS.map((arch) => (
          <div
            key={arch}
            className={cx(
              PANEL[arch],
              'rounded-xl px-3 py-2.5 md:rounded-b-none md:px-5 md:py-[clamp(0.5rem,1.6vh,1rem)]',
            )}
          >
            <h2 className="text-15 font-bold tracking-tight sm:text-[22px] sm:leading-8">
              {ARCH[arch].label}
            </h2>
            <p className="mt-0.5 text-xs leading-[18px] text-white/90 sm:text-sm sm:leading-5">
              {ARCH[arch].gist}
            </p>
          </div>
        ))}
      </div>

      <ol>
        {FRICTIONS.map((friction, index) => (
          <li key={friction.id} className={cx(ROW, 'mt-3.5 gap-y-1.5 md:mt-0')}>
            <Spine friction={friction} number={index + 1} />
            {ARCHS.map((arch) => (
              <div
                key={arch}
                className={cx(
                  PANEL[arch],
                  'flex items-center rounded-xl md:rounded-none md:border-t md:border-white/20 md:px-3',
                  friction.handsOn
                    ? 'p-1.5 md:h-[clamp(70px,10.5vh,100px)]'
                    : 'px-3 py-2.5 md:h-[clamp(46px,7vh,64px)] md:px-5',
                  index === FRICTIONS.length - 1 && 'md:rounded-b-xl',
                )}
              >
                <span className="sr-only">{ARCH[arch].label}: </span>
                <Answer friction={friction} arch={arch} />
              </div>
            ))}
          </li>
        ))}
      </ol>

      <p className="mt-3.5 rounded-lg border border-navy-line py-1.5 text-center text-13 text-navy-soft md:mt-2.5">
        바탕 · <span className="font-semibold">{FOUNDATION.name}</span>
      </p>
    </div>
  );
}

/** 걸림돌의 이름과, 이 앱에서 직접 보는지 요약에서 점검하는지. */
function Spine({ friction, number }: { friction: Friction; number: number }) {
  const { name, what, handsOn } = friction;
  const Icon = handsOn ? Eye : ClipboardCheck;
  return (
    <div className="col-span-2 flex flex-wrap items-center gap-x-2 md:col-span-1 md:col-start-2 md:row-start-1 md:flex-col md:flex-nowrap md:justify-center md:gap-y-0.5 md:text-center">
      <h3
        className={cx(
          'flex items-center gap-1.5 font-bold tracking-tight',
          handsOn ? 'text-lg leading-6 text-white md:text-xl' : 'text-15 leading-5 text-navy-soft',
        )}
      >
        <span
          className={cx(
            'tnum grid size-5 place-items-center rounded-full border text-xs tracking-normal',
            handsOn ? 'border-white bg-white text-navy' : 'border-navy-soft/70',
          )}
        >
          {number}
        </span>
        {name}
        {!handsOn && <span className="text-13 font-normal tracking-normal">{what}</span>}
      </h3>
      {handsOn && <p className="text-13 leading-[18px] text-white/90">{what}</p>}
      <p
        className={cx(
          'ml-auto flex items-center gap-1 text-xs leading-4 whitespace-nowrap md:ml-0',
          handsOn ? 'font-bold text-[#a9cdfb]' : 'text-navy-soft',
        )}
      >
        <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
        {handsOn ? '여기서 직접 확인' : '요약에서 점검'}
      </p>
    </div>
  );
}

/** 직접 확인하는 두 걸림돌은 흰 카드와 그림으로 띄우고, 나머지는 글로만 둔다. */
function Answer({ friction, arch }: { friction: Friction; arch: Arch }) {
  const picture = PICTURE[friction.id]?.[arch];
  if (!picture) return <p className="text-13 text-white/90 sm:text-15">{friction.answer[arch]}</p>;
  return (
    <div className="flex h-full w-full flex-col justify-center gap-1.5 rounded-lg bg-white px-2.5 py-2 text-ink md:h-[calc(100%-1.25rem)] md:flex-row md:items-center md:justify-start md:gap-4 md:px-4 md:py-0">
      <span aria-hidden className="flex h-7 w-[118px] shrink-0 items-center">
        {picture}
      </span>
      <p className="text-13 font-bold tracking-tight sm:text-base">{friction.answer[arch]}</p>
    </div>
  );
}

const CHIP = 'rounded-md border px-1.5 text-13 leading-6 font-bold whitespace-nowrap';
const EDIT = 'border-edit-line bg-edit-wash text-edit';

/** 비교 화면에서 쓰는 그림을 줄인 것. 주황은 양쪽 모두 ‘손대야 하는 곳’이다. */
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
