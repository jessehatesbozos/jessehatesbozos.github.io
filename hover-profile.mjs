/**
 * Hover identification tooltip for the synthetic people.
 * Reads existing window.paeioSpatial / window.livingWing globals only.
 * No changes to 3D assets, camera controls, timeline, or evidence logic.
 */
const STYLE_ID = 'paeio-hover-profile-style';
const TIP_ID = 'paeio-hover-profile';
const css = `
#${TIP_ID} {
  position: fixed;
  z-index: 65;
  pointer-events: none;
  max-width: 260px;
  padding: 8px 11px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(24, 24, 27, 0.86);
  backdrop-filter: blur(16px) saturate(135%);
  -webkit-backdrop-filter: blur(16px) saturate(135%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 12px 32px rgba(0, 0, 0, 0.45);
  color: #f4f4f5;
  font: 12px/1.4 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
  transform: translate(14px, 14px);
}
#${TIP_ID}[hidden] { display: none; }
#${TIP_ID} .hp-name { font-weight: 600; color: #f4f4f5; }
#${TIP_ID} .hp-role { color: #a1a1aa; margin-left: 6px; font-weight: 500; }
#${TIP_ID} .hp-meta { margin-top: 3px; color: #d4d4d8; }
#${TIP_ID} .hp-hint { margin-top: 3px; color: #a1a1aa; font-size: 12px; }
`;

function ensureUI() {
  if (!document.getElementById(STYLE_ID)) {
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = css;
    document.head.append(s);
  }
  let tip = document.getElementById(TIP_ID);
  if (!tip) {
    tip = document.createElement('div');
    tip.id = TIP_ID;
    tip.hidden = true;
    tip.setAttribute('role', 'tooltip');
    document.body.append(tip);
  }
  return tip;
}

function waitForReady(timeoutMs = 90000) {
  return new Promise((resolve) => {
    const start = performance.now();
    const timer = setInterval(() => {
      const sp = window.paeioSpatial;
      const lw = window.livingWing;
      if (sp?.THREE && sp?.camera && sp?.characters && lw?.getSnapshot) {
        clearInterval(timer);
        resolve({ sp, lw });
      } else if (performance.now() - start > timeoutMs) {
        clearInterval(timer);
        resolve(null);
      }
    }, 150);
  });
}

const formatRole = (role = '') => String(role).replaceAll('_', ' ');
const formatSpace = (spaceId = '') => String(spaceId).replaceAll('-', ' ');

const ready = await waitForReady();
if (ready) {
  const { sp, lw } = ready;
  const view = document.getElementById('view');
  const tip = ensureUI();
  const ray = new sp.THREE.Raycaster();
  const pointer = new sp.THREE.Vector2();
  let hoveredId = null;
  let rafPending = false;
  let lastEvent = null;

  const hide = () => {
    hoveredId = null;
    tip.hidden = true;
    if (view) view.style.cursor = '';
  };

  const renderTip = (actor, x, y) => {
    const name = sp.nameOf ? sp.nameOf(actor) : (actor.displayName ?? actor.actorId);
    const role = formatRole(actor.institutionalRole ?? actor.role ?? '');
    const activity = actor.presentation?.label ?? 'Stationary';
    const space = formatSpace(actor.location?.spaceId ?? '');
    if (hoveredId !== actor.actorId) {
      hoveredId = actor.actorId;
      tip.replaceChildren();
      const head = document.createElement('div');
      const nameEl = document.createElement('span');
      nameEl.className = 'hp-name';
      nameEl.textContent = name;
      const roleEl = document.createElement('span');
      roleEl.className = 'hp-role';
      roleEl.textContent = role;
      head.append(nameEl, roleEl);
      const meta = document.createElement('div');
      meta.className = 'hp-meta';
      meta.textContent = [activity, space].filter(Boolean).join(' · ');
      const hint = document.createElement('div');
      hint.className = 'hp-hint';
      hint.textContent = 'Click to inspect · Synthetic profile';
      tip.append(head, meta, hint);
    }
    const pad = 16;
    tip.style.left = `${Math.max(8, Math.min(x, window.innerWidth - 280 - pad))}px`;
    tip.style.top = `${Math.max(8, Math.min(y, window.innerHeight - 96 - pad))}px`;
    tip.hidden = false;
    if (view) view.style.cursor = 'pointer';
  };

  const pick = () => {
    rafPending = false;
    if (!lastEvent || !view) return;
    if (
      document.body.classList.contains('epistemic-guide-active') ||
      document.body.classList.contains('demo-intro-active') ||
      sp.state?.layer === 'gis'
    ) {
      hide();
      return;
    }
    const rect = view.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((lastEvent.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((lastEvent.clientY - rect.top) / rect.height) * 2 + 1;
    const roots = [...sp.characters.values()].map((c) => c.root).filter((r) => r?.visible !== false);
    if (!roots.length) { hide(); return; }
    ray.setFromCamera(pointer, sp.camera);
    const hit = ray.intersectObjects(roots, true)[0];
    const actorId = hit?.object?.userData?.actorId;
    if (!actorId) { hide(); return; }
    const actor = lw.getSnapshot()?.livingActors?.find((a) => a.actorId === actorId);
    if (!actor) { hide(); return; }
    renderTip(actor, lastEvent.clientX, lastEvent.clientY);
  };

  view?.addEventListener('pointermove', (e) => {
    if (e.buttons !== 0) { hide(); return; }
    lastEvent = e;
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(pick);
    }
  });
  view?.addEventListener('pointerleave', hide);
  view?.addEventListener('pointerdown', hide);
}
