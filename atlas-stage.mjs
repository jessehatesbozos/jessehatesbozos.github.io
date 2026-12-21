// paeio · Spatial stage layout layer (presentation only; no simulation or engine mutations).
// Floats restrained glass chrome over the full-bleed 3D wing and keeps docked panels clear of the timeline.
const css = `
/* Floating top bar: whisper-clean single row over full-bleed 3D */
#top{
  position:fixed !important;top:10px !important;left:12px !important;right:12px !important;width:auto !important;
  height:42px !important;border-radius:12px !important;padding:0 12px !important;gap:10px !important;
  flex-wrap:nowrap !important;overflow:hidden !important;
}
#top>.brand{flex:0 0 auto;background:none !important;-webkit-text-fill-color:#edf2f7 !important;color:#edf2f7 !important;font-weight:650;letter-spacing:.18em}
#top>.eyebrow,#branch-chip,#visual-status,#obs-chip,#top .top-right>.chip{display:none !important}
#crumbs{flex:1 1 auto !important;min-width:100px !important;overflow:hidden !important;
  -webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 24px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 24px),transparent)}
#search-wrap{flex:0 1 190px !important;min-width:110px !important;max-width:220px !important}
#top .top-right{flex:0 0 auto !important;margin-left:0 !important;gap:6px !important;min-width:0}
#header-clock{flex:0 0 auto;font-size:11px;color:#8b9bb0}
@media (max-width:1280px){
  #pu-surfaces button{padding-left:8px !important;padding-right:8px !important}
  #search-wrap{flex:0 1 140px !important;min-width:90px !important}
}

/* Floating rail, drawers, and bottom timeline dock */
#rail{top:62px !important;left:12px !important;width:44px !important;border-radius:12px !important;padding:6px 4px !important;gap:4px !important}
#left{top:62px !important;left:66px !important;bottom:var(--atlas-bottom,126px) !important;width:268px !important;border-radius:14px !important}
#right{top:62px !important;right:12px !important;bottom:var(--atlas-bottom,126px) !important;width:316px !important;border-radius:14px !important;max-height:calc(100vh - 62px - var(--atlas-bottom,126px)) !important}
#bot{bottom:12px !important;left:66px !important;right:12px !important;border-radius:14px !important;padding:10px 88px 10px 16px !important}
#bot:not(.collapsed) #timeline-toggle{top:50% !important;transform:translateY(-50%) !important;right:12px !important;bottom:auto !important;background:rgba(255,255,255,.04) !important;border:1px solid rgba(228,228,231,.16) !important;border-radius:999px !important;padding:4px 11px !important;font-size:10px !important;z-index:2}
#bot.collapsed{width:auto !important;left:auto !important;right:12px !important;height:38px !important;padding:0 14px !important;border-radius:999px !important}
#bot.collapsed #timeline-toggle{position:static !important;background:transparent !important;border:0 !important;padding:8px 2px !important}

/* Quiet scene overlays */
#semantic-zoom{display:none !important}
#temporal-events{bottom:var(--atlas-bottom,126px) !important;right:340px !important;border-radius:10px !important;padding:5px 8px !important}
body.collapsed-right #temporal-events{right:12px !important}
#reopen-inspector{top:62px !important;right:12px !important;padding:6px 14px !important;font-size:11.5px !important}

/* Case file drawer docked as floating glass panel while keeping stage & timeline visible */
#paperfinch[open]{
  position:fixed !important;inset:62px 12px auto auto !important;margin:0 !important;
  width:min(460px,calc(100vw - 120px)) !important;
  max-height:calc(100vh - 62px - var(--atlas-bottom,126px)) !important;
  border-radius:14px !important;
  border:1px solid rgba(228,228,231,.18) !important;
  box-shadow:-24px 12px 56px rgba(0,0,0,.52) !important;
}
#paperfinch::backdrop{background:transparent !important}
body:has(#paperfinch[open]) #right{visibility:hidden !important}
#paperfinch .pf-controls{flex-wrap:wrap}
#lab{top:62px !important;right:12px !important;bottom:var(--atlas-bottom,126px) !important;max-height:calc(100vh - 62px - var(--atlas-bottom,126px)) !important;border-radius:14px !important}
`;
const style = document.createElement('style');
style.id = 'atlas-stage';
style.textContent = css;
document.head.append(style);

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

window.paeioAtlasStage = { version: 2, syncBottom };
