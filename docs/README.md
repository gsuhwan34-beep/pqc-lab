# README 그림 다시 만들기

`images/`의 그림은 모두 공개 사이트 화면에서 찍었습니다. 도구 화면이 바뀌면 이 폴더에서 다시 만들면 됩니다. Chrome이 설치돼 있어야 합니다.

```powershell
npm install
npm run images              # 전부
npm run images -- map 3 8   # 구성도와 3번, 8번만
```

| 파일 | 내용 |
| --- | --- |
| `images/pqc-lab-map.png` | 구성도 (넓은 화면) |
| `images/pqc-lab-map-phone.png` | 구성도 (휴대폰, 메신저) |
| `images/tool-1.png` ~ `tool-9.png` | 도구 화면 |
| `images/tool-2.gif` | 2번 애니메이션 |
| `src/diagram.html` | 구성도 원본. 제목, 분류, 그림은 포털에서 가져옵니다. |
| `src/frame.html` | 도구 화면을 감싸는 틀 |
| `make-images.mjs` | 찍을 화면과 자리 |

3번은 방문자의 접속 국가를 확인하는 요청을 막고, 웹사이트(GeoTrust) 지도만 찍습니다. 폰·PC 수치(Cloudflare Radar)는 비영리 조건이 있어 그림에 넣지 않습니다.
