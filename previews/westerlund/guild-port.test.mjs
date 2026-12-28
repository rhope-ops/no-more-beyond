// Market Street, the Guild station: the rules of one visit. Run: node --test previews/westerlund/guild-port.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { Visit, curve, family, liking, FAVOR, FEE, SHARE, TRUST } from './guild-port.js';
import { GOODS, HANDS, PEOPLE, PLACES, ROUND, STOCK, TALK, VISITS } from './guild-data.js';
import { BASE } from './eco-data.js'; import { PARTS } from './parts.js'; import { NAMES, MINER_NAMES } from './port-data.js'; import { phi } from './eco.js';
const dice = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const docked = () => { const g = new Visit(); g.run(g.queue().wait); assert.ok(g.dock().ok); return g; };
// money, goods and what they owe you, at the price of this moment for somebody who buys them
const wealth = (g) => g.credits + Object.values(g.tab).reduce((a, b) => a + b, 0) + Object.keys(g.hold).reduce((n, k) => n + g.hold[k] * g.rate(k), 0);

test('the curve of the price is the one of the economy', () => { for (let x = 0; x < 20; x += .01) assert.equal(curve(x), phi(x)); });
test('the data fits the game: goods, families, parts and names are real ones', () => {
  for (const g in GOODS) { assert.ok(BASE[g] > 0, g); assert.ok(PEOPLE[family(g)], g); assert.ok(STOCK[g] > 0, g); } for (const p of PLACES) assert.ok(PARTS[p.part], p.part);
  for (const v of VISITS) assert.ok([...NAMES[v.own], ...(MINER_NAMES[v.own] || [])].includes(v.name), v.name); for (const f in PEOPLE) { assert.ok(liking(f) >= .85 && liking(f) <= 1.4); assert.deepEqual(Object.keys(TALK[f]), Object.keys(TALK.Halloran)); } for (const h of HANDS) assert.ok(PEOPLE[h.by]);
});
test('two ships never lie in one berth, in three rounds', () => { const g = new Visit(); for (let t = 0; t < ROUND * 3; t++) for (let n = 1; n < 5; n++) assert.ok(VISITS.filter((v) => v.berth === n && g.phase(v, t) != null).length < 2, `berth ${n} at ${t}`); });
test('the queue is real: you wait for the ships before you, or a favor puts you first', () => {
  const g = new Visit(), w = g.queue().wait; assert.ok(w > 0 && g.queue().ahead.length === 2); assert.equal(g.dock().ok, false); g.run(w); assert.equal(g.berths()[0].ship, null); assert.ok(g.dock().ok); assert.equal(g.credits, new Visit().credits - FEE); assert.ok(g.berths()[0].mine);
  const h = new Visit(); assert.ok(h.skip().ok); assert.equal(h.favors('Halloran'), -1); assert.ok(h.queue().wait < w); assert.equal(h.skip().ok, false); h.run(h.queue().wait); assert.ok(h.dock().ok);
});
test('prices move while you sit there, and stay within bounds for ten days', () => { const g = docked(), a = g.rate('rare'); g.run(120); assert.notEqual(g.rate('rare'), a); for (let i = 0; i < 240; i++) { g.run(60); for (const k in GOODS) assert.ok(g.usual(k) > -.6 && g.usual(k) < 1.5, `${k} ${g.usual(k)}`); } });
test('goods and money stay whole in a deal', () => {
  const g = docked(), was = { hold: { ...g.hold }, stock: { ...g.stock }, cr: g.credits }; g.put('rare', 2000); g.put('nevenite', -40); const s = g.sum(); assert.ok(g.shake().ok); assert.equal(g.credits, was.cr + s.net);
  for (const k in GOODS) assert.ok(Math.abs(g.hold[k] + g.stock[k] - was.hold[k] - was.stock[k]) < 1e-6, k); assert.ok(s.share > 0); assert.equal(g.shake().ok, false);
});
test('nobody gives more than there is', () => { const g = docked(); assert.equal(g.put('rare', 1e9), g.hold.rare); assert.ok(-g.put('nevenite', -1e9) <= 120 - g.hold.nevenite); g.put('fuel', -1e9); g.put('ore', -1e9); assert.ok(-g.plan.fuel - (g.plan.ore || 0) <= g.room() + g.plan.rare + 1); g.put('rare', 0); assert.ok(!('rare' in g.plan)); });
test('one deal costs the same as fifty small ones', () => { const a = docked(), b = docked(); a.put('fuel', -50000); a.shake(true); for (let i = 0; i < 50; i++) { b.put('fuel', -1000); b.shake(true); } assert.ok(Math.abs(a.tab.Halloran - b.tab.Halloran) < 30, `${a.tab.Halloran} ${b.tab.Halloran}`); });
test('buying and selling back never pays, also after hours, in money or on the tab', () => { for (const tab of [false, true]) for (const k in GOODS) { const g = docked(), was = g.credits + g.tab[family(k)], n = -g.put(k, -g.most(k).take / 4); if (n < 2 || !g.shake(tab).ok) continue; for (let i = 0; i < 8; i++) { g.run(45); g.put(k, Math.floor(n / 8)); g.shake(tab); } assert.ok(g.credits + g.tab[family(k)] <= was + 8, `${k} ${tab} ${g.credits + g.tab[family(k)] - was}`); } });
test('2,000 random visits make no money from nothing', () => {
  let most = -1e9; for (let i = 0; i < 2000; i++) { const g = docked(), r = dice(i), own = { ...g.hold }, cr = g.credits; for (let k = 0; k < 14; k++) { for (let j = 0; j < 1 + r() * 3; j++) { const q = Object.keys(GOODS)[Math.floor(r() * 11)], m = g.most(q); g.put(q, r() < .5 ? m.give * r() : -m.take * r()); } if (!g.shake(r() < .5).ok) g.plan = {}; } for (const q in own) { g.put(q, Math.max(0, g.hold[q] - own[q])); } g.shake(); g.plan = {};
    // what was sold of the own goods counts at the dearest price that a buyer could see here
    const gone = Object.keys(own).reduce((n, q) => n + Math.max(0, own[q] - g.hold[q]) * BASE[q] * 1.6, 0); most = Math.max(most, g.credits - cr + Object.values(g.tab).reduce((a, b) => a + b, 0) - gone); } assert.ok(most <= 0, `${most}`); void wealth;
});
test('the tab has an end on both sides, and only you can pay it', () => { const g = docked(); g.put('rare', 4000); assert.equal(g.sum(true).why.includes('stranger'), true); g.plan = {}; for (let i = 0; i < TRUST; i++) assert.ok(g.owe('Varga').ok); assert.equal(g.owe('Varga').ok, false); const cr = g.credits; assert.ok(g.settle('Varga').ok); assert.equal(g.credits, cr - FAVOR * TRUST); g.tab.Varga = 900; assert.equal(g.settle('Varga').ok, false); });
test('the share of the Guild is taken only when money moves', () => { const g = docked(); g.put('electronics', 1000); const a = g.sum(), b = g.sum(true); assert.equal(b.share, 0); assert.equal(a.share, Math.round(g.worth('electronics', 1000) * SHARE)); assert.ok(b.net > a.net); });
test('the yard: all, what the money covers, one part, or a favor. The hours pass', () => {
  const g = docked(), l = g.places.filter((p) => p.hurt).map((p) => p.id), t = g.t, cr = g.credits; assert.ok(g.repair(l).ok); assert.ok(g.t > t && g.credits < cr); assert.ok(g.places.every((p) => !p.hurt)); assert.equal(g.repair(l).ok, false);
  const p = docked(); p.credits = 4200; const c = p.covers(); assert.ok(c.length && c.length < 4 && p.repair(c).ok); assert.ok(p.credits >= 0); const n = docked(); assert.ok(n.night('sensor').ok); assert.equal(n.favors('Castellane'), -1); assert.equal(n.night('guns').ok, false);
});
test('the crew hall and the office', () => { const g = docked(); assert.ok(g.hire('lioly').ok); assert.equal(g.hire('lioly').ok, false); assert.equal(g.hire('pimly', true).ok, false); assert.ok(g.hire('ozzly', true).ok); assert.equal(g.favors('Castellane'), -1); assert.equal(g.rank().sure < 1, true); assert.ok(g.ask().ok); assert.ok(g.rank().rank > 1 && g.rank().sure === 1); assert.ok(g.take().ok); assert.equal(g.take().ok, false); });
test('a plan that is too much closes no deal, and a favor is only taken when somebody can be passed', () => {
  const g = docked(); g.put('plate', 40000); g.put('ore', -1e9); g.put('plate', 0); assert.match(g.sum(true).why, /room/); assert.equal(g.shake(true).ok, false); g.trim(); assert.ok(g.shake(true).ok || g.sum(true).why); assert.ok(g.room() >= 0);
  const v = new Visit(); v.run(50); assert.equal(v.passes(), false); assert.equal(v.skip().ok, false); assert.equal(v.tab.Halloran, 0); const w = new Visit(); assert.ok(w.passes() && w.skip().ok);
});

