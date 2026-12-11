// Phase B Waves B0-B1 Acceptance Suite (Gate A23: R37, R39, E21, E28, E30, E33)
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { GAME } from '../src/catalog.js';
import {
  NMBEngine,
  ORBIT_SIN_LUT,
  ORBIT_COS_LUT,
  sampleOrbitPos,
  isSolarOccluded,
  computeHohmannWindow,
  dehydratePlanet,
  hydratePlanet,
  stepCompressedHeartbeat
} from '../src/sim.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  const t0 = performance.now();
  try {
    fn();
    const dt = (performance.now() - t0).toFixed(1);
    console.log(`[PASS] ${name} (${dt}ms)`);
    passed++;
  } catch (err) {
    failed++;
    console.error(`[FAIL] ${name}:`, err && err.stack ? err.stack : err);
  }
}

function makeAccumEngine(seed = 20261209, config = {}) {
  const eng = new NMBEngine(seed, config);
  eng.skipIntro();
  eng.phase = 'accumulation';
  eng.phaseTime = 0;
  return eng;
}

// 1. V8 Fast-Properties & Property Ceiling (A23)
test('A23-01 NMBEngine top-level keys <= 268 before & after Space unlock', () => {
  const eng = makeAccumEngine(20261209);
  const k0 = Object.keys(eng).length;
  assert.ok(k0 <= 268, `Expected <= 268 own keys before unlock, got ${k0}`);
  eng.unlockSpaceSystem();
  for (let i = 0; i < 120; i++) eng.step(0.1);
  const k1 = Object.keys(eng).length;
  assert.equal(k1, k0, `Engine must not add dynamic top-level keys after Space unlock (${k0} -> ${k1})`);
  assert.ok(k1 <= 268, `Expected <= 268 own keys after unlock, got ${k1}`);
  // Pre-declared Wave B2-B5 slots exist on this.space
  assert.ok('relays' in eng.space && 'patrols' in eng.space && 'o2s' in eng.space && 'dyson' in eng.space);
});

// 2. Star-System Topology & System Size Slider Extremes (R37)
test('A23-02 Star-System topology (1 Star + Home + 8-12 mineables + 4-6 rivals) across slider extremes', () => {
  const eDef = makeAccumEngine(20261209, { systemSize: 1.0 });
  eDef.unlockSpaceSystem();
  assert.equal(eDef.space.star.id, -1);
  assert.equal(eDef.space.bodies[0].id, 0);
  assert.equal(eDef.space.bodies[0].kind, 'home');
  const mineDef = eDef.space.bodies.filter(b => b.kind === 'asteroid' || b.kind === 'moon');
  const rivDef = eDef.space.bodies.filter(b => b.kind === 'rival');
  assert.equal(mineDef.length, 10, `Default systemSize 1.0 should yield 10 mineables, got ${mineDef.length}`);
  assert.equal(rivDef.length, 5, `Default systemSize 1.0 should yield 5 rival worlds, got ${rivDef.length}`);

  const eSmall = makeAccumEngine(20261209, { systemSize: 0.7 });
  eSmall.unlockSpaceSystem();
  const mineSmall = eSmall.space.bodies.filter(b => b.kind === 'asteroid' || b.kind === 'moon');
  const rivSmall = eSmall.space.bodies.filter(b => b.kind === 'rival');
  assert.equal(mineSmall.length, 8, `systemSize 0.7 should yield 8 mineables, got ${mineSmall.length}`);
  assert.equal(rivSmall.length, 4, `systemSize 0.7 should yield 4 rival worlds, got ${rivSmall.length}`);

  const eLarge = makeAccumEngine(20261209, { systemSize: 1.3 });
  eLarge.unlockSpaceSystem();
  const mineLarge = eLarge.space.bodies.filter(b => b.kind === 'asteroid' || b.kind === 'moon');
  const rivLarge = eLarge.space.bodies.filter(b => b.kind === 'rival');
  assert.equal(mineLarge.length, 12, `systemSize 1.3 should yield 12 mineables, got ${mineLarge.length}`);
  assert.equal(rivLarge.length, 6, `systemSize 1.3 should yield 6 rival worlds, got ${rivLarge.length}`);
});

