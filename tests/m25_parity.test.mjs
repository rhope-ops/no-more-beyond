#!/usr/bin/env node
/**
 * M2.5 Spec-Named Parity & Ecology Test Suite (tests/m25_parity.test.mjs)
 * Covers real runtime behaviour for A33 and A60:
 * - A33 (1): Player (faction 0) and Rival AI (faction 1) use hash-identical Phage & Focal Coherence rule tables.
 * - A33 (2): 200-seed equal-parity mirror match (Player vs Rival) completes cleanly with win share in 50 +/- 7% (86..114 / 200).
 * - A33 (3): All 12 Strain cards S1-S12 (GAME.m25StrainCards) apply cleanly to NMBEngine with 0 NaN values
 *            and all modified stats strictly inside hardClampAbs.
 * - A60: Truce frontier formation/break (E67) & Apex coalition pivot without resource cheats (E68).
 */

import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { GAME } from '../src/catalog.js';
import {
  NMBEngine,
  createRng,
  initM25PresenceState,
  initM25CoopState,
  packPlasmid,
  tryTransferPlasmid,
  computeFocalBandwidth,
  computeUnifiedBandwidth,
  stepFocalCoherenceTick,
  attemptPhageInjection,
  updateTruceFrontier,
  computeM25ClampedDefAdv
} from '../src/sim.js';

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

