import type {
  AgilityPillar, Arch, ArchitectureBlueprint, ChangeItem, ChangeKind, ConstraintItem,
  NodeId, NodeMeta, NodeState, NodeStatus, Phase, PhaseMeta,
} from '../types/simulator';
import type { EvidenceId } from './evidence';
import { checksForNode, evaluateCustomSizeChecks, signatureFor, tlsGroupFor } from './sizeChecks';

export const nodes: NodeMeta[] = [
  { id: 'client', name: '모바일·웹 클라이언트', role: 'TLS 연결 · 토큰 보관 · 클라이언트 검증', layer: 'edge' },
  { id: 'gateway', name: 'API 게이트웨이', role: 'TLS 1.3 종단 · 헤더/페이로드 정책', layer: 'edge' },
  { id: 'auth', name: '인증·서명 서버', role: 'JWT 발급 · 전자서명 생성/검증', layer: 'app' },
  { id: 'api', name: '결제·비즈니스 API', role: '서비스 간 서명 검증 · 내부 암호화', layer: 'app' },
  { id: 'storage', name: 'DB·문서 스토리지', role: '서명/인증서/키 메타데이터 영구 저장', layer: 'data' },
  { id: 'hsm', name: 'HSM·키 관리 (KMS)', role: '루트 키 보관 · 하드웨어 서명 연산', layer: 'infra' },
];

const operatingAssumptions: EvidenceId[] = ['counting-model', 'size-model', 'deployment-model'];
const pqcSources: EvidenceId[] = [
  'fips-203', 'fips-204', 'rfc-10024', 'rfc-8446', 'rfc-7515', 'rfc-6265',
  'rfc-894', 'rfc-9293', 'handshake-model', 'rollout-model', ...operatingAssumptions,
];

export const phases: (PhaseMeta & { evidenceIds: EvidenceId[] })[] = [
  {
    phase: 0, shortLabel: '현재', title: '현재 상태', actionLabel: 'NIST PQC 적용',
    summary: 'RSA-2048·ECDSA P-256·X25519 환경에서 암호 호출 분리와 자산 목록 구축에 드는 초기 작업을 비교합니다.',
    isAssumption: false,
    evidenceIds: ['cswp-39', 'rfc-7518', 'rfc-7515', 'rfc-6265', 'rfc-8446', ...operatingAssumptions],
  },
  {
    phase: 1, shortLabel: 'NIST PQC', title: 'NIST PQC 전환', actionLabel: 'KpqC 병행 추가',
    summary: 'TLS 1.3에 X25519MLKEM768을 적용하고 서명을 ML-DSA-65로 바꿔 기존 저장·전송 한도를 점검합니다.',
    isAssumption: false,
    evidenceIds: [...pqcSources],
  },
  {
    phase: 2, shortLabel: 'KpqC 병행', title: 'KpqC 병행 지원', actionLabel: '긴급 교체 적용',
    summary: '국내 금융·공공 고객용 KpqC 프로필과 NIST 프로필을 병행합니다. 크기는 NIST 경로만 계산합니다.',
    isAssumption: false,
    evidenceIds: ['kpqc-selection', 'dual-policy', 'cswp-39', ...pqcSources],
  },
  {
    phase: 3, shortLabel: '긴급 교체', title: '긴급 알고리즘 교체', actionLabel: '최종 요약 보기',
    summary: 'ML-DSA-65 신규 서명을 중단하고 SLH-DSA로 전환하는 훈련입니다. 기존 기록에는 한시적 검증 정책을 적용합니다.',
    isAssumption: true,
    assumptionBadge: '가정 시나리오',
    referenceNote: '2022년 고전 컴퓨터로 해독된 NIST PQC 후보 SIKE 사례 참고 (가정 시나리오)',
    evidenceIds: ['emergency-policy', 'sike-2022', 'fips-205', 'dual-policy', 'kpqc-selection', ...pqcSources],
  },
];

// The suffix names a specific task, independent of its order within the row.
type Task = Omit<ChangeItem, 'id'> & { key: string };

function task(key: string, kind: ChangeKind, pillar: AgilityPillar, label: string, reason: string): Task {
  return { key, kind, pillar, label, reason };
}

function release(label: string, reason: string): Task {
  return task('release', 'deploy', 'abstraction', label, reason);
}

type Work = Record<NodeId, Task[]>;

