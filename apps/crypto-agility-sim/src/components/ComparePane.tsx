import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { Arch, NodeId, PhaseSnapshot } from '../types/simulator';
import { CodeCard } from './CodeCard';
import { PlaceDiagram } from './PlaceDiagram';
import { SizeSection, useLimitControls, type LimitControls } from './SizeSection';
import {
  codeBlocks,
  explain,
  isSharedNode,
  outcomeOf,
  reasonOf,
  sharedHeadline,
  statusOf,
} from './plainCopy';
import { ARCH, ARCHS, ARCH_FILL, NODE, cx } from './theme';
import { ArchTitle, Marked, StatusChip } from './ui';

interface ComparePaneProps {
  snapshot: PhaseSnapshot;
  nodeId: NodeId;
}


/** 고른 서비스 하나를 두 구조로 나란히 비교한다. 같은 종류의 내용은 항상 같은 높이에 놓인다. */
export function ComparePane({ snapshot, nodeId }: ComparePaneProps) {
  const limits = useLimitControls();
  const label = `${NODE[nodeId].short} 비교`;
  return isSharedNode(nodeId) ? (
    <SharedPane label={label} snapshot={snapshot} nodeId={nodeId} limits={limits} />
  ) : (
    <section
      aria-label={label}
      className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:grid-rows-[var(--head)_auto_auto_auto_auto_1fr] md:gap-y-0"
    >
      {ARCHS.map((arch) => (
        <Column key={arch} arch={arch} snapshot={snapshot} nodeId={nodeId} limits={limits} />
      ))}
    </section>
  );
}

