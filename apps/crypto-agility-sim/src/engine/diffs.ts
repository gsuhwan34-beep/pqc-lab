import type { Arch, CodeDiff, NodeId, NodeState, Phase } from '../types/simulator';
import { signatureFor, tlsGroupFor } from './sizeChecks';

// Each example shows one file. Crossing from application code to its central
// policy requires an explicit baseline in the new file, never a cross-file diff.
type Revision = Pick<CodeDiff, 'filename' | 'language' | 'note' | 'after'> & { before?: string };
type Timeline = [Revision, Revision, Revision, Revision];
type History = Record<Arch, Timeline>;

function file(filename: string, language: CodeDiff['language']) {
  return (note: string, after: string, before?: string): Revision =>
    ({ filename, language, note, after, before });
}

// Capability inventories describe what has to be supported. They are not
// firmware commands, assertions of vendor support or new TLS/JOSE identifiers.
function capabilities(node: 'client' | 'hsm', phase: Phase): Revision {
  const client = node === 'client';
  const signature = phase === 0 ? 'ES256' : signatureFor(phase).algorithm;
  const algorithms = [signature];
  if (!client && phase === 0) algorithms.push('RS256');
  if (phase >= 2) algorithms.push('HAETAE', 'AIMer');
  const yaml = client
    ? `tls_group: ${tlsGroupFor(phase)}
required_verifiers: [${algorithms.join(', ')}]`
    : `required_signers: [${algorithms.join(', ')}]
key_storage: HSM`;
  const note = client
    ? '단말에 필요한 기능 목록입니다. 외부 검증기가 새 서명을 지원하지 않으면 두 구조 모두 단말 업데이트가 필요합니다.'
    : '장비에 필요한 서명 기능 목록입니다. 두 구조 모두 제조사의 펌웨어 지원과 키 호환성을 확인해야 합니다.';
  return file(`requirements/${node}.yaml`, 'yaml')(note, yaml);
}

function sharedHistory(node: 'client' | 'hsm'): History {
  const requirements: Timeline = [
    capabilities(node, 0), capabilities(node, 1), capabilities(node, 2), capabilities(node, 3),
  ];
  return { simple: requirements, agile: requirements };
}

const edge = file('gateway/edge.conf', 'nginx');
const tls = file('crypto/tls.conf', 'nginx');
const tlsConfig = (phase: Phase) => `ssl_protocols TLSv1.3;
ssl_conf_command Groups ${phase === 0 ? 'X25519' : 'X25519MLKEM768:X25519'};`;
const forwardBearer = `auth_request /session;
auth_request_set $token $upstream_http_authorization;
proxy_set_header Authorization $token;`;
const forwardReference = `auth_request /session;
auth_request_set $sid $upstream_http_x_session_ref;
proxy_set_header X-Session-Ref $sid;
proxy_set_header Authorization "";`;
const hybridEdge = `${tlsConfig(1)}
${forwardBearer}`;
const gateway: History = {
  simple: [
    edge('TLS 그룹을 로컬 설정에 지정하고 인증 서브요청에서 받은 토큰을 전달합니다.',
      `${tlsConfig(0)}
${forwardBearer}`),
    edge('하이브리드 그룹과 기존 X25519 폴백을 함께 둡니다. 구형 단말은 X25519로 접속되지만 양자내성 보호는 받지 못하며, 기본 proxy_buffer_size(4 KB) 환경에서는 큰 인증 응답 헤더 버퍼도 함께 점검해야 합니다.', hybridEdge),
    edge('응용 계층의 서명 프로필을 추가해도 TLS 그룹은 바뀌지 않습니다.', hybridEdge),
    edge('내부 헤더 한도 때문에 인증 서비스가 확인한 세션 참조를 전달합니다. 이를 읽는 API도 함께 전환합니다.',
      `${tlsConfig(3)}
${forwardReference}`),
  ],
  agile: [
    edge('TLS 설정을 공통 파일로 옮기고 인증 서비스와 API 사이에 세션 참조를 사용합니다.',
      `include crypto/tls.conf;
${forwardReference}`),
    tls('공통 TLS 설정에 하이브리드 그룹과 X25519 폴백을 함께 지정합니다. 구형 단말은 기존 방식으로 접속되지만 양자내성 보호는 받지 못하며, TCP 분할 수신과 단말 지원은 별도 확인 대상입니다.',
      tlsConfig(1), tlsConfig(0)),
    tls('새 서명은 중앙 암호 계층에서 선택하므로 TLS 설정은 유지합니다.', tlsConfig(2)),
    tls('서명이 커져도 내부 헤더에는 세션 참조만 담깁니다. TLS 그룹도 그대로입니다.', tlsConfig(3)),
  ],
};

