// Expanded 10-Gate Reality Gate for No More Beyond Milestone 1 (Contracts A & C.8).
// Runs ALL 10 non-tautological gates in one pass and reports exact metrics & failures.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import {
  NMBEngine,
  CAT_EXPLORER,
  CAT_SOLDIER,
  CAT_DIRECTOR,
  ACT_HARVEST,
  ACT_SIPHON,
  ACT_HAUL,
  ACT_FIGHT,
  ACT_REPLICATE,
  samplePlanetGeography
} from '../src/sim.js';
import { GAME } from '../src/catalog.js';

const CANONICAL_AUDIO_EVENTS = new Set([
  'rep_start', 'rep_complete', 'insight', 'revelation', 'apex', 'aberration',
  'harvest', 'melee_clash', 'ranged_shot', 'build_cache', 'build_relay',
  'solar_storm', 'tectonic_quake', 'rival_collapse', 'assimilation',
  'dismantle', 'salvage', 'dormancy', 'awakening'
]);

function wrappedDist(x1, y1, x2, y2) {
  let dx = x2 - x1;
  if (dx > 1.0) dx -= 2.0;
  else if (dx < -1.0) dx += 2.0;
  return Math.hypot(dx, y2 - y1);
}

function sampleHeight(e, wx, wy) {
  if (e._geoGrid) {
    const gx = Math.max(0, Math.min(255, ((wx + 1.0) * 128) | 0));
    const gy = Math.max(0, Math.min(191, ((wy + 0.85) * 112.94) | 0));
    return e._geoGrid[gy * 256 + gx];
  }
  return samplePlanetGeography(wx, wy, e._terrainSeedPhase || 0);
}

function stepSafe(e, dt = 0.1, opts = {}) {
  if (e.miraclePrompt) e.resolveMiracleChoice(opts.miracleChoice ?? 'self');
  if (e.collapsePrompt) e.resolveCollapseChoice(opts.collapseChoice ?? 'assimilate');
  e.step(dt);
  if (e.miraclePrompt) e.resolveMiracleChoice(opts.miracleChoice ?? 'self');
  if (e.collapsePrompt) e.resolveCollapseChoice(opts.collapseChoice ?? 'assimilate');
}

function startWindow1(e, directive = 'collection') {
  assert.equal(e.phase, 'intro', `Expected initial phase 'intro', got '${e.phase}'`);
  assert.equal(e.skipIntro(), false, 'skipIntro() must be blocked before introSkipAfter');
  const waitSteps = Math.ceil((GAME.pacing.introSkipAfter + 0.1) / 0.1);
  for (let i = 0; i < waitSteps; i++) e.step(0.1);
  assert.equal(e.skipIntro(), true, `skipIntro() must succeed after ${GAME.pacing.introSkipAfter}s`);
  assert.equal(e.phase, 'contemplation', `Expected 'contemplation' after skipIntro(), got '${e.phase}'`);
  assert.equal(e.chooseDirective(directive), true, `chooseDirective('${directive}') must lock`);
  for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1);
  assert.equal(e.phase, 'accumulation', `Contemplation must enter 'accumulation', got '${e.phase}'`);
}

function draftIntrospection(e, nextDirective = 'expansion', opts = {}) {
  assert.equal(e.phase, 'introspection', `Expected 'introspection', got '${e.phase}'`);
  const preferIds = new Set(opts.preferIds || []);
  for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
    const pool = e.introspectionPools?.[poolName];
    assert.ok(Array.isArray(pool) && pool.length >= 2, `introspectionPools.${poolName} missing or < 2 cards`);
    if (opts.reroll && e.introspectionRerolls && e.introspectionRerolls[poolName] >= 0) {
      e.rerollPoolCard(poolName, e.introspectionRerolls[poolName]);
    }
    const chosen = [];
    for (let i = 0; i < pool.length && chosen.length < 2; i++) {
      if (preferIds.has(pool[i].id)) chosen.push(i);
    }
    for (let i = 0; i < pool.length && chosen.length < 2; i++) {
      if (!chosen.includes(i)) chosen.push(i);
    }
    for (const idx of chosen) {
      assert.equal(e.pickPoolCard(poolName, idx), true, `pickPoolCard('${poolName}', ${idx}) failed`);
    }
  }
  assert.equal(e.isIntrospectionReady(), true, 'isIntrospectionReady() must be true after 2+2+2 picks');
  assert.equal(e.confirmIntrospectionPools(), true, 'confirmIntrospectionPools() must succeed');
  assert.equal(e.phase, 'contemplation', `Expected 'contemplation' after confirm, got '${e.phase}'`);
  assert.equal(e.chooseDirective(nextDirective), true, `chooseDirective('${nextDirective}') must lock`);
  for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1);
  assert.equal(e.phase, 'accumulation', `Contemplation must enter 'accumulation', got '${e.phase}'`);
}

function getLiveVisionPct(e) {
  if (!e.liveVision || e.liveVision.length === 0) return 0;
  let lit = 0;
  for (let i = 0; i < e.liveVision.length; i++) {
    if (e.liveVision[i] > 0.08) lit++;
  }
  return (lit / e.liveVision.length) * 100;
}

function isLegitimatelyStationaryAtWork(e, i) {
  if (e.isReplete && e.isReplete[i] === 1) return true;
  if ((e.repChannel && e.repChannel[i] > 0) || e.action[i] === ACT_REPLICATE) return true;
  const px = e.px[i];
  const py = e.py[i];
  if (e.action[i] === ACT_HARVEST && e.targetNode[i] >= 0) {
    const nd = e.nodes[e.targetNode[i]];
    if (nd && nd.amount > 0.1 && wrappedDist(px, py, nd.x, nd.y) <= 0.032) return true;
  }
  if (e.action[i] === ACT_SIPHON && e.targetVent[i] >= 0) {
    const vt = e.vents[e.targetVent[i]];
    if (vt && wrappedDist(px, py, vt.x, vt.y) <= 0.032) return true;
  }
  if (e.action[i] === ACT_HAUL) {
    for (let k = 0; k < e.bivouacs.length; k++) {
      if (wrappedDist(px, py, e.bivouacs[k].x, e.bivouacs[k].y) <= 0.030) return true;
    }
    if (e.caches) {
      for (let k = 0; k < e.caches.length; k++) {
        if (wrappedDist(px, py, e.caches[k].x, e.caches[k].y) <= 0.030) return true;
      }
    }
  }
  if (e.action[i] === ACT_FIGHT) {
    for (let k = 0; k < e.rivals.length; k++) {
      const rv = e.rivals[k];
      if (rv.alive && wrappedDist(px, py, rv.x, rv.y) <= 0.045) return true;
    }
    for (let j = 0; j < e.maxProbes; j++) {
      if (!e.alive[j] || e.faction[j] === 0) continue;
      if (wrappedDist(px, py, e.px[j], e.py[j]) <= 0.045) return true;
    }
  }
  return false;
}

