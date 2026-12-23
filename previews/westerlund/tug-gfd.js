// Golden Federation, the tugs: a blade of a ship that never touches the load. Flat wedge drones lie along its edges and make them whole. They leave, lie down on the rock, and push together. The ship only gives the orders.
import { M } from './kit.js';
import { G1, G2, G3, HEXA, V, array, bx, dirk, fan, vent, wide } from './fleet-gfd.js';
import { stone, flat } from './tow-rock.js';
const U = Math.PI * 2, H4 = [[1, 0], [.5, 1], [-.5, 1], [-1, 0], [-.5, -1], [.5, -1]];
// one drone, 3.4 m: a flat wedge. The belly is a dark pad with six short pins that go into the stone. p: only what shows when it lies in its bed
const DR = [[-1.35, .62, .2], [-1.05, .76, .27], [.9, .36, .17]];
export const drone = (k, bed) => { k.loft(DR, H4, 'hull', M.hull, { smooth: false }); k.loft([[.9, .37, .18], [1.7, .03, .03]], H4, 'gold', G1, { smooth: false }); for (const e of [-1, 1]) { k.strut([-1.35, 0, e * .62], [-1.05, 0, e * .77], .03, 'gold', G1, 4); k.strut([-1.05, 0, e * .77], [.9, 0, e * .37], .03, 'gold', G1, 4); }
  k.loft([[-1.42, .36, .11], [-1.3, .42, .14]], H4, 'gold3', G3, { smooth: false }); k.loft([[-1.44, .29, .07], [-1.42, .29, .07]], H4, 'engine', M.glow); bx(k, .2, .23, 0, .34, .05, .2, 'lens', M.glass); bx(k, -.62, .25, 0, .5, .06, .42, 'hull2'); for (const x of [-.76, -.62, -.48]) bx(k, x, .285, 0, .05, .02, .34, 'dark', M.dark);
  if (!bed) { bx(k, -.35, -.27, 0, 1.3, .1, .6, 'dark', M.dark); for (const x of [-.85, -.35, .15]) for (const z of [-.2, .2]) k.strut([x, -.3, z], [x + .06, -.62, z], .035, 'gun', M.bare, 4); } return k; };
const lit = (k, S, t, x0, x1, v0, v1, d, col, mat) => { const p = (x, v) => { const [w, h] = wide(S, x), l = Math.hypot(h, w * (1 - t)); return V(k, x, h * v + d * w * (1 - t) / l, w * (1 - (1 - t) * v) + d * h / l); }; k.quad(p(x0, v0), p(x1, v0), p(x1, v1), p(x0, v1), k.c(col), mat); };
// ---- Drayhorse, 21 m: a long narrow blade. Eight drones lie side by side on two swept ledges, like the feathers of a wing. away: they are out, and the beds are empty
export const dray = (k, away = 0) => { const S = [[-6.6, 1.5, .74], [-5.4, 1.9, 1.04], [1.2, 1.42, .92], [7.6, .42, .3]], t = .46; dirk(k, S, t, { th: .06, n: 5, tip: 12 });
  // the ledge: a dark swept plate behind the drones, with a clamp for each of them
  k.mir((q) => { const P = [[4.9, .85], [-3.2, 5.6], [-5.2, 6.1], [-5.5, 5.5], [-6.1, 1.5]]; q.plate(P, .12, 'hull2', M.hull); q.strut([4.9, 0, .85], [-3.2, 0, 5.6], .055, 'gold', G1, 4); q.strut([-3.2, 0, 5.6], [-5.2, 0, 6.1], .055, 'gold', G1, 4);
    for (let i = 0; i < 4; i++) { const x = 2.5 - i * 1.95, z = 1.95 + i * 1.16; bx(q, x - .3, .09, z, 1.5, .14, .5, 'hull3', M.bare); if (!away) q.at(x, .34, z, (p) => drone(p, 1)); else for (const e of [-.5, .3]) bx(q, x - .3 + e, .18, z, .12, .08, .6, 'trim', M.haz); }
    // the head: a band of dark optics on the upper slope, a gold brow above it, and a thin lamp
    lit(q, S, t, 1.5, 5.6, .42, .72, .075, 'gold3', G3); lit(q, S, t, 1.7, 5.4, .48, .66, .09, 'lens', M.glass); lit(q, S, t, 2.2, 4.6, .55, .59, .1, 'window', M.glow); for (const x of [2.3, 3.1, 3.9]) lit(q, S, t, x, x + .34, .44, .7, .11, 'hull2', M.hull);
    for (let i = 0; i < 4; i++) lit(q, S, t, -3.7 + i * .5, -3.5 + i * .5, .3, .82, .075, 'dark', M.dark); q.mirY((p) => p.at(-5.2, 0, 0, (g) => fan(g, [[.6, .9], [-1.3, 2.1], [-2.1, 2.1], [-1.2, .66]], .045, { twin: 1 }), -.92)); vent(q, -6.6, 0, .68, .58, .36); q.mod('tank', 'Tank', -1.4, 0, .9, .5); });
  k.marks.bridge = [3, .5, 0]; k.at(.2, .94, 0, (q) => array(q, .5)); k.marks.reactor = [-4.4, 0, 0]; k.mod('reactor', 'Reactor', -4.4, 0, 0, 1); k.mod('radiator', 'Radiator', -5.4, .8, 0, 1); k.mod('drones', 'Push drones', -1, 0, 3, 2);
  k.loft([[-5, .3, .03, 1.02], [-4.2, .42, .22, 1.02], [-1.6, .4, .2, .98], [-.6, .24, .03, .96]], [[1, -1], [.6, 1], [-.6, 1], [-1, -1]], 'hull2', M.hull, { smooth: false }); for (const x of [-3.8, -3.1, -2.4]) bx(k, x, 1.24, 0, .36, .03, .44, 'gold3', G3); };