const direct: Record<Phase, Work> = {
  0: { client: [], gateway: [], auth: [], api: [], storage: [], hsm: [] },
  1: {
    client: [
      task('verify', 'code', 'abstraction', '단말 검증기 교체', '앱에 고정된 ES256 영수증 검증기를 ML-DSA-65로 바꿉니다.'),
      release('웹 번들 배포', '브라우저 세션을 JWT 직접 처리에서 서버 조회로 바꿉니다.'),
    ],
    gateway: [
      task('tls', 'config', 'variableSizing', '하이브리드 TLS 설정', 'X25519MLKEM768을 적용하고 분할된 ClientHello 수신을 확인합니다.'),
      release('게이트웨이 순차 배포', '새 그룹을 지원하는 TLS 런타임으로 인스턴스를 교체합니다.'),
    ],
    auth: [
      task('issuer', 'code', 'abstraction', '서명 호출 교체', 'JWT와 전자문서 발급 경로에 고정된 ES256 호출을 바꿉니다.'),
      task('session', 'schema', 'variableSizing', '쿠키를 세션 ID로 전환', 'JWT 전체가 쿠키 한도를 넘어 서명 토큰은 서버에 보관합니다.'),
      release('인증 서버 재배포', '세션 저장소와 신규 키를 사용하는 발급기를 배포합니다.'),
    ],
    api: [
      task('verify', 'code', 'abstraction', '내부 토큰 검증기 수정', '신뢰하는 발급자의 ML-DSA-65 키로 JWT를 검증합니다.'),
      task('kem', 'code', 'abstraction', '내부 키 캡슐화 교체', '결제 데이터 키의 RSA-2048 래핑 경로를 ML-KEM-768 기반 모듈로 이관합니다.'),
      release('결제 서비스 재배포', '검증기와 암호화 모듈을 포함한 서비스 이미지를 교체합니다.'),
    ],
    storage: [
      task('widen', 'schema', 'variableSizing', '서명 컬럼 확장', '4,412자의 Base64url 서명을 담도록 VARCHAR(256)을 VARCHAR(8192)로 확장합니다.'),
      task('mapper', 'code', 'variableSizing', '저장 모델 길이 수정', 'ORM 입력 검증과 문서 내보내기의 길이 제한을 함께 갱신합니다.'),
      release('저장 서비스 배포', '기존 레코드를 보존한 채 확장한 스키마에 맞춰 쓰기 경로를 전환합니다.'),
    ],
    hsm: [],
  },
  2: {
    client: [
      task('route', 'code', 'dualVersioning', '고객별 검증 분기', '국내 계약 프로필에 따라 HAETAE 또는 AIMer 검증기를 선택합니다.'),
      release('웹 검증기 재배포', 'NIST와 KpqC 영수증을 읽는 웹 번들을 배포합니다.'),
    ],
    gateway: [
      task('route', 'code', 'dualVersioning', '국내 요청 라우팅 추가', '인증된 고객의 지역·계약 정책에 맞춰 전용 검증 경로를 고릅니다.'),
      release('라우팅 모듈 재배포', '새 정책 분기를 전체 게이트웨이에 반영합니다.'),
    ],
    auth: [
      task('signer', 'code', 'abstraction', 'KpqC 발급기 분기', '국내 고객 프로필과 기존 ML-DSA-65 발급기를 별도로 관리합니다.'),
      task('format', 'schema', 'dualVersioning', '서명 식별자 추가', '동일한 문서 유형에서 발급 프로필을 구분할 alg_id와 키 ID를 정의합니다.'),
      release('발급 서비스 재배포', '수신 측이 두 형식을 읽을 수 있게 된 후 신규 서명 발급을 시작합니다.'),
    ],
    api: [
      task('verify', 'code', 'dualVersioning', '이중 검증 경로 구현', '발급자별 허용 목록을 확인한 뒤 NIST 또는 KpqC 검증기를 호출합니다.'),
      task('wrap', 'code', 'abstraction', '국내 키 캡슐화 분기', '계약 프로필에 따라 SMAUG-T·NTRU+와 ML-KEM-768 모듈을 선택합니다.'),
      release('결제 API 재배포', '호출 코드에 새로 연결한 검증기와 키 관리 모듈을 배포합니다.'),
    ],
    storage: [
      task('table', 'schema', 'dualVersioning', '국내 서명 테이블 추가', '국내 프로필의 alg_id·키 ID·서명 원문을 별도로 저장합니다.'),
      task('route', 'code', 'dualVersioning', '문서 조회·저장 분기', '지역에 따라 기존 서명 컬럼과 국내 서명 테이블을 구분합니다.'),
      release('문서 서비스 재배포', '두 저장 경로를 읽을 수 있는 버전을 배포합니다.'),
    ],
    hsm: [],
  },
  3: {
    client: [
      task('retire', 'code', 'abstraction', '영수증 검증기 긴급 수정', '신규 영수증은 SLH-DSA 또는 국내 프로필로만 검증합니다.'),
      release('웹 긴급 패치 배포', '오래된 검증기 캐시를 갱신하고 새 공개키를 배포합니다.'),
    ],
    gateway: [
      task('route', 'code', 'abstraction', '인증 전달 코드 수정', '더 큰 서명 토큰을 헤더에서 제거하고 세션 참조를 전달합니다.'),
      task('headers', 'config', 'variableSizing', '내부 헤더 전달 정책 수정', '외부에서 주입한 내부 인증 헤더를 제거하고 신뢰한 세션 조회만 허용합니다.'),
      release('프록시 긴급 재배포', '프록시와 내부 API의 인증 방식을 함께 전환합니다.'),
    ],
    auth: [
      task('retire', 'code', 'cbomVisibility', '발급 지점 점검·교체', '소스에서 ML-DSA-65 발급 호출을 찾아 SLH-DSA-SHA2-192s로 전환합니다.'),
      task('session', 'schema', 'variableSizing', '내부 인증 참조 형식 도입', '기존 헤더 예산을 넘는 서명은 서버에 남기고 참조 ID를 발급합니다.'),
      release('인증 서버 긴급 배포', '구 발급기를 중지하고 새 키로 필요한 세션을 재발급합니다.'),
    ],
    api: [
      task('auth', 'code', 'abstraction', '참조 조회·검증 수정', '내부 참조로 세션을 조회하고 신규 서명과 국내 프로필을 검증합니다.'),
      task('legacy', 'code', 'dualVersioning', '과거 문서 검증 분리', '독립 시각 증명이 있는 과거 기록만 제한된 기간에 별도 검증합니다.'),
      release('결제 API 긴급 배포', '기존 토큰의 실시간 승인을 중단하고 새 검증기로 전환합니다.'),
    ],
    storage: [
      task('widen', 'schema', 'variableSizing', '기본 서명 컬럼 재확장', '새 서명의 Base64url 값이 8,192자를 넘어 TEXT로 이관합니다.'),
      task('mapper', 'code', 'dualVersioning', '문서 버전 판독 수정', '교체 전에 등록한 문서와 신규 문서의 검증 대상을 구분합니다.'),
      release('문서 서비스 긴급 배포', '새 저장 모델과 과거 기록 조회 경로를 함께 배포합니다.'),
    ],
    hsm: [],
  },
};

