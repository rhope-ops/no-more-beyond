import assert from 'node:assert/strict';
import {
  NMBEngine,
  M25_NULL_PROBE,
  SWARM64K_MAX, SWARM64K_NULL, SWARM64K_BLOCK_TARGET,
  packProbeWord, unpackProbeWord,
  createSwarm64kPool, getFactionSlotQuota, spawnSwarm64kProbe, killSwarm64kProbe,
  stepSwarm64k, createSwarmMessageFrame,
  computeSunVector, isPointNightside, applyNightsideSolarTrim,
  requestM25FlowGoal, stepM25FlowField
} from '../src/sim.js';

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  const ms = (performance.now() - t0).toFixed(1);
  console.log(`[PASS] ${name} (${ms}ms)`);
  passed++;
}

test('A51-01 Frozen 32-bit packedRoleTierFactionState round-trip (P1/B1) & 0xFFFF/0xFFFFFFFF sentinels (B2)', () => {
  assert.ok(SWARM64K_MAX >= 65535);
  assert.equal(SWARM64K_MAX, 262144);
  assert.equal(M25_NULL_PROBE, 0xFFFF);
  assert.equal(SWARM64K_NULL, 0xFFFFFFFF);
  assert.equal(SWARM64K_BLOCK_TARGET, 32768);

  const p64 = createSwarm64kPool(65535);
  assert.equal(p64.nullSentinel, 0xFFFF);
  const p262 = createSwarm64kPool(262144);
  assert.equal(p262.nullSentinel, 0xFFFFFFFF);

  const w = packProbeWord(5, 4, 15, 9, 3, 6, 14, 1, 1, 1, 1, 1, 13);
  const u = unpackProbeWord(w);
  assert.equal(u.role, 5);
  assert.equal(u.tier, 4);
  assert.equal(u.faction, 15);
  assert.equal(u.state, 9);
  assert.equal(u.ecotype, 3);
  assert.equal(u.cargo, 6);
  assert.equal(u.repMorph, 14);
  assert.equal(u.airborne, 1);
  assert.equal(u.marine, 1);
  assert.equal(u.plasmid, 1);
  assert.equal(u.phage, 1);
  assert.equal(u.isChain, 1);
  assert.equal(u.heading16, 13);
});

test('A51-02 Per-hive slot quota prevents MK-I pool starvation (P2) & dense swap-remove compaction', () => {
  const pool = createSwarm64kPool(65535);
  pool.activeHives = 4;
  const quota = getFactionSlotQuota(pool);
  assert.equal(quota, Math.floor(65535 / 4)); // 16,383

  // Faction 0 tries to spam 20,000 probes -> capped cleanly at its quota while other hives have 0
  let spawned0 = 0;
  for (let i = 0; i < 20000; i++) {
    const id = spawnSwarm64kProbe(pool, 0, 0, 0, 0, 0, 0);
    if (id !== pool.nullSentinel) spawned0++;
  }
  assert.equal(pool.freeTop, (pool.activeHives - 1) * quota, 'All rival hives must retain their full guaranteed quota');
  assert.ok(spawned0 <= quota + (pool.maxProbes % pool.activeHives), 'Faction 0 must not starve rival reserved slots');

  // Faction 1 can still spawn its full guaranteed quota!
  const id1 = spawnSwarm64kProbe(pool, 0.2, 0.1, 1, 3, 1, 0);
  assert.notEqual(id1, pool.nullSentinel, 'Rival hive must still be able to spawn within its reserved quota');
  assert.equal(pool.highWater, pool.activeCount, 'Dense compaction keeps highWater === activeCount');
  assert.equal(pool.renderStride, 1, 'E59 renderStride is render-only');

  // Verify swap-remove callback fires ONLY for CHAIN probes
  let swapCalls = 0;
  const lastIdx = pool.activeCount - 1;
  pool.vboPacked[lastIdx] = (pool.vboPacked[lastIdx] | 0x08000000) >>> 0;
  killSwarm64kProbe(pool, 0, (from, to) => {
    assert.equal(from, lastIdx);
    assert.equal(to, 0);
    swapCalls++;
  });
  assert.equal(swapCalls, 1, 'onSwap must fire when swapped probe has CHAIN bit 27 set');
  assert.equal(pool.highWater, pool.activeCount);

  const msg = createSwarmMessageFrame(pool, 42);
  assert.equal(msg.tick, 42);
  assert.equal(msg.activeCount, pool.activeCount);
});

