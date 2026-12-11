// Phase B Wave B6 — E30 Phase A v:2 Migration, 4 Route Bonuses & 30-Min x 5-Seed Space Soak
// Covers: R37-R43, E14, E30, E31, E32, A28

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { NMBEngine, formatDysonMetric } from '../src/sim/index.js';
import { GAME } from '../src/catalog.js';

function createBinaryHasher() {
  const hash = crypto.createHash('sha256');
  const buf8 = new ArrayBuffer(8);
  const view = new DataView(buf8);
  const u8 = new Uint8Array(buf8);
  return {
    u32(v) {
      view.setUint32(0, (v >>> 0), true);
      hash.update(u8.subarray(0, 4));
    },
    i32(v) {
      view.setInt32(0, (v | 0), true);
      hash.update(u8.subarray(0, 4));
    },
    f64(v) {
      let val = Number.isFinite(v) ? v : -9.999999e99;
      if (Object.is(val, -0)) val = 0;
      view.setFloat64(0, val, true);
      hash.update(u8);
    },
    str(s) {
      const b = Buffer.from(String(s ?? ''), 'utf8');
      this.u32(b.length);
      hash.update(b);
    },
    digest() {
      return hash.digest('hex');
    }
  };
}

function assertFiniteTree(obj, path, seen = new Set()) {
  if (obj === null || obj === undefined) return;
  const t = typeof obj;
  if (t === 'number') {
    assert.ok(Number.isFinite(obj), `Non-finite number at ${path}: ${obj}`);
    return;
  }
  if (t !== 'object') return;
  if (seen.has(obj)) return;
  seen.add(obj);
  if (ArrayBuffer.isView(obj)) {
    for (let i = 0; i < obj.length; i++) {
      assert.ok(Number.isFinite(obj[i]), `Non-finite typed-array element at ${path}[${i}]: ${obj[i]}`);
    }
    return;
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      assertFiniteTree(obj[i], `${path}[${i}]`, seen);
    }
    return;
  }
  const keys = Object.keys(obj);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (k === 'routeDistSec' || k === 'telemetryLagSec') {
      assert.ok(!Number.isNaN(obj[k]), `NaN at ${path}.${k}`);
      continue;
    }
    assertFiniteTree(obj[k], `${path}.${k}`, seen);
  }
}

function hashSpaceState(h, eng, tick) {
  const sp = eng.space;
  h.u32(tick);
  h.u32(eng.seed);
  h.f64(eng.totalTime);
  h.f64(eng.remainingPlanetMass);
  h.u32(sp.tickSeq);
  h.i32(sp.focusedPlanetId);
  h.u32(sp.bodies.length);
  for (let i = 0; i < sp.bodies.length; i++) {
    const b = sp.bodies[i];
    h.i32(b.id);
    h.i32(b.owner);
    h.f64(b.remainingMass);
    h.f64(sp.bodyX[i]);
    h.f64(sp.bodyY[i]);
    h.u32(sp.bodyOccluded[i]);
    const rec = sp.planets[b.id];
    if (rec) {
      h.f64(rec.remainingMass);
      h.i32(rec.playerProbes);
      h.i32(rec.rivalTotalProbes);
      h.f64(rec.shadeTimer);
      h.f64(rec.jamTimer);
      h.u32(rec.rngCursor);
    }
  }
  const led = sp.ledger;
  h.f64(led.totalSystemMassBudget);
  h.f64(led.starLiftedMass);
  h.f64(led.dysonInvestedMass);
  h.f64(led.terrestrialWarBurnedMass);
  h.f64(led.kineticRodBurnedMass);
  h.f64(led.corsairRaidedMass);
  h.f64(led.overrideMassBurned);
  h.f64(led.surfaceExtractedMass);
  h.f64(led.activeEfficiencyMult);

  const dys = sp.dyson;
  h.f64(dys.dysonCoveragePct);
  h.f64(dys.optimumCoveragePct);
  h.f64(dys.solarStormTimer);
  h.u32(dys.starLiftingUnlocked ? 1 : 0);
  h.u32(dys.seedLaunchUnlocked ? 1 : 0);
  h.u32(dys.trialHistory.length);

  const o2s = sp.o2s;
  h.f64(o2s.orbitalEnergy);
  h.f64(o2s.cooldowns.kinetic_rod);
  h.u32(o2s.holdoutRaiders.length);

  const pat = sp.patrols;
  h.u32(pat.massDrivers.length);
  h.u32(pat.oreStreams.length);
  h.u32(pat.corsairs.length);
  h.u32(pat.routes.length);

  const rel = sp.relays;
  h.u32(rel.tick);
  h.u32(rel.nodes.length);
  h.u32(rel.commandQueue.length);
  h.u32(rel.executedCount);
  h.u32(eng.rng.space.getState());
}

