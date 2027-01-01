// The two hex maps, without any drawing: how large a hex is, how a Xenoform bends the grid, how a ship finds its way, and what the map says about it.
// One unit = 1,000 km. The world of both maps is the same; only the hexes differ. Every number is a sample.
// The body stands at [0, 0]. Its ring and all hexes lie in the plane y = 0.
import { SPACE } from './union-space.js';
export const BODY = { r: 60, ring: [90, 150], keep: 74 };          // radius, ring from and to, and how near a way may come to the middle
export const MAPS = {
  // wide: from one flat side to the other. n: hexes from the middle to the edge. well: how deep, how wide and how twisted the grid is at a Xenoform. pinch: how much more space there is than an eye sees
  fine: { wide: 8, n: 35, well: { deep: 28, r: 25, twist: 1.5, pinch: .6 }, reach: 10, side: 4 },
  union: { wide: 8, n: SPACE.n, well: { deep: 28, r: 25, twist: 1.5, pinch: .6 }, reach: 10, side: 4 }, // the first order of the Union: the same hexes, much more space
  huge: { wide: 60, n: 5, well: { deep: 46, r: 46, twist: 1.0, pinch: .45 } },
};
// how much of the star a place sees past the body: 1 all of it, 0 none. sun: the direction to the star. The edge of the shadow gets wider behind the body
export function shade(p, sun) { const t = p[0] * sun[0] + p[1] * sun[1] + p[2] * sun[2]; if (t >= 0) return 1; const off = Math.hypot(p[0] - sun[0] * t, p[1] - sun[1] * t, p[2] - sun[2] * t), w = 1.5 - t * .035; return ease((off - BODY.r + w) / (2 * w)); }
export const S3 = Math.sqrt(3), DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const dist = (a, b) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[0] + a[1] - b[0] - b[1])) / 2;
export const near = (c, R) => { const l = []; for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) l.push([c[0] + q, c[1] + r]); return l; };

// ---------- the bent grid. well: { x, z, deep, r, twist, pinch }
// how far the plane sinks at a place
export const sag = (w, x, z) => { if (!w) return 0; const k = Math.hypot(x - w.x, z - w.z) / w.r; return -w.deep / (1 + k * k); };
const grow = (w, k) => 1 + w.pinch / (1 + k * k), turn = (w, k) => w.twist / (1 + k * k * k);
// from a place in space to its place in the flat lattice, and back. The same words stand in the shader of hex-maps-grid.js
export function flat(w, x, z) { if (!w) return [x, z]; const dx = x - w.x, dz = z - w.z, k = Math.hypot(dx, dz) / w.r, a = turn(w, k), g = grow(w, k), c = Math.cos(a), s = Math.sin(a); return [w.x + (c * dx - s * dz) * g, w.z + (s * dx + c * dz) * g]; }
export function bent(w, x, z) {
  if (!w) return [x, z]; const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz) / w.r; if (d < 1e-9) return [x, z];
  let k = d; for (let i = 0; i < 24; i++) k = d / grow(w, k); /* the pinch grows more slowly than the distance, so this comes to rest */ const a = -turn(w, k), c = Math.cos(a), s = Math.sin(a), g = k / d; return [w.x + (c * dx - s * dz) * g, w.z + (s * dx + c * dz) * g];
}
// ---------- hexes: [q, r], a point of each to +z
export const round = (q, r) => { const s = -q - r; let a = Math.round(q), b = Math.round(r); const c = Math.round(s), x = Math.abs(a - q), y = Math.abs(b - r), z = Math.abs(c - s); if (x > y && x > z) a = -b - c; else if (y > z) b = -a - c; return [a + 0, b + 0]; };
export const middle = (m, c, w) => bent(w, m.wide * (c[0] + c[1] / 2), m.wide / S3 * 1.5 * c[1]);
export const hexAt = (m, x, z, w) => { const [u, v] = flat(w, x, z), r = v / (m.wide / S3 * 1.5); return round(u / m.wide - r / 2, r); };
export const inside = (m, c) => dist(c, [0, 0]) <= m.n;
// a hex counts when a ship can be in it: its middle is well over the clouds
export const open = (m, c) => inside(m, c) && Math.hypot(...middle(m, c)) > BODY.r * 1.2;
export const count = (m) => near([0, 0], m.n).filter((c) => open(m, c)).length;
// corners of a hex, with n points on each side so that the bent sides are round
export function border(m, c, w, n = 1) { const s = m.wide / S3, x = m.wide * (c[0] + c[1] / 2), z = s * 1.5 * c[1], P = (i) => { const a = (i + .5) / 6 * Math.PI * 2; return [x + Math.cos(a) * s, z + Math.sin(a) * s]; }, l = []; for (let i = 0; i < 6; i++) { const a = P(i), b = P(i + 1); for (let j = 0; j < n; j++) l.push(bent(w, mix(a[0], b[0], j / n), mix(a[1], b[1], j / n))); } return l; }

