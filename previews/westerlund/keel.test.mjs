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
  test('the keel is halfway between the black and the white pearl, the deck stays dark, and another tone is only for a comparison', () => { const count = (key, tone) => { const k = new Yard(pal, 7); if (tone != null) k.pale = tone; models.P[key][2](k); let half = 0, white = 0, low = 0; for (const p of k.all) for (let i = 0; i * 12 < p.mat.length; i++) if (p.mat[i * 12] > .9) { p.mat[i * 12] > .98 ? white++ : half++; if (p.nor[i * 9 + 1] < .7) low++; } return { half, white, low }; };
    for (const key of ['role10', 'ship3', 'role8', 'ship4', 'role5', 'ship1', 'fighter1']) { const now = count(key), dark = count(key, 0), white = count(key, 1), n = now.half - dark.half; assert.ok(n > 20, `${key}: ${n} plates of the keel`); assert.equal(now.white, dark.white, key); assert.equal(white.white - dark.white, n, `${key}: the same plates in white`); assert.ok(now.low - dark.low > n * .75, `${key}: ${now.low - dark.low} of ${n} plates do not look up`); } });
  // The fights take the parts of a ship from these files and find them on the model within 1 m (pictured() in show-field.js). A part that is not found keeps working when its piece of the hull breaks away. After a new hull: node intel-hulls.mjs <three>, node shipdata.js <three>, and its copy in play-ships.js
  test('the ships that are stored as plain data have their parts where the models have them', async () => { const { shipOf } = await import('./shipdata.js'), lost = []; let n = 0; for (const [file, list] of [['intel-hulls.js', 'HULLS'], ['battle-ships.js', 'SHIPS'], ['play-ships.js', 'HULLS']]) for (const s of Object.values((await import(`./${file}`))[list])) if (s.id.startsWith('nmb-P-')) { n++; const key = s.id.slice(6), y = new Yard(pal, 7); models.P[key][2](y); const free = [...shipOf(y, assemble(y, look, 1, 'nmb'), s.id, s.name, s.cls === 3 ? { size: 3 } : {}).parts];
      for (const p of s.parts) { const i = free.findIndex((q) => q.part === p.part && Math.hypot(...q.p.map((v, a) => v - p.p[a])) < 1); if (i < 0) lost.push(`${file} ${s.id}: ${p.name}`); else free.splice(i, 1); } for (const q of free) if (q.kind !== 'drive' || file !== 'intel-hulls.js') lost.push(`${file} ${s.id} does not have ${q.name}`); for (const c of s.crew) if (c.at >= 0 && Math.hypot(...c.p.map((v, a) => v - s.parts[c.at].p[a])) > 1) lost.push(`${file} ${s.id}: a crew member stands beside the ${s.parts[c.at].name}`); } assert.equal(n, 8); assert.deepEqual(lost, []); });
  // a saved ship keeps the parts that it lost as numbers of this list, and what it carries comes right behind it: so the length and the place of each part stay as they were before the keel
  test('the parts of a stored ship keep their numbers', async () => { const { HULLS } = await import('./intel-hulls.js'), { createHash } = await import('node:crypto'), LIST = { role1: [19, '048fc1351d21'], role2: [22, '5a47542ef1fd'], ship2: [39, '6bd1cc8621a9'], role5: [29, '24e92d3c3b7f'], role8: [26, '20314205e937'], ship3: [56, 'cc91a463668a'] }; for (const [key, [n, want]] of Object.entries(LIST)) { const { parts } = HULLS.find((s) => s.id === `nmb-P-${key}`); assert.equal(parts.length, n, key); assert.equal(createHash('sha256').update(parts.map((p) => `${p.name}|${p.part}`).join()).digest('hex').slice(0, 12), want, `${key}: ${parts.map((p) => p.name)}`); } });
  // Ships whose armament intentionally changed in Job 11 (Rhenium & Human Resources lost fighters for missiles/PD; Thorium gained railguns/PD; Osmium counts all 6 spine guns + 20 PD)
  const REARMED = {
    ship4: { 'bridge|Bridge': 1, 'folder|Folder engine': 2, 'tank|Tank': 6, 'gun|Railgun': 12, 'missiles|Missile cells': 6, 'gun|Point defence': 7, 'gun|Spine beam': 1, 'gun|Sensor': 1, 'reactor|Reactor': 1, 'gun|Shield emitter': 2, 'radiator|Radiator': 2 },
    role8: { 'bridge|Bridge': 1, 'folder|Folder engine': 1, 'gun|Spine beam': 1, 'gun|Railgun': 14, 'gun|Point defence': 10, 'gun|Shield emitter': 2, 'missiles|Missile cells': 1, 'reactor|Reactor': 1, 'tank|Tank': 3, 'radiator|Radiator': 2 },
    role10: { 'bridge|Bridge': 1, 'folder|Folder engine': 3, 'gun|Spine railgun': 6, 'gun|Railgun': 14, 'gun|Point defence': 20, 'gun|Sensor': 1, 'missiles|Missile cells': 2, 'gun|Shield emitter': 2, 'reactor|Reactor': 1, 'tank|Tank': 3, 'radiator|Radiator': 2 },
    carrier1: { 'bridge|Bridge': 1, 'folder|Folder engine': 1, 'gun|Railgun': 2, 'missiles|Missile cells': 5, 'gun|Sensor': 1, 'gun|Point defence': 8, 'gun|Laser': 2, 'reactor|Reactor': 1, 'radiator|Radiator': 2 },
  };
  const CHANGED = new Set(['gun|Railgun', 'gun|Point defence', 'gun|Spine railgun', 'gun|Spine beam', 'gun|Laser', 'missiles|Missile cells']);
  for (const key of Object.keys(before)) test(`nmb-P-${key}`, () => {
    const { k, u } = build(models.P[key][2]), old = build(before[key][2]), a = kit(old.k), b = kit(k); assert.ok(STATS[key]);
    if (REARMED[key]) {
      const want = REARMED[key];
      assert.deepEqual([...b.keys()].sort(), Object.keys(want).sort(), `${key}: exact module kinds`);
      for (const [t, n] of Object.entries(want)) {
        assert.equal(b.get(t).length, n, `${key} ${t} count`);
        if (!CHANGED.has(t) && a.has(t)) { same(b.get(t).map((m) => m.r), a.get(t).map((m) => m.r), `${key} ${t}, size`); same(b.get(t).map((m) => m.n || 0), a.get(t).map((m) => m.n || 0), `${key} ${t}, cells`); }
      }
    } else {
      assert.deepEqual([...b.keys()].sort(), [...a.keys()].sort(), 'the kinds of module');
      for (const [t, l] of a) { same(b.get(t).map((m) => m.r), l.map((m) => m.r), `${t}, size`); same(b.get(t).map((m) => m.n || 0), l.map((m) => m.n || 0), `${t}, cells`); }
    }
    assert.equal(k.info.short, undefined); for (const m of u.mouths) assert.ok(k.mods[m.mod], `a mouth without a gun: ${m.kind}`);
    assert.ok(u.tris <= old.u.tris * (MOST[key] ?? 1.25), `${u.tris} triangles, before ${old.u.tris}`);
  });
}
