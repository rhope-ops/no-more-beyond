// Perdition's Reach, the tug: what it holds with. Two tendons lie under the keel. They have no hook and no hand: the ends are flat roots, and they grow over the stone.
import { FLESH, PALE, SLICK, STEEL, BONE, BONES, THICK, M, U } from './reach-kit.js';
import { cord } from './reach-c.js';
import { stone } from './tow-rock.js';
const WET = [.14, .02, 0, 4];
// the drive frame with two bells that look 17 degrees to the outside, and the two tendons. s: 1 to starboard, -1 to port
export const tendons = (k, away) => { k.mod('reactor', 'Reactor', -6, 0, 0, .9); k.marks.reactor ??= [-6, 0, 0]; k.cyl(-7, -5.2, .95, .95, 0, 0, 'hull2', M.bare, 'oct'); k.box(-7.2, 0, 0, .5, 1.3, 4.4, ...STEEL);
  for (const s of [1, -1]) { k.mod('tank', 'Tank', -5.8, .1, s * 1.55, .55); k.loft([[-7, .2, .2, .1, s * 1.5], [-6.6, .55, .55, .1, s * 1.5], [-4.5, .55, .55, .1, s * 1.6], [-4, .2, .2, .1, s * 1.6]], 'hex', '#5d5a50', M.hull);
    k.at(-7.7, 0, s * 2, (q) => { q.box(.1, 0, 0, .7, .9, .9, ...STEEL); q.bell(-1, 0, 0, 1.05, { len: 2.1, prof: 'oct' }); }, 0, s * .3); cord(k, [-6.4, .5, s * 1.2], [-8.4, .4, s * 2.2], .16); cord(k, [-6.4, -.4, s * 1.4], [-8.4, -.4, s * 2.3], .14);
    // the tendon: a cord of three strands from the chest to behind the stern, thick where it leaves the bone
    const Z = s * .82, Y = (x) => (x < -7 ? -1.62 : -1.7 - .16 * Math.sin((x + 7) / 9.6 * Math.PI)), xs = [2.4, 0, -2.6, -5.2, -7.6, away ? -9 : -10.2]; for (const [dy, dz, r] of [[0, .16, .34], [.05, -.2, .3], [-.18, 0, .27]]) k.tube(xs.map((x) => [x, Y(x) + dy, Z + dz]), (t) => r * (.75 + .5 * Math.sin(Math.PI * Math.min(1, t * 1.25))), dy < 0 ? PALE : FLESH, SLICK, { n: 9, k: 5 });
    // three long plates of bone over it, each one half under the next, so the furrow closes
    for (const [i, x] of [1.2, -1.7, -4.6].entries()) k.loft([[x - 1.9, .34, .1, -1.98, Z], [x - 1.2, .56, .17, -2.05, Z], [x + 1, .5, .2, -2.02, Z], [x + 1.8, .16, .06, -1.84, Z]], [[1, .5], [.55, -.7], [0, -1], [-.55, -.7], [-1, .5], [0, 1]], THICK[i & 1], BONE, { smooth: false });
    // the root at rest: a flat leaf, folded shut, with the ends of its fingers side by side
    if (!away) for (let i = 0; i < 5; i++) { const z = Z + (i - 2) * .2, l = 1.5 - Math.abs(i - 2) * .22; k.tube([[-9.7, -1.62, Z + (i - 2) * .07], [-10.5, -1.64, z], [-10.2 - l, -1.6, Z + (i - 2) * .13]], (t) => .15 * (1.15 - t), i & 1 ? PALE : FLESH, WET, { n: 5, k: 4 }); } }
  k.mod('gun', 'Tether', -9.6, -1.6, 0, .8); k.mouth?.('tether', -11.7, -1.6, .82, .4, { in: 0, d: [-1, 0, 0] }); };
// the load: the tendons are out, 30 m long and straight. Each one ends in roots that lie in the skin of the rock and go round its side
export const load = (k) => { const S = stone(k, [-41, -1, 0], 9, { seed: 27, shape: [1.1, .95, 1.1] }), at = (a, b, o) => S.on([Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)], o).toArray(), r = (i) => { const q = Math.sin(i * 91.7) * 4375.5; return q - Math.floor(q); };
  for (const s of [1, -1]) { const P = at(.16, s * U / 4, .1), A = [-8.8, -1.62, s * .82], mix = (t) => A.map((v, j) => v + (P[j] - v) * t); k.tube([0, .3, .6, .9, 1].map(mix), (t) => .34 + .22 * t ** 6, PALE, SLICK, { n: 8, k: 6 }); for (const e of [1, -1]) k.tube([0, .2, .4, .6, .8, 1].map((t) => { const m = mix(t); m[1] += e * .24 * Math.cos(t * 9); m[2] += e * .24 * Math.sin(t * 9); return m; }), .17, FLESH, SLICK, { n: 14, k: 4 });
    for (let i = 0; i < 7; i++) { const b0 = s * U / 4, b1 = b0 + (i - 3) * .46, l = .75 + r(i + s * 9) * .75, path = (t, e = 0) => at(.16 + l * t, b0 + (b1 - b0) * Math.min(1, t * 1.8) + e * t + .09 * Math.sin(t * 9 + i * 2), .06); k.tube([0, .12, .25, .4, .55, .7, .85, 1].map((t) => path(t)), (t) => .46 * (1 - t) ** .8 + .05, i & 1 ? PALE : FLESH, WET, { n: 14, k: 5 });
      for (const e of [1, -1]) { const t0 = .3 + .2 * r(i * 3 + e + s), p = (u) => { const t = t0 + u * .42; return at(.16 + l * t, b0 + (b1 - b0) * Math.min(1, t * 1.8) + e * u * .34 + .09 * Math.sin(t * 9 + i * 2), .05); }; k.tube([0, .25, .5, .75, 1].map(p), (t) => .2 * (1 - t) + .03, FLESH, WET, { n: 7, k: 4 }); } } } };
