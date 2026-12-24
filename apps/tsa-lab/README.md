# TSA 장기 무결성 랩

이 디렉터리에서 `npm ci`, `npm test`, `npm run build`를 실행합니다. `dist/index.html`을 더블클릭하거나 개발 중에는 `npm run dev`로 엽니다.

시점확인기관(TSA)의 타임스탬프를 장기 보관하는 세 가지 시나리오를 비교합니다. 발급 해와 보관 종료 해는 갱신에서 제외합니다. 정기 갱신이 늦으면 가정 시점 1년 전의 추가 갱신을 선택할 수 있습니다. 기존 증거는 신뢰할 수 있을 때 검증한다는 전제입니다.

토큰 크기는 TSA 서명, 인증서 한두 장, 구조 추정치 600 B를 합산합니다. 전체 용량은 매년 같은 수를 발급하고 모든 발급분이 같은 경과 연수에 갱신한다고 가정합니다. 실제 서비스의 저장량이나 비용, 법적 효력, 특정 연도의 양자컴퓨터 등장을 예측하지 않습니다.

[시점 확인 프로토콜](https://www.rfc-editor.org/rfc/rfc3161.html) · [장기 증거 갱신](https://www.rfc-editor.org/rfc/rfc4998.html) · [ML-DSA](https://csrc.nist.gov/pubs/fips/204/final) · [SLH-DSA](https://csrc.nist.gov/pubs/fips/205/final)