const issue = file('auth/issue.ts', 'typescript');
const policy = file('crypto/policy.yaml', 'yaml');
const writeSession = `const session = await sessions.create({ signed, expiresAt });
setHttpOnlyCookie('sid', session.id);`;

function issueWithProfiles(primary: string) {
  return `const profile = trustedIssuer.profile;
const signers = {
  nist: ${primary},
  haetae: haetaeSigner,
  aimer: aimerSigner,
};
const signed = await signers[profile].sign(claims);
${writeSession}`;
}

// Example application policy. Profiles and providers are internal names.
function signingPolicy(phase: Phase) {
  const algorithm = phase === 0 ? 'ES256' : signatureFor(phase).algorithm;
  const provider = phase === 0 ? 'classical' : phase === 3 ? 'slh-dsa' : 'ml-dsa';
  const alternativeProfiles = phase >= 2
    ? `
  haetae: { provider: kpqc, algorithm: HAETAE }
  aimer: { provider: kpqc, algorithm: AIMer }` : '';
  return `profiles:
  nist: { provider: ${provider}, algorithm: ${algorithm} }${alternativeProfiles}
verify:${phase === 0 ? '\n  verify_only: [RS256]' : ''}
  bind_to: [issuer, profile, alg_id, key_id]
  reject_unknown: true`;
}

const auth: History = {
  simple: [
    issue('발급 서비스가 서명 알고리즘과 쿠키 형식을 직접 지정합니다.',
`const key = keys.require('ES256');
const jwt = await signJws(claims, 'ES256', key);
setHttpOnlyCookie('access', jwt);`),
    issue('인코딩된 서명만 4,412 B입니다. 브라우저에는 세션 ID를 주고 내부 헤더에는 서명 토큰을 유지합니다.',
`const key = keys.require('ML-DSA-65');
const signed = await signJws(claims, 'ML-DSA-65', key);
${writeSession}`),
    issue('신뢰한 발급 프로필에 따라 서명기를 선택합니다. KpqC 이름은 예시 모듈의 식별자입니다.',
      issueWithProfiles('mlDsa65')),
    issue('ML-DSA-65 특정 구현 결함을 가정한 훈련입니다. 발급 코드에 고정된 서명기를 바꾸고 재배포하며, SLH-DSA의 실제 서명 지연과 기존 토큰 유예·폐기 정책도 함께 검증해야 합니다.',
      issueWithProfiles('slhDsa192s')),
  ],
  agile: [
    issue('공통 계층은 alg_id와 키 ID를 서명 대상에 포함합니다. 이후 업무 코드에서는 동일한 호출을 유지합니다.',
`const profile = trustedIssuer.profile;
const signed = await cryptoService.sign(claims, profile);
${writeSession}`),
    policy('미리 검증한 공급자와 해당 키를 중앙 정책에 연결합니다. 발급·검증 서비스는 기존 인터페이스를 유지합니다.',
      signingPolicy(1), signingPolicy(0)),
    policy('허용된 발급자와 키에 연결할 서명 프로필을 추가합니다. 알고리즘 선택은 중앙에서 관리합니다.',
      signingPolicy(2)),
    policy('CBOM에서 의존성을 확인하고 중앙 정책의 기본 서명 프로필을 교체합니다. 새 키와 공급자 지원, SLH-DSA 서명 지연 성능 및 기존 토큰 처리 정책 검증은 양쪽 모두 필요합니다.',
      signingPolicy(3)),
  ],
};

const verify = file('api/verify.ts', 'typescript');
const commonVerify = `const profile = trustedIssuer.profile;
const { signed: envelope } = await sessions.require(sessionRef);
return cryptoService.verify(envelope, profile);`;

function verifyWithProfiles(primary: string, reference: boolean) {
  const token = reference
    ? 'const { signed: token } = await sessions.require(sessionRef);'
    : 'const token = requireBearer(request);';
  return `${token}
const profile = trustedIssuer.profile;
const verifiers = {
  nist: ${primary},
  haetae: haetaeVerifier,
  aimer: aimerVerifier,
};
const key = trustedIssuer.requireKey(profile);
return verifiers[profile].verify(token, key);`;
}

