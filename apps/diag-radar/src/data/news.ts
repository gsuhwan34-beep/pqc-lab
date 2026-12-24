import type { Fact, Source } from './types';

export const EDITION = {
  title: 'PQC 진단툴 2026.12 마켓 워치',
  asOf: '2026-12-24',
  asOfText: '2026년 12월 24일 기준',
};

export type Lane = 'kr' | 'oss' | 'global' | 'policy';

export const LANE_LABEL: Record<Lane, string> = {
  kr: '국내',
  oss: '오픈소스',
  global: '해외 기업',
  policy: '정책·연구',
};

export interface MarketEvent {
  id: string;
  date: string;
  lane: Lane;
  /** 달력 칸에 들어가는 짧은 제목 */
  short: string;
  title: string;
  body: string;
  source: Source;
  toolId?: string;
}

export const EVENTS: readonly MarketEvent[] = [
  {
    id: 'hancom',
    date: '2026-11-26',
    lane: 'kr',
    short: '한컴위드 엑사임스',
    title: '한컴위드, CBOM 기반 진단을 넣은 엑사임스 출시',
    body: '암호 자산 목록을 만들고 양자취약성을 진단해 전환 계획까지 잇는 기업용 플랫폼입니다. 가격은 공개되지 않았습니다.',
    source: { label: '넥스트데일리', url: 'https://www.nextdaily.co.kr/news/articleView.html?idxno=255340' },
    toolId: 'hancom',
  },
  {
    id: 'sslyze',
    date: '2026-11-29',
    lane: 'oss',
    short: 'SSLyze 7.0',
    title: 'TLS 점검기 SSLyze 7.0, PQC 그룹 검사',
    body: 'X25519MLKEM768 같은 PQC·하이브리드 키 교환 그룹을 서버가 지원하는지 검사합니다.',
    source: { label: '릴리스 기록', url: 'https://github.com/nabla-c0d3/sslyze/releases' },
    toolId: 'sslyze',
  },
  {
    id: 'torvon',
    date: '2026-12-06',
    lane: 'oss',
    short: 'Torvon 공개',
    title: '오프라인 코드 스캐너 Torvon 공개',
    body: '인터넷 연결 없이 코드의 암호 사용을 찾아 CBOM으로 내보냅니다. Apache 2.0입니다.',
    source: { label: 'GitHub', url: 'https://github.com/TorvonHQ/torvon' },
    toolId: 'torvon',
  },
  {
    id: 'kisa',
    date: '2026-12-09',
    lane: 'policy',
    short: 'KISA 가이드 초안',
    title: '민간용 PQC 전환 가이드 초안 공개',
    body: '전환에 앞서 암호 자산 현황부터 파악하라고 강조합니다. 의무는 아닙니다.',
    source: { label: '테크M', url: 'https://www.techm.kr/news/articleView.html?idxno=158218' },
  },
  {
    id: 'pqblocks',
    date: '2026-12-09',
    lane: 'oss',
    short: 'PQBlocks 스캐너',
    title: 'PQBlocks CBOM Scanner 공개',
    body: 'Python은 구문 분석, 다른 언어는 패턴으로 암호 사용을 찾아 A~F 등급과 CBOM을 냅니다.',
    source: { label: 'GitHub', url: 'https://github.com/PQBlocks/cbom-scanner' },
    toolId: 'pqblocks',
  },
  {
    id: 'est',
    date: '2026-12-10',
    lane: 'kr',
    short: '이스트 PQC 체크',
    title: '이스트시큐리티, PQC 체크 무료 공개',
    body: '누구나 내려받아 TLS·SSH 서버의 PQC 키 교환을 점검할 수 있습니다. Linux 서버 안의 버전과 설정도 봅니다.',
    source: { label: '내려받기와 점검 범위', url: 'https://www.estsecurity.com/public/security-center/download' },
    toolId: 'est',
  },
  {
    id: 'keyfactor',
    date: '2026-12-14',
    lane: 'global',
    short: 'Keyfactor 대시보드',
    title: 'Keyfactor AgileSec, PQC 준비율 대시보드 추가',
    body: '다른 도구가 만든 CycloneDX CBOM을 가져오는 기능도 함께 발표했습니다.',
    source: {
      label: 'Industrial Cyber',
      url: 'https://industrialcyber.co/news/keyfactor-expands-agilesec-with-pqc-readiness-dashboard-and-cbom-imports-to-support-quantum-transition/',
    },
    toolId: 'keyfactor',
  },
  {
    id: 'sonar2',
    date: '2026-12-16',
    lane: 'oss',
    short: 'Sonar Crypto 2.0',
    title: 'Sonar Cryptography 2.0, C/C++ 탐지 추가',
    body: 'CBOMkit의 코드 탐지 엔진입니다. C/C++는 별도 빌드로 켜야 합니다.',
    source: { label: '릴리스 기록', url: 'https://github.com/cbomkit/sonar-cryptography/releases' },
    toolId: 'sonar',
  },
  {
    id: 'sectigo',
    date: '2026-12-16',
    lane: 'global',
    short: 'Sectigo crt.ninja',
    title: 'Sectigo, 무료 인증서 탐색 도구 crt.ninja 발표',
    body: '공개 인증서 투명성 로그에서 자사 도메인의 인증서를 찾아 줍니다.',
    source: {
      label: 'Sectigo 발표',
      url: 'https://www.sectigo.com/resource-library/sectigo-helps-accelerate-pqc-readiness-for-all',
    },
    toolId: 'crtninja',
  },
  {
    id: 'cbomkit3',
    date: '2026-12-17',
    lane: 'oss',
    short: 'CBOMkit 3.0 베타',
    title: 'CBOMkit 3.0 베타, 서버 없이 쓰는 CLI로',
    body: '코드·폴더·컨테이너 이미지를 명령어 하나로 스캔합니다. 안정판은 2.5.0입니다.',
    source: { label: '릴리스 기록', url: 'https://github.com/cbomkit/cbomkit/releases' },
    toolId: 'cbomkit',
  },
  {
    id: 'redhat',
    date: '2026-12-17',
    lane: 'global',
    short: 'Red Hat 무료 진단',
    title: 'Red Hat, 무료 PQC 준비도 진단 서비스',
    body: '전문가가 진행하는 무료 진단입니다. Red Hat 인프라가 중심입니다.',
    source: {
      label: 'Red Hat 보도자료',
      url: 'https://www.redhat.com/en/about/press-releases/red-hat-launches-no-cost-post-quantum-cryptography-readiness-review-helping-organizations-assess-emerging-quantum-threats',
    },
    toolId: 'redhat',
  },
  {
    id: 'mdash',
    date: '2026-12-18',
    lane: 'global',
    short: 'Microsoft MDASH',
    title: 'Microsoft MDASH에 암호 진단 기능',
    body: 'AI 코드 분석으로 알고리즘과 키 길이를 진단하고 SARIF로 냅니다. 아직 제한적 프리뷰입니다.',
    source: {
      label: 'Microsoft 보안 블로그',
      url: 'https://www.microsoft.com/en-us/security/blog/2026/12/18/mdash-helps-teams-strengthen-cryptography-in-source-code/',
    },
    toolId: 'mdash',
  },
  {
    id: 'pqproof',
    date: '2026-12-20',
    lane: 'kr',
    short: 'PQ-Proof 0.15',
    title: '국내 오픈소스 PQ-Proof v0.15.0',
    body: '코드에서 공개키 암호를 찾아 CycloneDX 1.7 CBOM을 만듭니다. KpqC 4종의 참조 시험벡터 대조도 지원합니다.',
    source: { label: 'PyPI', url: 'https://pypi.org/project/pqproof/' },
    toolId: 'pqproof',
  },
  {
    id: 'arxiv',
    date: '2026-12-21',
    lane: 'policy',
    short: '점검 도구 비교 실험',
    title: '진단 도구도 이미 적용된 PQC를 놓친다',
    body: '정답을 아는 서버 구성 16종으로 점검 도구 8개를 시험한 논문입니다. 아직 초기 공개본입니다.',
    source: { label: 'arXiv 2612.35590', url: 'https://arxiv.org/html/2612.35590' },
  },
  {
    id: 'jiran',
    date: '2026-12-21',
    lane: 'kr',
    short: '지란지교 제품군',
    title: '지란지교시큐리티, PQC 전환 제품군 발표',
    body: '암호 자산을 식별하는 Crypto Discovery가 들어 있습니다. 단독 출시와 가격은 확인되지 않았습니다.',
    source: { label: '데일리시큐', url: 'https://www.dailysecu.com/news/articleView.html?idxno=210389' },
    toolId: 'jiran',
  },
  {
    id: 'sonar21',
    date: '2026-12-22',
    lane: 'oss',
    short: 'Sonar Crypto 2.1',
    title: 'Sonar Cryptography 2.1.0',
    body: '2.0이 나온 지 엿새 만의 후속 버전입니다.',
    source: { label: '릴리스 기록', url: 'https://github.com/cbomkit/sonar-cryptography/releases' },
    toolId: 'sonar',
  },
  {
    id: 'raon',
    date: '2026-12-23',
    lane: 'kr',
    short: '라온 Key# 스캐너',
    title: '라온시큐어, 종합 스캐너 무료 제공 발표',
    body: '네트워크부터 소스코드까지 살핀다고 소개합니다. 바로 내려받는 방식이 아니라 신청 후 담당자와 일정을 잡는 방식입니다.',
    source: { label: '무료 점검 신청', url: 'https://www.raon.com/ko/event/scanner' },
    toolId: 'raon',
  },
  {
    id: 'cryptolab',
    date: '2026-12-23',
    lane: 'kr',
    short: '크립토랩·펜타',
    title: '크립토랩, 펜타시큐리티와 PQC 협력 발표',
    body: '크립토랩은 외부·내부·소스코드 진단을 제공하고, 예비진단은 무료로 신청받습니다.',
    source: {
      label: '협력 발표',
      url: 'https://www.pentasecurity.co.kr/press-release/pentasecurity-cryptolab-quantum-security-partnership-pqc-centers/',
    },
    toolId: 'cryptolab',
  },
];