function makeTransitionSnapshot(seed, routeKey, overrides = {}) {
  const isEarly = routeKey === 'early_launch';
  const spec = GAME.convergence.routeBonuses[routeKey];
  return Object.freeze({
    v: 1,
    seed,
    windowNum: 8,
    committedAt: 840.5,
    convergenceState: isEarly ? 'contested' : 'converged',
    route: isEarly ? null : routeKey,
    earlyLaunch: isEarly,
    routeBonus: Object.freeze({
      id: spec.id,
      label: spec.label,
      summary: spec.summary,
      bonuses: Object.freeze([...spec.bonuses])
    }),
    crustMass: overrides.crustMass ?? 172500,
    crustRemainingPct: 86.25,
    level: 10,
    holdouts: overrides.holdoutList ? overrides.holdoutList.length : 1,
    holdoutList: Object.freeze(overrides.holdoutList ?? [
      Object.freeze({
        id: 2,
        name: 'Holdout-Alpha',
        speciesId: 'eciton',
        personality: 'desperate',
        probes: 65,
        x: 0.25,
        y: -0.18
      })
    ]),
    archivedBlueprints: overrides.archivedBlueprintList ? overrides.archivedBlueprintList.length : 4,
    archivedBlueprintList: Object.freeze(overrides.archivedBlueprintList ?? [
      Object.freeze({ id: 'bp_1', name: 'Apex Frame', tier: 4, cat: 3, origin: 'ASSIMILATION', era: 'late' }),
      Object.freeze({ id: 'bp_2', name: 'Carapace II', tier: 3, cat: 3, origin: 'ASSIMILATION', era: 'mid' }),
      Object.freeze({ id: 'bp_3', name: 'Lattice Core', tier: 4, cat: 4, origin: 'CORE', era: 'late' }),
      Object.freeze({ id: 'bp_4', name: 'Pulse Relay', tier: 3, cat: 2, origin: 'CORE', era: 'mid' })
    ])
  });
}