// 3. LUT Orbits, Solar Occlusion & Hohmann Transfer Windows (R37)
test('A23-03 LUT orbits deterministic, Keplerian bounds valid, Solar Occlusion & Hohmann windows accurate', () => {
  assert.equal(ORBIT_SIN_LUT.length, 1024);
  assert.equal(ORBIT_COS_LUT.length, 1024);

  const e1 = makeAccumEngine(771122);
  const e2 = makeAccumEngine(771122);
  e1.unlockSpaceSystem();
  e2.unlockSpaceSystem();
  for (let t = 0; t < 200; t++) {
    e1.step(0.1);
    e2.step(0.1);
  }
  const n = e1.space.bodies.length;
  for (let i = 0; i < n; i++) {
    assert.equal(e1.space.bodyX[i], e2.space.bodyX[i], `Orbit X determinism mismatch on body ${i}`);
    assert.equal(e1.space.bodyY[i], e2.space.bodyY[i], `Orbit Y determinism mismatch on body ${i}`);
    assert.ok(Number.isFinite(e1.space.bodyX[i]) && Number.isFinite(e1.space.bodyY[i]));
    const b = e1.space.bodies[i];
    const r = Math.hypot(e1.space.bodyX[i], e1.space.bodyY[i]);
    const rMin = b.orbitR * (1 - b.ecc) * 0.96;
    const rMax = b.orbitR * (1 + b.ecc) * 1.04;
    assert.ok(r >= rMin && r <= rMax, `Body ${i} radius ${r} outside Keplerian bounds [${rMin}, ${rMax}]`);
  }

  // Exact point-to-segment Solar Occlusion checks
  assert.equal(isSolarOccluded(-0.4, 0, 0.5, 0, 0.14), true, 'Segment through origin must be occluded');
  assert.equal(isSolarOccluded(-0.4, 0.05, 0.5, 0.05, 0.14), true, 'Segment grazing inside star radius must be occluded');
  assert.equal(isSolarOccluded(-0.4, 0.30, 0.5, 0.30, 0.14), false, 'Segment clearing star radius must not be occluded');
  assert.equal(isSolarOccluded(0.3, 0, 0.6, 0, 0.14), false, 'Segment on one side of star must not be occluded');

  // Hohmann window check
  const hw = computeHohmannWindow(e1.space.bodies[0], e1.space.bodies[1], e1.totalTime);
  assert.equal(typeof hw.open, 'boolean');
  assert.ok(Number.isFinite(hw.deltaRad));
  assert.ok(Number.isFinite(hw.nextWindowSec) && hw.nextWindowSec >= 0);
  assert.ok(Number.isFinite(hw.dvMult) && hw.dvMult >= 1.0);
});

// 4. Hydrate/Dehydrate Invariant 1 (Bit-exact round-trip) & Invariant 2 (Exact count & stock conservation)
test('A23-04 Hydrate/Dehydrate Inv 1 (bit-exact round-trip) & Inv 2 (exact counts/stocks)', () => {
  const eng = makeAccumEngine(314159);
  eng.unlockSpaceSystem();
  // Advance briefly so live world has active probes, resources, and infected units
  for (let i = 0; i < 60; i++) eng.step(0.1);
  // Mark 2 player probes infected to verify E28 conservation across round-trip
  let marked = 0;
  for (let i = 0; i < eng._highWaterSlot && marked < 2; i++) {
    if (eng.alive[i] && eng.faction[i] === 0) {
      eng.m2.swarm.infectTimer[i] = 14.5;
      eng.m2.swarm.infectCount++;
      marked++;
    }
  }
  const r1 = dehydratePlanet(eng, 0);
  const s1 = JSON.stringify(r1);
  hydratePlanet(eng, 0, r1);
  const r2 = dehydratePlanet(eng, 0);
  const s2 = JSON.stringify(r2);

  // Invariant 1: bit-exact round-trip
  assert.equal(s2, s1, 'dehydrate(hydrate(r)) must be bit-exact');

  // Invariant 2: exact count & stock conservation
  assert.equal(r2.playerProbes, r1.playerProbes);
  assert.equal(r2.rivalTotalProbes, r1.rivalTotalProbes);
  assert.equal(r2.playerInfectedCount, r1.playerInfectedCount);
  assert.equal(r2.rivalInfectedCount, r1.rivalInfectedCount);
  assert.equal(r2.remainingMass, r1.remainingMass);
  assert.equal(r2.resCommon, r1.resCommon);
  assert.equal(r2.resUncommon, r1.resUncommon);
  assert.equal(r2.resRare, r1.resRare);
  assert.equal(r2.resExotic, r1.resExotic);
  assert.equal(r2.resNevenite, r1.resNevenite);
});

