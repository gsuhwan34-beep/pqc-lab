import { API_CERTIFICATE } from './sample-certificate'
import type { CbomSample, CodeSample } from './types'

/** Local examples only. Scanner input snippets are illustrative and are never executed. */
export const CODE_SAMPLES: readonly CodeSample[] = [
  {
    id: 'finance-spring',
    title: '금융 이체 서비스',
    description: 'Java·Spring의 전자서명과 전자정부프레임워크 설정, 국내 네이티브 모듈을 함께 확인합니다.',
    files: [
      {
        path: 'src/main/java/payments/TransferSigner.java',
        content: `@Service
public class TransferSigner {
    static { System.loadLibrary("MagicCrypto"); }

    public void configure() throws GeneralSecurityException {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        Signature transfer = Signature.getInstance("SHA256withRSA");
        Signature archive = Signature.getInstance("KCDSA");
        Cipher ledger = Cipher.getInstance("ARIA/CBC/PKCS5Padding");
        Cipher settlement = Cipher.getInstance("SEED/CBC/PKCS5Padding");
        INISAFE.initialize();
        // Cipher.getInstance("RSA") was an old example.
    }
}`,
      },
      {
        path: 'src/main/resources/spring/context-crypto.xml',
        content: `<beans xmlns:egov-crypto="http://maven.egovframe.go.kr/schema/egov-crypto">
  <egov-crypto:config id="egovCryptoConfig"
      algorithm="SHA-1"
      cryptoPropertyLocation="classpath:/config/globals.properties"/>
  <!-- <egov-crypto:config algorithm="MD5"/> -->
</beans>`,
      },
      {
        path: 'src/main/resources/templates/transfer.html',
        content: `<button aria-label="이체 확인">확인</button>
<script>
  const seed = 42;
  const rsa_docs = "/guide";
</script>`,
      },
      { path: 'src/test/java/payments/SignerTest.java', content: 'MessageDigest.getInstance("MD5");' },
      { path: 'docs/transition.md', content: 'Example: Cipher.getInstance("DES")' },
    ],
  },
  {
    id: 'tls-node',
    title: '외부 API와 인증서',
    description: 'Nginx의 TLS 설정과 Node.js 호출을 대조하고, X.509 공개키와 발급자 서명을 구분합니다.',
    files: [
      {
        path: 'nginx/conf.d/api.conf',
        content: `server {
    listen 443 ssl;
    server_name api.example.test;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ecdh_curve X25519:prime256v1:secp384r1;
    ssl_certificate /etc/nginx/certs/api.pem;
    location / { proxy_pass http://api; }
}`,
      },
      {
        path: 'api/session.ts',
        content: `import { createHash, createCipheriv, generateKeyPairSync } from 'node:crypto'
export const signingKeys = generateKeyPairSync('rsa', { modulusLength: 3072 })
export const oldSessionId = (data) => createHash('md5').update(data).digest('hex')
export const encrypt = (key, iv) => createCipheriv('aes-128-gcm', key, iv)`,
      },
      { path: 'nginx/certs/api.pem', content: API_CERTIFICATE },
    ],
  },
  {
    id: 'python-transition',
    title: 'Python 암호 서비스 전환',
    description: '기존 공개키·해시 호출과 NIST 및 KpqC 전환 후보를 비교합니다.',
    files: [
      {
        path: 'service/legacy.py',
        content: `import hashlib
from cryptography.hazmat.primitives.asymmetric import rsa, ec

def signing_keys():
    current = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    mobile = ec.generate_private_key(ec.SECP256R1())
    return current, mobile

def old_digest(message):
    return hashlib.sha1(message).digest()`,
      },
      {
        path: 'service/providers.py',
        content: `import oqs
from . import kpqc

signer = oqs.Signature("ML-DSA-65")
archive = oqs.Signature("SLH-DSA-SHA2-192s")
transport = oqs.KeyEncapsulation("ML-KEM-768")

# Alternative providers behind the service adapter.
signers = [kpqc.Signature("HAETAE"), kpqc.Signature("AIMer")]
kems = [kpqc.KeyEncapsulation("SMAUG-T"), kpqc.KeyEncapsulation("NTRU+")]`,
      },
    ],
  },
]