export interface Story {
  id: string;
  dateText: string;
  kicker: string;
  title: string;
  body: string;
  facts: Fact[];
  sources: Source[];
  toolId?: string;
  /** 같은 페이지 안의 자세한 섹션 */
  more?: { href: string; label: string };
}

export const STORIES: readonly Story[] = [
  {
    id: 'raon',
    dateText: '12월 23일',
    kicker: '라온시큐어',
    title: '종합 스캐너를 무료로 내놨다. 단, 신청해야 쓴다',
    body: 'Key# PQC Scanner는 네트워크·호스트·바이너리·설정·소스코드를 살펴 CycloneDX 1.6 CBOM을 만든다고 소개됩니다. 폐쇄망도 지원한다고 합니다.',
    facts: [
      { mark: 'doc', text: '신청서를 내면 담당자가 범위와 일정을 안내' },
      { mark: 'claim', text: '탐지 F1 0.999. 정답 표본 138개로 잰 자체 평가' },
      { mark: 'none', text: '바로 내려받는 링크, 무료 범위와 기간, 독립 기관의 재현 결과' },
    ],
    sources: [
      { label: '제품 페이지', url: 'https://www.raon.com/ko/solution/scanner' },
      { label: '무료 점검 신청', url: 'https://www.raon.com/ko/event/scanner' },
    ],
    toolId: 'raon',
  },
  {
    id: 'est',
    dateText: '12월 10일',
    kicker: '이스트시큐리티',
    title: 'PQC 체크, 누구나 바로 내려받아 서버를 점검한다',
    body: 'TLS·SSH 서버에 접속해 PQC 키 교환을 기본으로 고르는지 알려 줍니다. Linux에서는 서버 안의 OpenSSL·OpenSSH 버전과 설정까지 봅니다.',
    facts: [
      { mark: 'doc', text: 'Windows·Linux용 무료 배포, 결과는 JSON·CSV' },
      { mark: 'doc', text: '인증서와 서명 알고리즘, QUIC, STARTTLS는 원격 점검에서 제외' },
      { mark: 'none', text: '소스코드 분석, CBOM 출력' },
    ],
    sources: [
      { label: '내려받기와 점검 범위', url: 'https://www.estsecurity.com/public/security-center/download' },
      { label: '공개 저장소', url: 'https://github.com/ESTsecurity/remedy' },
    ],
    toolId: 'est',
  },
  {
    id: 'hancom',
    dateText: '11월 26일',
    kicker: '한컴위드',
    title: '엑사임스, 암호 자산 관리에 양자취약성 진단을 붙였다',
    body: '인증서·TLS·암호 라이브러리를 IT 자산과 연결해 CBOM으로 관리하고 전환 계획까지 잇는 기업용 제품입니다.',
    facts: [
      { mark: 'claim', text: 'CBOM 인벤토리, 양자취약성 진단, KCMVP 운용검증 관리' },
      { mark: 'none', text: '가격, CBOM 버전' },
    ],
    sources: [
      { label: '제품소개서 PDF', url: 'https://hancomwith.com/secure/img/HancomxAIMS.pdf' },
      { label: '넥스트데일리', url: 'https://www.nextdaily.co.kr/news/articleView.html?idxno=255340' },
    ],
    toolId: 'hancom',
  },
  {
    id: 'cbomkit',
    dateText: '12월 17일',
    kicker: 'CBOMkit',
    title: '3.0 베타부터 서버 없이 명령어 하나로 스캔한다',
    body: '코드·폴더·컨테이너 이미지를 CLI 하나로 훑어 CBOM을 만듭니다. 탐지 엔진 Sonar Cryptography도 12월에 2.0과 2.1.0이 나왔습니다.',
    facts: [
      { mark: 'doc', text: '3.0은 시험판이고 안정판은 2.5.0' },
      { mark: 'doc', text: 'C/C++ 탐지는 별도 빌드가 필요' },
    ],
    sources: [
      { label: 'CBOMkit 릴리스', url: 'https://github.com/cbomkit/cbomkit/releases' },
      { label: 'Sonar 릴리스', url: 'https://github.com/cbomkit/sonar-cryptography/releases' },
    ],
    toolId: 'cbomkit',
  },
  {
    id: 'arxiv',
    dateText: '12월 21일',
    kicker: '비교 실험',
    title: '진단 도구도 이미 적용된 PQC를 놓친다',
    body: '정답을 아는 서버 구성 16종 가운데 13종이 PQC 키 교환을 지원했습니다. 그런데 도구 2개는 단 한 곳에서도 찾지 못했습니다.',
    facts: [{ mark: 'doc', text: '점검 도구 8개를 비교한 arXiv 초기 공개본' }],
    sources: [{ label: 'arXiv 2612.35590', url: 'https://arxiv.org/html/2612.35590' }],
    more: { href: '#experiment', label: '실험 결과 자세히' },
  },
];

