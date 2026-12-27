// Smooth 3D flight paths with C2 quintic Hermite arcs, obstacle avoidance, exact accel/speed/heading-rate limits, moving bodies, and seamless replanning.
// Thruster model: omnidirectional RCS + main drive (thrust = unit(a)). maxTurn strictly caps nose heading rate n(t), while segment timing stretches
// heuristically toward turns; engines aligned with the nose can differ from thrust during sharp lateral accelerations.
// Pure rules: no drawing, no three.js, no Math.random, no Date. Same seed and input give the exact same path.

export const DEFAULTS = {
  clearanceMargin: 4, // default extra meters around each body beyond body.r + ship radius
  detourScale: 1.18, // radial multiplier when placing a waypoint beside an intruding body
  maxDetourPasses: 14, // iterative segment-deflection passes before falling back to 3D visibility A*
  maxAStarNodes: 48, // cap on nodes in the bounded 3D visibility graph (start + goal + shell vertices)
  maxCurveRefines: 5, // maximum curve-clipping refinement iterations before A* fallback
  maxDurationIters: 28, // binary search iterations when fitting segment durations to limits
  minSegmentTime: 0.25, // minimum positive duration for a non-zero segment (s)
  attitudeStepsPerSeg: 8, // minimum heading knots per segment
  attitudeMaxAngleStep: 0.35, // target max radians per attitude knot interval
  escapeEps: 1e-4, // minimum physical gap kept above b.r + radius in crowded starts
  tangentDirs: 8, // candidate directions around a blocking body during deflection
  shellDirs: 6, // vertices generated per blocking body during bounded A* fallback
  shellPadFactor: 1.24, // shell radius multiplier for A* tangent nodes
  cruiseAccelFactor: 0.42, // nominal cruise speed scaling: sqrt(maxAccel * dist * factor)
  thrustBlendThreshold: 0.08, // fraction of maxAccel above which heading blends toward thrust vector
  curveSamplesMin: 12, // minimum body-check samples per segment
  curveSamplesMax: 32, // maximum body-check samples per segment (exact sag-bound inflation guarantees no tunneling)
  sagBudgetMax: 0.85, // target max curve-to-chord deviation (m) before inflating check radius
  maxTurnTimeFactor: 1.15, // extra timing margin when stretching segments to honor maxTurn
  arrivalDelayFactors: [1.25, 1.65, 2.3], // duration multipliers tried if a moving body occupies goal at arrival
  maxDtLimit: 1e5, // sanity ceiling on a single fitted segment duration (s)
  knotAccelShare: 0.45, // max centripetal acceleration share placed at interior C2 knots
};

const EPS = 1e-9;
const TINY = 1e-12;
const TAU = Math.PI * 2;
const SPEED_TOL = 1e-5;
const INV_SQRT3 = 0.5773502691896258;

// Deterministic unit directions for shell vertices and post-failure enclosure diagnostics.
const SHELL_DIRS = [
  [1, 0, 0], [-1, 0, 0],
  [0, 1, 0], [0, -1, 0],
  [0, 0, 1], [0, 0, -1],
  [INV_SQRT3, INV_SQRT3, INV_SQRT3],
  [-INV_SQRT3, INV_SQRT3, INV_SQRT3],
  [INV_SQRT3, -INV_SQRT3, INV_SQRT3],
  [-INV_SQRT3, -INV_SQRT3, INV_SQRT3],
  [INV_SQRT3, INV_SQRT3, -INV_SQRT3],
  [-INV_SQRT3, INV_SQRT3, -INV_SQRT3],
  [INV_SQRT3, -INV_SQRT3, -INV_SQRT3],
  [-INV_SQRT3, -INV_SQRT3, -INV_SQRT3],
];

// ---- Pure vector helpers
const isVec3 = (v) => Array.isArray(v) && v.length === 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const dot3 = (ax, ay, az, bx, by, bz) => ax * bx + ay * by + az * bz;
const dist3 = (a, b) => { const dx = a[0] - b[0]; const dy = a[1] - b[1]; const dz = a[2] - b[2]; return Math.sqrt(dx * dx + dy * dy + dz * dz); };
const cloneVec = (v) => [v[0], v[1], v[2]];
const bodyId = (bodies, i) => (bodies[i]?.id != null ? String(bodies[i].id) : `body-${i}`);

function hashSeed(s) {
  let x = (Math.imul(Math.floor(s) | 0, 1103515245) + 12345) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d) >>> 0;
  x ^= x >>> 15;
  return x / 4294967296;
}

function norm3(v, fallback = [1, 0, 0]) {
  const l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  return l > TINY ? [v[0] / l, v[1] / l, v[2] / l] : [fallback[0], fallback[1], fallback[2]];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function angleBetween(a, b) {
  const d = Math.max(-1, Math.min(1, dot3(a[0], a[1], a[2], b[0], b[1], b[2])));
  return Math.acos(d);
}

function orthoUp(up, n) {
  const d = up[0] * n[0] + up[1] * n[1] + up[2] * n[2];
  let ux = up[0] - n[0] * d;
  let uy = up[1] - n[1] * d;
  let uz = up[2] - n[2] * d;
  let l = Math.sqrt(ux * ux + uy * uy + uz * uz);
  if (l < 1e-6) {
    const ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
    const rd = ref[0] * n[0] + ref[1] * n[1] + ref[2] * n[2];
    ux = ref[0] - n[0] * rd;
    uy = ref[1] - n[1] * rd;
    uz = ref[2] - n[2] * rd;
    l = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
  }
  return [ux / l, uy / l, uz / l];
}

function rotateAround(v, axis, ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const d = axis[0] * v[0] + axis[1] * v[1] + axis[2] * v[2];
  const cx = axis[1] * v[2] - axis[2] * v[1];
  const cy = axis[2] * v[0] - axis[0] * v[2];
  const cz = axis[0] * v[1] - axis[1] * v[0];
  return [
    v[0] * c + cx * s + axis[0] * d * (1 - c),
    v[1] * c + cy * s + axis[1] * d * (1 - c),
    v[2] * c + cz * s + axis[2] * d * (1 - c),
  ];
}

function perpBasis(dir, hint, seedAngle) {
  const d = norm3(dir);
  const hd = dot3(hint[0], hint[1], hint[2], d[0], d[1], d[2]);
  let u = [hint[0] - d[0] * hd, hint[1] - d[1] * hd, hint[2] - d[2] * hd];
  let ul = Math.sqrt(u[0] * u[0] + u[1] * u[1] + u[2] * u[2]);
  if (ul < 1e-6) {
    const ref = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    u = cross3(d, ref);
    ul = Math.sqrt(u[0] * u[0] + u[1] * u[1] + u[2] * u[2]) || 1;
  }
  u = [u[0] / ul, u[1] / ul, u[2] / ul];
  const w = cross3(d, u);
  if (seedAngle !== 0) {
    const c = Math.cos(seedAngle);
    const s = Math.sin(seedAngle);
    return [
      [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s],
      [-u[0] * s + w[0] * c, -u[1] * s + w[1] * c, -u[2] * s + w[2] * c],
    ];
  }
  return [u, w];
}

// ---- Flat obstacle storage for fast zero-allocation queries
function packBodies(bodies, p0, to, radius, margin, eps) {
  const n = bodies.length;
  const buf = new Float64Array(n * 9);
  const bx = buf.subarray(0, n);
  const by = buf.subarray(n, 2 * n);
  const bz = buf.subarray(2 * n, 3 * n);
  const bvx = buf.subarray(3 * n, 4 * n);
  const bvy = buf.subarray(4 * n, 5 * n);
  const bvz = buf.subarray(5 * n, 6 * n);
  const bHard = buf.subarray(6 * n, 7 * n);
  const bClear = buf.subarray(7 * n, 8 * n);
  const bSoft = buf.subarray(8 * n, 9 * n);
  const bMoving = new Uint8Array(n);

  for (let i = 0; i < n; i++) {
    const b = bodies[i];
    if (!b || !isVec3(b.p) || !Number.isFinite(b.r) || b.r < 0) {
      return { error: `Invalid body at index ${i}.` };
    }
    if (b.v != null && !isVec3(b.v)) {
      return { error: `Invalid velocity for body ${bodyId(bodies, i)}.` };
    }
    if (b.margin != null && (!Number.isFinite(b.margin) || b.margin < 0)) {
      return { error: `Invalid margin for body ${bodyId(bodies, i)}.` };
    }
    const px = b.p[0];
    const py = b.p[1];
    const pz = b.p[2];
    const vx = b.v ? b.v[0] : 0;
    const vy = b.v ? b.v[1] : 0;
    const vz = b.v ? b.v[2] : 0;
    const hard = b.r + radius;
    const clear = hard + (b.margin ?? margin);
    bx[i] = px; by[i] = py; bz[i] = pz;
    bvx[i] = vx; bvy[i] = vy; bvz[i] = vz;
    bHard[i] = hard;
    bClear[i] = clear;
    bMoving[i] = (vx !== 0 || vy !== 0 || vz !== 0) ? 1 : 0;

    const d0 = len3(p0[0] - px, p0[1] - py, p0[2] - pz);
    if (d0 < hard) {
      return { error: `Start position is inside body ${bodyId(bodies, i)} (distance ${d0.toFixed(2)} < ${hard.toFixed(2)}).` };
    }
    const d1Static = bMoving[i] ? Infinity : len3(to[0] - px, to[1] - py, to[2] - pz);
    if (!bMoving[i] && d1Static < hard) {
      return { error: `Destination is inside body ${bodyId(bodies, i)} (distance ${d1Static.toFixed(2)} < ${hard.toFixed(2)}).` };
    }
    let soft = clear;
    if (d0 < clear) soft = Math.min(soft, Math.max(hard + eps, d0 - eps * 0.5));
    if (d1Static < clear) soft = Math.min(soft, Math.max(hard + eps, d1Static - eps * 0.5));
    bSoft[i] = Math.max(hard, soft);
  }

  return { n, bx, by, bz, bvx, bvy, bvz, bHard, bClear, bSoft, bMoving, bodies, ids: new Proxy([], { get: (_, k) => (typeof k === 'string' && /^\d+$/.test(k) ? bodyId(bodies, +k) : undefined) }) };
}

function segBodyCPA(pack, i, ax, ay, az, bx, by, bz, tA, tB) {
  const dt = tB - tA;
  const rx = ax - (pack.bx[i] + pack.bvx[i] * tA);
  const ry = ay - (pack.by[i] + pack.bvy[i] * tA);
  const rz = az - (pack.bz[i] + pack.bvz[i] * tA);
  const wx = (bx - ax) - pack.bvx[i] * dt;
  const wy = (by - ay) - pack.bvy[i] * dt;
  const wz = (bz - az) - pack.bvz[i] * dt;
  const ww = wx * wx + wy * wy + wz * wz;
  let u = ww > TINY ? -(rx * wx + ry * wy + rz * wz) / ww : 0;
  if (u < 0) u = 0;
  else if (u > 1) u = 1;
  const dx = rx + wx * u;
  const dy = ry + wy * u;
  const dz = rz + wz * u;
  return { u, d2: dx * dx + dy * dy + dz * dz, t: tA + dt * u };
}

function pointClear(pack, list, x, y, z, t, useHard, extraPad = 0) {
  const rad = useHard ? pack.bHard : pack.bSoft;
  for (let k = 0; k < list.length; k++) {
    const i = list[k];
    const r = rad[i] + extraPad;
    const dx = x - (pack.bx[i] + pack.bvx[i] * t);
    const dy = y - (pack.by[i] + pack.bvy[i] * t);
    const dz = z - (pack.bz[i] + pack.bvz[i] * t);
    if (dx * dx + dy * dy + dz * dz < r * r) return i;
  }
  return -1;
}

function firstSegHit(pack, list, a, b, tA, tB, useHard = false) {
  const rad = useHard ? pack.bHard : pack.bSoft;
  const ax = a[0]; const ay = a[1]; const az = a[2];
  const sx = b[0] - ax; const sy = b[1] - ay; const sz = b[2] - az;
  const dt = tB - tA;
  let bestIdx = -1;
  let bestU = Infinity;
  let bestT = tA;
  let bestGap = Infinity;
  for (let k = 0; k < list.length; k++) {
    const i = list[k];
    const r = rad[i];
    const rx = ax - (pack.bx[i] + pack.bvx[i] * tA);
    const ry = ay - (pack.by[i] + pack.bvy[i] * tA);
    const rz = az - (pack.bz[i] + pack.bvz[i] * tA);
    const wx = sx - pack.bvx[i] * dt;
    const wy = sy - pack.bvy[i] * dt;
    const wz = sz - pack.bvz[i] * dt;
    const ww = wx * wx + wy * wy + wz * wz;
    let u = ww > TINY ? -(rx * wx + ry * wy + rz * wz) / ww : 0;
    if (u < 0) u = 0;
    else if (u > 1) u = 1;
    const dx = rx + wx * u;
    const dy = ry + wy * u;
    const dz = rz + wz * u;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < r * r) {
      const gap = Math.sqrt(d2) - r;
      if (u < bestU - 1e-6 || (Math.abs(u - bestU) <= 1e-6 && gap < bestGap)) {
        bestIdx = i;
        bestU = u;
        bestT = tA + dt * u;
        bestGap = gap;
      }
    }
  }
  return bestIdx >= 0 ? { idx: bestIdx, u: bestU, t: bestT, gap: bestGap } : null;
}

