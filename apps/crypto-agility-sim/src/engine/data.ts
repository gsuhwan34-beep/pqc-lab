import type {
  AgilityPillar, Arch, ArchitectureBlueprint, ArchPhaseSummary, ConstraintItem,
  NodeId, NodeImpact, NodeMeta, NodeState, Phase, PhaseMeta, SizeCheck,
} from '../types/simulator';
import type { EvidenceId } from './evidence';
import { checksForNode, signatureFor, tlsGroupFor } from './sizeChecks';

export const nodes: NodeMeta[] = [
  { id: 'client', name: '모바일·웹 클라이언트', role: 'TLS 연결 · 토큰 보관 · 클라이언트 검증', layer: 'edge' },
  { id: 'gateway', name: 'API 게이트웨이', role: 'TLS 1.3 종단 · 헤더/페이로드 정책', layer: 'edge' },
  { id: 'auth', name: '인증·서명 서버', role: 'JWT 발급 · 전자서명 생성/검증', layer: 'app' },
  { id: 'api', name: '결제·비즈니스 API', role: '서비스 간 서명 검증 · 내부 암호화', layer: 'app' },
  { id: 'storage', name: 'DB·문서 스토리지', role: '서명/인증서/키 메타데이터 영구 저장', layer: 'data' },
  { id: 'hsm', name: 'HSM·키 관리 (KMS)', role: '루트 키 보관 · 하드웨어 서명 연산', layer: 'infra' },
];

const commonSources: EvidenceId[] = [
  'cswp-39', 'rfc-7515', 'rfc-6265', 'rfc-8446', 'rfc-894', 'rfc-9293',
  'size-model', 'deployment-model', 'handshake-model',
];
const pqcSources: EvidenceId[] = [
  'fips-203', 'fips-204', 'rfc-10024', 'rfc-9964', 'rollout-model', ...commonSources,
];

export const phases: (PhaseMeta & { evidenceIds: EvidenceId[] })[] = [
  {
    phase: 0, shortLabel: '현재', title: '현재 상태', actionLabel: 'NIST PQC 적용',
    triggerContext: '암호 분석 기법과 AI·연산 기술이 발전하면 기존 알고리즘의 사용 기준도 바뀔 수 있습니다.',
    summary: '서비스에 고정한 암호 호출과, 교체에 대비해 호출·저장 형식을 미리 분리하는 설계를 비교합니다.',
    isAssumption: false,
    evidenceIds: ['rfc-7518', ...commonSources],
  },
  {
    phase: 1, shortLabel: 'NIST PQC', title: 'NIST PQC 전환', actionLabel: 'KpqC 병행 추가',
    triggerContext: 'NIST의 새 키 캡슐화·서명 표준을 도입하면 기존 전송·저장 한도를 다시 확인해야 합니다.',
    summary: 'TLS에 X25519MLKEM768을 적용합니다. ML-DSA-65 서명은 Base64url로 4,412 B여서 서명만으로도 예시 쿠키 한도 4,096 B를 넘습니다.',
    isAssumption: false,
    evidenceIds: ['rfc-7518', ...pqcSources],
  },
  {
    phase: 2, shortLabel: 'KpqC 병행', title: 'KpqC 병행 지원', actionLabel: '긴급 교체 적용',
    triggerContext: '2025년 1월 KpqC 최종 선정 이후 NIST와 KpqC 서명을 함께 지원하는 경우를 살펴봅니다.',
    summary: '허용한 프로필에 따라 ML-DSA-65 또는 HAETAE·AIMer를 선택합니다. 크기는 NIST 경로만 계산합니다.',
    isAssumption: false,
    evidenceIds: ['kpqc-selection', 'dual-policy', ...pqcSources],
  },
  {
    phase: 3, shortLabel: '긴급 교체', title: '긴급 알고리즘 교체', actionLabel: '최종 요약 보기',
    triggerContext: '예상 밖의 구현 결함으로 서명 알고리즘을 긴급 교체해야 한다면 어느 서비스까지 다시 배포해야 할까요?',
    summary: 'ML-DSA-65 특정 구현 결함을 가정해 SLH-DSA-SHA2-192s로 교체하는 훈련입니다. 격자 기반 전반의 문제라면 HAETAE·ML-KEM도 함께 재평가해야 하며, SLH-DSA는 서명 지연 성능 검증이 선행되어야 합니다.',
    isAssumption: true,
    assumptionBadge: '가정 시나리오',
    referenceNote: '2022년 SIKE 고전 해독은 실제 사례이며, ML-DSA-65 특정 구현 결함 교체는 훈련용 가정입니다.',
    evidenceIds: ['emergency-policy', 'sike-2022', 'fips-205', 'kpqc-selection', 'dual-policy', ...pqcSources],
  },
];

