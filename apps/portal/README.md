# 9 · PQC Lab 전체 포털

학습 자료, 시장 조사, 진단 프로그램, 시나리오 계산기를 한곳에 모읍니다. 여덟 항목을 같은 크기의 카드로 나란히 보여 주며, 4번은 진단 방식의 장단점을 비교한 기술 검토 문서입니다. 8번은 비밀 유지 기간과 양자 해독 가정 시점만으로 전환에 남은 시간을 계산합니다.

| 번호 | 자료 | 사이트 기준 경로 |
| --- | --- | --- |
| 1 | 암호 전환 시뮬레이터 | `/` |
| 2 | 도장으로 보는 암호 민첩성 | `/stamp-swap/` |
| 3 | 나라별 PQC 전환 지도 | `/pqc-map/` |
| 4 | TEE 기반 소스코드 PQC 진단 (기술 비교) | `/tee-pqc-review/` |
| 5 | 진단 도구 마켓 워치 | `/tool-5/diag-radar/` |
| 6 | PQC-Scout | `/tool-5/pqc-scout/` |
| 7 | TSA 랩 | `/tool-5/tsa-lab/` |
| 8 | HNDL 계산기 | `/hndl/` |

기준 주소는 `https://gsuhwan34-beep.github.io/pqc-lab/`입니다. 5~7번은 기존 공유 링크를 유지하기 위해 URL에 `tool-5`가 남아 있습니다. 3번의 데이터 이용 조건과 집계 방식은 [지도 문서](../pqc-map/README.md)에 정리돼 있습니다.

## 빌드

이 디렉터리에서 `npm test`와 `npm run build`를 실행합니다. 빌드 결과는 `dist/index.html`입니다. 로컬에서 두 앱을 함께 열 때는 `portal/index.html`과 `hndl/index.html`을 같은 상위 폴더 아래에 둡니다. 1~7번은 기존 공개 사이트로 연결됩니다.
