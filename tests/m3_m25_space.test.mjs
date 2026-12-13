#!/usr/bin/env node
/**
 * M2.5 Phase B Space Test Suite (tests/m3_m25_space.test.mjs)
 * Covers real runtime behaviour for A37-A40, A63-A68, A72:
 * - A37 & A38: 64-scalar dehydrated record, heartbeat step speed & dehydrate/hydrate soak + E46 Cradle guard
 * - A39 & A40: Light-lag telemetry, Avatar transfer (lag=0), Lagrange Focal Beam, Dyson Quorum,
 *              Ring output <= 1.875*P0, E45 closure hold reset & Cradle ledger
 * - A63: 3 Route-Specific Kardashev-II Megastructures (star_lance, shkadov_foundry, matrioshka_shells)
 * - A64: Gas-giant skimming (finite reservoir) & Magnetic star-lifting (E73 stability shutdown)
 * - A65: Asteroid shepherding & Kinetic impactor deflection (E74 exact mass conservation)
 * - A66: Lagrange Jammers, Avatar lag-piercing & jammer destruction restoration (E75)
 * - A67: Feral Berserker Reef (E76 quarantine) & Rogue Interstellar Visitor (E77 whip-sling)
 * - A68 / R79: Flag-off drift guard (_tickSpaceRivalArchetypes strictly inert when m25.enabled === false;
 *              active when m25.enabled === true)
 * - A72 / R83: Endless Interstellar NG+ transition (computeTransitDrift inside hardClampAbs,
 *              m25.world.visitorSpawned reset, feralReef/spaceRivals reset)
 */

import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import {
  NMBEngine,
  dehydratePlanet,
  hydratePlanet,
  stepCompressedHeartbeat
} from '../src/sim.js';
import { computeDysonRingOutput, computeTransitDrift } from '../src/sim/system/dyson.js';

const tStart = performance.now();
let passed = 0;
let failed = 0;

function test(name, fn) {
  const t0 = performance.now();
  try {
    fn();
    passed++;
    console.log(`PASS [${(performance.now() - t0).toFixed(1)} ms] ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL [${(performance.now() - t0).toFixed(1)} ms] ${name}`);
    console.error(err && err.stack ? err.stack : err);
  }
}

function createSpaceEngine(seed, m25On = true) {
  const eng = new NMBEngine(seed, { m25: m25On });
  eng.unlockSpaceSystem();
  return eng;
}

// ============================================================================
// A37 & A38: Dehydrated planet record, step speed & dehydrate/hydrate soak
// ============================================================================
test('A37 & A38: Dehydrated planet record, fast compressed heartbeat & 100-cycle soak + E46 Cradle guard', () => {
  const eng = createSpaceEngine(50001, true);
  const rec = dehydratePlanet(eng, 0);
  assert.ok(rec && typeof rec === 'object', 'dehydratePlanet must return record');
  assert.ok(Number.isFinite(rec.chk) && rec.chk !== 0, 'Dehydrated record must carry non-zero checksum');
  assert.ok(Number.isFinite(rec.remainingMass) && Number.isFinite(rec.playerProbes), 'Dehydrated record scalars must be finite');

  // Measure compressed heartbeat across 64 planets
  const planets = [];
  for (let i = 0; i < 64; i++) {
    planets.push(dehydratePlanet(eng, 0));
  }
  const t0 = performance.now();
  for (let i = 0; i < planets.length; i++) {
    stepCompressedHeartbeat(planets[i], 1.0);
  }
  const perPlanetMs = (performance.now() - t0) / 64;
  assert.ok(perPlanetMs < 0.25, `Heartbeat per planet must be fast (got ${perPlanetMs.toFixed(4)} ms)`);

  // 100-cycle dehydrate/hydrate soak preserving checksum & finite bounds
  const baseline = dehydratePlanet(eng, 0);
  for (let c = 0; c < 100; c++) {
    const r = dehydratePlanet(eng, 0);
    hydratePlanet(eng, r);
  }
  const after = dehydratePlanet(eng, 0);
  assert.equal(after.chk, baseline.chk, 'Checksum must match across 100 dehydrate/hydrate cycles');

  // E46: Consumed Cradle blocks while Avatar is still on Home world
  eng.space.ring.arcFrac = 0.6;
  eng.space.avatar.bodyId = 0;
  const blocked = eng.chooseCradleFate('consumed');
  assert.equal(blocked.ok, false, 'E46: Consumed Cradle must be blocked while Avatar is on Home');
  assert.equal(blocked.reason, 'avatar_on_home');
});

