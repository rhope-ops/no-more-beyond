// The faults that the review of 2026-12-24 found in the fight: boarding, joints and the seven new weapons. Each test failed before its repair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, look } from './battle.js';
import { Eyes, boardChance, boardWork } from './play-plan.js';
import { SHIPS } from './battle-ships.js';

const clone = (s, more = {}) => ({ ...JSON.parse(JSON.stringify(s)), ...more }), ship = (id, more) => clone(SHIPS.find((s) => s.id === id), more);

test('the chance to board comes in slices of at most 8 ms, and it is the same chance', () => {
  const T = []; for (const id of ['spc-R-role1', 'exu-P-ship2', 'gfd-R-role1']) {
    const b = new Battle([ship('exu-P-ship2'), ship(id)], { seed: 1, d: 9000, sims: false, record: false }); b.sides[1].on = false; b.sides[1].why = 'order'; const v = { ...look(b, 0), seen: 'now' }, whole = boardChance(b, v, 0), w = boardWork(b, v, 0);
    assert.equal(w.q.ok, true, w.q.why); for (let n = 0; !w.done; n++) { assert.ok(n < 2000); const c = process.cpuUsage(); w.step(); const { user, system } = process.cpuUsage(c); T.push((user + system) / 1000); }
    assert.deepEqual(w.q, whole, id); assert.equal(w.q.n, 200);
  }
  T.sort((a, b) => a - b); assert.ok(T.length > 20, `${T.length} slices`); assert.ok(T[Math.floor(T.length * .95)] <= 8, `95 of 100 slices take at most ${T[Math.floor(T.length * .95)].toFixed(1)} ms`);
  const b = new Battle([ship('exu-P-ship2'), ship('gfd-R-role1')], { seed: 1, d: 9000, sims: false, record: false }); b.sides[1].on = false; let looks = 0; const w = boardWork(b, { ...look(b, 0), seen: 'now' }, 0, {}, () => looks++); w.step(5); assert.ok(looks <= 8 && !w.done, 'it looks at the clock after each bite');
});

test('only a scan shows how many people are alive in the other ship', () => {
  const b = new Battle([ship('exu-P-ship2'), ship('spc-R-role1')], { seed: 1, d: 8000, sims: false, record: false }); b.sides[1].on = false; const q = boardChance(b, new Eyes().see({ ...look(b, 0), seen: 'now' }, b), 0);
  assert.equal(q.ok, true, q.why); assert.equal(q.foeUp, null); assert.equal(q.foeDie, null); assert.equal(q.machine, false); b.sides[0].scan = b.turns; assert.ok(boardChance(b, new Eyes().see({ ...look(b, 0), seen: 'now' }, b), 0).foeUp > 0);
});
