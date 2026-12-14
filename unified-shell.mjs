// paeio unified shell: layout coherence plus the abductive intelligence network.
// Computation stays in existing modules. This file only arranges surfaces, delegates to existing
// controls, and renders the graph returned by packages/abduction reason() at the current WORLD / AS-OF.
import { reason, scenarios } from './abduction/engine.mjs';

const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, text) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text != null) e.textContent = text; return e; };
const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

const css = `
#bot{height:auto !important;top:auto !important}
#bot .bot-right{display:grid !important;grid-template-columns:auto auto;column-gap:12px;row-gap:4px;align-content:center;align-items:center}
#bot #gap-status{grid-column:1/-1}
#timeline-toggle{top:-30px !important;right:0 !important;background:#0d161e;border:1px solid #2a3a47}
#drawings,#lab,#matrix-modal{z-index:70 !important}
#drawings{left:56px !important}
#paperfinch{z-index:66 !important}
#right.pu-wide{width:min(860px,60vw) !important}
#right.pu-wide #rel-graph-container{min-height:62vh}
#pu-surfaces{display:flex;gap:0;margin-right:6px;border:1px solid #2a3a47;border-radius:4px;overflow:hidden}
#pu-surfaces button{background:none;border:0;border-right:1px solid #2a3a47;color:#9fb3c0;font:600 10px/1 system-ui;letter-spacing:.1em;padding:9px 11px;cursor:pointer;text-transform:uppercase}
#pu-surfaces button:last-child{border-right:0}
#pu-surfaces button:hover{color:#e6f0f5;background:#16232d}
#pu-surfaces button[aria-pressed=true]{color:#fff;background:#1c3a52}
#pu-net{position:fixed;left:68px;right:344px;bottom:150px;height:min(540px,calc(100vh - 220px));z-index:30;display:none;flex-direction:column;background:#0c151cf2;border:1px solid #2a3a47;box-shadow:0 10px 30px #0008;color:#cfe0ea;font:12px system-ui}
#pu-net.open{display:flex}
#pu-net header{display:flex;align-items:center;gap:10px;padding:8px 10px;border-bottom:1px solid #22323e}
#pu-net header b{font-size:11px;letter-spacing:.14em;text-transform:uppercase}
#pu-net header select{background:#101c25;color:#cfe0ea;border:1px solid #2a3a47;font:11px system-ui;padding:3px 6px}
#pu-net header .clk{margin-left:auto;font:11px ui-monospace,monospace;color:#9fb3c0}
#pu-net header button{background:none;border:1px solid #2a3a47;color:#9fb3c0;padding:3px 8px;cursor:pointer}
#pu-net .body{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 280px;min-height:0}
#pu-net svg{width:100%;height:100%;display:block}
#pu-net .side{border-left:1px solid #22323e;padding:10px;overflow:auto;font-size:11.5px;line-height:1.45}
#pu-net .side h4{margin:0 0 4px;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#7f93a3}
#pu-net .side p{margin:0 0 8px}
#pu-net footer{padding:6px 10px;border-top:1px solid #22323e;font-size:10.5px;color:#7f93a3;display:flex;gap:14px;flex-wrap:wrap}
#pu-net footer i{display:inline-block;width:14px;height:0;border-top:2px solid;vertical-align:middle;margin-right:4px}
#pu-net .n text{font:11.5px Arial,Helvetica,sans-serif;fill:#f1eee4;pointer-events:none}
#pu-net .n .t{font:500 8.5px ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.09em}
#pu-net .n{cursor:pointer}
#pu-net .dim{opacity:.18}
`;
document.head.append(el('style', { id: 'pu-style' }, css));


