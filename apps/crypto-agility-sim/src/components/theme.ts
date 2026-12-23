import {
  Cpu,
  CreditCard,
  Database,
  KeyRound,
  MonitorSmartphone,
  Waypoints,
  type LucideIcon,
} from 'lucide-react';
import type { AgilityPillar, Arch, NodeId, Phase, SizeLimitKey } from '../types/simulator';

/** 0~3은 시뮬레이션 단계, 4는 요약 화면. */
export type Stage = Phase | 4;
export const SUMMARY_STAGE = 4 as const;

export const PHASES: readonly Phase[] = [0, 1, 2, 3];
export const ARCHS: readonly Arch[] = ['simple', 'agile'];

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export const ARCH: Record<Arch, { label: string; short: string }> = {
  simple: { label: '단순 알고리즘 교체', short: '단순 교체' },
  agile: { label: '암호 계층 분리 (Crypto-Agility)', short: '계층 분리' },
};

export const NODE: Record<NodeId, { short: string; icon: LucideIcon }> = {
  auth: { short: '인증·서명', icon: KeyRound },
  api: { short: '결제 API', icon: CreditCard },
  storage: { short: 'DB·스토리지', icon: Database },
  gateway: { short: '게이트웨이', icon: Waypoints },
  client: { short: '모바일·웹', icon: MonitorSmartphone },
  hsm: { short: 'HSM·KMS', icon: Cpu },
};

/** 차이가 큰 서비스부터, 두 방식이 같은 항목은 마지막에 둔다. */
export const NODE_ORDER: readonly NodeId[] = [
  'auth',
  'api',
  'storage',
  'gateway',
  'client',
  'hsm',
];

/** 서비스를 직접 고르기 전까지 단계마다 먼저 여는 서비스. 짐을 나르는 차이가 바로 보이는 곳이다. */
export const DEFAULT_NODE: Record<Phase, NodeId> = { 0: 'auth', 1: 'auth', 2: 'auth', 3: 'api' };

export const CHECKPOINT:Record<AgilityPillar, string> = {
  abstraction: '서비스 코드가 알고리즘 이름 대신 공통 인터페이스만 호출하는가',
  variableSizing: '서명·키를 담는 컬럼과 토큰 형식에 고정 길이가 남아 있지 않은가',
  dualVersioning: '저장된 서명마다 alg_id와 키 버전이 있고 두 알고리즘을 함께 검증할 수 있는가',
  cbomVisibility: '특정 알고리즘을 쓰는 서비스·키·인증서 목록을 바로 조회할 수 있는가',
};

export const LIMIT_LABEL: Record<SizeLimitKey, string> = {
  dbSignatureColumn: 'DB 서명 칸',
  httpCookieLimit: '로그인 쿠키',
  httpHeaderLimit: '내부 전달 헤더',
  networkMtu: '첫 통신 패킷',
};

const numberFormat = new Intl.NumberFormat('ko-KR');

export function formatBytes(value: number): string {
  return `${numberFormat.format(value)} B`;
}
