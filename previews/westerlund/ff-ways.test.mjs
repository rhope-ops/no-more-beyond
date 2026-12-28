// How the page plays the way of a ship (ff-ways.js): node --test
import test from 'node:test'; import assert from 'node:assert/strict'; import { between } from './ff-ways.js';
const L = [[0, 100, 50, 10, 0, 0, 20, 10, -10, -5], [1, 120, 50, 10, 22, 0, 20, 10, -10, -5], [3, 200, 90, 40, 44, 0, 20, 10, -10, -5]];
test('it stands on each step at its moment, and moves without a jump between them', () => { for (const [i, q] of L.entries()) { const b = between(L, q[0]); assert.deepEqual([b.x, b.y, Math.round(b.size)], [q[1], q[2], q[3]], `step ${i}`); } let was = between(L, 0); for (let s = 0; s <= 3; s += .01) { const b = between(L, s); assert.ok(Math.abs(b.x - was.x) < .5 && b.f >= 0 && b.f <= 1); was = b; } });
test('before the first and after the last moment it stands still', () => { assert.equal(between(L, -1).x, 100); assert.equal(between(L, 9).x, 200); assert.equal(between([L[0]], 2).x, 100); });
