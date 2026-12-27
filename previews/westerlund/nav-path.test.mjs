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

// Independent swept-segment distance between moving ship sub-chord and moving sphere.
function segSphereDist(p0, p1, t0, t1, b, radius) {
  const dt = t1 - t0;
  const bvx = b.v ? b.v[0] : 0;
  const bvy = b.v ? b.v[1] : 0;
  const bvz = b.v ? b.v[2] : 0;
  const rx = p0[0] - (b.p[0] + bvx * t0);
  const ry = p0[1] - (b.p[1] + bvy * t0);
  const rz = p0[2] - (b.p[2] + bvz * t0);
  const wx = (p1[0] - p0[0]) - bvx * dt;
  const wy = (p1[1] - p0[1]) - bvy * dt;
  const wz = (p1[2] - p0[2]) - bvz * dt;
  const ww = wx * wx + wy * wy + wz * wz;
  let u = ww > 1e-12 ? -(rx * wx + ry * wy + rz * wz) / ww : 0;
  u = Math.max(0, Math.min(1, u));
  return Math.hypot(rx + wx * u, ry + wy * u, rz + wz * u) - (b.r + radius);
}

function verifyInvariants(path, input, label, samples = 100) {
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
  if (path.segments.length > 0) {
    assert.ok(dist(path.segments[path.segments.length - 1].p1, input.to) < 1e-5, `${label}: final segment p1 missed goal`);
  }
  if (path.duration > 1e-3) {
    const preEnd = path.at((input.t0 || 0) + path.duration - 1e-4);
    const maxStep = Math.max(mag(sEnd.v), input.maxSpeed || 0, 1) * 1e-4 + input.maxAccel * 1e-7 + 1e-3;
    assert.ok(dist(preEnd.p, sEnd.p) <= maxStep, `${label}: endpoint jump preEnd->end=${dist(preEnd.p, sEnd.p)} > ${maxStep}`);
  }
  // Check C2 acceleration continuity across every interior segment knot.
  for (let i = 0; i < path.segments.length - 1; i++) {
    const tKnot = path.segments[i].t1;
    const aL = path.at(tKnot - 1e-4).a;
    const aR = path.at(tKnot + 1e-4).a;
    assert.ok(dist(aL, aR) < 0.15, `${label}: accel jumped at knot ${i}: ${dist(aL, aR).toFixed(4)}`);
  }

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
      assert.ok(mag(cur.v) <= input.maxSpeed * (1 + 1e-4) + 1e-6, `${label}: speed ${mag(cur.v)} > ${input.maxSpeed}`);
    }
    const dt = t - prevT;
    if (dt > 1e-4) {
      const fdTurn = angBetween(prev.n, cur.n) / dt;
      assert.ok(fdTurn <= input.maxTurn * (1 + 1e-3) + 1e-4, `${label}: fd turn ${fdTurn} > ${input.maxTurn}`);
    }
    if (mag(cur.a) > 1e-6) {
      assert.ok(Math.abs(mag(cur.thrust) - 1) < 1e-5, `${label}: thrust not unit`);
      assert.ok(angBetween(cur.thrust, cur.a) < 1e-5, `${label}: thrust != unit(a)`);
    }
    const sub = Math.max(1, Math.min(20, Math.ceil(dt * Math.sqrt(input.maxAccel / 2))));
    const tStart = prevT - (input.t0 || 0);
    let sp = prev.p;
    let st = tStart;
    for (let s = 1; s <= sub; s++) {
      const nt = tStart + (tRel - tStart) * (s / sub);
      const np = s === sub ? cur.p : path.at((input.t0 || 0) + nt).p;
      for (let bi = 0; bi < bodies.length; bi++) {
        const b = bodies[bi];
        const gap = segSphereDist(sp, np, st, nt, b, radius);
        assert.ok(gap >= -1e-3, `${label}: body ${b.id ?? bi} penetrated between ${st.toFixed(2)} and ${nt.toFixed(2)}: gap=${gap.toFixed(4)}`);
      }
      sp = np;
      st = nt;
    }
    prev = cur;
    prevT = t;
  }
}

