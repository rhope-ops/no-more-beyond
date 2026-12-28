// Tests for bg-theater.js (Tier-3 procgen dynamic background battle theater).
// Run: node --expose-gc --test previews/westerlund/bg-theater.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FACTION_STYLES,
  THEATER_SCALES,
  STREAK_KIND,
  DEFAULTS,
  createBackgroundTheater,
  extractMacroSignal,
  stepBackgroundTheater,
  drainReinforcements,
  absorbRetreat,
  exportTheaterSnapshot,
  saveBackgroundTheater,
  loadBackgroundTheater,
} from './bg-theater.js';
import { createScaleBattle, addShip, stepScaleBattle } from './scale-battle.js';

test('bg-theater: procgen shell geometry, zero intrusion inside innerRadius, and faction combat signatures', () => {
  const thGfd = createBackgroundTheater({
    seed: 101, scale: 'fleet', team0Faction: 'gfd', team1Faction: 'xft',
    innerRadius: 20000, outerRadius: 160000, anchorPos: [500, -200, 100],
  });
  assert.equal(thGfd.sectors.length, THEATER_SCALES.fleet);
  assert.ok(FACTION_STYLES.gfd.lanceShare > 0.5);
  assert.ok(FACTION_STYLES.xft.foldShare > 0.5);
  assert.ok(FACTION_STYLES.cng.agility > FACTION_STYLES.exu.agility);

  for (const sec of thGfd.sectors) {
    const d = Math.hypot(sec.p[0] - 500, sec.p[1] + 200, sec.p[2] - 100);
    assert.ok(d >= 20000 + 1000, `sector ${sec.id} intruded inside innerRadius (${d})`);
    assert.ok(d <= 160000, `sector ${sec.id} exceeded outerRadius (${d})`);
    assert.ok(sec.p.every(Number.isFinite) && sec.v.every(Number.isFinite));
  }

  for (let i = 0; i < 200; i++) stepBackgroundTheater(thGfd, 0.2);
  const snap = exportTheaterSnapshot(thGfd);
  assert.ok(snap.summary.stats.lancesFired > 0, 'GFD must fire distant lances');
  assert.ok(snap.summary.stats.foldsFired > 0, 'XFT must emit distant fold streaks');
  assert.ok(snap.streaks.alive instanceof Uint8Array);
  assert.ok(snap.flashes.temp instanceof Float32Array);
  assert.ok(snap.hulks.heat instanceof Float32Array);
});

test('bg-theater: 600-step dynamic battle arc drives kills, drifting hulks, reactor blooms, and sector clearances', () => {
  const th = createBackgroundTheater({ seed: 202, scale: 'siege', team0Faction: 'cng', team1Faction: 'exu' });
  const statesSeen = new Set(th.sectors.map((s) => s.state));
  for (let i = 0; i < 600; i++) {
    stepBackgroundTheater(th, 0.25);
    if (i % 50 === 0) for (const s of th.sectors) statesSeen.add(s.state);
  }
  const snap = exportTheaterSnapshot(th);
  assert.ok(statesSeen.has('engaged'), 'sectors must engage');
  assert.ok(snap.summary.stats.streaksSpawned > 100);
  assert.ok(snap.summary.stats.flashesSpawned > 50);
  assert.ok(snap.summary.stats.kills > 0, 'battles must produce kills');
  assert.ok(snap.summary.stats.hulksSpawned > 0, 'kills must leave drifting hulks');
  assert.ok(snap.summary.stats.reactorBlooms > 0, 'capital kills must emit reactor blooms');
  assert.ok(snap.summary.activeCraft <= th.maxCraft);
  assert.ok(snap.summary.activeStreaks <= th.maxStreaks);
  assert.ok(snap.summary.activeFlashes <= th.maxFlashes);
  assert.ok(snap.summary.activeHulks <= th.maxHulks);
});

