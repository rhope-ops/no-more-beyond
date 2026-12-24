// node --test previews/westerlund/w10-bait.test.mjs   W10: pirate robberies emit crime so robLog fills and bait produces meetings in 20-60% of 100 real waits
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { hexAt } from './game-hex.js';
import { ensureDeals } from './pirates-deals.js';

test('W10a: pirate robbery emits crime event and updates robLog', () => {
  let hit = null;
  for (const seed of [3, 2, 5, 4]) {
    const g = create({ seed }), crimes = [];
    const prev = g.hear;
    g.hear = (e) => { if (e.kind === 'crime' && e.crime === 'robbery' && e.by === 'pir') crimes.push(e); prev?.(e); };
    for (let d = 0; d < 120; d++) {
      g.day();
      const my = g.w.sys.pirates;
      if ((my.P?.count?.robbed || 0) > 0) {
        hit = { seed, day: g.w.day, robbed: my.P.count.robbed, crimes, robLog: my.deals?.robLog || [] };
        break;
      }
    }
    if (hit) break;
  }
  assert.ok(hit, 'expected at least one pirate robbery in seeds [3,2,5,4] within 120 days');
  assert.ok(hit.crimes.length >= 1, `expected crime event for pirate robbery on seed ${hit.seed} day ${hit.day}, got ${hit.crimes.length}`);
  assert.ok(hit.robLog.length >= 1, `expected robLog populated from crime event, got ${hit.robLog.length}`);
});

test('W10b: 100 real 10-day bait waits via g.day() meet pirates in 20 to 60%', () => {
  let meets = 0;
  for (let i = 0; i < 100; i++) {
    const g = create({ seed: 200 + i }), x = g.x('test'), my = g.w.sys.pirates;
    const at = g.w.me.at;
    // Emit real robbery crime events (same event emitted by pirate robberies in join-pirates.js)
    for (let k = 1; k <= 3; k++) x.say('crime', { crime: 'robbery', by: 'pir', victim: 'exu', at, worth: 5000, told: true });
    g.drain();
    const pir = my.P.groups.find((q) => !q.over && q.id !== my.me.group);
    if (pir) { pir.at = at; pir.to = null; for (const s of pir.ships) if (g.w.ships[s.id]) g.w.ships[s.id].at = at; }
    x.make(g.w.me.ship, 'parts', 20000, 'test');
    let met = false;
    const prev = g.hear;
    g.hear = (e) => { if (e.kind === 'confront' && pir && pir.ships.some((s) => s.id === e.ship)) met = true; prev?.(e); };
    // act('pirates', 'bait', { days: 10 }) runs real g.day() steps via game-core.js until day 10 or stop
    const r = g.act('pirates', 'bait', { good: 'parts', kg: 20000, days: 10 });
    assert.ok(r.ok && r.bad, `bait should see bad lane, got ${JSON.stringify(r)}`);
    // If anything remains of the wait (e.g. interrupted early), finish remaining days up to 10
    while (ensureDeals(my).bait != null && g.w.day < 10) {
      g.day();
      if (met) break;
    }
    if (met || (pir && g.w.sys.me?.meet?.ship && pir.ships.some((s) => s.id === g.w.sys.me.meet.ship))) meets++;
  }
  assert.ok(meets >= 20 && meets <= 60, `expected 20-60 meetings in 100 real waits, got ${meets}`);
});
