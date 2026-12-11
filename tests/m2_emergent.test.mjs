import assert from 'node:assert/strict';
import {
  NMBEngine, lutPow18,
  CAT_COLLECTOR, CAT_SOLDIER, CAT_DIRECTOR,
  OUT_NORMAL, OUT_ABERRATION,
  ACT_HAUL, CARGO_SALVAGE
} from '../src/sim/index.js';
import { GAME } from '../src/catalog.js';

let passed = 0;
let failed = 0;

function check(name, fn) {
  const t0 = performance.now();
  try {
    const info = fn();
    passed++;
    const ms = (performance.now() - t0).toFixed(1);
    console.log(`PASS ${name}${info ? ' — ' + info : ''} (${ms}ms)`);
  } catch (err) {
    failed++;
    console.error(`FAIL ${name}: ${err.message}`);
    console.error(err.stack);
  }
}

function makeAccumEngine(seed = 20261209) {
  const e = new NMBEngine(seed, GAME.presets.standard);
  e.phase = 'accumulation';
  e.windowDirective = 'collection';
  return e;
}

function syncGrid(e) {
  const dir = e.getDirective();
  const risk = GAME.doctrine.risks[e.riskIdx];
  const prio = GAME.doctrine.priorities[e.priorityIdx];
  const sp = e.playerSpecies || GAME.species[0];
  e._tickProbesPrep(0.1, dir, risk, prio, sp);
}

