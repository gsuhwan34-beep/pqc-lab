import { ArrowRight, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import type { Arch, NodeId, Phase } from '../types/simulator';
import { placeOf, type Part } from './plainCopy';
import { NODE, cx } from './theme';

/** 주황 칩(바뀌는 부분)이 서비스 안에 있는지, 밖의 중앙 정책에 있는지를 그림으로 보여준다. */
export function PlaceDiagram({
  phase,
  nodeId,
  arch,
}: {
  phase: Phase;
  nodeId: NodeId;
  arch: Arch;
}) {
  const place = placeOf(phase, nodeId, arch);
  if (!place) return null;
  const { short, icon } = NODE[nodeId];
  return (
    <div className="flex items-stretch">
      <Box
        icon={icon}
        name={short}
        part={place.service}
        className={cx(
          arch === 'simple' ? 'border-simple-line' : 'border-agile-line',
          place.center ? 'flex-[2]' : 'flex-1',
        )}
      />
      {place.center && (
        <>
          <span aria-hidden className="grid w-7 shrink-0 place-items-center text-agile">
            <ArrowRight className="size-5" strokeWidth={2.25} />
          </span>
          <Box
            icon={SlidersHorizontal}
            name="중앙 정책"
            part={place.center}
            className="flex-[3] border-agile bg-agile-wash/50"
          />
        </>
      )}
    </div>
  );
}

function Box({
  icon: Icon,
  name,
  part,
  className,
}: {
  icon: LucideIcon;
  name: string;
  part: Part;
  className?: string;
}) {
  return (
    <div className={cx('min-w-0 rounded-lg border-[1.5px] px-3 pt-2 pb-2.5 short:pt-1.5 short:pb-2', className)}>
      <p className="flex items-center gap-1.5 text-13 font-semibold text-ink">
        <Icon aria-hidden className="size-3.5 shrink-0 text-muted" strokeWidth={2.25} />
        {name}
      </p>
      <p
        className={cx(
          'mt-1.5 inline-flex max-w-full flex-wrap items-center gap-x-1.5 rounded-md border px-2 py-0.5 text-13 leading-5 short:mt-1',
          part.changed ? 'border-edit-line bg-edit-wash text-edit' : 'border-line bg-surface text-soft',
        )}
      >
        {part.from && (
          <>
            <span>{part.from}</span>
            <ArrowRight aria-label="에서" className="size-3 shrink-0" strokeWidth={2.5} />
          </>
        )}
        <span className={part.changed ? 'font-bold' : 'font-medium'}>{part.to}</span>
      </p>
    </div>
  );
}
