// The two hex maps, without any drawing: how large a hex is, how a Xenoform bends the grid, how a ship finds its way, and what the map says about it.
// One unit = 1,000 km. The world of both maps is the same; only the hexes differ. Every number is a sample.
// The body stands at [0, 0]. Its ring and all hexes lie in the plane y = 0.
export const BODY = { r: 60, ring: [90, 150], keep: 74 };          // radius, ring from and to, and how near a way may come to the middle
export const MAPS = {
  // wide: from one flat side to the other. n: hexes from the middle to the edge. well: how deep, how wide and how twisted the grid is at a Xenoform. pinch: how much more space there is than an eye sees
  fine: { wide: 8, n: 35, well: { deep: 28, r: 25, twist: 1.5, pinch: .6 }, reach: 10, side: 4 },
  huge: { wide: 60, n: 5, well: { deep: 46, r: 46, twist: 1.0, pinch: .45 } },
};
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
// a hex counts when a ship can be in it: its middle is not in the body
export const open = (m, c) => inside(m, c) && Math.hypot(...middle(m, c)) > BODY.r * .98;
export const count = (m) => near([0, 0], m.n).filter((c) => open(m, c)).length;
// corners of a hex, with n points on each side so that the bent sides are round
export function border(m, c, w, n = 1) { const s = m.wide / S3, x = m.wide * (c[0] + c[1] / 2), z = s * 1.5 * c[1], P = (i) => { const a = (i + .5) / 6 * Math.PI * 2; return [x + Math.cos(a) * s, z + Math.sin(a) * s]; }, l = []; for (let i = 0; i < 6; i++) { const a = P(i), b = P(i + 1); for (let j = 0; j < n; j++) l.push(bent(w, mix(a[0], b[0], j / n), mix(a[1], b[1], j / n))); } return l; }

// ---------- the way of a ship: one smooth arc. head: where the bow points now. rocks: [{ p, r }] to fly over
// gives points [x, y, z] at even steps, the length, and the highest point over the plane
export function way(from, head, to, rocks = [], N = 96) {
  const P = [from], a0 = Math.atan2(from[2], from[0]), a1 = Math.atan2(to[2], to[0]); let da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)); const r0 = Math.hypot(from[0], from[2]), r1 = Math.hypot(to[0], to[2]);
  // round the body and not through it
  const dx = to[0] - from[0], dz = to[2] - from[2], L2 = dx * dx + dz * dz || 1, t = clamp(-(from[0] * dx + from[2] * dz) / L2), miss = Math.hypot(from[0] + dx * t, from[2] + dz * t);
  if (miss < BODY.keep && t > 0 && t < 1) { const n = Math.max(1, Math.ceil(Math.abs(da) / .55)); for (let i = 1; i < n + 1; i++) { const k = i / (n + 1), a = a0 + da * k, r = Math.max(BODY.keep + 16, mix(r0, r1, k) * .9); P.push([Math.cos(a) * r, mix(from[1], to[1], k), Math.sin(a) * r]); } }
  P.push(to); const L = Math.hypot(dx, to[1] - from[1], dz);
  // the bow points the other way: a wide turn first, and not a jump back
  { const q = P[1], x = q[0] - from[0], z = q[2] - from[2], l = Math.hypot(x, z) || 1, c = (x * head[0] + z * head[2]) / l; if (c < .1) { const side = Math.sign(head[0] * z - head[2] * x) || 1, R = clamp(L * .13, 2, 15), n = [-head[2] * side, head[0] * side]; P.splice(1, 0, [from[0] + (head[0] * .9 + n[0]) * R, mix(from[1], q[1], .1), from[2] + (head[2] * .9 + n[1]) * R]); } }
  const tan = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], k = i === 0 || i === P.length - 1 ? .9 : .5; return [0, 1, 2].map((j) => (b[j] - a[j]) * k); }), first = Math.hypot(...tan[0]) || 1; tan[0] = head.map((x, j) => mix(tan[0][j], x * first, .8));
  const raw = [], M = N * 4, seg = P.length - 1; for (let i = 0; i <= M; i++) { const u = i / M * seg, k = Math.min(seg - 1, Math.floor(u)), f = u - k, f2 = f * f, f3 = f2 * f; raw.push([0, 1, 2].map((j) => (2 * f3 - 3 * f2 + 1) * P[k][j] + (f3 - 2 * f2 + f) * tan[k][j] + (3 * f2 - 2 * f3) * P[k + 1][j] + (f3 - f2) * tan[k + 1][j])); }
  for (const p of raw) { const r = Math.hypot(p[0], p[2]); if (r < 95) { const f = (70 + 4 * Math.log(1 + Math.exp((r - 70) / 4))) / (r || 1); p[0] *= f; p[2] *= f; } } /* a wide turn can swing toward the body: it stays outside */
  // even steps
  const sum = [0]; for (let i = 1; i <= M; i++) sum.push(sum[i - 1] + Math.hypot(...raw[i].map((x, j) => x - raw[i - 1][j]))); const len = sum[M], out = []; let k = 0; for (let i = 0; i <= N; i++) { const d = len * i / N; while (k < M - 1 && sum[k + 1] < d) k++; const f = clamp((d - sum[k]) / (sum[k + 1] - sum[k] || 1)); out.push(raw[k].map((x, j) => mix(x, raw[k + 1][j], f))); }
  // over what stands in the way: the height rises long before it and falls long after it
  for (const q of rocks) { let best = 1e9, at = 0; out.forEach((p, i) => { const d = Math.hypot(p[0] - q.p[0], p[2] - q.p[2]); if (d < best) { best = d; at = i; } }); const need = q.r * 1.55; if (best > need || at < 2 || at > N - 2) continue; const up = q.p[1] + Math.sqrt(Math.max(0, need * need - best * best)) - out[at][1], wide = Math.max(8, N * q.r * 1.7 / (len || 1)); if (up > 0) out.forEach((p, i) => { const g = Math.exp(-(((i - at) / wide) ** 2)) * Math.min(1, i / 6) * Math.min(1, (N - i) / 6); p[1] += up * g; }); }
  return { p: out, len, straight: L, top: out.reduce((a, p) => (p[1] > a[1] ? p : a)) };
}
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