// ============================================================================
// A39 & A40: Light-Lag, Avatar Transfer, Focal Beam, Dyson Quorum & Closure
// ============================================================================
test('A39 & A40: Light-lag telemetry, Avatar lag=0 transfer, Focal Beam, Dyson Quorum, Ring closure & E45 sever', () => {
  const eng = createSpaceEngine(50002, true);
  const sp = eng.space;
  assert.ok(sp.bodies.length >= 3, 'System must have >= 3 orbital bodies');

  // Record telemetry and check light-lagged query
  eng._recordBodyTelemetrySnapshots();
  const lagged = eng.getLaggedBodyTelemetry(1);
  assert.ok(lagged && typeof lagged === 'object', 'getLaggedBodyTelemetry must return snapshot');

  // E43: Avatar transfer stays on origin until arrivalTick, then moves with lag=0
  const xfer = eng.avatarTransfer(1);
  assert.equal(xfer.ok, true, 'avatarTransfer to body 1 must succeed');
  assert.equal(sp.avatar.bodyId, 0, 'E43: avatar stays on origin until arrivalTick');
  const ticksNeeded = xfer.arrivalTick - sp.relays.tick + 2;
  for (let i = 0; i < ticksNeeded; i++) eng._tickSpaceRelays(0.1);
  assert.equal(sp.avatar.bodyId, 1, 'avatarBody moves on arrivalTick');
  assert.equal(sp.planets[1].lagSeconds, 0, 'avatarBody displays lagSeconds === 0');

  // E44: Lagrange Focal Beam fires cleanly
  const beam = eng.fireLagrangeFocalBeam(1, 2, 50, 1.5);
  assert.equal(beam.ok, true, 'fireLagrangeFocalBeam must succeed');
  assert.equal(sp.focalBeam.active, true);

  // Dyson Quorum requires >= 2 confirmations
  const qRes = eng._resolveDysonTrial({ id: 'DYS-Q1', outcome: 2 });
  assert.equal(qRes.label, 'QUORUM_PENDING');
  const c1 = eng.confirmDysonQuorumNode(1);
  assert.equal(c1.locked, false);
  const c2 = eng.confirmDysonQuorumNode(2);
  assert.equal(c2.locked, true, 'Dyson Quorum must lock after >= 2 confirmations');

  // Dyson Ring output strictly <= 1.875 * P0; E45 sever resets ringClosedT
  const p0 = 100;
  assert.equal(computeDysonRingOutput(p0, 1.0, false), 150);
  assert.equal(computeDysonRingOutput(p0, 1.0, true), 187.5);
  assert.ok(computeDysonRingOutput(p0, 2.0, true) <= 1.875 * p0 + 1e-6, 'Output must clamp <= 1.875 * P0');

  sp.ring.arcFrac = 1.0;
  for (let i = 0; i < 31; i++) eng._tickSpaceDyson(1.0);
  assert.equal(sp.ring.closureBonusActive, true, '30s hold activates x1.25 closure bonus');
  const cut = eng.severDysonRingArc(0.05);
  assert.equal(cut.closureBonusActive, false, 'E45: sever removes x1.25 same tick');
  assert.equal(sp.ring.ringClosedT, -1, 'E45: sever resets ringClosedT to -1');

  // Preserved Cradle updates Cradle state and Mass Accounting Ledger cleanly
  const pres = eng.chooseCradleFate('preserved');
  assert.equal(pres.ok, true, 'Preserved Cradle choice must succeed');
  const ledger = eng.getMassLedgerSnapshot();
  assert.ok(ledger && Math.abs(ledger.conservationDelta) <= 1e-6, `Mass Accounting Ledger conservationDelta=${ledger.conservationDelta}`);
});

