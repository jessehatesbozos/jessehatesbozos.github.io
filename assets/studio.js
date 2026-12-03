// Cinematic Industrial Editorial — Interactive Stage, Systems Inspector & Motion
(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Scroll-triggered editorial reveals
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));
  }

  // 2. Restrained hero backdrop parallax
  const heroImg = document.querySelector('.hero-backdrop img');
  if (heroImg && !reducedMotion) {
    let ticking = false;
    window.addEventListener(
      'scroll',
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          const y = Math.min(window.scrollY, 900);
          heroImg.style.transform = `scale(1.03) translate3d(0, ${y * 0.08}px, 0)`;
          ticking = false;
        });
      },
      { passive: true },
    );
  }

  // 3. Interactive Showcase Stage Switchers (Still Renders <-> Live Interactive Embeds)
  document.querySelectorAll('[data-stage]').forEach(stage => {
    const viewport = stage.querySelector('.stage-viewport');
    const badge = stage.querySelector('.stage-badge');
    const caption = stage.querySelector('.stage-caption');
    const tabs = stage.querySelectorAll('.stage-tab');

    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.setAttribute('aria-pressed', 'false'));
        tab.setAttribute('aria-pressed', 'true');

        const mode = tab.dataset.mode || 'image';
        const src = tab.dataset.src;
        const alt = tab.dataset.alt || '';
        const label = tab.dataset.badge || '';
        const desc = tab.dataset.caption || '';

        if (badge && label) badge.textContent = label;
        if (caption && desc) caption.textContent = desc;

        if (!viewport || !src) return;
        const existingMedia = viewport.querySelector('img, iframe');
        if (existingMedia) existingMedia.remove();

        if (mode === 'iframe') {
          const iframe = document.createElement('iframe');
          iframe.src = src;
          iframe.title = alt || 'Live interactive demonstration';
          iframe.loading = 'eager';
          iframe.allow = 'fullscreen; xr-spatial-tracking';
          viewport.appendChild(iframe);
        } else {
          const img = document.createElement('img');
          img.src = src;
          img.alt = alt;
          viewport.appendChild(img);
        }
      });
    });
  });

  // 4. Paeio Systems Architecture Interactive Layer Inspector
  const PAEIO_LAYERS = {
    perception: {
      eyebrow: 'LAYER 01 · PERCEPTION & SPATIAL INTERFACE',
      title: 'Spatial Capture & Browser-Native Visualisation',
      body: 'Real-time WebGL/Three.js inspection pipelines, equirectangular spatial walkthroughs and calibrated visual state machines designed to make complex physical systems immediately inspectable in standard browsers.',
      diagram:
        '[ Physical / Synthetic Asset ]\n' +
        '        │  Blender / glTF / Equirectangular Cycles\n' +
        '        ▼\n' +
        '[ Browser Spatial Runtime ] ──▶ Deterministic Camera & Raycast State\n' +
        '        │\n' +
        '        ▼\n' +
        '[ Zero-Plugin Client Interface ] (Desktop 1440px + Mobile 390px)',
      tags: ['Three.js / WebGL', 'Blender 5.4 / GLB', 'Pannellum 360°', 'Spatial Telemetry'],
    },
    contracts: {
      eyebrow: 'LAYER 02 · ONTOLOGY & SCHEMA CONTRACTS',
      title: 'Strict Data Contracts & Provenance Boundaries',
      body: 'Ontology-aligned relational modelling and strict JSON Schema validation (additionalProperties: false) separating verified observations from unconfirmed estimates, with atomic state persistence and secret redaction.',
      diagram:
        '[ Heterogeneous Inputs ]\n' +
        '        │  Conditional HTTP (ETag / 304) + Isolation\n' +
        '        ▼\n' +
        '[ Schema Validator ] ──▶ Rejects Drift / Redacts Credentials\n' +
        '        │\n' +
        '        ▼\n' +
        '[ Atomic Provenance Store ] (SHA-256 + Timestamped Receipts)',
      tags: ['JSON Schema', 'Palantir Foundry Ontology', 'SQL / MySQL', 'Provenance Ledgers'],
    },
    orchestration: {
      eyebrow: 'LAYER 03 · MULTI-AGENT ORCHESTRATION',
      title: 'Bounded Local Execution & Isolated Tooling',
      body: 'Coordinated multi-agent execution separating read-only research, isolated Playwright CDP browser automation, deterministic code verification and human-approved commercial actions under strict safety boundaries.',
      diagram:
        '[ Coordinator ] ──▶ Routes Scoped Tasks (Bounded Timeouts & Retries)\n' +
        '      ├──▶ [ Isolated Playwright CDP Profile ] (Zero Host-Session Coupling)\n' +
        '      ├──▶ [ Engineering / QA Verification ]\n' +
        '      └──▶ [ Execution Receipt & Audit Trail ]',
      tags: ['Playwright CDP', 'MCP Tooling', 'Multi-Agent Routing', 'Isolated Environments'],
    },
    verification: {
      eyebrow: 'LAYER 04 · DETERMINISTIC VERIFICATION',
      title: 'Reference-Checked Solvers & Automated QA',
      body: 'Every critical algorithm and user-facing interface is backed by automated verification: independent reference implementations, headless browser assertions, zero-overflow layout checks and reproducible handover notes.',
      diagram:
        '[ Core Solver / UI Build ]\n' +
        '        ├──▶ 200 Seeded Reference Checks (Exact Combinatorial Parity)\n' +
        '        ├──▶ Playwright Visual & Console Error Gate (0 Errors)\n' +
        '        └──▶ Client-Owned Repository & Written Handover',
      tags: ['Deterministic Math QA', 'Playwright E2E', 'Python unittest', 'Reproducible Handover'],
    },
  };

  const layerBtns = document.querySelectorAll('.arch-layer-btn');
  const panelEyebrow = document.getElementById('paeio-eyebrow');
  const panelTitle = document.getElementById('paeio-title');
  const panelBody = document.getElementById('paeio-body');
  const panelDiagram = document.getElementById('paeio-diagram');
  const panelTags = document.getElementById('paeio-tags');

  layerBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.layer;
      const spec = PAEIO_LAYERS[key];
      if (!spec) return;
      layerBtns.forEach(b => b.setAttribute('aria-pressed', 'false'));
      btn.setAttribute('aria-pressed', 'true');
      if (panelEyebrow) panelEyebrow.textContent = spec.eyebrow;
      if (panelTitle) panelTitle.textContent = spec.title;
      if (panelBody) panelBody.textContent = spec.body;
      if (panelDiagram) panelDiagram.textContent = spec.diagram;
      if (panelTags) {
        panelTags.innerHTML = '';
        for (const tag of spec.tags) {
          const span = document.createElement('span');
          span.textContent = tag;
          panelTags.appendChild(span);
        }
      }
    });
  });

  // 5. Asynchronous Written Enquiry Composer (client-side mailto builder, zero backend storage)
  const form = document.getElementById('written-enquiry-form');
  if (form) {
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const data = new FormData(form);
      const name = String(data.get('name') || '').trim();
      const org = String(data.get('org') || '').trim();
      const scope = String(data.get('scope') || '').trim();
      const budget = String(data.get('budget') || '').trim();
      const brief = String(data.get('brief') || '').trim();

      const subject = encodeURIComponent(`Project Enquiry — ${scope || 'Scoped Commission'}${org ? ` (${org})` : ''}`);
      const body = encodeURIComponent(
        [
          'Hi Jesse,',
          '',
          `Name: ${name || 'Not provided'}`,
          `Organisation: ${org || 'Not provided'}`,
          `Engagement Type: ${scope || 'Not specified'}`,
          `Indicative Budget / Timeline: ${budget || 'To be confirmed'}`,
          '',
          'Written Brief:',
          brief || '(Please attach or paste your specification here.)',
        ].join('\n'),
      );
      window.location.href = `mailto:jessmichaelwilson@gmail.com?subject=${subject}&body=${body}`;
    });
  }
})();
