// The laws of the paint. Run: node --test livery.test.mjs. No three.js and no browser: a stand-in for three.js, and a canvas that only notes what is drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
const stub = 'data:text/javascript,' + encodeURIComponent('export class Vector4{constructor(x=0,y=0,z=0,w=0){Object.assign(this,{x,y,z,w})}set(x,y,z,w){Object.assign(this,{x,y,z,w});return this}clone(){return new Vector4(this.x,this.y,this.z,this.w)}}export class DataTexture{}');
registerHooks({ resolve: (s, c, next) => (s === 'three' ? { url: stub, shortCircuit: true } : next(s, c)) });
const { letters, survey, paintShip, paintOf, mulberry, PAINT } = await import('./livery.js'), exu = await import('./livery-exu.js'), nmb = await import('./livery-nmb.js'), jsn = await import('./livery-jsn.js'), spc = await import('./livery-spc.js');

// a slab from x0 to x1, with one material on all faces
const slab = (x0, x1, h, w, mat, y = 0, kind = 'root') => { const P = [], v = (a, b, c) => [a ? x1 : x0, y + (b ? h : -h) / 2, (c ? w : -w) / 2], q = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d); q(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)); q(v(1, 0, 0), v(0, 0, 0), v(0, 1, 0), v(1, 1, 0)); q(v(0, 1, 1), v(1, 1, 1), v(1, 1, 0), v(0, 1, 0)); q(v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)); q(v(1, 0, 1), v(1, 0, 0), v(1, 1, 0), v(1, 1, 1)); q(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0));
  const n = P.length / 3; return { kind, o: {}, geo: { attributes: { position: { array: new Float32Array(P) }, color: { array: new Float32Array(n * 3).fill(.3) }, mat: { array: new Float32Array(Array.from({ length: n }, () => mat).flat()) } } } }; };
const HULL = [.55, .35, 0, 1], marked = (S) => S.mark.reduce((a, b) => a + b, 0);
// a canvas that keeps the names of the calls and the texts are shapes, so strokes count as letters
const pen = () => { const log = [], keep = {}; return { log, ctx: new Proxy(keep, { get: (t, k) => (k in t ? t[k] : (...a) => { log.push([k, ...a, t.fillStyle]); }), set: (t, k, v) => { t[k] = v; if (k === 'fillStyle' || k === 'strokeStyle') log.push(['color', v]); return true; } }) }; };
const sheet = (mod, key, view = 'side', seed = 1, o = {}) => { const p = pen(), W = 1600, H = 300; mod.sheet(p.ctx, { view, port: false, W, H, L: 200, T: 37, D: 150, px: 8, key, set: key[0], name: 'Test', role: '', cls: '', kind: 'ship', fleet: 'x', rnd: mulberry(seed), seed, share: .6, girth: () => 100, boxes: [], plate: { at: () => true }, place: (r, q = {}) => { const h = Math.min(q.max ?? 40, H * .3, W / r * .5); return { x: W * .5, y: H * .3, w: h * r, h }; }, word: (c, x, fn) => fn(c), ...o }); return p.log; };