/** sticky 요소가 제자리를 떠나 화면 위에 붙었는지 */
function useStuck(ref: RefObject<HTMLElement | null>): boolean {
  const [stuck, setStuck] = useState(false);
  useLayoutEffect(() => {
    const update = () => {
      const element = ref.current;
      if (!element) return;
      const limit = parseFloat(getComputedStyle(element).top);
      setStuck(element.getBoundingClientRect().top <= limit + 0.5);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [ref]);
  return stuck;
}

/**
 * 화면에서 가장 진한 면. 이름과 이 단계의 결과를 한 덩어리로 보여준다.
 * 높이가 고정돼 있어, 스크롤해서 아래쪽 한 줄만 남아도 본문은 밀리지 않는다.
 * 격자에서는 칸 전체를 차지해야 본문이 끝날 때까지 붙어 있는다.
 */
function ArchHead({
  arch,
  snapshot,
  className,
}: {
  arch: Arch;
  snapshot: PhaseSnapshot;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const stuck = useStuck(ref);
  const { headline, count, verb, notes } = outcomeOf(snapshot, arch);
  const result = headline ?? (
    <>
      <span className={cx(count > 0 && 'text-edit-glow')}>{count}곳</span> {verb}
    </>
  );

  return (
    <header
      ref={ref}
      className={cx(
        ARCH_FILL[arch],
        'sticky top-[calc(var(--bar)-var(--head)+var(--head-min))] z-10 h-(--head) text-white md:row-span-full md:self-start',
        className,
      )}
    >
      <div
        className={cx(
          'flex h-full flex-col justify-between px-4 pt-3.5 pb-3 transition-opacity duration-150 xl:px-5',
          stuck && 'opacity-0',
        )}
      >
        <ArchTitle arch={arch} as="h3" />
        {headline ? (
          <div>
            <p className="text-[48px] leading-[50px] font-extrabold tracking-[-0.03em] whitespace-nowrap xl:text-[42px] xl:leading-[42px]">
              {result}
            </p>
            <p className="mt-1 text-13 font-semibold text-white/90 xl:text-15 xl:leading-5">
              {notes.join(' · ')}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-x-4 gap-y-1.5 xl:flex-row xl:items-end">
            <p className="tnum text-[56px] leading-[56px] font-extrabold tracking-[-0.03em] whitespace-nowrap">
              <span className="sr-only">서비스 </span>
              {result}
            </p>
            <ul className="flex flex-wrap gap-x-3 text-13 font-semibold whitespace-nowrap text-white/90 xl:flex-col xl:pb-1 xl:text-sm">
              {notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <p
        aria-hidden
        className={cx(
          'absolute inset-x-0 bottom-0 flex h-(--head-min) items-center justify-between gap-3 px-4 whitespace-nowrap transition-opacity duration-150 xl:px-5',
          !stuck && 'opacity-0',
        )}
      >
        <span className="text-base font-bold tracking-tight xl:text-[22px]">{ARCH[arch].label}</span>
        <span className="tnum text-2xl font-extrabold tracking-tight xl:text-[32px]">
          {result}
        </span>
      </p>
    </header>
  );
}

function Column({
  arch,
  snapshot,
  nodeId,
  limits,
}: ComparePaneProps & { arch: Arch; limits: LimitControls }) {
  const { phase } = snapshot;
  const status = statusOf(snapshot, nodeId, arch);
  const reason = arch === 'agile' ? reasonOf(snapshot, nodeId) : undefined;
  return (
    <article
      className={cx(
        // clip은 hidden과 달리 스크롤 영역을 만들지 않아 머리글이 화면 위에 붙을 수 있다.
        'min-w-0 overflow-clip rounded-xl border bg-surface md:row-span-6 md:grid md:grid-rows-subgrid',
        arch === 'simple' ? 'border-simple-line' : 'border-agile-line',
      )}
    >
      <ArchHead arch={arch} snapshot={snapshot} className="md:col-start-1" />
      <div className="md:col-start-1 md:row-start-2 md:row-end-7 md:grid md:min-w-0 md:grid-rows-subgrid">
        <p className="flex flex-wrap content-start items-center gap-x-2.5 gap-y-1 px-4 pt-4 text-sm font-bold text-agile-ink short:pt-3">
          <StatusChip kind={status.kind} size="lg">
            {status.badge}
          </StatusChip>
          {reason && <Marked>{reason}</Marked>}
        </p>
        <div className="px-4 pt-2.5">
          <PlaceDiagram phase={phase} nodeId={nodeId} arch={arch} />
        </div>
        <p className="px-4 pt-3 pb-3.5 text-base leading-[26px] text-ink short:py-2.5 short:text-15 short:leading-6">
          {explain(phase, nodeId, arch)}
        </p>
        <div className="border-y border-line bg-wash/60">
          <SizeSection phase={phase} nodeId={nodeId} arch={arch} limits={limits} />
        </div>
        <div className="space-y-2.5 px-2.5 py-3 short:space-y-2 short:py-2.5">
          {codeBlocks(phase, nodeId, arch).map((block) => (
            <CodeCard key={block.filename} block={block} />
          ))}
        </div>
      </div>
    </article>
  );
}

/** 구조와 상관없는 항목은 두 칸을 하나로 합쳐 ‘차이가 없음’을 모양으로 보여준다. */
function SharedPane({
  label,
  snapshot,
  nodeId,
  limits,
}: ComparePaneProps & { label: string; limits: LimitControls }) {
  const { phase } = snapshot;
  const { icon: Icon, short } = NODE[nodeId];
  const status = statusOf(snapshot, nodeId, 'simple');
  const cookieOnly = nodeId === 'client' && phase === 1;
  const isHsm = nodeId === 'hsm';
  const checklist = isHsm
    ? [
        {
          term: '장비 · KMS',
          text:
            phase === 0
              ? '현재 사용 중인 HSM·클라우드 KMS가 향후 PQC 펌웨어 업데이트를 지원하는지, 구형 장비 교체가 필요한지 미리 파악합니다.'
              : '최신 기종은 펌웨어로 지원되기도 하지만, 구형 HSM은 물리 장비 교체가 필요할 수 있습니다. 클라우드 KMS는 사업자 지원을 확인합니다.',
        },
        {
          term: '키 · 인증서',
          text: '기존 키는 새 알고리즘으로 변환할 수 없어 새 키쌍을 생성하고 공개키·인증서를 다시 배포해야 합니다.',
        },
        ...(phase >= 2
          ? [
              {
                term: '국산 암호 (KpqC)',
                text: '제조사·KMS의 지원 범위와 KCMVP 검증 일정을 별도로 확인해야 합니다.',
              },
            ]
          : []),
        ...(phase === 3
          ? [
              {
                term: '성능 검증',
                text: 'SLH-DSA는 서명 지연이 클 수 있어 로그인처럼 잦은 서명에는 실제 HSM·서버 처리량 검증이 먼저 필요합니다.',
              },
            ]
          : []),
      ]
    : [
        {
          term: '웹 브라우저',
          text:
            phase === 0
              ? '사용 중인 브라우저들이 하이브리드 TLS 키 교환을 지원하는지 현황을 파악합니다.'
              : '브라우저의 하이브리드 TLS 지원 여부를 확인합니다. 구형 단말은 기존 방식(X25519)으로 접속되지만 양자내성 보호는 받지 못합니다.',
        },
        {
          term: '모바일 앱',
          text:
            phase === 0
              ? '앱이 직접 서명을 검증한다면 향후 검증 모듈 교체와 스토어 심사 일정을 계획에 넣습니다.'
              : '새 서명 검증 모듈 추가, 앱 스토어 심사, 구버전 사용자가 업데이트할 때까지의 병행 기간이 필요합니다.',
        },
      ];

  return (
    <section
      aria-label={label}
      className="grid min-w-0 grid-cols-1 content-start overflow-clip rounded-xl border border-edge bg-surface md:grid-cols-2 md:grid-rows-[var(--head)_1fr_auto]"
    >
      <ArchHead arch="simple" snapshot={snapshot} className="max-md:static md:col-start-1" />
      <ArchHead arch="agile" snapshot={snapshot} className="max-md:static md:col-start-2" />
      <div className="mx-auto w-full max-w-[680px] px-4 py-7 md:col-span-2 md:col-start-1 md:row-start-2">
        <div className="flex flex-wrap items-center gap-3">
          <p className="flex items-center gap-2 text-15 font-semibold text-ink">
            <Icon aria-hidden className="size-4.5 text-muted" />
            {short}
          </p>
          <StatusChip kind={status.kind} size="lg">
            {status.kind === 'shared' ? status.badge : '양쪽 모두 그대로'}
          </StatusChip>
        </div>
        <h3 className="mt-3 text-xl leading-8 font-bold tracking-tight text-ink">
          {sharedHeadline(phase)}
        </h3>
        <p className="mt-1.5 mb-5 text-base leading-[26px] text-soft">{explain(phase, nodeId, 'simple')}</p>

        <div className="overflow-hidden rounded-lg border border-edge bg-wash/50">
          <div className="border-b border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink">
            {isHsm ? '장비 점검 · 서비스 코드로 해결되지 않음' : '웹·앱 준비 · 서비스 코드로 해결되지 않음'}
          </div>
          <dl className="divide-y divide-line px-3.5">
            {checklist.map((item) => (
              <div key={item.term} className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-3">
                <dt className="text-13 font-semibold text-ink">{item.term}</dt>
                <dd className="text-13 leading-5 text-soft">{item.text}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t border-line bg-surface/80 px-3.5 py-2.5 text-xs leading-5 text-muted">
            {isHsm
              ? '장비·키 교체 자체는 양쪽 모두 필요합니다. 다만 암호 호출을 분리해 두면 장비 연동 변경이 위쪽 서비스 코드로 번지는 것을 줄일 수 있습니다.'
              : '단말·앱 업데이트 자체는 양쪽 모두 필요합니다. 서버 쪽 호출 분리는 서비스 코드 재배포를 줄이는 역할입니다.'}
          </div>
        </div>

        {cookieOnly && (
          <p className="mt-4 text-13 text-soft">
            아래 쿠키 크기 문제는 왼쪽 방식에만 생깁니다. 고치는 곳은 인증·서명 서비스입니다.
          </p>
        )}
      </div>
      {nodeId === 'client' && (
        <div className="grid grid-cols-1 divide-y divide-line border-t border-line md:col-span-2 md:col-start-1 md:row-start-3 md:grid-cols-2 md:divide-x md:divide-y-0">
          {ARCHS.map((arch) => (
            <SizeSection key={arch} phase={phase} nodeId={nodeId} arch={arch} limits={limits} />
          ))}
        </div>
      )}
    </section>
  );
}
