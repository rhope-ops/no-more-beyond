// Extrasolar Union, the chisel: a flat wedge with its edge on the horizon. Shared by the fleet and its roles
import { M } from './kit.js';
import { hull, seat, spot, vane, slot, conn, jets, bar, warren, sect, SQ, ports, tripod } from './form.js';
const U = Math.PI * 2;
// the section: a flat land on top for guns and doors, two sloped faces that meet in a sharp side edge, and a wider flat belly
export const CH = [[1, .05], [.34, 1], [-.34, 1], [-1, .05], [-1, -.1], [-.46, -1], [.46, -1], [1, -.1]];
export const TOP = 1, BELLY = 5, SLOPE = 0, UNDER = 6; // faces: starboard slope, top land, keel, starboard under slope
const N = (a, b, c) => (j) => [a, b, a, 0, c, b, c, 0][j];                       // tiles on: slopes, lands, under slopes. The side edge is a solid bar
const PAINT = (band, at) => (j, i, m) => (band && m === at[0] && i === at[1] && (j === 0 || j === 2) ? band : (i * 5 + j * 3 + m) % 7 === 0 ? '#646b6f' : 'hull');
export const chisel = (k, S, o = {}) => hull(k, S, CH, { n: N(...(o.n || [9, 7, 7])), t: o.t, col: PAINT(o.band, o.at || [0, 1]), lean: o.lean });
// a blade of the split bow: half of a wedge, with a flat inner face at z = in. S: [x, outer half width, half height, y]
export const PRONG = [[1, .05], [-.32, 1], [-1, 1], [-1, -1], [-.08, -1], [1, -.1]];
export const prong = (k, S, gap, o = {}) => hull(k, S.map(([x, w, h, y = 0]) => [x, (w - gap) / 2, h, y, (w + gap) / 2]), PRONG, { n: (j) => [o.n || 5, o.n || 5, 3, 3, o.n || 5, 0][j], t: o.t, col: PAINT(), lean: o.lean });
// side armour that carries the thrust past a habitat drum: a triangular beam, flat on the inside
export const CHEEK = [[1, .05], [-1, 1], [-1, -1], [1, -.1]];
export const cheek = (k, S, zi, hi, o = {}) => hull(k, S.map(([x, w, , y = 0]) => [x, (w - zi) / 2, hi, y, (w + zi) / 2]), CHEEK, { n: (j) => [o.n || 5, 4, o.n || 5, 0][j], t: o.t, col: PAINT() });
// flat drives in one row across the stern, each on its own thrust frame
export const drives = (k, x, w, h, n, l) => { const p = w * 2 / n; for (let i = 0; i < n; i++) slot(k, x, 0, (i - (n - 1) / 2) * p, p * .46, h, l); };
// drum for the crew: bare pressure hull with ring frames. No windows in a row, no masts
export const gyro = (k, x, l, R, g, way, band = 'white') => k.spin(x, R, g, (q) => { q.loft([[x - l * .5, R * .62, R * .62], [x - l * .42, R * .97, R * .97], [x + l * .42, R * .97, R * .97], [x + l * .5, R * .62, R * .62]], 'round', 'hull', M.hull, { smooth: false }); for (const e of [-.4, -.2, 0, .2, .4]) q.cyl(x + l * e - l * .012, x + l * e + l * .012, R, R, 0, 0, 'hull2', M.bare); q.radial(12, (p, i) => { bar(p, x - l * .38, x - l * .22, R * .985, 0, R * .03, R * .16, i % 6 ? 'hull2' : band); if (i % 3 === 0) bar(p, x + l * .24, x + l * .36, R * .985, 0, R * .03, R * .2, 'hull2'); if (i % 2) p.box(x + l * .1, R * .985, 0, l * .06, R * .02, R * .1, 'window', M.glow, { bevel: .001 }); }); }, way);
export { M, U, SQ, hull, seat, spot, vane, slot, conn, jets, bar, warren, sect, ports, tripod };
// armour over and under the bore: from ahead only the muzzle is open. Slots across the top plate let the plasma of the shot out
export const lid = (k, S, gap, r, n = 6) => { const s = sect(S); for (const e of [-1, 1]) { k.loft(S.map(([x, , h, y = 0]) => { const top = h * .96, bot = Math.min(r * 1.1, h * .62); return [x, gap * .62, (top - bot) / 2, y + e * (top + bot) / 2]; }), SQ, 'hull', M.hull, { smooth: false }); if (e > 0) for (let i = 0; i < n; i++) { const x = S[0][0] + (S.at(-1)[0] - S[0][0]) * (.3 + .6 * i / n), [, h, y] = s(x); k.box(x, y + h * .965, 0, h * .1 + gap * .12, h * .05, gap * .86, 'dark', M.dark, { bevel: .01 }); } } };
// armour louvres over a drum bay. Each blade leans forward and its foot lies behind the head of the next one: from ahead there is no line of sight to the drums, and the bay weighs a third of a closed roof. Swept, so that a hit slides out to the side
// w: half of the flat roof, W: where the sloped part ends, d: how far down that is
export const louvre = (k, x0, x1, y, w, W, d, n, o = {}) => { const p = (x1 - x0) / n, sw = o.sweep ?? w * .4, th = o.t || p * .07, a = p * .3, r = -.1, l = Math.hypot(W - w, d), tilt = Math.atan2(d, W - w), sl = sw * l / w, c = (i) => (i % 3 === 1 ? '#646b6f' : 'hull');
  for (const e of [-1, 1]) for (let i = 0; i < n; i++) k.at(x0 + p * (i + .5) - sw * .3, y * e, 0, (q) => { q.at(0, 0, 0, (v) => { v.plate([[-a, w], [-a + sw, 0], [a + sw, 0], [a, w]], th, c(i), M.hull); v.plate([[-a + sw, 0], [-a, -w], [a, -w], [a + sw, 0]], th, c(i), M.hull); }, 0, 0, r * e); for (const z of [-1, 1]) q.at(0, 0, w * z, (v) => v.at(0, 0, 0, (u) => u.plate(z > 0 ? [[-a, 0], [a, 0], [a - sl, l], [-a - sl, l]] : [[-a, 0], [-a - sl, -l], [a - sl, -l], [a, 0]], th, c(i), M.hull), 0, 0, r * e), tilt * z * e); });
  for (const e of [-1, 1]) { bar(k, x0, x1, (y - th * .3) * e, 0, th * 2, th * 3, 'hull2', M.bare); for (const z of [-1, 1]) { bar(k, x0, x1, (y - th * .3) * e, w * z, th * 2, th * 3, 'hull2', M.bare); bar(k, x0, x1, (y - d) * e, W * z, th * 3, th * 3, 'hull2', M.bare); } } };
