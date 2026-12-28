// The work on a hole (yard-work.js): node --test
import test from 'node:test'; import assert from 'node:assert/strict'; import { CREW, plan } from './yard-work.js';
const range = (n) => Array.from({ length: n + 1 }, (_, i) => i / n), SIZES = [[1, 0], [1, 1], [2, 3], [5, 2], [14, 4], [18, 5]];
test('any hole starts torn and ends whole, and nothing that lies in its place leaves it again', () => {
  for (const [n, m] of SIZES) { const w = plan(n, m), a = w.at(0), z = w.at(1); assert.ok(a.off.every((s) => s === 0) && a.on.every((s) => s === 0) && !a.whole); assert.equal(a.soot, 1); assert.ok(z.whole && z.off.every((s) => s === 1) && z.on.every((s) => s === 1) && z.soot === 0 && z.marks === 0); let was = a; for (const x of range(900)) { const s = w.at(x); s.on.forEach((y, i) => assert.ok(y >= was.on[i])); s.off.forEach((y, i) => assert.ok(y >= was.off[i])); assert.ok(s.soot <= was.soot && s.marks <= was.marks); was = s; } }
});
test('the plates come one by one: never two lift off at once, and never more in the air than there are pairs to hold them', () => { const w = plan(14, 4); for (let i = 1; i < 14; i++) assert.ok(w.on[i] - w.on[i - 1] > .03); for (const x of range(1500)) assert.ok(w.at(x).on.filter((s) => s > 0 && s < 1).length <= 3, `${x}`); });
test('all torn metal is gone before the first new plate comes, a rim glows only when its plate lies there, and all is cold before the hull itself takes over', () => {
  for (const [n, m] of SIZES) { const w = plan(n, m); for (const x of range(1500)) { const s = w.at(x); if (s.on.some((y) => y > 0)) assert.ok(s.off.every((y) => y === 1)); s.hot.forEach((h, i) => { if (h > 0) assert.equal(s.on[i], 1); }); if (s.whole) assert.ok(s.on.every((y) => y === 1) && s.hot.every((h) => h === 0) && s.marks < .01, `${n} ${x}`); } }
});
test('two people hold each plate on its whole way, and somebody welds each one', () => {
  const w = plan(14, 4), held = Array(14).fill(0), done = new Set(); for (const x of range(2000)) { const s = w.at(x); s.on.forEach((y, i) => { if (y > 0 && y < 1) { assert.equal(s.crew.filter((c) => c.role === 'carry' && c.i === i && c.does === 'bring').length, 2); held[i]++; } }); for (const c of s.crew) if (c.does === 'weld') { assert.equal(s.on[c.i], 1); done.add(c.i); } } assert.ok(held.every(Boolean)); assert.equal(done.size, 14);
});
test('cranes move without a jump, nobody changes what he does halfway, and at the end all are gone', () => {
  for (const [n, m] of SIZES) { const w = plan(n, m); let was = w.at(0); for (const x of range(3000)) { const s = w.at(x); s.arms.forEach((a, k) => assert.ok(a.i === was.arms[k].i ? Math.abs(a.s - was.arms[k].s) < .03 : a.s < .03 && was.arms[k].s < .03, `crane ${k} at ${x}`)); s.crew.forEach((c, i) => { const p = was.crew[i]; assert.ok(c.y >= 0 && c.y <= 1); if (c.does !== p.does && ['fetch', 'go'].includes(p.does)) assert.ok(p.y > .97, `${n} ${i} ${p.does} ${c.does} ${x} ${p.y}`); }); was = s; } const z = w.at(1); assert.equal(z.crew.length, CREW); assert.ok(z.crew.every((c) => c.does === 'out' && c.y === 1)); assert.ok(z.arms.every((a) => a.s < .01)); }
});
