import { NEW_RADIUS, OLD_RADIUS, PLATE } from './geometry';

/* 두 도장의 그림. 장면과 제목이 같은 그림을 쓴다. */

export const INK = '#14233b';
export const OLD_COLOR = '#e8384f';
export const NEW_COLOR = '#2fd0b5';
export const SPILL_COLOR = '#ff8a1f';

/** 꼭짓점 다섯 개짜리 별. 모서리는 선 굵기로 둥글린다. */
export function starPath(radius: number, waist = 0.5): string {
  const points = Array.from({ length: 10 }, (_, index) => {
    const r = index % 2 === 0 ? radius : radius * waist;
    const angle = (Math.PI / 5) * index - Math.PI / 2;
    return `${(r * Math.cos(angle)).toFixed(2)} ${(r * Math.sin(angle)).toFixed(2)}`;
  });
  return `M${points.join('L')}Z`;
}

const STAR = starPath(NEW_RADIUS * 0.6);

/** 옛 도장은 두 조각 위에 온전한 원을 덮어 두고, 금이 가면 원을 걷고 --crack만큼 벌린다. */
const TOP = { x: OLD_RADIUS * 0.18, y: -OLD_RADIUS * 0.984 };
const BOTTOM = { x: -OLD_RADIUS * 0.1, y: OLD_RADIUS * 0.995 };
const BREAK = `L${OLD_RADIUS * 0.22} ${OLD_RADIUS * 0.42}L${-OLD_RADIUS * 0.3} ${OLD_RADIUS * 0.06}L${OLD_RADIUS * 0.12} ${-OLD_RADIUS * 0.4}Z`;

function half(side: 'a' | 'b'): string {
  const arc = `A${OLD_RADIUS} ${OLD_RADIUS} 0 0 ${side === 'a' ? 0 : 1}`;
  const edge = side === 'a' ? -OLD_RADIUS : OLD_RADIUS;
  return `<path class="ss-half-${side}" d="M${TOP.x} ${TOP.y}${arc} ${edge} 0${arc} ${BOTTOM.x} ${BOTTOM.y}${BREAK}" fill="${OLD_COLOR}"/>`;
}

export function oldMark(): string {
  return `${half('a')}${half('b')}<circle class="ss-whole" r="${OLD_RADIUS}" fill="${OLD_COLOR}"/>`;
}

const STAR_MARK = `<path d="${STAR}" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;

function disc(color: string): string {
  return `<circle r="${NEW_RADIUS.toFixed(2)}" fill="${color}"/>`;
}

export function newMark(): string {
  return disc(NEW_COLOR) + STAR_MARK;
}

/** 칸을 넘친 새 도장. 칸 안은 제 색, 밖은 주황이고 별은 가리지 않는다. */
export function spiltMark(clip: string, slot: string): string {
  return `${disc(SPILL_COLOR)}<g clip-path="url(#${clip})">${disc(NEW_COLOR)}</g>${slot}${STAR_MARK}`;
}

/** 도장 손잡이. 도장 면의 위쪽 가장자리에 붙는다. */
export function handle(): string {
  const y = -PLATE / 2;
  return `<path d="M-24 ${y + 2}C-24 ${y - 10}-9 ${y - 8}-9 ${y - 24}H9C9 ${y - 8} 24 ${y - 10} 24 ${y + 2}Z" fill="#c98d4e" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><ellipse cy="${y - 32}" rx="21" ry="15" fill="#f0c48a" stroke="${INK}" stroke-width="2.5"/>`;
}

/** 문장 안에 끼워 넣는 작은 도장 */
export function inlineMark(kind: 'old' | 'cracked' | 'new'): string {
  const size = kind === 'new' ? NEW_RADIUS : OLD_RADIUS + 2;
  const art = kind === 'new' ? newMark() : oldMark();
  return `<svg class="mark mark-${kind}" style="--crack:${kind === 'cracked' ? 1 : 0}" viewBox="${-size} ${-size} ${size * 2} ${size * 2}" aria-hidden="true">${art}</svg>`;
}
