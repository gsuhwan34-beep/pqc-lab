import { LockKeyhole } from 'lucide-react';
import type { NodeId } from '../types/simulator';
import { NODE, cx } from './theme';

/*
 * 표지 가운데 그림. 바깥에서 받는 값이 없고 부모의 폭을 그대로 채운다.
 * 나중에 App #2의 움직이는 화면을 넣을 때는 이 컴포넌트의 내용만 바꾸면 된다.
 */

const SERVICES: readonly NodeId[] = ['auth', 'api', 'storage', 'gateway'];

/** 같은 서비스 네 곳. 왼쪽은 자물쇠가 상자마다 하나씩, 오른쪽은 모두가 함께 쓰는 하나뿐이다. */
export function CoverVisual() {
  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-7 md:grid-cols-2 lg:gap-x-16">
      <figure>
        <Caption>암호가 서비스마다 들어 있으면</Caption>
        <div className="grid h-40 grid-cols-4 gap-2 sm:h-[212px] sm:gap-3">
          {SERVICES.map((id) => (
            <div key={id} className={cx(BOX, 'justify-between pb-2 sm:pb-3')}>
              <Service id={id} />
              <Lock className="w-[calc(100%-1rem)] sm:w-[calc(100%-1.5rem)]" />
            </div>
          ))}
        </div>
      </figure>

      <figure>
        <Caption>암호를 한곳에 모아 두면</Caption>
        <div className="grid h-40 grid-cols-4 grid-rows-[auto_minmax(0,1fr)_auto] gap-x-2 sm:h-[212px] sm:gap-x-3">
          {SERVICES.map((id) => (
            <div key={id} className={cx(BOX, 'pb-3 sm:pb-4')}>
              <Service id={id} />
            </div>
          ))}
          {SERVICES.map((id) => (
            <span key={id} aria-hidden className="mx-auto w-0.5 bg-[#6fa8ee]" />
          ))}
          <div className="col-span-4 rounded-xl border-2 border-[#6fa8ee] bg-navy-raised p-1.5 sm:p-2.5">
            <Lock className="w-full" label="중앙 정책" />
          </div>
        </div>
      </figure>
    </div>
  );
}

const BOX =
  'flex min-w-0 flex-col items-center rounded-xl border border-navy-line bg-navy-raised pt-3 sm:pt-4';

function Caption({ children }: { children: string }) {
  return (
    <figcaption className="mb-3 text-center text-15 font-semibold text-navy-soft sm:mb-4 sm:text-lg">
      {children}
    </figcaption>
  );
}

function Service({ id }: { id: NodeId }) {
  const { icon: Icon, short } = NODE[id];
  return (
    <div className="flex flex-col items-center gap-1.5 text-white sm:gap-2">
      <Icon aria-hidden className="size-5 text-navy-soft sm:size-6" strokeWidth={1.75} />
      <span className="text-xs font-semibold tracking-tight whitespace-nowrap sm:text-sm">
        {short}
      </span>
    </div>
  );
}

/** 암호를 바꿀 때 손대야 하는 곳. 양쪽에서 같은 색을 써서 개수만 세면 되게 한다. */
function Lock({ className, label }: { className?: string; label?: string }) {
  return (
    <span
      className={cx(
        'flex h-10 items-center justify-center gap-2 rounded-lg bg-[#ffb877] text-15 font-bold text-navy sm:h-12',
        className,
      )}
    >
      <LockKeyhole aria-label="암호" className="size-5 sm:size-6" strokeWidth={2.25} />
      {label}
    </span>
  );
}
