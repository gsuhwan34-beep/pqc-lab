import type {
  Arch, NodeId, Phase, SizeCheck, SizeCheckResult, SizeLimitKey, SizeLimitOverrides,
} from '../types/simulator';

// JWS uses unpadded Base64url. Every output character is one ASCII byte.
function base64url(rawBytes: number): number {
  return Math.ceil(rawBytes * 4 / 3);
}

const SIGNATURES = {
  es256: { algorithm: 'ECDSA P-256', rawBytes: 64 },
  mlDsa: { algorithm: 'ML-DSA-65', rawBytes: 3_309 },
  slhDsa: { algorithm: 'SLH-DSA-SHA2-192s', rawBytes: 16_224 },
} as const;

export function signatureFor(phase: Phase) {
  if (phase === 0) return SIGNATURES.es256;
  return phase === 3 ? SIGNATURES.slhDsa : SIGNATURES.mlDsa;
}

export function tlsGroupFor(phase: Phase) {
  return phase === 0 ? 'X25519' : 'X25519MLKEM768';
}

const CLAIMS_AND_HEADER = 260;
const JWS_SEPARATORS = 2;
const SESSION_ID = 32;
const X25519_SHARE = 32;
const ML_KEM_768_KEY = 1_184;
const CLIENT_HELLO_OVERHEAD = 344;

type Boundary = Pick<SizeCheck,
  'limitKey' | 'field' | 'algorithm' | 'rawBytes' | 'encodedBytes' | 'overheadBytes'
  | 'limitBytes' | 'limitSource' | 'minLimit' | 'maxLimit' | 'note'
>;

export function classifySize(totalBytes: number, limitBytes: number): SizeCheckResult {
  if (totalBytes > limitBytes) return 'exceeded';
  return totalBytes * 100 > limitBytes * 85 ? 'near' : 'ok';
}

function evaluate(boundary: Boundary, overrides: SizeLimitOverrides, phase: Phase, arch: Arch): SizeCheck {
  const { encodedBytes, overheadBytes, limitKey } = boundary;
  const totalBytes = encodedBytes + overheadBytes;
  const override = overrides[limitKey];
  // Slider ranges are presentation hints. Exact byte budgets, including zero,
  // can also come from callers without a slider.
  const custom = override !== undefined && Number.isSafeInteger(override) && override >= 0;
  const limitBytes = custom ? override : boundary.limitBytes;
  const result = classifySize(totalBytes, limitBytes);
  const verdict = result === 'exceeded' ? '한도 초과' : result === 'near' ? '한도의 85% 초과' : '한도 이내';
  const signatureOnly = limitKey === 'httpCookieLimit' && overheadBytes > 0 && encodedBytes > limitBytes;

  return {
    ...boundary,
    id: `${arch}-p${phase}-${limitKey}`,
    totalBytes,
    limitBytes,
    limitSource: custom && override !== boundary.limitBytes ? '사용자 지정 한도' : boundary.limitSource,
    configurable: true,
    result,
    note: signatureOnly
      ? `Base64url 서명만 ${encodedBytes.toLocaleString('ko-KR')} B로 한도를 넘습니다. ${boundary.note}`
      : `${verdict} · ${boundary.note}`,
  };
}

