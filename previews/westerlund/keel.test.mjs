// The hulls with one keel below (keel-nmb.js, keel-fleet-nmb.js), on the real models.  THREE_DIR=…/node_modules/three node --test keel.test.mjs      No THREE_DIR: the tests are skipped, not passed
// A new hull changes the look and no strength: each ship has the modules of the hull before it, in kind, number, size and cells. And it may not cost the game its speed
import test from 'node:test'; import assert from 'node:assert/strict'; import { STATS } from './keel-stats.js';
const DIR = process.env.THREE_DIR; if (!DIR) test('hulls with a keel', { skip: 'THREE_DIR is not set' }, () => {});
else {
  const { hooks } = await import('./audit-geo.mjs'); hooks(DIR); const { Yard, assemble } = await import('./yard.js'), { pal, look, models, before } = await import('./new-nmb.js');
  const build = (fn) => { const k = new Yard(pal, 7); fn(k); return { k, u: assemble(k, look, 1, 'nmb', false).userData }; }, sorted = (l) => [...l].sort((a, b) => a - b), same = (a, b, say) => { assert.equal(a.length, b.length, `${say}: number`); const B = sorted(b); sorted(a).forEach((v, i) => assert.ok(Math.abs(v - B[i]) < .01, `${say}: ${v}, before ${B[i]}`)); };
  // against the hull before. The Sovereign draws 60 turrets and rows of windows along its whole length
  const MOST = { role10: 1.55, role11: 1.9, role13: 2.6, drone1: 2.2 };
  const kit = (k) => { const l = new Map(); for (const m of k.mods) if (m.kind !== 'drive') /* the drives follow the hull */ { const t = `${m.kind}|${m.name}`; l.set(t, [...(l.get(t) || []), m]); } return l; };
  test('the lean rows of windows show the same windows as the full ones, with far fewer triangles', async () => {
    const { gallery, galleryLean, DECK } = await import('./true-size.js'), rows = (fn, l, n) => { const k = new Yard(pal, 7); fn(k, l, n); const T = k.all.flatMap((p) => Array.from({ length: p.pos.length / 9 }, (_, i) => ({ p: p.pos.slice(i * 9, i * 9 + 9), lit: p.mat[i * 12 + 2] > .1 }))), c = Math.floor((l - 1) / 2.4); let s = '';
      // the highest triangle over each window and over each gap, one letter for each: lit or dark
      for (let j = 0; j < n; j++) for (let i = 0; i < c * 2 - 1; i++) { const x = (i / 2 + .5 - c / 2) * 2.4 + .01, z = (j + .5 - n / 2) * DECK + .02; let top = -1, lit = false; for (const { p, lit: q } of T) { const e = (a, b) => (p[b] - p[a]) * (z - p[a + 2]) - (p[b + 2] - p[a + 2]) * (x - p[a]), d = [e(0, 3), e(3, 6), e(6, 0)]; if (!(d.every((v) => v > 0) || d.every((v) => v < 0))) continue; const y = (d[1] * p[1] + d[2] * p[4] + d[0] * p[7]) / (d[0] + d[1] + d[2]); if (y > top) { top = y; lit = q; } } s += lit ? 'o' : '.'; } return { s, n: T.length }; };
    for (const [l, n] of [[118, 5], [90, 6], [80, 4], [84, 3]]) { const a = rows(gallery, l, n), b = rows(galleryLean, l, n); assert.ok(a.s.includes('o') && a.s.includes('.')); assert.equal(b.s, a.s, `${l} m, ${n} decks`); assert.ok(b.n < a.n * .7, `${b.n} triangles, before ${a.n}`); } });
  // two more hulls were drawn again without the keel. EXU: what Both Hands carried before, and nothing else may change
  const EXU = { 'folder|Folder engine': [84, 84], 'gun|Laser': [22, 22], 'gun|Point defence': Array(24).fill(13), 'gun|Railgun': Array(25).fill(29), 'gun|Sensor': [20], 'gun|Shield emitter': Array(4).fill(26), 'gun|Spine railgun': [72], 'missiles|Missile cells': [[64.85, 20], [64.85, 20], [76.73, 28], [76.73, 28], [79.42, 30], [79.42, 30], [79.42, 30], [79.42, 30]], 'radiator|Radiator': Array(4).fill(110.4), 'reactor|Reactor': [110], 'tank|Tank': Array(4).fill(32) };
  test('the redrawn Rhenium and Both Hands carry what they carried before', async () => { const E = await (await import('./game-models.js')).fleet('exu', 'P'), e = new Yard(E.pal, 7); E.models.P.ship5[2](e); const r = new Yard(pal, 7); models.P.ship4[2](r);
    for (const [say, k, want] of [['nmb-P-ship4', r, STATS.ship4], ['exu-P-ship5', e, EXU]]) { const has = kit(k); assert.equal(k.info.short, undefined, say); assert.deepEqual([...has.keys()].sort(), Object.keys(want).sort(), say); for (const [t, l] of Object.entries(want)) { same(has.get(t).map((m) => m.r), l.map((q) => q[0] ?? q), `${say} ${t}, size`); same(has.get(t).map((m) => m.n || 0), l.map((q) => q[1] ?? 0), `${say} ${t}, cells`); } } });
  for (const key of Object.keys(before)) test(`nmb-P-${key}`, () => {
    const { k, u } = build(models.P[key][2]), old = build(before[key][2]), a = kit(old.k), b = kit(k); assert.ok(STATS[key]); assert.deepEqual([...b.keys()].sort(), [...a.keys()].sort(), 'the kinds of module');
    for (const [t, l] of a) { same(b.get(t).map((m) => m.r), l.map((m) => m.r), `${t}, size`); same(b.get(t).map((m) => m.n || 0), l.map((m) => m.n || 0), `${t}, cells`); }
    assert.equal(k.info.short, undefined); for (const m of u.mouths) assert.ok(k.mods[m.mod], `a mouth without a gun: ${m.kind}`);
    assert.ok(u.tris <= old.u.tris * (MOST[key] ?? 1.25), `${u.tris} triangles, before ${old.u.tris}`);
  });
}
