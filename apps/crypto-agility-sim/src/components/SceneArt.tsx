import { useId, type ReactNode } from 'react';
import { cx } from './theme';

/*
 * 장면 그림. 같은 로그인 서버와 같은 서명 카드(청록)가 세 칸 내내 나오고,
 * 카드가 깨지고 갈아 끼워지는 것만 달라진다.
 */

type SceneNo = 1 | 2 | 3;
export type Beat = 'now' | 'event' | 'todo';

export function SceneArt({ scene, beat }: { scene: SceneNo; beat: Beat }) {
  return (
    <svg viewBox="0 0 360 240" aria-hidden className="block h-full w-full">
      {ART[scene][beat]}
    </svg>
  );
}

/* ── 서명 카드 ─────────────────────────────────────────── */

interface CardProps {
  x: number;
  y: number;
  w: number;
  h: number;
  size: number;
  label: string;
}

function Card({ x, y, w, h, size, label }: CardProps) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} className="fill-cargo" />
      <rect x={x + 9} y={y + h * 0.26} width={4} height={h * 0.48} rx={2} className="fill-white/50" />
      <text
        x={x + w / 2 + 4}
        y={y + h / 2}
        dy="0.36em"
        textAnchor="middle"
        fontSize={size}
        className="fill-white font-bold"
      >
        {label}
      </text>
    </g>
  );
}

/** 같은 카드를 톱니 모양으로 잘라 두 조각으로 벌린다. 이름도 글자가 잘리지 않게 둘로 나눠 받는다. */
function BrokenCard({ label, ...box }: Omit<CardProps, 'label'> & { label: [string, string] }) {
  const id = useId();
  const { x, y, w, h, size } = box;
  const mid = x + w / 2;
  const edge = [
    [mid + 9, y],
    [mid - 1, y + h * 0.3],
    [mid + 1, y + h * 0.7],
    [mid - 9, y + h],
  ];
  const points = (side: number) =>
    [[side, y], ...edge, [side, y + h]].map((point) => point.join()).join(' ');
  return (
    <>
      <clipPath id={`${id}l`}>
        <polygon points={points(x)} />
      </clipPath>
      <clipPath id={`${id}r`}>
        <polygon points={points(x + w)} />
      </clipPath>
      <g transform={`rotate(-5 ${x} ${y + h}) translate(-9 0)`}>
        <g clipPath={`url(#${id}l)`}>
          <Card {...box} label="" />
        </g>
        <text x={mid - 5} y={y + h / 2} dy="0.36em" textAnchor="end" fontSize={size} className="fill-white font-bold">
          {label[0]}
        </text>
      </g>
      <g transform={`rotate(5 ${x + w} ${y + h}) translate(9 0)`}>
        <g clipPath={`url(#${id}r)`}>
          <Card {...box} label="" />
        </g>
        <text x={mid + 5} y={y + h / 2} dy="0.36em" fontSize={size} className="fill-white font-bold">
          {label[1]}
        </text>
      </g>
    </>
  );
}

/** 서버에서 빠져나온 옛 카드 */
function RetiredCard({ label }: { label: string }) {
  return (
    <g transform="rotate(9 312 196)">
      <rect
        x={264}
        y={180}
        width={92}
        height={32}
        rx={7}
        strokeWidth={2}
        strokeDasharray="5 4"
        className="fill-navy stroke-navy-soft"
      />
      <text
        x={310}
        y={196}
        dy="0.36em"
        textAnchor="middle"
        fontSize={15}
        textDecoration="line-through"
        className="fill-navy-soft font-semibold"
      >
        {label}
      </text>
    </g>
  );
}

/* ── 로그인 서버 ───────────────────────────────────────── */

const SERVER = { x: 80, y: 16, w: 200, h: 208 };

function Server({ children }: { children: ReactNode }) {
  const { x, y, w, h } = SERVER;
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx={14} className="fill-surface" />
      <text x={x + 18} y={y + 29} fontSize={17} className="fill-ink font-bold">
        로그인 서버
      </text>
      <circle cx={x + w - 24} cy={y + 23} r={5} className="fill-cargo" />
      <circle cx={x + w - 40} cy={y + 23} r={5} className="fill-line" />
      <path d={`M${x} ${y + 46}h${w}`} strokeWidth={1.5} className="stroke-line" />
      {children}
    </>
  );
}

const SOLO: Omit<CardProps, 'label'> = { x: 98, y: 108, w: 164, h: 70, size: 25 };
const row = (index: number): Omit<CardProps, 'label'> => ({
  x: 98,
  y: 74 + index * 48,
  w: 164,
  h: 40,
  size: 19,
});

/** 왼쪽에서 서버로 밀어 넣는 중인 새 카드 */
function InsertedCard(card: CardProps) {
  const slid = { ...card, x: card.x - 54 };
  const middle = card.y + card.h / 2;
  return (
    <>
      <path
        d={`M12 ${middle - 9}h18M4 ${middle + 9}h26`}
        strokeWidth={4}
        strokeLinecap="round"
        className="stroke-navy-soft"
      />
      <Card {...slid} />
      <rect
        x={slid.x}
        y={slid.y}
        width={slid.w}
        height={slid.h}
        rx={8}
        fill="none"
        strokeWidth={3}
        className="stroke-white"
      />
    </>
  );
}

/* ── 사건 ──────────────────────────────────────────────── */

