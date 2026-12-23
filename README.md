# PQC Hooking Lab

양자내성암호(PQC) 전환 컨설팅을 위한 인터랙티브 프로토타입 및 도구 모음입니다.

## 라이브 데모
- **GitHub Pages**: https://gsuhwan34-beep.github.io/pqc-hooking-lab/

## 앱 목록

1. **`apps/crypto-agility-sim/` — 암호 전환 시뮬레이터 (B2B 아키텍처 버전, v2 완료)**
   - `단순 알고리즘 교체` vs `암호 계층 분리 (Crypto-Agility)` 구조 대비
   - 임의 작업 점수 카운팅 없이 실제 코드 결합 구조, 긴급 교체 병목, NIST FIPS 203/204/205 표준 크기 한도, 양쪽 공통 물리 제약(HSM·구형 앱)만 팩트로 비교
   - 다크 보안 인프라 콘솔 UI + A4 1장 CISO 인쇄 요약

## 로컬 실행 & 검증

```powershell
cd apps/crypto-agility-sim
npm run test
npm run dev
```
