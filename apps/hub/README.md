# PQC Lab 포털

세 앱을 각각 빌드한 다음 저장소 루트에서 아래 명령으로 로컬 공유본을 만듭니다. 앱별 의존성이 없다면 해당 앱 폴더에서 먼저 `npm ci`를 실행하세요.

```powershell
npm --prefix apps/diag-radar run build
npm --prefix apps/pqc-scout run build
npm --prefix apps/tsa-lab run build
node apps/hub/build.mjs
```

완성본은 `dist/PQC-Lab/index.html`입니다. 메신저로 전달할 때는 PQC-Lab 폴더 전체를 압축하세요. 세 앱의 개별 HTML은 각각 단독으로 열 수 있습니다. 포털 원본은 배포 시 형제 디렉터리를 참조하고, 공유본은 하위 디렉터리를 참조합니다.

세 앱을 빌드한 후 `node apps/hub/build.mjs --pages`를 실행하면 GitHub Pages용 `dist/tool-5/`가 생성됩니다. 이 폴더의 네 HTML 파일만 `gh-pages` 브랜치의 `tool-5/`에 배포합니다. 시작 주소는 [5번 도구](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/)입니다.

두 버전 모두 마켓 워치의 외부 글꼴 요청을 제거합니다. 보조 자료와 출처 링크는 인터넷이 필요합니다.
