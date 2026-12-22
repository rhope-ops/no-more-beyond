// Rigs: the working machines that mine a rock or board a ship. Each faction has one chassis in two fits, see rig-<faction>.js. This file holds only the plain mechanics that every rig needs: links, rams, joints, hoses, tanks, and curved skin.
// All rigs: feet on y = 0, +x is forward, 1 unit = 1 metre. The cutter is a mouth of the kind 'cut'. The small thrusters are in info.jets: { p, d, r }, so that a film can light them.
import { M } from './kit.js';
export const U = Math.PI * 2, { cos, sin, hypot, atan2, asin, min, max, abs, round } = Math;
export const poly = (n, r = 0) => Array.from({ length: n }, (_, i) => [cos(r + i / n * U), sin(r + i / n * U)]);
export const C5 = poly(5), C6 = poly(6), C8 = poly(8, U / 16), C12 = poly(12), SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]], CUT = [[1, .6], [.6, 1], [-.6, 1], [-1, .6], [-1, -.6], [-.6, -1], [.6, -1], [1, -.6]], ROD = [.16, 1, 0, 0], SMO = { smooth: true };
export const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), dist = (a, b) => hypot(...a.map((v, i) => b[i] - v));
// a frame that starts at a and looks along +x to b. fn gets the length
export const along = (k, a, b, fn, roll = 0) => { const d = b.map((v, i) => v - a[i]), l = hypot(...d); return k.at(...a, (q) => (roll ? q.at(0, 0, 0, (p) => fn(p, l), roll) : fn(q, l)), 0, -atan2(d[2], d[0]), asin(max(-1, min(1, d[1] / l)))); };
// a hard part from a to b. S: [share of the length, half width across, half height, up, side]
export const link = (k, a, b, S, col, mat = M.hull, prof = CUT, o) => along(k, a, b, (q, l) => q.loft(S.map(([t, w, h, y, z]) => [t * l, w, h, y || 0, z || 0]), prof, col, mat, o));
// a plain bar without chamfers: 12 triangles, for the many small parts
export const bar = (k, x, y, z, l, h, w, col = 'hull2', mat = M.bare) => { const c = k.c(col), P = (i) => new k.V(x + (i & 1 ? l : -l) / 2, y + (i & 2 ? h : -h) / 2, z + (i & 4 ? w : -w) / 2); for (const q of [[1, 3, 7, 5], [0, 4, 6, 2], [2, 6, 7, 3], [0, 1, 5, 4], [4, 5, 7, 6], [0, 2, 3, 1]]) k.quad(...q.map(P), c, mat); };
export const disc = (k, x, y, z, r, col = 'void', mat = M.void, n = C8) => { const c = k.c(col), o = new k.V(x, y, z), p = n.map(([a, b]) => new k.V(x, y + b * r, z + a * r)); p.forEach((q, i) => k.tri(o, p[(i + 1) % p.length], q, c, mat)); }; // faces +x
export const rod = (k, a, b, r, col = 'dark', mat = M.bare, r1 = r, n = r > .045 ? C8 : C6) => along(k, a, b, (q, l) => q.loft([[0, r, r], [l, r1, r1]], n, col, mat, SMO));
// a joint: a drum across the limb (along the local z), with caps and a hub
export const pin = (k, p, r, w, col = 'hull2', cap = 'dark') => k.at(...p, (q) => { q.loft([[-w, r, r], [w, r, r]], r > .1 ? C12 : C8, col, M.bare); if (cap) q.loft([[-w * 1.12, r * .55, r * .55], [w * 1.12, r * .55, r * .55]], C6, cap, M.bare); }, 0, U / 4);
// a hydraulic cylinder: barrel, gland, bright rod, an eye at each end
export const ram = (k, a, b, r, t = .56, col = 'hull2') => { rod(k, a, lerp(a, b, t), r, col); rod(k, lerp(a, b, t - .05), lerp(a, b, t + .02), r * 1.25, 'dark', M.bare, r * 1.25, C6); rod(k, lerp(a, b, t), b, r * .52, '#c9ccd0', ROD); for (const p of [a, b]) k.at(...p, (q) => q.loft([[-r * 1.1, r * 1.1, r * 1.1], [r * 1.1, r * 1.1, r * 1.1]], C6, 'dark', M.bare), 0, U / 4); };
// a hose with a coupling at each end
export const hose = (k, P, r, col = 'dark', mat = M.dark) => { k.tube(P, r, col, mat, { n: (P.length - 1) * 3, k: r > .02 ? 6 : 5 }); for (const [a, b] of [[P[0], P[1]], [P.at(-1), P.at(-2)]]) { const l = dist(a, b); rod(k, lerp(a, b, -.01), lerp(a, b, min(.4, r * 2.6 / l)), r * 1.5, 'hull2', M.bare, r * 1.5, C5); } };
// a pressure bottle along +x with two straps
export const bottle = (k, x, y, z, r, l, col = 'tank', mat = M.hull) => { const e = l / 2, c = r * .55; k.loft([[x - e - c, r * .3, r * .3], [x - e - c * .55, r * .78, r * .78], [x - e, r, r], [x + e, r, r], [x + e + c * .55, r * .78, r * .78], [x + e + c, r * .3, r * .3]].map((q) => [...q, y, z]), C12, col, mat, SMO); for (const t of [-.32, .32]) k.loft([[x + l * t - r * .09, r * 1.05, r * 1.05, y, z], [x + l * t + r * .09, r * 1.05, r * 1.05, y, z]], C12, 'dark', M.bare, { open: true }); };
// a cold gas jet: a small nozzle at p that blows along d
export const jet = (k, p, d, r, col = 'hull2') => { const e = p.map((v, i) => v + d[i] * r * 2.2); along(k, p, e, (q, l) => { q.loft([[0, r * .45, r * .45], [l, r, r]], C8, col, M.bare, SMO); disc(q, l * 1.02, 0, 0, r * .82); (q.info.jets ??= []).push({ p: new q.V(l, 0, 0).applyMatrix4(q.m).toArray(), d: new q.V(1, 0, 0).transformDirection(q.m).toArray(), r }); }); };
// a work lamp: a box with a lit front along +x
export const lamp = (k, x, y, z, s, o = {}) => k.at(x, y, z, (q) => { bar(q, 0, 0, 0, s, s * .7, s * 1.5, 'dark', M.plain); bar(q, s * .52, 0, 0, s * .06, s * .44, s * 1.2, 'window', M.glow); }, 0, o.ry || 0, o.rz || 0);
export const bolts = (k, P, r, col = 'trim') => { for (const p of P) k.at(...p, (q) => q.loft([[0, r, r], [r * .8, r * .8, r * .8]], C5, col, M.bare), 0, 0, U / 4); };
// the person who works the machine: a slim pressure suit with a flat helmet. o: hip, neck, head (points), look (the way the head looks), E H N F: elbow, hand, knee, foot for +z; l: the same four for -z, if they differ
export const man = (k, o) => { const { hip, neck, head } = o, C = { suit: 'suit', shell: 'hull2', ...o.col }, cl = M.cloth; link(k, hip, neck, [[-.12, .15, .1], [.15, .16, .12], [.7, .2, .13], [.95, .15, .1], [1.05, .08, .07]], C.suit, cl, C8, SMO); along(k, hip, neck, (q, l) => q.box(l * .56, .15, 0, l * .7, .1, .26, C.shell, M.hull, { bevel: .015 }));
  rod(k, neck, head, .075, C.suit, cl, .075, C6); along(k, head, head.map((v, i) => v + o.look[i]), (q) => { q.loft([[-.15, .07, .08], [-.1, .115, .125], [.06, .12, .13], [.13, .085, .09]], C8, C.shell, M.hull, SMO); q.loft([[.05, .124, .05, .015], [.125, .092, .042, .015], [.142, .07, .03, .015]], C8, 'lens', M.glass, SMO); });
  const S = (a, f, z) => [a[0], a[1], a[2] + z]; for (const [e, L] of [[1, o], [-1, o.l || o]]) { const m = ([x, y, z]) => (L === o && e < 0 ? [x, y, 2 * hip[2] - z] : [x, y, z]), sh = S(lerp(hip, neck, .86), 0, e * .19), hp = S(hip, 0, e * .09), [E, H, N, F] = [m(L.E), m(L.H), m(L.N), m(L.F)]; rod(k, sh, E, .065, C.suit, cl, .052); rod(k, E, H, .052, C.suit, cl, .04); rod(k, H, lerp(E, H, 1.25), .042, 'dark', cl, .03, C6); rod(k, hp, N, .09, C.suit, cl, .066); rod(k, N, F, .068, C.suit, cl, .052); rod(k, F, lerp(N, F, 1.2), .06, 'dark', M.plain, .06, C6); } };