function measureStuckMovingGroundProbes(e, deltaSec = 3.0, stepClockFn = null) {
  assert.equal(e.phase, 'accumulation', `Stuck probe measurement requires 'accumulation', got '${e.phase}'`);
  const snap = [];
  for (let i = 0; i < e.maxProbes; i++) {
    if (!e.alive[i] || e.faction[i] !== 0 || e.isAerial[i]) continue;
    if (isLegitimatelyStationaryAtWork(e, i)) continue;
    snap.push({ idx: i, x: e.px[i], y: e.py[i], cargo: e.cargo[i], action: e.action[i] });
  }
  const steps = Math.round(deltaSec / 0.1);
  for (let s = 0; s < steps; s++) {
    if (stepClockFn) stepClockFn();
    else stepSafe(e, 0.1);
    if (e.phase !== 'accumulation') break;
  }
  assert.equal(
    e.phase,
    'accumulation',
    `Phase left 'accumulation' (now '${e.phase}') during ${deltaSec}s stuck-probe window`
  );
  let movingEvaluated = 0;
  let stuckCount = 0;
  for (const s of snap) {
    if (!e.alive[s.idx] || e.faction[s.idx] !== 0) continue;
    if (isLegitimatelyStationaryAtWork(e, s.idx)) continue;
    if (Math.abs(e.cargo[s.idx] - s.cargo) > 0.25) continue;
    movingEvaluated++;
    const disp = wrappedDist(s.x, s.y, e.px[s.idx], e.py[s.idx]);
    if (disp < 0.006) stuckCount++;
  }
  return {
    movingEvaluated,
    stuckCount,
    stuckPct: movingEvaluated > 0 ? (stuckCount / movingEvaluated) * 100 : 0
  };
}

function scanGroundTerrainViolations(e) {
  let groundChecked = 0;
  let waterViolations = 0;
  let peakViolations = 0;
  for (let i = 0; i < e.maxProbes; i++) {
    if (!e.alive[i] || e.faction[i] !== 0 || e.isAerial[i] || e.chainPrev[i] >= 0) continue;
    groundChecked++;
    const h = sampleHeight(e, e.px[i], e.py[i]);
    if (h < -0.10) waterViolations++;
    if (h > 0.54) peakViolations++;
  }
  return { groundChecked, waterViolations, peakViolations };
}

function countAliveProbesTotal(e) {
  let c = 0;
  for (let i = 0; i < e.maxProbes; i++) if (e.alive[i]) c++;
  return c;
}

const results = [];
const perfTelemetry = {
  completed: false,
  w1AvgMs: Infinity,
  w2AvgMs: Infinity,
  w3AvgMs: Infinity,
  overallAvgMs: Infinity,
  totalTicks: 0,
  w3PeakActiveProbes: 0
};

function runGate(id, num, name, fn) {
  const t0 = performance.now();
  try {
    const info = fn() || '';
    const ms = +(performance.now() - t0).toFixed(1);
    results.push({ id, num, name, pass: true, ms, info });
    console.log(`PASS [${id}] Gate ${num}: ${name}${info ? ` (${info})` : ''} [${ms}ms]`);
  } catch (err) {
    const ms = +(performance.now() - t0).toFixed(1);
    const msg = err && err.message ? err.message : String(err);
    results.push({ id, num, name, pass: false, ms, error: msg });
    console.error(`FAIL [${id}] Gate ${num}: ${name} — ${msg} [${ms}ms]`);
  }
}

// ============================================================================
// Gate 1 (RG-01): Locked 10-Window Pacing Curve ([105, 120, 135, 135, 150, 150, 150, 180, 180, 180], W11+ 180s)
// ============================================================================
runGate('RG-01', 1, 'Locked 10-Window Pacing (105/120/135/135/150..180s, zero mid-window mutation)', () => {
  assert.equal(GAME.pacing.introSkipAfter, 1.5, 'GAME.pacing.introSkipAfter must be 1.5s');
  const e = new NMBEngine(424242, GAME.presets.standard);
  assert.equal(e.getWindowDuration(), 105, 'W1 must start locked at 105s');
  startWindow1(e, 'collection');

  for (let i = 0; i < 1000; i++) stepSafe(e, 0.1);
  assert.equal(e.windowNum, 1, 'Should remain in Window 1 at 100s');
  assert.equal(e.getWindowDuration(), 105, 'W1 duration must stay locked at 105s mid-window');

  for (let i = 0; i < 100 && e.phase === 'accumulation'; i++) stepSafe(e, 0.1);
  assert.equal(e.phase, 'introspection', 'W1 must transition cleanly to introspection at 105s');

  draftIntrospection(e, 'expansion');
  assert.equal(e.windowNum, 2, 'Expected Window 2 after first Introspection');
  assert.equal(e.getWindowDuration(), 120, 'W2 must lock at 120s');

  // Force scaleTier jump mid-W2 and confirm locked duration does not mutate
  e.logicalMultiplier = 1000;
  for (let i = 0; i < 200; i++) stepSafe(e, 0.1);
  assert.equal(e.getWindowDuration(), 120, 'W2 duration must NEVER mutate mid-window after scaleTier jump');

  assert.equal(e.forceDormancy(), true, 'forceDormancy() must end W2');
  draftIntrospection(e, 'aggression');
  assert.equal(e.windowNum, 3, 'Expected Window 3');
  assert.equal(e.getWindowDuration(), 135, 'W3 must lock at 135s');
  for (let i = 0; i < 200; i++) stepSafe(e, 0.1);
  assert.equal(e.getWindowDuration(), 135, 'W3 duration must remain locked at 135s');

  assert.equal(e.forceDormancy(), true, 'forceDormancy() must end W3');
  draftIntrospection(e, 'consolidation');
  assert.equal(e.windowNum, 4, 'Expected Window 4');
  assert.equal(e.getWindowDuration(), 135, 'W4 must lock at 135s');
  for (let i = 0; i < 200; i++) stepSafe(e, 0.1);
  assert.equal(e.getWindowDuration(), 135, 'W4 duration must remain locked at 135s');

  assert.equal(e.forceDormancy(), true, 'forceDormancy() must end W4');
  draftIntrospection(e, 'improvisation');
  assert.equal(e.windowNum, 5, 'Expected Window 5');
  assert.equal(e.getWindowDuration(), 150, 'W5 must lock at 150s');
  return 'W1=105s, W2=120s, W3=135s, W4=135s, W5=150s';
});