type Response = Pick<ArchPhaseSummary, 'responseProfile' | 'bottleneck'>;

export const responses: Record<Arch, Record<Phase, Response>> = {
  simple: [
    {
      responseProfile: '서명 발급과 검증 코드가 알고리즘을 직접 지정합니다.',
      bottleneck: '교체 시 서비스별 호출 위치와 저장·전송 한도를 먼저 찾아야 합니다.',
    },
    {
      responseProfile: '발급·검증 코드를 수정하고 쿠키 형식과 DB 컬럼을 바꾼 뒤 통합 QA와 재배포가 필요합니다.',
      bottleneck: '기존 쿠키와 서명 컬럼에 새 서명이 들어가지 않아 배포 순서를 조율해야 합니다.',
    },
    {
      responseProfile: '발급기와 검증기에 프로필 선택 로직을 추가하고 두 경로를 테스트한 뒤 재배포합니다.',
      bottleneck: '새 서명을 발급하기 전에 모든 검증 서비스가 해당 프로필을 지원해야 합니다.',
    },
    {
      responseProfile: '긴급 교체에도 서비스 코드·헤더 형식·DB 스키마를 함께 수정하고 팀 간 QA와 재배포를 거칩니다.',
      bottleneck: '더 큰 서명이 기존 컬럼과 내부 헤더 한도를 넘어 발급·전달·검증 경로가 함께 바뀝니다.',
    },
  ],
  agile: [
    {
      responseProfile: '중앙 암호 계층과 가변 저장소를 구축하고 alg_id를 담은 서명 형식과 CBOM을 도입합니다.',
      bottleneck: '기존 호출을 공통 인터페이스로 옮기고 저장 데이터의 호환성을 검증해야 합니다.',
    },
    {
      responseProfile: '검증한 공급자와 TLS 정책을 중앙에서 배포하고 업무 코드와 저장 형식은 유지합니다.',
      bottleneck: 'HSM 펌웨어와 구형 단말의 지원 여부, 분할된 TLS 메시지 처리는 별도 확인이 필요합니다.',
    },
    {
      responseProfile: '중앙 정책에 KpqC 공급자와 허용할 키·알고리즘을 등록하고 두 경로를 검증합니다.',
      bottleneck: '프로필별 호환성과 실제 서명 길이, HSM과 외부 검증기의 지원 여부를 확인해야 합니다.',
    },
    {
      responseProfile: 'CBOM으로 영향 범위를 찾고 업무 코드 수정 없이 중앙 정책·공급자와 서명 키를 긴급 전환합니다.',
      bottleneck: '대체 서명(SLH-DSA)의 실제 HSM·서버 지연/처리량 검증, 장비·키 준비, 구형 클라이언트 갱신은 양쪽 모두 필요합니다.',
    },
  ],
};

const labels: Record<NodeImpact, string> = {
  unchanged: '변경 없음',
  upfront_design: '초기 설계·구축',
  policy_only: '정책·설정 변경',
  code_redeploy: '코드 수정·재배포',
  schema_break: '스키마·포맷 변경',
  shared_infra: '양쪽 공통 제약',
};

