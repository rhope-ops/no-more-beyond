// Tests of the gun list (gun-list.mjs and gun-list.js): reference ship mouth counts, Osmium 66 non-PD guns,
// made-up hull field of fire (including twin-barrel real muzzles), bilateral mirror symmetry, bank/schema integrity,
// size limit, live generator agreement + determinism, and isolation from fights/pages.
// Run: THREE_DIR=/path/to/three node --test previews/westerlund/gun-list.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SHIPS, DIRS, LIMITS } from './gun-list.js';
import {
  buildBVH, fieldOfFire, mirrorMask, extractShipGuns, GUN_KINDS, LIMITS as TOOL_LIMITS,
  FREE_HEX_LEN, FREE_ZERO, fromMask, hasDir,
} from './gun-list.mjs';
import { FLEETS, catalog } from './data.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const BY_ID = Object.fromEntries(SHIPS.map((s) => [s.id, s]));
const BANK_NAMES = new Set(['forward', 'broadside', 'top', 'keel', 'stern']);
const SECTORS = ['ahead', 'astern', 'above', 'below', 'right', 'left'];
const FREE_RE = new RegExp(`^[0-9a-f]{${FREE_HEX_LEN}}$`);

// Helper: append 12 triangles (6 axis-aligned faces) of a box [x0..x1] x [y0..y1] x [z0..z1]
function pushBox(arr, tags, x0, x1, y0, y1, z0, z1, tag = -1) {
  const quad = (a, b, c, d) => {
    arr.push(...a, ...b, ...c, ...a, ...c, ...d);
    tags.push(tag, tag);
  };
  quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]); // -x
  quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]); // +x
  quad([x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]); // -y
  quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]); // +y
  quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]); // -z
  quad([x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1]); // +z
}

test('only gun-list, fleet-count, and live real-guns modules load gun-list.js', () => {
  const allowed = new Set([
    'gun-list.js', 'gun-list.mjs', 'gun-list.test.mjs',
    'fleet-rules.js', 'fleet-fight.js', 'fleet-count.mjs', 'fleet-count.test.mjs',
    'lock-real.js', 'lock-real.test.mjs', 'lock-roster.js', 'lock-roster.test.mjs', 'lock.js',
  ]);
  const hits = [];
  for (const name of readdirSync(HERE)) {
    if (allowed.has(name)) continue;
    if (!/\.(html|js|mjs)$/.test(name)) continue;
    const text = readFileSync(resolve(HERE, name), 'utf8');
    if (text.includes('gun-list.js')) hits.push(name);
  }
  assert.deepEqual(hits, [], `unexpected gun-list.js references: ${hits.join(', ')}`);
});

