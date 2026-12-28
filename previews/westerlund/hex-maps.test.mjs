// The rules of the two hex maps (hex-maps-law.js). Run: node --test hex-maps.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { MAPS, BODY, flat, bent, sag, hexAt, middle, dist, count, way, onWay, through, left, hold, guess, border, open, start as begin, flyOn as fly_ } from './hex-maps-law.js';
const well = (m) => ({ x: 138, z: -52, ...m.well });

test('a huge hex is a large volume: far fewer of them hold the same space', () => {
  const a = count(MAPS.fine), b = count(MAPS.huge); assert.ok(a > 3000 && a < 3720, `${a}`); assert.ok(b >= 80 && b <= 91, `${b}`);
});
test('the bent grid goes both ways: a place, its place in the lattice, and back', () => {
  for (const m of Object.values(MAPS)) { const w = well(m); for (let i = 0; i < 300; i++) { const a = i * 2.4, d = i * .6, x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d, [u, v] = flat(w, x, z), [p, q] = bent(w, u, v); assert.ok(Math.hypot(p - x, q - z) < 1e-3, `${d}: ${p - x} ${q - z}`); } }
});
test('far from the Xenoform the grid is flat, at it the grid sinks', () => {
  const w = well(MAPS.fine); assert.ok(Math.abs(sag(w, -200, 200)) < 1); assert.ok(sag(w, w.x, w.z) === -w.deep);
});
test('the middle of a hex is in that hex, also where the grid is bent', () => {
  for (const m of Object.values(MAPS)) { const w = well(m); for (let q = -m.n; q <= m.n; q += 1) for (const r of [-3, 0, 2]) assert.equal(dist(hexAt(m, ...middle(m, [q, r], w), w), [q, r]), 0); }
});
test('a way ends where it must, never goes through the body, and starts where the bow points', () => {
  for (let i = 0; i < 60; i++) { const a = i * 1.7, b = i * 2.9 + 1, from = [Math.cos(a) * 130, 3, Math.sin(a) * 130], to = [Math.cos(b) * 190, 0, Math.sin(b) * 190], h = [Math.cos(a + 1.2), 0, Math.sin(a + 1.2)], W = way(from, h, to); assert.ok(Math.hypot(...onWay(W, 1).map((x, j) => x - to[j])) < .5); for (const p of W.p) assert.ok(Math.hypot(...p) > BODY.r + 6, `${i}: ${Math.hypot(...p)}`); const d = W.p[1].map((x, j) => x - W.p[0][j]), l = Math.hypot(...d) || 1; assert.ok((d[0] * h[0] + d[2] * h[2]) / l > .2, `${i}`); }
});
test('the ship flies over what stands in its way and not through it', () => {
  const rock = { p: [150, 0, 20], r: 9 }, W = way([118, 4, 72], [.6, 0, -.8], [176, 0, -10], [rock]); for (const p of W.p) assert.ok(Math.hypot(p[0] - 150, p[1], p[2] - 20) > rock.r * 1.1); assert.ok(W.top[1] > 6);
});
test('the count of hexes goes down in calm space, and stops near a Xenoform', () => {
  const m = MAPS.fine, w = well(m), calm = left(m, way([118, 0, 72], [1, 0, 0], [220, 0, 90]), w).map((q) => q.n), odd = left(m, way([118, 0, 72], [0, 0, -1], [w.x, 0, w.z]), w).map((q) => q.n);
  calm.slice(1).forEach((n, i) => assert.ok(n < calm[i])); assert.equal(odd.at(-1), 0); assert.ok(odd.slice(0, -1).filter((n) => n === Math.min(...odd.slice(0, -1))).length >= 3, odd.join(' '));
});
test('ahead the ship reaches farther than to its sides, and nearer is better', () => {
  const m = MAPS.fine, o = [160, 0, 40], c = hexAt(m, 160, 40), at = (q, r) => hold(m, o, 0, [c[0] + q, c[1] + r]); assert.ok(at(3, 0).odds > at(7, 0).odds && at(7, 0).odds > 0); assert.equal(at(-5, 0).odds, 0); assert.ok(at(8, 0).ahead); assert.equal(at(-1, 6).odds, 0);
});
test('the guess is a share of 1 and keeps to hexes where a thing can be', () => {
  const m = MAPS.fine, l = guess(m, hexAt(m, 138, -52), hexAt(m, 118, 72)); assert.ok(Math.abs(l.reduce((n, q) => n + q.w, 0) - 1) < 1e-9); assert.ok(l[0].w < .2 && l[0].w > .01); assert.ok(l.every((q) => open(m, q.c)));
});
test('the border of a hex closes', () => { const l = border(MAPS.huge, [2, -1], well(MAPS.huge), 6); assert.equal(l.length, 36); for (const p of l) assert.ok(p.every(Number.isFinite)); });
test('through: each hex one time in a row, from the start to the end', () => { const m = MAPS.huge, W = way([118, 4, 72], [0, 0, -1], [-120, 0, -100]), l = through(m, W); assert.equal(dist(l[0].c, hexAt(m, 118, 72)), 0); assert.equal(dist(l.at(-1).c, hexAt(m, -120, -100)), 0); });

test('a ship turns in round arcs: no sharp corner, and both ends stay', () => {
  let s = 5, sharp = 0; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, place = () => { for (;;) { const x = (r() - .5) * 560, z = (r() - .5) * 560; if (Math.hypot(x, z) > 80) return [x, 1, z]; } }, n = 500;
  for (let i = 0; i < n; i++) { const a = r() * 6.283, f = place(), t = place(), W = way(f, [Math.cos(a), 0, Math.sin(a)], t); assert.ok(Math.hypot(...W.p[0].map((x, j) => x - f[j])) < 1e-6 && Math.hypot(...W.p.at(-1).map((x, j) => x - t[j])) < 1e-6); let most = 0; for (let k = 1; k + 1 < W.p.length; k++) { const [p, q, u] = [W.p[k - 1], W.p[k], W.p[k + 1]], d = Math.atan2(u[2] - q[2], u[0] - q[0]) - Math.atan2(q[2] - p[2], q[0] - p[0]); most = Math.max(most, Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))); assert.ok(Math.hypot(q[0], q[2]) > 60); } if (most > .6) sharp++; }
  assert.ok(sharp < n * .03, `${sharp} of ${n}`);
});
test('a flight keeps its speed when it gets a new way, and comes to rest at the end', () => {
  const W = way([200, 1, 0], [0, 0, 1], [0, 1, 200]), f = begin(W, 0); for (let i = 0; i < 60; i++) fly_(f, 1 / 30); assert.ok(f.v > 5); const g = begin(way([200, 1, 60], [0, 0, 1], [-200, 1, 0]), f.v); assert.ok(g.v > f.v * .8); let over = false; for (let i = 0; i < 1200 && !over; i++) over = fly_(g, 1 / 30); assert.ok(over && g.v < 1);
});