// ---------- Scientific Atlas identity (tokens from jessehatesbozos.github.io design/scientific-atlas) ----------
const atlasCss = `
:root{--bg:#20211f !important;--shell:#20211f;--paper:#292a27;--panel:#292a27 !important;--panel2:#2e302c !important;--line:#50514a !important;--line2:#66675c !important;--ink:#f1eee4 !important;--muted:#c2bfb2 !important;--accent:#efae75 !important;--accent2:#f2dc88 !important;--tertiary:#c2bfb2 !important;--warn:#f2dc88 !important;--bad:#ef896a !important;--unk:#c2bfb2 !important;--glow:none !important;--r:0px !important;--selection-bg:#3a332a !important;--coral:#ef896a;--amber:#efae75;--sulphur:#f2dc88;--mono:ui-monospace,SFMono-Regular,Consolas,monospace}
html,body{background:#20211f !important;color:#f1eee4;font-family:Arial,Helvetica,sans-serif !important}
*{border-radius:0 !important;box-shadow:none !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;text-shadow:none !important}
#top,#rail,#bot,#left,#right,#lab,#drawings,#matrix-modal,#paperfinch,#view-menu,#temporal-events,#search-results{background:#292a27 !important;border-color:#50514a !important;color:#f1eee4}
#top{border-bottom:1px solid #50514a !important}
#right,#lab,#paperfinch{border-top:2px solid #efae75 !important}
#left,#drawings{border-top:2px solid #ef896a !important}
#bot{border-top:2px solid #efae75 !important}
.eyebrow,#rail button,#tabs button,[role=tab],#left h3,#bot .eyebrow,.timeline label span{font-family:var(--mono) !important;letter-spacing:.075em !important;text-transform:uppercase}
.eyebrow,#left h3{color:#efae75 !important}
button{border-radius:0 !important;font-family:Arial,Helvetica,sans-serif}
button:not(.ge-primary):not(.ge-explore):not(.di-primary):not(.demo-top-guide):not(#play):hover{color:#f2dc88 !important;border-color:#efae75 !important}
button[aria-pressed=true],button.active,[role=tab][aria-selected=true]{border-color:#efae75 !important;background:#3a332a !important;color:#ffc38e !important}
#play{background:#efae75 !important;border-color:#efae75 !important;color:#20211f !important;font-weight:600}
#rail button.active{background:#3a332a !important;border-color:#efae75 !important;color:#f2dc88 !important}
#clock,#world-output,#knowledge-output,.mono{font-family:var(--mono) !important;letter-spacing:-.02em}
input[type=range]{accent-color:#efae75}
#world-playhead{background:#efae75 !important}#asof-playhead{background:#f2dc88 !important}#time-gap{background:repeating-linear-gradient(90deg,#ef896a 0 3px,transparent 3px 6px) !important}
select,input[type=search],input[type=text],#search{background:#22231f !important;border:1px solid #66675c !important;color:#f1eee4 !important}
:focus-visible{outline:2px solid #f2dc88 !important;outline-offset:3px}
#gis-map{background:#20211f !important}
#drawings .sheet{background:#20211f !important;border:1px solid #50514a}
#drawings .sheet svg{background:#20211f !important}
#drawings .sheet svg rect[fill="#fbfcfd"]{fill:#20211f !important}
#drawings .sheet svg text{fill:#f1eee4 !important;font-family:Arial,Helvetica,sans-serif}
#drawings .sheet svg line,#drawings .sheet svg path,#drawings .sheet svg polyline{stroke:#c2bfb2}
#drawings .sheet svg rect:not([fill="#fbfcfd"]){fill-opacity:.32 !important;stroke:#c2bfb2 !important;stroke-width:.8}
#drawings .sheet svg circle{fill:#f2dc88 !important}
#drawings .legend{color:#c2bfb2 !important;font-family:var(--mono)}
#world-playhead,#asof-playhead{box-shadow:none !important}
#drawings header button{background:transparent !important;border-color:#50514a !important;color:#f1eee4 !important}
#drawings header button.active{background:#3a332a !important;border-color:#efae75 !important;color:#ffc38e !important}
#drawings th{background:#2e302c !important;color:#efae75}
#drawings table{color:#f1eee4 !important}
#entity-label,.entity-label{background:#20211f !important;border:1px solid #efae75 !important;color:#f1eee4 !important;font-family:var(--mono) !important}
#pu-surfaces{border-color:#50514a !important}
#pu-surfaces button{font-family:var(--mono) !important;color:#c2bfb2 !important;border-color:#50514a !important;letter-spacing:.12em !important}
#pu-surfaces button[aria-pressed=true]{background:#3a332a !important;color:#ffc38e !important}
#pu-net{background:#20211f !important;border:1px solid #50514a !important;border-top:2px solid #ef896a !important;color:#f1eee4 !important;font-family:Arial,Helvetica,sans-serif !important}
#pu-net header,#pu-net footer,#pu-net .side{border-color:#50514a !important}
#pu-net header b{font:500 11px/1.5 var(--mono) !important;letter-spacing:.075em !important;color:#efae75}
#pu-net header b::before{content:"04 / ";color:#ef896a}
#pu-net header .clk,#pu-net footer{font-family:var(--mono) !important;color:#c2bfb2 !important}
#pu-net .side h4{font:500 10px/1.4 var(--mono) !important;letter-spacing:.15em !important;color:#efae75 !important}
#pu-net .side{background:#292a27}
@media(prefers-reduced-motion:reduce){*{animation:none !important;transition:none !important}}
`;
document.body.append(el('style', { id: 'pu-atlas' }, atlasCss));
// ---------- surfaces: one navigation over capabilities that already exist ----------
const click = sel => { const b = typeof sel === 'string' ? $(sel) : sel; if (b) b.click(); return !!b; };
const byText = (re, root = document) => [...root.querySelectorAll('button,[role=tab]')].find(b => re.test(b.innerText || ''));
const closeOverlays = () => { if ($('#drawings') && !$('#drawings').hidden) click('#drawings-close'); if ($('#matrix-modal') && getComputedStyle($('#matrix-modal')).display !== 'none') click('#matrix-close'); };
const openGraph = () => {
  if ($('#right') && getComputedStyle($('#right')).display === 'none') click('#reopen-inspector');
  click(byText(/^\s*RELATIONSHIPS\s*$/i)); setTimeout(() => { click('#rel-mode-graph'); $('#right')?.classList.add('pu-wide'); }, 120);
};
const surfaces = [
  ['Site', 'GIS site context', () => { closeOverlays(); click('#map-btn'); }],
  ['Wing', '3D wing interior', () => { closeOverlays(); if (!click('#enter-wing') || $('#enter-wing')?.offsetParent === null) click(byText(/^Immersive/)); }],
  ['Drawings', 'Architectural drawings', () => click('#drawings-btn')],
  ['Graph', 'Relationship graph', () => { closeOverlays(); openGraph(); }],
  ['Reasoning', 'Abductive intelligence network', () => toggleNet()],
];
const bar = el('nav', { id: 'pu-surfaces', 'aria-label': 'Surfaces' });
for (const [label, title, fn] of surfaces) { const b = el('button', { type: 'button', title, 'data-s': label }, label); b.onclick = fn; bar.append(b); }
($('#paperfinch-toggle')?.parentElement ?? $('#top')).insertBefore(bar, $('#paperfinch-toggle'));
const relBack = byText(/^\s*(OVERVIEW|ACTIVITY|EVIDENCE)\s*$/i);
document.addEventListener('click', e => { if (e.target.closest?.('#rel-mode-matrix,[role=tab]') && !/RELATIONSHIPS/i.test(e.target.innerText || '')) $('#right')?.classList.remove('pu-wide'); }, true);

