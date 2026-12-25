// Hunger and short wars in the whole world, all systems on (join-economy.test.mjs has no leaders, laboratories, yards or crews). About a minute, in 4 processes. Run: node --test join-peace.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { create, open } from './game-systems.js';
import { rel } from './game-core.js';
import { FIRM } from './game-war.js';
import * as eco from './join-economy.js';
const quiet = (g) => { if (g.w.fight) g.end({ won: null }); g.w.sys.me.meet = null; };
// one world: the longest time that each faction is hungry, and each war or peace that ended too young without a betrayal
function world({ seed, days }) {
  const g = create({ seed }), w = g.w, N = w.sys.trade, fs = w.sys.war.fs, run = {}, was = {}, since = {}, broke = new Set(), out = { seed, days, hungry: 0, worst: 0, who: '', changes: 0, short: [] }; g.hear = (e) => { if (e.kind === 'betrayal') broke.add([e.a, e.b].sort().join('|')); };
  for (let d = 0; d < days; d++) { broke.clear(); quiet(g); g.day(); for (const f of N.fs) { run[f] = N.home[f] && N.state[f].fed < .5 ? (run[f] || 0) + 1 : 0; if (run[f]) out.hungry++; if (run[f] > out.worst) { out.worst = run[f]; out.who = f; } }
    for (const [i, a] of fs.entries()) for (const b of fs.slice(i + 1)) { if (a === 'mma' || b === 'mma') continue; const k = [a, b].sort().join('|'), war = rel(w, a, b) === 'war', least = [a, b].includes('asi') ? FIRM.asi : FIRM.all, struck = Math.max(w.sys.war.hit[a]?.[b] ?? -1, w.sys.war.hit[b]?.[a] ?? -1) >= since[k] /* the ASI answers an attack that is newer than this war or peace. Seed 200: a betrayal begins a war, and an attack in it lets the ASI end it early. An older attack does not count */; if (k in was && was[k] !== war) { out.changes++; if (since[k] != null && w.day - since[k] < least && !broke.has(k) && !struck) out.short.push(`${k} on day ${w.day} after ${w.day - since[k]} days`); since[k] = w.day; } was[k] = war; } }
  return out;
}
if (process.send) process.on('message', (q) => process.send(world(q)));
else {
  // the longest worlds first, and each process takes the next one when it is free
  const JOBS = [...[7, 104, 305, 101, 105, 103, 200, 401, 402, 403, 404, 405].map((seed) => ({ seed, days: 1460 })), ...[102, 106, 201, 202, 203, 204, 205, 206, 302].map((seed) => ({ seed, days: 730 }))], all = new Promise((ok, no) => { const out = [], left = [...JOBS]; for (let i = 0; i < 4; i++) { const p = fork(fileURLToPath(import.meta.url), [], { execArgv: [] }), go = () => (left.length ? p.send(left.shift()) : p.disconnect()); p.on('message', (r) => { out.push(r); if (out.length === JOBS.length) ok(out); go(); }); p.on('error', no); p.on('exit', (c) => c && no(new Error(`a world ended with ${c}`))); go(); } });
  test('no faction is hungry for more than 60 days at a time in 4 years, also when it is cold with all others or has lost its capital', async () => { const l = (await all).filter((r) => r.days === 1460); console.log(`# ${l.map((r) => `seed ${r.seed}: ${r.hungry} hungry days, the longest time ${r.worst} (${r.who})`).join(' · ')}`); for (const r of l) assert.ok(r.worst <= 60, JSON.stringify(r)); assert.ok(l.reduce((n, r) => n + r.hungry, 0) <= 360, 'in 12 worlds together'); });
  test('a war or a peace holds 30 days, with the ASI 15, unless it is a betrayal: also a war that the leaders began the day before, and the war of a new vassal', async () => { const l = await all; assert.deepEqual(l.flatMap((r) => r.short.map((s) => `seed ${r.seed}: ${s}`)), []); assert.ok(l.every((r) => r.changes > 10)); });
  test('who is cold sells food to a hungry faction, at the price of the hungry one, and nothing else; an enemy sells nothing', () => {
    const sold = (stand, good, left) => { const g = create({ seed: 1 }), w = g.w, N = w.sys.trade, x = g.x('test'), a = N.home.spc, b = N.home.gfd; for (const f of N.fs) for (const h of N.fs) if (f < h) w.standing[`${f}|${h}`] = f === 'gfd' || h === 'gfd' ? stand : 30; for (const p in w.places) if (w.places[p].own === 'gfd' && w.places[p].store[good]) x.use(p, good, w.places[p].store[good], 'test'); if (left) x.make(b, good, N.need.gfd[good] * left, 'test'); x.make(a, good, N.need.gfd[good] * 60 + N.need.spc[good] * 60, 'test'); g.drain(); let paid = 0, kg = 0; g.hear = (e) => { if (e.kind === 'convoy' && e.good === good && w.places[e.to].own === 'gfd') { paid += e.credits; kg += e.kg; } }; w.day += w.day % 2 ? 0 : 1; eco.default.step(w, N, g.x('trade')); w.day++; eco.default.step(w, N, g.x('trade')); g.drain(); return { kg, each: paid / kg }; };
    const friend = sold(5, 'food', 0), cold = sold(-20, 'food', 0); assert.ok(cold.kg > 1, 'a cold faction sells food'); assert.ok(cold.each > friend.each, `${cold.each} and ${friend.each}: dearer`); assert.equal(sold(-20, 'food', 20).kg, 0, 'not to one that has enough'); assert.equal(sold(-20, 'electronics', 0).kg, 0, 'nothing else'); assert.equal(sold(-60, 'food', 0).kg, 0, 'an enemy does not');
  });
  // the seat of the Reach falls, and the Reach sits on a station of the Federation. old: a save from before plant(), which knows nothing of the farm
  const fallen = (old) => {
    let g = create({ seed: 1 }); g.day(); const w0 = g.w, N0 = w0.sys.trade, other = Object.keys(w0.places).find((p) => w0.places[p].own === 'gfd' && p !== N0.home.gfd && w0.sys.war.works[p]), x0 = g.x('test'), seat = N0.home.mma; x0.give(other, 'mma'); x0.make(other, 'supplies', 1e8, 'test'); x0.give(seat, 'gfd'); g.drain(); if (old) { delete N0.bare; delete N0.farm; g = open(g.save()); }
    const w = g.w, N = w.sys.trade, farms = () => N.src.filter((q) => q.farm && w.places[q.p]?.own === 'mma'), rate = N.src.find((q) => q.farm && q.p === seat).rate; assert.equal(farms().length, 0); let day = 0; while (!farms().length && day < 60) { quiet(g); g.day(); day++; if (w.places[other].own !== 'mma') g.x('test').give(other, 'mma'); if (w.places[seat].own === 'mma') g.x('test').give(seat, 'gfd'); } return { g, w, day, farm: farms()[0], rate };
  };
  test('people who lost the farm of their first capital plant a smaller one after 30 days, and it eats supplies; also in a save from before this rule', () => {
    for (const old of [false, true]) { const { g, w, day, farm, rate } = fallen(old); assert.ok(day >= 30 && day <= 33, `day ${day}, old save ${old}`); assert.equal(farm.rate, Math.round(rate * eco.PLANT.part)); const p = farm.p, before = w.places[p].store.supplies; g.x('test').use(p, 'food', w.places[p].store.food || 0, 'test'); quiet(g); g.day(); assert.ok(w.places[p].store.supplies < before); assert.ok(g.balance() < 1e-9); }
  });
  test('who holds the farm of another for some days gets none of its own when it is lost', () => {
    const g = create({ seed: 1 }), w = g.w, N = w.sys.trade, x = g.x('test'), at = N.home.uic; quiet(g); g.day(); x.give(at, 'gfd'); g.drain(); quiet(g); g.day(); x.give(at, 'uic'); g.drain(); for (let i = 0; i < 40; i++) { quiet(g); g.day(); } assert.ok(!N.src.some((q) => q.farm && w.places[q.p]?.own === 'gfd' && q.p === N.home.gfd));
  });
}