/** Independently authored exchange fixtures, not serialized Mode A results. */
export const CBOM_SAMPLES: readonly CbomSample[] = [
  {
    id: 'complete-16',
    title: '인증서와 TLS가 연결된 CBOM',
    description: 'CycloneDX 1.6 · RSA 공개키, ECDSA 발급자 서명과 프로토콜 참조를 포함합니다.',
    json: JSON.stringify({
      bomFormat: 'CycloneDX', specVersion: '1.6', version: 1,
      properties: [{ name: 'pqc-scout:native-reviewed', value: 'true' }],
      components: [
        {
          type: 'cryptographic-asset', 'bom-ref': 'rsa', name: 'RSA-2048',
          cryptoProperties: { assetType: 'algorithm', algorithmProperties: { primitive: 'pke', parameterSetIdentifier: '2048' } },
        },
        {
          type: 'cryptographic-asset', 'bom-ref': 'ecdsa', name: 'SHA256withECDSA',
          cryptoProperties: {
            assetType: 'algorithm', oid: '1.2.840.10045.4.3.2',
            algorithmProperties: { primitive: 'signature', curve: 'secp256r1' },
          },
        },
        {
          type: 'cryptographic-asset', 'bom-ref': 'public', name: 'API public key',
          cryptoProperties: {
            assetType: 'related-crypto-material',
            relatedCryptoMaterialProperties: { type: 'public-key', algorithmRef: 'rsa', size: 2048 },
          },
        },
        {
          type: 'cryptographic-asset', 'bom-ref': 'cert', name: 'API X.509',
          cryptoProperties: {
            assetType: 'certificate',
            certificateProperties: {
              subjectName: 'CN=api.example.test', issuerName: 'CN=Demo Issuer', certificateFormat: 'X.509',
              signatureAlgorithmRef: 'ecdsa', subjectPublicKeyRef: 'public',
            },
          },
        },
        {
          type: 'cryptographic-asset', 'bom-ref': 'tls', name: 'TLS 1.3',
          cryptoProperties: { assetType: 'protocol', protocolProperties: { type: 'tls', version: '1.3', cryptoRefArray: ['cert'] } },
        },
      ],
    }, null, 2),
  },
  {
    id: 'incomplete-17',
    title: '조사 범위가 불완전한 CBOM',
    description: 'CycloneDX 1.7 · RSA 키 길이와 인증서·프로토콜 정보가 빠진 전환 중 목록입니다.',
    json: JSON.stringify({
      bomFormat: 'CycloneDX', specVersion: '1.7', version: 1,
      components: [
        {
          type: 'cryptographic-asset', 'bom-ref': 'rsa', name: 'RSA',
          cryptoProperties: { assetType: 'algorithm', algorithmProperties: { primitive: 'signature', algorithmFamily: 'RSASSA-PSS' } },
        },
        {
          type: 'cryptographic-asset', 'bom-ref': 'digest', name: 'SHA-1',
          cryptoProperties: { assetType: 'algorithm', algorithmProperties: { primitive: 'hash', algorithmFamily: 'SHA-1' } },
        },
        {
          type: 'cryptographic-asset', 'bom-ref': 'aes', name: 'AES-128',
          cryptoProperties: { assetType: 'algorithm', algorithmProperties: { primitive: 'block-cipher', algorithmFamily: 'AES', parameterSetIdentifier: '128' } },
        },
        {
          type: 'cryptographic-asset', 'bom-ref': 'ml', name: 'ML-DSA-65',
          cryptoProperties: { assetType: 'algorithm', algorithmProperties: { primitive: 'signature', algorithmFamily: 'ML-DSA', parameterSetIdentifier: '65' } },
        },
        { type: 'library', 'bom-ref': 'module', name: 'INISAFE' },
      ],
    }, null, 2),
  },
]