function segIsClear(pack, list, a, b, tA, tB, useHard = false) {
  const rad = useHard ? pack.bHard : pack.bSoft;
  const ax = a[0]; const ay = a[1]; const az = a[2];
  const sx = b[0] - ax; const sy = b[1] - ay; const sz = b[2] - az;
  const dt = tB - tA;
  for (let k = 0; k < list.length; k++) {
    const i = list[k];
    const r = rad[i];
    const rx = ax - (pack.bx[i] + pack.bvx[i] * tA);
    const ry = ay - (pack.by[i] + pack.bvy[i] * tA);
    const rz = az - (pack.bz[i] + pack.bvz[i] * tA);
    const wx = sx - pack.bvx[i] * dt;
    const wy = sy - pack.bvy[i] * dt;
    const wz = sz - pack.bvz[i] * dt;
    const ww = wx * wx + wy * wy + wz * wz;
    let u = ww > TINY ? -(rx * wx + ry * wy + rz * wz) / ww : 0;
    if (u < 0) u = 0;
    else if (u > 1) u = 1;
    const dx = rx + wx * u;
    const dy = ry + wy * u;
    const dz = rz + wz * u;
    if (dx * dx + dy * dy + dz * dz < r * r) return false;
  }
  return true;
}

function broadPhase(pack, p0, to, pad, tHorizon) {
  const sx = to[0] - p0[0];
  const sy = to[1] - p0[1];
  const sz = to[2] - p0[2];
  const out = [];
  for (let i = 0; i < pack.n; i++) {
    const r = pack.bClear[i] + pad;
    const rx = pack.bx[i] - p0[0];
    const ry = pack.by[i] - p0[1];
    const rz = pack.bz[i] - p0[2];
    const wx = -sx + pack.bvx[i] * tHorizon;
    const wy = -sy + pack.bvy[i] * tHorizon;
    const wz = -sz + pack.bvz[i] * tHorizon;
    const ww = wx * wx + wy * wy + wz * wz;
    let u = ww > TINY ? -(rx * wx + ry * wy + rz * wz) / ww : 0;
    if (u < 0) u = 0;
    else if (u > 1) u = 1;
    const dx = rx + wx * u;
    const dy = ry + wy * u;
    const dz = rz + wz * u;
    if (dx * dx + dy * dy + dz * dz <= r * r) out.push(i);
  }
  return out;
}

function allIndices(n) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = i;
  return out;
}

function waypointTimes(pts, totalTime) {
  const m = pts.length;
  const times = new Float64Array(m);
  if (m <= 1) return times;
  let sum = 0;
  for (let i = 1; i < m; i++) {
    sum += dist3(pts[i - 1], pts[i]);
    times[i] = sum;
  }
  if (sum <= TINY) return times;
  const k = totalTime / sum;
  for (let i = 1; i < m; i++) times[i] *= k;
  return times;
}

function pickDetourPoint(pack, list, idx, a, b, tA, tB, tHit, hint, seedAngle, useHard) {
  const cx = pack.bx[idx] + pack.bvx[idx] * tHit;
  const cy = pack.by[idx] + pack.bvy[idx] * tHit;
  const cz = pack.bz[idx] + pack.bvz[idx] * tHit;
  const dir = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [u, w] = perpBasis(dir, hint, seedAngle);
  const baseR = useHard ? pack.bHard[idx] + DEFAULTS.escapeEps * 2 : Math.max(pack.bSoft[idx], pack.bClear[idx]);
  const scales = [DEFAULTS.detourScale, 1.45, 1.9, 2.6];

  let bestPt = null;
  let bestScore = Infinity;

  for (let si = 0; si < scales.length; si++) {
    const rad = baseR * scales[si];
    for (let k = 0; k < DEFAULTS.tangentDirs; k++) {
      const ang = (k / DEFAULTS.tangentDirs) * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const px = cx + (u[0] * ca + w[0] * sa) * rad;
      const py = cy + (u[1] * ca + w[1] * sa) * rad;
      const pz = cz + (u[2] * ca + w[2] * sa) * rad;
      if (pointClear(pack, list, px, py, pz, tHit, useHard) >= 0) continue;
      const pt = [px, py, pz];
      const len = dist3(a, pt) + dist3(pt, b);
      const clear1 = segIsClear(pack, list, a, pt, tA, tHit, useHard);
      const clear2 = segIsClear(pack, list, pt, b, tHit, tB, useHard);
      const penalty = (clear1 ? 0 : 1e5) + (clear2 ? 0 : 1e5);
      const score = len + penalty;
      if (score < bestScore) {
        bestScore = score;
        bestPt = pt;
      }
    }
    if (bestPt && bestScore < 1e5) return bestPt;
  }

  return bestPt;
}

function shortcutWaypoints(pts, pack, list, totalTime, useHard = false) {
  let out = pts;
  let changed = true;
  let guard = 0;
  while (changed && out.length > 2 && guard++ < 4) {
    changed = false;
    const times = waypointTimes(out, totalTime);
    const next = [out[0]];
    let i = 0;
    while (i < out.length - 1) {
      let far = i + 1;
      for (let j = out.length - 1; j > i + 1; j--) {
        if (segIsClear(pack, list, out[i], out[j], times[i], times[j], useHard)) {
          far = j;
          break;
        }
      }
      if (far > i + 1) changed = true;
      next.push(out[far]);
      i = far;
    }
    out = next;
  }
  return out;
}

function deflectWaypoints(p0, to, pack, list, totalTime, hint, seedAngle, useHard) {
  let pts = [p0, to];
  const blockers = new Set();
  for (let pass = 0; pass < DEFAULTS.maxDetourPasses; pass++) {
    const times = waypointTimes(pts, totalTime);
    let inserted = false;
    for (let s = 0; s < pts.length - 1; s++) {
      const hit = firstSegHit(pack, list, pts[s], pts[s + 1], times[s], times[s + 1], useHard);
      if (!hit) continue;
      blockers.add(pack.ids[hit.idx]);
      const detour = pickDetourPoint(pack, list, hit.idx, pts[s], pts[s + 1], times[s], times[s + 1], hit.t, hint, seedAngle, useHard);
      if (!detour) return { ok: false, blockers: [...blockers] };
      if (pts.length > 28) return { ok: false, blockers: [...blockers] };
      pts.splice(s + 1, 0, detour);
      inserted = true;
      break;
    }
    if (!inserted) {
      return { ok: true, pts: shortcutWaypoints(pts, pack, list, totalTime, useHard), blockers: [...blockers] };
    }
  }
  return { ok: false, blockers: [...blockers] };
}

