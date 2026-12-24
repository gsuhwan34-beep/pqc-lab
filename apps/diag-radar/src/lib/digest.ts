import { EDITION, STORIES } from '../data/news';

export const SUMMARY = [
  '국내에서는 이스트시큐리티가 12월 10일, 라온시큐어가 12월 23일에 무료 도구를 내놨습니다. 앞의 것은 바로 내려받고, 뒤의 것은 신청해야 씁니다.',
  '오픈소스 CBOMkit은 서버 없이 명령어 하나로 쓰는 3.0 베타를 공개했습니다.',
  '12월 21일 공개된 실험에서는 여러 도구가 이미 적용된 PQC를 찾지 못했습니다. “PQC 없음”은 도구가 못 본 결과일 수 있습니다.',
] as const;

/** 메신저에 그대로 붙여 넣을 수 있는 글. 서식 기호 없이 줄바꿈만 쓴다. */
export function buildDigest(pageUrl?: string): string {
  const lines = [
    `${EDITION.title} (${EDITION.asOfText})`,
    '',
    ...SUMMARY.map((s, i) => `${i + 1}. ${s}`),
    '',
    '주요 소식',
    ...STORIES.flatMap((s) => [`- ${s.dateText} ${s.kicker}: ${s.title}`, `  ${s.sources[0]?.url ?? ''}`]),
    '',
    '공개 자료 조사이며, 직접 설치해 돌려 본 도구는 없습니다.',
  ];
  if (pageUrl) lines.push(`전체 보기: ${pageUrl}`);
  return lines.join('\n');
}
