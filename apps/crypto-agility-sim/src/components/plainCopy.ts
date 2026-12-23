import { simulatorEngine } from '../engine';
import type { Arch, CodeDiff, NodeId, Phase, PhaseSnapshot } from '../types/simulator';
import { diffLines, type DiffLine } from './diff';

/*
 * 엔진의 기술 설명을 비전문가가 읽을 문장으로 옮긴다.
 * 판정(누가 무엇을 고치는가)과 코드·수치는 모두 엔진에서 가져온다.
 */

/* ── 단계 ─────────────────────────────────────────────── */

export interface PhaseCopy {
  /** 이야기 순서. 상단 경로의 번호와 같다. */
  mark: string;
  /** 상단 경로에 쓰는 가장 짧은 이름 */
  step: string;
  /** 문장 안에서 단계를 가리킬 때 쓰는 이름 */
  tab: string;
  /** 요약 표에 쓰는 이름 */
  title: string;
  /** 다음 단계 버튼 */
  next: string;
}

export const PHASE_COPY: Record<Phase, PhaseCopy> = {
  0: {
    mark: '①',
    step: '초기 준비',
    tab: '초기 준비',
    title: '초기 구조 준비',
    next: '다음: NIST PQC',
  },
  1: {
    mark: '②',
    step: 'NIST',
    tab: 'NIST PQC',
    title: 'NIST PQC 전환',
    next: '다음: KpqC 병행',
  },
  2: {
    mark: '③',
    step: 'KpqC',
    tab: 'KpqC 병행',
    title: 'KpqC 병행 지원',
    next: '다음: 긴급 교체',
  },
  3: {
    mark: '④',
    step: '긴급 교체',
    tab: '긴급 교체',
    title: '긴급 알고리즘 교체',
    next: '다음: 요약',
  },
};

/* ── 장면 ─────────────────────────────────────────────── */

/** 비교에 들어가기 전에 무슨 일이 생겼는지 먼저 보여준다. 세 박자를 넘기지 않는다. */
export interface SceneCopy {
  title: string;
  now: string;
  event: string;
  /** 할 일이 하나면 한 문장, 두 회사가 갈리면 회사마다 한 문장 */
  todo: string | Record<Arch, string>;
  /** 세 박자의 이름 */
  labels: Record<'now' | 'event' | 'todo', string>;
  /** 비교로 들어가는 버튼 */
  enter: string;
  /** 실제로 일어난 일이 아니라 훈련용으로 가정한 상황 */
  assumed: boolean;
}

const EVENT_LABELS = { now: '지금 상태', event: '벌어진 일', todo: '해야 할 일' };
const ENTER_COMPARE = '두 방식으로 대응해 보기';

export const SCENE_COPY: Record<Phase, SceneCopy> = {
  0: {
    title: '암호는 앞으로 또 바뀐다',
    now: '둘 다 문제없이 운영 중',
    event: '새 표준 · 국산 암호 · 긴급 교체가 다가옴',
    todo: { simple: '지금 잘 되니 그냥 둔다', agile: '바뀔 때를 대비해 둔다' },
    labels: { now: '지금 상태', event: '다가올 변화', todo: '두 회사의 선택' },
    enter: '두 회사의 준비 보기',
    assumed: false,
  },
  1: {
    title: '새 표준이 나왔다',
    now: 'ES256으로 로그인 서명 운영 중',
    event: '미래의 양자컴퓨터는 ES256을 깰 수 있음',
    todo: '새 표준 ML-DSA로 교체',
    labels: EVENT_LABELS,
    enter: ENTER_COMPARE,
    assumed: false,
  },
  2: {
    title: '국산 암호도 필요해졌다',
    now: 'ML-DSA로 전환 완료',
    event: '국산 암호를 요구하는 거래처가 생김',
    todo: 'HAETAE·AIMer도 함께 지원',
    labels: EVENT_LABELS,
    enter: ENTER_COMPARE,
    assumed: true,
  },
  3: {
    title: '급히 또 바꿔야 한다',
    now: '세 서명을 함께 운영 중',
    event: 'ML-DSA 구현에서 결함 발견',
    todo: '급히 SLH-DSA로 교체',
    labels: EVENT_LABELS,
    enter: ENTER_COMPARE,
    assumed: true,
  },
};