// Bounded 3D visibility-graph A* with strictly forward-in-time edges for moving bodies.
function aStarWaypoints(p0, to, pack, list, totalTime, useHard, seedAngle) {
  const directDist = dist3(p0, to);
  const nomSpeed = Math.max(0.5, directDist / Math.max(0.5, totalTime));
  const midX = (p0[0] + to[0]) * 0.5;
  const midY = (p0[1] + to[1]) * 0.5;
  const midZ = (p0[2] + to[2]) * 0.5;

  const ranked = list
    .map((i) => ({ i, c: segBodyCPA(pack, i, p0[0], p0[1], p0[2], to[0], to[1], to[2], 0, totalTime) }))
    .sort((a, b) => (a.c.d2 - pack.bClear[a.i] ** 2) - (b.c.d2 - pack.bClear[b.i] ** 2) || a.i - b.i);

  const nodes = [p0, to];
  const nodeT = [0, totalTime];
  const blockers = [];

  for (let r = 0; r < ranked.length && r < 10 && nodes.length < DEFAULTS.maxAStarNodes; r++) {
    const { i, c } = ranked[r];
    if (c.d2 > (directDist * 1.4 + pack.bClear[i] + 50) ** 2 && r >= 6) continue;
    blockers.push(bodyId(pack.bodies, i));
    const tNode = c.t;
    const cx = pack.bx[i] + pack.bvx[i] * tNode;
    const cy = pack.by[i] + pack.bvy[i] * tNode;
    const cz = pack.bz[i] + pack.bvz[i] * tNode;
    const shellR = (useHard ? pack.bHard[i] + DEFAULTS.escapeEps * 2 : pack.bSoft[i]) * DEFAULTS.shellPadFactor;
    const dirsToUse = ranked.length <= 14 ? SHELL_DIRS.length : DEFAULTS.shellDirs;
    const [bu, bw] = perpBasis([to[0] - midX, to[1] - midY, to[2] - midZ], [0, 1, 0], seedAngle);
    for (let k = 0; k < dirsToUse && nodes.length < DEFAULTS.maxAStarNodes; k++) {
      const d0 = SHELL_DIRS[k];
      let dx = d0[0]; let dy = d0[1]; let dz = d0[2];
      if (k < 6) {
        const ax = norm3([to[0] - p0[0], to[1] - p0[1], to[2] - p0[2]]);
        dx = d0[0] * ax[0] + d0[1] * bu[0] + d0[2] * bw[0];
        dy = d0[0] * ax[1] + d0[1] * bu[1] + d0[2] * bw[1];
        dz = d0[0] * ax[2] + d0[1] * bu[2] + d0[2] * bw[2];
      }
      const px = cx + dx * shellR;
      const py = cy + dy * shellR;
      const pz = cz + dz * shellR;
      if (pointClear(pack, list, px, py, pz, tNode, useHard) >= 0) continue;
      const frac = directDist > TINY ? Math.max(0.05, Math.min(0.95, dist3(p0, [px, py, pz]) / (dist3(p0, [px, py, pz]) + dist3([px, py, pz], to)))) : 0.5;
      nodes.push([px, py, pz]);
      nodeT.push(totalTime * frac);
    }
  }

  const N = nodes.length;
  const gScore = new Float64Array(N).fill(Infinity);
  const fScore = new Float64Array(N).fill(Infinity);
  const arriveT = new Float64Array(N).fill(0);
  const cameFrom = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const open = [0];
  gScore[0] = 0;
  fScore[0] = directDist;
  arriveT[0] = 0;

  while (open.length) {
    let bestPos = 0;
    for (let k = 1; k < open.length; k++) {
      if (fScore[open[k]] < fScore[open[bestPos]]) bestPos = k;
    }
    const cur = open[bestPos];
    open[bestPos] = open[open.length - 1];
    open.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;

    if (cur === 1) {
      const path = [];
      for (let x = 1; x >= 0; x = cameFrom[x]) path.push(nodes[x]);
      path.reverse();
      return { ok: true, pts: shortcutWaypoints(path, pack, list, arriveT[1] || totalTime, useHard), blockers };
    }

    const a = nodes[cur];
    const tA = arriveT[cur];
    for (let nxt = 1; nxt < N; nxt++) {
      if (closed[nxt] || nxt === cur) continue;
      const b = nodes[nxt];
      const d = dist3(a, b);
      const tentG = gScore[cur] + d;
      if (tentG >= gScore[nxt]) continue;
      const tB = Math.max(tA + d / nomSpeed, nxt === 1 ? totalTime : nodeT[nxt]);
      // Strictly forward in time (tB >= tA) for moving bodies; never swap timestamps.
      if (!segIsClear(pack, list, a, b, tA, tB, useHard)) continue;
      cameFrom[nxt] = cur;
      gScore[nxt] = tentG;
      arriveT[nxt] = tB;
      fScore[nxt] = tentG + dist3(b, to);
      open.push(nxt);
    }
  }

  return { ok: false, blockers };
}

// Diagnostic-only helper called strictly after deflection and A* both fail.
function diagnoseEnclosure(pack, list, p) {
  const probe = list.length ? Math.max(...list.map((i) => (pack.bMoving[i] ? 0 : pack.bHard[i])), 1) : 1;
  const maxR = Math.min(probe * 4, 200);
  let blockedCount = 0;
  const blockers = [];
  for (let d = 0; d < SHELL_DIRS.length; d++) {
    const dir = SHELL_DIRS[d];
    const farPt = [p[0] + dir[0] * maxR, p[1] + dir[1] * maxR, p[2] + dir[2] * maxR];
    let hit = null;
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      if (pack.bMoving[i]) continue;
      const cpa = segBodyCPA(pack, i, p[0], p[1], p[2], farPt[0], farPt[1], farPt[2], 0, 0);
      if (cpa.d2 < pack.bHard[i] * pack.bHard[i]) { hit = pack.ids[i]; break; }
    }
    if (hit) {
      blockedCount++;
      if (!blockers.includes(hit) && blockers.length < 6) blockers.push(hit);
    }
  }
  return blockedCount === SHELL_DIRS.length ? blockers : null;
}

// ---- C2 Quintic Hermite segments with exact Bézier convex-hull acceleration & speed bounds.
// For p(u) on u in [0,1] with dt = T:
//   p(u) = h00*p0 + h01*p1 + h10*T*v0 + h11*T*v1 + h20*T^2*a0 + h21*T^2*a1
// Its exact degree-5 Bézier control points B0..B5 are:
//   B0 = p0
//   B1 = p0 + v0*T/5
//   B2 = p0 + 2*v0*T/5 + a0*T^2/20
//   B3 = p1 - 2*v1*T/5 + a1*T^2/20
//   B4 = p1 - v1*T/5
//   B5 = p1
// Velocity v(u) is degree-4 Bézier with V_i = 5*(B_{i+1}-B_i)/T; max|v| <= max(|V_i|).
// Acceleration a(u) is degree-3 Bézier with A_i = 4*(V_{i+1}-V_i)/T; max|a| <= max(|A_i|).
// Exact de Casteljau midpoint subdivision check for degree-4 velocity Bézier curve: returns true iff proven |v(u)|^2 <= limitSq for all u in [0,1].
function bezier4Bounded(v0x, v0y, v0z, v1x, v1y, v1z, v2x, v2y, v2z, v3x, v3y, v3z, v4x, v4y, v4z, limitSq, depth) {
  const s0 = v0x * v0x + v0y * v0y + v0z * v0z;
  const s4 = v4x * v4x + v4y * v4y + v4z * v4z;
  if (s0 > limitSq || s4 > limitSq) return false;
  const s1 = v1x * v1x + v1y * v1y + v1z * v1z;
  const s2 = v2x * v2x + v2y * v2y + v2z * v2z;
  const s3 = v3x * v3x + v3y * v3y + v3z * v3z;
  if (s0 <= limitSq && s1 <= limitSq && s2 <= limitSq && s3 <= limitSq && s4 <= limitSq) return true;
  if (depth <= 0) return false;

  const p01x = (v0x + v1x) * 0.5, p01y = (v0y + v1y) * 0.5, p01z = (v0z + v1z) * 0.5;
  const p12x = (v1x + v2x) * 0.5, p12y = (v1y + v2y) * 0.5, p12z = (v1z + v2z) * 0.5;
  const p23x = (v2x + v3x) * 0.5, p23y = (v2y + v3y) * 0.5, p23z = (v2z + v3z) * 0.5;
  const p34x = (v3x + v4x) * 0.5, p34y = (v3y + v4y) * 0.5, p34z = (v3z + v4z) * 0.5;

  const q01x = (p01x + p12x) * 0.5, q01y = (p01y + p12y) * 0.5, q01z = (p01z + p12z) * 0.5;
  const q12x = (p12x + p23x) * 0.5, q12y = (p12y + p23y) * 0.5, q12z = (p12z + p23z) * 0.5;
  const q23x = (p23x + p34x) * 0.5, q23y = (p23y + p34y) * 0.5, q23z = (p23z + p34z) * 0.5;

  const r01x = (q01x + q12x) * 0.5, r01y = (q01y + q12y) * 0.5, r01z = (q01z + q12z) * 0.5;
  const r12x = (q12x + q23x) * 0.5, r12y = (q12y + q23y) * 0.5, r12z = (q12z + q23z) * 0.5;

  const sx = (r01x + r12x) * 0.5, sy = (r01y + r12y) * 0.5, sz = (r01z + r12z) * 0.5;
  if (sx * sx + sy * sy + sz * sz > limitSq) return false;

  const d1 = depth - 1;
  return bezier4Bounded(v0x, v0y, v0z, p01x, p01y, p01z, q01x, q01y, q01z, r01x, r01y, r01z, sx, sy, sz, limitSq, d1)
    && bezier4Bounded(sx, sy, sz, r12x, r12y, r12z, q23x, q23y, q23z, p34x, p34y, p34z, v4x, v4y, v4z, limitSq, d1);
}