// the sensor: a flat array in the armour of the belly, no mast. Low enough that every barrel passes over it. s: half of its length, rz: the lean of the hull there. It stands on +y like a mount
export const eye = (k, x, y, s, rz = 0) => k.at(x, y, 0, (q) => { q.mod('gun', 'Sensor', 0, 0, 0, s); q.box(0, 0, 0, s * 2, s * .22, s * 1.3, 'hull2', M.hull, { taper: [.9, .86] }); for (const a of [-.58, 0, .58]) for (const b of [-.27, .27]) q.box(a * s, s * .12, b * s, s * .5, s * .06, s * .46, 'dark', M.glass, { bevel: .01 }); }, 0, 0, rz);
// the bridge: a citadel. A long, low casemate that grows out of the hull, half of it below the deck. Sloped plate on every side, a thick brow, and one thin slit behind shutters. The crew sits under the deck.
// x, y, z: the middle of its foot on the deck; it goes from x - 2s to x + 2.1s and stands .75s high. s: half of its width. o.band: a painted plate, o.up = -1: under the hull, as a chin
const CIT = [[1, 0], [.62, 1], [-.62, 1], [-1, 0], [-1, -1], [1, -1]], BROW = [[1, 0], [.7, 1], [-.7, 1], [-1, 0]];
export const citadel = (k, x, y, z, s, o = {}) => k.at(x, y, z, (q) => { q.marks.bridge ??= new q.V(-.3 * s, -.1 * s, 0).applyMatrix4(q.m).toArray(); const L = (S, P, c, m = M.hull) => q.loft(S.map(([a, w, h, b = 0]) => [a * s, w * s, h * s, b * s]), P, c, m, { smooth: false });
  L([[-2, .6, .06], [-1.35, 1, .4], [.62, 1, .4], [.82, .96, .37], [2.1, .5, .03]], CIT, 'hull'); L([[-1.18, 1.02, .41], [-.8, 1.02, .41]], CIT, o.band || 'hull2');
  L([[-1.5, .5, .1, .36], [-1.2, .6, .13, .36], [-.5, .6, .13, .36]], BROW, 'hull2'); L([[-.52, .55, .07, .42], [.62, .55, .07, .42]], SQ, 'dark', M.dark); q.mir((p) => bar(p, -.4 * s, .56 * s, .43 * s, .552 * s, .05 * s, .02 * s, 'window', M.glow)); bar(q, .61 * s, .63 * s, .43 * s, 0, .05 * s, 1.04 * s, 'window', M.glow);
  L([[-1.55, .36, .03, .47], [-1.1, .68, .28, .47], [.3, .68, .28, .47], [.92, .62, .05, .47]], BROW, 'hull'); for (const w of [-.52, -.26, 0, .26, .52]) bar(q, .6 * s, .74 * s, .43 * s, w * s, .1 * s, .05 * s, 'hull2'); q.mir((p) => { for (const a of [-.24, .02, .28]) bar(p, a * s, (a + .06) * s, .43 * s, .6 * s, .1 * s, .12 * s, 'hull2'); }); L([[-.8, .3, .02, .75], [-.72, .34, .04, .75], [-.1, .34, .04, .75], [0, .3, .02, .75]], BROW, 'hull2');
}, o.up < 0 ? U / 2 : 0, o.ry || 0, o.rz || 0);
export const top = (S, x) => { const [, h, y] = sect(S)(x); return y + h; };
export const low = (S, x) => { const [, h, y] = sect(S)(x); return h - y; };