function runSwarmBenchmark(label, count, eng) {
  const pool = createSwarm64kPool(count);
  pool.activeHives = 2;
  const half = (count / 2) | 0;
  for (let i = 0; i < half; i++) {
    const px = ((i * 0.6180339887) % 1.0) * 2.0 - 1.0;
    const py = (((i * 0.3819660113) % 1.0) - 0.5) * 1.5;
    spawnSwarm64kProbe(pool, px, py, 0, i % 6, i % 5, 0);
  }
  for (let i = 0; i < half; i++) {
    const px = ((i * 0.7548776662) % 1.0) * 2.0 - 1.0;
    const py = (((i * 0.5698402910) % 1.0) - 0.5) * 1.5;
    spawnSwarm64kProbe(pool, px, py, 1, i % 6, i % 5, 0);
  }
  assert.equal(pool.activeCount, half * 2);
  assert.equal(pool.vboFloat.byteLength + pool.vboPacked.byteLength, count * 20, 'Exact 20 B/probe VBO');

  // Warmup 120 ticks so V8 TurboFan finishes background compilation before sampling
  let initialK = 1;
  for (let t = 0; t < 120; t++) {
    stepSwarm64k(pool, eng.m25.flow.slots, 0.1);
    if (t === 0) initialK = pool.kBlocks;
  }

  const SAMPLES = 300;
  const times = new Float64Array(SAMPLES);
  for (let t = 0; t < SAMPLES; t++) {
    times[t] = stepSwarm64k(pool, eng.m25.flow.slots, 0.1);
    assert.ok(pool.dirtySliceCount <= SWARM64K_BLOCK_TARGET + 1, `dirtySliceCount ${pool.dirtySliceCount} must stay <= block target`);
  }
  times.sort();
  const p50 = times[(SAMPLES * 0.50) | 0];
  const p95 = times[(SAMPLES * 0.95) | 0];
  const p99 = times[(SAMPLES * 0.99) | 0];
  console.log(`  [${label} D72-K K=${initialK}->${pool.kBlocks}] p50=${p50.toFixed(3)}ms  p95=${p95.toFixed(3)}ms  p99=${p99.toFixed(3)}ms  slice=${pool.dirtySliceCount}  contested=${pool.contestedCount}  casualties=${pool.totalCasualties}`);
  assert.ok(pool.totalCasualties > 0, 'O(dirtyCells) Lanchester combat must apply real casualties');
  assert.ok(p50 < 1.6, `${label} p50=${p50.toFixed(3)}ms must be < 1.6 ms`);
  assert.ok(p99 < 2.0, `${label} p99=${p99.toFixed(3)}ms must be < 2.0 ms`);
  return { pool, initialK };
}

test('A51-03 Synthetic 65,535, 262,144 AND 524,288-probe W10 Hostile benchmarks (p50 < 1.6ms, p99 < 2.0ms) & bit-exact determinism', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  requestM25FlowGoal(eng, 'core:0', 0.0, 0.0, false, 0);
  for (let i = 0; i < 20; i++) stepM25FlowField(eng, 256);

  const res64 = runSwarmBenchmark('65,535 probes', 65535, eng);
  assert.equal(res64.initialK, 4, '65,535 probes must start at K=4 contiguous blocks (<= 16,384/tick)');
  const res262 = runSwarmBenchmark('262,144 probes', 262144, eng);
  // R62-HW Max tier: 524,288 live probes engage adaptive K = 16 (<= 32,768 integrated per tick)
  const res512 = runSwarmBenchmark('524,288 probes', 524288, eng);
  assert.equal(res512.pool.maxProbes, 524288, 'Max tier pool allocates the full 524,288 slots');
  assert.equal(res512.initialK, 16, 'K = 16 while more than 262,144 probes are live');
  assert.ok(Math.ceil(524288 / res512.initialK) <= 32768, '<= 32,768 probes integrated per tick at K = 16');
  assert.ok(res512.pool.dirtySliceCount <= 32768, 'dirty slice stays <= 32,768 probes');
  assert.equal(res262.initialK, 8, '262,144 probes must start at K=8 contiguous blocks (<= 32,768/tick)');

  // Bit-exact deterministic replay check at 262,144 scale
  const detA = createSwarm64kPool(262144);
  const detB = createSwarm64kPool(262144);
  detA.activeHives = 2;
  detB.activeHives = 2;
  for (let i = 0; i < 4000; i++) {
    const px = ((i * 0.6180339887) % 1.0) * 2.0 - 1.0;
    const py = (((i * 0.3819660113) % 1.0) - 0.5) * 1.5;
    spawnSwarm64kProbe(detA, px, py, i & 1, i % 6, i % 5, 0);
    spawnSwarm64kProbe(detB, px, py, i & 1, i % 6, i % 5, 0);
  }
  for (let t = 0; t < 24; t++) {
    stepSwarm64k(detA, eng.m25.flow.slots, 0.1);
    stepSwarm64k(detB, eng.m25.flow.slots, 0.1);
  }
  assert.equal(detA.activeCount, detB.activeCount, 'Bit-exact deterministic activeCount');
  assert.equal(detA.totalCasualties, detB.totalCasualties, 'Bit-exact deterministic casualties');
  for (let i = 0; i < detA.activeCount; i++) {
    assert.equal(detA.vboPacked[i], detB.vboPacked[i], `Packed word mismatch at ${i}`);
    assert.equal(detA.vboFloat[i << 2], detB.vboFloat[i << 2], `px mismatch at ${i}`);
    assert.equal(detA.vboFloat[(i << 2) + 1], detB.vboFloat[(i << 2) + 1], `py mismatch at ${i}`);
  }
});

test('A57-01 R68 Rotating Day/Night Terminator & -25% Nightside Solar Energy (E64 >= 1.0 E/s floor)', () => {
  const s0 = computeSunVector(0, false, false);
  const sHalf = computeSunVector(180, false, false);
  assert.ok(s0.x * sHalf.x + s0.z * sHalf.z < -0.5, 'Sun vector must rotate ~180 deg in 180 s');

  const sStatic1 = computeSunVector(0, true, false);
  const sStatic2 = computeSunVector(180, true, false);
  assert.equal(sStatic1.angle, sStatic2.angle, 'prefers-reduced-motion locks static terminator angle');

  const nA = isPointNightside(0.5, 0.0, s0);
  const nB = isPointNightside(-0.5, 0.0, s0);
  assert.notEqual(nA, nB, 'Antipodal equatorial points must be opposite day/night');

  assert.equal(applyNightsideSolarTrim(4.0, true, false), 3.0);
  assert.equal(applyNightsideSolarTrim(1.1, true, false), 1.0, 'E64: Core baseline Energy must stay >= 1.0 E/s');
  assert.equal(applyNightsideSolarTrim(4.0, true, true), 4.0, 'nightImmune bypasses nightside trim');
  assert.equal(applyNightsideSolarTrim(4.0, false, false), 4.0, 'Dayside untouched');
});

console.log(`ALL_M25_A50B_TESTS_PASS (${passed}/${passed})`);
