import { useMemo, useRef, useState } from 'react'
import { analyzeCbom, CBOM_SAMPLES } from '../engine'
import type { AssetType, CbomAnalysis, ImportedAsset, SizeLimits } from '../engine'
import { DropZone, FileButton } from './DropZone'
import { decodeText } from './files'
import { coverage, RISK_ORDER, RISKS, usageLabel } from './model'
import { SizeCalculator } from './SizeCalculator'
import { PrintHeader, revealResult, RiskPill, Section, useCapped } from './ui'

export interface CbomRun {
  id: number
  label: string
  kind: 'sample' | 'scan' | 'own'
  sampleId?: string
  json: string
}

const MAX_CBOM_BYTES = 20 * 1024 * 1024
const KINDS: Record<CbomRun['kind'], string> = { sample: '예시 분석', scan: '코드 검사에서 넘어온 CBOM', own: '내 CBOM 분석' }
const ASSET_TYPES: Record<AssetType, string> = {
  algorithm: '알고리즘', protocol: '프로토콜', certificate: '인증서',
  'related-crypto-material': '공개키', 'native-wrapper': '외부 모듈', configuration: '설정',
}
const STATES = { ok: '확인', gap: '확인 필요', unknown: '해당 없음' } as const

function Structure({ analysis }: { analysis: CbomAnalysis }) {
  const version = analysis.specVersion ? 'CycloneDX ' + analysis.specVersion : '버전을 확인할 수 없음'
  return (
    <div className={'structure ' + (analysis.valid ? 'valid' : 'invalid')}>
      <strong>{analysis.valid ? '구조 확인됨' : `구조 오류 ${analysis.errors.length.toLocaleString('ko-KR')}건`}</strong>
      <span>{version}</span>
      <span>구성요소 {analysis.componentCount.toLocaleString('ko-KR')}개</span>
      <span>암호 자산 {analysis.cryptoAssetCount.toLocaleString('ko-KR')}개</span>
      {analysis.errors.length > 0 && (
        <ul>
          {analysis.errors.slice(0, 30).map((e, i) => <li key={i}>{e.message} <code>{e.location}</code></li>)}
          {analysis.errors.length > 30 && <li>나머지 {(analysis.errors.length - 30).toLocaleString('ko-KR')}건은 위 오류를 고친 뒤 다시 확인하세요.</li>}
        </ul>
      )}
    </div>
  )
}

