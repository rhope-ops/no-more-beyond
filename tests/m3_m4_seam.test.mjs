// Phase C acceptance A92 (Phase B M3 dehydration + live Dyson flux seam). Plan: docs/specs/phase-c-test-plan.md.
// Run: node tests/m3_m4_seam.test.mjs
import { createRunner, assert, GAME } from './m4_harness.mjs';

const { test, run } = createRunner('tests/m3_m4_seam.test.mjs');

test('A92-00', 'M3 seam default: Phase B space API still exports and GAME.m4 is not true (0 regression baseline)', 'C3', null, async () => {
  const sys = await import('../src/sim/system/state.js');
  assert.equal(typeof sys.computeSystemRecordHash, 'function');
  assert.notEqual(GAME.m4, true);
});

test('A92-01', 'all 8 reserved M3 scalars round-trip bit-identically through dehydrate and rehydrate', 'C3', ['M4_SEAM_SCALARS', 'dehydrateM4', 'rehydrateM4'], (M4) => {
  // TODO(open question Q11): the spec lists "8 scalars (scale, tierHist[5] packed, capacitorReserve, lightIndependence)":
  // 1 + 5 + 1 + 1 = 8 only if tierHist counts as 5. Test asserts 8 slots with tierHist as 5 of them.
  assert.equal(M4.M4_SEAM_SCALARS.length, 8);
  const rec = { scale: 1, tierHist: [40, 20, 10, 4, 1], capacitorReserve: 12.5, lightIndependence: 0.25 };
  const dry = M4.dehydrateM4(rec);
  const back = M4.rehydrateM4(dry);
  assert.deepEqual(back, rec);
  const dry2 = M4.dehydrateM4(back);
  assert.equal(Buffer.compare(Buffer.from(new Float64Array(dry).buffer), Buffer.from(new Float64Array(dry2).buffer)), 0, 'bit-identical');
});

test('A92-02', 'dehydrated world evaluates the same Regional Coherence Tax as a live one', 'C3', ['dehydrateM4', 'rehydrateM4', 'regionalTax'], (M4) => {
  const rec = { scale: 0, tierHist: [90, 5, 3, 1, 0], capacitorReserve: 4, lightIndependence: 0.5 };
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

test('A92-04', 'frozen Space extras (Feral Reef, Rogue Visitor, Lagrange Jammers) stay gated off until Dyson and Star-Lifting feed Flux', 'C3', ['spaceExtrasEnabled'], (M4) => {
  const off = M4.spaceExtrasEnabled({ dysonWiredToFlux: false, starLiftingWiredToFlux: false });
  for (const k of ['feralReef', 'rogueVisitor', 'lagrangeJammers']) assert.equal(off[k], false, k);
  const on = M4.spaceExtrasEnabled({ dysonWiredToFlux: true, starLiftingWiredToFlux: true });
  for (const k of ['feralReef', 'rogueVisitor', 'lagrangeJammers']) assert.equal(on[k], true, k);
  // TODO(open question Q12): "until green" is ambiguous: gate by wiring (asserted here) or by the wave C3 exit gate.
});

run();
