import { useState } from 'react'
import { BadgeCheck, Printer, RotateCcw, ArrowRight, CalendarClock, Archive, Download } from 'lucide-react'
import { DEFAULT_SCENARIO, DOCUMENT_PRESETS, SIGNATURE_SPECS, simulateTsa, getSignatureSpec } from './engine'
import type { ScenarioInput, StrategyResult } from './engine'

const num = (v:number) => v.toLocaleString('ko-KR')
function storage(bytes:number) {
  const n = Math.min(5, Math.max(0, Math.floor(Math.log10(bytes)/3)))
  return (bytes/1000**n).toLocaleString('ko-KR',{maximumFractionDigits:2})+' '+['B','kB','MB','GB','TB','PB'][n]
}

function Slider({label,value,min,max,unit,update}:{label:string,value:number,min:number,max:number,unit:string,update:(v:number)=>void}) {
  return <label className="slider"><span>{label}<b>{value}{unit}</b></span>
    <input aria-label={label} type="range" min={min} max={max} value={value} onChange={e=>update(+e.target.value)}/>
  </label>
}

function Schedule({s,config}:{s:StrategyResult,config:ScenarioInput}) {
  const {issueYear,crqcYear,retentionYears}=config
  const offset=(y:number)=>Math.max(0,Math.min(100,(y-issueYear)/retentionYears*100))+'%'
  const renewals=s.events.filter(e=>e.kind==='reseal')
  return <div className="schedule">
    <div className="row"><strong>{s.title}</strong><b className={s.exposedYears?'alert':'good'}>{s.exposedYears?'주의 구간 '+s.exposedYears+'년':'주의 구간 없음'}</b></div>
    <div className="track" aria-hidden="true">
      {s.exposedYears>0 && <i className="exposed" style={{left:offset(crqcYear)}}/>}
      {crqcYear>=issueYear && crqcYear<issueYear+retentionYears && <i className="cutoff" style={{left:offset(crqcYear)}}/>}
      {renewals.map(e=><i key={e.year} className="renew" style={{left:offset(e.year)}} title={e.year+'년'}/>)}
    </div>
    <div className="row detail"><span>갱신 {s.resealCount}회{renewals.length>0?' · 첫 갱신 '+renewals[0].year+'년':''}</span><span>문서당 누적 {num(s.perDocLifecycleBytes)} B</span></div>
  </div>
}

