// Benchmark, equivalence check, and 10-minute memory leak probe for sim.js and collide.js.
// Usage:
//   node --expose-gc previews/westerlund/sim-bench.mjs --save=/tmp/sim-before.json
//   node --expose-gc previews/westerlund/sim-bench.mjs --compare=/tmp/sim-before.json --save=/tmp/sim-after.json
//   node --expose-gc previews/westerlund/sim-bench.mjs --mem
import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
import { Sim, STEP } from './sim.js';
import { World, ball } from './collide.js';

function block(x0, x1, w, s) {
  const at = [];
  const id = new Map();
  for (let x = x0; x < x1; x += s) {
    for (let y = -w; y <= w; y += s) {
      for (let z = -w; z <= w; z += s) {
        id.set(`${x},${y},${z}`, at.length);
        at.push([x, y, z]);
      }
    }
  }
  const near = at.map(([x, y, z]) => {
    const l = [];
    for (const a of [-s, 0, s]) {
      for (const b of [-s, 0, s]) {
        for (const c of [-s, 0, s]) {
          const q = id.get(`${x + a},${y + b},${z + c}`);
          if (q != null && (a || b || c)) l.push(q);
        }
      }
    }
    return l;
  });
  return { cells: at, near, s };
}

function nearestCell(u, p) {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < u.cells.length; i++) {
    const c = u.cells[i];
    const d = Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

function makeShip(fleet = 'spc', hold = 'weak', k = 1) {
  const a = block(-60 * k, 60 * k, 10 * k, 5 * k);
  const b = block(65 * k, 130 * k, 10 * k, 5 * k);
  const c = block(-130 * k, -65 * k, 10 * k, 5 * k);
  return {
    fleet,
    station: false,
    len: 260 * k,
    tonnes: 12000 * k,
    units: [
      { ...a, name: 'Main hull', kind: 'root', parent: null, at: [0, 0, 0], r: 10 * k, mods: [{ kind: 'tank', name: 'Tank', cell: nearestCell(a, [20 * k, 0, 0]), r: 6 }], crew: true },
      { ...b, name: 'Cabin', kind: 'section', hold, parent: 0, at: [62 * k, 0, 0], r: 10 * k, mods: [{ kind: 'bridge', name: 'Bridge', cell: nearestCell(b, [110 * k, 0, 0]) }], crew: true },
      { ...c, name: 'Drive block', kind: 'section', hold, parent: 0, at: [-62 * k, 0, 0], r: 10 * k, mods: [{ kind: 'reactor', name: 'Reactor', cell: nearestCell(c, [-100 * k, 0, 0]), r: 8 }], crew: false },
    ],
  };
}

function runFight(seed) {
  const fleets = ['exu', 'spc', 'cng', 'gfd', 'uic'];
  const fleet = fleets[seed % fleets.length];
  const s = new Sim(makeShip(fleet, seed % 3 === 0 ? 'frame' : 'weak', 1), seed);
  if (seed % 5 === 0) {
    // Multi-body world collision scenario to exercise collide.js narrowphase + solver + pairs.
    const rock = ball(14, 6000, [40, 2, 12], [-8, -0.3, -2]);
    const w = new World([s, rock], { solo: false });
    s.hit([20, 0, 4], 'torpedo', [0, 0, -1]);
    for (let step = 0; step < 300; step++) {
      if (step === 60) s.hit([-55, 2, 0], 'missile', [1, 0, 0]);
      if (step === 120) s.hit([70, -2, 0], 'rail', [0, 1, 0]);
      s.step();
      w.step(STEP);
    }
  } else {
    s.hit([15, 0, 0], seed % 2 === 0 ? 'torpedo' : 'missile', [0, 0, -1]);
    for (let step = 0; step < 300; step++) {
      if (step === 50) s.hit([-60, 0, 5], 'missile', [0, 0, -1]);
      if (step === 100) s.hit([62, 0, 0], 'rail', [0, 0, -1]);
      s.step();
    }
  }
  const activeBodies = s.bodies.filter((b) => b.chunks.size > 0);
  const digest = createHash('sha256')
    .update(JSON.stringify({
      log: s.log,
      hits: s.hits,
      bangs: s.bangs,
      pods: s.pods.length,
      podsLost: s.podsLost,
      pos: activeBodies.map((b) => b.p.map((v) => Math.round(v * 1e6) / 1e6)),
    }))
    .digest('hex');
  return {
    seed,
    digest,
    log: s.log,
    fxCount: s.fx.length,
    bodies: s.bodies.length,
    activeBodies: activeBodies.length,
    chunks: s.chunks.length,
    hits: s.hits,
    bangs: s.bangs,
  };
}

function stats(arr) {
  const sorted = [...arr].sort((a, b) => a - b);
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
  return {
    medianMs: Math.round(q(0.5) * 1000) / 1000,
    p99Ms: Math.round(q(0.99) * 1000) / 1000,
    worstMs: Math.round(sorted[sorted.length - 1] * 1000) / 1000,
    totalMs: Math.round(arr.reduce((a, b) => a + b, 0) * 1000) / 1000,
  };
}

function runMemoryProbe() {
  const gc = typeof global.gc === 'function' ? global.gc : () => {};
  const runCase = (label, periodicHits, drainFx) => {
    const s = new Sim(makeShip('exu', 'weak', 1), 42);
    s.hit([15, 0, 0], 'torpedo', [0, 0, -1]);
    gc();
    const samples = [];
    const totalSteps = 18000; // 10 minutes at STEP = 1/30 s
    for (let step = 1; step <= totalSteps; step++) {
      if (periodicHits && step % 900 === 0) {
        s.hit([(step % 1800 === 0 ? -40 : 40), 2, 0], 'missile', [0, 0, -1]);
      }
      s.step();
      if (drainFx) s.fx.length = 0;
      if (step % 1800 === 0) {
        gc();
        const mem = process.memoryUsage();
        samples.push({
          minute: step / 1800,
          heapMB: Math.round((mem.heapUsed / 1048576) * 100) / 100,
          rssMB: Math.round((mem.rss / 1048576) * 100) / 100,
          fx: s.fx.length,
          bodies: s.bodies.length,
          activeBodies: s.bodies.filter((b) => b.chunks.size > 0).length,
          chunks: s.chunks.length,
          rigs: s.world?.rigs.length ?? 0,
          pairsUsed: s.world?.pairs?.used ?? 0,
          log: s.log.length,
        });
      }
    }
    return { label, samples };
  };
  return [
    runCase('quiet-10min', false, false),
    runCase('periodic-hits-10min', true, false),
    runCase('periodic-hits-drained-10min', true, true),
  ];
}

const args = process.argv.slice(2);
const saveArg = args.find((a) => a.startsWith('--save='))?.slice(7);
const cmpArg = args.find((a) => a.startsWith('--compare='))?.slice(10);
const doMem = args.includes('--mem');

// Warm-up (not timed).
for (let w = 1; w <= 5; w++) runFight(1000 + w);

const timings = [];
const results = [];
for (let seed = 1; seed <= 50; seed++) {
  const t0 = performance.now();
  const r = runFight(seed);
  timings.push(performance.now() - t0);
  results.push(r);
}

const timingStats = stats(timings);
const payload = {
  seeds: 50,
  timing: timingStats,
  results,
  ...(doMem ? { memory: runMemoryProbe() } : {}),
};

console.log(`sim-bench 50 fights: median=${timingStats.medianMs}ms p99=${timingStats.p99Ms}ms worst=${timingStats.worstMs}ms total=${timingStats.totalMs}ms`);
if (payload.memory) {
  for (const m of payload.memory) {
    const a = m.samples[0];
    const z = m.samples[m.samples.length - 1];
    console.log(`mem ${m.label}: min1=${JSON.stringify(a)} min10=${JSON.stringify(z)}`);
  }
}

if (saveArg) {
  writeFileSync(saveArg, JSON.stringify(payload, null, 2));
}

if (cmpArg) {
  const before = JSON.parse(readFileSync(cmpArg, 'utf8'));
  let diffs = 0;
  for (let i = 0; i < before.results.length; i++) {
    const a = before.results[i];
    const b = results[i];
    if (a.digest !== b.digest || JSON.stringify(a.log) !== JSON.stringify(b.log)) {
      console.error(`MISMATCH seed ${a.seed}: digest ${a.digest} vs ${b.digest}`);
      diffs++;
    }
  }
  if (diffs > 0) {
    console.error(`EQUIVALENCE FAIL: ${diffs}/50 seeds differed`);
    process.exit(1);
  }
  console.log('EQUIVALENCE PASS: 50/50 exact event logs and final body digests match');
}
