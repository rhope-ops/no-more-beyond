#!/usr/bin/env node
/**
 * M2.5 Spec-Named Presence, Mutators, Lineages, Ecotypes, Schism & Replay Test Suite (tests/m25_presence.test.mjs)
 * Covers real runtime behaviour for A43, A44, A49, A71 (R82 mutators), A76 (R87 replay), A80 (R91 ecotypes & Rogue Schism):
 * - A43: Multi-seed determinism & Doctrine Propagation Wave timing
 * - A44: 2-override pruning, Unified Bandwidth, Focal Coherence, Cooperative Choir, Avatar imprint/reabsorb
 * - A49: 64-goal Geodesic Flow-Field, concave/ocean avoidance & unreachable island sentinel
 * - A71: All 6 World Mutators (TIDAL, ARCH + E81 dry island, BOMB, PANTHEON 6 rivals/7 lineages, SANDBOX no collapse, ZEN suppressed raids)
 * - R70: lineageOfFaction across 7 lineages, myceliaExposedTicks +25% damage & 10 Hz countdown, myceliaFrag harvest penalty
 * - A80 / R91: Live resolveRegionalEcotype packing into swarm64k.vboPacked bits 14..15 (countEcotypes)
 *              & 10 Hz Rogue Schism telegraph, E93 cancel, splinter hive spawn, 8-tick re-tag slice & P9 0-bounty reconquest
 * - A76 / R87: Deterministic replay round-trip & E87 version mismatch rejection
 */

import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { GAME } from '../src/catalog.js';
import {
  NMBEngine,
  CAT_COLLECTOR,
  CAT_SOLDIER,
  OUT_NORMAL,
  M25_ACTIVE_OVERRIDES,
  M25_RETIRED_OVERRIDES,
  M25_DOC_T_MIN,
  M25_DOC_T_MAX,
  M25_FLOW_MAX_GOALS,
  M25_UNREACHABLE,
  worldToFlowCell,
  requestM25FlowGoal,
  stepM25FlowField,
  sampleM25Flow,
  spawnSwarm64kProbe,
  isPointNightside,
  isOverrideAllowedM25,
  computeUnifiedBandwidth,
  stepFocalCoherenceTick,
  emitDoctrineWave,
  stepDoctrinePropagation,
  getEffectiveDoctrineAtCell,
  openCooperativeAssembly,
  contributeAssemblyHelper,
  resolveAssemblyTimeout,
  scoreAvatarImprint,
  getAvatarMemoryLock,
  reabsorbAvatar,
  formatMutatorSeed,
  parseMutatorSeed,
  createReplayRecorder,
  recordReplayInput,
  validateReplayPayload,
  resolveRegionalEcotype,
  stepRogueSchismCheck
} from '../src/sim.js';
import { m25StepRogueSchism } from '../src/sim/m25_engines.js';
import { countEcotypes } from '../src/ux/chronicle.js';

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
  assert.equal(eng.skipIntro(), true);
  assert.equal(eng.chooseDirective(directive), true);
  for (let i = 0; i < 60 && eng.phase === 'contemplation'; i++) eng.step(0.1);
  assert.equal(eng.phase, 'accumulation');
}

