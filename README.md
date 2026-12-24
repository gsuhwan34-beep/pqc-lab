# PQC Lab

양자내성암호(PQC) 전환 컨설팅을 위한 인터랙티브 프로토타입 및 도구 모음입니다.

**[9번 전체 포털 열기](https://gsuhwan34-beep.github.io/pqc-lab/portal/)** · [8번 HNDL 계산기 바로 열기](https://gsuhwan34-beep.github.io/pqc-lab/hndl/)

## 라이브 데모

| 번호 | 링크 | 살펴볼 내용 |
| --- | --- | --- |
| 1 | [암호 전환 시뮬레이터](https://gsuhwan34-beep.github.io/pqc-lab/) | 암호를 다시 교체할 때 설계에 따라 달라지는 작업량 |
| 2 | [도장 교체 애니메이션](https://gsuhwan34-beep.github.io/pqc-lab/stamp-swap/) | 도장에 비유한 암호 민첩성 |
| 3 | [나라별 PQC 전환 지도](https://gsuhwan34-beep.github.io/pqc-lab/pqc-map/) | 국가별 TLS 현황 |
| 4 | [TEE 진단 도구 검토 메모](https://gsuhwan34-beep.github.io/pqc-lab/tee-pqc-review/) | 제작을 보류한 이유 |
| 5 | [진단 도구 마켓 워치](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/diag-radar/) | 국내외 도구별 지원 범위와 출처 |
| 6 | [PQC-Scout](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/pqc-scout/) | 로컬 코드 검사와 CBOM 분석 |
| 7 | [TSA 랩](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/tsa-lab/) | 장기 보관 문서의 시점 증명과 갱신 |
| 8 | [HNDL 계산기](https://gsuhwan34-beep.github.io/pqc-lab/hndl/) | 비밀 유지 기간과 양자 해독 가정 시점에 따라 전환에 쓸 수 있는 시간 |

기존 [5~7번 묶음](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/)과 개별 주소도 그대로 사용할 수 있습니다.

## 앱 목록

1. **`apps/crypto-agility-sim/` — 암호 전환 시뮬레이터 (v4.3 완성)**
   - **`일회성 교체` (`Rip-and-Replace`)** vs **`크립토 어질리티 기반 전환` (`Crypto-Agile`)** 비교
   - 단계별 `상황 장면` (`① 초기 준비 → ② NIST → ③ KpqC → ④ 긴급 교체 → 요약`) + ① 초기 준비 비교 화면 내 `10초 보기` 도장 비유 창 연동
   - `같은 짐, 다른 운반` 크기 도식 + 양쪽 코드 동시 Diff + HSM·클라이언트 팩트체크 점검 카드 + A4 1장 CISO 인쇄 요약
2. **`apps/stamp-swap/` — 크립토 어질리티, 도장에 비유하면 (1번 앱 비유 자료)**
   - `바뀔 때마다 고치기` vs `바꾸기 쉽게 준비하기` 좌우 비교 컨베이어 애니메이션
   - 새 도장 면적 약 4.9배(App #1 긴급 교체 `3,309 B → 16,224 B` 비율) 크기 걸림·칸 확장 연출 + 바닥 누적 비교(`이번에 고친 곳`, `그동안 나간 옛 도장`)
   - React 없는 시간 기반 순수 SVG 모듈(`mountScene`, 1번 앱과 공유), `prefers-reduced-motion` 정지 3컷, `?mode=loop` / `?t=3.5` 지원
3. **`apps/pqc-map/` — 나라별 양자컴퓨터 대비 지도**
   - 세계지도에서 나라를 골라 웹사이트·폰·PC·TLS 1.3·CDN 사용률을 순위로 보고, 두 나라를 비교 (확대·이동, 영어·한국어, 공유 이미지)
   - 방문자의 브라우저가 양자내성 키 교환을 쓰는지 그 자리에서 확인
   - 자료: GeoTrust Research 2026년 10월 (CC BY 4.0), Cloudflare Radar 2026년 11~12월 (CC BY-NC 4.0, 비영리만 가능). 정의와 한계는 앱 화면과 [`apps/pqc-map/README.md`](apps/pqc-map/README.md)에 정리
4. **`apps/tee-pqc-review/` — TEE 기반 소스코드 PQC 진단 도구 (검토 후 보류 판정)**
   - **상태**: 검토 완료 · **제작 보류(폐지)**
   - **사유**: 오픈소스 오프라인 도구(PQ-Proof, cbomkit, sonar-cryptography) 및 국내 무료 폐쇄망 스캐너 대비 외부 업로드 거부감·도입 장벽이 크고 투입 대비 실효성이 낮음
   - **대안 방향**: 로컬·오픈소스 기반 경량 CBOM 도구 및 비업로드형 크립토 어질리티 체험 도구에 집중

5. **[마켓 워치](apps/diag-radar/README.md)** — 공개 자료에 근거한 진단 도구 비교
6. **[PQC-Scout](apps/pqc-scout/README.md)** — 브라우저에서 코드와 CBOM 점검
7. **[TSA 랩](apps/tsa-lab/README.md)** — 타임스탬프 갱신 일정과 토큰 용량 비교
8. **[HNDL 계산기](apps/hndl/README.md)** — 숫자 두 개로 전환에 남은 시간과 소요 기간별 착수 여유 확인
9. **[PQC Lab 포털](apps/portal/README.md)** — 1~8번 도구와 검토 자료 모음

## 로컬 실행 & 검증

8번과 9번은 저장소 루트에서 다음 명령으로 검증하고 빌드합니다.

```powershell
npm --prefix apps/hndl test
npm --prefix apps/hndl run build
npm --prefix apps/portal test
npm --prefix apps/portal run build
```

```powershell
# App #1
cd apps/crypto-agility-sim
npm run test
npm run dev

# App #2
cd apps/stamp-swap
npm run test
npm run dev

# App #3
cd apps/pqc-map
npm run test
npm run dev
```
