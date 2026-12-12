// Phase 4a M1 Partials Runtime Verification Suite (R2, R6, R8, R16, R22)
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import {
  NMBEngine,
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  ROLE_COLLECTION, ROLE_EXPANSION, ROLE_AGGRESSION, ROLE_CONSOLIDATION, ROLE_IMPROVISATION,
  ACT_HARVEST, ACT_HAUL, ACT_EXPLORE, ACT_FIGHT
} from '../src/sim.js';
import { GAME } from '../src/catalog.js';
import { TOKENS } from '../src/tokens.js';

let passed = 0;
function runTest(name, fn) {
  const t0 = performance.now();
  fn();
  const ms = (performance.now() - t0).toFixed(1);
  passed++;
  console.log(`[PASS] ${name} (${ms}ms)`);
}

function findFlatDryPatch(e, span = 0.14) {
  for (let gx = 40; gx < 210; gx += 4) {
    for (let gy = 40; gy < 150; gy += 4) {
      const wx = gx / 128 - 1.0;
      const wy = gy / 112.94 - 0.85;
      let ok = true;
      for (let s = 0; s <= 12; s++) {
        const sx = wx + (span * s) / 12;
        const idx = e._geoIndex(sx, wy);
        const h = e._geoGrid[idx];
        const rf = e._geoRidgeFactor ? e._geoRidgeFactor[idx] : 0;
        if (h < 0.05 || h > 0.38 || rf > 0.10) { ok = false; break; }
      }
      if (ok) return { x: wx, y: wy };
    }
  }
  return { x: e.bivouacs[0].x, y: e.bivouacs[0].y };
}

function clearAllProbes(e) {
  for (let i = 0; i < e.maxProbes; i++) {
    if (e.alive[i]) e.killProbe(i);
  }
}

// ============================================================================
// R6-01: Explorer harvests & hauls when near an active vein under Collection / low reserves
// ============================================================================
runTest('R6-01 Explorer harvests and hauls near active vein when reserves/directive call for collection', () => {
  const e = new NMBEngine(10101, GAME.presets.standard);
  e.phase = 'accumulation';
  e.windowDirective = 'collection';
  e.resources.common = 10; // low reserves

  const core = e.bivouacs[0];
  let veinIdx = -1;
  let bestD2 = Infinity;
  for (let n = 0; n < e.nodes.length; n++) {
    const nd = e.nodes[n];
    if (nd.amount < 15) continue;
    const d2 = (nd.x - core.x) ** 2 + (nd.y - core.y) ** 2;
    if (d2 < bestD2) { bestD2 = d2; veinIdx = n; }
  }
  assert.ok(veinIdx >= 0, 'Must find an active mineral vein');
  const nd = e.nodes[veinIdx];
  e.revealFog(nd.x, nd.y, 0.08);

  // Spawn multiple explorers (both even and odd slot indices) near the revealed vein
  const explorers = [];
  for (let k = 0; k < 4; k++) {
    const idx = e.spawnProbe(nd.x + 0.0015 * (k - 1.5), nd.y, CAT_EXPLORER, 1, 0);
    assert.ok(idx >= 0, 'spawnProbe Explorer must succeed');
    e.targetNode[idx] = veinIdx;
    e.patrolX[idx] = 99;
    e.patrolY[idx] = 99;
    e._goalF[idx] = 0;
    explorers.push(idx);
  }

  let sawHarvest = false;
  let sawCollectionRole = false;
  let sawHaul = false;
  let sawConsolidationRole = false;
  for (let t = 0; t < 80; t++) {
    e.step(0.1);
    for (const idx of explorers) {
      if (!e.alive[idx]) continue;
      if (e.action[idx] === ACT_HARVEST && e.cargo[idx] > 0) sawHarvest = true;
      if (e.role[idx] === ROLE_COLLECTION) sawCollectionRole = true;
      if (e.action[idx] === ACT_HAUL) sawHaul = true;
      if (e.role[idx] === ROLE_CONSOLIDATION) sawConsolidationRole = true;
    }
  }
  assert.equal(sawHarvest, true, 'Explorer must harvest active vein when reserves/directive call for collection');
  assert.equal(sawCollectionRole, true, 'Harvesting Explorer must take ROLE_COLLECTION');
  assert.equal(sawHaul, true, 'Laden Explorer must switch to ACT_HAUL');
  assert.equal(sawConsolidationRole, true, 'Hauling Explorer must take ROLE_CONSOLIDATION');
});