test('hull plate takes paint; lamps, glass, bare metal, foil, dark insides and guns do not', () => {
  assert.equal(marked(survey([slab(0, 100, 10, 20, HULL)])), 8); // four long faces; the bow and stern faces take none
  for (const m of [[1, 0, 1, 0], [.06, .6, 0, 0], [.38, .9, 0, 1], [.28, .95, 0, 3], [.7, .5, 0, 1], [.32, .5, 0, 0], [1, 0, 0, 0], [.7, .2, 0, 5]]) assert.equal(marked(survey([slab(0, 100, 10, 20, m)])), 0, m.join());
  assert.equal(marked(survey([slab(0, 100, 10, 20, [.5, .45, 0, 0])])), 8); // plain dark plate of a Navy rig, just under the limit for bare metal
  assert.equal(marked(survey([slab(0, 100, 10, 20, HULL, 0, 'sweep')])), 0); assert.equal(marked(survey([slab(0, 100, 10, 20, HULL, 0, 'sweep')], true)), 8);
});
test('the bone of the Reach takes paint', () => { const bone = JSON.parse(`[${/BONE = \[([^\]]+)\]/.exec(readFileSync(new URL('reach-kit.js', import.meta.url), 'utf8'))[1].replace(/(^|[ ,])\./g, '$10.')}]`); assert.equal(marked(survey([slab(0, 100, 10, 20, bone)])), 8); });
test('a part deep inside the ship takes no paint', () => { const S = survey([slab(0, 100, 40, 40, HULL), slab(20, 80, 6, 6, HULL)]); assert.equal(marked(S), 8); });
test('The Congress and the Xenoforms have no paint, and an unpainted hull has no paint code', async () => {
  for (const fleet of ['cng', 'xft']) assert.equal(await paintShip({ get userData() { throw Error('touched'); }, traverse() { throw Error('touched'); } }, { fleet, set: 'A', key: 'ship1' }), null);
  const m = { defines: {}, addEventListener() {} }, u = {}; paintOf(m, u); assert.ok(!('PAINT' in m.defines)); for (const t of [PAINT.head, PAINT.call]) assert.match(t, /^\s*#ifdef PAINT\n[\s\S]*#endif\s*$/); assert.equal(PAINT.head.match(/textureGrad|texture\(/g).length, 1);
});
test('a material that is made later joins the paint of its ship', () => { const u = {}, a = { defines: {}, addEventListener() {} }, b = { defines: {}, addEventListener() {} }; paintOf(a, u); u.uPaint.value = {}; paintOf(b, { ...u }); assert.equal(b.defines.PAINT, 1); assert.equal(u.uPaint.on.size, 2); });
test('Union codes: three letters, one for each class; four digits, always the same for one ship and new with the seed', () => {
  const all = Object.values(exu.CODES); assert.equal(new Set(all).size, all.length); for (const c of all) assert.match(c, /^[A-Z]{3}$/);
  for (const key of Object.keys(exu.CODES)) { const m = exu.mark({ key: `P-${key}`, seed: 1 }); assert.match(m.num, /^[1-9]\d{3}$/); assert.deepEqual(m, exu.mark({ key: `P-${key}`, seed: 1 })); } assert.notEqual(exu.mark({ key: 'P-ship1', seed: 1 }).num, exu.mark({ key: 'P-ship1', seed: 2 }).num);
});
test('every letter and digit has a shape, and the measure is the width that is drawn', () => { for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') { const p = pen(); letters(p.ctx, c, 0, 0, 70); assert.ok(p.log.some((q) => q[0] === 'stroke'), c); } const p = pen(); assert.equal(letters(p.ctx, 'EXUN', 0, 0, 70), letters(p.ctx, 'EXUN', 0, 0, 70, { measure: true })); });
test('the same seed gives the same picture, another seed another one', () => { for (const [m, key] of [[exu, 'P-role3'], [jsn, 'P-ship3'], [nmb, 'P-ship1'], [spc, 'P-ship1']]) for (const view of ['side', 'top']) { assert.deepEqual(sheet(m, key, view), sheet(m, key, view)); assert.notDeepEqual(sheet(m, key, view), sheet(m, key, view, 5)); } });
test('No More Beyond draws few lines, only black and violet', () => { for (let seed = 1; seed < 20; seed++) { const log = sheet(nmb, 'P-ship2', 'side', seed), n = log.filter((q) => ['fill', 'fillRect', 'stroke'].includes(q[0])).length; assert.ok(n >= 2 && n <= 4, `${n} lines`); for (const q of log.filter((q) => q[0] === 'color')) assert.ok(['#0b0b0e', '#5b3d9e'].includes(q[1])); } });
test('no paint file has a strong red', () => { for (const f of ['exu', 'jsn', 'nmb', 'spc']) for (const [, h] of readFileSync(new URL(`livery-${f}.js`, import.meta.url), 'utf8').matchAll(/#([0-9a-f]{6})\b/g)) { const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); assert.ok(!(r > 150 && g < r * .45 && b < r * .45), `${f} #${h}`); } });
