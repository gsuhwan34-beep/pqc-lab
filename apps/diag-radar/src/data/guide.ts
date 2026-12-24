import type { Mark, Source, ToolType } from './types';

export interface TypeCard {
  type: Exclude<ToolType, 'cbom'>;
  question: string;
  sees: string;
  caution: string;
  examples: string;
}

export const TYPE_CARDS: readonly TypeCard[] = [
  {
    type: 'conn',
    question: '우리 서버, PQC로 접속되나?',
    sees: '서버가 PQC 키 교환을 지원하는지, 기본으로 고르는지',
    caution: '밖에서 접속해 보는 방식이라 소스코드는 보지 않습니다.',
    examples: 'PQC 체크, Cloudflare Radar, testssl.sh',
  },
  {
    type: 'file',
    question: '서버 안에 어떤 키와 인증서가 있나?',
    sees: '인증서, 키, 설정, 컨테이너 이미지, 실행 중인 라이브러리',
    caution: '도구마다 범위가 좁습니다. Trivy의 이 기능은 이미지에만 씁니다.',
    examples: 'CBOMkit-theia, Trivy, 엣지CS',
  },
  {
    type: 'code',
    question: '코드 어디에서 RSA와 ECC를 쓰나?',
    sees: '소스코드와 의존성에서 공개키 암호를 쓰는 위치',
    caution: '지원 언어가 도구마다 다르고, 일부 언어는 별도 빌드가 필요합니다.',
    examples: 'Sonar Cryptography, PQ-Proof, QuantumBOM',
  },
  {
    type: 'suite',
    question: '전부 모아 놓고, 무엇부터 바꿀까?',
    sees: '위 세 가지를 한곳에 모으고 위험도와 진행 상황을 추적',
    caution: '기업용이 많고, 가격을 공개한 제품은 드뭅니다.',
    examples: 'Key# PQC Scanner, 한컴 엑사임스, Keyfactor AgileSec',
  },
];

export interface TrioCell {
  mark: Mark;
  text: string;
}

export const TRIO_COLUMNS = [
  {
    toolId: 'raon',
    name: '라온 Key#',
    fit: '폐쇄망까지 넓게 보고 싶고, 담당자와 일정을 잡아도 괜찮을 때',
    link: { label: '무료 점검 신청', url: 'https://www.raon.com/ko/event/scanner' },
  },
  {
    toolId: 'pqproof',
    name: 'PQ-Proof',
    fit: '명령어가 익숙하고, 코드에서 CBOM을 바로 뽑아 보고 싶을 때',
    link: { label: 'GitHub에서 설치', url: 'https://github.com/g1mn/pqproof' },
  },
  {
    toolId: 'est',
    name: '이스트 PQC 체크',
    fit: '허락받은 서버의 키 교환 상태만 빠르게 보고 싶을 때',
    link: { label: '내려받기', url: 'https://www.estsecurity.com/public/security-center/download' },
  },
] as const;

