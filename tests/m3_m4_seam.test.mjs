// Phase C acceptance A92 (Phase B M3 dehydration + live Dyson flux seam). Plan: docs/specs/phase-c-test-plan.md.
// Run: node tests/m3_m4_seam.test.mjs
import { createRunner, assert, GAME } from './m4_harness.mjs';

const { test, run } = createRunner('tests/m3_m4_seam.test.mjs');

test('A92-00', 'M3 seam default: Phase B space API still exports and GAME.m4 is not true (0 regression baseline)', 'C3', null, async () => {
  const sys = await import('../src/sim/system/state.js');
  assert.equal(typeof sys.computeSystemRecordHash, 'function');
  assert.notEqual(GAME.m4, true);
});

test('A92-01', 'all 8 reserved M3 scalars (7 single values + tierHist[5], Q11) round-trip bit-identically through dehydrate and rehydrate', 'C3', ['M4_SEAM_SCALARS', 'dehydrateM4', 'rehydrateM4'], (M4) => {
  // Q11 (DECIDED 2026-12-12): tierHist[5] counts as 1 scalar (7 single values + tierHist[5] = 8).
  assert.equal(M4.M4_SEAM_SCALARS.length, 8);
  const rec = {
    scale: 1,
    tierHist: [40, 20, 10, 4, 1],
    capacitorReserve: 12.5,
    lightIndependence: 0.25,
    sysOcclusion: 0.3,
    lStar: 0.85,
    coherenceCapacity: 3.5,
    quota: 65536
  };
  const dry = M4.dehydrateM4(rec);
  const back = M4.rehydrateM4(dry);
  assert.deepEqual(back, rec);
  const dry2 = M4.dehydrateM4(back);
  assert.equal(Buffer.compare(Buffer.from(new Float64Array(dry).buffer), Buffer.from(new Float64Array(dry2).buffer)), 0, 'bit-identical');
});

test('A92-02', 'dehydrated world evaluates the same Regional Coherence Tax as a live one', 'C3', ['dehydrateM4', 'rehydrateM4', 'regionalTax'], (M4) => {
  const rec = { scale: 0, tierHist: [90, 5, 3, 1, 0], capacitorReserve: 4, lightIndependence: 0.5, sysOcclusion: 0, lStar: 1, coherenceCapacity: 2, quota: 80 };
  const args = { quota: 80, coherenceCapacity: 2, kappa: 0.5, gamma: 1.35 };
  const live = M4.regionalTax({ tierCount: rec.tierHist, ...args });
  const dry = M4.regionalTax({ tierCount: M4.rehydrateM4(M4.dehydrateM4(rec)).tierHist, ...args });
  assert.equal(dry, live);
});

test('A92-03', 'Star-Lifting lowers L_star; Dyson coverage raises sysOcclusion per world; Shade Arrays share the R97 Flux', 'C3', ['applyStarLifting', 'applyDysonCoverage', 'fluxAt'], (M4) => {
  const star = { lStar: 1.0 };
  const lifted = M4.applyStarLifting(star, { lifted: 0.2 });
  assert.ok(lifted.lStar < star.lStar);
  const worldA = { sysOcclusion: 0 }, worldB = { sysOcclusion: 0 };
  const a = M4.applyDysonCoverage(worldA, { coverage: 0.3 });
  const b = M4.applyDysonCoverage(worldB, { coverage: 0.0 });
  assert.ok(a.sysOcclusion > b.sysOcclusion, 'coverage writes into sysOcclusion of that world only');
  assert.equal(worldB.sysOcclusion, 0);
  const geom = { sunGeom: 1, occluders: [], reflectors: [] };
  const fluxLive = M4.fluxAt({ lStar: lifted.lStar, sysOcclusion: a.sysOcclusion, ...geom });
  const fluxShade = M4.fluxAt({ lStar: lifted.lStar, sysOcclusion: a.sysOcclusion, ...geom, shadeArray: true });
  assert.equal(fluxShade, fluxLive, 'Shade Arrays go through the same Flux function');
  assert.ok(fluxLive < M4.fluxAt({ lStar: 1, sysOcclusion: 0, ...geom }), 'building toward Dyson dims the world');
});

