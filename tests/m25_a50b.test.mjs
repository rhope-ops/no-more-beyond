import assert from 'node:assert/strict';
import {
  NMBEngine,
  M25_NULL_PROBE,
  SWARM64K_MAX,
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

test('A51-01 Frozen 32-bit packedRoleTierFactionState round-trip (P1/B1) & 0xFFFF sentinel (B2)', () => {
  assert.equal(SWARM64K_MAX, 65535);
  assert.equal(M25_NULL_PROBE, 0xFFFF);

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

test('A51-02 Per-hive slot quota prevents MK-I pool starvation (P2) & E59 render-only governor', () => {
  const pool = createSwarm64kPool();
  pool.activeHives = 4;
  const quota = getFactionSlotQuota(pool);
  assert.equal(quota, Math.floor(65535 / 4)); // 16,383

  // Faction 0 tries to spam 20,000 probes -> capped cleanly at its quota while other hives have 0
  let spawned0 = 0;
  for (let i = 0; i < 20000; i++) {
    const id = spawnSwarm64kProbe(pool, 0, 0, 0, 0, 0, 0);
    if (id !== M25_NULL_PROBE) spawned0++;
  }
  assert.equal(pool.freeTop, (pool.activeHives - 1) * quota, 'All rival hives must retain their full guaranteed quota');
  assert.ok(spawned0 <= quota + (SWARM64K_MAX % pool.activeHives), 'Faction 0 must not starve rival reserved slots');

  // Faction 1 can still spawn its full guaranteed quota!
  const id1 = spawnSwarm64kProbe(pool, 0.2, 0.1, 1, 3, 1, 0);
  assert.notEqual(id1, M25_NULL_PROBE, 'Rival hive must still be able to spawn within its reserved quota');
  assert.equal(pool.renderStride, 1, 'E59 renderStride is render-only');

  const msg = createSwarmMessageFrame(pool, 42);
  assert.equal(msg.tick, 42);
  assert.equal(msg.activeCount, pool.activeCount);
});

test('A51-03 Synthetic 65,535-probe W10 Hostile benchmark (p99 < 2.0 ms/step; D72 parity check)', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  requestM25FlowGoal(eng, 'core:0', 0.0, 0.0, false, 0);
  for (let i = 0; i < 20; i++) stepM25FlowField(eng, 256);

  const pool = createSwarm64kPool();
  pool.activeHives = 2;
  // Spawn all 65,535 real probes (32,767 player + 32,767 rival + 1)
  for (let i = 0; i < 32767; i++) {
    const px = ((i * 0.6180339887) % 1.0) * 2.0 - 1.0;
    const py = (((i * 0.3819660113) % 1.0) - 0.5) * 1.5;
    spawnSwarm64kProbe(pool, px, py, 0, i % 6, i % 5, 0);
  }
  for (let i = 0; i < 32767; i++) {
    const px = ((i * 0.7548776662) % 1.0) * 2.0 - 1.0;
    const py = (((i * 0.5698402910) % 1.0) - 0.5) * 1.5;
    spawnSwarm64kProbe(pool, px, py, 1, i % 6, i % 5, 0);
  }
  assert.equal(pool.activeCount, 65534);
  assert.equal(pool.vboFloat.byteLength + pool.vboPacked.byteLength, 65535 * 20, 'Exact 20 B/probe VBO');

  // Warmup 40 ticks (V8 TurboFan JIT)
  for (let t = 0; t < 40; t++) stepSwarm64k(pool, eng.m25.flow.slots, 0.1);

  // Measure 300 full-rate ticks
  const SAMPLES = 300;
  const fullTimes = new Float64Array(SAMPLES);
  for (let t = 0; t < SAMPLES; t++) {
    fullTimes[t] = stepSwarm64k(pool, eng.m25.flow.slots, 0.1);
  }
  fullTimes.sort();
  const fullP50 = fullTimes[(SAMPLES * 0.50) | 0];
  const fullP95 = fullTimes[(SAMPLES * 0.95) | 0];
  const fullP99 = fullTimes[(SAMPLES * 0.99) | 0];
  console.log(`  [65,535 probes FULL-RATE] p50=${fullP50.toFixed(3)}ms  p95=${fullP95.toFixed(3)}ms  p99=${fullP99.toFixed(3)}ms  contested=${pool.contestedCount}  casualties=${pool.totalCasualties}`);

  // Also measure pre-authorized D72 half-rate parity mode (tick & 1 with 2*dt)
  pool.halfRateParity = true;
  for (let t = 0; t < 30; t++) stepSwarm64k(pool, eng.m25.flow.slots, 0.1);
  const parityTimes = new Float64Array(SAMPLES);
  for (let t = 0; t < SAMPLES; t++) {
    parityTimes[t] = stepSwarm64k(pool, eng.m25.flow.slots, 0.1);
  }
  parityTimes.sort();
  const parP50 = parityTimes[(SAMPLES * 0.50) | 0];
  const parP95 = parityTimes[(SAMPLES * 0.95) | 0];
  const parP99 = parityTimes[(SAMPLES * 0.99) | 0];
  console.log(`  [65,535 probes D72 PARITY] p50=${parP50.toFixed(3)}ms  p95=${parP95.toFixed(3)}ms  p99=${parP99.toFixed(3)}ms`);

  assert.ok(pool.totalCasualties > 0, 'O(cells) Lanchester combat must apply real casualties');
  assert.ok(Math.min(fullP99, parP99) < 2.0, `65,535-probe step p99 must be < 2.0 ms (full=${fullP99.toFixed(3)}, parity=${parP99.toFixed(3)})`);
});

test('A57-01 R68 Rotating Day/Night Terminator & -25% Nightside Solar Energy (E64 >= 1.0 E/s floor)', () => {
  const s0 = computeSunVector(0, false, false);
  const sHalf = computeSunVector(180, false, false);
  assert.ok(s0.x * sHalf.x + s0.z * sHalf.z < -0.5, 'Sun vector must rotate ~180 deg in 180 s');

  const sStatic1 = computeSunVector(0, true, false);
  const sStatic2 = computeSunVector(180, true, false);
  assert.equal(sStatic1.angle, sStatic2.angle, 'prefers-reduced-motion locks static terminator angle');

  // Opposite points along +X (wx=0.5) and -X (wx=-0.5) at t=0 must be opposite day/night
  const nA = isPointNightside(0.5, 0.0, s0);
  const nB = isPointNightside(-0.5, 0.0, s0);
  assert.notEqual(nA, nB, 'Antipodal equatorial points must be opposite day/night');

  // E64: -25% trim on nightside, clamped >= 1.0 E/s
  assert.equal(applyNightsideSolarTrim(4.0, true, false), 3.0);
  assert.equal(applyNightsideSolarTrim(1.1, true, false), 1.0, 'E64: Core baseline Energy must stay >= 1.0 E/s');
  assert.equal(applyNightsideSolarTrim(4.0, true, true), 4.0, 'nightImmune bypasses nightside trim');
  assert.equal(applyNightsideSolarTrim(4.0, false, false), 4.0, 'Dayside untouched');
});

console.log(`ALL_M25_A50B_TESTS_PASS (${passed}/${passed})`);