export const ASSUMED_LABEL = '가정 시나리오';

export function isAssumed(phase: Phase): boolean {
  return SCENE_COPY[phase].assumed;
}

/* ── 상태 라벨 ─────────────────────────────────────────── */

/** same: 손댈 것 없음 · edit: 서비스를 직접 고침 · central: 중앙 정책만 바꿈 · shared: 구조와 무관하게 필요 */
export type StatusKind = 'same' | 'edit' | 'central' | 'shared';

export interface Status {
  kind: StatusKind;
  /** 왼쪽 목록에 쓰는 짧은 말 */
  short: string;
  /** 비교 화면의 결과 배지 */
  badge: string;
}

export function statusOf(snapshot: PhaseSnapshot, nodeId: NodeId, arch: Arch): Status {
  switch (snapshot.nodes[nodeId][arch].impact) {
    case 'shared_infra':
      return { kind: 'shared', short: '양쪽 모두 필요', badge: '양쪽 모두 필요' };
    case 'upfront_design':
      return { kind: 'edit', short: '미리 수정', badge: '처음 한 번 고치기' };
    case 'code_redeploy':
      return { kind: 'edit', short: '코드 수정', badge: '고쳐서 다시 배포' };
    case 'schema_break':
      return nodeId === 'storage'
        ? { kind: 'edit', short: 'DB 수정', badge: 'DB 칸 고치기' }
        : { kind: 'edit', short: '설정 수정', badge: '전달 방식 고치기' };
    case 'policy_only':
      return arch === 'agile'
        ? { kind: 'central', short: '중앙 정책만', badge: '그대로 · 중앙 정책만' }
        : { kind: 'edit', short: '설정 수정', badge: '설정 고치기' };
    case 'unchanged':
      return { kind: 'same', short: '그대로', badge: '그대로' };
  }
}

/* ── ‘그대로’인 이유 ───────────────────────────────────── */

/** 크립토 어질리티는 한 가지 기법이 아니다. ①에서 해 둔 어떤 준비가 수정을 막았는지 서비스마다 이름을 붙인다. */
const SPARED_BY: Partial<Record<NodeId, Partial<Record<Phase, string>>>> = {
  auth: { 1: '호출 분리·짧은 번호', 2: '호출 분리', 3: '호출 분리' },
  api: { 1: '호출 분리', 2: '호출 분리', 3: '호출 분리·짧은 번호' },
  storage: { 1: '가변 칸', 3: '가변 칸' },
  gateway: { 1: '설정 분리', 3: '짧은 번호' },
};

/** 오른쪽 칸의 ‘그대로’ 옆에 붙는 말. 왼쪽도 그대로라면 구조 덕분이라고 말하지 않는다. */
export function reasonOf(snapshot: PhaseSnapshot, nodeId: NodeId): string | undefined {
  const kind = (arch: Arch) => statusOf(snapshot, nodeId, arch).kind;
  if (kind('agile') !== 'same' && kind('agile') !== 'central') return undefined;
  if (kind('simple') === 'same') return '이번엔 양쪽 같음';
  const prepared = SPARED_BY[nodeId]?.[snapshot.phase];
  return prepared && `${PHASE_COPY[0].mark}에서 준비한 ${prepared} 덕분`;
}

/* ── 한 줄 결론 ────────────────────────────────────────── */

export interface Conclusion {
  /** 직접 고쳐야 하는 서비스 */
  edited: NodeId[];
  /** 서비스 대신 바꾸는 중앙 정책 파일 */
  centralFiles: string[];
  lead: string;
  tail?: string;
}