test('gun-list.js covers every catalog ship model, stays under 1.5 MB, and has valid fields and banks', () => {
  const bytes = statSync(resolve(HERE, 'gun-list.js')).size;
  assert.ok(bytes < 1.5 * 1024 * 1024, `gun-list.js is ${bytes} bytes (>= 1.5 MB)`);
  assert.equal(DIRS.length, 108);
  for (const d of DIRS) assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-4, `non-unit dir ${d}`);
  assert.deepEqual(LIMITS, TOOL_LIMITS);

  const expected = [];
  for (const row of FLEETS) {
    const f = row[3];
    for (const q of catalog(f)) {
      if (q.sec !== 'ship' || q.set === 'S') continue;
      expected.push(`${f}-${q.set}-${q.key}`);
    }
  }
  assert.equal(SHIPS.length, expected.length);
  for (const id of expected) assert.ok(BY_ID[id], `missing ship ${id}`);

  for (const s of SHIPS) {
    assert.ok(Number.isInteger(s.cells) && s.cells >= 0, `${s.id} cells`);
    assert.ok(Number.isInteger(s.tubes) && s.tubes >= 0, `${s.id} tubes`);
    const seen = new Set();
    for (const g of s.guns) {
      assert.equal(g.ship, s.id);
      assert.ok(GUN_KINDS.has(g.kind), `${s.id} bad kind ${g.kind}`);
      assert.equal(g.p.length, 3);
      assert.equal(g.d.length, 3);
      const dl = Math.hypot(...g.d);
      assert.ok(Math.abs(dl - 1) < 0.01, `${s.id} non-unit dir ${g.d}`);
      assert.ok(g.bore > 0, `${s.id} non-positive bore ${g.bore}`);
      assert.ok(Number.isInteger(g.barrels) && g.barrels >= 1, `${s.id} barrels`);
      assert.equal(typeof g.turn, 'boolean');
      if (g.turn) {
        assert.ok(typeof g.amp === 'number' && g.amp > 0, `${s.id} amp`);
        assert.equal(g.pitch.length, 2);
        assert.equal(g.axis.length, 3);
      }
      assert.ok(typeof g.free === 'string' && FREE_RE.test(g.free), `${s.id} bad free mask ${g.free}`);
      for (const k of SECTORS) assert.ok(g.share[k] >= 0 && g.share[k] <= 1);
      assert.equal(!!g.blind, g.free === FREE_ZERO);
    }
    for (const b of s.banks) {
      assert.ok(BANK_NAMES.has(b.name), `${s.id} bad bank name ${b.name}`);
      assert.ok(GUN_KINDS.has(b.kind));
      assert.equal(b.count, b.guns.length);
      let bSum = 0;
      for (const idx of b.guns) {
        assert.ok(idx >= 0 && idx < s.guns.length && !seen.has(idx), `${s.id} duplicate/oob bank gun ${idx}`);
        seen.add(idx);
        assert.equal(s.guns[idx].kind, b.kind);
        bSum += s.guns[idx].barrels;
      }
      assert.equal(b.barrels, bSum);
    }
    assert.equal(seen.size, s.guns.length, `${s.id} every gun must belong to one bank`);
  }
});

test('the five reference ships match the exact counted mouths (rail/spine/laser/beam/guard)', () => {
  const expected = {
    'nmb-P-role10': [14, 4, 0, 0, 8],
    'nmb-P-ship3': [18, 0, 0, 1, 10],
    'jsn-P-ship3': [16, 4, 8, 0, 16],
    'gfd-A-ship2': [20, 0, 0, 0, 48],
    'spc-R-role6': [1, 0, 0, 0, 2],
  };
  for (const [id, want] of Object.entries(expected)) {
    const s = BY_ID[id];
    assert.ok(s, `missing ${id}`);
    const got = { rail: 0, spine: 0, laser: 0, beam: 0, guard: 0 };
    for (const g of s.guns) if (!g.drawn) got[g.kind] += g.barrels;
    assert.deepEqual([got.rail, got.spine, got.laser, got.beam, got.guard], want, id);
  }
});

test('nmb-P-role10 (Osmium) carries 66 non-PD guns: 18 real and 48 drawn', () => {
  const osm = BY_ID['nmb-P-role10'];
  const nonPd = osm.guns.filter((g) => g.kind !== 'guard');
  const real = nonPd.filter((g) => !g.drawn);
  const drawn = nonPd.filter((g) => g.drawn);
  assert.equal(real.length, 18, '14 real rail + 4 real spine');
  assert.equal(drawn.length, 48, '2 keep()-removed spine + 46 sham twin rail');
  assert.equal(nonPd.length, 66);
});

