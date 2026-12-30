// node --test previews/westerlund/ladder-styles.test.mjs   (the comparison of the four styles: its order, and what stays equal)
import test from 'node:test'; import assert from 'node:assert/strict'; import { Compare, ORDER, SHIPS } from './ladder-styles.js'; import { Fight } from './lock.js'; import { count } from './ladder.js';
const run = (c, l = []) => { while (c.next) l.push({ ...c.next, r: c.done({ won: true, left: .5 }) }); return l; };

test('four fights, each style once, against the same ships from the same places', () => { for (let s = 1; s < 40; s++) { const l = run(new Compare({ seed: s })); assert.deepEqual(l.map((q) => q.style).sort(), [...ORDER].sort()); assert.equal(new Set(l.map((q) => q.seed)).size, 1); assert.equal(new Set(l.map((q) => JSON.stringify(q.list))).size, 1); assert.equal(count(l[0].list).all, SHIPS); } });

test('the order is mixed, and each style stands at each place', () => { const at = ORDER.map(() => new Set()); for (let s = 1; s < 60; s++) new Compare({ seed: s }).order.forEach((k, i) => at[i].add(k)); for (const x of at) assert.equal(x.size, ORDER.length); });

test('the fight that it asks for really runs in that style, on the level that he chose', () => { for (const level of ['normal', 'elite']) { const c = new Compare({ seed: 3, level }); while (c.next) { const { list, how, seed } = c.next, f = new Fight({ fight: 2, seed, list, how }); assert.equal(f.how.style, how.style); assert.equal(f.how.holds, level); assert.equal(f.how.falls, true); f.step(1, { on: null }); assert.equal(f.foes.length, SHIPS); c.done({ won: false }); } } });

test('one style again: then it is over again, and the newest fight counts', () => { const c = new Compare({ seed: 5 }); run(c); assert.equal(c.next, null); const s0 = c.last('turns').seed; c.replay('turns'); assert.equal(c.togo, 1); assert.equal(c.next.style, 'turns'); assert.notEqual(c.next.seed, s0); c.done({ won: false, left: 0 }); assert.equal(c.next, null); assert.equal(c.last('turns').won, false); assert.equal(c.fights.length, 5); });

test('a run that was kept goes on where it stopped', () => { const c = new Compare({ seed: 9 }); c.done({ won: true }); c.says('yes'); c.done({ won: false }); const d = new Compare({ seed: 9 }).load(JSON.parse(JSON.stringify(c.fights))); assert.equal(d.togo, 2); assert.equal(d.next.style, c.next.style); assert.equal(d.next.seed, c.next.seed); assert.equal(d.fights[0].word, 'yes'); });
