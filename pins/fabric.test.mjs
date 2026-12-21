import test from 'node:test'; import assert from 'node:assert/strict';
import { Fabric } from './fabric.mjs';

export function scenario() {
  const f = new Fabric();
  ['PersonA', 'PersonB', 'Txn', 'Maint', 'Gap', 'Count'].forEach(p => f.pin(p, 'synthetic'));
  const a = f.string('PersonA', 'Txn', 'recorded', { validAt: 9, knownAt: 9, source: 'ledger' });
  const b = f.string('PersonB', 'Maint', 'filed', { validAt: 9, knownAt: 17, source: 'maint-log' });
  const c = f.string('Count', 'Gap', 'measured', { validAt: 14, knownAt: 14, source: 'stock-count' });
  const copy = f.string('Count', 'Gap', 'reported', { validAt: 14, knownAt: 15, source: 'email-copy', derivedFrom: 'stock-count' });
  f.string('Txn', 'Gap', 'contributes', { validAt: 9, knownAt: 9, source: 'ledger-x' });
  f.string('PersonA', 'PersonB', 'affiliated', { kind: 'braid', validAt: 0, knownAt: 0, source: 'roster', status: 'ESTABLISHED' });
  f.hypothesis('H1', 'Gap', 'Recording error'); f.hypothesis('H2', 'Gap', 'Unrecorded transfer');
  f.bear('H1', a.id, 0.4); f.bear('H1', c.id, 0.3, 0.1); f.bear('H1', copy.id, 0.3, 0.1);
  f.bear('H2', b.id, 0.35); f.bear('H2', c.id, 0.2, 0.2);
  return { f, a, b, c, copy };
}

test('AS-OF hides what was not yet known', () => { const { f } = scenario(); assert.equal(f.weigh('H2', 12).strands.length, 0); assert.equal(f.weigh('H2', 18).strands.length, 2); });
test('a copy never counts as a second strand', () => { const { f } = scenario(); assert.equal(f.weigh('H1').strands.length, 2); });
test('cutting a source frays its copies', () => { const { f, c } = scenario(); f.cut(c.id); assert.equal(f.weigh('H1').strands.length, 1); });
test('SLACK is kept, not forced to 50/50', () => { const { f } = scenario(); const w = f.weigh('H2', 18); assert.ok(w.slack > 0.3); assert.ok(Math.abs(w.belief + w.disbelief + w.slack - 1) < 0.01); });
test('SPLIT sums to 1', () => { const { f } = scenario(); const s = f.split('Gap'); assert.ok(Math.abs(s.H1 + s.H2 - 1) < 0.01); });
test('THORN on strong conflict', () => { const { f, a } = scenario(); f.bear('H1', f.string('X', 'Gap', 'denies', { knownAt: 1, source: 'audit' }).id, 0, 0.9); assert.equal(f.weigh('H1').thorn, true); });
test('information gain prefers the discriminating observation', () => {
  const { f } = scenario();
  const r = f.looseEnds('Gap', [
    { id: 'gate-log', outcomes: [{ label: 'moved', p: .5, bears: [{ hyp: 'H2', support: .8 }] }, { label: 'none', p: .5, bears: [{ hyp: 'H1', support: .8 }] }] },
    { id: 'weather', outcomes: [{ label: 'rain', p: 1, bears: [] }] }]);
  assert.equal(r[0].id, 'gate-log'); assert.ok(r[0].gainBits > 0); assert.equal(r[1].gainBits, 0);
});
test('SEVER is not DISPROVE', () => { const { f } = scenario(); const s = f.braids()[0]; const id = f.strings.find(x => x.kind === 'braid').id;
  f.sever(id, 50); assert.equal(f.braids().length, 1); f.disprove(id); assert.equal(f.braids().length, 0); });
test('KNOT finds convergence', () => { const { f } = scenario(); assert.ok(f.knots(3).includes('Gap')); });
test('no person carries a probability', () => { const { f } = scenario(); for (const h of f.hyps.values()) assert.ok(!f.pins.has(h.id)); });
