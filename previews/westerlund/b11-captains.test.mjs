// AG-R2 B11 / AG-B3 test 6 of docs/tasks/westerlund-group.md:
// Shown obedience chance = measured obedience chance over 1,000 fresh orders;
// after ANY miss (including 'late'), next turn is 100% obey.
// Run: node --test previews/westerlund/b11-captains.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dress } from './intel.js';
import { HULLS } from './intel-data.js';
import { Melee, shipOrders } from './melee.js';
import { obey } from './loyal.js';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pickSmall = (f = 'exu') => Object.keys(HULLS).find((h) => HULLS[h].fleet === f && HULLS[h].cls === 0);
const makeShip = (hull, name, extra = {}) => ({ ...dress(hull), name, ...extra });

test('B11 test 6: shown obey() chance matches measured order rate over 1,000 fresh orders; after any miss (including late) next turn is 100%', () => {
  const hull = pickSmall('exu');
  let sumShown = 0;
  let obeyed = 0;
  let afterMissTotal = 0;
  let afterMissObeyed = 0;
  let lateMisses = 0;
  let lateSetMissed = 0;

  for (let i = 1; i <= 1000; i++) {
    const loyalVal = 10 + (i * 7) % 60; // 10..69
    const home = i % 3 === 0 ? 'gfd' : 'exu';
    const foe = i % 3 === 0 ? 'gfd' : 'spc';
    const danger = 0.3 + ((i * 13) % 70) / 100; // 0.30..0.99
    const cap = { id: 1000 + i, name: `Cap${i}`, captain: loyalVal, from: 75, now: 45, home, skill: 2, style: 'outlast' };
    const foeHull = pickSmall(foe === 'gfd' ? 'gfd' : 'spc');
    const b = new Melee([
      makeShip(hull, 'Flagship'),
      makeShip(hull, 'Escort', { captain: cap }),
      makeShip(foeHull, 'Foe'),
    ], { teams: [0, 0, 1], at: [[0, 0, 0], [0, 3000, 0], [11000, 0, 0]], seed: i * 17 + 3, sims: false });

    const shown = obey(cap, danger, foe);
    sumShown += shown;
    const res = shipOrders(b, 1, { style: 'full', on: 2, danger });
    if (res.did.does === 'order') obeyed++;
    if (res.did.does === 'late') {
      lateMisses++;
      if (b.sides[1].missed) lateSetMissed++;
    }
    if (res.did.does !== 'order') {
      afterMissTotal++;
      const next = shipOrders(b, 1, { style: 'full', on: 2, danger });
      if (next.did.does === 'order') afterMissObeyed++;
    }
  }

  const meanShown = sumShown / 1000;
  const measured = obeyed / 1000;
  assert.ok(Math.abs(meanShown - measured) < 0.05, `shown ${meanShown.toFixed(4)} vs measured ${measured.toFixed(4)} over 1000 orders`);
  assert.ok(afterMissTotal > 0, 'had misses to check guarantee');
  assert.equal(afterMissObeyed, afterMissTotal, `after miss obeyed ${afterMissObeyed}/${afterMissTotal} (must be 100%)`);
  assert.ok(lateMisses > 0 && lateSetMissed === lateMisses, `late misses must set S.missed=true (${lateSetMissed}/${lateMisses})`);
});

test('B11 UI: show-field.js exposes per-turn target, style, and obey() chance for own escort captains', () => {
  const src = readFileSync(resolve(here, 'show-field.js'), 'utf8');
  assert.match(src, /captain-orders/, 'show-field.js must render captain-orders controls');
  assert.match(src, /obey\(/, 'show-field.js must display true obedience chance from loyal.js obey()');
  assert.match(src, /capOrders/, 'show-field.js must store per-captain target/style orders');
});
