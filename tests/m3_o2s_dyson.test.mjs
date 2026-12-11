// Phase B Waves B4-B5 Acceptance Suite — Gates A24 & A27
// Covers: R38, R42-R43, E14, E20, E31, E32, A24, A27

import assert from 'node:assert/strict';
import {
  NMBEngine,
  CAT_SOLDIER,
  OUT_NORMAL,
  OUT_REVELATION,
  OUT_ABERRATION,
  formatDysonMetric
} from '../src/sim/index.js';
import { GAME } from '../src/catalog.js';

function createUnlockedEngine(seed = 20261211, snapshot = null, config = {}) {
  const eng = new NMBEngine(seed, config);
  eng.phase = 'accumulation';
  eng.directiveLocked = true;
  if (snapshot) eng.spaceTransition = snapshot;
  eng.unlockSpaceSystem(snapshot);
  return eng;
}

function stepSeconds(eng, sec, dt = 0.1) {
  const n = Math.round(sec / dt);
  for (let i = 0; i < n; i++) {
    eng.phase = 'accumulation';
    eng.phaseTime = 0;
    eng.step(dt);
  }
}

function findReachableRivalBody(eng) {
  eng.recomputeRelayGraph();
  const bodies = eng.space.bodies;
  for (let i = 0; i < bodies.length; i++) {
    if (bodies[i].kind === 'rival') {
      const prev = eng.previewSpaceCommandLag(bodies[i].id);
      if (prev.reachable) return bodies[i];
    }
  }
  // If all rivals are occluded on this tick, deploy a Lagrange Relay off-axis to unblock
  eng.buildLagrangeRelay(0.45, 0.45, 0, true);
  eng.recomputeRelayGraph();
  for (let i = 0; i < bodies.length; i++) {
    if (bodies[i].kind === 'rival') {
      const prev = eng.previewSpaceCommandLag(bodies[i].id);
      if (prev.reachable) return bodies[i];
    }
  }
  return bodies.find(b => b.kind === 'rival');
}

// =========================================================================
// T1: All 4 O2S tools on a DEHYDRATED rival world via 10-45 s relay queue
// =========================================================================
{
  const eng = createUnlockedEngine(4001);
  const rivalBody = findReachableRivalBody(eng);
  assert.ok(rivalBody && rivalBody.id !== 0, 'T1: found reachable dehydrated rival body');
  const rec = eng.space.planets[rivalBody.id];
  assert.ok(rec, 'T1: dehydrated planet record exists');

  // Ensure enough orbital energy for all 4 tools in sequence
  eng.space.o2s.orbitalEnergy = 100;
  const massBeforeShade = rec.remainingMass;
  const burnedBeforeShade = eng.space.ledger.kineticRodBurnedMass;

  // 1. shade_array (0 crust burned)
  const rShade = eng.issueO2STool({
    tool: 'shade_array',
    targetBodyId: rivalBody.id,
    targetFaction: rivalBody.owner
  });
  assert.equal(rShade.ok, true, 'T1: shade_array dispatched');
  assert.ok(rShade.lagSec >= 10 && rShade.lagSec <= 45, `T1: shade_array lag ${rShade.lagSec}s in [10,45]`);
  assert.ok(eng.space.o2s.orbitalEnergy < 100, 'T1: orbital energy deducted');

  // 2. relay_drop (quarantine_smelter)
  const smeltersBefore = rec.playerQuarantineSmelters;
  const rDrop = eng.issueO2STool({
    tool: 'relay_drop',
    targetBodyId: rivalBody.id,
    payloadMode: 'quarantine_smelter'
  });
  assert.equal(rDrop.ok, true, 'T1: relay_drop dispatched');

  // 3. signal_jam
  const rJam = eng.issueO2STool({
    tool: 'signal_jam',
    targetBodyId: rivalBody.id,
    targetFaction: rivalBody.owner
  });
  assert.equal(rJam.ok, true, 'T1: signal_jam dispatched');

  // Advance past max transit lag
  stepSeconds(eng, rJam.lagSec + 2.0);

  assert.ok(rec.shadeTimer > 0, 'T1: dehydrated shadeTimer set');
  assert.ok(rec.jamTimer > 0, 'T1: dehydrated jamTimer set');
  assert.equal(rec.playerQuarantineSmelters, smeltersBefore + 1, 'T1: dehydrated quarantine smelter incremented');
  assert.equal(eng.space.ledger.kineticRodBurnedMass, burnedBeforeShade, 'T1: shade_array/relay_drop/signal_jam burn 0 crust');
  assert.ok(rec.remainingMass <= massBeforeShade, 'T1: remainingMass consistent');

  const log = eng.space.o2s.o2sLog[rivalBody.id];
  assert.ok(Array.isArray(log) && log.length >= 3, 'T1: dehydrated o2sLog populated');
  assert.equal(log[0].tool, 'shade_array');
  assert.equal(log[0].crustBurned, 0, 'T1: shade_array logged 0 crust burned');
  console.log('PASS T1: Dehydrated O2S tools (shade_array, relay_drop, signal_jam) via 10-45s relay queue');
}