const separated: Record<Phase, Work> = {
  0: {
    client: [
      task('sdk', 'upfront', 'abstraction', '검증 SDK 분리', '앱이 알고리즘 대신 영수증 검증 인터페이스를 호출하도록 바꿉니다.'),
      task('session', 'upfront', 'variableSizing', '참조 세션 적용', '브라우저에는 서명 원문 대신 짧은 임의 세션 ID만 보관합니다.'),
    ],
    gateway: [
      task('tls', 'upfront', 'abstraction', 'TLS 정책 분리', '지원 그룹을 서비스별 설정에서 중앙 배포 정책으로 옮깁니다.'),
      task('reference', 'upfront', 'variableSizing', '참조 ID 전달 구성', '내부 인증 헤더에도 길이가 일정한 세션 참조만 전달합니다.'),
    ],
    auth: [
      task('facade', 'upfront', 'abstraction', '중앙 암호 계층 구축', '발급기가 키와 공급자를 정책으로 선택하도록 공통 인터페이스를 만듭니다.'),
      task('envelope', 'upfront', 'dualVersioning', 'alg_id 봉투 설계', '서명과 함께 알고리즘 ID·키 버전을 인증된 메타데이터로 관리합니다.'),
      task('session', 'upfront', 'variableSizing', '서버 세션 저장소 구축', '서명된 토큰을 서버에 보관하고 세션 참조의 만료와 폐기를 관리합니다.'),
    ],
    api: [
      task('adapter', 'upfront', 'abstraction', '서비스 호출 분리', '검증과 데이터 키 보호를 공통 암호 인터페이스에 위임합니다.'),
      task('cbom', 'upfront', 'cbomVisibility', 'CBOM 자산 목록 구축', '서비스·라이브러리·키·인증서·알고리즘의 의존 관계를 빌드마다 기록합니다.'),
    ],
    storage: [
      task('blob', 'upfront', 'variableSizing', '가변 길이 BLOB 이관', '기존 텍스트를 디코딩하고 검증한 뒤 서명 원문을 가변 길이로 저장합니다.'),
      task('version', 'upfront', 'dualVersioning', '버전 조회 인덱스 구축', 'alg_id와 키 ID를 색인해 기존 서명과 신규 서명을 함께 조회합니다.'),
    ],
    hsm: [
      task('adapter', 'upfront', 'abstraction', 'KMS 어댑터 구축', '업무 서비스가 키 슬롯 대신 용도별 별칭으로 HSM을 사용하게 합니다.'),
    ],
  },
  1: {
    client: [],
    gateway: [task('tls', 'config', 'variableSizing', 'TLS 그룹 정책 변경', '중앙 TLS 설정에 하이브리드 그룹을 적용하고 경로별 분할 수신을 점검합니다.')],
    auth: [
      task('provider', 'config', 'abstraction', 'NIST 공급자 등록', '검증을 마친 ML-KEM-768·ML-DSA-65 모듈을 중앙 공급자 목록에 연결합니다.'),
      task('issue', 'config', 'dualVersioning', '발급·검증 프로필 전환', '신규 발급 키와 검증 허용 목록을 정책으로 지정합니다.'),
    ],
    api: [], storage: [], hsm: [],
  },
  2: {
    client: [], gateway: [],
    auth: [
      task('provider', 'config', 'abstraction', 'KpqC 공급자 등록', '검증된 SMAUG-T·NTRU+ 및 HAETAE·AIMer 모듈을 중앙 계층에 등록합니다.'),
      task('route', 'config', 'dualVersioning', '지역 정책과 이중 검증 설정', '계약에 따라 발급 프로필을 고르고 alg_id와 키 ID를 허용 목록에 대조합니다.'),
    ],
    api: [], storage: [], hsm: [],
  },
  3: {
    client: [], gateway: [],
    auth: [
      task('retire', 'config', 'cbomVisibility', 'CBOM 확인·발급 정책 전환', '의존 서비스를 확인하고 준비한 SLH-DSA 공급자와 키 별칭으로 신규 발급을 전환합니다.'),
      task('window', 'config', 'dualVersioning', '구 서명 검증 기한 설정', 'ML-DSA-65는 독립적으로 시점이 입증된 과거 기록에만 한시적으로 허용합니다.'),
    ],
    api: [], storage: [], hsm: [],
  },
};

