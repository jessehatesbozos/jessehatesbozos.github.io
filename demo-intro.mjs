/**
 * Optional demonstrator overview modal and understated top-bar trigger.
 * Presentation only: reads nothing from the review; everything described is synthetic.
 */
const css = `
#demo-intro {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: grid;
  place-items: end start;
  pointer-events: auto;
  overflow-y: auto;
  max-width: 100vw;
  max-height: 100dvh;
  padding: clamp(1rem, 3vw, 2.2rem);
  background: radial-gradient(circle at 20% 80%, rgba(6, 9, 15, 0.72), rgba(6, 9, 15, 0.42));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #edf2f7;
  font: 14px/1.55 Inter, -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
  animation: di-in .35s ease-out both;
}
@keyframes di-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
#demo-intro .di-card {
  box-sizing: border-box;
  width: min(35rem, 100%);
  max-width: 100%;
  padding: clamp(1.25rem, 3vw, 1.9rem);
  border-radius: 16px;
  background: rgba(10, 14, 22, 0.82);
  backdrop-filter: blur(28px) saturate(150%);
  -webkit-backdrop-filter: blur(28px) saturate(150%);
  border: 1px solid rgba(196, 220, 245, 0.14);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 24px 64px rgba(0, 0, 0, 0.58);
}
#demo-intro .di-kicker {
  display: flex;
  gap: .7rem;
  align-items: center;
  margin-bottom: .9rem;
  font: 600 10px/1 "SF Mono", ui-monospace, Menlo, monospace;
  letter-spacing: .14em;
  text-transform: uppercase;
  color: #8b9bb0;
}
#demo-intro .di-kicker b {
  color: #edf2f7;
  font: 650 13px/1 Inter, system-ui, sans-serif;
  letter-spacing: .08em;
  text-transform: lowercase;
}
#demo-intro .di-kicker span {
  padding-left: .7rem;
  border-left: 1px solid rgba(196, 220, 245, 0.16);
}
#demo-intro h1 {
  margin: 0 0 .75rem;
  font: 550 clamp(1.55rem, 3vw, 2.15rem)/1.12 Inter, -apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif;
  letter-spacing: -.025em;
  color: #f4f7fb;
}
#demo-intro h1:focus, #demo-intro h1:focus-visible { outline: none !important; box-shadow: none !important; }
#demo-intro h1 em { font-style: normal; color: #66d9ff; }
#demo-intro p { margin: 0 0 .85rem; color: #c4d0de; font-size: 13.5px; }
#demo-intro .di-clocks {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: .55rem;
  margin: 1rem 0 1.15rem;
}
#demo-intro .di-clock {
  border-radius: 10px;
  border: 1px solid rgba(196, 220, 245, 0.12);
  border-top: 2px solid #66d9ff;
  background: rgba(16, 22, 34, 0.72);
  padding: .55rem .7rem .6rem;
}
#demo-intro .di-clock + .di-clock { border-top-color: #b8a8f8; }
#demo-intro .di-clock b {
  display: block;
  font: 700 10px/1.2 "SF Mono", ui-monospace, monospace;
  letter-spacing: .12em;
  color: #66d9ff;
}
#demo-intro .di-clock + .di-clock b { color: #b8a8f8; }
#demo-intro .di-clock span { display: block; margin-top: .25rem; font-size: 12px; line-height: 1.4; color: #c4d0de; }
#demo-intro .di-actions { display: flex; flex-wrap: wrap; gap: .55rem; margin-bottom: 1rem; }
#demo-intro button {
  min-height: 2.5rem;
  padding: 0 1.1rem;
  border-radius: 999px;
  cursor: pointer;
  font: 600 13px/1 Inter, system-ui, sans-serif;
  transition: background .15s ease, border-color .15s ease;
}
#demo-intro .di-primary {
  background: #66d9ff;
  color: #05131a !important;
  border: 1px solid #66d9ff;
}
#demo-intro .di-primary:hover, #demo-intro .di-primary:focus-visible {
  background: #8ee3ff;
  color: #05131a !important;
}
#demo-intro .di-secondary {
  background: rgba(255, 255, 255, 0.06);
  color: #edf2f7;
  border: 1px solid rgba(196, 220, 245, 0.2);
}
#demo-intro .di-secondary:hover {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(196, 220, 245, 0.4);
}
#demo-intro button:focus-visible { outline: 2px solid #66d9ff; outline-offset: 2px; }
#demo-intro .di-fine {
  margin: 0;
  padding-top: .8rem;
  border-top: 1px solid rgba(196, 220, 245, 0.12);
  font-size: 11.5px;
  line-height: 1.5;
  color: #8b9bb0;
}
#demo-intro .di-fine a { color: #66d9ff; text-decoration: none; }
#demo-intro .di-fine a:hover { text-decoration: underline; }
@media (max-width: 760px) {
  #demo-intro { place-items: end center; padding: .75rem; }
  #demo-intro .di-card { padding: 1.05rem; border-radius: 14px; }
  #demo-intro .di-actions button { flex: 1 1 100%; }
}
@media (prefers-reduced-motion: reduce) { #demo-intro { animation: none; } }
.demo-top-guide {
  background: rgba(102, 217, 255, 0.10) !important;
  color: #b8ecff !important;
  border: 1px solid rgba(102, 217, 255, 0.28) !important;
  border-radius: 999px !important;
  font-weight: 550;
}
.demo-top-guide:hover, .demo-top-guide:focus-visible {
  background: rgba(102, 217, 255, 0.18) !important;
  color: #ffffff !important;
  border-color: rgba(102, 217, 255, 0.55) !important;
}
`;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v; else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