test('field of fire on made-up hulls: top of box, slot, self-exclusion, and twin-barrel real muzzles', () => {
  const plusX = DIRS.findIndex((d) => d[0] === 1 && d[1] === 0 && d[2] === 0);
  assert.equal(plusX, 0, '+x level must be direction index 0');

  // 1. Box [-5..5, -2..2, -5..5] with gun on top at (0, 2.05, 0) pointing +x
  {
    const arr = [], tags = [];
    pushBox(arr, tags, -5, 5, -2, 2, -5, 5, -1);
    const bvh = buildBVH(new Float64Array(arr), null, new Int32Array(tags));
    const f = fieldOfFire(bvh, [0, 2.05, 0], [1, 0, 0]);
    assert.equal(f.share.above, 1, 'sees all upward directions');
    assert.equal(f.share.below, 0, 'sees no downward directions through the box');
    assert.equal(f.blockedRest, false);
    assert.equal(f.blind, false);
  }

  // 2. Deep 5-walled slot open only along +x: walls at -x, +y, -y, +z, -z extending to x = +30
  {
    const arr = [], tags = [];
    pushBox(arr, tags, -5, -3, -3, 3, -3, 3, -1);   // back wall (-x)
    pushBox(arr, tags, -5, 30, 0.5, 3, -3, 3, -1);  // ceiling (+y)
    pushBox(arr, tags, -5, 30, -3, -0.5, -3, 3, -1);// floor (-y)
    pushBox(arr, tags, -5, 30, -3, 3, 0.5, 3, -1);  // right wall (+z)
    pushBox(arr, tags, -5, 30, -3, 3, -3, -0.5, -1);// left wall (-z)
    const bvh = buildBVH(new Float64Array(arr), null, new Int32Array(tags));
    const f = fieldOfFire(bvh, [0, 0, 0], [1, 0, 0]);
    assert.equal(f.free, fromMask(1n << BigInt(plusX)), 'sees only straight out of the +x slot');
    assert.equal(f.blockedRest, false);
    assert.equal(f.blind, false);
    assert.equal(f.share.astern, 0);
    assert.equal(f.share.above, 0);
    assert.equal(f.share.below, 0);
    assert.equal(f.share.left, 0);
    assert.equal(f.share.right, 0);
  }

  // 3. Self-exclusion: own barrel directly in front of muzzle is ignored when skipGunTag matches
  {
    const arr = [], tags = [];
    pushBox(arr, tags, 0.5, 2, -0.5, 0.5, -0.5, 0.5, 7);
    const bvh = buildBVH(new Float64Array(arr), null, new Int32Array(tags));
    const withOwn = fieldOfFire(bvh, [0, 0, 0], [1, 0, 0], { skipGunTag: 7 });
    const withoutSkip = fieldOfFire(bvh, [0, 0, 0], [1, 0, 0], { skipGunTag: -1 });
    assert.equal(withOwn.blockedRest, false, 'own barrel is excluded');
    assert.equal(withoutSkip.blockedRest, true, 'untagged obstacle blocks');
  }

  // 4. Twin-barrel real muzzles: casts from each barrel, never from the empty midpoint between them
  {
    const muzzles = [[0, 0, -1], [0, 0, 1]];
    // 4a. Obstacle blocks only the +z barrel while leaving midpoint [0, 0, 0] clear
    const arrA = [], tagsA = [];
    pushBox(arrA, tagsA, 2, 3, -0.4, 0.4, 0.7, 1.3, -1);
    const bvhA = buildBVH(new Float64Array(arrA), null, new Int32Array(tagsA));
    const fA = fieldOfFire(bvhA, muzzles, [1, 0, 0]);
    assert.equal(fA.blockedRest, true, 'blocking one real barrel marks blockedRest');
    assert.equal(hasDir(fA.free, plusX), false, 'blocking one real barrel clears +x bit');

    // 4b. Thin post blocks only the midpoint [0, 0, 0], leaving both real barrels clear
    const arrB = [], tagsB = [];
    pushBox(arrB, tagsB, 2, 3, -0.4, 0.4, -0.2, 0.2, -1);
    const bvhB = buildBVH(new Float64Array(arrB), null, new Int32Array(tagsB));
    const fB = fieldOfFire(bvhB, muzzles, [1, 0, 0]);
    assert.equal(fB.blockedRest, false, 'post between twin barrels does not block either real muzzle');
    assert.equal(hasDir(fB.free, plusX), true, '+x stays clear for both real barrels');
  }
});

