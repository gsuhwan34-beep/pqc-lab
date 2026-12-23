import {
  Cpu,
  CreditCard,
  Database,
  DraftingCompass,
  Equal,
  FileCode2,
  KeyRound,
  Minus,
  MonitorSmartphone,
  SlidersHorizontal,
  TriangleAlert,
  Waypoints,
  type LucideIcon,
} from 'lucide-react';
import type {
  AgilityPillar,
  Arch,
  NodeId,
  NodeImpact,
  NodeMeta,
  Phase,
  PhaseSnapshot,
  SizeCheck,
  SizeLimitKey,
} from '../types/simulator';

/** 0~3은 시뮬레이션 단계, 4는 요약 화면. */
export type Stage = Phase | 4;
export const SUMMARY_STAGE = 4 as const;

export const PHASES: readonly Phase[] = [0, 1, 2, 3];
export const ARCHS: readonly Arch[] = ['simple', 'agile'];

export interface Selection {
  nodeId: NodeId;
  arch: Arch;
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export const ARCH: Record<Arch, { label: string; short: string; swatch: string }> = {
  simple: { label: '단순 알고리즘 교체', short: '단순 알고리즘 교체', swatch: 'bg-simple' },
  agile: { label: '암호 계층 분리 (Crypto-Agility)', short: '암호 계층 분리', swatch: 'bg-agile' },
};

/** tone은 `--tone` 변수를 지정하는 클래스다. 카드·배지·점이 모두 이 변수로 칠해진다. */
export const IMPACT: Record<NodeImpact, { tone: string; icon: LucideIcon }> = {
  unchanged: { tone: '[--tone:var(--color-simple)]', icon: Minus },
  upfront_design: { tone: '[--tone:var(--color-build)]', icon: DraftingCompass },
  policy_only: { tone: '[--tone:var(--color-policy)]', icon: SlidersHorizontal },
  code_redeploy: { tone: '[--tone:var(--color-edit)]', icon: FileCode2 },
  schema_break: { tone: '[--tone:var(--color-breach)]', icon: TriangleAlert },
  shared_infra: { tone: '[--tone:var(--color-shared)]', icon: Equal },
};

export const NODE: Record<NodeId, { short: string; icon: LucideIcon }> = {
  client: { short: '모바일·웹', icon: MonitorSmartphone },
  gateway: { short: 'API 게이트웨이', icon: Waypoints },
  auth: { short: '인증·서명', icon: KeyRound },
  api: { short: '결제 API', icon: CreditCard },
  storage: { short: 'DB·스토리지', icon: Database },
  hsm: { short: 'HSM·KMS', icon: Cpu },
};

export function splitLayers(nodes: NodeMeta[]): { services: NodeMeta[]; infra: NodeMeta[] } {
  return {
    services: nodes.filter((node) => node.layer !== 'infra'),
    infra: nodes.filter((node) => node.layer === 'infra'),
  };
}

export type ResponseKind = 'edit' | 'build' | 'policy' | 'none';

export interface ResponseScope {
  kind: ResponseKind;
  /** 서비스 쪽에서 손대야 하는 노드. 정책만 바뀌거나 변경이 없으면 빈 배열. */
  touched: NodeId[];
}

/** 초기 설계 투자와 교체 때마다 반복되는 코드 수정을 섞지 않고 구분한다. */
export function responseScope(
  snapshot: PhaseSnapshot,
  arch: Arch,
  services: NodeMeta[],
): ResponseScope {
  const summary = snapshot.summaries[arch];
  const ids = services.map((node) => node.id);
  const upfront = ids.filter((id) => snapshot.nodes[id][arch].impact === 'upfront_design');
  if (upfront.length > 0) return { kind: 'build', touched: upfront };

  const edited = ids.filter((id) => summary.codeTouchNodes.includes(id));
  if (edited.length > 0) return { kind: 'edit', touched: edited };

  const byPolicy =
    summary.policyTouchNodes.length > 0 || snapshot.blueprints[arch].centralLayerChanged;
  return { kind: byPolicy ? 'policy' : 'none', touched: [] };
}

export const RESPONSE: Record<ResponseKind, { caption: string; tone: string }> = {
  edit: { caption: '코드·스키마 수정', tone: IMPACT.code_redeploy.tone },
  build: { caption: '초기 분리 설계·구축', tone: IMPACT.upfront_design.tone },
  policy: { caption: '중앙 정책만 변경', tone: IMPACT.policy_only.tone },
  none: { caption: '변경 없음', tone: IMPACT.unchanged.tone },
};

export const CHECKPOINT: Record<AgilityPillar, string> = {
  abstraction: '서비스 코드가 알고리즘 이름 대신 공통 인터페이스만 호출하는가',
  variableSizing: '서명·키를 담는 컬럼과 토큰 형식에 고정 길이가 남아 있지 않은가',
  dualVersioning: '저장된 서명마다 alg_id와 키 버전이 있고 두 알고리즘을 함께 검증할 수 있는가',
  cbomVisibility: '특정 알고리즘을 쓰는 서비스·키·인증서 목록을 바로 조회할 수 있는가',
};

export const LIMIT_ORDER: readonly SizeLimitKey[] = [
  'dbSignatureColumn',
  'httpCookieLimit',
  'httpHeaderLimit',
  'networkMtu',
];

/** min/max/fallback은 엔진이 해당 단계에 값을 주지 않을 때만 쓰는 기본 범위. */
export const LIMIT: Record<
  SizeLimitKey,
  { label: string; min: number; max: number; fallback: number }
> = {
  dbSignatureColumn: { label: 'DB 서명 컬럼', min: 64, max: 65_535, fallback: 256 },
  httpCookieLimit: { label: 'HTTP 쿠키', min: 256, max: 8_192, fallback: 4_096 },
  httpHeaderLimit: { label: 'HTTP 헤더', min: 256, max: 32_768, fallback: 8_192 },
  networkMtu: { label: '네트워크 MTU', min: 576, max: 9_000, fallback: 1_500 },
};

/** 경로 MTU는 TCP가 나눠 보내므로 실패가 아니라 점검 대상으로 표기한다. */
export function sizeVerdict(check: SizeCheck): { label: string; tone: string } {
  if (check.result === 'ok') return { label: '한도 이내', tone: IMPACT.policy_only.tone };
  if (check.result === 'near') return { label: '한도 근접', tone: IMPACT.code_redeploy.tone };
  const gap = formatBytes(check.totalBytes - check.limitBytes);
  return check.limitKey === 'networkMtu'
    ? { label: `${gap} 초과 · 분할 점검`, tone: IMPACT.code_redeploy.tone }
    : { label: `한도 ${gap} 초과`, tone: IMPACT.schema_break.tone };
}

const numberFormat = new Intl.NumberFormat('ko-KR');

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

export function formatBytes(value: number): string {
  return `${numberFormat.format(value)} B`;
}

/** 엔진 라벨에 화살표가 포함돼 있어도 아이콘과 중복되지 않게 제거한다. */
export function trimArrow(label: string): string {
  return label.replace(/\s*(→|->|›|»)\s*$/u, '');
}