export default function App(){
  const [cfg,set]=useState<ScenarioInput>(DEFAULT_SCENARIO)
  const [draft,setDraft]=useState(String(cfg.annualDocuments))
  const patch=(change:Partial<ScenarioInput>)=>set(prev=>({...prev,...change}))
  const result=simulateTsa(cfg)
  const {strategies,expiryYear,baselineToken:base,targetToken:target}=result
  const [keep,renew,newIssue]=strategies
  const extra=renew.resealCount>keep.resealCount
  const active=DOCUMENT_PRESETS.find(p=>p.retentionYears===cfg.retentionYears && p.annualDocuments===cfg.annualDocuments && p.renewIntervalYears===cfg.renewIntervalYears)
  const invalid=!/^\d+$/.test(draft)||Number(draft)!==cfg.annualDocuments
  function download(){
    const blob=new Blob([JSON.stringify({model:'TSA Lab v1',units:'bytes',assumptions:'Estimated token sizes. Same age-based renewal schedule applied to each retained cohort.',...result},null,2)],{type:'application/json'})
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='tsa-scenario.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  return <main>
    <header><div className="logo"><BadgeCheck/> PQC LAB <em>/</em> TSA</div><div className="actions">
      <button onClick={()=>{set(DEFAULT_SCENARIO);setDraft(String(DEFAULT_SCENARIO.annualDocuments))}}><RotateCcw/>초기화</button>
      <button onClick={download} disabled={invalid}><Download/>결과 저장</button>
      <button onClick={()=>window.print()} disabled={invalid}><Printer/>인쇄 · PDF</button></div>
    </header>
    <section className="intro">
      <small>TIMESTAMP AUTHORITY &nbsp; / &nbsp; 장기 무결성 실험</small>
      <h1>{cfg.issueYear}년의 {active?.id==='medical-record'?'의무기록':active?.id==='ip-public-archive'?'공공문서':'전자문서'}, <br className="mobile"/><mark>{expiryYear}년에도</mark> 입증할 수 있을까?</h1>
      <p>시점확인기관(TSA)은 문서의 해시와 시각에 서명해 그때 문서가 존재했다는 증거를 남깁니다.<br/>서명을 장기간 신뢰하기 위해 언제 증거를 갱신해야 할지, 저장 공간은 얼마나 늘어날지 비교해 보세요.</p>
    </section>
    <div className="layout">
      <aside>
        <h2>보관 조건</h2>
        <div className="presets">{DOCUMENT_PRESETS.map((p,i)=><button key={p.id} aria-pressed={p.id===active?.id} onClick={()=>{
          const {retentionYears,renewIntervalYears,annualDocuments}=p
          patch({retentionYears,renewIntervalYears,annualDocuments});setDraft(String(annualDocuments))
        }}>{['계약서','의무기록','공공문서'][i]}</button>)}</div>
        <p className="detail">예시 수치는 법정 보존 기준과 무관합니다.</p>
        <Slider label="발급 연도" value={cfg.issueYear} min={2024} max={2040} unit="년" update={issueYear=>patch({issueYear})}/>
        <Slider label="보존 기간" value={cfg.retentionYears} min={1} max={50} unit="년" update={retentionYears=>patch({retentionYears})}/>
        <Slider label="정기 갱신 주기" value={cfg.renewIntervalYears} min={1} max={25} unit="년" update={renewIntervalYears=>patch({renewIntervalYears})}/>
        <Slider label="기존 서명 신뢰 상실 가정" value={cfg.crqcYear} min={2026} max={2060} unit="년" update={crqcYear=>patch({crqcYear})}/>
        <label className="check"><input type="checkbox" checked={cfg.advanceRenewal!==false} onChange={e=>patch({advanceRenewal:e.target.checked})}/>정기 갱신이 늦으면 가정 시점 1년 전 추가 재봉인</label>
        <label>연간 발급 건수<input type="number" min={1} max={100000000} value={draft} aria-invalid={invalid} onChange={e=>{
          const v=e.target.value;setDraft(v)
          if(/^\d+$/.test(v)&&+v>=1&&+v<=100000000)patch({annualDocuments:+v})
        }}/></label>
        {invalid&&<p className="alert" role="alert">1~1억 사이의 정수를 입력하세요. 현재 {num(cfg.annualDocuments)}건 기준입니다.</p>}
        <label>기존 서명<select value={cfg.baselineAlgorithm} onChange={e=>patch({baselineAlgorithm:e.target.value as ScenarioInput['baselineAlgorithm']})}>{SIGNATURE_SPECS.filter(s=>!s.quantumResistant).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>전환할 서명<select value={cfg.targetAlgorithm} onChange={e=>patch({targetAlgorithm:e.target.value as ScenarioInput['targetAlgorithm']})}>{SIGNATURE_SPECS.filter(s=>s.quantumResistant).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="check"><input type="checkbox" checked={cfg.embedIntermediateCert} onChange={e=>patch({embedIntermediateCert:e.target.checked})}/>중간 인증서 1장 포함</label>
      </aside>
      <article>
        <div className="lead" aria-live="polite">
          <div><small>기존 서명 유지 시 주의 구간</small><strong>{keep.exposedYears}년</strong></div>
          <div><b>{cfg.crqcYear}년에 기존 서명을 신뢰할 수 없게 된다면?</b>
            <p>{extra?'정기 갱신 전에 재봉인을 1회 추가합니다. ':''}{renew.summary}</p>
            <span>가상 시나리오입니다. 양자컴퓨터 등장 연도에 대한 예측은 포함하지 않습니다.</span></div>
        </div>
        <section className="panel">
          <h2><CalendarClock/>문서 한 건의 보존 일정</h2>
          <div className="axis"><b>{cfg.issueYear} 발급</b><span>◆ 갱신　┊ {cfg.crqcYear} 가정</span><b>{expiryYear} 만료</b></div>
          {strategies.map(s=><Schedule key={s.id} s={s} config={cfg}/>)}
          <p className="detail">주의 구간은 기존 서명을 신뢰하기 어려워진 뒤에도 보존이 필요한 기간입니다. PQC 서명과 해시, 인증 경로가 계속 유효하고 갱신 전 증거 검증이 성공한다고 가정합니다.</p>
        </section>
        <section className="panel">
          <h2><Archive/>보관 중인 전체 토큰 용량</h2>
          <p className="detail">매년 {num(cfg.annualDocuments)}건씩 {cfg.retentionYears}년간 발급한 경우 · 원문과 백업 제외</p>
          {strategies.map(s=><div className="bars" key={s.id}>
            <div className="row"><span>{s.title}</span><b>{storage(s.totalArchiveTokenBytes)}</b></div>
            <div><i style={{width:100*s.totalArchiveTokenBytes/Math.max(...strategies.map(t=>t.totalArchiveTokenBytes))+'%'}}/></div>
          </div>)}
          <p className="delta">신규 발급부터 전환하면 기존 방식보다 <b>{storage(newIssue.deltaArchiveBytesVsBaseline)}</b> 더 필요합니다.</p>
        </section>
      </article>
    </div>
    <section className="panel breakdown">
      <h2>타임스탬프 토큰 한 건이 커지는 이유</h2>
      <p>서명과 인증서가 함께 바뀝니다. <b>{num(base.totalRawBytes)} B <ArrowRight/> {num(target.totalRawBytes)} B</b>로 약 {(target.totalRawBytes/base.totalRawBytes).toFixed(1)}배가 됩니다.</p>
      <div className="scroll"><table><thead><tr><th>서명 방식</th><th>TSA 서명</th><th>발급 인증서</th><th>중간 인증서</th><th>토큰 합계</th><th>Base64</th></tr></thead>
      <tbody>{result.allBreakdowns.map(t=><tr key={t.algorithmId} className={t.algorithmId===cfg.targetAlgorithm?'chosen':t.algorithmId===cfg.baselineAlgorithm?'old':''}>
        <th>{getSignatureSpec(t.algorithmId).name}</th>{[t.tsaSignatureBytes,t.leafCertBytes,t.intermediateCertBytes,t.totalRawBytes,t.totalBase64Bytes].map((n,i)=><td key={i}>{num(n)}</td>)}
      </tr>)}</tbody></table></div>
      <p className="detail">단위 B · 토큰 합계에는 시각 정보와 CMS 구조 추정치 600 B를 더했습니다. Base64는 인코딩한 경우의 전체 크기입니다.</p>
    </section>
    <footer>
      <h2>계산 가정과 한계</h2>
      <p>실제 토큰을 발급하거나 검증하지 않습니다. HNDL은 수집한 암호문의 미래 해독 문제이며, 여기서는 문서의 존재 시점을 뒷받침하는 증거만 살핍니다. 시점 확인만으로 문서의 진위나 법적 효력이 보장되지는 않습니다.</p>
      <p>인증서마다 메타데이터 420 B와 공개키, 서명을 합산합니다. 인증 경로의 서명 방식은 동일하다고 봅니다. RSA와 ECDSA 공개키는 SPKI, PQC는 원시 크기를 쓰며 ECDSA 서명은 DER 최대 72 B로 잡습니다. 구현별 인코딩, 폐지 정보와 부가 증거는 달라질 수 있습니다.</p>
      <p>발급 연도와 만료 연도 사이에만 갱신합니다. 전체 용량은 문서 나이 0~{cfg.retentionYears-1}년의 각 발급분에 동일한 경과 연수별 갱신 일정을 적용한 추정치입니다. 추가 재봉인도 같은 나이에 반영합니다. 용량은 1 GB = 10억 B입니다.</p>
      <nav>{[['RFC 3161','https://www.rfc-editor.org/rfc/rfc3161.html'],['RFC 4998','https://www.rfc-editor.org/rfc/rfc4998.html'],['FIPS 204','https://csrc.nist.gov/pubs/fips/204/final'],['FIPS 205','https://csrc.nist.gov/pubs/fips/205/final']].map(([name,url])=><a key={name} href={url} target="_blank" rel="noreferrer">{name} ↗</a>)}</nav>
    </footer>
  </main>
}