// =========================================================================
// T2: Hydrated O2S tools (shade_array, relay_drop x3 modes, signal_jam mill precedence)
// =========================================================================
{
  const eng = createUnlockedEngine(4002);
  eng.space.o2s.orbitalEnergy = 100;

  // Test relay_drop: relay, squad, quarantine_smelter on hydrated Home World (id: 0)
  const bivBefore = eng.bivouacs.length;
  const cachesBefore = eng.caches.length;
  const probesBefore = eng.playerProbeCount;

  const d1 = eng.issueO2STool({ tool: 'relay_drop', targetBodyId: 0, x: 0.12, y: 0.08, payloadMode: 'relay' });
  assert.equal(d1.ok, true);
  stepSeconds(eng, 0.3);
  assert.equal(eng.bivouacs.length, bivBefore + 1, 'T2: relay_drop added bivouac');

  eng.space.o2s.cooldowns.relay_drop = 0;
  eng.space.o2s.orbitalEnergy = 100;
  const d2 = eng.issueO2STool({ tool: 'relay_drop', targetBodyId: 0, x: 0.14, y: 0.08, payloadMode: 'squad' });
  assert.equal(d2.ok, true);
  stepSeconds(eng, 0.3);
  assert.ok(eng.playerProbeCount >= probesBefore + GAME.space.o2s.tools.relay_drop.squadSize, 'T2: relay_drop spawned squad');

  eng.space.o2s.cooldowns.relay_drop = 0;
  eng.space.o2s.orbitalEnergy = 100;
  const d3 = eng.issueO2STool({ tool: 'relay_drop', targetBodyId: 0, x: 0.16, y: 0.08, payloadMode: 'quarantine_smelter' });
  assert.equal(d3.ok, true);
  stepSeconds(eng, 0.3);
  assert.equal(eng.caches.length, cachesBefore + 1, 'T2: relay_drop added quarantine smelter cache');
  const qs = eng.caches[eng.caches.length - 1];
  assert.equal(qs.isQuarantine, true);
  assert.equal(qs.qQueue, 0);
  assert.equal(qs.qProgress, 0);

  // Test signal_jam mill precedence: sink ball (3) > lure (2) > mill (1)
  const sw = eng.m2.swarm;
  const enemyFormation = [];
  for (let k = 0; k < 8; k++) {
    const slot = eng.spawnProbe(0.20 + (k % 3) * 0.004, 0.20 + Math.floor(k / 3) * 0.004, CAT_SOLDIER, 1, 1, OUT_NORMAL, -1);
    assert.ok(slot >= 0, 'T2: spawned enemy formation probe');
    enemyFormation.push(slot);
  }
  const enemyInSink = eng.spawnProbe(0.205, 0.205, CAT_SOLDIER, 1, 1, OUT_NORMAL, -1);
  assert.ok(enemyInSink >= 0, 'T2: spawned enemy probe in sink ball');

  // Place enemyInSink into an active sink ball (priority 3 -> pool code 128 + 0)
  sw.sinkActive[0] = 1;
  sw.sinkCount[0] = 0;
  assert.equal(eng._assignSwarmPool(enemyInSink, 128), true, 'T2: assigned enemyInSink to sink ball');

  eng.space.o2s.orbitalEnergy = 100;
  const rJam = eng.issueO2STool({ tool: 'signal_jam', targetBodyId: 0, x: 0.20, y: 0.20, targetFaction: 1 });
  assert.equal(rJam.ok, true);
  stepSeconds(eng, 0.1);

  assert.equal(sw.millId[enemyInSink], 128, 'T2: sink ball (3) preserved over signal_jam mill (1)');
  const milledFormationCount = enemyFormation.filter(p => sw.millId[p] < sw.millPoolSize).length;
  assert.equal(milledFormationCount, enemyFormation.length, 'T2: enemy formation pulled into m2.swarm mill pool');
  console.log('PASS T2: Hydrated O2S tools & signal_jam sink > lure > mill precedence');
}

