import '@fontsource-variable/inter';
import './style.css';
import map from './generated/map.json';
import { GRADIENT, LAYERS, around, buildLayers, color, loadJson, type Entry, type Layer, type LayerId, type SitesData, type TrafficData } from './data';
import { checkDevice, type Device } from './device';
import { COPY, LANGS, countryName, type Facts, type Lang } from './i18n';
import { drawCard, xIntent } from './share';
import { HOME, attachZoom, centerOn, zoomAt, type View } from './zoom';

type Shape = { at: number[]; d?: string; dot?: boolean };
const shapes = map.countries as unknown as Record<string, Shape>;
const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
};
const LANG_KEY = 'pqc-map:lang';

const params = new URLSearchParams(location.search);
const stored = (() => { try { return localStorage.getItem(LANG_KEY); } catch { return null; } })();
let lang: Lang = (params.get('lang') ?? stored) === 'ko' ? 'ko' : 'en';
let cc = (params.get('c') ?? '').toUpperCase();
let other = '';
let layerId: LayerId = LAYERS.find(l => l === params.get('show')) ?? 'sites';
let device: Device | null = null;
let sites: SitesData | null = null;
let traffic: TrafficData | null = null;
let layers: Partial<Record<LayerId, Layer>> = {};
let codes: string[] = [];

const f1 = (v: number) => v.toFixed(1);
const name = (c: string) => countryName(c, lang);
const active = () => layers[layerId]!;
const month = (edition: string) => new Date(`${edition}-15T00:00:00Z`).toLocaleDateString(lang === 'ko' ? 'ko-KR' : 'en-GB', { year: 'numeric', month: 'long', timeZone: 'UTC' });
const span = (t: TrafficData) => new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).formatRange(new Date(t.from), new Date(t.to));

const land = $<SVGGElement>('land');
land.innerHTML = `<path class="other" d="${map.other}"/>` + Object.entries(shapes)
  .sort(([, a], [, b]) => Number(!!a.dot) - Number(!!b.dot))
  .map(([code, s]) => (s.dot ? `<circle data-c="${code}" cx="${s.at[0]}" cy="${s.at[1]}" r="3.4"/>` : `<path data-c="${code}" d="${s.d}"/>`)).join('');
const zoom = attachZoom($<SVGSVGElement>('map'), land, map.w, map.h, v => {
  land.querySelectorAll('circle').forEach(c => c.setAttribute('r', String(3.4 / Math.sqrt(v.k))));
  $<HTMLButtonElement>('zoom-out').disabled = $<HTMLButtonElement>('zoom-reset').disabled = v.k <= 1;
  placePin(v);
});

/** Where a country sits in the frame right now, from 0 to 1. */
function place(code: string, v: View): [number, number] | null {
  const at = shapes[code]?.at;
  return at ? [(at[0] * v.k + v.x) / map.w, (at[1] * v.k + v.y) / map.h] : null;
}
const inside = (p: [number, number] | null, edge = 0) => !!p && p.every(n => n >= edge && n <= 1 - edge);

function placePin(v: View) {
  const p = place(cc, v), pin = $('pin');
  pin.hidden = !sites || !inside(p);
  if (!p) return;
  pin.style.left = `${p[0] * 100}%`;
  pin.style.top = `${p[1] * 100}%`;
  pin.classList.toggle('left', p[0] > 0.5);
}

function define(id: string, rows: [string, string][]) {
  $(id).replaceChildren(...rows.flatMap(([k, v]) => [make('dt', { textContent: k }), make('dd', { textContent: v })]));
}

function options(id: string, value: string, list: [string, string][]) {
  $<HTMLSelectElement>(id).replaceChildren(...list.map(([code, label]) => new Option(label, code, code === value, code === value)));
}

function renderDevice() {
  const t = COPY[lang], s = device?.state ?? 'checking', cell = document.getElementById('device');
  if (cell) {
    cell.dataset.state = s;
    cell.querySelector('b')!.textContent = t.deviceState[s];
    cell.querySelector('.sub')!.textContent = t.deviceNote[s];
  }
  $('q-device').textContent = t.whatDevice;
  define('def-device', t.defineDevice);
}