// ============================================================================
// Gate 2 (RG-02): 3-State Fog Containment (10 seeds) + 3-State Fog Collapse
// ============================================================================
runGate('RG-02', 2, '3-State Fog Containment (10 seeds) & Collapse Back to Dim Memory', () => {
  let leaks = 0;
  const initPcts = [];
  for (let s = 1; s <= 10; s++) {
    const e = new NMBEngine(s * 99991, GAME.presets.standard);
    const core = e.bivouacs[0];
    const h = sampleHeight(e, core.x, core.y);
    assert.ok(h >= 0.0 && h <= 0.48, `Seed ${s}: Core height ${h.toFixed(3)} out of dry-land [0.0, 0.48]`);
    assert.equal(e.isRevealed(core.x, core.y), true, `Seed ${s}: Core must be revealed at tick 0`);
    assert.equal(typeof e.isLiveVisible, 'function', 'Contract A.1 requires engine.isLiveVisible(wx, wy)');
    assert.equal(e.isLiveVisible(core.x, core.y), true, `Seed ${s}: Core must be live-visible at tick 0`);
    if (Math.hypot(core.x - (-0.32), core.y - 0.08) > 0.14) {
      if (e.isRevealed(-0.32, 0.08)) leaks++;
    }
    const pct = e.getExploredPct();
    initPcts.push(pct);
    assert.ok(pct >= 0.05 && pct <= 4.0, `Seed ${s}: initial exploredPct ${pct.toFixed(2)}% outside [0.05%, 4.0%]`);
  }
  assert.equal(leaks, 0, `Fog leaked at hardcoded (-0.32, 0.08) on ${leaks}/10 seeds`);

  // 2B: 3-state Fog Collapse (liveVision decays <= 0.08 while fog remains 1)
  const e = new NMBEngine(202612, GAME.presets.standard);
  startWindow1(e, 'collection');
  const core = e.bivouacs[0];
  let fx = null;
  let fy = null;
  outer: for (let gx = 8; gx < 248; gx += 6) {
    for (let gy = 16; gy < 176; gy += 6) {
      const wx = gx / 128 - 1.0;
      const wy = gy / 112.94 - 0.85;
      if (wrappedDist(wx, wy, core.x, core.y) < 0.65) continue;
      const h = sampleHeight(e, wx, wy);
      if (h < 0.04 || h > 0.40) continue;
      if (!e.isRevealed(wx, wy) && !e.isLiveVisible(wx, wy)) {
        fx = wx;
        fy = wy;
        break outer;
      }
    }
  }
  assert.ok(fx !== null && fy !== null, 'Could not find distant unrevealed dry-land test point');
  const p = e.spawnProbe(fx, fy, CAT_EXPLORER, 1, 0);
  assert.ok(p >= 0, 'spawnProbe failed for fog collapse test');
  for (let i = 0; i < 10; i++) stepSafe(e, 0.1);
  const rx = e.alive[p] ? e.px[p] : fx;
  const ry = e.alive[p] ? e.py[p] : fy;
  assert.equal(e.isRevealed(rx, ry), true, 'Explorer must reveal distant point organically');
  assert.equal(e.isLiveVisible(rx, ry), true, 'Explorer must make distant point live-visible');

  if (e.alive[p]) e.killProbe(p);
  // Step 22s (at decay 0.08/s -> -1.76, full decay to 0.0)
  for (let i = 0; i < 220; i++) stepSafe(e, 0.1);

  // Confirm no friendly probe or structure wandered within 0.12 of (rx, ry)
  let nearestFriendly = Infinity;
  for (let i = 0; i < e.maxProbes; i++) {
    if (e.alive[i] && e.faction[i] === 0) {
      nearestFriendly = Math.min(nearestFriendly, wrappedDist(rx, ry, e.px[i], e.py[i]));
    }
  }
  assert.ok(nearestFriendly > 0.12, `Friendly probe drifted within ${nearestFriendly.toFixed(3)} of collapse check cell`);
  assert.equal(e.isRevealed(rx, ry), true, 'Explored memory (fog===1) must persist after probe leaves');
  assert.equal(e.isLiveVisible(rx, ry), false, 'liveVision must collapse back to Dim Memory (isLiveVisible === false)');
  const cGx = Math.max(0, Math.min(e.fogW - 1, Math.floor((rx + 1.0) * 0.5 * e.fogW)));
  const cGy = Math.max(0, Math.min(e.fogH - 1, Math.floor((ry + 0.85) / 1.70 * e.fogH)));
  const cIdx = cGy * e.fogW + cGx;
  assert.equal(e.fog[cIdx], 1, `fog[${cIdx}] must remain 1 (charted memory)`);
  assert.ok(e.liveVision && e.liveVision[cIdx] <= 0.08, `liveVision[${cIdx}] must decay <= 0.08 (got ${e.liveVision?.[cIdx]})`);
  assert.equal(e.isLiveVisible(core.x, core.y), true, 'Core must remain live-visible throughout');
  return `0/10 leaks, init=${Math.min(...initPcts).toFixed(2)}..${Math.max(...initPcts).toFixed(2)}%, collapsed liveVision=${e.liveVision[cIdx].toFixed(3)}`;
});

