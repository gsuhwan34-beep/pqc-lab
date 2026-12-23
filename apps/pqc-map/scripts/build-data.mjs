// GeoTrust "State of SSL/TLS" aggregates (CC BY 4.0) -> the small JSON the app reads.
// Usage: node scripts/build-data.mjs <edition, e.g. 2026-10> [path to an already downloaded aggregates.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import iso from 'i18n-iso-countries';

iso.registerLocale(createRequire(import.meta.url)('i18n-iso-countries/langs/en.json'));
const ALIAS = { Moldova: 'MD', Kosovo: 'XK' };
const MIN_SITES = 1000;

const [edition, file] = process.argv.slice(2);
if (!/^\d{4}-\d{2}$/.test(edition ?? '')) throw new Error('Pass the edition, for example 2026-10');
const page = `https://www.geotrust.com/research/state-of-ssl/${edition}`;
const raw = file
  ? JSON.parse(readFileSync(file, 'utf8'))
  : await fetch(`${page}/data/aggregates.json`).then(r => { if (!r.ok) throw new Error(`GeoTrust answered ${r.status}`); return r.json(); });
if (raw.runId !== edition) throw new Error(`File is edition ${raw.runId}, not ${edition}`);

const { slices, n: scanned, count: readyTotal } = raw.measures.pqc;
const byCountry = id => raw.measures[id].slices.country;
const round = v => Math.round(v * 1000 + 1e-6) / 10;
const placed = Object.entries(slices.country).filter(([name]) => !['Unknown', 'Other'].includes(name));
const countries = placed.map(([name, { n, count }]) => {
  const cc = ALIAS[name] ?? iso.getAlpha2Code(name, 'en');
  if (!cc) throw new Error(`No country code for "${name}"`);
  const share = id => round(byCountry(id)[name].count / byCountry(id)[name].n);
  return { cc, sites: n, pct: round(count / n), tls13: share('tls13'), cdn: share('cdnFronted'), ranked: n >= MIN_SITES };
}).sort((a, b) => b.pct - a.pct || a.cc.localeCompare(b.cc));
if (new Set(countries.map(c => c.cc)).size !== countries.length) throw new Error('Two names map to one country code');

const share = ({ n, count }) => Math.round((100 * count) / n);
const out = {
  edition, source: `${page.slice(0, page.lastIndexOf('/'))}/post-quantum`, minSites: MIN_SITES, scanned, average: round(readyTotal / scanned),
  unplaced: Math.round(100 * (1 - placed.reduce((s, [, v]) => s + v.n, 0) / scanned)),
  behindCloudflare: share(slices.edgeProvider.cloudflare), withoutCdn: share(slices.edgeProvider.none),
  industries: Object.entries(slices.industry).filter(([id]) => id !== 'Other').map(([id, { n, count }]) => ({ id, pct: round(count / n), sites: n })).sort((x, y) => y.pct - x.pct),
  countries,
};
writeFileSync(new URL('../public/data/latest.json', import.meta.url), `${JSON.stringify(out)}\n`);
const ranked = countries.filter(c => c.ranked);
console.log(`${edition}: ${countries.length} countries, ${ranked.length} ranked, South Korea #${ranked.findIndex(c => c.cc === 'KR') + 1}, unplaced ${out.unplaced}%, Cloudflare ${out.behindCloudflare}%, no CDN ${out.withoutCdn}%`);
