// Collisions of everything that is solid: wreck pieces, hulls, cargo, escape pods, reactors, rocks, stations. Rigid bodies, no drawing, no library.
//
// Interface:
//   const w = new World([ship, other, rock]);       a Sim (sim.js), or what ball() / body() below gives. A Sim makes a World of its own; a shared World takes its place
//   each step: ship.step(); other.step(); w.step(); a Sim that is alone calls its own World, so then only ship.step()
//   w.put(ship, { p, q, v, o })                     moves a whole Sim: all of them share one space, in m and s
//   body({ balls: [{ p, r }], m, p, v, q, o, fixed })   a rock, a boat, a dock: balls that move as one. ball(r, m, p, v) is the short form. m in the mass unit of the Sims (tonnes)
//   ship.fixed = true                               a station or a dock that is itself a Sim: it can be hurt, but it does not move
//   ship.world = null                               no collisions for this Sim any more (a film that leads each piece by hand)
//   w.add(x), w.remove(x)                           a body has .took: the energy that it had to swallow (tonnes x m2/s2 = kJ). w.lost, w.spent, w.heat: energy out of the motion, into cells, into dust
//   w.work: cells looked at in the last step. LIMIT.work bounds it. A count, not a clock, so the same seed gives the same fight on every computer
//
// Shape: the hull cells of sim.js. A cell never moves inside its unit, so one grid for each unit lasts for the whole fight. The cells of the finer piece are balls. They are tested against the skin
// through the three nearest cells of the other piece, so there are no holes between cells and no bumps. Law: one impulse at one shared point at the moment of contact, so momentum and angular
// momentum are kept to rounding. Each impulse is checked to take energy, never to give it. Nobody is pushed out of a hull: overlap is stopped before it happens, and a piece keeps the overlap it was born with.
export const LIMIT = { work: 5000, search: 1200, bricks: 6000, pair: 160, keep: 10, contacts: 1500, passes: 10, blows: 60, sub: 96 };
let STAMP = 0;                               // marks on cells. One count for all Worlds: a Sim can go from one to another
const MANY = 24;                             // new bodies in one step: then the rest of the work waits
const FEW = 8;                               // cells: a piece this small needs no order inside
const BALL = .5;                             // radius of a cell as a share of its size
const GRIP = .4;                             // sample: dry friction of torn metal
const SPALL = .15;                           // sample: share of the energy of a blow that the broken pieces take with them
const KILL = 14;                             // m/s: sample. A jolt that a pod and its people do not survive
// law: at these speeds metal yields, so little comes back, and less at more speed (plastic impact: e falls with v^-1/4). sample: .34 at 1 m/s, so .19 at 10 and .11 at 100
export const bounce = (v) => (v < .25 ? 0 : v < 1 ? .34 * v : .34 * v ** -.25);
const { min, max, abs, sqrt, floor, ceil } = Math, hypot = (x, y, z) => sqrt(x * x + y * y + z * z); // Math.hypot is many times slower

// ---- the cells of one unit, by lattice box
const GRIDS = new WeakMap();
function gridOf(u) {
  let g = GRIDS.get(u.cells); if (g) return g; const L = u.cells, n = L.length, P = new Float64Array(n * 3), w = u.s; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity; for (let i = 0; i < n; i++) { const c = L[i], x = c[0], y = c[1], z = c[2]; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const ox = floor(x0 / w) - 1, oy = floor(y0 / w) - 1, oz = floor(z0 / w) - 1, nx = floor(x1 / w) - ox + 2, ny = floor(y1 / w) - oy + 2, nz = floor(z1 / w) - oz + 2, head = new Int32Array(nx * ny * nz).fill(-1), next = new Int32Array(n); for (let i = 0; i < n; i++) { const k = floor(P[i * 3] / w) - ox + nx * (floor(P[i * 3 + 1] / w) - oy + ny * (floor(P[i * 3 + 2] / w) - oz)); next[i] = head[k]; head[k] = i; }
  g = { P, w, ox, oy, oz, nx, ny, nz, head, next }; GRIDS.set(L, g); return g;
}
// what a cell can take, as mass: a Sim can give each cell its own kg. For the motion a cell has the mass that settle() in sim.js gives it, so that the centre of mass is the same one
const heft = (s, u, i) => (s.kg ? s.kg[u.id][i] / (1000 * (s.spec.tonnes || s.whole) / s.whole) : u.mass);

// short lists of numbers: a plain array is made much faster than a typed one, and hundreds of pieces are born in one step
const nums = (n) => { const a = [.5, .5, .5]; while (a.length < n) a.push(.5); return a.fill(0); };
// What stays the same about a chunk until it loses cells: mass, inertia, box, and its cells in bricks of 4 x 4 x 4
class Form {
  constructor(c) { this.c = c; this.ref = null; this.M = nums(12); this.T = nums(12); this.I = nums(6); this.mid = nums(3); this.lo = nums(3); this.hi = nums(3); this.X = 0.5; this.Y = 0.5; this.Z = 0.5; this.R = 0.5; this.m = 0.5; this.balls = null; this.took = 0.5; this.took = 0; this.u = null; this.s = 0.5; this.rho = 0.5; this.id = 0; this.nb = 0; this.idx = this.start = this.sph = null; this.g = null; this.due = null; this.dead = null; this.sum = nums(10); this.was = 0; this.ready = false; this.near = null; }
  // mass, centre, inertia and box: one pass over the cells. When a chunk only gets smaller, what is gone is taken off
  cells() {
    const c = this.c, u = c.u, g = this.g = gridOf(u), P = g.P, L = c.cells, n = L.length, lo = this.lo, hi = this.hi, A = this.sum, w = u.mass, mx = P[0], my = P[1], mz = P[2]; this.ref = L; this.u = u; this.s = u.s; this.rho = u.s * BALL; this.id = c.id; this.due = u.due ??= new Uint8Array(u.n);
    if (!n) { this.m = 0; this.nb = 0; this.R = 0; return; }
    if (this.ready && n > this.was * .7) { const idx = this.idx, own = u.own, dead = this.dead; for (let j = 0; j < idx.length; j++) { const i = idx[j]; if (own[i] === this.id || dead[j]) continue; dead[j] = 1; const o = i * 3, a = P[o] - mx, b = P[o + 1] - my, d = P[o + 2] - mz; A[0] -= 1; A[1] -= a; A[2] -= b; A[3] -= d; A[4] -= a * a; A[5] -= b * b; A[6] -= d * d; A[7] -= a * b; A[8] -= a * d; A[9] -= b * d; } }
    else { this.ready = false; this.was = n; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, sx = 0, sy = 0, sz = 0, xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0; for (let j = 0; j < n; j++) { const o = L[j] * 3, x = P[o], y = P[o + 1], z = P[o + 2], a = x - mx, b = y - my, d = z - mz; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; sx += a; sy += b; sz += d; xx += a * a; yy += b * b; zz += d * d; xy += a * b; xz += a * d; yz += b * d; }
      lo[0] = x0; lo[1] = y0; lo[2] = z0; hi[0] = x1; hi[1] = y1; hi[2] = z1; A[0] = n; A[1] = sx; A[2] = sy; A[3] = sz; A[4] = xx; A[5] = yy; A[6] = zz; A[7] = xy; A[8] = xz; A[9] = yz; }
    const k = 1 / n, x = A[1] * k, y = A[2] * k, z = A[3] * k, X = A[4] - n * x * x, Y = A[5] - n * y * y, Z = A[6] - n * z * z, own = n * u.s * u.s / 6, I = this.I, d = this.mid; this.m = n * w; d[0] = x + mx; d[1] = y + my; d[2] = z + mz; I[0] = w * (Y + Z + own); I[1] = w * (X + Z + own); I[2] = w * (X + Y + own); I[3] = -w * (A[7] - n * x * y); I[4] = -w * (A[8] - n * x * z); I[5] = -w * (A[9] - n * y * z); // each cell is itself a solid cube
    this.R = hypot(max(d[0] - lo[0], hi[0] - d[0]), max(d[1] - lo[1], hi[1] - d[1]), max(d[2] - lo[2], hi[2] - d[2])) + this.rho; if (n <= FEW) { this.ready = true; this.was = Infinity; this.idx = L; this.start = [0, n]; this.nb = 1; this.W = 0; } else if (n < 400 && !this.ready) this.bricks(); // a small piece is never late
  }
  // the cells in bricks, and a coarse map (5 boxes wide, so that a brick of a finer unit never reaches past the next place of a coarser one)
  bricks() {
    const { u, lo, hi, g } = this, P = g.P, L = this.ref, n = L.length, e = 1 / (4 * u.s), x0 = lo[0], y0 = lo[1], z0 = lo[2]; this.ready = true; this.dead = new Uint8Array(n); const bx = floor((hi[0] - x0) * e) + 1, by = floor((hi[1] - y0) * e) + 1, bz = floor((hi[2] - z0) * e) + 1, key = new Int32Array(n), count = new Int32Array(bx * by * bz + 1); for (let j = 0; j < n; j++) { const o = L[j] * 3, k = floor((P[o] - x0) * e) + bx * (floor((P[o + 1] - y0) * e) + by * floor((P[o + 2] - z0) * e)); key[j] = k; count[k + 1]++; }
    let nb = 0; const at = new Int32Array(count.length); this.start = new Int32Array(n + 1); for (let k = 0, sum = 0; k + 1 < count.length; k++) { at[k] = sum; if (count[k + 1]) { this.start[nb++] = sum; sum += count[k + 1]; } } this.start[nb] = n; this.nb = nb; this.idx = new Int32Array(n); for (let j = 0; j < n; j++) this.idx[at[key[j]]++] = L[j];
    const S = this.sph = new Float64Array(nb * 4), W = this.W = u.s * 5, qx = floor((hi[0] - x0) / W) + 3, qy = floor((hi[1] - y0) / W) + 3, qz = floor((hi[2] - z0) / W) + 3, map = this.map = new Uint8Array(qx * qy * qz); this.q = [qx, qy, qz]; for (let k = 0; k < nb; k++) { let x = 0, y = 0, z = 0, r = 0; const a = this.start[k], e = this.start[k + 1], n = e - a; for (let j = a; j < e; j++) { const o = this.idx[j] * 3; x += P[o]; y += P[o + 1]; z += P[o + 2]; const m = floor((P[o] - x0) / W) + 1 + qx * (floor((P[o + 1] - y0) / W) + 1 + qy * (floor((P[o + 2] - z0) / W) + 1)); if (map[m] !== 2) { map[m] = 2; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) map[m + a + qx * (b + qy * c)] ||= 1; } } x /= n; y /= n; z /= n; for (let j = a; j < e; j++) { const o = this.idx[j] * 3, dx = P[o] - x, dy = P[o + 1] - y, dz = P[o + 2] - z, q = dx * dx + dy * dy + dz * dz; if (q > r) r = q; } S[k * 4] = x; S[k * 4 + 1] = y; S[k * 4 + 2] = z; S[k * 4 + 3] = sqrt(r); }
  }
  // false: no cell of this chunk is nearer than one brick (5 cells) to this place
  close(x, y, z) { const W = this.W, q = this.q, X = floor((x - this.lo[0]) / W) + 1, Y = floor((y - this.lo[1]) / W) + 1, Z = floor((z - this.lo[2]) / W) + 1; return X >= 0 && Y >= 0 && Z >= 0 && X < q[0] && Y < q[1] && Z < q[2] && this.map[X + q[0] * (Y + q[1] * Z)] !== 0; }
}

