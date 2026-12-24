import { useEffect, useState } from 'react'
import { CBOM_SAMPLES, CODE_SAMPLES, DEFAULT_LIMITS, generateCbom } from './engine'
import type { SizeLimits } from './engine'
import { CbomMode } from './components/CbomMode'
import type { CbomRun } from './components/CbomMode'
import { CodeMode, runSample } from './components/CodeMode'
import { loadLimits, saveLimits } from './components/model'
import { TrustHeader } from './components/TrustHeader'

type Mode = 'code' | 'cbom'

const TABS: readonly { id: Mode, label: string, hint: string }[] = [
  { id: 'code', label: '코드 검사', hint: '소스·설정·PEM 인증서에서 암호 찾기' },
  { id: 'cbom', label: 'CBOM 분석', hint: '사각지대와 크기 초과 확인' },
]

const modeFromHash = (): Mode => (typeof location !== 'undefined' && location.hash === '#cbom' ? 'cbom' : 'code')
const firstCbom = CBOM_SAMPLES[1]

export default function App({ initialMode }: { initialMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(() => initialMode ?? modeFromHash())
  const [code, setCode] = useState(() => runSample(CODE_SAMPLES[0]))
  const [cbom, setCbom] = useState<CbomRun>({ id: 0, kind: 'sample', label: firstCbom.title, sampleId: firstCbom.id, json: firstCbom.json })
  const [limits, setLimits] = useState<SizeLimits>(() => loadLimits(DEFAULT_LIMITS))

  useEffect(() => {
    const sync = () => setMode(modeFromHash())
    // A file dropped beside the drop zone would otherwise replace this page with the file.
    const ignore = (e: DragEvent) => e.preventDefault()
    window.addEventListener('hashchange', sync)
    window.addEventListener('dragover', ignore)
    window.addEventListener('drop', ignore)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('dragover', ignore)
      window.removeEventListener('drop', ignore)
    }
  }, [])

  function changeLimits(next: SizeLimits) {
    setLimits(next)
    saveLimits(next)
  }
  const openCbom = (run: Omit<CbomRun, 'id'>) => setCbom(previous => ({ ...run, id: previous.id + 1 }))

  return (
    <>
      <TrustHeader />
      <nav className="modes no-print" aria-label="작업 선택">
        <div className="wrap">
          {TABS.map(tab => (
            <a key={tab.id} href={'#' + tab.id} aria-current={mode === tab.id ? 'page' : undefined}>
              <strong>{tab.label}</strong>
              <span>{tab.hint}</span>
            </a>
          ))}
        </div>
      </nav>
      <main>
        <div hidden={mode !== 'code'}>
          <CodeMode run={code} onRun={setCode} onSend={run => {
            openCbom({ kind: 'scan', label: run.label, json: JSON.stringify(generateCbom(run.result)) })
            location.hash = 'cbom'
            document.querySelector('.modes')?.scrollIntoView()
          }} />
        </div>
        <div hidden={mode !== 'cbom'}>
          <CbomMode run={cbom} onRun={openCbom} limits={limits} onLimits={changeLimits} />
        </div>
      </main>
    </>
  )
}
