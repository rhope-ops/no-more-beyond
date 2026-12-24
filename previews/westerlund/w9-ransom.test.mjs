// node --test previews/westerlund/w9-ransom.test.mjs   W9: pirate robbery taking people creates a real ransom with count, faction, and last day
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { LAW } from './law-data.js';

test('W9: playing until pirates take people creates a ransom with count, faction, and last day', () => {
  let found = null;
  for (const seed of [3, 2, 4, 5]) {
    const g = create({ seed });
    for (let d = 0; d < 250; d++) {
      g.day();
      const my = g.w.sys.pirates;
      if ((my.P?.count?.['people taken'] || 0) > 0) {
        const rs = g.view().pirates.deals.ransoms;
        found = { seed, day: g.w.day, took: my.P.count['people taken'], rs, g };
        break;
      }
    }
    if (found) break;
  }
  assert.ok(found, 'expected pirates to take people within 250 days in seeds [3,2,4,5]');
  assert.ok(found.rs.length >= 1, `expected ransom after people taken on seed ${found.seed} day ${found.day}, got ${JSON.stringify(found.rs)}`);
  const r = found.rs[0];
  assert.ok(r.people > 0, `people must be > 0, got ${r.people}`);
  assert.ok(Object.hasOwn(LAW, r.faction), `faction must be valid, got ${r.faction}`);
  assert.ok(Number.isFinite(r.cr) && r.cr > 0, `cr must be > 0, got ${r.cr}`);
  assert.ok(Number.isFinite(r.until) && r.until > found.day, `until must be after day ${found.day}, got ${r.until}`);
  // After pirates sell/free the captives or group ends, the stale rs_ ransom must be cleared
  const { g } = found;
  const startId = r.id;
  for (let d = 0; d < 20; d++) {
    g.day();
    const my = g.w.sys.pirates;
    const grp = my.P.groups.find((q) => !q.over && q.held.some((h) => `rs_${q.id}_${h.day}_${h.f}` === startId));
    const stillListed = g.view().pirates.deals.ransoms.some((q) => q.id === startId);
    if (!grp) {
      assert.equal(stillListed, false, `stale ransom ${startId} stayed listed on day ${g.w.day} after captives left g.held`);
      break;
    }
  }
});