type Effect = Pick<NodeState, 'impact' | 'actionSummary' | 'snippetPreview'>;
type Timeline = Record<Phase, Effect>;

function effect(impact: NodeImpact, actionSummary: string, snippetPreview: string): Effect {
  return { impact, actionSummary, snippetPreview };
}

// Capabilities required of external clients and hardware are independent of
// the way the application calls its cryptographic provider.
const client: Timeline = [
  effect('unchanged', '클라이언트는 X25519로 연결하고 기존 서명을 검증합니다.', 'X25519 · ES256'),
  effect('shared_infra', '구형 단말에서 하이브리드 TLS와 ML-DSA-65 검증을 지원하는지 확인합니다.', 'X25519MLKEM768 · ML-DSA-65'),
  effect('shared_infra', '외부 검증기에 필요한 KpqC 서명 모듈을 추가해야 합니다.', 'ML-DSA-65 · HAETAE · AIMer'),
  effect('shared_infra', '구형 단말에서 새 서명을 검증하려면 지원 모듈을 갱신해야 합니다.', 'SLH-DSA · HAETAE · AIMer'),
];
const hsm: Timeline = [
  effect('unchanged', '기존 HSM의 키와 서명 기능을 사용합니다.', 'RSA-2048 · ECDSA P-256'),
  effect('shared_infra', '최신 기종 펌웨어 또는 구형 HSM 물리 교체·클라우드 KMS 지원을 확인하고 새 키쌍을 생성합니다.', 'sign: ML-DSA-65'),
  effect('shared_infra', '제조사·KMS의 국산 암호 지원 범위와 KCMVP 검증 일정을 별도 확인하고 키를 준비합니다.', 'sign: ML-DSA-65 + KpqC'),
  effect('shared_infra', '대체 서명 장비·펌웨어 지원과 실제 서명 지연(성능)을 검증하고 새 키쌍으로 전환합니다.', 'sign: SLH-DSA + KpqC'),
];

const direct: Record<NodeId, Timeline> = {
  client, hsm,
  gateway: [
    effect('unchanged', '게이트웨이의 TLS 설정에 X25519를 지정합니다.', 'Groups X25519'),
    effect('policy_only', 'TLS 라이브러리 지원을 확인하고 게이트웨이 설정에서 하이브리드 그룹을 선택합니다.', 'Groups X25519MLKEM768'),
    effect('unchanged', '응용 계층의 서명 프로필이 추가돼도 TLS 그룹은 유지합니다.', 'Groups X25519MLKEM768'),
    effect('schema_break', '내부 인증 헤더의 서명 토큰이 한도를 넘어 세션 참조로 전환합니다.', 'proxy_set_header X-Session-Ref $sid;'),
  ],
  auth: [
    effect('unchanged', '발급 코드에 ES256을 지정하고 서명된 JWT를 쿠키로 전달합니다.', "signJws(claims, 'ES256', key)"),
    effect('code_redeploy', '발급 코드를 ML-DSA-65로 바꾸고 쿠키에는 세션 ID만 담도록 수정합니다.', "signJws(claims, 'ML-DSA-65', key)"),
    effect('code_redeploy', '발급 코드에서 허용된 프로필에 따라 서명기를 선택하도록 수정합니다.', 'signers[profile].sign(claims)'),
    effect('code_redeploy', '기본 서명기를 SLH-DSA로 교체하고 KpqC 발급 분기를 유지합니다.', 'nist: slhDsa192s'),
  ],
  api: [
    effect('unchanged', '검증할 알고리즘과 발급자별 신뢰 키를 서비스 코드에 지정합니다.', "algorithms: ['ES256', 'RS256']"),
    effect('code_redeploy', 'API에 고정된 서명 검증 알고리즘과 신뢰 키를 교체합니다.', "algorithms: ['ML-DSA-65']"),
    effect('code_redeploy', '신뢰한 프로필에 따라 검증기와 키를 선택하는 분기를 추가합니다.', 'verifiers[profile].verify(token, key)'),
    effect('code_redeploy', '세션 참조로 서명을 조회하고 새 알고리즘으로 검증하도록 API를 수정합니다.', 'nist: slhDsa192s'),
  ],
  storage: [
    effect('unchanged', 'Base64url로 인코딩한 ES256 서명은 기존 컬럼에 들어갑니다.', 'signature VARCHAR(256)'),
    effect('schema_break', '4,412자 서명을 저장하려면 예시 컬럼의 256자 한도를 늘려야 합니다.', 'signature VARCHAR(8192)'),
    effect('unchanged', 'NIST 경로는 확장한 컬럼을 유지합니다. KpqC 서명은 프로필별 길이를 확인해야 합니다.', 'signature VARCHAR(8192)'),
    effect('schema_break', '대체 서명은 Base64url로 21,632자여서 기존 8,192자 한도를 다시 넘습니다.', 'signature TEXT'),
  ],
};

