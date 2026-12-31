// Gun catalog generator for No More Beyond: builds every ship model from game-models.js with Yard and assemble(),
// reads real userData.mouths plus drawn-only guns (keel-nmb.js sham() and keep()-removed mouths), casts 108-direction
// fields of fire (36 azimuths every 10 deg x 3 heights: 0, +30, -30 deg) against the deployed ship hull at rest,
// groups guns into banks, and writes previews/westerlund/gun-list.js.
// Usage: node previews/westerlund/gun-list.mjs [path/to/three]   (or set THREE_DIR)
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

// Sample limits for grouping guns into banks and raycasting fields of fire.
export const LIMITS = {
  boreRatio: 1.25,     // max(boreA, boreB) / min(boreA, boreB) <= 1.25 ("nearly the same bore")
  togetherLen: 0.30,   // max distance between guns in one bank (folded across z = 0), as a share of ship length
  togetherMin: 25,     // minimum "together" radius in metres for small ships
  maxBankSpan: 0.55,   // max total span of one bank (folded across z = 0), as a share of ship length
  sameWayDot: 0.70,    // minimum cosine between folded rest directions
  sameFieldIoU: 0.50,  // minimum Jaccard overlap of mirrored 108-direction fields of fire
  rayDirs: 108,        // 36 azimuths (0..350 deg, step 10 deg) x 3 heights (0, +30, -30 deg)
  azStepDeg: 10,       // azimuth spacing in degrees
  elevDegs: [0, 30, -30], // level, up (+30 deg), down (-30 deg)
  rayEps: 0.01,        // minimum hit distance in metres
  pitchLow: -0.12,     // turret pitch depression limit from mouths.js (rad)
  pitchHigh: 1.25,     // turret pitch elevation limit from mouths.js (rad)
  multiBarrelRule: 'all', // a direction is free only when clear from every barrel muzzle; blockedRest if any barrel is blocked
};

export const GUN_KINDS = new Set(['rail', 'spine', 'laser', 'beam', 'guard']);
export const AZ_COUNT = 36;
export const FREE_HEX_LEN = 27; // 108 bits = 27 lowercase hex chars (3 rings x 9 hex chars)
export const FREE_ZERO = '0'.repeat(FREE_HEX_LEN);
export const FREE_ALL = 'f'.repeat(FREE_HEX_LEN);
const ALL_MASK_BI = (1n << 108n) - 1n;

const clean = (v, d = 2) => {
  const f = 10 ** d;
  const r = Math.round(v * f) / f;
  return Object.is(r, -0) ? 0 : r;
};

// 108 canonical unit directions: 3 heights (0, +30, -30 deg) x 36 azimuths (0, 10, ..., 350 deg).
// Index = elevBand * 36 + azIdx (0..35 level, 36..71 up, 72..107 down).
// +x = ahead (bow, az 0), +y = above (dorsal), +z = right (starboard, az 90), -z = left (port, az 270).
// Built symmetrically across x = 0 and z = 0 so port/starboard rays have zero ULP drift.
export const DIRS = [];
{
  const DEG = Math.PI / 180;
  const qCos = Array.from({ length: 10 }, (_, a) => (a === 0 ? 1 : a === 9 ? 0 : Math.cos(a * 10 * DEG)));
  const qSin = Array.from({ length: 10 }, (_, a) => (a === 0 ? 0 : a === 9 ? 1 : Math.sin(a * 10 * DEG)));
  const azCos = new Float64Array(AZ_COUNT);
  const azSin = new Float64Array(AZ_COUNT);
  for (let a = 0; a <= 9; a++) { azCos[a] = qCos[a]; azSin[a] = qSin[a]; }
  for (let a = 10; a <= 18; a++) { azCos[a] = -qCos[18 - a]; azSin[a] = qSin[18 - a]; }
  for (let a = 19; a < AZ_COUNT; a++) { azCos[a] = azCos[AZ_COUNT - a]; azSin[a] = -azSin[AZ_COUNT - a]; }

  for (const elevDeg of LIMITS.elevDegs) {
    const ce = elevDeg === 0 ? 1 : Math.cos(Math.abs(elevDeg) * DEG);
    const se = elevDeg === 0 ? 0 : Math.sign(elevDeg) * Math.sin(Math.abs(elevDeg) * DEG);
    for (let a = 0; a < AZ_COUNT; a++) {
      const dx = ce * azCos[a];
      const dz = ce * azSin[a];
      DIRS.push([
        Object.is(dx, -0) ? 0 : dx,
        Object.is(se, -0) ? 0 : se,
        Object.is(dz, -0) ? 0 : dz,
      ]);
    }
  }
}

const MIRROR_IDX = DIRS.map((_, i) => {
  const band = Math.floor(i / AZ_COUNT);
  const a = i % AZ_COUNT;
  return band * AZ_COUNT + ((AZ_COUNT - a) % AZ_COUNT);
});

const SECTORS = {
  ahead: DIRS.map((d, i) => (d[0] > 1e-9 ? i : -1)).filter((i) => i >= 0),
  astern: DIRS.map((d, i) => (d[0] < -1e-9 ? i : -1)).filter((i) => i >= 0),
  above: DIRS.map((d, i) => (d[1] > 1e-9 ? i : -1)).filter((i) => i >= 0),
  below: DIRS.map((d, i) => (d[1] < -1e-9 ? i : -1)).filter((i) => i >= 0),
  right: DIRS.map((d, i) => (d[2] > 1e-9 ? i : -1)).filter((i) => i >= 0),
  left: DIRS.map((d, i) => (d[2] < -1e-9 ? i : -1)).filter((i) => i >= 0),
};