function BlindSpots({ analysis }: { analysis: CbomAnalysis }) {
  const rows = coverage(analysis)
  const gaps = rows.filter(row => row.state === 'gap').length
  return (
    <Section id="blind-title" title={gaps ? `사각지대 ${gaps}곳` : '찾은 사각지대 없음'}
      lead={gaps
        ? '구조가 올바른 CBOM이라도 여기 표시된 곳은 조사되지 않았을 수 있습니다. 전환 계획을 세우기 전에 채워 주세요.'
        : 'CBOM에 적힌 범위 안에서 빠진 항목을 찾지 못했습니다. 실제 시스템과 일치하는지는 따로 확인해야 합니다.'}>
      <ul className="coverage">
        {rows.map(row => {
          const places = row.places.slice(0, 6)
          return (
            <li key={row.id} className={row.state}>
              <span className="coverage-state">{STATES[row.state]}</span>
              <strong>{row.label}</strong>
              <span className="coverage-verdict">{row.verdict}</span>
              {row.message && (
                <p>
                  {row.message}
                  {places.length > 0 && <span className="places">{places.join(', ')}{row.places.length > 6 && ` 외 ${row.places.length - 6}곳`}</span>}
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

function assetDetail(asset: ImportedAsset): string {
  if (asset.assetType === 'certificate') {
    return `공개키 ${asset.publicKeyAlgorithm ?? '확인 불가'}${asset.keyBits ? ` ${asset.keyBits}비트` : ''} / 발급자 서명 ${asset.signatureAlgorithm ?? '확인 불가'}`
  }
  if (asset.assetType === 'native-wrapper') return '내부 알고리즘 미확인'
  const isKey = asset.assetType === 'related-crypto-material'
  const parts = [isKey ? asset.algorithm ?? '알고리즘 확인 불가' : usageLabel(asset), asset.curve, asset.keyBits && !asset.curve && `${asset.keyBits}비트`]
  return parts.filter(Boolean).join(' · ')
}

function Assets({ analysis }: { analysis: CbomAnalysis }) {
  const { shown, more } = useCapped(analysis.assets, 100)
  if (!analysis.assets.length) return null
  return (
    <Section id="assets-title" title={`읽어 낸 자산 ${analysis.assets.length.toLocaleString('ko-KR')}개`}>
      <ul className="risk-summary">
        {RISK_ORDER.filter(risk => analysis.riskCounts[risk]).map(risk => (
          <li key={risk} className={'pill risk-' + risk}>{RISKS[risk].label} {analysis.riskCounts[risk].toLocaleString('ko-KR')}</li>
        ))}
      </ul>
      <ul className="assets">
        {shown.map((asset, i) => (
          <li key={i} className={asset.status === 'manual-review-required' ? 'manual' : ''}>
            <div className="finding-name"><strong>{asset.name}</strong><RiskPill risk={asset.risk} /></div>
            <span className="asset-type">{ASSET_TYPES[asset.assetType]}</span>
            <span className="asset-detail">{assetDetail(asset)}</span>
            <code>{asset.location}</code>
          </li>
        ))}
      </ul>
      {more}
    </Section>
  )
}

export function CbomMode({ run, onRun, limits, onLimits }: {
  run: CbomRun, onRun: (run: Omit<CbomRun, 'id'>) => void, limits: SizeLimits, onLimits: (limits: SizeLimits) => void
}) {
  const [pasted, setPasted] = useState('')
  const [problem, setProblem] = useState('')
  const latest = useRef(0)
  const analysis = useMemo(() => analyzeCbom(run.json), [run.json])

  function show(next: Omit<CbomRun, 'id'>) {
    latest.current++
    setProblem('')
    onRun(next)
    revealResult('cbom-result')
  }

  async function open(file: File | undefined) {
    if (!file) return
    if (file.size > MAX_CBOM_BYTES) {
      setProblem('20MB보다 큰 파일은 열지 않습니다. CBOM을 서비스별로 나누어 주세요.')
      return
    }
    const id = ++latest.current
    try {
      const json = decodeText(new Uint8Array(await file.arrayBuffer()))
      if (id !== latest.current) return
      if (json === null) setProblem('텍스트 파일이 아닙니다. CycloneDX JSON 파일을 골라 주세요.')
      else show({ kind: 'own', label: file.name, json })
    } catch {
      if (id === latest.current) setProblem('파일을 읽지 못했습니다. 읽기 권한을 확인한 뒤 다시 골라 주세요.')
    }
  }

  return (
    <div className="wrap workspace">
      <aside className="rail no-print" aria-label="분석할 CBOM 고르기">
        <h2>어떤 CBOM을 볼까요</h2>
        <div className="rail-block">
          <h3>예시로 바로 보기</h3>
          <div className="samples">
            {CBOM_SAMPLES.map(sample => (
              <button key={sample.id} type="button" className="sample" aria-pressed={run.sampleId === sample.id}
                onClick={() => show({ kind: 'sample', label: sample.title, sampleId: sample.id, json: sample.json })}>
                <strong>{sample.title}</strong>
                <span>{sample.description}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="rail-block">
          <h3>내 CBOM 열기</h3>
          <DropZone onDrop={data => void open(data.files[0])}>
            <p>CycloneDX 1.6 또는 1.7 JSON 파일을 끌어다 놓거나 고르세요.</p>
            <div className="btn-row">
              <FileButton id="pick-cbom" label="JSON 파일 선택" accept=".json,.cdx,application/json" onPick={list => void open(list?.[0])} />
            </div>
          </DropZone>
          <p className="note">다른 스캐너가 만든 CBOM도 열 수 있습니다. XML은 JSON으로 바꿔 주세요. 파일은 브라우저 안에서만 읽습니다.</p>
        </div>
        <details className="rail-block paste">
          <summary>JSON 붙여넣기</summary>
          <label htmlFor="paste-cbom">CycloneDX JSON</label>
          <textarea id="paste-cbom" rows={8} spellCheck={false} value={pasted} onChange={e => setPasted(e.target.value)}
            placeholder={'{ "bomFormat": "CycloneDX", "specVersion": "1.6", … }'} />
          <button type="button" className="btn" disabled={!pasted.trim()}
            onClick={() => show({ kind: 'own', label: '붙여넣은 CBOM', json: pasted })}>붙여넣은 JSON 분석</button>
        </details>
        {problem && <p role="alert" className="problem">{problem}</p>}
      </aside>

      <div className="result" id="cbom-result">
        <PrintHeader title="CBOM 분석 결과" source={run.label} />
        <div className="result-head">
          <div>
            <p className="source-kind no-print">{KINDS[run.kind]}</p>
            <h2>{run.label}</h2>
          </div>
          <div className="actions no-print">
            <a className="btn primary" href="#sizes-title" onClick={e => {
              e.preventDefault()
              document.getElementById('sizes-title')?.scrollIntoView()
            }}>크기 한도 계산으로</a>
            <button type="button" className="btn" onClick={() => window.print()}>인쇄·PDF</button>
          </div>
        </div>
        <Structure analysis={analysis} />
        {(analysis.specVersion && analysis.componentCount > 0) ? <BlindSpots analysis={analysis} /> : null}
        <Assets key={run.id} analysis={analysis} />
        <SizeCalculator limits={limits} onLimits={onLimits} assets={analysis.assets} />
        <p className="scope">
          구조 확인은 이 분석에 필요한 필드와 참조를 봅니다. CycloneDX 전체 스키마 인증이나 보안 적합성 판정을 대신하지 않습니다.
        </p>
      </div>
    </div>
  )
}
