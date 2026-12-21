export const AUTHOR_LINKS = [
  { label: 'GitHub', href: 'https://github.com/jessehatesbozos' },
  // LinkedIn goes here once the profile URL is supplied; a dead link is worse than none.
];

export const LANDING_STORAGE_KEY = 'paeio.landing.preference';

let headerObserver = null;
let resizeHandler = null;

export function readLandingPreference() {
  try {
    return globalThis.localStorage?.getItem(LANDING_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

export function rememberWorkstationChoice() {
  try {
    globalThis.localStorage?.setItem(LANDING_STORAGE_KEY, 'workstation');
  } catch {
    // Ignore storage errors (private mode, blocked storage, etc.).
  }
}

export function shouldAutoOpenGuided(search = globalThis.location?.search ?? '') {
  const qs = new URLSearchParams(search);
  if (qs.get('guided') === '1' || qs.get('guide') === '1') return true;
  if (qs.get('workstation') === '1') return false;
  if (qs.get('opening') === '1' || qs.get('intro') === '1') return false;
  return readLandingPreference() !== 'workstation';
}

function syncLandingHeaderOffset(header) {
  if (!header) return;
  const rect = header.getBoundingClientRect();
  document.body.style.setProperty('--landing-header-bottom', `${Math.ceil(rect.bottom)}px`);
}

export function mountLandingHeader() {
  const existing = document.getElementById('landing-header');
  if (existing) {
    document.body.classList.add('paeio-landing-active');
    syncLandingHeaderOffset(existing);
    return existing;
  }

  const header = document.createElement('header');
  header.id = 'landing-header';
  header.setAttribute('aria-label', 'Demonstrator overview');

  const title = document.createElement('h2');
  title.className = 'lh-title';
  title.textContent = 'What happened, and when did we know it?';

  const summary = document.createElement('p');
  summary.className = 'lh-summary';
  summary.textContent =
    'A 3D wing held at one moment while later records arrive. Each record carries when it happened and when it arrived, so you can watch a conclusion change.';

  const footer = document.createElement('div');
  footer.className = 'lh-footer';

  const byline = document.createElement('p');
  byline.className = 'lh-byline';
  byline.textContent = 'Prototype by Jesse Wilson. All data synthetic.';

  const links = document.createElement('nav');
  links.className = 'lh-links';
  links.setAttribute('aria-label', 'Author links');

  for (const { label, href } of AUTHOR_LINKS) {
    const link = document.createElement('a');
    link.className = 'lh-link';
    link.textContent = label;
    link.setAttribute('href', href);
    if (href.startsWith('http://') || href.startsWith('https://')) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    links.append(link);
  }

  footer.append(byline, links);
  header.append(title, summary, footer);

  document.body.append(header);
  document.body.classList.add('paeio-landing-active');
  syncLandingHeaderOffset(header);

  resizeHandler = () => syncLandingHeaderOffset(header);
  window.addEventListener('resize', resizeHandler);
  if (typeof ResizeObserver === 'function') {
    headerObserver = new ResizeObserver(() => syncLandingHeaderOffset(header));
    headerObserver.observe(header);
  }

  return header;
}

export function unmountLandingHeader() {
  headerObserver?.disconnect();
  headerObserver = null;
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler);
    resizeHandler = null;
  }
  document.getElementById('landing-header')?.remove();
  document.body.classList.remove('paeio-landing-active');
  document.body.style.removeProperty('--landing-header-bottom');
}
