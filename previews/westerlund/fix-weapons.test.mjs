// The faults that the review of 2026-12-24 found in the fight: boarding, joints and the seven new weapons. Each test failed before its repair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, look } from './battle.js';
import { Eyes, boardChance, boardWork } from './play-plan.js';
import { SHIPS } from './battle-ships.js';
import { HULLS } from './intel-data.js';
import { Melee } from './melee.js';
import { fighter, ready, told } from './play-world.js';
import { create, open } from './game-systems.js';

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

test('mines of a real game: a mine that nobody woke lies there in the next fight, after a save too', () => {
  const g = create({ seed: 1 }), at = g.w.ships[g.w.me.ship].at, foe = Object.keys(g.w.ships).find((id) => g.w.ships[id].own === 'pir' && g.w.ships[id].state === 'fit' && HULLS[g.w.ships[id].hull]); g.w.ships[foe].at = at;
  const start = (G) => { G.x('test').fight({ sides: [[G.w.me.ship], [foe]], place: at, why: 'test' }); const setup = G.setup((q) => fighter(q)); return { setup, R: ready(setup) }; }, A = start(g), P = A.R.place, own = { ...A.R.own, mines: 2, mineAct: 'pull' };
  const b = new Melee([own, A.R.foe], { seed: 3, at: P.at, teams: [0, 1], rocks: P.rocks, mines: P.mines, sims: false }); b.sides[1].on = false; b.turn([[{ t: 0, do: 'mine', act: 'pull' }], []]); for (const m of b.mines) if (!m.legacy) { m.live = true; m.c = [m.c[0], 90000, m.c[2]]; } // far from both ships, so nobody wakes them
  const laid = b.mines.filter((m) => !m.legacy).length; assert.ok(laid > 0); const r = told(b, A.setup, [0, 0], g.systems); g.end({ ...r, won: null, lost: [], fled: [g.w.me.ship], taken: [] });
  const g2 = open(g.save()), again = start(g2), kept = again.setup.field.content.left.filter((q) => q.kind === 'mine').length; assert.equal(kept, laid); const next = again.R.place;
  assert.equal(next.mines.filter((m) => m.act === 'pull' && m.own).length, laid); assert.equal(next.rocks.some((q) => q.left?.kind === 'mine'), false, 'a mine is no rock'); assert.equal(ready(again.setup).place.mines.length, next.mines.length, 'ready() twice gives them one time each');
});

test('a hex full of wreckage forgets wreckage, not mines', () => { const g = create({ seed: 1 }), at = g.w.ships[g.w.me.ship].at; g.keep(at, [...Array.from({ length: 120 }, (_, i) => ({ kind: 'debris', balls: [[1000 + i, 200, 300, 99], [1200, 200, 300, 90]] })), { kind: 'mine', c: [1, 2, 3], own: 'exu', act: 'fly' }]); const l = Object.values(g.w.hexes).find((h) => h.left).left; assert.equal(l.length, 13); assert.equal(l.at(-1).kind, 'mine'); });