export function conclude(snapshot: PhaseSnapshot, arch: Arch): Conclusion {
  const ids = Object.keys(snapshot.nodes) as NodeId[];
  const withKind = (kind: StatusKind) =>
    ids.filter((id) => statusOf(snapshot, id, arch).kind === kind);
  const edited = withKind('edit');
  const centralFiles = [
    ...new Set(
      withKind('central')
        .map((id) => diffOf(snapshot.phase, id, arch)?.filename)
        .filter((name): name is string => name !== undefined),
    ),
  ];
  if (snapshot.phase === 0) {
    return arch === 'agile'
      ? { edited, centralFiles, lead: `최초 1회 서비스 ${edited.length}곳 정비`, tail: '중앙 정책 신설' }
      : { edited, centralFiles, lead: '사전 정비 없음' };
  }
  return {
    edited,
    centralFiles,
    lead: `서비스 ${edited.length}곳 수정`,
    tail: centralFiles.length > 0 ? `중앙 정책 파일 ${centralFiles.length}개 변경` : undefined,
  };
}

export interface Outcome {
  /** 숫자 대신 크게 쓰는 말. 아직 바꿀 암호가 없는 ①에서만 쓴다. */
  headline?: string;
  /** 직접 고쳐야 하는 서비스 수 */
  count: number;
  verb: '수정' | '정비';
  /** 숫자만 보고 오해하지 않도록 바로 옆에 붙이는 말 */
  notes: string[];
}

/**
 * 비교 머리글의 큰 글자. 서비스 수정과 별개로 드는 일을 함께 밝힌다.
 * ①은 숫자만 크면 준비한 쪽이 손해처럼 보인다. 상태를 크게 쓰고, 들인 품은 바로 아래에 적는다.
 */
export function outcomeOf(snapshot: PhaseSnapshot, arch: Arch): Outcome {
  const { edited, centralFiles } = conclude(snapshot, arch);
  if (snapshot.phase === 0) {
    return {
      count: edited.length,
      verb: '정비',
      headline: arch === 'agile' ? '대비 완료' : '그냥 둠',
      notes:
        arch === 'agile'
          ? [`처음 한 번, 서비스 ${edited.length}곳 정비`, '중앙 정책 신설']
          : ['암호 이름이 코드 곳곳에 박힌 채 그대로'],
    };
  }
  return {
    count: edited.length,
    verb: '수정',
    notes: [
      ...(centralFiles.length > 0 ? [`중앙 정책 파일 ${centralFiles.length}개 변경`] : []),
      '장비·앱 준비는 별도',
    ],
  };
}

/* ── 쉬운 설명 ─────────────────────────────────────────── */

type Pair = Record<Arch, string>;
type ByPhase<T> = Record<Phase, T>;

/** 구조와 무관하게 필요한 항목은 양쪽에 같은 문장을 쓴다. */
const both = (text: string): Pair => ({ simple: text, agile: text });