// One rigid body. src: the thing that owns p, q, v and o as arrays: a body of a Sim, a pod, a rock
class Rig {
  constructor(src, sim, n) { this.src = src; this.sim = sim; this.n = n; this.com = null; this.forms = []; this.pod = false; this.solid = false; this.inOrder = false; this.rotReady = false; this.seen = 0; this.lost = null; this.check = false; this.power = 0.5; this.power = 0; this.pause = 6; this.room = 0; this.last = -99; this.tiny = false; this.fixed = false; this.fit = false; this.hot = false; this.minS = 0.5; this.far = 0.5; this.R = 0.5; this.w = 0.5; this.I = nums(6); this.J = nums(6); this.K = nums(6); this.r = nums(9); this.q = nums(4); this.clock = 0.5;
    this.m = this.px = this.py = this.pz = this.vx = this.vy = this.vz = this.ox = this.oy = this.oz = this.sx = this.sy = this.sz = this.lox = this.hix = 0.5; this.sx = this.sy = this.sz = 0; }
  load() { const { p, v, o, q } = this.src; this.clock = 0; if (q) { this.q[0] = q[0]; this.q[1] = q[1]; this.q[2] = q[2]; this.q[3] = q[3]; } else { this.q[0] = this.q[1] = this.q[2] = 0; this.q[3] = 1; } this.px = p[0]; this.py = p[1]; this.pz = p[2]; this.vx = v[0]; this.vy = v[1]; this.vz = v[2]; if (o) { this.ox = o[0]; this.oy = o[1]; this.oz = o[2]; } else this.ox = this.oy = this.oz = 0; this.sx = this.sy = this.sz = 0; this.fit = this.hot = this.rotReady = false; }
}
const matrix = (q, r) => { const x = q[0], y = q[1], z = q[2], w = q[3], xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, xw = x * w, yw = y * w, zw = z * w; r[0] = 1 - 2 * (yy + zz); r[1] = 2 * (xy - zw); r[2] = 2 * (xz + yw); r[3] = 2 * (xy + zw); r[4] = 1 - 2 * (xx + zz); r[5] = 2 * (yz - xw); r[6] = 2 * (xz - yw); r[7] = 2 * (yz + xw); r[8] = 1 - 2 * (xx + yy); return r; };
// r S r^T for a symmetric S: xx yy zz xy xz yz
const spun = (r, S, out) => { const a = S[0], b = S[1], c = S[2], d = S[3], e = S[4], f = S[5], r0 = r[0], r1 = r[1], r2 = r[2], r3 = r[3], r4 = r[4], r5 = r[5], r6 = r[6], r7 = r[7], r8 = r[8], t0 = r0 * a + r1 * d + r2 * e, t1 = r0 * d + r1 * b + r2 * f, t2 = r0 * e + r1 * f + r2 * c, t3 = r3 * a + r4 * d + r5 * e, t4 = r3 * d + r4 * b + r5 * f, t5 = r3 * e + r4 * f + r5 * c, t6 = r6 * a + r7 * d + r8 * e, t7 = r6 * d + r7 * b + r8 * f, t8 = r6 * e + r7 * f + r8 * c; out[0] = t0 * r0 + t1 * r1 + t2 * r2; out[1] = t3 * r3 + t4 * r4 + t5 * r5; out[2] = t6 * r6 + t7 * r7 + t8 * r8; out[3] = t0 * r3 + t1 * r4 + t2 * r5; out[4] = t0 * r6 + t1 * r7 + t2 * r8; out[5] = t3 * r6 + t4 * r7 + t5 * r8; return out; };
const TMP = new Float64Array(9), RC = new Float64Array(9), IC = new Float64Array(6), ONE = [0, 0, 0, 1];
const invert = (S, o) => { const a = S[0], b = S[1], c = S[2], d = S[3], e = S[4], f = S[5], A = b * c - f * f, B = e * f - d * c, C = d * f - b * e, D = 1 / (a * A + d * B + e * C); o[0] = A * D; o[1] = (a * c - e * e) * D; o[2] = (a * b - d * d) * D; o[3] = B * D; o[4] = C * D; o[5] = (d * e - a * f) * D; return o; };
const turned = (axis, a) => { const s = Math.sin(a / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)]; };

export function body({ balls, m = 1, p = [0, 0, 0], v = [0, 0, 0], q = ONE, o = [0, 0, 0], fixed = false }) {
  const V = balls.reduce((s, b) => s + b.r ** 3, 0), mid = [0, 1, 2].map((k) => balls.reduce((s, b) => s + b.p[k] * b.r ** 3, 0) / V); return { balls: balls.map((b) => ({ p: b.p.map((x, k) => x - mid[k]), r: b.r, m: m * b.r ** 3 / V })), mid, m, p: [...p], v: [...v], q: [...q], o: [...o], fixed, took: 0 }; }
export const ball = (r, m, p, v, more) => body({ balls: [{ p: [0, 0, 0], r }], m, p, v, ...more });

const FAST = 512, S1 = 24, C = new Float64Array(LIMIT.contacts * S1), CI = new Int32Array(LIMIT.contacts * 6), ORDER = new Int32Array(LIMIT.contacts), KEEP = new Float64Array(LIMIT.keep * 8), KI = new Int32Array(LIMIT.keep * 4), REL = new Float64Array(12), HIT = new Float64Array(5), NEAR = new Int32Array(64), NB = new Int32Array(192), ND = new Float64Array(64);
// C: 0-2 normal from b to a, 3-5 arm on a, 6-8 arm on b, 9 gap at the start of the step, 10 time, 11 energy, 12-14 place, 15 push so far, 16 speed at the first touch, 17 moment of the touch, 18-20 friction so far. CI: rig a, rig b, form a, form b, cell a, cell b

export class World {
  constructor(list = [], { solo = false, e = bounce, grip = GRIP } = {}) { this.solo = solo; this.e = e; this.grip = grip; this.sims = []; this.rocks = []; this.rigs = []; this.free = []; this.t = 0; this.n = 0; this.steps = 0; this.hasPods = false; this.lost = this.spent = this.heat = this.thrown = 0; this.work = this.left = this.left0 = 0; this.hits = 0; this.deep = 0; this.by = new Map(); this.forms = []; this.pairs = new Pairs(); this.list = new Int32Array(2 * 8192); this.fast = new Int32Array(FAST * 4); this.when = new Float64Array(FAST); this.order = []; for (const x of list) this.add(x); }
  add(x) { if (x.step) { this.sims.push(x); x.world = this; } else this.rocks.push(x); return this; }
  remove(x) { const l = x.step ? this.sims : this.rocks, i = l.indexOf(x); if (i >= 0) l.splice(i, 1); if (x.step && x.world === this) x.world = null; }
  put(sim, { p = [0, 0, 0], q = ONE, v = [0, 0, 0], o = [0, 0, 0] }) { const r = matrix(q, new Float64Array(9)), turn = (x) => [0, 1, 2].map((i) => r[i * 3] * x[0] + r[i * 3 + 1] * x[1] + r[i * 3 + 2] * x[2]); for (const b of sim.bodies) { const d = turn(b.p), a = b.q; b.p = d.map((x, i) => x + p[i]); b.v = turn(b.v).map((x, i) => x + v[i] + o[(i + 1) % 3] * d[(i + 2) % 3] - o[(i + 2) % 3] * d[(i + 1) % 3]); b.o = turn(b.o).map((x, i) => x + o[i]); b.q = [q[3] * a[0] + q[0] * a[3] + q[1] * a[2] - q[2] * a[1], q[3] * a[1] - q[0] * a[2] + q[1] * a[3] + q[2] * a[0], q[3] * a[2] + q[0] * a[1] - q[1] * a[0] + q[2] * a[3], q[3] * a[3] - q[0] * a[0] - q[1] * a[1] - q[2] * a[2]]; }
    for (const x of sim.pods) { x.p = turn(x.p).map((y, i) => y + p[i]); x.v = turn(x.v).map((y, i) => y + v[i]); x.d = turn(x.d); } return this; }

