import assert from 'node:assert/strict';
import { NMBEngine } from '../src/sim.js';
import {
  ENDOSPORE_MAX, SPORE_FREE, SPORE_FLIGHT, SPORE_DORMANT,
  ECOTYPE_NONE, ECOTYPE_DEEP_EXCAVATOR, ECOTYPE_CRYO_HARDENED, ECOTYPE_ABYSSAL_SKIMMER,
  M25_LINEAGES,
  initM25EnginesState,
  resetMycelialLeachWindow,
  stepMycelialLeachBlock,
  verifyPlanetMassLedger,
  launchEndospore,
  stepEndospores,
  claimOrbitalRock,
  attemptMyceliaMigration,
  formatMutatorSeed,
  parseMutatorSeed,
  createReplayRecorder,
  recordReplayInput,
  validateReplayPayload,
  seedAbyssalThermalVents,
  harvestAbyssalVent,
  resolveRegionalEcotype,
  stepRogueSchismCheck
} from '../src/sim/m25_engines.js';

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  const ms = (performance.now() - t0).toFixed(1);
  console.log(`[PASS] ${name} (${ms}ms)`);
  passed++;
}

test('A31-01 R50 Mycelial Crust-Digestion, Window Caps & P6 Unified Planet Mass Conservation', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.engines = initM25EnginesState(16);

  // Prepare deterministic block 5, tier 0 (Rare): 5000 mu
  const b5t0 = 5 * 3 + 0;
  eng.m25.traceMu[b5t0] = 5000;
  eng.m25.trace0Mu[b5t0] = 5000;

  // Negative/zero/NaN inputs never mint mass or return NaN
  assert.equal(stepMycelialLeachBlock(null, 0, 5, 0, 4, 1.0, 1.0, 0.5), 0);
  assert.equal(stepMycelialLeachBlock(eng, 0, 5, 0, 0, 1.0, 1.0, 0.5), 0);
  assert.equal(stepMycelialLeachBlock(eng, 0, 5, 0, -3, 1.0, 1.0, 0.5), 0);
  assert.equal(stepMycelialLeachBlock(eng, 0, 5, 0, 4, 0, 1.0, 0.5), 0);
  assert.equal(stepMycelialLeachBlock(eng, 0, 5, 0, 4, -0.5, 1.0, 0.5), 0);
  assert.equal(stepMycelialLeachBlock(eng, 0, 5, 0, 4, 1.0, -2.0, 0.5), 0);
  assert.equal(stepMycelialLeachBlock(eng, 0, 5, 0, 4, 1.0, 1.0, -0.5), 0);
  assert.equal(stepMycelialLeachBlock(eng, 0, 5, 0, NaN, 1.0, 1.0, 0.5), 0);
  assert.equal(stepMycelialLeachBlock(eng, 0, 5, 0, 4, NaN, 1.0, 0.5), 0);
  assert.equal(stepMycelialLeachBlock(eng, 0, 5, 0, 4, 1.0, NaN, 0.5), 0);
  assert.equal(stepMycelialLeachBlock(eng, 0, 5, 0, 4, 1.0, 1.0, NaN), 0);
  assert.equal(eng.m25.traceMu[b5t0], 5000, 'Invalid inputs must not mutate traceMu');

  // Negative blockIdx / tierIdx wrap safely without NaN or OOB
  const wrapOff = 191 * 3 + 2; // blockIdx = -1 -> 191, tierIdx = -1 -> 2 (Nevenite)
  eng.m25.traceMu[wrapOff] = 1000;
  eng.m25.trace0Mu[wrapOff] = 1000;
  const takeNegWrap = stepMycelialLeachBlock(eng, 0, -1, -1, 6, 1.0, 1.0, 1.0);
  // tier 2 lambdaT = 15, matProbes = 6, Dc = 1, mult = 1, rf = 1, dt = 1 -> 90 mu
  assert.equal(takeNegWrap, 90);
  assert.equal(eng.m25.traceMu[wrapOff], 910);

  // tierIdx = 3 wraps to tier 0 (Rare, lambdaT = 120, not 15!)
  resetMycelialLeachWindow(eng.m25.engines);
  const takeWrapTier = stepMycelialLeachBlock(eng, 0, 5, 3, 2, 1.5, 1.0, 0.5);
  // Dc clamped to 1.0: floor(120 * 2 * 1.0 * 1.0 * 1.0 * 0.5) = 120
  assert.equal(takeWrapTier, 120);
  assert.equal(eng.m25.traceMu[b5t0], 4880);

  // Per-faction per-tier window cap enforcement (Rare base cap = 1500 mu at mult 1.0)
  resetMycelialLeachWindow(eng.m25.engines);
  let totalInWindow = 0;
  for (let i = 0; i < 20; i++) {
    totalInWindow += stepMycelialLeachBlock(eng, 1, 5, 0, 6, 1.0, 1.0, 1.0);
  }
  assert.equal(totalInWindow, 1500, 'Rare base window cap must clamp at 1500 mu');
  assert.equal(stepMycelialLeachBlock(eng, 1, 5, 0, 6, 1.0, 1.0, 1.0), 0, 'Further leach in same window blocked');

  // With leachMult = 2.5 (clamped to 2.0), cap raises to 3000 mu
  const extraAt2x = stepMycelialLeachBlock(eng, 1, 5, 0, 6, 1.0, 2.5, 10.0);
  assert.equal(extraAt2x, 1500, '2x mult raises Rare window cap from 1500 to 3000 mu');
  assert.equal(eng.m25.engines.leachWindowUsed[1 * 3 + 0], 3000);

  // Finite-emptying 0.25 floor drains reservoir cleanly to exact 0 with integer conservation (E20/P6)
  const drainOff = 10 * 3 + 2; // Nevenite
  eng.m25.traceMu[drainOff] = 437;
  eng.m25.trace0Mu[drainOff] = 437;
  let drained = 0;
  for (let step = 0; step < 50; step++) {
    resetMycelialLeachWindow(eng.m25.engines);
    const t = stepMycelialLeachBlock(eng, 2, 10, 2, 6, 1.0, 1.0, 1.0);
    assert.ok(t >= 0, 'take must never be negative');
    drained += t;
    if (eng.m25.traceMu[drainOff] === 0) break;
  }
  assert.equal(eng.m25.traceMu[drainOff], 0, '0.25 floor must drain reservoir cleanly to 0');
  assert.equal(drained, 437, 'Exact integer mass conservation (trace0 === drained + remaining)');

  // P6 Unified Planet Mass Ledger checks
  const bal = verifyPlanetMassLedger({
    M0: 100000, rockIn: 5000,
    veins: 40000, traceMu: 15000, ventMu: 8000, thermalMu: 2000,
    inventories: 10000, probeBodies: 12000, structures: 8000,
    wrecks: 4000, burned: 3000, exported: 3000
  });
  assert.equal(bal.balanced, true);
  assert.equal(bal.delta, 0);

  assert.equal(verifyPlanetMassLedger({ M0: 100, veins: 99 }).balanced, false);
  assert.equal(verifyPlanetMassLedger({ M0: 100, veins: 101 }).balanced, false);
  // Negative term canceling positive term must fail P6
  assert.equal(verifyPlanetMassLedger({ M0: 100, traceMu: -50, inventories: 150 }).balanced, false);
  // Float / NaN / null / array must fail P6
  assert.equal(verifyPlanetMassLedger({ M0: 100.5, veins: 100.5 }).balanced, false);
  assert.equal(verifyPlanetMassLedger({ M0: NaN, veins: 0 }).balanced, false);
  assert.equal(verifyPlanetMassLedger(null).balanced, false);
  assert.equal(verifyPlanetMassLedger([]).balanced, false);
});

