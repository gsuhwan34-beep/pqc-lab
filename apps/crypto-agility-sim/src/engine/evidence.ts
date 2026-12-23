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
    claim: 'JWS는 패딩 없는 Base64url을 사용합니다. 각 부분의 길이는 원본 바이트 수에 4/3을 곱해 올림하고, 세 부분을 점 두 개로 연결합니다.',
    sourceLabel: 'RFC 7515 §§2, 3.1 · JWS Compact Serialization',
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
    sourceUrl: 'https://csrc.nist.gov/pubs/fips/203/final',
    type: 'standard',
  },
  'fips-204': {
    claim: 'ML-DSA-65 공개키는 1,952 B, 서명은 3,309 B입니다. 서명만 Base64url로 변환하면 4,412 B입니다.',
    sourceLabel: 'NIST FIPS 204 표 2 · ML-DSA',
    sourceUrl: 'https://csrc.nist.gov/pubs/fips/204/final',
    type: 'standard',
  },
  'rfc-9964': {
    claim: 'JWS에서 ML-DSA-65 서명을 Base64url로 인코딩하면 3,309 B에서 4,412 B로 늘어납니다.',
    sourceLabel: 'RFC 9964 §5 표 1 · JOSE와 ML-DSA',
    sourceUrl: 'https://www.rfc-editor.org/rfc/rfc9964.html#section-5',
    type: 'standard',
  },
  'rfc-8446': {
    claim: 'ClientHello의 key_share에 들어가는 X25519 키 교환 값은 32 B입니다.',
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
    sourceUrl: 'https://csrc.nist.gov/pubs/ir/8545/final',
    type: 'measured',
  },
  'fips-205': {
    claim: 'SLH-DSA-SHA2-192s의 서명은 16,224 B입니다.',
    sourceLabel: 'NIST FIPS 205 표 2 · SLH-DSA',
    sourceUrl: 'https://csrc.nist.gov/pubs/fips/205/final',
    type: 'standard',
  },
  'size-model': {
    claim: '기존 한도에 새 값을 대입합니다. 서명 토큰은 인코딩된 헤더·페이로드 260 B와 구분점 2 B를 가정합니다. 쿠키 이름·속성, HTTP 필드명·접두어는 제외합니다.',
    sourceLabel: '크기 가정 · JWT와 전송 필드',
    type: 'assumption',
  },
  'deployment-model': {
    claim: '예시는 쿠키 4,096 B와 헤더 8,192 B를 적용합니다. 직접 교체 시 256자 컬럼을 8,192자로 늘리고 쿠키를 참조로 바꿉니다. 분리 구조는 처음부터 65,535 B BLOB과 32 B 세션 ID를 씁니다.',
    sourceLabel: '운영 가정 · 저장소와 세션 설계',
    type: 'assumption',
  },
  'handshake-model': {
    claim: '키 교환 값 외에 IP·TCP·TLS 헤더와 나머지 ClientHello 필드로 344 B를 가정합니다. 하이브리드 키를 한 패킷에 담으면 예시 크기는 1,560 B입니다.',
    sourceLabel: '전송 가정 · TLS 확장과 경로 MTU',
    type: 'assumption',
  },
  'rollout-model': {
    claim: '최신 HSM은 펌웨어 지원 사례가 있으나 구형은 물리 장비 교체가 필요할 수 있고, 클라우드 KMS는 사업자 지원을 확인해야 합니다. 기존 키는 변환 불가해 새 키쌍 생성·공개키 배포가 필요하며, 국산 암호는 제조사·KMS 지원 범위와 KCMVP 검증 일정(2026년 9월 후보군·일정 공지)을 별도 확인합니다.',
    sourceLabel: '배포 가정 · HSM·KMS 장비 및 구형 단말 지원 범위',
    type: 'assumption',
  },
  'dual-policy': {
    claim: 'KpqC 선정 이후 서명 프로필을 병행하는 운영 예시입니다. 법적 의무를 전제하지 않으며 크기는 NIST 경로만 계산합니다.',
    sourceLabel: '운영 가정 · NIST와 KpqC 병행',
    type: 'assumption',
  },
  'emergency-policy': {
    claim: 'ML-DSA-65 특정 구현에 한정된 결함을 가정해 SLH-DSA-SHA2-192s로 전환하는 가상 훈련입니다. 격자 기반 암호 전반의 문제라면 HAETAE와 TLS의 ML-KEM도 재평가해야 하며, SLH-DSA는 속도 우선 변형(192f, 35,664 B) 대비 서명 지연이 커 실제 HSM·서버 성능 검증이 선행되어야 합니다.',
    sourceLabel: '가정 시나리오 · 서명 프로필 교체 훈련 (구현 결함·성능 조건)',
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