// ---------- abductive intelligence network ----------
const net = el('section', { id: 'pu-net', 'aria-label': 'Abductive intelligence network' });
net.innerHTML = `<header><b>Abductive network</b><select aria-label="Question"></select><span class="clk"></span><button type="button" data-x>Collapse</button></header><div class="body"><svg role="img" aria-label="Hypotheses, observations and sources"></svg><div class="side"></div></div><footer></footer>`;
($('#scene') ?? document.body).append(net);
const pick = net.querySelector('select'), svg = net.querySelector('svg'), side = net.querySelector('.side'), clk = net.querySelector('.clk'), foot = net.querySelector('footer');
const list = Object.entries(scenarios).filter(([, v]) => v?.question);
for (const [k, v] of list) pick.append(el('option', { value: k }, v.question.text));
net.querySelector('[data-x]').onclick = () => toggleNet(false);
function toggleNet(force) { const on = force ?? !net.classList.contains('open'); net.classList.toggle('open', on); bar.querySelector('[data-s=Reasoning]').setAttribute('aria-pressed', String(on)); if (on) render(true); }

const COL = { SOURCE: 0, OBSERVATION: 1, HYPOTHESIS: 2, QUESTION: 3, ASSUMPTION: 3, MISSING_INFORMATION: 3, PREDICTED_CONSEQUENCE: 4 };
const CLS = { UNSUPPORTED: '#c2bfb2', SUPPORTED: '#efae75', STILL_POSSIBLE: '#efae75', DISPUTED: '#f2dc88', IMPOSSIBLE: '#ef896a', CONTRADICTED: '#ef896a', UNRESOLVED: '#c2bfb2' };
const GLYPH = { UNSUPPORTED: 'ring', SUPPORTED: 'dot', STILL_POSSIBLE: 'dot', DISPUTED: 'half', IMPOSSIBLE: 'cross', CONTRADICTED: 'cross', UNRESOLVED: 'dash' };
const EDGE = { SUPPORT: ['#f1eee4', ''], CONTRADICT: ['#ef896a', '5 3'], CANDIDATE: ['#66675c', '1 3'], PRODUCED: ['#66675c', '2 3'], DUPLICATE_OF: ['#c2bfb2', '1 2'], PREDICTS: ['#50514a', '6 4'], QUALIFIES: ['#f2dc88', '3 3'], LIMITS: ['#f2dc88', '3 3'] };
const fmt = ms => { const t = 8 * 3600 + Math.floor(ms / 1000); return [t / 3600 | 0, (t / 60 | 0) % 60, t % 60].map(n => String(n).padStart(2, '0')).join(':'); };
let last = '', selected = null;
const label = n => n.type === 'HYPOTHESIS' ? n.text : n.type === 'OBSERVATION' ? `${n.id}  ${n.sourceId}` : n.type === 'SOURCE' ? `${n.id}  ${n.originId}` : (n.text ?? n.id);
const clip = (s, k) => (s = String(s ?? '')).length > k ? s.slice(0, k - 1) + '' : s;