export type ContextFigure =
  | { kind: 'share'; percent: number }
  | { kind: 'count'; part: number; whole: number }
  | { kind: 'split'; parts: { label: string; n: number }[] }
  | { kind: 'none' };

export interface ContextStat {
  id: string;
  value: string;
  label: string;
  note: string;
  figure: ContextFigure;
  source: Source;
}

export const CONTEXT: readonly ContextStat[] = [
  {
    id: 'traffic',
    value: '약 73%',
    label: 'Cloudflare에 접속하는 사람 트래픽 중 PQC 키 교환을 쓰는 비율',
    note: 'Cloudflare 2026년 연말 집계',
    figure: { kind: 'share', percent: 73 },
    source: {
      label: 'iTWire 기고',
      url: 'https://itwire.com/guest-articles/guest-opinion/a-year-in-milliseconds-2026-radar-year-in-review',
    },
  },
  {
    id: 'gao',
    value: '24곳 중 19곳',
    label: '암호 목록을 만들면서 자동화 도구를 쓰지 않은 미국 연방기관',
    note: '미국 감사원(GAO) 보고서, 해설 기사 기준',
    figure: { kind: 'count', part: 19, whole: 24 },
    source: {
      label: 'PostQuantum.com 해설',
      url: 'https://postquantum.com/security-pqc/us-cryptographic-inventory-audit/',
    },
  },
  {
    id: 'pkic',
    value: '49개',
    label: 'PKI Consortium 목록에 오른 CBOM 도구와 자료',
    note: '목록 작성 기관이 직접 시험하거나 보증하지 않음',
    figure: {
      kind: 'split',
      parts: [
        { label: '오픈소스', n: 31 },
        { label: '상용', n: 15 },
        { label: '무료 등급', n: 3 },
      ],
    },
    source: { label: 'CBOM Tooling', url: 'https://pkic.github.io/cbom/tooling/' },
  },
  {
    id: 'cbom-deadline',
    value: '2027년 3월',
    label: '미국 정부가 CBOM 최소 요소 지침을 내야 하는 기한',
    note: '행정명령의 270일 기한을 해설 자료가 날짜로 계산한 값',
    figure: { kind: 'none' },
    source: { label: 'HARDAC 권고문', url: 'https://hardac.org/advisories/hardac-adv-2026-04/' },
  },
];