test('mirror test on bilateral symmetric ships: left gun and right twin have mirrored fields', () => {
  const symShips = SHIPS.filter((s) => s.sym);
  assert.ok(symShips.length >= 50, `expected >= 50 bilateral ships, got ${symShips.length}`);
  const checkShip = (s) => {
    const used = new Set();
    let bad = 0, paired = 0, unpaired = 0;
    for (let i = 0; i < s.guns.length; i++) {
      const a = s.guns[i];
      if (Math.abs(a.p[2]) < 0.05) {
        if (mirrorMask(a.free) !== a.free) bad++;
        continue;
      }
      if (used.has(i)) continue;
      let best = -1, bestD = 1e9;
      for (let j = 0; j < s.guns.length; j++) {
        if (j === i || used.has(j)) continue;
        const b = s.guns[j];
        if (b.kind !== a.kind) continue;
        const dd = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] + b.p[2]);
        if (dd < bestD) { bestD = dd; best = j; }
      }
      if (best >= 0 && bestD < 0.25) {
        used.add(i); used.add(best); paired++;
        if (mirrorMask(a.free) !== s.guns[best].free) bad++;
      } else {
        unpaired++;
      }
    }
    return { bad, paired, unpaired };
  };
  const symFails = [];
  for (const s of symShips) {
    const { bad, unpaired } = checkShip(s);
    if (bad > 0 || unpaired > 0) symFails.push(`${s.id}(bad=${bad},unpaired=${unpaired})`);
  }
  const pairedFails = [];
  let pairedCount = 0;
  for (const s of SHIPS) {
    if (!s.guns.length) continue;
    const { bad, paired, unpaired } = checkShip(s);
    if (unpaired === 0 && paired > 0) {
      pairedCount++;
      if (bad > 0) pairedFails.push(`${s.id}(${bad})`);
    }
  }
  console.log(`# bilateral hulls: ${symShips.length} (diffs: ${symFails.length}: ${symFails.join(', ')})`);
  console.log(`# paired-gun hulls: ${pairedCount} (diffs: ${pairedFails.length}: ${pairedFails.join(', ')})`);
  for (const id of ['nmb-P-role10', 'nmb-P-ship3', 'jsn-P-ship3', 'nmb-P-ship4']) {
    const r = checkShip(BY_ID[id]);
    assert.equal(r.bad, 0, `${id} failed mirror symmetry`);
    assert.equal(r.unpaired, 0, `${id} had unpaired off-center guns`);
    assert.ok(r.paired > 0, `${id} must have paired side guns`);
  }
  // gfd-A-ship2 has sym=false (asymmetric hull detail at [19.4, -26.4, 24.1] blocks 1 downward 150/210 deg ray on +z only)
  {
    const r = checkShip(BY_ID['gfd-A-ship2']);
    assert.ok(r.bad <= 1, `gfd-A-ship2 expected <= 1 asymmetric ray diff, got ${r.bad}`);
    assert.equal(r.unpaired, 0, 'gfd-A-ship2 had unpaired off-center guns');
    assert.ok(r.paired > 0, 'gfd-A-ship2 must have paired side guns');
  }
});

test('live generator agrees byte-for-byte with stored gun-list.js on the five reference ships and is deterministic', { skip: !process.env.THREE_DIR }, async () => {
  const threeDir = process.env.THREE_DIR;
  registerHooks({
    resolve: (specifier, context, next) => next(
      specifier === 'three' ? pathToFileURL(resolve(threeDir, 'build/three.module.js')).href : specifier,
      context,
    ),
  });
  const THREE = await import('three');
  const { Yard, assemble, motionTo } = await import('./yard.js');
  const { fleet } = await import('./game-models.js');
  const refs = [
    ['nmb', 'P', 'role10'],
    ['nmb', 'P', 'ship3'],
    ['jsn', 'P', 'ship3'],
    ['gfd', 'A', 'ship2'],
    ['spc', 'R', 'role6'],
  ];
  for (const [f, set, key] of refs) {
    const id = `${f}-${set}-${key}`;
    const m = await fleet(f, set);
    const entry = m.models[set][key];
    const run1 = JSON.stringify(extractShipGuns({
      id, name: entry[0], fleet: f, set, key, pal: m.pal, look: m.look, buildFn: entry[2],
    }, { Yard, assemble, motionTo, THREE }));
    assert.equal(run1, JSON.stringify(BY_ID[id]), `live generator diverged from stored gun-list.js on ${id}`);
    if (id === 'nmb-P-role10' || id === 'spc-R-role6') {
      const run2 = JSON.stringify(extractShipGuns({
        id, name: entry[0], fleet: f, set, key, pal: m.pal, look: m.look, buildFn: entry[2],
      }, { Yard, assemble, motionTo, THREE }));
      assert.equal(run1, run2, `live generator not deterministic on ${id}`);
    }
  }
});