function renderStats() {
  const t = COPY[lang];
  const cells = (['sites', 'phones', 'computers'] as const).flatMap(id => {
    const layer = layers[id];
    if (!layer) return [];
    const e = layer.byCode.get(cc), r = layer.rank.get(cc);
    const button = make('button', { type: 'button', className: 'stat' },
      make('span', { className: 'label', textContent: t.layers[id].tab }),
      make('b', { textContent: r ? t.rank(r) : '–' }),
      make('span', { className: 'sub', textContent: r && e ? `${t.of(layer.list.length)}, ${f1(e.pct)}%` : t.noData }));
    button.setAttribute('aria-pressed', String(id === layerId));
    button.onclick = () => show(id);
    return [button];
  });
  const mine = make('div', { className: 'stat', id: 'device' }, make('span', { className: 'label', textContent: t.device }), make('b'), make('span', { className: 'sub' }));
  mine.setAttribute('aria-live', 'polite');
  $('stats').replaceChildren(...cells, mine);
  $('stats').style.setProperty('--n', String(cells.length + 1));
  renderDevice();
}

function row(e: Entry): HTMLLIElement {
  const button = make('button', { type: 'button' }, make('span', { textContent: String(active().rank.get(e.cc)) }), make('span', { textContent: name(e.cc) }), make('b', { textContent: `${f1(e.pct)}%` }));
  if (e.cc === cc) button.setAttribute('aria-current', 'true');
  button.onclick = () => choose(e.cc);
  return make('li', {}, button);
}

function rail(pct: number, cls = ''): HTMLElement {
  const fill = make('i', { className: cls });
  fill.style.width = `${pct}%`;
  return make('span', { className: 'rail' }, fill);
}
const track = (label: string, pct: number) => make('div', { className: 'track' }, make('span', { className: 'what', textContent: label }), rail(pct), make('b', { textContent: `${f1(pct)}%` }));

function renderCompare() {
  const t = COPY[lang];
  $('compare-title').textContent = t.compare;
  $('other').setAttribute('aria-label', t.compareWith);
  $('one').setAttribute('aria-label', t.country);
  const list = codes.map(c => [c, name(c)] as [string, string]);
  options('one', cc, list);
  options('other', other, list);
  $('versus').replaceChildren(...LAYERS.filter(id => layers[id]).map(id => {
    const side = (code: string, cls: string) => {
      const e = layers[id]!.byCode.get(code);
      return make('div', { className: 'side' }, rail(e?.pct ?? 0, cls), make('b', { textContent: e ? `${f1(e.pct)}%` : '–' }));
    };
    return make('div', { className: 'metric' }, make('span', { className: 'what', textContent: t.layers[id].tab }), make('div', {}, side(cc, 'a'), side(other, 'b')));
  }));
}

function renderWorld() {
  const t = COPY[lang];
  $('ind-title').textContent = t.worldIndustries;
  $('ind-note').textContent = t.worldIndustriesNote(f1(sites!.average));
  $('industries').replaceChildren(...sites!.industries.map(i => track(t.industries[i.id] ?? i.id, i.pct)));
  $('sys-card').hidden = !traffic;
  if (!traffic) return;
  $('sys-title').textContent = t.worldSystems;
  $('sys-note').textContent = t.worldSystemsNote;
  $('systems').replaceChildren(...traffic.systems.map(s => track(s.id, s.pct)));
}

