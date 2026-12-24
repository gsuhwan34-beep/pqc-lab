import { useEffect, useState } from 'react'

/** Requests the browser itself recorded after this page finished starting. */
function useRequestCount(): number {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (typeof PerformanceObserver === 'undefined') return
    const start = performance.now()
    const observer = new PerformanceObserver(list => {
      const added = list.getEntries().filter(e => e.startTime > start && /^(?:https?|wss?):/.test(e.name)).length
      if (added) setCount(n => n + added)
    })
    observer.observe({ type: 'resource' })
    return () => observer.disconnect()
  }, [])
  return count
}

export function TrustHeader() {
  const requests = useRequestCount()
  return (
    <header className="masthead no-print">
      <div className="wrap masthead-grid">
        <div>
          <p className="brand">PQC-Scout</p>
          <h1>내 코드에서 양자내성암호로 바꿀 곳을 찾습니다</h1>
          <p className="masthead-lead">
            폴더를 고르면 브라우저가 이 PC 안에서 읽고, RSA·ECC·KCDSA 같은 암호 사용 위치를 짚어 줍니다.
            결과는 암호 자재 명세(CBOM)로 저장합니다.
          </p>
        </div>
        <div className="trust">
          <dl>
            <div>
              <dt>설치 없음</dt>
              <dd>Windows에서도 WSL이나 CLI 없이 바로 씁니다.</dd>
            </div>
            <div>
              <dt>서버 전송 0</dt>
              <dd>
                페이지를 연 뒤 요청 <strong className="meter" aria-live="polite">{requests}건</strong>
              </dd>
            </div>
            <div>
              <dt>100% 브라우저 로컬 분석</dt>
              <dd>인터넷을 끊어도 그대로 동작합니다.</dd>
            </div>
          </dl>
          <details>
            <summary>직접 확인하는 방법</summary>
            <ul>
              <li>F12 개발자 도구의 네트워크 탭을 연 채 검사해 보세요. 새 요청이 생기지 않습니다.</li>
              <li>페이지를 연 다음 인터넷을 끊고 검사해도 결과가 같습니다.</li>
              <li>배포된 페이지에는 외부 연결을 막는 보안 정책(CSP connect-src 'none')이 들어 있습니다.</li>
              <li>위 숫자는 브라우저가 기록한 요청 수입니다. 처음에 페이지 파일을 내려받은 통신은 세지 않습니다.</li>
              <li>브라우저에 기억하는 값은 크기 한도 세 개뿐입니다. 코드와 CBOM 내용은 저장하지 않습니다.</li>
            </ul>
          </details>
        </div>
      </div>
    </header>
  )
}
