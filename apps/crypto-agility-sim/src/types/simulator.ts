export type Arch = 'simple' | 'agile';

export type Phase = 0 | 1 | 2 | 3;

export type NodeId = 'client' | 'gateway' | 'auth' | 'api' | 'storage' | 'hsm';

export type NodeStatus = 'unchanged' | 'config' | 'code' | 'blocked';

export type ChangeKind =
  | 'code'      // 비즈니스/서비스 소스코드 수정
  | 'config'    // 중앙 정책/설정 변경
  | 'schema'    // DB 컬럼·토큰 포맷·프로토콜 스키마 변경
  | 'firmware'  // HSM 펌웨어·구형 클라이언트 앱 업데이트
  | 'deploy'    // 서비스 재빌드·재배포
  | 'upfront';  // 크립토 어질리티 초기 분리 설계·구축 투자

export type AgilityPillar =
  | 'abstraction'     // 호출 분리
  | 'variableSizing'  // 가변 크기·포맷 설계
  | 'dualVersioning'  // 알고리즘 버전 표기 & 병행 운용
  | 'cbomVisibility'; // 암호 자산 추적 (CBOM)

export interface PhaseMeta {
  phase: Phase;
  shortLabel: string;       // 타임라인 표시용 짧은 라벨 (예: "현재", "NIST PQC")
  title: string;            // 단계 제목
  actionLabel: string;      // 다음 단계로 넘어가는 주 버튼 라벨 (예: "NIST PQC 적용")
  summary: string;          // 1줄 객관적 맥락 설명
  isAssumption: boolean;    // Phase 3처럼 가정 시나리오인 경우 true
  assumptionBadge?: string; // 예: "가정 시나리오"
  referenceNote?: string;   // 예: "참고 사례: 2022년 NIST PQC 후보 SIKE 고전 해독"
  evidenceIds: string[];
}

export interface NodeMeta {
  id: NodeId;
  name: string;             // 예: "인증·서명 서버"
  role: string;             // 예: "JWT 발급 · 전자서명 생성/검증"
  layer: 'edge' | 'app' | 'data' | 'infra';
}

export interface ChangeItem {
  id: string;               // 단계가 바뀌어도 안정적인 고유 ID
  label: string;            // 짧은 작업명
  reason: string;           // 왜 이 변경이 필요한지 1줄 설명
  kind: ChangeKind;
  pillar?: AgilityPillar;   // 관련된 크립토 어질리티 4대 축
}

export interface ConstraintItem {
  id: string;
  label: string;
  detail: string;
  appliesToBoth: boolean;   // HSM 펌웨어·구형 클라이언트 등 양쪽 공통 제약은 true
}

export type SizeCheckResult = 'ok' | 'near' | 'exceeded';

export type SizeLimitKey =
  | 'dbSignatureColumn'     // DB 서명 컬럼 길이 (bytes/chars)
  | 'httpCookieLimit'       // 브라우저 쿠키 한도 (4,096 B)
  | 'httpHeaderLimit'       // 리버스 프록시/서버 헤더 한도 (8,192 B)
  | 'networkMtu';           // 이더넷 MTU (1,500 B)

export interface SizeCheck {
  id: string;
  limitKey: SizeLimitKey;
  field: string;            // 예: "JWT 인증 쿠키 (ML-DSA-65 서명 포함)"
  algorithm: string;        // 예: "ML-DSA-65 (FIPS 204)"
  rawBytes: number;         // 원시 서명/키 바이트 (예: 3309)
  encodedBytes: number;     // Base64url 등 인코딩 후 크기 (예: 4412)
  overheadBytes: number;    // 헤더·클레임·프로토콜 오버헤드
  totalBytes: number;       // 최종 전송/저장 바이트
  limitBytes: number;       // 현재 적용된 한도
  limitSource: string;      // 한도 출처 (예: "RFC 6265 브라우저 쿠키 권장 한도 4,096 B")
  configurable: boolean;    // 사용자가 한도 슬라이더로 조정 가능한지 여부
  minLimit?: number;
  maxLimit?: number;
  result: SizeCheckResult;
  note: string;             // 왜 통과/근접/초과인지 1줄 설명
}

