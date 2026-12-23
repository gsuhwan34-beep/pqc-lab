import type { ReactNode } from 'react';
import type { Arch, NodeId, PhaseSnapshot } from '../types/simulator';
import { CodeCard } from './CodeCard';
import { PlaceDiagram } from './PlaceDiagram';
import { SizeSection } from './SizeSection';
import { codeBlocks, explain, isSharedNode, sharedHeadline, statusOf } from './plainCopy';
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
  const label = `${NODE[nodeId].short} 비교`;
  return isSharedNode(nodeId) ? (
    <SharedPane label={label} snapshot={snapshot} nodeId={nodeId} />
  ) : (
    <section
      aria-label={label}
      className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:grid-rows-[auto_auto_auto_1fr_auto] md:gap-y-0"
    >
      {ARCHS.map((arch) => (
        <Column key={arch} arch={arch} snapshot={snapshot} nodeId={nodeId} />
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

function Column({ arch, snapshot, nodeId }: ComparePaneProps & { arch: Arch }) {
  const { phase } = snapshot;
  const status = statusOf(snapshot, nodeId, arch);
  return (
    <article
      className={cx(
        'min-w-0 overflow-hidden rounded-xl border bg-surface md:row-span-5 md:grid md:grid-rows-subgrid',
        arch === 'simple' ? 'border-simple-line' : 'border-agile-line',
      )}
    >
      <ArchHead arch={arch}>
        <StatusChip kind={status.kind} size="lg">
          {status.badge}
        </StatusChip>
      </ArchHead>
      <div className="px-4 pt-4 short:pt-3">
        <PlaceDiagram phase={phase} nodeId={nodeId} arch={arch} />
      </div>
      <p className="px-4 pt-3 pb-3.5 text-base leading-[26px] text-ink short:py-2.5 short:text-15 short:leading-6">
        {explain(phase, nodeId, arch)}
      </p>
      <div className="space-y-2.5 px-2.5 pb-3.5 short:space-y-2 short:pb-2.5">
        {codeBlocks(phase, nodeId, arch).map((block) => (
          <CodeCard key={block.filename} block={block} />
        ))}
      </div>
      <div className="border-t border-line empty:border-0">
        <SizeSection key={`${phase}-${nodeId}`} phase={phase} nodeId={nodeId} arch={arch} />
      </div>
    </article>
  );
}

/** 구조와 상관없는 항목은 두 칸을 하나로 합쳐 ‘차이가 없음’을 모양으로 보여준다. */
function SharedPane({ label, snapshot, nodeId }: ComparePaneProps & { label: string }) {
  const { phase } = snapshot;
  const { icon: Icon, short } = NODE[nodeId];
  const status = statusOf(snapshot, nodeId, 'simple');
  const cookieOnly = nodeId === 'client' && phase === 1;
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
      <div className="mx-auto w-full max-w-[680px] flex-1 px-4 py-8 lg:pt-12">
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
        {codeBlocks(phase, nodeId, 'simple').map((block) => (
          <CodeCard key={block.filename} block={block} />
        ))}
        {cookieOnly && (
          <p className="mt-4 text-13 text-soft">
            아래 쿠키 크기 문제는 왼쪽 방식에만 생깁니다. 고치는 곳은 인증·서명 서비스입니다.
          </p>
        )}
      </div>
      {nodeId === 'client' && (
        <div className="grid grid-cols-1 divide-y divide-line border-t border-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          {ARCHS.map((arch) => (
            <SizeSection key={`${phase}-${arch}`} phase={phase} nodeId={nodeId} arch={arch} />
          ))}
        </div>
      )}
    </section>
  );
}