export function toMask(free) {
  if (typeof free === 'bigint') return free & ALL_MASK_BI;
  if (typeof free === 'string') return BigInt(`0x${free || '0'}`) & ALL_MASK_BI;
  return BigInt(free >>> 0);
}

export function fromMask(mask) {
  return (mask & ALL_MASK_BI).toString(16).padStart(FREE_HEX_LEN, '0');
}

export function hasDir(free, idx) {
  if (typeof free === 'string') {
    const ch = free.charCodeAt(FREE_HEX_LEN - 1 - (idx >> 2));
    const nib = ch >= 97 ? ch - 87 : ch >= 65 ? ch - 55 : ch - 48;
    return ((nib >>> (idx & 3)) & 1) !== 0;
  }
  return ((toMask(free) >> BigInt(idx)) & 1n) !== 0n;
}

export function mirrorMask(free) {
  const m = toMask(free);
  let out = 0n;
  for (let i = 0; i < DIRS.length; i++) {
    if ((m >> BigInt(i)) & 1n) out |= 1n << BigInt(MIRROR_IDX[i]);
  }
  return typeof free === 'bigint' ? out : fromMask(out);
}

export function sectorShares(free) {
  const m = toMask(free);
  const out = {};
  for (const [name, idxs] of Object.entries(SECTORS)) {
    let n = 0;
    for (const i of idxs) if ((m >> BigInt(i)) & 1n) n++;
    out[name] = clean(n / idxs.length, 3);
  }
  return out;
}

const NIB_POP = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
export function popcount(free) {
  if (typeof free === 'string') {
    let c = 0;
    for (let i = 0; i < free.length; i++) {
      const ch = free.charCodeAt(i);
      c += NIB_POP[ch >= 97 ? ch - 87 : ch >= 65 ? ch - 55 : ch - 48];
    }
    return c;
  }
  let x = toMask(free), c = 0;
  while (x) { x &= x - 1n; c++; }
  return c;
}

// ---------- Flat BVH over a triangle soup for exact ray-triangle occlusion ----------
// tris: Float32Array or Float64Array of length 9 * N (ax,ay,az, bx,by,bz, cx,cy,cz)
// partIds: optional Int32Array of length N
// gunTags: optional Int32Array of length N (-1 if hull, or >= 0 for self-gun tag)
export function buildBVH(tris, partIds = null, gunTags = null) {
  const n = Math.floor(tris.length / 9);
  const v0x = new Float64Array(n), v0y = new Float64Array(n), v0z = new Float64Array(n);
  const e1x = new Float64Array(n), e1y = new Float64Array(n), e1z = new Float64Array(n);
  const e2x = new Float64Array(n), e2y = new Float64Array(n), e2z = new Float64Array(n);
  const cx = new Float64Array(n), cy = new Float64Array(n), cz = new Float64Array(n);
  const minX = new Float64Array(n), minY = new Float64Array(n), minZ = new Float64Array(n);
  const maxX = new Float64Array(n), maxY = new Float64Array(n), maxZ = new Float64Array(n);
  const order = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 9;
    const ax = tris[o], ay = tris[o + 1], az = tris[o + 2];
    const bx = tris[o + 3], by = tris[o + 4], bz = tris[o + 5];
    const px = tris[o + 6], py = tris[o + 7], pz = tris[o + 8];
    v0x[i] = ax; v0y[i] = ay; v0z[i] = az;
    e1x[i] = bx - ax; e1y[i] = by - ay; e1z[i] = bz - az;
    e2x[i] = px - ax; e2y[i] = py - ay; e2z[i] = pz - az;
    cx[i] = (ax + bx + px) / 3; cy[i] = (ay + by + py) / 3; cz[i] = (az + bz + pz) / 3;
    minX[i] = Math.min(ax, bx, px); maxX[i] = Math.max(ax, bx, px);
    minY[i] = Math.min(ay, by, py); maxY[i] = Math.max(ay, by, py);
    minZ[i] = Math.min(az, bz, pz); maxZ[i] = Math.max(az, bz, pz);
    order[i] = i;
  }
  const maxNodes = Math.max(1, 2 * n);
  const bMinX = new Float64Array(maxNodes), bMinY = new Float64Array(maxNodes), bMinZ = new Float64Array(maxNodes);
  const bMaxX = new Float64Array(maxNodes), bMaxY = new Float64Array(maxNodes), bMaxZ = new Float64Array(maxNodes);
  const left = new Int32Array(maxNodes), right = new Int32Array(maxNodes);
  const first = new Int32Array(maxNodes), count = new Int32Array(maxNodes);
  let nodeCount = 0;

  function build(start, len) {
    const id = nodeCount++;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    let cx0 = Infinity, cy0 = Infinity, cz0 = Infinity, cx1 = -Infinity, cy1 = -Infinity, cz1 = -Infinity;
    for (let k = start; k < start + len; k++) {
      const i = order[k];
      if (minX[i] < x0) x0 = minX[i]; if (maxX[i] > x1) x1 = maxX[i];
      if (minY[i] < y0) y0 = minY[i]; if (maxY[i] > y1) y1 = maxY[i];
      if (minZ[i] < z0) z0 = minZ[i]; if (maxZ[i] > z1) z1 = maxZ[i];
      if (cx[i] < cx0) cx0 = cx[i]; if (cx[i] > cx1) cx1 = cx[i];
      if (cy[i] < cy0) cy0 = cy[i]; if (cy[i] > cy1) cy1 = cy[i];
      if (cz[i] < cz0) cz0 = cz[i]; if (cz[i] > cz1) cz1 = cz[i];
    }
    bMinX[id] = x0; bMinY[id] = y0; bMinZ[id] = z0;
    bMaxX[id] = x1; bMaxY[id] = y1; bMaxZ[id] = z1;
    if (len <= 6) {
      left[id] = -1; right[id] = -1; first[id] = start; count[id] = len;
      return id;
    }
    const dx = cx1 - cx0, dy = cy1 - cy0, dz = cz1 - cz0;
    const axis = dx >= dy && dx >= dz ? 0 : dy >= dz ? 1 : 2;
    const cArr = axis === 0 ? cx : axis === 1 ? cy : cz;
    const mid = axis === 0 ? (cx0 + cx1) * 0.5 : axis === 1 ? (cy0 + cy1) * 0.5 : (cz0 + cz1) * 0.5;
    let lo = start, hi = start + len - 1;
    while (lo <= hi) {
      if (cArr[order[lo]] < mid) lo++;
      else { const tmp = order[lo]; order[lo] = order[hi]; order[hi] = tmp; hi--; }
    }
    let split = lo - start;
    if (split === 0 || split === len) split = len >> 1;
    first[id] = -1; count[id] = 0;
    left[id] = build(start, split);
    right[id] = build(start + split, len - split);
    return id;
  }

  if (n > 0) build(0, n);
  return {
    n, v0x, v0y, v0z, e1x, e1y, e1z, e2x, e2y, e2z,
    partIds, gunTags, order, bMinX, bMinY, bMinZ, bMaxX, bMaxY, bMaxZ,
    left, right, first, count, stack: new Int32Array(128),
  };
}

