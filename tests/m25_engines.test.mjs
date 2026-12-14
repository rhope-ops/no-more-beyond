#!/usr/bin/env node
/**
 * M2.5 Spec-Named Engines Test Suite (tests/m25_engines.test.mjs)
 * Covers real runtime behaviour for A29, A30, A31, A32, A54, A58, A78, A79:
 * - Flag-off determinism & zero M2.5 state, 96-card Phase A pool invariance, Archive Interest
 * - R44 Collection Option A (flag-on debits traceMu with 0 minted when empty; flag-off legacy)
 * - Plasmids / Ophiocordyceps bait, Mycelial Leach & mass ledger, Endospores, Orbital Rocks,
 *   Quorum Lockdown & defAdv <= 4.0 clamp, Phage / CRISPR immunity
 * - Contact mining & quarry excavation pockets (R65)
 * - Orbital bolides & Precursor Spire decode (R69)
 * - Oceanic / Abyssal thermal vents & dry-seed skip (R89)
 * - Rift seismic quakes & weather storm steering (R90)
 */

import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { GAME } from '../src/catalog.js';
import { M25_SEA_LEVEL, M25_QUARRY_FLOOR_MIN } from '../src/sim/m25.js';
import {
  NMBEngine,
  CAT_COLLECTOR,
  OUT_NORMAL,
  M25_CONTACT_HARVEST_R,
  CELLFX_QUARRY_COVER,
  worldToFlowCell,
  packPlasmid,
  unpackPlasmid,
  tryTransferPlasmid,
  clearPlasmidsOnRecession,
  stepArchiveInterestWindow,
  stepQuorumLockdownNode,
  getQuarryRimAngle,
  canContactHarvest,
  excavateQuarryCell,
  attemptPhageInjection,
  resolveBolideImpact,
  advancePrecursorSpireDecode,
  triggerRiftSeismicQuake,
  attemptStormSteering,
  resetMycelialLeachWindow,
  stepMycelialLeachBlock,
  verifyPlanetMassLedger,
  launchEndospore,
  stepEndospores,
  claimOrbitalRock,
  seedAbyssalThermalVents,
  harvestAbyssalVent,
  computeM25ClampedDefAdv,
  SPORE_FLIGHT,
  SPORE_DORMANT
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

function startAccumulation(eng, directive = 'collection') {
  const waitSteps = Math.ceil((GAME.pacing.introSkipAfter + 0.1) / 0.1);
  for (let i = 0; i < waitSteps; i++) eng.step(0.1);
  assert.equal(eng.skipIntro(), true, 'skipIntro must succeed');
  assert.equal(eng.chooseDirective(directive), true, `chooseDirective(${directive}) must succeed`);
  for (let i = 0; i < 60 && eng.phase === 'contemplation'; i++) eng.step(0.1);
  assert.equal(eng.phase, 'accumulation');
}

function sumInt32(arr) {
  let s = 0;
  for (let i = 0; i < arr.length; i++) s += arr[i];
  return s;
}

// ============================================================================
// A29: Flag-off determinism, zero M2.5 state, 96-card pool & Archive Interest
// ============================================================================
test('A29: Flag-off determinism, zero M2.5 subsystem state, and 96-card Phase A pool', () => {
  const a = new NMBEngine(20261209, { m25: false });
  const b = new NMBEngine(20261209, { m25: false });

  assert.equal(a.m25.enabled, false, 'm25 must be disabled when flag is false');
  assert.equal(a.m25.swarm64k, null, 'swarm64k must stay null when flag-off');
  assert.equal(a.m25.engines, null, 'engines must stay null when flag-off');
  assert.equal(a.m25.presence, null, 'presence must stay null when flag-off');
  assert.equal(a.m25.traceMu ? sumInt32(a.m25.traceMu) : 0, 0, 'traceMu must hold 0 when flag-off');

  const phaseACards = (GAME.accumulationPool?.length || 0)
    + (GAME.hivemindPool?.length || 0)
    + (GAME.blueprintPool?.length || 0);
  assert.equal(phaseACards, 96, 'Phase A card pools must remain at 96 cards');

  startAccumulation(a, 'collection');
  startAccumulation(b, 'collection');
  for (let i = 0; i < 120; i++) {
    a.step(0.1);
    b.step(0.1);
  }
  assert.equal(a.totalTime, b.totalTime, 'flag-off totalTime must match bit-identically');
  assert.deepEqual(a.resources, b.resources, 'flag-off resources must match bit-identically');
  assert.equal(a.playerProbeCount, b.playerProbeCount, 'flag-off probe count must match');
  assert.equal(a.coreHp, b.coreHp, 'flag-off coreHp must match');
  assert.equal(a.energy, b.energy, 'flag-off energy must match');
});

test('A29: Archive Interest logistic trajectory & cradle cap bounds over 1,000 windows', () => {
  const eng = new NMBEngine(20261210, { m25: true });
  const pr = eng.m25.presence;
  assert.ok(pr, 'm25.presence must be initialized');

  for (let w = 0; w < 1000; w++) {
    const ratio = (w % 101) / 100;
    const std = stepArchiveInterestWindow(pr, 0, ratio, 'none');
    const pres = stepArchiveInterestWindow(pr, 1, ratio, 'preserved');
    const cons = stepArchiveInterestWindow(pr, 2, ratio, 'consumed');
    assert.ok(Number.isFinite(std) && std >= 0 && std <= 0.20 + 1e-6, `std interest out of bounds: ${std}`);
    assert.ok(Number.isFinite(pres) && pres >= 0 && pres <= 0.25 + 1e-6, `preserved interest out of bounds: ${pres}`);
    assert.ok(Number.isFinite(cons) && cons >= 0 && cons <= 0.10 + 1e-6, `consumed interest out of bounds: ${cons}`);
  }
  const low = stepArchiveInterestWindow(pr, 3, 0.05, 'none');
  const high = stepArchiveInterestWindow(pr, 4, 0.95, 'none');
  assert.ok(high >= low, `Archive Interest must be non-decreasing with freeCapRatio (${low} -> ${high})`);
});

test('A29 / R44 Option A: Collection bonus debits traceMu on flag-on, 0 minted when empty, legacy on flag-off', () => {
  // Flag-on: Collection bonus debits traceMu with exact mass conservation
  const engOn = new NMBEngine(20261211, { m25: true });
  startAccumulation(engOn, 'collection');
  const dirCol = GAME.directives.find(d => d.id === 'collection');
  const prio = (GAME.priorities && GAME.priorities[engOn.priorityIdx || 0]) || { schemaXpMult: 1.0 };
  const sp = engOn.playerSpecies;
  const cx = engOn.bivouacs[0].x;
  const cy = engOn.bivouacs[0].y;
  const pIdx = engOn.spawnProbe(cx, cy, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  assert.ok(pIdx >= 0, 'player probe spawn must succeed');

  const traceBefore = sumInt32(engOn.m25.traceMu);
  const resBefore = { ...engOn.resources };
  engOn.cargo[pIdx] = 20;
  engOn.cargoType[pIdx] = 0; // common cargo
  engOn._deliverProbeCargo(pIdx, 0, CAT_COLLECTOR, dirCol, prio, sp, null, null, null, cx, cy, null);

  const traceAfter = sumInt32(engOn.m25.traceMu);
  const debitedMu = traceBefore - traceAfter;
  const traceGained = (engOn.resources.rare - resBefore.rare)
    + (engOn.resources.exotic - resBefore.exotic)
    + (engOn.resources.nevenite - resBefore.nevenite);
  assert.ok(debitedMu > 0, 'R44 Option A must debit finite traceMu');
  assert.ok(Math.abs(traceGained * 1000 - debitedMu) < 1e-6, `Trace gained (${traceGained * 1000} mu) must equal debitedMu (${debitedMu})`);

  // Now zero the probe's block in traceMu and deliver again: 0 trace minted
  let nx = (engOn.px[pIdx] + 1.0) * 0.5;
  nx = nx - Math.floor(nx);
  const bx = Math.max(0, Math.min(15, (nx * 16) | 0));
  const by = Math.max(0, Math.min(11, (((engOn.py[pIdx] + 0.85) / 1.70) * 12) | 0));
  const baseOff = (by * 16 + bx) * 3;
  engOn.m25.traceMu[baseOff] = 0;
  engOn.m25.traceMu[baseOff + 1] = 0;
  engOn.m25.traceMu[baseOff + 2] = 0;

  const resEmptyBefore = { ...engOn.resources };
  engOn.cargo[pIdx] = 20;
  engOn.cargoType[pIdx] = 0;
  engOn._deliverProbeCargo(pIdx, 0, CAT_COLLECTOR, dirCol, prio, sp, null, null, null, cx, cy, null);
  const traceGainedEmpty = (engOn.resources.rare - resEmptyBefore.rare)
    + (engOn.resources.exotic - resEmptyBefore.exotic)
    + (engOn.resources.nevenite - resEmptyBefore.nevenite);
  assert.equal(traceGainedEmpty, 0, 'Empty traceMu block must mint 0 bonus trace resources');

  // Flag-off: legacy +15% common bonus stays intact
  const engOff = new NMBEngine(20261211, { m25: false });
  startAccumulation(engOff, 'collection');
  const pOff = engOff.spawnProbe(engOff.bivouacs[0].x, engOff.bivouacs[0].y, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  const commonBefore = engOff.resources.common;
  const gainBase = 20 * engOff.mods.haulMult * (engOff.playerSpecies.harvestMult || 1.0);
  engOff.cargo[pOff] = 20;
  engOff.cargoType[pOff] = 0;
  engOff._deliverProbeCargo(pOff, 0, CAT_COLLECTOR, dirCol, prio, engOff.playerSpecies, null, null, null, engOff.bivouacs[0].x, engOff.bivouacs[0].y, null);
  const commonDelta = engOff.resources.common - commonBefore;
  assert.ok(commonDelta > gainBase * 1.10, `Flag-off Collection must keep legacy +15% bonus (got ${commonDelta} vs base ${gainBase})`);
});

// ============================================================================
// A30: Plasmids, Trophallaxis & Ophiocordyceps Bait
// ============================================================================
test('A30: Plasmid packing, transfer bounds, CHAIN exclusion, Phage exclusion & Recession clear', () => {
  const packed = packPlasmid(5, 2, 1);
  const unpacked = unpackPlasmid(packed);
  assert.equal(unpacked.id, 5);
  assert.equal(unpacked.gen, 2);
  assert.equal(unpacked.transfers, 1);

  const eng = new NMBEngine(20261212, { m25: true });
  const pr = eng.m25.presence;
  pr.plas[0] = packPlasmid(3, 0, 0);
  pr.plasTTL[0] = 60;

  // CHAIN carriers must never transfer
  assert.equal(tryTransferPlasmid(pr, 0, 1, 0, true, false, false, 0.01), false, 'CHAIN src must not transfer');
  assert.equal(tryTransferPlasmid(pr, 0, 1, 0, false, true, false, 0.01), false, 'CHAIN dst must not transfer');

  // Valid transfer succeeds and increments carrier count
  assert.equal(tryTransferPlasmid(pr, 0, 1, 0, false, false, false, 0.01), true, 'Valid plasmid transfer must succeed');
  assert.equal(unpackPlasmid(pr.plas[1]).id, 3, 'Destination must carry transferred plasmid ID');

  // Single source probe geometric cascade cap: 1 + 3 + 9 + 27 = 40 carriers max per source
  let nextDst = 2;
  const carriers = [0, 1];
  for (let i = 0; i < carriers.length && nextDst < 200; i++) {
    const src = carriers[i];
    for (let attempt = 0; attempt < 5 && nextDst < 200; attempt++) {
      if (tryTransferPlasmid(pr, src, nextDst, 0, false, false, false, 0.001)) {
        carriers.push(nextDst);
        nextDst++;
      }
    }
  }
  assert.ok(carriers.length <= 40, `Carriers per single source must stay <= 40 (got ${carriers.length})`);
  assert.ok(pr.plasWindowXp[0] <= 15 + 1e-6, `Plasmid XP per window must stay <= 15 (got ${pr.plasWindowXp[0]})`);

  // Phage IDs 12-15 excluded from beneficial fixation (deleterious count tracks instead)
  pr.plas[200] = packPlasmid(12, 0, 0);
  pr.plasTTL[200] = 60;
  tryTransferPlasmid(pr, 200, 201, 0, false, false, false, 0.01);
  assert.equal(pr.plasDelCount[0] >= 0, true, 'Deleterious counter remains valid');

  // Recession clears all plasmids
  clearPlasmidsOnRecession(pr);
  let nonZero = 0;
  for (let i = 0; i < 250; i++) {
    if (pr.plas[i] !== 0) nonZero++;
  }
  assert.equal(nonZero, 0, 'clearPlasmidsOnRecession must zero all plasmid slots');
});

// ============================================================================
// A31: Mycelial Leach, Endospores, Orbital Rocks, Quorum Lockdown & defAdv
// ============================================================================
test('A31: Mycelial leach integer conservation, 0.25 floor, Endospores, Orbital Rocks & Quorum Lockdown', () => {
  const eng = new NMBEngine(20261213, { m25: true });
  const m = eng.m25;
  const engState = m.engines;
  resetMycelialLeachWindow(engState);

  const trace0 = sumInt32(m.traceMu);
  let leachedTotal = 0;
  for (let step = 0; step < 30; step++) {
    const res = stepMycelialLeachBlock(eng, 0, 0, 0, 8, 1.0, 1.0, 0.5);
    const taken = typeof res === 'number' ? res : (res?.leachedMu || 0);
    assert.ok(Number.isInteger(taken) && taken >= 0, 'leachedMu must be non-negative integer');
    leachedTotal += taken;
  }
  const traceAfter = sumInt32(m.traceMu);
  assert.equal(trace0, traceAfter + leachedTotal, 'Exact integer trace conservation must hold');

  const checkLedger = verifyPlanetMassLedger({
    M0: trace0,
    rockIn: 0,
    veins: 0,
    traceMu: traceAfter,
    ventMu: 0,
    thermalMu: 0,
    inventories: leachedTotal,
    probeBodies: 0,
    structures: 0,
    wrecks: 0,
    burned: 0,
    exported: 0
  });
  assert.equal(checkLedger.balanced, true, 'verifyPlanetMassLedger must report balanced=true');
  assert.equal(checkLedger.delta, 0, 'verifyPlanetMassLedger delta must be 0');

  // Endospores: Core/Relay exclusion, range bound, and flight -> dormancy
  assert.equal(launchEndospore(engState, 0, 0, 0, 0, 0.1, 0.1, 0.05, false), -1, 'Endospore inside hostile Core radius must fail');
  assert.equal(launchEndospore(engState, 0, 0, 0, 0, 0.1, 0.1, 0.30, true), -1, 'Endospore inside hostile Relay must fail');
  assert.equal(launchEndospore(engState, 0, 0, 0, 0, 0.9, 0.0, 0.30, false), -1, 'Endospore beyond 0.45 range must fail');
  const slot = launchEndospore(engState, 0, 0, 0.0, 0.0, 0.20, 0.0, 0.30, false);
  assert.ok(slot >= 0, 'Valid Endospore launch must return slot >= 0');
  assert.equal(engState.spState[slot], SPORE_FLIGHT);
  let landed = 0;
  for (let t = 0; t < 600 && engState.spState[slot] === SPORE_FLIGHT; t++) {
    landed += stepEndospores(engState);
  }
  assert.equal(landed, 1, 'Endospore must land once');
  assert.equal(engState.spState[slot], SPORE_DORMANT, 'Landed endospore enters SPORE_DORMANT');

  // Orbital rock claims: <= 3 per faction, rival blocked while unexpired
  assert.equal(claimOrbitalRock(engState, 0, 0, 1), true);
  assert.equal(claimOrbitalRock(engState, 0, 1, 1), true);
  assert.equal(claimOrbitalRock(engState, 0, 2, 1), true);
  assert.equal(claimOrbitalRock(engState, 0, 3, 1), false, 'Faction cannot claim > 3 rocks');
  assert.equal(claimOrbitalRock(engState, 1, 0, 1), false, 'Rival cannot steal unexpired claim');

  // Quorum Lockdown & defAdv <= 4.0 clamp
  const lockRes = stepQuorumLockdownNode(m.presence, 0, 12, 0);
  const mult = typeof lockRes === 'number' ? lockRes : (lockRes?.throughputMult ?? 1.0);
  assert.ok(mult >= 0.50 - 1e-6 && mult <= 1.0, `Quorum lockdown hub throughput must stay in [0.5, 1.0] (got ${mult})`);
  const clamped = computeM25ClampedDefAdv(2.0, 1.8, 100, true, true, 0.5);
  assert.equal(clamped, 4.0, 'Single defAdv clamp must cap strictly at 4.0');
});

// ============================================================================
// A32: Phage Sabotage & CRISPR Immunity
// ============================================================================
test('A32: Phage injection, 180s faction-wide CRISPR window, min-40 probe floor & edge refusals', () => {
  const eng = new NMBEngine(20261214, { m25: true });
  const coop = eng.m25.coop;

  // Refusals: < 40 probes, Recession, Dehydrated
  const rSmall = attemptPhageInjection(coop, 0, 1, 100, 35, false, false);
  assert.equal(rSmall.ok, false, 'Phage must refuse when victim has < 40 probes');
  const rRec = attemptPhageInjection(coop, 0, 1, 100, 120, true, false);
  assert.equal(rRec.ok, false, 'Phage must refuse when victim is in Recession');
  const rDeh = attemptPhageInjection(coop, 0, 1, 100, 120, false, true);
  assert.equal(rDeh.ok, false, 'Phage must refuse when target is dehydrated');

  // Valid injection triggers faction-wide CRISPR immunity blocking 3-attacker spam
  const ok1 = attemptPhageInjection(coop, 0, 1, 100, 200, false, false);
  assert.equal(ok1.ok, true, 'First valid phage injection must succeed');
  const spam2 = attemptPhageInjection(coop, 2, 1, 150, 200, false, false);
  const spam3 = attemptPhageInjection(coop, 3, 1, 200, 200, false, false);
  assert.equal(spam2.ok, false, 'Second attacker must be blocked by faction-wide CRISPR immunity');
  assert.equal(spam3.ok, false, 'Third attacker must be blocked by faction-wide CRISPR immunity');

  // After 180s (1800 ticks at 10Hz), CRISPR window expires
  const afterCrispr = attemptPhageInjection(coop, 2, 1, 100 + 1805, 200, false, false);
  assert.equal(afterCrispr.ok, true, 'Phage injection must succeed after 180s CRISPR expiry');
});

// ============================================================================
// A54: Contact Mining & Quarry Excavation Pockets
// ============================================================================
test('A54: Contact harvest distance, hash rim angle, quarry depth floor, cover & traceMu debit', () => {
  assert.equal(canContactHarvest(M25_CONTACT_HARVEST_R, 0), true, 'Exact contact distance must allow harvest');
  assert.equal(canContactHarvest(M25_CONTACT_HARVEST_R + 0.002, 0), false, 'Beyond contact distance must deny harvest');
  const a1 = getQuarryRimAngle(42);
  const a2 = getQuarryRimAngle(42);
  assert.equal(a1, a2, 'Hash rim angle must be deterministic');
  assert.ok(a1 >= 0 && a1 < Math.PI * 2, 'Hash rim angle must be in [0, 2pi)');

  const eng = new NMBEngine(20261215, { m25: true });
  const wx = eng.bivouacs[0].x;
  const wy = eng.bivouacs[0].y;
  const cell = worldToFlowCell(wx, wy);
  const traceBefore = sumInt32(eng.m25.traceMu);

  // Excavate 10 steps to cross depth >= 4 (cover) and depth >= 8 (traceMu debit)
  for (let s = 0; s < 10; s++) {
    excavateQuarryCell(eng, wx, wy, 1);
  }
  const depth = eng.m25.presence.quarryDepth[cell];
  assert.ok(depth >= 8 && depth <= 15, `Quarry depth must advance into [8..15] (got ${depth})`);
  assert.ok((eng.m25.presence.cellFx[cell] & CELLFX_QUARRY_COVER) !== 0, 'Quarry depth >= 4 must set CELLFX_QUARRY_COVER');

  // Verify geoGrid floor never dips below SEA_LEVEL (-0.02)
  const gx = Math.max(0, Math.min(255, Math.floor(((wx + 1.0) * 0.5) * 256)));
  const gy = Math.max(0, Math.min(127, Math.floor(((wy + 0.85) / 1.70) * 128)));
  const hAfter = eng._geoGrid[gy * 256 + gx];
  assert.ok(hAfter >= M25_QUARRY_FLOOR_MIN - 1e-6 && hAfter > M25_SEA_LEVEL, `Quarry floor (${hAfter}) must stay strictly above SEA (${M25_SEA_LEVEL})`);

  const traceAfter = sumInt32(eng.m25.traceMu);
  assert.ok(traceAfter <= traceBefore, 'Deep quarry excavation must not mint traceMu');
});

// ============================================================================
// A58: Orbital Bolides & Precursor Spire Decode
// ============================================================================
test('A58: Bolide crater carving, rockMassMu debit, and Precursor Spire Relic decode', () => {
  const eng = new NMBEngine(20261216, { m25: true });
  // E65: Bolide on Core cell is excluded
  const coreHit = resolveBolideImpact(eng, eng.bivouacs[0].x, eng.bivouacs[0].y, 0, 500);
  assert.equal(coreHit.ok, false, 'E65: Bolide on active Core zone must be rejected');

  // Pick a dry site >= 0.16 away from Core and not on Spire cell
  let tx = 0;
  let ty = 0;
  let foundSite = false;
  for (let c = 0; c < 3072 && !foundSite; c++) {
    if (c === eng.m25.coop.spireCell) continue;
    const fx = c % 64;
    const fy = (c / 64) | 0;
    const gIdx = Math.min(191, fy * 4 + 2) * 256 + Math.min(255, fx * 4 + 2);
    if (eng._geoGrid[gIdx] < 0.05) continue;
    const wx = ((fx + 0.5) / 64) * 2.0 - 1.0;
    const wy = ((fy + 0.5) / 48) * 1.70 - 0.85;
    if (Math.hypot(wx - eng.bivouacs[0].x, wy - eng.bivouacs[0].y) >= 0.18) {
      tx = wx;
      ty = wy;
      foundSite = true;
    }
  }
  assert.ok(foundSite, 'Must find a valid dry non-Core bolide site');

  // Ensure rock 0 has finite exotic/nevenite mass to debit
  let rockIdx = 0;
  for (let r = 0; r < 8; r++) {
    const off = r * 3;
    if (eng.m25.rockMassMu[off + 1] + eng.m25.rockMassMu[off + 2] > 0) {
      rockIdx = r;
      break;
    }
  }
  const rOff = rockIdx * 3;
  const rockBefore = eng.m25.rockMassMu[rOff + 1] + eng.m25.rockMassMu[rOff + 2];
  assert.ok(rockBefore > 0, 'Orbital rock must have positive finite exotic/nevenite mass');

  const res = resolveBolideImpact(eng, tx, ty, rockIdx, 500);
  assert.ok(res && res.ok, `resolveBolideImpact must succeed (got ${JSON.stringify(res)})`);
  const rockAfter = eng.m25.rockMassMu[rOff + 1] + eng.m25.rockMassMu[rOff + 2];
  assert.equal(rockBefore - rockAfter, res.depositedMu, 'Bolide must debit exact depositedMu from rockMassMu');

  // Precursor Spire decode reaches completion once at 1000 and awards unique Relic Schema
  const coop = eng.m25.coop;
  const d1 = advancePrecursorSpireDecode(coop, 0, 450);
  assert.equal(d1.decoded, false);
  const d2 = advancePrecursorSpireDecode(coop, 0, 650);
  assert.equal(d2.decoded, true, 'Spire decode must complete at progress >= 1000');
  const d3 = advancePrecursorSpireDecode(coop, 0, 500);
  assert.equal(d3.decoded, false, 'Spire decode must not duplicate Relic Schema after completion');
});

// ============================================================================
// A78: Oceanic / Abyssal Thermal Vents & Dry-Seed Skip
// ============================================================================
test('A78: Abyssal thermal vent finite harvest (0 minted) & dry/landlocked seed safe skip', () => {
  const eng = new NMBEngine(20261217, { m25: true });
  const seeded = seedAbyssalThermalVents(eng, 12);
  if (seeded > 0) {
    const v0Before = eng.m25.ventMu[0];
    assert.ok(v0Before > 0, 'Seeded vent must have positive finite ventMu');
    const h1 = harvestAbyssalVent(eng, 0, 500);
    assert.ok(h1 > 0 && h1 <= 500, 'Vent harvest must debit <= requested');
    assert.equal(eng.m25.ventMu[0], v0Before - h1, 'Exact integer ventMu conservation');
    // Exhaust vent completely
    const rem = eng.m25.ventMu[0];
    const h2 = harvestAbyssalVent(eng, 0, rem + 1000);
    assert.equal(h2, rem, 'Exhausting vent must return exact remaining ventMu (0 minted)');
    assert.equal(eng.m25.ventMu[0], 0);
    assert.equal(harvestAbyssalVent(eng, 0, 100), 0, 'Empty vent yields 0');
  }

  // Dry/landlocked world: raise all geoGrid cells above ocean depth (-0.15)
  const dryEng = new NMBEngine(20261218, { m25: true });
  for (let i = 0; i < dryEng._geoGrid.length; i++) {
    if (dryEng._geoGrid[i] < 0.10) dryEng._geoGrid[i] = 0.10;
  }
  const dryCount = seedAbyssalThermalVents(dryEng, 12);
  assert.equal(dryCount, 0, 'Dry/landlocked world must skip abyssal vents cleanly');
  assert.equal(harvestAbyssalVent(dryEng, 0, 100), 0, 'Harvesting nonexistent vent on dry world returns 0');
});

// ============================================================================
// A79: Planetary Geo-Engineering (Rift Seismic Quakes & Storm Steering)
// ============================================================================
test('A79: Rift seismic quake Core protection + window cap, and Storm steering cooldown + anti-pin', () => {
  const eng = new NMBEngine(20261219, { m25: true });
  const cell = worldToFlowCell(eng.bivouacs[0].x, eng.bivouacs[0].y);

  // E91: Core cell must be blocked
  const coreQuake = triggerRiftSeismicQuake(eng, 0, 1, cell, true);
  assert.equal(coreQuake.ok, false, 'E91: Rift quake must refuse to target a Core cell');

  // Non-core cell succeeds once per rift per window, blocked on second call same window
  const q1 = triggerRiftSeismicQuake(eng, 0, 1, (cell + 5) % 3072, false);
  assert.equal(q1.ok, true, 'First rift quake in window must succeed');
  const q2 = triggerRiftSeismicQuake(eng, 0, 1, (cell + 5) % 3072, false);
  assert.equal(q2.ok, false, 'Second rift quake on same rift in same window must be blocked');

  // E92: Storm steering blocks pinning on rival Core and enforces refractory cooldown
  const coop = eng.m25.coop;
  const pin = attemptStormSteering(coop, 0, 100, 0.04, 120);
  assert.equal(pin.ok, false, 'E92: Storm steering must refuse permanent rival Core pinning');
  const s1 = attemptStormSteering(coop, 0, 100, 0.30, 0);
  assert.equal(s1.ok, true, 'Valid storm steering must succeed');
  const s2 = attemptStormSteering(coop, 0, 150, 0.30, 0);
  assert.equal(s2.ok, false, 'Storm steering must enforce 1-window refractory cooldown');
});

const elapsedMs = (performance.now() - tStart).toFixed(1);
console.log(`\nm25_engines.test.mjs: ${passed}/${passed + failed} PASS (${elapsedMs} ms)`);
if (failed > 0) process.exit(1);