export const TRIO_ROWS: readonly { label: string; cells: readonly [TrioCell, TrioCell, TrioCell] }[] = [
  {
    label: '사용 방법',
    cells: [
      { mark: 'doc', text: '무료 점검 신청' },
      { mark: 'doc', text: '설치해서 명령어로 실행' },
      { mark: 'doc', text: '내려받아 바로 실행' },
    ],
  },
  {
    label: '소스코드 분석',
    cells: [
      { mark: 'claim', text: '지원한다고 소개' },
      { mark: 'doc', text: '지원' },
      { mark: 'none', text: '확인 안 됨' },
    ],
  },
  {
    label: '바이너리 분석',
    cells: [
      { mark: 'claim', text: '지원한다고 소개' },
      { mark: 'none', text: '일반 바이너리는 확인 안 됨' },
      { mark: 'none', text: '확인 안 됨' },
    ],
  },
  {
    label: '서버 내부',
    cells: [
      { mark: 'claim', text: '호스트와 설정까지 본다고 소개' },
      { mark: 'doc', text: '지정한 파일 중심' },
      { mark: 'doc', text: 'Linux 버전과 설정' },
    ],
  },
  {
    label: 'TLS 점검',
    cells: [
      { mark: 'claim', text: '하이브리드 그룹 판별' },
      { mark: 'doc', text: '선택 기능' },
      { mark: 'doc', text: '지원' },
    ],
  },
  {
    label: 'SSH 원격 점검',
    cells: [
      { mark: 'none', text: '구체적 범위 확인 안 됨' },
      { mark: 'none', text: '확인 안 됨' },
      { mark: 'doc', text: '지원' },
    ],
  },
  {
    label: 'CBOM',
    cells: [
      { mark: 'claim', text: 'CycloneDX 1.6 입출력' },
      { mark: 'doc', text: 'CycloneDX 1.7 출력' },
      { mark: 'none', text: '확인 안 됨' },
    ],
  },
  {
    label: '전환 전후 비교',
    cells: [
      { mark: 'claim', text: '신규·해결·재발 추적' },
      { mark: 'doc', text: '전후 코드 비교' },
      { mark: 'none', text: '확인 안 됨' },
    ],
  },
  {
    label: 'KpqC',
    cells: [
      { mark: 'claim', text: '지원한다고 소개' },
      { mark: 'doc', text: '4종 참조 시험벡터 대조' },
      { mark: 'none', text: '확인 안 됨' },
    ],
  },
  {
    label: '소스 공개',
    cells: [
      { mark: 'none', text: '확인 안 됨' },
      { mark: 'doc', text: 'MIT 오픈소스' },
      { mark: 'doc', text: '저장소는 공개, 오픈소스는 아님' },
    ],
  },
];

/** 12.21 arXiv 실험. 서버별 결과표가 아니라 논문 본문에 적힌 합계만 쓴다. */
export const EXPERIMENT = {
  servers: 16,
  pqcServers: 13,
  tools: 8,
  cbomAlgorithms: 66,
  cbomPqc: 0,
  source: { label: 'arXiv 2612.35590', url: 'https://arxiv.org/html/2612.35590' } satisfies Source,
  views: [
    { id: 'truth', label: '실제 구성', found: 13, caption: '16종 가운데 13종이 PQC 키 교환을 지원합니다.' },
    { id: 'nmap', label: 'nmap 7.95', found: 0, caption: 'nmap 7.95는 어느 서버에서도 PQC를 찾지 못했습니다.' },
    { id: 'sslscan', label: 'sslscan 2.1.5', found: 0, caption: 'sslscan 2.1.5는 어느 서버에서도 PQC를 찾지 못했습니다.' },
  ],
  others: [
    { name: 'ssh-audit', text: 'SSH 점검에서 응답률과 정확도 모두 100%' },
    { name: 'testssl.sh', text: '답한 항목은 모두 정답' },
    { name: 'SSLyze 7.0', text: '답한 항목은 모두 정답' },
  ],
} as const;

export const THREE_QUESTIONS = [
  { q: '지원하는가', a: '서버가 PQC 키 교환을 할 수 있는지' },
  { q: '기본으로 고르는가', a: '실제 접속에서 PQC 키 교환을 먼저 쓰는지' },
  { q: '인증서와 서명도 바뀌었는가', a: '키 교환과 별개로 신원 확인까지 PQC인지' },
] as const;

export const TRY_NOW = [
  {
    how: '설치 없이',
    what: 'Cloudflare Radar에 공개 도메인을 넣어 PQC 지원 여부를 봅니다.',
    link: { label: 'Radar 열기', url: 'https://radar.cloudflare.com/post-quantum' },
  },
  {
    how: '내려받아서',
    what: 'PQC 체크로 점검을 허락받은 서버의 키 교환을 확인합니다.',
    link: { label: 'PQC 체크 받기', url: 'https://www.estsecurity.com/public/security-center/download' },
  },
  {
    how: '명령어로',
    what: 'PQ-Proof나 CBOMkit으로 샘플 코드의 CBOM을 뽑아 봅니다.',
    link: { label: 'PQ-Proof 보기', url: 'https://github.com/g1mn/pqproof' },
  },
] as const;