// ============================================================================
// Gate 3 (RG-03): Full 3-Window Playthrough (W1, W2, W3)
// ============================================================================
runGate('RG-03', 3, '3-Window Playthrough (Dry-Land, <3% Stuck, Fog, Equal-Parity Rivals, 12 Cards)', () => {
  const e = new NMBEngine(777777, GAME.presets.standard);

  // World-gen dry-land placement check (<= 1% nodes/vents on h > 0.48 or h < -0.05)
  let badNodes = 0;
  for (const nd of e.nodes) {
    const h = sampleHeight(e, nd.x, nd.y);
    if (h > 0.48 || h < -0.05) badNodes++;
  }
  let badVents = 0;
  for (const vt of e.vents) {
    const h = sampleHeight(e, vt.x, vt.y);
    if (h > 0.48 || h < -0.05) badVents++;
  }
  const badNodeLimit = Math.max(0, Math.floor(e.nodes.length * 0.01));
  const badVentLimit = Math.max(0, Math.floor(e.vents.length * 0.01));
  assert.ok(badNodes <= badNodeLimit, `World-gen bad mineral nodes: ${badNodes}/${e.nodes.length} (limit <= ${badNodeLimit})`);
  assert.ok(badVents <= badVentLimit, `World-gen bad thermal vents: ${badVents}/${e.vents.length} (limit <= ${badVentLimit})`);

  startWindow1(e, 'collection');

  const winMetrics = {};
  let totalStepMs = 0;
  let totalTicks = 0;

  function runFullWindow(winIdx, expectedDur, midSampleTick) {
    assert.equal(e.windowNum, winIdx, `Expected windowNum ${winIdx}, got ${e.windowNum}`);
    assert.equal(e.getWindowDuration(), expectedDur, `W${winIdx} duration must be ${expectedDur}s`);
    let wMs = 0;
    let wTicks = 0;
    let peakActive = 0;
    let stuckRes = null;
    let terrainRes = null;
    let exploredMid = 0;
    let liveVisMid = 0;

    const timedStep = () => {
      const t0 = performance.now();
      stepSafe(e, 0.1);
      const dtMs = performance.now() - t0;
      wMs += dtMs;
      wTicks++;
      totalStepMs += dtMs;
      totalTicks++;
      if ((wTicks & 15) === 0) {
        const aliveNow = countAliveProbesTotal(e);
        if (aliveNow > peakActive) peakActive = aliveNow;
      }
    };

    const maxTicks = Math.round(expectedDur / 0.1) + 40;
    while (wTicks < maxTicks && e.phase === 'accumulation') {
      if (wTicks === midSampleTick && !stuckRes) {
        stuckRes = measureStuckMovingGroundProbes(e, 3.0, timedStep);
        terrainRes = scanGroundTerrainViolations(e);
        exploredMid = e.getExploredPct();
        liveVisMid = getLiveVisionPct(e);
        continue;
      }
      timedStep();
    }

    assert.notEqual(e.phase, 'core_reset', `W${winIdx} suffered premature core_reset at tick ${wTicks}`);
    assert.equal(
      e.phase,
      'introspection',
      `W${winIdx} must finish naturally into 'introspection' (ended '${e.phase}' after ${wTicks} ticks)`
    );
    const actualSec = +(wTicks * 0.1).toFixed(1);
    assert.ok(
      Math.abs(actualSec - expectedDur) <= 1.5,
      `W${winIdx} natural duration ${actualSec}s deviated from locked ${expectedDur}s`
    );

    const aliveRivals = e.rivals.filter(r => r.alive);
    const nonIntRivals = aliveRivals.filter(r => !Number.isInteger(r.probes)).map(r => `${r.id}:${r.probes}`);
    const topRival = aliveRivals.length ? Math.max(...aliveRivals.map(r => r.probes)) : 0;
    const playerLogical = e.getLogicalPlayerProbes();
    const totalRivalCaches = e.rivals.reduce((s, r) => s + (Array.isArray(r.caches) ? r.caches.length : 0), 0);
    const totalRivalRelays = e.rivals.reduce((s, r) => s + (Array.isArray(r.relays) ? r.relays.length : 0), 0);

    const rec = {
      winIdx,
      expectedDur,
      actualSec,
      ticks: wTicks,
      avgStepMs: +(wMs / Math.max(1, wTicks)).toFixed(3),
      peakActive,
      stuck: stuckRes,
      terrain: terrainRes,
      exploredMid: +exploredMid.toFixed(2),
      liveVisMid: +liveVisMid.toFixed(2),
      exploredEnd: +e.getExploredPct().toFixed(2),
      liveVisEnd: +getLiveVisionPct(e).toFixed(2),
      playerPhys: e.playerProbeCount,
      playerLogical,
      topRival,
      rivalRatio: +(topRival / Math.max(1, playerLogical)).toFixed(2),
      aliveRivals: aliveRivals.length,
      nonIntRivals,
      totalRivalCaches,
      totalRivalRelays
    };
    winMetrics[`W${winIdx}`] = rec;
    return rec;
  }

  const w1 = runFullWindow(1, 105, 525);
  draftIntrospection(e, 'expansion', { reroll: true });
  const w2 = runFullWindow(2, 120, 600);
  draftIntrospection(e, 'aggression', { reroll: true });
  const w3 = runFullWindow(3, 135, 675);

  // Record performance telemetry for Gate 10 BEFORE assertions so Gate 10 always reports real measurements
  perfTelemetry.completed = true;
  perfTelemetry.w1AvgMs = w1.avgStepMs;
  perfTelemetry.w2AvgMs = w2.avgStepMs;
  perfTelemetry.w3AvgMs = w3.avgStepMs;
  perfTelemetry.overallAvgMs = +(totalStepMs / Math.max(1, totalTicks)).toFixed(3);
  perfTelemetry.totalTicks = totalTicks;
  perfTelemetry.w3PeakActiveProbes = w3.peakActive;

  const totalMoving = w1.stuck.movingEvaluated + w2.stuck.movingEvaluated + w3.stuck.movingEvaluated;
  const totalStuck = w1.stuck.stuckCount + w2.stuck.stuckCount + w3.stuck.stuckCount;
  const aggStuckPct = totalMoving > 0 ? +((totalStuck / totalMoving) * 100).toFixed(2) : 0;

  console.log('REALITY_GATE_METRICS:', JSON.stringify({
    worldGen: { nodes: e.nodes.length, badNodes, vents: e.vents.length, badVents },
    W1: w1,
    W2: w2,
    W3: w3,
    aggregateStuckPct: aggStuckPct,
    appliedCards: e.appliedCards.length,
    overallAvgStepMs: perfTelemetry.overallAvgMs
  }));

  // Stuck moving ground probe assertions
  assert.ok(w2.stuck.movingEvaluated >= 15, `W2 movingEvaluated (${w2.stuck.movingEvaluated}) < 15 (vacuous sample)`);
  assert.ok(w3.stuck.movingEvaluated >= 15, `W3 movingEvaluated (${w3.stuck.movingEvaluated}) < 15 (vacuous sample)`);
  const w1Allowed = Math.max(1, Math.floor(w1.stuck.movingEvaluated * 0.03));
  assert.ok(w1.stuck.stuckCount <= w1Allowed, `W1 stuck probes ${w1.stuck.stuckCount}/${w1.stuck.movingEvaluated} > ${w1Allowed}`);
  assert.ok(w2.stuck.stuckPct < 3.0, `W2 stuck moving ground probes ${w2.stuck.stuckPct.toFixed(2)}% >= 3.0% (${w2.stuck.stuckCount}/${w2.stuck.movingEvaluated})`);
  assert.ok(w3.stuck.stuckPct < 3.0, `W3 stuck moving ground probes ${w3.stuck.stuckPct.toFixed(2)}% >= 3.0% (${w3.stuck.stuckCount}/${w3.stuck.movingEvaluated})`);
  assert.ok(aggStuckPct < 3.0, `3-window aggregate stuck rate ${aggStuckPct}% >= 3.0% (${totalStuck}/${totalMoving})`);

  // Hard impassable terrain assertions
  for (const w of [w1, w2, w3]) {
    const limit = Math.ceil(w.terrain.groundChecked * 0.02);
    assert.ok(w.terrain.waterViolations <= limit, `W${w.winIdx} water violations ${w.terrain.waterViolations}/${w.terrain.groundChecked} > ${limit}`);
    assert.ok(w.terrain.peakViolations <= limit, `W${w.winIdx} peak violations ${w.terrain.peakViolations}/${w.terrain.groundChecked} > ${limit}`);
  }

  // Organic exploration + live 3-state fog collapse assertions
  assert.ok(w1.exploredEnd < 45.0, `W1 exploredPct ${w1.exploredEnd}% >= 45% (runaway fog)`);
  assert.ok(w2.liveVisEnd < w2.exploredEnd, `W2 liveVisPct (${w2.liveVisEnd}%) must be < exploredPct (${w2.exploredEnd}%)`);
  assert.ok(w3.liveVisEnd < w3.exploredEnd, `W3 liveVisPct (${w3.liveVisEnd}%) must be < exploredPct (${w3.exploredEnd}%)`);

  // Equal-parity rival assertions
  assert.equal(w2.nonIntRivals.length, 0, `W2 non-integer rival probes: ${w2.nonIntRivals.join(', ')}`);
  assert.equal(w3.nonIntRivals.length, 0, `W3 non-integer rival probes: ${w3.nonIntRivals.join(', ')}`);
  assert.ok(w3.totalRivalCaches > 0, `Rivals built 0 Field Caches by end of W3`);
  assert.ok(w3.totalRivalRelays > 0, `Rivals built 0 Forward Relays by end of W3`);
  assert.ok(w2.topRival >= w2.playerLogical * 0.25 && w2.topRival <= w2.playerLogical * 12.0,
    `W2 rival parity out of [0.25x, 12x]: topRival=${w2.topRival} vs player=${w2.playerLogical}`);
  assert.ok(w3.topRival >= w3.playerLogical * 0.25 && w3.topRival <= w3.playerLogical * 12.0,
    `W3 rival parity out of [0.25x, 12x]: topRival=${w3.topRival} vs player=${w3.playerLogical}`);

  // Cards drafted across 2 introspections
  assert.equal(e.appliedCards.length, 12, `Expected 12 appliedCards after 2 drafts, got ${e.appliedCards.length}`);

  return `stuck=${aggStuckPct}%, rivalCaches=${w3.totalRivalCaches}, rivalRelays=${w3.totalRivalRelays}, ratioW3=${w3.rivalRatio}x, cards=${e.appliedCards.length}`;
});

