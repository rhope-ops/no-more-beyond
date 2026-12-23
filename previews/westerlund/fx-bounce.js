// Flying pieces that are too small and too many for collide.js: torn plates, pipes, stones. They too bounce off ships, off wreck pieces and off each other.
// A piece flies in a straight line, so its whole way is known at its birth. path() finds each contact there and gives the way as straight legs. After that a piece costs nothing: the drawing takes the leg of the moment.
// The law is the one of collide.js: how much speed comes back depends on the speed, and torn metal rubs. A small piece weighs nothing against a ship, so the ship does not feel it. Two pieces share their momentum by their mass (r^3).
// No drawing here and no library: it runs in a test (fx-bounce.test.mjs). Matrices are the 16 numbers of a three.js matrix
import { bounce } from './collide.js';
export const LIMITS = { legs: 3, cells: 72, walk: 110, near: 48, bodies: 6, picture: 40, reach: Infinity };   // legs of one piece, boxes along the longest side of a ship, looks on one line, large pieces that can meet each other, wreck pieces of one ship that count, pieces that get their way in one picture (one more flies straight, or waits for the next picture), metres between two ships from which on their wreck pieces do not meet (a fleet battle lowers it)
const GRIP = .4, { min, max, abs, floor, ceil, sqrt } = Math;

// ---------- the solid boxes of a ship, in its rest space
class Grid {
  constructor(lo, hi, h) { this.h = h; this.lo = lo.map((x) => x - h * 1.5); this.n = hi.map((x, i) => max(1, ceil((x - this.lo[i]) / h) + 2)); this.at = new Int32Array(this.n[0] * this.n[1] * this.n[2]).fill(-1); }
  index(x, y, z) { const { lo, h, n } = this, a = floor((x - lo[0]) / h), b = floor((y - lo[1]) / h), c = floor((z - lo[2]) / h); return a < 0 || b < 0 || c < 0 || a >= n[0] || b >= n[1] || c >= n[2] ? -1 : a + n[0] * (b + n[1] * c); }
  put(x, y, z, v) { const i = this.index(x, y, z); if (i >= 0 && this.at[i] < 0) this.at[i] = v; }
}
// from triangles: lists of numbers, 9 for each triangle. A box counts when a triangle goes through it
export function hullGrid(lists) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const P of lists) for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
  const h = max(...hi.map((x, i) => x - lo[i])) / LIMITS.cells, g = new Grid(lo, hi, h); for (const P of lists) for (let i = 0; i < P.length; i += 9) { const ax = P[i], ay = P[i + 1], az = P[i + 2], bx = P[i + 3] - ax, by = P[i + 4] - ay, bz = P[i + 5] - az, cx = P[i + 6] - ax, cy = P[i + 7] - ay, cz = P[i + 8] - az, n = ceil(sqrt(max(bx * bx + by * by + bz * bz, cx * cx + cy * cy + cz * cz)) / h / .6); if (n < 2) { g.put(ax + (bx + cx) / 3, ay + (by + cy) / 3, az + (bz + cz) / 3, 0); continue; } for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) g.put(ax + (bx * u + cx * v) / n, ay + (by * u + cy * v) / n, az + (bz * u + cz * v) / n, 0); } return g;
}
// from the cells of a ship that can break (sim.js): each box knows its cell, so it counts only while that cell is there
export function cellGrid(sim) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], list = []; let h = 0; for (const u of sim.units) { h = max(h, u.s); for (let i = 0; i < u.n; i++) { const c = u.cells[i]; for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], c[k]); hi[k] = max(hi[k], c[k]); } } } h = max(h, ...hi.map((x, i) => (x - lo[i]) / LIMITS.cells)); const g = new Grid(lo, hi, h); for (const u of sim.units) for (let i = 0; i < u.n; i++) { g.put(...u.cells[i], list.length); list.push(u, i); } g.list = list; return g; }

