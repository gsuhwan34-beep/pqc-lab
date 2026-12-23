import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import published from '../public/data/latest.json';
import { LAYERS, around, buildLayers, color, toLayer, type Entry, type TrafficData } from './data';
import { parseTrace } from './device';
import map from './generated/map.json';
import { COPY, countryName } from './i18n';
import { HOME, MAX, centerOn, clamp, zoomAt } from './zoom';

const e = (cc: string, pct: number, ranked = true): Entry => ({ cc, pct, ranked });
const shapes = map.countries as unknown as Record<string, { at: number[]; d?: string; dot?: boolean }>;

describe('layers', () => {
  it('sorts, leaves unranked countries out and lets ties share a rank', () => {
    const r = toLayer([e('AA', 40), e('BB', 60), e('CC', 60), e('DD', 99, false), e('EE', 20)]);
    expect(r.list.map(x => x.cc)).toEqual(['BB', 'CC', 'AA', 'EE']);
    expect([...r.rank.values()]).toEqual([1, 1, 3, 4]);
    expect(r.byCode.has('DD')).toBe(true);
    expect(r.scale).toEqual([20, 60]);
  });
  it('keeps the second list clear of the top five and inside the ranking', () => {
    const list = Array.from({ length: 30 }, (_, i) => e(`C${i}`, 90 - i));
    const at = (cc: string) => around(list, cc).map(x => x.cc);
    expect(at('C0')).toEqual(['C5', 'C6', 'C7', 'C8', 'C9']);
    expect(at('C15')).toEqual(['C13', 'C14', 'C15', 'C16', 'C17']);
    expect(at('C29')).toEqual(['C25', 'C26', 'C27', 'C28', 'C29']);
  });
  it('clamps colours to the scale', () => {
    expect(color(0, [20, 60])).toBe(color(20, [20, 60]));
    expect(color(100, [20, 60])).toBe('rgb(31,115,85)');
  });
  it('works without traffic data and adds two layers with it', () => {
    expect(Object.keys(buildLayers(published, null)).sort()).toEqual(['cdn', 'sites', 'tls13']);
    const traffic: TrafficData = { from: '', to: '', world: { phones: 1, computers: 1 }, systems: [], countries: [{ cc: 'KR', phones: 70, computers: null, ranked: true }, { cc: 'JP', phones: 60, computers: 80, ranked: true }] };
    const l = buildLayers(published, traffic);
    expect(l.phones!.rank.get('KR')).toBe(1);
    expect(l.computers!.byCode.has('KR')).toBe(false);
  });
});

describe('published data', () => {
  it('has sane numbers and a place on the map for every country', () => {
    for (const x of published.countries) {
      expect(shapes[x.cc], x.cc).toBeDefined();
      for (const v of [x.pct, x.tls13, x.cdn]) expect(v >= 0 && v <= 100, x.cc).toBe(true);
      expect(x.pct, `${x.cc}: post-quantum needs TLS 1.3`).toBeLessThanOrEqual(x.tls13);
      expect(x.ranked, x.cc).toBe(x.sites >= published.minSites);
    }
  });
  it('matches the figures checked against the source for 2026-10', () => {
    if (published.edition !== '2026-10') return;
    const { list, rank } = buildLayers(published, null).sites!;
    const kr = published.countries.find(x => x.cc === 'KR')!;
    expect(list).toHaveLength(65);
    expect([rank.get('KR'), kr.pct, kr.tls13, kr.cdn]).toEqual([63, 25.8, 69.1, 18.1]);
    expect([list[0].cc, list[0].pct, list.at(-1)!.cc, list.at(-1)!.pct]).toEqual(['ID', 84.4, 'RU', 14.9]);
    expect(published.industries.find(i => i.id === 'Finance')!.pct).toBe(61.4);
  });
  it('has traffic for countries that are on the map', () => {
    const file = new URL('../public/data/traffic.json', import.meta.url);
    if (!existsSync(file)) return;
    const t = JSON.parse(readFileSync(file, 'utf8')) as TrafficData;
    const ranked = t.countries.filter(c => c.ranked);
    expect(ranked.length).toBeGreaterThan(120);
    expect(ranked.length).toBeLessThanOrEqual(150);
    for (const k of ['phones', 'computers'] as const) expect(Math.max(...ranked.map(c => c[k] ?? 0)), `${k}: nobody is near 100%`).toBeLessThan(95);
    for (const c of t.countries) {
      expect(shapes[c.cc], c.cc).toBeDefined();
      for (const v of [c.phones, c.computers]) expect(v === null || (v >= 0 && v <= 100), c.cc).toBe(true);
    }
  });
});

describe('zoom', () => {
  const W = 1000, H = 440;
  it('keeps the point under the cursor in place', () => {
    const v = zoomAt(HOME, 3, 400, 200, W, H);
    expect([(400 - v.x) / v.k, (200 - v.y) / v.k]).toEqual([400, 200]);
  });
  it('never leaves the frame or the zoom range', () => {
    expect(zoomAt(HOME, 0.2, 10, 10, W, H)).toEqual(HOME);
    expect(zoomAt(HOME, 999, 0, 0, W, H).k).toBe(MAX);
    expect(clamp({ k: 2, x: 500, y: -9999 }, W, H)).toEqual({ k: 2, x: 0, y: -H });
    const c = centerOn(4, 5, 5, W, H);
    expect([c.x, c.y].map(Math.abs)).toEqual([0, 0]);
  });
});

describe('device check', () => {
  it('reads the key exchange and country', () => {
    expect(parseTrace('loc=KR\ntls=TLSv1.3\nkex=X25519MLKEM768\n')).toEqual({ state: 'ready', kex: 'X25519MLKEM768', country: 'KR' });
    expect(parseTrace('loc=JP\nkex=X25519').state).toBe('notReady');
    expect(parseTrace('loc=XX\nkex=X25519').country).toBeNull();
    expect(parseTrace('<html>blocked</html>').state).toBe('unknown');
  });
});

describe('map and copy', () => {
  it('has a shape or a dot, and a position inside the frame, for every country', () => {
    for (const [cc, s] of Object.entries(shapes)) {
      expect(Boolean(s.d) !== Boolean(s.dot), cc).toBe(true);
      expect(s.at[0] >= 0 && s.at[0] <= map.w && s.at[1] >= 0 && s.at[1] <= map.h, cc).toBe(true);
      expect(countryName(cc, 'en'), cc).not.toBe(cc);
      expect(countryName(cc, 'ko'), cc).not.toBe(cc);
    }
  });
  it('defines the same terms in both languages, and names every industry in Korean', () => {
    const f = { min: '1,000', unplaced: 1, cloudflare: 2, noCdn: 3, when: 'x', traffic: 'y' };
    for (const id of LAYERS) expect(COPY.ko.layers[id].define(f)).toHaveLength(COPY.en.layers[id].define(f).length);
    expect(COPY.ko.defineDevice).toHaveLength(COPY.en.defineDevice.length);
    for (const i of published.industries) expect(COPY.ko.industries[i.id], i.id).toBeDefined();
  });
});
