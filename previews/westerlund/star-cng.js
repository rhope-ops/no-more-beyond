// The Congress: the tools that build its hulls, stars and diamonds. A hull is one closed body with flat faces and hard edges. All of it comes from one quarter of the front, so it is the same left and right, top and bottom, and front and back.
// Units: metres. x = the way the ship flies, y up, z across. A place on a face is [y, z], because each face looks to the front or to the back
import { M, V, SKIN, BACK, CER, DK, COP, BD, EDGE } from './hull-cng.js';
// LIT: bronze in the weak light behind an open slit
const { min, max, abs, hypot, sign } = Math, LIT = [.6, .5, .12, 0], EPS = 1e-7;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), flips = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

// ---- the family. H, W, D: half height, half width, half depth. c: [share of H, share of W] of the inner corner between two points. The drawing of the owner has .24 and .24
// twin: [y, z, c2, c3] a smaller star turned by 45 degrees: the place of its point as shares of H and W, then the inner corners before and after it as [y, z] shares
// solid: share of an axis where the front point leaves the body. Then the hull has six points, and it is a star from the front, from the side and from above
export function star(H, W, D, c = [.24, .24], o = {}) {
  const at = ([y, z]) => [y * H, z * W], Q = [[1, 0], ...(o.twin ? [o.twin[2], [o.twin[0], o.twin[1]], o.twin[3]] : [c]), [0, 1]].map(at), F = []; // Q: the outline of one quarter, from the upper point to the side point
  if (o.solid) { const b = o.solid, B = [b, ...c], S = B.reduce((a, v) => a + 1 / (2 * v - 1), 0) / (1 + B.reduce((a, v) => a + (1 - v) / (2 * v - 1), 0)), I = B.map((v) => v * (1 - (1 - v) * S) / (2 * v - 1)), X = [D, 0, 0], Y = [0, H, 0], Z = [0, 0, W], xy = [b * D, c[0] * H, 0], xz = [b * D, 0, c[1] * W], yz = [0, c[0] * H, c[1] * W], m = [I[0] * D, I[1] * H, I[2] * W]; F.push([X, xy, m, xz], [Y, yz, m, xy], [Z, xz, m, yz]); }
  else for (let i = 1; i < Q.length; i++) F.push([[D, 0, 0], [0, ...Q[i - 1]], [0, ...Q[i]]]);
  const ridges = [[[0, 0], ...(o.solid ? [[c[0] * H, 0]] : []), [H, 0]], [[0, 0], ...(o.solid ? [[0, c[1] * W]] : []), [0, W]], ...(o.twin ? [[[0, 0], Q[2]]] : [])];
  return form(H, W, D, Q, F, ridges);
}
// a closed diamond, the same top and bottom. Without o: eight flat faces. o.at: a shoulder at this share of H, o.wide: its share of W and D, o.mid: the share of W and D in the middle. mid = wide: a straight middle, mid < wide: two diamonds one above the other, mid > wide: a broad leaf
export function diamond(H, W, D, o) {
  if (!o) return form(H, W, D, [[H, 0], [0, W]], [[[D, 0, 0], [0, H, 0], [0, 0, W]]], [[[0, 0], [H, 0]], [[0, 0], [0, W]]]);
  const y = o.at * H, { wide: a, mid: b } = o; return { ...form(H, W, D, [[H, 0], [y, a * W], [0, b * W]], [[[a * D, y, 0], [0, H, 0], [0, y, a * W]], [[b * D, 0, 0], [a * D, y, 0], [0, y, a * W], [0, 0, b * W]]], [[[0, 0], [y, 0], [H, 0]], ...(b > a ? [[[0, 0], [0, b * W]]] : [])]), belt: y };
}
// two kunai with a shared handle: two symmetric faceted diamond blades joined by a crisp narrow grip at the middle
export function kunai(H, W, D, o = {}) {
  const s = (o.at ?? .44) * H, g = (o.grip ?? .14) * H, r = o.mid ?? .26, m = r * W, d = r * D;
  const Q = [[H, 0], [s, W], [g, m], [0, m]];
  const F = [
    [[D, s, 0], [0, H, 0], [0, s, W]],
    [[d, g, 0], [D, s, 0], [0, s, W], [0, g, m]],
    [[d, 0, 0], [d, g, 0], [0, g, m], [0, 0, m]],
  ];
  return { ...form(H, W, D, Q, F, [[[0, 0], [g, 0], [s, 0], [H, 0]]]), belt: s };
}
// a massive sword pointed tip down: seamless faceted crystal, exact left/right and front/back symmetry, pommel at +H, crossguard at +guard*H, long tapering blade down to -H
export function sword(H, W, D, o = {}) {
  const yg = (o.guard ?? .40) * H, yh = (o.hilt ?? .54) * H, yp = (o.pommel ?? .84) * H;
  const wr = (o.blade ?? .34) * W, wg = (o.grip ?? .13) * W, wp = (o.pw ?? .24) * W;
  const P = [
    [H, 0, 0],
    [yp, wp, D * .42],
    [yh, wg, D * .46],
    [yg + H * .09, W * .88, D * .82],
    [yg, W, D],
    [yg - H * .10, wr, D * .86],
    [yg - H * .42, wr * .86, D * .72],
    [-H * .56, wr * .54, D * .44],
    [-H, 0, 0],
  ];
  const F = [];
  for (let i = 1; i < P.length; i++) {
    const [ya, za, da] = P[i - 1], [yb, zb, db] = P[i];
    if (za < EPS && zb > EPS) F.push([[db, yb, 0], [0, ya, 0], [0, yb, zb]]);
    else if (zb < EPS && za > EPS) F.push([[da, ya, 0], [0, ya, za], [0, yb, 0]]);
    else F.push([[db, yb, 0], [da, ya, 0], [0, ya, za]], [[db, yb, 0], [0, ya, za], [0, yb, zb]]);
  }
  const Q = P.map(([y, z]) => [y, z]);
  const ridges = [
    P.map(([y]) => [y, 0]),
    [[yg, 0], [yg, W]],
    [[yp, 0], [yp, wp]],
  ];
  return asymForm(H, W, D, Q, F, ridges, yg);
}
// between a diamond and a star, cut like a gem. L: the outline of one quarter from the upper point to the side point, as [share of H, share of W]; each outer corner is one more point of the star
// The faces run from one front point to the outline. t, b: at this share of the way out the hull still has this share of its depth, and there each face changes its angle
export function gem(H, W, D, L, t = .5, b = .66) {
  const Q = L.map(([y, z]) => [y * H, z * W]), F = [], I = Q.map((p) => p.map((v) => v * t));
  for (let i = 1; i < Q.length; i++) F.push([[D, 0, 0], [b * D, ...I[i - 1]], [b * D, ...I[i]]], [[b * D, ...I[i - 1]], [0, ...Q[i - 1]], [0, ...Q[i]], [b * D, ...I[i]]]);
  const tips = Q.filter((p, i) => { const q = Q[i - 1], r = Q[i + 1]; return !q || (r ? (p[1] - q[1]) * (r[0] - p[0]) - (p[0] - q[0]) * (r[1] - p[1]) < 0 : p[1] >= q[1]); });
  return { ...form(H, W, D, Q, F, tips.map((p) => [[0, 0], p.map((v) => v * t), p])), tips, belt: H * .5 };
}
export const on = (C, u, y) => [y, u * C.half(y)]; // a place at height y, u: 0 middle, 1 edge
// H, W, D: half sizes. Q: outline of one quarter, F: its flat faces, ridges: the sharp edges from the middle of the front to each point, as places [y, z]
function form(H, W, D, Q, F, ridges) {
  const faces = F.map((P) => { const [a, b, d] = P.map(([x, y, z]) => [x, y, z]), u = b.map((v, i) => v - a[i]), v = d.map((t, i) => t - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], gy = -n[1] / n[0], gz = -n[2] / n[0]; return { P: P.map((p) => [p[1], p[2]]), gy, gz, x0: a[0] - gy * a[1] - gz * a[2] }; }); // x = x0 + gy y + gz z on each face
  const inside = (f, y, z) => { let s = 0; for (let i = 0; i < f.P.length; i++) { const a = f.P[i], b = f.P[(i + 1) % f.P.length], t = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (y - a[0]); if (abs(t) < 1e-6 * H * W) continue; if (s && sign(t) !== s) return false; s = sign(t); } return true; };
  const face = (y, z) => faces.find((f) => inside(f, abs(y), abs(z))), X = (y, z) => { const f = face(y, z); return f ? max(0, f.x0 + f.gy * abs(y) + f.gz * abs(z)) : 0; };
  // half: how far the hull goes to the side at height y. tall: how far it goes up at the side z
  const line = (i, j) => (v) => { v = abs(v); let m = 0; for (let n = 1; n < Q.length; n++) { const a = Q[n - 1], b = Q[n], lo = min(a[i], b[i]), hi = max(a[i], b[i]); if (v < lo || v > hi || hi - lo < EPS) continue; m = max(m, a[j] + (b[j] - a[j]) * (v - a[i]) / (b[i] - a[i])); } return m; };
  return { H, W, D, Q, faces, face, X, half: line(0, 1), tall: line(1, 0), ridges, y0: -H, y1: H };
}
// asymmetric in y (still symmetric in z and x): Q runs from +H down to -H with z >= 0
function asymForm(H, W, D, Q, F, ridges, belt) {
  const faces = F.map((P) => { const [a, b, d] = P.map(([x, y, z]) => [x, y, z]), u = b.map((v, i) => v - a[i]), v = d.map((t, i) => t - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], gy = -n[1] / n[0], gz = -n[2] / n[0]; return { P: P.map((p) => [p[1], p[2]]), gy, gz, x0: a[0] - gy * a[1] - gz * a[2] }; });
  const inside = (f, y, z) => { let s = 0; for (let i = 0; i < f.P.length; i++) { const a = f.P[i], b = f.P[(i + 1) % f.P.length], t = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (y - a[0]); if (abs(t) < 1e-6 * H * W) continue; if (s && sign(t) !== s) return false; s = sign(t); } return true; };
  const face = (y, z) => faces.find((f) => inside(f, y, abs(z))), X = (y, z) => { const f = face(y, z); return f ? max(0, f.x0 + f.gy * y + f.gz * abs(z)) : 0; };
  const half = (y) => { let m = 0; for (let n = 1; n < Q.length; n++) { const a = Q[n - 1], b = Q[n], lo = min(a[0], b[0]), hi = max(a[0], b[0]); if (y < lo - EPS || y > hi + EPS || hi - lo < EPS) continue; m = max(m, a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0])); } return m; };
  return { H, W, D, Q, faces, face, X, half, tall: () => H, ridges, y0: -H, y1: H, belt, asym: true };
}
// the outline for a place in a station, from the upper point to the lower one: [half width, height]. The gap between two points of a double star is closed, so each height has one width. m: some metres more for the lines on the edges
export const outline = (C) => { const P = C.Q.map(([y, z]) => [z, y]), top = [], m = C.H * .006; P.forEach((p, i) => { const n = P[i + 1]; if (n && n[1] > p[1]) { const a = P[i - 1], t = (a[1] - n[1]) / (a[1] - p[1]); top.push([a[0] + (p[0] - a[0]) * t, n[1] + m + 1], [n[0], n[1] + m]); } else top.push(p); }); top.splice(-1, 1, [top.at(-1)[0], m]); return [...top, ...[...top].reverse().map(([z, y]) => [z, -y])]; };
// a place in the upper arm at height y, u: 0 middle, 1 edge. And a place in the side arm at the distance z. Two places with the same u are on a line to the point of the arm
export const up = (C, u, y) => { const q = C.Q[1]; return [y, u * q[1] * (C.H - y) / (C.H - q[0])]; }, side = (C, u, z) => { const q = C.Q.at(-2); return [u * q[0] * (C.W - z) / (C.W - q[1]), z]; };