  // ---- which bodies exist now
  rig(src, sim) { let r = this.by.get(src); if (!r) { r = new Rig(src, sim, this.n++); this.by.set(src, r); this.rigs.push(r); } r.seen = this.steps; r.load(); return r; }
  gather() {
    this.steps++; let pods = false;
    for (let si = 0; si < this.sims.length; si++) { const s = this.sims[si], bs = s.bodies, fixed = !!s.fixed; for (let bi = 0; bi < bs.length; bi++) { const b = bs[bi]; if (!b.chunks.size) continue; const r = this.rig(b, s); r.fixed = fixed; if (r.com !== b.com) { r.com = b.com; r.solid = false; } } const ps = s.pods; for (let pi = 0; pi < ps.length; pi++) { const q = ps[pi]; if (q.ok) { const r = this.rig(q, s); if (!r.pod) this.podRig(r, s); pods = true; } } }
    for (let ki = 0; ki < this.rocks.length; ki++) { const k = this.rocks[ki], r = this.rig(k, null); r.fixed = !!k.fixed; if (r.com !== k.balls || r.m !== k.m) { r.com = k.balls; r.solid = false; } }
    this.hasPods = pods;
    const rigs = this.rigs, steps = this.steps; let j = 0; for (let i = 0; i < rigs.length; i++) { const r = rigs[i]; if (r.seen === steps) rigs[j++] = r; else this.by.delete(r.src); } rigs.length = j;
  }
  podRig(r, s) { r.pod = true; r.solid = true; const f = new Form(null), R = max(1.4, s.spec.len * .0035); f.balls = [{ p: [0, 0, 0], r: R }]; f.R = R; f.m = r.m = 3 * s.whole / (s.spec.tonnes || s.whole); r.forms = [f]; r.R = R; r.minS = R * 2; r.tiny = true; const i = .4 * r.m * R * R; r.I[0] = r.I[1] = r.I[2] = i; invert(r.I, r.J); r.room = 40; }
  // mass, inertia and parts, made again only when a body has changed
  build(r) { r.solid = true; r.rotReady = false; if (r.pod) return; const I = r.I; I.fill(0); r.forms.length = 0; r.m = 0; r.R = 0; r.minS = Infinity; r.tiny = true;
    if (r.src.balls) { const f = r.form ??= new Form(null); f.balls = r.src.balls; f.R = 0; for (const b of f.balls) { const [x, y, z] = b.p, i = .4 * b.m * b.r * b.r; I[0] += i + b.m * (y * y + z * z); I[1] += i + b.m * (x * x + z * z); I[2] += i + b.m * (x * x + y * y); I[3] -= b.m * x * y; I[4] -= b.m * x * z; I[5] -= b.m * y * z; f.R = max(f.R, hypot(x, y, z) + b.r); r.minS = min(r.minS, b.r * 2); } f.m = r.m = r.src.m; r.R = f.R; r.forms.push(f); r.tiny = false; }
    else { for (const c of r.src.chunks) { const f = c.form ??= new Form(c); if (f.ref !== c.cells) f.cells(); if (!f.m) continue; r.forms.push(f); r.m += f.m; r.tiny &&= c.bit; r.minS = min(r.minS, f.s); this.hang(f, r); const T = f.T, d = f.mid, x = T[0] * d[0] + T[1] * d[1] + T[2] * d[2] + T[3], y = T[4] * d[0] + T[5] * d[1] + T[6] * d[2] + T[7], z = T[8] * d[0] + T[9] * d[1] + T[10] * d[2] + T[11], m = f.m; RC[0] = T[0]; RC[1] = T[1]; RC[2] = T[2]; RC[3] = T[4]; RC[4] = T[5]; RC[5] = T[6]; RC[6] = T[8]; RC[7] = T[9]; RC[8] = T[10]; spun(RC, f.I, IC); I[0] += IC[0] + m * (y * y + z * z); I[1] += IC[1] + m * (x * x + z * z); I[2] += IC[2] + m * (x * x + y * y); I[3] += IC[3] - m * x * y; I[4] += IC[4] - m * x * z; I[5] += IC[5] - m * y * z; r.R = max(r.R, hypot(x, y, z) + f.R); } }
    if (r.m > 0) invert(I, r.J); }
  // T: rest place of a cell -> body, about its centre of mass. A habitat turns, so its T changes in each step
  hang(f, r) { const c = f.c, T = f.T, com = r.com; let q = ONE, x = 0, y = 0, z = 0; if (c.pre) { q = c.pre.q; x = c.pre.p[0]; y = c.pre.p[1]; z = c.pre.p[2]; } else if (c.live) q = turned(c.u.axis, c.u.ang); matrix(q, RC); if (!c.pre && c.live) { const a = c.u.at[0], b = c.u.at[1], d = c.u.at[2]; x = a - (RC[0] * a + RC[1] * b + RC[2] * d); y = b - (RC[3] * a + RC[4] * b + RC[5] * d); z = d - (RC[6] * a + RC[7] * b + RC[8] * d); }
    T[0] = RC[0]; T[1] = RC[1]; T[2] = RC[2]; T[3] = x - com[0]; T[4] = RC[3]; T[5] = RC[4]; T[6] = RC[5]; T[7] = y - com[1]; T[8] = RC[6]; T[9] = RC[7]; T[10] = RC[8]; T[11] = z - com[2]; }
  // M: the same, -> space, at the start of the step
  pose(r) {
    const R = matrix(r.q, r.r), px = r.px, py = r.py, pz = r.pz, fs = r.forms;
    const r0 = R[0], r1 = R[1], r2 = R[2], r3 = R[3], r4 = R[4], r5 = R[5], r6 = R[6], r7 = R[7], r8 = R[8];
    r.rotReady = true;
    for (let fi = 0; fi < fs.length; fi++) {
      const f = fs[fi], M = f.M, T = f.T;
      if (f.balls) { M[0] = r0; M[1] = r1; M[2] = r2; M[3] = px; M[4] = r3; M[5] = r4; M[6] = r5; M[7] = py; M[8] = r6; M[9] = r7; M[10] = r8; M[11] = pz; f.X = px; f.Y = py; f.Z = pz; continue; }
      if (f.c.live && !f.c.pre) this.hang(f, r);
      const t0 = T[0], t1 = T[1], t2 = T[2], t3 = T[3], t4 = T[4], t5 = T[5], t6 = T[6], t7 = T[7], t8 = T[8], t9 = T[9], t10 = T[10], t11 = T[11];
      const m0 = r0 * t0 + r1 * t4 + r2 * t8, m1 = r0 * t1 + r1 * t5 + r2 * t9, m2 = r0 * t2 + r1 * t6 + r2 * t10, m3 = r0 * t3 + r1 * t7 + r2 * t11 + px;
      const m4 = r3 * t0 + r4 * t4 + r5 * t8, m5 = r3 * t1 + r4 * t5 + r5 * t9, m6 = r3 * t2 + r4 * t6 + r5 * t10, m7 = r3 * t3 + r4 * t7 + r5 * t11 + py;
      const m8 = r6 * t0 + r7 * t4 + r8 * t8, m9 = r6 * t1 + r7 * t5 + r8 * t9, m10 = r6 * t2 + r7 * t6 + r8 * t10, m11 = r6 * t3 + r7 * t7 + r8 * t11 + pz;
      M[0] = m0; M[1] = m1; M[2] = m2; M[3] = m3; M[4] = m4; M[5] = m5; M[6] = m6; M[7] = m7; M[8] = m8; M[9] = m9; M[10] = m10; M[11] = m11;
      const d = f.mid, dx = d[0], dy = d[1], dz = d[2];
      f.X = m0 * dx + m1 * dy + m2 * dz + m3;
      f.Y = m4 * dx + m5 * dy + m6 * dz + m7;
      f.Z = m8 * dx + m9 * dy + m10 * dz + m11;
    }
  }

  step(h = 1 / 30) {
    this.gather(); this.most = LIMIT.work; const A = this.rigs, aLen = A.length, whole20 = this.sims[0]?.whole, steps = this.steps;
    for (let i = 0; i < aLen; i++) { const r = A[i]; if ((r.lost || r.check) && r.forms.length && steps - r.last >= r.pause && r.m * 20 > whole20) this.most = LIMIT.work * .3; }
    this.t += h; this.left0 = this.left; this.work = this.hits = this.count = this.left = this.from = 0;
    let late = LIMIT.bricks, born = 0;
    for (let i = 0; i < aLen; i++) if (!A[i].solid) born++;
    if (born > MANY) this.most = LIMIT.work * .12;
    if (aLen > 1) {
      for (let i = 0; i < aLen; i++) {
        const r = A[i];
        if (!r.solid) this.build(r);
        if (!r.pod && !r.src.balls) { const fs = r.forms; for (let fi = 0; fi < fs.length; fi++) { const f = fs[fi]; if (!f.ready && late > 0) { late -= f.was; f.bricks(); if (late < LIMIT.bricks / 2) this.most = min(this.most, LIMIT.work * .3); } } }
        this.pose(r); r.w = hypot(r.ox, r.oy, r.oz);
      }
      this.steer(h); this.meet(h); if (this.count > this.from) this.solve(h, this.from);
    } else if (aLen && A[0].src.chunks) for (const c of A[0].src.chunks) { const f = c.form ??= new Form(c); if (f.ref !== c.cells) f.cells(); else if (f.ready || !f.m) continue; if (!f.ready) f.bricks(); break; } // nothing to meet: the time to put the cells of one part in order
    for (let i = 0; i < aLen; i++) this.move(A[i], h);
    if (this.count) this.hurt();
    if (born <= MANY && late > 0) { const turn = steps % 2 && this.jobs.length; if (turn || !this.tear()) this.search(LIMIT.search); }
  } // one heavy thing in a step: many new bodies, or a tear, or a search. The last two take turns