// Returns true if ray (origin + t * dir, t >= tMin) hits any non-excluded triangle.
export function rayHits(bvh, ox, oy, oz, dx, dy, dz, tMin = LIMITS.rayEps, skipParts = null, skipGunTag = -2) {
  if (bvh.n === 0) return false;
  const invX = dx !== 0 ? 1 / dx : (dx >= 0 ? 1e30 : -1e30);
  const invY = dy !== 0 ? 1 / dy : (dy >= 0 ? 1e30 : -1e30);
  const invZ = dz !== 0 ? 1 / dz : (dz >= 0 ? 1e30 : -1e30);
  const { bMinX, bMinY, bMinZ, bMaxX, bMaxY, bMaxZ, left, right, first, count, order,
    v0x, v0y, v0z, e1x, e1y, e1z, e2x, e2y, e2z, partIds, gunTags, stack } = bvh;
  let sp = 0;
  stack[sp++] = 0;
  while (sp > 0) {
    const id = stack[--sp];
    let t1 = (bMinX[id] - ox) * invX, t2 = (bMaxX[id] - ox) * invX;
    let tmin = t1 < t2 ? t1 : t2, tmax = t1 > t2 ? t1 : t2;
    t1 = (bMinY[id] - oy) * invY; t2 = (bMaxY[id] - oy) * invY;
    let a = t1 < t2 ? t1 : t2, b = t1 > t2 ? t1 : t2;
    if (a > tmin) tmin = a; if (b < tmax) tmax = b;
    t1 = (bMinZ[id] - oz) * invZ; t2 = (bMaxZ[id] - oz) * invZ;
    a = t1 < t2 ? t1 : t2; b = t1 > t2 ? t1 : t2;
    if (a > tmin) tmin = a; if (b < tmax) tmax = b;
    if (tmax < tMin || tmax < tmin) continue;

    const c = count[id];
    if (c > 0) {
      const f = first[id];
      for (let k = f; k < f + c; k++) {
        const i = order[k];
        if (skipParts && partIds && skipParts.has(partIds[i])) continue;
        if (skipGunTag >= 0 && gunTags && gunTags[i] === skipGunTag) continue;
        // Möller–Trumbore double-sided intersection
        const ex1 = e1x[i], ey1 = e1y[i], ez1 = e1z[i];
        const ex2 = e2x[i], ey2 = e2y[i], ez2 = e2z[i];
        const px = dy * ez2 - dz * ey2, py = dz * ex2 - dx * ez2, pz = dx * ey2 - dy * ex2;
        const det = ex1 * px + ey1 * py + ez1 * pz;
        if (det > -1e-10 && det < 1e-10) continue;
        const invDet = 1 / det;
        const tx = ox - v0x[i], ty = oy - v0y[i], tz = oz - v0z[i];
        const u = (tx * px + ty * py + tz * pz) * invDet;
        if (u < -1e-6 || u > 1 + 1e-6) continue;
        const qx = ty * ez1 - tz * ey1, qy = tz * ex1 - tx * ez1, qz = tx * ey1 - ty * ex1;
        const v = (dx * qx + dy * qy + dz * qz) * invDet;
        if (v < -1e-6 || u + v > 1 + 1e-6) continue;
        const t = (ex2 * qx + ey2 * qy + ez2 * qz) * invDet;
        if (t >= tMin) return true;
      }
    } else {
      stack[sp++] = right[id];
      stack[sp++] = left[id];
    }
  }
  return false;
}

// origins: single [x, y, z] muzzle or array of real barrel muzzles [[x, y, z], ...].
// Multi-barrel rule (LIMITS.multiBarrelRule === 'all'): a direction is free only when clear from every barrel,
// and blockedRest is true if any barrel looks into the hull at rest.
export function fieldOfFire(bvh, origins, restDir, { tMin = LIMITS.rayEps, skipParts = null, skipGunTag = -2, muzzleShift = 0 } = {}) {
  const list = Array.isArray(origins[0]) ? origins : [origins];
  let mask = ALL_MASK_BI;
  let blockedRest = false;
  for (const origin of list) {
    const ox = origin[0] + restDir[0] * muzzleShift;
    const oy = origin[1] + restDir[1] * muzzleShift;
    const oz = origin[2] + restDir[2] * muzzleShift;
    let m = 0n;
    for (let i = 0; i < DIRS.length; i++) {
      const d = DIRS[i];
      if (!rayHits(bvh, ox, oy, oz, d[0], d[1], d[2], tMin, skipParts, skipGunTag)) m |= 1n << BigInt(i);
    }
    mask &= m;
    if (!blockedRest && rayHits(bvh, ox, oy, oz, restDir[0], restDir[1], restDir[2], tMin, skipParts, skipGunTag)) {
      blockedRest = true;
    }
  }
  return { free: fromMask(mask), share: sectorShares(mask), blockedRest, blind: mask === 0n };
}