type Transition = Exclude<Phase, 0>;

// Device rollouts and key provisioning are the same physical work on both sides.
// A firmware task is also surfaced as a constraint, without adding a second item.
const physical: Record<Transition, Pick<Work, 'client' | 'hsm'>> = {
  1: {
    client: [
      task('mobile', 'firmware', 'abstraction', '구형 모바일 앱 업데이트', '기존 앱에는 하이브리드 TLS와 ML-DSA-65 검증 모듈이 없어 SDK를 갱신하고 앱을 배포합니다.'),
    ],
    hsm: [
      task('module', 'firmware', 'abstraction', 'HSM 펌웨어 업그레이드', 'ML-DSA-65 연산을 지원하는 공급사 펌웨어를 검증하고 장비별로 적용합니다.'),
      task('keys', 'config', 'dualVersioning', '신규 키 생성·연결', 'HSM 내부에 새 서명 키를 생성하고 서명 서비스에 사용 권한을 부여합니다.'),
    ],
  },
  2: {
    client: [
      task('mobile', 'firmware', 'dualVersioning', '구형 앱 KpqC SDK 업데이트', '국내 서명 검증 모듈을 추가한 앱을 배포하고 지원 버전의 보급률을 확인합니다.'),
    ],
    hsm: [
      task('module', 'firmware', 'abstraction', 'HSM KpqC 모듈 설치', '공급사의 국내 알고리즘 지원 모듈을 검증하고 운영 장비에 반영합니다.'),
      task('keys', 'config', 'dualVersioning', '국내 서명 키 분리', 'HAETAE·AIMer의 키와 접근 정책을 기존 NIST 키와 분리합니다.'),
    ],
  },
  3: {
    client: [
      task('mobile', 'firmware', 'dualVersioning', '외부 단말 긴급 업데이트', 'SLH-DSA 검증 SDK를 배포하고 미갱신 단말의 신규 거래를 제한합니다.'),
    ],
    hsm: [
      task('module', 'firmware', 'abstraction', 'HSM 대체 모듈 적용', '사전 검증한 SLH-DSA 모듈을 운영 장비에 배포하고 서명 처리량을 점검합니다.'),
      task('keys', 'config', 'dualVersioning', '발급 키 전환·구 키 중지', '새 키를 활성화하고 ML-DSA-65 키의 신규 서명 권한을 회수합니다.'),
    ],
  },
};

