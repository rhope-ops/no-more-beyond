// The shelf of Antigravity's proposals: it stands in the shipyard alone, and nothing in it can pass for a ship of the game.  THREE_DIR=…/node_modules/three node --test proposals.test.mjs (no THREE_DIR: the test that builds them is skipped, not passed)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs'; import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url';
import { FLEETS, PROPOSED, catalog } from './data.js'; import { CONTENT } from './content.js'; 
const DIR = process.env.THREE_DIR; if (DIR) registerHooks({ resolve: (s, c, n) => n(s === 'three' ? pathToFileURL(`${DIR}/build/three.module.js`).href : s.startsWith('three/addons/') ? pathToFileURL(`${DIR}/examples/jsm/${s.slice(13)}`).href : s, c) });
const skip = DIR ? false : 'THREE_DIR is not set', dir = new URL('./', import.meta.url), read = (f) => readFileSync(new URL(f, dir), 'utf8'), SHELF = ['agf-ships.js', 'agf-pods.js', 'fleet-agf.js'];
test('only the shipyard loads the proposals', () => { for (const f of readdirSync(dir)) if (/\.(m?js|html)$/.test(f) && !/\.test\.mjs$/.test(f) && ![...SHELF, 'app.js', 'data.js', 'pack-page.mjs', 'own-ships.js' /* the frame that compares proposals: a test page, no part of the game */].includes(f)) assert.doesNotMatch(read(f), /agf-ships|agf-pods|fleet-agf|f2-agf|PROPOSED/, f); });
test('the shelf is no faction and its ships are no content of the game', () => { assert.equal(PROPOSED.length, 1); assert.ok(!FLEETS.some(([f]) => f === 'f2-agf')); assert.ok(!CONTENT.some((c) => /agf/.test(c[0]))); });
test('the list and the models have the same keys, and each text says whose proposal it is', { skip }, async () => { const { models } = await import('./fleet-agf.js'); const list = catalog('agf').map((q) => q.key ?? q.c), all = Object.keys(models.A); assert.equal(all.length, 22); assert.deepEqual([...list].sort(), [...all].sort()); for (const [k, [name, role]] of Object.entries(models.A)) { assert.ok(name.length > 2, k); assert.match(role, /^Antigravity’s proposal: /, k); } });
test('each one builds in the colors of its own faction, with real sizes and no broken point', { skip }, async () => {
  const THREE = await import('three'), { Yard, assemble } = await import('./yard.js'), { models, from } = await import('./fleet-agf.js'), { buildVtolPods } = await import('./agf-pods.js'), { plumes } = await import('./stage.js'), { NEW_ONLY, NEWS, WORKS } = await import('./data.js');
  // the fleets load with the line of app.js itself, so the test sees what the page sees
  const line = read('app.js').match(/const fleetMod = (.*);/)[1].replace(/import\(/g, 'imp('), load = new Function('NEW_ONLY', 'NEWS', 'WORKS', 'imp', `return ${line}`)(NEW_ONLY, NEWS, WORKS, (p) => import(new URL(p, import.meta.url)));
  for (const [key, [, , own]] of Object.entries(models.A)) {
    const w = from[key], m = await load(w.fleet), fn = own ?? m.models[w.set]?.[w.key]?.[2]; assert.ok(fn, `${key}: ${w.fleet} ${w.set} ${w.key} is no ship`);
    const { pal, look } = w.set === 'P' ? m.next : w.set === 'S' ? m.rig : m, k = new Yard(pal, 7); fn(k); const G = assemble(k, look, 1, w.fleet, false), { box } = G.userData, size = box.getSize(new THREE.Vector3());
    assert.ok([size.x, size.y, size.z].every((v) => v > 0 && v < 1e5), key); let bad = 0; G.traverse((o) => { for (const v of o.geometry?.attributes.position?.array ?? []) if (!Number.isFinite(v)) bad++; }); assert.equal(bad, 0, key);
    if (w.pods) { const { group } = buildVtolPods(THREE, plumes, w.pods, box), p = new THREE.Box3().setFromObject(group); assert.ok(group.children.length >= 2, key); assert.ok(p.intersectsBox(box.clone().expandByScalar(size.length() * 0.02)), `${key}: the pods hang on the ship`); }
  }
});
