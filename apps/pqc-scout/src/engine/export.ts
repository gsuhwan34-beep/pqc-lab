import type { Log } from 'sarif'
import { parseAlgorithm } from './algorithms'
import type { Algorithm, Finding, Risk, ScanResult, Usage } from './types'

type Primitive = 'block-cipher' | 'stream-cipher' | 'signature' | 'hash' | 'pke' | 'key-agree' | 'kem' | 'unknown'
type CryptoProperties =
  | { assetType: 'algorithm', oid?: string, algorithmProperties: {
    primitive: Primitive, parameterSetIdentifier?: string, curve?: string
  } }
  | { assetType: 'protocol', protocolProperties: { type: 'tls' | 'other', version?: string } }
  | { assetType: 'certificate', certificateProperties: {
    subjectName: string, issuerName: string, certificateFormat: 'X.509', certificateExtension: 'pem',
    signatureAlgorithmRef: string, subjectPublicKeyRef: string
  } }
  | { assetType: 'related-crypto-material', relatedCryptoMaterialProperties: {
    type: 'public-key', algorithmRef: string, size?: number
  } }

export interface CbomComponent {
  type: 'cryptographic-asset' | 'library' | 'framework'
  'bom-ref': string
  name: string
  cryptoProperties?: CryptoProperties
  properties?: { name: string, value: string }[]
  evidence?: { occurrences: { location: string, line: number }[] }
}

export interface CycloneDxBom {
  $schema: string
  bomFormat: 'CycloneDX'
  specVersion: '1.6'
  version: number
  components: CbomComponent[]
}

function primitive(algorithm: Algorithm | null, usage: Usage): Primitive {
  if (!algorithm) return 'unknown'
  if (['ML-KEM', 'SMAUG-T', 'NTRU+'].includes(algorithm)) return 'kem'
  if (algorithm === 'RSA') return usage === 'signature' ? 'signature' : usage === 'key-exchange' ? 'pke' : 'unknown'
  if (algorithm === 'ECC' && usage !== 'signature') return 'unknown'
  if (usage === 'hash') return 'hash'
  if (usage === 'symmetric') return algorithm === 'RC4' ? 'stream-cipher' : 'block-cipher'
  if (usage === 'key-exchange') return 'key-agree'
  if (usage === 'signature') return 'signature'
  return 'unknown'
}

function componentFor(finding: Finding): CbomComponent {
  return {
    type: finding.assetType === 'native-wrapper' ? 'library'
      : finding.assetType === 'configuration' ? 'framework' : 'cryptographic-asset',
    'bom-ref': finding.id,
    name: finding.name,
    evidence: { occurrences: [{ location: finding.path, line: finding.line }] },
    properties: [
      { name: 'pqc-scout:usage', value: finding.usage },
      { name: 'pqc-scout:confidence', value: finding.confidence },
      { name: 'pqc-scout:status', value: finding.status },
      { name: 'pqc-scout:risk', value: finding.risk },
    ],
  }
}

function appendCertificate(components: CbomComponent[], component: CbomComponent, finding: Finding) {
  const cert = finding.certificate!
  const publicRef = finding.id + '-public-key'
  const keyRef = finding.id + '-key-algorithm'
  const signatureRef = finding.id + '-signature'
  component.cryptoProperties = {
    assetType: 'certificate',
    certificateProperties: {
      subjectName: cert.subject, issuerName: cert.issuer, certificateFormat: 'X.509', certificateExtension: 'pem',
      subjectPublicKeyRef: publicRef, signatureAlgorithmRef: signatureRef,
    },
  }
  // The public key and issuer signature refer to different assets. No key value is serialized.
  components.push({
    type: 'cryptographic-asset', 'bom-ref': publicRef, name: 'X.509 public key',
    cryptoProperties: {
      assetType: 'related-crypto-material',
      relatedCryptoMaterialProperties: { type: 'public-key', algorithmRef: keyRef, size: cert.keyBits },
    },
  }, {
    type: 'cryptographic-asset', 'bom-ref': keyRef, name: cert.publicKeyAlgorithm,
    cryptoProperties: {
      assetType: 'algorithm', oid: cert.publicKeyOid,
      algorithmProperties: {
        primitive: primitive(finding.algorithm, 'certificate'),
        parameterSetIdentifier: parseAlgorithm(cert.publicKeyAlgorithm)?.parameterSet ?? cert.keyBits?.toString(),
        curve: cert.curve,
      },
    },
  }, {
    type: 'cryptographic-asset', 'bom-ref': signatureRef, name: cert.signatureAlgorithm,
    cryptoProperties: {
      assetType: 'algorithm', oid: cert.signatureOid, algorithmProperties: { primitive: 'signature' },
    },
  })
}

/** One component per observation. X.509 entries also declare referenced key and algorithm assets. */
export function generateCbom(report: ScanResult): CycloneDxBom {
  const components: CbomComponent[] = []
  for (const finding of report.findings) {
    const component = componentFor(finding)
    components.push(component)
    if (finding.certificate) appendCertificate(components, component, finding)
    else if (finding.assetType === 'algorithm') {
      component.cryptoProperties = {
        assetType: 'algorithm',
        algorithmProperties: {
          primitive: primitive(finding.algorithm, finding.usage),
          parameterSetIdentifier: finding.parameterSet ?? finding.keyBits?.toString(),
          curve: finding.curve,
        },
      }
    } else if (finding.assetType === 'protocol') {
      component.cryptoProperties = {
        assetType: 'protocol',
        protocolProperties: {
          type: finding.protocolVersion?.startsWith('SSL') ? 'other' : 'tls', version: finding.protocolVersion,
        },
      }
    }
  }
  return {
    $schema: 'http://cyclonedx.org/schema/bom-1.6.schema.json',
    bomFormat: 'CycloneDX', specVersion: '1.6', version: 1, components,
  }
}

const ruleLabels: Record<Risk, string> = {
  'quantum-vulnerable': '공개키 암호 전환 검토',
  legacy: '구형 암호 또는 프로토콜 확인',
  'quantum-strength-review': '대칭키 강도 검토',
  'post-quantum': '양자내성암호 식별',
  informational: '암호 구성 확인',
  'manual-review': '추가 확인 필요',
}

function uri(path: string): string {
  // Handle lone UTF-16 surrogates in pasted input without throwing URIError.
  const clean = path.replace(/[\uD800-\uDFFF]/gu, '\uFFFD')
  return clean.split('/').map(encodeURIComponent).join('/')
}

export type SarifLog = Log

/** JSON-serializable SARIF 2.1.0. Levels indicate review priority, never a numeric score. */
export function generateSarif(report: ScanResult): SarifLog {
  const risks = [...new Set(report.findings.map(f => f.risk))]
  const ruleId = (risk: Risk) => 'pqc-scout/' + risk
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: { driver: {
        name: 'PQC Scout',
        rules: risks.map(risk => ({ id: ruleId(risk), shortDescription: { text: ruleLabels[risk] } })),
      } },
      results: report.findings.map(f => ({
        ruleId: ruleId(f.risk),
        level: ['quantum-vulnerable', 'legacy', 'manual-review'].includes(f.risk) ? 'warning' : 'note',
        message: { text: ruleLabels[f.risk] + ' · ' + f.evidence },
        locations: [{ physicalLocation: { artifactLocation: { uri: uri(f.path) }, region: { startLine: f.line } } }],
        properties: { status: f.status, confidence: f.confidence, usage: f.usage, risk: f.risk },
      })),
    }],
  }
}
