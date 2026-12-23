# PQC Hooking Lab

양자내성암호(PQC) 전환 컨설팅을 위한 인터랙티브 프로토타입 및 도구 모음입니다.

## 라이브 데모
- **GitHub Pages**: https://gsuhwan34-beep.github.io/pqc-hooking-lab/

## 앱 목록

1. **`apps/crypto-agility-sim/` — 암호 전환 시뮬레이터 (v4 완성)**
   - **`일회성 교체` (`Rip-and-Replace`)** vs **`크립토 어질리티 기반 전환` (`Crypto-Agile`)** 비교
   - 단계별 `상황 장면` (`① NIST → ② KpqC → ③ 긴급 교체 → ④ 초기 준비 → 요약`) + 32px/56px 대조 헤더
   - `같은 짐, 다른 운반` 크기 도식 + 양쪽 코드 동시 Diff + HSM·클라이언트 팩트체크 점검 카드 + A4 1장 CISO 인쇄 요약

## 로컬 실행 & 검증

```powershell
cd apps/crypto-agility-sim
npm run test
npm run dev
```