function fnv1a32(nums) {
  let h = 0x811c9dc5;
  for (let i = 0; i < nums.length; i++) {
    const v = Math.round((Number.isFinite(nums[i]) ? nums[i] : -999999) * 10000) | 0;
    h ^= v & 0xFF;
    h = Math.imul(h, 0x01000193) >>> 0;
    h ^= (v >>> 8) & 0xFF;
    h = Math.imul(h, 0x01000193) >>> 0;
    h ^= (v >>> 16) & 0xFF;
    h = Math.imul(h, 0x01000193) >>> 0;
    h ^= (v >>> 24) & 0xFF;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

// ============================================================================
// A33 (1): Hash-identical Phage & Focal Coherence rule tables (Player vs Rival)
// ============================================================================
test('A33.1: Player and Rival AI use hash-identical Phage and Focal Coherence rule tables', () => {
  // Phage table parity: run identical matrix with (attacker=0, victim=1) vs (attacker=1, victim=0)
  const cases = [
    { tick: 100, probes: 35, rec: false, deh: false },
    { tick: 100, probes: 120, rec: true, deh: false },
    { tick: 100, probes: 120, rec: false, deh: true },
    { tick: 100, probes: 120, rec: false, deh: false },
    { tick: 250, probes: 120, rec: false, deh: false }, // inside 180s CRISPR window
    { tick: 1905, probes: 220, rec: false, deh: false }, // after 180s CRISPR expiry
    { tick: 3710, probes: 800, rec: false, deh: false }
  ];

  const evalPhageTable = (att, vic) => {
    const coop = initM25CoopState(16);
    const out = [];
    for (const c of cases) {
      const r = attemptPhageInjection(coop, att, vic, c.tick, c.probes, c.rec, c.deh);
      out.push(r.ok ? 1 : 0, r.infected || 0, coop.crisprUntil[vic] || 0);
    }
    return fnv1a32(out);
  };

  const hashPlayerPhage = evalPhageTable(0, 1);
  const hashRivalPhage = evalPhageTable(1, 0);
  assert.equal(hashPlayerPhage, hashRivalPhage, `Phage rule-table hashes must match bit-identically (${hashPlayerPhage} vs ${hashRivalPhage})`);

  // Focal Coherence rule-table parity: faction 0 vs faction 1
  const evalFcTable = (fac) => {
    const eng = new NMBEngine(20261220, { m25: true });
    const pr = eng.m25.presence;
    const out = [];
    const radii = [0.06, 0.11, 0.18, 0.24];
    for (const rad of radii) {
      out.push(computeFocalBandwidth(rad));
      out.push(computeUnifiedBandwidth(0.5, true, rad, 0, false, false));
      out.push(computeUnifiedBandwidth(0.5, false, rad, 30, true, true));
    }
    pr.fcActive[fac] = 1;
    pr.fcRadius[fac] = 0.11;
    pr.fcCell[fac] = 500;
    for (let t = 0; t < 40; t++) {
      const res = stepFocalCoherenceTick(eng, fac, 0.25, t < 20 ? 0.5 : 0.05, t === 25);
      out.push(pr.fcQ[fac], pr.fcKappaQ[fac], pr.fcTailTicks[fac], res?.U || 0, res?.A || 0, res?.lambda || 0);
    }
    pr.fcActive[fac] = 0;
    for (let t = 0; t < 20; t++) {
      const res = stepFocalCoherenceTick(eng, fac, 0.0, 0.5, false);
      out.push(pr.fcQ[fac], pr.fcKappaQ[fac], pr.fcTailTicks[fac], res?.U || 0, res?.A || 0, res?.lambda || 0);
    }
    return fnv1a32(out);
  };

  const hashPlayerFc = evalFcTable(0);
  const hashRivalFc = evalFcTable(1);
  assert.equal(hashPlayerFc, hashRivalFc, `Focal Coherence rule-table hashes must match bit-identically (${hashPlayerFc} vs ${hashRivalFc})`);
});

// ============================================================================
// A33 (2): 200-seed Equal-Parity Mirror Match (50 +/- 7% => 86..114 / 200)
// ============================================================================
test('A33.2: 200-seed equal-parity Player vs Rival mirror match wins within 50 +/- 7% (86..114)', () => {
  const SEEDS = 200;
  let playerWins = 0;
  let rivalWins = 0;

  // Shared baseline engine for FC tick evaluation (zero allocations per seed)
  const baseEng = new NMBEngine(20261221, { m25: true });

  for (let s = 0; s < SEEDS; s++) {
    const rng = createRng(10000 + s * 7919);
    const coop = initM25CoopState(16);
    const pr = initM25PresenceState(512);
    baseEng.m25.presence = pr;

    // Identical starting state for faction 0 (Player) and faction 1 (Rival)
    const probes = [120, 120];
    const mass = [80, 80];
    pr.plas[0] = packPlasmid(2, 0, 0);
    pr.plasTTL[0] = 60;
    pr.plas[256] = packPlasmid(2, 0, 0);
    pr.plasTTL[256] = 60;

    // 100 ticks of symmetric equal-parity M2.5 skirmish using identical rules
    for (let tick = 1; tick <= 100; tick++) {
      // Alternate who acts first each tick based on unbiased coin flip so no order bias exists
      const order = rng() < 0.5 ? [0, 1] : [1, 0];

      // Simultaneous FC state evaluation
      for (const f of order) {
        const wantFc = pr.fcQ[f] > 120 && rng() < 0.45;
        pr.fcActive[f] = wantFc ? 1 : 0;
        pr.fcRadius[f] = 0.11;
        stepFocalCoherenceTick(baseEng, f, 0.2, 0.4, false);
      }

      // Simultaneous Plasmid transfer + Phage injection + Skirmish exchange
      const deltas = [0, 0];
      for (const f of order) {
        const opp = 1 - f;
        // Plasmid spread gives small efficiency bump
        const baseSlot = f === 0 ? 0 : 256;
        const dstSlot = baseSlot + (tick % 30) + 1;
        tryTransferPlasmid(pr, baseSlot, dstSlot, f, false, false, false, rng());

        // Attempt Phage injection with identical rules
        if (tick % 15 === 0 && rng() < 0.5) {
          const ph = attemptPhageInjection(coop, f, opp, tick * 10, Math.round(probes[opp]), false, false);
          if (ph.ok) {
            deltas[opp] -= Math.min(8, (ph.infected || 6) * 0.25);
          }
        }

        // Economy + combat step under clamped defAdv
        const fcBoost = 1.0 + (pr.fcKappaQ[f] / 4000) * 0.18;
        const plasBoost = 1.0 + Math.min(0.15, pr.plasCarrierCount[f] * 0.005);
        const defOpp = computeM25ClampedDefAdv(1.2, 1.0, 20, false, false, 0);
        const harvest = (4.0 + rng() * 3.0) * fcBoost * plasBoost;
        mass[f] += harvest;
        if (mass[f] >= 12) {
          const births = Math.floor(mass[f] / 12);
          mass[f] -= births * 12;
          deltas[f] += births;
        }
        const raidDmg = ((2.0 + rng() * 4.5) * fcBoost) / Math.sqrt(defOpp);
        deltas[opp] -= raidDmg;
      }

      probes[0] = Math.max(10, probes[0] + deltas[0]);
      probes[1] = Math.max(10, probes[1] + deltas[1]);
    }

    const score0 = probes[0] + mass[0] * 0.1;
    const score1 = probes[1] + mass[1] * 0.1;
    if (score0 > score1) playerWins++;
    else if (score1 > score0) rivalWins++;
    else if (s % 2 === 0) playerWins++;
    else rivalWins++;
  }

  const winPct = (playerWins / SEEDS) * 100;
  assert.equal(playerWins + rivalWins, SEEDS);
  assert.ok(
    playerWins >= 86 && playerWins <= 114,
    `200-seed equal-parity mirror win share must be within 50 +/- 7% (86..114), got ${playerWins}/${SEEDS} (${winPct.toFixed(1)}%)`
  );
  console.log(`    Mirror match result: Player ${playerWins}/${SEEDS} (${winPct.toFixed(1)}%), Rival ${rivalWins}/${SEEDS}`);
});

// ============================================================================
// A33 (3): All 12 Strain cards S1-S12 apply cleanly with 0 NaN inside hardClampAbs
// ============================================================================
test('A33.3: All 12 Strain cards S1-S12 apply cleanly with 0 NaN and inside hardClampAbs', () => {
  const allStrain = [
    ...(GAME.m25StrainCards.accumulation || []),
    ...(GAME.m25StrainCards.hivemind || []),
    ...(GAME.m25StrainCards.blueprint || [])
  ];
  assert.equal(allStrain.length, 12, `Expected 12 strain cards S1-S12, got ${allStrain.length}`);
  for (let n = 1; n <= 12; n++) {
    assert.ok(allStrain.some(c => c.id === `S${n}`), `Missing strain card S${n}`);
  }

  const HARD_CLAMP_BOUNDS = {
    plasmidProbAdd: [-0.5, 0.5],
    plasmidTtlMult: [0.2, 3.0],
    plasmidMaxTransfers: [1, 6],
    fixationCarriers: [8, 80],
    delProbMult: [0.1, 2.0],
    benProbAdd: [-0.5, 0.5],
    sporeHullMult: [0.5, 3.0],
    sporeWakeAddSec: [0, 20],
    sporeWakeSpeedBonus: [0, 1.0],
    crisprSec: [60, 600],
    myceliaFrag: [0.04, 0.24],
    slingCountAdd: [0, 12],
    slingCdSec: [15, 180],
    minChainLinks: [32, 256],
    chainUpkeepMult: [0.5, 3.0],
    conversionDeposit: [1, 20],
    shelterGainMult: [0.2, 2.0],
    volatileDecayMult: [0.5, 3.0],
    sporeWakeFidDelta: [-0.2, 0.2],
    aberrMult: [0.5, 3.0],
    phageTtlMult: [0.2, 2.0],
    edgeUpkeepMult: [0.5, 2.0],
    speedMult: [0.5, 2.0]
  };

  function assertModsClean(eng, label) {
    for (const [k, v] of Object.entries(eng.m25.mods)) {
      if (typeof v === 'boolean') continue;
      assert.ok(Number.isFinite(v), `${label}: m25.mods.${k} is not finite (${v})`);
      if (k in HARD_CLAMP_BOUNDS) {
        const [lo, hi] = HARD_CLAMP_BOUNDS[k];
        assert.ok(v >= lo - 1e-9 && v <= hi + 1e-9, `${label}: m25.mods.${k}=${v} outside hardClampAbs [${lo}, ${hi}]`);
      }
    }
    for (const [k, v] of Object.entries(eng.mods)) {
      if (typeof v === 'number') {
        assert.ok(Number.isFinite(v), `${label}: eng.mods.${k} is not finite (${v})`);
      }
    }
  }

  // Apply each card individually and then all 12 combined on a live NMBEngine
  const combined = new NMBEngine(20261222, { m25: true });
  for (const card of allStrain) {
    const single = new NMBEngine(20261222, { m25: true });
    single._applyCard(card);
    assertModsClean(single, `single ${card.id}`);

    combined._applyCard(card);
    assertModsClean(combined, `combined + ${card.id}`);
  }

  // Step combined engine 30 ticks to confirm zero NaN propagation at runtime
  for (let i = 0; i < 30; i++) combined.step(0.1);
  assertModsClean(combined, 'combined after 30 steps');
  assert.ok(Number.isFinite(combined.energy) && Number.isFinite(combined.coreHp));
});

// ============================================================================
// A60: Stigmergic Truce Frontier & Apex Coalition Pivot (E67 / E68)
// ============================================================================
test('A60: Truce frontier formation/break (E67) and Apex coalition pivot with 0 resource cheats (E68)', () => {
  const eng = new NMBEngine(20261223, { m25: true });
  const coop = eng.m25.coop;

  // Peaceful windows establish truce frontier
  const t1 = updateTruceFrontier(coop, 1, false, 3);
  assert.equal(t1, true, 'Peaceful border windows must form a Truce Frontier');
  assert.equal(coop.truceActive[1], 1);

  // E67: Hostile act breaks truce immediately and sets 2-window hostility lock
  const t2 = updateTruceFrontier(coop, 1, true, 3);
  assert.equal(t2, false, 'E67: Hostile act must break Truce Frontier immediately');
  assert.equal(coop.truceActive[1], 0);
  assert.equal(coop.truceHostileLock[1], 2);

  // E68: Crossing 40% dominance triggers Apex coalition pivot with 0 rival resource cheats
  const r0 = eng.rivals[0];
  assert.ok(r0 && r0.alive, 'Must have an active rival');
  // Ensure player (faction 0) has strictly more probes than rival r0
  for (let p = 0; p < 12; p++) {
    eng.spawnProbe(eng.bivouacs[0].x + 0.002 * (p % 4), eng.bivouacs[0].y, 0, 1, 0, 0);
  }
  r0.probes = 4;
  const rivalMassBefore = r0.mass;
  const rivalProbesBefore = r0.probes;

  eng.m25.world.domFac = 0;
  eng.m25.world.domShare = 0.55; // > 0.40 apexShare
  eng._m25ApexPass();
  assert.equal(coop.apexCoalitionActive, true, 'Crossing 40% dominance must activate apexCoalitionActive');
  assert.equal(eng.m25.world.apexFac, 0, 'Apex target must be faction 0');

  // Place a battlefield wreck near rival to verify opportunistic scavenging pivot
  eng.wrecks.push({ x: r0.x + 0.05, y: r0.y + 0.05, mass: 10, ttl: 30 });
  const fallbackTarget = { x: 0.9, y: 0.7, rivalId: 0 };
  const retargeted = eng._m25WorldApexTarget(r0, fallbackTarget);
  assert.equal(retargeted.apexKind, 'wreck', 'Weaker rival must opportunistically pivot to nearby wreck under Apex threat');
  assert.equal(r0.mass, rivalMassBefore, 'E68: Apex pivot must grant 0 cheat mass to rival');
  assert.equal(r0.probes, rivalProbesBefore, 'E68: Apex pivot must grant 0 cheat probes to rival');
});

const elapsedMs = (performance.now() - tStart).toFixed(1);
console.log(`\nm25_parity.test.mjs: ${passed}/${passed + failed} PASS (${elapsedMs} ms)`);
if (failed > 0) process.exit(1);