// ---------- Bank grouping ----------
function foldGun(g) {
  const flip = g.p[2] < -1e-3;
  const raw = toMask(g.free);
  return {
    p: [g.p[0], g.p[1], flip ? -g.p[2] : g.p[2]],
    d: [g.d[0], g.d[1], flip ? -g.d[2] : g.d[2]],
    mask: flip ? mirrorMask(raw) : raw,
  };
}

function fieldIoU(a, b) {
  const uni = popcount(a | b);
  return uni === 0 ? 1 : popcount(a & b) / uni;
}

function nameBank(guns, shipLen) {
  const n = guns.length;
  let mx = 0, my = 0, mzAbs = 0, dx = 0, dy = 0, dzAbs = 0;
  let shAhead = 0, shAstern = 0, shAbove = 0, shBelow = 0, shSide = 0;
  let hasLeft = false, hasRight = false, anyFixed = false;
  for (const g of guns) {
    mx += g.p[0]; my += g.p[1]; mzAbs += Math.abs(g.p[2]);
    dx += g.d[0]; dy += g.d[1]; dzAbs += Math.abs(g.d[2]);
    shAhead += g.share.ahead; shAstern += g.share.astern;
    shAbove += g.share.above; shBelow += g.share.below;
    shSide += Math.max(g.share.left, g.share.right);
    if (g.p[2] < -1) hasLeft = true;
    if (g.p[2] > 1) hasRight = true;
    if (!g.turn) anyFixed = true;
  }
  mx /= n; my /= n; mzAbs /= n; dx /= n; dy /= n; dzAbs /= n;
  shAhead /= n; shAstern /= n; shAbove /= n; shBelow /= n; shSide /= n;
  if (dx < -0.5 || (shAstern > shAhead + 0.2 && mx < -shipLen * 0.15)) return 'stern';
  if ((anyFixed && dx > 0.7 && dzAbs < 0.4 && Math.abs(dy) < 0.4) || (dx > 0.5 && shAhead >= shAbove && shAhead >= shBelow && shAhead >= shSide && mx > shipLen * 0.08)) return 'forward';
  if (dy < -0.35 || (my < -shipLen * 0.02 && shBelow > shAbove + 0.15)) return 'keel';
  if (dzAbs > 0.45 || (hasLeft && hasRight && mzAbs > Math.abs(my) * 1.1 && shSide >= shAbove && shSide >= shBelow && dx <= 0.7)) return 'broadside';
  if (my < -shipLen * 0.02 && shBelow >= shAbove) return 'keel';
  if (my >= 0 || shAbove >= shBelow) return 'top';
  return 'keel';
}

export function groupBanks(guns, shipLen) {
  const rad = Math.max(LIMITS.togetherMin, shipLen * LIMITS.togetherLen);
  const maxSpan = Math.max(LIMITS.togetherMin * 1.5, shipLen * LIMITS.maxBankSpan);
  const folded = guns.map(foldGun);
  const groups = [];

  const compatible = (i, j) => {
    const a = guns[i], b = guns[j];
    if (a.kind !== b.kind) return false;
    const lo = Math.min(a.bore, b.bore), hi = Math.max(a.bore, b.bore);
    if (lo > 0 ? hi / lo > LIMITS.boreRatio : hi > 1e-4) return false;
    const fa = folded[i], fb = folded[j];
    const dist = Math.hypot(fa.p[0] - fb.p[0], fa.p[1] - fb.p[1], fa.p[2] - fb.p[2]);
    if (dist > rad) return false;
    const dot = fa.d[0] * fb.d[0] + fa.d[1] * fb.d[1] + fa.d[2] * fb.d[2];
    if (dot < LIMITS.sameWayDot) return false;
    if (fieldIoU(fa.mask, fb.mask) < LIMITS.sameFieldIoU) return false;
    return true;
  };

  for (let i = 0; i < guns.length; i++) {
    let bestGroup = null, bestDist = Infinity;
    const fi = folded[i];
    for (const grp of groups) {
      if (!compatible(grp[0], i)) continue;
      // Check diameter cap against all members of grp and pick nearest compatible group
      let ok = true, minD = Infinity;
      for (const j of grp) {
        const fj = folded[j];
        const d = Math.hypot(fi.p[0] - fj.p[0], fi.p[1] - fj.p[1], fi.p[2] - fj.p[2]);
        if (d > maxSpan) { ok = false; break; }
        if (d < minD) minD = d;
      }
      if (ok && minD < bestDist) { bestDist = minD; bestGroup = grp; }
    }
    if (bestGroup) bestGroup.push(i);
    else groups.push([i]);
  }

  return groups.map((idxs) => {
    const list = idxs.map((i) => guns[i]);
    const barrels = list.reduce((s, g) => s + g.barrels, 0);
    const drawn = list.filter((g) => g.drawn).length;
    const bore = clean(list.reduce((s, g) => s + g.bore * g.barrels, 0) / barrels, 3);
    let unionMask = 0n;
    for (const g of list) unionMask |= toMask(g.free);
    return {
      name: nameBank(list, shipLen),
      kind: list[0].kind,
      bore,
      guns: idxs,
      count: list.length,
      barrels,
      ...(drawn ? { drawn } : {}),
      share: sectorShares(unionMask),
    };
  });
}