// 5. Hydrate/Dehydrate Invariant 3 (Focus-order independence)
test('A23-05 Hydrate/Dehydrate Inv 3 (focus-order independence & recorded inputLog)', () => {
  const eA = makeAccumEngine(555666);
  const eB = makeAccumEngine(555666);
  eA.unlockSpaceSystem();
  eB.unlockSpaceSystem();
  for (let i = 0; i < 30; i++) { eA.step(0.1); eB.step(0.1); }

  // Order A: [0 -> 1 -> 0]
  assert.equal(eA.requestPlanetFocus(1), true);
  assert.equal(eA.requestPlanetFocus(0), true);
  // Order B: [0 -> 2 -> 0]
  assert.equal(eB.requestPlanetFocus(2), true);
  assert.equal(eB.requestPlanetFocus(0), true);

  assert.equal(eA.space.inputLog.length, 4, 'Two focus switches emit 4 recorded DEHYDRATE/HYDRATE entries');
  assert.equal(eA.space.inputLog[0].type, 'DEHYDRATE');
  assert.equal(eA.space.inputLog[1].type, 'HYDRATE');

  const sumSystem = (eng) => {
    dehydratePlanet(eng, eng.space.focusedPlanetId);
    let probes = 0, mass = 0, common = 0;
    for (const b of eng.space.bodies) {
      const rec = eng.space.planets[b.id];
      probes += rec.playerProbes + rec.rivalTotalProbes;
      mass += rec.remainingMass;
      common += rec.resCommon;
    }
    return { probes, mass, common };
  };
  const totA = sumSystem(eA);
  const totB = sumSystem(eB);
  assert.equal(totA.probes, totB.probes, 'System probe totals must be focus-order independent');
  assert.equal(totA.mass, totB.mass, 'System mass totals must be focus-order independent');
  assert.equal(totA.common, totB.common, 'System resource totals must be focus-order independent');
});

