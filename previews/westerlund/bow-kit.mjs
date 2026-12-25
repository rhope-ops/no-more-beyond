// The fights that measure the law bow (nose() in battle.js), for bow.test.mjs and bow-group.test.mjs. As a thread it does one part of a kind of fight: new Worker(this file, { workerData: { kind, part, parts } })
import { isMainThread, parentPort, workerData } from 'node:worker_threads'; import assert from 'node:assert/strict';
import { Battle, LAWS } from './battle.js'; import { FIXED } from './parts.js'; import { trial, turns } from './play-choice.js';
import { HULLS as PLAY } from './play-ships.js'; import { SHIPS } from './battle-ships.js'; import { HULLS as LAB } from './intel-hulls.js'; import { HULLS } from './intel-data.js'; import { bout } from './intel.js'; import { PLACES } from './field-data.js';
export const S = {}; for (const l of [PLAY, SHIPS, LAB]) for (const h of Object.values(l)) if (h?.id) S[h.id] ??= h;
export const IDS = [...FIXED], MADE = Object.keys(PLACES).filter((k) => PLACES[k].rocks?.length && PLACES[k].ships.length === 2), peers = (id) => Object.keys(S).filter((k) => !FIXED.has(k) && Math.abs(Math.log(S[k].tonnes / S[id].tonnes)) < .7), N = +process.env.BOW_ROUNDS || 0;
LAWS.bow = true; // the game has this law off (LAWS in battle.js). These tests are about the law, so they switch it on for their own process
// Known gap (review, 2026-12-25): this counts the waits for the bow, not the waits for a rock in the way (lined() in field-battle.js). Counted by hand they are 28 % of the time alone and 56 % two against two. The next design must close it before the law goes on
// what each light gun did in each tick. wait: it had a target and the bow was not there. true: the rule holds no gun back
export const watch = (go) => { const was = Battle.prototype.lined, n = { ticks: 0, waits: 0, first: null, wrong: 0 }; Battle.prototype.lined = function (s, p) { const ok = was.call(this, s, p); if (s.bow && this.laws.bow && p.arm !== 'rail') { n.ticks++; if (!ok) { n.waits++; n.first ??= this.t; } if (ok && !(Math.abs(this.off(s, p)) < .02)) n.wrong++; } return ok; }; try { return [go(), n]; } finally { Battle.prototype.lined = was; } };
export const law = (on, go) => { LAWS.bow = on; try { return go(); } finally { LAWS.bow = true; } };
const pair = (id, r, place, seed) => { const c = peers(id), f = (q) => S[c[(r * 7 + 3 + q * 5) % c.length]], D = PLACES[place].at[1][0]; return [f, () => turns(trial(place, [S[id], f(2), f(0), f(1)], 'auto', { seed, teams: [0, 0, 1, 1], at: [[0, 0, 0], [0, 2600, 0], [D, 0, 0], [D, 2600, 0]] })).good ? 1 : 0]; }, end = (w) => (w === 0 ? 1 : w === 1 ? 0 : .5);
export const KIND = {
  'yard1, 1 against 1': [10, (id, r, seed) => { const [f] = pair(id, r, 'yard1', seed); return () => end(turns(trial('yard1', [S[id], f(0)], 'auto', { seed })).won); }],
  'made fields, 1 against 1': [10, (id, r, seed) => { const [f] = pair(id, r, 'yard1', seed); return () => end(turns(trial(MADE[r % MADE.length], [S[id], f(0)], 'auto', { seed })).won); }],
  'yard1, 2 against 2': [5, (id, r, seed) => pair(id, r, 'yard1', seed)[1]],
  'made fields, 2 against 2': [20, (id, r, seed) => pair(id, r, MADE[r % MADE.length], seed)[1]],
  'hidden fights': [10, (id, r, seed) => { const k = Object.keys(HULLS).find((h) => HULLS[h].id === id); if (!k) return null; const c = Object.keys(HULLS).filter((h) => !FIXED.has(HULLS[h].id) && HULLS[h].fleet !== 'any' && Math.abs(Math.log(HULLS[h].tonnes / HULLS[k].tonnes)) < .7); return c.length ? () => end(bout({ hull: k, packs: [] }, { hull: c[(r * 7 + 3) % c.length], packs: [] }, seed).winner) : null; }],
};
// a fight in which no gun waited is the same fight without the law (a test in bow.test.mjs), so only the others run a second time. R: for each hull [fights, won with the law, won without it]
export function measure(kind, part = 0, parts = 1) {
  const [least, make] = KIND[kind], n = N || least, o = { R: {}, n, waits: 0, ticks: 0, again: 0 }; let at = 0;
  for (const [i, id] of IDS.entries()) for (let r = 0; r < n; r++) { if (at++ % parts !== part) continue; const go = make(id, r, (r * IDS.length + i) * 194 + 5); if (!go) continue; const [won, w] = watch(go), q = o.R[id] ??= [0, 0, 0]; o.waits += w.waits; o.ticks += w.ticks; assert.equal(w.wrong, 0); let off = won; if (w.waits) { o.again++; off = law(false, go); } q[0]++; q[1] += won; q[2] += off; }
  return o;
}
export const join = (l) => l.reduce((a, b) => { for (const k of ['waits', 'ticks', 'again']) a[k] += b[k]; for (const id in b.R) { const q = a.R[id] ??= [0, 0, 0]; b.R[id].forEach((x, i) => { q[i] += x; }); } return a; });
export function judge(kind, o) {
  const l = Object.entries(o.R).map(([id, [m, a, b]]) => [id, 100 * (a - b) / m, a / m]), mean = l.reduce((s, x) => s + Math.abs(x[1]), 0) / l.length; console.log(`# ${kind}: ${l.length} hulls x ${o.n} fights, mean ${mean.toFixed(1)}, most ${Math.max(...l.map((x) => Math.abs(x[1]))).toFixed(1)} points; a light gun waited in ${(100 * o.waits / o.ticks).toFixed(2)}% of its time, in ${o.again} fights | ${l.map(([id, d, w]) => `${id} ${Math.round(w * 100)}% ${d.toFixed(0)}`).join(', ')}`);
  assert.ok(o.ticks > 1000); if (o.n >= 10) for (const [id, d] of l) assert.ok(Math.abs(d) <= 10, `${id}: ${d} points`); assert.ok(mean <= 2, `${mean}`);
}
if (!isMainThread && workerData?.kind) parentPort.postMessage(measure(workerData.kind, workerData.part, workerData.parts));