// ---------- Instrumented Yard + Ship extraction (runs with three from THREE_DIR) ----------
const triKey = (ax, ay, az, bx, by, bz, cx, cy, cz) => `${Math.fround(ax)},${Math.fround(ay)},${Math.fround(az)},${Math.fround(bx)},${Math.fround(by)},${Math.fround(bz)},${Math.fround(cx)},${Math.fround(cy)},${Math.fround(cz)}`;

function makeInstrumentedYard(Yard, THREE) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  return class GunYard extends Yard {
    constructor(pal, seed) {
      super(pal, seed);
      this._allMouths = [];
      this._shams = [];
      this._pendingSham = null;
      this._inStrut = 0;
      this._scopeStack = [];
    }
    _captureScope(fn) {
      const scope = { startPart: this.cur, startPos: this.cur.pos.length, entries: [], mouths: [] };
      this._scopeStack.push(scope);
      const res = fn();
      this._scopeStack.pop();
      // Record triangles added to startPart during this scope
      if (this.cur === scope.startPart && this.cur.pos.length > scope.startPos) {
        scope.entries.push({ part: scope.startPart, from: scope.startPos, to: this.cur.pos.length });
      }
      return { res, scope };
    }
    spine(x, y, z, l, r, o = {}) {
      const { res, scope } = this._captureScope(() => super.spine(x, y, z, l, r, o));
      for (const m of scope.mouths) m._triScopes.push(...scope.entries);
      return res;
    }
    arm(job, name, x, y, z, s, o, still) {
      if (!still) return super.arm(job, name, x, y, z, s, o, still);
      const { res, scope } = this._captureScope(() => super.arm(job, name, x, y, z, s, o, still));
      for (const m of scope.mouths) m._triScopes.push(...scope.entries);
      return res;
    }
    mouth(kind, x, y, z, r, o = {}) {
      const part = this.cur;
      const beforePos = part.pos.length;
      const beforeLen = this.mouths?.length || 0;
      const res = super.mouth(kind, x, y, z, r, o);
      const afterPos = part.pos.length;
      if ((this.mouths?.length || 0) > beforeLen) {
        const w = this.mouths.at(-1);
        w._triScopes = afterPos > beforePos ? [{ part, from: beforePos, to: afterPos }] : [];
        this._allMouths.push(w);
        for (const sc of this._scopeStack) sc.mouths.push(w);
      }
      return res;
    }
    loft(secs, prof, col, mat, o) {
      const part = this.cur;
      const beforePos = part.pos.length;
      let shamCand = null;
      // Exact match for keel-nmb.js sham(): 4-ring turret body, 4-point trapezoidal profile, col 'hull'
      if (!this._inStrut && col === 'hull' && Array.isArray(secs) && secs.length === 4 && Array.isArray(prof) && prof.length === 4
        && prof[0][0] === 1 && prof[0][1] === -1 && Math.abs(prof[1][0] - 0.7) < 1e-6 && prof[1][1] === 1
        && Math.abs(prof[2][0] + 0.7) < 1e-6 && prof[2][1] === 1 && prof[3][0] === -1 && prof[3][1] === -1) {
        const s = secs[1][1] / 0.46;
        if (s > 0 && Math.abs(secs[0][0] + 1.5 * s) < 1e-3 && Math.abs(secs[3][0] - 1.1 * s) < 1e-3) {
          shamCand = { part, from: beforePos, s, m: this.m.clone(), barrels: [] };
        }
      }
      const res = super.loft(secs, prof, col, mat, o);
      if (!this._inStrut) {
        if (shamCand) this._pendingSham = shamCand;
        else if (this._pendingSham && this._pendingSham.barrels.length === 0) this._pendingSham = null;
      }
      return res;
    }
    strut(a, b, r, col, mat, k) {
      const sham = this._pendingSham;
      const part = this.cur;
      this._inStrut++;
      let res;
      try { res = super.strut(a, b, r, col, mat, k); } finally { this._inStrut--; }
      if (sham && sham.part === part && col === 'dark'
        && Math.abs(a[0] - 0.4 * sham.s) < 1e-2 && Math.abs(b[0] - 2.5 * sham.s) < 1e-2
        && Math.abs(r - 0.055 * sham.s) < 1e-2) {
        const scale = Math.cbrt(Math.abs(this.m.determinant()));
        const pa = V(...a).applyMatrix4(this.m);
        const pb = V(...b).applyMatrix4(this.m);
        const dir = pb.clone().sub(pa).normalize();
        sham.barrels.push({ p: pb, d: dir, r: r * scale });
        if (sham.barrels.length === 2) {
          sham.to = part.pos.length;
          this._shams.push(sham);
          this._pendingSham = null;
        }
      }
      return res;
    }
  };
}

function snapshotTriKeys(scopes) {
  const map = new Map(); // part.id -> Set<triKey>
  for (const sc of scopes) {
    const pos = sc.part.pos;
    if (!pos) continue;
    let set = map.get(sc.part.id);
    if (!set) { set = new Set(); map.set(sc.part.id, set); }
    for (let i = sc.from; i + 8 < sc.to && i + 8 < pos.length; i += 9) {
      set.add(triKey(pos[i], pos[i + 1], pos[i + 2], pos[i + 3], pos[i + 4], pos[i + 5], pos[i + 6], pos[i + 7], pos[i + 8]));
    }
  }
  return map;
}

function sweepMountOf(part) {
  for (let p = part; p; p = p.parent) if (p.kind === 'sweep') return p;
  return null;
}

