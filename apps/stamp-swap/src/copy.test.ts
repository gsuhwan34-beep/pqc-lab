import { describe, expect, it } from 'vitest';
import { APP_GIST, APP_NAME, BUTTON, HEADLINE, SHARED_WORK, plain } from './copy';
import { SIMULATOR_URL, simulatorHref } from './link';
import { TITLE, TRAY_LABEL } from './scene/draw';

const onScreen = [
  APP_NAME,
  APP_GIST,
  SHARED_WORK,
  ...Object.values(HEADLINE),
  ...Object.values(BUTTON),
  ...Object.values(TITLE),
  ...Object.values(TRAY_LABEL),
];

describe('문구', () => {
  it('승인된 제목과 문장을 그대로 쓴다', () => {
    expect(APP_NAME).toBe('도장을 바꿔야 하는 날');
    expect(TITLE).toEqual({ left: '바뀔 때마다 고치기', right: '바꾸기 쉽게 준비하기' });
    expect(BUTTON.swap).toBe('긴급 교체');
    expect(plain(HEADLINE.cracked)).toBe('이 도장 이제 믿을 수 없습니다');
    expect(plain(HEADLINE.done)).toBe('암호는 또 바뀝니다. 바꿀 준비를 해 두세요.');
    expect(SHARED_WORK).toBe('새 도장 마련과 받는 쪽 업데이트는 양쪽 모두 필요합니다.');
  });

  it('재생 시간 말고는 숫자를 내세우지 않는다', () => {
    expect(onScreen.filter((text) => /\d/u.test(text))).toEqual([APP_GIST]);
  });

  it('도장 교체를 크립토 어질리티 전체로 부르지 않는다', () => {
    expect(onScreen.join(' ')).not.toMatch(/어질리티|agil/iu);
  });

  it('길게 설명하지 않는다', () => {
    for (const text of onScreen) expect(plain(text).length).toBeLessThanOrEqual(34);
  });

  it('화면을 읽어 줄 때 그림 자리와 줄바꿈 표시가 남지 않는다', () => {
    for (const text of Object.values(HEADLINE)) expect(plain(text)).not.toMatch(/[{}|]|\s{2}/u);
  });
});

describe('앱 #1 링크', () => {
  it('배포 주소에서는 한 단계 위로 간다', () => {
    expect(simulatorHref('/pqc-hooking-lab/stamp-swap/')).toBe('../');
    expect(simulatorHref('/pqc-hooking-lab/stamp-swap/index.html')).toBe('../');
    const page = 'https://gsuhwan34-beep.github.io/pqc-hooking-lab/stamp-swap/';
    expect(new URL(simulatorHref(new URL(page).pathname), page).href).toBe(SIMULATOR_URL);
  });

  it('앱 #1이 위에 없는 곳에서는 공개 주소로 간다', () => {
    for (const path of ['/', '/index.html', '/C:/apps/stamp-swap/dist/index.html']) {
      expect(simulatorHref(path)).toBe(SIMULATOR_URL);
    }
  });
});