// ============================================================================
// A43: Multi-seed Determinism & Doctrine Propagation Wave
// ============================================================================
test('A43: Multi-seed determinism & Doctrine Propagation Wave progressive arrival', () => {
  for (let s = 0; s < 10; s++) {
    const seed = 30000 + s * 137;
    const a = new NMBEngine(seed, { m25: true });
    const b = new NMBEngine(seed, { m25: true });
    startAccumulation(a, 'expansion');
    startAccumulation(b, 'expansion');
    emitDoctrineWave(a, 0, 7, a.m25.tick);
    emitDoctrineWave(b, 0, 7, b.m25.tick);
    for (let t = 0; t < 40; t++) {
      a.step(0.1);
      b.step(0.1);
    }
    assert.equal(a.totalTime, b.totalTime, `Seed ${seed}: totalTime drift`);
    assert.deepEqual(a.resources, b.resources, `Seed ${seed}: resources drift`);
    assert.equal(a.energy, b.energy, `Seed ${seed}: energy drift`);
    assert.deepEqual(
      Array.from(a.m25.presence.docCell.subarray(0, 64)),
      Array.from(b.m25.presence.docCell.subarray(0, 64)),
      `Seed ${seed}: docCell wave state drift`
    );
  }

  // Verify wave arrives progressively across M25_DOC_T_MIN..M25_DOC_T_MAX
  const eng = new NMBEngine(30999, { m25: true });
  const t0 = eng.m25.tick;
  const waveOk = emitDoctrineWave(eng, 0, 8, t0);
  assert.equal(waveOk.emitted, true, 'emitDoctrineWave must accept new doctrine');
  const coreCell = worldToFlowCell(eng.bivouacs[0].x, eng.bivouacs[0].y);
  stepDoctrinePropagation(eng, 0, t0 + 1);
  assert.equal(getEffectiveDoctrineAtCell(eng, 0, coreCell, t0 + 1), 8, 'Core cell updates immediately');
  stepDoctrinePropagation(eng, 0, t0 + M25_DOC_T_MAX + 5);
  assert.equal(getEffectiveDoctrineAtCell(eng, 0, (coreCell + 1500) % 3072, t0 + M25_DOC_T_MAX + 5), 8, 'Far cell receives wave after T_MAX');
  assert.ok(M25_DOC_T_MIN === 50 && M25_DOC_T_MAX === 80);
});

// ============================================================================
// A44: Presence, Bandwidth, Choir & Avatar Gate
// ============================================================================
test('A44: 2-override pruning, Unified Bandwidth, Focal Coherence, Choir & Avatar lifecycle', () => {
  assert.equal(M25_ACTIVE_OVERRIDES.length, 2, 'Only 2 global Overrides remain active');
  for (const id of M25_ACTIVE_OVERRIDES) assert.equal(isOverrideAllowedM25(id), true);
  for (const id of M25_RETIRED_OVERRIDES) assert.equal(isOverrideAllowedM25(id), false);

  // Unified bandwidth reduces cleanly when FC and Avatar are off
  const bwOff = computeUnifiedBandwidth(0.75, false, 0.11, 0, false, false);
  const bwU = typeof bwOff === 'number' ? bwOff : bwOff.U;
  assert.ok(Math.abs(bwU - 0.75) < 1e-6, `Bandwidth with FC/Avatar off must equal pingFocusSum (got ${bwU})`);

  // Focal Coherence 1-tick pulse yields low kappaQ, sustained focus drains Q
  const eng = new NMBEngine(31001, { m25: true });
  const pr = eng.m25.presence;
  const qStart = pr.fcQ[0];
  pr.fcActive[0] = 1;
  stepFocalCoherenceTick(eng, 0, 0.0, 0.5, false);
  const kappaPulse = pr.fcKappaQ[0] / 4000;
  assert.ok(kappaPulse <= 0.03 + 1e-6, `1-tick FC pulse kappa must be <= 0.03 (got ${kappaPulse})`);
  for (let i = 0; i < 30; i++) stepFocalCoherenceTick(eng, 0, 0.0, 0.5, false);
  assert.ok(pr.fcQ[0] < qStart, 'Sustained FC focus must drain fcQ');

  // Cooperative Assembly Choir
  const coop = eng.m25.coop;
  const slot = openCooperativeAssembly(coop, 0, 100, 2, 0, 10, 1000, 0, false, false);
  assert.ok(slot >= 0, 'openCooperativeAssembly must return valid slot');
  contributeAssemblyHelper(coop, slot, 2, false);
  const timeoutRes = resolveAssemblyTimeout(coop, slot, 5000);
  assert.ok(timeoutRes && typeof timeoutRes === 'object', 'resolveAssemblyTimeout must return structured result');

  // Avatar imprint preview, memory lock, and E51 forced reabsorb / <60s 0 refund
  const imp1 = scoreAvatarImprint([10, 5, 2, 20, 1, 0], [0.2, 0.2, 0.2, 0.2, 0.2]);
  const imp2 = scoreAvatarImprint([10, 5, 2, 20, 1, 0], [0.2, 0.2, 0.2, 0.2, 0.2]);
  assert.equal(imp1.aspect, imp2.aspect, 'Avatar imprint preview must be 100% deterministic');
  assert.ok(getAvatarMemoryLock(2) > 0, 'Avatar memory lock must be positive');
  coop.avAlive[0] = 1;
  coop.avBornTick[0] = 100;
  const earlyRe = reabsorbAvatar(coop, 0, 200, false); // < 60s (600 ticks)
  assert.equal(earlyRe.reabsorbed, true);
  assert.equal(earlyRe.imprintGain, 0, '< 60s Reabsorb must yield 0 imprintGain');
  coop.avAlive[0] = 1;
  coop.avBornTick[0] = 100;
  const forcedRe = reabsorbAvatar(coop, 0, 800, true); // E51 forced
  assert.equal(coop.avAlive[0], 0, 'E51 forced reabsorb must deactivate Avatar cleanly');
  assert.equal(forcedRe.imprintGain, 0, 'E51 forced reabsorb must yield 0 imprintGain');
});

