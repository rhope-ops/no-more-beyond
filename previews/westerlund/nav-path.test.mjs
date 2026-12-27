// Tests for pure 3D flight path planner (nav-path.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { planPath, samplePath } from './nav-path.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mag = (a) => Math.hypot(a[0], a[1], a[2]);
const angBetween = (a, b) => {
  const la = mag(a) || 1;
  const lb = mag(b) || 1;
  const d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb);
  return Math.acos(Math.max(-1, Math.min(1, d)));
};
const allFinite = (s) => [...s.p, ...s.v, ...s.n, ...s.up, ...s.a, ...s.thrust, ...s.w, s.throttle].every(Number.isFinite);

function verifyInvariants(path, input, label, samples = 80) {
  assert.ok(path.ok, `${label}: expected ok=true, got ${path.reason}`);
  assert.ok(Number.isFinite(path.duration) && path.duration >= 0, `${label}: bad duration`);

  const s0 = path.at(input.t0 || 0);
  const sEnd = path.at((input.t0 || 0) + path.duration);
  assert.ok(allFinite(s0) && allFinite(sEnd), `${label}: non-finite endpoints`);
  assert.ok(dist(s0.p, input.p) < 1e-6, `${label}: start pos jump`);
  assert.ok(dist(s0.v, input.v || [0, 0, 0]) < 1e-6, `${label}: start vel jump`);
  assert.ok(angBetween(s0.n, input.n || [1, 0, 0]) < 1e-6, `${label}: start heading jump`);
  assert.ok(dist(sEnd.p, input.to) < 1e-5, `${label}: end pos error ${dist(sEnd.p, input.to)}`);
  assert.ok(Math.abs(mag(sEnd.v) - (input.endSpeed || 0)) < 1e-5, `${label}: end speed error ${mag(sEnd.v)} vs ${input.endSpeed || 0}`);

  const radius = input.radius || 0;
  const bodies = input.bodies || [];
  let prev = s0;
  let prevT = input.t0 || 0;

  for (let i = 1; i <= samples; i++) {
    const tRel = (path.duration * i) / samples;
    const t = (input.t0 || 0) + tRel;
    const cur = path.at(t);
    assert.ok(allFinite(cur), `${label}: non-finite at t=${tRel}`);
    assert.ok(mag(cur.a) <= input.maxAccel * (1 + 1e-4) + 1e-7, `${label}: accel ${mag(cur.a)} > ${input.maxAccel}`);
    assert.ok(mag(cur.w) <= input.maxTurn * (1 + 1e-4) + 1e-7, `${label}: turn rate ${mag(cur.w)} > ${input.maxTurn}`);
    if (input.maxSpeed != null) {
      assert.ok(mag(cur.v) <= input.maxSpeed * (1 + 1e-3) + 1e-6, `${label}: speed ${mag(cur.v)} > ${input.maxSpeed}`);
    }
    const dt = t - prevT;
    if (dt > 1e-4 && i < samples) {
      const fdTurn = angBetween(prev.n, cur.n) / dt;
      assert.ok(fdTurn <= input.maxTurn * (1 + 1e-3) + 1e-4, `${label}: fd turn ${fdTurn} > ${input.maxTurn}`);
    }
    if (mag(cur.a) > 1e-6) {
      assert.ok(Math.abs(mag(cur.thrust) - 1) < 1e-5, `${label}: thrust not unit`);
      assert.ok(angBetween(cur.thrust, cur.a) < 1e-5, `${label}: thrust != unit(a)`);
    }
    for (let bi = 0; bi < bodies.length; bi++) {
      const b = bodies[bi];
      const bx = b.p[0] + (b.v ? b.v[0] * tRel : 0);
      const by = b.p[1] + (b.v ? b.v[1] * tRel : 0);
      const bz = b.p[2] + (b.v ? b.v[2] * tRel : 0);
      const d = Math.hypot(cur.p[0] - bx, cur.p[1] - by, cur.p[2] - bz);
      const minAllowed = b.r + radius - 1e-4;
      assert.ok(d >= minAllowed, `${label}: body ${b.id ?? bi} penetrated at t=${tRel.toFixed(2)}: ${d.toFixed(3)} < ${minAllowed.toFixed(3)}`);
    }
    prev = cur;
    prevT = t;
  }
}

