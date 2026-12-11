import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { execFileSync } from 'node:child_process';
import { GAME } from '../src/catalog.js';
import {
  NMBEngine,
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER,
  OUT_NORMAL,
  SIM_X_ASPECT
} from '../src/sim.js';
import { SIM_COS_LAT } from '../src/sim/grid.js';
import { SIM_SIN_LUT, SIM_GEO_W, SIM_GEO_H } from '../src/sim/state.js';
import {
  binAndMarkContested,
  integrateOpenLandFast,
  PK_HIGH_DENSITY_THRESHOLD
} from '../src/sim/probe_kernel.js';

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[idx];
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

console.log('=== Stage M7b: 64k Floor -> 100k+ Real Probes Verification & Benchmark ===\n');

// ---------------------------------------------------------------------------
// 1. V8 Fast Properties & Capacity Invariants
// ---------------------------------------------------------------------------
assert.equal(GAME.maxRenderedProbes, 131072, 'GAME.maxRenderedProbes must be 131072');
const engMeta = new NMBEngine(20261211, GAME.presets.standard);
const ownKeys = Object.keys(engMeta).length;
assert.ok(ownKeys <= 268, `V8 Fast Properties ceiling violated: Object.keys(eng).length = ${ownKeys} > 268`);
assert.equal(engMeta.maxProbes, 131072, 'eng.maxProbes must equal 131072');
assert.ok(engMeta._gridHead instanceof Int32Array, '_gridHead must be Int32Array');
assert.ok(engMeta._gridNext instanceof Int32Array, '_gridNext must be Int32Array');
assert.ok(engMeta._freeStack instanceof Int32Array, '_freeStack must be Int32Array');
assert.ok(engMeta._activeIds instanceof Int32Array, '_activeIds must be Int32Array');
assert.ok(engMeta._playerIds instanceof Int32Array, '_playerIds must be Int32Array');
assert.ok(engMeta.chainPrev instanceof Int32Array, 'chainPrev must be Int32Array');
assert.ok(engMeta.tandemLeader instanceof Int32Array, 'tandemLeader must be Int32Array');
assert.ok(engMeta._livePlayerSlots instanceof Int32Array, '_livePlayerSlots must be Int32Array');
assert.ok(engMeta._livePlayerPos instanceof Int32Array, '_livePlayerPos must be Int32Array');
assert.ok(engMeta._nodeCounts instanceof Uint32Array, '_nodeCounts must be Uint32Array');
assert.ok(engMeta._nodeHarvCounts instanceof Uint32Array, '_nodeHarvCounts must be Uint32Array');
assert.ok(engMeta._ventCounts instanceof Uint32Array, '_ventCounts must be Uint32Array');
assert.ok(engMeta.m2.swarm.millCount instanceof Uint32Array, 'millCount must be Uint32Array');
assert.ok(engMeta.m2.swarm.millFactionCounts instanceof Uint32Array, 'millFactionCounts must be Uint32Array');
assert.ok(engMeta.m2.swarm.shimActiveIds instanceof Uint32Array, 'shimActiveIds must be Uint32Array');
assert.ok(engMeta.m2.swarm.sinkTargetId instanceof Int32Array, 'sinkTargetId must be Int32Array');
assert.ok(engMeta.m2.swarm.sinkCount instanceof Uint32Array, 'sinkCount must be Uint32Array');

// Verify V8 %HasFastProperties(eng) === true via --allow-natives-syntax
const v8CheckOut = execFileSync(
  process.execPath,
  [
    '--allow-natives-syntax',
    '--input-type=module',
    '-e',
    `import { NMBEngine } from './src/sim.js';
     const e = new NMBEngine(20261211);
     e.skipIntro();
     for (let t = 0; t < 5; t++) e.step(0.05);
     const fast = %HasFastProperties(e);
     console.log(JSON.stringify({ keys: Object.keys(e).length, fast }));`
  ],
  { encoding: 'utf8' }
).trim();
const v8Check = JSON.parse(v8CheckOut);
assert.equal(v8Check.fast, true, `V8 %HasFastProperties(eng) must be true (got ${v8CheckOut})`);
assert.ok(v8Check.keys <= 268, `V8 keys after stepping must be <= 268 (got ${v8Check.keys})`);
console.log(`[PASS] V8 Fast Properties: keys=${v8Check.keys} <= 268, %HasFastProperties=${v8Check.fast}`);