// ---------- one straight line against one grid, in the space of the grid. alive(value of the box): is it there. Returns the time of contact, or -1; N gets the way out
// looks into boxes (n) and ships that a line was tried against (ships) since the start: a count of the work and not a clock, so a test of it gives the same answer on every computer
export const LOOKS = { n: 0, ships: 0 };
const N = [0, 0, 0];
function walk(g, px, py, pz, vx, vy, vz, r, T, alive) {
  const { lo, h, n, at } = g, P = [px, py, pz], W = [vx, vy, vz], v = sqrt(vx * vx + vy * vy + vz * vz); if (v < 1e-6) return -1; let t0 = 0, t1 = T; for (let k = 0; k < 3; k++) { const a = lo[k], b = lo[k] + n[k] * h; if (abs(W[k]) < 1e-9) { if (P[k] < a || P[k] > b) return -1; continue; } const x = (a - P[k]) / W[k], y = (b - P[k]) / W[k]; t0 = max(t0, min(x, y)); t1 = min(t1, max(x, y)); } if (t0 >= t1) return -1;
  const full = (x, y, z) => { const i = g.index(x, y, z); return i >= 0 && at[i] >= 0 && alive(at[i]); }, step = max(h * .6 / v, (t1 - t0) / LIMITS.walk); let free = 2, t = t0; if (t0 === 0 && full(px, py, pz)) { free = 0; t = 1.5 * h / v; } // a piece that is born in the hull has to come out of it first
  for (; t <= t1; t += step) { LOOKS.n++; const x = px + vx * t, y = py + vy * t, z = pz + vz * t; if (!full(x, y, z)) { free++; continue; } if (free < 2) { free = 0; continue; }
    // the way out: the boxes near the contact lie in a plane, and its normal is the direction in which they spread least (inverse iteration on their spread)
    let A = .02, B = 0, C = 0, D = .02, E = 0, F = .02, a = -vx / v, b = -vy / v, c = -vz / v; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (let k = -2; k < 3; k++) if ((i || j || k) && full(x + i * h, y + j * h, z + k * h)) { const w = 1 / (i * i + j * j + k * k); A += i * i * w; B += i * j * w; C += i * k * w; D += j * j * w; E += j * k * w; F += k * k * w; }
    const p = D * F - E * E, q = C * E - B * F, s = B * E - C * D, u = A * F - C * C, e = B * C - A * E, f = A * D - B * B; for (let k = 0; k < 4; k++) { const X = p * a + q * b + s * c, Y = q * a + u * b + e * c, Z = s * a + e * b + f * c, l = sqrt(X * X + Y * Y + Z * Z) || 1; a = X / l; b = Y / l; c = Z / l; }
    const d = a * vx + b * vy + c * vz; if (d > 0) { a = -a; b = -b; c = -c; } if (abs(d) < .05 * v) { a = -vx / v; b = -vy / v; c = -vz / v; } N[0] = a; N[1] = b; N[2] = c; return max(0, t - step * .5 - r / v); } return -1;
}

// ---------- the space of one scene
const turn = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
// the inverse of a matrix that moves, turns and scales evenly
const back = (m) => { const s = 1 / (m[0] * m[0] + m[1] * m[1] + m[2] * m[2]), o = [m[0] * s, m[4] * s, m[8] * s, 0, m[1] * s, m[5] * s, m[9] * s, 0, m[2] * s, m[6] * s, m[10] * s, 0, 0, 0, 0, 1]; for (let k = 0; k < 3; k++) o[12 + k] = -(o[k] * m[12] + o[4 + k] * m[13] + o[8 + k] * m[14]); return o; };
const hypot = (x, y, z) => sqrt(x * x + y * y + z * z), BALLS = new WeakMap(), ROUND = new WeakMap();
// a hull as a few hundred balls in its own space: coarse boxes of its grid
function ballsOf(s, most) { let o = BALLS.get(s.key); if (o) return o; let g = HULLS.get(s.key); if (!g) HULLS.set(s.key, g = hullGrid(s.lists())); let f = 3, seen; do { seen = new Map(); f += 1; for (let i = 0; i < g.at.length; i++) if (g.at[i] >= 0) { const x = i % g.n[0], y = floor(i / g.n[0]) % g.n[1], z = floor(i / g.n[0] / g.n[1]), k = floor(x / f) + 1024 * (floor(y / f) + 1024 * floor(z / f)), c = seen.get(k) || seen.set(k, [0, 0, 0, 0]).get(k); c[0]++; c[1] += x; c[2] += y; c[3] += z; } } while (seen.size > most);
  o = { r: g.h * f * .62, at: [...seen.values()].map(([c, x, y, z]) => [g.lo[0] + (x / c + .5) * g.h, g.lo[1] + (y / c + .5) * g.h, g.lo[2] + (z / c + .5) * g.h]) }; BALLS.set(s.key, o); return o; }
