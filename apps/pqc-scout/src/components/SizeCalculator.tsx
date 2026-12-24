import { useMemo, useState } from 'react'
import { base64Size, calculateSizeImpacts, DEFAULT_LIMITS } from '../engine'
import type { ImportedAsset, LimitCheck, SizeLimits } from '../engine'
import { ARTIFACTS, exceededCount, formatBytes, LIMIT_FIELDS, parseLimit } from './model'
import { Section } from './ui'

const SLIDER_MAX = 24_000
const RSA_2048_SIGNATURE = 256

function LimitControl({ field, value, onChange }: {
  field: (typeof LIMIT_FIELDS)[number], value: number, onChange: (value: number) => void
}) {
  // Holds the text only while it differs from the value in use, for example when empty.
  const [draft, setDraft] = useState<string | null>(null)
  const id = 'limit-' + field.id
  const set = (next: number) => {
    setDraft(null)
    onChange(next)
  }
  return (
    <div className={'limit limit-' + field.id}>
      <label htmlFor={id}><i className="limit-mark" aria-hidden="true" />{field.label} 한도</label>
      <p id={id + '-hint'}>{field.hint}</p>
      <div className="limit-input">
        <input id={id} inputMode="numeric" autoComplete="off" value={draft ?? String(value)}
          aria-invalid={draft !== null} aria-describedby={id + '-hint'}
          onChange={e => {
            const next = parseLimit(e.target.value)
            if (next === null) setDraft(e.target.value)
            else set(next)
          }}
          onBlur={() => setDraft(null)} />
        <span>바이트</span>
      </div>
      <input type="range" className="no-print" min={0} max={SLIDER_MAX} step={16} value={Math.min(value, SLIDER_MAX)}
        aria-label={field.label + ' 한도 조절'} aria-valuetext={value + ' 바이트'} onChange={e => set(Number(e.target.value))} />
      <div className="presets no-print">
        {field.presets.map(([bytes, label]) => (
          <button key={bytes} type="button" aria-pressed={value === bytes} onClick={() => set(bytes)}>{label}</button>
        ))}
      </div>
      {draft !== null && <p className="problem" role="alert">0 이상의 정수를 넣어 주세요. 지금은 {value.toLocaleString('ko-KR')}으로 계산합니다.</p>}
    </div>
  )
}

function Verdict({ label, check }: { label: string, check: LimitCheck }) {
  const state = check.rawExceeded ? 'over' : check.base64Exceeded ? 'half' : 'fits'
  return (
    <td className={'verdict ' + state}>
      <span className="cell-label">{label}</span>
      <strong>{state === 'over' ? '초과' : state === 'half' ? 'Base64만 초과' : '들어감'}</strong>
      {check.rawExceeded && <span>원시 +{formatBytes(check.rawOverBytes)}</span>}
      {check.base64Exceeded && <span>Base64 +{formatBytes(check.base64OverBytes)}</span>}
    </td>
  )
}

export function SizeCalculator({ limits, onLimits, assets }: {
  limits: SizeLimits, onLimits: (limits: SizeLimits) => void, assets: readonly ImportedAsset[]
}) {
  const impacts = useMemo(() => calculateSizeImpacts(limits), [limits])
  const domain = Math.max(...impacts.map(i => i.base64Bytes)) * 1.03
  const percent = (n: number) => (n / domain) * 100 + '%'
  const present = new Set(assets.map(asset => asset.name))
  const isDefault = LIMIT_FIELDS.every(f => limits[f.id] === DEFAULT_LIMITS[f.id])

  return (
    <Section id="sizes-title" className="sizes" title="서명과 키가 지금 자리에 들어갈까요"
      lead={<>
        FIPS 203·204·205에 정해진 크기를 아래 한도와 비교합니다. 지금 쓰는 RSA-2048 서명은 {RSA_2048_SIGNATURE}바이트,
        Base64로 {base64Size(RSA_2048_SIGNATURE)}바이트입니다. 한도는 CBOM에서 읽은 값이 아니니 실제 시스템 값으로 바꿔 보세요.
      </>}>
      <div className="limits">
        {LIMIT_FIELDS.map(field => (
          <LimitControl key={field.id} field={field} value={limits[field.id]} onChange={v => onLimits({ ...limits, [field.id]: v })} />
        ))}
      </div>
      <p className="limit-summary" role="status">
        Base64로 넣으면 6개 중{' '}
        {LIMIT_FIELDS.map((f, i) => (
          <span key={f.id}>{i > 0 && ', '}{f.label} <strong>{exceededCount(impacts, f.id)}개</strong></span>
        ))}가 한도를 넘습니다.
        {!isDefault && <button type="button" className="text-btn no-print" onClick={() => onLimits({ ...DEFAULT_LIMITS })}>처음 한도로 되돌리기</button>}
      </p>
      <table className="size-table">
        <caption className="sr-only">알고리즘별 크기와 한도 초과 여부</caption>
        <thead>
          <tr>
            <th scope="col">알고리즘</th>
            <th scope="col">
              크기 <span className="legend"><i className="key raw" />원시 <i className="key encoded" />Base64</span>
            </th>
            {LIMIT_FIELDS.map(f => (
              <th key={f.id} scope="col"><i className={'limit-mark limit-' + f.id} aria-hidden="true" />{f.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {impacts.map(impact => (
            <tr key={impact.algorithm + impact.artifact}>
              <th scope="row">
                <span className="algo">{impact.algorithm}</span>
                <span className="algo-sub">{ARTIFACTS[impact.artifact]} · {impact.standard}</span>
                {present.has(impact.algorithm) && <span className="present">이 CBOM에 있음</span>}
              </th>
              <td className="bar-cell">
                <div className="bar" aria-hidden="true"
                  title={`${impact.algorithm} ${ARTIFACTS[impact.artifact]}: 원시 ${formatBytes(impact.rawBytes)}, Base64 ${formatBytes(impact.base64Bytes)}`}>
                  <i className="fill encoded" style={{ width: percent(impact.base64Bytes) }} />
                  <i className="fill raw" style={{ width: percent(impact.rawBytes) }} />
                  {LIMIT_FIELDS.map(f => limits[f.id] <= domain && (
                    <i key={f.id} className={'tick limit-' + f.id} style={{ left: percent(limits[f.id]) }} />
                  ))}
                </div>
                <span className="bytes"><b>{formatBytes(impact.rawBytes)}</b> <span>Base64 {formatBytes(impact.base64Bytes)}</span></span>
              </td>
              {LIMIT_FIELDS.map(f => <Verdict key={f.id} label={f.label} check={impact.checks[f.id]} />)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        쿠키와 HTTP 헤더에는 글자만 넣을 수 있어 보통 Base64 크기로 봅니다. 이진 값을 그대로 담는 DB 컬럼은 원시 크기로 보세요.
        이름, 속성, 인증서 체인처럼 함께 붙는 데이터는 계산에 넣지 않았습니다.
      </p>
    </Section>
  )
}
