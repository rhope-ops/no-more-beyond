// Jovian Systems Navy, the tugs. At rest you see a black shape and no tool. The force goes through flat faces: they push on many short posts that shoot out of shut lids, and the drives look away from the load.
import { face } from './draft-small.js';
import { M } from './kit.js';
import { stone, flat } from './tow-rock.js';
const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]], B = [.4, .45, 0, 1], S = [.32, .5, 0, 0], U = Math.PI * 2;
const bx = (k, x, y, z, l, h, w, col = 'dark', mat = M.dark) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat), lit = (k, x, y, z, l, h, w) => bx(k, x, y, z, l, h, w, 'fold', M.glow);
// the point of the rock that lies at y, z on the side that looks to -x
const ahead = (S, C, y, z) => { let d = [-1, y / 9, z / 9], p; for (let i = 0; i < 9; i++) { p = S.on(d); d = [d[0], d[1] + (y - p.y + C[1]) / 12, d[2] + (z - p.z + C[2]) / 12]; } return [p, d]; };
const LIDS = [1.6, -1.6].flatMap((y) => [-4.2, -1.4, 1.4, 4.2].map((z) => [y, z]));
// ---- Remora, 8 m deep and 14 m wide: a black stone cut with six sides. The broad flat face looks ahead. It lies down on the rock and pushes. t: slit of fleet-jsn.js
const HX = [[1, 0], [.72, 1], [-.72, 1], [-1, 0], [-.72, -1], [.72, -1]], CUT = [[-5.4, 3.5, 1.15], [1.7, 7.2, 2.95]], wh = (x) => [1, 2].map((j) => CUT[0][j] + (CUT[1][j] - CUT[0][j]) * (x + 5.4) / 7.1);
export const push = (k, t) => { const F = 2.6; k.loft(CUT, HX, 'hull', B, { smooth: false }); k.loft([[1.7, 7, 2.8], [1.86, 7, 2.8]], HX, 'dark', M.dark, { smooth: false }); k.loft([[1.86, 7.2, 2.95], [2.3, 7.2, 2.95], [F, 6.95, 2.75]], HX, 'hull', B, { smooth: false });
  // the broad face: eight shut lids for the posts, each with a hairline gap
  if (!t.rest) face(k, F, LIDS); else bx(k, F, 0, 0, .03, .04, 12.4);
  // flush fields on the upper and lower slopes. u: -1 to 1 across the slope
  const top = (e, x0, x1, u0, u1, d, col, mat) => { const p = (x, u) => { const [w, h] = wh(x); return new k.V(x - d * .25, e * (h + d), u * .72 * w); }, q = [p(x0, u0), p(x1, u0), p(x1, u1), p(x0, u1)]; k.quad(...(e > 0 ? q.reverse() : q), k.c(col), mat); };
  // the crew of two sits behind the face. They see through one flush slit across the upper slope
  for (const e of t.rest ? [1] : [1, -1]) { top(e, .55, 1.15, -.5, .5, .012, 'dark', M.dark); top(e, .7, .98, -.47, .47, .02, 'lens', M.glass); for (const u of [-.62, .62]) { const c = Math.sign(u); top(e, -4.3, -1.3, u - .26, u + .26, .012, 'dark', M.dark); for (let i = 0; i < (t.rest ? 0 : 8); i++) top(e, -4.2 + i * .36, -4.04 + i * .36, u - .24, u + .24, .03, 'hull2', B); top(e, -.6, .1, c * .8 - .1, c * .8 + .1, .012, 'dark', M.dark); } top(e, -3.6, -1.9, -.2, .2, .012, 'dark', M.dark); top(e, -3.52, -1.98, -.185, .185, .03, 'hull2', S); }
  k.marks.bridge = [.8, 1.8, 0]; k.mir((q) => { q.strut([-5.2, 0, 3.6], [1.5, 0, 7.12], .035, 'fold', M.glow, 4); t.slit(q, -5.5, 0, 1.55, 2.5, .95); });
  k.marks.reactor = [-3, 0, 0]; k.mod('reactor', 'Reactor', -3, 0, 0, 1); k.mod('radiator', 'Radiator', -2.8, 1.7, 3, 1); };