// =========================================================================
// T3: Kinetic Rod 45s (450-tick) CD, E31 unconditional impact + warning, friendly probes not spared, ledger burn
// =========================================================================
{
  const eng = createUnlockedEngine(4003);
  const rivalBody = findReachableRivalBody(eng);
  const rec = eng.space.planets[rivalBody.id];
  rec.playerProbes = 40;
  rec.rivalTotalProbes = 100;
  const massBefore = rec.remainingMass;
  const burnedBefore = eng.space.ledger.kineticRodBurnedMass;

  eng.space.o2s.orbitalEnergy = 100;
  const rRod = eng.issueO2STool({
    tool: 'kinetic_rod',
    targetBodyId: rivalBody.id,
    x: 0.1,
    y: 0.1,
    targetFaction: rivalBody.owner
  });
  assert.equal(rRod.ok, true, 'T3: kinetic_rod dispatched');
  assert.ok(typeof rRod.warning === 'string' && rRod.warning.includes('UNCONDITIONAL IMPACT'), 'T3: E31 warning emitted at issue time');
  assert.equal(eng.space.o2s.cooldowns.kinetic_rod, 450, 'T3: strict 45s (450-tick) CD enforced');

  // Re-issuing immediately must fail with on_cooldown
  eng.space.o2s.orbitalEnergy = 100;
  const rReject = eng.issueO2STool({ tool: 'kinetic_rod', targetBodyId: rivalBody.id });
  assert.equal(rReject.ok, false);
  assert.equal(rReject.reason, 'on_cooldown', 'T3: second kinetic_rod rejected during 45s CD');

  // E31: Flip sector owner to player (0) AND kill director mid-transit during light-lag!
  rivalBody.owner = 0;
  rivalBody.directorAlive = false;

  stepSeconds(eng, rRod.lagSec + 1.0);

  // Must impact unconditionally, damage friendly probes too, burn finite crust, and record in ledger
  assert.ok(rec.remainingMass < massBefore, 'T3: E31 crust mass permanently burned on impact');
  assert.ok(eng.space.ledger.kineticRodBurnedMass > burnedBefore, 'T3: Finite Mass Ledger recorded kineticRodBurnedMass');
  const log = eng.space.o2s.o2sLog[rivalBody.id];
  const lastEntry = log[log.length - 1];
  assert.equal(lastEntry.tool, 'kinetic_rod');
  assert.equal(lastEntry.ownerChangedDuringLag, true, 'T3: E31 ownerChangedDuringLag recorded');
  assert.ok(lastEntry.friendlyKilled > 0, 'T3: friendly probes NOT spared by kinetic rod');
  assert.ok(lastEntry.crustBurned > 0, 'T3: crustBurned > 0 recorded');

  // Verify CD expires after 45 s total
  stepSeconds(eng, 46.0);
  assert.equal(eng.space.o2s.cooldowns.kinetic_rod, 0, 'T3: 45s CD clears after 45s');
  console.log('PASS T3: Kinetic Rod 45s CD, E31 unconditional impact & Finite Mass Ledger burn');
}

