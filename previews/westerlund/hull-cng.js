// The Congress: materials, and flat faces and closed diamonds for the colonies and the stations. The hulls of the ships are stars: star-cng.js
import { M } from './kit.js';
const { min, max, abs, hypot } = Math;
const SKIN = [.46, .55, 0, 11], BACK = [.5, .5, 0, 12], CER = [.52, .15, 0, 0], DK = [.6, .6, 0, 0], COP = [.34, .95, 0, 0], EDGE = [.34, .6, 0, 13]; // detail 11 to 13: the mineral, front, back and seams (FACE below)
const BD = [.42, .5, 0, 1];
const V = (k, x, y, z) => new k.V(x, y, z);

// ---- standing crystals. All outlines are in the units of the owner's drawings (y up, z across, x = the way the ship flies), and each ship has one scale. Every face is flat and runs without a break from an edge to a point
const lin = (y, a, b) => max(0, 1 - (y - a) / (b - a)); // 1 at a, 0 at b
// a solid diamond with eight faces: y0 lower tip, ym corners, y1 upper tip, w half width, f and b depth of the front and of the back
const dia = (y0, ym, y1, w, f, b) => ({ y0, ym, y1, w, W: (y) => w * (y > ym ? lin(y, ym, y1) : lin(y, ym, y0)), R: (y, s) => (s > 0 ? f : b) * (y > ym ? lin(y, ym, y1) : lin(y, ym, y0)) });
// one face on each side of the middle. o.back: it looks to the other side. O(y), I(y): [z, x] of the outer and the inner border. s: 1 front, -1 back
function face(k, segs, O, I, s, col, mat, o = {}) { const c = k.c(col), M = o.m || 2; for (const e of o.sides || [1, -1]) for (const [a, b, n] of segs) { if (b - a < 1e-6) continue; const h = (b - a) * 1e-3, P = (y, v) => { const p = O(y), q = I(y); return V(k, s * (p[1] + (q[1] - p[1]) * v), y, e * (p[0] + (q[0] - p[0]) * v)); }, N = (y, v) => { const t = max(a + h * 9, min(b - h * 9, y)), r = max(.02, min(.98, v)), m = P(t + h, r).sub(P(t - h, r)).cross(P(t, r + .01).sub(P(t, r - .01))); if (m.x * s * (o.back ? -1 : 1) < 0) m.negate(); return m.normalize(); };
  for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) { const y = [a + (b - a) * i / n, a + (b - a) * (i + 1) / n], v = [j / M, (j + 1) / M], q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([f, g]) => [P(y[f], v[g]), N(y[f], v[g])]); for (const t of [[0, 1, 2], [0, 2, 3]]) { const [A, B, C] = t.map((x) => q[x]), g = B[0].clone().sub(A[0]).cross(C[0].clone().sub(A[0])); if (g.lengthSq() < 1e-9) continue; g.dot(A[1]) > 0 ? k.tri(A[0], B[0], C[0], c, mat, A[1], B[1], C[1]) : k.tri(A[0], C[0], B[0], c, mat, A[1], C[1], B[1]); } } } }
// a sharp edge that catches the light, along border O
const rimline = (k, ys, O, s, r, sides = [1, -1]) => { for (const e of sides) for (let i = 0; i < ys.length - 1; i++) { const [a, b] = [ys[i], ys[i + 1]].map((y) => [s * O(y)[1], y, e * O(y)[0]]); if (hypot(...a.map((v, j) => v - b[j])) > .01) k.strut(a, b, r, 'edge', EDGE, 4); } };
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
const pointed = (y, a, b, n = 5) => y <= a || y >= b ? 0 : min(1, n * min(y - a, b - y) / (b - a)); // 0 at both ends of a slit, 1 along the middle
// a closed diamond with sharp corners and no slits. r: thickness of its edges, 0: none
function shard(k, C, r, col = 'hull') { const edge = (y) => [C.W(y), 0], seg = [[C.y0, C.ym, 1], [C.ym, C.y1, 1]]; for (const s of [1, -1]) face(k, seg, edge, (y) => [0, C.R(y, s)], s, col, s > 0 ? SKIN : BACK, { m: 1 }); if (r) rimline(k, [C.y0, C.ym, C.y1], edge, 1, r); }
export { M, V, SKIN, BACK, CER, DK, COP, BD, EDGE, dia, face, rimline, span, pointed, shard };
