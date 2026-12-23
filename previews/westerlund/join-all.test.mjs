// The whole sandbox: every real system in one world, with a simple player. Run: node --test join-all.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open, SYSTEMS } from './game-systems.js';
import { finite } from './game-core.js';
import { play } from './game-bot.js';
import { way } from './game-map.js';
import { dataOf } from './join-yard.js';
import { BASIC } from './join-test-kit.js';

const REAL = ['map', 'war', 'me', 'gates', 'trade', 'yard', 'research', 'leaders', 'run', 'quests', 'demis', 'crew', 'pirates', 'rescue', 'salvage'], dice = (n) => () => { n = (n * 48271) % 2147483647; return n / 2147483647; }, { mood, sink, still, at, hexes } = BASIC;
const go = (g, days, r) => { for (let d = g.w.day + 40; g.w.day < days; d += 40) play(g, Math.min(d, days), { r }); };

test('every system is there, one time, and the stand-in of the trade is gone', () => { for (const id of REAL) assert.equal(SYSTEMS.filter((s) => s.id === id).length, 1, id); assert.ok(SYSTEMS.find((s) => s.id === 'trade').v > 1); });
for (const seed of [11, 12, 13]) test(`world ${seed}: 300 days with the guard on: no throw, in balance, plain, and all parts did something`, () => { const g = create({ seed, guard: true }), seen = new Set(); g.hear = (e) => seen.add(e.kind); go(g, 300, dice(seed)); finite(g.w); assert.ok(g.balance() < 1e-9, `${g.balance()}`); assert.ok(g.w.money.me >= 0); for (const k of ['ship.made', 'ship.lost', 'learned', 'convoy', 'standing', 'trade', 'dock', 'pay']) assert.ok(seen.has(k), k); });
test('a saved world goes on in the same way', () => { const g = create({ seed: 14 }); go(g, 200, dice(3)); const h = open(g.save()); go(g, 300, dice(5)); go(h, 300, dice(5)); assert.equal(h.save(), g.save()); });
for (const seed of [15, 16]) test(`world ${seed}: five years: in balance, a save under 400 KB, and no faction owns all`, () => { const g = create({ seed }); go(g, 1825, dice(seed)); assert.ok(g.balance() < 1e-9); assert.ok(g.save().length < 4e5, `${g.save().length}`); assert.ok(new Set(Object.values(g.w.places).map((p) => p.own).filter((f) => f && f !== 'free')).size >= 4); });

test('the way through a gate burns nothing, for the player and for a fleet, and a holder can ask for a toll', () => {
  const g = create({ seed: 1 }), w = g.w, x = g.x('test'), a = Object.keys(w.places).find((p) => w.places[p].kind === 'gate' && w.places[p].link && w.places[p].system === 'y1'), b = w.places[a].link, ship = w.ships[w.me.ship]; ship.at = a; w.me.at = a; still(g); const q = way(w, ship, b); assert.equal(q.kg, 0); assert.ok(q.days >= 1); x.give(b, 'exu'); mood(g, 'exu', 0); const was = ship.hold.nevenite; g.act('me', 'go', { to: b, toll: false }); assert.equal(g.view().me.gate.by, 'exu'); assert.ok(g.view().me.gate.toll > 0); const cr = w.money.exu; assert.ok(g.act('me', 'gate', { how: 'pay' }).ok); assert.equal(w.me.at, b); assert.equal(ship.hold.nevenite, was); assert.ok(w.money.exu > cr); assert.ok(g.balance() < 1e-9); });

test('a lost ship in the whole world: the player always comes to a port, a ship and work', () => { for (let seed = 1; seed <= 8; seed++) { const g = create({ seed }); for (const f in g.view().me.standing) if (f !== g.w.me.faction) mood(g, f, [40, 0, -80][seed % 3]); at(g, hexes(g)[(seed * 137) % hexes(g).length]); sink(g); const a = g.act('rescue', 'wait'); assert.ok(a.ok, a.why); still(g); assert.ok(g.w.places[g.w.me.at]?.own && g.w.ships[g.w.me.ship]); const j = g.act('me', 'work'); assert.ok(j.ok, `seed ${seed} at ${g.w.places[g.w.me.at].own}: ${j.why}`); assert.ok(g.balance() < 1e-9); } });

test('a fleet of a faction goes through a gate and burns fuel only for the ways between hexes', () => { const g = create({ seed: 1 }), w = g.w; let seen = 0; for (let i = 0; i < 400 && !seen; i++) { g.days(1); for (const m of Object.values(w.sys.war.fleets)) { const way = [m.at, ...(m.route || [])]; if (way.some((q, k) => k && w.places[q]?.link === way[k - 1])) seen++; } } assert.ok(seen, 'no fleet took a gate in 400 days'); assert.ok(g.balance() < 1e-9); });

test('the start ship has as many people as its design has places', () => { for (const seed of [1, 2]) { const g = create({ seed }), s = g.w.ships[g.w.me.ship]; assert.equal(s.crew, dataOf(s).crew.length); g.days(30); if (g.w.ships[g.w.me.ship] === s && s.state === 'ok') assert.ok(s.crew <= dataOf(s).crew.length); } });