const EXPLAIN: Record<NodeId, ByPhase<Pair>> = {
  auth: {
    0: {
      simple: '코드 안에 ‘ES256’이라는 암호 이름을 직접 적어 두었습니다. 지금은 문제없지만, 암호가 바뀌면 이 코드도 바꿔야 합니다.',
      agile: '암호 이름을 코드에서 빼서 중앙 정책 파일로 옮깁니다. 처음 한 번은 코드를 고치고 다시 배포해야 합니다.',
    },
    1: {
      simple: '암호 이름이 코드 안에 적혀 있어서 직접 고쳐야 합니다. 새 서명은 커서 쿠키에 들어가지 않으므로 쿠키에 담는 내용도 바꿉니다.',
      agile: '코드는 “서명해 줘”라고만 부탁합니다. 어떤 암호를 쓸지는 중앙 정책 파일에 적혀 있어서, 그 파일만 바꾸면 됩니다.',
    },
    2: {
      simple: '서명이 세 종류가 되어, 어느 것을 쓸지 고르는 코드를 새로 넣어야 합니다. 종류가 늘 때마다 이 코드도 늘어납니다.',
      agile: '중앙 정책 파일에 국산 서명 두 줄을 추가합니다. “서명해 줘”라고 부탁하는 코드는 그대로입니다.',
    },
    3: {
      simple: '기본으로 쓰는 서명이 코드에 적혀 있습니다. 급한 상황에도 코드를 고치고, 시험하고, 다시 배포해야 합니다.',
      agile: '중앙 정책 파일에서 기본 서명 한 줄만 바꿉니다. 새 키와 암호 모듈은 미리 준비해 두어야 합니다.',
    },
  },
  api: {
    0: {
      simple: '결제 코드 안에 확인할 암호 이름이 직접 적혀 있습니다. 지금은 문제없지만, 암호가 바뀌면 이 코드도 바꿔야 합니다.',
      agile: '암호를 직접 확인하던 코드를 “확인해 줘”라는 부탁으로 바꿉니다. 처음 한 번은 코드를 고치고 다시 배포해야 합니다.',
    },
    1: {
      simple: '확인할 암호 이름이 결제 코드 안에 적혀 있습니다. 새 암호로 바꾸려면 코드를 고치고 결제 API를 다시 배포해야 합니다.',
      agile: '결제 코드는 “맞는 서명인지 확인해 줘”라고만 부탁합니다. 새 암호는 중앙 정책이 골라 주므로 결제 코드는 한 줄도 바뀌지 않습니다.',
    },
    2: {
      simple: '서명이 세 종류가 되어, 종류마다 확인하는 코드를 새로 넣고 다시 배포해야 합니다.',
      agile: '국산 서명을 확인하는 일도 중앙에서 맡습니다. 결제 코드의 부탁은 그대로입니다.',
    },
    3: {
      simple: '새 서명이 너무 커서 받아 오는 방법까지 바뀝니다. 서명을 받는 코드와 확인하는 코드를 모두 고쳐야 합니다.',
      agile: '새 서명으로 확인하는 일은 중앙 정책이 맡습니다. 결제 코드는 처음부터 짧은 번호만 받아 왔기 때문에 고칠 것이 없습니다.',
    },
  },
  gateway: {
    0: {
      simple: '설정 파일에 암호 이름을 직접 적어 두었습니다. 지금은 고칠 것이 없습니다.',
      agile: '암호 설정을 중앙 정책 파일로 옮깁니다. 큰 서명 대신 짧은 번호를 전달하도록 미리 바꿔 둡니다.',
    },
    1: {
      simple: '게이트웨이 설정에서 암호 이름 한 줄을 바꿉니다. 여기는 왼쪽 방식도 간단합니다.',
      agile: '중앙 정책 파일에서 같은 한 줄을 바꿉니다. 이 서비스만 보면 두 방식의 차이가 크지 않습니다.',
    },
    2: {
      simple: '서명 종류가 늘어도 통신 암호 설정은 바뀌지 않습니다. 고칠 것이 없습니다.',
      agile: '여기도 고칠 것이 없습니다. 이번에는 두 방식이 같습니다.',
    },
    3: {
      simple: '새 서명이 내부에서 전달할 수 있는 크기를 넘습니다. 서명 대신 짧은 번호를 보내도록 설정을 고쳐야 합니다.',
      agile: '처음부터 짧은 번호만 전달해 왔습니다. 서명이 커져도 여기는 고칠 것이 없습니다.',
    },
  },
  storage: {
    0: {
      simple: '서명을 넣는 칸이 256자로 정해져 있습니다. 지금 서명은 86자라서 잘 들어갑니다.',
      agile: '서명 칸을 큰 값도 들어가는 형식으로 바꾸고, 암호 이름을 적는 칸을 추가합니다. 기존 데이터도 옮겨야 합니다.',
    },
    1: {
      simple: '서명 칸은 256자까지인데 새 서명은 4,412자입니다. 들어가지 않으니 DB 칸을 넓혀야 합니다.',
      agile: '처음부터 큰 값도 들어가는 칸을 만들어 두었습니다. 새 서명이 그대로 들어갑니다.',
    },
    2: {
      simple: '미국 표준 서명은 앞에서 넓힌 칸에 들어갑니다. 국산 서명은 실제 길이를 따로 확인해야 합니다.',
      agile: '어떤 암호인지 적는 칸이 있어서 여러 서명이 섞여도 구분됩니다. 국산 서명은 실제 길이를 따로 확인해야 합니다.',
    },
    3: {
      simple: '넓힌 칸도 8,192자까지인데 새 서명은 21,632자입니다. DB 칸을 또 바꿔야 합니다.',
      agile: '새 서명은 16,224 B이고 이 칸에는 65,535 B까지 들어갑니다. DB는 그대로입니다.',
    },
  },
  client: {
    0: both('지금 쓰는 앱과 기기를 그대로 사용합니다.'),
    1: both('오래된 휴대폰이나 브라우저는 새 암호를 모를 수 있습니다. 앱과 기기가 새 암호를 지원하는지 확인하고, 안 되면 업데이트해야 합니다.'),
    2: both('앱에서 국산 서명을 확인하려면 국산 암호 모듈을 앱에 추가해야 합니다.'),
    3: both('앱에서 새 서명을 확인하려면 앱에 든 암호 모듈을 업데이트해야 합니다.'),
  },
  hsm: {
    0: both('지금 쓰는 키와 장비를 그대로 사용합니다.'),
    1: both('HSM은 암호 키를 보관하는 전용 장비입니다. 이 장비가 새 암호를 지원해야 하므로 제조사의 펌웨어와 새 키를 준비해야 합니다.'),
    2: both('장비 제조사가 국산 서명을 지원하는지 확인하고, 암호마다 키 사용 권한을 정해야 합니다.'),
    3: both('새 서명을 지원하는 펌웨어와 키를 준비하고, 문제가 된 키로는 더 이상 서명하지 않게 막아야 합니다.'),
  },
};

