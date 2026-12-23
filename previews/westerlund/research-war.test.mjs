// node --test previews/westerlund/research-war.test.mjs   Laboratories in the two wars
import test from 'node:test';
import assert from 'node:assert/strict';
import { LabWar, attach } from './research-war.js';
import { World, CAP } from './research.js';
import { War as Build, plansOf } from './build-war.js';
import { DAY } from './build-data.js';
import { levelOf } from './strength.js';
import { size } from './intel.js';
const run = (seed, days) => { const w = new LabWar({ seed }); while (w.day < days) w.step(); return w; };
test('a war with laboratories: fights teach, ships get a small lead, knowledge moves, and the same seed gives the same war', () => {
  const a = run(3, 45), b = run(3, 45); assert.equal(JSON.stringify(a.log), JSON.stringify(b.log)); assert.deepEqual(a.world.labs.nmb.save(), b.world.labs.nmb.save()); assert.ok(Object.values(a.world.labs).some((l) => Object.keys(l.proof).some((k) => k.startsWith('foe:')))); assert.ok(a.world.log.filter((e) => e.kind === 'done').length > 20); assert.ok(a.world.log.some((e) => e.from));
  let better = 0; for (const m of a.fleets) for (const s of m.ships) if (m.f !== 'xft') { const k = s.level / levelOf(m.f, size(s)); assert.ok(k >= 1 - 1e-9 && k <= 1 + CAP + 1e-9); if (k > 1) better++; } assert.ok(better > 0); for (const f of a.fs) assert.ok(a.store[f] >= 0);
});
test('a work of the Demiurges makes its owner the enemy of all, and peace returns when it is gone', () => { const w = new LabWar({ seed: 2 }), was = Object.fromEntries(w.fs.map((f) => [f, [...w.foes[f]].sort()])); w.world.labs.uic.piece('lee'); w.covet(); assert.equal(w.foes.uic.size, w.fs.length - 1); w.world.labs.uic.piece('lee', false); w.covet(); for (const f of w.fs) assert.deepEqual([...w.foes[f]].sort(), was[f]); });
test('the building war: structures teach, and the level of the laboratory reaches the tools that are ordered after it', async () => {
  const war = new Build({ seed: 1, factions: { exu: { at: [0, 0, 0], start: { plate: 5e8, parts: 1e8, fuel: 6e7, supplies: 5e7 } } }, plans: await plansOf(['exu']) }), world = new World({ seed: 1, factions: ['exu'] }), day = attach(war, world), lab = world.labs.exu; for (let i = 0; i < 3; i++) assert.ok(war.order({ by: 'exu', what: 'def1', place: [2e6, i * 2e5, 0] }).ok); let d = 0; for (; d < 60 && (lab.proof.built || 0) < 3; d++) { war.run((d + 1) * DAY); day(); } assert.equal(lab.proof.built, 3); assert.equal(war.power('exu').level, 1); assert.ok(lab.pick('build:2')); let n = 0; while (lab.level() < 2 && n++ < 400) { world.step('exu', () => 1); day(); } assert.equal(n, 100); assert.equal(war.power('exu').level, 2);
  const [one] = war.list({ by: 'exu', kind: 'def' }); war.attack(one.id, { hits: 2, joules: 1e8 }); war.run(war.t + 5 * DAY); day(); assert.equal(lab.proof.built, 3, 'a repair is no new structure'); for (let i = 0; i < 60 && war.state(one.id).phase !== 'dead'; i++) war.attack(one.id, { hits: 40, joules: 5e10 }); assert.equal(war.state(one.id).phase, 'dead'); day(); assert.equal(lab.proof.built, 2, 'a lost one does not count'); const again = World.load(world.save()); attach(war, again)(); assert.equal(again.labs.exu.proof.built, 2, 'also after a save');
});
