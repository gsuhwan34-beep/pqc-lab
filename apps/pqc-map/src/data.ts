export type LayerId = 'sites' | 'phones' | 'computers' | 'tls13' | 'cdn';
export const LAYERS: LayerId[] = ['sites', 'phones', 'computers', 'tls13', 'cdn'];

/** Written by scripts/build-data.mjs from GeoTrust Research. */
export interface SitesData {
  edition: string;
  source: string;
  minSites: number;
  scanned: number;
  average: number;
  unplaced: number;
  behindCloudflare: number;
  withoutCdn: number;
  industries: { id: string; pct: number; sites: number }[];
  countries: { cc: string; sites: number; pct: number; tls13: number; cdn: number; ranked: boolean }[];
}

/** Written by scripts/build-traffic.mjs from Cloudflare Radar. Optional: the app works without it. */
export interface TrafficData {
  from: string;
  to: string;
  world: { phones: number; computers: number };
  systems: { id: string; pct: number }[];
  countries: { cc: string; phones: number | null; computers: number | null; ranked: boolean }[];
}

export interface Entry {
  cc: string;
  pct: number;
  ranked: boolean;
  sites?: number;
}

export interface Layer {
  list: Entry[];
  byCode: Map<string, Entry>;
  rank: Map<string, number>;
  scale: [number, number];
}

/** Ranked countries only, highest first. Equal percentages share a rank. */
export function toLayer(entries: Entry[]): Layer {
  const list = entries.filter(c => c.ranked).sort((a, b) => b.pct - a.pct || a.cc.localeCompare(b.cc));
  const rank = new Map<string, number>();
  list.forEach((c, i) => rank.set(c.cc, i > 0 && list[i - 1].pct === c.pct ? rank.get(list[i - 1].cc)! : i + 1));
  const values = list.map(c => c.pct);
  const lo = Math.max(0, Math.floor(Math.min(...values) / 5) * 5);
  const hi = Math.min(100, Math.ceil(Math.max(...values) / 5) * 5);
  return { list, byCode: new Map(entries.map(c => [c.cc, c])), rank, scale: [lo, Math.max(hi, lo + 5)] };
}

export function buildLayers(sites: SitesData, traffic: TrafficData | null): Partial<Record<LayerId, Layer>> {
  const pick = (key: 'pct' | 'tls13' | 'cdn') => toLayer(sites.countries.map(c => ({ cc: c.cc, pct: c[key], ranked: c.ranked, sites: c.sites })));
  const out: Partial<Record<LayerId, Layer>> = { sites: pick('pct'), tls13: pick('tls13'), cdn: pick('cdn') };
  if (traffic) {
    for (const key of ['phones', 'computers'] as const) {
      const entries = traffic.countries.flatMap(c => (c[key] === null ? [] : [{ cc: c.cc, pct: c[key], ranked: c.ranked }]));
      if (entries.some(e => e.ranked)) out[key] = toLayer(entries);
    }
  }
  return out;
}

/** Five rows centred on a country, never overlapping the top five. */
export function around(list: Entry[], cc: string, size = 5): Entry[] {
  const at = list.findIndex(c => c.cc === cc);
  const last = Math.max(0, list.length - size);
  const from = at < 0 ? last : Math.min(last, Math.max(Math.min(size, last), at - Math.floor(size / 2)));
  return list.slice(from, from + size);
}

const STOPS: [number, number, number][] = [[184, 64, 42], [221, 138, 104], [236, 217, 184], [143, 191, 163], [31, 115, 85]];

export function color(pct: number, [lo, hi]: [number, number]): string {
  const t = Math.min(1, Math.max(0, (pct - lo) / (hi - lo))) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(t));
  return `rgb(${[0, 1, 2].map(k => Math.round(STOPS[i][k] + (STOPS[i + 1][k] - STOPS[i][k]) * (t - i))).join(',')})`;
}

export const GRADIENT = `linear-gradient(90deg,${STOPS.map(s => `rgb(${s.join(',')})`).join(',')})`;

export async function loadJson<T extends { countries: unknown[] }>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
    const m = (await r.json()) as T;
    return m.countries?.length ? m : null;
  } catch {
    return null;
  }
}