// =========================================================================
// T1: E30 Phase A v:2 save fixture (without `space` key) migrates cleanly
// =========================================================================
{
  // 1a. Planet-only Phase A v:2 save (not yet launched, no `space` key)
  const srcPlanet = new NMBEngine(20261209);
  srcPlanet.phase = 'accumulation';
  for (let i = 0; i < 30; i++) srcPlanet.step(0.1);
  const planetFixture = JSON.parse(srcPlanet.serialize());
  assert.equal(planetFixture.v, 2, 'T1a: fixture is v:2');
  delete planetFixture.space;
  const loadedPlanet = NMBEngine.safeLoad(JSON.stringify(planetFixture));
  assert.ok(loadedPlanet, 'T1a: Phase A v:2 planet-only fixture loaded');
  assert.equal(loadedPlanet.space.unlocked, false, 'T1a: Space stays locked when not launched');
  assert.equal(loadedPlanet.spaceTransition, null, 'T1a: spaceTransition remains null');
  loadedPlanet.step(0.1);

  // 1b. Launched Phase A v:2 save fixture with `spaceTransition` populated & `space` key omitted
  const srcLaunched = new NMBEngine(424242);
  srcLaunched.phase = 'accumulation';
  srcLaunched.windowNum = 8;
  srcLaunched.convergenceState = 'converged';
  srcLaunched.convergenceRoute = 'metabolic';
  srcLaunched.remainingPlanetMass = 181200;
  const snap = srcLaunched.commitSpaceLaunch();
  assert.ok(snap && snap.route === 'metabolic', 'T1b: commitSpaceLaunch produced frozen metabolic snapshot');
  const launchedFixture = JSON.parse(srcLaunched.serialize());
  assert.equal(launchedFixture.v, 2, 'T1b: save payload remains v:2 (never v:3)');
  delete launchedFixture.space; // Simulate pre-Phase-B Phase A v:2 save without `space` key

  const migrated = NMBEngine.safeLoad(JSON.stringify(launchedFixture));
  assert.ok(migrated, 'T1b: Phase A launched v:2 fixture loaded without crash');
  assert.equal(migrated.launched, true, 'T1b: launched flag preserved');
  assert.ok(migrated.spaceTransition, 'T1b: spaceTransition preserved');
  assert.equal(migrated.spaceTransition.route, 'metabolic', 'T1b: spaceTransition.route preserved');
  assert.equal(migrated.spaceTransition.routeBonus.id, 'metabolic', 'T1b: routeBonus.id preserved');
  assert.equal(migrated.spaceTransition.crustMass, snap.crustMass, 'T1b: crustMass preserved');
  assert.equal(migrated.space.unlocked, true, 'T1b: Space auto-unlocked cleanly on E30 migration');
  assert.ok(migrated.space.bodies.length >= 13, `T1b: Star System seeded (${migrated.space.bodies.length} bodies)`);
  assert.equal(migrated.space.bodies[0].hasMassDriver, true, 'T1b: Metabolic prebuilt Mass Driver applied on migration');
  assert.equal(migrated.space.bodies[0].remainingMass, snap.crustMass, 'T1b: Metabolic intact_crust synced on migration');

  // Step migrated engine and verify round-trip serialization + zero NaN
  for (let i = 0; i < 50; i++) {
    migrated.phase = 'accumulation';
    migrated.phaseTime = 0;
    migrated.step(0.1);
  }
  assertFiniteTree(migrated.space, 'migrated.space');
  const resaved = JSON.parse(migrated.serialize());
  assert.equal(resaved.v, 2, 'T1b: re-saved payload stays v:2');
  assert.equal(resaved.space.unlocked, true, 'T1b: re-saved payload contains space state');
  console.log('PASS T1: E30 Phase A v:2 save fixtures (unlaunched & launched without space key) migrate cleanly');
}