// ============================================================================
// R6-02: Collector & Director explore uncharted edges when idle
// ============================================================================
runTest('R6-02 Collector and Director explore uncharted edges when idle', () => {
  const e = new NMBEngine(20202, GAME.presets.standard);
  e.phase = 'accumulation';
  e.windowDirective = 'expansion';
  e.resources.common = 80;
  clearAllProbes(e);

  // Deplete all revealed nodes so Collectors & Directors are idle and must explore frontier
  for (let n = 0; n < e.nodes.length; n++) e.nodes[n].amount = 0;

  const core = e.bivouacs[0];
  const colIdx = e.spawnProbe(core.x + 0.004, core.y, CAT_COLLECTOR, 1, 0);
  const dirIdx = e.spawnProbe(core.x - 0.004, core.y, CAT_DIRECTOR, 1, 0);
  assert.ok(colIdx >= 0 && dirIdx >= 0, 'Must spawn Collector and Director');

  let colExplored = false;
  let dirExplored = false;
  const fogBefore = e.getExploredPct();
  for (let t = 0; t < 30; t++) {
    e.step(0.1);
    if (e.action[colIdx] === ACT_EXPLORE && e.role[colIdx] === ROLE_EXPANSION && e.patrolX[colIdx] < 50) {
      colExplored = true;
    }
    if (e.action[dirIdx] === ACT_EXPLORE && e.role[dirIdx] === ROLE_EXPANSION && e.patrolX[dirIdx] < 50) {
      dirExplored = true;
    }
  }
  assert.equal(colExplored, true, 'Idle Collector must explore uncharted frontier with ROLE_EXPANSION');
  assert.equal(dirExplored, true, 'Idle Director must explore uncharted frontier with ROLE_EXPANSION');
  assert.ok(e.getExploredPct() >= fogBefore, 'Exploring Collector/Director must maintain or expand explored fog');
});

// ============================================================================
// R6-03: Collector & Director melee engagement with 0.30 off-caste combat cap
// ============================================================================
runTest('R6-03 Collector and Director engage hostiles in melee with 0.30 off-caste combat cap', () => {
  function measureSingleTickMeleeDamage(playerCat) {
    const e = new NMBEngine(30303, GAME.presets.standard);
    e.phase = 'accumulation';
    e.windowDirective = 'collection';
    clearAllProbes(e);
    const patch = findFlatDryPatch(e, 0.04);
    // Keep away from player Core so homeDefenseMult does not skew comparison
    const px = patch.x, py = patch.y;
    const pIdx = e.spawnProbe(px, py, playerCat, 1, 0);
    const foeIdx = e.spawnProbe(px + 0.006, py, CAT_COLLECTOR, 1, 1);
    e.hp[pIdx] = 500;
    e.hp[foeIdx] = 500;
    e.step(0.1);
    return {
      dmgDealt: 500 - e.hp[foeIdx],
      action: e.action[pIdx],
      role: e.role[pIdx]
    };
  }

  const sol = measureSingleTickMeleeDamage(CAT_SOLDIER);
  const col = measureSingleTickMeleeDamage(CAT_COLLECTOR);
  const dir = measureSingleTickMeleeDamage(CAT_DIRECTOR);

  assert.ok(sol.dmgDealt > 0, `Soldier must deal melee damage (got ${sol.dmgDealt})`);
  assert.ok(col.dmgDealt > 0, `Collector must engage and deal melee damage (got ${col.dmgDealt})`);
  assert.ok(dir.dmgDealt > 0, `Director must engage and deal melee damage (got ${dir.dmgDealt})`);
  assert.equal(col.action, ACT_FIGHT, 'Collector must enter ACT_FIGHT in melee');
  assert.equal(col.role, ROLE_AGGRESSION, 'Collector must enter ROLE_AGGRESSION in melee');
  assert.equal(dir.action, ACT_FIGHT, 'Director must enter ACT_FIGHT in melee');
  assert.equal(dir.role, ROLE_AGGRESSION, 'Director must enter ROLE_AGGRESSION in melee');

  const colRatio = col.dmgDealt / sol.dmgDealt;
  const dirRatio = dir.dmgDealt / sol.dmgDealt;
  const expectedCap = GAME.antiSnowball.offCasteCombatCap;
  assert.ok(
    Math.abs(colRatio - expectedCap) < 0.02,
    `Collector melee damage ratio ${colRatio.toFixed(4)} must match offCasteCombatCap ${expectedCap}`
  );
  assert.ok(
    Math.abs(dirRatio - expectedCap) < 0.02,
    `Director melee damage ratio ${dirRatio.toFixed(4)} must match offCasteCombatCap ${expectedCap}`
  );
});

