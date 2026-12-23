// Machinery that shows on a small craft: open bays, pipe runs, tanks and landing legs. A closed block with no openings looks like a toy, because nothing tells the eye how large it is.
// All parts use square or eight-sided solids with few triangles; the hull shader rounds the edges. +y leads out of the hull, sizes are in metres.
import { M } from './kit.js';
const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
export const slab = (k, x, y, z, l, h, w, col = 'hull2', mat = M.hull, t = 1) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2 * t, h / 2, y, z]], SQ, col, mat);
export const pipe = (k, pts, r, col = 'hull2', mat = M.bare) => { for (let i = 1; i < pts.length; i++) k.strut(pts[i - 1], pts[i], r, col, mat, 5); };
export const tank = (k, x, y, z, r, l, col = 'tank', mat = M.hull) => { k.loft([[x - l / 2, r * .45, r * .45, y, z], [x - l / 2 + r * .5, r, r, y, z], [x + l / 2 - r * .5, r, r, y, z], [x + l / 2, r * .45, r * .45, y, z]], 'oct', col, mat, { smooth: true }); for (const e of [-.28, .28]) k.cyl(x + l * e - r * .09, x + l * e + r * .09, r * 1.07, r * 1.07, y, z, 'dark', M.bare, 'oct'); };
// a door is off: a frame round a dark floor, with the machines of the ship in it. l along the ship, w across. kind 0: pipes and valves, 1: boxes and cables, 2: bottles
export const bay = (k, l, w, kind = 0, col = 'hull') => {
  const f = Math.min(l, w) * .09, h = f * 1.5; slab(k, 0, .006, 0, l, .02, w, 'dark', M.dark); for (const e of [-1, 1]) { slab(k, 0, h * .4, e * (w - f) / 2, l, h, f, col); slab(k, e * (l - f) / 2, h * .4, 0, f, h, w - f * 2, col); }
  const L = l - f * 3, W = w - f * 3, q = W * .09;
  if (kind === 0) { for (const [z, c] of [[-.36, 'hull2'], [-.12, 'trim'], [.14, 'hull2'], [.38, 'mars']]) k.strut([-L / 2, q, z * W], [L / 2, q, z * W], q * .8, c, M.bare, 5); for (const x of [-.3, .22]) slab(k, x * L, q * 1.1, 0, L * .07, q * 2.4, W, 'hull2', M.bare); slab(k, L * .02, q * 1.6, W * .14, L * .16, q * 2.2, W * .22, 'trim'); }
  else if (kind === 1) { for (const [x, z, a, b, c, t] of [[-.27, -.2, .38, .5, 'hull2', 2.6], [.22, -.25, .42, .36, 'trim', 2], [-.3, .32, .3, .24, 'tank', 2], [.16, .22, .3, .42, 'hull2', 3], [.42, .2, .12, .5, 'dark', 2]]) slab(k, x * L, q * t / 2, z * W, a * L, q * t, b * W, c, M.hull); k.strut([-L * .45, q * 2.4, W * .08], [L * .45, q * 2.4, W * .02], q * .4, 'mars', M.bare, 4); }
  else { const n = Math.max(2, Math.round(L / (W * .4))), p = L / n; for (let i = 0; i < n; i++) k.at((i - (n - 1) / 2) * p, W * .13, 0, (g) => tank(g, 0, 0, 0, Math.min(p * .42, W * .2), W * .9, i % 2 ? 'hull2' : 'tank'), 0, Math.PI / 2); }
};
// a leg folded against the belly: +y down. The shoe lies in line with the ship
export const leg = (k, l) => { slab(k, 0, l * .05, 0, l, l * .1, l * .24, 'hull2', M.bare); slab(k, l * .12, l * .14, 0, l * .62, l * .07, l * .3, 'dark', M.dark, .8); for (const e of [-1, 1]) k.strut([-l * .42, l * .1, e * l * .09], [l * .1, l * .14, e * l * .09], l * .035, 'trim', M.bare, 5); };
// a cooler: thin fins that stand on the hull
export const fins = (k, l, w, n = 9, h = .3) => { slab(k, 0, .03, 0, l, .06, w, 'hull2', M.bare); for (let i = 0; i < n; i++) slab(k, (i - (n - 1) / 2) * l * .94 / n, h / 2, 0, l * .3 / n, h, w * .9, 'rad', M.plain); };
