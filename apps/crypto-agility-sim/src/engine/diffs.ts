import type { Arch, CodeDiff, NodeId, NodeState } from '../types/simulator';

// Illustrative application adapters and deployment manifests. A revision normally
// compares with the previous phase, or the common baseline when building the
// abstraction. Supply an explicit "before" if the focal file changes.
type Revision = Pick<CodeDiff, 'filename' | 'language' | 'note' | 'after'> & { before?: string };
type History = Record<Arch, [Revision, Revision, Revision, Revision]>;

function file(filename: string, language: CodeDiff['language']) {
  return (note: string, after: string, before?: string): Revision =>
    ({ filename, language, note, after, before });
}

const verifyReceipt = file('mobile/verifyReceipt.ts', 'typescript');
const clientBuild = file('mobile/crypto-sdk.yaml', 'yaml');
const client: History = {
  simple: [
    verifyReceipt('기준 버전입니다. 서명 검증기와 세션 형식이 앱 코드에 고정돼 있습니다.',
`const session = await readJwtSession();
const key = trustedKeys.es256(session.issuer);
return es256.verify(receipt, key);`),
    verifyReceipt('쿠키에는 세션 ID만 남깁니다. 단말의 영수증 검증기와 TLS SDK도 함께 갱신합니다.',
`const session = await fetchSession();
const key = trustedKeys.mlDsa65(session.issuer);
return mlDsa65.verify(receipt, key);`),
    verifyReceipt('계약 정보를 기준으로 검증기를 선택합니다. 요청에서 임의로 지정한 알고리즘은 허용하지 않습니다.',
`const { region, profile, issuer } = await fetchSession();
if (region === 'KR') {
  const verifier = krVerifiers.require(profile);
  return verifier.verify(receipt, trustedKeys.for(issuer, profile));
}
return mlDsa65.verify(receipt, trustedKeys.mlDsa65(issuer));`),
    verifyReceipt('국내 계약 분기는 유지하고 다른 영수증의 검증기와 신뢰 키를 교체합니다.',
`const { region, profile, issuer } = await fetchSession();
if (region === 'KR') {
  const verifier = krVerifiers.require(profile);
  return verifier.verify(receipt, trustedKeys.for(issuer, profile));
}
return slhDsa192s.verify(receipt, trustedKeys.slhDsa192s(issuer));`),
  ],
  agile: [
    verifyReceipt('초기에 참조 세션과 SDK 인터페이스를 도입합니다. 검증 대상은 신뢰한 발급자 정책과 연결합니다.',
`const session = await fetchSession();
return sdk.verify(receipt, {
  issuer: session.issuer,
  purpose: 'payment-receipt',
});`),
    clientBuild('앱의 검증 호출은 그대로 유지합니다. 구형 단말에는 새 모듈이 포함된 앱을 배포합니다.',
`tls_group: X25519MLKEM768
receipt_verifiers: [ML-DSA-65]
policy_source: signed-manifest`,
`tls_group: X25519
receipt_verifiers: [ES256]
policy_source: signed-manifest`),
    clientBuild('SDK가 서명된 계약 정책과 alg_id를 대조합니다. 새 검증 모듈을 포함한 단말 업데이트가 필요합니다.',
`tls_group: X25519MLKEM768
receipt_verifiers: [ML-DSA-65, HAETAE, AIMer]
policy_source: signed-manifest`),
    clientBuild('구형 앱에는 대체 검증기를 배포합니다. 기존 영수증의 예외 처리는 서버의 기록 검증 경로에만 둡니다.',
`tls_group: X25519MLKEM768
receipt_verifiers: [SLH-DSA-SHA2-192s, HAETAE, AIMer]
policy_source: signed-manifest
require_current_policy: true`),
  ],
};

