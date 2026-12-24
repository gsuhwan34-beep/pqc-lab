import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Risk } from '../engine'
import { RISKS } from './model'

export function RiskPill({ risk }: { risk: Risk }) {
  return <span className={'pill risk-' + risk}>{RISKS[risk].label}</span>
}

export function Section({ id, title, lead, children, className = '' }: {
  id: string, title: string, lead?: ReactNode, children: ReactNode, className?: string
}) {
  return (
    <section className={'section ' + className} aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {lead && <p className="lead">{lead}</p>}
      {children}
    </section>
  )
}

/** True while the browser builds the print layout, so long lists print in full. */
export function usePrinting(): boolean {
  const [printing, setPrinting] = useState(false)
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true))
    const after = () => setPrinting(false)
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [])
  return printing
}

/** Caps long lists on screen and says how many remain. */
export function useCapped<T>(items: readonly T[], step: number): { shown: readonly T[], more: ReactNode } {
  const printing = usePrinting()
  const [limit, setLimit] = useState(step)
  const rest = items.length - limit
  if (printing || rest <= 0) return { shown: items, more: null }
  return {
    shown: items.slice(0, limit),
    more: (
      <button type="button" className="btn more" onClick={() => setLimit(limit + step * 5)}>
        {Math.min(rest, step * 5).toLocaleString('ko-KR')}건 더 보기 (남은 {rest.toLocaleString('ko-KR')}건)
      </button>
    ),
  }
}

export function PrintHeader({ title, source }: { title: string, source: string }) {
  usePrinting() // Re-renders before printing, which refreshes the time below.
  return (
    <div className="print-only print-header">
      <h1>PQC-Scout {title}</h1>
      <p>대상: {source}</p>
      <p>인쇄: {new Date().toLocaleString('ko-KR')} · 브라우저 안에서 분석했으며 파일을 서버로 보내지 않았습니다.</p>
    </div>
  )
}

/** On narrow screens the result sits below the form. Bring it into view after a run. */
export function revealResult(id: string) {
  if (!window.matchMedia('(max-width: 1023px)').matches) return
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' }))
}