// =========================================================================
// T4: E14 Holdout Orbital Raiders without locking planetary zoom-back
// =========================================================================
{
  const holdoutSnap = {
    v: 1,
    earlyLaunch: true,
    crustMass: 180000,
    holdouts: 1,
    holdoutList: [
      { id: 1, name: 'Eciton-Holdout', speciesId: 'eciton', personality: 'desperate', probes: 220, x: 0.3, y: -0.2 }
    ]
  };
  const eng = createUnlockedEngine(4004, holdoutSnap);
  assert.equal(eng.space.o2s.holdouts.length, 1, 'T4: holdout seeded from spaceTransition.holdoutList');
  eng.installMassDriver(0, 0);

  // Switch focus away from Home World while holdout builds orbital threshold
  const otherBody = eng.space.bodies[1];
  assert.equal(eng.requestPlanetFocus(otherBody.id), true, 'T4: focused asteroid body');

  // Step until holdout crosses orbital threshold and launches raider(s)
  stepSeconds(eng, 15.0);
  assert.equal(eng.space.o2s.holdouts[0].orbitalUnlocked, true, 'T4: holdout crossed orbital threshold');
  assert.ok(eng.space.o2s.holdoutRaiders.length >= 1, 'T4: holdout launched orbital raider');

  // E14: Planetary zoom-back to Home World MUST NEVER be locked by active Holdout raiders
  assert.equal(eng.requestPlanetFocus(0), true, 'T4: E14 planetary zoom-back to Home World never locked');
  assert.equal(eng.space.focusedPlanetId, 0, 'T4: focusedPlanetId cleanly returned to 0');
  console.log('PASS T4: E14 Holdout Orbital Raiders & unlocked planetary zoom-back');
}

// =========================================================================
// T5: Dyson Lattice Trials (Revelation -> Star-Lifting, Aberration -> Solar Storm)
// =========================================================================
{
  // Phase B (flag-off) path: M2.5 routes a Revelation through the R57 Dyson Quorum first (A39, tests/m25_a55_space.test.mjs)
  const eng = createUnlockedEngine(4005, null, { m25: false });
  const dys = eng.space.dyson;
  const etaStart = dys.activeEfficiencyMult;
  assert.equal(dys.starLiftingUnlocked, false, 'T5: Star-Lifting initially locked');

  // Resolve a Revelation trial
  const tRev = { id: 'DYS-REV', progress: 1, duration: 20, outcome: OUT_REVELATION };
  eng._resolveDysonTrial(tRev);
  assert.equal(dys.starLiftingUnlocked, true, 'T5: Revelation unlocked Star-Lifting');
  assert.ok(dys.activeEfficiencyMult > etaStart, 'T5: Revelation raised thermal efficiency eta(h)');

  const liftedBefore = dys.starLiftedMass;
  stepSeconds(eng, 5.0);
  assert.ok(dys.starLiftedMass > liftedBefore, 'T5: Star-Lifting actively extracts stellar mass');
  assert.ok(eng.space.ledger.dysonInvestedMass > 0, 'T5: Star-Lifted mass credited to dysonInvestedMass');

  // Resolve an Aberration trial -> system-wide artificial Solar Storm
  const lagBefore = eng._getEffectiveLagMult();
  const tAb = { id: 'DYS-AB', progress: 1, duration: 20, outcome: OUT_ABERRATION };
  eng._resolveDysonTrial(tAb);
  assert.ok(dys.solarStormTimer > 0, 'T5: Aberration triggered Dyson solarStormTimer');
  assert.ok(eng.weather.solarStormTimer > 0, 'T5: Aberration propagated Solar Storm to hydrated planet');
  assert.ok(eng._getEffectiveLagMult() > lagBefore, 'T5: Solar Storm increased light-lag multiplier');
  console.log('PASS T5: Dyson Lattice Trials (Revelation -> Star-Lifting, Aberration -> Solar Storm)');
}