const payment = file('payments/authorize.ts', 'typescript');
const stablePayment = `const envelope = await sessions.requireEnvelope(ref);
await cryptoService.verify(envelope, {
  purpose: 'session',
  customer: trustedCustomer.id,
});
return cryptoService.protectDataKey(dataKey, trustedCustomer.id);`;
const api: History = {
  simple: [
    payment('기준 버전에서 결제 서비스는 토큰 검증과 키 보호 방식을 직접 지정합니다.',
`await es256.verify(jwt, keys.login);
return rsaOaep.wrap(dataKey, keys.rsa2048);`),
    payment('모듈이 ML-KEM으로 공유 비밀을 설정하고 파생 키로 데이터를 보호합니다. KEM 자체가 데이터 암호화 연산을 하지는 않습니다.',
`await mlDsa65.verify(jwt, keys.loginPq);
return keyProtection.seal(dataKey, {
  kem: 'ML-KEM-768',
  recipient: keys.paymentsPq,
});`),
    payment('계약 프로필로 승인한 키·알고리즘만 허용하고 국내 키 캡슐화 모듈을 별도로 선택합니다.',
`const { region, profile } = await contracts.require(customer);
if (region === 'KR') {
  const suite = krSuites.require(profile);
  await suite.verify(jwt, trustedKeys.for(customer, profile));
  return suite.protectDataKey(dataKey);
}
await mlDsa65.verify(jwt, keys.loginPq);
return keyProtection.seal(dataKey, nistKemPolicy);`),
    payment('신규 거래와 보관 문서의 검증 경로를 분리합니다. 구 알고리즘은 실시간 결제 승인에 사용하지 않습니다.',
`const { region, profile } = await contracts.require(customer);
const signed = await sessions.requireEnvelope(ref);
const suite = region === 'KR'
  ? krSuites.require(profile)
  : slhDsaWithMlKem;
await suite.verify(signed, trustedKeys.for(customer, suite.id));
return suite.protectDataKey(dataKey);

async function verifyArchived(record: ArchivedReceipt) {
  await audit.requireTrustedTimeBefore(record, cutover);
  await policy.requireOpenArchiveWindow();
  return mlDsa65.verify(record, keys.archived);
}`),
  ],
  agile: [
    payment('검증과 키 보호를 공통 계층에 위임하고 이 호출의 공급자 의존 관계를 CBOM에 등록합니다.', stablePayment),
    payment('검증과 키 보호에 쓰는 공급자는 정책에서 바뀝니다. 업무 코드와 호출 형식은 유지합니다.', stablePayment),
    payment('계약과 alg_id의 일치 여부를 공통 계층에서 확인합니다. 결제 코드에 지역별 분기가 생기지 않습니다.', stablePayment),
    payment('신규 승인 경로는 동일합니다. 과거 기록의 기한부 검증은 별도 권한을 가진 보관 서비스에만 허용합니다.', stablePayment),
  ],
};

