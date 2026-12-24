import { useMemo } from 'react'
import type { ExclusionReason, ScanResult, SourceFile } from '../engine'
import { EXCLUSIONS, rejectedCandidates } from './model'
import type { RejectedCandidate } from './model'
import { Section, useCapped } from './ui'

function ReasonGroup({ reason, items }: { reason: ExclusionReason, items: RejectedCandidate[] }) {
  const { shown, more } = useCapped(items, 8)
  return (
    <li className="reason">
      <div className="reason-head">
        <strong>{EXCLUSIONS[reason].label} <span className="count">{items.length.toLocaleString('ko-KR')}건</span></strong>
        <span>{EXCLUSIONS[reason].why}</span>
      </div>
      <ul className="tokens">
        {shown.map((item, i) => (
          <li key={i}>
            {item.token && <del>{item.token}</del>}
            <code>{item.path}:{item.line}</code>
          </li>
        ))}
      </ul>
      {more}
    </li>
  )
}

export function Exclusions({ result, files }: { result: ScanResult, files: readonly SourceFile[] }) {
  const groups = useMemo(() => {
    const byReason = new Map<ExclusionReason, RejectedCandidate[]>()
    for (const item of rejectedCandidates(files, result.exclusions)) {
      const group = byReason.get(item.reason)
      if (group) group.push(item)
      else byReason.set(item.reason, [item])
    }
    return [...byReason]
  }, [result, files])

  return (
    <Section id="exclusions-title" title={`오탐으로 보고 뺀 후보 ${result.excludedFalsePositives.toLocaleString('ko-KR')}건`}
      lead={groups.length
        ? '단어만 찾는 검색이라면 결과에 섞였을 항목입니다. 뺀 이유와 위치를 모두 남기니, 빠지면 안 되는 것이 있는지 확인하세요.'
        : '이 입력에는 이름만 비슷한 단어나 주석 속 알고리즘이 없어 뺀 후보가 없습니다.'}>
      {groups.length > 0 && (
        <ul className="reasons">
          {groups.map(([reason, items]) => <ReasonGroup key={reason} reason={reason} items={items} />)}
        </ul>
      )}
    </Section>
  )
}