function quinticFeasible(p0, v0, a0, p1, v1, a1, dt, maxAccelSq, maxSpeedSq) {
  const t5 = dt * 0.2;
  const t2_20 = (dt * dt) * 0.05;
  const b0x = p0[0], b0y = p0[1], b0z = p0[2];
  const b1x = p0[0] + v0[0] * t5, b1y = p0[1] + v0[1] * t5, b1z = p0[2] + v0[2] * t5;
  const b2x = p0[0] + 2 * v0[0] * t5 + a0[0] * t2_20, b2y = p0[1] + 2 * v0[1] * t5 + a0[1] * t2_20, b2z = p0[2] + 2 * v0[2] * t5 + a0[2] * t2_20;
  const b3x = p1[0] - 2 * v1[0] * t5 + a1[0] * t2_20, b3y = p1[1] - 2 * v1[1] * t5 + a1[1] * t2_20, b3z = p1[2] - 2 * v1[2] * t5 + a1[2] * t2_20;
  const b4x = p1[0] - v1[0] * t5, b4y = p1[1] - v1[1] * t5, b4z = p1[2] - v1[2] * t5;
  const b5x = p1[0], b5y = p1[1], b5z = p1[2];

  const sv = 5 / dt;
  const v0x = (b1x - b0x) * sv, v0y = (b1y - b0y) * sv, v0z = (b1z - b0z) * sv;
  const v1x = (b2x - b1x) * sv, v1y = (b2y - b1y) * sv, v1z = (b2z - b1z) * sv;
  const v2x = (b3x - b2x) * sv, v2y = (b3y - b2y) * sv, v2z = (b3z - b2z) * sv;
  const v3x = (b4x - b3x) * sv, v3y = (b4y - b3y) * sv, v3z = (b4z - b3z) * sv;
  const v4x = (b5x - b4x) * sv, v4y = (b5y - b4y) * sv, v4z = (b5z - b4z) * sv;

  const sa = 4 / dt;
  const a0x = (v1x - v0x) * sa, a0y = (v1y - v0y) * sa, a0z = (v1z - v0z) * sa;
  if (a0x * a0x + a0y * a0y + a0z * a0z > maxAccelSq) return false;
  const a1x = (v2x - v1x) * sa, a1y = (v2y - v1y) * sa, a1z = (v2z - v1z) * sa;
  if (a1x * a1x + a1y * a1y + a1z * a1z > maxAccelSq) return false;
  const a2x = (v3x - v2x) * sa, a2y = (v3y - v2y) * sa, a2z = (v3z - v2z) * sa;
  if (a2x * a2x + a2y * a2y + a2z * a2z > maxAccelSq) return false;
  const a3x = (v4x - v3x) * sa, a3y = (v4y - v3y) * sa, a3z = (v4z - v3z) * sa;
  if (a3x * a3x + a3y * a3y + a3z * a3z > maxAccelSq) return false;

  if (maxSpeedSq == null) return true;
  if (
    v0x * v0x + v0y * v0y + v0z * v0z <= maxSpeedSq
    && v1x * v1x + v1y * v1y + v1z * v1z <= maxSpeedSq
    && v2x * v2x + v2y * v2y + v2z * v2z <= maxSpeedSq
    && v3x * v3x + v3y * v3y + v3z * v3z <= maxSpeedSq
    && v4x * v4x + v4y * v4y + v4z * v4z <= maxSpeedSq
  ) {
    return true;
  }
  return bezier4Bounded(v0x, v0y, v0z, v1x, v1y, v1z, v2x, v2y, v2z, v3x, v3y, v3z, v4x, v4y, v4z, maxSpeedSq, 5);
}

function fitSegmentDt(p0, v0, a0, p1, v1, a1, maxAccel, maxSpeed, minTurnDt = 0, durationScale = 1) {
  const d = dist3(p0, p1);
  if (d <= TINY && len3(v0[0], v0[1], v0[2]) <= TINY && len3(v1[0], v1[1], v1[2]) <= TINY) {
    return { ok: true, dt: minTurnDt };
  }
  const v0Mag = len3(v0[0], v0[1], v0[2]);
  const v1Mag = len3(v1[0], v1[1], v1[2]);
  const speedLim = maxSpeed != null ? maxSpeed * (1 + SPEED_TOL) : Infinity;
  if (maxSpeed != null && (v0Mag > speedLim || v1Mag > speedLim)) {
    return { ok: false, reason: `Endpoint speed exceeds maxSpeed (${Math.max(v0Mag, v1Mag).toFixed(2)} > ${maxSpeed}).` };
  }

  const maxAccelSq = maxAccel * maxAccel;
  const maxSpeedSq = maxSpeed != null ? speedLim * speedLim : null;
  const vChange = len3(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]);
  const loSpeed = maxSpeed ? d / maxSpeed : 0;
  let lo = Math.max(DEFAULTS.minSegmentTime * (d < 1e-3 ? 0.1 : 1), loSpeed, vChange / maxAccel * 0.5, Math.sqrt(Math.max(0, 10 * d / maxAccel)) * 0.2, minTurnDt);

  const ok = (dt) => quinticFeasible(p0, v0, a0, p1, v1, a1, dt, maxAccelSq, maxSpeedSq);

  if (ok(lo)) return { ok: true, dt: bestScale(lo, durationScale, ok) };

  // Scan geometrically from lo up to maxDtLimit to find the FIRST feasible bracket.
  let prevBad = lo;
  let firstGood = -1;
  let probe = lo;
  for (let i = 0; i < 32 && probe < DEFAULTS.maxDtLimit; i++) {
    probe = Math.min(DEFAULTS.maxDtLimit, Math.max(probe * 1.45, lo + (i + 1) * 0.5));
    if (ok(probe)) { firstGood = probe; break; }
    prevBad = probe;
  }
  if (firstGood < 0) {
    return { ok: false, reason: `Cannot satisfy acceleration/speed limits within ${DEFAULTS.maxDtLimit} s segment duration.` };
  }

  let a = prevBad;
  let b = firstGood;
  for (let i = 0; i < DEFAULTS.maxDurationIters; i++) {
    const mid = (a + b) * 0.5;
    if (ok(mid)) b = mid;
    else a = mid;
  }
  return { ok: true, dt: bestScale(b, durationScale, ok) };
}

function bestScale(dt, scale, ok) {
  if (scale > 1) {
    const scaled = dt * scale;
    if (scaled <= DEFAULTS.maxDtLimit && ok(scaled)) return scaled;
  }
  return dt;
}

function buildQuintic(pts, vStart, aStart, vEnd, aEnd, n0, endDirUnit, maxAccel, maxTurn, maxSpeed, speedCapScale = 1, durationScale = 1, useInteriorAccel = true) {
  const m = pts.length;
  const vels = new Array(m);
  const accs = new Array(m);
  vels[0] = cloneVec(vStart);
  accs[0] = cloneVec(aStart);
  vels[m - 1] = cloneVec(vEnd);
  accs[m - 1] = cloneVec(aEnd);

  let totalDist = 0;
  for (let i = 1; i < m; i++) totalDist += dist3(pts[i - 1], pts[i]);
  const vStartMag = len3(vStart[0], vStart[1], vStart[2]);
  const vEndMag = len3(vEnd[0], vEnd[1], vEnd[2]);
  const nomCruise = Math.max(
    vStartMag * 0.5,
    vEndMag,
    Math.sqrt(maxAccel * Math.max(1, totalDist) * DEFAULTS.cruiseAccelFactor),
  );
  const vLimit = (maxSpeed != null ? Math.min(nomCruise, maxSpeed * 0.88) : nomCruise) * speedCapScale;

  for (let i = 1; i < m - 1; i++) {
    const dIn = dist3(pts[i - 1], pts[i]);
    const dOut = dist3(pts[i], pts[i + 1]);
    const uIn = norm3([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]]);
    const uOut = norm3([pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]]);
    const bis = norm3([uIn[0] + uOut[0], uIn[1] + uOut[1], uIn[2] + uOut[2]], uOut);
    const cosAng = Math.max(-1, Math.min(1, dot3(uIn[0], uIn[1], uIn[2], uOut[0], uOut[1], uOut[2])));
    const turnFactor = Math.max(0.18, Math.sqrt((1 + cosAng) * 0.5));
    const localDist = Math.min(dIn, dOut);
    const sp = Math.min(vLimit * turnFactor, Math.sqrt(maxAccel * Math.max(0.5, localDist) * 0.55));
    vels[i] = [bis[0] * sp, bis[1] * sp, bis[2] * sp];
    if (useInteriorAccel) {
      const curveDir = [uOut[0] - uIn[0], uOut[1] - uIn[1], uOut[2] - uIn[2]];
      const curveMag = len3(curveDir[0], curveDir[1], curveDir[2]);
      if (curveMag > 1e-4 && localDist > 1e-3) {
        const aMag = Math.min(maxAccel * DEFAULTS.knotAccelShare, (sp * sp * curveMag) / Math.max(1, localDist));
        accs[i] = [(curveDir[0] / curveMag) * aMag, (curveDir[1] / curveMag) * aMag, (curveDir[2] / curveMag) * aMag];
      } else {
        accs[i] = [0, 0, 0];
      }
    } else {
      accs[i] = [0, 0, 0];
    }
  }

  const segs = new Array(m - 1);
  let tCur = 0;
  for (let i = 0; i < m - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const v0 = vels[i];
    const a0 = accs[i];
    const v1 = vels[i + 1];
    const a1 = accs[i + 1];
    const chordDir = norm3([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], n0);
    const dirA = i === 0 ? n0 : norm3(v0, chordDir);
    const dirB = i === m - 2 && endDirUnit ? endDirUnit : norm3(v1, chordDir);
    const turnNeed = angleBetween(dirA, chordDir) * (i === 0 ? 0.5 : 0.35) + angleBetween(chordDir, dirB) * (i === m - 2 && endDirUnit ? 1 : 0.35);
    const minTurnDt = turnNeed > 1e-4 ? (turnNeed / maxTurn) * DEFAULTS.maxTurnTimeFactor : 0;

    const fitted = fitSegmentDt(p0, v0, a0, p1, v1, a1, maxAccel, maxSpeed, minTurnDt, durationScale);
    if (!fitted.ok) {
      // Restart cleanly with zero interior accelerations so C2 continuity holds across every knot.
      if (useInteriorAccel && m > 2) {
        return buildQuintic(pts, vStart, aStart, vEnd, aEnd, n0, endDirUnit, maxAccel, maxTurn, maxSpeed, speedCapScale, durationScale, false);
      }
      return { ok: false, reason: fitted.reason };
    }

    const dt = fitted.dt;
    segs[i] = {
      t0: tCur,
      t1: tCur + dt,
      dt,
      p0, v0, a0: accs[i], p1, v1, a1: accs[i + 1],
      dx: p1[0] - p0[0],
      dy: p1[1] - p0[1],
      dz: p1[2] - p0[2],
    };
    tCur += dt;
  }
  return { ok: true, segs, duration: tCur, vels, accs, pts };
}