const schema = file('storage/documents.sql', 'sql');
const textColumn = `CREATE TABLE documents (
  id BIGINT PRIMARY KEY,
  key_id VARCHAR(128) NOT NULL,
  signature VARCHAR(256) CHARACTER SET ascii NOT NULL
);`;
const extendedColumn = textColumn.replace('VARCHAR(256)', 'VARCHAR(8192)');
const domesticTable = `CREATE TABLE kr_signatures (
  document_id BIGINT PRIMARY KEY,
  alg_id VARCHAR(64) NOT NULL,
  key_id VARCHAR(128) NOT NULL,
  signature BLOB NOT NULL,
  FOREIGN KEY (document_id) REFERENCES documents(id)
);`;
const dualSchema = `${extendedColumn.replace('ascii NOT NULL', 'ascii NULL')}

${domesticTable}`;
const binarySchema = `CREATE TABLE documents (
  id BIGINT PRIMARY KEY,
  alg_id VARCHAR(64) NOT NULL,
  key_id VARCHAR(128) NOT NULL,
  signature BLOB NOT NULL,
  INDEX by_algorithm_key (alg_id, key_id)
);`;
const storage: History = {
  simple: [
    schema('기준 스키마입니다. ES256의 86자 Base64url 서명은 기존 컬럼에 들어갑니다.', textColumn),
    schema('새 서명을 기존 256자 컬럼에 대입한 결과를 크기 탭에서 확인합니다. 전환 후에는 8,192자 컬럼을 사용합니다.', extendedColumn),
    schema('국내 문서는 별도 테이블을 사용합니다. 응용 계층은 계약에 맞는 한쪽 저장 경로에만 쓰도록 바뀝니다.', dualSchema),
    schema('대체 서명의 Base64url 값이 8,192자를 넘습니다. 기본 경로를 TEXT로 이관하고 버전 식별자를 붙입니다.',
      dualSchema.replace('signature VARCHAR(8192)', 'alg_id VARCHAR(64) NOT NULL,\n  signature TEXT')),
  ],
  agile: [
    schema('초기 이관 시 원본을 보존하면서 디코딩한 서명을 대조합니다. alg_id와 키 ID는 별도로 색인합니다.', binarySchema),
    schema('원문 3,309 B를 BLOB에 저장하므로 Base64url 팽창과 컬럼 재확장을 피합니다.', binarySchema),
    schema('국내 프로필도 동일한 봉투에 저장합니다. 실제 공급자별 한도 검증은 별도로 수행합니다.', binarySchema),
    schema('SLH-DSA-SHA2-192s의 16,224 B 서명은 같은 BLOB에 들어갑니다. 기존 기록은 키와 alg_id로 구분합니다.', binarySchema),
  ],
};

const hardware = file('kms/signing-pool.yaml', 'yaml');
const cryptoModule = [
`firmware_features: [RSA-2048, ES256]
signing_slot: ec-primary
allowed_signers: [ES256]`,
`firmware_features: [ML-DSA-65]
signing_slot: ml-dsa-primary
allowed_signers: [ML-DSA-65]`,
`firmware_features: [ML-DSA-65, HAETAE, AIMer]
signing_slot: ml-dsa-primary
domestic_slots: [haetae-kr, aimer-kr]
allowed_signers: [ML-DSA-65, HAETAE, AIMer]`,
`firmware_features: [SLH-DSA-SHA2-192s, HAETAE, AIMer]
signing_slot: slh-backup
domestic_slots: [haetae-kr, aimer-kr]
allowed_signers: [SLH-DSA-SHA2-192s, HAETAE, AIMer]
disable_signing: [ml-dsa-primary]`,
];

const deviceNotes = [
  '현재 장비의 키 슬롯과 연산 지원 범위입니다. 실제 공급사 명령은 장비마다 다릅니다.',
  '두 구조 모두 장비별 펌웨어 검증과 신규 키 생성이 필요합니다. 키 원문은 HSM 밖으로 내보내지 않습니다.',
  '두 구조 모두 공급사의 국내 모듈을 검증하고 키 슬롯과 접근 권한을 분리합니다.',
  '대체 모듈을 검증하고 기존 키의 서명 권한을 회수합니다. 외부 장비 배포는 정책 변경만으로 완료되지 않습니다.',
];

function deviceRevision(phase: NodeState['phase'], managed: boolean) {
  const alias = managed ? '\ninterface: kms-adapter\nservice_alias: payment-signing' : '';
  const note = managed && phase === 0
    ? '키 슬롯을 KMS 별칭 뒤에 두는 초기 작업입니다. 이후에도 장비 자체의 연산 지원은 필요합니다.'
    : deviceNotes[phase];
  return hardware(note, cryptoModule[phase] + alias);
}

const hsm: History = {
  simple: [deviceRevision(0, false), deviceRevision(1, false), deviceRevision(2, false), deviceRevision(3, false)],
  agile: [deviceRevision(0, true), deviceRevision(1, true), deviceRevision(2, true), deviceRevision(3, true)],
};

