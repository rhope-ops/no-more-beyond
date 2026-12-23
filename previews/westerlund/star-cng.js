// The Congress: the tools that build its star hulls. A hull is one closed body with flat faces and hard edges. All of it comes from one quarter of the front, so it is the same left and right, top and bottom, and front and back.
// Units: metres. x = the way the ship flies, y up, z across. A place on a face is [y, z], because each face looks to the front or to the back
import { M, V, SKIN, BACK, CER, DK, COP, BD } from './hull-cng.js';
const { min, max, abs, hypot, sign } = Math, EDGE = [.34, .6, 0, 13], EPS = 1e-7;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), flips = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

// ---- the family. H, W, D: half height, half width, half depth. c: [share of H, share of W] of the inner corner between two points. The drawing of the owner has .24 and .24
// twin: [y, z, c2, c3] a smaller star turned by 45 degrees: the place of its point as shares of H and W, then the inner corners before and after it as [y, z] shares
// solid: share of an axis where the front point leaves the body. Then the hull has six points, and it is a star from the front, from the side and from above
export function star(H, W, D, c = [.24, .24], o = {}) {
  const at = ([y, z]) => [y * H, z * W], Q = [[1, 0], ...(o.twin ? [o.twin[2], [o.twin[0], o.twin[1]], o.twin[3]] : [c]), [0, 1]].map(at), F = []; // Q: the outline of one quarter, from the upper point to the side point
  if (o.solid) { const b = o.solid, B = [b, ...c], S = B.reduce((a, v) => a + 1 / (2 * v - 1), 0) / (1 + B.reduce((a, v) => a + (1 - v) / (2 * v - 1), 0)), I = B.map((v) => v * (1 - (1 - v) * S) / (2 * v - 1)), X = [D, 0, 0], Y = [0, H, 0], Z = [0, 0, W], xy = [b * D, c[0] * H, 0], xz = [b * D, 0, c[1] * W], yz = [0, c[0] * H, c[1] * W], m = [I[0] * D, I[1] * H, I[2] * W]; F.push([X, xy, m, xz], [Y, yz, m, xy], [Z, xz, m, yz]); }
  else for (let i = 1; i < Q.length; i++) F.push([[D, 0, 0], [0, ...Q[i - 1]], [0, ...Q[i]]]);
  const faces = F.map((P) => { const [a, b, d] = P.map(([x, y, z]) => [x, y, z]), u = b.map((v, i) => v - a[i]), v = d.map((t, i) => t - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], gy = -n[1] / n[0], gz = -n[2] / n[0]; return { P: P.map((p) => [p[1], p[2]]), gy, gz, x0: a[0] - gy * a[1] - gz * a[2] }; }); // x = x0 + gy y + gz z on each face
  const inside = (f, y, z) => { let s = 0; for (let i = 0; i < f.P.length; i++) { const a = f.P[i], b = f.P[(i + 1) % f.P.length], t = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (y - a[0]); if (abs(t) < 1e-6 * H * W) continue; if (s && sign(t) !== s) return false; s = sign(t); } return true; };
  const face = (y, z) => faces.find((f) => inside(f, abs(y), abs(z))), X = (y, z) => { const f = face(y, z); return f ? max(0, f.x0 + f.gy * abs(y) + f.gz * abs(z)) : 0; };
  // half: how far the hull goes to the side at height y. tall: how far it goes up at the side z
  const line = (i, j) => (v) => { v = abs(v); let m = 0; for (let n = 1; n < Q.length; n++) { const a = Q[n - 1], b = Q[n], lo = min(a[i], b[i]), hi = max(a[i], b[i]); if (v < lo || v > hi || hi - lo < EPS) continue; m = max(m, a[j] + (b[j] - a[j]) * (v - a[i]) / (b[i] - a[i])); } return m; };
  const ridge = (p) => (o.solid ? [[D, 0], [o.solid * D, p ? c[1] * W : c[0] * H], [0, p ? W : H]] : [[D, 0], [0, p ? W : H]]); // the edge from the middle of the front to the upper point (0) or to the side point (1): [x, distance]
  return { H, W, D, Q, faces, face, X, half: line(0, 1), tall: line(1, 0), ridge, y0: -H, y1: H };
}
// a place in the upper arm at height y, u: 0 middle, 1 edge. And a place in the side arm at the distance z
export const up = (C, u, y) => [y, u * C.half(y)], side = (C, u, z) => [u * C.tall(z), z];

