// Cloudflare Radar (CC BY-NC 4.0) -> public/data/traffic.json: post-quantum share of human requests by country, device and system.
// Usage: node scripts/build-traffic.mjs <path to a file holding an API token with Account > Radar > Read>
import { readFileSync, writeFileSync } from 'node:fs';

const token = readFileSync(process.argv[2], 'utf8').trim();
const API = 'https://api.cloudflare.com/client/v4/radar/http';
const RANGE = '28d', RANKED = 150;
const MIN_MIX = 5; // a country whose human visits are almost all phones or all computers is most likely automated traffic
const map = JSON.parse(readFileSync(new URL('../src/generated/map.json', import.meta.url), 'utf8'));
const wait = ms => new Promise(r => setTimeout(r, ms));

async function get(path, params) {
  const q = new URLSearchParams(params);
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`${API}/${path}?${q}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) }).catch(e => ({ ok: false, status: e.name }));
    if (r.ok) { const b = await r.json(); if (b.success) return b.result; throw new Error(JSON.stringify(b.errors)); }
    if (attempt === 5 || (typeof r.status === 'number' && r.status < 500 && r.status !== 429)) throw new Error(`${path} ${q} answered ${r.status}: ${r.text ? (await r.text()).slice(0, 200) : ''}`);
    await wait(2000 * attempt);
  }
}

/** Percentage for several filters in one call; null where Radar has no data. */
async function share(series) {
  const p = [['format', 'json']];
  for (const [name, filter] of Object.entries(series)) p.push(['name', name], ['dateRange', RANGE], ['botClass', 'LIKELY_HUMAN'], ...Object.entries(filter));
  const result = await get('summary/post_quantum', p);
  const value = name => { const v = result[name]?.SUPPORTED; return v === undefined || v === '' ? null : Math.round(Number(v) * 10) / 10; };
  return { values: Object.fromEntries(Object.keys(series).map(n => [n, value(n)])), meta: result.meta };
}

const top = await get('top/locations', { limit: '200', dateRange: RANGE, botClass: 'LIKELY_HUMAN', format: 'json' });
const order = (top.top_0 ?? []).map(x => x.clientCountryAlpha2).filter(cc => map.countries[cc]);
if (order.length < 100) throw new Error(`Only ${order.length} countries came back`);
const world = await share({ phones: { deviceType: 'MOBILE' }, computers: { deviceType: 'DESKTOP' } });
const OS = { Android: 'ANDROID', 'iPhone and iPad': 'IOS', Windows: 'WINDOWS', macOS: 'MACOSX', ChromeOS: 'CHROMEOS', Linux: 'LINUX' };
const systems = [];
for (const [id, os] of Object.entries(OS)) { const { values } = await share({ main: { os } }); if (values.main !== null) systems.push({ id, pct: values.main }); }

const countries = new Array(order.length), odd = [];
let next = 0;
async function worker() {
  while (next < order.length) {
    const i = next++, cc = order[i];
    const { values } = await share({ phones: { deviceType: 'MOBILE', location: cc }, computers: { deviceType: 'DESKTOP', location: cc } });
    const mix = (await get('summary/device_type', [['format', 'json'], ['name', 'mix'], ['dateRange', RANGE], ['botClass', 'LIKELY_HUMAN'], ['location', cc]])).mix ?? {};
    const natural = Math.min(Number(mix.mobile ?? 0), Number(mix.desktop ?? 0)) >= MIN_MIX;
    if (!natural && i < RANKED) odd.push(`${cc} (${Number(mix.mobile ?? 0).toFixed(1)}% phones)`);
    countries[i] = { cc, ...values, ranked: i < RANKED && natural };
    if (i % 25 === 0) console.log(`${i + 1}/${order.length}`);
    await wait(1200); // four workers, two requests each: well under 1,200 requests in five minutes
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
const range = world.meta.dateRange[0];
const out = { from: range.startTime, to: range.endTime, world: world.values, systems: systems.sort((a, b) => b.pct - a.pct), countries };
writeFileSync(new URL('../public/data/traffic.json', import.meta.url), `${JSON.stringify(out)}\n`);
console.log(`${countries.length} countries, world phones ${out.world.phones}% computers ${out.world.computers}%, South Korea ${JSON.stringify(countries.find(c => c.cc === 'KR'))}`);
console.log('systems', systems.map(s => `${s.id} ${s.pct}`).join(', '), '| no data:', countries.filter(c => c.phones === null || c.computers === null).map(c => c.cc).join(' ') || 'none', '| left out of the ranking:', odd.join(', ') || 'none');
