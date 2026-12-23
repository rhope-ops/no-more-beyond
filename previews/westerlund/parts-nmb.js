// No More Beyond: the parts that all arrow hulls share (new-nmb.js, roles-new-nmb.js): the frames for guns and windows, the waist, the corner beams, the drive cowl. The scales are in scale-form.js.
import { M } from './kit.js';
import * as F from './scale-form.js';
import { craft } from './wing-nmb.js';
import { gallery, lock, berth } from './true-size.js';
export const CER = [.34, .08, 0, 1], SM = [.3, .08, 0, 0], NEV = [.7, 0, .55, 0];
const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
export const bar = (k, x, y, z, l, h, w, col, mat = M.plain) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);
// rise: how far the gun stands above its frame, on a foot, in sizes of the gun. turn, up: where the parked gun looks (to the outside, away from the hull). amp: how far it turns from there. Together they keep the own ship out of its way
export const sink = (k, x, y, z, s, job, o = {}) => k.at(x, y, z, (q) => { const [c, l, w, d] = { rail: [1.25, 5.3, .86, 1], laser: [0, 1.5, 1.76, 1.3], guard: [.16, 1.66, .84, .8] }[job], t = s * .03; bar(q, c * s, 0, 0, l * s * 1.05, t * 1.4, w * s * 1.16, 'dark', M.dark); q.open({ slide: [0, d * s - t + (o.rise || 0) * s, 0], from: o.from ?? .1, to: o.to ?? .8 }, (g) => { if (o.rise) g.box(0, -(o.rise * .5 + d) * s, 0, s * .7, o.rise * s, s * .6, 'hull2', M.bare); g.at(0, t * 1.6 - d * s, 0, (p) => p[job](0, 0, 0, s, { wait: 1, ...(job === 'rail' ? { amp: .12 } : {}), ...o, rx: 0 }), 0, -(o.turn || 0), o.up || 0); }); }, o.rx || 0);
// the waist between bow and stern: three armour faces that lie back between the corner beams, with violet joints. The gravity plates of the ship are behind it, so nothing turns
export const waist = (k, x, l, r) => { const S = [[x - l / 2, r, 0], [x + l / 2, r, 0]], keep = k.r; let n = 0; k.r = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647; k.loft(F.secs(S), F.TRI, 'dark', M.dark, { smooth: false }); for (const j of [1, 3, 5]) F.scales(k, S, F.TRI, j, x - l / 2 + r * .05, x + l / 2, { d: l * .24, w: l * .26, t: r * .03, glow: .5, mat: SM, rib: 1 }); k.r = keep; };
export const XEN = { col: '#4d3c70', mat: F.GRN, glow: .5 };
// a low white frame round a gun door or a cell deck. It gives back the place that the scales must leave free
export const pan = (k, S, P, j, x, v, l, w, t, fn) => F.seat(k, S, P, j, x, v, (q) => { q.loft([[-l * .5 - w * .35, w * .34, t * .8, t * .5], [-l * .5, w * .66, t, t * .8], [l * .5, w * .66, t, t * .8], [l * .5 + w * .35, w * .34, t * .8, t * .5]], [[1, -1], [.93, 1], [-.93, 1], [-1, -1]], 'hull', CER); q.at(0, t * 1.74, 0, fn); });
// black glass in a flush frame: the eyes of the ship, and the only windows of the control room behind them
export const slit = (k, S, P, j, x, v, l, w, t) => pan(k, S, P, j, x, v, l, w, t, (q) => q.at(0, t * .07, 0, (p) => gallery(p, l * .98, Math.max(1, Math.floor(w * 1.2 / 3)), { w: w * 1.2 })));
// true-size things on a low frame, on top of the scales
export const deckOf = (k, S, P, j, x, v, l, n, t = .5) => pan(k, S, P, j, x, v, l + 1, n * 2.6, t, (q) => q.at(0, t * .07, 0, (p) => gallery(p, l, n))), lockOn = (k, S, P, j, x, v, t = .5) => pan(k, S, P, j, x, v, 6.4, 3, t, (q) => q.at(-1, t * .07, 0, lock)), berthOn = (k, S, P, j, x, v, t = .5) => pan(k, S, P, j, x, v, 10, 3, t, (q) => q.at(2.6, t * .07, 0, (p) => berth(p, craft)));
export const free = (S, P, j, x, v, l, w) => { const h = w * .7 / F.wide(S, P, j, x); return [x - l * .5, x + l * .5, v - h, v + h]; };
// the corner beams run through the open bay at full width, so the ship has no neck. r: inner radius of the hull there
export const beams = (k, x0, x1, r0, r1, dep = 1.22) => { const P3 = [[.144, 1.75], [-.144, 1.75], [-(2 - dep) * .577, dep], [(2 - dep) * .577, dep]]; k.radial(3, (q) => q.loft([[x0, r0, r0], [x1, r1, r1]], P3, 'hull', CER)); };
// long scales like blades. In the middle of each row one dark Xenoform blade: a line that leads to the drives
export const BLADE = { mat: SM, glow: .1, len: 2.15, cut: .62, keel: 1.1, sweep: .34 }, C3 = [0, .41, .59, 1], C5 = [0, .23, .44, .56, .77, 1], MID = (x, v) => (Math.abs(v - .5) < .02 ? XEN : null);
export const cowl = (k, x, y, r) => { k.loft([[x - r * .7, r * .98, r * .98, y], [x - r * .2, r * 1.14, r * 1.14, y], [x + r * 1.3, r * 1.02, r * 1.02, y]], 'hex', 'hull', CER, { smooth: false }); k.bell(x - r * .3, y, 0, r * .9, { len: r * 1.5 }); };