// ---- slits. A slit is a needle from a to b, w: its half width, taper: the part of its length that goes to a point
const needle = (q, n = 5) => { const t = q.taper ?? .2, T = [0, t, 1 - t, 1], L = hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), u = [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L], v = [-u[1], u[0]]; for (let i = 1; i < n; i++) T.push(i / n); for (const i of [0, 1]) if (q.a[i] * q.b[i] < -EPS) T.push(q.a[i] / (q.a[i] - q.b[i])); T.sort((a, b) => a - b);
  const ts = T.filter((x, i) => !i || x - T[i - 1] > 1e-4), wide = (x) => q.w * min(1, x / t, (1 - x) / t); return { ts, L, u, v, wide, p: (x, s) => mix(q.a, q.b, x).map((c, i) => c + v[i] * s * wide(x)), poly: [q.a, ...[t, 1 - t].map((x) => mix(q.a, q.b, x).map((c, i) => c + v[i] * q.w)), q.b, ...[1 - t, t].map((x) => mix(q.a, q.b, x).map((c, i) => c - v[i] * q.w))] }; };
// the same slit in all four quarters. A slit on an axis comes two times or one time
const spread = (q) => { const seen = new Map(); for (const [e, f] of flips) { let a = [q.a[0] * e, q.a[1] * f], b = [q.b[0] * e, q.b[1] * f]; const n = [a, b].map((p) => p.map((v) => Math.round(v * 100) + 0).join()).sort().join('/'); if (!seen.has(n)) seen.set(n, { ...q, a, b }); } return [...seen.values()]; };
const cutBy = (P, a, b, keep) => { const s = (p) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * keep, out = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = s(p), v = s(q); if (u >= 0) out.push(p); if (u * v < 0) out.push(mix(p, q, u / (u - v))); } return out; };
const area = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// what stays of a flat piece when a needle is cut out of it
const without = (P, N) => { const lo = [0, 1].map((i) => min(...N.map((p) => p[i]))), hi = [0, 1].map((i) => max(...N.map((p) => p[i]))); if ([0, 1].some((i) => max(...P.map((p) => p[i])) <= lo[i] || min(...P.map((p) => p[i])) >= hi[i])) return [P]; const k = sign(area(N)), out = [], small = abs(area(N)) * 1e-6; let rest = P; for (let i = 0; i < N.length && rest.length > 2; i++) { const a = N[i], b = N[(i + 1) % N.length], piece = cutBy(rest, a, b, -k); if (piece.length > 2 && abs(area(piece)) > small) out.push(piece); rest = cutBy(rest, a, b, k); } return rest.length > 2 && abs(area(rest)) > small ? out : [P]; };

// one strip of flat pieces between two lines of points. n: the side that it looks to
const strip = (k, A, B, n, col, mat) => { const c = k.c(col); for (let i = 1; i < A.length; i++) for (const [p, q, r] of [[A[i - 1], A[i], B[i]], [A[i - 1], B[i], B[i - 1]]]) { const g = q.clone().sub(p).cross(r.clone().sub(p)); if (g.lengthSq() < 1e-12) continue; g.dot(typeof n === 'function' ? n(p) : n) > 0 ? k.tri(p, q, r, c, mat) : k.tri(p, r, q, c, mat); } };

