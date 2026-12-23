# 도장을 바꿔야 하는 날

믿을 수 없게 된 도장(암호)을 바꾸는 10초를 두 방식으로 나란히 보여주는 애니메이션입니다.

- **왼쪽 `바뀔 때마다 고치기`**: 줄마다 박힌 도장을 하나씩 떼어 내고, 새 도장이 커서 걸리면 상자의 도장 칸까지 넓힙니다. 늦지만 결국 끝납니다.
- **오른쪽 `바꾸기 쉽게 준비하기`**: 네 줄이 함께 쓰는 도장 하나를 바꿉니다. 칸은 처음부터 넉넉합니다.

이 앱은 **바꾸기**와 **담기**만 다룹니다. 암호 찾기, 이어가기, 준비에 드는 품은 [암호 전환 시뮬레이터](../crypto-agility-sim/)에서 봅니다.

## 실행

```powershell
npm install
npm run dev
npm test
npm run build   # tsc + vite build, 결과는 dist/
```

`base: './'`이므로 `dist/`를 어느 하위 경로에 올려도 됩니다. `/stamp-swap/` 아래에서는 앱 #1 링크가 `../`로, 그 밖에서는 공개 주소로 연결됩니다.

## 영상·정지 그림 뽑기

| 주소 | 화면 |
|---|---|
| `?mode=loop` | 버튼 없이 처음부터 끝까지 되풀이 |
| `?t=3.5` | 교체를 누른 뒤 3.5초의 모습에서 멈춤 |

운영체제에서 동작 줄이기를 켜면 전·중·후 정지 그림 3장이 나옵니다.

## 다른 화면에 넣기

```ts
import { mountScene } from './scene';

const scene = mountScene(el, { mode: 'loop' });               // 되풀이
mountScene(el, { mode: 'still', at: 'during' });              // 정지 그림: before | during | after | 초
mountScene(el, { mode: 'interactive', onPhase: console.log }); // scene.play()로 시작
scene.destroy();
```

React나 다른 라이브러리에 기대지 않습니다. 두 칸만 그리고 제목과 버튼은 넣는 쪽에서 정합니다. `el`의 폭이 700px 이상이면 좌우, 그보다 좁으면 위아래로 놓입니다.

## 구조

| 파일 | 하는 일 |
|---|---|
| `src/scene/timeline.ts` | 시각 `t` → 장면 상태. 순수 함수이고 연출 시각표가 모두 여기에 있음 |
| `src/scene/geometry.ts` | 크기와 자리 |
| `src/scene/clock.ts` | 단계와 시간 흐름 |
| `src/scene/draw.ts`, `marks.ts` | SVG 그리기 |
| `src/scene/mount.ts` | 화면에 붙이기 |
| `src/main.ts`, `copy.ts`, `link.ts` | 앱의 제목·버튼·문구·링크 |

## 정직하게 지킨 것

- 새 도장의 **면적은 옛 도장의 약 4.9배**입니다. 앱 #1 긴급 교체 단계의 서명 크기(ML-DSA-65 3,309 B → SLH-DSA-SHA2-192s 16,224 B)와 같은 비율입니다.
- 바닥에 쌓이는 도장은 애니메이션에서 버튼을 누른 뒤 실제로 찍힌 상자만 셉니다. 현실의 건수나 소요 시간을 뜻하지 않으므로 화면에 숫자로 쓰지 않습니다.
- 새 도장 마련과 받는 쪽 업데이트는 양쪽 모두 필요하다고 끝 화면에서 밝힙니다.
