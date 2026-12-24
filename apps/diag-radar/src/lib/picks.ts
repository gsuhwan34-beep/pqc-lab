export const STORAGE_PREFIX = 'diag-radar:';
export const MAX_PICKS = 3;

export type PickResult = { picks: string[]; full: boolean };

/** 이미 골랐으면 빼고, 아니면 더한다. 세 개가 차 있으면 그대로 두고 full로 알린다. */
export function togglePick(picks: readonly string[], id: string): PickResult {
  if (picks.includes(id)) return { picks: picks.filter((p) => p !== id), full: false };
  if (picks.length >= MAX_PICKS) return { picks: [...picks], full: true };
  return { picks: [...picks, id], full: false };
}

/** 저장된 값은 예전 버전이 남긴 것일 수 있으므로 지금 있는 도구만 살린다. */
export function parsePicks(raw: string | null, knownIds: ReadonlySet<string>): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const ids = value.filter((v): v is string => typeof v === 'string' && knownIds.has(v));
    return [...new Set(ids)].slice(0, MAX_PICKS);
  } catch {
    return [];
  }
}

/** 시크릿 창이나 저장소 차단 환경에서는 저장만 포기하고 화면은 그대로 동작한다. */
export function readStore(key: string): string | null {
  try {
    return localStorage.getItem(STORAGE_PREFIX + key);
  } catch {
    return null;
  }
}

export function writeStore(key: string, value: string): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, value);
  } catch {
    // 저장이 막힌 환경
  }
}
