import { APP_NAME, BUTTON, HEADLINE, plain } from '../../../stamp-swap/src/copy';
import type { Phase } from '../../../stamp-swap/src/scene';

/*
 * ① 비교 화면에서 여는 도장 비유의 문구.
 * 제목과 장면 문장은 앱 #2와 같은 것을 쓰고, 여기서는 실제 용어로 이어 주는 말만 더한다.
 */

export const ANALOGY = {
  /** 비교 칸 위 한 줄 */
  invite: '크립토 어질리티, 도장에 비유하면 쉽습니다',
  open: '10초 보기',
  title: APP_NAME,
  caption: {
    // 여기까지 온 사람은 암호가 주제인 것을 알므로 첫 문장을 짧게 줄인다.
    steady: '컴퓨터에서는 암호가 도장입니다',
    cracked: plain(HEADLINE.cracked),
    swapping: plain(HEADLINE.swapping),
    done: plain(HEADLINE.done),
  } satisfies Record<Phase, string>,
  /** 그림에서 본 것 = 비교 화면에 나오는 말 */
  mapping: [
    { stamp: '함께 쓰는 도장 하나', real: '중앙 정책' },
    { stamp: '넉넉한 도장 칸', real: '큰 서명도 들어가는 DB 칸' },
  ],
  back: '비교로 돌아가기',
  replay: '다시 보기',
  animate: BUTTON.animate,
} as const;