// Quintic Hermite basis evaluation on u in [0, 1].
function evalSegPos(s, u, out) {
  const dt = s.dt;
  const u2 = u * u;
  const u3 = u2 * u;
  const u4 = u3 * u;
  const u5 = u4 * u;
  const h0 = 1 - 10 * u3 + 15 * u4 - 6 * u5;
  const h1 = (u - 6 * u3 + 8 * u4 - 3 * u5) * dt;
  const h2 = (0.5 * u2 - 1.5 * u3 + 1.5 * u4 - 0.5 * u5) * dt * dt;
  const h3 = 10 * u3 - 15 * u4 + 6 * u5;
  const h4 = (-4 * u3 + 7 * u4 - 3 * u5) * dt;
  const h5 = (0.5 * u3 - u4 + 0.5 * u5) * dt * dt;
  out[0] = h0 * s.p0[0] + h1 * s.v0[0] + h2 * s.a0[0] + h3 * s.p1[0] + h4 * s.v1[0] + h5 * s.a1[0];
  out[1] = h0 * s.p0[1] + h1 * s.v0[1] + h2 * s.a0[1] + h3 * s.p1[1] + h4 * s.v1[1] + h5 * s.a1[1];
  out[2] = h0 * s.p0[2] + h1 * s.v0[2] + h2 * s.a0[2] + h3 * s.p1[2] + h4 * s.v1[2] + h5 * s.a1[2];
}

function evalSegKin(s, u) {
  const dt = s.dt;
  if (dt <= TINY) {
    return { p: cloneVec(s.p1), v: cloneVec(s.v1), a: cloneVec(s.a1) };
  }
  const u2 = u * u;
  const u3 = u2 * u;
  const u4 = u3 * u;
  const u5 = u4 * u;
  const dt2 = dt * dt;
  const inv = 1 / dt;
  const inv2 = inv * inv;

  const h0 = 1 - 10 * u3 + 15 * u4 - 6 * u5;
  const h1 = (u - 6 * u3 + 8 * u4 - 3 * u5) * dt;
  const h2 = (0.5 * u2 - 1.5 * u3 + 1.5 * u4 - 0.5 * u5) * dt2;
  const h3 = 10 * u3 - 15 * u4 + 6 * u5;
  const h4 = (-4 * u3 + 7 * u4 - 3 * u5) * dt;
  const h5 = (0.5 * u3 - u4 + 0.5 * u5) * dt2;

  const px = h0 * s.p0[0] + h1 * s.v0[0] + h2 * s.a0[0] + h3 * s.p1[0] + h4 * s.v1[0] + h5 * s.a1[0];
  const py = h0 * s.p0[1] + h1 * s.v0[1] + h2 * s.a0[1] + h3 * s.p1[1] + h4 * s.v1[1] + h5 * s.a1[1];
  const pz = h0 * s.p0[2] + h1 * s.v0[2] + h2 * s.a0[2] + h3 * s.p1[2] + h4 * s.v1[2] + h5 * s.a1[2];

  const dh0 = (-30 * u2 + 60 * u3 - 30 * u4) * inv;
  const dh1 = 1 - 18 * u2 + 32 * u3 - 15 * u4;
  const dh2 = (u - 4.5 * u2 + 6 * u3 - 2.5 * u4) * dt;
  const dh3 = -dh0;
  const dh4 = -12 * u2 + 28 * u3 - 15 * u4;
  const dh5 = (1.5 * u2 - 4 * u3 + 2.5 * u4) * dt;

  const vx = dh0 * s.p0[0] + dh1 * s.v0[0] + dh2 * s.a0[0] + dh3 * s.p1[0] + dh4 * s.v1[0] + dh5 * s.a1[0];
  const vy = dh0 * s.p0[1] + dh1 * s.v0[1] + dh2 * s.a0[1] + dh3 * s.p1[1] + dh4 * s.v1[1] + dh5 * s.a1[1];
  const vz = dh0 * s.p0[2] + dh1 * s.v0[2] + dh2 * s.a0[2] + dh3 * s.p1[2] + dh4 * s.v1[2] + dh5 * s.a1[2];

  const ddh0 = (-60 * u + 180 * u2 - 120 * u3) * inv2;
  const ddh1 = (-36 * u + 96 * u2 - 60 * u3) * inv;
  const ddh2 = 1 - 9 * u + 18 * u2 - 10 * u3;
  const ddh3 = -ddh0;
  const ddh4 = (-24 * u + 84 * u2 - 60 * u3) * inv;
  const ddh5 = 3 * u - 12 * u2 + 10 * u3;

  const ax = ddh0 * s.p0[0] + ddh1 * s.v0[0] + ddh2 * s.a0[0] + ddh3 * s.p1[0] + ddh4 * s.v1[0] + ddh5 * s.a1[0];
  const ay = ddh0 * s.p0[1] + ddh1 * s.v0[1] + ddh2 * s.a0[1] + ddh3 * s.p1[1] + ddh4 * s.v1[1] + ddh5 * s.a1[1];
  const az = ddh0 * s.p0[2] + ddh1 * s.v0[2] + ddh2 * s.a0[2] + ddh3 * s.p1[2] + ddh4 * s.v1[2] + ddh5 * s.a1[2];

  return { p: [px, py, pz], v: [vx, vy, vz], a: [ax, ay, az] };
}

function subChordClear(s, pack, i, radI, maxAccel, u0, u1, t0, t1, p0x, p0y, p0z, p1x, p1y, p1z, depth, outHit, midBuf) {
  const dtSub = t1 - t0;
  const sag = (maxAccel * dtSub * dtSub) * 0.125;
  const rPad = radI + sag;
  const sx = p1x - p0x;
  const sy = p1y - p0y;
  const sz = p1z - p0z;
  const rx = p0x - (pack.bx[i] + pack.bvx[i] * t0);
  const ry = p0y - (pack.by[i] + pack.bvy[i] * t0);
  const rz = p0z - (pack.bz[i] + pack.bvz[i] * t0);
  const wx = sx - pack.bvx[i] * dtSub;
  const wy = sy - pack.bvy[i] * dtSub;
  const wz = sz - pack.bvz[i] * dtSub;
  const ww = wx * wx + wy * wy + wz * wz;
  let uu = ww > TINY ? -(rx * wx + ry * wy + rz * wz) / ww : 0;
  if (uu < 0) uu = 0;
  else if (uu > 1) uu = 1;
  const dx = rx + wx * uu;
  const dy = ry + wy * uu;
  const dz = rz + wz * uu;
  const d2 = dx * dx + dy * dy + dz * dz;
  if (d2 >= rPad * rPad) return true;
  if (d2 < radI * radI || depth >= 12 || sag < 1e-4) {
    outHit.t = t0 + dtSub * uu;
    outHit.pos = [p0x + sx * uu, p0y + sy * uu, p0z + sz * uu];
    outHit.gap = Math.sqrt(d2) - radI;
    return false;
  }
  const uMid = (u0 + u1) * 0.5;
  const tMid = (t0 + t1) * 0.5;
  evalSegPos(s, uMid, midBuf);
  const mx = midBuf[0];
  const my = midBuf[1];
  const mz = midBuf[2];
  return subChordClear(s, pack, i, radI, maxAccel, u0, uMid, t0, tMid, p0x, p0y, p0z, mx, my, mz, depth + 1, outHit, midBuf)
    && subChordClear(s, pack, i, radI, maxAccel, uMid, u1, tMid, t1, mx, my, mz, p1x, p1y, p1z, depth + 1, outHit, midBuf);
}

