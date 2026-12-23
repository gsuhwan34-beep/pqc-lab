export type Span = readonly [from: number, to: number];

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function lerp(from: number, to: number, progress: number): number {
  return from + (to - from) * progress;
}

/** 구간 안에서 0→1. 구간 밖에서는 0 또는 1에 머문다. */
export function during([from, to]: Span, t: number): number {
  return clamp01((t - from) / (to - from));
}

export function easeInOut(p: number): number {
  return p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
}

export function easeOut(p: number): number {
  return 1 - (1 - p) ** 3;
}

/** 살짝 지나쳤다가 제자리로 */
export function easeOutBack(p: number): number {
  const c = 1.7;
  return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2;
}

/** at에서 가장 크고 앞뒤 half초 안에 0이 되는 한 번의 눌림 */
export function pulse(t: number, at: number, half: number): number {
  const d = Math.abs(t - at) / half;
  return d >= 1 ? 0 : (1 + Math.cos(Math.PI * d)) / 2;
}

/** 위치와 속도가 모두 이어지는 보간 */
export function hermite(
  [t0, t1]: Span,
  from: { at: number; speed: number },
  to: { at: number; speed: number },
  t: number,
): number {
  const d = t1 - t0;
  const u = clamp01((t - t0) / d);
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * from.at +
    (u3 - 2 * u2 + u) * d * from.speed +
    (-2 * u3 + 3 * u2) * to.at +
    (u3 - u2) * d * to.speed
  );
}