// ============================================================================
// A49: Geodesic Flow-Field Pathfinding & Unreachable Islands
// ============================================================================
test('A49: 64-goal Geodesic Flow-Field pathing and disconnected island unreachable sentinel', () => {
  const eng = new NMBEngine(31002, { m25: true });
  assert.equal(M25_FLOW_MAX_GOALS, 64);

  const cx = eng.bivouacs[0].x;
  const cy = eng.bivouacs[0].y;
  const slot = requestM25FlowGoal(eng, 'test:core', cx, cy, false, 0);
  assert.ok(slot >= 0 && slot < M25_FLOW_MAX_GOALS);

  // Step BFS to expand flow field around Core
  for (let i = 0; i < 20; i++) stepM25FlowField(eng, 256);
  const out = { dx: 0, dy: 0, dist: M25_UNREACHABLE };
  sampleM25Flow(eng, 'test:core', cx + 0.04, cy, out);
  assert.ok(Number.isFinite(out.dx) && Number.isFinite(out.dy), 'Sampled flow direction must be finite');
  assert.ok(out.dist < M25_UNREACHABLE, 'Nearby dry cell must have finite flow distance');

  // Create an isolated ocean-surrounded cell and verify M25_UNREACHABLE sentinel
  const isoCell = 300;
  const pm = eng.m25.flow.passMask;
  const w = 64;
  const ix = isoCell % w;
  const iy = (isoCell / w) | 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = (ix + dx + w) % w;
      const ny = Math.max(0, Math.min(47, iy + dy));
      pm[ny * w + nx] = 0; // impassable barrier ring
    }
  }
  const isoSlot = requestM25FlowGoal(eng, 'test:isolated', cx, cy, false, -1);
  for (let i = 0; i < 25; i++) stepM25FlowField(eng, 256);
  assert.equal(eng.m25.flow.slots[isoSlot].dists[isoCell], M25_UNREACHABLE, 'Disconnected island must hold M25_UNREACHABLE (0xFFFF)');
});