// ---- slits. A slit is a needle from a to b, w: its half width, taper: the part of its length that goes to a point
const needle = (q, n = 5, C) => { const fl = C.asym ? [[1, 1], [1, -1]] : flips, t = q.taper ?? .2, T = [0, t, 1 - t, 1], L = hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), u = [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L], v = [-u[1], u[0]]; for (let i = 1; i < n; i++) T.push(i / n); for (const i of [0, 1]) if (q.a[i] * q.b[i] < -EPS) T.push(q.a[i] / (q.a[i] - q.b[i])); for (const f of C.faces) f.P.forEach((a, i) => { const b = f.P[(i + 1) % f.P.length]; for (const [e, g] of fl) { const A = [a[0] * e, a[1] * g], B = [b[0] * e, b[1] * g], d = [B[0] - A[0], B[1] - A[1]]; for (const s of [-1, 0, 1]) { const o = q.a.map((c, i) => c + v[i] * s * q.w), det = L * (u[0] * d[1] - u[1] * d[0]); if (abs(det) < 1e-9) continue; const x = ((A[0] - o[0]) * d[1] - (A[1] - o[1]) * d[0]) / det, y = ((A[0] - o[0]) * u[1] - (A[1] - o[1]) * u[0]) * L / det; if (x > t && x < 1 - t && y > 0 && y < 1) T.push(x); } } }); T.sort((a, b) => a - b); // also where it goes over an edge between two faces
  const ts = T.filter((x, i) => !i || x - T[i - 1] > 1e-4), wide = (x) => q.w * min(1, x / t, (1 - x) / t); return { ts, L, u, v, wide, p: (x, s) => mix(q.a, q.b, x).map((c, i) => c + v[i] * s * wide(x)), poly: [q.a, ...[t, 1 - t].map((x) => mix(q.a, q.b, x).map((c, i) => c + v[i] * q.w)), q.b, ...[1 - t, t].map((x) => mix(q.a, q.b, x).map((c, i) => c - v[i] * q.w))] }; };