// Conservative curve clearance check: inflates each sub-chord radius by exact curve-to-chord deviation bound maxAccel * h^2 / 8.
function firstCurveHit(segs, pack, list, maxAccel, useHard = false) {
  const rad = useHard ? pack.bHard : pack.bSoft;
  const tmp = [0, 0, 0];
  const prev = [0, 0, 0];
  const midBuf = [0, 0, 0];
  const hitInfo = { t: 0, pos: null, gap: 0 };
  for (let si = 0; si < segs.length; si++) {
    const s = segs[si];
    if (s.dt <= TINY) continue;
    const neededBySag = Math.ceil(s.dt * Math.sqrt(maxAccel / (8 * DEFAULTS.sagBudgetMax)));
    const segLen = Math.sqrt(s.dx * s.dx + s.dy * s.dy + s.dz * s.dz) + (len3(s.v0[0], s.v0[1], s.v0[2]) + len3(s.v1[0], s.v1[1], s.v1[2])) * s.dt * 0.25;
    const neededByLen = Math.ceil(segLen / 4);
    const steps = Math.max(DEFAULTS.curveSamplesMin, Math.min(DEFAULTS.curveSamplesMax, Math.max(neededBySag, neededByLen)));
    const h = s.dt / steps;
    const sagPad = (maxAccel * h * h) * 0.125;
    const vPad = (len3(s.v0[0], s.v0[1], s.v0[2]) + len3(s.v1[0], s.v1[1], s.v1[2])) * s.dt * 0.5 + (maxAccel * s.dt * s.dt) * 0.125;
    const minX = Math.min(s.p0[0], s.p1[0]) - vPad;
    const maxX = Math.max(s.p0[0], s.p1[0]) + vPad;
    const minY = Math.min(s.p0[1], s.p1[1]) - vPad;
    const maxY = Math.max(s.p0[1], s.p1[1]) + vPad;
    const minZ = Math.min(s.p0[2], s.p1[2]) - vPad;
    const maxZ = Math.max(s.p0[2], s.p1[2]) + vPad;
    const segList = [];
    for (let li = 0; li < list.length; li++) {
      const i = list[li];
      const r = rad[i] + sagPad;
      const x0 = pack.bx[i] + pack.bvx[i] * s.t0;
      const y0 = pack.by[i] + pack.bvy[i] * s.t0;
      const z0 = pack.bz[i] + pack.bvz[i] * s.t0;
      const x1 = pack.bx[i] + pack.bvx[i] * s.t1;
      const y1 = pack.by[i] + pack.bvy[i] * s.t1;
      const z1 = pack.bz[i] + pack.bvz[i] * s.t1;
      if (Math.max(x0, x1) + r < minX || Math.min(x0, x1) - r > maxX) continue;
      if (Math.max(y0, y1) + r < minY || Math.min(y0, y1) - r > maxY) continue;
      if (Math.max(z0, z1) + r < minZ || Math.min(z0, z1) - r > maxZ) continue;
      segList.push(i);
    }
    if (!segList.length) continue;
    evalSegPos(s, 0, prev);
    for (let k = 1; k <= steps; k++) {
      const u0 = (k - 1) / steps;
      const u = k / steps;
      const t0 = s.t0 + u0 * s.dt;
      const t1 = s.t0 + u * s.dt;
      const dtSub = t1 - t0;
      evalSegPos(s, u, tmp);
      const px = prev[0]; const py = prev[1]; const pz = prev[2];
      const sx = tmp[0] - px; const sy = tmp[1] - py; const sz = tmp[2] - pz;
      for (let li = 0; li < segList.length; li++) {
        const i = segList[li];
        const r = rad[i] + sagPad;
        const rx = px - (pack.bx[i] + pack.bvx[i] * t0);
        const ry = py - (pack.by[i] + pack.bvy[i] * t0);
        const rz = pz - (pack.bz[i] + pack.bvz[i] * t0);
        const wx = sx - pack.bvx[i] * dtSub;
        const wy = sy - pack.bvy[i] * dtSub;
        const wz = sz - pack.bvz[i] * dtSub;
        const ww = wx * wx + wy * wy + wz * wz;
        let uu = ww > TINY ? -(rx * wx + ry * wy + rz * wz) / ww : 0;
        if (uu < 0) uu = 0;
        else if (uu > 1) uu = 1;
        const dx = rx + wx * uu;
        const dy = ry + wy * uu;
        const dz = rz + wz * uu;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < r * r) {
          if (d2 >= rad[i] * rad[i]) {
            const uMid = (u0 + u) * 0.5;
            const tMid = (t0 + t1) * 0.5;
            evalSegPos(s, uMid, midBuf);
            const mx = midBuf[0];
            const my = midBuf[1];
            const mz = midBuf[2];
            if (
              subChordClear(s, pack, i, rad[i], maxAccel, u0, uMid, t0, tMid, px, py, pz, mx, my, mz, 1, hitInfo, midBuf)
              && subChordClear(s, pack, i, rad[i], maxAccel, uMid, u, tMid, t1, mx, my, mz, tmp[0], tmp[1], tmp[2], 1, hitInfo, midBuf)
            ) {
              continue;
            }
          }
          return {
            segIdx: si,
            bodyIdx: i,
            t: d2 < rad[i] * rad[i] ? t0 + dtSub * uu : hitInfo.t,
            pos: d2 < rad[i] * rad[i] ? [px + sx * uu, py + sy * uu, pz + sz * uu] : hitInfo.pos,
            gap: d2 < rad[i] * rad[i] ? Math.sqrt(d2) - rad[i] : hitInfo.gap,
          };
        }
      }
      prev[0] = tmp[0]; prev[1] = tmp[1]; prev[2] = tmp[2];
    }
  }
  return null;
}

// Check moving bodies against a fixed parked ship position over [tA, tB] (for in-place turns).
function stationaryTurnHit(pack, pos, tA, tB) {
  if (tB <= tA) return null;
  return firstSegHit(pack, allIndices(pack.n), pos, pos, tA, tB, true);
}

// ---- Precomputed attitude table with exact |w(t)| <= maxTurn guarantee
function buildAttitude(segs, n0, up0, maxAccel, maxTurn, endDir, endSpeed) {
  const startN = norm3(n0);
  const startUp = orthoUp(up0, startN);
  const times = [0];
  const ns = [startN];
  const ups = [startUp];
  const axes = [];
  const angles = [];

  const totalT = segs.length ? segs[segs.length - 1].t1 : 0;
  let curN = startN;
  let curUp = startUp;
  let curT = 0;

  for (let si = 0; si < segs.length; si++) {
    const s = segs[si];
    if (s.dt <= TINY) continue;
    const estSteps = Math.max(
      DEFAULTS.attitudeStepsPerSeg,
      Math.ceil((maxTurn * s.dt) / DEFAULTS.attitudeMaxAngleStep),
    );
    const steps = Math.min(estSteps, 64);
    for (let k = 1; k <= steps; k++) {
      const u = k / steps;
      const t = s.t0 + u * s.dt;
      const dt = t - curT;
      if (dt <= TINY) continue;
      const kin = evalSegKin(s, u);
      const aMag = len3(kin.a[0], kin.a[1], kin.a[2]);
      const vMag = len3(kin.v[0], kin.v[1], kin.v[2]);

      let want = curN;
      if (endDir && totalT - t <= Math.max(0.5, (Math.PI / maxTurn) * 1.15)) {
        want = endDir;
      } else if (aMag > maxAccel * DEFAULTS.thrustBlendThreshold) {
        const ua = [kin.a[0] / aMag, kin.a[1] / aMag, kin.a[2] / aMag];
        if (vMag > 1e-4) {
          const uv = [kin.v[0] / vMag, kin.v[1] / vMag, kin.v[2] / vMag];
          const wA = Math.min(0.85, aMag / maxAccel);
          want = norm3([ua[0] * wA + uv[0] * (1 - wA), ua[1] * wA + uv[1] * (1 - wA), ua[2] * wA + uv[2] * (1 - wA)], ua);
        } else {
          want = ua;
        }
      } else if (vMag > 1e-4) {
        want = [kin.v[0] / vMag, kin.v[1] / vMag, kin.v[2] / vMag];
      }

      const fullAng = angleBetween(curN, want);
      const stepAng = Math.min(fullAng, maxTurn * dt);
      const axis = fullAng < 1e-7 || Math.PI - fullAng < 1e-5 ? curUp : norm3(cross3(curN, want), curUp);
      const nextN = stepAng > 1e-9 ? norm3(rotateAround(curN, axis, stepAng), curN) : curN;
      const nextUp = stepAng > 1e-9 ? orthoUp(rotateAround(curUp, axis, stepAng), nextN) : curUp;
      times.push(t);
      ns.push(nextN);
      ups.push(nextUp);
      axes.push(axis);
      angles.push(stepAng);
      curN = nextN;
      curUp = nextUp;
      curT = t;
    }
  }

  // If resting at arrival and endDir wasn't reached yet, append a smooth in-place turn at maxTurn.
  let extraTurnTime = 0;
  let reachedEndDir = !endDir;
  if (endDir) {
    const rem = angleBetween(curN, endDir);
    if (rem <= 1e-4) {
      reachedEndDir = true;
    } else if (endSpeed <= EPS) {
      extraTurnTime = rem / maxTurn;
      const axis = Math.PI - rem < 1e-5 ? curUp : norm3(cross3(curN, endDir), curUp);
      const nextN = norm3(rotateAround(curN, axis, rem), endDir);
      const nextUp = orthoUp(rotateAround(curUp, axis, rem), nextN);
      times.push(curT + extraTurnTime);
      ns.push(nextN);
      ups.push(nextUp);
      axes.push(axis);
      angles.push(rem);
      reachedEndDir = true;
    }
  }

  return { times, ns, ups, axes, angles, extraTurnTime, reachedEndDir };
}

function evalAttitude(att, tRel) {
  const { times, ns, ups, axes, angles } = att;
  const last = times.length - 1;
  if (last === 0 || tRel <= 0) {
    return { n: cloneVec(ns[0]), up: cloneVec(ups[0]), w: [0, 0, 0] };
  }
  if (tRel >= times[last]) {
    return { n: cloneVec(ns[last]), up: cloneVec(ups[last]), w: [0, 0, 0] };
  }
  let lo = 0;
  let hi = last - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (times[mid] <= tRel) lo = mid;
    else hi = mid - 1;
  }
  const t0 = times[lo];
  const dt = times[lo + 1] - t0;
  const f = dt > TINY ? (tRel - t0) / dt : 0;
  const ang = angles[lo];
  const axis = axes[lo];
  const subAng = ang * f;
  const n = subAng > 1e-12 ? rotateAround(ns[lo], axis, subAng) : cloneVec(ns[lo]);
  const up = subAng > 1e-12 ? rotateAround(ups[lo], axis, subAng) : cloneVec(ups[lo]);
  const rate = dt > TINY ? ang / dt : 0;
  return { n, up, w: [axis[0] * rate, axis[1] * rate, axis[2] * rate] };
}

function pushAwayFromBody(pack, i, pos, t, useHard, scale = 1.25) {
  const cx = pack.bx[i] + pack.bvx[i] * t;
  const cy = pack.by[i] + pack.bvy[i] * t;
  const cz = pack.bz[i] + pack.bvz[i] * t;
  let dx = pos[0] - cx;
  let dy = pos[1] - cy;
  let dz = pos[2] - cz;
  let l = Math.hypot(dx, dy, dz);
  if (l < 1e-6) { dx = 0; dy = 1; dz = 0; l = 1; }
  const targetR = (useHard ? pack.bHard[i] + DEFAULTS.escapeEps * 2 : Math.max(pack.bSoft[i], pack.bClear[i])) * scale;
  return [cx + (dx / l) * targetR, cy + (dy / l) * targetR, cz + (dz / l) * targetR];
}

function reconstructBodies(pack, radius, bodyIds) {
  const out = new Array(pack.n);
  for (let i = 0; i < pack.n; i++) {
    const b = {
      p: [pack.bx[i], pack.by[i], pack.bz[i]],
      r: pack.bHard[i] - radius,
      margin: pack.bClear[i] - pack.bHard[i],
    };
    if (bodyIds[i] != null) b.id = bodyIds[i];
    if (pack.bMoving[i]) b.v = [pack.bvx[i], pack.bvy[i], pack.bvz[i]];
    out[i] = b;
  }
  return out;
}

