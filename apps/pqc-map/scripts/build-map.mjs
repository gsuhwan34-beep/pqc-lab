// Turns Natural Earth 1:50m into one small JSON of SVG paths keyed by ISO country code.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { geoArea, geoCentroid, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import { presimplify, simplify } from 'topojson-simplify';
import iso from 'i18n-iso-countries';

const require = createRequire(import.meta.url);
const topo = simplify(presimplify(JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'))), 0.012);

const W = 1000, H = 440;
const projection = geoNaturalEarth1().rotate([-150, 0]).scale(182).translate([W / 2, H / 2 + 40]);
const path = geoPath(projection);
const round = d => (d ? d.replace(/\d+\.\d+/g, n => (+n).toFixed(1).replace(/\.0$/, '')) : '');

// Natural Earth draws some places inside another country. CrUX lists them separately,
// and Crimea is shown as part of Ukraine, as the UN General Assembly recognises it.
const box = (w, s, e, n) => ([x, y]) => x >= w && x <= e && y >= s && y <= n;
const MOVES = {
  FR: [['GF', box(-55, 2, -51, 6)], ['GP', box(-62, 15.8, -61, 16.6)], ['MQ', box(-61.3, 14.3, -60.7, 15)], ['RE', box(55, -21.5, 56, -20.8)], ['YT', box(44.9, -13.1, 45.4, -12.6)]],
  RU: [['UA', box(32.4, 44.3, 36.7, 46.3)]],
};

const polys = {}; // code -> polygons
const nameless = [];
for (const f of feature(topo, topo.objects.countries).features) {
  if (f.properties.name === 'Antarctica') continue;
  const code = f.properties.name === 'Kosovo' ? 'XK' : iso.numericToAlpha2(f.id);
  const list = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const coordinates of list) {
    const poly = { type: 'Polygon', coordinates };
    if (!code) { nameless.push(poly); continue; }
    const move = (MOVES[code] ?? []).find(([, inside]) => inside(geoCentroid(poly)));
    (polys[move ? move[0] : code] ??= []).push(poly);
  }
}

const countries = {};
for (const [code, list] of Object.entries(polys)) {
  const sorted = [...list].sort((a, b) => geoArea(b) - geoArea(a));
  const kept = sorted.filter((p, i) => i === 0 || path.area(p) > 0.6);
  const total = sorted.reduce((s, p) => s + path.area(p), 0);
  const [x, y] = path.centroid(sorted[0]);
  if (!Number.isFinite(x)) continue;
  const at = [+x.toFixed(1), +y.toFixed(1)];
  // Too small to see or tap: draw a dot instead.
  countries[code] = total < 8 ? { at, dot: true } : { at, d: round(path({ type: 'MultiPolygon', coordinates: kept.map(p => p.coordinates) })) };
}
const other = nameless.map(p => round(path(p))).filter(Boolean).join('');

writeFileSync(new URL('../src/generated/map.json', import.meta.url), JSON.stringify({ w: W, h: H, countries, other }));
console.log(`${Object.keys(countries).length} countries, ${Object.values(countries).filter(c => c.dot).length} as dots, ${nameless.length} unassigned shapes`);
console.log('moved:', ['GF', 'GP', 'MQ', 'RE', 'YT'].map(c => `${c}:${countries[c] ? 'ok' : 'none'}`).join(' '), 'UA polygons', polys.UA.length);