  // ---- broad: sweep along x, over the way that each body goes in this step
  meet(h) {
    const A = this.order, steps = this.steps;
    let wIdx = 0;
    for (let i = 0; i < A.length; i++) {
      const r = A[i];
      if (r.seen === steps && r.m > 0) A[wIdx++] = r;
      else r.inOrder = false;
    }
    A.length = wIdx;
    const rigs = this.rigs;
    for (let i = 0; i < rigs.length; i++) {
      const r = rigs[i];
      if (r.m > 0 && !r.inOrder) { r.inOrder = true; A.push(r); }
    }
    for (let i = 0; i < A.length; i++) {
      const r = A[i];
      r.far = hypot(r.vx, r.vy, r.vz) * h + r.R;
      const d = abs(r.vx) * h + r.R;
      r.lox = r.px - d;
      r.hix = r.px + d;
    }
    for (let i = 1; i < A.length; i++) {
      const cur = A[i], cl = cur.lox, cn = cur.n;
      let j = i - 1;
      while (j >= 0 && (A[j].lox > cl || (A[j].lox === cl && A[j].n > cn))) { A[j + 1] = A[j]; j--; }
      A[j + 1] = cur;
    }
    let n = 0; const L = this.list, P = this.pairs; P.turn(steps);
    for (let i = 0; i < A.length; i++) {
      const a = A[i], aHix = a.hix, aFixed = a.fixed, aPod = a.pod, apx = a.px, apy = a.py, apz = a.pz, aFar = a.far, aR = a.R, avx = a.vx, avy = a.vy, avz = a.vz;
      for (let j = i + 1; j < A.length && A[j].lox <= aHix; j++) {
        const b = A[j];
        if ((aFixed && b.fixed) || (aPod && b.pod)) continue;
        const x = apx - b.px, y = apy - b.py, z = apz - b.pz, w = aFar + b.far;
        if (y > w || y < -w || z > w || z < -w) continue;
        const d2 = x * x + y * y + z * z, wBound = w * 1.000001;
        if (d2 > wBound * wBound) continue;
        const rSum = aR + b.R;
        if (d2 > rSum * rSum) {
          const d = rSum + hypot(avx - b.vx, avy - b.vy, avz - b.vz) * h;
          if (d2 > d * d) continue;
        }
        if (n + 2 > L.length) break;
        L[n++] = i; L[n++] = j;
      }
    }
    // far apart, near and slow, or fast. A fast pair is followed through the step first, blow by blow
    const D = P.D, F = this.fast; let m = 0; for (let j = 0; j < n; j += 2) { const a = A[L[j]], b = A[L[j + 1]], k = this.key(a, b), way = this.way(a, b) * h, cell = (a.minS + b.minS) * BALL; if (D[k + 1] > way) { D[k + 1] -= way; L[j] = -1; } else if (way > cell && m < FAST) { F[m * 4] = L[j]; F[m * 4 + 1] = L[j + 1]; F[m * 4 + 2] = k; F[m * 4 + 3] = min(LIMIT.sub, ceil(way * 2 / cell)); m++; L[j] = -1; } }
    if (m) this.chase(A, m, h); this.from = this.count;
    // then the bodies that matter. Two loose chips are the first thing to be left out when the work is too much, and what was left out goes first the next time
    const from = this.left0 ? (steps * 977 % (n / 2 || 1)) * 2 : 0; for (let turn = 0; turn < 2; turn++) for (let j = 0; j < n; j += 2) { const k = (j + from) % n; if (L[k] < 0) continue; const a = A[L[k]], b = A[L[k + 1]]; if ((a.tiny && b.tiny) === (turn === 1)) this.pair(a, b, h); }
  }
  key(a, b) { return a.n < b.n ? this.pairs.find(a.n, b.n) : this.pairs.find(b.n, a.n); }
  // the most that two bodies can come nearer in a second
  way(a, b) { const x = a.px - b.px, y = a.py - b.py, z = a.pz - b.pz, d = sqrt(x * x + y * y + z * z); return hypot(a.vx - b.vx, a.vy - b.vy, a.vz - b.vz) + a.w * min(a.R, d + b.R) + b.w * min(b.R, d + a.R); }
  see(a, b, t, reach) { this.kept = 0; this.gap = Infinity; this.full = true; this.late = false; this.look(a, b, t, reach); }
  pair(a, b, h) {
    if (a.n > b.n) { const c = a; a = b; b = c; } const D = this.pairs.D, k = this.key(a, b), way = this.way(a, b) * h; if (this.work > this.most) { this.left++; D[k + 1] = 0; D[k + 2] = 1; return; }
    this.see(a, b, 0, way + .02); if (this.late) { D[k + 1] = 0; D[k + 2] = 1; return; } this.slack = this.allow(D, k, this.gap, this.full); if (this.kept) this.take(a, b, 0, h, true); D[k + 1] = this.full ? max(0, this.gap - way) : 0; }
  // ---- fast pairs: small steps in time to the first blow. That blow is worked out at its own moment, and the search goes on from there with the new motion
  chase(A, m, h) {
    const F = this.fast, T = this.when, D = this.pairs.D; for (let p = 0; p < m; p++) { const k = F[p * 4 + 2], a = A[F[p * 4]], b = A[F[p * 4 + 1]]; this.see(a, b, 0, .02); if (this.late) { D[k + 2] = 1; T[p] = Infinity; continue; } this.allow(D, k, this.gap, this.full); D[k + 1] = 0; T[p] = this.first(a, b, F[p * 4 + 3], k, 0, h); }
    for (let blow = 0; blow < LIMIT.blows; blow++) { let p = -1, t = Infinity; for (let i = 0; i < m; i++) if (T[i] < t) { t = T[i]; p = i; } if (p < 0) break; const a = A[F[p * 4]], b = A[F[p * 4 + 1]], n = F[p * 4 + 3], c = this.count; this.turnTo(a, t); this.turnTo(b, t); this.slack = D[F[p * 4 + 2]]; this.see(a, b, t, this.way(a, b) * h / n + .02); this.take(a, b, t, h, true); a.wx = a.vx; a.wy = a.vy; a.wz = a.vz; b.wx = b.vx; b.wy = b.vy; b.wz = b.vz; const oa = a.w, ob = b.w; this.solve(h, c); this.settle(a); this.settle(b);
      // who changed so much that the search for others must start again?
      const cell = min(a.minS, b.minS) * .05, na = (hypot(a.vx - a.wx, a.vy - a.wy, a.vz - a.wz) + abs(a.w - oa) * a.R) * h > cell, nb = (hypot(b.vx - b.wx, b.vy - b.wy, b.vz - b.wz) + abs(b.w - ob) * b.R) * h > cell; for (let i = 0; i < m; i++) { const x = A[F[i * 4]], y = A[F[i * 4 + 1]]; if (i !== p && !(na && (x === a || y === a)) && !(nb && (x === b || y === b))) continue; const s = (x.minS + y.minS) * BALL; F[i * 4 + 3] = min(LIMIT.sub, max(1, ceil(this.way(x, y) * h * 2 / s))); T[i] = this.first(x, y, F[i * 4 + 3], F[i * 4 + 2], t, h); } }
  }
  first(a, b, n, k, from, h) { this.slack = this.pairs.D[k]; const part = this.way(a, b) * h / n + .02; for (let i = floor(from * n / h + 1e-9); i < n; i++) { const t = max(from, h * i / n); this.see(a, b, t, part); if (!this.kept) { if (this.gap > part * (n - i)) return Infinity; continue; } const c = this.count, real = this.take(a, b, t, h, false); this.count = c; if (real) return t; } return Infinity; }
  turnTo(r, t) { if (r.fixed || t <= r.clock) return; this.spin(r, t - r.clock); r.clock = t; this.pose(r); }
  settle(r) { r.px += r.sx; r.py += r.sy; r.pz += r.sz; r.sx = r.sy = r.sz = 0; r.w = hypot(r.ox, r.oy, r.oz); this.pose(r); }
  // the overlap that a pair may keep: what it had when it was first seen, and never more than it has had since
  allow(D, k, first, whole) { const deep = max(0, -first); if (D[k] < 0 || D[k + 2]) { D[k] = deep; D[k + 2] = 0; } else if (whole) { if (deep < D[k]) D[k] = deep; } else { D[k + 3] = max(D[k + 3], deep); if (this.steps % 8 === 0) { D[k] = min(D[k], D[k + 3]); D[k + 3] = 0; } } return D[k]; }