// ============================================================================
// A71 / R82: All 6 World Mutators (TIDAL, ARCH+E81, BOMB, PANTHEON, SANDBOX, ZEN)
// ============================================================================
test('A71 / R82: Mutator seed parsing (E80) and all 6 mutators (TIDAL, ARCH+E81, BOMB, PANTHEON, SANDBOX, ZEN)', () => {
  // Seed format/parse round-trip + E80 invalid token safe fallback
  const formatted = formatMutatorSeed(4821, ['TIDAL', 'ARCH']);
  assert.equal(formatted, 'NMB-4821-TIDAL-ARCH');
  const parsed = parseMutatorSeed(formatted);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.seed, 4821);
  assert.deepEqual(parsed.mutators, ['TIDAL', 'ARCH']);
  const bad = parseMutatorSeed('NMB-4821-BOGUS-MUTATOR');
  assert.equal(bad.valid, false, 'E80: malformed mutator token must fail validation cleanly');

  // 1. TIDAL: sunVec remains locked across 60 accumulation ticks while standard rotates
  const stdEng = new NMBEngine(4821, { m25: true });
  const tidalEng = new NMBEngine(4821, { m25: true, mutatorSeed: 'NMB-4821-TIDAL' });
  startAccumulation(stdEng, 'collection');
  startAccumulation(tidalEng, 'collection');
  const tidalSun0 = { x: tidalEng.m25.sunVec.x, y: tidalEng.m25.sunVec.y, z: tidalEng.m25.sunVec.z };
  const stdSun0 = { x: stdEng.m25.sunVec.x, y: stdEng.m25.sunVec.y, z: stdEng.m25.sunVec.z };
  for (let i = 0; i < 60; i++) {
    stdEng.step(0.1);
    tidalEng.step(0.1);
  }
  const tidalMoved = Math.hypot(
    tidalEng.m25.sunVec.x - tidalSun0.x,
    tidalEng.m25.sunVec.y - tidalSun0.y,
    tidalEng.m25.sunVec.z - tidalSun0.z
  );
  assert.equal(tidalMoved, 0, `TIDAL must lock sunVec (moved=${tidalMoved})`);
  const stdMoved = Math.hypot(
    stdEng.m25.sunVec.x - stdSun0.x,
    stdEng.m25.sunVec.y - stdSun0.y,
    stdEng.m25.sunVec.z - stdSun0.z
  );
  assert.ok(stdMoved > 1e-4, `Standard world sunVec must rotate (moved=${stdMoved})`);

  // 2. ARCH + E81: higher ocean fraction & guaranteed playable dry starting island
  const archEng = new NMBEngine(4821, { m25: true, mutators: ['ARCH'] });
  let stdOcean = 0;
  let archOcean = 0;
  for (let i = 0; i < stdEng._geoGrid.length; i++) {
    if (stdEng._geoGrid[i] < -0.02) stdOcean++;
    if (archEng._geoGrid[i] < -0.02) archOcean++;
  }
  assert.ok(archOcean > stdOcean, `ARCH must increase ocean fraction (${archOcean} vs ${stdOcean})`);
  const acx = archEng.bivouacs[0].x;
  const acy = archEng.bivouacs[0].y;
  const gx = Math.max(0, Math.min(255, Math.floor(((acx + 1.0) * 0.5) * 256)));
  const gy = Math.max(0, Math.min(191, Math.floor(((acy + 0.85) / 1.70) * 192)));
  assert.ok(archEng._geoGrid[gy * 256 + gx] >= 0.04, 'E81: ARCH must guarantee playable dry landmass at Core');

  // 3. BOMB: 3x bolide planning multiplier
  const bombEng = new NMBEngine(4821, { m25: true, mutators: ['BOMB'] });
  startAccumulation(bombEng, 'collection');
  for (let i = 0; i < 10; i++) bombEng.step(0.1);
  const stdBolides = stdEng.m25.world.bolTotal || 0;
  const bombBolides = bombEng.m25.world.bolTotal || 0;
  assert.ok(bombBolides >= stdBolides * 2 && bombBolides > stdBolides, `BOMB must schedule more bolides (${bombBolides} vs ${stdBolides})`);

  // 4. PANTHEON: 6 rivals => 7 distinct lineages across player + 6 rivals
  const panEng = new NMBEngine(4821, { m25: true, mutators: ['PANTHEON'] });
  assert.equal(panEng.rivals.length, 6, 'PANTHEON must spawn exactly 6 rivals');
  const lineageSet = new Set();
  for (let f = 0; f < 7; f++) lineageSet.add(panEng.m25.swarm64k.lineageOfFaction[f]);
  assert.equal(lineageSet.size, 7, `PANTHEON must populate all 7 distinct lineages in lineageOfFaction[0..6] (got ${[...lineageSet]})`);

  // 5. SANDBOX: interactiveCollapse disabled and Core cannot collapse
  const sbEng = new NMBEngine(4821, { m25: true, mutators: ['SANDBOX'] });
  assert.equal(sbEng.interactiveCollapse, false, 'SANDBOX must disable interactiveCollapse');
  startAccumulation(sbEng, 'collection');
  const resetsBefore = sbEng.metaInsights.resets;
  sbEng.coreHp = 0;
  sbEng.step(0.1);
  assert.equal(sbEng.coreHp, 100, 'SANDBOX must restore coreHp to 100 instead of collapsing');
  assert.equal(sbEng.metaInsights.resets, resetsBefore, 'SANDBOX must not increment collapse resets');

  // 6. ZEN: suppressed raids & Core siege protection
  const zenEng = new NMBEngine(4821, { m25: true, mutators: ['ZEN'] });
  startAccumulation(zenEng, 'collection');
  zenEng.coreHp = 80;
  // Spawn hostile rival soldiers right on player Core
  const zcx = zenEng.bivouacs[0].x;
  const zcy = zenEng.bivouacs[0].y;
  for (let k = 0; k < 6; k++) {
    zenEng.spawnProbe(zcx + 0.001 * k, zcy, CAT_SOLDIER, 1, 1, OUT_NORMAL);
  }
  for (let t = 0; t < 20; t++) zenEng.step(0.1);
  assert.ok(zenEng.coreHp >= 80, `ZEN must suppress hostile Core siege damage (coreHp=${zenEng.coreHp})`);
  let sumRaiders = 0;
  for (let i = 0; i < zenEng.m2.rivalCounterRaiders.length; i++) sumRaiders += zenEng.m2.rivalCounterRaiders[i];
  assert.equal(sumRaiders, 0, 'ZEN must suppress rival counter-raids');
});