/** 양자컴퓨터 냉각 장치: 아래로 갈수록 좁아지는 원판과 배선 */
function QuantumComputer() {
  const plates = [
    { y: 10, w: 152 },
    { y: 41, w: 126 },
    { y: 70, w: 100 },
    { y: 96, w: 76 },
    { y: 119, w: 54 },
  ];
  return (
    <>
      {plates.slice(1).map((plate, index) => {
        const top = plates[index].y + 7;
        const half = plate.w / 2 - 9;
        const bulge = plate.w / 2 + 7;
        return (
          <g key={plate.y} fill="none" className="stroke-navy-soft">
            <path
              strokeWidth={3}
              d={[-half, -half / 3, half / 3, half].map((dx) => `M${180 + dx} ${top}V${plate.y}`).join('')}
            />
            <path
              strokeWidth={2}
              d={[-1, 1]
                .map((side) => {
                  const start = 180 + side * (half + 3);
                  const out = 180 + side * bulge;
                  return `M${start} ${top}C${out} ${top + 4} ${out} ${plate.y - 4} ${start} ${plate.y}`;
                })
                .join('')}
            />
          </g>
        );
      })}
      {plates.map(({ y, w }) => (
        <rect key={y} x={180 - w / 2} y={y} width={w} height={8} rx={4} className="fill-white" />
      ))}
      <rect x={168} y={127} width={24} height={21} rx={4} className="fill-white" />
      <path
        d="M168 154 146 176M180 155V174M192 154 214 176"
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray="1 7"
        className="stroke-white"
      />
      <text x={274} y={24} fontSize={16} className="fill-white font-semibold">
        <tspan x={274}>미래의</tspan>
        <tspan x={274} dy={21}>
          양자컴퓨터
        </tspan>
      </text>
    </>
  );
}

function PartnerRequest() {
  return (
    <>
      <rect x={104} y={112} width={152} height={112} rx={8} className="fill-navy-soft" />
      <rect x={104} y={112} width={152} height={30} rx={8} className="fill-white" />
      <rect x={104} y={130} width={152} height={12} className="fill-white" />
      <text x={180} y={133} textAnchor="middle" fontSize={17} className="fill-ink font-bold">
        거래처
      </text>
      {[118, 148, 190, 220].map((x) => (
        <g key={x} className="fill-navy">
          <rect x={x} y={154} width={22} height={18} rx={3} />
          <rect x={x} y={182} width={22} height={18} rx={3} />
        </g>
      ))}
      <rect x={172} y={188} width={16} height={36} rx={2} className="fill-navy" />
      <path d="M52 16h256a14 14 0 0 1 14 14v46a14 14 0 0 1-14 14H198l-18 17-10-17H52a14 14 0 0 1-14-14V30a14 14 0 0 1 14-14Z" className="fill-white" />
      <text x={180} y={53} dy="0.36em" textAnchor="middle" fontSize={23} className="fill-ink font-bold">
        국산 암호로 해 주세요
      </text>
    </>
  );
}

function Alert() {
  return (
    <>
      <path
        d="M180 22 221 94h-82Z"
        strokeWidth={14}
        strokeLinejoin="round"
        className="fill-white stroke-white"
      />
      <path d="M180 44v24" strokeWidth={9} strokeLinecap="round" className="stroke-ink" />
      <circle cx={180} cy={86} r={5.5} className="fill-ink" />
    </>
  );
}

/* ── 장면별 그림 ───────────────────────────────────────── */

const ART: Record<SceneNo, Record<Beat, ReactNode>> = {
  1: {
    now: (
      <Server>
        <Card {...SOLO} label="ES256" />
      </Server>
    ),
    event: (
      <>
        <QuantumComputer />
        <BrokenCard x={94} y={180} w={172} h={48} size={25} label={['ES', '256']} />
      </>
    ),
    todo: (
      <>
        <Server>
          <InsertedCard {...SOLO} label="ML-DSA" />
        </Server>
        <RetiredCard label="ES256" />
      </>
    ),
  },
  2: {
    now: (
      <Server>
        <Card {...SOLO} label="ML-DSA" />
      </Server>
    ),
    event: <PartnerRequest />,
    todo: (
      <>
        <Server>
          <Card {...row(0)} label="ML-DSA" />
          <InsertedCard {...row(1)} label="HAETAE" />
          <InsertedCard {...row(2)} label="AIMer" />
        </Server>
      </>
    ),
  },
  3: {
    now: (
      <Server>
        <Card {...row(0)} label="ML-DSA" />
        <Card {...row(1)} label="HAETAE" />
        <Card {...row(2)} label="AIMer" />
      </Server>
    ),
    event: (
      <>
        <Alert />
        <BrokenCard x={76} y={138} w={208} h={72} size={30} label={['ML-', 'DSA']} />
      </>
    ),
    todo: (
      <>
        <Server>
          <InsertedCard {...row(0)} label="SLH-DSA" />
          <Card {...row(1)} label="HAETAE" />
          <Card {...row(2)} label="AIMer" />
        </Server>
        <RetiredCard label="ML-DSA" />
      </>
    ),
  },
};

/** 그림을 담는 칸. 사건 칸만 밝은 테두리로 눈길을 먼저 끈다. */
export const ART_PANEL = (beat: Beat) =>
  cx(
    'relative rounded-2xl p-3 sm:p-4',
    beat === 'event' ? 'bg-navy-raised ring-2 ring-white' : 'bg-navy-raised',
  );
