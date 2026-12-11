import assert from 'node:assert/strict';
import {
  NMBEngine,
  M25_CONTACT_HARVEST_R, M25_ACTIVE_OVERRIDES, M25_RETIRED_OVERRIDES,
  CELLFX_QUARRY_COVER,
  packPlasmid, unpackPlasmid, initM25PresenceState,
  getQuarryRimAngle, canContactHarvest, excavateQuarryCell,
  rebuildDoctrineDistanceField, emitDoctrineWave, getEffectiveDoctrineAtCell,
  isOverrideAllowedM25, computeUnifiedBandwidth, stepFocalCoherenceTick,
  stepQuorumLockdownNode, stepArchiveInterestWindow, tryTransferPlasmid, clearPlasmidsOnRecession,
  worldToFlowCell
} from '../src/sim.js';

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  const ms = (performance.now() - t0).toFixed(1);
  console.log(`[PASS] ${name} (${ms}ms)`);
  passed++;
}

test('A54h-01 R65 Contact Mining (<= 0.0045), hash rim angle (E61), quarry floor >= -0.015 (E60) & traceMu debit', () => {
  assert.equal(M25_CONTACT_HARVEST_R, 0.0045);
  assert.equal(canContactHarvest(0.0040, 0), true);
  assert.equal(canContactHarvest(0.0125, 0), false, 'M1 distance harvesting 0.0125 must be rejected');
  assert.equal(canContactHarvest(0.0060, 10), true, 'E61: rim expands smoothly with quarry depth');

  const a1 = getQuarryRimAngle(17);
  const a2 = getQuarryRimAngle(18);
  assert.notEqual(a1, a2, 'Hash rim angles distribute probes without neighbor scans');

  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = initM25PresenceState(65535);
  const wx = eng.bivouacs[0].x;
  const wy = eng.bivouacs[0].y;
  const c = worldToFlowCell(wx, wy);

  // Coastal test: set base height near coast (h = -0.01) -> quarry floor must clamp >= -0.015 (strictly above SEA = -0.02!)
  const fx = c % 64, fy = (c / 64) | 0;
  const gIdx = Math.min(191, fy * 4 + 2) * 256 + Math.min(255, fx * 4 + 2);
  eng._geoGrid[gIdx] = -0.01;
  eng.m25.traceMu.fill(1000);
  const traceBefore = eng.m25.traceMu.reduce((s, v) => s + v, 0);

  let res;
  for (let i = 0; i < 10; i++) res = excavateQuarryCell(eng, wx, wy, 1);
  assert.equal(res.depth, 10);
  assert.ok(res.floorH >= -0.015, `E60: quarry floor ${res.floorH} must stay >= -0.015 (above SEA -0.02)`);
  assert.ok((eng.m25.presence.cellFx[c] & CELLFX_QUARRY_COVER) !== 0, 'depth >= 4 must set quarry cover/shelter flag');
  const traceAfter = eng.m25.traceMu.reduce((s, v) => s + v, 0);
  assert.ok(traceAfter < traceBefore, 'depth >= 8 must debit finite cell traceMu (0 minted mass)');
});

test('A43-01 R45 Cognitive Propagation Wave exact integer arrival, Solar Storm & rapid-click lockout (E50)', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = initM25PresenceState(65535);
  rebuildDoctrineDistanceField(eng, 0, [{ x: 0.0, y: 0.0 }]);

  const e1 = emitDoctrineWave(eng, 0, 8, 100); // Bold/Field = 8
  assert.equal(e1.emitted, true);
  assert.equal(e1.T_ticks, 65);

  // Rapid click during 80-tick lockout -> overwrites docPending (E50)
  const e2 = emitDoctrineWave(eng, 0, 0, 110);
  assert.equal(e2.emitted, false);
  assert.equal(e2.pending, true);
  assert.equal(eng.m25.presence.docPending[0], 0);

  // Re-clicking active doctrine cancels pending
  const e3 = emitDoctrineWave(eng, 0, 8, 115);
  assert.equal(e3.cancelled, true);
  assert.equal(eng.m25.presence.docPending[0], 255);

  // Wave reaches Core cell immediately at tick 100, far cell after T_ticks
  const coreCell = worldToFlowCell(0.0, 0.0);
  const farCell = worldToFlowCell(0.95, 0.80);
  assert.equal(getEffectiveDoctrineAtCell(eng, 0, coreCell, 100), 8);
  assert.equal(getEffectiveDoctrineAtCell(eng, 0, farCell, 165), 8);

  // Solar storm extends T_ticks by 1.5x (<= 120)
  eng.weather.solarStormTimer = 10;
  const e4 = emitDoctrineWave(eng, 0, 2, 200);
  assert.equal(e4.emitted, true);
  assert.equal(e4.T_ticks, 97); // floor(65 * 3 / 2)
});

