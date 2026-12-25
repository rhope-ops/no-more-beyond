// The comet of the Demiurges: true size, triangles near and far, building in small parts, and that the film is on the page. Set THREE_DIR to the folder of three.js. No THREE_DIR: the tests are skipped, not passed
//   THREE_DIR=…/node_modules/three node --test dem-comet.test.mjs
// The pictures and the shaders need a browser: this test does not see them
import test from 'node:test'; import assert from 'node:assert/strict'; import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url'; import { existsSync, readFileSync } from 'node:fs';
const DIR = process.env.THREE_DIR;
if (!DIR) test('the comet', { skip: 'THREE_DIR is not set' }, () => {});
else {
  registerHooks({ resolve: (s, c, n) => n(s === 'three' ? pathToFileURL(`${DIR}/build/three.module.js`).href : s.startsWith('three/addons/') ? pathToFileURL(`${DIR}/examples/jsm/${s.slice(13)}`).href : s, c) });
  const C = await import('./works-dem-comet.js');
  test(`${C.NAME}: 13 to 16 km, triangles, and small parts give the same shape`, async () => {
    for (const far of [false, true]) { const { body: g, tris } = C.comet(far), P = g.attributes.position.array; let lo = 1e9, hi = -1e9; for (let i = 0; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } console.log(far ? 'far' : 'near', tris, 'triangles,', Math.round(hi - lo), 'm long'); assert.equal(P.length / 9, tris); assert.ok(tris <= (far ? 3e3 : 30e3), `${tris}`); assert.ok(hi - lo > 13e3 && hi - lo < 16e3); for (const k of Object.keys(g.attributes)) assert.ok(g.attributes[k].array.every(Number.isFinite), k); }
    let rests = 0, clock = 0; assert.equal((await C.cometSlow(false, async () => { rests++; }, () => (clock += 5))).tris, C.comet().tris); assert.ok(rests > 3, `${rests}`); });
  test('the jets start on the side of the star', () => { { const s = [-1, 0, 0], J = C.vents(s); assert.ok(J.length >= 5, `${J.length}`); for (const [, d] of J) assert.ok(d[0] < 0); } });
  test('the film is on the page, and it has its finished picture', async () => { const { demComet } = await import('./show-dem-comet.js'), text = readFileSync(new URL('./show-sky.js', import.meta.url), 'utf8'); assert.equal(text.match(/\bdemComet\b/g).length, 2); assert.equal(demComet.id, 'dem-comet'); assert.equal(demComet.group, 'world'); assert.deepEqual(Object.keys(demComet.versions), ['l1']); assert.ok(existsSync(new URL('./stills/ring/comet-c.jpg', import.meta.url))); });
}