// o.front, o.back: slits { a, b, w, deep, taper, kind, name, ... } for one quarter. kind: drive (light and exhaust), jet (small, for turns), gun (two leaves and a blade), cell (missile), bay (o.load draws what is in it), ray (X-ray tube), pane (a dark window, no leaf)
// r: thickness of the lines of light on the edges. o.seams: [[a, b]] fine lines on the front and on the back. o.bands: number of cuts from top to bottom, so that a broken hull breaks in small pieces
export function hull(k, C, r, o = {}) {
  const lines = [], all = [[1, o.front || []], [-1, o.back || []]].map(([s, L]) => [s, L.flatMap(spread).map((q) => ({ ...q, n: needle(q, q.n) }))]);
  for (const [s, L] of all) {
    const mat = s > 0 ? SKIN : BACK, col = k.c('hull'), bands = o.bands || 8;
    for (const f of C.faces) for (const [e, g] of flips) { let pieces = [f.P.map(([y, z]) => [y * e, z * g])]; for (let i = 1; i < bands; i++) { const y = -C.H + 2 * C.H * i / bands; if (abs(y) < EPS) continue; pieces = pieces.flatMap((P) => [cutBy(P, [y, 0], [y, 1], 1), cutBy(P, [y, 0], [y, 1], -1)].filter((q) => q.length > 2 && abs(area(q)) > EPS)); } for (const q of L) pieces = pieces.flatMap((P) => without(P, q.n.poly));
      const n = V(k, 1, -f.gy * e, -f.gz * g).normalize(); n.x *= s; for (const P of pieces) { const v = P.map(([y, z]) => V(k, s * max(0, f.x0 + f.gy * abs(y) + f.gz * abs(z)), y, z)), t = area(P) * s > 0; for (let i = 2; i < v.length; i++) t ? k.tri(v[0], v[i - 1], v[i], col, mat, n, n, n) : k.tri(v[0], v[i], v[i - 1], col, mat, n, n, n); } }
    for (const q of L) slit(k, C, q, s, r);
    // the ridges, without the parts where a slit is open
    if (r) for (const p of [0, 1]) for (const e of [1, -1]) { const R = C.ridge(p), end = R.at(-1)[1], cut = L.filter((q) => abs(q.a[1 - p]) < EPS && abs(q.b[1 - p]) < EPS).map((q) => [q.a[p] * e, q.b[p] * e].sort((a, b) => a - b)).filter((q) => q[1] > 0).sort((a, b) => a[0] - b[0]); let from = 0; const to = (a, b) => { const T = [a, ...R.map((v) => v[1]).filter((v) => v > a && v < b), b].map((v) => { const y = p ? 0 : v * e, z = p ? v * e : 0; return [s * C.X(y, z), y, z]; }); for (let i = 1; i < T.length; i++) lines.push([T[i - 1], T[i], r * .7]); }; for (const [a, b] of [...cut, [end, end]]) { if (a - from > end * .004) to(from, a); from = max(from, b); } }
    for (const m of o.seams || []) for (const q of spread({ a: m[0], b: m[1] })) { const f = C.face(...mix(q.a, q.b, .5)); if (!f) continue; const h = r * .22, d = q.b.map((v, i) => v - q.a[i]), l = hypot(...d), w = r * .3, P = (p, e) => V(k, s * (C.X(...p) + h), p[0] - d[1] / l * w * e, p[1] + d[0] / l * w * e); strip(k, [P(q.a, 1), P(q.b, 1)], [P(q.a, -1), P(q.b, -1)], V(k, s, 0, 0), 'cer', CER); }
  }
  if (r) { for (const [e, g] of flips) for (let i = 1; i < C.Q.length; i++) lines.push([[0, C.Q[i - 1][0] * e, C.Q[i - 1][1] * g], [0, C.Q[i][0] * e, C.Q[i][1] * g], r]); for (const [a, b, w] of lines) k.strut(a, b, w, 'edge', EDGE, 4); }
}
function slit(k, C, q, s, r) {
  const { ts, v, p, wide } = q.n, F = V(k, s, 0, 0), mid = mix(q.a, q.b, .5), f = C.face(...mid), Z = C.X(...mid), deep = min(q.deep, Z * .82), t = q.t ?? q.w * .3, skin = { gun: 1, cell: 1, bay: 1, ray: 1 }[q.kind];
  // a line along the slit. e: -1 to 1 across, h: metres under the skin. The bottom of the slit gets less deep to both ends
  const P = (e, h) => ts.map((x) => { const c = p(x, e); return V(k, s * max(0, C.X(...c) - h), ...c); }), bed = (e, d = 1) => ts.map((x) => { const c = p(x, e), m = C.X(...p(x, 0)); return V(k, s * max(m * .16, m - max(t * 1.7, deep * d * min(1, wide(x) / q.w * 1.6))), ...c); }), axis = mix(q.a, q.b, .5), to = (c) => { const d = V(k, 0, axis[0] - c.y, axis[1] - c.z), l = V(k, 0, ...q.n.u); return d.addScaledVector(l, -d.dot(l)).addScaledVector(F, .02); };
  if (q.kind === 'pane') { strip(k, P(1, 0), P(1, t), to, 'dark', DK); strip(k, P(-1, 0), P(-1, t), to, 'dark', DK); strip(k, P(1, t), P(-1, t), F, 'lens', [.12, .3, 0, 0]); return; }
  if (!skin) { for (const e of [1, -1]) { strip(k, P(e, 0), bed(e * .8, .6), to, 'dark', DK); strip(k, bed(e * .8, .6), bed(e * .5), to, 'cop', COP); } strip(k, bed(.5), bed(-.5), F, q.kind === 'drive' ? 'engine' : 'ember', M.glow);
    if (q.kind === 'drive' && s < 0) (k.info.slits ??= []).push({ p: Array.from({ length: 21 }, (_, i) => { const x = i / 20, c = p(x, 0), m = C.X(...c); return V(k, -max(m * .3, m - deep * .8), ...c).applyMatrix4(k.m); }), d: V(k, -1, 0, 0).transformDirection(k.m).multiplyScalar((q.jet || q.w * 40) * k.m.getMaxScaleOnAxis()) }); return; }
  // the walls start under the skin, so the leaves have room to slide in
  const g = q.w * (q.kind === 'gun' ? 1.12 : 2.2), far = (e) => ts.map((x) => { const c = p(x, e), u = c.map((a, i) => a + v[i] * e * wide(x) * (q.kind === 'gun' ? 1.15 : 2.3)); return V(k, s * max(0, min(C.X(...u), C.X(...c)) - t * 1.7), ...u); });
  for (const e of [1, -1]) { strip(k, P(e, t * 1.6), bed(e * .8), to, 'cer2', CER); if (q.kind === 'gun' || e < 0) strip(k, P(e, t * 1.6), far(e), F, 'dark', DK); else strip(k, P(e, 0), P(e, t * 1.6), to, 'dark', DK); } strip(k, bed(.8), bed(-.8), F, 'dark', DK);
  const leaf = (from, e, m) => { const c = mix(q.a, q.b, .5).map((a, i) => a + v[i] * e * q.w * .5), h = C.face(...c) || f, dy = v[0] * e, dz = v[1] * e, slope = h.gy * sign(c[0] || 1) * dy + h.gz * sign(c[1] || 1) * dz; return k.lid({ slide: [s * (min(0, slope * m) - t * 1.1), dy * m, dz * m] }, () => { strip(k, P(from, 0), P(e, 0), F, 'hull', SKIN); strip(k, P(from, t), P(e, t), F.clone().negate(), 'cer', CER); if (!from) strip(k, P(0, 0), P(0, t), V(k, 0, -dy, -dz), 'cer', CER); }); };
  const x0 = s * C.X(...mid), dir = [s, 0, 0];
  if (q.kind === 'gun') { const pair = [1, -1].map((e) => leaf(0, e, g)); (k.info.pairs ??= []).push(pair); const I = ts.map((x, i) => [x, i]).filter(([x]) => wide(x) > q.w * .6), base = I.map(([, i]) => i), B = bed(0), tip = base.map((i) => { const b = B[i]; return V(k, b.x + s * deep * .55, b.y, b.z); }); for (const e of [1, -1]) strip(k, base.map((i) => bed(e * .3)[i]), tip, V(k, s * .02, v[0] * e, v[1] * e), 'cer', CER);
    const c = tip.map((a) => a.toArray()); for (let i = 1; i < c.length; i++) k.strut(c[i - 1], c[i], max(q.w * .07, r * .3), 'fold', M.glow, 4); const m = c[c.length >> 1]; k.mod('gun', q.name || 'Blade gun', m[0], m[1], m[2], min(deep * .5, q.w * 3)).mouth('beam', m[0] + s * (q.w * .1 + .1), m[1], m[2], q.w * .3, { in: 0, d: dir, lid: pair[0] }); return; }
  const l = q.n.L, y = mid[0], z = mid[1], w = q.w, X = bed(0)[ts.length >> 1].x, a = [y - q.n.u[0] * l * .27, z - q.n.u[1] * l * .27], b = [y + q.n.u[0] * l * .27, z + q.n.u[1] * l * .27];
  if (q.kind === 'cell') { k.strut([X, y, z], [X + s * deep * .5, y, z], w * .5, 'body', BD, 5); k.strut([X + s * deep * .5, y, z], [X + s * deep * .58, y, z], w * .28, 'cop', COP, 5); }
  else if (q.kind === 'ray') { k.strut([X, y, z], [X + s * deep * .3, y, z], w * .5, 'cop', COP, 5); k.strut([X + s * deep * .3, ...a], [X + s * deep * .3, ...b], w * .45, 'cer', CER, 5); k.strut([X + s * (deep * .3 + w * .4), ...a], [X + s * (deep * .3 + w * .4), ...b], w * .13, 'fold', M.glow, 4); }
  else if (q.load) k.at(X + s * deep * .4, y, z, (g) => q.load(g, q));
  const lid = leaf(1, -1, g); k.mouth({ cell: 'cell', ray: 'laser', bay: 'bay' }[q.kind], q.kind === 'ray' ? X + s * (deep * .3 + w * .6) : x0, y, z, w * .6, { in: q.kind === 'ray' ? 0 : deep * .4, d: dir, lid });
}
// a small closed star with no slits, for what stands in a bay
export const mini = (k, H, W, D, c = [.2, .24], col = 'hull3') => { const C = star(H, W, D, c); for (const s of [1, -1]) for (const f of C.faces) for (const [e, g] of flips) { const v = f.P.map(([y, z]) => V(k, s * max(0, f.x0 + f.gy * y + f.gz * z), y * e, z * g)); strip(k, [v[0], v[1]], [v[0], v[2]], V(k, s, 0, 0), col, BD); } };