// ============================================================================
// Gate 4 (RG-04): Negative + Positive Siege Verification (No Remote Reset)
// ============================================================================
runGate('RG-04', 4, 'Zero Remote Telepathic core_reset + Positive Physical Core Siege', () => {
  const e = new NMBEngine(919191, GAME.presets.standard);
  e.phase = 'accumulation';
  e.windowNum = 3;
  e.coreHp = 100;
  const core = e.bivouacs[0];

  const rv = e.rivals.find(r => r.alive && wrappedDist(r.x, r.y, core.x, core.y) > 0.30);
  assert.ok(rv, 'Must find an alive distant rival (> 0.30 from player Core)');
  rv.probes = 500;
  rv.power = 3.0;
  e.revealFog(rv.x, rv.y, 0.14);

  // Spawn 6 weak player MK-I Explorers right beside strong rival Core
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    e.spawnProbe(rv.x + Math.cos(a) * 0.04, rv.y + Math.sin(a) * 0.04, CAT_EXPLORER, 1, 0);
  }

  // Clear any rival probes near player Core for 10s
  for (let t = 0; t < 100; t++) {
    for (let i = 0; i < e.maxProbes; i++) {
      if (e.alive[i] && e.faction[i] !== 0 && wrappedDist(e.px[i], e.py[i], core.x, core.y) < 0.15) {
        e.killProbe(i);
      }
    }
    stepSafe(e, 0.1);
  }

  assert.equal(e.coreHp, 100, `Remote rival damaged player Core (coreHp=${e.coreHp}) with 0 rival probes nearby`);
  assert.notEqual(e.phase, 'core_reset', 'Player suffered remote telepathic core_reset in W3');

  // Positive converse: physical rival soldiers right at bivouacs[0] MUST damage coreHp
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    e.spawnProbe(core.x + Math.cos(a) * 0.03, core.y + Math.sin(a) * 0.03, CAT_SOLDIER, 3, rv.id);
  }
  for (let t = 0; t < 60; t++) stepSafe(e, 0.1);
  assert.ok(e.coreHp < 100, `Physical rival soldiers at bivouacs[0] failed to damage coreHp (still ${e.coreHp})`);
  return `remote coreHp=100, physical siege coreHp=${e.coreHp.toFixed(1)}`;
});

