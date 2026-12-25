// The builder for the rooms of the ship hub: forms with a place in a light picture. Plain numbers, no three.js, so the page and the light tool (hub-bake.mjs) make the same room, corner for corner.
//   const f = new Form(); f.at([x, y, z], (f) => { f.box(...); }, { ry }); const g = f.done()
//   g: { pos, nor, col, mat, lu, pu: Float32Array, n: corners, W, H: size of the light picture, key: check number }
// Each corner has: col (linear colour), mat (roughness, metal, own light, kind), lu (place in the light picture, x < 0: the light of this corner is in the second picture), pu (place in the picture of prints; on a flat face without a print: metres from its first corner), es (length and height of that face, 0: none), so that the edges can wear
// Large flat faces (more than FLAT) get a place in the light picture, DENSE points for each metre. All others get one light for each corner
export const DENSE = 52, FLAT = .055, WIDE = 1024, KIND = { paint: 0, print: 1, glow: 2, cloth: 3, metal: 4, lamp: 5, plank: 6, quilt: 7, scuff: 8, leaf: 9, /* only in rooms with a picture of their surroundings (probe) */ stone: 10, skin: 11, weave: 12, blade: 13, liquid: 14, hedge: 15, run: 16 /* a lamp whose light runs along it */, block: 17 /* moves along its own axis: es [-20 - axis * 2 - (1: to plus), phase] */, wood: 18, scale: 19, nerve: 20 };
// how much of the light on the other side comes through a thin thing
export const THIN = { [KIND.skin]: .85, [KIND.weave]: .5, [KIND.blade]: .75 };
const { PI, sin, cos, hypot, min, max, round, ceil, floor, abs } = Math, TAU = PI * 2;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => a + (b - a) * t;
export const seeded = (s) => { s = (s >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const line1 = (v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), HEX = new Map();
export const rgb = (c) => { if (Array.isArray(c)) return c; let q = HEX.get(c); if (!q) { const n = parseInt(c.slice(1), 16); HEX.set(c, q = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => line1(v / 255))); } return q; };
// a surface. c: colour, r: roughness, m: metal, e: own light (what the eye sees), w: light that it gives to the room (default e), k: kind
export const S = (c, r = .6, m = 0, o = {}) => ({ c, r, m, e: 0, k: m > .5 ? KIND.metal : KIND.paint, ...o });
export const lamp = (c, e, w = e) => S(c, 1, 0, { e, w, k: KIND.lamp });

const FORW = [0, 1, 2], BACKW = [0, 2, 1];
export class Form {
  constructor(seed = 1, dense = DENSE) { this.dense = dense; this.r = seeded(seed); this.n = 0; this.size = 0; this.grow(12000); this.pow = []; this.charts = []; this.M = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.flip = false; }
  grow(n) { const was = this.size; this.size = n; for (const [k, w] of [['pos', 3], ['nor', 3], ['col', 3], ['mat', 4], ['lu', 2], ['pu', 2], ['es', 2]]) { const a = new Float32Array(n * w); if (was) a.set(this[k]); this[k] = a; } }
  rand(a, b) { return a + (b - a) * this.r(); }
  // ---------- places. M: three columns for the directions, then the point
  p(v) { const M = this.M; return [M[0] * v[0] + M[3] * v[1] + M[6] * v[2] + M[9], M[1] * v[0] + M[4] * v[1] + M[7] * v[2] + M[10], M[2] * v[0] + M[5] * v[1] + M[8] * v[2] + M[11]]; }
  d(v) { const M = this.M; return unit([M[0] * v[0] + M[3] * v[1] + M[6] * v[2], M[1] * v[0] + M[4] * v[1] + M[7] * v[2], M[2] * v[0] + M[5] * v[1] + M[8] * v[2]]); }
  // turns in the order: rz, then rx, then ry. s: size, mz: -1 for a mirror in z
  at(o, fn, { rx = 0, ry = 0, rz = 0, s = 1, mz = 1, mx = 1 } = {}) {
    const was = this.M, f = this.flip, [a, b, c, d, e, g] = [cos(ry), sin(ry), cos(rx), sin(rx), cos(rz), sin(rz)];
    const R = [[a * e + b * d * g, c * g, -b * e + a * d * g], [-a * g + b * d * e, c * e, b * g + a * d * e], [b * c, -d, a * c]].map((v, i) => mul(v, s * [mx, 1, mz][i]));
    const q = (v) => [was[0] * v[0] + was[3] * v[1] + was[6] * v[2], was[1] * v[0] + was[4] * v[1] + was[7] * v[2], was[2] * v[0] + was[5] * v[1] + was[8] * v[2]];
    this.M = [...q(R[0]), ...q(R[1]), ...q(R[2]), ...this.p(o)]; if (mz * mx < 0) this.flip = !f; fn(this); this.M = was; this.flip = f; return this;
  }
  // ---------- corners. n: one direction for each corner. chart: [number, u, v] for each corner
  tri(P, N, m, uv, chart, es = [0, 0]) {
    const o = this.flip ? BACKW : FORW, c = rgb(m.c), n = this.n; if (n + 3 > this.size) this.grow(this.size * 2); const { pos, nor, col, mat, lu, pu, es: ES } = this; for (let j = 0; j < 3; j++) { const i = o[j], v = n + j, a = v * 3, b = v * 2, d = v * 4, p = P[i], q = N[i], k = m.f ? m.f(p, c) : c; pos[a] = p[0]; pos[a + 1] = p[1]; pos[a + 2] = p[2]; nor[a] = q[0]; nor[a + 1] = q[1]; nor[a + 2] = q[2]; col[a] = k[0]; col[a + 1] = k[1]; col[a + 2] = k[2]; mat[d] = m.r; mat[d + 1] = m.m; mat[d + 2] = m.e; mat[d + 3] = m.k; if (uv) { pu[b] = uv[i][0]; pu[b + 1] = uv[i][1]; } lu[b] = -1; lu[b + 1] = 0; const x = es[0].length ? es[i] : es; ES[b] = x[0]; ES[b + 1] = x[1]; } this.n = n + 3;
    if (chart) o.forEach((i, j) => chart[0].at.push([n + j, chart[1][i][0], chart[1][i][1]])); this.pow.push(m.w ?? m.e);
  }
  // a flat face, corners against the clock when you look at it. uv: places of its corners in the print picture
  quad(a, b, c, d, m, o = {}) {
    const [A, B, C, D] = [a, b, c, d].map((v) => this.p(v)), n0 = unit(cross(sub(C, A), sub(D, B))), n = this.flip ? mul(n0, -1) : n0, N = o.n ? o.n.map((v) => this.d(v)) : [n, n, n, n], w = max(hypot(...sub(B, A)), hypot(...sub(C, D))), h = max(hypot(...sub(D, A)), hypot(...sub(C, B)));
    let ch = null; if (!o.n && !m.e && min(w, h) > .09 && w * h > FLAT || o.map) { ch = { w: min(WIDE - 4, ceil(w * this.dense) + 1), h: ceil(h * this.dense) + 1, at: [] }; this.charts.push(ch); } const U = [[0, 0], [1, 0], [1, 1], [0, 1]], flat = !o.uv && !o.n && min(w, h) > .05;
    for (const t of [[0, 1, 2], [0, 2, 3]]) this.tri(t.map((i) => [A, B, C, D][i]), t.map((i) => N[i]), m, o.uv ? t.map((i) => o.uv[i]) : flat && t.map((i) => [U[i][0] * w, U[i][1] * h]), ch && [ch, t.map((i) => U[i])], flat ? [w, h] : undefined); return this;
  }
  // ---------- solids
  // a box with its middle at x, y, z. b: width of the soft edge, which has the surface e (default: the same, a little lighter). no: sides that nobody sees, for example '-y+x'
  box(x, y, z, l, h, w, m, { b = 0, e, no = '', top } = {}) {
    b = min(b, l * .45, h * .45, w * .45); const L = [l / 2, h / 2, w / 2], C = [x, y, z], ax = 'xyz', face = (i, s) => { const j = (i + 1) % 3, k = (i + 2) % 3, v = (a, c) => { const q = [0, 0, 0]; q[i] = C[i] + s * L[i]; q[j] = C[j] + a * (L[j] - b); q[k] = C[k] + c * (L[k] - b); return q; }; return s > 0 ? [v(-1, -1), v(1, -1), v(1, 1), v(-1, 1)] : [v(-1, 1), v(1, 1), v(1, -1), v(-1, -1)]; }, off = (i, s) => no.includes((s > 0 ? '+' : '-') + ax[i]);
    for (let i = 0; i < 3; i++) for (const s of [1, -1]) if (!off(i, s)) this.quad(...face(i, s), i === 1 && s > 0 && top ? top : m);
    if (!b) return this; const E = e || { ...m, c: rgb(m.c).map((v) => v * 1.25 + .004) }, dir = (i, s) => { const q = [0, 0, 0]; q[i] = s; return q; };
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, k = (i + 2) % 3; for (const s of [1, -1]) for (const t of [1, -1]) { if (off(j, s) || off(k, t)) continue; const v = (a, on) => { const q = [0, 0, 0]; q[i] = C[i] + a * (L[i] - b); q[j] = C[j] + s * (L[j] - (on ? b : 0)); q[k] = C[k] + t * (L[k] - (on ? 0 : b)); return q; }, J = dir(j, s), K = dir(k, t), P = [v(-1, 0), v(1, 0), v(1, 1), v(-1, 1)], N = [J, J, K, K]; if (s * t < 0) this.quad(...P, E, { n: N }); else this.quad(P[3], P[2], P[1], P[0], E, { n: [K, K, J, J] }); } }
    for (const s of [1, -1]) for (const t of [1, -1]) for (const u of [1, -1]) { if (off(0, s) || off(1, t) || off(2, u)) continue; const sg = [s, t, u], q = [0, 1, 2].map((i) => [0, 1, 2].map((a) => C[a] + sg[a] * (L[a] - (a === i ? 0 : b)))), N = [dir(0, s), dir(1, t), dir(2, u)], o = s * t * u > 0 ? [0, 1, 2] : [0, 2, 1]; this.tri(o.map((i) => this.p(q[i])), o.map((i) => this.d(N[i])), E); }
    return this;
  }
  // a turned body along +y: P = [[height, radius], ...]. hard: each step has its own direction
  turn(P, m, { n = 20, hard = false, arc = 1, a0 = 0 } = {}) {
    const R = P.map(([y, r]) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + i / n * TAU * arc; return [r * cos(a), y, -r * sin(a)]; })), D = P.slice(1).map(([y, r], i) => unit([y - P[i][0], -(r - P[i][1]), 0])); // out, up
    const nn = (i, j, k) => { const d = hard ? D[k] : unit(add(D[max(0, i - 1)], D[min(D.length - 1, i)])), a = a0 + j / n * TAU * arc; return [d[0] * cos(a), d[1], -d[0] * sin(a)]; };
    for (let k = 0; k < P.length - 1; k++) for (let j = 0; j < n; j++) { const q = [R[k][j], R[k][j + 1], R[k + 1][j + 1], R[k + 1][j]], N = [nn(k, j, k), nn(k, j + 1, k), nn(k + 1, j + 1, k), nn(k + 1, j, k)]; if (P[k][1] < 1e-4) this.tri([q[0], q[2], q[3]].map((v) => this.p(v)), [N[0], N[2], N[3]].map((v) => this.d(v)), m); else if (P[k + 1][1] < 1e-4) this.tri([q[0], q[1], q[2]].map((v) => this.p(v)), [N[0], N[1], N[2]].map((v) => this.d(v)), m); else this.quad(...q, m, { n: N }); }
    return this;
  }
  // a rod or a ring disc between two points
  rod(a, b, r, m, { n = 10, r2 = r, caps = true } = {}) { return this.along(a, b, (f, l) => f.turn(caps ? [[0, 0], [0, r], [l, r2], [l, 0]] : [[0, r], [l, r2]], m, { n, hard: true })); }
  // a space with +y from a to b
  along(a, b, fn) { const d = sub(b, a), l = hypot(...d), u = unit(d); return this.at(a, (f) => fn(f, l), { rx: Math.acos(max(-1, min(1, u[1]))), ry: Math.atan2(u[0], u[2]) }); }
  // a hose or a pipe through points, soft in the bends. r: number, or a function of 0 to 1
  tube(P, r, m, { n = 8, k = 4, soft = true, caps = false } = {}) {
    const C = []; if (soft) for (let i = 0; i < P.length - 1; i++) { const [a, b, c, d] = [P[max(0, i - 1)], P[i], P[i + 1], P[min(P.length - 1, i + 2)]]; for (let j = 0; j < k; j++) { const t = j / k; C.push([0, 1, 2].map((q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } } else C.push(...P.slice(0, -1)); C.push(P.at(-1));
    let u = null; const R = C.map((c, i) => { const t = unit(sub(C[min(C.length - 1, i + 1)], C[max(0, i - 1)])); u ??= unit(cross(t, abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0])); u = unit(sub(u, mul(t, dot(u, t)))); const v = cross(t, u), q = typeof r === 'function' ? r(i / (C.length - 1)) : r; return Array.from({ length: n + 1 }, (_, j) => { const a = j / n * TAU, d = add(mul(u, cos(a)), mul(v, sin(a))); return [add(c, mul(d, q)), d]; }); });
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) { const q = [R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j]]; this.quad(...q.map((v) => v[0]), m, { n: q.map((v) => v[1]) }); }
    if (caps) for (const [e, s] of [[0, 1], [R.length - 1, -1]]) { const t = mul(unit(sub(C[e ? e - 1 : 1], C[e])), -1); for (let j = 1; j < n - 1; j++) { const q = s > 0 ? [0, j + 1, j] : [0, j, j + 1]; this.tri(q.map((i) => this.p(R[e][i][0])), q.map(() => this.d(t)), m); } } return this;
  }
  // a soft sheet: fn(u, v) gives a point. The side to see is where u x v points. two: both sides. uv: [x0, y0, x1, y1] in the print picture
  sheet(fn, nu, nv, m, { two = false, uv, back } = {}) {
    const G = [], N = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) G.push(fn(i / nu, j / nv)); const id = (i, j) => i * (nv + 1) + j;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) N.push(unit(cross(sub(G[id(min(nu, i + 1), j)], G[id(max(0, i - 1), j)]), sub(G[id(i, min(nv, j + 1))], G[id(i, max(0, j - 1))]))));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], k = q.map((v) => id(...v)), T = uv && q.map(([a, b]) => [lerp(uv[0], uv[2], a / nu), lerp(uv[1], uv[3], b / nv)]); this.quad(...k.map((v) => G[v]), m, { n: k.map((v) => N[v]), uv: T }); if (two) { const z = [k[3], k[2], k[1], k[0]]; this.quad(...z.map((v) => G[v]), back || m, { n: z.map((v) => mul(N[v], -1)), uv: T && [T[3], T[2], T[1], T[0]] }); } }
    return this;
  }
  // a large curved sheet with one place in the light picture for all of it, so that no joint shows. fn(u, v), the side to see and two: as in sheet(). It also gives metres along the sheet to the shader (pu), or what o.pu(u, v) gives.
  // du, dv: points of light for each metre (default: that of the room). tint(i, j): the surface of one field. live(u, v): how much this place moves, 0 to 1. seam(i, j): a cloth of patches: the sum of 1, 2 (the sides where u is small, large), 4, 8 (v) where this field meets another patch; then pu is .25 for each field. wrap: u goes round. other: the other side is the one to see
  skin(fn, nu, nv, m, { two = false, back = m, dense = this.dense, tint, live, pu, seam, wrap = false, other = false } = {}) {
    const e = 1e-3, in1 = (v) => min(1, max(0, v)), U = wrap ? (v) => v - floor(v) : in1, P = [], N = [], I = nv + 1, len = (a, b) => hypot(...sub(a, b));
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv; P.push(fn(u, v)); const n = (d, c = 0) => cross(sub(fn(U(u + e + c), in1(v + d)), fn(U(u - e + c), in1(v + d))), sub(fn(U(u + c), in1(v + e + d)), fn(U(u + c), in1(v - e + d)))); let q = n(0); if (hypot(...q) < 1e-9) q = n(v < .5 ? .004 : -.004); if (hypot(...q) < 1e-9) q = n(v < .5 ? .01 : -.01, u < .5 ? .01 : -.01); if (hypot(...q) < 1e-9) throw Error(`skin: no direction at ${u}, ${v}`); /* the light tool stops at such a point */ N.push(unit(q)); }
    let a = 0, b = 0; for (let j = 0; j <= nv; j++) { let l = 0; for (let i = 0; i < nu; i++) l += len(P[i * I + j], P[(i + 1) * I + j]); a = max(a, l); } for (let i = 0; i <= nu; i++) { let l = 0; for (let j = 0; j < nv; j++) l += len(P[i * I + j], P[i * I + j + 1]); b = max(b, l); }
    const at = (i, j) => (pu ? pu(i / nu, j / nv) : [i / nu * a, j / nv * b]);
    for (const s of two ? [1, -1] : [other ? -1 : 1]) { const c = dense ? { w: min(WIDE - 4, ceil(a * dense) + 1), h: ceil(b * dense) + 1, at: [] } : null; if (c) this.charts.push(c);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], M = tint ? tint(i, j) : s > 0 || !two ? m : back; if (!M) continue; /* tint gives null: a hole */ for (const t of (i + j) % 2 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) { const k = (s > 0 ? t : [t[0], t[2], t[1]]).map((x) => q[x]); this.tri(k.map(([x, y]) => this.p(P[x * I + y])), k.map(([x, y]) => this.d(mul(N[x * I + y], s))), M, k.map(([x, y]) => at(x, y)), c && [c, k.map(([x, y]) => [x / nu, y / nv])], k.map(([x, y]) => [seam ? -1 - seam(i, j) : -1, live ? live(x / nu, y / nv) : 0])); } } }
    return this;
  }
  // ---------- the end: places in the light picture, tallest faces first
  done() {
    const L = this.charts.map((c, i) => [c, i]).sort((a, b) => b[0].h - a[0].h || b[0].w - a[0].w || a[1] - b[1]).map((q) => q[0]); let x = 2, y = 2, row = 0; for (const c of L) { if (x + c.w + 2 > WIDE) { x = 2; y += row + 3; row = 0; } c.x = x; c.y = y; x += c.w + 3; row = max(row, c.h); } let H = 64; while (H < y + row + 2) H += 64;
    const N = this.n, cut = (k, w) => this[k].slice(0, N * w), lu = cut('lu', 2); for (const c of L) for (const [i, u, v] of c.at) { lu[i * 2] = (c.x + .5 + u * (c.w - 1)) / WIDE; lu[i * 2 + 1] = (c.y + .5 + v * (c.h - 1)) / H; }
    const pos = cut('pos', 3), col = cut('col', 3), mat = cut('mat', 4); let key = 2166136261; const eat = (v) => { key = Math.imul(key ^ v, 16777619) >>> 0; }; for (let i = 0; i < pos.length; i++) eat(round(pos[i] * 200)); for (const v of this.pow) eat(round(v * 50)); for (let i = 0; i < N; i++) if (i % 3 === 0) { eat(round(col[i * 3] * 250)); eat(round(col[i * 3 + 1] * 250)); eat(round(col[i * 3 + 2] * 250)); eat(round(mat[i * 4 + 1] * 20)); } eat(H);
    return { pos, nor: cut('nor', 3), col, mat, pu: cut('pu', 2), es: cut('es', 2), lu, pow: Float32Array.from(this.pow), n: N, W: WIDE, H, key: key.toString(36), charts: L.map(({ x, y, w, h }) => [x, y, w, h]) };
  }
}
