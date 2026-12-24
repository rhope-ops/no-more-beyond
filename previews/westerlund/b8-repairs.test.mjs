// AG-R2 B8 + Block B small repairs verification test.
// Run: node --test previews/westerlund/b8-repairs.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dress } from './intel.js';
import { HULLS } from './intel-data.js';
import { Melee, shipOrders } from './melee.js';
import { contacts, sight } from './sight.js';
import { Eyes, orders as strikeOrders } from './play-plan.js';
import { makeField } from './field-make.js';
import { create } from './game-systems.js';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pickSmall = (f = 'exu') => Object.keys(HULLS).find((h) => HULLS[h].fleet === f && HULLS[h].cls === 0);
const makeShip = (hull, name) => ({ ...dress(hull), name });

test('B8: 2v2 across 10 seeds runs without throw when telling part/shield events by side & team', () => {
  const hull = pickSmall('exu');
  const src = readFileSync(resolve(here, 'show-field.js'), 'utf8');
  assert.match(src, /this\.eyes\.sees\(this\.b,\s*e\.part,\s*e\.side\)/, 'show-field.js must pass e.side to eyes.sees');
  assert.match(src, /Your escort loses/, 'show-field.js must distinguish escort losses from enemy losses');
  assert.match(src, /Your escort\\?'s shield|escort shield/, 'show-field.js must distinguish escort shield wording from enemy shield wording');
  for (let seed = 1; seed <= 10; seed++) {
    const eyes = new Eyes();
    const b = new Melee([
      makeShip(hull, 'Own 0'),
      makeShip(hull, 'Own 1'),
      makeShip(hull, 'Foe 2'),
      makeShip(hull, 'Foe 3'),
    ], { teams: [0, 0, 1, 1], at: [[0, 0, 0], [0, 3000, 0], [11000, 0, 0], [11000, 3000, 0]], seed, sims: false });
    // Ensure Eyes has populated sight for every enemy and validate sees(b, e.part, e.side) across all lost events
    for (let t = 0; t < 30 && !b.over; t++) {
      const r = b.turn(b.sides.map((S, k) => (S.end || !b.arrived(S) ? [] : shipOrders(b, k, { style: 'full' }).orders)));
      for (const k of [1, 2, 3]) {
        const v = sight(b, 0, null, k);
        if (v.seen === 'now') eyes.see(v, b);
      }
      for (const e of r.events) {
        if (e.kind === 'lost') {
          const S = b.sides[e.side];
          const known = S.team === 0 || eyes.sees(b, e.part, e.side);
          assert.equal(typeof known, 'boolean');
          assert.ok(S.P[e.part]?.name, `part ${e.part} exists on side ${e.side}`);
        }
      }
    }
    assert.ok(b.over || b.turns === 30, `seed ${seed} completed cleanly`);
  }
});

test('B8a: contacts() uses Eyes so unseen inside damage is not leaked', () => {
  const hull = pickSmall('exu');
  const b = new Melee([
    makeShip(hull, 'Own'),
    makeShip(hull, 'Foe'),
  ], { teams: [0, 1], at: [[0, 0, 0], [11000, 0, 0]], seed: 3, sims: false });
  // Break an inside part (reactor) without scanning
  const reactor = b.sides[1].P.find((p) => p.kind === 'reactor');
  assert.ok(reactor, 'foe has a reactor');
  reactor.ok = false;
  reactor.hurt = 1;
  const eyes = new Eyes();
  const list = contacts(b, 0, eyes);
  assert.equal(list.length, 1);
  assert.equal(list[0].hurt, 0, `unscanned inside reactor damage must not leak (got ${list[0].hurt}%)`);
});

test('B8b: show-field.js names never-seen ship "an unknown ship" on end screen', () => {
  const src = readFileSync(resolve(here, 'show-field.js'), 'utf8');
  assert.match(src, /an unknown ship/, 'end screen must say "an unknown ship" for unseen ship');
});

test('B8c: show-field.js sets onShip so unchanged multi-ship aim is not resent', () => {
  const hull = pickSmall('exu');
  const b = new Melee([
    makeShip(hull, 'Own'),
    makeShip(hull, 'Foe 1'),
    makeShip(hull, 'Foe 2'),
  ], { teams: [0, 1, 1], at: [[0, 0, 0], [11000, 0, 0], [11000, 3000, 0]], seed: 5, sims: false });
  const gun = b.sides[0].guns.find((p) => p.ok && p.arm === 'rail') || b.sides[0].guns.find((p) => p.ok);
  assert.ok(gun, 'own ship has a working gun');
  gun.aim = [0];
  gun.on = 2;
  const sent = strikeOrders(b.sides[0], [{ arm: gun.arm, guns: [gun.i], on: true, t: 0, at: [0], onShip: 2 }], 0);
  assert.equal(sent.length, 0, 'unchanged aim with matching onShip must not be re-sent');
  const src = readFileSync(resolve(here, 'show-field.js'), 'utf8');
  assert.match(src, /onShip/, 'show-field.js must set onShip on strikes');
});

test('B8d: makeField place.at has no empty slots with >4 ships on a side (5v5)', () => {
  const hull = pickSmall('exu');
  const ships = Array.from({ length: 10 }, (_, i) => ({ ...dress(hull), id: `s${i}` }));
  const F = makeField({ content: { kind: 'rocks' }, seed: 7, ships, mates: 5 });
  assert.equal(F.at.length, 10, '10 ships get 10 slots');
  for (let i = 0; i < 10; i++) {
    assert.ok(Array.isArray(F.at[i]) && F.at[i].length >= 2 && F.at[i].every(Number.isFinite), `slot ${i} valid: ${JSON.stringify(F.at[i])}`);
  }
});

test('B8e: post-win plunder takes loot from ALL defeated enemies, not only first', () => {
  const g = create({ seed: 1 });
  const w = g.w, x = g.x('test');
  const me = w.me.ship;
  const foes = Object.keys(w.ships).filter((id) => w.ships[id].own === 'pir' && w.ships[id].state === 'fit').slice(0, 2);
  assert.equal(foes.length, 2, 'found 2 pirate ships');
  // Put ore in foe 0 and parts in foe 1
  x.make(foes[0], 'ore', 1000, 'test');
  x.make(foes[1], 'parts', 1000, 'test');
  const beforeOre = w.ships[me].hold.ore || 0;
  const beforeParts = w.ships[me].hold.parts || 0;
  x.fight({ sides: [[me], foes], place: w.me.at });
  g.end({ won: 0, lost: foes });
  assert.ok((w.ships[me].hold.ore || 0) > beforeOre, 'looted ore from first enemy');
  assert.ok((w.ships[me].hold.parts || 0) > beforeParts, 'looted parts from second enemy');
});

test('B8f: join-pirates, join-kilo, join-quests, and join-holdings call gather() for fights', () => {
  for (const file of ['join-pirates.js', 'join-kilo.js', 'join-quests.js', 'join-holdings.js']) {
    const src = readFileSync(resolve(here, file), 'utf8');
    assert.match(src, /play-world\.js/, `${file} must import gather from play-world.js`);
    assert.match(src, /gather\w*\(w,\s*\[\[/, `${file} must call gather() when starting a fight`);
  }
});
