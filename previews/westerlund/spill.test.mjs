// Run: node --test spill.test.mjs. No three.js: a ship of plain cells.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, lattice } from './sim.js'; import { Spill, castaways, aboard, kindAt, SMALL } from './spill.js';
const box = (x0, x1, h, s) => { const P = []; for (let x = x0; x < x1; x += s) for (let y = -h; y < h; y += s) for (const z of [-h, h]) { P.push(x, y, z, x + s, y, z, x, y + s, z, x + s, y + s, z, x, y + s, z, x + s, y, z); } return P; };
const spec = (fleet, { len = 200, hab = false } = {}) => { const l = lattice(box(-100, 100, 18, 8), 8), u = (name, kind, hold, parent, crew, mods = []) => ({ name, kind, hold, parent, at: [0, 0, 0], w: 0, s: 8, cells: l.at, near: l.near, r: 6, mods, crew, cans: 0 });
  return { fleet, station: false, len, units: [u('Main hull', 'root', undefined, null, true, [{ kind: 'bridge', name: 'Bridge', cell: 0, id: 'b' }])] }; };
const fight = (fleet, o) => { const S = new Sim(spec(fleet, o), 3), P = new Spill(S, { seed: 5 }), rows = []; S.hit([20, 0, 0], 'torpedo'); for (let i = 0; i < 120; i++) { S.step(); rows.push(...P.scan(S.changed)); S.changed.clear(); } return { S, P, rows }; };
test('a torn crew part sends people out: no more than are aboard, each cell one time, and the same seed gives the same list', () => {
  const a = fight('exu'), b = fight('exu'); assert.ok(a.rows.length > 0, 'nobody'); assert.ok(a.rows.length <= aboard(200)); assert.deepEqual(a.rows, b.rows);
  assert.equal(new Set(a.rows.map((q) => q.id)).size, a.rows.length); const again = a.P.scan(a.S.chunks); assert.ok(a.rows.length + again.length <= aboard(200));
});
test('the start is at the open hull, and the speed holds the air and the wreck', () => {
  const { rows } = fight('exu'); for (const q of rows) { assert.ok(q.p.every(Number.isFinite) && q.v.every(Number.isFinite)); assert.ok(Math.hypot(...q.p) < 400); assert.ok(Math.hypot(...q.v) > 1); }
});
test('the ASI and the Xenoforms have no people; a fighter has one', () => { assert.equal(fight('asi').rows.length, 0); assert.equal(fight('xft').rows.length, 0); assert.equal(aboard(SMALL - 1), 1); });
test('kinds are those of the fleet', () => {
  const u = { mods: [] }, r = () => .5; assert.equal(kindAt('exu', u, r), 'person'); assert.equal(kindAt('cng', u, r), 'body'); assert.equal(kindAt('mma', u, r), 'tissue'); assert.equal(kindAt('uic', u, () => .99), 'meta');
  assert.equal(kindAt('nmb', { mods: [{ kind: 'reactor' }] }, r), 'machine'); assert.equal(kindAt('nmb', { mods: [{ kind: 'bridge' }] }, r), 'xeno'); assert.equal(kindAt('asi', u, r), null);
});
test('who left in pods does not go out, and an empty ship gives nobody', () => {
  const S = new Sim(spec('exu'), 3), P = new Spill(S, { seed: 5 }); S.crew = 'gone'; S.hit([20, 0, 0], 'torpedo'); assert.equal(P.scan(S.changed).length, 0);
});
test('the list for the rescue: they drift on, and the air runs out', () => {
  const { rows } = fight('mma'), a = castaways(rows, 10) /* the Reach: nearly all of them live */, b = castaways(rows, 1e5); assert.equal(a.length, rows.length); assert.ok(a.some((q) => q.alive)); assert.ok(b.every((q) => !q.alive && q.air === 0));
  const q = rows[0], w = castaways([q], q.t + 2)[0].where; assert.ok(Math.abs(w[0] - q.p[0] - 2 * q.v[0]) < 1e-9);
});
test('the Reach of one hole goes out together, and two holes stay apart; who is collected does not drift', () => {
  const S = new Sim(spec('mma'), 3), P = new Spill(S, { seed: 5 }), u = S.units[0], c = S.chunks[0], by = (x) => u.cells.findIndex((e) => Math.abs(e[0] - x) < 8);
  const [a, b, far] = [by(-90), by(-90), by(90)].map((i) => P.person('tissue', u, c, i, false));
  assert.equal(a.g, b.g); assert.equal(a.t, b.t); assert.ok(Math.hypot(...a.v.map((x, k) => x - b.v[k])) < 1); assert.notEqual(a.g, far.g); assert.ok(Math.abs(far.p[0] - a.p[0]) > 100);
  assert.equal(castaways([{ ...a, hook: [0, 0, 0], pull: a.t + 5 }], a.t + 6).length, 0);
});