// =========================================================================
// T2: All 4 spaceTransition route bonuses (hegemony, metabolic, cognitive, early_launch)
// =========================================================================
{
  // 2a. Hegemony: combat_chassis + foreign_blueprints
  {
    const eng = new NMBEngine(5101);
    eng.phase = 'accumulation';
    const snap = makeTransitionSnapshot(5101, 'hegemony');
    eng.spaceTransition = snap;
    eng.launched = true;
    eng.unlockSpaceSystem(snap);

    assert.equal(eng.space.phaseB.routeBonusApplied, 'hegemony', 'T2a: hegemony applied');
    assert.equal(eng.space.mods.spacePatrolCap, 1, 'T2a: combat_chassis +1 patrol cap');
    assert.equal(eng.space.mods.spaceOrbitalEnergy, 20, 'T2a: combat_chassis +20 orbital energy');
    assert.equal(eng.space.o2s.orbitalEnergyCap, GAME.space.o2s.orbitalEnergyCap + 20, 'T2a: orbitalEnergyCap boosted');
    assert.equal(eng.space.phaseB.foreignBlueprintsCount, 4, 'T2a: 4 foreign blueprints recorded');
    assert.ok(eng.space.mods.spaceDysonEff > 1.08, `T2a: foreign_blueprints dysonEff=${eng.space.mods.spaceDysonEff}`);
    const pr = eng.createPatrolRoute({ waypoints: [{ kind: 'body', id: 0 }, { kind: 'body', id: 1 }], faction: 0 });
    assert.equal(pr.ok, true, 'T2a: patrol route created');
    assert.equal(pr.route.maxStrength, Math.round(GAME.space.patrol.baseSquadMaxStrength * 1.25), 'T2a: combat_chassis +25% patrol strength');

    // Idempotency: re-calling unlockSpaceSystem and save/reload does not double-apply
    const effBefore = eng.space.mods.spaceDysonEff;
    const capBefore = eng.space.mods.spacePatrolCap;
    eng.unlockSpaceSystem(snap);
    assert.equal(eng.space.mods.spaceDysonEff, effBefore, 'T2a: idempotent unlockSpaceSystem');
    const reloaded = NMBEngine.safeLoad(eng.serialize());
    assert.equal(reloaded.space.mods.spaceDysonEff, effBefore, 'T2a: save/reload does not double-apply dysonEff');
    assert.equal(reloaded.space.mods.spacePatrolCap, capBefore, 'T2a: save/reload does not double-apply patrolCap');
  }

  // 2b. Metabolic: intact_crust + prebuilt_mass_driver
  {
    const eng = new NMBEngine(5102);
    eng.phase = 'accumulation';
    const snap = makeTransitionSnapshot(5102, 'metabolic', { crustMass: 189400 });
    eng.spaceTransition = snap;
    eng.launched = true;
    eng.unlockSpaceSystem(snap);

    assert.equal(eng.space.phaseB.routeBonusApplied, 'metabolic', 'T2b: metabolic applied');
    assert.equal(eng.space.bodies[0].remainingMass, 189400, 'T2b: intact_crust preserved on Home World');
    assert.equal(eng.space.bodies[0].hasMassDriver, true, 'T2b: prebuilt_mass_driver installed on Home World');
    assert.ok(eng.space.patrols.massDrivers.some(d => d.bodyId === 0 && d.active), 'T2b: active Home Mass Driver');
  }

  // 2c. Cognitive: extra_relay_payload + shorter_light_lag
  {
    const eng = new NMBEngine(5103);
    eng.phase = 'accumulation';
    const snap = makeTransitionSnapshot(5103, 'cognitive');
    eng.spaceTransition = snap;
    eng.launched = true;
    eng.unlockSpaceSystem(snap);

    assert.equal(eng.space.phaseB.routeBonusApplied, 'cognitive', 'T2c: cognitive applied');
    assert.equal(
      eng.space.relays.nodes.length,
      eng.space.bodies.length + 1,
      'T2c: extra_relay_payload deployed L4 Lagrange Relay'
    );
    const lagMult = eng._getEffectiveLagMult();
    assert.equal(lagMult, GAME.space.relay.cognitiveLagMult, `T2c: shorter_light_lag mult=${lagMult}`);
  }

  // 2d. Early Launch: early_orbital_foothold + Holdout raiders wired (E14)
  {
    const eng = new NMBEngine(5104);
    eng.phase = 'accumulation';
    const snap = makeTransitionSnapshot(5104, 'early_launch');
    eng.spaceTransition = snap;
    eng.launched = true;
    eng.unlockSpaceSystem(snap);

    assert.equal(eng.space.phaseB.routeBonusApplied, 'early_launch', 'T2d: early_launch applied');
    assert.equal(eng.space.mods.spaceOrbitMult, 1.1, 'T2d: early_orbital_foothold +10% spaceOrbitMult');
    assert.equal(eng.space.o2s.holdouts.length, 1, 'T2d: holdoutList wired into Wave B4 o2s.holdouts');
    assert.equal(eng.space.o2s.holdouts[0].name, 'Holdout-Alpha', 'T2d: Holdout identity preserved');
  }

  console.log('PASS T2: All 4 spaceTransition route bonuses (hegemony, metabolic, cognitive, early_launch) verified');
}

