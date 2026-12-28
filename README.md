# PQC Lab

양자내성암호(PQC)는 양자컴퓨터로도 풀기 어렵게 만든 암호입니다. PQC Lab은 지금 쓰는 암호를 PQC로 바꿀 때 무엇을 살펴봐야 하는지 보여 주는 웹 도구 모음입니다. 설치 없이 브라우저에서 바로 열립니다.

**[전체 포털 열기 →](https://gsuhwan34-beep.github.io/pqc-lab/portal/)**

<a href="https://gsuhwan34-beep.github.io/pqc-lab/portal/"><picture><source media="(max-width: 600px)" srcset="docs/images/pqc-lab-map-phone.png"><img src="docs/images/pqc-lab-map.png" width="838" alt="PQC Lab 구성도. 전환 이해는 1번과 2번, 도입 현황은 3번, 진단 도구는 4·5·6번, 전환 계획은 7번과 8번입니다. 1번 안에서 2번이 열리고, 5·6·7번은 묶음 페이지가 있습니다. 9번 전체 포털에서 1~8번을 모두 열 수 있습니다. 처음이라면 2번, 6번, 8번 순서로 보면 됩니다."></picture></a>

처음이라면 [2번](https://gsuhwan34-beep.github.io/pqc-lab/stamp-swap/) → [6번](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/pqc-scout/) → [8번](https://gsuhwan34-beep.github.io/pqc-lab/hndl/) 순서로 보세요. 아래 그림을 누르면 그 도구가 열립니다.

## 전환 이해

<a href="https://gsuhwan34-beep.github.io/pqc-lab/"><picture><source media="(max-width: 1110px)" srcset="docs/images/tool-1.png" width="700"><img align="left" width="400" src="docs/images/tool-1.png" alt="1번 화면. 긴급 교체 단계에서 일회성 교체는 4곳 수정, 크립토 어질리티 기반 전환은 0곳 수정에 중앙 정책 파일 1개 변경"></picture></a>

### [1. 암호 전환 시뮬레이터](https://gsuhwan34-beep.github.io/pqc-lab/)

암호가 바뀔 때마다 고치는 방식과 바꾸기 쉽게 미리 준비한 방식을 단계별로 비교합니다.

그림은 암호를 급히 바꾸는 단계입니다. 예시 서비스에서 한쪽은 네 곳을 고치고, 다른 쪽은 정책 파일 하나만 바꿉니다.

<br clear="all">

<a href="https://gsuhwan34-beep.github.io/pqc-lab/stamp-swap/"><picture><source media="(max-width: 1110px) and (prefers-reduced-motion: reduce)" srcset="docs/images/tool-2.png" width="700"><source media="(prefers-reduced-motion: reduce)" srcset="docs/images/tool-2.png"><source media="(max-width: 1110px)" srcset="docs/images/tool-2.gif" width="700"><img align="left" width="400" src="docs/images/tool-2.gif" alt="2번 애니메이션. 왼쪽은 네 줄의 도장을 하나씩 바꾸고, 오른쪽은 함께 쓰는 도장 하나만 바꿉니다"></picture></a>

### [2. 크립토 어질리티, 도장에 비유하면](https://gsuhwan34-beep.github.io/pqc-lab/stamp-swap/)

암호를 쉽게 바꿀 수 있는 구조가 왜 필요한지 10초 애니메이션으로 보여 줍니다.

1번의 초기 준비 화면에서도 열 수 있습니다.

<br clear="all">

## 도입 현황

<a href="https://gsuhwan34-beep.github.io/pqc-lab/pqc-map/"><picture><source media="(max-width: 1110px)" srcset="docs/images/tool-3.png" width="700"><img align="left" width="400" src="docs/images/tool-3.png" alt="3번 화면. 나라별로 양자내성암호를 지원하는 웹사이트 비율을 색으로 나타낸 세계지도. 한국은 25.8%"></picture></a>

### [3. 나라별 양자컴퓨터 대비 지도](https://gsuhwan34-beep.github.io/pqc-lab/pqc-map/)

양자내성암호를 쓰는 비율을 세계지도와 순위로 봅니다. 두 나라를 골라 비교할 수도 있습니다.

<sub>그림 자료: [GeoTrust Research, The State of SSL/TLS](https://www.geotrust.com/research/state-of-ssl), 2026년 10월, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ko)</sub>

<br clear="all">

## 진단 도구

<a href="https://gsuhwan34-beep.github.io/pqc-lab/tee-pqc-review/"><picture><source media="(max-width: 1110px)" srcset="docs/images/tool-4.png" width="700"><img align="left" width="400" src="docs/images/tool-4.png" alt="4번 화면. 코드를 외부 서버로 보내는 방식과 로컬에서 진단하는 방식을 비교한 그림과 표"></picture></a>

### [4. TEE 기반 소스코드 PQC 진단](https://gsuhwan34-beep.github.io/pqc-lab/tee-pqc-review/)

코드를 외부 격리 서버(TEE)로 보내 진단하는 방식과 로컬·오픈소스 CBOM 방식의 데이터 이동·신뢰 경계·운영 부담을 비교한 기술 검토 노트입니다.

<br clear="all">

<a href="https://gsuhwan34-beep.github.io/pqc-lab/tool-5/diag-radar/"><picture><source media="(max-width: 1110px)" srcset="docs/images/tool-5.png" width="700"><img align="left" width="400" src="docs/images/tool-5.png" alt="5번 화면. 진단 도구 72개 중 오픈소스 27개를 골라 보는 곳과 비용을 비교한 표"></picture></a>

### [5. PQC 진단 도구 마켓 워치](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/diag-radar/)

국내외 진단 도구 72개를 점검 범위와 비용, 제공 방식으로 비교합니다.

2026년 12월 24일 기준 공개 자료를 조사했습니다. 직접 설치해 본 도구는 없습니다.

<br clear="all">

<a href="https://gsuhwan34-beep.github.io/pqc-lab/tool-5/pqc-scout/"><picture><source media="(max-width: 1110px)" srcset="docs/images/tool-6.png" width="700"><img align="left" width="400" src="docs/images/tool-6.png" alt="6번 화면. 예제 코드에서 암호 사용 9건을 찾았고, 그중 3건이 양자 전환 대상"></picture></a>

### [6. PQC-Scout](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/pqc-scout/)

코드와 설정 파일에서 암호를 쓰는 곳을 찾고, RSA처럼 양자컴퓨터에 약한 암호를 표시합니다.

파일은 브라우저 안에서만 읽고 서버로 보내지 않습니다. 그림은 예제 코드를 검사한 결과입니다.

<br clear="all">

## 전환 계획

<a href="https://gsuhwan34-beep.github.io/pqc-lab/tool-5/tsa-lab/"><picture><source media="(max-width: 1110px)" srcset="docs/images/tool-7.png" width="700"><img align="left" width="400" src="docs/images/tool-7.png" alt="7번 화면. 2026년에 만든 문서를 2041년까지 보관할 때 세 가지 방식의 타임스탬프 갱신 일정 비교"></picture></a>

### [7. TSA 장기 무결성 랩](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/tsa-lab/)

전자문서가 그때 있었다는 증거인 타임스탬프를 언제 갱신할지, 저장 공간은 얼마나 필요한지 비교합니다.

연도와 건수는 바꿔 볼 수 있는 가정입니다.

<br clear="all">

<a href="https://gsuhwan34-beep.github.io/pqc-lab/hndl/"><picture><source media="(max-width: 1110px)" srcset="docs/images/tool-8.png" width="700"><img align="left" width="400" src="docs/images/tool-8.png" alt="8번 화면. 비밀 유지 기간 5년, 양자 해독까지 8년으로 가정하면 전환을 완료할 시간이 최대 3년"></picture></a>

### [8. HNDL 계산기](https://gsuhwan34-beep.github.io/pqc-lab/hndl/)

암호문을 지금 모아 뒀다가 나중에 양자컴퓨터로 푸는 위협을 HNDL이라고 합니다. 비밀로 지킬 기간과 양자 해독 시점을 정하면 암호 전환에 쓸 수 있는 시간이 나옵니다.

업종 예시는 가상 수치입니다.

<br clear="all">

## 전체 포털

<a href="https://gsuhwan34-beep.github.io/pqc-lab/portal/"><picture><source media="(max-width: 1110px)" srcset="docs/images/tool-9.png" width="700"><img align="left" width="400" src="docs/images/tool-9.png" alt="9번 화면. 도구를 분류별로 골라 볼 수 있는 PQC Lab 포털"></picture></a>

### [9. PQC Lab 포털](https://gsuhwan34-beep.github.io/pqc-lab/portal/)

1~8번을 한곳에 모았고, 분류별로 골라 볼 수 있습니다.

5·6·7번만 모은 [묶음 페이지](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/)도 있습니다.

<br clear="all">

## 알아 둘 점

- 교육·예비 점검용 프로토타입입니다. 결과만으로 실제 운영 환경의 안전성을 판단할 수 없습니다.
- 3번의 웹사이트 수치는 GeoTrust Research 2026년 10월 자료(CC BY 4.0)입니다.
- 3번의 폰·PC·운영체제 수치는 Cloudflare Radar 2026년 11~12월 자료(CC BY-NC 4.0)이며 비영리로만 쓸 수 있습니다.
- 3번을 열면 브라우저가 Cloudflare에 한 번 접속해 접속 국가와 키 교환 방식을 확인합니다. 저장하지는 않습니다.

3번의 집계 방식과 한계는 [지도 설명서](apps/pqc-map/README.md)에 있습니다.

## 직접 실행하기

[Node.js](https://nodejs.org/)가 필요합니다. 1·2·3번과 5·6·7번은 각 폴더에서 실행합니다. 6번을 예로 들면 다음과 같습니다.

```powershell
cd apps/pqc-scout
npm ci
npm test
npm run dev
```

8번과 9번은 설치할 패키지가 없습니다. 저장소 루트에서 검증하고 빌드합니다.

```powershell
npm --prefix apps/hndl test
npm --prefix apps/hndl run build
npm --prefix apps/portal test
npm --prefix apps/portal run build
```

| 번호 | 폴더 |
| --- | --- |
| 1 | [`apps/crypto-agility-sim`](apps/crypto-agility-sim) |
| 2 | [`apps/stamp-swap`](apps/stamp-swap) |
| 3 | [`apps/pqc-map`](apps/pqc-map) |
| 4 | [`apps/tee-pqc-review`](apps/tee-pqc-review) |
| 5 | [`apps/diag-radar`](apps/diag-radar) |
| 6 | [`apps/pqc-scout`](apps/pqc-scout) |
| 7 | [`apps/tsa-lab`](apps/tsa-lab) |
| 5~7 묶음 | [`apps/hub`](apps/hub) |
| 8 | [`apps/hndl`](apps/hndl) |
| 9 | [`apps/portal`](apps/portal) |

README 그림은 [`docs`](docs)에서 다시 만들 수 있습니다.