// =========================================================================
// T6: Finite Mass Accounting Ledger exact conservation (<= 1e-3, zero NaN)
// =========================================================================
{
  const eng = createUnlockedEngine(4006);
  // Disable surface extraction drift by testing pure Space mass flows (Mass Driver + Corsair + Kinetic Rod + War Burn + Star-Lift)
  const snap0 = eng.getMassLedgerSnapshot();
  assert.ok(snap0.totalSystemMassBudget > 0, 'T6: totalSystemMassBudget > 0');
  assert.ok(Math.abs(snap0.conservationDelta) < 1e-3, `T6: initial conservation delta=${snap0.conservationDelta}`);

  // 1. Mass Driver firing + Corsair piracy
  const ast = eng.space.bodies[1];
  ast.owner = 0;
  eng.installMassDriver(ast.id, 0);
  eng.spawnCorsairWing(eng.space.bodies.find(b => b.kind === 'rival').id, eng.space.bodyX[1], eng.space.bodyY[1], 1);

  // 2. Kinetic Rod burn on dehydrated rival world
  const rivalBody = findReachableRivalBody(eng);
  eng.space.o2s.orbitalEnergy = 100;
  const rRod = eng.issueO2STool({ tool: 'kinetic_rod', targetBodyId: rivalBody.id });
  assert.equal(rRod.ok, true);

  // 3. Terrestrial war burn
  const warBurned = eng.recordTerrestrialWarBurn(rivalBody.id, 2500);
  assert.equal(warBurned, 2500, 'T6: terrestrial war burn recorded');

  // 4. Unlock Star-Lifting & step space systems directly
  eng.space.dyson.starLiftingUnlocked = true;
  for (let i = 0; i < 200; i++) {
    eng._tickSpaceOrbits(0.1);
    eng._tickSpaceRelays(0.1);
    eng._tickSpacePatrols(0.1);
    eng._tickSpaceO2S(0.1);
    eng._tickSpaceDyson(0.1);
  }

  const snap1 = eng.getMassLedgerSnapshot();
  assert.ok(Number.isFinite(snap1.conservationDelta), 'T6: no NaN in ledger');
  assert.ok(Math.abs(snap1.conservationDelta) < 1e-3, `T6: strict mass conservation delta=${snap1.conservationDelta}`);
  assert.ok(snap1.starLiftedMass > 0, 'T6: starLiftedMass tracked');
  assert.ok(snap1.dysonInvestedMass > 0, 'T6: dysonInvestedMass tracked');
  assert.ok(snap1.terrestrialWarBurnedMass === 2500, 'T6: terrestrialWarBurnedMass tracked');
  assert.ok(snap1.kineticRodBurnedMass > 0, 'T6: kineticRodBurnedMass tracked');
  assert.ok(snap1.corsairRaidedMass >= 0 && snap1.corsairRaidedMass === eng.space.ledger.massLostToCorsairs, 'T6: corsairRaidedMass synced with patrol.js');
  console.log(`PASS T6: Exact Finite Mass Accounting Ledger conservation (delta=${snap1.conservationDelta.toExponential(2)})`);
}

