import type { Phase } from './scene';

/* 화면에 나오는 글은 여기와 scene/draw.ts의 칸 제목이 전부다. */

export const APP_NAME = '크립토 어질리티, 도장에 비유하면';
export const APP_GIST = '암호 교체, 10초로 보기';

/** {old} {cracked} {new} 자리에는 도장 그림이 들어간다. |는 좁은 화면에서 줄을 바꿀 곳이다. */
export const HEADLINE: Record<Phase, string> = {
  steady:
    "회사가 보내는 문서에는 '진짜 우리가 보냈다'는 {old} 도장이 찍힙니다.|컴퓨터에서는 암호가 그 도장입니다.",
  cracked: '이 도장 {cracked}|이제 믿을 수 없습니다',
  swapping: '양쪽에 똑같은|새 도장 {new}이 왔습니다',
  done: '암호는 또 바뀝니다.|바꿀 준비를 해 두세요.',
};

/** 첫 두 문장을 다 읽고 그림까지 볼 시간(초). 그 뒤에 도장에 금이 간다. */
export const INTRO_TIME = 5.4;

export const BUTTON = {
  swap: '긴급 교체',
  swapping: '바꾸는 중',
  again: '처음부터',
  simulator: '시뮬레이터에서 실제로 보기',
  animate: '움직이는 그림으로 보기',
} as const;

/** 준비한 쪽도 공짜가 아니라는 것을 끝 화면에서 밝힌다. */
export const SHARED_WORK = '새 도장 마련과 받는 쪽 업데이트는 양쪽 모두 필요합니다.';

/** 화면을 읽어 주는 프로그램에는 그림 자리를 비우고 읽는다. */
export function plain(headline: string): string {
  return headline.replace(/\s?\{\w+\}/gu, '').replace('|', ' ');
}
