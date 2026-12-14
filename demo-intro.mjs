/**
 * Public demonstrator front door. Presentation only: it reads nothing from the
 * review and claims nothing about it. Everything it describes is synthetic.
 */
const css = `
#demo-intro { position: fixed; inset: 0; z-index: 300; display: grid; align-items: end; pointer-events: none; overflow-y: auto; max-width: 100vw; max-height: 100dvh;
  background: linear-gradient(90deg, #0c0f10f2 0%, #0c0f10d9 34%, #0c0f1040 62%, #0c0f1000 100%),
              linear-gradient(0deg, #0c0f10cc 0%, #0c0f1000 45%);
  color: #f1eee4; font: 15px/1.5 system-ui, -apple-system, Segoe UI, sans-serif; letter-spacing: 0;
  animation: di-in .7s ease-out both; }
@keyframes di-in { from { opacity: 0 } to { opacity: 1 } }
#demo-intro .di-card { pointer-events: auto; box-sizing: border-box; width: min(40rem, 100%); max-width: 100%;
  padding: clamp(1.4rem, 4vw, 3.2rem) clamp(1.2rem, 4.2vw, 3.6rem); }
#demo-intro .di-kicker { display: flex; gap: .8rem; align-items: center; margin-bottom: 1.4rem;
  font: 600 .7rem/1 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .16em; text-transform: uppercase; color: #b9bab2; }
#demo-intro .di-kicker b { color: #f1eee4; font: 600 1.05rem/1 system-ui, sans-serif; letter-spacing: .02em; text-transform: none; }
#demo-intro .di-kicker span { padding-left: .8rem; border-left: 1px solid #4a514c; }
#demo-intro h1 { margin: 0 0 1rem; font: 400 clamp(2rem, 4.6vw, 3.4rem)/1.02 Georgia, 'Times New Roman', serif; letter-spacing: -.03em; max-width: 15ch; }
#demo-intro h1:focus, #demo-intro h1:focus-visible { outline: none !important; box-shadow: none !important; }
#demo-intro h1 em { font-style: italic; color: #f2dc88; }
#demo-intro p { margin: 0 0 1rem; max-width: 34rem; color: #d9d6cc; }
#demo-intro .di-clocks { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: .5rem; margin: 1.3rem 0 1.5rem; max-width: 34rem; }
#demo-intro .di-clock { border: 1px solid #3b4341; border-top: 2px solid #a9decb; background: #111517cc; padding: .55rem .7rem .6rem; }
#demo-intro .di-clock + .di-clock { border-top-color: #d5c4ef; }
#demo-intro .di-clock b { display: block; font: 700 .72rem/1.2 ui-monospace, monospace; letter-spacing: .1em; color: #a9decb; }
#demo-intro .di-clock + .di-clock b { color: #d5c4ef; }
#demo-intro .di-clock span { display: block; margin-top: .2rem; font-size: .84rem; line-height: 1.35; color: #d9d6cc; }
#demo-intro .di-actions { display: flex; flex-wrap: wrap; gap: .6rem; margin-bottom: 1.4rem; }
#demo-intro button { min-height: 2.9rem; padding: 0 1.2rem; border-radius: 2px; cursor: pointer; font: 650 .92rem/1 system-ui, sans-serif; }
#demo-intro .di-primary { background: #a9decb; color: #0f1d18 !important; border: 1px solid #a9decb; }
#demo-intro .di-primary:hover, #demo-intro .di-primary:focus-visible { background: #c3ecdc; color: #0f1d18 !important; }
#demo-intro .di-secondary { background: #0c0f1099; color: #f1eee4; border: 1px solid #6b746e; }
#demo-intro .di-secondary:hover { border-color: #f1eee4; }
#demo-intro button:focus-visible { outline: 2px solid #f2dc88; outline-offset: 3px; }
#demo-intro .di-fine { margin: 0; max-width: 34rem; padding-top: .9rem; border-top: 1px solid #3b4341;
  font-size: .76rem; line-height: 1.5; color: #a9aaa2; }
#demo-intro .di-fine a { color: #f1eee4; }
@media (max-width: 760px) {
  #demo-intro { background: linear-gradient(0deg, #0c0f10fa 0%, #0c0f10f2 78%, #0c0f10b0 90%, #0c0f1066 100%); }
  #demo-intro .di-kicker { flex-wrap: wrap; row-gap: .35rem; }
  #demo-intro .di-kicker span { border-left: 0; padding-left: 0; flex-basis: 100%; }
  #demo-intro .di-card { padding: 1.2rem 1.1rem 1.3rem; }
  #demo-intro .di-kicker { margin-bottom: .9rem; }
  #demo-intro h1 { font-size: 2rem; margin-bottom: .7rem; }
  #demo-intro p { font-size: .9rem; margin-bottom: .7rem; }
  #demo-intro .di-clocks { margin: .8rem 0 1rem; }
  #demo-intro .di-clock span { font-size: .76rem; }
  #demo-intro .di-actions button { flex: 1 1 100%; }
  #demo-intro .di-fine { font-size: .7rem; }
}
@media (prefers-reduced-motion: reduce) { #demo-intro { animation: none; } }
.demo-top-guide { background: #a9decb !important; color: #0f1d18 !important; border-color: #a9decb !important; font-weight: 650; }
.demo-top-guide:hover, .demo-top-guide:focus-visible { background: #c3ecdc !important; color: #0f1d18 !important; }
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
  const guide = el('button', { type: 'button', class: 'di-primary' }, 'Run the evidence review  →');
  const explore = el('button', { type: 'button', class: 'di-secondary' }, 'Explore the wing');
  const title = el('h1', { id: 'demo-intro-title', tabindex: '-1' }, 'What happened, and ', el('em', {}, 'when did we know it?'));
  const card = el('section', { class: 'di-card', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'demo-intro-title' },
    el('div', { class: 'di-kicker' }, el('b', {}, 'paeio'), el('span', {}, 'Living Wing · interactive demonstrator')),
    title,
    el('p', {}, 'paeio reconstructs what can be established about a place from incomplete records. Every record carries two times: when the thing it describes happened, and when the record arrived.'),
    el('div', { class: 'di-clocks' },
      el('div', { class: 'di-clock' }, el('b', {}, 'WORLD'), el('span', {}, 'The moment being looked at. Here it can be held still.')),
      el('div', { class: 'di-clock' }, el('b', {}, 'AS-OF'), el('span', {}, 'The evidence cutoff. Only records received by then count.'))),
    el('p', {}, 'In the review, the wing stays frozen while later records arrive, and you watch a conclusion move from supported to disputed and back.'),
    el('div', { class: 'di-actions' }, guide, explore),
    el('p', { class: 'di-fine' },
      'Fully synthetic. The wing, residents, staff, records and events are invented for demonstration. It is not a model of any operational prison and is not connected to any real system or data. Interface and research prototype by Jesse Wilson · ',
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
  guide.addEventListener('click', () => { close(); onGuide(); });
  explore.addEventListener('click', () => { close(); onExplore?.(); });
}

export function addTopGuideButton({ onGuide, onAbout }) {
  const anchor = document.querySelector('#top .top-right');
  if (!anchor || document.getElementById('demo-guide-btn')) return;
  const ensure = () => { if (!styleAdded) { document.head.append(el('style', { id: 'demo-intro-style' }, css)); styleAdded = true; } };
  ensure();
  const about = el('button', { type: 'button', id: 'demo-about-btn', title: 'What is this demonstrator?' }, 'About');
  const guide = el('button', { type: 'button', id: 'demo-guide-btn', class: 'demo-top-guide', title: 'Run the guided evidence review' }, 'Evidence review');
  about.addEventListener('click', onAbout);
  guide.addEventListener('click', onGuide);
  anchor.prepend(guide, about);
}