// the same slit in all four quarters (or left/right only on an asymmetric-in-y hull such as sword). A slit on an axis comes two times or one time
const spread = (q, C) => { const fl = C?.asym ? [[1, 1], [1, -1]] : flips, seen = new Map(); for (const [e, f] of fl) { const L = q.row || [[q.a, q.b]], R = L.map((l) => l.map((p) => [p[0] * e, p[1] * f])), n = R.map((l) => l.map((p) => p.map((v) => Math.round(v * 100) + 0).join()).sort().join('/')).sort().join(); if (!seen.has(n)) seen.set(n, R.map(([a, b], i) => ({ ...q, a, b, first: i ? 0 : R.length }))); } return [...seen.values()].flat(); };
const cutBy = (P, a, b, keep) => { const s = (p) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * keep, out = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = s(p), v = s(q); if (u >= 0) out.push(p); if (u * v < 0) out.push(mix(p, q, u / (u - v))); } return out; };
const area = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// what stays of a flat piece when a needle is cut out of it
const without = (P, N) => { const lo = [0, 1].map((i) => min(...N.map((p) => p[i]))), hi = [0, 1].map((i) => max(...N.map((p) => p[i]))); if ([0, 1].some((i) => max(...P.map((p) => p[i])) <= lo[i] || min(...P.map((p) => p[i])) >= hi[i])) return [P]; const k = sign(area(N)), out = [], small = abs(area(N)) * 1e-6; let rest = P; for (let i = 0; i < N.length && rest.length > 2; i++) { const a = N[i], b = N[(i + 1) % N.length], piece = cutBy(rest, a, b, -k); if (piece.length > 2 && abs(area(piece)) > small) out.push(piece); rest = cutBy(rest, a, b, k); } return rest.length > 2 && abs(area(rest)) > small ? out : [P]; };

