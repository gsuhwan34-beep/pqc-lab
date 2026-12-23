# App #1 Spec (v4 Final) — 암호 전환 시뮬레이터

## 1. 목적 & 명칭
- **비교 축**: **`일회성 교체` (`Rip-and-Replace`)** vs **`크립토 어질리티 기반 전환` (`Crypto-Agile`)**
- **스토리 순서**: `표지 → ① NIST → ② KpqC → ③ 긴급 교체 → ④ 초기 준비 → 요약`

## 2. 핵심 UX 구성
1. **단계별 `상황 장면` (`SceneScreen` + `SceneArt`)**: 첫 진입 시 `지금 상태 → 벌어진 일 → 해야 할 일`을 큰 그림으로 제시 후 비교 화면 진입 (`장면 다시 보기` 지원)
2. **강한 좌/우 대조 헤더 (`ComparePane`)**: 흰색 상단 바 + 진한 먹색 vs 선명한 파랑 고정 헤더(`Rip-and-Replace` / `Crypto-Agile`, 32px 제목, 56px 결과 숫자, `장비·앱 준비는 별도`)
3. **좌측 서비스 선택 (`ServiceRail`)**: 범례 없는 클릭형 카드 목록 + 우측 제자리 비교
4. **크기·코드·공통 제약**: `같은 짐, 다른 운반` 도식(`SizeSection`) + 양쪽 코드 동시 Diff(`CodeCard`) + HSM/클라이언트 점검 카드 + A4 1장 인쇄 요약(`SummarySheet`)
