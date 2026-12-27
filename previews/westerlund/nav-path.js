// Smooth 3D flight paths with obstacle avoidance, acceleration/turn limits, moving bodies, and seamless replanning.
// Pure rules: no drawing, no three.js, no Math.random, no Date. Same seed and input give the exact same path.

export const DEFAULTS = {
  clearanceMargin: 4, // default extra meters around each body beyond body.r + ship radius
  detourScale: 1.18, // radial multiplier when placing a waypoint beside an intruding body
  maxDetourPasses: 14, // iterative segment-deflection passes before falling back to 3D visibility A*
  maxAStarNodes: 98, // cap on nodes in the bounded 3D visibility graph (start + goal + shell vertices)
  maxCurveRefines: 8, // maximum curve-clipping refinement iterations after Hermite fitting
  maxDurationIters: 26, // binary search iterations when fitting segment durations to acceleration limit
  minSegmentTime: 0.25, // minimum positive duration for a non-zero segment (s)
  attitudeStepsPerSeg: 8, // minimum heading knots per Hermite segment
  attitudeMaxAngleStep: 0.35, // target max radians per attitude knot interval
  escapeEps: 1e-4, // minimum physical gap kept above b.r + radius in crowded starts
  tangentDirs: 8, // candidate directions around a blocking body during deflection
  shellDirs: 6, // vertices generated per blocking body during bounded A* fallback
  shellPadFactor: 1.24, // shell radius multiplier for A* tangent nodes
  cruiseAccelFactor: 0.45, // nominal cruise speed scaling: sqrt(maxAccel * dist * factor)
  thrustBlendThreshold: 0.08, // fraction of maxAccel above which heading leans toward thrust vector
  curveSamplesMin: 12, // minimum body-check samples per cubic segment
  curveSamplesMax: 48, // maximum body-check samples per cubic segment
};

const EPS = 1e-9;
const TINY = 1e-12;
const TAU = Math.PI * 2;
const MAX_DT_GROW = 1e6;

// Deterministic unit directions for the bounded visibility-graph shell.
const SHELL_DIRS = [
  [1, 0, 0], [-1, 0, 0],
  [0, 1, 0], [0, -1, 0],
  [0, 0, 1], [0, 0, -1],
  [0.577350269, 0.577350269, 0.577350269],
  [-0.577350269, 0.577350269, 0.577350269],
  [0.577350269, -0.577350269, 0.577350269],
  [-0.577350269, -0.577350269, 0.577350269],
  [0.577350269, 0.577350269, -0.577350269],
  [-0.577350269, 0.577350269, -0.577350269],
  [0.577350269, -0.577350269, -0.577350269],
  [-0.577350269, -0.577350269, -0.577350269],
];

// ---- Pure vector helpers (small, inline-friendly)
const isVec3 = (v) => Array.isArray(v) && v.length === 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
const len3 = (x, y, z) => Math.hypot(x, y, z);
const dot3 = (ax, ay, az, bx, by, bz) => ax * bx + ay * by + az * bz;
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const hashSeed = (s) => {
  let x = (Math.imul(Math.floor(s) | 0, 1103515245) + 12345) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d) >>> 0;
  x ^= x >>> 15;
  return x / 4294967296;
};