test('A31-02 R51 Ballistic Endospores, Flight Stepper & Orbital Rock Claims', () => {
  const st = initM25EnginesState(16);

  // Rejects disallowed castes: Logistic (2), Soldier (3), Director (5)
  assert.equal(launchEndospore(st, 0, 2, 0, 0, 0.2, 0, 0.5), -1);
  assert.equal(launchEndospore(st, 0, 3, 0, 0, 0.2, 0, 0.5), -1);
  assert.equal(launchEndospore(st, 0, 5, 0, 0, 0.2, 0, 0.5), -1);

  // Rejects hostile Core exclusion (< 0.12), NaN, hostile Relay, and out-of-range (> 0.45)
  assert.equal(launchEndospore(st, 0, 0, 0, 0, 0.2, 0, 0.11), -1);
  assert.equal(launchEndospore(st, 0, 0, 0, 0, 0.2, 0, NaN), -1);
  assert.equal(launchEndospore(st, 0, 0, 0, 0, 0.2, 0, 0.5, true), -1);
  assert.equal(launchEndospore(st, 0, 0, 0, 0, 0.50, 0, 0.5, false), -1);
  assert.equal(launchEndospore(null, 0, 0, 0, 0, 0.2, 0, 0.5), -1);

  // Accepts Collector (0), Explorer (1), Architect (4) within 0.45 range
  const s0 = launchEndospore(st, 0, 0, 0.0, 0.0, 0.10, 0.0, 0.50);
  const s1 = launchEndospore(st, 0, 1, 0.0, 0.0, 0.20, 0.0, 0.50);
  const s2 = launchEndospore(st, 0, 4, 0.0, 0.0, 0.45, 0.0, 0.50);
  assert.equal(s0, 0);
  assert.equal(s1, 1);
  assert.equal(s2, 2);
  assert.equal(st.spState[s0], SPORE_FLIGHT);

  // Per-faction active cap <= 12
  for (let i = 3; i < 12; i++) {
    assert.ok(launchEndospore(st, 0, 0, 0, 0, 0.1, 0, 0.5) >= 0);
  }
  assert.equal(launchEndospore(st, 0, 0, 0, 0, 0.1, 0, 0.5), -1, '13th spore for faction 0 must be rejected');

  // stepEndospores decrements spT and lands into SPORE_DORMANT
  st.spT[s0] = 2;
  assert.equal(stepEndospores(st), 0);
  assert.equal(st.spT[s0], 1);
  assert.equal(st.spState[s0], SPORE_FLIGHT);
  assert.equal(stepEndospores(st), 1);
  assert.equal(st.spT[s0], 0);
  assert.equal(st.spState[s0], SPORE_DORMANT);
  assert.ok(Math.abs(st.spX[s0] - 0.10) < 1e-6);

  // Global pool exhaustion (256 slots across multiple factions)
  const poolSt = initM25EnginesState(16);
  let totalLaunched = 0;
  for (let f = 0; f < 16; f++) {
    for (let k = 0; k < 12; k++) {
      if (launchEndospore(poolSt, f, 0, 0, 0, 0.1, 0, 0.5) >= 0) totalLaunched++;
    }
  }
  assert.equal(totalLaunched, 192, '16 factions x 12 cap = 192');
  // Force remaining 64 slots occupied to test ENDOSPORE_MAX = 256 exhaustion
  for (let i = 192; i < ENDOSPORE_MAX; i++) poolSt.spState[i] = SPORE_DORMANT;
  // Free one faction 0 slot's owner count so cap isn't the blocker, only pool exhaustion
  poolSt.spOwner[0] = 15;
  assert.equal(launchEndospore(poolSt, 0, 0, 0, 0, 0.1, 0, 0.5), -1, 'Full 256 pool must reject');

  // Orbital rock claims: max 3/faction, renew own rock at 3 succeeds, expired rival claim clears
  assert.equal(claimOrbitalRock(st, 0, 0, 1), true);
  assert.equal(claimOrbitalRock(st, 0, 1, 1), true);
  assert.equal(claimOrbitalRock(st, 0, 2, 1), true);
  assert.equal(claimOrbitalRock(st, 0, 3, 1), false, '4th distinct rock rejected');
  assert.equal(claimOrbitalRock(st, 0, 0, 2), true, 'Renewing already-owned rock succeeds at owned === 3');
  assert.equal(st.rockClaimExpires[0], 4);
  assert.equal(claimOrbitalRock(st, 1, 1, 2), false, 'Unexpired rival claim blocks takeover');
  assert.equal(claimOrbitalRock(st, 1, 1, 3), true, 'Expired rival claim clears and allows takeover');
  assert.equal(st.rockOwner[1], 1);
  assert.equal(claimOrbitalRock(null, 0, 0, 1), false);
});

