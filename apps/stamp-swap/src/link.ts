/*
 * 앱 #1(암호 전환 시뮬레이터)은 배포 주소의 한 단계 위에 있다.
 * 개발 서버나 다른 곳에서 열면 위쪽에 앱 #1이 없으므로 공개 주소로 보낸다.
 */

export const SIMULATOR_URL = 'https://gsuhwan34-beep.github.io/pqc-hooking-lab/';

export function simulatorHref(pathname: string): string {
  return /\/stamp-swap\/(?:index\.html)?$/u.test(pathname) ? '../' : SIMULATOR_URL;
}
