// AG-B3 tests: hired captain loyalty answer(), determinism, player ship immunity, third side via rel, and come:{turn:0}.
// Run: node --test previews/westerlund/melee-captains.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dress } from './intel.js';
import { HULLS } from './intel-data.js';
import { Melee, shipOrders } from './melee.js';

const pickSmall = (f = 'exu') => Object.keys(HULLS).find((h) => HULLS[h].fleet === f && HULLS[h].cls === 0);
const makeShip = (hull, name, extra = {}) => ({ ...dress(hull), name, ...extra });

test('test 6: captains with loyalty 20 vs 90 differ in danger; player ship never disobeys; same seed deterministic', () => {
  const hull = pickSmall('exu');
  let lowMiss = 0, highMiss = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const capLow = { id: 100 + seed, name: 'Low', captain: 20, from: 80, now: 30, home: 'gfd', skill: 2, style: 'outlast' };
    const capHigh = { id: 100 + seed, name: 'High', captain: 90, from: 30, now: 80, home: 'exu', skill: 2, style: 'outlast' };
    const bLow = new Melee([
      makeShip(hull, 'Flagship', { captain: capLow }),
      makeShip(hull, 'Escort Low', { captain: capLow }),
      makeShip(hull, 'Foe 1'),
    ], { teams: [0, 0, 1], at: [[0, 0, 0], [0, 3500, 0], [11000, 0, 0]], seed, sims: false });
    const bHigh = new Melee([
      makeShip(hull, 'Flagship', { captain: capHigh }),
      makeShip(hull, 'Escort High', { captain: capHigh }),
      makeShip(hull, 'Foe 1'),
    ], { teams: [0, 0, 1], at: [[0, 0, 0], [0, 3500, 0], [11000, 0, 0]], seed, sims: false });

    // Player's own ship (k === 0) NEVER runs answer()
    const ownRes = shipOrders(bLow, 0, { style: 'full', danger: 0.9 });
    assert.equal(ownRes.did, null, 'player ship never disobeys even with low-loyalty captain field');

    const rLow = shipOrders(bLow, 1, { style: 'full', danger: 0.9 });
    const rHigh = shipOrders(bHigh, 1, { style: 'full', danger: 0.9 });
    if (rLow.did.does !== 'order') lowMiss++;
    if (rHigh.did.does !== 'order') highMiss++;

    // Same seed determinism
    const bLow2 = new Melee([
      makeShip(hull, 'Flagship', { captain: capLow }),
      makeShip(hull, 'Escort Low', { captain: capLow }),
      makeShip(hull, 'Foe 1'),
    ], { teams: [0, 0, 1], at: [[0, 0, 0], [0, 3500, 0], [11000, 0, 0]], seed, sims: false });
    const rLow2 = shipOrders(bLow2, 1, { style: 'full', danger: 0.9 });
    assert.deepEqual(rLow2.did, rLow.did, 'same seed gives identical answer()');

    // Never two disobediences in a row (missed = true forces order)
    if (bLow.sides[1].missed) {
      const next = shipOrders(bLow, 1, { style: 'full', danger: 0.9 });
      assert.equal(next.did.does, 'order', 'never disobeys two turns in a row');
    }
  }
  assert.ok(lowMiss > highMiss, `low-loyalty captain (${lowMiss}/40) should disobey more than high-loyalty (${highMiss}/40)`);
});

test('third side via rel: allied teams 0 and 2 never fire at each other and share truce victory', () => {
  const hull = pickSmall('gfd');
  const rel = { 0: { 1: true, 2: false }, 1: { 2: true } };
  const b = new Melee([
    makeShip(hull, 'Team 0'),
    makeShip(hull, 'Team 1'),
    makeShip(hull, 'Team 2'),
  ], { teams: [0, 1, 2], rel, at: [[0, 0, 0], [11000, 0, 0], [0, 6000, 0]], seed: 55, sims: false });

  assert.equal(b.hostile(b.sides[0], b.sides[2]), false, 'team 0 and 2 allied via rel');
  assert.equal(b.hostile(b.sides[0], b.sides[1]), true, 'team 0 hostile to team 1');
  assert.equal(b.hostile(b.sides[2], b.sides[1]), true, 'team 2 hostile to team 1');

  const r = b.turn([[{ t: 0, do: 'fire', arm: 'rail', on: 2, at: [0] }], [], []]);
  assert.ok(r.events.some((e) => e.kind === 'order' && e.side === 0 && e.failed), 'refuses to fire at allied team 2');

  b.beat(b.sides[1], 'arms', 'Team 1 disabled', 0);
  assert.ok(b.over, 'battle ends when only allied teams remain');
  assert.equal(b.over.how, 'truce');
  assert.equal(b.over.winner, null);
  assert.deepEqual(b.over.surviving, [0, 2]);
});

test('come: { turn: 0, at } positions ship at arrival coordinates immediately', () => {
  const hull = pickSmall('exu');
  const b = new Melee([
    makeShip(hull, 'A'),
    makeShip(hull, 'B', { come: { turn: 0, at: [14000, 2500, 100] } }),
  ], { teams: [0, 1], seed: 7, sims: false });
  assert.equal(b.here().length, 2);
  assert.deepEqual(b.sides[1].at, [14000, 2500, 100]);
});
