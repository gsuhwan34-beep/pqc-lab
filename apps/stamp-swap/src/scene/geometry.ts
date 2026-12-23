/*
 * 한 칸(왼쪽 또는 오른쪽)의 크기와 자리. 단위는 SVG viewBox 좌표다.
 * 두 칸은 같은 자리표를 쓴다. 다른 것은 도장을 단 방식과 상자의 도장 칸 크기뿐이다.
 */

/**
 * 앱 #1 긴급 교체 단계의 서명 크기(ML-DSA-65 → SLH-DSA-SHA2-192s).
 * 도장의 면적을 이 비율에 맞춘다. 화면에는 숫자를 쓰지 않는다.
 */
export const SIGNATURE_BYTES = { before: 3309, after: 16224 } as const;

/** 면적이 약 4.9배이면 지름은 약 2.2배다. */
export const DIAMETER_RATIO = Math.sqrt(SIGNATURE_BYTES.after / SIGNATURE_BYTES.before);

export const OLD_RADIUS = 12;
export const NEW_RADIUS = OLD_RADIUS * DIAMETER_RATIO;

/** 도장과 칸 테두리 사이의 숨 쉴 틈 */
const SLOT_MARGIN = 3;
export const TIGHT_SLOT = (OLD_RADIUS + SLOT_MARGIN) * 2;
export const ROOMY_SLOT = (NEW_RADIUS + SLOT_MARGIN) * 2;

export const BOX = 68;
export const PLATE = 64;
export const MACHINE = { width: 104, height: 80 } as const;

export const LANE_COUNT = 4;
export const LANE_HEIGHT = 86;
/** 제목과 새 도장이 도착하는 자리 */
export const HEAD_HEIGHT = 80;
/** 고친 곳과 새어 나간 상자를 모아 두는 바닥 */
export const TRAY_HEIGHT = 80;
/** 오른쪽 도장의 손잡이가 칸 위로 솟는 높이 */
export const OVERHANG = 40;

export const VIEW = {
  width: 640,
  top: -OVERHANG,
  height: HEAD_HEIGHT + LANE_HEIGHT * LANE_COUNT + TRAY_HEIGHT,
} as const;

/** 도장이 찍히는 자리 */
export const STAMP_X = 398;
/** 새 도장이 도착해 머무는 자리. 오른쪽 칸에서는 도장 꽂는 곳이다. */
export const DOCK = { x: STAMP_X, y: 42 } as const;
/** 이웃한 상자 사이의 거리 */
export const SPACING = 112;
/** 새 도장이 걸린 상자가 멈추는 자리. 기계 밖으로 다 나와 넘친 도장이 보인다. */
export const STUCK_X = STAMP_X + MACHINE.width / 2 + BOX / 2 + 2;

export function laneY(lane: number): number {
  return HEAD_HEIGHT + LANE_HEIGHT * (lane + 0.5);
}