function algorithms(node: NodeId, phase: Phase): string[] {
  const signatures: string[] = [signatureFor(phase).algorithm];
  if (phase >= 2) signatures.push('HAETAE', 'AIMer');
  if (phase === 3 && node !== 'hsm' && node !== 'client') signatures.push('ML-DSA-65 (기록 검증)');
  const encryption = phase === 0 ? ['RSA-2048'] : ['ML-KEM-768'];
  if (phase >= 2) encryption.push('SMAUG-T', 'NTRU+');

  switch (node) {
    case 'gateway': return [tlsGroupFor(phase)];
    case 'client': return [tlsGroupFor(phase), ...signatures];
    case 'auth': return signatures;
    case 'storage': return phase === 0 ? [...signatures, 'RSA-2048'] : signatures;
    case 'hsm': return phase === 0 ? ['RSA-2048', ...signatures] : signatures;
    case 'api': return [...signatures, ...encryption];
  }
}

const directPreview: Record<NodeId, Record<Phase, string>> = {
  client: ['es256.verify(receipt)', 'mlDsa65.verify(receipt)', 'isKR ? kr.verify() : mlDsa65.verify()', 'isKR ? kr.verify() : slhDsa.verify()'],
  gateway: ['Groups X25519', 'Groups X25519MLKEM768', 'region === "KR" ? kr : global', 'forwardSessionRef(request)'],
  auth: ['es256.sign(claims)', 'mlDsa65.sign(claims)', 'isKR ? kr.sign() : mlDsa65.sign()', 'slhDsa.sign(claims)'],
  api: ['es256.verify(jwt)', 'mlDsa65.verify(jwt)', 'isKR ? kr.open() : mlKem768.open()', 'slhDsa.verify(envelope)'],
  storage: ['signature VARCHAR(256)', 'signature VARCHAR(8192)', 'JOIN kr_signatures', 'signature TEXT'],
  hsm: ['sign: ECDSA P-256', 'sign: ML-DSA-65', 'sign: ML-DSA-65 + KpqC', 'sign: SLH-DSA + KpqC'],
};

const agilePreview: Record<NodeId, string> = {
  client: 'sdk.verify(receipt)',
  gateway: 'include crypto/tls.conf',
  auth: 'cryptoService.sign(claims)',
  api: 'cryptoService.verify(envelope)',
  storage: 'alg_id + key_id + BLOB',
  hsm: 'kms.sign(alias, message)',
};

function statusOf(changes: ChangeItem[], constrained: boolean): NodeStatus {
  if (constrained) return 'blocked';
  if (!changes.length) return 'unchanged';
  if (changes.every(item => item.kind === 'config')) return 'config';
  return 'code';
}

const statusLabels: Record<NodeStatus, string> = {
  unchanged: '변경 없음', config: '정책 변경', code: '코드 수정', blocked: '제약·충돌',
};