export const CBOM_TASKS: readonly { task: string; tools: Source[] }[] = [
  {
    task: '구조와 빠진 정보 확인',
    tools: [
      { label: 'Check a CBOM', url: 'https://pkic.github.io/cbom/checker/' },
      { label: 'Cryptagion', url: 'https://www.cryptagion.io/cbom-validator' },
    ],
  },
  {
    task: '양자취약 알고리즘 분류',
    tools: [{ label: 'CBOM Inspector', url: 'https://postquantum.au/tools/cbom-inspector' }],
  },
  {
    task: '여러 나라 정책으로 판정',
    tools: [{ label: 'cbomctl', url: 'https://github.com/lvlrSajjad/cbomctl' }],
  },
  {
    task: '전환 전후 비교',
    tools: [
      { label: 'ACDI', url: 'https://github.com/vral-parmar/acdi' },
      { label: 'sbom-tools', url: 'https://github.com/sbom-tool/sbom-tools' },
    ],
  },
  {
    task: '여러 스캐너 결과 합치기',
    tools: [
      { label: 'qscout', url: 'https://github.com/quantexlabs/qscout' },
      { label: 'AQtive Guard', url: 'https://docs.aqtiveguard.com/data-sources/cbom/' },
    ],
  },
  {
    task: '자산 관계를 그림으로 보기',
    tools: [{ label: 'CBOM Explorer', url: 'https://github.com/CipherIQ/cbom-explorer' }],
  },
  {
    task: '배포 전 통과 여부 판정',
    tools: [{ label: 'CBOMkit', url: 'https://github.com/cbomkit/cbomkit' }],
  },
];

export const REFERENCES: readonly (Source & { note: string })[] = [
  {
    label: 'PKI Consortium CBOM Tooling',
    url: 'https://pkic.github.io/cbom/tooling/',
    note: 'CBOM 도구 49개 목록. 직접 시험하거나 보증한 목록은 아님',
  },
  {
    label: '점검 도구 비교 실험 (arXiv 2612.35590)',
    url: 'https://arxiv.org/html/2612.35590',
    note: '정답을 아는 서버 구성으로 도구 8개를 비교',
  },
  {
    label: '베른대학교 BF-CBOM',
    url: 'https://zenodo.org/records/17225260',
    note: '여러 CBOM 생성기의 결과를 같은 환경에서 비교',
  },
  {
    label: '베른대학교 CBOMbench',
    url: 'https://github.com/SEG-UNIBE/cbombench',
    note: 'CBOM 생성 도구의 성능을 재는 시험 환경',
  },
  {
    label: 'PQC TLS Key-Exchange Regression Dataset',
    url: 'https://github.com/securagenai/pqc-tls-benchmark-dataset',
    note: 'TLS 협상 결과와 기준 CBOM을 공개한 시험 자료',
  },
  {
    label: 'NIST SP 1800-38B 초안',
    url: 'https://www.nccoe.nist.gov/sites/default/files/2023-12/pqc-migration-nist-sp-1800-38b-preliminary-draft.pdf',
    note: '암호 자산 발견 기술과 점검 범위를 다룬 공개 초안',
  },
];

export const LIMITS: readonly string[] = [
  '공식 페이지, 공개 저장소, 릴리스 기록, 보도자료를 대조한 문헌 조사입니다. 직접 설치하거나 외부 서버를 점검해 본 도구는 없습니다.',
  '“문서로 확인”은 공식 문서에 적혀 있다는 뜻이지, 성능을 시험했다는 뜻이 아닙니다.',
  '출시일이 공개되지 않은 도구는 저장소 생성일이나 기능 추가일을 적었고, 그것도 없으면 비워 두었습니다.',
  '“검색 요약” 표시가 붙은 출처는 원문이 자동 조회를 막아 검색 결과로만 확인했습니다.',
  '삼성SDS의 S-CAPE는 보도로만 확인되고 상용 여부를 알 수 없어 표에 넣지 않았습니다.',
];

export const SCAPE_SOURCE: Source = {
  label: '쿠키뉴스',
  url: 'https://www.kukinews.com/article/view/kuk202612170230',
};