function buildRestWorldMatrices(allParts, motionTo, THREE) {
  const ML = new Float64Array(12);
  const local = new THREE.Matrix4();
  const world = new Map();
  for (const p of allParts) {
    if (p.kind === 'open') {
      motionTo(p, 0, 0, 1, ML, 0);
      local.set(ML[0], ML[1], ML[2], ML[3], ML[4], ML[5], ML[6], ML[7], ML[8], ML[9], ML[10], ML[11], 0, 0, 0, 1);
    } else {
      local.identity();
    }
    const w = new THREE.Matrix4();
    if (p.parent) w.multiplyMatrices(world.get(p.parent), local);
    else w.copy(local);
    world.set(p, w);
  }
  return world;
}

export function extractShipGuns({ id, name, fleet, set, key, pal, look, buildFn }, { Yard, assemble, motionTo, THREE }) {
  const GunYard = makeInstrumentedYard(Yard, THREE);
  const n = 'ABRKYD'.indexOf(set);
  const y = new GunYard(pal, n * 31 + key.length * 7 + (+key.slice(-1) || 0) + 3);
  buildFn(y);

  // Snapshot self-exclusion triangle vertex keys BEFORE y.model() clears p.pos
  for (const w of y._allMouths) w._triKeys = snapshotTriKeys(w._triScopes || []);
  for (const sh of y._shams) sh._triKeys = snapshotTriKeys([{ part: sh.part, from: sh.from, to: sh.to }]);

  const G = assemble(y, look, n * 3 + (+key.slice(-1) || 0) + 1, fleet, false);
  const L = G.userData;
  const finalSet = new Set(L.mouths || []);

  // Open all weapon lids (including Congress multi-leaf slit waves and broadside port shutters)
  for (let i = 0; i < (y.lids?.length || 0); i++) L.lid(i, 1);

  // Count missile cells & tubes (real mouths vs keep()-removed)
  let cells = 0, tubes = 0, drawnCells = 0, drawnTubes = 0;
  for (const w of y._allMouths) {
    const isReal = finalSet.has(w);
    if (w.kind === 'cell') { if (isReal) cells++; else drawnCells++; }
    else if (w.kind === 'tube') { if (isReal) tubes++; else drawnTubes++; }
  }

  // Build world matrices in deployed-at-rest pose (open = 1, sweep = 0, spin = 0)
  const world = buildRestWorldMatrices(y.all, motionTo, THREE);

  // Collect gun mouths (real + keep()-removed), transforming to deployed-at-rest ship space
  const rawMouths = [];
  for (const w of y._allMouths) {
    if (!GUN_KINDS.has(w.kind)) continue;
    const part = w.part || y.root;
    const W = world.get(part);
    const p = w.p.clone().applyMatrix4(W);
    const d = w.d.clone().transformDirection(W).normalize();
    const mount = sweepMountOf(part);
    rawMouths.push({
      kind: w.kind, p, d, r: w.r, part, mount, mod: w.mod,
      drawn: !finalSet.has(w), triKeys: w._triKeys,
    });
  }

  // Group multi-barrel guns cleanly:
  // - Turning mounts: barrels sharing the same sweep mount + kind + drawn are one turret.
  // - Fixed guns: group only when sharing mod, part, kind, drawn, same direction, and close together.
  const gunGroups = [];
  const byMount = new Map();
  const fixedGroups = [];
  for (const rm of rawMouths) {
    if (rm.mount) {
      const gk = `${rm.mount.id}|${rm.kind}|${rm.drawn ? 1 : 0}`;
      let list = byMount.get(gk);
      if (!list) { list = []; byMount.set(gk, list); gunGroups.push(list); }
      list.push(rm);
    } else {
      let matched = null;
      for (const fg of fixedGroups) {
        const ref = fg[0];
        if (ref.kind !== rm.kind || ref.drawn !== rm.drawn || ref.mod !== rm.mod || ref.part !== rm.part) continue;
        if (ref.d.dot(rm.d) < 0.999) continue;
        const maxDist = Math.max(4, Math.max(ref.r, rm.r) * 12);
        if (ref.p.distanceTo(rm.p) <= maxDist) { matched = fg; break; }
      }
      if (matched) matched.push(rm);
      else { const fg = [rm]; fixedGroups.push(fg); gunGroups.push(fg); }
    }
  }

  // Assemble unified list of guns (mouth-based + sham turrets) with per-gun self-exclusion metadata
  const entries = [];
  for (const list of gunGroups) {
    const nB = list.length;
    const pAvg = new THREE.Vector3(), dAvg = new THREE.Vector3();
    let rAvg = 0;
    const mergedKeys = new Map();
    for (const item of list) {
      pAvg.add(item.p); dAvg.add(item.d); rAvg += item.r;
      for (const [pid, setK] of item.triKeys) {
        let dst = mergedKeys.get(pid);
        if (!dst) { dst = new Set(); mergedKeys.set(pid, dst); }
        for (const k of setK) dst.add(k);
      }
    }
    pAvg.divideScalar(nB); dAvg.normalize(); rAvg /= nB;
    const mount = list[0].mount;
    let axis = null, amp = 0;
    if (mount) {
      const pm = world.get(mount.parent || y.root);
      axis = (mount.axis ? mount.axis.clone() : new THREE.Vector3(0, 1, 0)).transformDirection(pm).normalize();
      amp = mount.o.amp || 0;
    }
    entries.push({
      kind: list[0].kind,
      p: [pAvg.x, pAvg.y, pAvg.z],
      d: [dAvg.x, dAvg.y, dAvg.z],
      r: rAvg,
      barrels: nB,
      turn: !!mount,
      amp,
      axis: axis ? [axis.x, axis.y, axis.z] : null,
      drawn: list[0].drawn,
      mount,
      triKeys: mergedKeys,
      // Keep individual barrel muzzles for multi-barrel field-of-fire rays
      muzzles: list.map((x) => [x.p.x, x.p.y, x.p.z]),
    });
  }

  for (const sh of y._shams) {
    const W = world.get(sh.part);
    const p0 = sh.barrels[0].p.clone().applyMatrix4(W);
    const p1 = sh.barrels[1].p.clone().applyMatrix4(W);
    const pAvg = p0.clone().add(p1).multiplyScalar(0.5);
    const dAvg = sh.barrels[0].d.clone().add(sh.barrels[1].d).transformDirection(W).normalize();
    const rAvg = (sh.barrels[0].r + sh.barrels[1].r) * 0.5;
    entries.push({
      kind: 'rail',
      p: [pAvg.x, pAvg.y, pAvg.z],
      d: [dAvg.x, dAvg.y, dAvg.z],
      r: rAvg,
      barrels: 2,
      turn: false,
      amp: 0,
      axis: null,
      drawn: true,
      mount: null,
      triKeys: sh._triKeys,
      muzzles: [[p0.x, p0.y, p0.z], [p1.x, p1.y, p1.z]],
    });
  }

  // Build flat triangle buffer in deployed-at-rest ship space, tagging fixed gun triangles
  // Build lookup: part.id -> Map<triKey, gunIndex>
  const keyToGun = new Map();
  entries.forEach((e, gi) => {
    if (e.mount) return; // turning mounts are excluded cleanly by partId
    for (const [pid, setK] of e.triKeys) {
      let m = keyToGun.get(pid);
      if (!m) { m = new Map(); keyToGun.set(pid, m); }
      for (const k of setK) m.set(k, gi);
    }
  });

  // Precompute part children for turning mount exclusion
  const childrenOf = new Map();
  for (const p of y.all) {
    if (p.parent) {
      let c = childrenOf.get(p.parent);
      if (!c) { c = []; childrenOf.set(p.parent, c); }
      c.push(p);
    }
  }
  const mountSkipParts = (mount) => {
    const s = new Set();
    const addSub = (p) => { s.add(p.id); for (const c of childrenOf.get(p) || []) addSub(c); };
    addSub(mount);
    // If parent is an 'open' lift column holding only this sweep turret, exclude the lift column too
    if (mount.parent?.kind === 'open' && (childrenOf.get(mount.parent)?.length || 0) === 1) {
      s.add(mount.parent.id);
    }
    return s;
  };

  let totalTris = 0;
  for (const p of y.all) if (p.geo) totalTris += p.geo.attributes.position.count / 3;
  const tris = new Float64Array(totalTris * 9);
  const partIds = new Int32Array(totalTris);
  const gunTags = new Int32Array(totalTris).fill(-1);
  let tIdx = 0;
  const tv = new THREE.Vector3();
  for (const p of y.all) {
    if (!p.geo) continue;
    const arr = p.geo.attributes.position.array;
    const W = world.get(p);
    const e = W.elements;
    const km = keyToGun.get(p.id);
    for (let i = 0; i < arr.length; i += 9) {
      const ax = arr[i], ay = arr[i + 1], az = arr[i + 2];
      const bx = arr[i + 3], by = arr[i + 4], bz = arr[i + 5];
      const cx = arr[i + 6], cy = arr[i + 7], cz = arr[i + 8];
      if (km) {
        const tag = km.get(triKey(ax, ay, az, bx, by, bz, cx, cy, cz));
        if (tag !== undefined) gunTags[tIdx] = tag;
      }
      partIds[tIdx] = p.id;
      const o = tIdx * 9;
      tris[o] = e[0] * ax + e[4] * ay + e[8] * az + e[12];
      tris[o + 1] = e[1] * ax + e[5] * ay + e[9] * az + e[13];
      tris[o + 2] = e[2] * ax + e[6] * ay + e[10] * az + e[14];
      tris[o + 3] = e[0] * bx + e[4] * by + e[8] * bz + e[12];
      tris[o + 4] = e[1] * bx + e[5] * by + e[9] * bz + e[13];
      tris[o + 5] = e[2] * bx + e[6] * by + e[10] * bz + e[14];
      tris[o + 6] = e[0] * cx + e[4] * cy + e[8] * cz + e[12];
      tris[o + 7] = e[1] * cx + e[5] * cy + e[9] * cz + e[13];
      tris[o + 8] = e[2] * cx + e[6] * cy + e[10] * cz + e[14];
      tIdx++;
    }
  }
  void tv;

  const bvh = buildBVH(tris, partIds, gunTags);

  // Compute true bilateral Z-mirror symmetry: check both Z bounds and 3D mirrored triangle bins
  const len = Math.round(L.len);
  const step = Math.max(1, len * 0.015);
  let minZ = Infinity, maxZ = -Infinity;
  const bins = new Set();
  for (let i = 0; i < totalTris; i++) {
    const o = i * 9;
    const xc = (tris[o] + tris[o + 3] + tris[o + 6]) / 3;
    const yc = (tris[o + 1] + tris[o + 4] + tris[o + 7]) / 3;
    const zc = (tris[o + 2] + tris[o + 5] + tris[o + 8]) / 3;
    if (Math.abs(zc) > step * 0.5) bins.add(`${Math.round(xc / step)},${Math.round(yc / step)},${Math.round(zc / step)}`);
    for (let k = 2; k < 9; k += 3) {
      if (tris[o + k] < minZ) minZ = tris[o + k];
      if (tris[o + k] > maxZ) maxZ = tris[o + k];
    }
  }
  let matchedBins = 0;
  for (const key of bins) {
    const parts = key.split(',');
    if (bins.has(`${parts[0]},${parts[1]},${-Number(parts[2])}`)) matchedBins++;
  }
  const sym = totalTris > 0 && Math.abs(minZ + maxZ) <= step
    && (bins.size === 0 || matchedBins / bins.size >= 0.96);

  // Raycast field of fire for each gun
  const guns = entries.map((e, gi) => {
    const skipParts = e.mount ? mountSkipParts(e.mount) : null;
    const skipGunTag = e.mount ? -2 : gi;
    // Slight forward nudge along barrel axis keeps fixed muzzles flush with hull skin from self-clipping their own mouth face
    const muzzleShift = e.mount ? 0 : Math.max(0.02, e.r * 0.15);
    const fof = fieldOfFire(bvh, e.muzzles, e.d, { tMin: LIMITS.rayEps, skipParts, skipGunTag, muzzleShift });
    const row = {
      ship: id,
      kind: e.kind,
      p: e.p.map((v) => clean(v, 2)),
      d: e.d.map((v) => clean(v, 4)),
      bore: clean(e.r * 2, 3),
      barrels: e.barrels,
      turn: e.turn,
      ...(e.turn ? { amp: clean(e.amp, 3), pitch: [LIMITS.pitchLow, LIMITS.pitchHigh], axis: e.axis.map((v) => clean(v, 4)) } : {}),
      ...(e.drawn ? { drawn: true } : {}),
      free: fof.free,
      share: fof.share,
      ...(fof.blockedRest ? { blockedRest: true } : {}),
      ...(fof.blind ? { blind: true } : {}),
    };
    return row;
  });

  // Dispose Three.js geometries/materials so memory stays low across 283 ships
  G.traverse((o) => {
    o.geometry?.dispose();
    o.material?.userData?.u?.uAO?.value?.dispose?.();
    o.material?.userData?.first?.dispose?.();
    o.material?.dispose?.();
  });

  const banks = groupBanks(guns, len);
  return {
    id, name, fleet, set, key, len, sym,
    cells, tubes,
    ...(drawnCells ? { drawnCells } : {}),
    ...(drawnTubes ? { drawnTubes } : {}),
    guns, banks,
  };
}