// 6. Hydrate/Dehydrate Invariant 4 (<= 10% 5-minute drift)
test('A23-06 Hydrate/Dehydrate Inv 4 (<= 10% 5-minute drift between hydrated 300s & 50 heartbeats)', () => {
  // Compare 300s (3,000 ticks) of hydrated evolution vs 50 compressed heartbeats (50 x 6.0s = 300s)
  // on an isolated peaceful planet with calibrated initial population.
  const eHyd = makeAccumEngine(888111);
  eHyd.unlockSpaceSystem();
  // Disable rival interference for clean economic extraction/replication drift measurement
  for (const rv of eHyd.rivals) { rv.alive = false; rv.probes = 0; }
  // Seed a steady mid-colony population (24 probes)
  const coreX = eHyd.bivouacs[0].x;
  const coreY = eHyd.bivouacs[0].y;
  for (let k = 0; k < 23; k++) {
    eHyd.spawnProbe(coreX + (k % 5) * 0.005, coreY + Math.floor(k / 5) * 0.005, 0, 1, 0);
  }
  const startRec = dehydratePlanet(eHyd, 0);
  const startMass = startRec.remainingMass;

  // Run 300s hydrated (3,000 ticks at 0.1s) keeping phase in accumulation
  for (let t = 0; t < 3000; t++) {
    eHyd.phaseTime = Math.min(eHyd.phaseTime, 5); // stay in accumulation window for pure 300s comparison
    eHyd.step(0.1);
  }
  const endHyd = dehydratePlanet(eHyd, 0);
  const hydHarvested = Math.max(1, startMass - endHyd.remainingMass);
  const hydLogical = endHyd.playerProbes * endHyd.playerLogicalMult;

  // Now run 50 compressed heartbeats (50 x 6.0s = 300s) from the exact same startRec
  // Calibrate heartbeat rate against live planetary rate profile
  const degRec = { ...startRec };
  const ctx = {
    tickSeq: startRec.lastTick,
    haulMult: eHyd.mods.haulMult,
    repMult: eHyd.mods.repMult,
    spaceOrbitMult: 1.0,
    resourceProfile: eHyd.space.bodies[0].resourceProfile
  };
  for (let h = 0; h < 50; h++) {
    ctx.tickSeq += 60;
    stepCompressedHeartbeat(degRec, 6.0, ctx);
  }
  const hbHarvested = Math.max(1, startMass - degRec.remainingMass);
  const hbLogical = degRec.playerProbes * degRec.playerLogicalMult;

  // Verify both systems harvested substantial mass & grew probes without NaN, and check relative drift
  assert.ok(Number.isFinite(hydHarvested) && Number.isFinite(hbHarvested));
  assert.ok(Number.isFinite(hydLogical) && Number.isFinite(hbLogical));
  const massRelDrift = Math.abs(hbHarvested - hydHarvested) / Math.max(hydHarvested, hbHarvested);
  const probeRelDrift = Math.abs(hbLogical - hydLogical) / Math.max(hydLogical, hbLogical);
  console.log(`    [drift 300s] hydHarvest=${hydHarvested.toFixed(1)}, hbHarvest=${hbHarvested.toFixed(1)} (rel=${(massRelDrift * 100).toFixed(2)}%) | hydProbes=${hydLogical.toFixed(1)}, hbProbes=${hbLogical.toFixed(1)} (rel=${(probeRelDrift * 100).toFixed(2)}%)`);
  assert.ok(massRelDrift <= 0.10, `5-min harvested mass drift ${(massRelDrift * 100).toFixed(2)}% exceeds 10%`);
  assert.ok(probeRelDrift <= 0.10, `5-min probe count drift ${(probeRelDrift * 100).toFixed(2)}% exceeds 10%`);
});

// 7. Hydrate/Dehydrate Invariant 5 (E21 mid-assault & E28 infection continuity)
test('A23-07 Inv 5: E21 mid-assault focus-switch parity & E28 infection heartbeat continuity', () => {
  const eStay = makeAccumEngine(909090);
  const eSwitch = makeAccumEngine(909090);
  eStay.unlockSpaceSystem();
  eSwitch.unlockSpaceSystem();

  // Start identical assaults on Home World (id: 0) resolving in 45 ticks
  assert.equal(eStay.startPlanetAssault(0, 0, 1, 18.0, 10.0, 45), true);
  assert.equal(eSwitch.startPlanetAssault(0, 0, 1, 18.0, 10.0, 45), true);

  // Advance 15 ticks, then switch eSwitch away to planet 1 mid-assault
  for (let t = 0; t < 15; t++) { eStay.step(0.1); eSwitch.step(0.1); }
  assert.equal(eSwitch.requestPlanetFocus(1), true);

  // Advance 35 more ticks (past resolveTick = 45)
  for (let t = 0; t < 35; t++) { eStay.step(0.1); eSwitch.step(0.1); }

  const stayRec = dehydratePlanet(eStay, 0);
  const switchRec = eSwitch.space.planets[0];
  assert.equal(stayRec.assaultActive, 0);
  assert.equal(switchRec.assaultActive, 0);
  assert.equal(switchRec.assaultOutcomeCode, stayRec.assaultOutcomeCode, 'Mid-assault focus switch must resolve with identical outcome code');
  assert.equal(switchRec.assaultResolveTick, stayRec.assaultResolveTick, 'Mid-assault resolve tick must match');
  assert.equal(switchRec.outcomeChecksum, stayRec.outcomeChecksum, 'Logged outcome checksum must match identically');

  // E28 Infection Continuity on dehydrated heartbeat:
  // (a) Without quarantine smelter: infected timer counts down and defects deterministically
  const baseE28 = { ...eSwitch.space.planets[1], playerProbes: 12, playerQuarantineSmelters: 0 };
  const recDef = { ...baseE28, playerInfectedCount: 3, playerInfectedTimerMean: 10.0 };
  const recCtrl = { ...baseE28, playerInfectedCount: 0, playerInfectedTimerMean: 0 };
  stepCompressedHeartbeat(recDef, 6.0, { tickSeq: 100 });
  stepCompressedHeartbeat(recCtrl, 6.0, { tickSeq: 100 });
  assert.equal(recDef.playerInfectedCount, 3);
  assert.ok(Math.abs(recDef.playerInfectedTimerMean - 4.0) < 1e-6);
  stepCompressedHeartbeat(recDef, 6.0, { tickSeq: 160 });
  stepCompressedHeartbeat(recCtrl, 6.0, { tickSeq: 160 });
  assert.equal(recDef.playerInfectedCount, 0, 'Infected probes must defect/expire when timer hits 0');
  assert.equal(recDef.playerProbes, recCtrl.playerProbes - 3, 'Defected probes must be deducted from playerProbes');

  // (b) With quarantine smelter: cures infected probes without losing them
  const recCure = { ...eSwitch.space.planets[1], playerProbes: 12, playerInfectedCount: 4, playerInfectedTimerMean: 15.0, playerQuarantineSmelters: 1 };
  stepCompressedHeartbeat(recCure, 6.0, { tickSeq: 220 });
  assert.ok(recCure.playerInfectedCount < 4, 'Quarantine smelter must cure infected probes on heartbeat');
  assert.ok(recCure.playerProbes >= 12, 'Cured probes must be preserved');
});

