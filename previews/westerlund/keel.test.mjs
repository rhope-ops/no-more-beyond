// The hulls with one keel below (keel-nmb.js, keel-fleet-nmb.js), on the real models.  THREE_DIR=…/node_modules/three node --test keel.test.mjs      No THREE_DIR: the tests are skipped, not passed
// A new hull changes the look and no strength: each ship has the modules of the hull before it, in kind, number, size and cells. And it may not cost the game its speed
import test from 'node:test'; import assert from 'node:assert/strict'; import { STATS } from './keel-stats.js';
const DIR = process.env.THREE_DIR; if (!DIR) test('hulls with a keel', { skip: 'THREE_DIR is not set' }, () => {});
else {
  const { hooks } = await import('./audit-geo.mjs'); hooks(DIR); const { Yard, assemble } = await import('./yard.js'), { pal, look, models, before } = await import('./new-nmb.js'), { isSmall } = await import('./small.js');
  const build = (fn) => { const k = new Yard(pal, 7); fn(k); return { k, u: assemble(k, look, 1, 'nmb', false).userData }; }, sorted = (l) => [...l].sort((a, b) => a - b), same = (a, b, say) => { assert.equal(a.length, b.length, `${say}: number`); const B = sorted(b); sorted(a).forEach((v, i) => assert.ok(Math.abs(v - B[i]) < .01, `${say}: ${v}, before ${B[i]}`)); };
  // against the hull before. The Sovereign draws 66 turrets, and its rows of windows are details that a far ship leaves out (small.js)
  const MOST = { role10: 2.5, role11: 1.9, role13: 2.6, drone1: 2.2 };
  const kit = (k) => { const l = new Map(); for (const m of k.mods) if (m.kind !== 'drive') /* the drives follow the hull */ { const t = `${m.kind}|${m.name}`; l.set(t, [...(l.get(t) || []), m]); } return l; };
  for (const key of Object.keys(before)) test(`nmb-P-${key}`, () => {
    const { k, u } = build(models.P[key][2]), old = build(before[key][2]), a = kit(old.k), b = kit(k); assert.ok(STATS[key]); assert.deepEqual([...b.keys()].sort(), [...a.keys()].sort(), 'the kinds of module');
    for (const [t, l] of a) { same(b.get(t).map((m) => m.r), l.map((m) => m.r), `${t}, size`); same(b.get(t).map((m) => m.n || 0), l.map((m) => m.n || 0), `${t}, cells`); }
    assert.equal(k.info.short, undefined); for (const m of u.mouths) assert.ok(k.mods[m.mod], `a mouth without a gun: ${m.kind}`);
    assert.ok(u.tris <= old.u.tris * (MOST[key] ?? 1.25), `${u.tris} triangles, before ${old.u.tris}`);
  });
  test('the windows of a large ship are details for the far levels', () => { const k = new Yard(pal, 7); models.P.role10[2](k); let n = 0; for (const p of k.all) for (let i = 3; i < p.mat.length; i += 12) if (isSmall(p.mat[i])) n++; assert.ok(n > 25e3, `${n}`); });
}