// ---------- the way of a ship: one smooth arc. head: where the bow points now. rocks: [{ p, r }] to fly over
// first a round turn until the bow points at the goal, then a wide line round the body. Gives points [x, y, z] at even steps, the length, and the highest point over the plane
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// the turn: a part of a circle from a place with a direction, until the way points at q. Gives its points without the last
function bow(from, head, q, R0) {
  const l = Math.hypot(head[0], head[2]) || 1, hx = head[0] / l, hz = head[2] / l; let best = null;
  for (const side of [1, -1]) for (let R = R0, i = 0; i < 30; i++, R *= .8) {
    const cx = from[0] - hz * R * side, cz = from[2] + hx * R * side, d = Math.hypot(q[0] - cx, q[2] - cz); if (d < R * 1.05) continue;
    const a = Math.atan2(from[2] - cz, from[0] - cx), b = Math.atan2(q[2] - cz, q[0] - cx) - side * Math.acos(R / d), sweep = (((b - a) * side) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2), w = sweep > 6.2 ? 0 : sweep; let low = 1e9; for (let k = 0; k <= 8; k++) low = Math.min(low, Math.hypot(cx + Math.cos(a + side * w * k / 8) * R, cz + Math.sin(a + side * w * k / 8) * R)); if (low < 76 && i < 14 && low < Math.hypot(from[0], from[2]) - 1) continue; /* not into the body: a tighter turn */ const len = w * R + Math.sqrt(d * d - R * R) + (low < 70 ? 90 : 0); if (!best || len < best.len) best = { len, R, cx, cz, a, side, sweep: w }; break;
  }
  if (!best) return [from]; const n = Math.ceil(best.sweep / .12), out = []; for (let i = 0; i <= n; i++) { const a = best.a + best.side * best.sweep * i / (n || 1); out.push([best.cx + Math.cos(a) * best.R, from[1], best.cz + Math.sin(a) * best.R]); } return out;
}
export function way(from, head, to, rocks = [], N = 96) {
  const a0 = Math.atan2(from[2], from[0]), da = angle(Math.atan2(to[2], to[0]) - a0), r0 = Math.hypot(from[0], from[2]), r1 = Math.hypot(to[0], to[2]), dx = to[0] - from[0], dz = to[2] - from[2], L = Math.hypot(dx, to[1] - from[1], dz), round_ = [];
  // round the body and not through it
  const t = clamp(-(from[0] * dx + from[2] * dz) / (dx * dx + dz * dz || 1)), miss = Math.hypot(from[0] + dx * t, from[2] + dz * t);
  if (miss < BODY.keep && t > 0 && t < 1) { const n = Math.max(1, Math.ceil(Math.abs(da) / .4)); for (let i = 1; i < n + 1; i++) { const k = i / (n + 1), r = Math.max(BODY.keep + 16, mix(r0, r1, k) * .9); round_.push([Math.cos(a0 + da * k) * r, 0, Math.sin(a0 + da * k) * r]); } }
  const first = bow(from, head, round_[0] || to, clamp(L * .26, 3, 34)), P = [first.at(-1), ...round_, to], raw = first.slice(0, -1), seg = P.length - 1, M = N * 4;
  const go = first.length > 1 ? [0, 1, 2].map((j) => first.at(-1)[j] - first.at(-2)[j]) : [head[0], 0, head[2]], gl = Math.hypot(...go) || 1, tan = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(seg, i + 1)], k = i === 0 || i === seg ? .9 : .5; return [0, 1, 2].map((j) => (b[j] - a[j]) * k); }), tl = Math.hypot(...tan[0]); tan[0] = go.map((x) => x / gl * tl);
  for (let i = 0; i <= M; i++) { const u = i / M * seg, k = Math.min(seg - 1, Math.floor(u)), f = u - k, f2 = f * f, f3 = f2 * f; raw.push([0, 1, 2].map((j) => (2 * f3 - 3 * f2 + 1) * P[k][j] + (f3 - 2 * f2 + f) * tan[k][j] + (3 * f2 - 2 * f3) * P[k + 1][j] + (f3 - f2) * tan[k + 1][j])); }
  // a wide turn can swing toward the body: it stays outside. The two ends stay where they are
  { const m = raw.length - 1; raw.forEach((p, i) => { const r = Math.hypot(p[0], p[2]); if (r >= 95) return; const w = ease(Math.min(i, m - i) / m * 7), f = Math.max(Math.min(r, 63), mix(r, 70 + 4 * Math.log(1 + Math.exp((r - 70) / 4)), w)) / (r || 1); p[0] *= f; p[2] *= f; }); }
  // even steps, then every corner made soft
  const even = (l) => { const sum = [0]; for (let i = 1; i < l.length; i++) sum.push(sum[i - 1] + Math.hypot(...l[i].map((x, j) => x - l[i - 1][j]))); const len = sum.at(-1), out = []; let k = 0; for (let i = 0; i <= N; i++) { const d = len * i / N; while (k < l.length - 2 && sum[k + 1] < d) k++; const f = clamp((d - sum[k]) / (sum[k + 1] - sum[k] || 1)); out.push(l[k].map((x, j) => mix(x, l[k + 1][j], f))); } return [out, len]; };
  let [out] = even(raw); for (let n = 0; n < 14; n++) out = out.map((p, i) => (i && i < N ? p.map((x, j) => (out[i - 1][j] + 2 * x + out[i + 1][j]) / 4) : p)); let len; [out, len] = even(out); for (const p of out) { const r = Math.hypot(p[0], p[2]); if (r < 62 && r) { p[0] *= 62 / r; p[2] *= 62 / r; } }
  out.forEach((p, i) => { p[1] = mix(from[1], to[1], ease(i / N)); });
  // over what stands in the way: the height rises long before it and falls long after it
  for (const q of rocks) { let best = 1e9, at = 0; out.forEach((p, i) => { const d = Math.hypot(p[0] - q.p[0], p[2] - q.p[2]); if (d < best) { best = d; at = i; } }); const need = q.r * 1.55; if (best > need || at < 2 || at > N - 2) continue; const up = q.p[1] + Math.sqrt(Math.max(0, need * need - best * best)) - out[at][1], wide = Math.max(8, N * q.r * 1.7 / (len || 1)); if (up > 0) out.forEach((p, i) => { const g = Math.exp(-(((i - at) / wide) ** 2)) * Math.min(1, i / 6) * Math.min(1, (N - i) / 6); p[1] += up * g; }); }
  return { p: out, len, straight: L, top: out.reduce((a, p) => (p[1] > a[1] ? p : a)) };
}
// a flight along a way: s: how far, v: how fast. It speeds up, keeps its speed, and comes to rest at the end
export function flyOn(f, dt) { const left = Math.max(0, f.end - f.s); f.v = Math.min(f.v + f.a * dt, f.top, Math.sqrt(2 * f.a * left) + .02); f.s = Math.min(f.end, f.s + f.v * dt); return f.end - f.s < .01; }
export const start = (W, v = 0) => { const T = clamp(4 + W.len * .035, 5, 12), top = W.len / T * 1.45; return { W, s: 0, v: Math.min(v, top * 1.5), top, a: top / (T * .3), end: W.len }; };
// a place on a way, k from 0 to 1
export const onWay = (W, k) => { const n = W.p.length - 1, u = clamp(k) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i; return W.p[i].map((x, j) => mix(x, W.p[i + 1][j], f)); };
// the hexes that a way goes through, in order: [{ c, k }], k: where it enters
export function through(m, W, w) { const l = []; W.p.forEach((p, i) => { const c = hexAt(m, p[0], p[2], w), o = l.at(-1); if (!o || dist(o.c, c)) l.push({ c, k: i / (W.p.length - 1), p }); }); return l; }
// how many hexes are left, as the crew counts them at each hex of the way. Near a Xenoform the count stops: each hex that you cross is there again
export function left(m, W, w) { const l = through(m, W, w), n = l.length - 1; let stop = null; return l.map((q, i) => { const real = n - i; if (w && real && Math.hypot(q.p[0] - w.x, q.p[2] - w.z) < w.r * 2.1) stop ??= real; return { ...q, n: stop && real ? Math.max(real, stop) : real }; }); }