test('nav-path: 1,000 seeded worlds satisfy limits, swept clearance, C2 continuity, and arrival', () => {
  let okCount = 0;
  const rejected = [];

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
    const useMaxSpeed = r() < 0.5;
    const maxSpeed = useMaxSpeed ? Math.max(mag(v), endSpeed) * (1.1 + r() * 0.8) + 2 : null;
    const useEndDir = r() < 0.4;
    const rawEnd = [r() - 0.5, r() - 0.5, r() - 0.5];
    if (mag(rawEnd) < 1e-3) rawEnd[0] = 1;
    const endDir = useEndDir ? rawEnd : null;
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
    const input = { p, v, n, maxAccel, maxTurn, radius, to, endSpeed, ...(maxSpeed != null ? { maxSpeed } : {}), ...(endDir ? { endDir } : {}), bodies, seed };
    const path = planPath(input);
    if (path.ok) {
      okCount++;
      verifyInvariants(path, input, `seed ${seed}`, 48);
    } else {
      rejected.push({ seed, reason: path.reason });
      assert.match(path.reason, /unreachable|occupied|cannot clear|inside|exceeds|no route found/i);
    }
  }
  if (rejected.length) console.log(`# nav-path 1000-seed rejected: ${rejected.length} (first: seed ${rejected[0].seed}: ${rejected[0].reason})`);
  assert.ok(okCount >= 950, `Expected >= 950 reachable worlds out of 1000, got ${okCount}`);
});

test('nav-path: C2 continuous acceleration at interior knots and maxTurn shapes duration', () => {
  const base = {
    p: [-250, 0, 0],
    v: [0, 0, 0],
    n: [-1, 0, 0],
    maxAccel: 5,
    radius: 2,
    to: [250, 0, 0],
    endSpeed: 0,
    endDir: [0, 1, 0],
    bodies: [{ id: 'mid', p: [0, 0, 0], r: 30 }],
    seed: 12,
  };
  const slowTurn = planPath({ ...base, maxTurn: 0.15 });
  const fastTurn = planPath({ ...base, maxTurn: 2.0 });
  assert.ok(slowTurn.ok && fastTurn.ok);
  assert.ok(slowTurn.reachedEndDir && fastTurn.reachedEndDir);
  assert.ok(angBetween(slowTurn.at(slowTurn.duration).n, [0, 1, 0]) < 1e-3);
  assert.ok(slowTurn.duration > fastTurn.duration, `expected slowTurn (${slowTurn.duration}) > fastTurn (${fastTurn.duration})`);

  // Verify C2 acceleration continuity across every interior segment boundary.
  for (let i = 0; i < fastTurn.segments.length - 1; i++) {
    const tKnot = fastTurn.segments[i].t1;
    const aL = fastTurn.at(tKnot - 1e-4).a;
    const aR = fastTurn.at(tKnot + 1e-4).a;
    assert.ok(dist(aL, aR) < 0.08, `accel jumped at knot ${i}: ${dist(aL, aR).toFixed(4)}`);
  }
});

test('nav-path: maxSpeed strictly honored and overspeed rejected cleanly', () => {
  const ok = planPath({
    p: [-300, 0, 0], v: [5, 0, 0], n: [1, 0, 0],
    maxAccel: 4, maxTurn: 0.8, maxSpeed: 20, to: [300, 0, 0], endSpeed: 20,
    bodies: [{ id: 'rock', p: [0, 5, 0], r: 22 }], seed: 3,
  });
  verifyInvariants(ok, { p: [-300, 0, 0], v: [5, 0, 0], n: [1, 0, 0], maxAccel: 4, maxTurn: 0.8, maxSpeed: 20, to: [300, 0, 0], endSpeed: 20, bodies: [{ id: 'rock', p: [0, 5, 0], r: 22 }] }, 'maxSpeed', 120);

  const over = planPath({
    p: [0, 0, 0], v: [35, 0, 0], n: [1, 0, 0],
    maxAccel: 4, maxTurn: 0.8, maxSpeed: 20, to: [200, 0, 0],
  });
  assert.equal(over.ok, false);
  assert.match(over.reason, /maxSpeed/i);
});

