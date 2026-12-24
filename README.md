# PQC Lab

양자내성암호(PQC) 전환 컨설팅을 위한 인터랙티브 프로토타입 및 도구 모음입니다.

## 라이브 데모
- **App #1 — 암호 전환 시뮬레이터 (① 초기 준비 내 도장 비유 창 포함)**: https://gsuhwan34-beep.github.io/pqc-lab/
- **비유 자료 — 크립토 어질리티, 도장에 비유하면 (단독 보기)**: https://gsuhwan34-beep.github.io/pqc-lab/stamp-swap/
- **App #3 — 나라별 양자컴퓨터 대비 지도**: https://gsuhwan34-beep.github.io/pqc-lab/pqc-map/
- **App #4 — TEE 기반 소스코드 PQC 진단 도구 (검토 후 보류 판정 메모)**: https://gsuhwan34-beep.github.io/pqc-lab/tee-pqc-review/

- **[App #5 — PQC 진단 도구 모음](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/)** · [마켓 워치](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/diag-radar/) · [PQC-Scout](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/pqc-scout/) · [TSA 랩](https://gsuhwan34-beep.github.io/pqc-lab/tool-5/tsa-lab/)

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

5. **[PQC 진단 도구 모음](apps/hub/README.md)**
   - 마켓 워치에서 국내외 진단 도구를 비교하고 PQC-Scout에서 코드와 CBOM을 브라우저 안에서 점검합니다.
   - TSA 랩에서 타임스탬프 갱신 일정과 토큰 보관 용량을 비교합니다.

## 로컬 실행 & 검증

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