// ============================================================================
// R6-04: All 6 castes execute off-caste roles & Spontaneous Improvisation sets ROLE_IMPROVISATION
// ============================================================================
runTest('R6-04 All 6 castes execute off-caste roles and Spontaneous Improvisation sets ROLE_IMPROVISATION', () => {
  const e = new NMBEngine(40404, { ...GAME.presets.standard, volatility: 4.0 });
  e.phase = 'accumulation';
  e.windowDirective = 'improvisation';
  e.riskIdx = 2;
  e.resources.common = 80;
  clearAllProbes(e);

  const patch = findFlatDryPatch(e, 0.06);
  const allCastes = [CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR];
  const slots = [];
  for (let c = 0; c < allCastes.length; c++) {
    for (let k = 0; k < 4; k++) {
      const idx = e.spawnProbe(patch.x + (c - 2.5) * 0.004, patch.y + (k - 1.5) * 0.004, allCastes[c], 1, 0);
      assert.ok(idx >= 0, `spawnProbe caste ${allCastes[c]} failed`);
      slots.push({ idx, cat: allCastes[c] });
    }
  }

  // Track which castes enter ROLE_IMPROVISATION and off-caste roles
  const sawImprovCaste = new Set();
  const sawRolesByCaste = new Map(allCastes.map(c => [c, new Set()]));

  // Seed one probe's improvTimer and also let organic spontaneous improvisation fire across 120 ticks
  e.improvTimer[slots[0].idx] = 5.0;
  for (let t = 0; t < 120; t++) {
    e.step(0.1);
    for (const s of slots) {
      if (!e.alive[s.idx]) continue;
      sawRolesByCaste.get(s.cat).add(e.role[s.idx]);
      if (e.role[s.idx] === ROLE_IMPROVISATION) sawImprovCaste.add(s.cat);
    }
  }

  assert.ok(sawImprovCaste.size >= 3, `Expected >= 3 castes to enter ROLE_IMPROVISATION (got ${sawImprovCaste.size})`);
  for (const c of allCastes) {
    assert.ok(
      sawRolesByCaste.get(c).size >= 2,
      `Caste ${c} only executed ${sawRolesByCaste.get(c).size} role(s) — expected dynamic off-caste plasticity`
    );
  }
});

