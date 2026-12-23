export type Arch = 'simple' | 'agile';

export type Phase = 0 | 1 | 2 | 3;

export type NodeId = 'client' | 'gateway' | 'auth' | 'api' | 'storage' | 'hsm';

/**
 * 임의 점수 카운팅 없이, 해당 구성요소에 발생하는 실제 구조적 영향 유형만 표기한다.
 */
export type NodeImpact =
  | 'unchanged'      // 변경 없음
  | 'upfront_design' // 초기 분리 설계·구축 (1회성 아키텍처 투자)
  | 'policy_only'    // 비즈니스 코드 유지 · 중앙 정책/프로바이더 교체
  | 'code_redeploy'  // 서비스 소스코드 수정 + 재빌드·재배포 필요
  | 'schema_break'   // 저장/전송 크기 한도 초과로 스키마·토큰 포맷 수정 필요
  | 'shared_infra';  // HSM 펌웨어·구형 클라이언트 등 양쪽 공통 물리/외부 제약

export type AgilityPillar =
  | 'abstraction'     // 호출 분리
  | 'variableSizing'  // 가변 크기·포맷 설계
  | 'dualVersioning'  // 알고리즘 버전 표기 & 병행 운용
  | 'cbomVisibility'; // 암호 자산 추적 (CBOM)

export interface PhaseMeta {
  phase: Phase;
  shortLabel: string;
  title: string;
  actionLabel: string;
  summary: string;
  triggerContext: string;     // 왜 이 전환/교체가 발생하는지 핵심 맥락 1줄
  isAssumption: boolean;
  assumptionBadge?: string;
  referenceNote?: string;
  evidenceIds: string[];
}

export interface NodeMeta {
  id: NodeId;
  name: string;
  role: string;
  layer: 'edge' | 'app' | 'data' | 'infra';
}

export interface ConstraintItem {
  id: string;
  label: string;
  detail: string;
  appliesToBoth: boolean;
}

export type SizeCheckResult = 'ok' | 'near' | 'exceeded';

export type SizeLimitKey =
  | 'dbSignatureColumn'
  | 'httpCookieLimit'
  | 'httpHeaderLimit'
  | 'networkMtu';

export interface SizeCheck {
  id: string;
  limitKey: SizeLimitKey;
  field: string;
  algorithm: string;
  rawBytes: number;
  encodedBytes: number;
  overheadBytes: number;
  totalBytes: number;
  limitBytes: number;
  limitSource: string;
  configurable: boolean;
  minLimit?: number;
  maxLimit?: number;
  result: SizeCheckResult;
  note: string;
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
  impact: NodeImpact;
  impactLabel: string;        // 간결한 한국어 라벨 (예: "코드 수정·재배포", "정책만 교체", "양쪽 공통 제약")
  actionSummary: string;      // 1줄 팩트 설명 (임의 작업 쪼개기 금지)
  algorithms: string[];
  hasSizeExceeded: boolean;
  constraints: ConstraintItem[];
  diffId?: string;
  snippetPreview: string;     // 구조도 노드 안에 표시되는 1줄 코드/설정
}

export interface ArchPhaseSummary {
  arch: Arch;
  phase: Phase;
  codeTouchNodes: NodeId[];      // 이 단계에서 비즈니스 코드/스키마 수정이 필요한 서비스 노드들
  policyTouchNodes: NodeId[];    // 중앙 정책/설정만으로 대응되는 노드들
  sharedConstraintNodes: NodeId[]; // HSM/구형 클라이언트 등 양쪽 공통 제약 노드들
  sizeExceededCount: number;     // 실제 표준 크기 한도를 초과한 항목 수
  responseProfile: string;       // 긴급 교체 대응 성격 1줄 (예: "서비스 코드·스키마 수정 후 전사 QA·재배포 필요")
  bottleneck: string;            // 핵심 병목 요인 1줄 (가짜 일수/원화/퍼센트 금지)
}

export interface ArchitectureBlueprint {
  arch: Arch;
  phase: Phase;
  label: string;                 // "단순 알고리즘 교체" | "암호 계층 분리 (Crypto-Agility)"
  tagline: string;
  hasCentralLayer: boolean;
  centralLayerLabel?: string;
  centralLayerPolicy?: string;
  centralLayerChanged: boolean;
  pillars: {
    id: AgilityPillar;
    label: string;
    active: boolean;
    detail: string;
  }[];
}

export interface PhaseSnapshot {
  phase: Phase;
  meta: PhaseMeta;
  nodes: Record<NodeId, Record<Arch, NodeState>>;
  summaries: Record<Arch, ArchPhaseSummary>;
  blueprints: Record<Arch, ArchitectureBlueprint>;
  sizeChecks: Record<Arch, SizeCheck[]>;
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

export interface SimulatorEngine {
  getAllPhases(): PhaseMeta[];
  getPhaseMeta(phase: Phase): PhaseMeta;
  getNodes(): NodeMeta[];
  getSnapshot(phase: Phase): PhaseSnapshot;
  getDiff(id: string): CodeDiff | undefined;
  getEvidence(id: string): Evidence | undefined;
  getAllEvidence(): Evidence[];
  evaluateCustomSizeChecks(
    overrides: SizeLimitOverrides,
    phase: Phase,
    arch: Arch
  ): SizeCheck[];
}