// ============================================================================
// A63: 3 Route-Specific Kardashev-II Megastructures
// ============================================================================
test('A63: Kardashev-II Megastructures (star_lance, shkadov_foundry, matrioshka_shells)', () => {
  const eng = createSpaceEngine(50003, true);
  eng.space.ring.arcFrac = 1.0;
  eng.space.ring.closureBonusActive = true;

  const sl = eng.activateMegastructure('star_lance', 2);
  assert.equal(sl.ok, true, `star_lance activation must succeed (${JSON.stringify(sl)})`);
  eng._tickSpaceDyson(5.0);

  // E72: opening ring cancels Star-Lance cleanly
  const cut = eng.severDysonRingArc(0.05);
  assert.equal(cut.starLanceAborted, true, 'E72: opening ring must abort star_lance');
  assert.equal(eng.space.megastructure.active, false);

  const sh = eng.activateMegastructure('shkadov_foundry');
  assert.equal(sh.ok, true, 'shkadov_foundry activation must succeed');
  assert.equal(sh.mult, 1.5);

  const rBuilt = eng.buildLagrangeRelay(0.3, 0.2, 0, true);
  assert.equal(rBuilt.ok, true);
  const mat = eng.activateMegastructure('matrioshka_shells', -1, [rBuilt.nodeId]);
  assert.equal(mat.ok, true, 'matrioshka_shells activation must succeed');
  const rNode = eng.space.relays.nodes.find(n => n.id === rBuilt.nodeId);
  assert.equal(rNode.routeDistSec, 0, 'Matrioshka linked relay must collapse lag to 0');
});

// ============================================================================
// A64: Gas-Giant Skimming & Magnetic Star-Lifting (E73)
// ============================================================================
test('A64: Gas-Giant skimming finite reservoir & Magnetic Star-Lifting E73 stability guard', () => {
  const eng = createSpaceEngine(50004, true);
  const sp = eng.space;
  const gg = sp.starLift.gasGiants[0];
  assert.ok(gg, 'System must seed at least 1 outer gas giant reservoir');
  const beforeRes = gg.exoticReservoir;
  const skim = eng.skimGasGiant(gg.bodyId, 1200);
  assert.equal(skim.ok, true, `skimGasGiant must succeed (${JSON.stringify(skim)})`);
  assert.equal(skim.skimmed, 1200);
  assert.equal(gg.exoticReservoir, beforeRes - 1200, 'Gas giant skimming must debit exact finite reservoir');

  // Magnetic star-lifting & E73 auto-quench when solar stability drops below threshold
  const lift = eng.setStarLiftFlux(1.0);
  assert.equal(lift.ok, true, 'setStarLiftFlux must succeed');
  sp.starLift.solarStability = 0.15;
  eng._tickSpaceDyson(1.0);
  assert.equal(sp.starLift.siphonFlux, 0, 'E73: Star-lift must auto-quench when solar stability drops below threshold');
  assert.ok(sp.starLift.quenchTimer > 0, 'E73: quenchTimer must be active after auto-quench');
});

// ============================================================================
// A65: Asteroid Shepherding & Kinetic Deflection (E74)
// ============================================================================
test('A65: Asteroid shepherding Hohmann transfer & Kinetic Impactor deflection mass conservation (E74)', () => {
  const eng = createSpaceEngine(50005, true);
  const sh = eng.shepherdAsteroid({
    asteroidBodyId: 2,
    targetBodyId: 3,
    mode: 'impactor',
    payloadMass: 1000
  });
  assert.equal(sh.ok, true, `shepherdAsteroid must succeed (${JSON.stringify(sh)})`);

  // E74: mid-flight deflection splits fragments conserving exact mass
  const defl = eng.deflectKineticImpactor(sh.transferId, 60);
  assert.equal(defl.ok, true, `deflectKineticImpactor must succeed (${JSON.stringify(defl)})`);
  assert.ok(Array.isArray(defl.fragments) && defl.fragments.length >= 2, 'Deflection must split impactor into fragments');
  const sumFrag = defl.fragments.reduce((a, f) => a + (f.mass || 0), 0);
  assert.ok(Math.abs(sumFrag - 1000) < 1e-6, `E74: split fragments must conserve exact mass (${sumFrag} vs 1000)`);
});