const separated: Record<NodeId, Timeline> = {
  client, hsm,
  gateway: [
    effect('upfront_design', 'TLS 설정을 공통 정책으로 분리하고 내부 인증 헤더에는 세션 참조를 전달합니다.', 'include crypto/tls.conf;'),
    effect('policy_only', '공통 TLS 정책에서 하이브리드 그룹을 활성화합니다.', 'Groups X25519MLKEM768'),
    effect('unchanged', '서명 프로필과 독립적인 TLS 정책과 세션 참조를 유지합니다.', 'Groups X25519MLKEM768'),
    effect('unchanged', '서명 길이가 바뀌어도 헤더에는 같은 길이의 세션 참조를 보냅니다.', 'Groups X25519MLKEM768'),
  ],
  auth: [
    effect('upfront_design', '중앙 암호 추상화 계층과 alg_id·키 ID를 서명에 포함하는 공통 형식을 구축합니다.', 'cryptoService.sign(claims, profile)'),
    effect('policy_only', '중앙 정책에 ML-DSA-65 공급자와 서명 키를 연결합니다.', 'nist: ML-DSA-65'),
    effect('policy_only', '중앙 정책에 KpqC 서명 프로필을 추가합니다. 발급 코드는 유지합니다.', 'profiles: [nist, haetae, aimer]'),
    effect('policy_only', 'CBOM으로 사용처를 확인하고 중앙 정책에서 기본 공급자와 키를 교체합니다.', 'nist: SLH-DSA-SHA2-192s'),
  ],
  api: [
    effect('upfront_design', '서명 검증을 공통 인터페이스에 위임하고 서비스·키·공급자 의존성을 CBOM에 기록합니다.', 'crypto.verify(envelope)'),
    effect('unchanged', '공통 계층이 새 검증기를 호출하므로 API 호출부는 유지합니다.', 'crypto.verify(envelope)'),
    effect('unchanged', '공통 계층에서 alg_id와 키를 신뢰한 프로필의 허용 목록에 대조합니다.', 'crypto.verify(envelope)'),
    effect('unchanged', '교체된 검증기를 공통 계층에서 호출합니다. API 소스는 유지합니다.', 'crypto.verify(envelope)'),
  ],
  storage: [
    effect('upfront_design', '서명 원문을 가변 길이 BLOB으로 옮기고 alg_id와 키 ID를 함께 저장합니다.', 'alg_id · key_id · signature BLOB'),
    effect('unchanged', 'ML-DSA-65 서명 원문 3,309 B가 기존 BLOB에 들어갑니다.', 'alg_id · key_id · signature BLOB'),
    effect('unchanged', 'alg_id로 서명 방식을 구분합니다. KpqC 서명은 프로필별 길이를 확인해야 합니다.', 'alg_id · key_id · signature BLOB'),
    effect('unchanged', 'SLH-DSA-SHA2-192s 서명 원문 16,224 B가 기존 BLOB에 들어갑니다.', 'alg_id · key_id · signature BLOB'),
  ],
};