// ============================================================================
// R8-01: 3-Lane Traffic Streams separate outbound (+1), laden hauler (0), scout (-1) & scale with crowd
// ============================================================================
runTest('R8-01 3-Lane traffic streams separate lateral offsets by lane state and scale with crowd density', () => {
  function runLaneProbe(mode, crowdCount) {
    const e = new NMBEngine(50505, GAME.presets.standard);
    e.phase = 'accumulation';
    e.windowDirective = 'collection';
    clearAllProbes(e);
    const patch = findFlatDryPatch(e, 0.12);
    const startX = patch.x, startY = patch.y;
    const goalX = patch.x + 0.10, goalY = patch.y;

    // Put a node or relay at (goalX, goalY) depending on lane mode
    let idx;
    if (mode === 'outbound') {
      e.nodes.push({ x: goalX, y: goalY, tier: 0, amount: 50, maxAmount: 50, size: 1, maxSlots: 6, owner: -1, contested: false, contestedWindows: 0 });
      e.revealFog(goalX, goalY, 0.08);
      idx = e.spawnProbe(startX, startY, CAT_COLLECTOR, 1, 0);
      e.targetNode[idx] = e.nodes.length - 1;
      e.cargo[idx] = 0;
      e.action[idx] = ACT_HARVEST;
    } else if (mode === 'hauler') {
      e.bivouacs[0].x = goalX;
      e.bivouacs[0].y = goalY;
      idx = e.spawnProbe(startX, startY, CAT_COLLECTOR, 1, 0);
      e.cargo[idx] = 5.0; // laden hauler
      e.cargoType[idx] = 0;
      e.action[idx] = ACT_HAUL;
    } else {
      // fast scout
      idx = e.spawnProbe(startX, startY, CAT_EXPLORER, 1, 0);
      e.isAerial[idx] = 0;
      e.patrolX[idx] = goalX;
      e.patrolY[idx] = goalY;
      e.cargo[idx] = 0;
      e.action[idx] = ACT_EXPLORE;
    }
    e.isAerial[idx] = 0;
    e._goalX[idx] = goalX;
    e._goalY[idx] = goalY;
    e._goalR[idx] = 0.0055;
    e._goalF[idx] = 8 | (mode === 'hauler' ? 16 : (mode === 'scout' ? 2 : 0));

    // Add stationary crowd probes in the same grid cell (offset far enough not to trigger hard separation)
    for (let c = 0; c < crowdCount; c++) {
      const ci = e.spawnProbe(startX + 0.009, startY + (c - 2.5) * 0.001, CAT_ARCHITECT, 1, 0);
      e.repChannel[ci] = 0.5;
      e.repDuration[ci] = 99;
    }

    // Step 12 ticks (fast-mover + steering) and average lateral velocity vy relative to Eastbound travel (+x)
    let vySum = 0;
    for (let t = 0; t < 12; t++) {
      e.step(0.1);
      vySum += e.vy[idx];
    }
    return {
      avgVy: vySum / 12,
      dy: e.py[idx] - startY
    };
  }

  const outLow = runLaneProbe('outbound', 0);
  const haulLow = runLaneProbe('hauler', 0);
  const scoutLow = runLaneProbe('scout', 0);

  assert.ok(outLow.dy > haulLow.dy, `Outbound (+1) dy=${outLow.dy.toFixed(5)} must be > laden hauler (0) dy=${haulLow.dy.toFixed(5)}`);
  assert.ok(haulLow.dy > scoutLow.dy, `Laden hauler (0) dy=${haulLow.dy.toFixed(5)} must be > fast scout (-1) dy=${scoutLow.dy.toFixed(5)}`);

  const outCrowded = runLaneProbe('outbound', 5);
  const scoutCrowded = runLaneProbe('scout', 5);
  assert.ok(
    outCrowded.dy > outLow.dy,
    `Crowded outbound lateral offset (${outCrowded.dy.toFixed(5)}) must exceed uncrowded (${outLow.dy.toFixed(5)})`
  );
  assert.ok(
    scoutCrowded.dy < scoutLow.dy,
    `Crowded scout lateral offset (${scoutCrowded.dy.toFixed(5)}) must be more negative than uncrowded (${scoutLow.dy.toFixed(5)})`
  );
});

