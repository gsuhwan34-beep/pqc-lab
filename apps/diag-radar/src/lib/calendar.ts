export interface Day {
  iso: string;
  month: number;
  day: number;
}

const DAY_MS = 86_400_000;

export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

/** 시간대에 따라 날짜가 밀리지 않게 전부 UTC로 계산한다. */
const toUtc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export const weekdayOf = (iso: string): string => WEEKDAYS[new Date(toUtc(iso)).getUTCDay()] ?? '';

/** first가 든 주의 일요일부터 last가 든 주의 토요일까지, 한 주씩 묶어 돌려준다. */
export function weeksBetween(first: string, last: string): Day[][] {
  const start = toUtc(first) - new Date(toUtc(first)).getUTCDay() * DAY_MS;
  const end = toUtc(last) + (6 - new Date(toUtc(last)).getUTCDay()) * DAY_MS;
  const weeks: Day[][] = [];
  for (let t = start; t <= end; t += DAY_MS) {
    const d = new Date(t);
    if (d.getUTCDay() === 0) weeks.push([]);
    weeks.at(-1)?.push({ iso: d.toISOString().slice(0, 10), month: d.getUTCMonth() + 1, day: d.getUTCDate() });
  }
  return weeks;
}

export const shortDate = (iso: string): string => {
  const [, m, d] = iso.split('-');
  return `${Number(m)}.${Number(d)}`;
};