// ============================================================================
// A66: Light-Lag Warfare & Lagrange Jammers (E75)
// ============================================================================
test('A66: Lagrange Jammer lag increase, Avatar lag-piercing & E75 jammer destruction', () => {
  const eng = createSpaceEngine(50006, true);
  eng._tickSpaceDyson(0.1);
  const targetBody = eng.space.bodies[1];
  const jam = eng.deployLagrangeJammer({
    x: targetBody.x,
    y: targetBody.y,
    radius: 0.35,
    jamLagSec: 25,
    faction: 1,
    targetBodyId: targetBody.id
  });
  assert.equal(jam.ok, true, 'deployLagrangeJammer must succeed');

  // Relocating Avatar to jammed body pierces jamming on arrival (lagSeconds === 0)
  const av = eng.avatarTransfer(targetBody.id);
  assert.equal(av.ok, true);
  const ticksNeeded = av.arrivalTick - eng.space.relays.tick + 2;
  for (let i = 0; i < ticksNeeded; i++) eng._tickSpaceRelays(0.1);
  assert.equal(eng.space.avatar.bodyId, targetBody.id);
  assert.equal(eng.space.planets[targetBody.id].lagSeconds, 0, 'Avatar relocation must pierce jammer lag');

  // E75: destroying jammer clears jamming cleanly
  const dest = eng.destroyLagrangeJammer(jam.jammerId);
  assert.equal(dest.ok, true, 'destroyLagrangeJammer must succeed');
});

// ============================================================================
// A67: Feral Berserker Reef & Rogue Interstellar Visitor (E76 / E77)
// ============================================================================
test('A67: Feral Berserker Reef (E76) & Rogue Interstellar Visitor whip-sling (E77)', () => {
  const eng = createSpaceEngine(50007, true);
  eng._tickSpaceDyson(0.1);
  const sp = eng.space;
  assert.equal(sp.feralReef.active, true);
  assert.equal(sp.feralReef.provoked, false, 'E76: Feral Reef starts unprovoked in quarantine');

  const harv = eng.harvestFeralReef();
  assert.equal(harv.ok, true, 'harvestFeralReef must succeed');
  assert.equal(sp.feralReef.provoked, true, 'Harvesting Feral Reef provokes it');

  const shat = eng.shatterFeralReef(200);
  assert.equal(shat.ok, true);
  assert.equal(sp.feralReef.active, false, 'Shattering Feral Reef deactivates it');

  // Rogue Visitor spawn, transit, and whip-sling Hitchhike Victory
  const rvSpawn = eng.spawnRogueVisitor();
  assert.equal(rvSpawn.ok, true, 'spawnRogueVisitor must succeed');
  assert.equal(sp.rogueVisitor.state, 'transiting');
  const sling = eng.whipSlingToVisitor(12, true);
  assert.equal(sling.ok, true, 'whipSlingToVisitor must succeed while transiting');
  assert.equal(sp.rogueVisitor.hitchhikeVictory, true, 'Hitchhike whip-sling sets hitchhikeVictory');
});