export function explain(phase: Phase, nodeId: NodeId, arch: Arch): string {
  return EXPLAIN[nodeId][phase][arch];
}

/** 앱·기기와 HSM은 어느 구조를 골라도 같은 준비가 필요하다. */
export function isSharedNode(nodeId: NodeId): boolean {
  return nodeId === 'client' || nodeId === 'hsm';
}

export function sharedHeadline(phase: Phase): string {
  return phase === 0
    ? '두 방식 모두 지금은 고칠 것이 없습니다'
    : '어느 방식을 골라도 똑같이 해야 하는 일입니다';
}

/* ── 미니 구조도: 암호 이름이 어디에 적혀 있는가 ───────── */

export interface Part {
  from?: string;
  to: string;
  changed: boolean;
}

export interface Place {
  /** 서비스 상자 안에 든 것 */
  service: Part;
  /** 서비스 밖, 중앙 정책 상자에 든 것 */
  center?: Part;
}

const keep = (to: string): Part => ({ to, changed: false });
const swap = (from: string, to: string): Part => ({ from, to, changed: true });
const add = (to: string): Part => ({ to, changed: true });

const SIGNATURE: ByPhase<Part> = {
  0: keep('ES256'),
  1: swap('ES256', 'ML-DSA-65'),
  2: add('+ HAETAE · AIMer'),
  3: swap('ML-DSA-65', 'SLH-DSA'),
};
const TLS: ByPhase<Part> = {
  0: keep('X25519'),
  1: swap('X25519', 'X25519MLKEM768'),
  2: keep('X25519MLKEM768'),
  3: keep('X25519MLKEM768'),
};
const COLUMN: ByPhase<Part> = {
  0: keep('256자 칸'),
  1: swap('256자 칸', '8,192자 칸'),
  2: keep('8,192자 칸'),
  3: swap('8,192자 칸', '더 큰 TEXT 칸'),
};

export function placeOf(phase: Phase, nodeId: NodeId, arch: Arch): Place | undefined {
  const agile = arch === 'agile';
  const setup = phase === 0;
  switch (nodeId) {
    case 'auth':
    case 'api': {
      if (!agile) return { service: SIGNATURE[phase] };
      const request = nodeId === 'auth' ? '“서명해 줘”' : '“확인해 줘”';
      return {
        service: setup ? swap('ES256', request) : keep(request),
        center: setup ? add('ES256') : SIGNATURE[phase],
      };
    }
    case 'gateway': {
      if (!agile) return { service: phase === 3 ? swap('서명 전달', '짧은 번호 전달') : TLS[phase] };
      const service = phase === 3 ? '짧은 번호 전달' : '중앙 파일 읽기';
      return {
        service: setup ? swap('X25519', service) : keep(service),
        center: setup ? add('X25519') : TLS[phase],
      };
    }
    case 'storage':
      if (!agile) return { service: COLUMN[phase] };
      return { service: setup ? swap('256자 칸', '최대 65,535 B 칸') : keep('최대 65,535 B 칸') };
    default:
      return undefined;
  }
}