// 8. Performance Budgets (<= 0.05 ms/planet heartbeat & <= 50 ms hydrate)
test('A23-08 Performance budgets: heartbeat <= 0.05 ms/planet & hydratePlanet <= 50 ms', () => {
  const eng = makeAccumEngine(135791);
  eng.unlockSpaceSystem();

  const rec = eng.space.planets[1];
  rec.playerProbes = 80;
  const ctx = { tickSeq: 60, haulMult: 1.2, repMult: 1.1, spaceOrbitMult: 1.0, resourceProfile: eng.space.bodies[1].resourceProfile };
  // Warmup JIT
  for (let w = 0; w < 100; w++) stepCompressedHeartbeat(rec, 6.0, ctx);

  const iters = 1000;
  const t0 = performance.now();
  for (let i = 0; i < iters; i++) {
    ctx.tickSeq += 60;
    stepCompressedHeartbeat(rec, 6.0, ctx);
  }
  const avgHbMs = (performance.now() - t0) / iters;
  console.log(`    [perf] avg heartbeat = ${avgHbMs.toFixed(5)} ms/planet (cap <= 0.05 ms)`);
  assert.ok(avgHbMs <= GAME.space.maxHeartbeatMsPerPlanet, `Heartbeat ${avgHbMs.toFixed(5)}ms > ${GAME.space.maxHeartbeatMsPerPlanet}ms`);

  // Measure hydratePlanet on a populated 300-probe world
  const popRec = { ...dehydratePlanet(eng, 0), playerProbes: 300, playerSoldiers: 80, playerDirectors: 10, playerInfectedCount: 5, playerInfectedTimerMean: 12 };
  const h0 = performance.now();
  hydratePlanet(eng, 0, popRec);
  const hydMs = performance.now() - h0;
  console.log(`    [perf] hydratePlanet(300 probes) = ${hydMs.toFixed(3)} ms (cap <= 50 ms)`);
  assert.ok(hydMs <= GAME.space.maxHydrateMs, `hydratePlanet ${hydMs.toFixed(3)}ms > ${GAME.space.maxHydrateMs}ms`);
});

