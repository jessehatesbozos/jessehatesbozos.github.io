// FABRIC — executable core of Pins & Strings. Synthetic data only; probabilities attach to hypotheses, never people.
// Vocabulary: PIN entity · STRING relation · BRAID affiliation · TETHER dependency · SPLIT competing explanations
// THORN contradiction · KNOT convergence · SLACK unknown mass · FRAY lost support · SEVER ended (≠ DISPROVEN).

const clamp = (x) => Math.max(0, Math.min(1, x));

export class Fabric {
  constructor() { this.pins = new Map(); this.strings = []; this.hyps = new Map(); this.log = []; }

  pin(id, type, props = {}) { this.pins.set(id, { id, type, ...props }); return id; }

  /** STRING. kind: 'string' | 'braid' | 'tether'. Bitemporal: validAt (happened) / knownAt (learned). PROV: source, derivedFrom. */
  string(from, to, rel, o = {}) {
    const s = { id: `s${this.strings.length + 1}`, from, to, rel, kind: o.kind ?? 'string', validAt: o.validAt, validTo: o.validTo ?? Infinity,
      knownAt: o.knownAt, source: o.source, derivedFrom: o.derivedFrom ?? null, status: o.status ?? 'ALLEGED', cutAt: null };
    this.strings.push(s); return s;
  }

  live(t = Infinity) { return this.strings.filter(s => s.knownAt <= t && (s.cutAt === null || s.cutAt > t) && s.status !== 'DISPROVEN'); }

  /** Root origin of a source, following derivedFrom (W3C PROV wasDerivedFrom). */
  root(src) { const d = this.strings.find(x => x.source === src && x.derivedFrom); return d ? this.root(d.derivedFrom) : src; }

  hypothesis(id, effect, label) { this.hyps.set(id, { id, effect, label, evidence: [] }); }
  bear(hypId, stringId, support, against = 0) { this.hyps.get(hypId).evidence.push({ stringId, support, against }); }

  /** Dempster–Shafer combination over {H, ¬H, Θ}; one mass per independent, still-live root. */
  weigh(hypId, t = Infinity) {
    const ids = new Set(this.live(t).map(s => s.id)); const used = new Map(); let m = { h: 0, n: 0, u: 1 }, worstK = 0;
    for (const e of this.hyps.get(hypId).evidence) {
      const s = this.strings.find(x => x.id === e.stringId); if (!ids.has(s.id)) continue;
      const r = this.root(s.source), origin = this.strings.find(x => x.source === r && !x.derivedFrom);
      if (origin && !ids.has(origin.id)) continue;                 // copy of a cut source FRAYs with it
      if (used.has(r)) continue; used.set(r, s.id);                  // copies are one strand
      const b = { h: e.support, n: e.against, u: 1 - e.support - e.against };
      const k = m.h * b.n + m.n * b.h; worstK = Math.max(worstK, k);
      if (k >= 1) return { belief: 0, disbelief: 0, slack: 0, thorn: true, strands: [...used.values()] };
      m = { h: (m.h * b.h + m.h * b.u + m.u * b.h) / (1 - k), n: (m.n * b.n + m.n * b.u + m.u * b.n) / (1 - k), u: (m.u * b.u) / (1 - k) };
    }
    const r3 = (x) => +x.toFixed(3);
    return { belief: r3(m.h), disbelief: r3(m.n), slack: r3(m.u), plausibility: r3(1 - m.n), thorn: worstK > 0.3, strands: [...used.values()] };
  }

  /** SPLIT: pignistic probability across competing hypotheses (Smets), normalised. */
  split(effect, t = Infinity) {
    const hs = [...this.hyps.values()].filter(h => h.effect === effect);
    const raw = hs.map(h => { const w = this.weigh(h.id, t); return [h.id, w.belief + w.slack / 2]; });
    const z = raw.reduce((a, [, v]) => a + v, 0) || 1;
    return Object.fromEntries(raw.map(([id, v]) => [id, +(v / z).toFixed(3)]));
  }

  /** Shannon entropy of the SPLIT, in bits. */
  entropy(effect, t) { return -Object.values(this.split(effect, t)).reduce((a, p) => a + (p > 0 ? p * Math.log2(p) : 0), 0); }

  /** LOOSE END: expected information gain of a candidate observation, simulated over its possible outcomes. */
  looseEnds(effect, candidates) {
    const h0 = this.entropy(effect);
    return candidates.map(c => {
      let eh = 0;
      for (const o of c.outcomes) {                                 // o: { p, bears: [{hyp, support, against}] }
        const snap = [...this.hyps.values()].map(h => [h, h.evidence.length]);
        const s = this.string(c.id, effect, 'observes', { validAt: 0, knownAt: 0, source: `sim:${c.id}:${o.label}` });
        o.bears.forEach(b => this.bear(b.hyp, s.id, b.support, b.against ?? 0));
        eh += o.p * this.entropy(effect);
        snap.forEach(([h, n]) => (h.evidence.length = n)); this.strings.pop();
      }
      return { id: c.id, gainBits: +Math.max(0, h0 - eh).toFixed(3) };
    }).sort((a, b) => b.gainBits - a.gainBits);
  }

  /** Truth maintenance. CUT withdraws a string from reasoning at time t; SEVER ends a real relation; DISPROVE marks it never existed. */
  cut(id, t = 0) { const s = this.strings.find(x => x.id === id); s.cutAt = t; this.log.push({ op: 'CUT', id, t }); return s; }
  sever(id, at) { const s = this.strings.find(x => x.id === id); s.validTo = at; this.log.push({ op: 'SEVER', id, at }); return s; }
  disprove(id) { const s = this.strings.find(x => x.id === id); s.status = 'DISPROVEN'; this.log.push({ op: 'DISPROVE', id }); return s; }

  /** KNOT: pins where ≥ n live strings converge. BRAID: pins linked by braid-kind strings. */
  knots(n = 3, t) { const c = {}; this.live(t).forEach(s => { c[s.from] = (c[s.from] ?? 0) + 1; c[s.to] = (c[s.to] ?? 0) + 1; }); return Object.keys(c).filter(k => c[k] >= n); }
  braids(t) { return this.live(t).filter(s => s.kind === 'braid').map(s => [s.from, s.to, s.status]); }
}
