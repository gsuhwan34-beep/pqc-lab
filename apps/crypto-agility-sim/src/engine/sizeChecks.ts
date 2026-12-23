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

// Scenario budgets, independent of the standardised key/signature lengths.
// The two header/payload segments are already encoded before adding the dots.
const ENCODED_HEADER_AND_PAYLOAD = 260;
const JWS_SEPARATORS = 2;
const SESSION_ID = 32;
const X25519_SHARE = 32;
const ML_KEM_768_KEY = 1_184;
// Project the IP datagram size *if* all of ClientHello were sent at once.
// This includes IP, TCP, TLS framing and all other ClientHello fields.
const NON_SHARE_BYTES = 344;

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
  const verdict = result === 'exceeded' ? '한도 초과' : result === 'near' ? '한도 근접' : '한도 이내';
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
    field: useReference ? `${unit} (세션 ID)` : `${unit} (서명 토큰 값)`,
    algorithm: useReference ? '참조 토큰 (opaque ID)' : signature.algorithm,
    rawBytes,
    encodedBytes: base64url(rawBytes),
    overheadBytes: useReference ? 0 : ENCODED_HEADER_AND_PAYLOAD + JWS_SEPARATORS,
    limitBytes: cookie ? 4_096 : 8_192,
    limitSource: cookie
      ? 'RFC 6265 §6.1 최소 지원 권고값을 예시 상한으로 적용'
      : '프록시에서 토큰 값에 할당한 예시 한도',
    minLimit: 1,
    maxLimit: cookie ? 8_192 : 32_768,
    note: useReference
      ? '서명은 서버에 보관하고 32 B 세션 ID를 Base64url로 인코딩한 43 B 값만 전달합니다.'
      : cookie
        ? '인코딩한 헤더·페이로드 260 B와 구분점 2 B를 포함합니다. 쿠키 이름·속성은 별도입니다.'
        : '인코딩한 헤더·페이로드 260 B와 구분점 2 B를 포함합니다. HTTP 필드명과 접두어는 별도입니다.',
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
  const keyShare = phase === 0 ? X25519_SHARE : ML_KEM_768_KEY + X25519_SHARE;
  const boundaries: Boundary[] = [
    {
      limitKey: 'dbSignatureColumn',
      field: agile ? '서명 원문 (BLOB)' : '서명 텍스트 (VARCHAR)',
      algorithm: signature.algorithm,
      rawBytes: signature.rawBytes,
      encodedBytes: agile ? signature.rawBytes : base64url(signature.rawBytes),
      overheadBytes: 0,
      limitBytes: columnLimit,
      limitSource: agile ? '예시 BLOB 컬럼의 바이트 한도' : `예시 VARCHAR(${columnLimit}) 컬럼의 ASCII 문자 수`,
      minLimit: 1,
      maxLimit: 65_535,
      note: agile ? 'alg_id는 별도 컬럼에 두고 서명을 바이너리로 저장합니다.'
        : 'Base64url 문자열은 한 글자마다 1 B를 사용합니다.',
    },
    tokenBoundary(phase, 'httpCookieLimit', agile || phase >= 2),
    tokenBoundary(phase, 'httpHeaderLimit', agile),
    {
      limitKey: 'networkMtu',
      field: 'TLS ClientHello 단일 패킷 예상 크기',
      algorithm: tlsGroupFor(phase),
      rawBytes: keyShare,
      encodedBytes: keyShare,
      overheadBytes: NON_SHARE_BYTES,
      limitBytes: 1_500,
      limitSource: 'RFC 894 이더넷 IP MTU 예시',
      minLimit: 576,
      maxLimit: 9_000,
      note: '클라이언트 키 교환 값 외에 IP·TCP·TLS 헤더와 나머지 필드로 344 B를 가정합니다. TCP 분할이 가능합니다.',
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
  return checks.filter(check => NODE_LIMITS[node].includes(check.limitKey));
}