// ============================================================================
// R70: lineageOfFaction, myceliaExposedTicks (+25% dmg & countdown), myceliaFrag
// ============================================================================
test('R70 / R54: lineageOfFaction (7 lineages), myceliaExposedTicks countdown + 25% siege dmg, myceliaFrag harvest penalty', () => {
  // Verify Mycelia (lineage 5) and Myxococcus (lineage 6) assign distinct lineageOfFaction[0]
  const mycEng = new NMBEngine(32001, { m25: true, playerSpecies: 'mycelia' });
  const myxEng = new NMBEngine(32001, { m25: true, playerSpecies: 'myxococcus' });
  assert.equal(mycEng.m25.swarm64k.lineageOfFaction[0], 5, 'Mycelia must map to lineage index 5');
  assert.equal(myxEng.m25.swarm64k.lineageOfFaction[0], 6, 'Myxococcus must map to lineage index 6');

  // myceliaExposedTicks decrements at 10 Hz during accumulation step(0.1)
  startAccumulation(mycEng, 'collection');
  mycEng.m25.engines.myceliaExposedTicks[0] = 50;
  for (let i = 0; i < 10; i++) mycEng.step(0.1);
  assert.equal(mycEng.m25.engines.myceliaExposedTicks[0], 40, 'myceliaExposedTicks must decrement 1 per 10 Hz tick');

  // myceliaExposedTicks > 0 amplifies Core siege damage by +25%
  const baseSiege = new NMBEngine(32002, { m25: true });
  const expSiege = new NMBEngine(32002, { m25: true });
  startAccumulation(baseSiege, 'collection');
  startAccumulation(expSiege, 'collection');
  const bx = baseSiege.bivouacs[0].x;
  const by = baseSiege.bivouacs[0].y;
  for (let k = 0; k < 8; k++) {
    baseSiege.spawnProbe(bx + 0.001 * k, by, CAT_SOLDIER, 2, 1, OUT_NORMAL);
    expSiege.spawnProbe(bx + 0.001 * k, by, CAT_SOLDIER, 2, 1, OUT_NORMAL);
  }
  expSiege.m25.engines.myceliaExposedTicks[0] = 450;
  for (let t = 0; t < 20; t++) {
    baseSiege.step(0.1);
    expSiege.step(0.1);
  }
  const dmgBase = 100 - baseSiege.coreHp;
  const dmgExp = 100 - expSiege.coreHp;
  assert.ok(dmgBase > 0, `Baseline siege must deal damage (got ${dmgBase})`);
  assert.ok(dmgExp > dmgBase * 1.15, `Exposed Core must take ~25% more siege damage (${dmgExp.toFixed(3)} vs ${dmgBase.toFixed(3)})`);

  // myceliaFrag reduces cargo delivery gain proportionally
  const dirExp = GAME.directives.find(d => d.id === 'expansion');
  const prio = { schemaXpMult: 1.0 };
  const pClean = baseSiege.spawnProbe(bx, by, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  baseSiege.m25.engines.myceliaFrag[0] = 0;
  const c0 = baseSiege.resources.common;
  baseSiege.cargo[pClean] = 10;
  baseSiege.cargoType[pClean] = 0;
  baseSiege._deliverProbeCargo(pClean, 0, CAT_COLLECTOR, dirExp, prio, baseSiege.playerSpecies, null, null, null, bx, by, null);
  const gainClean = baseSiege.resources.common - c0;

  baseSiege.m25.engines.myceliaFrag[0] = 0.24;
  const c1 = baseSiege.resources.common;
  baseSiege.cargo[pClean] = 10;
  baseSiege.cargoType[pClean] = 0;
  baseSiege._deliverProbeCargo(pClean, 0, CAT_COLLECTOR, dirExp, prio, baseSiege.playerSpecies, null, null, null, bx, by, null);
  const gainFrag = baseSiege.resources.common - c1;
  assert.ok(Math.abs(gainFrag - gainClean * 0.76) < 1e-6, `myceliaFrag=0.24 must apply 0.76x penalty (${gainFrag} vs ${gainClean * 0.76})`);
});

// ============================================================================
// A80 / R91: Live Regional Ecotypes packing (countEcotypes) & 10 Hz Rogue Schism
// ============================================================================
test('A80 / R91: Live resolveRegionalEcotype packing into swarm64k.vboPacked bits 14..15 (countEcotypes)', () => {
  const eng = new NMBEngine(33001, { m25: true });
  startAccumulation(eng, 'collection');
  const pool = eng.m25.swarm64k;
  const pr = eng.m25.presence;
  const pm = eng.m25.flow.passMask;

  // Find a nightside cell and a dry cell for quarry excavation
  let nightX = 0.8;
  let nightY = 0.0;
  for (let cx = -9; cx <= 9; cx++) {
    const wx = cx * 0.1;
    if (isPointNightside(wx, 0.0, eng.m25.sunVec)) {
      nightX = wx;
      nightY = 0.0;
      break;
    }
  }
  const quarryX = eng.bivouacs[0].x;
  const quarryY = eng.bivouacs[0].y;
  const qCell = worldToFlowCell(quarryX, quarryY);
  pr.quarryDepth[qCell] = 10; // >= 8 => ECOTYPE_DEEP_EXCAVATOR (1)

  const marineX = 0.25;
  const marineY = 0.25;
  const mCell = worldToFlowCell(marineX, marineY);
  pm[mCell] |= 4; // marine flag => ECOTYPE_ABYSSAL_SKIMMER (3)

  // Spawn swarm64k probes in each biome region
  const sQ = spawnSwarm64kProbe(pool, quarryX, quarryY, 0, 0, 0, 0);
  const sN = spawnSwarm64kProbe(pool, nightX, nightY, 0, 0, 0, 0);
  const sM = spawnSwarm64kProbe(pool, marineX, marineY, 0, 0, 0, 0);
  assert.ok(sQ !== pool.nullSentinel && sN !== pool.nullSentinel && sM !== pool.nullSentinel);

  // Step engine in accumulation so staggered R91 ecotype slice packs bits 14..15 of vboPacked
  eng.step(0.1);
  const counts = countEcotypes(pool, 0);
  const nonBaseline = counts[1] + counts[2] + counts[3];
  assert.ok(nonBaseline >= 2, `countEcotypes must observe non-baseline packed ecotypes (got [${counts.join(', ')}])`);
  assert.ok(counts[1] >= 1, `Expected >= 1 DEEP-EXCAVATOR ecotype (got ${counts[1]})`);
  assert.ok(resolveRegionalEcotype(10, false, false) === 1);
  assert.ok(resolveRegionalEcotype(0, true, false) === 2);
  assert.ok(resolveRegionalEcotype(0, false, true) === 3);
});

test('A80 / R91: 10 Hz Rogue Schism telegraph, E93 cancel, splinter spawn, 8-tick re-tag & P9 0-bounty reconquest', () => {
  const eng = new NMBEngine(33002, { m25: true });
  // Ensure an extra owned bivouac anchor exists and activeHives < 16
  const anchorX = eng.bivouacs[0].x + 0.15;
  const anchorY = eng.bivouacs[0].y;
  eng.bivouacs.push({ x: anchorX, y: anchorY, hp: 100, kind: 'relay' });
  eng.m25.swarm64k.activeHives = Math.min(10, 1 + eng.rivals.length);
  if (eng.rivals.length >= 15) eng.rivals.length = 10;

  // E93: re-anchoring cancels telegraph cleanly
  const e93Start = stepRogueSchismCheck(eng.m25.engines, 0, 0.90, 0.50, true, 8);
  assert.equal(e93Start.status, 'telegraph');
  const e93Cancel = stepRogueSchismCheck(eng.m25.engines, 0, 0.40, 0.90, true, 8);
  assert.equal(e93Cancel.status, 'anchored');
  assert.equal(eng.m25.engines.schismTimer[0], 0, 'E93: re-anchoring must reset schismTimer to 0');

  // Spawn player probes near anchor so 8-tick re-tag slice transfers them to the splinter
  for (let k = 0; k < 10; k++) {
    eng.spawnProbe(anchorX + 0.005 * (k % 3), anchorY + 0.005 * ((k / 3) | 0), CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  }
  const rivalsBefore = eng.rivals.length;

  // Force high lambda and low fidelity (< 0.65) and drive 10 Hz m25StepRogueSchism to 600 ticks
  eng.m25.presence.lastLambda = 0.92;
  const origFid = eng.getFidelityFor.bind(eng);
  eng.getFidelityFor = () => 0.45;
  eng.m25.engines.schismTimer[0] = 598;

  m25StepRogueSchism(eng); // tick 599 -> telegraph
  assert.equal(eng.m25.engines.schismTimer[0], 599);

  m25StepRogueSchism(eng); // tick 600 -> schism_spawned + slice 0
  assert.equal(eng.rivals.length, rivalsBefore + 1, 'Rogue Schism must spawn a splinter rival');
  const splinter = eng.rivals[eng.rivals.length - 1];
  assert.equal(splinter.isRogueSchism, true, 'Splinter rival must be flagged isRogueSchism=true');
  assert.equal(splinter.bountyOnReconquest, 0, 'P9: bountyOnReconquest must be 0');
  assert.equal(splinter.schemaOnReconquest, 0, 'P9: schemaOnReconquest must be 0');
  assert.equal(splinter.imprintOnReconquest, 0, 'P9: imprintOnReconquest must be 0');

  // Complete remaining 7 ticks of the 8-tick probe re-tag slice
  eng.getFidelityFor = origFid;
  eng.m25.presence.lastLambda = 0.2;
  for (let t = 0; t < 8; t++) m25StepRogueSchism(eng);
  assert.equal(eng.m25.engines.schismRetagSlice[0], -1, '8-tick re-tag slice must complete cleanly');
  assert.ok(splinter.probes > 8, `Splinter must receive re-tagged player probes (probes=${splinter.probes})`);

  // P9 reconquest: reduce splinter HP below 22% with player soldiers nearby -> 0 bounty/schema/imprint
  const resBefore = { ...eng.resources };
  const schemasBefore = eng.m2.passiveSchemas.length;
  const bivsBefore = eng.bivouacs.length;
  splinter.hp = splinter.maxHp * 0.20;
  for (let k = 0; k < 6; k++) {
    eng.spawnProbe(splinter.x + 0.002 * k, splinter.y, CAT_SOLDIER, 2, 0, OUT_NORMAL);
  }
  startAccumulation(eng, 'aggression');
  for (let t = 0; t < 15 && splinter.alive; t++) eng.step(0.1);
  assert.equal(splinter.alive, false, 'Splinter must collapse on reconquest');
  assert.equal(eng.m2.passiveSchemas.length, schemasBefore, 'P9: reconquest must grant 0 schemas');
  assert.equal(eng.bivouacs.length, bivsBefore + 1, 'Reconquest reintegrates splinter site as relay');
  assert.ok(eng.resources.exotic - resBefore.exotic <= 1e-6, 'P9: reconquest must grant 0 exotic bounty');
});

// ============================================================================
// A76 / R87: Deterministic Replay Round-Trip & E87 Version Mismatch
// ============================================================================
test('A76 / R87: Deterministic replay recorder, payload validation (E87) & bit-identical replay', () => {
  const rec = createReplayRecorder(40404, ['TIDAL']);
  recordReplayInput(rec, 10, 'directive', 'expansion');
  recordReplayInput(rec, 25, 'priority', 2);
  recordReplayInput(rec, 40, 'directive', 'consolidation');

  const valOk = validateReplayPayload(rec);
  assert.equal(valOk.ok, true, 'Valid replay payload must pass validation');

  // E87: version mismatch must fail cleanly with compatibility notice
  const badVer = { ...rec, m25Version: 999 };
  const valBad = validateReplayPayload(badVer);
  assert.equal(valBad.ok, false, 'E87: version-mismatched replay must be rejected cleanly');
  assert.equal(valBad.reason, 'version_mismatch');

  // Replay recorded input log across two independent engines -> bit-identical final state
  const runReplay = (payload) => {
    const e = new NMBEngine(payload.seed, { m25: true, mutators: payload.mutators });
    startAccumulation(e, 'collection');
    let idx = 0;
    for (let tick = 0; tick <= 60; tick++) {
      while (idx < payload.inputs.length && payload.inputs[idx].t === tick) {
        const inp = payload.inputs[idx++];
        if (inp.k === 'directive') e.chooseDirective(inp.v);
        else if (inp.k === 'priority' && typeof e.setPriority === 'function') e.setPriority(inp.v);
      }
      e.step(0.1);
    }
    return {
      totalTime: e.totalTime,
      resources: { ...e.resources },
      energy: e.energy,
      coreHp: e.coreHp,
      probes: e.playerProbeCount
    };
  };

  const r1 = runReplay(rec);
  const r2 = runReplay(rec);
  assert.deepEqual(r1, r2, 'Replaying identical recorded inputs must produce bit-identical state');
});

const elapsedMs = (performance.now() - tStart).toFixed(1);
console.log(`\nm25_presence.test.mjs: ${passed}/${passed + failed} PASS (${elapsedMs} ms)`);
if (failed > 0) process.exit(1);
