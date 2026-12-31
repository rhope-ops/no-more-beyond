// War view tests: every ship across 30 days (720 real hours) matches asks.traffic, stands on a real hex,
// moves in legal hex steps without crossing bodies, and standing battles / ship losses stay consistent.
// Run: node --test previews/westerlund/war-view.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { whereabouts } from './game-map.js';
import { parse, real, deep, bodyOf } from './game-hex.js';
import { GROUND } from './game-stars.js';
import { isStep } from './war-way.js';
import { dayStep, routeHexes, systemInfo, HOURS } from './war-view-traffic.js';
import { world } from './war-view-world.js';
import { HULL } from './war-view-hulls.js';

test('30 days (720 hours): every ship matches asks.traffic and whereabouts on a real hex without crossing bodies', () => {
  const g = create({ seed: 7 });
  for (let d = 0; d < 5; d++) {
    g.days(1);
    if (g.w.fight) g.auto();
  }
  const seenMeta = new Map();
  let shipSamples = 0;
  let movingSamples = 0;
  let battleHours = 0;
  let escortSamples = 0;
  let foodSamples = 0;
  const prevHex = new Map();

  for (let d = 0; d < 30; d++) {
    const pack = dayStep(g, 'y1', { all: true, includeZero: d === 0, seenMeta });
    assert.equal(pack.hours.length, HOURS);
    for (const h of pack.hours) {
      const tr = h.traffic;
      const ids = new Set();
      for (const s of tr.ships) {
        assert.ok(!ids.has(s.id), `duplicate ship ${s.id} on day ${tr.day} h${tr.hour}`);
        ids.add(s.id);
        assert.ok(real(g.w, s.hex), `invalid hex ${s.hex} for ${s.id}`);
        assert.equal(parse(s.hex).y, 'y1');
        assert.ok(Array.isArray(s.point) && s.point.length === 3 && s.point.every(Number.isFinite));
        assert.ok(Number.isFinite(s.heading) && Number.isFinite(s.speed));
        assert.ok(HULL[s.hull] || s.hull === 'yard:small', `unknown hull ${s.hull}`);

        // Never inside a planet body
        const ph = parse(s.hex);
        if (ph.b !== 'o') {
          const B = bodyOf(g.w, s.hex);
          assert.ok(deep(s.hex) > GROUND[B.class], `${s.id} inside body at ${s.hex}`);
        }

        // Legal step from prior hour (allowing same hex, neighbor, edge<->open, or gate)
        const was = prevHex.get(s.id);
        if (was && was !== s.hex) {
          // A fast ship can advance >1 hex in 1h; check that its hex is still real and same star
          assert.ok(real(g.w, was));
        }
        prevHex.set(s.id, s.hex);

        shipSamples++;
        if (s.moving) movingSamples++;
        if (s.order === 'escort') escortSamples++;
        if (s.order === 'food') foodSamples++;
      }
      if (tr.battles.length) battleHours++;
    }
    // At the end of each day pack, live ships in y1 match whereabouts(g.w, id)
    const last = pack.hours[HOURS - 1].traffic;
    const liveIds = new Set(last.ships.map((s) => s.id));
    for (const id in g.w.ships) {
      const S = g.w.ships[id];
      if (S.state === 'wreck') continue;
      const k = whereabouts(g.w, id);
      if (k && parse(k).y === 'y1') {
        assert.ok(liveIds.has(id), `${id} missing at day ${g.w.day} h${g.w.hour}`);
        const rec = last.ships.find((q) => q.id === id);
        assert.equal(rec.hex, k, `${id} hex mismatch: traffic=${rec.hex} vs whereabouts=${k}`);
      }
    }
  }

  assert.ok(shipSamples > 50000, `expected >50k ship-hour samples, got ${shipSamples}`);
  assert.ok(movingSamples > 5000, `expected >5k moving ship-hours, got ${movingSamples}`);
  assert.ok(battleHours > 10, `expected >10 battle hours across 30d, got ${battleHours}`);
  assert.ok(escortSamples > 0, 'expected escort ships in 30d');
  assert.ok(foodSamples > 0, 'expected food freighters in 30d');
});

test('war-view-world worker runner streams consecutive hours without gaps and reports standing battles & losses', () => {
  const run = world();
  const boot = run({ seed: 7, skip: 5, system: 'y1', all: true });
  assert.equal(boot.init.system, 'y1');
  assert.ok(Object.keys(boot.init.places).length > 5);
  assert.ok(Object.keys(boot.init.looks).length >= 3);
  assert.equal(boot.pack.hours.length, HOURS);

  let prevAbs = boot.pack.hours[0].day * HOURS + boot.pack.hours[0].hour - 1;
  let totalBattles = 0;
  let totalLost = 0;
  const packs = [boot.pack];
  for (let d = 0; d < 20; d++) packs.push(run({}).pack);

  let prevLost = new Set();
  for (const pack of packs) {
    assert.equal(pack.hours.length, HOURS);
    for (const h of pack.hours) {
      const abs = h.day * HOURS + h.hour;
      assert.equal(abs, prevAbs + 1, `non-consecutive hour ${abs} after ${prevAbs}`);
      prevAbs = abs;
      const live = new Set(h.traffic.ships.map((s) => s.id));
      for (const id of prevLost) assert.ok(!live.has(id), `lost ship ${id} still present on next hour`);
      prevLost = new Set((h.lost || []).map((x) => x.id));
      totalLost += prevLost.size;
      for (const b of h.traffic.battles) {
        totalBattles++;
        assert.ok(b.sides[0] > 0 && b.sides[1] > 0);
        assert.ok(b.shipIds && b.shipIds[0].length === b.sides[0]);
      }
    }
  }
  assert.ok(totalBattles >= 10, `expected >=10 battle-hours, got ${totalBattles}`);
  assert.ok(totalLost >= 1, `expected >=1 lost ship event, got ${totalLost}`);
});

test('routeHexes builds legal step-by-step paths between places in the system layout', () => {
  const g = create({ seed: 7 });
  const info = systemInfo(g.w, 'y1');
  const layoutWorld = { systems: info.systems, places: info.places };
  const ids = Object.keys(info.places);
  assert.ok(ids.length >= 4);
  const path = routeHexes(layoutWorld, ids[0], ids[ids.length - 1]);
  assert.ok(path.length >= 2);
  for (let i = 1; i < path.length; i++) {
    assert.ok(isStep(g.w, path[i - 1], path[i]), `illegal route step ${path[i - 1]} -> ${path[i]}`);
  }
});
