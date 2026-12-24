// Test of what a report is worth: the answer of a yard, judged in fresh fights. Apart from intel.test.mjs, so that both run at the same time
import test from 'node:test'; import assert from 'node:assert/strict';
import { bout, clash, partsOf, witness, guess, mind, bring, lose, believed, picture, weight, answer, hunt, spot, rocks, dice, odds, wins, questions, chance, offers, dress, glow, type, N, even } from './intel.js';
import { STYLE, HULLS, PACKS, HABIT } from './intel-data.js'; import { ODDS } from './intel-odds.js'; import { field } from './field.js'; import { PARTS } from './parts.js';
const S = (hull, ...packs) => ({ id: hull, hull, packs, wear: null }), fleet = (f, ...ships) => ({ id: f, f, ships });
const rep = (id, about, d, seen, more = {}) => ({ id, about, src: 'ship', d, conf: .95, seen, ...more });
// what a real fight shows of an enemy: n duels, all seen by the other side
const seenBy = (me, foe, n, at = 0) => { const l = []; for (let i = 0; i < n; i++) l.push(witness(bout(me, foe, 500 + at + i, { log: true }), 0)); return l; };

// in even fights (even() in intel.js): with the real strength one side wins nearly each duel, and no refit shows. All pairs of factions and not a chosen list, so that no lucky case carries the result. The wrong report is a true one about another enemy
test('the answer to true reports is better than the answer to no report and to a report about another enemy', () => {
  const F = ['gfd', 'exu', 'jsn', 'nmb', 'spc', 'mma', 'cng'], M = Object.fromEntries(F.map((f) => [f, type(Object.values(HULLS).find((h) => h.fleet === f && h.cls === 1).id)])), got = { true: 0, none: 0, wrong: 0, old: 0 }; let n = 0;
  for (const [i, f] of F.entries()) for (const [j, g] of F.entries()) { if (f === g) continue; const l = offers(g, M[g]), p = [null, ...l][(i * 3 + j) % (l.length + 1)], T = S(M[g], ...(p ? [p] : [])), other = F.find((x, q) => q !== i && q !== j && q > (j + i) % 5), me = (q) => S(M[f], ...(q ? [q] : [])), R = {}, real = (q) => (R[q] ??= (() => { let w = 0; for (let s = 1; s <= 12; s++) { const l = even(me(q), T), x = bout(...(s % 2 ? l : l.reverse()), 9000 + s * 3 + n); w += x.winner == null ? .5 : (x.winner === 0) === !!(s % 2) ? 1 : 0; } return w / 12; })());
    for (const kind of ['true', 'none', 'wrong']) { const K = mind(f); if (kind !== 'none') seenBy(me(), kind === 'true' ? T : S(M[other]), 4, n * 8).forEach((o, q) => bring(K, rep(q, kind === 'true' ? g : other, 1, [o]), 1)); for (let q = 0; q < 12; q++) { const a = answer(K, { ship: me(), foes: [kind === 'wrong' ? other : g], day: 2, purse: { metal: 1e6, nev: 1e6 }, r: dice(q * 7 + 3 + n), style: { ...STYLE[f], likes: {} } }); got[kind] += real(a?.packs[0]) / 12; } } got.old += real(); n++; }
  for (const k in got) got[k] /= n; console.log(`# share of fresh fights won, ${n} pairs: old ship ${got.old.toFixed(2)}, no report ${got.none.toFixed(2)}, wrong report ${got.wrong.toFixed(2)}, true report ${got.true.toFixed(2)}`); assert.ok(got.true > got.none + .05 && got.true > got.wrong + .05 && got.true > got.old + .1, JSON.stringify(got));
});
