// The wounds of a living ship (gore.js). THREE_DIR=…/node_modules/three node --test gore.test.mjs      No THREE_DIR: skipped, not passed
import test from 'node:test'; import assert from 'node:assert/strict';
const DIR = process.env.THREE_DIR;
if (!DIR) test('gore', { skip: 'THREE_DIR is not set' }, () => {});
else {
  const { library } = await import('./plan-models.mjs'); await library(DIR); const THREE = await import('three'), { Gore, MOST, HANG, HOLES, SHIPS } = await import('./gore.js'), { Yard, assemble } = await import('./yard.js');
  const ship = async (file, l, k) => { const f = file.slice(-6, -3), M = await import(`./${file}`), y = new Yard(M.pal, 3); M.models[l][k][2](y); const G = assemble(y, M.look, 1, f), u = G.userData; u.arm(); G.updateMatrixWorld(true); return { G, u, get sim() { return u.sim; } }; };
  const sun = () => Object.assign(new THREE.DirectionalLight('#fff', 3), {}), wound = (a, g, w, x) => { const S = a.sim, u = S.units.reduce((p, q) => (q.n > p.n ? q : p)), c = u.cells[Math.floor(u.n * x)]; S.hit([...c], { r: 26, e: 1.2 }); const n = g.open(a, S, w); S.changed.clear(); return n; };
  test('a ship of the Reach bleeds where it is hit, a ship of metal does not', async () => {
    const g = new Gore(new THREE.Scene(), sun()), m = await ship('new-exu.js', 'P', 'ship2'), r = await ship('new-mma.js', 'P', 'ship2'); assert.equal(wound(m, g, 1, .5), 0); assert.equal(g.n, 0); g.step(1); assert.ok(g.all.every((L) => !L.m.visible), 'nothing is drawn');
    const n = wound(r, g, 1, .5); assert.ok(n >= 1 && n <= HOLES, `${n} wounds`); g.step(1.1, [r]); assert.ok(g.all.every((L) => L.m.visible && L.had > 0)); const p = g.drop.g.attributes.a0, box = r.u.box.clone().expandByScalar(60); for (let i = 0; i < g.drop.had; i++) assert.ok(box.containsPoint(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i))), 'the blood starts at the hull');
    assert.equal(g.open(r, r.sim, 1.2), 0, 'the same wound opens one time'); g.free();
  });
  test('many wounds: the lists keep their size, the torn ends keep their places, and a new film begins clean', async () => {
    const g = new Gore(new THREE.Scene(), sun()), r = await ship('new-mma.js', 'P', 'ship3'); for (let i = 0; i < 60; i++) { wound(r, g, 1 + i * .2, (i * .37) % 1); g.step(1 + i * .2, [r]); } for (const [L, n] of [[g.lump, MOST.lump], [g.gut, MOST.gut], [g.drop, MOST.drop]]) { assert.ok(L.had <= n); for (const k of ['a0', 'a1', 'a2', 'a3']) assert.ok(L.g.attributes[k].array.every(Number.isFinite), `${k} is a number`); }
    assert.ok(g.hang.length > 3 && g.hang.length <= HANG); for (const h of g.hang) assert.equal(g.gut.g.attributes.a3.getW(h.j), 1); for (let i = HANG; i < g.gut.had; i++) assert.equal(g.gut.g.attributes.a3.getW(i), 0); g.clear(); g.step(0, [r]); assert.ok(g.all.every((L) => !L.m.visible && L.had === 0)); g.free();
  });
  test('a piece that flies with its ship carries its number, and the ships have their places', () => { const g = new Gore(new THREE.Scene(), sun()), o = new THREE.Vector3(1, 2, 3); assert.equal(g.u.uShip.value.length, SHIPS); g.put(g.drop, o, 1, o, 1, o, 0, .5, 0, 0, -1, 3); g.put(g.drop, o, 1, o, 1, o, 0, .5, 0, 0); g.put(g.gut, o, 1, o, 1, o, 0, .5, 0, 0, 4); const w = (L, i) => L.g.attributes.a3.getW(i); assert.equal(w(g.drop, 0), 4, 'ship 2'); assert.equal(w(g.drop, 1), 0, 'no ship'); assert.equal(w(g.gut, 4), 1, 'a torn end'); assert.equal(g.u.uIce.value, 0, 'the films keep their blood'); g.free(); });
  test('a living mine that bursts bleeds without a ship: all pieces start at its place, and the lists keep their size', () => {
    const g = new Gore(new THREE.Scene(), sun()), p = new THREE.Vector3(30, -20, 260), o = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1); g.spill(p, o, z, 9, 2); g.step(2.1); const n = g.all.map((L) => L.had); assert.ok(g.all.every((L) => L.m.visible && L.had > 10), `${n}`);
    for (const L of g.all) for (let i = L === g.gut ? HANG : 0; i < L.had; i++) { const q = L.g.attributes.a0; assert.ok(p.distanceTo(new THREE.Vector3(q.getX(i), q.getY(i), q.getZ(i))) < 1e-3); assert.ok(q.getW(i) >= 2, 'nothing starts before the burst'); }
    for (let k = 0; k < 30; k++) g.spill(p, o, z, 9, 3 + k); for (const [L, m] of [[g.lump, MOST.lump], [g.gut, MOST.gut], [g.drop, MOST.drop]]) { assert.ok(L.had <= m); for (const k of ['a0', 'a1', 'a2', 'a3']) assert.ok(L.g.attributes[k].array.every(Number.isFinite)); } g.free();
  });
}