test('bg-theater: extractMacroSignal couples scale-battle tide and flagship death morale shock deterministically', () => {
  const sim = createScaleBattle({ seed: 303, maxShips: 32 });
  const f0 = addShip(sim, { team: 0, cls: 'flagship', isFlagship: true, p: [0, 0, 0] });
  addShip(sim, { team: 0, cls: 'cruiser', p: [300, 0, 0] });
  addShip(sim, { team: 1, cls: 'flagship', isFlagship: true, p: [1200, 0, 0] });
  addShip(sim, { team: 1, cls: 'cruiser', p: [1400, 0, 0] });
  addShip(sim, { team: 1, cls: 'destroyer', p: [1500, 100, 0] });
  addShip(sim, { team: 1, cls: 'corvette', p: [1500, -100, 0] });

  const th = createBackgroundTheater({ seed: 304, scale: 'skirmish', team0Faction: 'exu', team1Faction: 'mma' });
  const sig0 = extractMacroSignal(sim);
  assert.deepEqual(sig0.flagshipAlive, [true, true]);
  for (let i = 0; i < 20; i++) {
    stepScaleBattle(sim, 0.1);
    stepBackgroundTheater(th, 0.1, extractMacroSignal(sim));
  }
  assert.ok(th.tide < 0, `expected negative tide when team 1 outnumbers team 0 (got ${th.tide})`);

  const moraleBefore = th.sectors.map((s) => s.morale[0]);
  sim.alive[f0] = 0;
  sim.teamAlive[0] = Math.max(0, sim.teamAlive[0] - 1);
  stepBackgroundTheater(th, 0.1, extractMacroSignal(sim));
  assert.equal(th.stats.flagshipShocks, 1);
  for (let i = 0; i < th.sectors.length; i++) {
    if (th.sectors[i].state !== 'wreck-field') {
      assert.ok(th.sectors[i].morale[0] < moraleBefore[i], 'flagship death must drop team 0 background morale');
    }
  }
  // No repeated shock on subsequent ticks.
  stepBackgroundTheater(th, 0.1, extractMacroSignal(sim));
  assert.equal(th.stats.flagshipShocks, 1);
});

test('bg-theater: drainReinforcements spawns inward-facing wings on innerRadius and absorbRetreat validates input', () => {
  const th = createBackgroundTheater({
    seed: 404, scale: 'skirmish', team0Faction: 'nmb', team1Faction: 'exu',
    innerRadius: 18000, outerRadius: 120000, anchorPos: [0, 0, 0],
  });
  // Push sector 0 cleanly to cleared0.
  const sec0 = th.sectors[0];
  sec0.state = 'engaged';
  sec0.strength = [10, 0];
  sec0.capitals = [1, 0];
  stepBackgroundTheater(th, 0.1);
  assert.equal(sec0.state, 'cleared0');

  const wings = drainReinforcements(th);
  assert.equal(wings.length, 1);
  assert.equal(drainReinforcements(th).length, 0);
  const w = wings[0];
  assert.equal(w.team, 0);
  assert.equal(w.faction, 'nmb');
  const spawnDist = Math.hypot(...w.spawnPos);
  assert.ok(Math.abs(spawnDist - 18000) < 1e-2, `spawnPos must lie on innerRadius (${spawnDist})`);
  // Heading points inward toward anchorPos.
  const dot = w.spawnPos[0] * w.heading[0] + w.spawnPos[1] * w.heading[1] + w.spawnPos[2] * w.heading[2];
  assert.ok(dot < 0, 'reinforcement heading must point inward');
  assert.ok(w.ships.length >= 1 && w.etaSec >= 8);

  // absorbRetreat accepts valid fleeing ship and rejects bad inputs.
  assert.equal(absorbRetreat(th, null).ok, false);
  assert.equal(absorbRetreat(th, { team: 2, cls: 'cruiser', hullFrac: 0.5, p: [20000, 0, 0], v: [100, 0, 0] }).ok, false);
  assert.equal(absorbRetreat(th, { team: 0, cls: 'cruiser', hullFrac: 0, p: [20000, 0, 0], v: [100, 0, 0] }).ok, false);
  assert.equal(absorbRetreat(th, { team: 0, cls: 'cruiser', hullFrac: 0.4, p: [NaN, 0, 0], v: [0, 0, 0] }).ok, false);

  const absRes = absorbRetreat(th, { team: 0, cls: 'cruiser', hullFrac: 0.42, p: [26000, 0, 0], v: [120, 0, 0] });
  assert.equal(absRes.ok, true);
  assert.equal(th.stats.retreatsAbsorbed, 1);
});