let styleAdded = false;
export function showDemoIntro({ onGuide, onExplore, onOpen }) {
  if (document.getElementById('demo-intro')) return;
  if (!styleAdded) { document.head.append(el('style', { id: 'demo-intro-style' }, css)); styleAdded = true; }
  const guide = el('button', { type: 'button', class: 'di-primary' }, 'Run evidence review →');
  const explore = el('button', { type: 'button', class: 'di-secondary' }, 'Return to workstation');
  const title = el('h1', { id: 'demo-intro-title', tabindex: '-1' }, 'What happened, and ', el('em', {}, 'when did we know it?'));
  const card = el('section', { class: 'di-card', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'demo-intro-title' },
    el('div', { class: 'di-kicker' }, el('b', {}, 'paeio'), el('span', {}, 'Living Wing · spatial demonstrator')),
    title,
    el('p', {}, 'paeio reconstructs what can be established from incomplete records. Every record carries two times: when the event happened, and when the record arrived.'),
    el('div', { class: 'di-clocks' },
      el('div', { class: 'di-clock' }, el('b', {}, 'WORLD'), el('span', {}, 'Scene time. The wing state being inspected.')),
      el('div', { class: 'di-clock' }, el('b', {}, 'AS-OF'), el('span', {}, 'Evidence cutoff. Only records received by then count.'))),
    el('div', { class: 'di-actions' }, guide, explore),
    el('p', { class: 'di-fine' },
      'Fully synthetic scenario. Residents, staff, records and events are invented for demonstration; not a model of any operational facility. Prototype by Jesse Wilson · ',
      el('a', { href: './assets/Jesse-Wilson-CV-Master.pdf', target: '_blank', rel: 'noopener' }, 'CV')));
  const root = el('div', { id: 'demo-intro' }, card);
  document.body.classList.add('demo-intro-active');
  document.body.append(root);
  onOpen?.();
  title.focus({ preventScroll: true });
  const close = () => {
    root.remove();
    document.body.classList.remove('demo-intro-active');
    document.removeEventListener('keydown', onKey, true);
  };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); onExplore?.(); } };
  document.addEventListener('keydown', onKey, true);
  root.addEventListener('click', (e) => { if (e.target === root) { close(); onExplore?.(); } });
  guide.addEventListener('click', () => { close(); onGuide(); });
  explore.addEventListener('click', () => { close(); onExplore?.(); });
}

export function addTopGuideButton({ onGuide, onAbout }) {
  const anchor = document.querySelector('#top .top-right');
  if (!anchor || document.getElementById('demo-guide-btn')) return;
  const ensure = () => { if (!styleAdded) { document.head.append(el('style', { id: 'demo-intro-style' }, css)); styleAdded = true; } };
  ensure();
  const about = el('button', { type: 'button', id: 'demo-about-btn', title: 'About this synthetic demonstrator' }, 'About');
  const guide = el('button', { type: 'button', id: 'demo-guide-btn', class: 'demo-top-guide', title: 'Open optional guided evidence review' }, 'Evidence review');
  about.addEventListener('click', onAbout);
  guide.addEventListener('click', onGuide);
  anchor.prepend(guide, about);
}