// ---------- what the ship can catch from a place: straight ahead far, to the sides near. 0: not at all
export function hold(m, from, dir, c, w) { const o = hexAt(m, from[0], from[2], w), n = dist(o, c); if (!n || n > m.reach) return { n, odds: 0 }; const p = middle(m, c, w), a = Math.abs(Math.atan2(Math.sin(Math.atan2(p[1] - from[2], p[0] - from[0]) - dir), Math.cos(Math.atan2(p[1] - from[2], p[0] - from[0]) - dir))), ahead = a < .40, side = !ahead && a < 2.0 && n <= m.side; return { n, ahead, side, odds: ahead ? clamp(.92 - n * .045) : side ? clamp(.46 - n * .05) : 0 }; }
// where a Xenoform can be next: it likes a jump of some hexes and keeps its distance to the ship. Shares of 1, the best first
export function guess(m, home, ship, w, R = 8) { const l = near(home, R).filter((c) => open(m, c)).map((c) => { const d = dist(c, home), s = dist(c, ship); return { c, d, w: Math.exp(-((d - 4.5) ** 2) / 3.2) * (.18 + Math.exp(-((s - 9) ** 2) / 26)) + .42 * Math.exp(-d * d / 4) }; }), sum = l.reduce((n, q) => n + q.w, 0); for (const q of l) q.w /= sum; return l.sort((a, b) => b.w - a.w); }

// ---------- words
export const km = (u) => `${(Math.round(u) * 1000).toLocaleString('en-US')} km`;
const RINGS = [[BODY.r * 1.0, 'Over the clouds'], [BODY.ring[0], 'Inside the ring'], [BODY.ring[1], 'In the ring'], [1e9, 'Open space']];
// what a hex is made of, from its place alone
export const ground = (m, c) => { const d = Math.hypot(...middle(m, c)), half = m.wide / 2; if (d - half < BODY.ring[1] && d + half > BODY.ring[0]) return 'In the ring'; return RINGS.find(([r]) => d < r)[1]; };
