# App #1 Spec — 암호 전환 시뮬레이터 (Crypto-Agility Impact Simulator)

## 1. 제품 목표 & 톤앤매너
- **디자인 레퍼런스**: Cloudflare Radar (`radar.cloudflare.com`) — 깔끔한 라이트 기반 인프라/보안 콘솔 (슬레이트/화이트 배경, 정교한 보더, 절제된 컬러, 긴 에세이 텍스트 배제, 데이터·구조 중심).
- **문구 원칙**: AI티 나는 공포·극적 마케팅 문구 금지 (예: "오늘 아침 암호가 깨졌습니다!" 금지). 담백하고 사실적인 한국어 엔지니어링/의사결정 언어 사용.
- **확정 명칭**:
  - 앱 제목: **`암호 전환 시뮬레이터`**
  - 부제: **`같은 전환을 두 구조에 적용하고 변경 범위를 비교합니다.`**
  - 왼쪽 구조 (`simple`): **`단순 알고리즘 교체`**
  - 오른쪽 구조 (`agile`): **`암호 계층 분리 (Crypto-Agility)`**

## 2. 크립토 어질리티 4대 핵심 축 (반드시 시각적·데이터적으로 반영)
1. **암호 호출 분리 (`abstraction`)**: 비즈니스 코드 직접 호출 vs 중앙 암호 추상화 계층·정책
2. **가변 크기·포맷 설계 (`variableSizing`)**: 고정 컬럼/쿠키 한도 vs 가변 스키마·참조 토큰 (ECDSA 64B → ML-DSA-65 3,309B / Base64url 4,412자 대응)
3. **알고리즘 버전 표기 & 병행 운용 (`dualVersioning`)**: `alg_id` 기반 무중단 NIST + KpqC 이중 지원
4. **암호 자산 추적 (`cbomVisibility`)**: 수동 코드 수색 vs CBOM 기반 영향 범위 즉시 식별

## 3. 한 방향 타임라인 + 완료 후 자유 재탐색
- 단계 구성: `Phase 0 (현재)` → `Phase 1 (NIST PQC 전환)` → `Phase 2 (KpqC 병행 지원)` → `Phase 3 (긴급 알고리즘 교체 · 가정 시나리오)` → `요약(A4 1장 CISO 인쇄 뷰)`
- **첫 진행**: 상단 얇은 타임라인 바와 **주 버튼 1개**(`NIST PQC 적용` → `KpqC 병행 추가` → `긴급 교체 적용` → `최종 요약 보기`)로 한 방향 진행. 자동재생 없음. 지나온 단계는 언제든 클릭 가능하며, Phase 3 완료 후 전체 단계 자유 재탐색 가능. (발표/시연용으로 `전체 바로 보기` 보조 링크 제공)

## 4. 핵심 정직성 원칙 (신뢰성 필수 조건)
- **초기 투자 정직 표기**: `암호 계층 분리 (Crypto-Agility)`는 Phase 0~1에 추상화 계층·가변 스키마·CBOM 구축 작업(`upfront`)이 들어가므로 초반 변경 지점이 더 많거나 비슷할 수 있음을 그대로 보여준다.
- **공통 제약 표기**: HSM 펌웨어 업그레이드와 구형 모바일 클라이언트 앱 업데이트는 **두 구조 모두**에 동일하게 남는 제약으로 표기한다.
- **변경 지점 집계 기준 투명화**: 근거 없는 원화/절감률(%) 대신 `code / config / schema / firmware / deploy / upfront` 6개 유형별 변경 지점 수로 집계하며, "규모가 다른 항목을 동일 1건으로 합산한 모델"이라는 한계를 명시한다.
- **정확한 암호 스펙 근거**:
  - ECDSA P-256 raw 서명: `64 B`
  - ML-DSA-65 (FIPS 204): 서명 `3,309 B`, 공개키 `1,952 B`, Base64url 인코딩 서명 `4,412 B` (4,096 B 브라우저 쿠키 한도 초과; 8,192 B HTTP 헤더는 전체 토큰·클레임 합산으로 판정)
  - X25519: 공개키 `32 B` vs X25519MLKEM768 (TLS 하이브리드): `1,216 B` (X25519 32 B + ML-KEM-768 1,184 B)
  - KpqC (2025년 1월 최종 선정 알고리즘: SMAUG-T, NTRU+, HAETAE, AIMer)는 공식 발표 명칭과 출처를 명시하되, 미확정 바이트 수치는 임의 추정치로 단정하지 않고 `standard`/`assumption`으로 명확히 구분한다.
  - Phase 3(`긴급 알고리즘 교체`)에는 `가정 시나리오` 배지와 2022년 NIST PQC 후보 SIKE의 고전 해독 사례를 근거로 표시한다.

## 5. 파일 소유권 (충돌 방지)
- **Neon (총괄)**: 프로젝트 스캐폴딩 (`package.json`, `vite.config.ts`, `tsconfig.json`, `tailwind`), `src/types/simulator.ts`, 최종 통합 & 검수
- **Astra 6.3 (`persistent`)**: `src/engine/` 전부 (`data.ts`, `sizeChecks.ts`, `diffs.ts`, `evidence.ts`, `index.ts`) + `src/engine/__tests__/engine.test.ts` (Vitest 100% 통과)
- **Opus 5.6 (`xhigh`)**: `index.html`, `src/index.css`, `src/App.tsx`, `src/components/` 전부 (Cloudflare Radar 스타일 UI, 구조 비교 다이어그램, 6행 비교표 + 4칸 이력 스트립, 누적 계단 차트, 480px 우측 상세 드로어, 3,309B 크기 제한 인터랙티브 패널, A4 CISO 인쇄 뷰)