const api: History = {
  simple: [
    verify('발급자별 신뢰 키는 한 알고리즘에만 연결합니다. 크기 비교에는 ES256 서명을 사용합니다.',
`const token = requireBearer(request);
return verifyJws(token, trustedIssuer, {
  algorithms: ['ES256', 'RS256'],
});`),
    verify('API에 고정된 검증 코드를 바꾸고 새 발급기와 연동 테스트를 거쳐 재배포합니다.',
`const token = requireBearer(request);
return verifyJws(token, trustedIssuer, {
  algorithms: ['ML-DSA-65'],
});`),
    verify('서명자가 제시한 값만으로 검증기를 고르지 않습니다. 신뢰한 발급자 설정에 맞는 검증기와 키를 사용합니다.',
      verifyWithProfiles('mlDsa65', false)),
    verify('새 서명이 포함된 토큰은 내부 헤더 한도를 넘습니다. 세션 참조를 조회하고 기본 검증기를 교체합니다.',
      verifyWithProfiles('slhDsa192s', true)),
  ],
  agile: [
    verify('공통 계층에 검증을 위임하고 이 서비스가 의존하는 암호 모듈과 키를 CBOM으로 추적합니다.', commonVerify),
    verify('공급자 교체는 중앙 정책에서 처리합니다. API의 검증 호출은 유지합니다.', commonVerify),
    verify('공통 계층이 신뢰한 프로필과 alg_id·키 ID를 대조합니다. API에 분기를 추가하지 않습니다.', commonVerify),
    verify('중앙 정책이 대체 검증기를 선택합니다. 세션 참조와 검증 인터페이스는 그대로입니다.', commonVerify),
  ],
};

const schema = file('storage/documents.sql', 'sql');
function textSchema(column: string) {
  return `CREATE TABLE documents (
  id BIGINT PRIMARY KEY,
  key_id VARCHAR(128) NOT NULL,
  signature ${column} CHARACTER SET ascii NOT NULL
);`;
}
const binarySchema = `CREATE TABLE documents (
  id BIGINT PRIMARY KEY,
  alg_id VARCHAR(64) NOT NULL,
  key_id VARCHAR(128) NOT NULL,
  signature BLOB NOT NULL
);`;
const storage: History = {
  simple: [
    schema('예시 MySQL 스키마입니다. ES256의 Base64url 서명은 86자입니다.', textSchema('VARCHAR(256)')),
    schema('크기 검사는 전환 전 256자 컬럼에 새 서명을 대입합니다. 이 예시에서는 8,192자로 확장합니다.', textSchema('VARCHAR(8192)')),
    schema('NIST 경로는 기존 컬럼을 유지합니다. KpqC에 대해서는 선택한 프로필별로 용량을 확인해야 합니다.', textSchema('VARCHAR(8192)')),
    schema('대체 서명의 Base64url 길이는 21,632자입니다. 예시 스키마의 8,192자 제한을 다시 변경합니다.', textSchema('TEXT')),
  ],
  agile: [
    schema('기존 서명을 디코딩해 가변 길이 BLOB으로 옮깁니다. alg_id와 키 ID도 저장하고 이관한 원문을 대조합니다.', binarySchema),
    schema('인코딩 전 ML-DSA-65 서명 3,309 B를 기존 BLOB에 저장합니다.', binarySchema),
    schema('알고리즘은 alg_id로 구분합니다. 실제 공급자가 생성한 서명 길이는 별도 확인 대상입니다.', binarySchema),
    schema('예시 BLOB에 16,224 B 서명 원문이 들어가므로 스키마를 유지합니다.', binarySchema),
  ],
};

const history: Record<NodeId, History> = {
  client: sharedHistory('client'), gateway, auth, api, storage, hsm: sharedHistory('hsm'),
};

export function makeDiff(id: string, { nodeId, phase, arch }: NodeState): CodeDiff {
  const revisions = history[nodeId];
  const { filename, language, note, before, after } = revisions[arch][phase];
  const prior = phase === 0 ? revisions.simple[0] : revisions[arch][phase - 1];
  return { id, nodeId, phase, arch, filename, language, note, before: before ?? prior.after, after };
}