function render() {
  const t = COPY[lang];
  document.documentElement.lang = lang;
  $('title').textContent = t.title;
  $('lede').textContent = t.lede;
  $('lang').setAttribute('aria-label', t.language);
  options('lang', lang, Object.entries(LANGS));
  $('empty').textContent = t.empty;
  renderDevice();
  if (!sites) return;

  const layer = active(), copy = t.layers[layerId], me = layer.byCode.get(cc), r = layer.rank.get(cc);
  const facts: Facts = {
    min: sites.minSites.toLocaleString(lang), unplaced: sites.unplaced, cloudflare: sites.behindCloudflare, noCdn: sites.withoutCdn,
    when: month(sites.edition), traffic: traffic ? span(traffic) : '',
  };
  document.title = `${t.title} ${name(cc)}`;
  codes.sort((a, b) => name(a).localeCompare(name(b), lang));
  $('country').setAttribute('aria-label', t.country);
  options('country', cc, codes.map(c => [c, name(c)]));
  renderStats();

  $('layers').setAttribute('aria-label', t.mapShows);
  $('layers').replaceChildren(...LAYERS.filter(id => layers[id]).map(id => {
    const b = make('button', { type: 'button', textContent: t.layers[id].tab });
    b.setAttribute('aria-pressed', String(id === layerId));
    b.onclick = () => show(id);
    return b;
  }));
  $('caption').textContent = copy.caption(name(cc));
  $('question').textContent = copy.question;
  define('definition', copy.define(facts));

  land.querySelectorAll<SVGElement>('[data-c]').forEach(el => {
    const e = layer.byCode.get(el.dataset.c!);
    el.style.fill = e?.ranked ? color(e.pct, layer.scale) : '';
    el.classList.toggle('on', el.dataset.c === cc);
    el.classList.toggle('blank', !e?.ranked);
  });
  const on = land.querySelector('.on');
  if (on) land.append(on);
  $('pin-name').textContent = name(cc);
  $('pin-value').textContent = me?.ranked ? `${f1(me.pct)}%` : t.noData;
  placePin(zoom.view());
  $('ramp').style.background = GRADIENT;
  $('ramp-lo').textContent = `${layer.scale[0]}%`;
  $('ramp-hi').textContent = `${layer.scale[1]}%`;
  $('no-data').textContent = t.noData;
  $('hint').textContent = t.zoomHint;
  for (const [id, label] of [['zoom-in', t.zoomIn], ['zoom-out', t.zoomOut], ['zoom-reset', t.zoomReset]]) {
    $(id).title = label;
    $(id).setAttribute('aria-label', label);
  }

  const near = around(layer.list, cc);
  $('h-top').textContent = t.highest;
  $('h-near').textContent = near.at(-1) === layer.list.at(-1) ? t.lowest : near.some(e => e.cc === cc) ? t.around(name(cc)) : t.next;
  $('top').replaceChildren(...layer.list.slice(0, 5).map(row));
  $('near').replaceChildren(...near.map(row));
  $('all-label').textContent = t.all(layer.list.length);
  $('all-head').replaceChildren(...t.table.map(h => make('th', { textContent: h, scope: 'col' })));
  $('all-body').replaceChildren(...layer.list.map(e => make('tr', { className: e.cc === cc ? 'me' : '' },
    ...[String(layer.rank.get(e.cc)), name(e.cc), `${f1(e.pct)}%`].map(v => make('td', { textContent: v })))));

  renderCompare();
  renderWorld();
  $('share-label').textContent = t.share;
  $('post').textContent = t.post;
  $('save').textContent = t.save;
  $('link').textContent = t.copyLink;
  $<HTMLButtonElement>('share').disabled = !r;
  if (r && me) $<HTMLAnchorElement>('post').href = xIntent(copy.tweet(name(cc), r, layer.list.length, f1(me.pct)), pageUrl());
  const link = (href: string, text: string) => make('a', { href, target: '_blank', rel: 'noopener', textContent: text });
  $('source').replaceChildren(
    link(sites.source, t.sourceSites(month(sites.edition))), make('br'),
    ...(traffic ? [link('https://radar.cloudflare.com/post-quantum', t.sourceTraffic(span(traffic))), make('br')] : []),
    'Map: Natural Earth');
}

function pageUrl(): string {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('c', cc);
  if (layerId !== 'sites') u.searchParams.set('show', layerId);
  if (lang === 'ko') u.searchParams.set('lang', 'ko');
  return u.href;
}
const remember = () => history.replaceState(null, '', pageUrl());

function choose(next: string) {
  if (!codes.includes(next)) return;
  if (next === other) other = cc;
  cc = next;
  const v = zoom.view(), at = shapes[cc]?.at;
  if (at && v.k > 1 && !inside(place(cc, v), 0.05)) zoom.set(centerOn(v.k, at[0], at[1], map.w, map.h));
  remember();
  render();
}

function show(id: LayerId) {
  layerId = id;
  remember();
  render();
}

/** Buttons zoom around the chosen country while it is in view, otherwise around the middle. */
function step(factor: number) {
  const v = zoom.view(), at = shapes[cc]?.at, p = place(cc, v);
  if (factor > 1 && v.k === 1 && at) zoom.set(centerOn(factor * 1.5, at[0], at[1], map.w, map.h));
  else zoom.set(zoomAt(v, factor, inside(p) ? p![0] * map.w : map.w / 2, inside(p) ? p![1] * map.h : map.h / 2, map.w, map.h));
}