// a tug that lies on a larger ship, across it. It is no module of that ship and gives it no marks. The lids and slats of a parked one are too small to see from outside, so they are not built (rest)
export const parked = (k, t) => { const m = { ...k.marks }; k.at(0, 0, 0, (p) => { p.mod = () => p; push(p, { ...t, rest: 1 }); }, 0, U / 4); Object.assign(k.marks, m); };
// the load: the face lies 1 to 4 m from the stone. Posts of different length carry the push, so the uneven rock gets it over eight places. The middle of the rock is straight ahead of the drives
export const load = (k) => { const C = [13.4, 0, 0], R = stone(k, C, 9, { seed: 21, shape: [1.06, 1.05, 1.24] }); for (const [y, z] of LIDS) { const [p, d] = ahead(R, C, y, z), a = [2.6, y, z]; k.strut(a, p.toArray(), .17, 'gun', M.bare, 8); k.strut(a, [Math.min(3.4, 2.6 + (p.x - 2.6) * .6), y, z], .3, 'hull2', S, 8); flat(k, R, d, [0, 1, 0], (q) => { bx(q, 0, .06, 0, 1.1, .16, 1.1, 'hull2', S); bx(q, 0, .16, 0, .6, .14, .6, 'gun', M.bare); }); } };

// ---- Pilot Fish, 18 m: one sharp blade of two halves. On the job it splits, and the halves lie on two sides of the rock with their flat faces, so the push goes through the middle. The pilot sits in the upper half
const BL = [[-7.2, 1.5, .8], [-6, 2.2, 1.35], [-1.6, 3, 1.9], [10.6, .03, .03]], at = (x) => { const i = x < -6 ? 0 : x < -1.6 ? 1 : 2, [a, b] = [BL[i], BL[i + 1]], q = (x - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]; };
// one half: +y is the outer edge, the flat face looks to -y. v: 0 at the side edge, 1 at the top edge
const halfOf = (k, t, i, open) => { k.loft(BL, [[1, 0], [0, 1], [-1, 0]], 'hull', B, { smooth: false }); const face = (x0, x1, v0, v1, d, col, mat) => { const p = (x, v) => { const [w, h] = at(x), l = Math.hypot(w, h); return new k.V(x, h * v + d * w / l, w * (1 - v) + d * h / l); }; k.quad(p(x0, v0), p(x1, v0), p(x1, v1), p(x0, v1), k.c(col), mat); };
  k.mir((q) => { const f = (...a) => { const o = k; face(...a); return o; }; for (const [x, w] of [[-4.6, .05], [-.9, .05], [3.4, .05]]) f(x, x + w, .03, .95, .012, 'void', M.void); f(-4.3, -1.7, .3, .72, .012, 'dark', M.dark); for (let j = 0; j < 7; j++) f(-4.2 + j * .36, -4.05 + j * .36, .32, .7, .03, 'hull2', B); f(-.5, 1.1, .34, .66, .012, 'dark', M.dark); f(-.42, 1.02, .36, .64, .025, 'hull2', S); f(4.2, 6.2, .42, .6, .02, i ? 'dark' : 'lens', i ? M.dark : M.glass); });
  k.strut([-6, .05, 0], [-6, .06, 0], .01, 'dark', M.dark, 3); t.slit(k, -7.35, .36, 0, 1.7, .56); k.mir((q) => q.strut([-1.6, -.03, 2.96], [9.6, -.03, .2], .028, 'fold', M.glow, 4));
  if (open) for (const x of [-4.4, -1.8, .8]) for (const e of [-1, 1]) { bx(k, x, -.06, e * 1, 1, .08, .9); k.strut([x, 0, e], [x, -1.5, e], .13, 'gun', M.bare, 6); k.strut([x, 0, e], [x, -.34, e], .22, 'hull2', S, 6); } };
