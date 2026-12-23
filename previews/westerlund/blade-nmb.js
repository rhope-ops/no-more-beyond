// No More Beyond: the shapes that all its structures share. A straight blade, a curved blade, and the violet line of light. Closed, long clean faces, an edge on both sides. The skin is that of the ships (scale-form.js, parts-nmb.js).
import { M } from './kit.js';
import * as F from './scale-form.js';
import { CER } from './parts-nmb.js';
const { sin, cos, PI } = Math;
// section of a straight blade, [z, y]: a narrow edge at the top, the widest place in the middle, a narrow foot. Faces: 0 the edge, 1 and 5 the long faces above, 2 and 4 the faces below, 3 the foot
export const BL = [[.1, 1], [-.1, 1], [-1, -.1], [-.4, -1], [.4, -1], [1, -.1]];
export const GLOW = [1, 0, .62, 0];
// S: [x, half thickness, y low, y high]. Gives the sections for the tools of scale-form.js: seat, scales, ridge, line
export const cut = (S) => S.map(([x, w, a, b]) => [x, w, 0, (b - a) / 2, (a + b) / 2]);
const SHADES = ['hull', '#d2d2cc', '#bdbeb9'];
// A straight blade from plates with an exact dark gap. at: where the plates end. A plate stands a little over the next one, to the rear, as the scales of the ships do
export const blade = (k, S, at = [], o = {}) => { const Q = cut(S), x0 = Q[0][0], x1 = Q.at(-1)[0], E = [x0, ...at, x1], g = o.gap ?? (x1 - x0) * .0035, s = (x) => { let i = 0; while (i < Q.length - 2 && x > Q[i + 1][0]) i++; const a = Q[i], b = Q[i + 1], t = (x - a[0]) / (b[0] - a[0]); return a.map((v, j) => v + (b[j] - v) * t); };
  if (at.length) k.loft(F.secs(Q.map(([x, w, z, h, y]) => [x, w * .9, z, h * .985, y])), BL, 'dark', M.dark, { smooth: false });
  for (let i = 0; i + 1 < E.length; i++) { const a = E[i] + (i ? g : 0), b = E[i + 1], f = g * .8, L = [s(a), ...Q.filter((q) => q[0] > a + g && q[0] < b - g), s(b)].map(([x, w, z, h, y], j, l) => { const u = o.step === 0 ? 0 : f * (x - l[0][0]) / (b - a); return [x, w + u, z, h + (i + 2 < E.length ? u : 0), y]; }); k.loft(F.secs(L), BL, o.col || SHADES[i % 3], o.mat || CER, { smooth: false }); }
  return Q; };
// a place on a long face: x runs along the blade (a line with the same v), y goes out of the face. So a row of windows follows the edge
export const on = (k, Q, j, x, v, fn, off = 0) => { const f = F.surf(Q, BL), e = 1e-3 * (Q.at(-1)[0] - Q[0][0]), X = f(k, j, x + e, v).sub(f(k, j, x - e, v)).normalize(), Y = f(k, j, x, v, 1).sub(f(k, j, x, v, 0)); Y.addScaledVector(X, -Y.dot(X)).normalize(); const Z = X.clone().cross(Y), p = f(k, j, x, v, off), was = k.m.clone(); k.m.multiply(k.m.clone().makeBasis(X, Y, Z).setPosition(p)); fn(k); k.m.copy(was); return k; };
// a low frame that sits on a face, with something in it
export const frame = (k, Q, j, x, v, l, w, t, fn) => on(k, Q, j, x, v, (q) => { q.loft([[-l * .5 - w * .3, w * .34, t * .8, t * .5], [-l * .5, w * .62, t, t * .8], [l * .5, w * .62, t, t * .8], [l * .5 + w * .3, w * .34, t * .8, t * .5]], [[1, -1], [.93, 1], [-.93, 1], [-1, -1]], 'hull', CER, { smooth: false }); q.at(0, t * 1.74, 0, fn); });
// a thin violet line: the light of nevenite. r: half width
export const lamp = (k, a, b, r) => k.strut(a, b, r, 'nev', GLOW, 4);
// A curved blade in the plane x, y round the origin. R: radius of the inner side, a0 to a1: angles from +x, H(t) and W(t): depth and half width, t from 0 to 1, n: plates. keep(i, face): false leaves a plate face away (faces 0 to 4: side, side, edge, side, side)
export const place = (k, o, t, h, z) => { const a = o.a0 + (o.a1 - o.a0) * t, r = o.R + h; return new k.V(cos(a) * r, sin(a) * r, z); };
export const ribAt = (o, t, u = 0) => { const h = o.H(t), w = o.W(t), l = 1 + (o.step ?? .05) * u; return [[0, w * .96], [h * .35 * l, w * l], [h * l, w * .08], [h * l, -w * .08], [h * .35 * l, -w * l], [0, -w * .96]]; };
export const arch = (k, o) => { const n = o.n || 7, m = o.m || 4, dark = k.c('dark'), P = (t, q) => place(k, o, t, ...q), both = (a, b, c, d, col, mat) => { k.quad(a, b, c, d, col, mat); };
  for (let i = 0; i < n; i++) { const g = .016 / n, A = i / n + g, B = (i + 1) / n - g, keep = (e) => !o.keep || o.keep(i, e); for (let j = 0; j < m; j++) { const ua = j / m, ub = (j + 1) / m, ta = A + (B - A) * ua, tb = A + (B - A) * ub, sa = ribAt(o, ta, ua), sb = ribAt(o, tb, ub); for (let e = 0; e < 5; e++) if (keep(e)) both(P(ta, sa[e]), P(ta, sa[e + 1]), P(tb, sb[e + 1]), P(tb, sb[e]), k.c(SHADES[(i * 2 + e) % 3]), CER); if (keep(5)) both(P(ta, sa[5]), P(ta, sa[0]), P(tb, sb[0]), P(tb, sb[5]), k.c('hull2'), M.hull); }
    if (o.keep) continue; for (const [t, s, f] of [[A, ribAt(o, A, 0), 0], [B, ribAt(o, B, 1), 1]]) { const p = s.map((q) => P(t, q)); for (let e = 1; e < 5; e++) f ? k.tri(p[0], p[e], p[e + 1], dark, M.dark) : k.tri(p[0], p[e + 1], p[e], dark, M.dark); } } };
// the usual form of a sickle: thick in the middle, two points
export const swell = (h, w) => { const s = (t) => sin(PI * Math.min(1, Math.max(0, t * .88 + .06))); return { H: (t) => h * (.1 + .9 * s(t) ** .8), W: (t) => w * (.1 + .9 * s(t) ** .6) }; };
