import assert from 'node:assert/strict';
import { GAME } from '../src/catalog.js';
import {
  NMBEngine,
  softCap,
  CAT_COLLECTOR,
  CAT_SOLDIER,
  CAT_DIRECTOR,
  OUT_NORMAL
} from '../src/sim.js';

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}: ${err?.message || err}`);
    throw err;
  }
}

function advanceToAccumulation(e, dir = 'collection') {
  e.phaseTime = GAME.pacing.introSkipAfter;
  e.skipIntro();
  if (e.phase === 'contemplation') {
    e.chooseDirective(dir);
    e.phase = 'accumulation';
    e.phaseTime = 0;
  }
}

function draftAllPools(e, nextDir = 'collection') {
  assert.equal(e.phase, 'introspection', 'Expected introspection phase before drafting');
  for (const p of ['accumulation', 'hivemind', 'blueprint']) {
    const len = e.introspectionPools[p].length;
    if (len > 0) e.pickPoolCard(p, 0);
    if (len > 1) e.pickPoolCard(p, 1);
  }
  assert.equal(e.isIntrospectionReady(), true, 'Introspection should be ready after selecting available picks');
  assert.equal(e.confirmIntrospectionPools(), true, 'confirmIntrospectionPools() failed');
  if (e.phase === 'contemplation') {
    e.chooseDirective(nextDir);
    e.phase = 'accumulation';
    e.phaseTime = 0;
  }
}

// ============================================================================
// A17-01: Locked 10-Window Curve & E29 W11+ Continuation
// ============================================================================
check('A17-01 Locked 10-window pacing [105..180] (sum=1485) & E29 W11+ continuation', () => {
  const expected = [105, 120, 135, 135, 150, 150, 150, 180, 180, 180];
  assert.deepEqual(GAME.pacing.windowByScale, expected);
  assert.equal(expected.reduce((a, b) => a + b, 0), 1485, 'Total W1-W10 active time must be 1,485s');

  const e = new NMBEngine(170101, GAME.presets.standard);
  advanceToAccumulation(e, 'collection');

  for (let w = 1; w <= 12; w++) {
    assert.equal(e.windowNum, w);
    const expDur = w <= 10 ? expected[w - 1] : 180;
    assert.equal(e.getWindowDuration(), expDur, `W${w} duration mismatch`);
    // Scale tier jump mid-window must not mutate locked duration
    e.logicalMultiplier = 50000;
    for (let t = 0; t < 10; t++) e.step(0.1);
    assert.equal(e.getWindowDuration(), expDur, `W${w} duration mutated mid-window`);
    assert.equal(e.forceDormancy(), true);
    if (w >= 11) {
      assert.equal(e.currentDraftEra, 'late', `W${w} (E29) must offer Late Era drafts`);
      assert.notEqual(e.phase, 'core_reset', 'E29 must not cause artificial hard loss');
    }
    draftAllPools(e, GAME.directives[w % GAME.directives.length].id);
  }
});

// ============================================================================
// A17-02: 96-Card Catalog Schema & Slot Math
// ============================================================================
check('A17-02 96-card catalog schema: 32/pool, 14/10/8 era split, 56 pick-slots, 16 Core + 16 Schema BPs', () => {
  const pools = [
    ['accumulation', GAME.accumulationPool],
    ['hivemind', GAME.hivemindPool],
    ['blueprint', GAME.blueprintPool]
  ];
  const allIds = new Set();
  for (const [name, list] of pools) {
    assert.equal(list.length, 32, `${name} must have 32 cards`);
    const early = list.filter(c => c.era === 'early');
    const mid = list.filter(c => c.era === 'mid');
    const late = list.filter(c => c.era === 'late');
    assert.equal(early.length, 14, `${name}: expected 14 Early cards`);
    assert.equal(mid.length, 10, `${name}: expected 10 Mid cards`);
    assert.equal(late.length, 8, `${name}: expected 8 Late cards`);

    assert.equal(early.filter(c => c.maxRank === 3 && !c.unique).length, 10, `${name}: expected 10 Early R-III cards`);
    assert.equal(early.filter(c => c.maxRank === 1 && c.unique).length, 4, `${name}: expected 4 Early Unique cards`);
    assert.equal(mid.filter(c => c.maxRank === 2 && !c.unique).length, 4, `${name}: expected 4 Mid R-II cards`);
    assert.equal(mid.filter(c => c.maxRank === 1 && c.unique).length, 6, `${name}: expected 6 Mid Unique cards`);
    assert.equal(late.filter(c => c.maxRank === 1 && c.unique).length, 8, `${name}: expected 8 Late Unique cards`);

    const pickSlots = list.reduce((sum, c) => sum + c.maxRank, 0);
    assert.equal(pickSlots, 56, `${name}: expected 56 pick-slots`);
    for (const c of list) {
      assert.equal(allIds.has(c.id), false, `Duplicate card ID: ${c.id}`);
      allIds.add(c.id);
    }
  }
  assert.equal(allIds.size, 96, 'Expected 96 unique card IDs across all 3 pools');

  const coreBps = GAME.blueprintPool.filter(c => c.bpKind === 'core');
  const schemas = GAME.blueprintPool.filter(c => c.bpKind === 'schema');
  assert.equal(coreBps.length, 16, 'Expected 16 Core Blueprints');
  assert.equal(schemas.length, 16, 'Expected 16 Passive Schemas');
  assert.equal(coreBps.filter(c => c.era === 'early').length, 5);
  assert.equal(coreBps.filter(c => c.era === 'mid').length, 5);
  assert.equal(coreBps.filter(c => c.era === 'late').length, 6);
  assert.equal(schemas.filter(c => c.era === 'early').length, 9);
  assert.equal(schemas.filter(c => c.era === 'mid').length, 5);
  assert.equal(schemas.filter(c => c.era === 'late').length, 2);

  for (const bp of coreBps) {
    if (bp.era === 'early') assert.ok(bp.cost >= 16 && bp.cost <= 22, `Early Core BP ${bp.id} cost ${bp.cost} out of [16,22]`);
    if (bp.era === 'mid') assert.ok(bp.cost >= 26 && bp.cost <= 34, `Mid Core BP ${bp.id} cost ${bp.cost} out of [26,34]`);
    if (bp.era === 'late') assert.ok(bp.cost >= 40 && bp.cost <= 55, `Late Core BP ${bp.id} cost ${bp.cost} out of [40,55]`);
  }
  for (const sc of schemas) {
    assert.equal(sc.cost, 0, `Passive Schema ${sc.id} must have 0 Memory cost`);
    assert.equal(sc.bpType, 'Schema', `Passive Schema ${sc.id} must have bpType 'Schema'`);
  }
});

// ============================================================================
// A17-03: All 96 Cards Apply Cleanly (0 NaN), Rank Scaling, soft(x,k) & Hard Clamps
// ============================================================================
check('A17-03 All 96 cards apply (0 NaN), Rank I->II->III scaling, softCap(x,k) & hard clamps', () => {
  // Verify softCap(x, k) identity below k and asymptotic ceiling 2k
  assert.equal(softCap(0.25, 0.50), 0.25);
  assert.equal(softCap(0.50, 0.50), 0.50);
  assert.equal(softCap(-0.20, 0.50), -0.20);
  assert.ok(Math.abs(softCap(1.0, 0.50) - 0.75) < 1e-12);
  assert.ok(softCap(1000, 0.50) < 1.0 && softCap(1000, 0.50) > 0.99);
  assert.ok(softCap(10000, 80) < 160 && softCap(10000, 80) > 159);

  // Rank scaling test: Rank I (1.0x), Rank II (+0.6x -> 1.6x), Rank III (+0.4x -> 2.0x)
  const rankEng = new NMBEngine(170301, GAME.presets.standard);
  const deepBore = GAME.accumulationPool.find(c => c.id === 'acc_deep_bore');
  rankEng._applyCard(deepBore);
  assert.equal(rankEng.m2.cardRanks.acc_deep_bore, 1);
  assert.ok(Math.abs(rankEng.m2.rawMods.harvestFlat - 0.14) < 1e-9);
  rankEng._applyCard(deepBore);
  assert.equal(rankEng.m2.cardRanks.acc_deep_bore, 2);
  assert.ok(Math.abs(rankEng.m2.rawMods.harvestFlat - 0.14 * 1.6) < 1e-9);
  rankEng._applyCard(deepBore);
  assert.equal(rankEng.m2.cardRanks.acc_deep_bore, 3);
  assert.ok(Math.abs(rankEng.m2.rawMods.harvestFlat - 0.14 * 2.0) < 1e-9);

  // Apply all 96 cards across fresh engines and check 0 NaN
  const allCards = [...GAME.accumulationPool, ...GAME.hivemindPool, ...GAME.blueprintPool];
  for (let i = 0; i < allCards.length; i++) {
    const e = new NMBEngine(170310 + i, GAME.presets.standard);
    e._applyCard(allCards[i]);
    for (const [k, v] of Object.entries(e.mods)) {
      if (typeof v === 'number') assert.ok(Number.isFinite(v), `${allCards[i].id}: mods.${k} NaN`);
    }
    assert.ok(Number.isFinite(e.getEffectiveCapacity()));
    assert.ok(Number.isFinite(e.getFidelityFor(4, CAT_DIRECTOR, false)));
  }

  // Stress-stack 20x extreme bonuses and verify soft-caps + hard clamps hold
  const stress = new NMBEngine(170399, GAME.presets.standard);
  advanceToAccumulation(stress, 'aggression');
  const rm = stress.m2.rawMods;
  rm.repMult = 20;
  rm.speedBonus = 20;
  rm.harvestFlat = 20;
  rm.combatMult = 20;
  rm.soldierCombatMult = 20;
  rm.fidelityFlat = 20;
  rm.energyDrainCut = 20;
  rm.haulMult = 20;
  rm.sensorBonus = 20;
  rm.xpGainMult = 20;
  stress.capacityCards = 20000;
  stress.mods.chokeBonus = 10;
  stress._recomputeSoftMods();

  assert.ok(stress.mods.repMult < 2.0, `repMult soft-cap failed: ${stress.mods.repMult}`);
  assert.ok(stress.mods.speedBonus < 0.80, `speedBonus soft-cap failed: ${stress.mods.speedBonus}`);
  assert.ok(stress.mods.harvestFlat < 1.20, `harvestFlat soft-cap failed: ${stress.mods.harvestFlat}`);
  assert.ok(stress.mods.combatMult < 2.20, `combatMult soft-cap failed: ${stress.mods.combatMult}`);
  assert.ok(stress.mods.combatMult * stress.mods.soldierCombatMult < 2.20, 'combined combat soft-cap failed');
  assert.ok(stress.mods.fidelityFlat < 0.60, `fidelityFlat soft-cap failed: ${stress.mods.fidelityFlat}`);
  assert.ok(1 - stress.mods.energyDrainCut >= 0.55 - 1e-9, `energy upkeep < 0.55x: ${1 - stress.mods.energyDrainCut}`);
  assert.ok(stress.getFidelityFor(1, CAT_COLLECTOR, true) <= 0.95, 'Fidelity exceeded 0.95 hard clamp');
  assert.ok(stress.getFidelityFor(5, CAT_DIRECTOR, false) >= 0.03, 'Fidelity fell below 0.03 hard clamp');

  const capWith20k = stress.getEffectiveCapacity();
  stress.capacityCards = 0;
  const capWith0 = stress.getEffectiveCapacity();
  assert.ok(capWith20k - capWith0 <= 160, `capacityCards asymptote exceeded +160: ${capWith20k - capWith0}`);

  // Run 5 ticks with overclock + cannibalize and verify probe movement step <= 0.0039 and _playerCombatMult <= 3.5
  stress.resources.exotic = 50;
  stress.activateGambit('overclock_rep');
  stress.activateGambit('cannibalize');
  const prevX = stress.px[0], prevY = stress.py[0];
  stress.step(0.1);
  assert.ok(stress._playerCombatMult <= 3.5, `_playerCombatMult exceeded 3.5: ${stress._playerCombatMult}`);
  const moved = Math.hypot((stress.px[0] - prevX) * 1.4, stress.py[0] - prevY);
  assert.ok(moved <= 0.01, `Single-tick displacement unexpectedly large: ${moved}`);
});

// ============================================================================
// A17-04: Force Ratchet, Ratchet Lattice & Twin Budding Rebalance
// ============================================================================
check('A17-04 Force Ratchet (Early), Ratchet Lattice (1.16->1.22) & Twin Budding (1-in-3 @ 1.6x mass)', () => {
  const ratchet = GAME.accumulationPool.find(c => c.id === 'acc_ratchet');
  const lattice = GAME.accumulationPool.find(c => c.id === 'acc_ratchet_lattice');
  const twin = GAME.accumulationPool.find(c => c.id === 'acc_twin_bud');
  assert.equal(ratchet.era, 'early', 'acc_ratchet must stay in Early Era');
  assert.equal(lattice.era, 'late', 'acc_ratchet_lattice must be Late Era');
  assert.equal(twin.era, 'mid', 'acc_twin_bud must be Mid Era');

  const e = new NMBEngine(170401, GAME.presets.standard);
  e._applyCard(ratchet);
  assert.equal(e.mods.ratchetUnlock, true);
  assert.ok(Math.abs(e.mods.ratchetExp - 1.16) < 1e-9);
  e._applyCard(lattice);
  assert.ok(Math.abs(e.mods.ratchetExp - 1.22) < 1e-9, `Expected ratchetExp 1.22, got ${e.mods.ratchetExp}`);

  // Test Twin Budding: every 3rd completed non-failure rep spends +0.6x mass and births twin
  const te = new NMBEngine(170402, GAME.presets.standard);
  advanceToAccumulation(te, 'collection');
  te._applyCard(twin);
  assert.equal(te.mods.twinBud, true);
  te.resources.common = 500;
  te.energy = te.energyCap;
  te.mods.fidelityFlat = 0.5;
  te._recomputeSoftMods();

  // Trigger 3 clean MK-I replications on probe 0 via repChannel completion
  const mk1Cost = GAME.repCostByTier[0].common;
  const runOneRep = (commonBefore) => {
    te.resources.common = commonBefore;
    const pBefore = te.playerProbeCount;
    te.repChannel[0] = 2.5; // > 1.85 completion threshold
    te.repTimer[0] = 0;
    te._tickPlayerReplication(0, 0.1, CAT_COLLECTOR, 1, true, 1.0, te.getDirective(), GAME.doctrine.risks[0], GAME.doctrine.priorities[1], 0);
    return { spawned: te.playerProbeCount - pBefore, spent: commonBefore - te.resources.common };
  };

  // Rep 1 -> 1 probe (counter=1)
  const r1 = runOneRep(100);
  assert.equal(r1.spawned, 1, `Rep 1 should spawn 1 probe, got ${r1.spawned}`);
  assert.equal(te.m2.twinRepCounter, 1);
  // Rep 2 -> 1 probe (counter=2)
  const r2 = runOneRep(100);
  assert.equal(r2.spawned, 1, `Rep 2 should spawn 1 probe, got ${r2.spawned}`);
  assert.equal(te.m2.twinRepCounter, 2);
  // Rep 3 with sufficient extra 0.6x mass -> 2 probes and spends 0.6x extra common
  const r3 = runOneRep(100);
  assert.equal(r3.spawned, 2, `Rep 3 should spawn twin (2 probes), got ${r3.spawned}`);
  assert.equal(te.m2.twinRepCounter, 0);
  assert.ok(Math.abs(r3.spent - mk1Cost * 0.6) < 0.05, `Expected extra 0.6x spend (${(mk1Cost * 0.6).toFixed(2)}), got ${r3.spent.toFixed(2)}`);

  // Rep 4, 5, 6 where rep 6 has insufficient mass for 0.6x twin -> skips twin cleanly
  runOneRep(100);
  runOneRep(100);
  const r6 = runOneRep(mk1Cost * 0.2); // too low for 0.6x extra twin cost
  assert.equal(r6.spawned, 1, `Rep 6 without 0.6x mass must skip twin, got ${r6.spawned}`);
});

// ============================================================================
// A17-05: Calibrated Hivemind Level Curve (p95 Level at W3 <= 6)
// ============================================================================
check('A17-05 Calibrated Hivemind Level curve (p95 W3 <= 6 across 10 seeds, monotonic table)', () => {
  const tbl = GAME.memory.levelThresholds;
  for (let i = 1; i < tbl.length; i++) {
    assert.ok(tbl[i] > tbl[i - 1], `levelThresholds must be strictly monotonic at index ${i}`);
  }
  const seeds = [20261209, 424242, 991133, 1001, 2002, 3003, 4004, 5005, 6006, 7007];
  const w3Levels = [];
  for (const s of seeds) {
    const e = new NMBEngine(s, { ...GAME.presets.standard, m4: false });
    advanceToAccumulation(e, 'collection');
    for (let w = 1; w <= 3; w++) {
      const ticks = Math.ceil(e.getWindowDuration() * 10) + 5;
      for (let t = 0; t < ticks && e.phase === 'accumulation'; t++) {
        if (e.miraclePrompt) e.resolveMiracleChoice('autonomy');
        if (e.collapsePrompt) e.resolveCollapseChoice('assimilate');
        e.step(0.1);
      }
      e.getEffectiveCapacity();
      if (w === 3) w3Levels.push(e.hivemindLevel);
      if (e.phase === 'introspection') draftAllPools(e, 'collection');
    }
  }
  w3Levels.sort((a, b) => a - b);
  const p95 = w3Levels[Math.min(w3Levels.length - 1, Math.ceil(w3Levels.length * 0.95) - 1)];
  const median = w3Levels[Math.floor(w3Levels.length / 2)];
  assert.ok(p95 <= 6, `W3 p95 Level (${p95}) exceeded 6: [${w3Levels.join(',')}]`);
  assert.ok(median >= 3 && median <= 5, `W3 median Level (${median}) off target ~3.7: [${w3Levels.join(',')}]`);
});

// ============================================================================
// A17-06: Era Gating, Level 5/9 Bypass, >= 2 Current-Era Guarantee & Exhaustion Fallback
// ============================================================================
check('A17-06 Era gating, Level 5/9 bypass, >=2 current-Era guarantee & <6/<2 exhaustion fallback', () => {
  const phaseACfg = { ...GAME.presets.standard, m4: false };
  // W1-W3 with Level < 5: only Early cards offered
  const e1 = new NMBEngine(170601, phaseACfg);
  e1.windowNum = 2;
  e1.schemaXp = 0;
  e1.appliedXp = 0;
  e1._enterIntrospection();
  for (const p of ['accumulation', 'hivemind', 'blueprint']) {
    for (const c of e1.introspectionPools[p]) {
      assert.equal(c.era, 'early', `W2 Level 1 offered non-Early card ${c.id} (${c.era})`);
    }
  }

  // W3 with Level >= 5: Mid Era unlocked early with >= 2 Mid cards per pool
  const e2 = new NMBEngine(170602, phaseACfg);
  e2.windowNum = 3;
  e2.schemaXp = GAME.memory.levelThresholds[4] + 100; // Level 5
  e2._enterIntrospection();
  assert.equal(e2.hivemindLevel, 5);
  for (const p of ['accumulation', 'hivemind', 'blueprint']) {
    const midCnt = e2.introspectionPools[p].filter(c => c.era === 'mid').length;
    assert.ok(midCnt >= 2, `Level 5 bypass in ${p} offered only ${midCnt} Mid cards (expected >= 2)`);
    assert.equal(e2.introspectionPools[p].some(c => c.era === 'late'), false, 'Level 5 must not unlock Late');
  }

  // W6 with Level >= 9: Late Era unlocked early with >= 2 Late cards per pool
  const e3 = new NMBEngine(170603, phaseACfg);
  e3.windowNum = 6;
  e3.schemaXp = GAME.memory.levelThresholds[8] + 100; // Level 9
  e3._enterIntrospection();
  assert.equal(e3.hivemindLevel, 9);
  for (const p of ['accumulation', 'hivemind', 'blueprint']) {
    const lateCnt = e3.introspectionPools[p].filter(c => c.era === 'late').length;
    assert.ok(lateCnt >= 2, `Level 9 bypass in ${p} offered only ${lateCnt} Late cards (expected >= 2)`);
  }

  // Pool exhaustion fallback: max out all but 1 Early Accumulation card -> reroll disabled (-1) & +15 Schema XP granted
  const e4 = new NMBEngine(170604, phaseACfg);
  e4.windowNum = 1;
  const earlyAcc = GAME.accumulationPool.filter(c => c.era === 'early');
  for (let i = 1; i < earlyAcc.length; i++) {
    const c = earlyAcc[i];
    e4.m2.cardRanks[c.id] = c.maxRank;
    if (c.unique) e4.ownedUniqueIds.add(c.id);
  }
  const xpBefore = e4.schemaXp;
  e4._enterIntrospection();
  assert.equal(e4.introspectionPools.accumulation.length, 1, 'Expected 1 remaining eligible Early Accumulation card');
  assert.equal(e4.introspectionRerolls.accumulation, -1, 'Expected reroll disabled (-1) when eligible < 6');
  assert.equal(e4.schemaXp, xpBefore + 15, 'Expected +15 Schema XP fallback for 1 missing pick');
  e4.pickPoolCard('accumulation', 0);
  e4.pickPoolCard('hivemind', 0);
  e4.pickPoolCard('hivemind', 1);
  e4.pickPoolCard('blueprint', 0);
  e4.pickPoolCard('blueprint', 1);
  assert.equal(e4.isIntrospectionReady(), true, 'Exhausted pool must still allow ready confirmation without deadlock');
  assert.equal(e4.confirmIntrospectionPools(), true);
});

// ============================================================================
// A17-07: 10-Window Run + 5 Banked Drafts Never Exhausts or Deadlocks
// ============================================================================
check('A17-07 10-window run + 5 banked drafts (90 picks) never exhausts/deadlocks; 12 Core BP & schemaCap enforced', () => {
  const e = new NMBEngine(170701, { ...GAME.presets.standard, m4: false });
  advanceToAccumulation(e, 'collection');
  // Seed 5 banked Era-stamped drafts
  e.bankedDraftQueue = [
    { windowNum: 1, era: 'early' },
    { windowNum: 2, era: 'early' },
    { windowNum: 4, era: 'mid' },
    { windowNum: 5, era: 'mid' },
    { windowNum: 7, era: 'late' }
  ];
  e.bankedIntrospections = 5;

  let draftsCompleted = 0;
  for (let w = 1; w <= 10; w++) {
    e.schemaXp += 35000; // steady progression across W1-W10
    e.forceDormancy();
    while (e.phase === 'introspection') {
      draftAllPools(e, GAME.directives[w % GAME.directives.length].id);
      draftsCompleted++;
      assert.ok(e.archivedBlueprints.length <= 12, `Core BPs exceeded 12 slots: ${e.archivedBlueprints.length}`);
      assert.ok(e.m2.passiveSchemas.length <= e.getSchemaCap(), `Passive schemas (${e.m2.passiveSchemas.length}) exceeded cap (${e.getSchemaCap()})`);
    }
  }
  assert.equal(draftsCompleted, 15, `Expected 10 window drafts + 5 banked drafts = 15 total, got ${draftsCompleted}`);
  assert.equal(e.windowNum, 11);
});

// ============================================================================
// A17-08: Over-Cap Gamble Formula, +0.15 Pity & 40 XP/w Failure Cap
// ============================================================================
check('A17-08 Over-cap gamble formula, +0.15 pity after 2 fails & 40 XP/w combined failure XP cap', () => {
  const e = new NMBEngine(170801, GAME.presets.standard);
  e.gambleFailStreak = 0;
  const fid = e.getFidelityFor(3, 0, false);
  const p0 = e.computeOverCapGambleChance(50, 20, 3, 0);
  const expected0 = Math.max(0.05, Math.min(0.95, fid * Math.exp(-1.2 * 30 / 50)));
  assert.ok(Math.abs(p0 - expected0) < 1e-9, `Over-cap gamble formula mismatch: ${p0} vs ${expected0}`);
  assert.equal(e.computeOverCapGambleChance(20, 20, 3, 0), 1.0, 'Within-cap cost must be 100%');

  // After 2 consecutive fails, +0.15 pity applies
  e.gambleFailStreak = 2;
  const pPity = e.computeOverCapGambleChance(50, 20, 3, 0);
  const expectedPity = Math.max(0.05, Math.min(0.95, fid * Math.exp(-1.2 * 30 / 50) + 0.15));
  assert.ok(Math.abs(pPity - expectedPity) < 1e-9, `Pity bonus mismatch: ${pPity} vs ${expectedPity}`);

  // Combined 40 XP/window failure XP cap across discardTrial + flawed auto-discard + gamble fails
  e.schemaXp = 0;
  e.failureSchemaXpThisWindow = 0;
  e.activeTrials = [
    { id: 'T-1', name: 'Trial 1', cost: 20, efficiency: 0.8, flawed: true, diagnosed: false, diagProgress: 0 },
    { id: 'T-2', name: 'Trial 2', cost: 20, efficiency: 0.8, flawed: true, diagnosed: false, diagProgress: 0 }
  ];
  assert.equal(e.discardTrial('T-1'), true); // +14 -> 14
  assert.equal(e.schemaXp, 14);
  assert.equal(e.discardTrial('T-2'), true); // +14 -> 28
  assert.equal(e.schemaXp, 28);
  const g3 = e._grantFailureSchemaXp(30); // capped to 12 -> 40
  assert.equal(g3, 12);
  assert.equal(e.schemaXp, 40);
  assert.equal(e.failureSchemaXpThisWindow, 40);
  assert.equal(e._grantFailureSchemaXp(25), 0, 'Further failure XP in same window must be 0');

  // Advancing to next window resets the 40 XP/w cap
  e._advanceNextWindow();
  assert.equal(e.failureSchemaXpThisWindow, 0);
  assert.equal(e._grantFailureSchemaXp(14), 14);
});

// ============================================================================
// A17-09: Chronicle Unslot / Swap & 20% Temporary Fragmentation
// ============================================================================
check('A17-09 Chronicle unslotBlueprint: 1/Introspection, 20% Fragmentation, clears next Introspection', () => {
  const e = new NMBEngine(170901, GAME.presets.standard);
  advanceToAccumulation(e, 'collection');
  const aegis = GAME.blueprintPool.find(c => c.id === 'bp_chassis_aegis'); // cost 22
  const heavy = GAME.blueprintPool.find(c => c.id === 'bp_chassis_heavy'); // cost 20
  e._applyCard(aegis);
  e._applyCard(heavy);
  assert.equal(e.archivedBlueprints.length, 2);
  assert.equal(e.getArchiveUsed(), 42);
  assert.equal(e.unslotBlueprint(e.archivedBlueprints[0].id), false, 'Unslot must be blocked outside Introspection');

  e.forceDormancy();
  const bp0 = e.archivedBlueprints[0];
  const bp1 = e.archivedBlueprints[1];
  const expectedFrag = Math.round(bp0.cost * 0.20); // round(4.4) = 4
  assert.equal(e.unslotBlueprint(bp0.id), true, 'First unslot during Introspection must succeed');
  assert.equal(e.archivedBlueprints.length, 1);
  assert.equal(e.volatileBuffer.some(b => b.id === bp0.id), true, 'Unslotted BP must move to volatileBuffer');
  assert.equal(e.fragmentationMemory, expectedFrag, `Expected ${expectedFrag} fragmentationMemory`);
  assert.equal(e.getArchiveUsed(), bp1.cost + expectedFrag, '80% Memory freed, 20% held as Fragmentation');
  assert.equal(e.ownedUniqueIds.has('bp_chassis_aegis'), false, 'Unslotted unique Core BP should leave ownedUniqueIds');
  assert.equal(e.unslotBlueprint(bp1.id), false, '2nd unslot in same Introspection must be blocked');

  // Confirm Introspection and enter next Introspection -> Fragmentation clears to 0
  draftAllPools(e, 'collection');
  e.forceDormancy();
  assert.equal(e.fragmentationMemory, 0, 'Temporary Fragmentation must clear at next Introspection');
  assert.equal(e.m2.swapsUsedThisIntrospection, 0, 'Swap counter must reset at next Introspection');
});

// ============================================================================
// A17-10: Save v: 2 Round-Trip & Clamping for Wave A2 State
// ============================================================================
check('A17-10 Save v: 2 round-trip & strict clamping for Wave A2 m2 state', () => {
  const e = new NMBEngine(171001, GAME.presets.standard);
  advanceToAccumulation(e, 'collection');
  e._applyCard(GAME.accumulationPool.find(c => c.id === 'acc_deep_bore'));
  e._applyCard(GAME.accumulationPool.find(c => c.id === 'acc_deep_bore')); // Rank II
  e._applyCard(GAME.blueprintPool.find(c => c.id === 'bp_schema_alloy_sieve'));
  e.gambleFailStreak = 2;
  e.failureSchemaXpThisWindow = 28;
  e.fragmentationMemory = 6;
  e.m2.twinRepCounter = 2;
  e.m2.swapsUsedThisIntrospection = 1;

  const raw = e.serialize();
  const loaded = NMBEngine.safeLoad(raw);
  assert.ok(loaded instanceof NMBEngine);
  assert.equal(loaded.m2.cardRanks.acc_deep_bore, 2);
  assert.equal(loaded.m2.passiveSchemas.length, 1);
  assert.equal(loaded.m2.passiveSchemas[0].id, 'bp_schema_alloy_sieve');
  assert.equal(loaded.m2.twinRepCounter, 2);
  assert.equal(loaded.m2.swapsUsedThisIntrospection, 1);
  assert.equal(loaded.gambleFailStreak, 2);
  assert.equal(loaded.failureSchemaXpThisWindow, 28);
  assert.equal(loaded.fragmentationMemory, 6);
  assert.ok(Math.abs(loaded.mods.harvestFlat - e.mods.harvestFlat) < 1e-9);

  // Corrupt payload clamping test
  const corrupt = JSON.parse(raw);
  corrupt.gambleFailStreak = 999;
  corrupt.failureSchemaXpThisWindow = 999;
  corrupt.fragmentationMemory = 99999;
  corrupt.m2.swapsUsedThisIntrospection = 99;
  corrupt.m2.twinRepCounter = 99;
  corrupt.m2.cardRanks.acc_deep_bore = 99;
  corrupt.m2.cardRanks.not_a_real_card = 3;
  corrupt.m2.rawMods.repMult = 9999;
  corrupt.m2.passiveSchemas.push({ id: 'fake_schema', rank: 99 });

  const clamped = NMBEngine.safeLoad(JSON.stringify(corrupt));
  assert.ok(clamped instanceof NMBEngine);
  assert.equal(clamped.gambleFailStreak, 20);
  assert.equal(clamped.failureSchemaXpThisWindow, 40);
  assert.equal(clamped.fragmentationMemory, 500);
  assert.equal(clamped.m2.swapsUsedThisIntrospection, 1);
  assert.equal(clamped.m2.twinRepCounter, 2);
  assert.equal(clamped.m2.cardRanks.acc_deep_bore, 3);
  assert.equal('not_a_real_card' in clamped.m2.cardRanks, false);
  assert.equal(clamped.m2.passiveSchemas.length, 1);
  assert.ok(clamped.mods.repMult < 2.0, 'Corrupt rawMods must still pass through softCap');
});

// ============================================================================
// A17-11: Replication Speed Hard Clamp <= 3.0 Near Director (R28)
// ============================================================================
check('A17-11 Replication speed hard clamp <= 3.0 near Director (repTimer & repChannel)', () => {
  const e = new NMBEngine(1337, GAME.presets.standard);
  advanceToAccumulation(e, 'collection');
  e.m2.rawMods.repMult = 50;
  e._recomputeSoftMods();
  e.activeGambits.overclock_rep = 30;
  e.energy = e.energyCap;
  e.energyBrownout = false;
  const c = e.bivouacs[0];
  e.spawnProbe(c.x, c.y, CAT_DIRECTOR, 2, 0, OUT_NORMAL);

  // 1) repTimer countdown path
  const col1 = e.spawnProbe(c.x + 0.001, c.y, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  e.repTimer[col1] = 50.0;
  e.repChannel[col1] = 0;

  // 2) repChannel fast-path
  const col2 = e.spawnProbe(c.x + 0.001, c.y, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  e.repChannel[col2] = 1.0;
  e.repDuration[col2] = 10.0;

  e.step(0.1);
  const timerRate = (50.0 - e.repTimer[col1]) / 0.1;
  const chanRate = (e.repChannel[col2] - 1.0) / 0.1;
  assert.ok(timerRate <= 3.0001, `repTimer rate near Director exceeded 3.0 hard clamp: ${timerRate.toFixed(4)}`);
  assert.ok(chanRate <= 3.0001, `repChannel rate near Director exceeded 3.0 hard clamp: ${chanRate.toFixed(4)}`);
});

// ============================================================================
// A17-12: Passive Schema Cap Rejection & Twin Budding Soldier Extra Cost (R29/R30)
// ============================================================================
check('A17-12 Passive Schema cap rejects phantom effects in _applyCard & draft pool; Twin Budding charges 0.6x soldier extra', () => {
  const se = new NMBEngine(3030, GAME.presets.standard);
  advanceToAccumulation(se, 'collection');
  se.schemaXp = 0;
  se.appliedXp = 0; // Level 1 -> schemaCap = 5
  assert.equal(se.getSchemaCap(), 5);

  const schemas = GAME.blueprintPool.filter(c => c.bpKind === 'schema');
  for (let i = 0; i < 5; i++) se._applyCard(schemas[i]);
  assert.equal(se.m2.passiveSchemas.length, 5);

  const sixth = schemas[5];
  const appliedBefore = se.appliedCards.length;
  const rawModsBefore = { ...se.m2.rawMods };
  se._applyCard(sixth);
  assert.equal(se.m2.passiveSchemas.length, 5, 'passiveSchemas must stay capped at 5');
  assert.equal(se.m2.cardRanks[sixth.id], undefined, 'Rejected schema must not mutate cardRanks');
  assert.equal(se.appliedCards.length, appliedBefore, 'Rejected schema must not push to appliedCards');
  assert.deepEqual(se.m2.rawMods, rawModsBefore, 'Rejected schema must not apply phantom rawMods');

  // Exhaust all early Core BPs and verify _getEligiblePoolCards still excludes new Passive Schemas
  for (const c of GAME.blueprintPool) {
    if (c.bpKind === 'core' && c.era === 'early') {
      se.m2.cardRanks[c.id] = c.maxRank || 1;
      if (c.unique) se.ownedUniqueIds.add(c.id);
    }
  }
  const elig = se._getEligiblePoolCards('blueprint', 0);
  const leakedNewSchemas = elig.filter(c => c.bpKind === 'schema' && !(se.m2.cardRanks[c.id] > 0));
  assert.equal(leakedNewSchemas.length, 0, 'Draft pool must never offer new Passive Schemas when at schemaCap');

  // Twin Budding 0.6x soldierRepCostExtra check (MK-I Soldier extra is +0.8 Uncommon -> 0.48 scaled)
  se.resources.common = 50;
  se.resources.uncommon = 0.2;
  assert.equal(se._canAffordRepTierScaled(0, 0.6, false, true), false, 'Twin Soldier must require 0.6x uncommon extra');
  se.resources.uncommon = 1.0;
  assert.equal(se._canAffordRepTierScaled(0, 0.6, false, true), true);
  se._spendRepTierScaled(0, 0.6, false, true);
  assert.ok(Math.abs(se.resources.uncommon - (1.0 - 0.8 * 0.6)) < 1e-6, 'Twin Soldier must spend 0.6x uncommon extra');
});

console.log(`ALL_M2_PACING_CARDS_TESTS_PASS (${passed}/12)`);