// Shared replan helper guaranteeing consistent bodiesAtNow handling across stationary and moving paths.
function makeReplanner(atFn, baseParams, goal) {
  return (tNow, newBodies, overrides = {}) => {
    const cur = atFn(tNow);
    const { bodiesAtNow = true, ...rest } = overrides;
    const dtShift = tNow - baseParams.t0;
    const useOriginal = newBodies === undefined;
    const srcBodies = useOriginal ? reconstructBodies(baseParams.pack, baseParams.radius, baseParams.bodyIds) : newBodies;
    if (!Array.isArray(srcBodies)) {
      return { ok: false, reason: 'replan bodies must be an array.' };
    }
    const advance = useOriginal || !bodiesAtNow;
    let shifted = srcBodies;
    if (advance) {
      shifted = new Array(srcBodies.length);
      for (let i = 0; i < srcBodies.length; i++) {
        const b = srcBodies[i];
        if (!b || !isVec3(b.p) || (b.v != null && !isVec3(b.v))) {
          return { ok: false, reason: `Invalid body at index ${i}.` };
        }
        shifted[i] = b.v ? { ...b, p: [b.p[0] + b.v[0] * dtShift, b.p[1] + b.v[1] * dtShift, b.p[2] + b.v[2] * dtShift] } : b;
      }
    }
    return planPath({
      p: cur.p,
      v: cur.v,
      a: cur.a,
      n: cur.n,
      up: cur.up,
      maxAccel: baseParams.maxAccel,
      maxTurn: baseParams.maxTurn,
      maxSpeed: baseParams.maxSpeed,
      radius: baseParams.radius,
      margin: baseParams.margin,
      to: goal,
      endSpeed: baseParams.endSpeed,
      endDir: baseParams.endDir,
      bodies: shifted,
      t0: tNow,
      seed: baseParams.seed,
      ...rest,
    });
  };
}