test('A34-01 R54 Mycelia Acentric Migration & Myxococcus Constants (E36/E37/E1)', () => {
  const myc = M25_LINEAGES.find(l => l.id === 'mycelia');
  const myx = M25_LINEAGES.find(l => l.id === 'myxococcus');
  assert.equal(myc.maxMigrations, 2);
  assert.deepEqual(myc.hpScale, [0.80, 0.56, 0.40]);
  assert.equal(myc.maxFrag, 0.24);
  assert.equal(myx.crisprSec, 240);
  assert.equal(myx.plasmidCap, 0.30);

  const st = initM25EnginesState(16);
  // Null / invalid guards
  assert.equal(attemptMyceliaMigration(null, 0, [], 0.1, false).migrated, false);
  assert.equal(attemptMyceliaMigration(st, 0, null, 0.1, false).reason, 'no_eligible_bivouac');

  // E1: overrun >= 50% skips migration
  const bvs = [
    { id: 'bv1', contested: true, hasConduit: true, massShare: 0.40 },
    { id: 'bv2', contested: false, hasConduit: false, massShare: 0.35 },
    { id: 'bv3', contested: false, hasConduit: true, massShare: 0.10 },
    { id: 'bv4', contested: false, hasConduit: true, massShare: 0.22 },
    { id: 'bv5', contested: false, hasConduit: true, massShare: 0.31 }
  ];
  assert.equal(attemptMyceliaMigration(st, 0, bvs, 0.50, false).reason, 'overrun');

  // E36 + E37: picks highest eligible massShare ('bv5'), drops lockdown, sets R54 side-effect cues
  const m1 = attemptMyceliaMigration(st, 0, bvs, 0.20, true);
  assert.equal(m1.migrated, true);
  assert.equal(m1.newCoreId, 'bv5');
  assert.equal(m1.nextHpMult, 0.56);
  assert.equal(m1.bountyPct, 0.35);
  assert.equal(m1.lockdownDropped, true);
  assert.equal(m1.archiveHalved, true);
  assert.equal(m1.schemaXpTrimPct, 0.25);
  assert.equal(m1.clearPlasmids, true);
  assert.equal(m1.exposedTicks, 450);
  assert.equal(st.myceliaExposedTicks[0], 450);
  assert.ok(Math.abs(m1.fragmentation - 0.12) < 1e-6);

  // 2nd migration with S9 Anastomosis (fragStep = 0.08 -> 0.20)
  const m2 = attemptMyceliaMigration(st, 0, bvs, 0.10, false, 0.08);
  assert.equal(m2.migrated, true);
  assert.equal(m2.nextHpMult, 0.40);
  assert.ok(Math.abs(m2.fragmentation - 0.20) < 1e-6);

  // 3rd migration rejected
  assert.equal(attemptMyceliaMigration(st, 0, bvs, 0.10, false).reason, 'max_migrations');
});