test('A44-01 R46-R47 Override pruning, Unified Bandwidth, Focal Charge Q & split off-caste cap (E53)', () => {
  assert.equal(M25_ACTIVE_OVERRIDES.length, 2);
  assert.equal(isOverrideAllowedM25('cannibalize'), true);
  assert.equal(isOverrideAllowedM25('decapitation'), true);
  for (const r of M25_RETIRED_OVERRIDES) assert.equal(isOverrideAllowedM25(r), false);

  // Reduces bit-exact to M1 Delegation when FC & Avatar off
  const m1Bw = computeUnifiedBandwidth(0.30, false, 0.11, 0, false, false);
  assert.ok(Math.abs(m1Bw.A - 0.70) < 1e-9);
  assert.equal(m1Bw.lambda, 0);

  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = initM25PresenceState(65535);
  const pr = eng.m25.presence;
  pr.fcActive[0] = 1;
  pr.fcRadius[0] = 0.22;
  pr.fcQ[0] = 5;

  // Peaceful Core parking drains 3/tick -> hits 0 in 2 ticks and triggers 60-tick tail (E53)
  const s1 = stepFocalCoherenceTick(eng, 0, 0, 0.02, false);
  assert.equal(s1.combatOffCasteCap, 0.30, 'R30: combat off-caste cap stays strictly 0.30 inside FC');
  assert.ok(s1.nonCombatOffCasteCap > 0.30 && s1.nonCombatOffCasteCap <= 0.60);
  const s2 = stepFocalCoherenceTick(eng, 0, 0, 0.02, false);
  assert.equal(s2.Q, 0);
  assert.equal(pr.fcActive[0], 0, 'E53: Q==0 forces FC release');
  assert.equal(pr.fcTailTicks[0], 60, 'E53: 6 s bandwidth tail applied');
});

test('A31-01 & A30-01 R52 Quorum Lockdown, Logistic Archive Interest (<= 0.20) & R53 Plasmids (E40/E48)', () => {
  const pr = initM25PresenceState(1024);

  // Quorum Lockdown duty cycle <= 31% (200 active, 450 refractory)
  const lk = stepQuorumLockdownNode(pr, 0, 12, 10);
  assert.equal(lk.locked, true);
  assert.equal(lk.defMult, 1.25);
  assert.equal(lk.haulMult, 0.50);
  assert.equal(lk.repPaused, true);

  // Archive Interest stays <= 0.20 (standard), 0.25 (preserved), 0.10 (consumed) over 200 windows
  for (let w = 0; w < 200; w++) stepArchiveInterestWindow(pr, 0, 0.40, 'none');
  assert.ok(pr.archiveInterest[0] <= 0.200001 && pr.archiveInterest[0] > 0.19);
  for (let w = 0; w < 50; w++) stepArchiveInterestWindow(pr, 1, 0.40, 'preserved');
  assert.ok(pr.archiveInterest[1] <= 0.250001 && pr.archiveInterest[1] > 0.20);
  stepArchiveInterestWindow(pr, 0, 0.05, 'none'); // u < 0.10 halves A
  assert.ok(pr.archiveInterest[0] <= 0.105);

  // Plasmids: E40 CHAIN blocked, Trophallaxis contact transfers gen+1, Recession clears all
  pr.plas[10] = packPlasmid(3, 0, 0);
  pr.plasTTL[10] = 90;
  assert.equal(tryTransferPlasmid(pr, 10, 11, 0, true, false, false, 0.01), false, 'E40: CHAIN blocked');
  assert.equal(tryTransferPlasmid(pr, 10, 11, 0, false, false, false, 0.01), true, 'Valid contact transfer');
  assert.equal(unpackPlasmid(pr.plas[11]).gen, 1);
  clearPlasmidsOnRecession(pr);
  assert.equal(pr.plas[11], 0, 'Recession clears all plasmids');
});

console.log(`ALL_M25_A50C_TESTS_PASS (${passed}/${passed})`);