test('A92-04', 'frozen Space extras (Feral Reef, Rogue Visitor, Lagrange Jammers) stay gated off until Dyson/Star-Lifting feed Flux and C3 exit gate is green (Q12)', 'C3', ['spaceExtrasEnabled'], (M4) => {
  const off = M4.spaceExtrasEnabled({ dysonWiredToFlux: false, starLiftingWiredToFlux: false, waveC3Green: false });
  for (const k of ['feralReef', 'rogueVisitor', 'lagrangeJammers']) assert.equal(off[k], false, k);
  const gateOff = M4.spaceExtrasEnabled({ dysonWiredToFlux: true, starLiftingWiredToFlux: true, waveC3Green: false });
  for (const k of ['feralReef', 'rogueVisitor', 'lagrangeJammers']) assert.equal(gateOff[k], false, `${k} stays gated until C3 exit gate`);
  const on = M4.spaceExtrasEnabled({ dysonWiredToFlux: true, starLiftingWiredToFlux: true, waveC3Green: true });
  for (const k of ['feralReef', 'rogueVisitor', 'lagrangeJammers']) assert.equal(on[k], true, k);
});

test('A92-05', 'live M4 engine: dehydratePlanet/stepCompressedHeartbeat/hydratePlanet seam, Dyson/Star-Lifting Flux coupling, and frozen Space extras gate', 'C3', ['dehydrateM4', 'rehydrateM4', 'regionalTax', 'spaceExtrasEnabled'], async (M4) => {
  const { NMBEngine } = await import('../src/sim.js');
  const { dehydratePlanet, hydratePlanet, stepCompressedHeartbeat } = await import('../src/sim/system/heartbeat.js');
  const eng = new NMBEngine(20261209, { m4: true });
  eng.unlockSpaceSystem({ earlyLaunch: false, crustMass: eng.remainingPlanetMass });
  // Before Dyson tick wires Flux, frozen Space extras are blocked under m4
  assert.equal(eng.harvestFeralReef().reason, 'space_extras_frozen');
  assert.equal(eng.spawnRogueVisitor().reason, 'space_extras_frozen');
  assert.equal(eng.deployLagrangeJammer({}).reason, 'space_extras_frozen');

  // Star-Lifting + Dyson coverage write live into L_star and sysOcclusion
  eng.space.dyson.starLiftedMass = eng.space.dyson.starTargetMass * 0.25;
  eng.space.ledger.dysonInvestedMass = eng.space.dyson.starTargetMass * 0.30;
  eng._tickSpaceDyson(0.5);
  assert.ok(eng.m4.lStarBase < 1.0, 'live Star-Lifting lowers m4.lStarBase');
  assert.ok(eng.m4.sysOcclusion > 0, 'live Dyson coverage raises m4.sysOcclusion');
  assert.equal(eng.harvestFeralReef().ok, true, 'Feral Reef unlocks once Dyson & Star-Lifting feed Flux');

  // Live dehydrate -> stepCompressedHeartbeat -> hydrate preserves 8 M4 scalars & identical Regional Tax
  eng.m4.swarmScale = 'condensed';
  eng.m4.capacitorReserve = 9.5;
  eng.m4.lightIndependence = 0.4;
  const rec = dehydratePlanet(eng, 0);
  assert.ok(Array.isArray(rec.m4Seam) && rec.m4Seam.length === 12, 'm4Seam attached on M4 engine');
  const seam = M4.rehydrateM4(rec.m4Seam);
  const expectedTax = M4.regionalTax({ tierCount: seam.tierHist, quota: seam.quota, coherenceCapacity: seam.coherenceCapacity });
  stepCompressedHeartbeat(rec, 1.0, { tickSeq: 10 });
  assert.equal(rec.m4RegionalTax, expectedTax, 'dehydrated heartbeat evaluates identical Regional Coherence Tax');
  assert.ok(Number.isFinite(rec.m4Flux) && rec.m4Flux >= 0, 'dehydrated heartbeat evaluates R97/R104 Flux');

  // Hydrate back into engine restores M4 seam fields
  eng.m4.swarmScale = 'swarm';
  eng.m4.capacitorReserve = 0;
  hydratePlanet(eng, 0, rec);
  assert.equal(eng.m4.swarmScale, 'condensed');
  assert.equal(eng.m4.capacitorReserve, 9.5);
  assert.equal(eng.m4.lightIndependence, 0.4);
});

run();
