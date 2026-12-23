import type { LayerId } from './data';

export type Lang = 'en' | 'ko';
export const LANGS: Record<Lang, string> = { en: 'English', ko: '한국어' };

const NAME_FIX: Record<Lang, Record<string, string>> = {
  en: { HK: 'Hong Kong', MO: 'Macao', MM: 'Myanmar', PS: 'Palestine', CD: 'DR Congo', CG: 'Congo' },
  ko: { HK: '홍콩', MO: '마카오', PS: '팔레스타인', KR: '한국' },
};
const names: Record<Lang, Intl.DisplayNames> = {
  en: new Intl.DisplayNames('en', { type: 'region' }),
  ko: new Intl.DisplayNames('ko', { type: 'region' }),
};
export const countryName = (cc: string, lang: Lang) => NAME_FIX[lang][cc] ?? names[lang].of(cc) ?? cc;

export interface Facts { min: string; unplaced: number; cloudflare: number; noCdn: number; when: string; traffic: string }
type DeviceState = 'ready' | 'notReady' | 'unknown' | 'checking';
type Rows = [string, string][];

interface LayerCopy {
  tab: string;
  caption: (c: string) => string;
  question: string;
  define: (f: Facts) => Rows;
  tweet: (c: string, rank: number, n: number, pct: string) => string;
}

export interface Copy {
  title: string;
  lede: string;
  layers: Record<LayerId, LayerCopy>;
  rank: (r: number) => string;
  of: (n: number) => string;
  device: string;
  deviceState: Record<DeviceState, string>;
  deviceNote: Record<DeviceState, string>;
  whatDevice: string;
  defineDevice: Rows;
  mapShows: string;
  zoomIn: string;
  zoomOut: string;
  zoomReset: string;
  zoomHint: string;
  share: string;
  post: string;
  save: string;
  copyLink: string;
  copied: string;
  highest: string;
  lowest: string;
  next: string;
  around: (c: string) => string;
  all: (n: number) => string;
  noData: string;
  empty: string;
  table: [string, string, string];
  country: string;
  language: string;
  compare: string;
  compareWith: string;
  worldIndustries: string;
  worldIndustriesNote: (avg: string) => string;
  industries: Record<string, string>;
  worldSystems: string;
  worldSystemsNote: string;
  sourceSites: (w: string) => string;
  sourceTraffic: (w: string) => string;
}