test('nav-path: 1,000 seeded worlds satisfy limits, clearance, and arrival', () => {
  let okCount = 0;
  let unreachableCount = 0;

  for (let seed = 1; seed <= 1000; seed++) {
    const r = mulberry32(seed * 7919 + 17);
    const bodyCount = seed % 10 === 0 ? 200 : Math.floor(r() * 80);
    const p = [(r() - 0.5) * 400 - 250, (r() - 0.5) * 200, (r() - 0.5) * 200];
    const to = [(r() - 0.5) * 400 + 250, (r() - 0.5) * 200, (r() - 0.5) * 200];
    const v = [(r() - 0.5) * 30, (r() - 0.5) * 30, (r() - 0.5) * 30];
    const n = [r() - 0.5, r() - 0.5, r() - 0.5];
    if (mag(n) < 1e-3) n[0] = 1;
    const maxAccel = 1.5 + r() * 8;
    const maxTurn = 0.25 + r() * 1.5;
    const endSpeed = r() < 0.5 ? 0 : 1 + r() * 18;
    const radius = 1 + r() * 2;
    const bodies = [];
    for (let i = 0; i < bodyCount; i++) {
      const br = 4 + r() * 22;
      const bp = [(r() - 0.5) * 900, (r() - 0.5) * 500, (r() - 0.5) * 500];
      if (dist(bp, p) < br + radius + 6 || dist(bp, to) < br + radius + 6) continue;
      const moving = r() < 0.15;
      bodies.push({
        id: `b${i}`,
        p: bp,
        r: br,
        ...(moving ? { v: [(r() - 0.5) * 8, (r() - 0.5) * 8, (r() - 0.5) * 8] } : {}),
      });
    }
    const input = { p, v, n, maxAccel, maxTurn, radius, to, endSpeed, bodies, seed };
    const path = planPath(input);
    if (path.ok) {
      okCount++;
      verifyInvariants(path, input, `seed ${seed}`, 40);
    } else {
      unreachableCount++;
      assert.ok(typeof path.reason === 'string' && path.reason.length > 0, `seed ${seed}: missing reason`);
    }
  }
  assert.ok(okCount >= 950, `Expected >= 950 reachable worlds out of 1000, got ${okCount} (${unreachableCount} unreachable)`);
});

test('nav-path: determinism for identical seed and inputs', () => {
  const input = {
    p: [-200, 10, -20],
    v: [12, -3, 2],
    n: [0.8, 0.2, 0.1],
    maxAccel: 4,
    maxTurn: 0.7,
    to: [220, -40, 60],
    endSpeed: 5,
    radius: 2,
    bodies: [
      { id: 'rock-a', p: [0, 0, 0], r: 30 },
      { id: 'rock-b', p: [60, 20, -15], r: 22, v: [0, -2, 1] },
    ],
    seed: 42,
  };
  const a = planPath(input);
  const b = planPath(input);
  assert.ok(a.ok && b.ok);
  assert.equal(a.duration, b.duration);
  for (let i = 0; i <= 20; i++) {
    const t = (a.duration * i) / 20;
    assert.deepEqual(samplePath(a, t), samplePath(b, t));
  }
});

test('nav-path: avoids crossing and head-on moving objects', () => {
  const input = {
    p: [-300, 0, 0],
    v: [10, 0, 0],
    n: [1, 0, 0],
    maxAccel: 4,
    maxTurn: 0.9,
    radius: 2,
    to: [300, 0, 0],
    endSpeed: 0,
    bodies: [
      { id: 'cross1', p: [0, -120, 0], r: 25, v: [0, 6, 0] },
      { id: 'cross2', p: [80, 140, 0], r: 20, v: [0, -6.5, 0] },
      { id: 'headon', p: [220, 0, 0], r: 18, v: [-12, 0, 0] },
      { id: 'drift', p: [-60, 15, -90], r: 16, v: [2, -1, 5] },
    ],
    seed: 7,
  };
  const path = planPath(input);
  verifyInvariants(path, input, 'moving', 160);
});

test('nav-path: escapes start inside a crowded field', () => {
  const bodies = [];
  // Tight ring of 24 asteroids around start with safe gap above radius, plus 30 more along corridor.
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    bodies.push({ id: `ring-${i}`, p: [Math.cos(ang) * 28, Math.sin(ang) * 28, (i % 2 ? 1 : -1) * 14], r: 10 });
  }
  const r = mulberry32(99);
  for (let i = 0; i < 34; i++) {
    const p = [50 + r() * 240, (r() - 0.5) * 140, (r() - 0.5) * 140];
    if (dist(p, [360, 0, 0]) < 26) continue;
    bodies.push({ id: `field-${i}`, p, r: 8 + r() * 12 });
  }
  const input = {
    p: [0, 0, 0],
    v: [2, 0, 0],
    n: [1, 0, 0],
    maxAccel: 5,
    maxTurn: 1.0,
    radius: 2,
    margin: 5,
    to: [360, 0, 0],
    endSpeed: 0,
    bodies,
    seed: 13,
  };
  const path = planPath(input);
  verifyInvariants(path, input, 'crowded-start', 150);
});

test('nav-path: unreachable destinations fail cleanly with a reason', () => {
  const base = { p: [-200, 0, 0], v: [0, 0, 0], n: [1, 0, 0], maxAccel: 4, maxTurn: 1, radius: 2, to: [200, 0, 0] };

  // Destination inside body
  const r1 = planPath({ ...base, bodies: [{ id: 'planet', p: [205, 0, 0], r: 30 }] });
  assert.equal(r1.ok, false);
  assert.match(r1.reason, /planet|inside/i);

  // Start inside body
  const r2 = planPath({ ...base, bodies: [{ id: 'moon', p: [-200, 0, 0], r: 15 }] });
  assert.equal(r2.ok, false);
  assert.match(r2.reason, /moon|inside/i);

  // Destination enclosed by overlapping static shell
  const shell = [];
  const dirs = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1],
    [1, 1, -1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1],
  ];
  dirs.forEach((d, i) => {
    const l = mag(d);
    shell.push({ id: `wall-${i}`, p: [200 + (d[0] / l) * 32, (d[1] / l) * 32, (d[2] / l) * 32], r: 24 });
  });
  const r3 = planPath({ ...base, bodies: shell });
  assert.equal(r3.ok, false);
  assert.match(r3.reason, /unreachable|enclosed|blocked/i);
});