test('bg-theater: exact seed determinism, save/load parity, and corrupt payload rejection', () => {
  const a = createBackgroundTheater({ seed: 505, scale: 'fleet', team0Faction: 'gfd', team1Faction: 'asi' });
  const b = createBackgroundTheater({ seed: 505, scale: 'fleet', team0Faction: 'gfd', team1Faction: 'asi' });
  for (let i = 0; i < 60; i++) {
    stepBackgroundTheater(a, 0.15);
    stepBackgroundTheater(b, 0.15);
  }
  assert.equal(saveBackgroundTheater(a), saveBackgroundTheater(b));

  const saved = saveBackgroundTheater(a);
  const loaded = loadBackgroundTheater(saved);
  for (let i = 0; i < 60; i++) {
    stepBackgroundTheater(a, 0.15);
    stepBackgroundTheater(loaded, 0.15);
  }
  assert.equal(saveBackgroundTheater(a), saveBackgroundTheater(loaded));

  // Corrupt payload checks.
  assert.throws(() => loadBackgroundTheater('not-json'));
  const badVer = JSON.parse(saved); badVer.v = 2;
  assert.throws(() => loadBackgroundTheater(badVer));
  const badTide = JSON.parse(saved); badTide.tide = 1.5;
  assert.throws(() => loadBackgroundTheater(badTide));
  const badSec = JSON.parse(saved); badSec.sectors[0].state = 'invalid';
  assert.throws(() => loadBackgroundTheater(badSec));
  const badCfg = JSON.parse(saved); badCfg.cfg.outerRadius = badCfg.cfg.innerRadius;
  assert.throws(() => loadBackgroundTheater(badCfg));
  const badCfgMax = JSON.parse(saved); badCfgMax.cfg.maxCraft = badCfgMax.maxCraft + 1;
  assert.throws(() => loadBackgroundTheater(badCfgMax));
  const badStats = JSON.parse(saved); badStats.stats.kills = -1;
  assert.throws(() => loadBackgroundTheater(badStats));
  const badArr = JSON.parse(saved); badArr.arrays.cX = 'AAAA';
  assert.throws(() => loadBackgroundTheater(badArr));
  const badReinf = JSON.parse(saved);
  badReinf.reinforcements = [{ team: 0, faction: 'gfd', sourceSectorId: badReinf.sectors.length, spawnPos: [18000, 0, 0], heading: [-1, 0, 0], etaSec: 10, ships: [{ cls: 'corvette', hullFrac: 0.8 }] }];
  assert.throws(() => loadBackgroundTheater(badReinf));
  assert.equal(DEFAULTS.innerRadius, 18000);
});

test('bg-theater: 48-sector armada 1,800-step CPU benchmark and heap stability (no FPS claim)', () => {
  const th = createBackgroundTheater({ seed: 2026, scale: 'armada', team0Faction: 'gfd', team1Faction: 'xft' });
  for (let i = 0; i < 20; i++) stepBackgroundTheater(th, 0.1);
  if (globalThis.gc) globalThis.gc();
  const memStart = process.memoryUsage().heapUsed;
  const times = [];
  const STEPS = 1800;
  for (let i = 0; i < STEPS; i++) {
    const t0 = performance.now();
    stepBackgroundTheater(th, 0.1);
    times.push(performance.now() - t0);
  }
  if (globalThis.gc) globalThis.gc();
  const memEnd = process.memoryUsage().heapUsed;
  times.sort((a, b) => a - b);
  const med = times[Math.floor(times.length * 0.5)];
  const p99 = times[Math.floor(times.length * 0.99)];
  const worst = times[times.length - 1];
  const heapDeltaMB = (memEnd - memStart) / (1048576);
  console.log(`# bg-theater armada (48 sectors) x ${STEPS} steps: med=${med.toFixed(3)}ms p99=${p99.toFixed(3)}ms worst=${worst.toFixed(3)}ms heapDelta=${heapDeltaMB.toFixed(2)}MB stats=${JSON.stringify(th.stats)}`);
  assert.ok(med < 3.0, `median step too slow: ${med.toFixed(3)}ms`);
  assert.ok(heapDeltaMB < 10.0, `unexpected heap growth: ${heapDeltaMB.toFixed(2)}MB`);
  assert.ok(STREAK_KIND.fold === 5);
});