export const COPY: Record<Lang, Copy> = {
  en: {
    title: 'Quantum readiness in',
    lede: 'Quantum computers could break today’s encryption. See who has started switching.',
    layers: {
      sites: {
        tab: 'Websites', caption: c => `Websites in ${c} that support post-quantum encryption`, question: 'What counts as a website?',
        tweet: (c, r, n, p) => `${c} ranks #${r} of ${n} for quantum-ready websites (${p}%). Where is your country?`,
        define: f => [
          ['Which sites', 'The 1 million most visited websites in the world (Tranco list), scanned by GeoTrust.'],
          ['Which country', `GeoTrust works it out from the domain ending, the contact details on the site and an AI classifier. ${f.unplaced}% of sites could not be placed and are left out.`],
          ['Ready', 'The server offers a post-quantum key exchange, such as X25519MLKEM768, when a browser connects.'],
          ['Not covered', 'Certificates, stored data and the servers behind a CDN. A site that is not ready is not broken today.'],
          ['Why it varies', `Mostly where sites are hosted. ${f.cloudflare}% of sites behind Cloudflare are ready, against ${f.noCdn}% of sites with no CDN.`],
          ['Ranking', `Countries with at least ${f.min} scanned sites. Close neighbours can be a tie: 1,000 sites give a margin of about 3 points.`],
          ['When', `A snapshot of ${f.when}, not a live count.`],
        ],
      },
      phones: {
        tab: 'Phones', caption: c => `Visits from phones and tablets in ${c} that use post-quantum encryption`, question: 'What counts as a phone?',
        tweet: (c, r, n, p) => `${c} ranks #${r} of ${n} for quantum-ready phones (${p}%). Where is your country?`,
        define: f => trafficEn('Phones and tablets, recognised from what the browser says about itself.', f),
      },
      computers: {
        tab: 'Computers', caption: c => `Visits from computers in ${c} that use post-quantum encryption`, question: 'What counts as a computer?',
        tweet: (c, r, n, p) => `${c} ranks #${r} of ${n} for quantum-ready computers (${p}%). Where is your country?`,
        define: f => trafficEn('Laptops and desktops, recognised from what the browser says about itself.', f),
      },
      tls13: {
        tab: 'TLS 1.3', caption: c => `Websites in ${c} on TLS 1.3, the version post-quantum encryption needs`, question: 'Why does TLS 1.3 matter?',
        tweet: (c, r, n, p) => `${p}% of websites in ${c} are on TLS 1.3, the step before quantum-ready (#${r} of ${n}).`,
        define: f => [
          ['The link', 'Post-quantum key exchange only works on TLS 1.3. A site on an older version has to upgrade first.'],
          ['Reading it', 'The gap between this map and the Websites map is sites that have the right version but have not switched.'],
          ['Same sites', `The same websites, country rules and date as the Websites map (${f.when}).`],
        ],
      },
      cdn: {
        tab: 'Behind a CDN', caption: c => `Websites in ${c} served through a CDN such as Cloudflare`, question: 'What does a CDN have to do with it?',
        tweet: (c, r, n, p) => `${p}% of websites in ${c} sit behind a CDN, the main reason sites become quantum-ready (#${r} of ${n}).`,
        define: f => [
          ['CDN', 'A network that stands in front of a website and answers visitors for it, such as Cloudflare, Akamai or CloudFront.'],
          ['The link', `Many CDNs switch post-quantum encryption on for every customer. ${f.cloudflare}% of sites behind Cloudflare are ready, against ${f.noCdn}% with no CDN.`],
          ['Caution', 'This protects the stretch from the visitor to the CDN. The stretch from the CDN to the website’s own server is not measured.'],
          ['Same sites', `The same websites, country rules and date as the Websites map (${f.when}).`],
        ],
      },
    },
    rank: r => `#${r}`,
    of: n => `of ${n}`,
    device: 'This device',
    deviceState: { ready: 'Ready', notReady: 'Not yet', unknown: 'Unknown', checking: 'Checking' },
    deviceNote: { ready: 'checked just now', notReady: 'checked just now', unknown: 'the check was blocked', checking: '' },
    whatDevice: 'How is my device checked?',
    defineDevice: [
      ['The check', 'Your browser opens one connection to Cloudflare, which reports the key exchange it used. Cloudflare sees your IP address, as any website does. We store nothing.'],
      ['Ready', 'This browser already uses post-quantum key exchange with sites that support it.'],
      ['Not yet', 'Usually an old browser, or an antivirus or company network that opens encrypted traffic.'],
    ],
    mapShows: 'Map shows',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    zoomReset: 'Show the whole world',
    zoomHint: 'Ctrl + scroll to zoom, drag to move',
    share: 'Share',
    post: 'Post on X',
    save: 'Save image',
    copyLink: 'Copy link',
    copied: 'Copied',
    highest: 'Highest',
    lowest: 'Lowest',
    next: 'Next',
    around: c => `Around ${c}`,
    all: n => `All ${n} countries`,
    noData: 'Too little data',
    empty: 'The data did not load. Reload the page to try again.',
    table: ['#', 'Country', 'Share'],
    country: 'Country',
    language: 'Language',
    compare: 'Compare',
    compareWith: 'Compare with',
    worldIndustries: 'Websites by industry, worldwide',
    worldIndustriesNote: avg => `Share that support post-quantum encryption. All websites: ${avg}%.`,
    industries: {},
    worldSystems: 'Devices by system, worldwide',
    worldSystemsNote: 'Share of visits that use post-quantum encryption. Counts only visits whose system Cloudflare could identify, so do not compare these with the maps above.',
    sourceSites: w => `Websites: GeoTrust Research, The State of SSL/TLS, ${w} (CC BY 4.0)`,
    sourceTraffic: w => `Phones, computers and systems: Cloudflare Radar, ${w} (CC BY-NC 4.0)`,
  },
  ko: {
    title: '양자컴퓨터 대비',
    lede: '양자컴퓨터는 지금의 암호를 풀 수 있습니다. 어느 나라가 먼저 바꾸고 있을까요?',
    layers: {
      sites: {
        tab: '웹사이트', caption: c => `${c} 웹사이트 중 양자내성암호를 지원하는 비율`, question: '웹사이트는 무엇을 센 건가요?',
        tweet: (c, r, n, p) => `양자컴퓨터에 대비한 웹사이트 비율, ${c} ${n}개국 중 ${r}위 (${p}%)`,
        define: f => [
          ['어떤 사이트', '전 세계에서 방문이 많은 웹사이트 100만 곳(Tranco 목록)을 GeoTrust가 검사했습니다.'],
          ['나라 기준', `GeoTrust가 도메인 끝자리, 사이트에 적힌 연락처, AI 분류로 정했습니다. ${f.unplaced}%는 나라를 정하지 못해 빠졌습니다.`],
          ['대비됨', '브라우저가 접속할 때 서버가 X25519MLKEM768 같은 양자내성 키 교환을 지원한다는 뜻입니다.'],
          ['재지 않은 것', '인증서, 저장된 데이터, CDN 뒤의 서버는 보지 않았습니다. 대비되지 않았다고 지금 뚫린다는 뜻은 아닙니다.'],
          ['차이가 나는 이유', `사이트를 어디에 올렸는지가 큽니다. Cloudflare를 쓰는 사이트는 ${f.cloudflare}%, CDN이 없는 사이트는 ${f.noCdn}%가 대비됐습니다.`],
          ['순위', `검사한 사이트가 ${f.min}곳 이상인 나라만 넣었습니다. 1,000곳이면 오차가 약 3%p라, 바로 옆 순위끼리는 차이가 없을 수 있습니다.`],
          ['시점', `${f.when} 기준입니다. 실시간 집계가 아닙니다.`],
        ],
      },
      phones: {
        tab: '폰', caption: c => `${c}의 폰·태블릿 접속 중 양자내성암호를 쓰는 비율`, question: '폰은 무엇을 센 건가요?',
        tweet: (c, r, n, p) => `양자컴퓨터에 대비한 폰 비율, ${c} ${n}개국 중 ${r}위 (${p}%)`,
        define: f => trafficKo('스마트폰과 태블릿입니다. 브라우저가 스스로 알려주는 기기 정보로 구분합니다.', f),
      },
      computers: {
        tab: 'PC', caption: c => `${c}의 PC 접속 중 양자내성암호를 쓰는 비율`, question: 'PC는 무엇을 센 건가요?',
        tweet: (c, r, n, p) => `양자컴퓨터에 대비한 PC 비율, ${c} ${n}개국 중 ${r}위 (${p}%)`,
        define: f => trafficKo('노트북과 데스크톱입니다. 브라우저가 스스로 알려주는 기기 정보로 구분합니다.', f),
      },
      tls13: {
        tab: 'TLS 1.3', caption: c => `${c} 웹사이트 중 양자내성암호에 필요한 TLS 1.3을 쓰는 비율`, question: 'TLS 1.3이 왜 중요한가요?',
        tweet: (c, r, n, p) => `양자 대비의 전 단계인 TLS 1.3을 쓰는 웹사이트, ${c} ${n}개국 중 ${r}위 (${p}%)`,
        define: f => [
          ['관계', '양자내성 키 교환은 TLS 1.3에서만 됩니다. 옛 버전을 쓰는 사이트는 버전부터 올려야 합니다.'],
          ['읽는 법', '이 지도와 웹사이트 지도의 차이가, 버전은 갖췄지만 아직 바꾸지 않은 사이트입니다.'],
          ['같은 사이트', `웹사이트 지도와 사이트, 나라 기준, 시점(${f.when})이 같습니다.`],
        ],
      },
      cdn: {
        tab: 'CDN 사용', caption: c => `${c} 웹사이트 중 Cloudflare 같은 CDN을 거치는 비율`, question: 'CDN이 무슨 상관인가요?',
        tweet: (c, r, n, p) => `양자 대비를 가장 크게 좌우하는 CDN 사용률, ${c} ${n}개국 중 ${r}위 (${p}%)`,
        define: f => [
          ['CDN', '웹사이트 앞에서 방문자를 대신 맞는 중계망입니다. Cloudflare, Akamai, CloudFront 등이 있습니다.'],
          ['관계', `고객 사이트 전체에 양자내성암호를 한꺼번에 켜 주는 CDN이 많습니다. Cloudflare를 쓰는 사이트는 ${f.cloudflare}%, CDN이 없는 사이트는 ${f.noCdn}%가 대비됐습니다.`],
          ['주의', '방문자에서 CDN까지의 구간만 보호됩니다. CDN에서 원래 서버까지의 구간은 재지 않았습니다.'],
          ['같은 사이트', `웹사이트 지도와 사이트, 나라 기준, 시점(${f.when})이 같습니다.`],
        ],
      },
    },
    rank: r => `${r}위`,
    of: n => `/ ${n}개국`,
    device: '지금 이 기기',
    deviceState: { ready: '대비됨', notReady: '아직', unknown: '확인 불가', checking: '확인 중' },
    deviceNote: { ready: '방금 확인', notReady: '방금 확인', unknown: '확인이 차단됨', checking: '' },
    whatDevice: '내 기기는 어떻게 확인하나요?',
    defineDevice: [
      ['확인 방법', '브라우저가 Cloudflare에 한 번 접속하고, 어떤 키 교환을 썼는지 돌려받습니다. 다른 웹사이트처럼 Cloudflare는 IP 주소를 봅니다. 저희는 아무것도 저장하지 않습니다.'],
      ['대비됨', '이 브라우저는 지원하는 사이트와 이미 양자내성 키 교환을 쓰고 있습니다.'],
      ['아직', '브라우저가 오래됐거나, 백신이나 회사 네트워크가 암호화된 통신을 열어 보는 경우가 많습니다.'],
    ],
    mapShows: '지도에 표시',
    zoomIn: '확대',
    zoomOut: '축소',
    zoomReset: '세계 전체 보기',
    zoomHint: 'Ctrl + 스크롤로 확대, 끌어서 이동',
    share: '공유',
    post: 'X에 올리기',
    save: '이미지 저장',
    copyLink: '링크 복사',
    copied: '복사됨',
    highest: '상위',
    lowest: '하위',
    next: '그다음',
    around: c => `${c} 주변`,
    all: n => `${n}개국 전체 보기`,
    noData: '자료 부족',
    empty: '자료를 불러오지 못했습니다. 새로고침해 주세요.',
    table: ['순위', '나라', '비율'],
    country: '나라',
    language: '언어',
    compare: '나라 비교',
    compareWith: '비교할 나라',
    worldIndustries: '업종별 웹사이트 (전 세계)',
    worldIndustriesNote: avg => `양자내성암호를 지원하는 비율입니다. 전체 평균은 ${avg}%입니다.`,
    industries: {
      'News & Publishing': '뉴스·출판', 'Cloud & Infrastructure': '클라우드·인프라', 'Software & Internet': '소프트웨어·인터넷', 'Media & Social': '미디어·소셜',
      'Gaming & Gambling': '게임·도박', Finance: '금융', Education: '교육', 'Travel & Local': '여행·지역', 'E-commerce & Retail': '쇼핑·유통', Adult: '성인',
      Government: '정부', Healthcare: '의료', Telecom: '통신',
    },
    worldSystems: '운영체제별 기기 (전 세계)',
    worldSystemsNote: '접속 중 양자내성암호를 쓰는 비율입니다. Cloudflare가 운영체제를 알아낸 접속만 세기 때문에 위 지도의 숫자와 비교하면 안 됩니다.',
    sourceSites: w => `웹사이트: GeoTrust Research, The State of SSL/TLS, ${w} (CC BY 4.0)`,
    sourceTraffic: w => `폰·PC·운영체제: Cloudflare Radar, ${w} (CC BY-NC 4.0)`,
  },
};