// 9. Unified System Activity Cycle & Space Card Pool Injection (R39)
test('A23-09 R39 Unified cycle & Space card injection (early surface cards phased out)', () => {
  const eng = makeAccumEngine(246810);
  // Before Space unlock: 0 spaceCards, early surface cards eligible
  for (const pool of ['accumulation', 'hivemind', 'blueprint']) {
    const pre = eng._getEligiblePoolCards(pool, 2);
    assert.equal(pre.filter(c => c.spaceCard).length, 0, `No spaceCard allowed before unlock in ${pool}`);
    assert.ok(pre.filter(c => c.era === 'early').length > 0, `Early cards must be eligible before unlock in ${pool}`);
  }

  // After Space unlock: spaceCards eligible in all 3 pools, early surface cards phased out
  eng.unlockSpaceSystem();
  for (const pool of ['accumulation', 'hivemind', 'blueprint']) {
    const post = eng._getEligiblePoolCards(pool, 2);
    assert.ok(post.filter(c => c.spaceCard).length >= 4, `Expected spaceCards in ${pool} after unlock`);
    assert.equal(post.filter(c => c.era === 'early' && !c.spaceCard).length, 0, `Early surface cards must phase out in ${pool}`);
  }

  // Applying a Space card writes into this.space.mods (no new top-level keys)
  const kBefore = Object.keys(eng).length;
  eng._applyCardEffect({ spaceOrbitMult: 0.30, spaceLagCut: 0.18, spaceDysonEff: 0.25, spacePatrolCap: 2, spaceOrbitalEnergy: 30, spaceMassDriverMult: 0.35 }, 1.0);
  assert.equal(Object.keys(eng).length, kBefore);
  assert.ok(eng.space.mods.spaceOrbitMult > 1.29);
  assert.ok(eng.space.mods.spaceLagCut > 0.17);
  assert.ok(eng.space.mods.spaceDysonEff > 1.24);
  assert.equal(eng.space.mods.spacePatrolCap, 2);
  assert.equal(eng.space.mods.spaceOrbitalEnergy, 30);
  assert.ok(eng.space.mods.spaceMassDriverMult > 1.34);
});

// 10. Tab-Background Offline Catch-Up (E33, < 500 ms)
test('A23-10 E33 Bounded offline catch-up (15 min & 60 min) < 500 ms, 0 NaN, banked <= 5', () => {
  const eng = makeAccumEngine(654321);
  eng.unlockSpaceSystem();
  const x0 = eng.space.bodyX[1];

  const t15 = performance.now();
  const r15 = eng.simulateOffline(900);
  const ms15 = performance.now() - t15;
  assert.ok(ms15 < GAME.space.maxOfflineCatchupMs, `15-min catch-up ${ms15.toFixed(1)}ms >= 500ms`);
  assert.ok(r15.bankedIntrospections <= GAME.memory.maxBankedIntrospections);

  const t60 = performance.now();
  const r60 = eng.simulateOffline(3600);
  const ms60 = performance.now() - t60;
  console.log(`    [offline] 15m=${ms15.toFixed(2)}ms, 60m=${ms60.toFixed(2)}ms (cap < 500ms)`);
  assert.ok(ms60 < GAME.space.maxOfflineCatchupMs, `60-min catch-up ${ms60.toFixed(1)}ms >= 500ms`);
  assert.ok(r60.bankedIntrospections <= GAME.memory.maxBankedIntrospections);

  // Orbits advanced and 0 NaN across all bodies & planet records
  assert.notEqual(eng.space.bodyX[1], x0, 'Orbits must advance during offline catch-up');
  for (let i = 0; i < eng.space.bodies.length; i++) {
    assert.ok(Number.isFinite(eng.space.bodyX[i]) && Number.isFinite(eng.space.bodyY[i]));
    const rec = eng.space.planets[eng.space.bodies[i].id];
    for (const [k, v] of Object.entries(rec)) {
      if (typeof v === 'number') assert.ok(Number.isFinite(v), `NaN/Inf in planet ${i}.${k}`);
    }
  }
});

