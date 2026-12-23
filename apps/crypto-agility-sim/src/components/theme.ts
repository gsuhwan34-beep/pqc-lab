import {
  Code2,
  Cpu,
  Hammer,
  RefreshCw,
  SlidersHorizontal,
  TableProperties,
  type LucideIcon,
} from 'lucide-react';
import type {
  Arch,
  ChangeKind,
  NodeState,
  Phase,
  SizeCheckResult,
  SizeLimitKey,
} from '../types/simulator';

/** 증가분 표기: 0은 부호 없이 쓴다. */
export function formatDelta(value: number): string {
  return value > 0 ? `+${value}` : '0';
}

/** 0~3은 시뮬레이션 단계, 4는 요약 화면. */
export type Stage = Phase | 4;
export const SUMMARY_STAGE = 4 as const;

export const PHASES: readonly Phase[] = [0, 1, 2, 3];
export const ARCHS: readonly Arch[] = ['simple', 'agile'];

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export const ARCH: Record<Arch, { label: string; short: string; color: string; swatch: string }> = {
  simple: {
    label: '단순 알고리즘 교체',
    short: '단순 알고리즘 교체',
    color: '#475569',
    swatch: 'bg-simple',
  },
  agile: {
    label: '암호 계층 분리 (Crypto-Agility)',
    short: '암호 계층 분리',
    color: '#2563eb',
    swatch: 'bg-agile',
  },
};

/**
 * 화면용 상태 톤. 엔진의 `blocked`를 둘로 나눈다.
 * - constraint: 펌웨어·구형 앱·경로 MTU처럼 점검이 필요한 제약
 * - blocked: 저장·전송 한도를 실제로 넘은 상태
 */
export type Tone = 'unchanged' | 'config' | 'code' | 'constraint' | 'blocked';

export const TONE_ORDER: readonly Tone[] = [
  'unchanged',
  'config',
  'code',
  'constraint',
  'blocked',
];

export const TONE: Record<Tone, { legend: string; badge: string; block: string }> = {
  unchanged: {
    legend: '변경 없음',
    badge: 'border-slate-200 bg-slate-50 text-slate-600',
    block: 'bg-slate-100 border-slate-200',
  },
  config: {
    legend: '정책 변경',
    badge: 'border-teal-200 bg-teal-50 text-teal-800',
    block: 'bg-config border-config',
  },
  code: {
    legend: '코드 수정·구축',
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    block: 'bg-code border-code',
  },
  constraint: {
    legend: '제약·점검',
    badge: 'border-red-200 bg-white text-red-700',
    block: 'bg-red-100 border-red-300 text-red-700',
  },
  blocked: {
    legend: '크기 초과',
    badge: 'border-red-200 bg-red-50 text-red-700',
    block: 'bg-blocked border-blocked text-white',
  },
};

/** 경로 MTU는 TCP가 분할하므로 실패가 아니라 점검 대상으로 본다. */
export function hasHardLimit(state: NodeState): boolean {
  return state.sizeChecks.some(
    (check) => check.result === 'exceeded' && check.limitKey !== 'networkMtu',
  );
}

export function toneOf(state: NodeState): Tone {
  if (state.status !== 'blocked') return state.status;
  return hasHardLimit(state) ? 'blocked' : 'constraint';
}
export const KIND_ORDER: readonly ChangeKind[] = [
  'code',
  'schema',
  'config',
  'deploy',
  'firmware',
  'upfront',
];

export const KIND: Record<
  ChangeKind,
  { label: string; short: string; long: string; icon: LucideIcon; badge: string }
> = {
  code: {
    label: '코드',
    short: '코드',
    long: '소스코드 수정',
    icon: Code2,
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  schema: {
    label: '스키마',
    short: '스키마',
    long: '컬럼·포맷·스키마 변경',
    icon: TableProperties,
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  config: {
    label: '정책·설정',
    short: '정책',
    long: '중앙 정책·설정 변경',
    icon: SlidersHorizontal,
    badge: 'border-teal-200 bg-teal-50 text-teal-800',
  },
  deploy: {
    label: '재배포',
    short: '재배포',
    long: '재빌드·재배포',
    icon: RefreshCw,
    badge: 'border-slate-200 bg-slate-50 text-slate-700',
  },
  firmware: {
    label: '펌웨어·앱',
    short: '펌웨어',
    long: '펌웨어·구형 앱 업데이트',
    icon: Cpu,
    badge: 'border-slate-200 bg-slate-50 text-slate-700',
  },
  upfront: {
    label: '초기 구축',
    short: '초기구축',
    long: '초기 분리 설계·구축',
    icon: Hammer,
    badge: 'border-blue-200 bg-blue-50 text-blue-800',
  },
};

export const SIZE_RESULT: Record<SizeCheckResult, { label: string; badge: string }> = {
  ok: { label: '한도 이내', badge: TONE.unchanged.badge },
  near: { label: '한도 근접', badge: TONE.code.badge },
  exceeded: { label: '크기 초과', badge: TONE.blocked.badge },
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
  { label: string; hint: string; min: number; max: number; fallback: number }
> = {
  dbSignatureColumn: {
    label: 'DB 서명 컬럼 길이',
    hint: '서명 값을 저장하는 컬럼의 최대 길이',
    min: 64,
    max: 8192,
    fallback: 64,
  },
  httpCookieLimit: {
    label: 'HTTP 쿠키 한도',
    hint: '브라우저가 쿠키 1개에 허용하는 크기',
    min: 1024,
    max: 8192,
    fallback: 4096,
  },
  httpHeaderLimit: {
    label: 'HTTP 헤더 한도',
    hint: '프록시·서버의 요청 헤더 버퍼 크기',
    min: 2048,
    max: 32768,
    fallback: 8192,
  },
  networkMtu: {
    label: '네트워크 MTU',
    hint: '패킷 1개에 담을 수 있는 크기',
    min: 576,
    max: 9000,
    fallback: 1500,
  },
};

/** 이 단계에서 무언가 바뀌었거나 제약이 걸린 상태인지. */
export function isTouched(state: NodeState): boolean {
  return state.changes.length > 0 || state.status !== 'unchanged';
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

export function uniqueBy<T>(items: readonly T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = key(item);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