// ============================================================================
// A15-01: R23 / E25 — Probe Mills (cap <= 6%, <= 8 mills, TTL 40s, Ping/Director break, choke damping)
// ============================================================================
check('A15-01 R23/E25 Probe Mills: <=8 active, <=6% cap, 40s TTL, Ping/Director break (+Schema XP), choke damping', () => {
  const e = makeAccumEngine(41001);
  const core = e.bivouacs[0];

  // Spawn 150 player probes near Core (6% cap = floor(151 * 0.06) = 9)
  for (let k = 0; k < 150; k++) {
    const ang = (k / 150) * Math.PI * 2;
    const r = 0.008 + (k % 5) * 0.003;
    e.spawnProbe(core.x + Math.cos(ang) * r, core.y + Math.sin(ang) * r, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  }
  syncGrid(e);

  // Attempt to spawn 12 natural mills -> must hard-cap at <= 8 active mills
  let spawned = 0;
  for (let m = 0; m < 12; m++) {
    const slot = e.spawnProbeMill(core.x + (m % 4) * 0.03, core.y + Math.floor(m / 4) * 0.03, 0, 0.022);
    if (slot >= 0) spawned++;
  }
  assert.equal(spawned, GAME.swarm.millMaxActive, `Expected exactly ${GAME.swarm.millMaxActive} active mills, got ${spawned}`);

  const sw = e.m2.swarm;
  const maxAllowed = Math.floor(e.playerProbeCount * GAME.swarm.millFactionCapFrac);
  assert.ok(sw.millFactionCounts[0] <= maxAllowed, `Milled probes ${sw.millFactionCounts[0]} exceeded 6% cap (${maxAllowed})`);
  assert.ok(sw.millFactionCounts[0] > 0, 'Expected at least 1 probe captured into active mill');

  // Verify Low-Delegation Priority Ping breaks overlapping mill and awards +Schema XP
  const xpBeforePing = e.schemaXp;
  const m0x = sw.millCx[0], m0y = sw.millCy[0];
  e.placePriorityPing(m0x, m0y, 2, true); // tierIdx 2 -> delegation 0.0 (<= 0.5)
  assert.equal(sw.millActive[0], 0, 'Low-Delegation Ping must dissolve overlapping player mill');
  assert.ok(e.schemaXp >= xpBeforePing + GAME.swarm.millBreakXp, `Expected +${GAME.swarm.millBreakXp} Schema XP on Ping break`);

  // Verify nearby Director breaks remaining player mill and awards +Director Schema XP
  let activeSlot = -1;
  for (let m = 0; m < sw.millPoolSize; m++) {
    if (sw.millActive[m] && sw.millLureOwner[m] === -1 && sw.millFaction[m] === 0) { activeSlot = m; break; }
  }
  assert.ok(activeSlot >= 0, 'Expected an active player mill for Director break test');
  const dirSlot = e.spawnProbe(sw.millCx[activeSlot] + 0.002, sw.millCy[activeSlot] + 0.002, CAT_DIRECTOR, 2, 0, OUT_NORMAL);
  e._directorIds = [dirSlot];
  const xpBeforeDir = e.schemaXp;
  e._tickProbeMills(0.5);
  assert.equal(sw.millActive[activeSlot], 0, 'Nearby Director must break overlapping player mill');
  assert.ok(e.schemaXp >= xpBeforeDir + GAME.swarm.millDirectorBreakXp, `Expected +${GAME.swarm.millDirectorBreakXp} Schema XP on Director break`);

  // Verify 40s TTL expires remaining mills cleanly and releases all members
  for (let t = 0; t < 410; t++) {
    e._tickEmergentSwarm(0.1);
  }
  let anyActive = 0;
  for (let m = 0; m < sw.millPoolSize; m++) if (sw.millActive[m]) anyActive++;
  assert.equal(anyActive, 0, 'All mills must expire cleanly after 40s TTL');
  assert.equal(sw.millFactionCounts[0], 0, 'millFactionCounts[0] must be 0 after TTL expiry');

  // E25: Mill overlapping a cache/smelter stays <= 6% cap so throughput impact <= 10%
  e.caches.push({ x: core.x + 0.02, y: core.y, stored: 0, cap: 120, faction: 0, isQuarantine: false, qQueue: 0, qProgress: 0 });
  assert.equal(e._isNearChokeOrSmelter(core.x + 0.02, core.y), true, 'Cache location must trigger E25 spatial damping');
  const chokeSlot = e.spawnProbeMill(core.x + 0.02, core.y, 0, 0.022);
  assert.ok(chokeSlot >= 0, 'Should spawn mill on cache for E25 test');
  const fracMilled = sw.millFactionCounts[0] / Math.max(1, e.playerProbeCount);
  assert.ok(fracMilled <= 0.06, `E25: milled fraction ${(fracMilled * 100).toFixed(2)}% > 6%`);

  return `maxActive=${spawned}, capped=${sw.millFactionCounts[0]}/${e.playerProbeCount} (${(fracMilled * 100).toFixed(1)}%)`;
});

// ============================================================================
// A15-02: R23 / E26 — Vortex Lure & Strict Precedence (sink ball > lure > mill)
// ============================================================================
check('A15-02 R23/E26 Vortex Lure (r=0.12, <=24, 12s, 30s CD, elite 6s) & precedence sink ball > lure > mill', () => {
  const e = makeAccumEngine(41002);
  e.mods.vortexLure = true;
  const cx = e.bivouacs[0].x + 0.05, cy = e.bivouacs[0].y;
  const sw = e.m2.swarm;

  // Spawn 32 rival probes (faction 1), including 2 MK-IV elites, within r = 0.04
  const rivalIds = [];
  for (let k = 0; k < 32; k++) {
    const tier = k < 2 ? 4 : 1;
    const ang = (k / 32) * Math.PI * 2;
    const id = e.spawnProbe(cx + Math.cos(ang) * 0.025, cy + Math.sin(ang) * 0.025, CAT_SOLDIER, tier, 1, OUT_NORMAL);
    rivalIds.push(id);
  }
  // Ensure faction 1 has enough probes so a natural mill can capture some
  for (let k = 0; k < 60; k++) {
    e.spawnProbe(cx + 0.25, cy + 0.25, CAT_COLLECTOR, 1, 1, OUT_NORMAL);
  }
  syncGrid(e);

  // 1. Place rival probes in a natural Probe Mill (prio 1)
  const natMill = e.spawnProbeMill(cx, cy, 1, 0.03);
  assert.ok(natMill >= 0, 'Natural rival mill must spawn');
  const millVictim = rivalIds.find(id => sw.millId[id] === natMill);
  assert.ok(millVictim !== undefined, 'At least one rival probe must enter the natural mill');

  // 2. Cast Vortex Lure (prio 2) onto the same spot -> must upgrade millVictim to lure & cap <= 24
  const lureSlot = e.castVortexLure(cx, cy, 0);
  assert.ok(lureSlot >= 0, 'castVortexLure must succeed when unlocked and off cooldown');
  assert.ok(sw.millCount[lureSlot] > 0 && sw.millCount[lureSlot] <= GAME.swarm.lureMaxRivalProbes,
    `Lure count ${sw.millCount[lureSlot]} must be in 1..${GAME.swarm.lureMaxRivalProbes}`);
  assert.equal(sw.millId[millVictim], lureSlot, 'E26: Vortex Lure (prio 2) must override Probe Mill (prio 1)');
  assert.equal(sw.lureCooldown, GAME.swarm.lureCooldownSec, 'Vortex Lure must set 30s cooldown');
  assert.equal(e.castVortexLure(cx, cy, 0), -1, 'Second cast during 30s cooldown must be rejected');

  // 3. Verify Thermal Sink Ball (prio 3) overrides Vortex Lure (prio 2), and neither Lure nor Mill can downgrade it!
  const abIdx = e.spawnProbe(cx, cy, CAT_SOLDIER, 4, 255, OUT_ABERRATION);
  sw.targetBaseHeat[abIdx] = 0.78;
  syncGrid(e);
  const sinkSlot = e.tryTriggerThermalSinkBall(abIdx);
  assert.ok(sinkSlot >= 0, 'Thermal Sink Ball must trigger on hot Aberration');
  const sinkCode = 128 + sinkSlot;
  const balledProbe = rivalIds.find(id => sw.millId[id] === sinkCode);
  assert.ok(balledProbe !== undefined, 'E26: Thermal Sink Ball (prio 3) must override Vortex Lure (prio 2)');

  // Attempt to downgrade balledProbe to Lure (prio 2) or Natural Mill (prio 1) -> MUST BE REJECTED
  assert.equal(e._assignSwarmPool(balledProbe, lureSlot), false, 'E26: Lure must NOT override active Thermal Sink Ball');
  assert.equal(e._assignSwarmPool(balledProbe, natMill), false, 'E26: Mill must NOT override active Thermal Sink Ball');
  assert.equal(sw.millId[balledProbe], sinkCode, 'Probe must remain cleanly in Thermal Sink Ball');

  // 4. Verify elite half-duration (6s) release from Vortex Lure
  const eliteInLure = rivalIds.slice(0, 2).find(id => sw.millId[id] === lureSlot);
  if (eliteInLure !== undefined) {
    sw.millTtl[lureSlot] = 5.9; // past 6s elapsed out of 12s
    e._tickProbeMills(0.5);
    assert.equal(sw.millId[eliteInLure], 255, 'Elite probe must be released from Vortex Lure at half duration (6s)');
  }

  return `lureCaptured=${sw.millCount[lureSlot]}, sinkCaptured=${sw.sinkCount[sinkSlot]}, precedence=sink>lure>mill`;
});

// ============================================================================
// A15-03: R24 / E17 / E24 — Physarum Arteries (LUT, thicken/prune, O(1) altHop sever, <=64 BFS, <=3s reroute)
// ============================================================================
check('A15-03 R24/E17/E24 Physarum Arteries: lutPow18, bounds, thicken/prune, O(1) altHop sever, <=64 BFS, <=3s reroute', () => {
  // Verify lutPow18 determinism and accuracy (zero Math.pow in runtime)
  assert.equal(lutPow18(0), 0, 'lutPow18(0) must be 0');
  assert.ok(Math.abs(lutPow18(1.0) - 1.0) < 1e-5, 'lutPow18(1.0) must be 1.0');
  assert.ok(Math.abs(lutPow18(2.5) - Math.pow(2.5, 1.8)) < 0.01, 'lutPow18(2.5) accuracy check');
  assert.equal(lutPow18(3.7), lutPow18(3.7), 'lutPow18 must be bit-identical across calls');

  const e = makeAccumEngine(41003);
  const sw = e.m2.swarm;
  assert.ok(sw.anCount > 1 && sw.anCount <= GAME.swarm.arteryMaxNodes, `anCount=${sw.anCount} out of (1, 256]`);
  assert.ok(sw.aeCount > 0 && sw.aeCount <= GAME.swarm.arteryMaxEdges, `aeCount=${sw.aeCount} out of (0, 1024]`);

  // Zero dangling node indices
  for (let ei = 0; ei < sw.aeCount; ei++) {
    assert.ok(sw.aeA[ei] < sw.anCount && sw.aeB[ei] < sw.anCount, `Dangling node index on edge ${ei}`);
  }

  // Pick a non-home node u with a valid nextHop & edge e0
  let testNode = -1, testEdge = -1;
  for (let u = 1; u < sw.anCount; u++) {
    if (sw.anKind[u] > 1 && sw.anNextHop[u] !== 65535 && sw.anAltHop[u] !== 65535) {
      const ei = e._findArteryEdge(u, sw.anNextHop[u]);
      if (ei >= 0) { testNode = u; testEdge = ei; break; }
    }
  }
  assert.ok(testNode >= 0 && testEdge >= 0, 'Must find a graph node with both nextHop and altHop');

  // Pump cargo flow -> thicken above D > 0.60 -> active Arterial Conduit
  for (let step = 0; step < 20; step++) {
    sw.aeFlowAcc[testEdge] += 6.0;
    e._tickPhysarumArteries(0.5);
  }
  assert.ok(sw.aeD[testEdge] > GAME.swarm.arteryActivateD, `Expected D > 0.60, got ${sw.aeD[testEdge]}`);
  assert.equal(sw.aeState[testEdge], 1, 'Edge must activate as Arterial Conduit at D > 0.60');
  assert.ok(sw.aeSpeedMul[testEdge + 1] > 1.0 && sw.aeSpeedMul[testEdge + 1] <= 2.0, `Expected soft-capped speed bonus > 1.0, got ${sw.aeSpeedMul[testEdge + 1]}`);

  // Place a hauling probe mid-edge on testEdge (E24)
  const midX = (sw.anX[sw.aeA[testEdge]] + sw.anX[sw.aeB[testEdge]]) * 0.5;
  const midY = (sw.anY[sw.aeA[testEdge]] + sw.anY[sw.aeB[testEdge]]) * 0.5;
  const hauler = e.spawnProbe(midX, midY, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  e.cargo[hauler] = 8.0;
  e.action[hauler] = ACT_HAUL;
  sw.routeEdge[hauler] = testEdge;
  sw.routeGen[hauler] = sw.aeGen[testEdge];

  // Sever edge -> verify O(1) same-tick altHop swap, aeGen bump, immediate mid-edge release, and <= 64 BFS budget
  const prevGen = sw.aeGen[testEdge];
  const expectedAlt = sw.anAltHop[testNode];
  assert.equal(e.severArteryEdge(testEdge), true, 'severArteryEdge must succeed');
  assert.equal(sw.aeState[testEdge], 2, 'Severed edge must be in state 2');
  assert.equal(sw.aeGen[testEdge], (prevGen + 1) & 0xFFFF, 'aeGen must bump on sever');
  assert.equal(sw.anNextHop[testNode], expectedAlt, 'E17: Endpoint nextHop must swap to altHop in O(1) same tick');
  assert.equal(sw.routeEdge[hauler], -1, 'E24: Mid-edge hauling probe must be released immediately on sever');

  const bfsProcessed = e._tickArteryBfsRepair();
  assert.ok(bfsProcessed <= GAME.swarm.arteryBfsBudget, `E17: BFS processed ${bfsProcessed} > ${GAME.swarm.arteryBfsBudget} nodes/tick`);

  // Step <= 3s and verify probe moves/reroutes cleanly (never stranded > 3s)
  const startX = e.px[hauler], startY = e.py[hauler];
  for (let t = 0; t < 25; t++) e.step(0.1);
  const movedDist = Math.hypot(e.px[hauler] - startX, e.py[hauler] - startY);
  assert.ok(movedDist > 0.005 || e.cargo[hauler] < 1.0, `E24: Hauler must reroute/deliver within <= 3s (moved=${movedDist.toFixed(4)})`);

  // Verify self-pruning: another edge with D < 0.05 for 20s prunes to 0
  const pruneEdge = testEdge === 0 ? 1 : 0;
  sw.aeState[pruneEdge] = 0;
  sw.aeD[pruneEdge] = 0.03;
  sw.aeFlow[pruneEdge] = 0;
  sw.aeFlowAcc[pruneEdge] = 0;
  sw.aeLowTimer[pruneEdge] = 0;
  for (let k = 0; k < 42; k++) e._tickPhysarumArteries(0.5); // 21s
  assert.equal(sw.aeD[pruneEdge], 0, 'Unused edge with D < 0.05 for 20s must prune to D = 0');

  return `nodes=${sw.anCount}, edges=${sw.aeCount}, bfsPop=${bfsProcessed}, rerouteDist=${movedDist.toFixed(4)}`;
});

// ============================================================================
// A16-01: R25 — Shimmering Defense Waves (tick-parity propagation, refractory 1.5s, +10% evasion, raider slow)
// ============================================================================
check('A16-01 R25 Shimmering Defense Waves: tick-parity propagation, 1.5s refractory, +10% evasion & raider slow', () => {
  const e = makeAccumEngine(41004);
  const sw = e.m2.swarm;
  const cx = e.bivouacs[0].x, cy = e.bivouacs[0].y;

  const p0 = e.spawnProbe(cx, cy, CAT_SOLDIER, 1, 0, OUT_NORMAL);
  const p1 = e.spawnProbe(cx + 0.025, cy, CAT_SOLDIER, 1, 0, OUT_NORMAL);
  const p2 = e.spawnProbe(cx + 0.050, cy, CAT_SOLDIER, 1, 0, OUT_NORMAL);
  syncGrid(e);

  // Trigger shimmer on p0
  e.totalTime = 10.0;
  assert.equal(e._triggerShimmer(p0), true, 'Initial shimmer trigger on p0 must succeed');
  assert.equal(e._triggerShimmer(p0), false, 'Refractory (1.5s) must prevent immediate re-trigger on p0');

  // Advance 0.12s (inside [0.08, 0.25] propagation window) and tick shimmer wave
  e.totalTime = 10.12;
  e._tickSeq = 2; // even tick
  e._tickShimmerWaves();
  assert.ok(Math.abs(sw.shimT[p1] - 10.12) < 1e-4, `Same-faction neighbor p1 must propagate shimmer wave (got ${sw.shimT[p1]})`);

  // Advance another 0.12s on odd tick parity -> p2 propagates
  e.totalTime = 10.24;
  e._tickSeq = 3; // odd tick
  e._tickShimmerWaves();
  assert.ok(Math.abs(sw.shimT[p2] - 10.24) < 1e-4, `Tick-parity propagation must reach p2 on odd tick (got ${sw.shimT[p2]})`);

  // Verify raider slow multiplier in contested cell with shimmering defender
  const raider = e.spawnProbe(cx + 0.001, cy, CAT_SOLDIER, 1, 1, OUT_NORMAL);
  syncGrid(e);
  const gW = e._gridW, gH = e._gridH;
  const cgx = Math.max(0, Math.min(gW - 1, ((e.px[raider] + 1.0) * 0.5 * gW) | 0));
  const cgy = Math.max(0, Math.min(gH - 1, ((e.py[raider] + 0.85) / 1.70 * gH) | 0));
  const cell = cgy * gW + cgx;
  e._gridContested[cell] = 1;
  const spdMul = e._getProbeSwarmSpeedMul(raider, 1, cell, 1.0);
  assert.equal(spdMul, GAME.swarm.shimRaiderSlow, `Raider speed multiplier must be ${GAME.swarm.shimRaiderSlow} near shimmering defender`);

  return `propagated=p0->p1->p2, raiderSlow=${spdMul}`;
});

// ============================================================================
// A16-02: R25 — Thermal Sink Balls (pool <= 8, cap <= 40, heat >= 1.0 -> 6s shutdown, attrition, 2x AoE vuln, 20s CD)
// ============================================================================
check('A16-02 R25 Thermal Sink Balls: cap <=40, heat->1.0 6s shutdown, 1.5%/s attrition, 2x AoE vuln, 20s CD', () => {
  const e = makeAccumEngine(41005);
  const sw = e.m2.swarm;
  const cx = e.bivouacs[0].x + 0.04, cy = e.bivouacs[0].y;

  // Spawn an Aberration with baseHeat > 0.70 and 48 nearby player probes (> 40 cap!)
  const ab = e.spawnProbe(cx, cy, CAT_SOLDIER, 4, 255, OUT_ABERRATION);
  sw.targetBaseHeat[ab] = 0.72;
  const swarmerIds = [];
  for (let k = 0; k < 48; k++) {
    const ang = (k / 48) * Math.PI * 2;
    swarmerIds.push(e.spawnProbe(cx + Math.cos(ang) * 0.015, cy + Math.sin(ang) * 0.015, CAT_COLLECTOR, 1, 0, OUT_NORMAL));
  }
  syncGrid(e);

  const slot = e.tryTriggerThermalSinkBall(ab);
  assert.ok(slot >= 0 && slot < GAME.swarm.sinkPoolSize, `Expected valid sink ball slot 0..7, got ${slot}`);
  assert.equal(sw.sinkCount[slot], GAME.swarm.sinkMaxParticipants, `Participants must be strictly capped at ${GAME.swarm.sinkMaxParticipants}`);

  // Verify 1.5%/s participant attrition and heat climb -> 6s shutdown at heat >= 1.0
  const sampleP = swarmerIds.find(id => sw.millId[id] === 128 + slot);
  assert.ok(sampleP !== undefined, 'Must find a balled participant');
  const hpBefore = e.hp[sampleP];

  let shutDown = false;
  for (let t = 0; t < 20; t++) {
    e._tickThermalSinkBalls(0.1);
    if (sw.targetShutdownT[ab] > 0) { shutDown = true; break; }
  }
  assert.equal(shutDown, true, 'Thermal Sink Ball must trigger 6s shutdown at heat >= 1.0');
  assert.equal(sw.targetShutdownT[ab], GAME.swarm.sinkShutdownSec, `Shutdown duration must be ${GAME.swarm.sinkShutdownSec}s`);
  assert.equal(sw.targetSinkCd[ab], GAME.swarm.sinkCooldownSec, `Per-target cooldown must be ${GAME.swarm.sinkCooldownSec}s`);
  assert.equal(sw.sinkActive[slot], 0, 'Sink ball must dissolve after inducing shutdown');
  assert.ok(e.hp[sampleP] < hpBefore, 'Balled participant must suffer attrition');

  // Verify shutdown freezes Aberration velocity
  e.vx[ab] = 0.05; e.vy[ab] = 0.05;
  e._tickAberrationProbe(ab, 0.1, 0, 0, 0);
  assert.equal(e.vx[ab], 0, 'Shut-down Aberration must have 0 velocity');

  // Verify 2x AoE vulnerability on balled probe vs unballed probe
  const ab2 = e.spawnProbe(cx + 0.20, cy, CAT_SOLDIER, 4, 255, OUT_ABERRATION);
  const pNorm = e.spawnProbe(cx + 0.205, cy, CAT_SOLDIER, 2, 0, OUT_NORMAL);
  const pBall = e.spawnProbe(cx + 0.205, cy, CAT_SOLDIER, 2, 0, OUT_NORMAL);
  const hpNorm0 = e.hp[pNorm], hpBall0 = e.hp[pBall];
  syncGrid(e);
  // Normal hit
  e.alive[pBall] = 0;
  e._tickAberrationProbe(ab2, 0.1, Math.max(0, ((e.px[ab2] + 1) * 0.5 * e._gridW) | 0), Math.max(0, ((e.py[ab2] + 0.85) / 1.7 * e._gridH) | 0), 0);
  const dmgNorm = hpNorm0 - e.hp[pNorm];
  // Balled hit (millId = 128)
  e.alive[pNorm] = 0; e.alive[pBall] = 1;
  sw.millId[pBall] = 128;
  sw.shimT[pBall] = -10;
  e._tickAberrationProbe(ab2, 0.1, Math.max(0, ((e.px[ab2] + 1) * 0.5 * e._gridW) | 0), Math.max(0, ((e.py[ab2] + 0.85) / 1.7 * e._gridH) | 0), 0);
  const dmgBall = hpBall0 - e.hp[pBall];
  assert.ok(dmgNorm > 0 && Math.abs(dmgBall / dmgNorm - 2.0) < 0.05, `Expected 2x AoE damage to balled probe, got ${(dmgBall / Math.max(1e-6, dmgNorm)).toFixed(2)}x`);

  return `capped=40, shutdown=6s, aoeMult=${(dmgBall / dmgNorm).toFixed(2)}x`;
});

// ============================================================================
// A16-03: R26 / E16 / E27 — Corrupted Salvage, Bounded Chaos <=+0.35, 20s Defection, Quarantine Smelter cap 64
// ============================================================================
check('A16-03 R26/E16/E27 Corrupted Salvage: bounded Chaos <=+0.35, 20s defection, Quarantine cap 64 & no silent fallback', () => {
  const e = makeAccumEngine(41006);
  const sw = e.m2.swarm;
  const core = e.bivouacs[0];

  // 1. Kill an Aberration -> must drop corrupted wreck (corrupt in 160..255)
  const ab = e.spawnProbe(core.x + 0.02, core.y, CAT_SOLDIER, 2, 255, OUT_ABERRATION);
  e.killProbe(ab);
  assert.ok(e.wrecks.length > 0 && e.wrecks[e.wrecks.length - 1].corrupt >= 160, 'Aberration kill must drop corrupted salvage');

  // 2. E16 Raw haul without Quarantine Smelter (explicit override): bounded Chaos <= +0.35 + infection window
  const dir = e.getDirective();
  const prio = GAME.doctrine.priorities[e.priorityIdx];
  const sp = e.playerSpecies || GAME.species[0];
  e.setAllowRawCorruptOverride(true);
  const hauler = e.spawnProbe(core.x, core.y, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  for (let k = 0; k < 20; k++) {
    e.cargo[hauler] = 10;
    e.cargoType[hauler] = CARGO_SALVAGE;
    sw.cargoCorrupt[hauler] = 255;
    e._deliverProbeCargo(hauler, 0, CAT_COLLECTOR, dir, prio, sp, null, null, null, core.x, core.y, null);
  }
  assert.ok(sw.chaosSpike > 0 && sw.chaosSpike <= GAME.swarm.corruptChaosCap + 1e-9,
    `Chaos spike ${sw.chaosSpike} must be bounded <= ${GAME.swarm.corruptChaosCap}`);
  assert.ok(sw.infectWindowT > 0 && sw.infectOdds > 0, 'Raw corrupted dropoff must open 30s infection window');

  // 3. Verify 20s infection defection preserves exact playerProbeCount & _livePlayerCount
  const victim = e.spawnProbe(core.x + 0.05, core.y, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  sw.infectTimer[victim] = 0.2;
  sw.infectCount++;
  const pCountBefore = e.playerProbeCount;
  const liveBefore = e._livePlayerCount;
  e._tickProbeSwarmFlags(victim, 0, CAT_COLLECTOR, 1, 0.25);
  assert.equal(e.faction[victim], 255, 'Infected probe must defect cleanly to faction 255 after countdown');
  assert.equal(e.outcome[victim], OUT_ABERRATION, 'Defected probe must become OUT_ABERRATION');
  assert.equal(e.playerProbeCount, pCountBefore - 1, 'playerProbeCount must decrement cleanly on defection');
  assert.equal(e._livePlayerCount, liveBefore - 1, '_livePlayerCount must stay in sync on defection');

  // 4. Quarantine Smelter: 0.5x speed, full Uncommon/Rare yield, 0 Chaos, 0 infection, cures infected probe
  sw.chaosSpike = 0; sw.infectWindowT = 0; sw.infectOdds = 0;
  e.caches.push({ x: core.x + 0.03, y: core.y, stored: 0, cap: 120, faction: 0, isQuarantine: false, qQueue: 0, qProgress: 0 });
  assert.equal(e.upgradeCacheToQuarantine(0, true), true, 'upgradeCacheToQuarantine must succeed');
  const qCache = e.caches[0];

  // Cure check
  const curedP = e.spawnProbe(qCache.x + 0.005, qCache.y, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  sw.infectTimer[curedP] = 15.0;
  sw.infectCount++;
  e._tickProbeSwarmFlags(curedP, 0, CAT_COLLECTOR, 1, 0.1);
  assert.equal(sw.infectTimer[curedP], 0, 'Passing a Quarantine Smelter cell must cure infection');

  // Enqueue corrupted salvage into Quarantine Smelter -> 0 Chaos, 0 infection, 0.5x refine
  e.cargo[hauler] = 10;
  e.cargoType[hauler] = CARGO_SALVAGE;
  sw.cargoCorrupt[hauler] = 240;
  e._deliverProbeCargo(hauler, 0, CAT_COLLECTOR, dir, prio, sp, null, null, null, qCache.x, qCache.y, qCache);
  assert.equal(qCache.qQueue, 1, 'Quarantine Smelter must enqueue corrupted salvage');
  assert.equal(sw.chaosSpike, 0, 'Quarantine Smelter dropoff must produce 0 Chaos');
  assert.equal(sw.infectOdds, 0, 'Quarantine Smelter dropoff must produce 0 infection odds');

  const uncBefore = e.resources.uncommon, rarBefore = e.resources.rare;
  e._tickQuarantineSmelters(2.0); // 2.0s * 0.5x speed = 1.0 unit refined
  assert.equal(qCache.qQueue, 0, 'Quarantine Smelter must refine 1 unit in 2.0s at 0.5x speed');
  assert.ok(e.resources.uncommon > uncBefore && e.resources.rare > rarBefore, 'Quarantine refine must yield Uncommon/Rare alloys');

  // 5. E27: Queue cap 64 + allowRawCorruptOverride = false -> overflow stays on ground and decays cleanly (never silently routes to normal smelter!)
  e.setAllowRawCorruptOverride(false);
  qCache.qQueue = GAME.swarm.quarantineQueueCap; // 64 (FULL!)
  e.wrecks = [{ id: 999, x: core.x + 0.01, y: core.y, alloy: 12, tier: 2, cat: CAT_SOLDIER, corrupt: 200, ttl: 1.0 }];
  const picker = e.spawnProbe(core.x + 0.01, core.y, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  e.cargo[picker] = 0;
  e._tickPlayerSynergies(picker, CAT_COLLECTOR, 0, 0, false);
  assert.equal(e.cargo[picker], 0, 'E27: Must NOT pick up overflow corrupted wreck when Quarantine Smelter is at cap 64 and raw override is false');
  assert.equal(e.wrecks.length, 1, 'E27: Overflow corrupted wreck must remain on ground');
  e._tickQuarantineSmelters(1.5);
  assert.equal(e.wrecks.length, 0, 'E27: Overflow corrupted wreck must decay cleanly on ground');

  return `chaosCap=${GAME.swarm.corruptChaosCap}, qCap=${GAME.swarm.quarantineQueueCap}, noSilentFallback=true`;
});

// ============================================================================
// A16-04: Regression (R26 / E27) — No silent raw-smelt fallback & pickup route invalidation
// ============================================================================
check('A16-04 Regression R26/E27: no silent fallback at Core/full Quarantine when override=false & pickup clears stale route', () => {
  const e = makeAccumEngine(20261209);
  const sw = e.m2.swarm;
  const core = e.bivouacs[0];

  // 1. Exact Probe 2 scenario: Quarantine Smelter full (qQueue=64), override=false, probe arrives at Core with cached home
  e.caches.push({ x: core.x + 0.08, y: core.y, stored: 0, cap: 120, faction: 0, isQuarantine: true, qQueue: 64, qProgress: 0 });
  e.setAllowRawCorruptOverride(false);
  e.wrecks = [];
  const pi = e.spawnProbe(core.x + 0.001, core.y + 0.001, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  e.cargo[pi] = 10;
  e.cargoType[pi] = CARGO_SALVAGE;
  sw.cargoCorrupt[pi] = 220;
  e.action[pi] = 3;
  e._homeCacheX[pi] = core.x;
  e._homeCacheY[pi] = core.y;
  e._homeCacheId[pi] = -1;
  e._goalX[pi] = core.x;
  e._goalY[pi] = core.y;
  e._goalR[pi] = 0.0075;
  e._goalF[pi] = 9;
  e.step(0.1);

  assert.equal(sw.chaosSpike, 0, `Core dropoff with override=false must NOT spike Chaos (got ${sw.chaosSpike})`);
  assert.equal(sw.infectWindowT, 0, `Core dropoff with override=false must NOT open infection window (got ${sw.infectWindowT})`);
  assert.equal(sw.infectOdds, 0, `Core dropoff with override=false must NOT raise infectOdds (got ${sw.infectOdds})`);
  assert.equal(e.caches[0].qQueue, 64, 'Full Quarantine Smelter queue must remain capped at 64');
  assert.ok(e.wrecks.some(w => w.corrupt === 220 && w.alloy >= 10), 'Rejected corrupted salvage must be dropped cleanly onto ground wrecks');

  // 2. Arrival directly at full Quarantine Smelter (qQueue=64) with override=false also preserves wreck cleanly
  e.wrecks = [];
  const dir = e.getDirective();
  const prio = GAME.doctrine.priorities[e.priorityIdx];
  const sp = e.playerSpecies || GAME.species[0];
  e.cargo[pi] = 12;
  e.cargoType[pi] = CARGO_SALVAGE;
  sw.cargoCorrupt[pi] = 210;
  e._deliverProbeCargo(pi, 0, CAT_COLLECTOR, dir, prio, sp, null, null, null, e.caches[0].x, e.caches[0].y, e.caches[0]);
  assert.equal(sw.chaosSpike, 0, 'Full Quarantine overflow must NOT spike Chaos');
  assert.equal(e.caches[0].qQueue, 64, 'Full Quarantine Smelter queue must stay at 64');
  assert.ok(e.wrecks.some(w => w.corrupt === 210 && w.alloy >= 12), 'Full Quarantine overflow must drop wreck cleanly to ground');

  // 3. Picking up corrupted salvage in _tickPlayerSynergies clears stale cached Core/normal-cache route
  e.caches[0].qQueue = 0; // open Quarantine Smelter so pickup is allowed
  sw.cleanWreckTick = -1;
  e.wrecks = [{ id: 1001, x: core.x + 0.02, y: core.y, alloy: 10, tier: 2, cat: CAT_SOLDIER, corrupt: 190, ttl: 20 }];
  const p2 = e.spawnProbe(core.x + 0.02, core.y, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  e.cargo[p2] = 0;
  e._goalF[p2] = 9;
  e._homeCacheX[p2] = core.x;
  e._homeCacheId[p2] = -1;
  e._tickPlayerSynergies(p2, CAT_COLLECTOR, 0, 0, false);
  assert.equal(sw.cargoCorrupt[p2], 190, 'Probe must pick up corrupted wreck when Quarantine Smelter has capacity');
  assert.equal(e._goalF[p2], 0, 'Corrupted wreck pickup must clear stale _goalF');
  assert.equal(e._homeCacheX[p2], 0, 'Corrupted wreck pickup must clear stale _homeCacheX');
  assert.equal(e._homeCacheId[p2], -1, 'Corrupted wreck pickup must clear stale _homeCacheId');

  return 'coreChaos=0, overflowPreserved=true, pickupRouteCleared=true';
});

// ============================================================================
// A16-05: Regression (R25) — Thermal Sink Ball targetSinkCd ticks to 0 after shutdown & TTL dissolve
// ============================================================================
check('A16-05 Regression R25: Tier-4 Director targetSinkCd ticks smoothly to 0 after shutdown and TTL dissolve', () => {
  // 1. Exact Probe 6 scenario: shutdown expires (shutdownCount -> 0), targetSinkCd must still tick down to 0
  const e = makeAccumEngine(20261209);
  const sw = e.m2.swarm;
  const core = e.bivouacs[0];
  const dirIdx = e.spawnProbe(core.x + 0.03, core.y, 5, 4, 1, OUT_NORMAL);
  e.hp[dirIdx] = 9999;
  for (let k = 0; k < 20; k++) {
    const pi = e.spawnProbe(core.x + 0.03, core.y, CAT_SOLDIER, 2, 0, OUT_NORMAL);
    if (pi >= 0) e.hp[pi] = 999;
  }
  e.step(0.1);
  if (sw.targetBaseHeat[dirIdx] <= 0) sw.baseHeatCount++;
  sw.targetBaseHeat[dirIdx] = 0.85;
  const s1 = e.tryTriggerThermalSinkBall(dirIdx);
  assert.ok(s1 >= 0, `First Thermal Sink Ball on Tier-4 Director must trigger (got ${s1})`);
  for (let t = 0; t < 30; t++) e.step(0.1);   // triggers 6s shutdown + 20s cooldown
  assert.ok(sw.targetSinkCd[dirIdx] > 0, 'Director must have active targetSinkCd after shutdown trigger');

  // Step until shutdown expires (<= 7s) while cooldown is still active (> 10s), then until cooldown hits 0 (<= 21s)
  let sawPostShutdownActiveCd = false;
  let cdClearedTick = -1;
  for (let t = 0; t < 220; t++) {
    e.step(0.1);
    if (sw.targetShutdownT[dirIdx] === 0 && sw.targetSinkCd[dirIdx] > 10.0) {
      sawPostShutdownActiveCd = true;
    }
    if (sw.targetShutdownT[dirIdx] === 0 && sw.targetSinkCd[dirIdx] === 0) {
      cdClearedTick = t + 1;
      break;
    }
  }
  assert.equal(sawPostShutdownActiveCd, true, 'Must observe post-shutdown window where shutdownCount=0 while targetSinkCd>0');
  assert.ok(cdClearedTick > 0 && cdClearedTick <= 210, `targetSinkCd must tick smoothly to 0 within 21s (clearedTick=${cdClearedTick}, cd=${sw.targetSinkCd[dirIdx]})`);
  assert.equal(sw.targetShutdownT[dirIdx], 0, `Shutdown must remain expired (got ${sw.targetShutdownT[dirIdx]})`);
  assert.equal(sw.targetSinkCd[dirIdx], 0, `targetSinkCd must reach 0 (got ${sw.targetSinkCd[dirIdx]})`);

  // Verify Director can be sink-balled again once cooldown reaches 0
  if (sw.targetBaseHeat[dirIdx] <= 0) sw.baseHeatCount++;
  sw.targetBaseHeat[dirIdx] = 0.85;
  for (let k = 0; k < 16; k++) {
    const pi = e.spawnProbe(e.px[dirIdx], e.py[dirIdx], CAT_SOLDIER, 2, 0, OUT_NORMAL);
    if (pi >= 0) e.hp[pi] = 999;
  }
  syncGrid(e);
  const s2 = e.tryTriggerThermalSinkBall(dirIdx);
  assert.ok(s2 >= 0, `Director must be sink-ballable again after 20s cooldown expires (got ${s2})`);

  // 2. TTL dissolve scenario (shutdownCount stays 0 throughout): targetSinkCd must still tick down to 0
  sw.sinkTtl[s2] = 0.05;
  sw.sinkHeat[s2] = 0.1; // ensure TTL dissolves before heat reaches 1.0
  e.step(0.1);
  assert.equal(sw.sinkActive[s2], 0, 'Sink ball must dissolve on TTL expiry');
  assert.equal(sw.shutdownCount, 0, 'TTL dissolve must not increment shutdownCount');
  assert.ok(sw.targetSinkCd[dirIdx] > 19.0 && sw.sinkCdCount > 0, `TTL dissolve must set 20s cooldown and sinkCdCount > 0 (cd=${sw.targetSinkCd[dirIdx]}, cnt=${sw.sinkCdCount})`);
  let ttlCdClearedTick = -1;
  for (let t = 0; t < 220; t++) {
    e.step(0.1);
    if (sw.targetSinkCd[dirIdx] === 0) { ttlCdClearedTick = t + 1; break; }
  }
  assert.ok(ttlCdClearedTick > 0 && ttlCdClearedTick <= 210, `targetSinkCd must tick to 0 within 21s after TTL dissolve (clearedTick=${ttlCdClearedTick}, cd=${sw.targetSinkCd[dirIdx]})`);
  assert.equal(sw.targetSinkCd[dirIdx], 0, `targetSinkCd must be 0 after TTL dissolve cooldown (got ${sw.targetSinkCd[dirIdx]})`);

  return `postShutdownCd=0@${(cdClearedTick * 0.1).toFixed(1)}s, reSinkTriggered=true, postTtlCd=0@${(ttlCdClearedTick * 0.1).toFixed(1)}s`;
});

// ============================================================================
// A16-06: Regression (R25) — Target death dissolves Thermal Sink Ball before LIFO slot reuse
// ============================================================================
check('A16-06 Regression R25: killProbe dissolves active Thermal Sink Ball before LIFO slot reuse', () => {
  const e = makeAccumEngine(20261209);
  const sw = e.m2.swarm;
  const core = e.bivouacs[0];

  // 1. Spawn enemy Tier-4 Director and 20 friendly Soldiers to trigger a Thermal Sink Ball
  const dirIdx = e.spawnProbe(core.x + 0.03, core.y, 5, 4, 1, OUT_NORMAL);
  e.hp[dirIdx] = 99999;
  const members = [];
  for (let k = 0; k < 20; k++) {
    const pi = e.spawnProbe(core.x + 0.03, core.y, CAT_SOLDIER, 2, 0, OUT_NORMAL);
    if (pi >= 0) {
      e.hp[pi] = 9999;
      members.push(pi);
    }
  }
  e.step(0.01);
  if (sw.targetBaseHeat[dirIdx] <= 0) sw.baseHeatCount++;
  sw.targetBaseHeat[dirIdx] = 0.85;
  const slot = e.tryTriggerThermalSinkBall(dirIdx);
  assert.ok(slot >= 0, `Thermal Sink Ball must trigger on enemy Tier-4 Director (got ${slot})`);
  assert.equal(sw.sinkActive[slot], 1, 'Sink slot must be active before target death');
  assert.equal(sw.sinkTargetId[slot], dirIdx, 'Sink slot must track dirIdx');

  // 2. Kill the target and immediately spawn a friendly Tier-1 Collector (reuses LIFO slot dirIdx)
  e.killProbe(dirIdx);
  assert.equal(sw.sinkActive[slot], 0, 'killProbe must immediately dissolve active Thermal Sink Ball targeting dirIdx');
  assert.equal(sw.sinkTargetId[slot], -1, 'Dissolved sink slot must clear sinkTargetId');
  assert.equal(sw.activeSinkSlots, 0, 'activeSinkSlots must decrement to 0 on target death');
  for (const pi of members) {
    assert.equal(sw.millId[pi], 255, `Member probe ${pi} must be released from dissolved sink ball`);
  }

  const newCollector = e.spawnProbe(core.x, core.y, CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  assert.equal(newCollector, dirIdx, 'Newly spawned friendly Tier-1 Collector must reuse freed LIFO slot');
  // Even if something were to nudge heat, slot is dissolved and must not cook or shut down the friendly probe
  e.step(0.1);
  assert.equal(sw.targetShutdownT[newCollector], 0, 'Reused friendly Tier-1 Collector must NOT receive thermal shutdown');
  assert.equal(sw.targetSinkCd[newCollector], 0, 'Reused friendly Tier-1 Collector must NOT receive sink cooldown');
  assert.equal(sw.shutdownCount, 0, 'shutdownCount must remain 0');
  assert.equal(sw.sinkCdCount, 0, 'sinkCdCount must remain 0');

  // 3. Defense-in-depth: even if a sink slot were artificially pointed at an ineligible or same-faction probe,
  //    _tickThermalSinkBalls must dissolve it cleanly without shutting it down.
  sw.sinkActive[slot] = 1;
  sw.activeSinkSlots = 1;
  sw.sinkTargetId[slot] = newCollector;
  sw.sinkFaction[slot] = 0;
  sw.sinkHeat[slot] = 0.99;
  sw.sinkTtl[slot] = 5.0;
  e.step(0.1);
  assert.equal(sw.sinkActive[slot], 0, 'Defense-in-depth must dissolve sink slot pointing at friendly/ineligible probe');
  assert.equal(sw.targetShutdownT[newCollector], 0, 'Defense-in-depth must prevent shutdown on friendly/ineligible probe');
  assert.equal(sw.targetSinkCd[newCollector], 0, 'Defense-in-depth must prevent sink cooldown on friendly/ineligible probe');
  assert.equal(sw.shutdownCount, 0, 'Defense-in-depth must keep shutdownCount at 0');
  assert.equal(sw.sinkCdCount, 0, 'Defense-in-depth must keep sinkCdCount at 0');

  return `reusedSlot=${newCollector}, dissolvedOnKill=true, defenseInDepth=true`;
});

// ============================================================================
// A15/A16 Save v:2 Persistence, Determinism, V8 Fast Properties & <= 0.15 ms/step Perf Budget
// ============================================================================
check('A15/A16 Save v:2 round-trip/clamping, determinism, V8 key cap <= 268 & swarm overhead <= 0.15 ms/step', () => {
  // 1. V8 top-level key count invariant
  const e = makeAccumEngine(41007);
  assert.ok(Object.keys(e).length <= 268, `Top-level keys ${Object.keys(e).length} > 268 V8 fast-properties ceiling`);

  // 2. Save v:2 round-trip + hostile clamping
  const sw = e.m2.swarm;
  sw.chaosSpike = 0.22;
  sw.infectWindowT = 18.5;
  sw.infectOdds = 0.08;
  sw.allowRawCorruptOverride = true;
  sw.lureCooldown = 14.0;
  e.caches.push({ x: e.bivouacs[0].x + 0.02, y: e.bivouacs[0].y, stored: 10, cap: 120, faction: 0, isQuarantine: true, qQueue: 19, qProgress: 0.4 });
  const saved = e.serialize();
  const loaded = NMBEngine.safeLoad(saved);
  assert.ok(loaded, 'safeLoad must succeed on Wave A5 save');
  assert.ok(Object.keys(loaded).length <= 268, 'Loaded engine must preserve <= 268 keys');
  assert.equal(loaded.m2.swarm.chaosSpike, 0.22);
  assert.equal(loaded.m2.swarm.infectWindowT, 18.5);
  assert.equal(loaded.m2.swarm.allowRawCorruptOverride, true);
  assert.equal(loaded.m2.swarm.lureCooldown, 14.0);
  assert.equal(loaded.caches[0].isQuarantine, true);
  assert.equal(loaded.caches[0].qQueue, 19);
  assert.ok(loaded.m2.swarm.anCount > 1, 'Physarum artery graph must reconstruct on load');

  // Hostile clamping check
  const hostile = JSON.parse(saved);
  hostile.m2.swarm.chaosSpike = 999;
  hostile.m2.swarm.infectWindowT = -50;
  hostile.caches[0].qQueue = 9999;
  const clamped = NMBEngine.safeLoad(JSON.stringify(hostile));
  assert.equal(clamped.m2.swarm.chaosSpike, GAME.swarm.corruptChaosCap, 'Hostile chaosSpike must clamp to 0.35');
  assert.equal(clamped.m2.swarm.infectWindowT, 0, 'Negative infectWindowT must clamp to 0');
  assert.equal(clamped.caches[0].qQueue, GAME.swarm.quarantineQueueCap, 'Hostile qQueue must clamp to 64');

  // 3. Bit-for-bit determinism across 2 runs
  const d1 = makeAccumEngine(41008);
  const d2 = makeAccumEngine(41008);
  for (let t = 0; t < 150; t++) { d1.step(0.1); d2.step(0.1); }
  assert.equal(d1.m2.swarm.rng.getState(), d2.m2.swarm.rng.getState(), 'Wave A5 sw.rng must be deterministic');
  assert.equal(d1.m2.swarm.arteryActiveCount, d2.m2.swarm.arteryActiveCount, 'Artery state must be deterministic');
  assert.equal(d1.playerProbeCount, d2.playerProbeCount, 'Probe counts must be deterministic');

  // 4. Isolated Wave A5 swarm overhead benchmark (300 ticks @ >= 600 active probes -> <= 0.15 ms/step)
  const perfE = makeAccumEngine(41009);
  const pc = perfE.bivouacs[0];
  for (let k = 0; k < 620; k++) {
    const ang = (k / 620) * Math.PI * 2;
    const r = 0.015 + (k % 12) * 0.006;
    perfE.spawnProbe(pc.x + Math.cos(ang) * r, pc.y + Math.sin(ang) * r, k % 3 === 0 ? CAT_SOLDIER : CAT_COLLECTOR, 1, 0, OUT_NORMAL);
  }
  syncGrid(perfE);
  // Warm up V8
  for (let w = 0; w < 60; w++) perfE._tickEmergentSwarm(0.1);
  let swMs = 0;
  for (let t = 0; t < 300; t++) {
    perfE._tickSeq++;
    const t0 = performance.now();
    perfE._tickEmergentSwarm(0.1);
    swMs += performance.now() - t0;
  }
  const avgSwMs = swMs / 300;
  assert.ok(avgSwMs <= 0.15, `Isolated swarm overhead ${avgSwMs.toFixed(4)} ms/step exceeded 0.15 ms/step budget`);

  return `keys=${Object.keys(e).length}, isolatedSwarm=${avgSwMs.toFixed(4)}ms/step (<=0.15ms)`;
});

console.log(`\nM2_EMERGENT_SUMMARY: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
console.log('ALL_M2_EMERGENT_TESTS_PASS');