// =========================================================================
// T3: 30 min x 5 seeds (18,000 ticks/seed) headless Space soak + 2x SHA-256
// =========================================================================
const SOAK_SEEDS = [20261209, 424242, 991133, 777001, 314159];
const SOAK_TICKS = 18_000; // 18,000 * 0.1 s = 1,800 s = 30 min simulated time
const SOAK_DT = 0.1;

function runSoakSeed(seed, routeKey) {
  const eng = new NMBEngine(seed);
  eng.phase = 'accumulation';
  eng.directiveLocked = true;
  const snap = makeTransitionSnapshot(seed, routeKey);
  eng.spaceTransition = snap;
  eng.launched = true;
  eng.unlockSpaceSystem(snap);

  // Verify E32 "—" display at Phase B start (0 coverage)
  const startScore = eng.getDysonScoreSummary();
  assert.equal(startScore.coverageDisplay, '—', `seed ${seed}: E32 "—" at 0 coverage`);
  assert.equal(formatDysonMetric(0, startScore.starTargetMass), '—', `seed ${seed}: formatDysonMetric(0, target)==="—"`);

  // Ensure Mass Driver on Home World + claim body 1 for a second driver + automated patrol route
  eng.installMassDriver(0, 0);
  const b1 = eng.getSpaceBody(1);
  if (b1) {
    b1.owner = 0;
    eng.installMassDriver(1, 0);
  }
  eng.createPatrolRoute({
    waypoints: [{ kind: 'body', id: 0 }, { kind: 'body', id: 1 }],
    squadTemplate: 'escort',
    standingRule: 'engage',
    faction: 0
  });
  // Deploy an off-axis Lagrange Relay so O2S commands route cleanly
  eng.buildLagrangeRelay(0.45, 0.45, 0, true);

  const rivalBody = eng.space.bodies.find(b => b.kind === 'rival');
  const h = createBinaryHasher();
  const t0 = performance.now();
  let maxConsDelta = 0;

  for (let tick = 1; tick <= SOAK_TICKS; tick++) {
    eng.phase = 'accumulation';
    eng.phaseTime = 0;
    eng.step(SOAK_DT);

    // Scripted periodic Space actions (deterministic by tick)
    if (tick === 600 || tick === 4200 || tick === 9000 || tick === 13500) {
      eng.startDysonLatticeTrial();
    }
    if (rivalBody && tick === 1200) {
      eng.issueO2STool({ tool: 'shade_array', targetBodyId: rivalBody.id, targetFaction: rivalBody.owner });
    }
    if (rivalBody && tick === 2400) {
      eng.issueO2STool({ tool: 'kinetic_rod', targetBodyId: rivalBody.id, x: 0.1, y: -0.1 });
    }
    if (rivalBody && tick === 5400) {
      eng.issueO2STool({ tool: 'relay_drop', targetBodyId: rivalBody.id, payloadMode: 'quarantine_smelter' });
    }
    if (rivalBody && tick === 7200) {
      eng.issueO2STool({ tool: 'signal_jam', targetBodyId: rivalBody.id, targetFaction: rivalBody.owner });
    }

    // Periodic conservation, non-negative mass & hash snapshots every 3,000 ticks (5 min)
    if (tick % 3000 === 0) {
      const led = eng.getMassLedgerSnapshot();
      const absDelta = Math.abs(led.conservationDelta);
      assert.ok(absDelta <= 1e-3, `seed ${seed} tick ${tick}: ledger conservation failed (delta=${led.conservationDelta})`);
      if (absDelta > maxConsDelta) maxConsDelta = absDelta;
      for (let i = 0; i < eng.space.bodies.length; i++) {
        assert.ok(eng.space.bodies[i].remainingMass >= 0, `seed ${seed} tick ${tick}: negative body mass`);
      }
      hashSpaceState(h, eng, tick);
    }
  }

  const elapsedMs = performance.now() - t0;
  assertFiniteTree(eng.space, `soak[${seed}].space`);
  const finalLed = eng.getMassLedgerSnapshot();
  const finalAbsDelta = Math.abs(finalLed.conservationDelta);
  assert.ok(finalAbsDelta <= 1e-3, `seed ${seed}: final ledger conservation failed (delta=${finalLed.conservationDelta})`);
  if (finalAbsDelta > maxConsDelta) maxConsDelta = finalAbsDelta;

  const score = eng.getDysonScoreSummary();
  assert.ok(finalLed.dysonInvestedMass > 0, `seed ${seed}: Dyson mass invested (${finalLed.dysonInvestedMass})`);
  assert.ok(score.dysonCoveragePct > 0, `seed ${seed}: Dyson coverage progressed (${score.dysonCoveragePct}%)`);
  const msPerStep = elapsedMs / SOAK_TICKS;
  assert.ok(msPerStep < 2.0, `seed ${seed}: msPerStep=${msPerStep.toFixed(4)}ms (cap < 2.0ms)`);

  return {
    seed,
    routeKey,
    hash: h.digest(),
    msPerStep: +(elapsedMs / SOAK_TICKS).toFixed(4),
    elapsedMs: Math.round(elapsedMs),
    maxConsDelta,
    dysonCoveragePct: +score.dysonCoveragePct.toFixed(2),
    optimumCoveragePct: +score.optimumCoveragePct.toFixed(2),
    dysonInvestedMass: Math.round(finalLed.dysonInvestedMass)
  };
}