test('nav-path: stationary rotation-in-place respects maxTurn and shared replan honors bodiesAtNow', () => {
  const st = planPath({
    p: [10, 20, 30], v: [0, 0, 0], n: [1, 0, 0], up: [0, 1, 0],
    maxAccel: 4, maxTurn: 0.5, to: [10, 20, 30], endDir: [-1, 0, 0],
  });
  assert.ok(st.ok);
  assert.ok(Math.abs(st.duration - Math.PI / 0.5) < 1e-6);
  assert.ok(angBetween(st.at(0).n, [1, 0, 0]) < 1e-6);
  assert.ok(angBetween(st.at(st.duration).n, [-1, 0, 0]) < 1e-6);
  assert.ok(mag(st.at(st.duration * 0.5).w) <= 0.5 + 1e-6);

  // bodiesAtNow: false advances moving bodies from t0 to tNow.
  const rp = st.replan(2, [{ id: 'mv', p: [20, 20, 30], r: 4, v: [10, 0, 0] }], { bodiesAtNow: false, to: [100, 20, 30] });
  assert.ok(rp.ok);
  // At t=2, mv has moved to x=40, so the path clears x=40 cleanly.
  verifyInvariants(rp, { p: [10, 20, 30], v: [0, 0, 0], n: st.at(2).n, maxAccel: 4, maxTurn: 0.5, t0: 2, to: [100, 20, 30], bodies: [{ id: 'mv', p: [40, 20, 30], r: 4, v: [10, 0, 0] }] }, 'stat-replan', 80);
});

test('nav-path: gapped shell and start+goal inside same shell are still reachable', () => {
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const shellAround = (c, d, r) => dirs.map((u, i) => ({ id: `s${i}`, p: [c[0] + u[0] * d, c[1] + u[1] * d, c[2] + u[2] * d], r }));

  // Start and goal inside the same distant shell: direct path is clear!
  const insideSame = {
    p: [-15, 0, 0], v: [0, 0, 0], n: [1, 0, 0], maxAccel: 4, maxTurn: 1, radius: 1, to: [15, 0, 0],
    bodies: shellAround([0, 0, 0], 100, 60),
  };
  verifyInvariants(planPath(insideSame), insideSame, 'same-shell', 60);

  // Gapped shell (14 rays blocked at far distance, wide diagonal gaps exist): planner succeeds via A*!
  const all14 = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1],
    [1, 1, -1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1],
  ].map((u) => { const l = mag(u); return [u[0] / l, u[1] / l, u[2] / l]; });
  const gapped = all14.map((u, i) => ({ id: `g${i}`, p: [200 + u[0] * 120, u[1] * 120, u[2] * 120], r: 28 }));
  const gapInput = { p: [-200, 0, 0], v: [0, 0, 0], n: [1, 0, 0], maxAccel: 4, maxTurn: 1, radius: 1, to: [200, 0, 0], bodies: gapped };
  verifyInvariants(planPath(gapInput), gapInput, 'gapped-shell', 100);
});

test('nav-path: defensive copies protect verified path from caller mutation', () => {
  const path = planPath({
    p: [-100, 0, 0], v: [0, 0, 0], n: [1, 0, 0], maxAccel: 4, maxTurn: 1, to: [100, 0, 0],
  });
  const before = path.at(path.duration * 0.5);
  path.waypoints[0][0] = 999999;
  path.segments[0].p0[0] = -999999;
  assert.deepEqual(path.at(path.duration * 0.5).p, before.p);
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
  verifyInvariants(planPath(input), input, 'moving', 160);
});

test('nav-path: escapes start inside a crowded field', () => {
  const bodies = [];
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
    p: [0, 0, 0], v: [2, 0, 0], n: [1, 0, 0],
    maxAccel: 5, maxTurn: 1.0, radius: 2, margin: 5, to: [360, 0, 0], endSpeed: 0, bodies, seed: 13,
  };
  verifyInvariants(planPath(input), input, 'crowded-start', 150);
});