test('A71-01 & A76h-01 R82 Mutator Seeds (E80) & R87 Replay Recorder/Validator (E87/E88)', () => {
  // Round-trip all valid mutators including SANDBOX and ZEN, with dedup & case insensitivity
  const fmt = formatMutatorSeed(12345, ['tidal', 'SANDBOX', 'arch', 'TIDAL', 'bomb', 'pantheon', 'zen', 'INVALID']);
  assert.equal(fmt, 'NMB-12345-TIDAL-SANDBOX-ARCH-BOMB-PANTHEON-ZEN');
  const parsed = parseMutatorSeed(fmt);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.seed, 12345);
  assert.deepEqual(parsed.mutators, ['TIDAL', 'SANDBOX', 'ARCH', 'BOMB', 'PANTHEON', 'ZEN']);
  assert.equal(formatMutatorSeed(42, null), 'NMB-42');

  // E80: malformed / empty / float / hex / unknown mutator fallback cleanly
  assert.equal(parseMutatorSeed('NMB-').valid, false);
  assert.equal(parseMutatorSeed('NMB-1.5').valid, false);
  assert.equal(parseMutatorSeed('NMB-0x10').valid, false);
  assert.equal(parseMutatorSeed('NMB-42-UNKNOWN').valid, false);
  assert.deepEqual(parseMutatorSeed('NMB-42-UNKNOWN').mutators, []);
  assert.equal(parseMutatorSeed('BAD').valid, false);
  assert.equal(parseMutatorSeed(null).valid, false);

  // R87 Replay recorder: <= 2000 inputs, <= 25 KB JSON
  const rec = createReplayRecorder(20261209, null);
  assert.deepEqual(rec.mutators, []);
  for (let i = 0; i < 2000; i++) {
    assert.equal(recordReplayInput(rec, i, 1, 0, 0), true);
  }
  assert.equal(recordReplayInput(rec, 2000, 1, 0, 0), false, '2001st input must be rejected');
  const json = JSON.stringify(rec);
  assert.ok(json.length <= 25600, `Replay JSON (${json.length} B) must stay <= 25 KB`);
  assert.equal(validateReplayPayload(json).ok, true);
  assert.equal(validateReplayPayload(rec).ok, true);

  // E87 version mismatch, NaN seed, array, malformed JSON, > 25 KB rejected
  assert.equal(validateReplayPayload({ m25Version: 99, seed: 1, inputs: [] }).reason, 'version_mismatch');
  assert.equal(validateReplayPayload({ m25Version: 1, seed: NaN, inputs: [] }).reason, 'malformed');
  assert.equal(validateReplayPayload([]).reason, 'invalid_json');
  assert.equal(validateReplayPayload('{bad json').reason, 'parse_error');
  assert.equal(validateReplayPayload('x'.repeat(25601)).reason, 'too_large');
});

