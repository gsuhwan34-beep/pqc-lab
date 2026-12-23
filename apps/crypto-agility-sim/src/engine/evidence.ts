import type { Evidence } from '../types/simulator';

// Standards, historical observations and deployment assumptions are separate so
// the UI can attribute the numbers without implying a mandated architecture.
const sources = {
  'cswp-39': {
    claim: '운영과 보안을 유지하며 암호를 교체하도록 설계합니다.',
    sourceLabel: 'NIST CSWP 39 업데이트 1 · 암호 민첩성 전략',
    sourceUrl: 'https://csrc.nist.gov/pubs/cswp/39/upd1/considerations-for-achieving-crypto-agility/final',
    type: 'standard',
  },
  'rfc-7518': {
    claim: 'ES256의 JWS 서명은 32 B 정수 두 개를 연결한 64 B입니다.',
    sourceLabel: 'RFC 7518 §3.4 · ECDSA 서명 형식',
    sourceUrl: 'https://www.rfc-editor.org/rfc/rfc7518.html#section-3.4',
    type: 'standard',
  },
  'rfc-7515': {
    claim: '패딩 없는 Base64url은 원본 길이의 4/3을 올림합니다.',
    sourceLabel: 'RFC 7515 §3.1 · JWS Compact Serialization',
    sourceUrl: 'https://www.rfc-editor.org/rfc/rfc7515.html#section-3.1',
    type: 'standard',
  },
  'rfc-6265': {
    claim: '이름·값·속성을 합해 쿠키당 최소 4,096 B 지원을 권고합니다. 실제 상한은 브라우저마다 다릅니다.',
    sourceLabel: 'RFC 6265 §6.1 · 쿠키 구현 한도',
    sourceUrl: 'https://www.rfc-editor.org/rfc/rfc6265.html#section-6.1',
    type: 'standard',
  },
  'fips-203': {
    claim: 'ML-KEM-768의 캡슐화 공개키는 1,184 B입니다.',
    sourceLabel: 'NIST FIPS 203 표 3 · ML-KEM',
    sourceUrl: 'https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.203.pdf#page=48',
    type: 'standard',
  },
  'fips-204': {
    claim: 'ML-DSA-65 공개키는 1,952 B, 서명은 3,309 B입니다. 서명만 Base64url로 변환하면 4,412 B입니다.',
    sourceLabel: 'NIST FIPS 204 표 2 · ML-DSA',
    sourceUrl: 'https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.204.pdf#page=26',
    type: 'standard',
  },
  'rfc-8446': {
    claim: 'ClientHello의 key_share에 키 교환 값을 담습니다.',
    sourceLabel: 'RFC 8446 §4.2.8 · TLS 1.3 key_share',
    sourceUrl: 'https://www.rfc-editor.org/rfc/rfc8446.html#section-4.2.8',
    type: 'standard',
  },
  'rfc-10024': {
    claim: 'X25519MLKEM768 클라이언트 키 교환 값은 1,184 B와 32 B를 합한 1,216 B입니다.',
    sourceLabel: 'RFC 10024 §4.1 · TLS 하이브리드 키 교환',
    sourceUrl: 'https://www.rfc-editor.org/rfc/rfc10024.html#section-4.1',
    type: 'standard',
  },
  'rfc-894': {
    claim: '일반적인 이더넷 IP MTU는 1,500 B입니다.',
    sourceLabel: 'RFC 894 · 이더넷 IP 데이터그램',
    sourceUrl: 'https://www.rfc-editor.org/rfc/rfc894.html',
    type: 'standard',
  },
  'rfc-9293': {
    claim: 'TCP가 경로에 맞게 데이터를 나눌 수 있어 MTU 초과만으로 TLS 실패나 IP 단편화를 단정할 수 없습니다.',
    sourceLabel: 'RFC 9293 §3.7 · TCP 분할과 MSS',
    sourceUrl: 'https://www.rfc-editor.org/rfc/rfc9293.html#section-3.7',
    type: 'standard',
  },
  'kpqc-selection': {
    claim: '2025년 1월 16일 KEM에 SMAUG-T·NTRU+, 서명에 HAETAE·AIMer가 최종 선정됐습니다.',
    sourceLabel: '양자내성암호연구단 · KpqC 최종 선정 (2025.01)',
    sourceUrl: 'https://kpqc.or.kr/competition_02.html',
    type: 'standard',
  },
  'sike-2022': {
    claim: '2022년 고전 컴퓨터로 SIKE의 기반인 SIDH가 해독됐습니다. NIST는 후보 SIKE를 제외했습니다.',
    sourceLabel: 'NIST IR 8545 · SIKE 평가 및 Castryck–Decru 사례',
    sourceUrl: 'https://nvlpubs.nist.gov/nistpubs/ir/2025/NIST.IR.8545.pdf#page=23',
    type: 'measured',
  },
  'fips-205': {
    claim: 'SLH-DSA-SHA2-192s의 서명은 16,224 B입니다.',
    sourceLabel: 'NIST FIPS 205 표 2 · SLH-DSA',
    sourceUrl: 'https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.205.pdf#page=53',
    type: 'standard',
  },
  'counting-model': {
    claim: '작업마다 1건으로 집계합니다. 비용·기간은 계산하지 않습니다.',
    sourceLabel: '집계 가정 · 6개 노드의 단계별 작업 목록',
    type: 'assumption',
  },
  'size-model': {
    claim: '기존 한도에 새 값을 대입합니다. JWT에 헤더·페이로드 260 B와 구분점 2 B를 더하고 쿠키 속성은 제외합니다.',
    sourceLabel: '크기 가정 · JWT와 전송 필드',
    type: 'assumption',
  },
  'deployment-model': {
    claim: '초기 한도는 서명 256자·쿠키 4,096 B·헤더 8,192 B입니다. 분리 구조는 65,535 B BLOB과 32 B 세션 ID를 씁니다.',
    sourceLabel: '운영 가정 · 저장소와 세션 설계',
    type: 'assumption',
  },
  'handshake-model': {
    claim: '키 외 TLS 확장 등에 344 B를 더해 ClientHello를 약 1,560 B로 추정합니다.',
    sourceLabel: '전송 가정 · TLS 확장과 경로 MTU',
    type: 'assumption',
  },
  'rollout-model': {
    claim: '두 구조 모두 HSM 모듈과 구형 앱을 갱신해야 합니다.',
    sourceLabel: '배포 가정 · HSM 및 구형 단말 지원 범위',
    type: 'assumption',
  },
  'dual-policy': {
    claim: '국내 고객별 프로필은 예시입니다. 법적 의무를 전제하지 않으며 크기는 NIST 경로만 계산합니다.',
    sourceLabel: '운영 가정 · NIST와 KpqC 병행',
    type: 'assumption',
  },
  'emergency-policy': {
    claim: 'ML-DSA-65에서 SLH-DSA로 전환하는 훈련입니다. 구 서명은 시점이 입증된 기록에만 한시적으로 허용합니다.',
    sourceLabel: '가정 시나리오 · 서명 프로필 교체 훈련',
    type: 'assumption',
  },
} satisfies Record<string, Omit<Evidence, 'id'>>;

export type EvidenceId = keyof typeof sources;

const evidence: Evidence[] = Object.entries(sources).map(([id, source]) => ({ id, ...source }));

export function getEvidence(id: string): Evidence | undefined {
  const source = evidence.find(item => item.id === id);
  return source && { ...source };
}

export function getAllEvidence(): Evidence[] {
  return evidence.map(source => ({ ...source }));
}