  // ---- narrow: all parts of a against all parts of b, at time t of the step
  look(a, b, t, reach) { for (const f of a.forms) for (const g of b.forms) { const x = f.X - g.X + (a.vx - b.vx) * t, y = f.Y - g.Y + (a.vy - b.vy) * t, z = f.Z - g.Z + (a.vz - b.vz) * t, turn = t ? a.w * a.R * abs(t - a.clock) + b.w * b.R * abs(t - b.clock) : 0, d = sqrt(x * x + y * y + z * z) - f.R - g.R - turn; if (d > reach) { if (d < this.gap) this.gap = d; continue; } this.work += 4; if (!(f.balls || f.ready) || !(g.balls || g.ready)) { this.gap = min(this.gap, 0); this.full = false; this.late = true; continue; } // so new that its cells are not in order yet: it waits one step
    const swap = f.balls ? !!g.balls && f.balls.length > g.balls.length || !g.balls : g.balls ? false : f.s > g.s || f.s === g.s && f.idx.length > g.idx.length; if (swap) this.scan(g, b, f, a, t, reach, 1); else this.scan(f, a, g, b, t, reach, 0); } }
  // f: gives the balls. g: gives the skin
  scan(f, a, g, b, t, reach, flip) {
    // REL: rest space of f -> rest space of g
    const F = f.M, G = g.M; let ax = F[3], ay = F[7], az = F[11], bx = G[3], by = G[7], bz = G[11], A = F, B = G; if (t > 0) { A = ahead(F, a, t, MA); B = ahead(G, b, t, MB); ax = A[3]; ay = A[7]; az = A[11]; bx = B[3]; by = B[7]; bz = B[11]; } this.A = A; this.B = B; const dx = ax - bx, dy = ay - by, dz = az - bz;
    for (let i = 0; i < 3; i++) { const p = B[i], q = B[4 + i], r = B[8 + i]; REL[i * 4] = p * A[0] + q * A[4] + r * A[8]; REL[i * 4 + 1] = p * A[1] + q * A[5] + r * A[9]; REL[i * 4 + 2] = p * A[2] + q * A[6] + r * A[10]; REL[i * 4 + 3] = p * dx + q * dy + r * dz; }
    const r0 = REL[0], r1 = REL[1], r2 = REL[2], r3 = REL[3], r4 = REL[4], r5 = REL[5], r6 = REL[6], r7 = REL[7], r8 = REL[8], r9 = REL[9], r10 = REL[10], r11 = REL[11];
    if (f.balls) { for (let i = 0; i < f.balls.length; i++) { const { p, r } = f.balls[i], x = r0 * p[0] + r1 * p[1] + r2 * p[2] + r3, y = r4 * p[0] + r5 * p[1] + r6 * p[2] + r7, z = r8 * p[0] + r9 * p[1] + r10 * p[2] + r11; this.balls(x, y, z, r, i, g, reach, f, flip); } return; }
    const P = f.g.P, own = f.u.own, due = f.due, id = f.id, idx = f.idx, S = f.sph, rho = f.rho, few = f.idx.length <= FEW; let todo = 0; const N = few ? null : (f.near ??= new Uint8Array(f.idx.length)); if (!few) { for (let k = 0; k < f.nb; k++) { N[k] = 0; this.work++; const o = k * 4, X = S[o], Y = S[o + 1], Z = S[o + 2]; if (this.far(g, r0 * X + r1 * Y + r2 * Z + r3, r4 * X + r5 * Y + r6 * Z + r7, r8 * X + r9 * Y + r10 * Z + r11, S[o + 3] + rho + reach)) continue; N[k] = 1; todo += f.start[k + 1] - f.start[k]; } }
    // two very large faces: look at one cell of k, and at the others in the next steps
    const jump = todo > LIMIT.pair ? ceil(todo / LIMIT.pair) : 1; if (jump > 1) this.full = false; let at = this.steps % jump;
    for (let k = 0; k < f.nb; k++) { if (!few && !N[k]) continue;
      for (let j = f.start[k]; j < f.start[k + 1]; j++) { if (jump > 1 && at++ % jump) continue; this.work++; const i = idx[j]; if (own[i] !== id || due[i]) continue; const X = P[i * 3], Y = P[i * 3 + 1], Z = P[i * 3 + 2], x = r0 * X + r1 * Y + r2 * Z + r3, y = r4 * X + r5 * Y + r6 * Z + r7, z = r8 * X + r9 * Y + r10 * Z + r11; if (g.balls) this.balls(x, y, z, rho, i, g, reach, f, flip); else this.skin(x, y, z, rho, i, g, reach, f, flip); } }
  }
  // is a ball round this place clear of g? Notes how far away g is at least
  far(g, x, y, z, r) { if (g.balls) return false; const lo = g.lo, hi = g.hi, e = g.rho + r, dx = max(lo[0] - x, 0, x - hi[0]), dy = max(lo[1] - y, 0, y - hi[1]), dz = max(lo[2] - z, 0, z - hi[2]), d = dx * dx + dy * dy + dz * dz; if (d > e * e) { const q = sqrt(d) - e; if (q < this.gap) this.gap = q; return true; } if (r + g.rho <= g.W && !g.close(x, y, z)) { const q = g.W - e; if (q < this.gap) this.gap = q; return true; } return false; }
  balls(x, y, z, r, i, g, reach, f, flip) { for (let j = 0; j < g.balls.length; j++) { const { p, r: s } = g.balls[j], dx = x - p[0], dy = y - p[1], dz = z - p[2], l = sqrt(dx * dx + dy * dy + dz * dz), d = l - r - s; if (d < this.gap) this.gap = d; if (d < reach) this.note(dx, dy, dz, l, x, y, z, r, d, i, j, f, g, flip); } }
  // the skin of g: the triangle through its three nearest cells that are neighbours
  skin(x, y, z, r, i, g, reach, f, flip) {
    const lo = g.lo, hi = g.hi, e = r + g.rho + reach, bx = max(lo[0] - x, 0, x - hi[0]), by = max(lo[1] - y, 0, y - hi[1]), bz = max(lo[2] - z, 0, z - hi[2]), q0 = bx * bx + by * by + bz * bz; if (q0 > e * e) { const q = sqrt(q0) - r - g.rho; if (q < this.gap) this.gap = q; return; }
    const G = g.g, w = G.w, P = G.P, head = G.head, next = G.next, own = g.u.own, due = g.due, id = g.id, X = floor(x / w) - G.ox, Y = floor(y / w) - G.oy, Z = floor(z / w) - G.oz, nx = G.nx, ny = G.ny, x0 = max(0, X - 1), x1 = min(nx - 1, X + 1), y0 = max(0, Y - 1), y1 = min(ny - 1, Y + 1), z0 = max(0, Z - 1), z1 = min(G.nz - 1, Z + 1); let n = 0, best = Infinity, a = -1;
    scanCells: for (let c = z0; c <= z1; c++) for (let b = y0; b <= y1; b++) { let k = x0 + nx * (b + ny * c); for (let v = x0; v <= x1; v++, k++) for (let q = head[k]; q >= 0; q = next[q]) { if (own[q] !== id || due[q]) continue; if (n > 63) break scanCells; const o = q * 3, ex = P[o] - x, ey = P[o + 1] - y, ez = P[o + 2] - z, d = ex * ex + ey * ey + ez * ez; NEAR[n] = q; NB[n * 3] = v; NB[n * 3 + 1] = b; NB[n * 3 + 2] = c; ND[n] = d; if (d < best) { best = d; a = n; } n++; } }
    if (a < 0) { const q = w - r - g.rho; if (q < this.gap) this.gap = q; return; } let b = -1, c = -1, d1 = Infinity, d2 = Infinity;
    if (n > 1) {
      const ax0 = NB[a * 3], ay0 = NB[a * 3 + 1], az0 = NB[a * 3 + 2];
      for (let j = 0; j < n; j++) if (j !== a && ND[j] < d1) { const j3 = j * 3; if (abs(ax0 - NB[j3]) < 2 && abs(ay0 - NB[j3 + 1]) < 2 && abs(az0 - NB[j3 + 2]) < 2) { d1 = ND[j]; b = j; } }
      if (b >= 0) { const bx0 = NB[b * 3], by0 = NB[b * 3 + 1], bz0 = NB[b * 3 + 2]; for (let j = 0; j < n; j++) if (j !== a && j !== b && ND[j] < d2) { const j3 = j * 3; if (abs(ax0 - NB[j3]) < 2 && abs(ay0 - NB[j3 + 1]) < 2 && abs(az0 - NB[j3 + 2]) < 2 && abs(bx0 - NB[j3]) < 2 && abs(by0 - NB[j3 + 1]) < 2 && abs(bz0 - NB[j3 + 2]) < 2) { d2 = ND[j]; c = j; } } }
    }
    onSkin(P, NEAR[a] * 3, b < 0 ? -1 : NEAR[b] * 3, c < 0 ? -1 : NEAR[c] * 3, x, y, z); const dx = x - HIT[0], dy = y - HIT[1], dz = z - HIT[2], l = sqrt(dx * dx + dy * dy + dz * dz), d = l - r - g.rho; if (d < this.gap) this.gap = d; if (d < reach) this.note(dx, dy, dz, l, x, y, z, r, d, i, NEAR[a], f, g, flip); }
  // keeps the deepest contacts of a pair, and not two at the same place
  note(dx, dy, dz, l, x, y, z, r, d, i, j, f, g, flip) {
    const B = this.B; if (l < 1e-6) { dx = x - (g.mid[0] || 0); dy = y - (g.mid[1] || 0); dz = z - (g.mid[2] || 0) + 1e-3; l = sqrt(dx * dx + dy * dy + dz * dz); } dx /= l; dy /= l; dz /= l; const e = r + d / 2; x -= dx * e; y -= dy * e; z -= dz * e;
    const X = B[0] * x + B[1] * y + B[2] * z + B[3], Y = B[4] * x + B[5] * y + B[6] * z + B[7], Z = B[8] * x + B[9] * y + B[10] * z + B[11], s = max(f.s, g.s) * .8, ss = s * s; let at = this.kept; for (let k = 0; k < this.kept; k++) { const o = k * 8, ex = KEEP[o + 3] - X, ey = KEEP[o + 4] - Y, ez = KEEP[o + 5] - Z; if (ex * ex + ey * ey + ez * ez < ss) { if (KEEP[o + 6] <= d) return; at = k; break; } }
    if (at >= LIMIT.keep) { let w = -Infinity; for (let k = 0; k < LIMIT.keep; k++) if (KEEP[k * 8 + 6] > w) { w = KEEP[k * 8 + 6]; at = k; } if (w <= d) return; } else if (at === this.kept) this.kept++;
    const o = at * 8, n = flip ? -1 : 1; KEEP[o] = n * (B[0] * dx + B[1] * dy + B[2] * dz); KEEP[o + 1] = n * (B[4] * dx + B[5] * dy + B[6] * dz); KEEP[o + 2] = n * (B[8] * dx + B[9] * dy + B[10] * dz); KEEP[o + 3] = X; KEEP[o + 4] = Y; KEEP[o + 5] = Z; KEEP[o + 6] = d; const q = at * 4; KI[q] = flip ? j : i; KI[q + 1] = flip ? i : j; this.fa[at] = flip ? g : f; this.fb[at] = flip ? f : g; }
  fa = Array(LIMIT.keep).fill(null); fb = Array(LIMIT.keep).fill(null); ca = Array(LIMIT.contacts).fill(null); cb = Array(LIMIT.contacts).fill(null); ra = Array(LIMIT.contacts).fill(null); rb = Array(LIMIT.contacts).fill(null);
  // false: none of them closes, so a fast piece must be followed further. t: the moment that KEEP belongs to
  take(a, b, t, h, last) { const from = this.count; let real = last; for (let k = 0; k < this.kept && this.count < LIMIT.contacts; k++) { const o = k * 8, n = this.count++, c = n * S1, x = KEEP[o + 3], y = KEEP[o + 4], z = KEEP[o + 5], nx = KEEP[o], ny = KEEP[o + 1], nz = KEEP[o + 2], ax = x - a.px - a.vx * t, ay = y - a.py - a.vy * t, az = z - a.pz - a.vz * t, bx = x - b.px - b.vx * t, by = y - b.py - b.vy * t, bz = z - b.pz - b.vz * t; C[c] = nx; C[c + 1] = ny; C[c + 2] = nz; C[c + 3] = ax; C[c + 4] = ay; C[c + 5] = az; C[c + 6] = bx; C[c + 7] = by; C[c + 8] = bz;
    const v = nx * (a.vx + a.oy * az - a.oz * ay - b.vx - b.oy * bz + b.oz * by) + ny * (a.vy + a.oz * ax - a.ox * az - b.vy - b.oz * bx + b.ox * bz) + nz * (a.vz + a.ox * ay - a.oy * ax - b.vz - b.ox * by + b.oy * bx); C[c + 9] = KEEP[o + 6] + this.slack - v * t; real ||= v < 0 && C[c + 9] + v * h < 0; C[c + 10] = v < 0 ? max(0, C[c + 9] / -v) : 9; C[c + 11] = 0; C[c + 12] = x; C[c + 13] = y; C[c + 14] = z; C[c + 15] = C[c + 16] = C[c + 17] = C[c + 18] = C[c + 19] = C[c + 20] = 0; CI[n * 6 + 4] = KI[k * 4]; CI[n * 6 + 5] = KI[k * 4 + 1]; this.ra[n] = a; this.rb[n] = b; this.ca[n] = this.fa[k]; this.cb[n] = this.fb[k]; if (-KEEP[o + 6] > this.deep) this.deep = -KEEP[o + 6]; } if (!real) this.count = from; return real; }