test('A78h-01 & A80h-01 R89 Abyssal Vents (E90/P6) & R91 Regional Ecotypes + Rogue Schism (E93/E94/P9)', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.engines = initM25EnginesState(16);

  // Deep ocean seeds vents up to cap (clamped <= 64)
  eng._geoGrid.fill(-0.25);
  const seeded = seedAbyssalThermalVents(eng, 100);
  assert.ok(seeded > 0 && seeded <= 64, `Expected 1..64 vents, got ${seeded}`);
  assert.equal(eng.m25.engines.ventCount, seeded);
  assert.equal(eng.m25.ventMu[0], 4000);

  // Finite debit helper (0 minted mass)
  assert.equal(harvestAbyssalVent(eng, 0, 1500), 1500);
  assert.equal(eng.m25.ventMu[0], 2500);
  assert.equal(harvestAbyssalVent(eng, 0, 9999), 2500);
  assert.equal(eng.m25.ventMu[0], 0);
  assert.equal(harvestAbyssalVent(eng, 0, 100), 0);
  assert.equal(harvestAbyssalVent(eng, 0, -50), 0);
  assert.equal(harvestAbyssalVent(eng, 0, NaN), 0);
  assert.equal(harvestAbyssalVent(eng, -1, 100), 0);
  assert.equal(harvestAbyssalVent(eng, 64, 100), 0);

  // E90: dry / landlocked map seeds 0 vents and clears stale ventMu
  eng._geoGrid.fill(0.15);
  assert.equal(seedAbyssalThermalVents(eng, 12), 0);
  assert.equal(eng.m25.engines.ventCount, 0);
  assert.equal(eng.m25.ventMu[1], 0, 'Stale ventMu must be cleared on re-seed');

  // R91 Regional Ecotypes (2-bit values 0..3)
  assert.equal(resolveRegionalEcotype(0, false, true), ECOTYPE_ABYSSAL_SKIMMER);
  assert.equal(resolveRegionalEcotype(4, false, false), ECOTYPE_DEEP_EXCAVATOR);
  assert.equal(resolveRegionalEcotype(3, true, false), ECOTYPE_CRYO_HARDENED);
  assert.equal(resolveRegionalEcotype(2, false, false), ECOTYPE_NONE);

  // R91 Telegraphed Rogue Schism (E93/E94/P9)
  const st = initM25EnginesState(16);
  for (let i = 1; i <= 599; i++) {
    const r = stepRogueSchismCheck(st, 0, 0.85, 0.50, true, 4);
    assert.equal(r.status, 'telegraph');
    assert.equal(r.timer, i);
  }
  // E93: re-anchoring (or NaN telemetry) resets timer cleanly to 0
  assert.equal(stepRogueSchismCheck(st, 0, 0.70, 0.50, true, 4).status, 'anchored');
  assert.equal(st.schismTimer[0], 0);
  stepRogueSchismCheck(st, 0, 0.85, 0.50, true, 4);
  assert.equal(stepRogueSchismCheck(st, 0, NaN, 0.50, true, 4).status, 'anchored');
  assert.equal(st.schismTimer[0], 0);

  // Reach tick 600 without anchor -> aberration_only
  st.schismTimer[0] = 599;
  assert.equal(stepRogueSchismCheck(st, 0, 0.85, 0.50, false, 4).reason, 'no_anchor');
  // E94: activeHives >= 16 -> aberration_only (never merges into rival)
  st.schismTimer[0] = 599;
  assert.equal(stepRogueSchismCheck(st, 0, 0.85, 0.50, true, 16).reason, 'hive_cap');
  // Valid schism spawn (P9: zero reconquest bounty/schema/imprint, 8-tick retag)
  st.schismTimer[0] = 599;
  const sp = stepRogueSchismCheck(st, 0, 0.85, 0.50, true, 7);
  assert.equal(sp.status, 'schism_spawned');
  assert.equal(sp.bountyOnReconquest, 0);
  assert.equal(sp.schemaOnReconquest, 0);
  assert.equal(sp.imprintOnReconquest, 0);
  assert.equal(sp.retagTicks, 8);
  assert.equal(st.schismRetagSlice[0], 0);
  assert.equal(st.schismTargetFac[0], 7);
});

console.log(`ALL_M25_A52_TESTS_PASS (${passed}/${passed})`);