// ============================================================================
// Gate 5 (RG-05): Guaranteed Reroll Slot & Working rerollPoolCard (All 3 Pools)
// ============================================================================
runGate('RG-05', 5, 'Guaranteed introspectionRerolls >= 0 & Working rerollPoolCard Across 3 Pools', () => {
  const e = new NMBEngine(515151, GAME.presets.standard);
  // Pre-seed 2 unique cards per pool into ownedUniqueIds
  for (const list of [GAME.accumulationPool, GAME.hivemindPool, GAME.blueprintPool]) {
    let seeded = 0;
    for (const c of list) {
      if (c.unique && seeded < 2) {
        e.ownedUniqueIds.add(c.id);
        seeded++;
      }
    }
  }
  e.phase = 'accumulation';
  e.volatileBuffer.push(e._createBlueprint(2, CAT_EXPLORER, 'INSIGHT'));
  assert.equal(e.forceDormancy(), true, 'forceDormancy() must enter introspection');

  const swaps = [];
  for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
    const pool = e.introspectionPools?.[poolName];
    assert.ok(Array.isArray(pool) && pool.length === 5, `Pool '${poolName}' must offer 5 cards (got ${pool?.length})`);
    const slot = e.introspectionRerolls?.[poolName];
    assert.ok(
      Number.isInteger(slot) && slot >= 0 && slot < 5,
      `Pool '${poolName}' must guarantee reroll slot in [0..4] (got ${slot})`
    );
    const oldId = pool[slot].id;
    const wrongSlot = (slot + 1) % 5;
    assert.equal(e.rerollPoolCard(poolName, wrongSlot), false, `Pool '${poolName}' accepted wrong slot ${wrongSlot}`);
    assert.equal(e.rerollPoolCard(poolName, slot), true, `Pool '${poolName}' rerollPoolCard(${slot}) failed`);
    const next = pool[slot];
    assert.ok(next && next.id, `Pool '${poolName}' slot ${slot} became undefined after reroll`);
    assert.notEqual(next.id, oldId, `Pool '${poolName}' reroll returned identical card '${oldId}'`);
    assert.equal(new Set(pool.map(c => c.id)).size, 5, `Pool '${poolName}' contains duplicate cards after reroll`);
    assert.ok(!next.unique || !e.ownedUniqueIds.has(next.id), `Pool '${poolName}' rerolled into owned unique '${next.id}'`);
    assert.equal(e.introspectionRerolls[poolName], -1, `Pool '${poolName}' reroll slot must consume to -1`);
    assert.equal(e.rerollPoolCard(poolName, slot), false, `Pool '${poolName}' allowed second reroll`);
    swaps.push(`${poolName}:${oldId}->${next.id}`);
  }
  return swaps.join(', ');
});

// ============================================================================
// Gate 6 (RG-06): All 50 Card IDs Apply Cleanly via _applyCard w/ Measurable Deltas
// ============================================================================
runGate('RG-06', 6, 'All 96 Card IDs Apply via _applyCard with Exact Deltas & Zero NaN', () => {
  assert.equal(GAME.accumulationPool.length, 32, `Expected 32 accumulation cards, got ${GAME.accumulationPool.length}`);
  assert.equal(GAME.hivemindPool.length, 32, `Expected 32 hivemind cards, got ${GAME.hivemindPool.length}`);
  assert.equal(GAME.blueprintPool.length, 32, `Expected 32 blueprint cards, got ${GAME.blueprintPool.length}`);

  const allCards = [...GAME.accumulationPool, ...GAME.hivemindPool, ...GAME.blueprintPool];
  const uniqueIds = new Set(allCards.map(c => c.id));
  assert.equal(uniqueIds.size, 96, `Expected 96 distinct card IDs, got ${uniqueIds.size}`);

  function assertAllFinite(e, label) {
    for (const [k, v] of Object.entries(e.mods)) {
      if (typeof v === 'number') assert.ok(Number.isFinite(v), `${label}: mods.${k} is non-finite (${v})`);
    }
    for (const [k, v] of Object.entries(e.resources)) {
      assert.ok(Number.isFinite(v), `${label}: resources.${k} is non-finite (${v})`);
    }
    assert.ok(Number.isFinite(e.energy) && Number.isFinite(e.energyCap), `${label}: energy/energyCap non-finite`);
    assert.ok(Number.isFinite(e.getEffectiveCapacity()), `${label}: getEffectiveCapacity() non-finite`);
    assert.ok(Number.isFinite(e.getFidelityFor(4, CAT_DIRECTOR, false)), `${label}: getFidelityFor() non-finite`);
  }

  let effectsChecked = 0;
  allCards.forEach((card, idx) => {
    const e = new NMBEngine(60000 + idx, GAME.presets.standard);
    const pre = {
      mods: { ...e.mods },
      capacityCards: e.capacityCards,
      decayCut: e.decayCut,
      energyCap: e.energyCap,
      bivouacsLen: e.bivouacs.length,
      cachesLen: e.caches.length,
      playerProbes: e.playerProbeCount,
      archivedLen: e.archivedBlueprints.length,
      schemasLen: e.m2.passiveSchemas.length,
      appliedLen: e.appliedCards.length
    };

    e._applyCard(card);

    assert.equal(e.appliedCards.length, pre.appliedLen + 1, `${card.id}: appliedCards did not grow`);
    assert.equal(e.appliedCards[e.appliedCards.length - 1].id, card.id, `${card.id}: wrong appliedCards tail id`);
    if (card.unique) {
      assert.equal(e.ownedUniqueIds.has(card.id), true, `${card.id}: unique card not added to ownedUniqueIds`);
    }
    if (card.pool === 'blueprint' && card.bpKind === 'schema') {
      assert.equal(e.m2.passiveSchemas.length, pre.schemasLen + 1, `${card.id}: passive schema not recorded`);
    } else if (card.pool === 'blueprint' && card.bpType) {
      assert.equal(e.archivedBlueprints.length, pre.archivedLen + 1, `${card.id}: core blueprint not archived`);
    }

    const eff = card.effect || {};
    const keys = Object.keys(eff);
    assert.ok(keys.length > 0, `${card.id}: empty effect object`);
    for (const k of keys) {
      effectsChecked++;
      const val = eff[k];
      if (k === 'ratchetBonus') {
        assert.notEqual(e.mods.ratchetExp, pre.mods.ratchetExp, `${card.id}: ratchetBonus did not mutate mods.ratchetExp`);
      } else if (k === 'capacityFlat') {
        assert.equal(e.capacityCards, pre.capacityCards + val, `${card.id}: capacityFlat mismatch`);
      } else if (k === 'decayCut') {
        assert.notEqual(e.decayCut, pre.decayCut, `${card.id}: decayCut did not mutate engine.decayCut`);
      } else if (k === 'energyCapFlat') {
        assert.equal(e.energyCap, pre.energyCap + val, `${card.id}: energyCapFlat mismatch`);
      } else if (k === 'addBivouac') {
        assert.equal(e.bivouacs.length, pre.bivouacsLen + val, `${card.id}: addBivouac mismatch`);
      } else if (k === 'addCaches') {
        assert.equal(e.caches.length, pre.cachesLen + val, `${card.id}: addCaches mismatch`);
      } else if (k === 'spawnDirectors') {
        assert.ok(e.playerProbeCount >= pre.playerProbes + val, `${card.id}: spawnDirectors did not spawn ${val} probes`);
      } else if (typeof val === 'boolean') {
        assert.equal(e.mods[k], val, `${card.id}: boolean mods.${k} expected ${val}, got ${e.mods[k]}`);
      } else {
        assert.ok(
          k in e.mods && e.mods[k] !== pre.mods[k],
          `${card.id}: effect key '${k}' (${val}) produced no measurable delta on mods.${k} (${pre.mods[k]} -> ${e.mods[k]})`
        );
      }
    }

    assertAllFinite(e, `${card.id} post-apply`);
    e.phase = 'accumulation';
    for (let t = 0; t < 5; t++) stepSafe(e, 0.1);
    assertAllFinite(e, `${card.id} post-5ticks`);
  });

  return `96/96 cards, ${effectsChecked} effect keys verified, 0 NaN`;
});