  // ---- impulses. First the bodies are only stopped: each touch takes the speed out of its own place, again and again, until all agree. A touch can push less in a later round, but it never pulls.
  // Every one of these impulses is the one that leaves the least energy, so energy only falls. Then a part of each push comes back (bounce), paid from what that same touch has taken
  solve(h, from) {
    const n = this.count; for (let i = from; i < n; i++) { const t = C[i * S1 + 10]; let j = i - 1; for (; j >= from && C[ORDER[j] * S1 + 10] > t; j--) ORDER[j + 1] = ORDER[j]; ORDER[j + 1] = i; const a = this.ra[i], b = this.rb[i]; if (!a.fit) { spun(a.r, a.J, a.K); a.fit = true; } if (!b.fit) { spun(b.r, b.J, b.K); b.fit = true; } }
    let any = false; for (let pass = 0; pass < LIMIT.passes; pass++) { let go = false; for (let i = from; i < n; i++) if (this.press(ORDER[i], h, 0)) go = any = true; if (!go) break; } if (!any) return;
    for (let i = from; i < n; i++) this.press(ORDER[i], h, 1); for (let pass = 0; pass < 4; pass++) { let go = false; for (let i = from; i < n; i++) if (this.press(ORDER[i], h, 2)) go = true; if (!go) break; }
  }
  // stage 0: stop. 1: bounce. 2: stop what the bounce has sent into another place
  press(i, h, stage) {
    const a = this.ra[i], b = this.rb[i], c = i * S1, nx = C[c], ny = C[c + 1], nz = C[c + 2], had = C[c + 15]; if (stage === 1 && !had) return false; let ax = C[c + 3], ay = C[c + 4], az = C[c + 5], bx = C[c + 6], by = C[c + 7], bz = C[c + 8], x = a.vx + a.oy * az - a.oz * ay - b.vx - b.oy * bz + b.oz * by, y = a.vy + a.oz * ax - a.ox * az - b.vy - b.oz * bx + b.ox * bz, z = a.vz + a.ox * ay - a.oy * ax - b.vz - b.ox * by + b.oy * bx, vn = x * nx + y * ny + z * nz, t = C[c + 17];
    if (!had) { if (vn > -1e-7) return false; const gap = C[c + 9] + (a.sx - b.sx) * nx + (a.sy - b.sy) * ny + (a.sz - b.sz) * nz; if (gap + vn * h >= 0) return false; t = C[c + 17] = max(gap > 0 ? gap / -vn : 0, min(a.clock, b.clock)); }
    // one shared point: half way between the two places that touch. Only so the angular momentum stays exact
    const mx = (b.px + b.sx + b.vx * t + bx - a.px - a.sx - a.vx * t - ax) / 2, my = (b.py + b.sy + b.vy * t + by - a.py - a.sy - a.vy * t - ay) / 2, mz = (b.pz + b.sz + b.vz * t + bz - a.pz - a.sz - a.vz * t - az) / 2; ax += mx; ay += my; az += mz; bx -= mx; by -= my; bz -= mz;
    x = a.vx + a.oy * az - a.oz * ay - b.vx - b.oy * bz + b.oz * by; y = a.vy + a.oz * ax - a.ox * az - b.vy - b.oz * bx + b.ox * bz; z = a.vz + a.ox * ay - a.oy * ax - b.vz - b.ox * by + b.oy * bx; vn = x * nx + y * ny + z * nz;
    const wa = a.fixed ? 0 : 1 / a.m, wb = b.fixed ? 0 : 1 / b.m; let k0 = wa + wb, k1 = k0, k2 = k0, k3 = 0, k4 = 0, k5 = 0; // K: how much the relative speed changes for each unit of impulse
    if (!a.fixed) { const K = a.K, A = K[0], B = K[1], D = K[2], E = K[3], F = K[4], H = K[5], m00 = az * E - ay * F, m01 = az * B - ay * H, m02 = az * H - ay * D, m10 = ax * F - az * A, m11 = ax * H - az * E, m12 = ax * D - az * F, m20 = ay * A - ax * E, m21 = ay * E - ax * B; k0 += m01 * az - m02 * ay; k1 += m12 * ax - m10 * az; k2 += m20 * ay - m21 * ax; k3 += m02 * ax - m00 * az; k4 += m00 * ay - m01 * ax; k5 += m10 * ay - m11 * ax; }
    if (!b.fixed) { const K = b.K, A = K[0], B = K[1], D = K[2], E = K[3], F = K[4], H = K[5], m00 = bz * E - by * F, m01 = bz * B - by * H, m02 = bz * H - by * D, m10 = bx * F - bz * A, m11 = bx * H - bz * E, m12 = bx * D - bz * F, m20 = by * A - bx * E, m21 = by * E - bx * B; k0 += m01 * bz - m02 * by; k1 += m12 * bx - m10 * bz; k2 += m20 * by - m21 * bx; k3 += m02 * bx - m00 * bz; k4 += m00 * by - m01 * bx; k5 += m10 * by - m11 * bx; }
    const qx = k0 * nx + k3 * ny + k4 * nz, qy = k3 * nx + k1 * ny + k5 * nz, qz = k4 * nx + k5 * ny + k2 * nz, q = nx * qx + ny * qy + nz * qz; if (!(q > 0)) return false; let d = -vn / q, E = 0, jx = 0, jy = 0, jz = 0;
    if (stage === 1) { const pool = C[c + 11]; d = this.e(C[c + 16]) * had; E = -d * vn - d * d * q / 2; if (-E > pool) { d = max(0, (sqrt(vn * vn + 2 * q * pool) - vn) / q); E = -pool; } if (!(d > 0)) return false; jx = d * nx; jy = d * ny; jz = d * nz; }
    else { if (stage === 2 && d < 0) return false; if (had + d < 0) d = -had; if (!had) { C[c + 16] = -vn; this.hits++; } const now = C[c + 15] = had + d; E = -d * vn - d * d * q / 2; jx = d * nx; jy = d * ny; jz = d * nz; x += qx * d; y += qy * d; z += qz * d;
      // friction: against what is left of the sliding, and never more than the grip of this push
      const v = x * nx + y * ny + z * nz, tx = x - v * nx, ty = y - v * ny, tz = z - v * nz, vt = sqrt(tx * tx + ty * ty + tz * tz); if (vt > 1e-9 && now > 0) { const kt = (tx * (k0 * tx + k3 * ty + k4 * tz) + ty * (k3 * tx + k1 * ty + k5 * tz) + tz * (k4 * tx + k5 * ty + k2 * tz)) / (vt * vt), g = 1 / kt, fx = C[c + 18], fy = C[c + 19], fz = C[c + 20]; let sx = fx - tx * g, sy = fy - ty * g, sz = fz - tz * g; const f = sqrt(sx * sx + sy * sy + sz * sz), top = this.grip * now, u = f > top ? top / f : 1; sx = sx * u - fx; sy = sy * u - fy; sz = sz * u - fz; const one = sx * x + sy * y + sz * z, two = sx * (k0 * sx + k3 * sy + k4 * sz) + sy * (k3 * sx + k1 * sy + k5 * sz) + sz * (k4 * sx + k5 * sy + k2 * sz);
        if (one < 0 && two > 0) { const s = min(1, -one / two); sx *= s; sy *= s; sz *= s; C[c + 18] += sx; C[c + 19] += sy; C[c + 20] += sz; jx += sx; jy += sy; jz += sz; E += -s * one - s * s * two / 2; } } }
    if (!a.fixed) { const K = a.K, px = jx * wa, py = jy * wa, pz = jz * wa, lx = ay * jz - az * jy, ly = az * jx - ax * jz, lz = ax * jy - ay * jx; a.vx += px; a.vy += py; a.vz += pz; a.sx -= px * t; a.sy -= py * t; a.sz -= pz * t; a.ox += K[0] * lx + K[3] * ly + K[4] * lz; a.oy += K[3] * lx + K[1] * ly + K[5] * lz; a.oz += K[4] * lx + K[5] * ly + K[2] * lz; a.hot = true; }
    if (!b.fixed) { const K = b.K, px = -jx * wb, py = -jy * wb, pz = -jz * wb, lx = bz * jy - by * jz, ly = bx * jz - bz * jx, lz = by * jx - bx * jy; b.vx += px; b.vy += py; b.vz += pz; b.sx -= px * t; b.sy -= py * t; b.sz -= pz * t; b.ox += K[0] * lx + K[3] * ly + K[4] * lz; b.oy += K[3] * lx + K[1] * ly + K[5] * lz; b.oz += K[4] * lx + K[5] * ly + K[2] * lz; b.hot = true; }
    C[c + 11] += E; this.lost += E; return abs(vn) > 1e-4;
  }

  // ---- motion. The spin of a body that is not round changes by itself. The middle rule on the rotation keeps its angular momentum and its energy, both to rounding
  move(r, h) {
    const s = r.src; if (r.fixed) return; s.p[0] = r.px + r.sx + r.vx * h; s.p[1] = r.py + r.sy + r.vy * h; s.p[2] = r.pz + r.sz + r.vz * h; if (r.hot) { if (r.pod && hypot(r.vx - s.v[0], r.vy - s.v[1], r.vz - s.v[2]) > KILL && s.ok) { s.ok = false; r.sim.podsLost++; r.sim.say('pod', 'An escape pod hits the wreck'); } s.v[0] = r.vx; s.v[1] = r.vy; s.v[2] = r.vz; } if (!s.q) return; const still = hypot(r.ox, r.oy, r.oz) < 1e-9; if (still && !r.hot) return; if (!still) this.spin(r, h - r.clock); s.o[0] = r.ox; s.o[1] = r.oy; s.o[2] = r.oz; for (let i = 0; i < 4; i++) s.q[i] = r.q[i]; }
  spin(r, h) {
    if (!r.solid) this.build(r); const q = r.q, R = r.rotReady ? r.r : matrix(q, r.r), I = r.I, J = r.J, j0 = J[0], j1 = J[1], j2 = J[2], j3 = J[3], j4 = J[4], j5 = J[5], ox = r.ox, oy = r.oy, oz = r.oz, w = hypot(ox, oy, oz), wx = R[0] * ox + R[3] * oy + R[6] * oz, wy = R[1] * ox + R[4] * oy + R[7] * oz, wz = R[2] * ox + R[5] * oy + R[8] * oz, n = max(1, ceil(w * h / .2)), k = h / n, hk = k / 2; let lx = I[0] * wx + I[3] * wy + I[4] * wz, ly = I[3] * wx + I[1] * wy + I[5] * wz, lz = I[4] * wx + I[5] * wy + I[2] * wz; const X = R[0] * lx + R[1] * ly + R[2] * lz, Y = R[3] * lx + R[4] * ly + R[5] * lz, Z = R[6] * lx + R[7] * ly + R[8] * lz, L = hypot(lx, ly, lz);
    for (let i = 0; i < n; i++) { let ex = lx, ey = ly, ez = lz, a = 0, b = 0, c = 0; for (let j = 0; j < 30; j++) { const mx = (lx + ex) / 2, my = (ly + ey) / 2, mz = (lz + ez) / 2; a = j0 * mx + j3 * my + j4 * mz; b = j3 * mx + j1 * my + j5 * mz; c = j4 * mx + j5 * my + j2 * mz; const fx = lx + k * (my * c - mz * b), fy = ly + k * (mz * a - mx * c), fz = lz + k * (mx * b - my * a), d = abs(fx - ex) + abs(fy - ey) + abs(fz - ez); ex = fx; ey = fy; ez = fz; if (d < 1e-15 * L) break; } lx = ex; ly = ey; lz = ez;
      a *= hk; b *= hk; c *= hk; const x = q[0], y = q[1], z = q[2], u = q[3], A = x + u * a + y * c - z * b, B = y + u * b + z * a - x * c, D = z + u * c + x * b - y * a, U = u - x * a - y * b - z * c, l = 1 / sqrt(A * A + B * B + D * D + U * U); q[0] = A * l; q[1] = B * l; q[2] = D * l; q[3] = U * l; }
    matrix(q, R); r.rotReady = false; lx = R[0] * X + R[3] * Y + R[6] * Z; ly = R[1] * X + R[4] * Y + R[7] * Z; lz = R[2] * X + R[5] * Y + R[8] * Z; const a = j0 * lx + j3 * ly + j4 * lz, b = j3 * lx + j1 * ly + j5 * lz, c = j4 * lx + j5 * ly + j2 * lz; r.ox = R[0] * a + R[1] * b + R[2] * c; r.oy = R[3] * a + R[4] * b + R[5] * c; r.oz = R[6] * a + R[7] * b + R[8] * c; r.fit = false;
  }