/* ── 코드 ─────────────────────────────────────────────── */

export interface CodeBlock {
  role: string;
  filename: string;
  lines: DiffLine[];
  isNew: boolean;
  /** 안 바뀐 코드에서 ‘왜 안 바뀌는지’를 보여주는 줄과 설명 */
  key?: { match: RegExp; note: string };
}

const ROLE: Record<NodeId, string> = {
  client: '앱에 필요한 기능',
  gateway: '게이트웨이 설정',
  auth: '서비스 코드',
  api: '결제 코드',
  storage: 'DB 테이블',
  hsm: '장비에 필요한 기능',
};

function diffOf(phase: Phase, nodeId: NodeId, arch: Arch): CodeDiff | undefined {
  const id = simulatorEngine.getSnapshot(phase).nodes[nodeId][arch].diffId;
  return id === undefined ? undefined : simulatorEngine.getDiff(id);
}

function toBlock(role: string, diff: CodeDiff): CodeBlock {
  return {
    role,
    filename: diff.filename,
    lines: diffLines(diff.before, diff.after),
    isNew: false,
  };
}

/** 앞 단계에서 만들어 둔 코드를 바뀐 것 없이 다시 보여준다. */
function unchangedBlock(role: string, diff: CodeDiff, key: CodeBlock['key']): CodeBlock {
  return {
    role,
    filename: diff.filename,
    lines: diffLines(diff.after, diff.after),
    isNew: false,
    key,
  };
}

/** 준비 단계에서 새로 만드는 중앙 파일. 내용은 1단계 diff의 ‘변경 전’과 같다. */
function newCentralBlock(role: string, next: CodeDiff): CodeBlock {
  return { role, filename: next.filename, lines: diffLines('', next.before), isNew: true };
}

function keyLine(phase: Phase, nodeId: NodeId): CodeBlock['key'] {
  switch (nodeId) {
    case 'auth':
      return { match: /cryptoService\.sign/u, note: '암호 이름이 없어서 고칠 필요가 없습니다' };
    case 'api':
      return { match: /cryptoService\.verify/u, note: '암호 이름이 없어서 고칠 필요가 없습니다' };
    case 'gateway':
      return phase === 3
        ? { match: /X-Session-Ref/u, note: '서명이 커져도 짧은 번호만 보냅니다' }
        : { match: /^include/u, note: '암호 이름은 중앙 파일에 있습니다' };
    case 'storage':
      return phase === 2
        ? { match: /alg_id/u, note: '어떤 암호인지 여기에 적습니다' }
        : { match: /BLOB/u, note: '65,535 B까지 들어갑니다' };
    default:
      return undefined;
  }
}

/** 한 칸에 보여줄 코드. 오른쪽은 안 바뀐 서비스 코드와 바뀐 중앙 정책을 함께 보여준다. */
export function codeBlocks(phase: Phase, nodeId: NodeId, arch: Arch): CodeBlock[] {
  const own = diffOf(phase, nodeId, arch);
  if (!own) return [];
  if (arch === 'simple' || isSharedNode(nodeId)) return [toBlock(ROLE[nodeId], own)];

  // auth의 중앙 정책(policy.yaml)은 발급과 검증이 함께 쓴다. 게이트웨이는 tls.conf를 쓴다.
  const centerNode = nodeId === 'gateway' ? 'gateway' : 'auth';
  const centerRole = '중앙 정책';

  if (phase === 0) {
    const next = nodeId === 'storage' ? undefined : diffOf(1, centerNode, 'agile');
    return [toBlock(ROLE[nodeId], own), ...(next ? [newCentralBlock(centerRole, next)] : [])];
  }

  const prepared = diffOf(0, nodeId, 'agile') ?? own;
  const blocks = [unchangedBlock(ROLE[nodeId], prepared, keyLine(phase, nodeId))];
  const center = nodeId === 'storage' ? undefined : diffOf(phase, centerNode, 'agile');
  if (center) blocks.push(toBlock(centerRole, center));
  return blocks;
}
