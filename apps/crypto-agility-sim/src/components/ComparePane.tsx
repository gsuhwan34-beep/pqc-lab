import type { ReactNode } from 'react';
import type { Arch, NodeId, PhaseSnapshot } from '../types/simulator';
import { CodeCard } from './CodeCard';
import { PlaceDiagram } from './PlaceDiagram';
import { SizeSection, useLimitControls, type LimitControls } from './SizeSection';
import {
  codeBlocks,
  explain,
  isSharedNode,
  reasonOf,
  sharedHeadline,
  statusOf,
} from './plainCopy';
import { ARCH, ARCHS, NODE, cx } from './theme';
import { ArchSwatch, StatusChip } from './ui';

interface ComparePaneProps {
  snapshot: PhaseSnapshot;
  nodeId: NodeId;
}

const HEAD: Record<Arch, string> = {
  simple: 'bg-simple-wash text-simple-ink',
  agile: 'bg-agile-wash text-agile-ink',
};

/** 고른 서비스 하나를 두 구조로 나란히 비교한다. 같은 종류의 내용은 항상 같은 높이에 놓인다. */
export function ComparePane({ snapshot, nodeId }: ComparePaneProps) {
  const limits = useLimitControls();
  const label = `${NODE[nodeId].short} 비교`;
  return isSharedNode(nodeId) ? (
    <SharedPane label={label} snapshot={snapshot} nodeId={nodeId} limits={limits} />
  ) : (
    <section
      aria-label={label}
      className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:grid-rows-[auto_auto_auto_auto_1fr] md:gap-y-0"
    >
      {ARCHS.map((arch) => (
        <Column key={arch} arch={arch} snapshot={snapshot} nodeId={nodeId} limits={limits} />
      ))}
    </section>
  );
}

function ArchHead({ arch, children }: { arch: Arch; children?: ReactNode }) {
  return (
    <header
      className={cx(
        'flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 short:min-h-10 short:py-1.5',
        HEAD[arch],
      )}
    >
      <h3 className="flex items-center gap-2 text-15 font-bold tracking-tight">
        <ArchSwatch arch={arch} />
        {ARCH[arch].label}
      </h3>
      {children}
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
        'min-w-0 overflow-hidden rounded-xl border bg-surface md:row-span-5 md:grid md:grid-rows-subgrid',
        arch === 'simple' ? 'border-simple-line' : 'border-agile-line',
      )}
    >
      <ArchHead arch={arch}>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-13 font-bold whitespace-nowrap">
          {reason}
          <StatusChip kind={status.kind} size="lg">
            {status.badge}
          </StatusChip>
        </p>
      </ArchHead>
      <div className="px-4 pt-4 short:pt-3">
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
      className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-edge bg-surface"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2">
        {ARCHS.map((arch) => (
          <ArchHead key={arch} arch={arch} />
        ))}
      </div>
      <div className="mx-auto w-full max-w-[680px] flex-1 px-4 py-7 lg:pt-10">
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
        <div className="grid grid-cols-1 divide-y divide-line border-t border-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          {ARCHS.map((arch) => (
            <SizeSection key={arch} phase={phase} nodeId={nodeId} arch={arch} limits={limits} />
          ))}
        </div>
      )}
    </section>
  );
}
