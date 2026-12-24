import { useState } from 'react'
import type { CertificateInfo, Finding, Risk, ScanResult, SourceFile } from '../engine'
import { CONFIDENCES, excerpt, RISK_ORDER, RISKS, usageLabel } from './model'
import { RiskPill, Section, useCapped } from './ui'

function CertificateSplit({ certificate: c }: { certificate: CertificateInfo }) {
  return (
    <dl className="cert">
      <div>
        <dt>이 인증서의 공개키</dt>
        <dd>
          <strong>{c.publicKeyAlgorithm}{c.keyBits && !c.curve ? ` ${c.keyBits}비트` : ''}{c.curve ? ` ${c.curve}` : ''}</strong>
          <span>주체 {c.subject}</span>
          <span className="cert-owner">서비스 쪽에서 새 키로 바꿀 부분</span>
        </dd>
      </div>
      <div>
        <dt>발급자가 한 서명</dt>
        <dd>
          <strong>{c.signatureAlgorithm}</strong>
          <span>발급자 {c.issuer}</span>
          <span className="cert-owner">인증기관이 지원해야 바뀌는 부분</span>
        </dd>
      </div>
    </dl>
  )
}

function Excerpt({ files, finding }: { files: readonly SourceFile[], finding: Finding }) {
  return (
    <pre className="excerpt" tabIndex={0} aria-label={`${finding.path} ${finding.line}번째 줄 주변 코드`}>
      {excerpt(files, finding.path, finding.line).map(row => (
        <span key={row.line} className={row.line === finding.line ? 'row hit' : 'row'}>
          <span className="no">{row.line}</span>{row.text || ' '}{'\n'}
        </span>
      ))}
    </pre>
  )
}

function FindingRow({ finding: f, files }: { finding: Finding, files: readonly SourceFile[] }) {
  const [open, setOpen] = useState(false)
  const manual = f.status === 'manual-review-required'
  return (
    <li className={'finding' + (manual ? ' manual' : '')}>
      <div className="finding-main">
        <span className="line-no" title={`${f.path}:${f.line}`}>{f.line}행</span>
        <div className="finding-name">
          <strong>{f.name}</strong>
          <RiskPill risk={f.risk} />
        </div>
        <span className="usage">{usageLabel(f)}</span>
        <code className="evidence">{f.evidence}</code>
        <span className={'confidence ' + f.confidence}>신뢰도 {CONFIDENCES[f.confidence]}</span>
        <button type="button" className="text-btn no-print" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? '코드 닫기' : '코드 보기'}
        </button>
      </div>
      {manual && f.assetType === 'native-wrapper' && (
        <p className="finding-note">모듈 이름만으로 알고리즘을 추정하지 않았습니다. 공급사에 알고리즘과 키 길이를 확인하세요.</p>
      )}
      {f.certificate && <CertificateSplit certificate={f.certificate} />}
      {open && <Excerpt files={files} finding={f} />}
    </li>
  )
}

export function Findings({ result, files }: { result: ScanResult, files: readonly SourceFile[] }) {
  const [filter, setFilter] = useState<Risk | null>(null)
  const matching = filter ? result.findings.filter(f => f.risk === filter) : result.findings
  const { shown, more } = useCapped(matching, 200)
  const groups = new Map<string, Finding[]>()
  for (const finding of shown) {
    const group = groups.get(finding.path)
    if (group) group.push(finding)
    else groups.set(finding.path, [finding])
  }

  return (
    <Section id="findings-title" title={`암호 사용 ${result.findings.length.toLocaleString('ko-KR')}건`}
      lead="분류를 누르면 해당 항목만 봅니다. 한 줄에 알고리즘이 여럿이면 각각 셉니다.">
      <div className="filters" role="group" aria-label="분류로 거르기">
        {RISK_ORDER.map(risk => {
          const count = result.riskCounts[risk]
          return (
            <button key={risk} type="button" className={`filter risk-${risk}`} disabled={!count}
              aria-pressed={filter === risk} onClick={() => setFilter(filter === risk ? null : risk)}>
              <span className="filter-count">{count.toLocaleString('ko-KR')}</span>
              <span className="filter-label">{RISKS[risk].label}</span>
              <span className="filter-hint">{RISKS[risk].hint}</span>
            </button>
          )
        })}
      </div>
      {filter && (
        <p className="filter-state">
          {RISKS[filter].label} {matching.length.toLocaleString('ko-KR')}건만 보는 중
          <button type="button" className="text-btn no-print" onClick={() => setFilter(null)}>전체 보기</button>
        </p>
      )}
      {[...groups].map(([path, findings]) => (
        <div key={path} className="file-group">
          <h4><code>{path}</code></h4>
          <ul>{findings.map(f => <FindingRow key={f.id} finding={f} files={files} />)}</ul>
        </div>
      ))}
      {more}
      {!result.findings.length && (
        <p className="empty">
          {result.scannedFileCount
            ? '지원하는 규칙과 일치하는 암호 사용을 찾지 못했습니다. 암호를 쓰지 않는다는 뜻은 아니므로 외부 라이브러리와 설정 파일도 함께 검사해 보세요.'
            : '검사한 운영 코드가 없습니다. 고른 파일이 모두 테스트나 문서 경로로 분류되었습니다.'}
        </p>
      )}
    </Section>
  )
}