// ============================================================================
// Gate 7 (RG-07): R17 orbitalNodes Active Movement, Tethering & Mining
// ============================================================================
runGate('RG-07', 7, 'R17 orbitalNodes Active Angular Movement, Tethering & Mining', () => {
  const e = new NMBEngine(717171, GAME.presets.standard);
  e.phase = 'accumulation';
  assert.ok(Array.isArray(e.orbitalNodes) && e.orbitalNodes.length >= 6, `Expected >= 6 orbitalNodes (got ${e.orbitalNodes?.length})`);

  const angles0 = e.orbitalNodes.map(n => n.angle);
  const totalAmt0 = e.orbitalNodes.reduce((s, n) => s + n.amount, 0);
  e.logicalMultiplier = 30000;
  const resBefore = e.resources.uncommon + e.resources.rare + e.resources.exotic;

  for (let i = 0; i < 120; i++) stepSafe(e, 0.1);

  assert.equal(e.lowOrbitUnlocked, true, 'lowOrbitUnlocked must unlock organically at scaleTier >= 3');
  assert.equal(e.nearOrbitUnlocked, true, 'nearOrbitUnlocked must unlock organically at scaleTier >= 3');
  for (let i = 0; i < e.orbitalNodes.length; i++) {
    const delta = Math.abs(e.orbitalNodes[i].angle - angles0[i]);
    assert.ok(delta > 0.1, `orbitalNodes[${i}].angle barely moved (${delta.toFixed(4)})`);
  }
  const tetheredNodes = e.orbitalNodes.filter(n => n.tethered === true && Number.isFinite(n.anchorX) && Number.isFinite(n.anchorY));
  assert.ok(tetheredNodes.length >= 1, 'At least 1 orbitalNode must be actively tethered with finite anchor coords');
  const totalAmt1 = e.orbitalNodes.reduce((s, n) => s + n.amount, 0);
  const resAfter = e.resources.uncommon + e.resources.rare + e.resources.exotic;
  assert.ok(totalAmt1 < totalAmt0, `Orbital rock amount did not deplete (${totalAmt0.toFixed(2)} -> ${totalAmt1.toFixed(2)})`);
  assert.ok(resAfter > resBefore, `Player rare/uncommon/exotic did not increase (${resBefore.toFixed(2)} -> ${resAfter.toFixed(2)})`);

  return `tethered=${tetheredNodes.length}/${e.orbitalNodes.length}, depleted=${(totalAmt0 - totalAmt1).toFixed(1)}, +res=${(resAfter - resBefore).toFixed(1)}`;
});

// ============================================================================
// Gate 8 (RG-08): R19 Deterministic weather.quake Event Check
// ============================================================================
runGate('RG-08', 8, 'R19 Deterministic weather.quake Trigger & Dry-Land Mineral Vein Spawn', () => {
  const cfg = { ...GAME.presets.standard, stormRate: 3.0 };
  const qA = new NMBEngine(819819, cfg);
  const qB = new NMBEngine(819819, cfg);
  assert.ok(qA.weather && qA.weather.quake && typeof qA.weather.quake === 'object', 'Contract A.4 requires engine.weather.quake object');

  qA.phase = 'accumulation';
  qB.phase = 'accumulation';
  const nodesBefore = qA.nodes.length;

  let triggerTick = -1;
  for (let t = 1; t <= 2400; t++) {
    stepSafe(qA, 0.1);
    stepSafe(qB, 0.1);
    if (qA.weather.quake.active) {
      triggerTick = t;
      break;
    }
    if (qA.phaseTime > 60) { qA.phaseTime = 30; qB.phaseTime = 30; }
  }

  assert.ok(triggerTick > 0, 'weather.quake never triggered within 240s at stormRate=3.0');
  assert.equal(qB.weather.quake.active, true, `Twin seed qB.weather.quake did not activate on identical tick ${triggerTick}`);
  const qa = qA.weather.quake;
  const qb = qB.weather.quake;
  assert.ok(Number.isFinite(qa.x) && Number.isFinite(qa.y) && qa.r > 0 && qa.timer > 0, `Invalid quake geometry: ${JSON.stringify(qa)}`);
  assert.ok(
    Math.abs(qa.x - qb.x) < 1e-9 && Math.abs(qa.y - qb.y) < 1e-9 && Math.abs(qa.r - qb.r) < 1e-9,
    `Quake geometry not deterministic: A=(${qa.x},${qa.y},${qa.r}) vs B=(${qb.x},${qb.y},${qb.r})`
  );
  assert.ok(qA.nodes.length > nodesBefore, `Tectonic quake did not open any fresh mineral vein (nodes ${nodesBefore} -> ${qA.nodes.length})`);
  const fresh = qA.nodes[qA.nodes.length - 1];
  const h = sampleHeight(qA, fresh.x, fresh.y);
  assert.ok(h >= 0.0 && h <= 0.48, `Quake-opened vein height ${h.toFixed(3)} not on dry land [0.0, 0.48]`);

  return `tick=${triggerTick}, pos=(${qa.x.toFixed(2)},${qa.y.toFixed(2)}), r=${qa.r.toFixed(3)}, +${qA.nodes.length - nodesBefore} veins`;
});