  // ---- the energy that a contact took out of the motion bends and breaks the cells there: the same J for each kg as strike() in sim.js. Half goes to each side
  hurt() { let sparks = 0; for (let i = 0; i < this.count; i++) { const c = i * S1, E = C[c + 11]; if (!(E > 0)) continue; const a = this.ra[i], b = this.rb[i], v = C[c + 16]; if (v > 4 && sparks < 3) { const s = a.sim || b.sim; if (s && s.fx.length < 40 && !(a.tiny && b.tiny)) { sparks++; s.fx.push({ kind: 'sparks', p: [C[c + 12], C[c + 13], C[c + 14]], r: max(2, min(this.ca[i].s || 4, this.cb[i].s || 4) * .5) }); } } this.bruise(a, this.ca[i], CI[i * 6 + 4], E / 2); this.bruise(b, this.cb[i], CI[i * 6 + 5], E / 2); } }
  bruise(r, f, i, E) {
    r.power += E; if (f.balls) { if (r.src.took != null) r.src.took += E; this.heat += E; return; } const s = r.sim, u = f.u, c = f.c, J = s.crush; if (c.bit) { f.took += E; const all = f.m * J; if (f.took < all) { this.spent += E; return; } this.spent += max(0, E - (f.took - all)); this.heat += min(E, f.took - all); for (const q of c.cells) if (!u.due[q]) { u.due[q] = 1; (r.lost ??= []).push([c, q]); } return; }
    // a cell that breaks passes the rest on: the ring round it shares it, then the next ring
    const Q = this.ring, own = u.own, mark = (u.mark ??= new Int32Array(u.n)), now = ++STAMP; Q.length = 0; Q.push(i); mark[i] = now; for (let a = 0, e = 1; a < e && E > 0; a = e, e = Q.length) { let n = 0; for (let k = a; k < e; k++) if (own[Q[k]] === c.id && !u.due[Q[k]]) n++; const part = E / n; for (let k = a; k < e && n; k++) { const q = Q[k]; if (own[q] !== c.id || u.due[q]) continue; const full = heft(s, u, q) * J * u.tough[q], had = u.dmg[q], need = max(0, (1 - had) * full), d = part / full; if (part < need) { u.dmg[q] = had + d; this.spent += part; E -= part; if (had < .55 && u.dmg[q] >= .55) r.check = true; if (d > .02 && s.r() < d * (u.fuel[q] ? 4 : 1)) s.light(u, q); } else { this.spent += need; E -= need; u.dmg[q] = 1; u.due[q] = 1; (r.lost ??= []).push([c, q]); } }
      if (n && E < 1e-12 * part) E = 0; if (E > 0 && e < 120) for (let k = a; k < e; k++) for (const x of u.near[Q[k]]) if (Q.length < 160 && mark[x] !== now) { mark[x] = now; Q.push(x); } }
    this.heat += E; if (E > 0) r.check = true; }
  ring = [];
  // Broken cells leave the hull with the machinery of sim.js: pieces, breaks, modules that go off. One body in each step, and the same body at most five times in a second. Nothing explodes here, so the parts get no push: they go on as they moved
  tear() { let r = null; for (const q of this.rigs) if ((q.lost || q.check) && this.steps - q.last >= q.pause && (!r || q.last < r.last)) r = q; if (!r) return false; const s = r.sim, b = r.src, lost = r.lost || []; r.lost = null; r.last = this.steps; const hit = r.check; r.check = false; const touched = new Set(), gone = []; for (const [c, i] of lost) { c.u.due[i] = 0; if (c.u.own[i] === c.id) { gone.push([c, i]); touched.add(c); c.u.own[i] = -1; } } if (hit) for (const c of b.chunks) if (!c.bit && c.u.mods.length) touched.add(c); if (!touched.size) return false;
    s.quiet = 0; const p = gone.length ? s.place(gone[0][0], gone[0][0].u.cells[gone[0][1]]) : b.p; for (const c of touched) { const n = c.cells.length; c.cells = c.cells.filter((i) => c.u.own[i] === c.id); if (c.cells.length !== n) { s.changed.add(c); this.thin(c, n); } } const power = r.power * SPALL; r.power = 0; const near = this.rims(b, gone); s.modules(touched, p); if (!gone.length) return false;
    const n0 = s.bodies.length, at = motionOf(b); s.shatter(gone, p, W); let E = this.part(s, b, at, n0, p, false, near, power) ? 0 : power;
    for (const c of touched) { if (c.bit || c.cells.length < 2) continue; const u = c.u, seeds = new Set(), bins = new Set(); for (const [q, i] of gone) if (q === c) { bins.add(u.bin[i]); for (const k of u.near[i]) if (u.own[k] === c.id) seeds.add(k); } this.weak(s, c, bins, seeds); let j = this.jobs.find((x) => x.c === c); if (!j) this.jobs.push(j = { s, c, seeds, near, p, E: 0, ref: null, parts: [], first: 0, open: 0, i: 0 }); else for (const k of seeds) j.seeds.add(k); j.ref = null; j.E += E; E = 0; }
    if (b === s.main && gone.length > 2 && s.t - (s.told ?? -99) > 6) { s.told = s.t; s.say('part', 'A piece of the wreck tears into the hull'); } return true; }
  // a chunk has lost cells: what is gone is taken off its sums, so nobody has to go through all of it again
  thin(c, n) { const f = c.form; if (n > 400 && c.sum && f?.ready) { f.cells(); c.sum = c.cells; c.mid = [...f.mid]; } }
  // the law of snap() in sim.js, only for the slices that have just lost cells: a slice that is too thin breaks right through
  weak(s, c, bins, seeds) { const u = c.u; if (u.kind === 'hab' || c.cells.length < 6) return; if (!u.slices) { u.slices = new Map(); for (let i = 0; i < u.n; i++) { const l = u.slices.get(u.bin[i]); if (l) l.push(i); else u.slices.set(u.bin[i], [i]); } } const has = (b) => u.slices.get(b)?.some((i) => u.own[i] === c.id);
    for (const b of bins) { if (u.cuts.has(b) || !has(b) || !has(b + 1) || !has(b - 1)) continue; let v = 0; for (const i of u.slices.get(b)) if (u.own[i] === c.id) v += max(0, 1 - u.dmg[i] * .8); if (v / u.full.get(b) >= s.rand(.1, .36)) continue; u.cuts.add(b); for (const k of [b, b + 1]) for (const i of u.slices.get(k)) if (u.own[i] === c.id) seeds.add(i); } }
  // Joints and bodies after a loss, with split() of sim.js. off: a part has just come off. No chunk is searched here: search() does that. True: a new body has gone off with energy
  part(s, b, at, n0, p, off, near, E) { const wheels = new Map(), wheel = s.wheel; if (off || s.joints.some((j) => j.ok && (j.a.some((i) => loose(s, j.u, i)) || j.b.some((i) => loose(s, j.P, i))) || !j.ok && !j.torn) || [...b.chunks].some((c) => !c.cells.length)) { const had = [...s.changed], all = s.bodies, make = s.body; s.changed.clear(); s.bodies = [b]; s.body = () => { const x = make.call(s); x.id = all.length; all.push(x); return x; }; // split() goes through all bodies, and only this one can have changed
      s.wheel = (k, x, c) => { s.settle(x); const v = x.v, o = x.o; wheel.call(s, k, x, c); wheels.set(x, [x.v.map((y, i) => y - v[i]), x.o.map((y, i) => y - o[i])]); }; s.split(p, W); delete s.wheel; delete s.body; s.bodies = all; for (const k of had) s.changed.add(k); if (!s.main.chunks.size || s.main.m < s.whole * .05) s.main = all.reduce((x, y) => (y.chunks.size && (!x.chunks.size || y.m > x.m) ? y : x), s.main); } if (b.chunks.size) s.settle(b);
    // the push of split() is taken off: all parts go on as they moved. A habitat that leaves alone also keeps the turn of its wheel
    const calm = (x) => { const d = x.p.map((y, k) => y - at.p[k]); x.v = at.v.map((y, k) => y + at.o[(k + 1) % 3] * d[(k + 2) % 3] - at.o[(k + 2) % 3] * d[(k + 1) % 3]); x.o = [...at.o]; const h = wheels.get(x); if (h) for (let k = 0; k < 3; k++) { x.v[k] += h[0][k]; x.o[k] += h[1][k]; } if (x !== b) x.vent = 0; }; if (b.chunks.size) { calm(b); b.vent = at.vent; } const list = []; for (let i = n0; i < s.bodies.length; i++) if (s.bodies[i].chunks.size) { calm(s.bodies[i]); list.push(s.bodies[i]); }
    const r = this.by.get(b); if (!r || !b.chunks.size || !list.length || !(E > 0)) return false; this.throwOff(r, list, near, E); return true; }
  // Has a part come off? The search starts at all edges of the hole at once. When they have all met, the hull still holds. When one side has no cell left to go to, that side is off.
  // At most n cells in a step, and the rest in the next ones, so a hull of 50,000 cells costs no more in a step than a small one. Until then the part goes on with the hull
  jobs = [];
  search(n) {
    while (n > 0 && this.jobs.length) { const j = this.jobs[0], { s, c } = j, u = c.u, own = u.own, near = u.near, bin = u.bin, cuts = u.cuts, lab = u.lab ??= new Int32Array(u.n); if (s.world !== this || !c.cells.length) { this.jobs.shift(); continue; }
      if (j.ref !== c.cells) { j.ref = c.cells; j.parts = []; j.first = STAMP + 1; j.i = 0; for (const k of j.seeds) if (own[k] === c.id) { const id = ++STAMP; lab[k] = id; j.parts.push({ id, q: [k], at: 0, up: null, all: null, open: 1 }); } j.open = j.parts.length; n -= j.open; }
      const P = j.parts, first = j.first, top = (x) => { while (x.up) x = x.up; return x; }; let cut = null;
      while (n > 0 && j.open > 1 && !cut) { const a = P[j.i++ % P.length]; if (a.at >= a.q.length) { if (P.length > 64 && j.i % P.length === 0) { const live = P.filter((x) => x.at < x.q.length).length; n -= P.length - live >> 3; } continue; } for (let k = 0; k < 8 && a.at < a.q.length && j.open > 1; k++) { const i = a.q[a.at++]; n--; for (const x of near[i]) { if (own[x] !== c.id || cuts.size && bin[x] !== bin[i] && cuts.has(min(bin[x], bin[i]))) continue; const l = lab[x]; if (l < first) { lab[x] = a.id; a.q.push(x); continue; } const g = top(a), o = top(P[l - first]); if (g !== o) { o.up = g; g.open += o.open; (g.all ??= [g]).push(...(o.all ?? [o])); j.open--; } } }
        if (a.at >= a.q.length) { const g = top(a); if (--g.open === 0 && j.open > 1) cut = g; } }
      if (cut) { j.open--; this.cut(j, (cut.all ?? [cut]).flatMap((x) => x.q)); } else if (j.open <= 1) this.jobs.shift(); } }
  // the smaller side gets a chunk of its own
  cut(j, g) { const { s, c } = j, u = c.u, b = c.body, n = c.cells.length, n0 = s.bodies.length, at = motionOf(b), all = g.length > n / 2; if (all) { const on = new Set(g); g = c.cells.filter((i) => !on.has(i)); } if (!g.length) return; const k = s.chunk(u, g, b, c); k.live = c.live; c.cells = c.cells.filter((i) => u.own[i] === c.id); if (!all) j.ref = c.cells; s.changed.add(c); this.thin(c, n); s.quiet = 0; if (this.part(s, b, at, n0, j.p, true, j.near, j.E)) j.E = 0; }