// ---- Usher, 17 m: a flat dark delta. Its trailing edge is four large drones side by side; when they leave, the ship shows an empty comb
export const usher = (k, away = 0) => { const S = [[-3.4, 5.9, .62], [-2.6, 5.9, .8], [2.6, 2.7, .78], [9, .12, .1]], t = .5; dirk(k, S, t, { th: .05, n: 4, tip: 11.4 });
  // the comb: five dark teeth, and a drone in each gap
  bx(k, -3.6, 0, 0, .5, .8, 10.6, 'hull2'); for (const z of [-5.5, -2.75, 0, 2.75, 5.5]) { k.loft([[-6.7, .1, .12, 0, z], [-3.4, .2, .3, 0, z]], H4, 'hull3', M.bare, { smooth: false }); k.strut([-6.8, 0, z], [-3.6, .32, z], .04, 'gold', G1, 4); }
  for (const z of [-4.12, -1.37, 1.37, 4.12]) { if (!away) k.at(-5.3, 0, z, (q) => drone(q, 1), 0, 0, 0, 1.36); else for (const e of [-1, 1]) bx(k, -4.4, 0, z + e * .8, 1, .2, .3, 'trim', M.haz); }
  k.mir((q) => { lit(q, S, t, 2.9, 7, .3, .72, .06, 'gold3', G3); lit(q, S, t, 3.1, 6.7, .4, .62, .075, 'lens', M.glass); lit(q, S, t, 3.6, 5.6, .49, .54, .085, 'window', M.glow); for (const x of [3.5, 4.4, 5.3]) lit(q, S, t, x, x + .36, .34, .68, .095, 'hull2', M.hull);
    for (let i = 0; i < 5; i++) lit(q, S, t, -2.2 + i * .5, -2 + i * .5, .16, .84, .06, 'dark', M.dark);
    q.plate([[.6, 3.6], [-2.6, 5.7], [-4.6, 7.2], [-5.6, 7.2], [-3.4, 5.6]], .14, 'hull2', M.hull); q.strut([.6, 0, 3.7], [-4.6, 0, 7.2], .055, 'gold', G1, 4); q.mod('tank', 'Tank', -.6, 0, 2, .5); });
  // the drives of the ship stand on the back and on the belly, between the drones
  k.mirY((q) => { q.loft([[-4.4, .9, .3, .86], [-3.4, 1.05, .5, .86], [.6, .8, .34, .8], [2.6, .1, .04, .74]], [[1, -.6], [.6, 1], [-.6, 1], [-1, -.6]], 'hull2', M.hull, { smooth: false }); for (const z of [-.42, .42]) vent(q, -4.4, .92, z, .32, .3); for (const e of [-1, 1]) q.strut([-3.4, 1.35, e * .64], [.6, 1.12, e * .5], .035, 'gold', G1, 4); });
  k.at(1.2, 1.1, 0, (q) => array(q, .5)); k.marks.bridge = [4, .5, 0]; k.marks.reactor = [-2, 0, 0]; k.mod('reactor', 'Reactor', -2, 0, 0, 1); k.mod('radiator', 'Radiator', -4, 0, 6.6, .8); k.mod('drones', 'Push drones', -5.2, 0, 2, 2); };
// the load. Eight drones lie flat on the rock in a ring round the line that goes through its middle, so their push does not turn it. pad: how a drone holds, two plates on the stone at each side, with a bolt through each plate
const pad = (k, S, d, s = 1) => { flat(k, S, d, [1, 0, 0], (g) => g.at(0, 0, 0, (q) => { drone(q, 1); bx(q, -.35, -.25, 0, 1.9, .2, .9, 'dark', M.dark); q.mir((p) => { for (const x of [-.95, .35]) { p.strut([x, .02, .6 - x * .12], [x, -.3, 1.02], .07, 'gold3', G3, 4); bx(p, x, -.36, 1.08, .5, .14, .36, 'hull2'); p.strut([x, -.16, 1.08], [x, -.8, 1.08], .06, 'gun', M.bare, 5); } }); q.exhaust?.(-1.5, 0, 0, .16, 2.4); }, 0, 0, 0, s), .36 * s); };
export const load = (k) => { const S = stone(k, [-30, -7, 3], 9, { seed: 13, shape: [1.2, 1, .9] }); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * U; pad(k, S, [.06, Math.cos(a), Math.sin(a)]); } };
export const out = (k) => dray(k, 1);
export const load4 = (k) => { const S = stone(k, [-31, -7, 3], 9, { seed: 18, shape: [1.15, .92, 1.05] }); for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * U; pad(k, S, [.06, Math.cos(a), Math.sin(a)], 1.36); } };
export const out4 = (k) => usher(k, 1);