export interface SizeLimitOverrides {
  dbSignatureColumn?: number;
  httpCookieLimit?: number;
  httpHeaderLimit?: number;
  networkMtu?: number;
}

export interface NodeState {
  nodeId: NodeId;
  arch: Arch;
  phase: Phase;
  status: NodeStatus;
  statusLabel: string;      // 짧은 한국어 상태 1~2단어 (예: "변경 없음", "정책 변경", "코드 수정", "제약·충돌")
  algorithms: string[];     // 현재 이 노드에서 활성화된 알고리즘 목록
  hasSizeExceeded: boolean; // 크기 제한 초과 칩 표시 여부
  changes: ChangeItem[];    // 이 단계에서 발생한 변경 지점 목록
  constraints: ConstraintItem[];
  sizeChecks: SizeCheck[];
  diffId?: string;          // 코드 탭에 연결할 Diff ID
  snippetPreview: string;   // 구조 카드에서 바로 보여줄 1줄 대표 코드/설정
}

export interface PhaseSnapshot {
  phase: Phase;
  meta: PhaseMeta;
  nodes: Record<NodeId, Record<Arch, NodeState>>;
  totals: Record<Arch, PhaseTotals>;
  blueprints: Record<Arch, ArchitectureBlueprint>;
}

export interface PhaseTotals {
  arch: Arch;
  phase: Phase;
  delta: number;                      // 해당 단계에서 새로 발생한 변경 지점 수 (changes 합계)
  cumulative: number;                 // Phase 0..phase 누적 변경 지점 수
  byKind: Record<ChangeKind, number>; // 해당 단계의 유형별 변경 지점 수
  cumulativeByKind: Record<ChangeKind, number>;
  upfront: number;                    // 초기 구축(upfront) 지점 수
  blockedNodes: number;               // 제약/크기초과 발생 노드 수
}

export interface CodeDiff {
  id: string;
  nodeId: NodeId;
  arch: Arch;
  phase: Phase;
  filename: string;
  language: 'typescript' | 'yaml' | 'sql' | 'nginx' | 'json';
  before: string;
  after: string;
  note: string;
}

export interface Evidence {
  id: string;
  claim: string;
  sourceLabel: string;
  sourceUrl?: string;
  type: 'standard' | 'measured' | 'assumption';
}

export interface ArchitectureBlueprint {
  arch: Arch;
  phase: Phase;
  label: string;                      // "단순 알고리즘 교체" | "암호 계층 분리 (Crypto-Agility)"
  tagline: string;                    // 1줄 구조 요약
  hasCentralLayer: boolean;
  centralLayerLabel?: string;         // 예: "중앙 암호 추상화 계층 · 정책/KMS"
  centralLayerPolicy?: string;        // 예: "policy: ML-DSA-65 + KpqC (dual-verify)"
  centralLayerChanged: boolean;
  pillars: {
    id: AgilityPillar;
    label: string;
    active: boolean;
    detail: string;
  }[];
  affectedServiceCount: number;
}

export interface SimulatorEngine {
  getAllPhases(): PhaseMeta[];
  getPhaseMeta(phase: Phase): PhaseMeta;
  getNodes(): NodeMeta[];
  getSnapshot(phase: Phase): PhaseSnapshot;
  getTotals(): PhaseTotals[];
  getDiff(id: string): CodeDiff | undefined;
  getEvidence(id: string): Evidence | undefined;
  getAllEvidence(): Evidence[];
  evaluateCustomSizeChecks(
    overrides: SizeLimitOverrides,
    phase: Phase,
    arch: Arch
  ): SizeCheck[];
}
