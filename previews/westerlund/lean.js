// The same ship with fewer triangles. What a detail costs must fit what the eye can see of it, and that depends on the length of the ship: a bevel of 30 cm shows on a tug and not on a Sovereign.
// lean(models, long) gives the same table [name, line, build]; each build runs with sparing solids. long(key) is the length of the model in metres. Places, colours and random numbers stay as they are.
import { M } from './kit.js';
const TAU = Math.PI * 2, gon = new Map(), ngon = (n) => gon.get(n) || gon.set(n, Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU), Math.sin(i / n * TAU)])).get(n);
const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]], SQR = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
export const FINE = .0008;   // the smallest edge that shows, as a part of the length of the ship
const sides = (r, e, most) => { const c = 1 - e * .3 / Math.max(r, 1e-6), n = c <= 0 ? 8 : Math.PI / Math.acos(c); return Math.min(most, Math.max(8, Math.ceil(n / 4) * 4)); }; // so many sides that a round part leaves its circle by less than a third of that edge
export function sparing(k, L, fn) {
  const e = L * FINE, names = ['box', 'loft', 'ring', 'strut', 'can'], own = names.filter((n) => k[n]).map((n) => [n, Object.hasOwn(k, n), k[n]]), [box, loft, ring, strut, can] = own.map((q) => q[2]); let ribs = false;
  k.box = (x, y, z, l, h, w, col, mat, o) => ribs && o?.bevel === 0 && col === ribs && l < h * .2 ? loft.call(k, [[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat, { open: true, smooth: false }) : box.call(k, x, y, z, l, h, w, col, mat, (o?.bevel ?? Math.min(l, h, w) * .09) < e ? { ...o, bevel: 0 } : o);
  k.loft = (S, prof, col, mat, o) => { if (prof !== 'round') return loft.call(k, S, prof, col, mat, o); let r = 0; for (const q of S) r = Math.max(r, q[1], q[2]); const n = sides(r, e, 28); return n < 28 ? loft.call(k, S, ngon(n), col, mat, { smooth: true, ...o }) : loft.call(k, S, prof, col, mat, o); };
  // a ring whose own edges are too small to see gets four sides in its section, not eight
  k.ring = (x, R, dr, dx, col = 'hull', mat = M.hull, o = {}) => { const n = Math.min(o.n || 72, Math.max(12, Math.ceil(sides(R, e, 72) * (o.arc ?? 1)))); if (Math.min(dr, dx) * .4 > e * 1.6 || o.wave || o.warp || o.arc || o.round) return ring.call(k, x, R, dr, dx, col, mat, { ...o, n });
    const { y = 0, z = 0, ex = 1 } = o, c = k.c(col), at = (i, j) => { const a = i / n * TAU, [p, q] = SQR[j % 4], r = R + p * dr; return new k.V(x + q * dx, y + Math.cos(a) * r, z + Math.sin(a) * r * ex); }; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) k.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), c, mat); return k; };
  k.strut = (a, b, r, col, mat, n = 5) => strut.call(k, a, b, r, col, mat, r < e * .7 ? 3 : r < e * 1.4 ? Math.min(n, 4) : n);
  if (can) k.can = (...a) => { ribs = a[5]; try { return can.apply(k, a); } finally { ribs = false; } };
  try { return fn(); } finally { for (const [n, had, f] of own) if (had) k[n] = f; else delete k[n]; }
}
export const lean = (models, long) => Object.fromEntries(Object.entries(models).map(([key, [name, line, build, ...more]]) => [key, [name, line, (k, ...a) => sparing(k, long(key), () => build(k, ...a)), ...more]]));