export function nodeStates(phase: Phase, arch: Arch): Record<NodeId, NodeState> {
  const checks = evaluateCustomSizeChecks({}, phase, arch);
  const work = (arch === 'simple' ? direct : separated)[phase];

  function state(nodeId: NodeId): NodeState {
    const shared = phase !== 0 && (nodeId === 'client' || nodeId === 'hsm')
      ? physical[phase][nodeId] : [];
    const scope = `${arch}-p${phase}-${nodeId}`;
    const changes = [...work[nodeId], ...shared].map(({ key, ...item }) => ({
      id: `${scope}-${key}`, ...item,
    }));
    const constraints: ConstraintItem[] = shared.filter(task => task.kind === 'firmware')
      .map(item => ({
        id: `p${phase}-${nodeId}-${item.key}`,
        label: item.label, detail: item.reason, appliesToBoth: true,
      }));
    const sizeChecks = checksForNode(nodeId, checks);
    const exceeded = sizeChecks.filter(check => check.result === 'exceeded');
    const hasSizeExceeded = exceeded.length > 0;
    for (const check of exceeded) {
      const network = check.limitKey === 'networkMtu';
      const needed = check.totalBytes.toLocaleString('ko-KR');
      const limit = check.limitBytes.toLocaleString('ko-KR');
      constraints.push({
        id: network ? `p${phase}-networkMtu` : `${scope}-${check.limitKey}`,
        label: network ? 'ClientHello 분할 수신 점검' : `${check.field} 한도 초과`,
        detail: network
          ? `약 ${needed} B의 ClientHello가 ${limit} B MTU를 넘습니다. 중간 장비가 TCP 분할 수신을 지원하는지 확인합니다.`
          : `${needed} B가 필요합니다. 기존 한도는 ${limit} B입니다.`,
        appliesToBoth: network,
      });
    }
    const status = statusOf(changes, constraints.length > 0);
    const networkOnly = exceeded.length === 1 && exceeded[0].limitKey === 'networkMtu';
    const statusLabel = networkOnly ? '경로 점검'
      : phase === 0 && arch === 'agile' ? '초기 구축' : statusLabels[status];

    return {
      nodeId, arch, phase, status, statusLabel, algorithms: algorithms(nodeId, phase),
      changes, constraints, sizeChecks, hasSizeExceeded,
      diffId: `diff-${scope}`,
      snippetPreview: arch === 'simple' ? directPreview[nodeId][phase] : agilePreview[nodeId],
    };
  }

  return {
    client: state('client'), gateway: state('gateway'), auth: state('auth'),
    api: state('api'), storage: state('storage'), hsm: state('hsm'),
  };
}

const policy: Record<Phase, string> = [
  'ECDSA P-256 · X25519',
  'ML-DSA-65 · X25519MLKEM768',
  'NIST + KpqC · alg_id 이중 검증',
  'SLH-DSA + KpqC · 구 서명 기한부 검증',
];

const pillars: {
  id: AgilityPillar; label: string; simple: string; agile: string;
}[] = [
  {
    id: 'abstraction', label: '암호 호출 분리',
    simple: '각 서비스가 암호 라이브러리를 직접 호출합니다.',
    agile: '공통 인터페이스 뒤에서 정책에 맞는 공급자를 선택합니다.',
  },
  {
    id: 'variableSizing', label: '가변 크기·포맷',
    simple: '서비스마다 서명 길이와 전송 한도를 관리합니다.',
    agile: '가변 길이 BLOB과 짧은 세션 참조를 사용합니다.',
  },
  {
    id: 'dualVersioning', label: '버전·병행 운용',
    simple: '발급기와 검증기마다 허용할 프로필을 직접 구현합니다.',
    agile: 'alg_id와 키 버전으로 검증 대상을 구분하고 허용 정책을 적용합니다.',
  },
  {
    id: 'cbomVisibility', label: '암호 자산 추적',
    simple: '변경 때마다 의존 라이브러리와 키 사용처를 직접 찾습니다.',
    agile: 'CBOM으로 서비스와 알고리즘·키의 의존 관계를 조회합니다.',
  },
];

export function blueprint(phase: Phase, arch: Arch, states: Record<NodeId, NodeState>): ArchitectureBlueprint {
  const agile = arch === 'agile';
  return {
    phase, arch,
    label: agile ? '암호 계층 분리 (Crypto-Agility)' : '단순 알고리즘 교체',
    tagline: agile ? '공통 인터페이스와 중앙 정책이 공급자를 선택합니다.' : '서비스마다 암호 호출과 저장 형식을 직접 관리합니다.',
    hasCentralLayer: agile,
    ...(agile && {
      centralLayerLabel: '중앙 암호 추상화 계층 · 정책/KMS',
      centralLayerPolicy: policy[phase],
    }),
    centralLayerChanged: agile && states.auth.changes.length > 0,
    pillars: pillars.map(pillar => ({
      id: pillar.id, label: pillar.label, active: agile, detail: pillar[arch],
    })),
    // HSM work is included in the totals, but is infrastructure in the diagram.
    affectedServiceCount: nodes.filter(node =>
      node.layer !== 'infra' && states[node.id].changes.length > 0
    ).length,
  };
}