// ---------------------------------------------------------------------------
// 2. Isolated Clean-Room Probe Kernel Benchmark & Correctness (8k..131k)
// ---------------------------------------------------------------------------
const KERNEL_SCALES = [8192, 65535, 100000, 131072];
const kernelBench = [];

for (const N of KERNEL_SCALES) {
  const rng = mulberry32(0xC0FFEE ^ N);
  const gridW = 64, gridH = 48, gridCells = gridW * gridH;
  const geoLen = SIM_GEO_W * SIM_GEO_H;
  const geoGrid = new Float32Array(geoLen).fill(0.12);
  const geoRidgeFactor = new Float32Array(geoLen);
  const geoRidgeNX = new Float32Array(geoLen);
  const geoRidgeNY = new Float32Array(geoLen);

  const ctx = {
    maxProbes: N,
    highWaterSlot: N,
    gridW,
    gridH,
    geoW: SIM_GEO_W,
    geoH: SIM_GEO_H,
    simXAspect: SIM_X_ASPECT,
    timeWeaveBase: 4.2,
    pBridgeDepth: -0.14,
    cosLatLut: SIM_COS_LAT,
    sinLut: SIM_SIN_LUT,
    alive: new Uint8Array(N).fill(1),
    faction: new Uint8Array(N),
    isReplete: new Uint8Array(N),
    repChannel: new Float32Array(N),
    isAerial: new Uint8Array(N),
    chainPrev: new Int32Array(N).fill(-1),
    probeGx: new Uint8Array(N),
    probeGy: new Uint8Array(N),
    probeCell: new Int32Array(N),
    gridHead: new Int32Array(gridCells),
    gridNext: new Int32Array(N),
    gridMask: new Uint32Array(gridCells),
    gridContested: new Uint8Array(gridCells),
    occCells: new Int32Array(gridCells),
    activeIds: new Int32Array(N),
    activeCount: N,
    deferredIds: new Int32Array(N),
    goalX: new Float32Array(N),
    goalY: new Float32Array(N),
    goalR: new Float32Array(N).fill(0.0055),
    goalF: new Uint8Array(N),
    boidX: new Float32Array(N),
    boidY: new Float32Array(N),
    baseSpeed: new Float32Array(N).fill(0.015),
    stuckTimer: new Float32Array(N),
    stuckCheckAge: new Float32Array(N),
    geoGrid,
    geoRidgeFactor,
    geoRidgeNX,
    geoRidgeNY,
    px: new Float32Array(N),
    py: new Float32Array(N),
    vx: new Float32Array(N),
    vy: new Float32Array(N),
    ang: new Float32Array(N)
  };

  for (let i = 0; i < N; i++) {
    ctx.px[i] = (rng() * 1.8) - 0.9;
    ctx.py[i] = (rng() * 1.5) - 0.75;
    ctx.goalX[i] = (rng() * 1.8) - 0.9;
    ctx.goalY[i] = (rng() * 1.5) - 0.75;
  }

  // Warmup
  for (let w = 0; w < 6; w++) {
    ctx.stuckCheckAge.fill(0);
    const b = binAndMarkContested(ctx);
    ctx.activeCount = b.activeCount;
    integrateOpenLandFast(ctx, 0.05, w);
  }

  // Verify linked-list integrity including indices > 65,535
  const binRes = binAndMarkContested(ctx);
  assert.equal(binRes.activeCount, N, `kernel activeCount must equal ${N}`);
  assert.equal(binRes.highWaterSlot, N, `kernel highWaterSlot must equal ${N}`);
  let traversed = 0;
  let seenHighIdx = false;
  for (let c = 0; c < gridCells; c++) {
    let cur = ctx.gridHead[c];
    while (cur !== -1) {
      if (cur >= 65535) seenHighIdx = true;
      traversed++;
      cur = ctx.gridNext[cur];
    }
  }
  assert.equal(traversed, N, `kernel linked-list traversal must visit all ${N} probes (got ${traversed})`);
  if (N > 65535) {
    assert.equal(seenHighIdx, true, `kernel must bin probe indices >= 65535 without -1 sentinel collision`);
  }

  // Timed measurement (24 ticks)
  const times = [];
  for (let t = 0; t < 24; t++) {
    ctx.stuckCheckAge.fill(0);
    const t0 = performance.now();
    const b = binAndMarkContested(ctx);
    ctx.activeCount = b.activeCount;
    integrateOpenLandFast(ctx, 0.05, t + 10);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const p50 = percentile(times, 0.50);
  const p99 = percentile(times, 0.99);
  kernelBench.push({ N, p50, p99, nsPerProbe: (p50 * 1e6) / N });
}

console.log('\n[PASS] Isolated Clean-Room Kernel (binAndMarkContested + integrateOpenLandFast):');
for (const row of kernelBench) {
  console.log(`  N=${String(row.N).padStart(7)} | p50=${row.p50.toFixed(3)} ms | p99=${row.p99.toFixed(3)} ms | ${(row.nsPerProbe).toFixed(1)} ns/probe`);
}

// ---------------------------------------------------------------------------
// 3. Full NMBEngine.step(0.05) Verification & Benchmark (8k, 65,535, 100k, 131,072)
// ---------------------------------------------------------------------------
const ENGINE_SCALES = [8192, 65535, 100000, 131072];
const engineBench = [];

for (const targetN of ENGINE_SCALES) {
  const eng = new NMBEngine(20261211 + targetN, GAME.presets.standard);
  eng.skipIntro();
  eng.phase = 'accumulation';
  eng.directivePrompt = false;
  eng.miraclePrompt = null;
  eng.collapsePrompt = null;
  const rng = mulberry32(0xBEEF ^ targetN);

  // Find dry land anchor points across the planet so spawned probes are genuinely distributed on passable terrain
  const anchors = [];
  for (let attempt = 0; attempt < 2000 && anchors.length < 256; attempt++) {
    const ax = (rng() * 1.8) - 0.9;
    const ay = (rng() * 1.5) - 0.75;
    const h = eng._geoGrid[eng._geoIndex(ax, ay)];
    if (h >= 0.02 && h <= 0.42) anchors.push([ax, ay]);
  }
  assert.ok(anchors.length >= 16, 'Must find passable land anchors');

  const cats = [CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER];
  const aliveRivals = eng.rivals.filter(r => r.alive);
  let spawned = 0;
  let guard = 0;
  while (eng.activeCount < targetN && guard < targetN + 5000) {
    guard++;
    const isRival = (guard % 5 === 0 && aliveRivals.length > 0);
    let x, y, fac;
    if (isRival) {
      const rv = aliveRivals[guard % aliveRivals.length];
      fac = rv.id;
      x = rv.x + (rng() - 0.5) * 0.08;
      y = rv.y + (rng() - 0.5) * 0.06;
    } else {
      const a = anchors[guard % anchors.length];
      fac = 0;
      x = a[0] + (rng() - 0.5) * 0.02;
      y = a[1] + (rng() - 0.5) * 0.02;
    }
    const slot = eng.spawnProbe(x, y, cats[guard & 3], 1, fac, OUT_NORMAL, -1);
    if (slot < 0) break;
    spawned++;
  }

  assert.equal(eng.activeCount, targetN, `NMBEngine must genuinely reach ${targetN} alive probes (got ${eng.activeCount})`);
  if (targetN >= 65535) {
    // Verify high indices (> 65534) are genuinely alive
    assert.equal(eng.alive[targetN - 1], 1, `Probe slot ${targetN - 1} must be genuinely alive`);
  }

  const massBefore = eng.remainingPlanetMass;
  const initMass = eng.initialPlanetMass;

  // Snapshot positions of a sample including indices > 65,535 before stepping
  const sampleIndices = [0, 1, 100, 1001, Math.floor(targetN / 2), Math.floor(targetN / 2) + 1, targetN - 2, targetN - 1];
  const prevX = sampleIndices.map(idx => eng.px[idx]);
  const prevY = sampleIndices.map(idx => eng.py[idx]);

  // Warmup 4 ticks (covers both D72 parities twice)
  for (let w = 0; w < 4; w++) {
    eng.step(0.05);
  }

  // Verify genuine movement across both even and odd indices (including > 65,535)
  let movedCount = 0;
  for (let k = 0; k < sampleIndices.length; k++) {
    const idx = sampleIndices[k];
    if (eng.alive[idx]) {
      const dist = Math.hypot(eng.px[idx] - prevX[k], eng.py[idx] - prevY[k]);
      if (dist > 1e-6) movedCount++;
    }
  }
  assert.ok(movedCount >= 2, `Probes must genuinely integrate positions at N=${targetN} (moved=${movedCount}/${sampleIndices.length})`);

  // Verify Int32Array spatial linked-list binning covers all active probes including > 65,535
  const gridCells = eng._gridW * eng._gridH;
  let binnedTotal = 0;
  let highSlotBinned = false;
  for (let c = 0; c < gridCells; c++) {
    let cur = eng._gridHead[c];
    while (cur !== -1) {
      assert.ok(cur >= 0 && cur < eng.maxProbes, `Invalid probe slot ${cur} in _gridHead/${c}`);
      if (cur >= 65535) highSlotBinned = true;
      binnedTotal++;
      cur = eng._gridNext[cur];
    }
  }
  assert.equal(binnedTotal, eng._internal.activeLen, `Binned probes (${binnedTotal}) must match _internal.activeLen (${eng._internal.activeLen})`);
  if (targetN > 65535) {
    assert.equal(highSlotBinned, true, `NMBEngine spatial grid must bin slots >= 65535 at N=${targetN}`);
  }

  // Timed measurement (16 ticks)
  const times = [];
  for (let t = 0; t < 16; t++) {
    const t0 = performance.now();
    eng.step(0.05);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const p50 = percentile(times, 0.50);
  const p99 = percentile(times, 0.99);

  // Verify zero NaN/Infinity across ALL alive probes and mass conservation
  for (let i = 0; i < eng._highWaterSlot; i++) {
    if (!eng.alive[i]) continue;
    assert.ok(Number.isFinite(eng.px[i]) && Number.isFinite(eng.py[i]), `Non-finite pos at slot ${i}`);
    assert.ok(Number.isFinite(eng.vx[i]) && Number.isFinite(eng.vy[i]), `Non-finite vel at slot ${i}`);
    assert.ok(Number.isFinite(eng.ang[i]), `Non-finite ang at slot ${i}`);
  }
  assert.ok(Number.isFinite(eng.remainingPlanetMass), 'remainingPlanetMass must be finite');
  assert.ok(eng.remainingPlanetMass >= 0 && eng.remainingPlanetMass <= initMass + 1e-6, `Mass conservation bounds violated: ${eng.remainingPlanetMass} vs ${initMass}`);
  assert.ok(eng.remainingPlanetMass <= massBefore + 1e-6, `Planet mass cannot increase spontaneously (${eng.remainingPlanetMass} > ${massBefore})`);

  engineBench.push({
    N: targetN,
    activeEnd: eng.activeCount,
    d72: targetN >= PK_HIGH_DENSITY_THRESHOLD,
    p50,
    p99,
    nsPerProbe: (p50 * 1e6) / Math.max(1, eng.activeCount)
  });
}

console.log('\n[PASS] Full NMBEngine.step(0.05) (64k Floor -> 100k+ / 131k Real Probes):');
for (const row of engineBench) {
  console.log(`  N=${String(row.N).padStart(7)} (end=${String(row.activeEnd).padStart(7)}, D72=${row.d72 ? 'ON ' : 'OFF'}) | p50=${row.p50.toFixed(3)} ms | p99=${row.p99.toFixed(3)} ms | ${row.nsPerProbe.toFixed(1)} ns/probe`);
}

console.log('\nM7 100K+ PROBES VERIFICATION PASS');
