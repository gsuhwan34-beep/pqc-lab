import { useRef, useState } from 'react'
import { CODE_SAMPLES, generateCbom, generateSarif, scanFiles } from '../engine'
import type { ScanResult, SourceFile } from '../engine'
import { DropZone, FileButton } from './DropZone'
import { Exclusions } from './Exclusions'
import { entriesFromDrop, MAX_FILE_BYTES, MAX_FILES, MAX_TOTAL_BYTES, pickedFromEntries, pickedFromInput, readPicked, saveJson } from './files'
import type { Omitted, PickedFile } from './files'
import { Findings } from './Findings'
import { PrintHeader, revealResult, Section } from './ui'

export interface CodeRun {
  id: number
  label: string
  sampleId?: string
  files: SourceFile[]
  result: ScanResult
  omitted?: Omitted
}

export function runSample(sample: (typeof CODE_SAMPLES)[number], id = 0): CodeRun {
  return { id, label: sample.title, sampleId: sample.id, files: sample.files, result: scanFiles(sample.files) }
}

const PASTED = '붙여넣은 코드'
const mb = (n: number) => n / 1024 / 1024 + 'MB'

function Omissions({ omitted, result }: { omitted?: Omitted, result: ScanResult }) {
  const rows: [string, string][] = []
  if (omitted?.certificateStores.length) rows.push(['열 수 없는 인증서·키 저장소 (DER, JKS, P12 등)', omitted.certificateStores.join(', ')])
  if (result.warnings.length) rows.push(['읽지 못한 PEM 인증서', result.warnings.map(w => `${w.path}:${w.line}`).join(', ')])
  if (omitted?.unreadable.length) rows.push(['읽기에 실패한 파일', omitted.unreadable.join(', ')])
  if (omitted?.tooLarge.length) rows.push([`${mb(MAX_FILE_BYTES)}보다 큰 파일`, omitted.tooLarge.join(', ')])
  if (omitted?.overBudget) rows.push(['한 번에 읽는 양을 넘은 파일', `${omitted.overBudget.toLocaleString('ko-KR')}개. 폴더를 나누어 다시 검사하세요.`])
  if (omitted?.folders.length) rows.push(['의존성·빌드 폴더', omitted.folders.join(', ')])
  if (omitted?.binary) rows.push(['이미지·실행 파일 등', `${omitted.binary.toLocaleString('ko-KR')}개`])
  if (result.skippedFiles.length) rows.push(['테스트·문서 경로', result.skippedFiles.map(f => f.path).join(', ')])
  if (!rows.length) return null
  return (
    <Section id="omissions-title" title="검사하지 않은 파일" lead="여기 있는 파일의 암호 사용은 위 결과에 들어 있지 않습니다.">
      <dl className="omissions">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value.length > 600 ? value.slice(0, 600) + ' …' : value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

export function CodeMode({ run, onRun, onSend }: { run: CodeRun, onRun: (run: CodeRun) => void, onSend: (run: CodeRun) => void }) {
  const [pasted, setPasted] = useState('')
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const latest = useRef(0)

  function show(next: CodeRun) {
    setProblem('')
    onRun(next)
    revealResult('code-result')
  }

  async function load(source: () => Promise<{ picked: PickedFile[], folders?: string[] }>) {
    const id = ++latest.current
    setProblem('')
    setBusy('파일 목록을 읽는 중')
    try {
      const { picked, folders } = await source()
      const { files, omitted } = await readPicked(picked, folders, (done, total) => {
        if (id === latest.current) setBusy(`파일 읽는 중 ${done.toLocaleString('ko-KR')} / ${total.toLocaleString('ko-KR')}`)
      })
      if (id !== latest.current) return
      if (!files.length) {
        setProblem(picked.length
          ? '읽을 수 있는 텍스트 파일이 없습니다. 소스 코드나 설정, PEM 인증서가 든 폴더를 골라 주세요.'
          : '고른 폴더에서 파일을 찾지 못했습니다.')
        return
      }
      setBusy(`${files.length.toLocaleString('ko-KR')}개 파일 분석 중`)
      await new Promise(resolve => setTimeout(resolve, 30)) // Let the message paint before the synchronous scan.
      if (id !== latest.current) return
      const label = files.length === 1 ? files[0].path : `내 파일 ${files.length.toLocaleString('ko-KR')}개`
      show({ id, label, files, omitted, result: scanFiles(files) })
    } catch {
      if (id === latest.current) setProblem('파일을 읽지 못했습니다. 다른 프로그램이 사용 중인지, 읽기 권한이 있는지 확인한 뒤 다시 골라 주세요.')
    } finally {
      if (id === latest.current) setBusy('')
    }
  }

  function pick(list: FileList | null) {
    if (!list?.length) return
    const picked = pickedFromInput(list)
    void load(async () => ({ picked }))
  }

  function start(make: (id: number) => CodeRun) {
    const id = ++latest.current
    setBusy('')
    show(make(id))
  }

  const { result } = run
  const has = result.findings.length > 0
  return (
    <div className="wrap workspace">
      <aside className="rail no-print" aria-label="검사할 코드 고르기">
        <h2>무엇을 검사할까요</h2>
        <div className="rail-block">
          <h3>예시로 바로 보기</h3>
          <div className="samples">
            {CODE_SAMPLES.map(sample => (
              <button key={sample.id} type="button" className="sample" aria-pressed={run.sampleId === sample.id}
                onClick={() => start(id => runSample(sample, id))}>
                <strong>{sample.title}</strong>
                <span>{sample.description}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="rail-block">
          <h3>내 파일 검사</h3>
          <DropZone onDrop={data => {
            const entries = entriesFromDrop(data)
            if (entries.length) void load(() => pickedFromEntries(entries))
          }}>
            <p>폴더나 파일을 여기에 끌어다 놓거나 직접 고르세요.</p>
            <div className="btn-row">
              <FileButton id="pick-folder" label="폴더 선택" folder onPick={pick} />
              <FileButton id="pick-files" label="파일 선택" multiple onPick={pick} />
            </div>
          </DropZone>
          <p className="note">
            폴더를 고르면 브라우저가 “업로드”할지 묻습니다. 폴더 읽기를 허락받는 브라우저 공통 문구이며, 이 페이지는 파일을 보내지 않습니다.
          </p>
          <p className="note">파일당 {mb(MAX_FILE_BYTES)}, 한 번에 {MAX_FILES.toLocaleString('ko-KR')}개·{mb(MAX_TOTAL_BYTES)}까지 읽습니다.</p>
        </div>
        <details className="rail-block paste">
          <summary>코드 붙여넣기</summary>
          <label htmlFor="paste-code">코드, 설정 또는 PEM 인증서</label>
          <textarea id="paste-code" rows={8} spellCheck={false} value={pasted} onChange={e => setPasted(e.target.value)}
            placeholder={'Signature.getInstance("SHA256withRSA")'} />
          <button type="button" className="btn" disabled={!pasted.trim()} onClick={() => start(id => {
            const files = [{ path: PASTED, content: pasted }]
            return { id, label: PASTED, files, result: scanFiles(files) }
          })}>붙여넣은 코드 검사</button>
        </details>
        <p role="status" className="busy">{busy}</p>
        {problem && <p role="alert" className="problem">{problem}</p>}
      </aside>

      <div className="result" id="code-result" key={run.id}>
        <PrintHeader title="코드 검사 결과" source={run.label} />
        <div className="result-head">
          <div>
            <p className="source-kind no-print">{run.sampleId ? '예시 결과' : '내 검사 결과'}</p>
            <h2>{run.label}</h2>
            <p className="facts" role="status">
              파일 {result.fileCount.toLocaleString('ko-KR')}개 중 {result.scannedFileCount.toLocaleString('ko-KR')}개 검사,
              암호 사용 {result.findings.length.toLocaleString('ko-KR')}건,
              오탐으로 뺀 후보 {result.excludedFalsePositives.toLocaleString('ko-KR')}건
            </p>
          </div>
          <div className="actions no-print">
            <button type="button" className="btn primary" disabled={!has} onClick={() => onSend(run)}>
              CBOM 분석으로 넘겨 크기 초과 검사
            </button>
            <button type="button" className="btn" disabled={!has} onClick={() => saveJson('pqc-scout-cbom.json', generateCbom(result))}>
              CBOM 저장 <small>CycloneDX 1.6</small>
            </button>
            <button type="button" className="btn" disabled={!has} onClick={() => saveJson('pqc-scout.sarif.json', generateSarif(result))}>
              SARIF 저장 <small>2.1.0</small>
            </button>
            <button type="button" className="btn" onClick={() => window.print()}>인쇄·PDF</button>
          </div>
        </div>
        <Findings result={result} files={run.files} />
        <Exclusions result={result} files={run.files} />
        <Omissions omitted={run.omitted} result={result} />
        <p className="scope">
          코드와 설정에 적힌 내용을 읽는 정적 검사입니다. 실행 중에 고르는 알고리즘, 라이브러리 내부 구현, 실제 접속 결과는 확인하지 않습니다.
        </p>
      </div>
    </div>
  )
}