test('nav-path: seamless replan when new obstacle appears mid-flight', () => {
  const input = {
    p: [-300, 0, 0],
    v: [0, 0, 0],
    n: [1, 0, 0],
    maxAccel: 5,
    maxTurn: 0.8,
    radius: 2,
    to: [300, 0, 0],
    endSpeed: 0,
    bodies: [],
    seed: 5,
  };
  const p1 = planPath(input);
  assert.ok(p1.ok);
  const tNow = p1.duration * 0.35;
  const cur = p1.at(tNow);
  // Physically unavoidable pop-in (braking distance ~93m, lateral shift < 25m vs 32m radius) fails cleanly with a reason.
  const impossible = p1.replan(tNow, [{ id: 'too-close', p: [cur.p[0] + 95, cur.p[1], cur.p[2]], r: 30 }]);
  assert.equal(impossible.ok, false);
  assert.match(impossible.reason, /too-close|cannot clear|unreachable/i);

  // Spawn an avoidable large obstacle directly ahead on the ship's line of travel.
  const ahead = [cur.p[0] + 160, cur.p[1], cur.p[2]];
  const newBodies = [{ id: 'surprise', p: ahead, r: 25 }];
  const p2 = p1.replan(tNow, newBodies);
  assert.ok(p2.ok, p2.reason);
  const nxt = p2.at(tNow);

  assert.ok(dist(cur.p, nxt.p) < 1e-9, `position jumped: ${dist(cur.p, nxt.p)}`);
  assert.ok(dist(cur.v, nxt.v) < 1e-9, `velocity jumped: ${dist(cur.v, nxt.v)}`);
  assert.ok(angBetween(cur.n, nxt.n) < 1e-9, `heading jumped: ${angBetween(cur.n, nxt.n)}`);
  verifyInvariants(p2, { ...input, p: cur.p, v: cur.v, n: cur.n, up: cur.up, t0: tNow, bodies: newBodies }, 'replan', 120);
});

test('nav-path: performance with 200 bodies and point sampling', () => {
  const planTimes = [];
  let samplePathObj = null;

  for (let s = 1; s <= 100; s++) {
    const r = mulberry32(s * 1301 + 3);
    const bodies = [];
    for (let i = 0; i < 200; i++) {
      const bp = [(r() - 0.5) * 1400, (r() - 0.5) * 600, (r() - 0.5) * 600];
      const br = 6 + r() * 22;
      if (dist(bp, [-500, 0, 0]) < br + 12 || dist(bp, [500, 0, 0]) < br + 12) continue;
      bodies.push({ id: `b${i}`, p: bp, r: br, ...(i % 8 === 0 ? { v: [(r() - 0.5) * 4, (r() - 0.5) * 4, (r() - 0.5) * 4] } : {}) });
    }
    const input = { p: [-500, 0, 0], v: [12, 2, -1], n: [1, 0, 0], maxAccel: 4, maxTurn: 0.8, radius: 2, to: [500, 0, 0], bodies, seed: s };
    const t0 = performance.now();
    const res = planPath(input);
    const dt = performance.now() - t0;
    if (res.ok) {
      planTimes.push(dt);
      samplePathObj = res;
    }
  }

  planTimes.sort((a, b) => a - b);
  const pMed = planTimes[Math.floor(planTimes.length * 0.5)];
  const p99 = planTimes[Math.min(planTimes.length - 1, Math.floor(planTimes.length * 0.99))];
  const pMax = planTimes[planTimes.length - 1];

  const qTimes = [];
  assert.ok(samplePathObj);
  for (let i = 0; i < 1000; i++) {
    const t = (samplePathObj.duration * i) / 999;
    const t0 = performance.now();
    samplePathObj.at(t);
    qTimes.push(performance.now() - t0);
  }
  qTimes.sort((a, b) => a - b);
  const qMed = qTimes[Math.floor(qTimes.length * 0.5)];
  const q99 = qTimes[Math.min(qTimes.length - 1, Math.floor(qTimes.length * 0.99))];
  const qMax = qTimes[qTimes.length - 1];

  console.log(`# nav-path 200 bodies plan ms: median=${pMed.toFixed(4)} p99=${p99.toFixed(4)} worst=${pMax.toFixed(4)} (n=${planTimes.length})`);
  console.log(`# nav-path at(t) query ms: median=${qMed.toFixed(5)} p99=${q99.toFixed(5)} worst=${qMax.toFixed(5)} (n=1000)`);
  assert.ok(pMed < 2, `Median planning time ${pMed.toFixed(3)} ms >= 2 ms`);
  assert.ok(qMed < 0.02, `Median query time ${qMed.toFixed(5)} ms >= 0.02 ms`);
});