// =========================================================================
// T7: E32 "—" at 0 & Seed Launch unlock (coverage >= 20% OR E20 mass exhaustion OR full conquest)
// =========================================================================
{
  // E32: Zero coverage / zero denominator displays "—"
  assert.equal(formatDysonMetric(0, 2400000), '—', 'T7: E32 0 coverage -> "—"');
  assert.equal(formatDysonMetric(0, 0), '—', 'T7: E32 0/0 -> "—"');
  assert.equal(formatDysonMetric(NaN, 100), '—', 'T7: E32 NaN -> "—"');

  // Path 1: >= 20% Dyson Coverage
  const eCov = createUnlockedEngine(4007);
  const s0 = eCov.getDysonScoreSummary();
  assert.equal(s0.coverageDisplay, '—', 'T7: Phase B start displays "—"');
  assert.ok(s0.optimumCoveragePct > 20 && s0.optimumCoveragePct <= 100, `T7: Optimum % valid (${s0.optimumCoveragePct.toFixed(1)}%)`);
  assert.equal(s0.seedLaunchUnlocked, false, 'T7: Seed Launch initially locked');

  eCov.space.ledger.dysonInvestedMass = eCov.space.dyson.starTargetMass * 0.21;
  const s1 = eCov.getDysonScoreSummary();
  assert.equal(s1.seedLaunchUnlocked, true, 'T7: Seed Launch unlocks at >= 20% coverage');
  assert.equal(s1.seedLaunchReason, 'coverage');
  const launchRes = eCov.launchInterstellarSeed();
  assert.equal(launchRes.ok, true, 'T7: launchInterstellarSeed succeeds');
  assert.equal(eCov.space.dyson.seedLaunched, true);

  // Path 2 (E20): Mass Exhaustion even with < 20% coverage
  const eExh = createUnlockedEngine(4008);
  eExh.remainingPlanetMass = 0;
  for (const b of eExh.space.bodies) {
    b.remainingMass = 0;
    if (eExh.space.planets[b.id]) eExh.space.planets[b.id].remainingMass = 0;
  }
  const sExh = eExh.getDysonScoreSummary();
  assert.ok(sExh.dysonCoveragePct < 20, 'T7: E20 coverage < 20%');
  assert.equal(sExh.seedLaunchUnlocked, true, 'T7: E20 mass exhaustion unlocks Seed Launch');
  assert.equal(sExh.seedLaunchReason, 'mass_exhaustion');

  // Path 3: Full Rival Conquest
  const eConq = createUnlockedEngine(4009);
  for (const b of eConq.space.bodies) {
    if (b.kind === 'rival') b.owner = 0;
  }
  const sConq = eConq.getDysonScoreSummary();
  assert.equal(sConq.seedLaunchUnlocked, true, 'T7: full rival conquest unlocks Seed Launch');
  assert.equal(sConq.seedLaunchReason, 'full_conquest');
  console.log('PASS T7: E32 "—" display & all 3 Seed Launch unlock paths (coverage, E20 exhaustion, full conquest)');
}

// =========================================================================
// T8: v:2 Save/Reload round-trip for O2S, Dyson & Ledger
// =========================================================================
{
  const eng = createUnlockedEngine(4010);
  eng.space.o2s.orbitalEnergy = 42.5;
  eng.space.o2s.cooldowns.kinetic_rod = 320;
  eng.space.dyson.starLiftingUnlocked = true;
  eng.space.dyson.activeEfficiencyMult = 1.36;
  eng.space.ledger.dysonInvestedMass = 510000;
  eng.space.ledger.kineticRodBurned = 3600;
  eng.space.ledger.kineticRodBurnedMass = 3600;
  eng.getDysonScoreSummary();

  const json = eng.serialize();
  const parsed = JSON.parse(json);
  assert.equal(parsed.v, 2, 'T8: save version remains v:2');

  const loaded = NMBEngine.safeLoad(json);
  assert.ok(loaded, 'T8: safeLoad succeeded');
  assert.equal(loaded.space.o2s.orbitalEnergy, 42.5);
  assert.equal(loaded.space.o2s.cooldowns.kinetic_rod, 320);
  assert.equal(loaded.space.dyson.starLiftingUnlocked, true);
  assert.equal(loaded.space.dyson.activeEfficiencyMult, 1.36);
  assert.equal(loaded.space.ledger.kineticRodBurnedMass, 3600);
  assert.equal(loaded.space.dyson.seedLaunchUnlocked, true);
  console.log('PASS T8: v:2 save/reload preserves O2S, Dyson, and Finite Mass Ledger');
}