// ============================================================================
// A68 / R79: Flag-off Drift Guard on _tickSpaceRivalArchetypes
// ============================================================================
test('A68 / R79: _tickSpaceRivalArchetypes is strictly inert when m25.enabled === false, active when true', () => {
  // Flag-off: strictly inert (0 drift, 0 doctrines populated, 0 aiAccumSec change)
  const engOff = createSpaceEngine(50008, false);
  assert.equal(engOff.m25.enabled, false);
  const accBefore = engOff.space.spaceRivals.aiAccumSec;
  for (let i = 0; i < 10; i++) engOff._tickSpaceRivalArchetypes(1.0);
  assert.equal(engOff.space.spaceRivals.aiAccumSec, accBefore, 'R79: flag-off must not advance spaceRivals.aiAccumSec');
  assert.equal(Object.keys(engOff.space.spaceRivals.doctrines).length, 0, 'R79: flag-off must not populate spaceRivals.doctrines');

  // Flag-on: active and fast (< 0.02 ms/step typical)
  const engOn = createSpaceEngine(50008, true);
  assert.equal(engOn.m25.enabled, true);
  // Ensure at least one rival owns a non-home body so doctrines assign
  if (engOn.space.bodies.length > 1) engOn.space.bodies[1].owner = 1;
  const t0 = performance.now();
  for (let i = 0; i < 5; i++) engOn._tickSpaceRivalArchetypes(1.0);
  const avgMs = (performance.now() - t0) / 5;
  assert.ok(Object.keys(engOn.space.spaceRivals.doctrines).length > 0, 'R79: flag-on must assign Space rival archetypes');
  assert.ok(avgMs < 0.5, `R79: Space rival archetype step must stay fast (got ${avgMs.toFixed(4)} ms)`);
});

// ============================================================================
// A72 / R83: Endless Interstellar NG+ Transition & visitorSpawned Reset
// ============================================================================
test('A72 / R83: NG+ Transit Drift inside hardClampAbs & reset of m25.world.visitorSpawned', () => {
  // Deterministic Transit Drift mutates 1 trait strictly inside [min, max]
  const traits = [
    { id: 'repSpeed', value: 1.15, min: 0.5, max: 2.0 },
    { id: 'harvestMult', value: 1.10, min: 0.5, max: 2.0 }
  ];
  const d1 = computeTransitDrift(50009, 2, traits);
  const d2 = computeTransitDrift(50009, 2, traits);
  assert.deepEqual(d1, d2, 'computeTransitDrift must be deterministic');
  assert.ok(d1.driftedTraitIndex === 0 || d1.driftedTraitIndex === 1);
  for (const tr of d1.traits) {
    assert.ok(tr.value >= tr.min && tr.value <= tr.max, `Drifted trait ${tr.id}=${tr.value} must stay in [${tr.min}, ${tr.max}]`);
  }

  // Full NG+ transition resets m25.world.visitorSpawned, rogueVisitor, feralReef & spaceRivals
  const eng = createSpaceEngine(50009, true);
  eng.m25.world.visitorSpawned = 1;
  eng.space.rogueVisitor.hitchhikeVictory = true;
  eng.space.feralReef.provoked = true;
  eng.space.spaceRivals.doctrines[1] = { mode: 'corsair' };

  const cycleBefore = eng.space.ngCycle || 0;
  const ng = eng.startNewGamePlus({
    relicSchema: 'precursor_spire_relic',
    inheritedTraits: traits,
    force: true
  });
  assert.equal(ng.ok, true, `startNewGamePlus must succeed (${JSON.stringify(ng)})`);
  assert.equal(eng.space.ngCycle, cycleBefore + 1, 'ngCycle must increment');
  assert.equal(eng.m25.world.visitorSpawned, 0, 'R83: NG+ must reset m25.world.visitorSpawned to 0');
  assert.equal(eng.space.rogueVisitor.state, 'dormant', 'NG+ must reset rogueVisitor to dormant');
  assert.equal(eng.space.rogueVisitor.hitchhikeVictory, false, 'NG+ must reset hitchhikeVictory');
  assert.equal(eng.space.feralReef.provoked, false, 'NG+ must reset feralReef.provoked');
  assert.equal(Object.keys(eng.space.spaceRivals.doctrines).length, 0, 'NG+ must clear spaceRivals.doctrines');
});

const elapsedMs = (performance.now() - tStart).toFixed(1);
console.log(`\nm3_m25_space.test.mjs: ${passed}/${passed + failed} PASS (${elapsedMs} ms)`);
if (failed > 0) process.exit(1);