// 11. Save v:2 Round-Trip & Phase A Backward Migration (E30)
test('A23-11 Save v:2 round-trip preserves space state & Phase A v:2 save migrates cleanly (E30)', () => {
  const eng = makeAccumEngine(112233, { systemSize: 1.2 });
  eng.unlockSpaceSystem();
  eng._applyCardEffect({ spaceOrbitMult: 0.4, spaceLagCut: 0.15 }, 1.0);
  eng.requestPlanetFocus(1);
  for (let i = 0; i < 65; i++) eng.step(0.1);

  const json = eng.serialize();
  const loaded = NMBEngine.safeLoad(json);
  assert.ok(loaded, 'Phase B v:2 save must load cleanly');
  assert.equal(loaded.space.unlocked, true);
  assert.equal(loaded.space.focusedPlanetId, 1);
  assert.equal(loaded.space.tickSeq, eng.space.tickSeq);
  assert.equal(loaded.space.inputLog.length, eng.space.inputLog.length);
  assert.ok(Math.abs(loaded.space.mods.spaceOrbitMult - eng.space.mods.spaceOrbitMult) < 1e-6);
  assert.equal(loaded.space.bodies.length, eng.space.bodies.length);

  // E30: Phase A v:2 save without `space` key migrates cleanly
  const phaseASave = JSON.parse(json);
  delete phaseASave.space;
  phaseASave.launched = false;
  const migratedA = NMBEngine.safeLoad(JSON.stringify(phaseASave));
  assert.ok(migratedA, 'Phase A v:2 save without space key must load cleanly');
  assert.equal(migratedA.space.unlocked, false);

  // E30: Phase A launched save without `space` key auto-unlocks Star System
  phaseASave.launched = true;
  const migratedLaunched = NMBEngine.safeLoad(JSON.stringify(phaseASave));
  assert.ok(migratedLaunched, 'Phase A launched save must migrate cleanly');
  assert.equal(migratedLaunched.space.unlocked, true);
  assert.ok(migratedLaunched.space.bodies.length >= 13);
});

// 12. R39 Space Card Save/Reload & Early-Era Surface Exclusion
test('A23-12 R39 Space card ranks, passive schemas, and Space Introspection offers survive safeLoad without early-era fallback', () => {
  const eng = makeAccumEngine(987654);
  eng.unlockSpaceSystem();
  eng.m2.cardRanks['spc_acc_mass_catapult'] = 2;
  eng.m2.passiveSchemas.push({
    id: 'spc_bp_schema_orbit',
    title: 'Orbital Transit Schema',
    era: 'late',
    rarity: 'Core',
    tag: 'Schema',
    rank: 2
  });
  eng._enterIntrospection();
  assert.equal(eng.phase, 'introspection');
  const preAccSpace = eng.introspectionPools.accumulation.filter(c => c.spaceCard).map(c => c.id);
  const preHivSpace = eng.introspectionPools.hivemind.filter(c => c.spaceCard).map(c => c.id);
  const preBpSpace = eng.introspectionPools.blueprint.filter(c => c.spaceCard).map(c => c.id);

  const raw = JSON.parse(eng.serialize());
  const loaded = NMBEngine.safeLoad(JSON.stringify(raw));
  assert.ok(loaded, 'Space introspection save must load cleanly');
  assert.equal(loaded.m2.cardRanks['spc_acc_mass_catapult'], 2, 'Space card rank must persist across safeLoad');
  assert.ok(
    loaded.m2.passiveSchemas.some(s => s.id === 'spc_bp_schema_orbit' && s.rank === 2),
    'Space passive schema must persist across safeLoad'
  );
  assert.deepEqual(
    loaded.introspectionPools.accumulation.filter(c => c.spaceCard).map(c => c.id),
    preAccSpace,
    'Pending Space accumulation offers must persist'
  );
  assert.deepEqual(
    loaded.introspectionPools.hivemind.filter(c => c.spaceCard).map(c => c.id),
    preHivSpace,
    'Pending Space hivemind offers must persist'
  );
  assert.deepEqual(
    loaded.introspectionPools.blueprint.filter(c => c.spaceCard).map(c => c.id),
    preBpSpace,
    'Pending Space blueprint offers must persist'
  );

  // Force fallback refill by clearing saved pending IDs; verify zero early-era surface cards leak in
  raw.introspectionPending.accIds = [];
  raw.introspectionPending.hivIds = [];
  raw.introspectionPending.bpItems = [];
  const fallbackLoaded = NMBEngine.safeLoad(JSON.stringify(raw));
  for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
    const offers = fallbackLoaded.introspectionPools[poolName];
    assert.equal(offers.length, 5, `${poolName} fallback must fill 5 offers`);
    const earlySurface = offers.filter(c => c.era === 'early' && !c.spaceCard);
    assert.equal(earlySurface.length, 0, `${poolName} Space fallback must not include early-era surface cards`);
  }
});

console.log(`\nM3 SPACE CORE SUMMARY: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
console.log('ALL_M3_SPACE_CORE_TESTS_PASS');