function place() { const vis = s => { const e = $(s); return e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0 ? e.getBoundingClientRect() : null; }; const l = vis('#left'), r = vis('#right'), b = $('#bot')?.getBoundingClientRect(); net.style.left = (l ? l.right + 8 : 68) + 'px'; net.style.right = (r ? innerWidth - r.left + 8 : 12) + 'px'; if (b) { net.style.bottom = (innerHeight - b.top + 38) + 'px'; net.style.height = Math.min(540, b.top - 38 - 60) + 'px'; } }
function render(force) {
  if (!net.classList.contains('open')) return;
  place();
  const w = $('#world'), kn = $('#knowledge'); const scen = scenarios[pick.value] ?? list[0]?.[1]; if (!scen) return;
  const span = Math.max(scen.question.interval?.[1] ?? 0, ...scen.observations.map(o => Math.max(o.interval[1], o.availableAt))) || 18000, max = Number(w?.max || 120000), k = span / max;
  const worldTime = Math.round(Number(w?.value || 0) * k), knowledgeTime = Math.round(Number(kn?.value ?? w?.value ?? 0) * k);
  const key = `${pick.value}|${worldTime}|${knowledgeTime}|${selected}`; if (!force && key === last) return; last = key;
  let r; try { r = reason(scen, { worldTime, knowledgeTime }); } catch (e) { side.textContent = 'Engine error: ' + e.message; return; }
  const g = r.graph ?? { nodes: r.nodes ?? [], edges: r.edges ?? [] };
  clk.textContent = `WORLD ${$('#world-output')?.textContent ?? ''}  AS-OF ${$('#knowledge-output')?.textContent ?? ''}  scenario ${fmt(worldTime)} / ${fmt(knowledgeTime)}`;
  const cols = [[], [], [], [], []]; for (const n of g.nodes) (cols[COL[n.type] ?? 3]).push(n);
  const W = svg.clientWidth || 640, H = svg.clientHeight || 300, cx = i => 70 + i * ((W - 140) / 4), pos = new Map();
  cols.forEach((c, i) => c.forEach((n, j) => pos.set(n.id, [cx(i), (j + 1) * H / (c.length + 1)])));
  const NW = Math.max(96, Math.min(200, (W - 140) / 4 - 14)); for (const [id, p] of pos) pos.set(id, [p[0], p[1]]); const anchor = id => { const p = pos.get(id); return p && [p[0] - NW / 2, p[1]]; };
  svg.replaceChildren(); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); const cg = sv('g', { 'aria-hidden': 'true' }); for (let k = 1; k <= 9; k++) cg.append(sv('ellipse', { cx: W * .52, cy: H * .58, rx: k * W * .07, ry: k * H * .085, fill: 'none', stroke: '#2e302c', 'stroke-width': .8 })); for (let k = 0; k <= 4; k++) { const xx = cx(k); cg.append(sv('path', { d: `M${xx},22 L${xx},${H - 18}`, stroke: '#2a2b28', 'stroke-width': .6, 'stroke-dasharray': '1 5' })); } svg.append(cg);
  ['SOURCES', 'OBSERVATIONS', 'HYPOTHESES', 'QUESTION', 'CONSEQUENCES'].forEach((t, i) => { const tx = sv('text', { x: cx(i), y: 14, 'text-anchor': 'middle', fill: '#efae75', 'font-size': 9, 'font-family': 'ui-monospace,SFMono-Regular,Consolas,monospace', 'letter-spacing': '.12em' }); tx.textContent = `0${i + 1} / ${t}`; svg.append(tx); });
  const near = new Set(selected ? [selected] : []); if (selected) for (const e of g.edges) { if (e.from === selected) near.add(e.to); if (e.to === selected) near.add(e.from); }
  for (const e of g.edges) { const a = anchor(e.from), b = anchor(e.to); if (!a || !b) continue; const [c, d] = EDGE[e.type] ?? ['#3b5263', '']; const mx = (a[0] + b[0]) / 2; const p = sv('path', { d: `M${a[0]},${a[1]} C${mx},${a[1]} ${mx},${b[1]} ${b[0]},${b[1]}`, fill: 'none', stroke: c, 'stroke-width': e.type === 'SUPPORT' || e.type === 'CONTRADICT' ? 1.8 : 1, 'stroke-dasharray': d }); if (selected && !(near.has(e.from) && near.has(e.to))) p.classList.add('dim'); svg.append(p); }
  for (const n of g.nodes) {
    const [x, y] = pos.get(n.id); const big = n.type === 'HYPOTHESIS' || n.type === 'QUESTION'; const wd = Math.max(96, Math.min(big ? 200 : 140, (W - 140) / 4 - 14));
    const st = n.type === 'HYPOTHESIS' ? n.classification : null; const col = st ? CLS[st] ?? '#c2bfb2' : n.type === 'QUESTION' ? '#ef896a' : n.type === 'OBSERVATION' ? '#f2dc88' : n.type === 'SOURCE' ? '#c2bfb2' : '#66675c';
    const gg = sv('g', { class: 'n', transform: `translate(${x - wd / 2},${y})`, tabindex: 0, role: 'button', 'aria-label': `${n.type} ${st ?? ''} ${label(n)}` });
    // state glyph at the anchor: shape carries the state as well as colour
    const gl = st ? GLYPH[st] ?? 'ring' : n.type === 'OBSERVATION' ? 'dot' : n.type === 'SOURCE' ? 'square' : n.type === 'QUESTION' ? 'target' : 'tick';
    const sw = n.id === selected ? 1.8 : 1;
    if (gl === 'dot') gg.append(sv('circle', { cx: 0, cy: 0, r: 3.6, fill: col }));
    if (gl === 'ring') gg.append(sv('circle', { cx: 0, cy: 0, r: 4, fill: 'none', stroke: col, 'stroke-width': sw }));
    if (gl === 'half') { gg.append(sv('circle', { cx: 0, cy: 0, r: 4, fill: 'none', stroke: col, 'stroke-width': sw })); gg.append(sv('path', { d: 'M0,-4 A4,4 0 0 1 0,4 Z', fill: col })); }
    if (gl === 'cross') gg.append(sv('path', { d: 'M-4,-4 L4,4 M4,-4 L-4,4', stroke: col, 'stroke-width': 1.6 }));
    if (gl === 'dash') gg.append(sv('circle', { cx: 0, cy: 0, r: 4, fill: 'none', stroke: col, 'stroke-width': sw, 'stroke-dasharray': '2 2' }));
    if (gl === 'square') gg.append(sv('rect', { x: -3.5, y: -3.5, width: 7, height: 7, fill: 'none', stroke: col, 'stroke-width': sw }));
    if (gl === 'target') { gg.append(sv('circle', { cx: 0, cy: 0, r: 5, fill: 'none', stroke: col, 'stroke-width': sw })); gg.append(sv('circle', { cx: 0, cy: 0, r: 1.6, fill: col })); }
    if (gl === 'tick') gg.append(sv('path', { d: 'M-4,0 L4,0', stroke: col, 'stroke-width': 1 }));
    gg.append(sv('path', { d: `M8,6 L${wd},6`, stroke: n.id === selected ? '#f2dc88' : '#50514a', 'stroke-width': n.id === selected ? 1.2 : .8 }));
    const t1 = sv('text', { class: 't', x: 9, y: -7, fill: st ? col : '#c2bfb2' }); t1.textContent = (st ?? n.type.replace('_', ' ')).replace('_', ' ');
    const t2 = sv('text', { x: 9, y: 3 }); t2.textContent = clip(label(n), Math.floor((wd - 12) / 6.1));
    const tt = sv('title'); tt.textContent = label(n); gg.append(t1, t2, tt);
    if (selected && !near.has(n.id)) gg.classList.add('dim');
    const go = () => { selected = selected === n.id ? null : n.id; inspect(n, g, r); render(true); if (n.type === 'OBSERVATION' && /CAM1|CAM2/.test(n.sourceId)) fly(n.sourceId); };
    gg.onclick = go; gg.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    gg.append(sv('rect', { x: -8, y: -18, width: wd + 8, height: 28, fill: 'transparent' }));
    svg.append(gg);
  }
  const hidden = r.unavailableObservationIds?.length ?? 0;
  if (hidden) { const t = sv('text', { x: cx(1), y: H - 8, 'text-anchor': 'middle', fill: '#7f93a3', 'font-size': 10 }); t.textContent = `${hidden} observation${hidden > 1 ? 's' : ''} not yet available AS-OF`; svg.append(t); }
  if (!selected) side.replaceChildren(el('h4', {}, 'Assessment'), el('p', {}, (() => { const id = r.preferred?.id ?? r.preferred; const h = r.hypotheses.find(x => x.id === id); return id ? `Qualified preference: ${h?.explanation ?? id}` : 'No qualified preference.'; })()), el('p', {}, r.preferenceReason ?? ''), el('h4', {}, 'Hypotheses'), ...r.hypotheses.map(h => el('p', {}, `${h.classification}  ${h.explanation} (support ${h.supports.length}, contradict ${h.contradictions.length})`)));
}
function inspect(n, g, r) {
  if (!selected) return; const rel = g.edges.filter(e => e.from === n.id || e.to === n.id);
  side.replaceChildren(el('h4', {}, n.type.replace('_', ' ')), el('p', {}, label(n)), ...(n.epistemicStatus ? [el('p', {}, `Status ${n.epistemicStatus}  origin ${n.dataOrigin ?? 'unknown'}  uncertainty ${n.uncertainty ?? 'unknown'}`)] : []), ...(n.interval ? [el('p', {}, `Interval ${fmt(n.interval[0])}${fmt(n.interval[1])}  available ${fmt(n.availableAt)}`)] : []), ...(n.limitations ?? []).map(l => el('p', {}, 'Limitation: ' + l)), el('h4', {}, 'Relations'), ...rel.map(e => el('p', {}, `${e.type} ${e.from === n.id ? ' ' + e.to : ' ' + e.from}${e.basis ? '  ' + e.basis : ''}`)), ...(/CAM1|CAM2/.test(n.sourceId ?? '') ? [el('p', {}, 'Camera viewpoint opened in the wing. Viewpoint only; not footage, not evidence.')] : []));
}
function fly(src) { const want = src === 'CAM1' ? /Camera 01/ : /Camera 02/; const b = [...document.querySelectorAll('button')].find(x => want.test(x.innerText || '')); if (b) b.click(); }
foot.innerHTML = '<span><i style="border-color:#f1eee4"></i>Supports</span><span><i style="border-color:#ef896a;border-top-style:dashed"></i>Contradicts</span><span><i style="border-color:#66675c;border-top-style:dotted"></i>Candidate</span><span><i style="border-color:#f2dc88;border-top-style:dashed"></i>Qualifies / limits</span><span>&#9679; possible &nbsp;&#9681; disputed &nbsp;&#10005; impossible/contradicted &nbsp;&#9675; unsupported &nbsp;&#9676; unresolved &nbsp;&#9633; source &nbsp;&#9678; question</span><span>Engine: packages/abduction reason(). Clock follows WORLD and AS-OF. Synthetic assertions; classifications are not probabilities.</span>';
pick.onchange = () => { selected = null; render(true); };
for (const id of ['#world', '#knowledge']) $(id)?.addEventListener('input', () => render());
setInterval(() => render(), 400);
new ResizeObserver(() => render(true)).observe(svg);
document.addEventListener('keydown', e => { if (e.target.closest?.('input,textarea,select')) return; if (e.key === 'r' || e.key === 'R') toggleNet(); });
window.paeioShell = { toggleNet, render, surfaces: surfaces.map(s => s[0]) };