// ============================================================================
// R8-02: Trophallaxis relays xpCarry scaled by 1 + xpRelayMult and respects trophRadiusMult
// ============================================================================
runTest('R8-02 Trophallaxis relays xpCarry scaled by 1 + xpRelayMult and respects trophRadiusMult', () => {
  function runTroph(xpRelayMult, dist, trophRadiusMult = 1.0) {
    const e = new NMBEngine(60606, GAME.presets.standard);
    e.phase = 'accumulation';
    e.mods.xpRelayMult = xpRelayMult;
    if (trophRadiusMult !== 1.0) e.mods.trophRadiusMult = trophRadiusMult;
    clearAllProbes(e);
    for (let n = 0; n < e.nodes.length; n++) e.nodes[n].amount = 0;

    const patch = findFlatDryPatch(e, 0.06);
    // Place Core to the left so laden donor steps left (never closer to receiver on the right)
    e.bivouacs[0].x = patch.x - 0.08;
    e.bivouacs[0].y = patch.y;
    // Need >= 3 player probes for Trophallaxis gate (spawn receiver first on LIFO freeStack so recv > donor)
    const recv = e.spawnProbe(patch.x + dist, patch.y, CAT_LOGISTIC, 1, 0);
    const donor = e.spawnProbe(patch.x, patch.y, CAT_COLLECTOR, 1, 0);
    const third = e.spawnProbe(patch.x + 0.04, patch.y, CAT_ARCHITECT, 1, 0);
    assert.ok(donor >= 0 && recv > donor, 'Must spawn donor < receiver');

    e.repChannel[third] = 0.5; e.repDuration[third] = 99;
    e.cargo[donor] = 3.0;
    e.cargoType[donor] = 0;
    e.xpCarry[donor] = 4.0;
    e.cargo[recv] = 0.0;
    e.xpCarry[recv] = 0.0;
    // Point receiver slightly right so it never steps closer to donor during the tick
    e.patrolX[recv] = patch.x + dist + 0.05;
    e.patrolY[recv] = patch.y;

    for (let t = 0; t < 8; t++) {
      e.px[donor] = patch.x; e.py[donor] = patch.y;
      e.px[recv] = patch.x + dist; e.py[recv] = patch.y;
      e.step(0.1);
      if (e.cargo[recv] > 0.5) break;
    }
    return {
      donorCargo: e.cargo[donor],
      recvCargo: e.cargo[recv],
      donorXp: e.xpCarry[donor],
      recvXp: e.xpCarry[recv],
      pulses: e.fxPulses.length
    };
  }

  // 1) XP relay scaling with xpRelayMult
  const r1 = runTroph(1.0, 0.006, 1.0); // scale = 1 + 1.0 = 2.0 -> 4.0 * 0.45 * 2.0 = 3.6
  const r2 = runTroph(2.0, 0.006, 1.0); // scale = 1 + 2.0 = 3.0 -> 4.0 * 0.45 * 3.0 = 5.4
  assert.ok(r1.recvCargo > 1.0, `Base trophallaxis must transfer cargo (got ${r1.recvCargo})`);
  assert.ok(Math.abs(r1.recvXp - 3.6) < 0.01, `Expected recvXp ~3.6 at xpRelayMult=1.0, got ${r1.recvXp}`);
  assert.ok(Math.abs(r2.recvXp - 5.4) < 0.01, `Expected recvXp ~5.4 at xpRelayMult=2.0, got ${r2.recvXp}`);
  assert.ok(Math.abs(r1.donorXp - 2.2) < 0.01, `Expected donorXp ~2.2 after 45% relay, got ${r1.donorXp}`);

  // 2) trophRadiusMult extends handoff distance beyond base 0.011 to 0.011 * 1.25 = 0.01375
  const rOutOfRange = runTroph(1.0, 0.0122, 1.0);
  const rBoostedRange = runTroph(1.0, 0.0122, 1.25);
  assert.equal(rOutOfRange.recvCargo, 0, 'Base radius (0.011) must NOT transfer at d=0.0122');
  assert.equal(rOutOfRange.recvXp, 0, 'Base radius (0.011) must NOT relay xpCarry at d=0.0122');
  assert.ok(rBoostedRange.recvCargo > 1.0, 'trophRadiusMult=1.25 must enable transfer at d=0.0122');
  assert.ok(Math.abs(rBoostedRange.recvXp - 3.6) < 0.01, `trophRadiusMult=1.25 transfer must relay xpCarry (~3.6, got ${rBoostedRange.recvXp})`);
});