function tokenBoundary(
  phase: Phase,
  limitKey: 'httpCookieLimit' | 'httpHeaderLimit',
  useReference: boolean,
): Boundary {
  const cookie = limitKey === 'httpCookieLimit';
  const signature = signatureFor(phase);
  const rawBytes = useReference ? SESSION_ID : signature.rawBytes;
  const unit = cookie ? '인증 쿠키' : 'HTTP 인증 헤더';
  return {
    limitKey,
    field: useReference ? `${unit} (세션 ID)` : `${unit} (JWT 전체)`,
    algorithm: useReference ? '참조 토큰 (opaque ID)' : signature.algorithm,
    rawBytes,
    encodedBytes: base64url(rawBytes),
    overheadBytes: useReference ? 0 : CLAIMS_AND_HEADER + JWS_SEPARATORS,
    limitBytes: cookie ? 4_096 : 8_192,
    limitSource: cookie
      ? 'RFC 6265 §6.1 최소 지원 권고값을 예시 상한으로 적용'
      : '리버스 프록시의 헤더 예산 가정',
    minLimit: 256,
    maxLimit: cookie ? 8_192 : 32_768,
    note: useReference
      ? '서명은 서버에 보관하고 세션 ID만 전달합니다.'
      : cookie
        ? 'JWT 외에 쿠키 이름과 속성에도 공간이 필요합니다.'
        : 'JWT에 헤더·클레임 260 B와 구분점 2 B를 더했습니다. 다른 쿠키·필드는 별도입니다.',
  };
}

/**
 * One measurement per distinct boundary. The same cookie is issued by auth
 * and stored by the client. Counting it twice here would duplicate the slider.
 * From phase 2 on only the NIST route has modelled byte lengths.
 */
export function evaluateCustomSizeChecks(
  overrides: SizeLimitOverrides, phase: Phase, arch: Arch,
): SizeCheck[] {
  const signature = signatureFor(phase);
  const agile = arch === 'agile';
  // Phase 1 tests the new payload *against the incoming deployment*.
  // Its direct-replacement fixes (a wider column and a session cookie) carry
  // forward. The internal bearer token is still inline in that architecture.
  const columnLimit = agile ? 65_535 : phase < 2 ? 256 : 8_192;
  const keyShare = X25519_SHARE + (phase === 0 ? 0 : ML_KEM_768_KEY);
  const boundaries: Boundary[] = [
    {
      limitKey: 'dbSignatureColumn',
      field: agile ? '서명 원문 (BLOB)' : `서명 텍스트 (기존 VARCHAR(${columnLimit}))`,
      algorithm: signature.algorithm,
      rawBytes: signature.rawBytes,
      encodedBytes: agile ? signature.rawBytes : base64url(signature.rawBytes),
      overheadBytes: 0,
      limitBytes: columnLimit,
      limitSource: agile ? '예시 BLOB 컬럼의 바이트 한도' : '기존 VARCHAR 컬럼의 ASCII 문자 수',
      minLimit: 64,
      maxLimit: 65_535,
      note: agile ? 'alg_id는 별도 컬럼에 두고 서명을 바이너리로 저장합니다.'
        : 'Base64url 문자열은 한 글자마다 1 B를 사용합니다.',
    },
    tokenBoundary(phase, 'httpCookieLimit', agile || phase >= 2),
    tokenBoundary(phase, 'httpHeaderLimit', agile),
    {
      limitKey: 'networkMtu',
      field: 'TLS ClientHello (key_share 포함)',
      algorithm: tlsGroupFor(phase),
      rawBytes: keyShare,
      encodedBytes: keyShare,
      overheadBytes: CLIENT_HELLO_OVERHEAD,
      limitBytes: 1_500,
      limitSource: 'RFC 894 이더넷 MTU 예시 · TLS 레코드 크기와 비교',
      minLimit: 576,
      maxLimit: 9_000,
      note: '키 외 확장 등을 344 B로 가정합니다. MTU 초과 시 TCP 분할 수신을 점검합니다.',
    },
  ];
  return boundaries.map(boundary => evaluate(boundary, overrides, phase, arch));
}

const NODE_LIMITS: Record<NodeId, SizeLimitKey[]> = {
  client: ['httpCookieLimit'],
  gateway: ['networkMtu', 'httpHeaderLimit'],
  auth: ['httpCookieLimit'],
  api: ['httpHeaderLimit'],
  storage: ['dbSignatureColumn'],
  hsm: [],
};

export function checksForNode(node: NodeId, checks: SizeCheck[]): SizeCheck[] {
  return NODE_LIMITS[node].flatMap(key => checks.filter(check => check.limitKey === key));
}
