// AG-B2 tests: multi-ship arena/play-world integration, per-ship world results, and contact leak guard.
// Run: node --test previews/westerlund/melee-page.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { fields, grid, content } from './game-hex.js';
import { ready, told, fighter } from './play-world.js';
import { Melee, shipOrders } from './melee.js';
import { contacts } from './sight.js';
import { share } from './game-arena.js';
import { HULLS } from './intel-data.js';

const pickHex = (g, kind = 'quiet') => Object.keys(g.w.systems).flatMap((y) => fields(g.w, y)).flatMap((f) => grid(g.w, f)).find((k) => content(g.w, k).kind === kind) || g.w.places[g.w.me.at].hex;
const pickShips = (g, n) => Object.keys(g.w.ships).filter((s) => g.w.ships[s].own !== 'me' && g.w.ships[s].state !== 'wreck' && HULLS[g.w.ships[s].hull]).slice(0, n);

test('1v2 ready() and told() keep distinct loss, damage, ammo, and dead per ship id', () => {
  const g = create({ seed: 7 });
  const foes = pickShips(g, 2);
  assert.equal(foes.length, 2, 'found 2 enemy ships in world');
  const me = g.w.me.ship;
  const k = pickHex(g, 'quiet');
  assert.ok(g.x('test').fight({ sides: [[me], foes], place: k }));
  const setup = g.setup(fighter);
  const q = ready(setup);
  assert.equal(q.all.length, 3, 'ready returns 3 ships for 1v2');
  assert.deepEqual(q.teams, [0, 1, 1], 'teams are [0, 1, 1]');

  const b = new Melee(q.all, { seed: setup.seed, at: q.place.at, teams: q.teams, rocks: q.place.rocks, sims: false });
  const was = b.sides.map(share);
  // Damage ship 0 missiles and one part; knock out foe 0; let foe 1 flee
  const m0 = b.sides[0].P.find((p) => p.kind === 'missiles' && p.ok);
  if (m0) m0.stock = Math.max(0, m0.stock - 3);
  const g0 = b.sides[0].P.find((p) => p.ok && p.kind !== 'none' && p.kind !== 'missiles');
  if (g0) g0.hurt = 0.4;
  b.beat(b.sides[1], 'arms', 'Foe 0 disabled', 0);
  b.beat(b.sides[2], 'leaves', 'Foe 1 jumped away', null);

  const r = told(b, setup, was, g.systems);
  assert.equal(r.won, 0, 'team 0 wins');
  assert.ok(r.lost.includes(foes[0]), 'foe 0 recorded lost');
  assert.ok(r.fled.includes(foes[1]), 'foe 1 recorded fled');
  assert.ok(r.hurt[me] > 0, 'player ship damage recorded');
  assert.ok(r.ammo[me], 'player ammo recorded');
  assert.ok(r.ammo[foes[0]], 'foe 0 ammo recorded');
  assert.ok(r.ammo[foes[1]], 'foe 1 ammo recorded');
  assert.ok(r.ships[me]?.damage, 'per-ship damage system look present for player');
  assert.equal(r.left.filter((x) => x.id === foes[0] && x.kind === 'wreck').length, 1, 'wreck created only for lost foe 0');
  assert.equal(r.left.filter((x) => x.id === foes[1]).length, 0, 'no wreck for fled foe 1');
});

test('1v2 runs cleanly to end with auto-style orders and zero leaked parts on hidden ship', () => {
  const g = create({ seed: 12 });
  const foes = pickShips(g, 2);
  const me = g.w.me.ship;
  const k = pickHex(g, 'rocks') || pickHex(g, 'quiet');
  assert.ok(g.x('test').fight({ sides: [[me], foes], place: k }));
  const setup = g.setup(fighter);
  const q = ready(setup);
  const b = new Melee(q.all, {
    seed: setup.seed,
    at: [[0, 0, 0], [10000, 0, 0], [10000, 4000, 0]],
    teams: q.teams,
    rocks: [{ id: 1, name: 'Boulder', balls: [[6000, 0, 0, 1200]] }],
    sims: false,
  });
  assert.equal(b.seesPair(0, 1), false, 'ship 1 is hidden behind the boulder');
  assert.equal(b.seesPair(0, 2), true, 'ship 2 is visible off to the side');
  const list = contacts(b, 0);
  const hiddenRow = list.find((c) => c.k === 1);
  if (hiddenRow) {
    assert.notEqual(hiddenRow.seen, 'now');
    assert.deepEqual(hiddenRow.parts, [], 'unseen ship has no parts');
    assert.equal(hiddenRow.aimedAtMe, false, 'unseen ship does not leak aimedAtMe');
  }
  const seenRow = list.find((c) => c.k === 2);
  assert.ok(seenRow, 'seen ship is present in contacts');
  assert.equal(seenRow.seen, 'now', 'seen ship has seen === now');
  assert.ok(seenRow.parts.length > 0, 'seen ship exposes visible parts');
  const was = b.sides.map(share);
  for (let i = 0; i < 30 && !b.over; i++) {
    b.turn(b.sides.map((S, idx) => (S.end || !b.arrived(S) ? [] : shipOrders(b, idx, { style: idx === 0 ? 'now' : 'full' }).orders)));
  }
  assert.ok(b.over, '1v2 finishes cleanly within 30 turns');
  const r = told(b, setup, was, g.systems);
  assert.ok(Array.isArray(r.lost) && Array.isArray(r.fled) && r.ships[me] != null);
});