// ============================================================================
// Gate 9 (RG-09): audioEvents / drainAudioEvents() Bounded, Canonical & RNG-Neutral
// ============================================================================
runGate('RG-09', 9, 'audioEvents / drainAudioEvents() Bounded <=32, Canonical & RNG-Neutral', () => {
  const e = new NMBEngine(909090, GAME.presets.standard);
  const eNoDrain = new NMBEngine(909090, GAME.presets.standard);
  assert.ok(Array.isArray(e.audioEvents), 'Contract A.8 requires engine.audioEvents Array');
  assert.equal(typeof e.drainAudioEvents, 'function', 'Contract A.8 requires engine.drainAudioEvents()');

  startWindow1(e, 'collection');
  startWindow1(eNoDrain, 'collection');

  const seen = [];
  for (let t = 1; t <= 300; t++) {
    stepSafe(e, 0.1);
    stepSafe(eNoDrain, 0.1);
    assert.ok(e.audioEvents.length <= 32, `Tick ${t}: audioEvents exceeded cap 32 (${e.audioEvents.length})`);
    assert.ok(eNoDrain.audioEvents.length <= 32, `Tick ${t}: undrained audioEvents exceeded cap 32 (${eNoDrain.audioEvents.length})`);
    if (t % 20 === 0) {
      const batch = e.drainAudioEvents();
      assert.ok(Array.isArray(batch), 'drainAudioEvents() must return an Array');
      assert.equal(e.audioEvents.length, 0, 'audioEvents must be empty immediately after drainAudioEvents()');
      seen.push(...batch);
    }
  }

  e.forceDormancy();
  eNoDrain.forceDormancy();
  assert.ok(eNoDrain.audioEvents.length <= 32, `Post-dormancy undrained cap exceeded (${eNoDrain.audioEvents.length})`);
  seen.push(...e.drainAudioEvents());
  assert.equal(e.audioEvents.length, 0, 'audioEvents must be 0 after final drain');

  assert.ok(seen.length >= 3, `Expected >= 3 audioEvents over 30s + dormancy (got ${seen.length})`);
  for (const ev of seen) {
    assert.ok(ev && typeof ev.type === 'string' && CANONICAL_AUDIO_EVENTS.has(ev.type), `Non-canonical audio event type: ${ev?.type}`);
    assert.ok(Number.isFinite(ev.intensity), `Non-finite intensity on audio event '${ev.type}': ${ev.intensity}`);
  }
  assert.ok(seen.some(ev => ev.type === 'dormancy'), 'forceDormancy() must emit a canonical "dormancy" audio event');
  assert.equal(e.resources.common, eNoDrain.resources.common, 'drainAudioEvents() perturbed resources.common (not RNG-neutral)');
  assert.equal(e.playerProbeCount, eNoDrain.playerProbeCount, 'drainAudioEvents() perturbed playerProbeCount (not RNG-neutral)');
  assert.equal(e.schemaXp, eNoDrain.schemaXp, 'drainAudioEvents() perturbed schemaXp (not RNG-neutral)');

  const types = [...new Set(seen.map(ev => ev.type))];
  return `events=${seen.length}, types=[${types.join(',')}]`;
});

// ============================================================================
// Gate 10 (RG-10): 3-Window Performance Summary Gate (avgStepMs < 2.0 ms)
// ============================================================================
runGate('RG-10', 10, '3-Window Performance Gate (avgStepMs < 2.0ms, W3 peak probes >= 500)', () => {
  assert.equal(perfTelemetry.completed, true, 'Gate 3 did not finish 3 windows — cannot verify 3-window performance');
  assert.ok(
    perfTelemetry.w3PeakActiveProbes >= 500,
    `W3 peak active probes (${perfTelemetry.w3PeakActiveProbes}) < 500 (performance check must run under real swarm load)`
  );
  assert.ok(perfTelemetry.overallAvgMs < 2.0, `Overall 3-window avgStepMs=${perfTelemetry.overallAvgMs}ms >= 2.0ms`);
  assert.ok(perfTelemetry.w1AvgMs < 2.0, `W1 avgStepMs=${perfTelemetry.w1AvgMs}ms >= 2.0ms`);
  assert.ok(perfTelemetry.w2AvgMs < 2.0, `W2 avgStepMs=${perfTelemetry.w2AvgMs}ms >= 2.0ms`);
  assert.ok(perfTelemetry.w3AvgMs < 2.0, `W3 avgStepMs=${perfTelemetry.w3AvgMs}ms >= 2.0ms`);
  return `overall=${perfTelemetry.overallAvgMs}ms (W1=${perfTelemetry.w1AvgMs}, W2=${perfTelemetry.w2AvgMs}, W3=${perfTelemetry.w3AvgMs}), peakW3=${perfTelemetry.w3PeakActiveProbes}`;
});

// ============================================================================
// Summary & Exit Contract
// ============================================================================
const passed = results.filter(r => r.pass).length;
const failures = results.filter(r => !r.pass);

console.log('REALITY_GATE_SUMMARY:', JSON.stringify({
  total: results.length,
  passed,
  failed: failures.length,
  failedGates: failures.map(f => `${f.id}:${f.error}`)
}));

if (failures.length > 0) {
  console.error(`\nREALITY_GATE_FAILED (${failures.length}/${results.length} gates failed):`);
  for (const f of failures) {
    console.error(`  - [${f.id}] Gate ${f.num} (${f.name}): ${f.error}`);
  }
  process.exit(1);
}

console.log('ALL_M1_REALITY_GATES_PASS');