// one strip of flat pieces between two lines of points. n: the side that it looks to
const strip = (k, A, B, n, col, mat) => { const c = k.c(col); for (let i = 1; i < A.length; i++) for (const [p, q, r] of [[A[i - 1], A[i], B[i]], [A[i - 1], B[i], B[i - 1]]]) { const g = q.clone().sub(p).cross(r.clone().sub(p)); if (g.lengthSq() < 1e-12) continue; g.dot(typeof n === 'function' ? n(p) : n) > 0 ? k.tri(p, q, r, c, mat) : k.tri(p, r, q, c, mat); } };

// o.front, o.back: slits { a, b, w, deep, taper, kind, name, ... } for one quarter. row: [[a, b], ...] many slits of one module. kind: drive (light and exhaust), jet (small, for turns), gun (two leaves and a blade), pd (point-defense emitter slit), cell (missile), bay (load draws what is in it, hold: it is a fighter, bare: it has no leaf), ray (X-ray tube), pane (a dark window, no leaf)
// r: thickness of the lines of light on the edges. The joints of the cast are in the skin (fleet-cng.js), not here. o.bands: number of cuts from top to bottom, so that a broken hull breaks in small pieces
export function hull(k, C, r, o = {}) {
  const fl = C.asym ? [[1, 1], [1, -1]] : flips;
  const lines = [], all = [[1, o.front || []], [-1, o.back || []]].map(([s, L]) => [s, L.flatMap((q) => spread(q, C)).map((q) => ({ ...q, n: needle(q, q.n, C) }))]);
  for (const [s, L] of all) {
    const mat = s > 0 ? SKIN : BACK, col = k.c('hull'), bands = o.bands || 1;
    for (const f of C.faces) for (const [e, g] of fl) { let pieces = [f.P.map(([y, z]) => [y * e, z * g])]; for (let i = 1; i < bands; i++) { const y = -C.H + 2 * C.H * i / bands; if (abs(y) < EPS) continue; pieces = pieces.flatMap((P) => [cutBy(P, [y, 0], [y, 1], 1), cutBy(P, [y, 0], [y, 1], -1)].filter((q) => q.length > 2 && abs(area(q)) > EPS)); } for (const q of L) pieces = pieces.flatMap((P) => without(P, q.n.poly));
      const n = V(k, 1, -f.gy * e, -f.gz * g).normalize(); n.x *= s; for (const P of pieces) { const v = P.map(([y, z]) => V(k, s * max(0, f.x0 + f.gy * (C.asym ? y : abs(y)) + f.gz * abs(z)), y, z)), t = area(P) * s > 0; for (let i = 2; i < v.length; i++) t ? k.tri(v[0], v[i - 1], v[i], col, mat, n, n, n) : k.tri(v[0], v[i], v[i - 1], col, mat, n, n, n); } }
    for (const q of L) slit(k, C, q, s, r);
    // the ridges, without the parts where a slit is open
    if (r) for (const R of C.ridges) {
      if (C.asym) {
        const seen = new Set();
        for (const [e, g] of fl) {
          const pts = R.map(([y, z]) => [y * e, z * g]), id = pts.map((p) => p.map((v) => Math.round(v)).join()).join('/');
          if (seen.has(id)) continue; seen.add(id);
          for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1], b = pts[i], dy = b[0] - a[0], dz = b[1] - a[1], segL = hypot(dy, dz);
            if (segL < EPS) continue;
            const uy = dy / segL, uz = dz / segL;
            const onSeg = (c) => abs((c[0] - a[0]) * uz - (c[1] - a[1]) * uy) < max(2, segL * .005);
            const proj = (c) => (c[0] - a[0]) * uy + (c[1] - a[1]) * uz;
            const cut = L.filter((q) => onSeg(q.a) && onSeg(q.b)).map((q) => [proj(q.a), proj(q.b)].sort((x, y) => x - y)).filter((q) => q[1] > 0 && q[0] < segL).map(([x, y]) => [max(0, x), min(segL, y)]).sort((x, y) => x[0] - y[0]);
            let from = 0;
            for (const [t0, t1] of [...cut, [segL, segL]]) {
              if (t0 - from > segL * .004) {
                const p0 = [a[0] + uy * from, a[1] + uz * from], p1 = [a[0] + uy * t0, a[1] + uz * t0];
                lines.push([[s * C.X(p0[0], p0[1]), p0[0], p0[1]], [s * C.X(p1[0], p1[1]), p1[0], p1[1]], r * .7]);
              }
              from = max(from, t1);
            }
          }
        }
        continue;
      }
      const end = R.at(-1), l = hypot(...end), d = end.map((v) => v / l), seen = new Set(); for (const [e, g] of fl) { const u = [d[0] * e, d[1] * g], id = u.map((v) => v.toFixed(4).replace('-0.0000', '0.0000')).join(); if (seen.has(id)) continue; seen.add(id); const on = (c) => abs(c[0] * u[1] - c[1] * u[0]) < 1e-4 * l, far = (c) => c[0] * u[0] + c[1] * u[1], cut = L.filter((q) => on(q.a) && on(q.b)).map((q) => [far(q.a), far(q.b)].sort((a, b) => a - b)).filter((q) => q[1] > 0).sort((a, b) => a[0] - b[0]); let from = 0;
      const to = (a, b) => { const T = [a, ...R.map((v) => hypot(...v)).filter((v) => v > a && v < b), b].map((v) => [s * C.X(u[0] * v, u[1] * v), u[0] * v, u[1] * v]); for (let i = 1; i < T.length; i++) lines.push([T[i - 1], T[i], r * .7]); }; for (const [a, b] of [...cut, [l, l]]) { if (a - from > l * .004) to(from, a); from = max(from, b); } } }
  }
  if (r) { for (const [e, g] of fl) for (let i = 1; i < C.Q.length; i++) lines.push([[0, C.Q[i - 1][0] * e, C.Q[i - 1][1] * g], [0, C.Q[i][0] * e, C.Q[i][1] * g], r]); for (const [a, b, w] of lines) k.strut(a, b, w, 'edge', EDGE, 4); }
}
function slit(k, C, q, s, r) {
  const fl = C.asym ? [[1, 1], [1, -1]] : flips;
  const { ts, v, p, wide } = q.n, F = V(k, s, 0, 0), mid = mix(q.a, q.b, .5), Z = C.X(...mid), deep = min(q.deep, Z * .82), t = q.t ?? q.w * .3, skin = { gun: 1, pd: 1, cell: 1, bay: 1, ray: 1 }[q.kind];
  // a line along the slit. e: -1 to 1 across, h: metres under the skin. The bottom of the slit gets less deep to both ends
  const P = (e, h) => ts.map((x) => { const c = p(x, e); return V(k, s * max(0, C.X(...c) - h), ...c); }), bed = (e, d = 1) => ts.map((x) => { const c = p(x, e), m = C.X(...p(x, 0)); return V(k, s * max(m * .16, m - max(t * 1.7, deep * d * min(1, wide(x) / q.w * 1.6))), ...c); }), axis = mix(q.a, q.b, .5), to = (c) => { const d = V(k, 0, axis[0] - c.y, axis[1] - c.z), l = V(k, 0, ...q.n.u); return d.addScaledVector(l, -d.dot(l)).addScaledVector(F, .02); };
  // plates that stand across the slit, step metres apart, at most `most`. half: share of the width, a and b: from which to which share of the depth. They show how large the slit is
  const vanes = (step, most, half, a, b, col, hole = 0, mat = CER) => { const n = min(most, max(2, Math.round(q.n.L * .8 / step))), c = k.c(col), l = V(k, 0, ...q.n.u); for (let i = 0; i < n; i++) { const x = .1 + .8 * (i + .5) / n, w = wide(x) / q.w * half; if (w < half * .35) continue; const m = C.X(...p(x, 0)), dp = max(t * 1.7, deep * min(1, wide(x) / q.w * 1.6)), at = (e, d) => { const o = p(x, e * w / max(1e-6, wide(x) / q.w)); return V(k, s * max(m * .18, min(m, C.X(...o)) - max(dp * d, t * 1.8)), ...o); }; for (const [u, z] of hole ? [[1, hole], [-hole, -1]] : [[1, -1]]) { const P = [at(u, a), at(z, a), at(z * .72, b), at(u * .72, b)]; for (const [g, h, j] of [[0, 1, 2], [0, 2, 3]]) { k.tri(P[g], P[h], P[j], c, mat, l, l, l); const o = l.clone().negate(); k.tri(P[g], P[j], P[h], c, mat, o, o, o); } } } };
  if (q.kind === 'pane') { strip(k, P(1, 0), P(1, t), to, 'dark', DK); strip(k, P(-1, 0), P(-1, t), to, 'dark', DK); strip(k, P(1, t), P(-1, t), F, 'lens', [.12, .3, 0, 0]); return; }
  if (!skin) { for (const e of [1, -1]) { strip(k, P(e, 0), bed(e * .8, .6), to, 'dark', DK); strip(k, bed(e * .8, .6), bed(e * .62, .84), to, 'cop', COP); strip(k, bed(e * .62, .84), bed(e * .5), to, 'ember', q.kind === 'drive' ? [.6, .4, .5, 0] : COP); } strip(k, bed(.5), bed(-.5), F, q.kind === 'drive' ? 'engine' : 'ember', M.glow);
    if (q.kind === 'drive') vanes(q.w * 3.4, 26, .82, .3, .72, 'dark');
    if (q.kind === 'drive' && s < 0) (k.info.slits ??= []).push({ p: Array.from({ length: 21 }, (_, i) => { const x = i / 20, c = p(x, 0), m = C.X(...c); return V(k, -max(m * .3, m - deep * .8), ...c).applyMatrix4(k.m); }), d: V(k, -1, 0, 0).transformDirection(k.m).multiplyScalar((q.jet || q.w * 40) * k.m.getMaxScaleOnAxis()) }); return; }
  // the walls start under the skin, so the leaves have room to slide in
  // away: how far a leaf goes. One leaf goes to the side where the hull is thicker. sink: how deep it must go so that it stays under the skin on its whole way, also where the skin has a fold
  const two = q.kind === 'gun', away = two ? 1.12 : 2.2, over = (c, e, m) => c.map((a, i) => a + v[i] * e * m), go = two || C.X(...over(mid, -1, q.w * 2.3)) >= C.X(...over(mid, 1, q.w * 2.3)) ? -1 : 1, F8 = [.125, .25, .375, .5, .625, .75, .875, 1];
  // a piece of the skin, h metres under it, cut to the faces, so a fold stays sharp. A: a flat outline of places
  const patch = (A, h, n, col, m) => { const c = k.c(col); for (const w of C.faces) for (const [i, j] of fl) { const E = w.P.map(([y, z]) => [y * i, z * j]), o = sign(area(E)); let P = A; for (let x = 0; x < E.length && P.length > 2; x++) P = cutBy(P, E[x], E[(x + 1) % E.length], o); if (P.length < 3 || abs(area(P)) < 1e-6 * q.w * q.w) continue; const v = P.map(([y, z]) => V(k, s * max(0, w.x0 + w.gy * (C.asym ? y : abs(y)) + w.gz * abs(z) - h), y, z)), N = V(k, s, -w.gy * i, -w.gz * j).normalize().multiplyScalar(n), up = area(P) * s * n > 0; for (let x = 2; x < v.length; x++) up ? k.tri(v[0], v[x - 1], v[x], c, m, N, N, N) : k.tri(v[0], v[x], v[x - 1], c, m, N, N, N); } };
  const cut = q.taper ?? .2, K = [0, cut, 1 - cut, 1].filter((x, i, a) => !i || x > a[i - 1]), far = (e) => { for (let i = 1; i < K.length; i++) { const w = (x) => over(p(x, e), e, wide(x) * (two ? 1.15 : 2.3)); patch([p(K[i - 1], e), w(K[i - 1]), w(K[i]), p(K[i], e)], t * 1.65, 1, 'dark', DK); } };
  const sink = (from, e, a = 0, b = 1) => { let d = 0; for (const x of [a, ...ts.filter((x) => x > a && x < b), b]) for (const h of [0, .5, 1]) { const c = p(x, from + (e - from) * h), a = C.X(...c); for (const f of F8) d = max(d, (a - C.X(...over(c, e, q.w * away * f))) / f); } return d + t * 1.1; };
  for (const e of [1, -1]) { strip(k, P(e, t * 1.6), bed(e * .8), to, 'cer2', CER); if (two || e === go) far(e); else strip(k, P(e, t * .3), P(e, t * 1.6), to, 'dark', DK); } strip(k, bed(.8), bed(-.8), F, 'trim', LIT);
  // one leaf from x0 to x1 of the slit. A long slit has many of them, one behind the other
  const leaf = (from, e, a = 0, b = 1) => { const m = q.w * away, J = [a, ...K.filter((x) => x > a + 1e-6 && x < b - 1e-6), b], A = [...J.map((x) => p(x, from)), ...[...J].reverse().map((x) => p(x, e))].filter((c, i, L) => !i || hypot(c[0] - L[i - 1][0], c[1] - L[i - 1][1]) > 1e-6); return k.lid({ slide: [-s * sink(from, e, a, b), v[0] * e * m, v[1] * e * m] }, () => { patch(A, 0, 1, 'hull', SKIN); patch(A, t, -1, 'cer', CER); if (!from) { const I = [...new Set([a, ...ts.filter((x) => x > a && x < b), b])], E = (h) => I.map((x) => { const c = p(x, 0); return V(k, s * max(0, C.X(...c) - h), ...c); }); strip(k, E(0), E(t), V(k, 0, -v[0] * e, -v[1] * e), 'cer', CER); } }); };
  const x0 = s * C.X(...mid), dir = [s, 0, 0];
  if (q.kind === 'gun') { const n = max(1, min(9, Math.round(q.n.L / (q.w * 7)))) | 1, mean = (n - 1) / 2, wave = []; for (let i = 0; i < n; i++) for (const e of [1, -1]) wave.push([leaf(0, e, i / n, (i + 1) / n), mean ? abs(i - mean) / mean : 0]); (k.info.waves ??= []).push(wave); vanes(q.w * 1.5, 40, .8, .1, .98, 'trim', .42, LIT); const I = ts.map((x, i) => [x, i]).filter(([x]) => wide(x) > q.w * .6), base = I.map(([, i]) => i), B = bed(0), tip = base.map((i) => { const b = B[i]; return V(k, b.x + s * deep * .45, b.y, b.z); }); for (const e of [1, -1]) strip(k, base.map((i) => bed(e * .3)[i]), tip, V(k, s * .02, v[0] * e, v[1] * e), 'cer', CER);
    const c = tip.map((a) => a.toArray()); for (let i = 1; i < c.length; i++) k.strut(c[i - 1], c[i], max(q.w * .07, r * .3), 'fold', M.glow, 4); const m = c[c.length >> 1]; const lean = abs(c.at(-1)[0] - m[0]) / max(1e-6, hypot(c.at(-1)[1] - m[1], c.at(-1)[2] - m[2])); /* on a steep edge the blade leans, and the shot starts clear of it */ k.mod('gun', q.name || 'Blade gun', m[0], m[1], m[2], min(deep * .5, q.w * 3)).mouth('beam', m[0] + s * q.w * (.22 + .24 * lean), m[1], m[2], q.w * .3, { in: 0, d: dir, lid: wave[mean * 2][0] }); return; }
  const l = q.n.L, y = mid[0], z = mid[1], w = q.w, X = bed(0)[ts.length >> 1].x, a = [y - q.n.u[0] * l * .27, z - q.n.u[1] * l * .27], b = [y + q.n.u[0] * l * .27, z + q.n.u[1] * l * .27];
  if (q.kind === 'pd') {
    k.strut([X, y, z], [X + s * deep * .35, y, z], w * .45, 'cop', COP, 5);
    k.strut([X + s * deep * .35, ...a], [X + s * deep * .35, ...b], w * .34, 'cer', CER, 4);
    k.strut([X + s * (deep * .35 + w * .3), ...a], [X + s * (deep * .35 + w * .3), ...b], w * .12, 'fold', M.glow, 4);
    const lid = leaf(-go, go);
    const cnt = q.barrels || 2;
    k.mod('gun', 'Point defence', x0, y, z, max(deep * .3, w * 1.4));
    for (let i = 0; i < cnt; i++) {
      const f = cnt > 1 ? (i / (cnt - 1) - .5) * .46 : 0;
      const py = y + q.n.u[0] * l * f, pz = z + q.n.u[1] * l * f;
      k.mouth('guard', s * (C.X(py, pz) + w * .2), py, pz, w * .28, { in: 0, d: dir, lid });
    }
    return;
  }
  if (q.first) { k.mod({ cell: 'missiles', ray: 'gun' }[q.kind] || 'store', q.name || 'Missile slits', X + s * deep * .4, y, z, max(deep / 2, w)); if (q.kind === 'cell') k.mods.at(-1).n = q.first; }
  if (q.kind === 'cell') { k.strut([X, y, z], [X + s * deep * .5, y, z], w * .5, 'body', BD, 5); k.strut([X + s * deep * .5, y, z], [X + s * deep * .58, y, z], w * .28, 'cop', COP, 5); }
  else if (q.kind === 'ray') { k.strut([X, y, z], [X + s * deep * .3, y, z], w * .5, 'cop', COP, 5); k.strut([X + s * deep * .3, ...a], [X + s * deep * .3, ...b], w * .45, 'cer', CER, 5); k.strut([X + s * (deep * .3 + w * .4), ...a], [X + s * (deep * .3 + w * .4), ...b], w * .13, 'fold', M.glow, 4); }
  else if (q.load) k.at(X + s * deep * .4, y, z, (g) => { if (q.hold) k.info.fighters = (k.info.fighters || 0) + 1; q.hold && g.berth ? g.berth('fighter1', [1, 0, 0], (c) => q.load(c, q)) : q.load(g, q); });
  if (q.bare) return; // a bay with no leaf: what lies in it is always to be seen
  const lid = leaf(-go, go); k.mouth({ cell: 'cell', ray: 'laser', bay: 'bay' }[q.kind], q.kind === 'ray' ? X + s * (deep * .3 + w * .6) : x0, y, z, w * .6, { in: q.kind === 'ray' ? 0 : deep * .4, d: dir, lid });
}
// a small closed star with no slits, for what stands in a bay
export const mini = (k, H, W, D, c = [.2, .24], col = 'hull3') => { const C = star(H, W, D, c); for (const s of [1, -1]) for (const f of C.faces) for (const [e, g] of flips) { const v = f.P.map(([y, z]) => V(k, s * max(0, f.x0 + f.gy * y + f.gz * z), y * e, z * g)); strip(k, [v[0], v[1]], [v[0], v[2]], V(k, s, 0, 0), col, BD); } };
// the real Congress fighter (Proxy) in a carrier bay: twin kunai with a shared handle and lit blade edge
export const proxy = (k, H = 8, W = 2.6, D = 2.8) => {
  const C = kunai(H, W, D, { at: .44, grip: .14, mid: .22 });
  for (const s of [1, -1]) for (const f of C.faces) for (const [e, g] of flips) {
    const v = f.P.map(([y, z]) => V(k, s * max(0, f.x0 + f.gy * y + f.gz * z), y * e, z * g));
    const n = V(k, s, -f.gy * e, -f.gz * g).normalize();
    const up = area(f.P.map(([y, z]) => [y * e, z * g])) * s > 0;
    for (let i = 2; i < v.length; i++) up ? k.tri(v[0], v[i - 1], v[i], k.c('hull'), SKIN, n, n, n) : k.tri(v[0], v[i], v[i - 1], k.c('hull'), SKIN, n, n, n);
  }
  for (const e of [-1, 1]) {
    const y0 = .44 * H, y1 = .88 * H;
    k.strut([C.X(y0, 0) + .08, e * y0, 0], [C.X(y1, 0) + .08, e * y1, 0], .12, 'fold', M.glow, 4);
  }
};
// one engine slit in the back, from a to b. jet: length of its exhaust. row: n places
export const engine = (a, b, w, deep, jet) => ({ kind: 'drive', a, b, w, deep, jet }), row = (n, f) => Array.from({ length: n }, (_, i) => f(i));
// what every hull has: small slits for hard turns near the points, on both sides. w: half width of the small slits
export function trim(C, w, at = .8) { const j = { kind: 'jet', w, deep: w * 3 }, jets = [{ ...j, a: up(C, .45, C.H * (at - .035)), b: up(C, .45, C.H * (at + .035)) }, C.belt ? { ...j, a: [C.belt * .3, .84 * C.half(C.belt * .3)], b: [C.belt * .62, .84 * C.half(C.belt * .62)] } : { ...j, a: side(C, .45, C.W * (at - .05)), b: side(C, .45, C.W * (at + .05)) }]; return { jets }; }
// names the inner modules of a hull. L: [kind, name, x, y, r]
export const put = (k, L) => { for (const [kind, name, x, y, r] of L) { k.mod(kind, name, x, y, 0, r); k.marks[kind] ??= [x, y, 0]; } k.marks.folder = [0, 0, 0]; };
