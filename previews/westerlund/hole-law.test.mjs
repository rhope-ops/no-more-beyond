import test from 'node:test'; import assert from 'node:assert/strict';
import { FULL, eaten, take, reach } from './hole-law.js'; import { HULLS } from './intel-data.js';
const hulls = (cls) => Object.values(HULLS).filter((h) => h.cls === cls);
test('the limit is the mass of a small ship: each small hull of the game is gone', () => { assert.ok(hulls(0).length > 5); for (const h of hulls(0)) assert.equal(eaten(h.tonnes), h.tonnes); });
test('a larger ship loses one part and not itself', () => { for (const c of [1, 2, 3]) { assert.ok(hulls(c).length); for (const h of hulls(c)) { assert.equal(eaten(h.tonnes), FULL); assert.ok(eaten(h.tonnes) / h.tonnes < .1); } } });
test('it takes the nearest parts, stops before the one that is too much, and is full', () => { const r = take([{ t: 1500, d: 90 }, { t: 2000, d: 10 }, { t: 1500, d: 40 }]); assert.deepEqual(r.gone.map((p) => p.d), [10, 40]); assert.equal(r.t, 3500); assert.equal(r.full, true); });
test('a hole that finds less than its limit is not full', () => { assert.deepEqual(take([{ t: 100, d: 1 }]), { gone: [{ t: 100, d: 1 }], t: 100, full: false }); assert.deepEqual(take([]), { gone: [], t: 0, full: false }); });
test('several ships that feed one hole bring one limit each', () => { assert.equal(eaten(60000, 5), 5 * FULL); assert.equal(eaten(60000, 0), 0); });
test('reach: a small ship is gone to its last piece, a cruiser near the hole only', () => { const c = Array.from({ length: 1500 }, (_, i) => i); assert.equal(reach(c, FULL), 1499); assert.equal(reach(c, 60000), 99); assert.equal(reach([], 60000), 0); });