const edge = file('gateway/edge.conf', 'nginx');
const route = file('gateway/route.ts', 'typescript');
const tlsPolicy = file('crypto/tls.conf', 'nginx');
const managedTls = `ssl_protocols TLSv1.3;
ssl_conf_command Groups X25519MLKEM768;
large_client_header_buffers 4 8k;`;
const gateway: History = {
  simple: [
    edge('현재 TLS 그룹과 요청 헤더 버퍼를 보여 줍니다. 이 단계에서는 변경이 없습니다.',
`ssl_protocols TLSv1.3;
ssl_conf_command Groups X25519;
large_client_header_buffers 4 8k;
auth_request /internal/session;
auth_request_set $token $upstream_http_authorization;
proxy_set_header Authorization $token;`),
    edge('하이브리드 그룹을 지원하는 TLS 라이브러리가 필요합니다. HTTP 버퍼와 TCP 분할 수신은 별도로 점검합니다.',
`ssl_protocols TLSv1.3;
ssl_conf_command Groups X25519MLKEM768;
large_client_header_buffers 4 8k;
auth_request /internal/session;
auth_request_set $token $upstream_http_authorization;
proxy_set_header Authorization $token;`),
    route('국내 검증 경로를 선택하는 게이트웨이 코드를 추가합니다. KpqC를 TLS 그룹으로 지정하지 않습니다.',
`const session = await sessions.require(req);
const { region } = session.customer;
if (region === 'KR') {
  return krApi.forward(req, session.bearer);
}
return globalApi.forward(req, session.bearer);`,
`const session = await sessions.require(req);
return globalApi.forward(req, session.bearer);`),
    route('대체 서명이 포함된 토큰은 8 KiB를 넘습니다. 내부 인증 헤더는 검증한 세션 참조로 다시 만듭니다.',
`const session = await sessions.require(req);
const { region } = session.customer;
const api = region === 'KR' ? krApi : globalApi;
const clean = stripInboundAuth(req);
return api.forward(clean, {
  'X-Session-Ref': session.id,
});`),
  ],
  agile: [
    edge('TLS 설정을 공통 파일로 옮기고 인증 서브요청으로 확인한 세션 ID만 내부에 전달합니다.',
`include crypto/tls.conf;
auth_request /internal/session;
auth_request_set $sid $upstream_http_x_session_ref;
proxy_set_header X-Session-Ref $sid;
proxy_set_header Authorization "";`),
    tlsPolicy('공통 TLS 정책을 변경합니다. 경로 MTU와 분할된 ClientHello를 처리하는 중간 장비는 별도로 확인합니다.',
      managedTls,
`ssl_protocols TLSv1.3;
ssl_conf_command Groups X25519;
large_client_header_buffers 4 8k;`),
    tlsPolicy('계약별 알고리즘은 중앙 계층이 선택합니다. 게이트웨이의 TLS 그룹과 참조 전달 방식은 유지합니다.', managedTls),
    tlsPolicy('교체 대상은 전자서명입니다. 기존 TLS 그룹과 세션 ID를 유지하며 네트워크 점검 기준도 같습니다.', managedTls),
  ],
};