const ROUTES_CYCLE = ['hegemony', 'metabolic', 'cognitive', 'early_launch', 'metabolic'];
const soakResults = [];
for (let i = 0; i < SOAK_SEEDS.length; i++) {
  const seed = SOAK_SEEDS[i];
  const route = ROUTES_CYCLE[i];
  const runA = runSoakSeed(seed, route);
  const runB = runSoakSeed(seed, route);
  assert.equal(runA.hash, runB.hash, `T3: 2x SHA-256 determinism mismatch for seed ${seed}`);
  soakResults.push(runA);
  console.log(
    `  SOAK[${seed}] (${route}) = ${runA.hash} | ${runA.msPerStep} ms/step (${runA.elapsedMs}ms) | ` +
    `delta=${runA.maxConsDelta.toExponential(2)} | dyson=${runA.dysonCoveragePct}%/${runA.optimumCoveragePct}%`
  );
}
console.log(`PASS T3: 30-min x ${SOAK_SEEDS.length} seeds (${SOAK_TICKS} ticks/seed) soak: 0 NaN, exact mass conservation, 2x bit-identical SHA-256`);

// =========================================================================
// T4: Hostile space.planets save clamping, hydratePlanet DoS cap & relay origin
// =========================================================================
{
  const base = new NMBEngine(20261209);
  base.phase = 'accumulation';
  base.unlockSpaceSystem();
  const raw = JSON.parse(base.serialize());

  Object.assign(raw.space.planets['1'], {
    initialMass: -5000,
    remainingMass: -9999,
    energy: -999,
    energyCap: -100,
    playerLogicalMult: -500,
    coreHp: -500,
    coreMaxHp: -100,
    resCommon: -1e9,
    playerRelays: 1e9,
    playerCaches: 1e9,
    rivalRelays: 1e9,
    rivalCaches: 1e9,
    exhaustion: -50,
    shadeTimer: -99,
    jamTimer: -99,
    playerProbes: 1e12,
    playerSoldiers: 1e12,
    playerDirectors: 1e12
  });
  // Corrupt relays.nodes[0] (remove Home World node id === 0)
  raw.space.relays.nodes = raw.space.relays.nodes.filter(n => n.id !== 0);
  // Inject hostile numeric values in o2sLog & trialHistory
  raw.space.o2s.o2sLog = { '1': [{ tool: 'kinetic_rod', tick: -50, crustBurned: 1e308 }] };
  raw.space.dyson.trialHistory = [{ id: 'DYS-1', outcome: -5, eta: 1e308 }];

  const loaded = NMBEngine.safeLoad(JSON.stringify(raw));
  assert.ok(loaded, 'T4: hostile Space save must load cleanly');

  const rec1 = loaded.space.planets[1];
  assert.ok(rec1.initialMass >= 1, 'T4: initialMass >= 1');
  assert.ok(rec1.remainingMass >= 0 && rec1.remainingMass <= rec1.initialMass, 'T4: remainingMass in [0, initialMass]');
  assert.ok(rec1.energyCap >= 1 && rec1.energy >= 0 && rec1.energy <= rec1.energyCap, 'T4: energy in [0, energyCap]');
  assert.ok(rec1.playerLogicalMult >= 1, 'T4: playerLogicalMult >= 1');
  assert.ok(rec1.coreMaxHp >= 1 && rec1.coreHp >= 0 && rec1.coreHp <= rec1.coreMaxHp, 'T4: coreHp in [0, coreMaxHp]');
  assert.ok(rec1.resCommon >= 0, 'T4: resCommon >= 0');
  assert.ok(rec1.exhaustion >= 0 && rec1.exhaustion <= 1, 'T4: exhaustion in [0, 1]');
  assert.ok(rec1.shadeTimer >= 0 && rec1.jamTimer >= 0, 'T4: timers >= 0');
  assert.ok(rec1.playerRelays <= 64 && rec1.playerCaches <= 64, 'T4: player relays/caches capped <= 64');
  assert.ok(rec1.rivalRelays <= 64 && rec1.rivalCaches <= 64, 'T4: rival relays/caches capped <= 64');
  assert.ok(rec1.playerProbes >= 0 && rec1.playerProbes <= 1400, 'T4: playerProbes bounded');
  assert.ok(rec1.playerSoldiers + rec1.playerDirectors <= rec1.playerProbes, 'T4: soldiers + directors <= probes');

  // Verify relays.nodes[0] was restored to Home World (id === 0)
  assert.equal(loaded.space.relays.nodes[0].id, 0, 'T4: relays.nodes[0] must be Home World (id === 0)');
  assert.equal(loaded.space.relays.nodes[0].kind, 'home', 'T4: relays.nodes[0].kind must be home');

  // Verify o2sLog and trialHistory numeric fields were clamped
  assert.ok(loaded.space.o2s.o2sLog[1][0].tick >= 0 && loaded.space.o2s.o2sLog[1][0].crustBurned <= 1e12, 'T4: o2sLog clamped');
  assert.ok(loaded.space.dyson.trialHistory[0].outcome >= 0 && loaded.space.dyson.trialHistory[0].eta <= 1e12, 'T4: trialHistory clamped');

  // Direct defense-in-depth test of hydratePlanet cap even if record is mutated in memory
  loaded.space.planets[1].playerRelays = 999999;
  loaded.space.planets[1].playerCaches = 999999;
  const t0 = performance.now();
  loaded.requestPlanetFocus(1);
  const hydMs = performance.now() - t0;
  assert.ok(loaded.bivouacs.length <= 64, `T4: hydratePlanet capped bivouacs (${loaded.bivouacs.length} <= 64)`);
  assert.ok(loaded.caches.length <= 64, `T4: hydratePlanet capped caches (${loaded.caches.length} <= 64)`);
  assert.ok(hydMs < 50, `T4: hydratePlanet completed in ${hydMs.toFixed(2)}ms (< 50ms)`);
  console.log(`PASS T4: Hostile space.planets clamping, hydratePlanet DoS cap (${hydMs.toFixed(2)}ms), Home World relay invariant & log sanitization`);
}

