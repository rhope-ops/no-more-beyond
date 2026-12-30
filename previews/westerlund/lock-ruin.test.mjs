// node --test previews/westerlund/lock-ruin.test.mjs   (what is left of a ship: pure rules, no picture)
import { readFileSync } from 'node:fs'; import test from 'node:test'; import assert from 'node:assert/strict';
import { RUIN, Ruin, keeps, middle, planes, split } from './lock-ruin.js';
const box = { min: { x: -150, y: -40, z: -30 }, max: { x: 150, y: 40, z: 30 } }, FAR = 1e9;
// a hull of small triangles
const hull = (() => { const P = []; for (let x = -150; x < 150; x += 5) for (let a = 0; a < 12; a++) { const at = (b, y) => [y, Math.cos(b * Math.PI / 6) * 40, Math.sin(b * Math.PI / 6) * 30]; P.push(...at(a, x), ...at(a + 1, x), ...at(a, x + 5)); } return new Float32Array(P); })();
const ruin = (o = {}) => new Ruin({ p: [900, 100, 0], q: [0, 0, 0, 1], mid: [40, 0, 0], r: 60, v: [[80, 0, 0], [0, 50, 0]], w: [.5, 0, .1], seed: 7, ...o }), run = (r, secs, others, each = () => {}) => { for (let t = 0; t < secs; t += 1 / 60) { r.step(1 / 60, others); each(r); } return r; };

test('four pieces hold the whole hull: every triangle lies on one of them, and hardly any on two', () => {
  for (const seed of [3, 31, 98]) for (const star of [false, true]) {
    const n = [Math.hypot(1, .2) ** -1, .2 / Math.hypot(1, .2), 0], first = [[...n, 10], [...n.map((x) => -x), -10]], later = planes({ n, d: 10, star, L: 300, box, seed }); assert.equal(later.length, 2);
    const parts = first.flatMap((c, i) => { const q = later[i]; return [[c, [...q.n, q.d]], [c, [...q.n.map((x) => -x), -q.d]]]; }), seen = new Map(); for (const cuts of parts) { const l = keeps(hull, null, cuts, [0, 0]); assert.ok(l.length > hull.length / 3 * .04, `seed ${seed}: a piece of ${l.length / 3} triangles`); for (let i = 0; i < l.length; i += 3) seen.set(l[i], (seen.get(l[i]) || 0) + 1); }
    assert.equal(seen.size, hull.length / 9); assert.ok([...seen.values()].filter((x) => x > 1).length < seen.size * .25, 'only the triangles on a break lie on two');
  } });

test('a list of a list: a piece that breaks again keeps places of the same hull', () => { const a = keeps(hull, null, [[1, 0, 0, 0]], [0]), b = keeps(hull, a, [[-1, 0, 0, 80]], [0]); assert.ok(b.length && b.length < a.length); for (let i = 0; i < b.length; i += 3) { const x = [0, 1, 2].map((j) => hull[b[i + j] * 3]); assert.ok(Math.min(...x) < 0 && Math.max(...x) > -80); } });

test('the middle of a piece lies on it, and nothing is not a piece', () => { const m = middle(hull, [[-1, 0, 0, -50]]); assert.ok(m.c[0] > 80 && m.c[0] < 120, `${m.c[0]}`); assert.ok(m.r > 40 && m.r < 80); assert.equal(middle(hull, [[1, 0, 0, -FAR]]).n, 0); });

test('a ship breaks again soon after the first break, and later when the great gun cut it', () => { for (let s = 0; s < 30; s++) { const [a, b] = split(false, s), [c, d] = split(true, s); assert.ok(a > .3 && b > a - .01 && b < 1); assert.ok(c > 2 && d < 3.3); } });

test('it flies off fast, gets slower, and never stands still: not after ten minutes either', () => {
  const r = ruin(), v = () => Math.hypot(...r.v), v0 = v(); run(r, 3); const v3 = v(); run(r, 17); const v20 = v(), p = [...r.p]; assert.ok(v0 > 80 && v3 < v0 * .6 && v20 < RUIN.drift[1] + 2, [v0, v3, v20].join()); run(r, 600); assert.ok(v() >= RUIN.drift[0] - .01); assert.ok(Math.hypot(...r.p.map((x, i) => x - p[i])) > 600 * RUIN.drift[0] * .95);
  const w = Math.hypot(...r.w); assert.ok(w >= RUIN.spin[0] - 1e-6 && w <= RUIN.spin[1] + 1e-6, `${w}`); assert.ok(Math.abs(Math.hypot(...r.q) - 1) < 1e-9);
});

test('it turns round its own middle, not round the ship that it belonged to', () => { const r = ruin({ v: [[0, 0, 0], [0, 0, 0]] }); run(r, 5, [], () => { const a = r.at(), d = a.map((x, i) => x - r.p[i]); assert.ok(Math.abs(Math.hypot(...d) - 40) < 1e-6); }); });

test('a piece that comes to a ship or to the eye moves out of its way and does not jump', () => {
  const own = { p: [0, 0, 0], r: 120 }, r = ruin({ p: [400, 10, 0], v: [[0, 0, 0], [-160, 0, 0]] }); let was = [...r.p], near = 1e9; run(r, 30, [own], () => { near = Math.min(near, Math.hypot(...r.p)); assert.ok(Math.hypot(...r.p.map((x, i) => x - was[i])) < 12, 'a jump'); was = [...r.p]; }); assert.ok(near > 120, `${near}`); assert.ok(Math.hypot(...r.p) > (120 + 60) * .98);
});

test('when a part of it breaks off, the rest stays where it was', () => { const r = ruin(); run(r, 1); const at = r.at(); r.cut([70, 5, 0], 30, [0, 0, 20]); r.at().forEach((x, i) => assert.ok(Math.abs(x - at[i]) < 1e-9)); assert.equal(r.r, 30); });

test('a pause moves nothing', () => { const r = ruin(), p = [...r.p]; r.step(0); r.step(NaN); assert.deepEqual(r.p, p); });

test('the skin of a whole ship asks for no number that only the inside of a ship declares: else it does not compile, and the ship is invisible', () => { // package 32, 2026-12-30
  const read = (n) => readFileSync(new URL(n, import.meta.url), 'utf8'), wear = read('lock-wear.js'), inside = read('lock-inside.js'), text = (n) => { const i = wear.indexOf(`const ${n} = \``); assert.ok(i > 0, n); return wear.slice(i, wear.indexOf('`;', i)); }, told = (s) => [...s.matchAll(/uniform \w+ ([^;]+);/g)].flatMap((m) => m[1].split(',').map((x) => x.replace(/\[.*/, '').trim())), used = (s) => new Set(s.match(/\bu[A-Z]\w*/g) || []);
  const only = told(inside.slice(inside.indexOf('export const INSIDE'), inside.indexOf('`;'))).filter((n) => !told(text('HEAD')).includes(n)); assert.ok(only.includes('uEye') && only.length > 5); for (const n of ['HEAD', 'BURNT']) assert.deepEqual(only.filter((x) => used(text(n)).has(x)), [], n); assert.match(wear, /\(open \? DIM : ''\)/);
});
