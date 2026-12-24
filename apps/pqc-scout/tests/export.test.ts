import { JsonValidator } from '@cyclonedx/cyclonedx-library/Validation'
import { Version } from '@cyclonedx/cyclonedx-library/Spec'
import { describe, expect, it } from 'vitest'
import { generateCbom, generateSarif } from '../src/engine/export'
import { scanFiles } from '../src/engine/scan'
import { API_CERTIFICATE } from '../src/engine/sample-certificate'

const input = scanFiles([{ path: 'src/테스트 앱.ts', content: [
  'Cipher.getInstance("ARIA"); // excluded',
  'ssl_protocols TLSv1.2 TLSv1.3;',
  'ssl_ecdh_curve P-256;',
  'System.loadLibrary("INISAFE");',
  '<egov-crypto:config algorithm="MD5" algorithmKey="SENSITIVE"/>',
  'const password = "SENSITIVE";',
  API_CERTIFICATE,
].join('\n') }])

describe('standard exports', () => {
  it('passes the official CycloneDX JSON validator for mixed and empty reports', async () => {
    const validator = new JsonValidator(Version.v1dot6)
    for (const report of [input, scanFiles([])]) {
      const bom = generateCbom(report)
      expect(await validator.validate(JSON.stringify(bom))).toBeNull()
      expect(new Set(bom.components.map(c => c['bom-ref'])).size).toBe(bom.components.length)
    }
  })

  it('models a public key and issuer signature with independent resolvable references', () => {
    const { components } = generateCbom(input)
    const ref = (id: string) => components.find(c => c['bom-ref'] === id)
    const cert = components.find(c => c.cryptoProperties?.assetType === 'certificate')!.cryptoProperties
    if (cert?.assetType !== 'certificate') throw new Error('missing X.509')
    const key = ref(cert.certificateProperties.subjectPublicKeyRef)?.cryptoProperties
    if (key?.assetType !== 'related-crypto-material') throw new Error('missing public key')
    expect(key.relatedCryptoMaterialProperties).toMatchObject({ type: 'public-key', size: 2048 })
    expect(ref(key.relatedCryptoMaterialProperties.algorithmRef)?.name).toBe('RSA')
    expect(ref(cert.certificateProperties.signatureAlgorithmRef)?.name).toBe('SHA256withECDSA')
    expect(components.find(c => c.name === 'INISAFE')).toMatchObject({ type: 'library' })
  })

  it('encodes SARIF source locations and resolves all rule IDs', () => {
    const log = generateSarif(input)
    expect(log.version).toBe('2.1.0')
    const [run] = log.runs
    const rules = run.tool.driver.rules!.map(rule => rule.id)
    expect(run.results).toHaveLength(input.findings.length)
    run.results!.forEach((result, i) => {
      expect(rules).toContain(result.ruleId)
      expect(result.locations![0].physicalLocation).toEqual({
        artifactLocation: { uri: 'src/' + encodeURIComponent('테스트 앱.ts') },
        region: { startLine: input.findings[i].line },
      })
    })
    expect(JSON.stringify([log, generateCbom(input), input])).not.toMatch(/SENSITIVE|BEGIN CERTIFICATE/)
  })
})