async function saveImage() {
  const t = COPY[lang], layer = active(), me = layer.byCode.get(cc)!;
  const rows = [layer.list[0], ...around(layer.list, cc).filter(e => e !== layer.list[0])].slice(0, 6);
  if (!rows.includes(me)) rows[1] = me;
  const before = zoom.view();
  zoom.set(HOME);
  const blob = await drawCard({
    heading: t.layers[layerId].caption(name(cc)), big: t.rank(layer.rank.get(cc)!), sub: `${t.of(layer.list.length)}, ${f1(me.pct)}%`, map: $<SVGSVGElement>('map'),
    rows: rows.map(e => ({ left: `${layer.rank.get(e.cc)}  ${name(e.cc)}`, right: `${f1(e.pct)}%`, me: e === me })),
    footer: layerId === 'phones' || layerId === 'computers' ? t.sourceTraffic(span(traffic!)) : t.sourceSites(month(sites!.edition)),
  }).finally(() => zoom.set(before));
  const a = make('a', { href: URL.createObjectURL(blob), download: `quantum-readiness-${cc.toLowerCase()}-${layerId}.png` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

function wire() {
  $<HTMLSelectElement>('country').onchange = e => choose((e.target as HTMLSelectElement).value);
  $<HTMLSelectElement>('one').onchange = e => choose((e.target as HTMLSelectElement).value);
  $<HTMLSelectElement>('other').onchange = e => {
    const next = (e.target as HTMLSelectElement).value;
    if (next === cc) { const was = cc; choose(other); other = was; } else other = next; // picking the same country swaps the two
    renderCompare();
  };
  $<HTMLSelectElement>('lang').onchange = e => {
    lang = (e.target as HTMLSelectElement).value as Lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch { /* private window */ }
    if (sites) remember();
    render();
  };
  $('zoom-in').onclick = () => step(2);
  $('zoom-out').onclick = () => step(0.5);
  $('zoom-reset').onclick = () => zoom.set(HOME);

  const frame = $('frame'), tip = $('tip'), over = (e: Event) => (e.target as Element).closest<SVGElement>('[data-c]')?.dataset.c;
  frame.addEventListener('pointermove', e => {
    const code = over(e);
    tip.hidden = !code || e.pointerType === 'touch' || e.buttons > 0;
    if (tip.hidden || !code) return;
    const c = layers[layerId]?.byCode.get(code), b = frame.getBoundingClientRect();
    tip.textContent = `${name(code)}  ${c?.ranked ? `${f1(c.pct)}%` : COPY[lang].noData}`;
    tip.style.left = `${Math.max(80, Math.min(b.width - 80, e.clientX - b.left))}px`;
    tip.style.top = `${Math.max(44, e.clientY - b.top)}px`;
  });
  frame.addEventListener('pointerleave', () => { tip.hidden = true; });
  $('map').addEventListener('click', e => { const c = over(e); if (c && !zoom.dragged()) choose(c); });

  const menu = $('menu');
  const open = (v: boolean) => { menu.hidden = !v; $('share').setAttribute('aria-expanded', String(v)); };
  $('share').onclick = () => open(menu.hidden);
  document.addEventListener('click', e => { if (!(e.target as Element).closest('#share-box')) open(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { open(false); $('share').focus(); } });
  $('post').addEventListener('click', () => open(false));
  $('save').onclick = () => { open(false); void saveImage(); };
  $('link').onclick = async () => {
    await navigator.clipboard.writeText(pageUrl());
    $('link').textContent = COPY[lang].copied;
    setTimeout(() => { $('link').textContent = COPY[lang].copyLink; open(false); }, 900);
  };
}

async function start() {
  wire();
  render();
  const checking = checkDevice().then(d => { device = d; renderDevice(); return d; });
  const base = import.meta.env.BASE_URL;
  [sites, traffic] = await Promise.all([loadJson<SitesData>(`${base}data/latest.json`), loadJson<TrafficData>(`${base}data/traffic.json`)]);
  if (!sites) { $('empty').hidden = false; return; }
  layers = buildLayers(sites, traffic);
  if (!layers[layerId]) layerId = 'sites';
  codes = [...new Set(LAYERS.flatMap(id => layers[id]?.list.map(e => e.cc) ?? []))];
  const asked = codes.includes(cc);
  if (!asked) cc = 'KR';
  other = cc === 'KR' ? 'JP' : 'KR';
  $('body').hidden = false;
  $('picker').hidden = false;
  zoom.set(HOME);
  render();
  if (asked) return;
  // Open on the visitor's own country, unless they already picked one while we were checking.
  const before = cc, { country } = await checking;
  if (country && country !== cc && cc === before && codes.includes(country)) {
    if (country === other) other = cc;
    cc = country;
    render();
  }
}

void start();