function algorithms(nodeId: NodeId, phase: Phase): string[] {
  const signatures: string[] = [signatureFor(phase).algorithm];
  if (phase >= 2) signatures.push('HAETAE', 'AIMer');
  switch (nodeId) {
    case 'gateway': return [tlsGroupFor(phase)];
    case 'client': return [tlsGroupFor(phase), ...signatures];
    case 'hsm': return phase === 0 ? ['RSA-2048', ...signatures] : signatures;
    case 'api': return phase === 0 ? ['RS256', ...signatures] : signatures;
    default: return signatures;
  }
}

function sizeConstraint(check: SizeCheck, phase: Phase): ConstraintItem {
  const network = check.limitKey === 'networkMtu';
  const needed = check.totalBytes.toLocaleString('ko-KR');
  const limit = check.limitBytes.toLocaleString('ko-KR');
  return {
    id: network ? `p${phase}-networkMtu` : check.id,
    label: network ? 'TCP 분할 수신 점검' : `${check.field} 한도 초과`,
    detail: network
      ? `한 패킷으로 보낼 때 예상 크기 ${needed} B가 MTU ${limit} B를 넘습니다. TCP 분할 수신을 확인합니다.`
      : `필요한 크기는 ${needed} B로 기존 한도 ${limit} B를 넘습니다.`,
    appliesToBoth: network,
  };
}

export function nodeStates(phase: Phase, arch: Arch, checks: SizeCheck[]): Record<NodeId, NodeState> {
  const timeline = arch === 'simple' ? direct : separated;
  function state(nodeId: NodeId): NodeState {
    const entry = timeline[nodeId][phase];
    const exceeded = checksForNode(nodeId, checks).filter(check => check.result === 'exceeded');
    const constraints: ConstraintItem[] = [];
    if (entry.impact === 'shared_infra') {
      const hardware = nodeId === 'hsm';
      constraints.push({
        id: `p${phase}-${nodeId}`,
        label: hardware ? 'HSM 펌웨어·장비 및 키 교체' : '구형 클라이언트 호환성',
        detail: hardware
          ? '최신 기종은 펌웨어로 지원되기도 하나 구형은 물리 장비 교체가 필요할 수 있으며, 기존 키는 변환할 수 없어 새 키쌍 생성·공개키 배포가 필요합니다. 국산 암호는 제조사·KMS 지원과 KCMVP 검증 일정을 별도 확인해야 합니다.'
          : '웹 브라우저의 TLS 지원 여부와 모바일 앱의 모듈 추가·스토어 심사·구버전 병행 기간이 필요합니다.',
        appliesToBoth: true,
      });
    }
    constraints.push(...exceeded.map(check => sizeConstraint(check, phase)));
    return {
      nodeId, arch, phase, ...entry, impactLabel: labels[entry.impact],
      algorithms: algorithms(nodeId, phase),
      constraints, hasSizeExceeded: exceeded.length > 0,
      diffId: `diff-${arch}-p${phase}-${nodeId}`,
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
  'NIST + KpqC · alg_id로 프로필 구분',
  'SLH-DSA + KpqC · ML-DSA-65 신규 서명 중지',
];

const pillars: {
  id: AgilityPillar; label: string; simple: string; agile: string;
}[] = [
  {
    id: 'abstraction', label: '암호 호출 분리',
    simple: '각 서비스가 사용할 알고리즘을 소스 코드에서 지정합니다.',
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
      centralLayerLabel: '중앙 암호 추상화 계층 · 정책/공급자',
      centralLayerPolicy: policy[phase],
    }),
    centralLayerChanged: agile && states.auth.impact !== 'unchanged',
    pillars: pillars.map(pillar => ({
      id: pillar.id, label: pillar.label, active: agile, detail: pillar[arch],
    })),
  };
}
