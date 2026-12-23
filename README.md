# PQC Hooking Lab

양자내성암호(PQC) 전환 컨설팅을 위한 인터랙티브 프로토타입 및 도구 모음입니다.  
Cloudflare Radar 스타일의 데이터·구조 중심 UI를 기준으로 1번부터 순차 제작합니다.

## 앱 목록 및 진행 현황

1. **`apps/crypto-agility-sim/` — 암호 전환 시뮬레이터** *(진행 중)*
   - `단순 알고리즘 교체` vs `암호 계층 분리 (Crypto-Agility)` 구조 비교
   - 3단계 전환 시나리오 (`NIST PQC 전환` → `KpqC 병행 지원` → `긴급 알고리즘 교체`)
   - 6개 시스템 비교표 + 구조 비교 다이어그램 + 코드 Diff + 3,309B 크기 제한 검사 + CISO 1페이지 요약

## 로컬 실행

```powershell
cd apps/crypto-agility-sim
npm run dev
```

## 테스트 및 빌드

```powershell
cd apps/crypto-agility-sim
npm run test
npm run build
```