function trafficEn(device: string, f: Facts): Rows {
  return [
    ['Which devices', device],
    ['What is counted', 'Encrypted web requests that reach sites on Cloudflare and look human. It counts requests, not people or devices. Sites elsewhere are not seen.'],
    ['Which country', 'Where the IP address is located. A VPN moves it.'],
    ['What it shows', 'Mainly how up to date browsers are, because Cloudflare already supports post-quantum encryption on its side.'],
    ['Ranking', 'The 150 countries and territories with the most visits. Places where phones or computers are under 5% of visits are left out, because that points to automated traffic.'],
    ['When', `${f.traffic}, not a live count.`],
  ];
}

function trafficKo(device: string, f: Facts): Rows {
  return [
    ['어떤 기기', device],
    ['무엇을 셌나', 'Cloudflare를 쓰는 사이트로 들어온 암호화 접속 중 사람으로 보이는 것입니다. 사람이나 기기 수가 아니라 요청 수이고, 다른 사이트는 보이지 않습니다.'],
    ['나라 기준', 'IP 주소의 위치입니다. VPN을 쓰면 달라집니다.'],
    ['무엇을 뜻하나', '주로 브라우저가 얼마나 최신인지를 보여줍니다. Cloudflare 쪽은 이미 양자내성암호를 지원하기 때문입니다.'],
    ['순위', '접속이 가장 많은 150개 나라와 지역입니다. 폰이나 PC 한쪽이 접속의 5% 미만인 곳은 자동 접속이 의심돼 뺐습니다.'],
    ['시점', `${f.traffic} 기준입니다. 실시간 집계가 아닙니다.`],
  ];
}