const issuer = file('auth/issue.ts', 'typescript');
const signingPolicy = file('crypto/policy.yaml', 'yaml');
const auth: History = {
  simple: [
    issuer('기준 버전은 ES256으로 서명한 JWT 전체를 보안 쿠키로 발급합니다.',
`const jwt = await es256.sign(claims, keys.login);
response.cookie('access', jwt, secureCookieOptions);
return jwt;`),
    issuer('서명만 4,412 B입니다. 브라우저에는 짧은 세션 ID를 주고 내부 API에는 JWT를 유지합니다.',
`const jwt = await mlDsa65.sign(claims, keys.loginPq);
const session = await sessions.create({ bearer: jwt, expiresAt });
response.cookie('sid', session.id, secureCookieOptions);
return jwt;`),
    issuer('신뢰한 고객 설정으로 발급 프로필을 정합니다. 알고리즘 ID와 키 ID를 서명 대상에 포함합니다.',
`const { region, profile } = await contracts.require(customer);
const signer = region === 'KR'
  ? krSigners.require(profile)
  : mlDsa65;
const jwt = await signer.sign({ ...claims, alg_id: signer.id }, {
  protected: { alg: signer.joseName, kid: signer.keyId },
});
const session = await sessions.create({ bearer: jwt, expiresAt });
response.cookie('sid', session.id, secureCookieOptions);
return jwt;`),
    issuer('기본 서명기를 대체하고 내부 호출에도 세션 참조를 반환합니다. 국내 발급 경로는 유지합니다.',
`const { region, profile } = await contracts.require(customer);
const signer = region === 'KR'
  ? krSigners.require(profile)
  : slhDsa192s;
const envelope = await signer.sign({ ...claims, alg_id: signer.id }, {
  protected: { alg: signer.joseName, kid: signer.keyId },
});
const session = await sessions.create({ envelope, expiresAt });
response.cookie('sid', session.id, secureCookieOptions);
return session.id;`),
  ],
  agile: [
    issuer('발급 코드를 공통 인터페이스로 옮깁니다. alg_id와 키 버전이 포함된 서명 봉투는 서버에만 보관합니다.',
`const envelope = await cryptoService.sign(claims, {
  purpose: 'session',
  customer: trustedCustomer.id,
});
const session = await sessions.create({ envelope, expiresAt });
response.cookie('sid', session.id, secureCookieOptions);
return session.id;`),
    signingPolicy('공급자와 키를 먼저 준비한 뒤 중앙 정책을 갱신합니다. 서비스의 서명 호출은 그대로 둡니다.',
`providers: [nist-pqc]
default:
  sign: ML-DSA-65
  kem: ML-KEM-768
verify_by: [issuer, alg_id, kid]
verify_allow: [ML-DSA-65]`,
`providers: [classical]
default:
  sign: ES256
  wrap: RSA-2048
verify_by: [issuer, alg_id, kid]
verify_allow: [ES256]`),
    signingPolicy('국내 프로필은 검증한 계약에 연결합니다. 허용 목록과 발급자별 키를 모두 확인한 후 검증합니다.',
`providers: [nist-pqc, kpqc]
default: { sign: ML-DSA-65, kem: ML-KEM-768 }
contracts:
  KR-finance: { sign: HAETAE, kem: SMAUG-T }
  KR-public: { sign: AIMer, kem: NTRU+ }
verify_by: [issuer, alg_id, kid]
verify_allow: [ML-DSA-65, HAETAE, AIMer]`),
    signingPolicy('가정 시나리오입니다. 구 알고리즘으로 신규 승인을 할 수 없으며 독립 시각 증명이 있는 기록만 기한 안에 검증합니다.',
`providers: [nist-pqc, kpqc, slh-backup]
default: { sign: SLH-DSA-SHA2-192s, kem: ML-KEM-768 }
contracts:
  KR-finance: { sign: HAETAE, kem: SMAUG-T }
  KR-public: { sign: AIMer, kem: NTRU+ }
verify_by: [issuer, alg_id, kid]
verify_allow: [SLH-DSA-SHA2-192s, HAETAE, AIMer]
archive_only:
  alg_id: ML-DSA-65
  require_trusted_timestamp_before: cutover
  verify_until: approved_window_end`),
  ],
};

const history: Record<NodeId, History> = { client, gateway, auth, api, storage, hsm };

export function makeDiff(id: string, { nodeId, phase, arch }: NodeState): CodeDiff {
  const revisions = history[nodeId];
  const { filename, language, note, before, after } = revisions[arch][phase];
  const prior = phase === 0 ? revisions.simple[0] : revisions[arch][phase - 1];
  return { id, nodeId, phase, arch, filename, language, note, before: before ?? prior.after, after };
}