// ============================================================================
// R22-01: Hot-tick performance (< 2.0 ms) & zero per-tick unexpected heap blowup over 300 hot steps
// ============================================================================
runTest('R22-01 avgStepMs < 2.0ms and bounded zero-alloc heap over 300 hot steps + ownProps <= 268', () => {
  const e = new NMBEngine(70707, GAME.presets.standard);
  assert.ok(
    Object.keys(e).length <= 268,
    `NMBEngine own properties (${Object.keys(e).length}) exceeded 268`
  );

  // Warmup pass so V8 finishes background TurboFan compilation of _tickProbes before steady-state measurement
  const warm = new NMBEngine(777777, GAME.presets.standard);
  for (let i = 0; i < 16; i++) warm.step(0.1);
  warm.skipIntro();
  warm.chooseDirective('collection');
  for (let i = 0; i < 60 && warm.phase === 'contemplation'; i++) warm.step(0.1);
  for (let t = 0; t < 1000; t++) {
    if (warm.miraclePrompt) warm.resolveMiracleChoice('self');
    if (warm.collapsePrompt) warm.resolveCollapseChoice('assimilate');
    warm.step(0.1);
  }

  // Steady-state measurement engine: advance organically to >= 500 active probes, then time 300 hot steps
  for (let i = 0; i < 16; i++) e.step(0.1);
  e.skipIntro();
  e.chooseDirective('collection');
  for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1);
  for (let t = 0; t < 700; t++) {
    if (e.miraclePrompt) e.resolveMiracleChoice('self');
    if (e.collapsePrompt) e.resolveCollapseChoice('assimilate');
    e.step(0.1);
  }

  const heapBefore = process.memoryUsage().heapUsed;
  const t0 = performance.now();
  const HOT_STEPS = 300;
  for (let t = 0; t < HOT_STEPS; t++) {
    if (e.miraclePrompt) e.resolveMiracleChoice('self');
    if (e.collapsePrompt) e.resolveCollapseChoice('assimilate');
    e.step(0.1);
  }
  const totalMs = performance.now() - t0;
  const avgStepMs = totalMs / HOT_STEPS;
  const heapDeltaMb = (process.memoryUsage().heapUsed - heapBefore) / (1024 * 1024);

  assert.ok(e.activeCount >= 500, `Hot test must run with >= 500 active probes (got ${e.activeCount})`);
  assert.ok(avgStepMs < 2.0, `Hot 300-step avgStepMs=${avgStepMs.toFixed(3)}ms >= 2.0ms`);
  assert.ok(heapDeltaMb < 16, `Unexpected heap blowup over 300 hot steps: +${heapDeltaMb.toFixed(2)} MB`);
  console.log(`  R22 metrics: active=${e.activeCount}, avgStepMs=${avgStepMs.toFixed(3)}ms, heapDelta=${heapDeltaMb.toFixed(2)}MB, ownProps=${Object.keys(e).length}`);
});