// ---------- Worker / CLI runner ----------
const THIS_FILE = fileURLToPath(import.meta.url);

if (!isMainThread && workerData?.__gunListWorker) {
  const { threeDir, items } = workerData;
  registerHooks({ resolve: (s, c, next) => next(s === 'three' ? pathToFileURL(resolve(threeDir, 'build/three.module.js')).href : s, c) });
  const THREE = await import('three');
  const { Yard, assemble, motionTo } = await import('./yard.js');
  const { fleet } = await import('./game-models.js');
  const results = [];
  for (const item of items) {
    const m = await fleet(item.fleet, item.set);
    const entry = m.models[item.set][item.key];
    const ship = extractShipGuns({
      id: item.id, name: entry[0], fleet: item.fleet, set: item.set, key: item.key,
      pal: m.pal, look: m.look, buildFn: entry[2],
    }, { Yard, assemble, motionTo, THREE });
    results.push({ index: item.index, ship });
  }
  parentPort.postMessage(results);
} else if (isMainThread && process.argv[1] && resolve(process.argv[1]) === resolve(THIS_FILE)) {
  const threeDir = process.argv[2] || process.env.THREE_DIR;
  if (!threeDir) {
    console.error('usage: node previews/westerlund/gun-list.mjs <three folder>  (or set THREE_DIR)');
    process.exit(2);
  }
  const { FLEETS, catalog } = await import('./data.js');
  const work = [];
  for (const row of FLEETS) {
    const f = row[3];
    for (const q of catalog(f)) {
      if (q.sec !== 'ship' || q.set === 'S') continue;
      work.push({ index: work.length, id: `${f}-${q.set}-${q.key}`, fleet: f, set: q.set, key: q.key });
    }
  }
  const nWorkers = Math.min(4, Math.max(1, cpus().length), work.length);
  const buckets = Array.from({ length: nWorkers }, () => []);
  work.forEach((item, i) => buckets[i % nWorkers].push(item));

  const t0 = Date.now();
  const ships = new Array(work.length);
  await Promise.all(buckets.map((items) => new Promise((ok, fail) => {
    const w = new Worker(THIS_FILE, { workerData: { __gunListWorker: true, threeDir, items } });
    w.on('message', (list) => { for (const { index, ship } of list) ships[index] = ship; });
    w.on('error', fail);
    w.on('exit', (code) => (code === 0 ? ok() : fail(new Error(`worker exited with ${code}`))));
  })));

  const outPath = resolve(dirname(THIS_FILE), 'gun-list.js');
  const dirsRounded = DIRS.map((d) => d.map((v) => clean(v, 5)));
  const header = `// Written by gun-list.mjs. Do not change it by hand. Every drawn gun on every ship model, with 108-direction fields of fire (36 azimuths x 3 heights) and banks.\n`;
  const body = `${header}export const LIMITS = ${JSON.stringify(LIMITS)};\nexport const DIRS = ${JSON.stringify(dirsRounded)};\nexport const SHIPS = [\n${ships.map((s) => JSON.stringify(s)).join(',\n')}\n];\n`;
  writeFileSync(outPath, body);
  const kb = (Buffer.byteLength(body, 'utf8') / 1024).toFixed(1);
  const totalGuns = ships.reduce((n, s) => n + s.guns.length, 0);
  const drawnGuns = ships.reduce((n, s) => n + s.guns.filter((g) => g.drawn).length, 0);
  const blocked = ships.reduce((n, s) => n + s.guns.filter((g) => g.blockedRest || g.blind).length, 0);
  console.log(`Wrote gun-list.js: ${ships.length} ships, ${totalGuns} guns (${drawnGuns} drawn-only), ${blocked} blocked/blind, ${kb} KB in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