// =========================================================================
// T9: burn_off_window Space Override strict mass conservation (<= 1e-6)
// =========================================================================
{
  const eng = createUnlockedEngine(4011);
  eng.resources.common = 50000;
  for (let i = 0; i < 60; i++) eng.step(0.1);
  const preLed = eng.getMassLedgerSnapshot();
  assert.ok(Math.abs(preLed.conservationDelta) <= 1e-6, `T9 pre-override delta=${preLed.conservationDelta}`);

  const res = eng.activateSpaceOverride('burn_off_window', true);
  assert.equal(res.ok, true, 'T9: burn_off_window activation succeeds');
  const postLed = eng.getMassLedgerSnapshot();
  assert.ok(postLed.overrideMassBurned > preLed.overrideMassBurned, 'T9: overrideMassBurned increased');
  assert.ok(Math.abs(postLed.conservationDelta) <= 1e-6, `T9 post-override delta=${postLed.conservationDelta}`);

  // Also test with resources.common === 0 (minimum 15 burn mass)
  const engZero = createUnlockedEngine(4012);
  engZero.resources.common = 0;
  const resZero = engZero.activateSpaceOverride('burn_off_window', true);
  assert.equal(resZero.ok, true, 'T9: burn_off_window succeeds with 0 common');
  const ledZero = engZero.getMassLedgerSnapshot();
  assert.ok(ledZero.overrideMassBurned >= 15, 'T9: minimum 15 burn mass deducted from Home World');
  assert.ok(Math.abs(ledZero.conservationDelta) <= 1e-6, `T9 zero-common delta=${ledZero.conservationDelta}`);
  console.log('PASS T9: burn_off_window preserves strict mass conservation (|delta| <= 1e-6)');
}

// =========================================================================
// T10: Post-burn Space save/reload with spaceTransition preserves mass conservation
// =========================================================================
{
  const eng = new NMBEngine(555);
  eng.phase = 'accumulation';
  eng.launched = true;
  eng.spaceTransition = {
    seed: 555,
    route: 'metabolic',
    crustMass: eng.initialPlanetMass,
    routeBonus: { id: 'metabolic', bonuses: ['intact_crust', 'prebuilt_mass_driver'] },
    archivedBlueprints: 0,
    holdoutList: []
  };
  eng.unlockSpaceSystem(eng.spaceTransition);
  eng.recordTerrestrialWarBurn(0, 5000);
  for (let i = 0; i < 100; i++) eng.step(0.1);

  const preLed = eng.getMassLedgerSnapshot();
  const preRemMass = eng.remainingPlanetMass;
  assert.ok(preRemMass < eng.initialPlanetMass - 4999, 'T10: Home World mass decreased after war burn');
  assert.ok(Math.abs(preLed.conservationDelta) <= 1e-6, `T10 pre-save delta=${preLed.conservationDelta}`);

  const loaded = NMBEngine.safeLoad(eng.serialize());
  assert.ok(loaded, 'T10: safeLoad succeeded');
  assert.ok(Math.abs(loaded.remainingPlanetMass - preRemMass) <= 1e-6, 'T10: remainingPlanetMass preserved on reload');
  assert.ok(Math.abs(loaded.getSpaceBody(0).remainingMass - preRemMass) <= 1e-6, 'T10: body[0].remainingMass preserved on reload');
  const postLed = loaded.getMassLedgerSnapshot();
  assert.ok(Math.abs(postLed.conservationDelta) <= 1e-6, `T10 post-reload delta=${postLed.conservationDelta}`);
  console.log('PASS T10: Post-burn Space save/reload with spaceTransition preserves strict mass conservation');
}

// =========================================================================
// T11: Solar-occluded focused planet autonomous harvest preserves mass conservation
// =========================================================================
{
  const eng = createUnlockedEngine(4013);
  const remote = eng.space.bodies[1];
  remote.owner = 0;
  remote.standingOrder = 'harvest';
  assert.equal(eng.requestPlanetFocus(remote.id), true, 'T11: focused colonized remote body');
  const massBefore = eng.remainingPlanetMass;
  // Force solar occlusion across multiple autonomous 10-tick relay heartbeats
  for (let i = 0; i < 30; i++) {
    remote.occluded = true;
    eng.phase = 'accumulation';
    eng.phaseTime = 0;
    eng.step(0.1);
  }
  const snap = eng.getMassLedgerSnapshot();
  assert.ok(eng.remainingPlanetMass < massBefore, 'T11: occluded focused harvest decremented remainingPlanetMass');
  assert.ok(Math.abs(snap.conservationDelta) <= 1e-6, `T11: occluded focused harvest delta=${snap.conservationDelta}`);
  console.log('PASS T11: Solar-occluded focused planet autonomous harvest preserves strict mass conservation');
}

console.log('ALL_M3_O2S_DYSON_TESTS_PASS');
