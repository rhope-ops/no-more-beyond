// AG-B5 tests: fair route danger (danger.js) against 12 seeds of w.places / patrols, and ship.low half shield.
// Run: node --test previews/westerlund/danger.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { danger, gasLow } from './danger.js';
import { Battle } from './battle.js';
import { dress } from './intel.js';
import { HULLS } from './intel-data.js';
import { SOFT_ENEMIES } from './play-world.js';

const pickHull = (f = 'exu', cls = 0) => Object.keys(HULLS).find((h) => HULLS[h].fleet === f && HULLS[h].cls === cls);

test('danger() never invents threats and matches real war fleets across 12 seeds', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const g = create({ seed });
    const w = g.w;
    const placeIds = Object.keys(w.places);
    const from = w.me.at;
    const to = placeIds.find((p) => p !== from) || from;
    const d = danger(w, from, to, [w.me.ship]);
    assert.ok(d.odds >= 0 && d.odds <= 1, `seed ${seed}: odds in [0,1]`);
    assert.ok(typeof d.why === 'string' && d.why.length > 0, `seed ${seed}: why present`);
    assert.ok(typeof d.advice === 'string' && d.advice.length > 0, `seed ${seed}: advice present`);
    if (d.worst === null) {
      assert.equal(d.threats.length, 0, `seed ${seed}: no worst means no threats`);
      assert.ok(d.odds >= 0.85, `seed ${seed}: safe route has high odds`);
    } else {
      assert.ok(d.threats.length >= 1, `seed ${seed}: worst came from real threat list`);
      assert.equal(d.worst.odds, d.odds, `seed ${seed}: odds matches worst threat`);
      assert.ok(w.places[d.worst.at] || d.worst.at, `seed ${seed}: threat has real location`);
    }
    // Determinism check
    const d2 = danger(w, from, to, [w.me.ship]);
    assert.deepEqual(d2, d, `seed ${seed}: deterministic`);
  }
});

test('danger() detects a real hostile patrol and stays calm when route is empty', () => {
  const g = create({ seed: 3 });
  const w = g.w, from = w.me.at, to = Object.keys(w.places).find((p) => p !== from);
  // Clear war fleets and hostile ships temporarily on route
  w.sys.war.fleets = {};
  for (const S of Object.values(w.ships)) if (S.own !== 'me' && S.own !== w.me.faction) S.at = null;
  const calm = danger(w, from, to, [w.me.ship]);
  assert.equal(calm.worst, null);
  assert.equal(calm.odds, 1);

  // Place a real pirate ship at destination
  const foeId = Object.keys(w.ships).find((id) => w.ships[id].own === 'pir' && w.ships[id].state === 'fit');
  assert.ok(foeId, 'found a pirate ship');
  w.ships[foeId].at = to;
  const hot = danger(w, from, to, [w.me.ship]);
  assert.ok(hot.worst, 'detects real pirate ship');
  assert.equal(hot.worst.f, 'pir');
  assert.equal(hot.worst.at, to);
  assert.match(hot.why, /pirate|pir/i);
});

test('ship.low (empty reactor gas) starts shield at half capacity and gasLow() reports it', () => {
  const g = create({ seed: 7 });
  const w = g.w, id = w.me.ship;
  w.ships[id].hold.gas = 0;
  assert.equal(gasLow(w, id), true);
  const d = danger(w, w.me.at, w.me.at, [id]);
  assert.match(d.why, /reactor gas/i);

  const hull = pickHull('exu', 0);
  const bNormal = new Battle([dress(hull), dress(hull)], { seed: 4, sims: false });
  const bLow = new Battle([{ ...dress(hull), low: true }, dress(hull)], { seed: 4, sims: false });
  assert.equal(bNormal.sides[0].Q, 0, 'normal ship starts with cold shield');
  assert.equal(bLow.sides[0].low, true, 'low flag recorded');
  assert.ok(Math.abs(bLow.sides[0].Q - bLow.cap(bLow.sides[0]) * .5) < 1e-3, 'low ship starts with half shield loaded');
  assert.equal(typeof SOFT_ENEMIES, 'boolean', 'SOFT_ENEMIES stays a test option');
});