// ---- Public API
export function planPath(input) {
  if (!input || typeof input !== 'object') return { ok: false, reason: 'Missing path input.' };
  const {
    p, v = [0, 0, 0], a = [0, 0, 0], n = [1, 0, 0], up = [0, 1, 0],
    maxAccel, maxTurn, maxSpeed = null,
    radius = 0, margin = DEFAULTS.clearanceMargin,
    to, endSpeed = 0, endDir = null,
    bodies = [], t0 = 0, seed = 1,
  } = input;

  if (!isVec3(p) || !isVec3(v) || !isVec3(a) || !isVec3(n) || !isVec3(up) || !isVec3(to)) {
    return { ok: false, reason: 'Position, velocity, acceleration, heading, up, and destination must be finite 3D vectors.' };
  }
  if (len3(n[0], n[1], n[2]) <= TINY) return { ok: false, reason: 'Heading vector n must be non-zero.' };
  if (endDir != null && (!isVec3(endDir) || len3(endDir[0], endDir[1], endDir[2]) <= TINY)) {
    return { ok: false, reason: 'endDir must be a non-zero finite 3D vector.' };
  }
  if (!Number.isFinite(maxAccel) || maxAccel <= 0) return { ok: false, reason: 'maxAccel must be a positive finite number.' };
  if (!Number.isFinite(maxTurn) || maxTurn <= 0) return { ok: false, reason: 'maxTurn must be a positive finite number.' };
  if (maxSpeed != null && (!Number.isFinite(maxSpeed) || maxSpeed <= 0)) return { ok: false, reason: 'maxSpeed must be a positive finite number.' };
  if (!Number.isFinite(radius) || radius < 0) return { ok: false, reason: 'radius must be a non-negative finite number.' };
  if (!Number.isFinite(margin) || margin < 0) return { ok: false, reason: 'margin must be a non-negative finite number.' };
  if (!Number.isFinite(endSpeed) || endSpeed < 0) return { ok: false, reason: 'endSpeed must be a non-negative finite number.' };
  if (maxSpeed != null && endSpeed > maxSpeed * (1 + SPEED_TOL)) return { ok: false, reason: 'endSpeed exceeds maxSpeed.' };
  if (!Number.isFinite(t0) || !Number.isFinite(seed)) return { ok: false, reason: 't0 and seed must be finite numbers.' };
  if (!Array.isArray(bodies)) return { ok: false, reason: 'bodies must be an array.' };

  const v0Mag = len3(v[0], v[1], v[2]);
  if (maxSpeed != null && v0Mag > maxSpeed * (1 + SPEED_TOL)) {
    return { ok: false, reason: `Initial speed exceeds maxSpeed (${v0Mag.toFixed(2)} > ${maxSpeed}).` };
  }

  const a0Mag = len3(a[0], a[1], a[2]);
  const aStart = a0Mag > maxAccel ? [a[0] * maxAccel / a0Mag, a[1] * maxAccel / a0Mag, a[2] * maxAccel / a0Mag] : cloneVec(a);

  const pack = packBodies(bodies, p, to, radius, margin, DEFAULTS.escapeEps);
  if (pack.error) return { ok: false, reason: pack.error };

  const p0 = cloneVec(p);
  const v0 = cloneVec(v);
  const n0 = norm3(n);
  const up0 = orthoUp(up, n0);
  const goal = cloneVec(to);
  const endDirUnit = endDir ? norm3(endDir) : null;
  const all = allIndices(pack.n);
  const directDist = dist3(p0, goal);
  const seedAngle = hashSeed(seed) * TAU;
  const bodyIds = bodies.map((b) => (b?.id != null ? String(b.id) : null));
  const baseParams = { maxAccel, maxTurn, maxSpeed, radius, margin, endSpeed, endDir: endDirUnit, pack, bodyIds, t0, seed };

  // Stationary case: smoothly rotate in place at maxTurn when endDir differs from current heading.
  if (directDist <= EPS && v0Mag <= EPS && endSpeed <= EPS) {
    const turnAng = endDirUnit ? angleBetween(n0, endDirUnit) : 0;
    const duration = turnAng > 1e-7 ? turnAng / maxTurn : 0;
    if (duration > 0) {
      const turnHit = stationaryTurnHit(pack, p0, 0, duration);
      if (turnHit) {
        return { ok: false, reason: `Destination unreachable: body ${pack.ids[turnHit.idx]} crosses ship during in-place turn at ${turnHit.t.toFixed(2)} s.` };
      }
    }
    const axis = turnAng > 1e-7 ? (Math.PI - turnAng < 1e-5 ? up0 : norm3(cross3(n0, endDirUnit), up0)) : up0;
    const attAt = (tRel) => {
      if (duration <= 0 || tRel <= 0) return { n: cloneVec(n0), up: cloneVec(up0), w: [0, 0, 0] };
      if (tRel >= duration) {
        const nf = norm3(rotateAround(n0, axis, turnAng), endDirUnit || n0);
        return { n: nf, up: orthoUp(rotateAround(up0, axis, turnAng), nf), w: [0, 0, 0] };
      }
      const ang = maxTurn * tRel;
      const nn = norm3(rotateAround(n0, axis, ang), n0);
      return { n: nn, up: orthoUp(rotateAround(up0, axis, ang), nn), w: [axis[0] * maxTurn, axis[1] * maxTurn, axis[2] * maxTurn] };
    };
    const at = (t) => {
      const aNow = attAt(t - t0);
      return { p: cloneVec(p0), v: [0, 0, 0], n: aNow.n, up: aNow.up, a: [0, 0, 0], thrust: [0, 0, 0], throttle: 0, w: aNow.w };
    };
    return {
      ok: true,
      t0,
      duration,
      reachedEndDir: true,
      waypoints: [cloneVec(p0)],
      segments: [],
      stats: { activeBodies: 0, totalBodies: pack.n, method: duration > 0 ? 'rotate-in-place' : 'stationary', refines: 0 },
      at,
      replan: makeReplanner(at, baseParams, goal),
    };
  }

  // Broad-phase corridor covering braking arc radius + obstacle detour pad.
  const estCruise = Math.max(v0Mag * 0.5, endSpeed, Math.sqrt(maxAccel * Math.max(1, directDist) * DEFAULTS.cruiseAccelFactor));
  const clampedCruise = maxSpeed != null ? Math.min(estCruise, maxSpeed) : estCruise;
  const tHorizon = Math.max(2, directDist / Math.max(clampedCruise * 0.55, 0.5) + (v0Mag + endSpeed) * 2 / maxAccel + 2);
  const brakeRad = (v0Mag * v0Mag) / (2 * maxAccel);
  const maxBodyClear = pack.n ? Math.max(...pack.bClear) : 0;
  const pad = Math.max(90, brakeRad * 1.2) + maxBodyClear * 2.2;
  const active = broadPhase(pack, p0, goal, pad, tHorizon);

  const makeVEnd = (curPts) => {
    if (endSpeed <= 0) return [0, 0, 0];
    const last = curPts[curPts.length - 1];
    const prev = curPts[curPts.length - 2] || p0;
    const dir = endDirUnit || norm3([last[0] - prev[0], last[1] - prev[1], last[2] - prev[2]], n0);
    return [dir[0] * endSpeed, dir[1] * endSpeed, dir[2] * endSpeed];
  };

  const zeroA = [0, 0, 0];
  let aInit = aStart;
  let accelReset = false;
  const fitWithFallback = (curPts, sScale, dScale, fallbackScale = sScale) => {
    let res = buildQuintic(curPts, v0, aInit, makeVEnd(curPts), zeroA, n0, endDirUnit, maxAccel, maxTurn, maxSpeed, sScale, dScale);
    if (!res.ok && (aInit[0] !== 0 || aInit[1] !== 0 || aInit[2] !== 0 || fallbackScale < sScale)) {
      res = buildQuintic(curPts, v0, zeroA, makeVEnd(curPts), zeroA, n0, endDirUnit, maxAccel, maxTurn, maxSpeed, fallbackScale, dScale);
      if (res.ok) {
        if (aInit[0] !== 0 || aInit[1] !== 0 || aInit[2] !== 0) accelReset = true;
        aInit = zeroA;
      }
    }
    return res;
  };

  const tryDelayedArrival = (curPts, sScale, hardMode) => {
    for (const df of DEFAULTS.arrivalDelayFactors) {
      const retry = fitWithFallback(curPts, sScale / Math.sqrt(df), df);
      if (!retry.ok) continue;
      if (pointClear(pack, all, goal[0], goal[1], goal[2], retry.duration, true) >= 0) continue;
      if (firstCurveHit(retry.segs, pack, all, maxAccel, hardMode)) continue;
      return retry;
    }
    return null;
  };

  // Phase 1: waypoint generation (no premature enclosure rejection — try planners first).
  const hint = v0Mag > 1e-3 ? v0 : up0;
  let method = 'direct';
  let useHard = false;
  let wp = deflectWaypoints(p0, goal, pack, active, tHorizon, hint, seedAngle, false);
  if (wp.ok) {
    method = wp.pts.length === 2 ? 'direct' : 'deflect';
  } else {
    wp = aStarWaypoints(p0, goal, pack, active, tHorizon, false, seedAngle);
    if (wp.ok) {
      method = 'astar';
    } else {
      useHard = true;
      wp = deflectWaypoints(p0, goal, pack, active, tHorizon, hint, seedAngle, true);
      if (wp.ok) {
        method = 'deflect-tight';
      } else {
        wp = aStarWaypoints(p0, goal, pack, active, tHorizon, true, seedAngle);
        if (wp.ok) {
          method = 'astar-tight';
        } else {
          const encGoal = diagnoseEnclosure(pack, all, goal);
          const encStart = diagnoseEnclosure(pack, all, p0);
          if (encGoal) return { ok: false, reason: `Destination unreachable: no route found within search limits; nearest blockers around destination (${encGoal.join(', ')}).` };
          if (encStart) return { ok: false, reason: `Start unreachable: no route found within search limits; nearest blockers around start (${encStart.join(', ')}).` };
          const names = wp.blockers.length ? wp.blockers.slice(0, 6).join(', ') : 'obstacle field';
          return { ok: false, reason: `Destination unreachable: no route found within search limits; blocked by ${names}.` };
        }
      }
    }
  }

  let pts = wp.pts;
  let fitted = fitWithFallback(pts, 1, 1, 0.7);
  if (!fitted.ok) return { ok: false, reason: fitted.reason };
  pts = fitted.pts;

  // Phase 2: verify actual C2 quintic curve with sag-inflated collision bounds against ALL bodies; refine if needed.
  let refines = 0;
  let clear = false;
  let lastHit = null;
  let speedScale = 1;
  for (let pass = 0; pass <= DEFAULTS.maxCurveRefines; pass++) {
    const hit = firstCurveHit(fitted.segs, pack, all, maxAccel, useHard);
    if (!hit) { clear = true; break; }
    lastHit = hit;

    // If a moving body temporarily occupies the destination at arrival time, try gently delayed arrivals first.
    const goalHit = pointClear(pack, all, goal[0], goal[1], goal[2], fitted.duration, true);
    if (goalHit >= 0 && pack.bMoving[goalHit]) {
      const delayed = tryDelayedArrival(pts, speedScale, true);
      if (delayed) {
        fitted = delayed;
        pts = delayed.pts;
        useHard = true;
        method += '-delayed';
        clear = true;
        break;
      }
    }

    if (pass === DEFAULTS.maxCurveRefines) break;
    refines++;

    const pushScale = 1.2 + pass * 0.25;
    let wpNew = pushAwayFromBody(pack, hit.bodyIdx, hit.pos, hit.t, useHard, pushScale);
    if (pointClear(pack, all, wpNew[0], wpNew[1], wpNew[2], hit.t, true) >= 0) {
      const seg = fitted.segs[hit.segIdx];
      const alt = pickDetourPoint(pack, all, hit.bodyIdx, seg.p0, seg.p1, seg.t0, seg.t1, hit.t, hint, seedAngle + pass * 0.7, true);
      if (alt) wpNew = alt;
    }
    const nextPts = pts.slice();
    const seg = fitted.segs[hit.segIdx];
    if (dist3(wpNew, seg.p0) > 1e-2 && dist3(wpNew, seg.p1) > 1e-2 && nextPts.length < 36) {
      nextPts.splice(hit.segIdx + 1, 0, wpNew);
    } else {
      speedScale *= 0.6;
    }
    if (pass >= 3) speedScale *= 0.75;
    const retry = fitWithFallback(nextPts, speedScale, 1);
    if (!retry.ok) break;
    fitted = retry;
    pts = retry.pts;
  }

  // If soft-margin checks failed (including routes from soft A*), accept if hard clearance passes or fall back to hard A*.
  if (!clear && !useHard) {
    if (!firstCurveHit(fitted.segs, pack, all, maxAccel, true)) {
      useHard = true;
      clear = true;
    } else {
      const fallback = aStarWaypoints(p0, goal, pack, active, fitted.duration || tHorizon, true, seedAngle);
      if (fallback.ok) {
        const fbPts = fallback.pts;
        for (const sScale of [0.65, 0.3]) {
          const retry = buildQuintic(fbPts, v0, zeroA, makeVEnd(fbPts), zeroA, n0, endDirUnit, maxAccel, maxTurn, maxSpeed, sScale, 1);
          if (!retry.ok) continue;
          const h = firstCurveHit(retry.segs, pack, all, maxAccel, true);
          if (!h) {
            if (aStart[0] !== 0 || aStart[1] !== 0 || aStart[2] !== 0) accelReset = true;
            fitted = retry;
            pts = retry.pts;
            useHard = true;
            clear = true;
            method = 'astar-refined';
            break;
          }
          lastHit = h;
        }
      }
    }
  }

  if (!clear) {
    const arrivalHit = pointClear(pack, all, goal[0], goal[1], goal[2], fitted.duration, true);
    if (arrivalHit >= 0 && pack.bMoving[arrivalHit]) {
      const delayed = tryDelayedArrival(pts, speedScale, true);
      if (delayed) {
        fitted = delayed;
        pts = delayed.pts;
        useHard = true;
        method += '-delayed';
        clear = true;
      } else {
        return { ok: false, reason: `Destination occupied by moving body ${pack.ids[arrivalHit]} at arrival time ${fitted.duration.toFixed(2)} s.` };
      }
    }
  }

  if (!clear) {
    const bName = lastHit ? pack.ids[lastHit.bodyIdx] : 'obstacle field';
    return { ok: false, reason: `Destination unreachable: curved trajectory cannot clear ${bName} within acceleration limits.` };
  }

  const segs = fitted.segs;
  if (segs.length && dist3(segs[segs.length - 1].p1, goal) > 1e-5) {
    return { ok: false, reason: 'Destination unreachable: internal spline endpoint mismatch.' };
  }
  const moveDuration = fitted.duration;
  const att = buildAttitude(segs, n0, up0, maxAccel, maxTurn, endDirUnit, endSpeed);
  const totalDuration = moveDuration + att.extraTurnTime;
  if (att.extraTurnTime > 0) {
    const turnHit = stationaryTurnHit(pack, goal, moveDuration, totalDuration);
    if (turnHit) {
      return { ok: false, reason: `Destination occupied by body ${pack.ids[turnHit.idx]} during final turn at ${turnHit.t.toFixed(2)} s.` };
    }
  }
  const vFinal = makeVEnd(pts);

  function at(t) {
    const tRel = t - t0;
    if (tRel <= 0) {
      const kin = segs.length ? evalSegKin(segs[0], 0) : { p: p0, v: v0, a: aStart };
      const aMag = len3(kin.a[0], kin.a[1], kin.a[2]);
      return {
        p: cloneVec(p0),
        v: cloneVec(v0),
        n: cloneVec(n0),
        up: cloneVec(up0),
        a: tRel === 0 ? cloneVec(kin.a) : [0, 0, 0],
        thrust: tRel === 0 && aMag > EPS ? [kin.a[0] / aMag, kin.a[1] / aMag, kin.a[2] / aMag] : [0, 0, 0],
        throttle: tRel === 0 ? Math.min(1, aMag / maxAccel) : 0,
        w: [0, 0, 0],
      };
    }
    if (tRel >= totalDuration) {
      const extra = tRel - totalDuration;
      const attEnd = evalAttitude(att, totalDuration);
      const px = goal[0] + vFinal[0] * extra;
      const py = goal[1] + vFinal[1] * extra;
      const pz = goal[2] + vFinal[2] * extra;
      const kin = segs.length && extra === 0 && att.extraTurnTime === 0 ? evalSegKin(segs[segs.length - 1], 1) : { a: [0, 0, 0] };
      const aMag = len3(kin.a[0], kin.a[1], kin.a[2]);
      return {
        p: [px, py, pz],
        v: cloneVec(vFinal),
        n: attEnd.n,
        up: attEnd.up,
        a: extra === 0 ? cloneVec(kin.a) : [0, 0, 0],
        thrust: extra === 0 && aMag > EPS ? [kin.a[0] / aMag, kin.a[1] / aMag, kin.a[2] / aMag] : [0, 0, 0],
        throttle: extra === 0 ? Math.min(1, aMag / maxAccel) : 0,
        w: [0, 0, 0],
      };
    }
    if (tRel >= moveDuration) {
      const attNow = evalAttitude(att, tRel);
      return {
        p: cloneVec(goal),
        v: [0, 0, 0],
        n: attNow.n,
        up: attNow.up,
        a: [0, 0, 0],
        thrust: [0, 0, 0],
        throttle: 0,
        w: attNow.w,
      };
    }

    let lo = 0;
    let hi = segs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (segs[mid].t1 < tRel) lo = mid + 1;
      else hi = mid;
    }
    const seg = segs[lo];
    const u = seg.dt > TINY ? (tRel - seg.t0) / seg.dt : 1;
    const kin = evalSegKin(seg, u);
    const attNow = evalAttitude(att, tRel);
    const aMag = len3(kin.a[0], kin.a[1], kin.a[2]);
    return {
      p: kin.p,
      v: kin.v,
      n: attNow.n,
      up: attNow.up,
      a: kin.a,
      thrust: aMag > EPS ? [kin.a[0] / aMag, kin.a[1] / aMag, kin.a[2] / aMag] : [0, 0, 0],
      throttle: Math.min(1, aMag / maxAccel),
      w: attNow.w,
    };
  }

  return {
    ok: true,
    t0,
    duration: totalDuration,
    reachedEndDir: att.reachedEndDir,
    // Return defensive copies so caller edits cannot corrupt verified trajectory data.
    waypoints: pts.map(cloneVec),
    segments: segs.map((s) => ({ t0: s.t0 + t0, t1: s.t1 + t0, p0: cloneVec(s.p0), p1: cloneVec(s.p1) })),
    stats: {
      activeBodies: active.length,
      totalBodies: pack.n,
      method,
      refines,
      attitudeKnots: att.times.length,
      usedHardClearance: useHard,
      accelReset,
      extraTurnTime: att.extraTurnTime,
    },
    at,
    replan: makeReplanner(at, baseParams, goal),
  };
}

export const samplePath = (path, t) => path.at(t);