export const blade = (k, t) => { k.mirY((q, s) => q.at(0, .07, 0, (p) => halfOf(p, t, s < 0 ? 1 : 0))); k.marks.bridge = [4.6, .4, 0]; k.marks.reactor = [-4, 0, 0]; k.mod('reactor', 'Reactor', -4, 0, 0, 1); k.cyl(-3.2, 2.4, .5, .5, 0, 0, 'hull2', S, 'hex'); k.mod('drive', 'Drive', -6.6, 0, 0, .9); };
export const split = (k, t) => { const R = stone(k, [0, 0, 0], 9, { seed: 33, shape: [1.25, .82, 1] }); [1, -1].forEach((e, i) => flat(k, R, [-.05, e, 0], [1, 0, 0], (q) => halfOf(q, t, i, 1), .42)); };
// ---- Riptide, 165 m: one shut black blade. The lasers rise out of the upper and lower slopes and cut the rock ahead. Small pieces go through two flat doors in the belly into the hold behind them. t: slit and hatch, G: the grey of the guns
const RB = [[-85, 8, 4.4], [-66, 17, 10], [-22, 24, 14.5], [34, 21.5, 12.6], [80, .3, .3]], KEEL = [[1, 0], [.1, .9], [-.1, .9], [-1, 0], [-.1, -.9], [.1, -.9]];
export const blade2 = (k, t) => { const wh2 = (x) => { let i = 0; while (i < RB.length - 2 && x > RB[i + 1][0]) i++; const [a, b] = [RB[i], RB[i + 1]], q = (x - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]; };
  const f = (q, e, x0, x1, v0, v1, d, col, mat) => { const p = (x, v) => { const [w, h] = wh2(x), l = Math.hypot(w, h); return new q.V(x, e * (h * v + d * w / l), w * (1 - v) + d * h / l); }, c = [p(x0, v0), p(x1, v0), p(x1, v1), p(x0, v1)]; q.quad(...(e > 0 ? c : c.reverse()), q.c(col), mat); };
  k.sec('Hull', [0, 0, 0], [0, 1, 0], (g) => { g.loft(RB.slice(1), KEEL, 'hull', B, { smooth: false });
    g.mir((q) => { q.strut([-60, 0, 18.1], [-22, 0, 24.05], .13, 'fold', M.glow, 4); q.strut([-22, 0, 24.05], [34, 0, 21.55], .13, 'fold', M.glow, 4); q.strut([34, 0, 21.55], [76, 0, 2.2], .13, 'fold', M.glow, 4);
      for (const e of [1, -1]) { for (const x of [-52, -36, -8, 6, 22, 36, 60]) f(q, e, x, x + .28, .02, .9, .06, 'void', M.void); f(q, e, -49, -38, .2, .8, .08, 'dark', M.dark); for (let i = 0; i < 12; i++) f(q, e, -48.6 + i * .9, -48.2 + i * .9, .22, .78, .2, 'hull2', B); f(q, e, 40, 56, .5, .62, .08, 'lens', M.glass); }
      // the doors of the intake: two leaves in a dark frame, and a thin line of light where they meet
      f(q, -1, 7.5, 21, .3, .89, .08, 'dark', M.dark); f(q, -1, 7.9, 14.1, .33, .87, .2, 'hull2', S); f(q, -1, 14.4, 20.6, .33, .87, .2, 'hull2', S); f(q, -1, 14.15, 14.35, .33, .87, .14, 'fold', M.glow); });
    g.mod('tank', 'Processing bay', 14, -7, 0, 8); k.info.bay = [14, -12, 0]; });
  k.marks.folder = [-34, 0, 0]; k.marks.bridge = [48, 3, 0]; for (const e of [0, Math.PI]) k.at(0, 0, 0, (g) => g.mir((q) => { const [w, h] = wh2(27); q.at(28.6, h * .5, w * .5, (p) => t.hatch(p, 0, .1, 0, 12.4, 7, 6, t.G((v) => v.cutter(-2.4, 0, 0, 2.5)), { rx: 0, from: .1 }), Math.atan2(h, w)); }), e);
  k.sec('Drive wedge', [-66, 0, 0], [-1, 0, -.1], (q) => { q.loft(RB.slice(0, 2), KEEL, 'hull', B, { smooth: false }); q.torn(-66.2, 11, 7); q.marks.reactor = [-72, 0, 0]; q.mod('reactor', 'Reactor', -72, 0, 0, 6); t.slit(q, -86.4, 0, 0, 11, 3); const [w, h] = wh2(-62); q.at(-59, h * .5, w * .52, (p) => t.hatch(p, 0, .1, 0, 7, 6, 4, t.G((v) => v.guard(0, 0, 0, 2, { wait: 1 })), {}), Math.atan2(h, w)); }, { weak: 1, dist: 46 }); };
const T = { slit: (k, x, y, z, w, h) => { bx(k, x + h * .4, y, z, h * 1.4, h * 1.7, w * 1.06); bx(k, x - h * .32, y, z, h * .1, h * .8, w * .96, 'engine', M.glow); k.exhaust(x - h * .3, y, z, h * .5, w / h * .6); } };
export const parted = (k) => split(k, T), none = (k) => bx(k, 0, 0, 0, 1, 1, 1);
