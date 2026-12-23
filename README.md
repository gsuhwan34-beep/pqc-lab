# PQC Hooking Lab

양자내성암호(PQC) 전환 컨설팅을 위한 인터랙티브 프로토타입 및 도구 모음입니다.

## 라이브 데모
- **App #1 — 암호 전환 시뮬레이터 (① 초기 준비 내 도장 비유 창 포함)**: https://gsuhwan34-beep.github.io/pqc-hooking-lab/
- **비유 자료 — 크립토 어질리티, 도장에 비유하면 (단독 보기)**: https://gsuhwan34-beep.github.io/pqc-hooking-lab/stamp-swap/

## 앱 목록

1. **`apps/crypto-agility-sim/` — 암호 전환 시뮬레이터 (v4.3 완성)**
   - **`일회성 교체` (`Rip-and-Replace`)** vs **`크립토 어질리티 기반 전환` (`Crypto-Agile`)** 비교
   - 단계별 `상황 장면` (`① 초기 준비 → ② NIST → ③ KpqC → ④ 긴급 교체 → 요약`) + ① 초기 준비 비교 화면 내 `10초 보기` 도장 비유 창 연동
   - `같은 짐, 다른 운반` 크기 도식 + 양쪽 코드 동시 Diff + HSM·클라이언트 팩트체크 점검 카드 + A4 1장 CISO 인쇄 요약
2. **`apps/stamp-swap/` — 크립토 어질리티, 도장에 비유하면 (1번 앱 비유 자료)**
   - `바뀔 때마다 고치기` vs `바꾸기 쉽게 준비하기` 좌우 비교 컨베이어 애니메이션
   - 새 도장 면적 약 4.9배(App #1 긴급 교체 `3,309 B → 16,224 B` 비율) 크기 걸림·칸 확장 연출 + 바닥 누적 비교(`이번에 고친 곳`, `그동안 나간 옛 도장`)
   - React 없는 시간 기반 순수 SVG 모듈(`mountScene`, 1번 앱과 공유), `prefers-reduced-motion` 정지 3컷, `?mode=loop` / `?t=3.5` 지원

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
```