function norm3(v, fallback = [1, 0, 0]) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > TINY ? [v[0] / l, v[1] / l, v[2] / l] : [fallback[0], fallback[1], fallback[2]];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function orthoUp(up, n) {
  const d = up[0] * n[0] + up[1] * n[1] + up[2] * n[2];
  let ux = up[0] - n[0] * d;
  let uy = up[1] - n[1] * d;
  let uz = up[2] - n[2] * d;
  let l = Math.hypot(ux, uy, uz);
  if (l < 1e-6) {
    const ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
    const rd = ref[0] * n[0] + ref[1] * n[1] + ref[2] * n[2];
    ux = ref[0] - n[0] * rd;
    uy = ref[1] - n[1] * rd;
    uz = ref[2] - n[2] * rd;
    l = Math.hypot(ux, uy, uz) || 1;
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
  let u = [hint[0] - d[0] * dot3(hint[0], hint[1], hint[2], d[0], d[1], d[2]),
    hint[1] - d[1] * dot3(hint[0], hint[1], hint[2], d[0], d[1], d[2]),
    hint[2] - d[2] * dot3(hint[0], hint[1], hint[2], d[0], d[1], d[2])];
  let ul = Math.hypot(u[0], u[1], u[2]);
  if (ul < 1e-6) {
    const ref = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    u = cross3(d, ref);
    ul = Math.hypot(u[0], u[1], u[2]) || 1;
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
  const bx = new Float64Array(n);
  const by = new Float64Array(n);
  const bz = new Float64Array(n);
  const bvx = new Float64Array(n);
  const bvy = new Float64Array(n);
  const bvz = new Float64Array(n);
  const bHard = new Float64Array(n);
  const bClear = new Float64Array(n);
  const bSoft = new Float64Array(n);
  const bMoving = new Uint8Array(n);
  const ids = new Array(n);

  for (let i = 0; i < n; i++) {
    const b = bodies[i];
    if (!b || !isVec3(b.p) || !Number.isFinite(b.r) || b.r < 0) {
      return { error: `Invalid body at index ${i}.` };
    }
    if (b.v != null && !isVec3(b.v)) {
      return { error: `Invalid velocity for body ${b.id ?? i}.` };
    }
    if (b.margin != null && (!Number.isFinite(b.margin) || b.margin < 0)) {
      return { error: `Invalid margin for body ${b.id ?? i}.` };
    }
    const px = b.p[0];
    const py = b.p[1];
    const pz = b.p[2];
    const vx = b.v ? b.v[0] : 0;
    const vy = b.v ? b.v[1] : 0;
    const vz = b.v ? b.v[2] : 0;
    const hard = b.r + radius;
    const clear = hard + (b.margin ?? margin);
    const id = b.id != null ? String(b.id) : `body-${i}`;
    bx[i] = px; by[i] = py; bz[i] = pz;
    bvx[i] = vx; bvy[i] = vy; bvz[i] = vz;
    bHard[i] = hard;
    bClear[i] = clear;
    bMoving[i] = (vx !== 0 || vy !== 0 || vz !== 0) ? 1 : 0;
    ids[i] = id;

    const d0 = len3(p0[0] - px, p0[1] - py, p0[2] - pz);
    if (d0 < hard - eps) {
      return { error: `Start position is inside body ${id} (distance ${d0.toFixed(2)} < ${hard.toFixed(2)}).` };
    }
    const d1Static = bMoving[i] ? Infinity : len3(to[0] - px, to[1] - py, to[2] - pz);
    if (!bMoving[i] && d1Static < hard - eps) {
      return { error: `Destination is inside body ${id} (distance ${d1Static.toFixed(2)} < ${hard.toFixed(2)}).` };
    }
    // In a tight crowded start/goal, keep physical clearance above hard radius while honoring full soft margin elsewhere.
    let soft = clear;
    if (d0 < clear) soft = Math.min(soft, Math.max(hard + eps, d0 - eps * 0.5));
    if (d1Static < clear) soft = Math.min(soft, Math.max(hard + eps, d1Static - eps * 0.5));
    bSoft[i] = Math.max(hard, soft);
  }

  return { n, bx, by, bz, bvx, bvy, bvz, bHard, bClear, bSoft, bMoving, ids };
}

// Minimum distance squared between moving segment A->B over [tA, tB] and body i.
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

function pointClear(pack, list, x, y, z, t, useHard) {
  const rad = useHard ? pack.bHard : pack.bSoft;
  for (let k = 0; k < list.length; k++) {
    const i = list[k];
    const r = rad[i];
    const dx = x - (pack.bx[i] + pack.bvx[i] * t);
    const dy = y - (pack.by[i] + pack.bvy[i] * t);
    const dz = z - (pack.bz[i] + pack.bvz[i] * t);
    if (dx * dx + dy * dy + dz * dz < r * r) return i;
  }
  return -1;
}

function firstSegHit(pack, list, a, b, tA, tB, useHard = false) {
  const rad = useHard ? pack.bHard : pack.bSoft;
  let bestIdx = -1;
  let bestU = Infinity;
  let bestT = tA;
  let bestGap = Infinity;
  for (let k = 0; k < list.length; k++) {
    const i = list[k];
    const r = rad[i];
    const cpa = segBodyCPA(pack, i, a[0], a[1], a[2], b[0], b[1], b[2], tA, tB);
    const d = Math.sqrt(cpa.d2);
    if (d < r) {
      const gap = d - r;
      if (cpa.u < bestU - 1e-6 || (Math.abs(cpa.u - bestU) <= 1e-6 && gap < bestGap)) {
        bestIdx = i;
        bestU = cpa.u;
        bestT = cpa.t;
        bestGap = gap;
      }
    }
  }
  return bestIdx >= 0 ? { idx: bestIdx, u: bestU, t: bestT, gap: bestGap } : null;
}

function segIsClear(pack, list, a, b, tA, tB, useHard = false) {
  const rad = useHard ? pack.bHard : pack.bSoft;
  for (let k = 0; k < list.length; k++) {
    const i = list[k];
    const r = rad[i];
    const cpa = segBodyCPA(pack, i, a[0], a[1], a[2], b[0], b[1], b[2], tA, tB);
    if (cpa.d2 < r * r) return false;
  }
  return true;
}

// Broad-phase filter: keep bodies that could interact with the corridor + detour margin over [0, tHorizon].
function broadPhase(pack, p0, to, pad, tHorizon) {
  const minX = Math.min(p0[0], to[0]) - pad;
  const maxX = Math.max(p0[0], to[0]) + pad;
  const minY = Math.min(p0[1], to[1]) - pad;
  const maxY = Math.max(p0[1], to[1]) + pad;
  const minZ = Math.min(p0[2], to[2]) - pad;
  const maxZ = Math.max(p0[2], to[2]) + pad;
  const out = [];
  for (let i = 0; i < pack.n; i++) {
    const r = pack.bClear[i];
    const x0 = pack.bx[i];
    const y0 = pack.by[i];
    const z0 = pack.bz[i];
    const x1 = x0 + pack.bvx[i] * tHorizon;
    const y1 = y0 + pack.bvy[i] * tHorizon;
    const z1 = z0 + pack.bvz[i] * tHorizon;
    if (Math.max(x0, x1) + r < minX || Math.min(x0, x1) - r > maxX) continue;
    if (Math.max(y0, y1) + r < minY || Math.min(y0, y1) - r > maxY) continue;
    if (Math.max(z0, z1) + r < minZ || Math.min(z0, z1) - r > maxZ) continue;
    out.push(i);
  }
  return out;
}

function allIndices(n) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = i;
  return out;
}

// Estimate proportional timestamps for waypoints along total estimated flight duration.
function waypointTimes(pts, totalTime) {
  const m = pts.length;
  const times = new Float64Array(m);
  if (m <= 1) return times;
  let sum = 0;
  for (let i = 1; i < m; i++) {
    const d = dist3(pts[i - 1], pts[i]);
    times[i] = sum + d;
    sum += d;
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

// Bounded 3D visibility-graph A* around blocking bodies for crowded fields and enclosure detection.
function aStarWaypoints(p0, to, pack, list, totalTime, useHard, seedAngle) {
  const directDist = dist3(p0, to);
  const midX = (p0[0] + to[0]) * 0.5;
  const midY = (p0[1] + to[1]) * 0.5;
  const midZ = (p0[2] + to[2]) * 0.5;

  // Sort candidate bodies by proximity to the direct segment so the node cap covers the actual obstruction.
  const ranked = list
    .map((i) => ({ i, c: segBodyCPA(pack, i, p0[0], p0[1], p0[2], to[0], to[1], to[2], 0, totalTime) }))
    .sort((a, b) => (a.c.d2 - pack.bClear[a.i] ** 2) - (b.c.d2 - pack.bClear[b.i] ** 2) || a.i - b.i);

  const nodes = [p0, to];
  const nodeT = [0, totalTime];
  const blockers = [];

  for (let r = 0; r < ranked.length && nodes.length < DEFAULTS.maxAStarNodes; r++) {
    const { i, c } = ranked[r];
    if (c.d2 > (directDist * 1.4 + pack.bClear[i] + 50) ** 2 && r >= 6) continue;
    blockers.push(pack.ids[i]);
    const tNode = c.t;
    const cx = pack.bx[i] + pack.bvx[i] * tNode;
    const cy = pack.by[i] + pack.bvy[i] * tNode;
    const cz = pack.bz[i] + pack.bvz[i] * tNode;
    const shellR = (useHard ? pack.bHard[i] + DEFAULTS.escapeEps * 2 : pack.bSoft[i]) * DEFAULTS.shellPadFactor;
    const dirsToUse = ranked.length <= 14 ? SHELL_DIRS.length : DEFAULTS.shellDirs;
    const [bu, bw] = perpBasis([to[0] - midX, to[1] - midY, to[2] - midZ], [0, 1, 0], seedAngle);
    for (let k = 0; k < dirsToUse && nodes.length < DEFAULTS.maxAStarNodes; k++) {
      const d0 = SHELL_DIRS[k];
      // Orient first 6 shell vertices deterministically relative to the path frame.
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
      // Approximate monotonic timestamp along path so moving bodies stay synchronized.
      const frac = directDist > TINY ? Math.max(0.05, Math.min(0.95, dist3(p0, [px, py, pz]) / (dist3(p0, [px, py, pz]) + dist3([px, py, pz], to)))) : 0.5;
      nodes.push([px, py, pz]);
      nodeT.push(totalTime * frac);
    }
  }

  const N = nodes.length;
  const gScore = new Float64Array(N).fill(Infinity);
  const fScore = new Float64Array(N).fill(Infinity);
  const cameFrom = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const open = [0];
  gScore[0] = 0;
  fScore[0] = directDist;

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
      return { ok: true, pts: shortcutWaypoints(path, pack, list, totalTime, useHard), blockers };
    }

    const a = nodes[cur];
    const tA = nodeT[cur];
    for (let nxt = 1; nxt < N; nxt++) {
      if (closed[nxt] || nxt === cur) continue;
      const b = nodes[nxt];
      const tB = nxt === 1 ? totalTime : nodeT[nxt];
      const d = dist3(a, b);
      const tentG = gScore[cur] + d;
      if (tentG >= gScore[nxt]) continue;
      const loT = Math.min(tA, tB);
      const hiT = Math.max(tA, tB);
      if (!segIsClear(pack, list, a, b, cur === 0 ? 0 : loT, nxt === 1 ? totalTime : hiT, useHard)) continue;
      cameFrom[nxt] = cur;
      gScore[nxt] = tentG;
      fScore[nxt] = tentG + dist3(b, to);
      open.push(nxt);
    }
  }

  return { ok: false, blockers };
}

// Check if goal is completely enclosed by static bodies on a tight surrounding shell.
function enclosedCheck(pack, list, p) {
  const probe = pack.n ? Math.max(...list.map((i) => (pack.bMoving[i] ? 0 : pack.bHard[i])), 1) : 1;
  const maxR = Math.min(probe * 4, 200);
  // Test rays from p in 14 deterministic directions to see if any exits unobstructed past maxR.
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

// ---- Cubic Hermite fitting with exact analytical acceleration cap:
// p''(u) is linear in u, so max_{u in [0,1]} |a(u)| = max(|a(0)|, |a(1)|) EXACTLY.
function hermiteAccBounds(p0, v0, p1, v1, dt) {
  const inv = 1 / dt;
  const inv2 = inv * inv;
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  // a(0) = (6*(p1-p0) - 4*v0*dt - 2*v1*dt) / dt^2
  const a0x = (6 * dx - (4 * v0[0] + 2 * v1[0]) * dt) * inv2;
  const a0y = (6 * dy - (4 * v0[1] + 2 * v1[1]) * dt) * inv2;
  const a0z = (6 * dz - (4 * v0[2] + 2 * v1[2]) * dt) * inv2;
  // a(1) = (-6*(p1-p0) + 2*v0*dt + 4*v1*dt) / dt^2
  const a1x = (-6 * dx + (2 * v0[0] + 4 * v1[0]) * dt) * inv2;
  const a1y = (-6 * dy + (2 * v0[1] + 4 * v1[1]) * dt) * inv2;
  const a1z = (-6 * dz + (2 * v0[2] + 4 * v1[2]) * dt) * inv2;
  return Math.max(len3(a0x, a0y, a0z), len3(a1x, a1y, a1z));
}

function hermiteMaxSpeed(p0, v0, p1, v1, dt) {
  const inv = 1 / dt;
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  let best = Math.max(len3(v0[0], v0[1], v0[2]), len3(v1[0], v1[1], v1[2]));
  // Sample 15 interior points on the quadratic velocity curve v(u).
  for (let s = 1; s < 16; s++) {
    const u = s / 16;
    const u2 = u * u;
    const c0 = (6 * u2 - 6 * u) * inv;
    const c1 = 3 * u2 - 4 * u + 1;
    const c2 = 3 * u2 - 2 * u;
    const vx = -c0 * dx + c1 * v0[0] + c2 * v1[0];
    const vy = -c0 * dy + c1 * v0[1] + c2 * v1[1];
    const vz = -c0 * dz + c1 * v0[2] + c2 * v1[2];
    const sp = len3(vx, vy, vz);
    if (sp > best) best = sp;
  }
  return best;
}

function fitSegmentDt(p0, v0, p1, v1, maxAccel, maxSpeed) {
  const d = dist3(p0, p1);
  if (d <= TINY && len3(v0[0], v0[1], v0[2]) <= TINY && len3(v1[0], v1[1], v1[2]) <= TINY) {
    return 0;
  }
  const vChange = len3(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]);
  const loSpeed = maxSpeed ? d / maxSpeed : 0;
  let lo = Math.max(DEFAULTS.minSegmentTime * (d < 1e-3 ? 0.1 : 1), loSpeed, vChange / maxAccel * 0.5, Math.sqrt(Math.max(0, 6 * d / maxAccel)) * 0.2);
  let hi = Math.max(lo, loSpeed + 1, Math.sqrt(Math.max(1, 6 * d / maxAccel)) * 2 + (len3(v0[0], v0[1], v0[2]) + len3(v1[0], v1[1], v1[2])) * 4 / maxAccel + 1);
  const ok = (dt) => {
    if (hermiteAccBounds(p0, v0, p1, v1, dt) > maxAccel) return false;
    if (maxSpeed && hermiteMaxSpeed(p0, v0, p1, v1, dt) > maxSpeed) return false;
    return true;
  };
  while (!ok(hi) && hi < MAX_DT_GROW) hi *= 2;
  if (!ok(hi)) return hi;
  // Shrink lo? Actually keep binary search safe if lo is already ok.
  if (ok(lo)) return lo;
  for (let i = 0; i < DEFAULTS.maxDurationIters; i++) {
    const mid = (lo + hi) * 0.5;
    if (ok(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

function buildHermite(pts, vStart, vEnd, maxAccel, maxSpeed, speedCapScale = 1) {
  const m = pts.length;
  const vels = new Array(m);
  vels[0] = [vStart[0], vStart[1], vStart[2]];
  vels[m - 1] = [vEnd[0], vEnd[1], vEnd[2]];

  const totalDist = (() => {
    let s = 0;
    for (let i = 1; i < m; i++) s += dist3(pts[i - 1], pts[i]);
    return s;
  })();
  const nomCruise = Math.max(
    len3(vStart[0], vStart[1], vStart[2]) * 0.5,
    len3(vEnd[0], vEnd[1], vEnd[2]),
    Math.sqrt(maxAccel * Math.max(1, totalDist) * DEFAULTS.cruiseAccelFactor),
  );
  const vLimit = (maxSpeed ? Math.min(nomCruise, maxSpeed) : nomCruise) * speedCapScale;

  for (let i = 1; i < m - 1; i++) {
    const dIn = dist3(pts[i - 1], pts[i]);
    const dOut = dist3(pts[i], pts[i + 1]);
    const uIn = norm3([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]]);
    const uOut = norm3([pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]]);
    const bis = norm3([uIn[0] + uOut[0], uIn[1] + uOut[1], uIn[2] + uOut[2]], uOut);
    const cosAng = Math.max(-1, Math.min(1, dot3(uIn[0], uIn[1], uIn[2], uOut[0], uOut[1], uOut[2])));
    const turnFactor = Math.max(0.2, Math.sqrt((1 + cosAng) * 0.5));
    const localDist = Math.min(dIn, dOut);
    const sp = Math.min(vLimit * turnFactor, Math.sqrt(maxAccel * Math.max(0.5, localDist) * 0.65));
    vels[i] = [bis[0] * sp, bis[1] * sp, bis[2] * sp];
  }

  const segs = new Array(m - 1);
  let tCur = 0;
  for (let i = 0; i < m - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const v0 = vels[i];
    const v1 = vels[i + 1];
    const dt = fitSegmentDt(p0, v0, p1, v1, maxAccel, maxSpeed);
    segs[i] = {
      t0: tCur,
      t1: tCur + dt,
      dt,
      p0, v0, p1, v1,
      dx: p1[0] - p0[0],
      dy: p1[1] - p0[1],
      dz: p1[2] - p0[2],
    };
    tCur += dt;
  }
  return { segs, duration: tCur, vels };
}

function evalSegPos(s, u, out) {
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = (u3 - 2 * u2 + u) * s.dt;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = (u3 - u2) * s.dt;
  out[0] = h00 * s.p0[0] + h10 * s.v0[0] + h01 * s.p1[0] + h11 * s.v1[0];
  out[1] = h00 * s.p0[1] + h10 * s.v0[1] + h01 * s.p1[1] + h11 * s.v1[1];
  out[2] = h00 * s.p0[2] + h10 * s.v0[2] + h01 * s.p1[2] + h11 * s.v1[2];
}

function evalSegKin(s, u) {
  const dt = s.dt;
  if (dt <= TINY) {
    return {
      p: [s.p1[0], s.p1[1], s.p1[2]],
      v: [s.v1[0], s.v1[1], s.v1[2]],
      a: [0, 0, 0],
    };
  }
  const u2 = u * u;
  const u3 = u2 * u;
  const inv = 1 / dt;
  const inv2 = inv * inv;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = (u3 - 2 * u2 + u) * dt;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = (u3 - u2) * dt;

  const px = h00 * s.p0[0] + h10 * s.v0[0] + h01 * s.p1[0] + h11 * s.v1[0];
  const py = h00 * s.p0[1] + h10 * s.v0[1] + h01 * s.p1[1] + h11 * s.v1[1];
  const pz = h00 * s.p0[2] + h10 * s.v0[2] + h01 * s.p1[2] + h11 * s.v1[2];

  const dh00 = (6 * u2 - 6 * u) * inv;
  const dh10 = 3 * u2 - 4 * u + 1;
  const dh01 = -dh00;
  const dh11 = 3 * u2 - 2 * u;
  const vx = dh00 * s.p0[0] + dh10 * s.v0[0] + dh01 * s.p1[0] + dh11 * s.v1[0];
  const vy = dh00 * s.p0[1] + dh10 * s.v0[1] + dh01 * s.p1[1] + dh11 * s.v1[1];
  const vz = dh00 * s.p0[2] + dh10 * s.v0[2] + dh01 * s.p1[2] + dh11 * s.v1[2];

  const ddh00 = (12 * u - 6) * inv2;
  const ddh10 = (6 * u - 4) * inv;
  const ddh01 = -ddh00;
  const ddh11 = (6 * u - 2) * inv;
  const ax = ddh00 * s.p0[0] + ddh10 * s.v0[0] + ddh01 * s.p1[0] + ddh11 * s.v1[0];
  const ay = ddh00 * s.p0[1] + ddh10 * s.v0[1] + ddh01 * s.p1[1] + ddh11 * s.v1[1];
  const az = ddh00 * s.p0[2] + ddh10 * s.v0[2] + ddh01 * s.p1[2] + ddh11 * s.v1[2];

  return { p: [px, py, pz], v: [vx, vy, vz], a: [ax, ay, az] };
}

// Verify cubic Hermite curve clearance across ALL bodies at exact timestamps.
function firstCurveHit(segs, pack, list, useHard = false) {
  const rad = useHard ? pack.bHard : pack.bSoft;
  const tmp = [0, 0, 0];
  const prev = [0, 0, 0];
  for (let si = 0; si < segs.length; si++) {
    const s = segs[si];
    const segLen = Math.hypot(s.dx, s.dy, s.dz) + (len3(s.v0[0], s.v0[1], s.v0[2]) + len3(s.v1[0], s.v1[1], s.v1[2])) * s.dt * 0.25;
    const steps = Math.max(DEFAULTS.curveSamplesMin, Math.min(DEFAULTS.curveSamplesMax, Math.ceil(segLen / 4)));
    evalSegPos(s, 0, prev);
    for (let k = 1; k <= steps; k++) {
      const u = k / steps;
      const t0 = s.t0 + ((k - 1) / steps) * s.dt;
      const t1 = s.t0 + u * s.dt;
      evalSegPos(s, u, tmp);
      for (let li = 0; li < list.length; li++) {
        const i = list[li];
        const r = rad[i];
        const cpa = segBodyCPA(pack, i, prev[0], prev[1], prev[2], tmp[0], tmp[1], tmp[2], t0, t1);
        if (cpa.d2 < r * r) {
          const hitPos = [
            prev[0] + (tmp[0] - prev[0]) * cpa.u,
            prev[1] + (tmp[1] - prev[1]) * cpa.u,
            prev[2] + (tmp[2] - prev[2]) * cpa.u,
          ];
          return { segIdx: si, bodyIdx: i, t: cpa.t, pos: hitPos, gap: Math.sqrt(cpa.d2) - r };
        }
      }
      prev[0] = tmp[0]; prev[1] = tmp[1]; prev[2] = tmp[2];
    }
  }
  return null;
}

// ---- Precomputed attitude table with exact |w(t)| <= maxTurn guarantee
function buildAttitude(segs, n0, up0, maxAccel, maxTurn, endDir) {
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
      if (endDir && totalT - t < Math.max(1.5, Math.PI / maxTurn)) {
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

      const d = Math.max(-1, Math.min(1, dot3(curN[0], curN[1], curN[2], want[0], want[1], want[2])));
      const fullAng = Math.acos(d);
      const maxAng = maxTurn * dt;
      const stepAng = Math.min(fullAng, maxAng);
      let axis;
      if (fullAng < 1e-7) {
        axis = curUp;
      } else if (Math.PI - fullAng < 1e-5) {
        axis = curUp;
      } else {
        axis = norm3(cross3(curN, want), curUp);
      }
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

  return { times, ns, ups, axes, angles };
}

function evalAttitude(att, tRel) {
  const { times, ns, ups, axes, angles } = att;
  const last = times.length - 1;
  if (last === 0 || tRel <= 0) {
    return { n: [ns[0][0], ns[0][1], ns[0][2]], up: [ups[0][0], ups[0][1], ups[0][2]], w: [0, 0, 0] };
  }
  if (tRel >= times[last]) {
    return { n: [ns[last][0], ns[last][1], ns[last][2]], up: [ups[last][0], ups[last][1], ups[last][2]], w: [0, 0, 0] };
  }
  // Binary search interval times[lo] <= tRel <= times[lo + 1]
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
  const n = subAng > 1e-12 ? rotateAround(ns[lo], axis, subAng) : [ns[lo][0], ns[lo][1], ns[lo][2]];
  const up = subAng > 1e-12 ? rotateAround(ups[lo], axis, subAng) : [ups[lo][0], ups[lo][1], ups[lo][2]];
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

// ---- Public API
export function planPath(input) {
  if (!input || typeof input !== 'object') return { ok: false, reason: 'Missing path input.' };
  const {
    p, v = [0, 0, 0], n = [1, 0, 0], up = [0, 1, 0],
    maxAccel, maxTurn, maxSpeed = null,
    radius = 0, margin = DEFAULTS.clearanceMargin,
    to, endSpeed = 0, endDir = null,
    bodies = [], t0 = 0, seed = 1,
  } = input;

  if (!isVec3(p) || !isVec3(v) || !isVec3(n) || !isVec3(up) || !isVec3(to)) {
    return { ok: false, reason: 'Position, velocity, heading, up, and destination must be finite 3D vectors.' };
  }
  if (!Number.isFinite(maxAccel) || maxAccel <= 0) return { ok: false, reason: 'maxAccel must be a positive finite number.' };
  if (!Number.isFinite(maxTurn) || maxTurn <= 0) return { ok: false, reason: 'maxTurn must be a positive finite number.' };
  if (maxSpeed != null && (!Number.isFinite(maxSpeed) || maxSpeed <= 0)) return { ok: false, reason: 'maxSpeed must be a positive finite number.' };
  if (!Number.isFinite(radius) || radius < 0) return { ok: false, reason: 'radius must be a non-negative finite number.' };
  if (!Number.isFinite(margin) || margin < 0) return { ok: false, reason: 'margin must be a non-negative finite number.' };
  if (!Number.isFinite(endSpeed) || endSpeed < 0) return { ok: false, reason: 'endSpeed must be a non-negative finite number.' };
  if (maxSpeed != null && endSpeed > maxSpeed + EPS) return { ok: false, reason: 'endSpeed exceeds maxSpeed.' };
  if (!Number.isFinite(t0) || !Number.isFinite(seed)) return { ok: false, reason: 't0 and seed must be finite numbers.' };
  if (endDir != null && !isVec3(endDir)) return { ok: false, reason: 'endDir must be a finite 3D vector.' };
  if (!Array.isArray(bodies)) return { ok: false, reason: 'bodies must be an array.' };

  const pack = packBodies(bodies, p, to, radius, margin, DEFAULTS.escapeEps);
  if (pack.error) return { ok: false, reason: pack.error };

  const p0 = [p[0], p[1], p[2]];
  const v0 = [v[0], v[1], v[2]];
  const n0 = norm3(n);
  const up0 = orthoUp(up, n0);
  const goal = [to[0], to[1], to[2]];
  const all = allIndices(pack.n);
  const directDist = dist3(p0, goal);
  const seedAngle = hashSeed(seed) * TAU;
  const v0Mag = len3(v0[0], v0[1], v0[2]);

  // Quick zero-distance stationary case.
  if (directDist <= EPS && v0Mag <= EPS && endSpeed <= EPS) {
    const goalEnd = endDir ? norm3(endDir) : n0;
    const path = {
      ok: true,
      t0,
      duration: 0,
      waypoints: [p0],
      segments: [],
      stats: { activeBodies: 0, totalBodies: pack.n, method: 'stationary', refines: 0 },
      at: () => ({ p: [p0[0], p0[1], p0[2]], v: [0, 0, 0], n: [goalEnd[0], goalEnd[1], goalEnd[2]], up: [up0[0], up0[1], up0[2]], a: [0, 0, 0], thrust: [0, 0, 0], throttle: 0, w: [0, 0, 0] }),
      replan: (tNow, newBodies, overrides = {}) => {
        const cur = path.at(tNow);
        return planPath({ ...input, p: cur.p, v: cur.v, n: cur.n, up: cur.up, bodies: newBodies, t0: tNow, ...overrides });
      },
    };
    return path;
  }

  // Broad-phase corridor covering braking arc radius + obstacle detour pad.
  const estCruise = Math.max(v0Mag * 0.5, endSpeed, Math.sqrt(maxAccel * Math.max(1, directDist) * DEFAULTS.cruiseAccelFactor));
  const clampedCruise = maxSpeed ? Math.min(estCruise, maxSpeed) : estCruise;
  const tHorizon = Math.max(2, directDist / Math.max(clampedCruise * 0.55, 0.5) + (v0Mag + endSpeed) * 2 / maxAccel + 2);
  const brakeRad = (v0Mag * v0Mag) / (2 * maxAccel);
  const maxBodyClear = pack.n ? Math.max(...pack.bClear) : 0;
  const pad = Math.max(60, directDist * 0.65, brakeRad * 1.4) + maxBodyClear * 2.5;
  const active = broadPhase(pack, p0, goal, pad, tHorizon);

  // Early enclosure test for clearly unreachable static shells.
  if (active.length >= 4) {
    const gBlock = enclosedCheck(pack, active, goal);
    if (gBlock) return { ok: false, reason: `Destination unreachable: enclosed by bodies (${gBlock.join(', ')}).` };
    const sBlock = enclosedCheck(pack, active, p0);
    if (sBlock) return { ok: false, reason: `Start unreachable: enclosed by bodies (${sBlock.join(', ')}).` };
  }

  const endDirUnit = endDir ? norm3(endDir) : null;
  const makeVEnd = (pts) => {
    if (endSpeed <= 0) return [0, 0, 0];
    const dir = endDirUnit || norm3([pts[pts.length - 1][0] - pts[pts.length - 2][0], pts[pts.length - 1][1] - pts[pts.length - 2][1], pts[pts.length - 1][2] - pts[pts.length - 2][2]], n0);
    return [dir[0] * endSpeed, dir[1] * endSpeed, dir[2] * endSpeed];
  };

  // Phase 1: waypoint generation (fast deflection -> bounded 3D visibility A* -> hard-clearance retry).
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
      // Crowded-field retry using hard physical clearance (b.r + radius + eps).
      useHard = true;
      wp = deflectWaypoints(p0, goal, pack, active, tHorizon, hint, seedAngle, true);
      if (wp.ok) {
        method = 'deflect-tight';
      } else {
        wp = aStarWaypoints(p0, goal, pack, active, tHorizon, true, seedAngle);
        if (wp.ok) {
          method = 'astar-tight';
        } else {
          const names = wp.blockers.length ? wp.blockers.slice(0, 6).join(', ') : 'obstacle field';
          return { ok: false, reason: `Destination unreachable: blocked by ${names}.` };
        }
      }
    }
  }

  let pts = wp.pts;
  let fitted = buildHermite(pts, v0, makeVEnd(pts), maxAccel, maxSpeed, 1);

  // Phase 2: verify actual curved Hermite trajectory against ALL bodies at exact timestamps; refine if clipped.
  let refines = 0;
  let clear = false;
  let lastHit = null;
  let speedScale = 1;
  for (let pass = 0; pass <= DEFAULTS.maxCurveRefines; pass++) {
    // Check soft clearance on active bodies first, then hard clearance against ALL bodies (safety net).
    let hit = firstCurveHit(fitted.segs, pack, active, useHard);
    if (!hit) {
      const hardHit = firstCurveHit(fitted.segs, pack, all, true);
      if (!hardHit) { clear = true; break; }
      hit = hardHit;
      useHard = true;
    }
    lastHit = hit;
    if (pass === DEFAULTS.maxCurveRefines) break;
    refines++;

    // Try pushing a waypoint radially outward from the clipping body at exact collision timestamp.
    const pushScale = 1.2 + pass * 0.25;
    let wpNew = pushAwayFromBody(pack, hit.bodyIdx, hit.pos, hit.t, useHard, pushScale);
    if (pointClear(pack, all, wpNew[0], wpNew[1], wpNew[2], hit.t, true) >= 0) {
      const seg = fitted.segs[hit.segIdx];
      const alt = pickDetourPoint(pack, all, hit.bodyIdx, seg.p0, seg.p1, seg.t0, seg.t1, hit.t, hint, seedAngle + pass * 0.7, true);
      if (alt) wpNew = alt;
    }
    const nextPts = pts.slice();
    // Avoid duplicating an endpoint when hit occurs very close to a waypoint.
    const seg = fitted.segs[hit.segIdx];
    if (dist3(wpNew, seg.p0) > 1e-2 && dist3(wpNew, seg.p1) > 1e-2 && nextPts.length < 36) {
      nextPts.splice(hit.segIdx + 1, 0, wpNew);
      pts = nextPts;
    } else {
      // Tighten corner speeds to pull the cubic arc closer to the clear polyline.
      speedScale *= 0.6;
    }
    if (pass >= 3) speedScale *= 0.75;
    fitted = buildHermite(pts, v0, makeVEnd(pts), maxAccel, maxSpeed, speedScale);
  }

  // Final fallback if deflection curve kept clipping a dense field: rebuild using A* with exact hard-clearance and tighter speeds.
  if (!clear) {
    const fallback = aStarWaypoints(p0, goal, pack, all, fitted.duration || tHorizon, true, seedAngle);
    if (fallback.ok) {
      pts = fallback.pts;
      for (const sScale of [0.65, 0.35, 0.15]) {
        fitted = buildHermite(pts, v0, makeVEnd(pts), maxAccel, maxSpeed, sScale);
        const h = firstCurveHit(fitted.segs, pack, all, true);
        if (!h) { clear = true; method = 'astar-refined'; break; }
        lastHit = h;
      }
    }
  }

  if (!clear) {
    const bName = lastHit ? pack.ids[lastHit.bodyIdx] : 'obstacle field';
    return { ok: false, reason: `Destination unreachable: curved trajectory cannot clear ${bName} within acceleration limits.` };
  }

  // Final goal check against moving bodies at exact arrival time.
  const arrivalHit = pointClear(pack, all, goal[0], goal[1], goal[2], fitted.duration, true);
  if (arrivalHit >= 0) {
    return { ok: false, reason: `Destination occupied by moving body ${pack.ids[arrivalHit]} at arrival time ${fitted.duration.toFixed(2)} s.` };
  }

  const segs = fitted.segs;
  const duration = fitted.duration;
  const att = buildAttitude(segs, n0, up0, maxAccel, maxTurn, endDirUnit);
  const vFinal = makeVEnd(pts);

  function at(t) {
    const tRel = t - t0;
    if (tRel <= 0) {
      const kin = segs.length ? evalSegKin(segs[0], 0) : { p: p0, v: v0, a: [0, 0, 0] };
      const aMag = len3(kin.a[0], kin.a[1], kin.a[2]);
      return {
        p: [p0[0], p0[1], p0[2]],
        v: [v0[0], v0[1], v0[2]],
        n: [n0[0], n0[1], n0[2]],
        up: [up0[0], up0[1], up0[2]],
        a: tRel === 0 ? kin.a : [0, 0, 0],
        thrust: tRel === 0 && aMag > EPS ? [kin.a[0] / aMag, kin.a[1] / aMag, kin.a[2] / aMag] : [0, 0, 0],
        throttle: tRel === 0 ? Math.min(1, aMag / maxAccel) : 0,
        w: [0, 0, 0],
      };
    }
    if (tRel >= duration) {
      const extra = tRel - duration;
      const attEnd = evalAttitude(att, duration);
      const px = goal[0] + vFinal[0] * extra;
      const py = goal[1] + vFinal[1] * extra;
      const pz = goal[2] + vFinal[2] * extra;
      const kin = segs.length && extra === 0 ? evalSegKin(segs[segs.length - 1], 1) : { a: [0, 0, 0] };
      const aMag = len3(kin.a[0], kin.a[1], kin.a[2]);
      return {
        p: [px, py, pz],
        v: [vFinal[0], vFinal[1], vFinal[2]],
        n: attEnd.n,
        up: attEnd.up,
        a: extra === 0 ? kin.a : [0, 0, 0],
        thrust: extra === 0 && aMag > EPS ? [kin.a[0] / aMag, kin.a[1] / aMag, kin.a[2] / aMag] : [0, 0, 0],
        throttle: extra === 0 ? Math.min(1, aMag / maxAccel) : 0,
        w: [0, 0, 0],
      };
    }

    // Binary search segment containing tRel.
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

  // Replan seamlessly from current state at tNow (zero jump in p, v, n, up).
  // By default newBodies positions are expressed at tNow (bodiesAtNow: true).
  function replan(tNow, newBodies, overrides = {}) {
    const cur = at(tNow);
    const { bodiesAtNow = true, ...rest } = overrides;
    const dtShift = tNow - t0;
    const shifted = bodiesAtNow
      ? newBodies
      : newBodies.map((b) => (b.v ? { ...b, p: [b.p[0] + b.v[0] * dtShift, b.p[1] + b.v[1] * dtShift, b.p[2] + b.v[2] * dtShift] } : b));
    return planPath({
      p: cur.p,
      v: cur.v,
      n: cur.n,
      up: cur.up,
      maxAccel,
      maxTurn,
      maxSpeed,
      radius,
      margin,
      to: goal,
      endSpeed,
      endDir,
      bodies: shifted,
      t0: tNow,
      seed,
      ...rest,
    });
  }

  return {
    ok: true,
    t0,
    duration,
    waypoints: pts,
    segments: segs.map((s) => ({ t0: s.t0 + t0, t1: s.t1 + t0, p0: s.p0, p1: s.p1 })),
    stats: {
      activeBodies: active.length,
      totalBodies: pack.n,
      method,
      refines,
      attitudeKnots: att.times.length,
      usedHardClearance: useHard,
    },
    at,
    replan,
  };
}

export const samplePath = (path, t) => path.at(t);