test('nav-path: unreachable destinations fail cleanly with a reason', () => {
  const base = { p: [-200, 0, 0], v: [0, 0, 0], n: [1, 0, 0], maxAccel: 4, maxTurn: 1, radius: 2, to: [200, 0, 0] };
  const r1 = planPath({ ...base, bodies: [{ id: 'planet', p: [205, 0, 0], r: 30 }] });
  assert.equal(r1.ok, false);
  assert.match(r1.reason, /planet|inside/i);

  const r2 = planPath({ ...base, bodies: [{ id: 'moon', p: [-200, 0, 0], r: 15 }] });
  assert.equal(r2.ok, false);
  assert.match(r2.reason, /moon|inside/i);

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

test('nav-path: seamless replan when new obstacle appears mid-flight (p/v/n continuity)', () => {
  const input = {
    p: [-300, 0, 0], v: [0, 0, 0], n: [1, 0, 0],
    maxAccel: 5, maxTurn: 0.8, radius: 2, to: [300, 0, 0], endSpeed: 0, bodies: [], seed: 5,
  };
  const p1 = planPath(input);
  assert.ok(p1.ok);
  const tNow = p1.duration * 0.35;
  const cur = p1.at(tNow);

  const impossible = p1.replan(tNow, [{ id: 'too-close', p: [cur.p[0] + 95, cur.p[1], cur.p[2]], r: 30 }]);
  assert.equal(impossible.ok, false);
  assert.match(impossible.reason, /too-close|cannot clear|unreachable/i);

  const newBodies = [{ id: 'surprise', p: [cur.p[0] + 185, cur.p[1], cur.p[2]], r: 25 }];
  const p2 = p1.replan(tNow, newBodies);
  assert.ok(p2.ok, p2.reason);
  const nxt = p2.at(tNow);

  assert.ok(dist(cur.p, nxt.p) < 1e-9, `position jumped: ${dist(cur.p, nxt.p)}`);
  assert.ok(dist(cur.v, nxt.v) < 1e-9, `velocity jumped: ${dist(cur.v, nxt.v)}`);
  assert.ok(angBetween(cur.n, nxt.n) < 1e-9, `heading jumped: ${angBetween(cur.n, nxt.n)}`);
  if (!p2.stats.accelReset) {
    assert.ok(dist(cur.a, nxt.a) < 1e-6, `acceleration jumped without accelReset flag: ${dist(cur.a, nxt.a)}`);
  }
  verifyInvariants(p2, { ...input, p: cur.p, v: cur.v, n: cur.n, up: cur.up, t0: tNow, bodies: newBodies }, 'replan', 120);
});

test('nav-path: rejects zero-length directions and malformed replan bodies without throwing', () => {
  const base = { p: [0, 0, 0], v: [0, 0, 0], maxAccel: 4, maxTurn: 1, to: [100, 0, 0] };
  assert.equal(planPath({ ...base, n: [0, 0, 0] }).ok, false);
  assert.equal(planPath({ ...base, n: [1, 0, 0], endDir: [0, 0, 0] }).ok, false);
  const p1 = planPath({ ...base, n: [1, 0, 0] });
  assert.ok(p1.ok);
  const bad = p1.replan(1, [null], { bodiesAtNow: false });
  assert.equal(bad.ok, false);
  assert.match(bad.reason, /invalid body/i);
  const bad2 = p1.replan(1, [{ id: 'novec', v: [1, 0, 0] }], { bodiesAtNow: false });
  assert.equal(bad2.ok, false);
  assert.match(bad2.reason, /invalid body/i);
});

test('nav-path: soft-margin failure triggers hard-clearance A* fallback (seed 120 regression)', () => {
  const seed = 120;
  const r = mulberry32(seed * 7919 + 17);
  const bodyCount = 200;
  const p = [(r() - 0.5) * 400 - 250, (r() - 0.5) * 200, (r() - 0.5) * 200];
  const to = [(r() - 0.5) * 400 + 250, (r() - 0.5) * 200, (r() - 0.5) * 200];
  const v = [(r() - 0.5) * 30, (r() - 0.5) * 30, (r() - 0.5) * 30];
  const n = [r() - 0.5, r() - 0.5, r() - 0.5];
  if (mag(n) < 1e-3) n[0] = 1;
  const maxAccel = 1.5 + r() * 8;
  const maxTurn = 0.25 + r() * 1.5;
  const endSpeed = r() < 0.5 ? 0 : 1 + r() * 18;
  const useMaxSpeed = r() < 0.5;
  const maxSpeed = useMaxSpeed ? Math.max(mag(v), endSpeed) * (1.1 + r() * 0.8) + 2 : null;
  const useEndDir = r() < 0.4;
  let endDir = null;
  if (useEndDir) {
    const rawEnd = [r() - 0.5, r() - 0.5, r() - 0.5];
    if (mag(rawEnd) < 1e-3) rawEnd[0] = 1;
    endDir = rawEnd;
  }
  const radius = 1 + r() * 2;
  const bodies = [];
  for (let i = 0; i < bodyCount; i++) {
    const br = 4 + r() * 22;
    const bp = [(r() - 0.5) * 900, (r() - 0.5) * 500, (r() - 0.5) * 500];
    if (dist(bp, p) < br + radius + 6 || dist(bp, to) < br + radius + 6) continue;
    const moving = r() < 0.15;
    bodies.push({ id: `b${i}`, p: bp, r: br, ...(moving ? { v: [(r() - 0.5) * 8, (r() - 0.5) * 8, (r() - 0.5) * 8] } : {}) });
  }
  const input = { p, v, n, maxAccel, maxTurn, radius, to, endSpeed, ...(maxSpeed != null ? { maxSpeed } : {}), ...(endDir ? { endDir } : {}), bodies, seed };
  const path = planPath(input);
  verifyInvariants(path, input, 'soft-astar-hard-fallback', 120);
  assert.ok(path.stats.method.startsWith('astar'), `expected astar fallback, got ${path.stats.method}`);
  assert.equal(path.stats.usedHardClearance, true);
});

test('nav-path: midpoint insertion with sideways endDir and obstacle never jumps at goal', () => {
  const input = {
    p: [-200, 0, 0],
    v: [18, 0, 0],
    n: [1, 0, 0],
    maxAccel: 5,
    maxTurn: 1.0,
    maxSpeed: 22,
    radius: 2,
    to: [200, 0, 0],
    endSpeed: 18,
    endDir: [0, 1, 0],
    bodies: [{ id: 'side', p: [140, -18, 0], r: 28 }],
    seed: 21,
  };
  const path = planPath(input);
  verifyInvariants(path, input, 'midpoint-sideways', 120);
  const pre = path.at(path.duration - 1e-4);
  const end = path.at(path.duration);
  assert.ok(dist(pre.p, end.p) < 0.05, `endpoint teleported: ${dist(pre.p, end.p)}`);
});

test('nav-path: moving body crossing ship during in-place turn or final extraTurnTime is rejected', () => {
  const rotBlocked = planPath({
    p: [0, 0, 0],
    v: [0, 0, 0],
    n: [1, 0, 0],
    maxAccel: 4,
    maxTurn: 0.5,
    radius: 2,
    to: [0, 0, 0],
    endDir: [-1, 0, 0],
    bodies: [{ id: 'comer', p: [-30, 0, 0], r: 6, v: [10, 0, 0] }],
  });
  assert.equal(rotBlocked.ok, false);
  assert.match(rotBlocked.reason, /in-place turn|moving body|comer/i);

  // Short hop where final turn takes extraTurnTime (~6.28 s) and a body arrives during that turn window.
  const baseHop = planPath({
    p: [0, 0, 0],
    v: [0, 0, 0],
    n: [-1, 0, 0],
    maxAccel: 10,
    maxTurn: 0.5,
    radius: 2,
    to: [8, 0, 0],
    endSpeed: 0,
    endDir: [1, 0, 0],
    bodies: [],
  });
  assert.ok(baseHop.ok && baseHop.stats.extraTurnTime > 0.5, `expected extraTurnTime > 0.5, got ${baseHop.stats?.extraTurnTime}`);
  const tMidTurn = baseHop.duration - baseHop.stats.extraTurnTime * 0.5;
  const hopBlocked = planPath({
    p: [0, 0, 0],
    v: [0, 0, 0],
    n: [-1, 0, 0],
    maxAccel: 10,
    maxTurn: 0.5,
    radius: 2,
    to: [8, 0, 0],
    endSpeed: 0,
    endDir: [1, 0, 0],
    bodies: [{ id: 'arriver', p: [8, -20 * tMidTurn, 0], r: 5, v: [0, 20, 0] }],
  });
  assert.equal(hopBlocked.ok, false);
  assert.match(hopBlocked.reason, /final turn|occupied|arriver/i);
});

test('nav-path: replan with omitted newBodies preserves and advances original obstacles', () => {
  const bodies = [{ id: 'pillar', p: [0, 25, 0], r: 22, v: [0, -5, 0] }];
  const p1 = planPath({
    p: [-200, 0, 0], v: [0, 0, 0], n: [1, 0, 0],
    maxAccel: 5, maxTurn: 0.8, radius: 2, to: [200, 0, 0], endSpeed: 0, bodies, seed: 9,
  });
  assert.ok(p1.ok);
  const tNow = 3;
  // Mutating original caller array must not affect saved replan bodies.
  bodies[0].p[1] = 9999;
  const p2 = p1.replan(tNow);
  assert.ok(p2.ok, p2.reason);
  const cur = p1.at(tNow);
  const expectedBodies = [{ id: 'pillar', p: [0, 25 - 5 * tNow, 0], r: 22, v: [0, -5, 0] }];
  verifyInvariants(p2, { p: cur.p, v: cur.v, n: cur.n, up: cur.up, maxAccel: 5, maxTurn: 0.8, radius: 2, to: [200, 0, 0], endSpeed: 0, t0: tNow, bodies: expectedBodies }, 'replan-omitted', 100);
});

test('nav-path: delayed arrival waits out a moving body temporarily occupying the goal', () => {
  const nominal = planPath({
    p: [-200, 0, 0], v: [0, 0, 0], n: [1, 0, 0],
    maxAccel: 5, maxTurn: 1, radius: 2, to: [200, 0, 0], endSpeed: 0, bodies: [], seed: 3,
  });
  assert.ok(nominal.ok);
  const tArr = nominal.duration;
  const blocker = { id: 'cross-goal', p: [200, -14 * tArr, 0], r: 10, v: [0, 14, 0] };
  const delayed = planPath({
    p: [-200, 0, 0], v: [0, 0, 0], n: [1, 0, 0],
    maxAccel: 5, maxTurn: 1, radius: 2, to: [200, 0, 0], endSpeed: 0, bodies: [blocker], seed: 3,
  });
  verifyInvariants(delayed, {
    p: [-200, 0, 0], v: [0, 0, 0], n: [1, 0, 0],
    maxAccel: 5, maxTurn: 1, radius: 2, to: [200, 0, 0], endSpeed: 0, bodies: [blocker],
  }, 'delayed-arrival', 100);
  assert.ok(delayed.duration > tArr, `expected delayed duration ${delayed.duration} > ${tArr}`);
});

test('nav-path: performance with 200 bodies (all plans timed) and batched point sampling', () => {
  // JIT warm-up on 150 separate seeds from the same 200-body distribution so steady-state TurboFan code is measured.
  for (let w = 1001; w <= 1150; w++) {
    const r = mulberry32(w * 1301 + 3);
    const b = [];
    for (let i = 0; i < 200; i++) {
      const bp = [(r() - 0.5) * 1400, (r() - 0.5) * 600, (r() - 0.5) * 600];
      const br = 6 + r() * 22;
      if (dist(bp, [-500, 0, 0]) < br + 12 || dist(bp, [500, 0, 0]) < br + 12) continue;
      b.push({ id: `w${i}`, p: bp, r: br, ...(i % 8 === 0 ? { v: [(r() - 0.5) * 4, (r() - 0.5) * 4, (r() - 0.5) * 4] } : {}) });
    }
    planPath({ p: [-500, 0, 0], v: [12, 2, -1], n: [1, 0, 0], maxAccel: 4, maxTurn: 0.8, radius: 2, to: [500, 0, 0], bodies: b, seed: w });
  }
  const planTimes = [];
  let failed = 0;
  let samplePathObj = null;

  for (let s = 1; s <= 200; s++) {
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
    planTimes.push(dt);
    if (res.ok) samplePathObj = res;
    else failed++;
  }

  planTimes.sort((a, b) => a - b);
  const pMed = planTimes[Math.floor(planTimes.length * 0.5)];
  const p99 = planTimes[Math.min(planTimes.length - 1, Math.floor(planTimes.length * 0.99))];
  const pMax = planTimes[planTimes.length - 1];

  const batchTimes = [];
  const batchSize = 100;
  const batches = 200;
  assert.ok(samplePathObj);
  for (let b = 0; b < batches; b++) {
    const t0 = performance.now();
    for (let i = 0; i < batchSize; i++) {
      const t = (samplePathObj.duration * ((b * batchSize + i) % 1000)) / 999;
      samplePathObj.at(t);
    }
    batchTimes.push((performance.now() - t0) / batchSize);
  }
  batchTimes.sort((a, b) => a - b);
  const qMed = batchTimes[Math.floor(batchTimes.length * 0.5)];
  const q99 = batchTimes[Math.min(batchTimes.length - 1, Math.floor(batchTimes.length * 0.99))];
  const qMax = batchTimes[batchTimes.length - 1];

  console.log(`# nav-path 200 bodies plan ms: median=${pMed.toFixed(4)} p99=${p99.toFixed(4)} worst=${pMax.toFixed(4)} (n=200, failed=${failed})`);
  console.log(`# nav-path at(t) query ms (200x100 batches): median=${qMed.toFixed(5)} p99=${q99.toFixed(5)} worst=${qMax.toFixed(5)}`);
  assert.ok(p99 < 2, `p99 planning time ${p99.toFixed(3)} ms >= 2 ms`);
  assert.ok(q99 < 0.02, `p99 query time ${q99.toFixed(5)} ms >= 0.02 ms`);
});