// ============================================================================
// R2-01: Semantic palette tokens are valid hex and free of entity-meaning collisions
// ============================================================================
runTest('R2-01 Semantic palette tokens are distinct with zero entity-meaning clashes', () => {
  const semanticKeys = [
    'vein', 'nevenite', 'rare', 'exotic', 'uncommon', 'common',
    'rivalA', 'rivalB', 'rivalC', 'rivalD',
    'normalOut', 'insight', 'revelation', 'anomaly', 'aberration',
    'threat', 'quake', 'ionStorm', 'vent', 'alertRed'
  ];
  const seen = new Map();
  for (const key of semanticKeys) {
    const val = TOKENS[key];
    assert.match(val || '', /^#[0-9a-f]{6}$/i, `TOKENS.${key} must be a 6-digit hex color (got ${val})`);
    const norm = val.toLowerCase();
    assert.ok(!seen.has(norm), `Semantic color collision: TOKENS.${key} (${val}) duplicates TOKENS.${seen.get(norm)}`);
    seen.set(norm, key);
  }
  assert.notEqual(TOKENS.anomaly.toLowerCase(), TOKENS.nevenite.toLowerCase(), 'Anomaly must not clash with Nevenite');
  assert.notEqual(TOKENS.aberration.toLowerCase(), TOKENS.rivalA.toLowerCase(), 'Aberration must not clash with Eciton (rivalA)');
  assert.notEqual(TOKENS.rivalC.toLowerCase(), TOKENS.exotic.toLowerCase(), 'Polyergus (rivalC) must not clash with Exotic');
  assert.notEqual(TOKENS.uncommon.toLowerCase(), TOKENS.vein.toLowerCase(), 'Uncommon (T2) must not clash with vein');
});

// ============================================================================
// R16-01: Introspection Observation Breakdown populates dominant focus, 5 function shares & 4 outcome counts
// ============================================================================
runTest('R16-01 Dormancy transition populates Introspection breakdown telemetry and 5 observedFunctions shares', () => {
  const e = new NMBEngine(80808, GAME.presets.standard);
  for (let i = 0; i < 16; i++) e.step(0.1);
  e.skipIntro();
  e.chooseDirective('collection');
  for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1);
  assert.equal(e.phase, 'accumulation', 'Must enter accumulation after contemplation');
  const core = e.bivouacs[0];
  e.placePing(core.x, core.y, -0.25);

  // Step through Window 1 until dormancy (introspection)
  for (let t = 0; t < 1500 && e.phase !== 'introspection'; t++) {
    if (e.miraclePrompt) e.resolveMiracleChoice('self');
    if (e.collapsePrompt) e.resolveCollapseChoice('assimilate');
    e.step(0.1);
  }
  assert.equal(e.phase, 'introspection', 'Engine must reach introspection at end of Window 1');

  const t = e.windowTelemetry;
  assert.ok(t, 'windowTelemetry must be populated at dormancy');
  const validFns = new Set(['COLLECTION', 'EXPANSION', 'AGGRESSION', 'CONSOLIDATION', 'IMPROVISATION']);
  const validCats = new Set(['COLLECTOR', 'EXPLORER', 'LOGISTIC', 'SOLDIER', 'ARCHITECT', 'DIRECTOR']);
  assert.ok(validFns.has(String(t.dominantFunction).toUpperCase()), `Invalid dominantFunction: ${t.dominantFunction}`);
  assert.ok(validCats.has(String(t.dominantCategory).toUpperCase()), `Invalid dominantCategory: ${t.dominantCategory}`);
  for (const k of ['harvested', 'replications', 'insights', 'revelations', 'anomalies', 'aberrations']) {
    assert.ok(Number.isFinite(t[k]) && t[k] >= 0, `windowTelemetry.${k} must be finite >= 0 (got ${t[k]})`);
  }
  assert.equal(e.observedFunctions.length, 5, 'observedFunctions must track all 5 functions');
  let obsSum = 0;
  for (let i = 0; i < 5; i++) {
    assert.ok(Number.isFinite(e.observedFunctions[i]) && e.observedFunctions[i] >= 0, `observedFunctions[${i}] invalid`);
    obsSum += e.observedFunctions[i];
  }
  assert.ok(obsSum > 0, `observedFunctions total must be > 0 after Window 1 (got ${obsSum})`);
});

console.log(`\nALL_M1_PARTIALS_PASS (${passed} tests)`);