// ---- who comes and goes (moves), for the ships that you see on their way
import { COME, LEAVE } from './guild-ways.js';
test('a visitor comes in at the start of its stay and is gone when its berth is free', () => {
  const g = new Visit(), seen = {}; for (let i = 0; i < 480 * 8; i++) {
    const l = g.moves(); assert.ok(l.length < 2, `two ships move at ${g.t}: ${l.map((m) => m.v.name)}`); for (const m of l) { const all = m.comes ? COME : LEAVE; assert.ok(m.s >= 0 && m.s <= all && Math.abs(m.s + m.left - all) < 1e-6); assert.ok(g.berths()[m.v.berth - 1].ship === m.v); (seen[m.v.name] ??= new Set()).add(m.comes); } g.run(.25); }
  assert.deepEqual([...seen['Aunt Sela']], [false]); for (const n of ['Pay Dirt', 'Late Again', 'Clear Method', 'Warm Kettle', 'Caloris', 'Rust Bucket']) assert.equal(seen[n]?.size, 2, n);
});
test('next() is the time of the next way that begins', () => { for (const skip of [false, true]) { const g = new Visit(); if (skip) g.skip(); for (let i = 0; i < 40; i++) { const d = g.next(), a = g.moves(g.t + d - .01).length, b = g.moves(g.t + d + .01); assert.ok(b.some((m) => m.s < .02), `${g.t} + ${d}`); assert.ok(b.length > a); g.run(d + .02); } } });
test('the first ship leaves only after the page had time to build it, and each ship lies still for a while', () => { let t = 0; const g = new Visit(); while (!g.moves().length) { g.run(.5); t += .5; } assert.ok(t > 20, `${t}`); for (const v of VISITS) assert.ok(v.out - v.in > COME + LEAVE + 10, v.name); });
test('when you go first, the ship behind you does not come, and nobody is on the way at your berth when you may dock', () => {
  const g = new Visit(); g.skip(); g.run(g.queue().wait); assert.equal(g.queue().wait, 0); assert.ok(!g.moves().some((m) => m.v.berth === 1)); assert.equal(g.dock().ok, true); g.run(60); assert.ok(!g.moves().some((m) => m.v.berth === 1));
  const h = new Visit(); h.run(h.queue().wait); assert.ok(!h.moves().some((m) => m.v.berth === 1)); assert.equal(h.when(0).text, new Visit().clock.text);
});