// does a point that flies from q with speed w stay out of a ball of radius R that moves with this body, for T seconds?
const miss = ({ p, v }, R, q, w, T) => { const x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2], a = w[0] - v[0], b = w[1] - v[1], c = w[2] - v[2], C = x * x + y * y + z * z - R * R; if (C <= 0) return false; const d = x * a + y * b + z * c, A = a * a + b * b + c * c; return d <= 0 || d * d < A * C || d - sqrt(d * d - A * C) > T * A; };
const HULLS = new WeakMap(), CELLS = new WeakMap(), always = () => true;
export class Solids {
  // whole: ask every ship each time (only the test does that)
  constructor({ whole = false } = {}) { this.whole = whole; this.list = []; this.live = []; this.fans = new Map(); this.fresh = 0; this.at = -1; }
  // a ship. key: the thing that several copies share (one grid for all of them). lists(): its triangles. matrix(): where it is now. sim(): its damage simulation, or nothing
  // there(): false while it is gone, for example a rock that broke
  add({ key, lists, matrix, sim, there }) { if (!sim && !HULLS.has(key)) HULLS.set(key, hullGrid(lists())); this.list.push({ key, lists, matrix, sim, there }); return this; }
  drop(keys) { this.list = this.list.filter((s) => !keys.has(s.key)); }
  clear() { this.live.length = 0; this.fans.clear(); }
  // a ball round the hull at rest: { c, r }
  round(s) { let o = ROUND.get(s.key); if (!o) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const P of s.lists()) for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; } ROUND.set(s.key, o = { c: lo.map((x, i) => (x + hi[i]) / 2), r: sqrt(lo.reduce((q, x, i) => q + (hi[i] - x) ** 2, 0)) / 2 * 1.1 }); } return o; }
  // the largest wreck pieces of a ship that breaks, and a ball round all of them. Worked out again only after a step or a change of the simulation
  wreck(s, S) {
    const n = S.chunks.length + S.bodies.length * 65536; if (!this.whole && s.of === S && s.t === S.t && s.n === n && s.hits === S.hits) return s; s.of = S; s.t = S.t; s.n = n; s.hits = S.hits; const T = []; for (const b of S.bodies) if (b.chunks.size && (T.length < LIMITS.bodies || b.m > T[T.length - 1].m)) { let i = T.length; while (i > 0 && T[i - 1].m < b.m) i--; T.splice(i, 0, b); if (T.length > LIMITS.bodies) T.pop(); } s.top = T;
    let u = 0, fast = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const x of S.units) u = max(u, x.s); s.part = []; for (const b of T) { let o = b.shape; if (!o || o.com !== b.com || o.n !== b.chunks.size || o.big && !o.big.cells.length) { /* made again only when the body has changed: it then gets a new com */ let r = 0, big = null; for (const c of b.chunks) { if (!c.mid) continue; if (c.cells.length && !c.pre && !c.live && (!big || c.cells.length > big.cells.length)) big = c; const m = c.mid, x = b.com, d = S.inBody(c, m); r = max(r, hypot(d[0] - x[0], d[1] - x[1], d[2] - x[2]) + c.R, c.pre || c.live ? hypot(m[0] - x[0], m[1] - x[1], m[2] - x[2]) + c.R : 0); /* meet() looks for such a part where it was at rest */ if (c.live && !c.pre) { const a = c.u.at; r = max(r, hypot(a[0] - x[0], a[1] - x[1], a[2] - x[2]) + hypot(m[0] - a[0], m[1] - a[1], m[2] - a[2]) + c.R); } /* it turns */ } o = b.shape = { b, com: b.com, n: b.chunks.size, r: r + u * 3, big }; } s.part.push(o); const r = o.r; for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], b.p[k] - r); hi[k] = max(hi[k], b.p[k] + r); } fast = max(fast, sqrt(b.v[0] ** 2 + b.v[1] ** 2 + b.v[2] ** 2)); }
    s.c = lo.map((x, i) => (x + hi[i]) / 2); s.r = T.length ? sqrt(lo.reduce((q, x, i) => q + (hi[i] - x) ** 2, 0)) / 2 : -1e9; s.fast = fast; return s; }
  // can this line come near this ship at all? Most cannot, and that is the whole cost of them
  far(s, S, m, p, v, r, T) { if (this.whole) return false; const o = S ? this.wreck(s, S) : this.round(s), c = o.c, k = sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]), x = m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12] - p[0], y = m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13] - p[1], z = m[2] * c[0] + m[6] * c[1] + m[10] * c[2] + m[14] - p[2], R = (o.r + (S ? o.fast * T : 0)) * k + r; if (R < 0) return true; const q = x * x + y * y + z * z - R * R; if (q <= 0) return false; const d = x * v[0] + y * v[1] + z * v[2], a = v[0] * v[0] + v[1] * v[1] + v[2] * v[2]; return d <= 0 || d * d < a * q || d - sqrt(d * d - a * q) > T * a; }
  // the other ships as balls in the space of the ship with this matrix, for the wreck pieces of collide.js: at most `most` balls for each. box: { lo, hi } of this ship. A ball that would touch it from the start is left out, and so is a ship farther away than LIMITS.reach. The balls of a hull are made one time
  others(m, box, most = 260) {
    const inv = back(m), out = [], ki = sqrt(inv[0] * inv[0] + inv[1] * inv[1] + inv[2] * inv[2]), mid = turn(m, ...box.lo.map((x, i) => (x + box.hi[i]) / 2), 1), R = sqrt(box.lo.reduce((q, x, i) => q + (box.hi[i] - x) ** 2, 0)) / 2 / ki;
    for (const s of this.list) { const n = s.matrix(); if (n === m || !s.lists || s.there) continue; const k0 = sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]), h = this.round(s), at = turn(n, ...h.c, 1); if (hypot(at[0] - mid[0], at[1] - mid[1], at[2] - mid[2]) > R + h.r * k0 + LIMITS.reach / ki) continue;
      const o = ballsOf(s, most), r = o.r * k0 * ki, balls = []; for (const q of o.at) { const p = turn(inv, ...turn(n, q[0], q[1], q[2], 1), 1); if (p.some((x, i) => x < box.lo[i] - r || x > box.hi[i] + r)) balls.push({ p, r }); } if (balls.length) out.push({ of: s, balls }); } return out; }
  // makes the balls of a hull before somebody needs them: it takes up to 130 ms. False: they are there
  ready(s) { if (BALLS.has(s.key)) return false; ballsOf(s, 260); this.round(s); return true; }
  // the first contact of a line with a ship: { t, n, v: speed of the thing that is hit } in world space
  meet(p, v, r, T) {
    let best = null; const take = (g, m, inv, q, w, k, alive, out, bv) => { const t = walk(g, q[0], q[1], q[2], w[0], w[1], w[2], r * k, best ? best.t : T, alive); if (t < 0 || (best && t >= best.t)) return; const n = turn(m, ...out(N), 0), l = sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]); best = { t, n: n.map((x) => x / l), v: bv }; };
    for (const s of this.list) { if (s.there && !s.there()) continue; const m = s.matrix(), S = s.sim?.(); if (this.far(s, S, m, p, v, r, best ? best.t : T)) continue; LOOKS.ships++; const inv = back(m), k = sqrt(inv[0] * inv[0] + inv[1] * inv[1] + inv[2] * inv[2]), q = turn(inv, ...p, 1), w = turn(inv, ...v, 0);
      if (!S) { let g = HULLS.get(s.key); if (!g) HULLS.set(s.key, g = hullGrid(s.lists())); take(g, m, inv, q, w, k, always, (n) => n, [0, 0, 0]); continue; }
      let g = CELLS.get(S); if (!g) CELLS.set(S, g = cellGrid(S)); const L = g.list, B = this.wreck(s, S).part;
      for (const { b, r: size, big: c } of B) { if (!c || (!this.whole && miss(b, size + r * k, q, w, best ? best.t : T))) continue; const rel = w.map((x, i) => x - b.v[i]), a = S.toRest(c, q), e = S.toRest(c, q.map((x, i) => x + rel[i])), d = e.map((x, i) => x - a[i]), back3 = (n) => { const o = S.place(c, [0, 0, 0]), z = S.place(c, n); return z.map((x, i) => x - o[i]); }; take(g, m, inv, a, d, k, (i) => { const o = L[i].own[L[i + 1]]; return o >= 0 && S.chunks[o].body === b; }, back3, turn(m, ...b.v, 0)); } }
    return best;
  }
  // the speed after a contact with something heavy
  off(v, n, u) { const w = v.map((x, i) => x - u[i]), d = w[0] * n[0] + w[1] * n[1] + w[2] * n[2], e = bounce(-d), t = w.map((x, i) => x - d * n[i]), l = sqrt(t[0] * t[0] + t[1] * t[1] + t[2] * t[2]), f = l > 1e-9 ? max(0, 1 - GRIP * (1 + e) * -d / l) : 0; return t.map((x, i) => x * f - e * d * n[i] + u[i]); }
  // the way of a piece: [{ t, p, v }], each leg from its time on. r: radius, T: how long it lives. The first leg starts at 0
  path(p, v, r, T) { const out = [{ t: 0, p: [...p], v: [...v] }]; while (out.length < LIMITS.legs) { const a = out[out.length - 1], h = this.list.length && this.meet(a.p, a.v, r, T - a.t); if (!h) break; const w = this.off(a.v, h.n, h.v); out.push({ t: a.t + h.t, p: a.p.map((x, i) => x + a.v[i] * h.t + h.n[i] * r * .05), v: w }); } return out; }
  // a large piece, born at the time `now`. It can meet the other large pieces. hit(piece): a piece of before has a new way from now on. Returns the piece: { r, legs with absolute times, end, tag }
  piece(p, v, r, T, now, tag, hit) {
    if (now !== this.at) { this.at = now; this.fresh = 0; } const full = this.fresh++ < LIMITS.picture, me = { r, tag, end: now + T, legs: (full ? this.path(p, v, r, T) : [{ t: 0, p, v }]).map((l) => ({ ...l, t: l.t + now })) }, L = this.live; for (let i = L.length - 1; i >= 0; i--) if (L[i].end <= now) L.splice(i, 1); let b = null, on = null;
    const M = me.legs, R = r; for (let h = 0; h < L.length; h++) { const o = L[h], O = o.legs, sum = (R + o.r) * (R + o.r); for (let i = 0; i < M.length; i++) { const a = M[i], ap = a.p, av = a.v, a1 = i + 1 < M.length ? M[i + 1].t : me.end; for (let j = 0; j < O.length; j++) { const c = O[j]; let t0 = now + .05, t1 = j + 1 < O.length ? O[j + 1].t : o.end; if (a.t > t0) t0 = a.t; if (c.t > t0) t0 = c.t; if (a1 < t1) t1 = a1; if (b && b.t < t1) t1 = b.t; if (t0 >= t1) continue;
      const cp = c.p, cv = c.v, u = t0 - a.t, w = t0 - c.t, wx = av[0] - cv[0], wy = av[1] - cv[1], wz = av[2] - cv[2], x = ap[0] + av[0] * u - cp[0] - cv[0] * w, y = ap[1] + av[1] * u - cp[1] - cv[1] * w, z = ap[2] + av[2] * u - cp[2] - cv[2] * w, B = x * wx + y * wy + z * wz; if (B >= 0) continue; const A = wx * wx + wy * wy + wz * wz, C = x * x + y * y + z * z - sum; if (C <= 0 || A < 1e-9) continue; const D = B * B - A * C; if (D < 0) continue; const t = t0 + (-B - sqrt(D)) / A; if (t < t1) { b = { t, a, c, i, j }; on = o; } } } }
    if (b) { const at = (l) => l.p.map((x, k) => x + l.v[k] * (b.t - l.t)), P = at(b.a), Q = at(b.c), n = P.map((x, k) => (x - Q[k]) / (r + on.r)), w = b.a.v.map((x, k) => x - b.c.v[k]), d = w[0] * n[0] + w[1] * n[1] + w[2] * n[2], m = r ** 3, q = on.r ** 3, J = -(1 + bounce(-d)) * d * m * q / (m + q); me.legs.length = b.i + 1; on.legs.length = b.j + 1; me.legs.push({ t: b.t, p: P, v: b.a.v.map((x, k) => x + n[k] * J / m) }); on.legs.push({ t: b.t, p: Q, v: b.c.v.map((x, k) => x - n[k] * J / q) }); hit?.(on); }
    L.push(me); if (L.length > LIMITS.near) L.shift(); return me;
  }
  // many pieces whose way is a function of their age. key: what makes this fan different from others. make(i): { p, v, r } of piece i. It gives { from, ways }: ways[i] is empty as long as the piece still waits for its way, and then it flies straight. picture(): call it once for each picture
  fan(key, from, n, T, make) {
    let l = this.fans.get(key); if (!l) { if (this.fans.size > 90) this.fans.clear(); this.fans.set(key, l = []); } let f = l.find((f) => (f.from[0] - from[0]) ** 2 + (f.from[1] - from[1]) ** 2 + (f.from[2] - from[2]) ** 2 < 9); if (!f) { l.push(f = { from: [...from], ways: [] }); if (l.length > 6) l.shift(); }
    while (f.ways.length < n && this.fresh < LIMITS.picture) { this.fresh++; const q = make(f.ways.length); f.ways.push(this.path(q.p, q.v, q.r, T)); } return f;
  }
  picture() { this.fresh = 0; }
}
// the leg of the moment. a: age, on the clock of the legs
export const leg = (legs, a) => { let l = legs[0]; for (let i = 1; i < legs.length && legs[i].t <= a; i++) l = legs[i]; return l; };
// a ship of yard.js (u: its userData, g: the group in the scene) for add(). own: it has a damage simulation of its own
export const solidShip = (g, u, own) => ({ key: u, lists: () => u.parts.filter((p) => p.geo).map((p) => p.geo.attributes.position.array), matrix: () => g.matrixWorld.elements, sim: own ? () => u.sim : null });
// a plain mesh, for example a rock. It counts while it is visible
export const solidMesh = (m) => ({ key: m.geometry, lists: () => { const g = m.geometry, p = g.attributes.position.array, ix = g.index?.array; return [ix ? Float32Array.from({ length: ix.length * 3 }, (_, i) => p[ix[(i / 3) | 0] * 3 + i % 3]) : p]; }, matrix: () => m.matrixWorld.elements, there: () => { for (let o = m; o; o = o.parent) if (!o.visible) return false; return true; } });