// ---- curved skin. A limb or a body is a line of points with a half width and a half depth; skin() gives the place on it at t (0..1 along), a (angle, 0 = the way that `face` looks) and off (metres above the skin)
export function limb(k, P, R, face = [1, 0, 0], pow = 1) {
  const n = P.length - 1, V = (a) => new k.V(...a), pts = P.map(V), F = V(face), cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), pick = (A, i, j, t) => cr(A[max(0, i - 1)][j], A[i][j], A[min(n, i + 1)][j], A[min(n, i + 2)][j], t);
  const mid = (t) => { const s = min(n - 1e-6, max(0, t * n)), i = Math.floor(s), f = s - i; return new k.V(pick(P, i, 0, f), pick(P, i, 1, f), pick(P, i, 2, f)); };
  const at = (t, a, off = 0) => { const s = min(n - 1e-6, max(0, t * n)), i = Math.floor(s), f = s - i, c = mid(t), T = mid(min(1, t + .01)).sub(mid(max(0, t - .01))).normalize(), S = new k.V().crossVectors(T, F).normalize(), D = new k.V().crossVectors(S, T), g = (x) => Math.sign(x) * abs(x) ** pow, w = pick(R, i, 0, f), h = pick(R, i, 1, f), x = g(cos(a)), z = g(sin(a)), o = D.clone().multiplyScalar(x / max(h, .001)).addScaledVector(S, z / max(w, .001)).normalize(); return { p: c.addScaledVector(D, x * h).addScaledVector(S, z * w).addScaledVector(o, off), o }; };
  at.mid = mid; return at;
}
// triangles between points with an outward hint, so the winding is always right
const face3 = (k, a, b, c, na, nb, nc, col, mat, flat) => { const e = b.clone().sub(a).cross(c.clone().sub(a)); if (e.dot(na) + e.dot(nb) + e.dot(nc) < 0) { [b, c, nb, nc] = [c, b, nc, nb]; } flat ? k.tri(a, b, c, col, mat) : k.tri(a, b, c, col, mat, na, nb, nc); };
// a plate over a skin: f(u, v) gives { p, o }. th: its thickness, rounded edges are not worth the triangles
export function sheet(k, f, nu, nv, th, col, mat, flat) {
  const c = k.c(col), G = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => f(i / nu, j / nv))), N = G.map((r, i) => r.map((q, j) => { const a = G[min(nu, i + 1)][j].p.clone().sub(G[max(0, i - 1)][j].p), b = r[min(nv, j + 1)].p.clone().sub(r[max(0, j - 1)].p), n = a.cross(b); if (n.lengthSq() < 1e-14) return q.o.clone(); n.normalize(); return n.dot(q.o) < 0 ? n.negate() : n; }));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], p = q.map(([a, b]) => G[a][b].p), n = q.map(([a, b]) => N[a][b]); face3(k, p[0], p[1], p[2], n[0], n[1], n[2], c, mat, flat); face3(k, p[0], p[2], p[3], n[0], n[2], n[3], c, mat, flat); }
  if (!th) return; const rim = [...Array.from({ length: nu }, (_, i) => [i, 0]), ...Array.from({ length: nv }, (_, j) => [nu, j]), ...Array.from({ length: nu }, (_, i) => [nu - i, nv]), ...Array.from({ length: nv }, (_, j) => [0, nv - j])], M0 = G[nu >> 1][nv >> 1].p;
  rim.forEach(([a, b], i) => { const [x, y] = rim[(i + 1) % rim.length], p = G[a][b], q = G[x][y], P = p.p.clone().addScaledVector(p.o, -th), Q = q.p.clone().addScaledVector(q.o, -th), w = p.p.clone().add(q.p).multiplyScalar(.5).sub(M0); face3(k, p.p, q.p, Q, w, w, w, c, mat, 1); face3(k, p.p, Q, P, w, w, w, c, mat, 1); });
}
// a closed smooth tube over a skin, with flat ends
export const tubeOf = (k, H, n, m, col, mat, o = {}) => { sheet(k, (u, v) => H((o.t0 || 0) + ((o.t1 ?? 1) - (o.t0 || 0)) * u, v * U, o.off || 0), n, m, 0, col, mat); if (o.open) return; const c = k.c(col); for (const t of [o.t0 || 0, o.t1 ?? 1]) { const p = H.mid(t), d = H.mid(.5).sub(p).negate(); for (let j = 0; j < m; j++) face3(k, p, H(t, j / m * U, o.off || 0).p, H(t, (j + 1) / m * U, o.off || 0).p, d, d, d, c, mat, 1); } };
// a net over a line of rings: rings [[x, y, z]...] of the same length
const C3 = poly(3);
export const net = (k, R, r, col = 'trim') => R.forEach((q, i) => q.forEach((p, j) => { for (const a of [q[(j + 1) % q.length], i && R[i - 1][j]]) if (a) along(k, p, a, (w, l) => w.loft([[0, r, r], [l, r, r]], C3, col, M.plain, { open: true })); }));