  // where the hull goes on round the cells that broke: the middle of it, for each unit
  rims(b, gone) { let n = 0; const x = [0, 0, 0]; for (const [c, i] of gone) for (const k of c.u.near[i]) { const o = c.u.own[k]; if (o < 0 || c.u.due[k]) continue; const q = c.u.cells[k]; x[0] += q[0]; x[1] += q[1]; x[2] += q[2]; n++; } return n ? { c: gone[0][0], at: x.map((y) => y / n) } : null; }
  // Part of the energy of the blow leaves with the pieces. One impulse at the centre of each piece, equal and opposite on the hull, so momentum and angular momentum stay the same
  throwOff(r, list, near, E) {
    const b = r.src, s = r.sim; if (!list.length || !(E > 0)) return; r.load(); r.com = b.com; this.build(r); if (!(r.m > 0)) return; spun(matrix(r.q, r.r), r.J, r.K); const from = near && b.chunks.has(near.c) ? s.place(near.c, near.at) : b.p; E /= list.length;
    for (const x of list) { let m = 0; for (const c of x.chunks) m += c.cells.length * c.u.mass; const d = x.p.map((y, k) => y - b.p[k]), n = x.p.map((y, k) => y - from[k]), l = hypot(...n) || 1, [a, e, f] = n.map((y) => y / l), K = r.K, tx = d[1] * f - d[2] * e, ty = d[2] * a - d[0] * f, tz = d[0] * e - d[1] * a, wx = K[0] * tx + K[3] * ty + K[4] * tz, wy = K[3] * tx + K[1] * ty + K[5] * tz, wz = K[4] * tx + K[5] * ty + K[2] * tz, k = 1 / m + 1 / r.m + tx * wx + ty * wy + tz * wz;
      const u = [0, 1, 2].map((i) => x.v[i] - b.v[i] - (b.o[(i + 1) % 3] * d[(i + 2) % 3] - b.o[(i + 2) % 3] * d[(i + 1) % 3])), un = u[0] * a + u[1] * e + u[2] * f, J = min(5 * m, max(0, (sqrt(un * un + 2 * E * k) - un) / k)), g = [a, e, f]; this.thrown += J * un + J * J * k / 2; x.v = x.v.map((y, i) => y + g[i] * J / m); b.v = b.v.map((y, i) => y - g[i] * J / r.m); b.o = [b.o[0] - wx * J, b.o[1] - wy * J, b.o[2] - wz * J]; } }

  // ---- escape pods look ahead and steer clear while they have gas for it
  steer(h) { if (!this.hasPods) return; for (const r of this.rigs) { if (!r.pod || (this.steps + r.n) % 3 || r.room <= 0) continue; const q = r.src; let nx = 0, ny = 0, nz = 0, near = Infinity; for (const b of this.rigs) { if (b === r || b.pod) continue; const vx = r.vx - b.vx, vy = r.vy - b.vy, vz = r.vz - b.vz, gap = hypot(r.px - b.px, r.py - b.py, r.pz - b.pz) - b.R; if (gap > hypot(vx, vy, vz) * 4 + r.R * 4) continue;
      for (const f of b.forms) for (let k = 1; k < 5; k++) { const t = k * k * .25, x = r.px + vx * t - f.X, y = r.py + vy * t - f.Y, z = r.pz + vz * t - f.Z, l = hypot(x, y, z), wide = r.R * 4; if (l > f.R + wide || t > near) continue; this.work++; if (f.balls || f.R < 40) { near = t; nx = x / l; ny = y / l; nz = z / l; break; } const M = f.M, X = r.px + vx * t - M[3], Y = r.py + vy * t - M[7], Z = r.pz + vz * t - M[11]; this.B = M; this.kept = 0; this.gap = Infinity; this.skin(M[0] * X + M[4] * Y + M[8] * Z, M[1] * X + M[5] * Y + M[9] * Z, M[2] * X + M[6] * Y + M[10] * Z, r.R, 0, f, wide, r.forms[0], 0); if (this.kept) { near = t; nx = KEEP[0]; ny = KEEP[1]; nz = KEEP[2]; break; } } }
    if (near < Infinity) { const a = 5 * h * 3; r.room -= a; r.vx = q.v[0] += nx * a; r.vy = q.v[1] += ny * a; r.vz = q.v[2] += nz * a; const d = q.d, l = hypot(d[0] + nx, d[1] + ny, d[2] + nz) || 1; d[0] = (d[0] + nx) / l; d[1] = (d[1] + ny) / l; d[2] = (d[2] + nz) / l; } } }
}

const loose = (s, u, i) => u.own[i] < 0 || s.chunks[u.own[i]].bit; // as in split(): a joint does not hold on such a cell
const W = { r: 3, e: .1 }, motionOf = (b) => ({ p: [...b.p], v: [...b.v], o: [...b.o], vent: b.vent });
// where a part will be at time t
const MA = new Float64Array(12), MB = new Float64Array(12), QT = [0, 0, 0, 1], RT = new Float64Array(9);
function ahead(M, r, t, o) { const e = t - r.clock, w = r.w * e, k = abs(w) > 1e-9 ? Math.sin(w / 2) / r.w : e / 2; QT[0] = r.ox * k; QT[1] = r.oy * k; QT[2] = r.oz * k; QT[3] = Math.cos(w / 2); matrix(QT, RT); const x = M[3] - r.px, y = M[7] - r.py, z = M[11] - r.pz; for (let i = 0; i < 3; i++) { const a = RT[i * 3], b = RT[i * 3 + 1], c = RT[i * 3 + 2]; for (let j = 0; j < 3; j++) o[i * 4 + j] = a * M[j] + b * M[4 + j] + c * M[8 + j]; o[i * 4 + 3] = a * x + b * y + c * z; } o[3] += r.px + r.vx * t; o[7] += r.py + r.vy * t; o[11] += r.pz + r.vz * t; return o; }
// HIT: the nearest place to x, y, z on a triangle, a line or a point. a, b, c: where its corners start in P
function onSkin(P, a, b, c, x, y, z) {
  const ax = P[a], ay = P[a + 1], az = P[a + 2]; if (b < 0) { HIT[0] = ax; HIT[1] = ay; HIT[2] = az; return; } const ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, px = x - ax, py = y - ay, pz = z - az, d1 = ux * px + uy * py + uz * pz, uu = ux * ux + uy * uy + uz * uz; let s = 0, t = 0, vx = 0, vy = 0, vz = 0;
  if (c < 0) s = min(1, max(0, d1 / uu)); else { vx = P[c] - ax; vy = P[c + 1] - ay; vz = P[c + 2] - az; const d2 = vx * px + vy * py + vz * pz, vv = vx * vx + vy * vy + vz * vz, uv = ux * vx + uy * vy + uz * vz, D = uu * vv - uv * uv; s = (d1 * vv - d2 * uv); t = (d2 * uu - d1 * uv);
    if (D > 1e-9 * uu * vv && s >= 0 && t >= 0 && s + t <= D) { s /= D; t /= D; } else { // on an edge: the best of three
      const s1 = min(1, max(0, d1 / uu)), t1 = min(1, max(0, d2 / vv)), ww = uu + vv - 2 * uv, w1 = min(1, max(0, (d2 - uv - d1 + uu) / ww));
      const e1x = ux * s1 - px, e1y = uy * s1 - py, e1z = uz * s1 - pz, e1 = e1x * e1x + e1y * e1y + e1z * e1z;
      const e2x = vx * t1 - px, e2y = vy * t1 - py, e2z = vz * t1 - pz, e2 = e2x * e2x + e2y * e2y + e2z * e2z;
      const om = 1 - w1, e3x = ux * om + vx * w1 - px, e3y = uy * om + vy * w1 - py, e3z = uz * om + vz * w1 - pz, e3 = e3x * e3x + e3y * e3y + e3z * e3z;
      if (e1 <= e2 && e1 <= e3) { s = s1; t = 0; } else if (e2 <= e3) { s = 0; t = t1; } else { s = om; t = w1; } } }
  HIT[0] = ax + ux * s + vx * t; HIT[1] = ay + uy * s + vy * t; HIT[2] = az + uz * s + vz * t; }

// What is remembered about two bodies that are near: 0 overlap that they may keep, 1 way that they can still go before a new look, 2 left out last time, 3 the deepest place in this round of looks. One flat table, so a pair costs no memory
class Pairs {
  constructor() { this.size = 1 << 13; this.make(); }
  make() { this.key = new Float64Array(this.size).fill(-1); this.D = new Float64Array(this.size * 4); this.at = new Int32Array(this.size); this.used = 0; }
  turn(now) { this.now = now; if (this.used * 2 < this.size) return; const { key, D, at, size } = this; let live = 0; for (let i = 0; i < size; i++) if (key[i] >= 0 && now - at[i] < 3) live++; if (live * 4 > size) this.size *= 2; this.make(); for (let i = 0; i < size; i++) if (key[i] >= 0 && now - at[i] < 3) { const k = this.find(floor(key[i] / 1048576), key[i] % 1048576); for (let j = 0; j < 4; j++) this.D[k + j] = D[i * 4 + j]; this.at[k / 4] = at[i]; } }
  find(a, b) { const k = a * 1048576 + b, m = this.size - 1, D = this.D; let i = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) & m; while (this.key[i] !== k) { if (this.key[i] < 0) { const o = i * 4; this.key[i] = k; this.used++; this.at[i] = this.now; D[o] = -1; D[o + 1] = 0; D[o + 2] = 0; D[o + 3] = 0; return o; } i = (i + 1) & m; } const o = i * 4; if (this.now - this.at[i] > 2) { D[o] = -1; D[o + 1] = 0; D[o + 2] = 0; D[o + 3] = 0; } this.at[i] = this.now; return o; }
}
