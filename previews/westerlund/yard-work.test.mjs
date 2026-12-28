// The work on a hole (yard-work.js) and the way of a ship at the pier (guild-ways.js): node --test
import test from 'node:test'; import assert from 'node:assert/strict'; import { CREW, plan } from './yard-work.js'; import { BERTH, OFF, SECS, SIDE, angle, pier, seen, steps, way } from './guild-ways.js'; import { SHOTS } from './guild-shots.js';
const M = SHOTS.berth.m, range = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
test('a hole of any number of balls starts whole and ends closed, and it never grows again', () => {
  for (const n of [1, 2, 4, 7]) { const w = plan(n), a = w.at(0), z = w.at(1); assert.deepEqual(a.k, Array(n).fill(1)); assert.ok(z.k.every((k) => k < 1e-9)); assert.equal(a.soot, 1); assert.equal(z.soot, 0); let was = a; for (const x of range(600)) { const s = w.at(x); s.k.forEach((k, j) => assert.ok(k <= was.k[j] + 1e-9)); assert.ok(s.soot <= was.soot + 1e-9); was = s; } }
});
test('the hole closes piece by piece: the small balls one after the other, and the large one gets smaller with each plate', () => { const w = plan(4); for (const x of range(600)) assert.ok(w.at(x).k.slice(0, 3).filter((k) => k > .02 && k < .98).length <= 1); const after = [.54, .67, .79, .93].map((x) => w.at(x).k[3]); assert.ok(after[0] < .85 && after[1] < after[0] - .15 && after[2] < after[1] - .15 && after[3] < .02, after.join()); });
test('every burnt plate goes before the first new one comes, and each new one lies in its place before the weld starts', () => {
  const w = plan(4); for (const x of range(600)) { const s = w.at(x); if (s.on.length) assert.equal(s.off.length, 0); for (const q of s.on) if (q.j < 3 && s.k[q.j] < .98) assert.equal(q.s, 1); }
  assert.equal(w.at(0).off.length, 4); assert.deepEqual([w.at(1).off.length, w.at(1).on.length], [0, 0]);
});
test('cranes and crew move without a jump, both cranes work, somebody welds, and all are gone at the end', () => {
  const w = plan(4); let was = w.at(0); const arms = [0, 0], does = new Set(); for (const x of range(1200)) { const s = w.at(x); s.arms.forEach((a, i) => { arms[i] = Math.max(arms[i], a.s); assert.ok(a.j === was.arms[i].j ? Math.abs(a.s - was.arms[i].s) < .06 : a.s < .06 && was.arms[i].s < .06, `crane ${i} at ${x}`); }); s.crew.forEach((c) => does.add(c.does)); was = s; }
  assert.deepEqual(arms, [1, 1]); for (const d of ['weld', 'cut', 'wait', 'go']) assert.ok(does.has(d), d); assert.equal(w.at(1).crew.length, CREW); assert.ok(w.at(1).crew.every((c) => c.out === 1)); assert.ok(w.at(1).arms.every((a) => a.s < .01));
});
test('a ship leaves its berth to the side, turns away from the pier, and never comes nearer to the camera than it was', () => {
  for (const n of [1, 2, 3, 4]) { const a = way(n, 0), w0 = seen(M, a.p)[2]; assert.deepEqual(a.p.map(Math.round), pier(BERTH[n], OFF, 14).map(Math.round)); assert.ok(angle(n) > 90 && angle(n) < 220);
    for (const x of range(300)) { const w = way(n, x * SECS), q = seen(M, w.p); assert.ok(q[2] > w0 * .9, `berth ${n} at ${x}: ${q[2]} m`); assert.ok(q[0] > .3 && q[0] < .7 && q[1] > .5 && q[1] < .72, `berth ${n} at ${x}: ${q}`); const side = w.nose.reduce((s, y, i) => s + y * SIDE[i], 0); if (w.turn > .05 && w.turn < .85) assert.ok(side > 0, 'it turns over the pier'); } }
});
test('no step between two drawn moments is large, and the way starts and ends still', () => {
  for (const n of [1, 2, 3, 4]) { const l = steps(n, M, 44); assert.equal(l[0], 0); assert.equal(l.at(-1), SECS); for (let i = 1; i < l.length; i++) { const a = way(n, l[i - 1]), b = way(n, l[i]), p = seen(M, a.p), q = seen(M, b.p); assert.ok(l[i] > l[i - 1]); assert.ok(Math.hypot(p[0] - q[0], (p[1] - q[1]) * 9 / 16) < .035, `berth ${n} step ${i}`); assert.ok((b.turn - a.turn) * angle(n) < 9, `berth ${n} turns ${((b.turn - a.turn) * angle(n)).toFixed(1)} degrees in step ${i}`); } }
});
