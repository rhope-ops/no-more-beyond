// What flying plates bounce off in a fleet battle. The law and the result are those of fx-bounce.js (Solids); only the work is less:
//   meet()    a plate asks only the ships and wreck pieces that its line comes near. What it skips cannot be touched, so each answer is the same as in Solids (fleet.test.mjs compares them)
//   others()  only ships within REACH metres stand as balls in the space of a wreck, and the balls of a class are made one time
import { Solids, LIMITS, hullGrid } from './fx-bounce.js';
export const REACH = 500;
const { sqrt, floor, max } = Math, BALLS = new WeakMap();
// the balls of a hull in its own space: the same coarse boxes as in Solids.others
export function ballsOf(s, most) {
  let o = BALLS.get(s.key); if (o) return o; const g = hullGrid(s.lists()); let f = 3, seen; do { seen = new Map(); f += 1; for (let i = 0; i < g.at.length; i++) if (g.at[i] >= 0) { const x = i % g.n[0], y = floor(i / g.n[0]) % g.n[1], z = floor(i / g.n[0] / g.n[1]), k = floor(x / f) + 1024 * (floor(y / f) + 1024 * floor(z / f)), c = seen.get(k) || seen.set(k, [0, 0, 0, 0]).get(k); c[0]++; c[1] += x; c[2] += y; c[3] += z; } } while (seen.size > most);
  o = { r: g.h * f * .62, at: [...seen.values()].map(([c, x, y, z]) => [g.lo[0] + (x / c + .5) * g.h, g.lo[1] + (y / c + .5) * g.h, g.lo[2] + (z / c + .5) * g.h]) }; BALLS.set(s.key, o); return o;
}
const put = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const rest = (m, p) => { const s = 1 / (m[0] * m[0] + m[1] * m[1] + m[2] * m[2]), x = p[0] - m[12], y = p[1] - m[13], z = p[2] - m[14]; return [(m[0] * x + m[1] * y + m[2] * z) * s, (m[4] * x + m[5] * y + m[6] * z) * s, (m[8] * x + m[9] * y + m[10] * z) * s]; };
export class FleetSolids extends Solids {
  constructor() { super(); this.all = []; this.stamp = 0; }
  // box: { lo, hi } of the ship at rest, for the first look
  add(s) { this.list.push(s); s.stamp = -1; s.ball = [0, 0, 0, 0]; this.all.push(s); return this; }
  drop(s) { for (const l of [this.all, this.list]) { const i = l.indexOf(s); if (i >= 0) l.splice(i, 1); } }
  // call it one time for each picture: places are read again
  picture() { super.picture(); this.stamp++; }
  hull(s, m, k, b) { if (!s.hull) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const P of s.lists()) for (let i = 0; i < P.length; i += 3) for (let a = 0; a < 3; a++) { if (P[i + a] < lo[a]) lo[a] = P[i + a]; if (P[i + a] > hi[a]) hi[a] = P[i + a]; } s.hull = { c: lo.map((x, a) => (x + hi[a]) / 2), r: sqrt(lo.reduce((q, x, a) => q + (hi[a] - x) ** 2, 0)) / 2 }; } const p = put(m, s.hull.c); b[0] = p[0]; b[1] = p[1]; b[2] = p[2]; b[3] = s.hull.r * k * 1.1; return b; }
  // the smallest known ball round everything of this ship that a plate can touch: the hull, or the LIMITS.bodies largest pieces
  round(s) {
    if (s.stamp === this.stamp) return s.ball; s.stamp = this.stamp; const b = s.ball, m = s.matrix(), k = sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]), S = s.sim?.();
    if (!S) return this.hull(s, m, k, b);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, u = 0, fast = 0; for (const x of S.units) u = max(u, x.s);
    for (const q of S.bodies.filter((o) => o.chunks.size).sort((a, c) => c.m - a.m).slice(0, LIMITS.bodies)) { let r = 0; for (const c of q.chunks) { const d = S.inBody(c, c.mid); r = max(r, sqrt((d[0] - q.com[0]) ** 2 + (d[1] - q.com[1]) ** 2 + (d[2] - q.com[2]) ** 2) + c.R); } r += u * 3; x0 = Math.min(x0, q.p[0] - r); y0 = Math.min(y0, q.p[1] - r); z0 = Math.min(z0, q.p[2] - r); x1 = max(x1, q.p[0] + r); y1 = max(y1, q.p[1] + r); z1 = max(z1, q.p[2] + r); fast = max(fast, sqrt(q.v[0] ** 2 + q.v[1] ** 2 + q.v[2] ** 2)); }
    s.fast = fast * k; const p = put(m, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]); b[0] = p[0]; b[1] = p[1]; b[2] = p[2]; b[3] = sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2 + (z1 - z0) ** 2) / 2 * k; return b;
  }
  meet(p, v, r, T) {
    const near = []; for (const s of this.all) { const b = this.round(s), x = b[0] - p[0], y = b[1] - p[1], z = b[2] - p[2], R = b[3] + r + (s.sim?.() ? s.fast * T : 0), c = x * x + y * y + z * z - R * R; if (c > 0) { const q = x * v[0] + y * v[1] + z * v[2], a = v[0] * v[0] + v[1] * v[1] + v[2] * v[2]; if (q <= 0 || q * q < a * c) continue; if ((q - sqrt(q * q - a * c)) > T * a) continue; } near.push(s); }
    if (!near.length) return null; const keep = this.list; this.list = near; try { return super.meet(p, v, r, T); } finally { this.list = keep; }
  }
  others(m, box, most = 260) {
    const out = [], c = put(m, box.lo.map((x, i) => (x + box.hi[i]) / 2)), k0 = sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]), R = sqrt(box.lo.reduce((q, x, i) => q + (box.hi[i] - x) ** 2, 0)) / 2 * k0;
    for (const s of this.all) { const n = s.matrix(); if (n === m || !s.lists) continue; const b = this.hull(s, n, sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]), [0, 0, 0, 0]); /* the whole ship, also when it is broken: the answer must not depend on who knows of the break */ if (sqrt((b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2 + (b[2] - c[2]) ** 2) > R + b[3] + REACH) continue;
      const o = ballsOf(s, most), r = o.r * sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) / k0, balls = []; for (const q of o.at) { const p = rest(m, put(n, q)); if (p.some((x, i) => x < box.lo[i] - r || x > box.hi[i] + r)) balls.push({ p, r }); } if (balls.length) out.push({ of: s, balls }); }
    return out;
  }
}
