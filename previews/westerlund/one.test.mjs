// The pure parts of the interface "In the place": the camera, the places of the words, the fight, who speaks. Run: node --test one.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { frame, spread, over, speaks, TUNE } from './one-place.js';
import { duel } from './one-fight.js';
import { room } from './talk.js';
import { PEOPLE } from './talk-data.js';
const dice = (s) => () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 | 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
const wide = [-167, 0, 2087, 1080], tall = [-62, 0, 1982, 1080];

test('the camera has all points in the free part of the window, and no nearer camera has', () => {
  for (const win of [wide, tall]) for (let n = 0; n < 60; n++) { const r = dice(n + 1), f = 2015, free = [win[0] + 90, 190, win[2] - 930, 930], P = Array.from({ length: 2 + Math.floor(r() * 9) }, () => ({ x: (r() - .5) * 3000, y: (r() - .5) * 900, z: (r() - .5) * 2000, r: r() * 90 })), c = frame(P, { f, free }), at = (p, d) => { const k = f / (d - p.z); return [960 + (p.x - c.x) * k, 540 - (p.y - c.y) * k, p.r * k]; }; for (const p of P) { const [x, y, q] = at(p, c.d); assert.ok(x - q > free[0] - 1 && x + q < free[2] + 1 && y - q > free[1] - 1 && y + q < free[3] + 1, `${n}: ${x} ${y} ${q}`); } assert.ok(frame(P, { f, free, near: c.d * 2 }).d === c.d * 2); }
});
test('no two words overlap, none lies on a fixed part or outside, and the chosen one always has a place', () => {
  let all = 0, hidden = 0; for (const win of [wide, tall]) for (let n = 0; n < 100; n++) { const r = dice(n * 7 + 3), E = TUNE.edge, free = [win[0] + E, E, win[2] - E, win[3] - E], walls = [[win[0] + 56, 44, win[0] + 520, 140], [win[0] + 56, 960, win[0] + 800, 1044], [win[2] - 210, 420, win[2] - 44, 660]];
    const words = Array.from({ length: 10 }, (_, i) => ({ id: `${i}`, x: win[0] + r() * (win[2] - win[0]) * 1.2 - 100, y: r() * 1200 - 60, r: 10 + r() * 50, box: i ? [0, -8, 90 + r() * 130, 66] : [-20, -30, 610, 470], big: !i, must: !i, rank: i })), o = spread(words, { free, walls, balls: words.map((q) => [q.x, q.y, q.r]), lines: [] }), l = [...o.values()].filter((q) => !q.hide).map((q) => q.rect);
    assert.equal(o.get('0').hide, false); for (const [i, a] of l.entries()) { assert.ok(a[0] >= free[0] - .5 && a[1] >= free[1] - .5 && a[2] <= free[2] + .5 && a[3] <= free[3] + .5); for (const b of [...walls, ...l.slice(i + 1)]) assert.equal(over(a, b), 0); } all += 10; hidden += 10 - l.length; }
  assert.ok(hidden / all < .02, `${hidden} of ${all} words have no place`);
});
test('the fight is real: it opens with shots in both directions, later is later, and ten seconds change it', () => {
  const F = duel(), a = F.view(); assert.equal(a.turn, 2); assert.ok(a.coming.length > 0); assert.ok(a.rows.filter((r) => r.on).length >= 3); const m = a.rows.find((r) => r.id === 'missiles'); assert.ok(m.land > m.leave);
  F.move('rail', 4); const b = F.view(), was = a.rows.find((r) => r.id === 'rail'), now = b.rows.find((r) => r.id === 'rail'); assert.equal(now.leave, 2); assert.ok(now.land > was.land); for (let i = 0; i < 50; i++) F.move('rail', 1); assert.equal(F.view().rows.find((r) => r.id === 'rail').leave, 9.5); F.move('rail', -99);
  F.aim('rail', 'drive'); assert.match(F.view().rows.find((r) => r.id === 'rail').aim, /Drive/); F.turn('laser'); assert.equal(F.view().rows.find((r) => r.id === 'laser').on, false);
  assert.ok(F.run().length > 0); const c = F.view(); assert.equal(c.turn, 3); if (c.parts.find((p) => p.id === 'drive')?.n && c.rows.some((r) => r.id === 'rail')) assert.match(c.rows.find((r) => r.id === 'rail').aim, /Drive/, 'the aim of the player stays while such a part works'); for (let i = 0; i < 60 && !F.view().over; i++) F.run(); F.view(); F.again(); assert.equal(F.view().turn, 2);
});
test('the fight never tells what the player cannot see', () => {
  const F = duel(); for (let i = 0; i < 12 && !F.view().over; i++) { const v = F.view(), t = JSON.stringify(v); assert.doesNotMatch(t, /We want|order|enemy|citadel/i.test(t.replace(/"orders"/g, '')) ? /We want|"enemy|citadel/i : /$^/); assert.ok(v.parts.every((p) => !['reactor', 'bridge'].includes(p.id)), 'no look through the hull'); for (const l of F.run()) assert.match(l, /^(Your|Their|You lose|They lose|They are|Something inside|Ten seconds)/); }
});
test('who answers at each place is its owner, and nobody answers where nobody can', () => {
  const v = room({ seed: 7 }).g.view(); let n = 0; for (const p of Object.values(v.map.places)) { const f = speaks(p, PEOPLE); if (['mma', 'free', null, undefined].includes(p.own)) assert.equal(f, null); else { assert.equal(f, p.own); assert.ok(PEOPLE[f].subjects.length); n++; } } assert.ok(n > 9);
});
