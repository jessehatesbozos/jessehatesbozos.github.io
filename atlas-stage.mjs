// paeio · Atlas stage layer. Presentation only, loaded last; no engine, simulation or data changes.
// Brings the approved Scientific Atlas composition's stage rules to the living wing: one-line header that never
// overprints, panels that dock instead of covering the stage, and the timeline toggle inside its own bar.
// Palette stays the registered contract (charcoal / coral / amber / sulphur / ivory). Contract: R01, R02, R05.
const css = `
/* Header: fixed priorities, nothing overprints. Crumbs absorb the slack and fade out instead of sliding under search. */
#top{flex-wrap:nowrap !important;gap:10px !important;overflow:hidden}
#top>.brand{flex:0 0 auto}
#top>.eyebrow{flex:0 0 auto;max-width:78px;white-space:normal;line-height:1.15;font-size:9px !important}
#crumbs{flex:1 1 auto !important;min-width:120px !important;overflow:hidden !important;
  -webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent)}
#search-wrap{flex:0 1 220px !important;min-width:140px !important;max-width:240px !important}
#top .top-right{flex:0 0 auto !important;margin-left:0 !important;gap:6px !important;min-width:0}
#header-clock{flex:0 0 auto}
@media (max-width:1679px){
  #branch-chip,#visual-status{display:none !important}
  #pu-surfaces button{padding-left:9px !important;padding-right:9px !important}
}
@media (max-width:1439px){ #obs-chip{display:none !important} }
/* Navigator on short viewports: only the current rung keeps its detail line, so the stage keeps its height. */
@media (max-height:960px){ #fn-nav li:not([aria-current]) button span small{display:none} #fn-nav li button{padding-top:3px;padding-bottom:3px} }
/* Timeline: its collapse toggle lives inside the bar, never over the inspector. */
#bot:not(.collapsed) #timeline-toggle{top:6px !important;right:10px !important;bottom:auto !important;background:transparent !important;border-color:#50514a !important;z-index:2}
/* Inspector stops above the timeline. */
#right{bottom:var(--atlas-bottom,150px) !important;max-height:calc(100vh - 52px - var(--atlas-bottom,150px)) !important}
/* Paperfinch: modal semantics kept (focus, Escape, inert background) but docked to the right column with a clear
   backdrop, so the stage and the WORLD / AS-OF timeline stay visible during temporal review. */
#paperfinch[open]{position:fixed !important;inset:52px 14px auto auto !important;margin:0 !important;
  width:min(470px,calc(100vw - 360px)) !important;max-height:calc(100vh - 52px - var(--atlas-bottom,150px)) !important;
  border-top:2px solid #efae75 !important;box-shadow:-24px 0 48px rgba(0,0,0,.35)}
#paperfinch::backdrop{background:transparent !important}
/* The inspector it replaces steps aside while the review is open (no stacked panels). */
body:has(#paperfinch[open]) #right{visibility:hidden !important}
#paperfinch .pf-controls{flex-wrap:wrap}
`;
const style = document.createElement('style');
style.id = 'atlas-stage';
style.textContent = css;
document.head.append(style);

// Keep the docked panels clear of the timeline whatever its height (expanded, collapsed, gap status line).
const root = document.documentElement;
function syncBottom() {
  const bot = document.getElementById('bot');
  const r = bot?.getBoundingClientRect();
  const visible = r && r.height > 0 && getComputedStyle(bot).display !== 'none';
  root.style.setProperty('--atlas-bottom', `${Math.round(visible ? innerHeight - r.top + 12 : 14)}px`);
}
new ResizeObserver(syncBottom).observe(document.body);
addEventListener('resize', syncBottom);
setInterval(syncBottom, 500);
syncBottom();

// Hidden status chips stay available: their text moves into the remaining chip's tooltip.
function syncChipTitle() {
  const first = document.querySelector('#top .top-right .chip');
  if (!first) return;
  const extra = ['#obs-chip', '#branch-chip', '#visual-status']
    .map((s) => document.querySelector(s))
    .filter((e) => e && getComputedStyle(e).display === 'none')
    .map((e) => e.textContent.trim());
  first.title = ['Architecture is synthetic; activity is simulated', ...extra].join(' · ');
}
setInterval(syncChipTitle, 1000);

window.paeioAtlasStage = { version: 1, syncBottom };