// =========================================================================
// T5: R2 Challenger Regressions (finite coreHp, numClamp fallback clamping,
//     bodyState-absent Space reload, relay id:0 dedup & o2sLog key bounds)
// =========================================================================
{
  const eng = new NMBEngine(20261211);
  eng.phase = 'accumulation';
  eng.launched = true;
  eng.spaceTransition = {
    seed: 20261211,
    route: 'metabolic',
    crustMass: eng.initialPlanetMass,
    routeBonus: { id: 'metabolic', bonuses: ['intact_crust', 'prebuilt_mass_driver'] },
    archivedBlueprints: 0,
    holdoutList: []
  };
  eng.unlockSpaceSystem(eng.spaceTransition);
  eng.recordTerrestrialWarBurn(0, 3000);
  const burnedRem = eng.remainingPlanetMass;

  // 5a: Normal safeLoad must produce finite planets[0].coreHp & coreMaxHp >= 1
  const cleanLoaded = NMBEngine.safeLoad(eng.serialize());
  assert.ok(cleanLoaded, 'T5a: clean Space save loaded');
  const p0 = cleanLoaded.space.planets[0];
  assert.ok(Number.isFinite(p0.coreMaxHp) && p0.coreMaxHp >= 1, `T5a: coreMaxHp finite >= 1 (${p0.coreMaxHp})`);
  assert.ok(Number.isFinite(p0.coreHp) && p0.coreHp >= 0 && p0.coreHp <= p0.coreMaxHp, `T5a: coreHp finite in [0, coreMaxHp] (${p0.coreHp})`);

  // 5b: Coupled-bound numClamp fallback clamping + bodyState-absent reload + relay id:0 dedup + o2sLog bounds
  const hostile = JSON.parse(eng.serialize());
  delete hostile.space.bodyState;
  hostile.space.planets['1'].initialMass = 10;
  hostile.space.planets['1'].remainingMass = null;
  hostile.space.planets['1'].energyCap = 5;
  hostile.space.planets['1'].energy = null;
  hostile.space.planets['1'].coreMaxHp = 10;
  hostile.space.planets['1'].coreHp = null;
  hostile.space.relays.nodes.push({ id: 0, kind: 'relay', bodyId: 2, faction: 1, x: 0.5, y: 0.5, hp: 50, maxHp: 50, alive: true, range: 0.5 });
  hostile.space.o2s.o2sLog['-5'] = [{ tool: 'kinetic_rod', tick: 1 }];
  hostile.space.o2s.o2sLog['99999'] = [{ tool: 'kinetic_rod', tick: 1 }];

  const reloaded = NMBEngine.safeLoad(JSON.stringify(hostile));
  assert.ok(reloaded, 'T5b: hostile Space save loaded');
  const p1 = reloaded.space.planets[1];
  assert.ok(p1.remainingMass <= p1.initialMass, `T5b: numClamp fallback clamped remainingMass (${p1.remainingMass} <= ${p1.initialMass})`);
  assert.ok(p1.energy <= p1.energyCap, `T5b: numClamp fallback clamped energy (${p1.energy} <= ${p1.energyCap})`);
  assert.ok(p1.coreHp <= p1.coreMaxHp, `T5b: numClamp fallback clamped coreHp (${p1.coreHp} <= ${p1.coreMaxHp})`);
  assert.ok(Math.abs(reloaded.remainingPlanetMass - burnedRem) <= 1e-6, `T5b: bodyState-absent reload preserved burned remainingPlanetMass (${reloaded.remainingPlanetMass} vs ${burnedRem})`);
  assert.equal(reloaded.space.relays.nodes.filter(n => n.id === 0).length, 1, 'T5b: duplicate id:0 relay nodes deduplicated');
  assert.equal(reloaded.space.o2s.o2sLog['-5'], undefined, 'T5b: negative o2sLog body key rejected');
  assert.equal(reloaded.space.o2s.o2sLog['99999'], undefined, 'T5b: out-of-range o2sLog body key rejected');
  console.log('PASS T5: Finite coreHp, numClamp fallback clamping, bodyState-absent reload, relay dedup & o2sLog bounds');
}

console.log('ALL_M3_SOAK_MIGRATION_TESTS_PASS');
