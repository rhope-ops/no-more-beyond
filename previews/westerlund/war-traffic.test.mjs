// Tests for Part 6: asks.traffic({ system, hour, all }) visibility & schema,
// worker day timing (< 30 ms avg, < 120 ms max), and traffic call speed (< 4 ms).
// Run: node --test previews/westerlund/war-traffic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { serve } from './game-serve.js';

test('asks.traffic returns every required ship & battle field, enforces all:false player knowledge, and runs under 4 ms', () => {
  const g = create({ seed: 1 });
  for (let d = 0; d < 25; d++) {
    g.days(1);
    if (g.w.fight) g.end({ won: null });
  }

  const allT = g.ask('war', 'traffic', { system: 'y1', all: true });
  const knowT = g.ask('war', 'traffic', { system: 'y1', all: false });

  assert.equal(allT.system, 'y1');
  assert.ok(allT.ships.length > 30, `expected >30 ships in y1, got ${allT.ships.length}`);
  assert.ok(knowT.ships.length > 0 && knowT.ships.length < allT.ships.length, `all:false (${knowT.ships.length}) must hide unknown foreign ships vs all:true (${allT.ships.length})`);

  // Verify every required field on all:true ships
  for (const s of allT.ships) {
    assert.ok(typeof s.id === 'string' && typeof s.owner === 'string');
    assert.ok(Number.isFinite(s.class) && Array.isArray(s.point) && s.point.length === 3);
    assert.ok(Number.isFinite(s.heading) && Number.isFinite(s.speed));
    assert.ok(s.carries && typeof s.carries === 'object');
    assert.ok(s.fleet === null || typeof s.fleet === 'string');
    assert.ok(typeof s.order === 'string');
  }

  // Foreign ships visible in player's field under all:false must hide cargo & internal order
  const meFac = g.w.me.faction;
  for (const s of knowT.ships) {
    if (s.owner !== 'me' && s.owner !== meFac) {
      assert.equal(s.carries, null, 'foreign ship cargo must be hidden when all:false');
      assert.equal(s.order, null, 'foreign ship order must be hidden when all:false');
    }
  }

  // Open space (y1.o): a friendly NPC ship crossing open space must NOT reveal a distant foreign ship in y1.o
  const x = g.x('test');
  const openFriend = x.ship({ hull: g.w.ships[g.w.me.ship].hull, own: meFac, at: 'y1.o:10,0', crew: 5, tags: ['role:trader'] });
  const openEnemy = x.ship({ hull: g.w.ships[g.w.me.ship].hull, own: 'mma', at: 'y1.o:45,-20', crew: 5, tags: ['can:fight'] });
  const openView = g.ask('war', 'traffic', { system: 'y1', all: false });
  assert.ok(openView.ships.some((s) => s.id === openFriend), 'own faction ship in open space is visible');
  assert.ok(!openView.ships.some((s) => s.id === openEnemy), 'distant foreign ship in open space must stay hidden under all:false');

  // Masked foreign fleet in player's own field hides internal fleet id and masks owner under all:false
  const maskedShip = x.ship({ hull: g.w.ships[g.w.me.ship].hull, own: 'mma', at: g.w.me.at, crew: 5, tags: ['can:fight'] });
  const mfId = `f${++g.w.sys.war.n}`;
  g.w.sys.war.fleets[mfId] = { id: mfId, f: 'mma', ships: [maskedShip], at: g.w.me.at, spot: [0, 0], route: [], until: g.w.day + 5, task: 'patrol', mask: 'less', goal: g.w.me.at, prey: null, ready: 0, met: false, seen: [], fresh: false, next: null, fought: 0 };
  const maskView = g.ask('war', 'traffic', { system: 'y1', all: false });
  const ms = maskView.ships.find((s) => s.id === maskedShip);
  assert.ok(ms, 'foreign ship in player field is visible');
  assert.equal(ms.fleet, null, 'foreign internal fleet id must be hidden under all:false');
  assert.equal(ms.owner, 'less', 'masked foreign fleet must not leak real owner under all:false');

  // Hour parameter works for arbitrary hour 0..23
  const h12 = g.ask('war', 'traffic', { system: 'y1', hour: 12, all: true });
  assert.equal(h12.hour, 12);

  // Speed: 50 calls of traffic stay well under 4 ms each
  let maxMs = 0, sumMs = 0;
  for (let i = 0; i < 50; i++) {
    const t0 = performance.now();
    g.ask('war', 'traffic', { system: 'y1', all: i % 2 === 0 });
    const dt = performance.now() - t0;
    sumMs += dt;
    if (dt > maxMs) maxMs = dt;
  }
  const avgMs = sumMs / 50;
  console.log(`# traffic avg ${avgMs.toFixed(2)} ms, max ${maxMs.toFixed(2)} ms`);
  assert.ok(avgMs < 4, `traffic avg ${avgMs.toFixed(2)} ms >= 4 ms`);
});

test('worker bridge (game-serve.js) steps a full year under 30 ms/day avg and 120 ms max, and serves traffic under 4 ms', () => {
  serve('new', { seed: 2 });
  // Warm up 5 days for JIT
  for (let i = 0; i < 5; i++) {
    const st = serve('day', { view: false });
    if (st.fight) serve('auto');
  }
  const dayTimes = [];
  let maxTraffic = 0;
  for (let d = 0; d < 365; d++) {
    const t0 = performance.now();
    const st = serve('day', { view: false });
    const dt = performance.now() - t0;
    dayTimes.push(dt);
    if (st.fight) serve('auto');
    if (d % 15 === 0) {
      const a = performance.now();
      const tr = serve('traffic', { system: 'y1', all: false });
      const tdt = performance.now() - a;
      if (tdt > maxTraffic) maxTraffic = tdt;
      assert.equal(tr.system, 'y1');
    }
  }
  const avg = dayTimes.reduce((a, b) => a + b, 0) / dayTimes.length;
  const sorted = [...dayTimes].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * .95)];
  const max = sorted[sorted.length - 1];
  console.log(`# worker 1y: avg ${avg.toFixed(2)} ms/day, p95 ${p95.toFixed(2)} ms, max ${max.toFixed(2)} ms, max traffic ${maxTraffic.toFixed(2)} ms`);
  assert.ok(avg < 30, `worker avg ${avg.toFixed(2)} ms >= 30 ms`);
  assert.ok(max < 120, `worker max ${max.toFixed(2)} ms >= 120 ms`);
  assert.ok(maxTraffic < 4, `worker max traffic ${maxTraffic.toFixed(2)} ms >= 4 ms`);
});
