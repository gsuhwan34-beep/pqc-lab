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

/** 두 칸은 같은 축(전환 접근 방식)의 두 갈래다. 호출 분리·가변 크기는 오른쪽 방식을 이루는 기법일 뿐이다. */
export const ARCH: Record<Arch, { label: string; en: string; gist: string }> = {
  simple: {
    label: '일회성 교체',
    en: 'Rip-and-Replace',
    gist: '바뀔 때마다 서비스를 직접 고침',
  },
  agile: {
    label: '크립토 어질리티 기반 전환',
    en: 'Crypto-Agile',
    gist: '바꾸기 쉬운 구조를 미리 마련',
  },
};

/** 두 방식의 고유색. 표지·장면·비교·요약에서 언제나 같은 면 색을 쓴다. */
export const ARCH_FILL: Record<Arch, string> = {
  simple: 'bg-simple-solid',
  agile: 'bg-agile',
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

export interface Friction {
  id: AgilityPillar;
  name: string;
  /** 무엇이 걸림돌인가 */
  what: string;
  /** 시뮬레이션에서 직접 확인하는가. 아니면 요약의 점검표로만 다룬다. */
  handsOn: boolean;
  /** 표지: 두 방식이 이 걸림돌을 넘는 법 */
  answer: Record<Arch, string>;
  /** 요약: 우리 시스템에서 확인할 질문 */
  check: string;
}

/** 암호를 바꿀 때 걸리는 네 곳. 표지와 요약 점검표가 같은 순서로 쓴다. */
export const FRICTIONS: readonly Friction[] = [
  {
    id: 'cbomVisibility',
    name: '찾기',
    what: '어디에 쓰였는지',
    handsOn: false,
    answer: { simple: '바꿀 때마다 직접 찾음', agile: '암호 목록(CBOM)으로 조회' },
    check: '특정 알고리즘을 쓰는 서비스·키·인증서 목록을 바로 조회할 수 있는가',
  },
  {
    id: 'abstraction',
    name: '바꾸기',
    what: '코드에 박힌 암호 이름',
    handsOn: true,
    answer: { simple: '서비스 코드마다 수정', agile: '코드는 그대로, 정책만 교체' },
    check: '서비스 코드가 알고리즘 이름 대신 공통 인터페이스만 호출하는가',
  },
  {
    id: 'variableSizing',
    name: '담기',
    what: '커진 서명 크기',
    handsOn: true,
    answer: { simple: '정해진 칸에서 넘침', agile: '가변 칸·짧은 번호로 여유' },
    check: '서명·키를 담는 컬럼과 토큰 형식에 고정 길이가 남아 있지 않은가',
  },
  {
    id: 'dualVersioning',
    name: '이어가기',
    what: '병행 검증과 롤백',
    handsOn: false,
    answer: { simple: '서비스마다 따로 구현', agile: '버전을 적어 함께 검증' },
    check:
      '저장된 서명마다 alg_id와 키 버전이 있어 두 알고리즘을 함께 검증하고, 문제가 생기면 되돌릴 수 있는가',
  },
];

/** 네 걸림돌 아래에 깔리는 바탕 */
export const FOUNDATION = {
  name: '우선순위와 반복 훈련',
  check: '무엇부터 바꿀지 정해 두었고, 교체를 정기적으로 연습하는가',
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
