// No More Beyond and the Congress, new ships of the own list (docs/reviews/2026-12-28-own-ships/GAPS.md).
import { M } from './kit.js';
import * as F from './scale-form.js';
import { CER, SM, NEV, XEN, bar, sink, beams, free } from './parts-nmb.js';
import { stern, visor, eyes, jet } from './new-nmb-craft.js';
import { star, trim, up, side, hull, engine, put } from './star-cng.js';
const U = Math.PI * 2, T = F.TRI, B0 = { bevel: 0 };

// ---- 20. the courier, 40 m. What they sell fits in one box, and the box is worth more than the ship. So you see it: it hangs between three beams, sealed, and all the rest is engine
const courier = (k) => {
  const S = [[6.6, 2.05, 0], [11.5, 1.66, 0], [20, .06, 0]], D = [[-15.6, 1.9, 0], [-10.6, 2.75, 0], [-6.4, 2.35, 0]], d = 1.7, sc = { d, w: 1.8, t: .14, glow: .35, mat: CER }, eye = eyes(S, 12, 15.4, d);
  F.hull(k, S, T); for (const j of [1, 5]) F.scales(k, S, T, j, 6.6, 19.6, { ...sc, mask: [eye(j)] }); visor(k, S, 12, 15.4, .12); F.scales(k, S, T, 3, 6.6, 19.6, { ...sc, d: 2.6, w: 3 }); F.ridge(k, S, T, 0, 6.6, 10.6, { d: 2.3, t: .08, w: .44 }); F.ridge(k, S, T, 0, 15.4, 19.6, { d: 2.3, t: .07, w: .36 }); for (const e of [2, 4]) F.ridge(k, S, T, e, 6.6, 19.4, { d: 2.3, t: .08, w: .44 }); k.loft([[18.8, .34, .34], [20.4, .02, .02]], T, 'hull', CER, { smooth: false }); k.mir((q) => F.line(q, S, T, 4, 6.8, 18.8, .12, .045)); k.marks.bridge = [13, .8, 0];
  // the box: black, with a saffron seal on each side. Six claws hold it, and the violet light is the lock. It opens for one hand only
  beams(k, -7.6, 8.4, 2.32, 2.02, 1.2); for (const [x, r] of [[-6.2, 2.3], [6.5, 2]]) { k.loft([[x - .12, r * .92, r * .92], [x + .12, r * .92, r * .92]], T, 'dark', M.dark, { smooth: false }); k.radial(3, (q) => bar(q, x, r * .72, 0, .3, .1, r * .9, 'nev', NEV), U / 6); }
  k.loft([[-4.5, 1.02, 1.02], [-4.1, 1.24, 1.24], [4.1, 1.24, 1.24], [4.5, 1.02, 1.02]], 'hex', '#191b20', [.3, .55, 0, 1], { smooth: false }); for (const x of [-3, 0, 3]) k.loft([[x - .16, 1.31, 1.31], [x + .16, 1.31, 1.31]], 'hex', x ? '#4a4f57' : 'trim', x ? M.bare : M.plain, { smooth: false }); for (const x of [-4.52, 4.52]) k.loft([[x - .02, .66, .66], [x + .02, .66, .66]], 'hex', 'nev', NEV, { smooth: false });
  k.radial(6, (q) => { q.box(1.5, 1.1, 0, .9, .1, .5, 'trim', M.plain, B0); q.box(1.5, 1.14, 0, .5, .08, .1, '#191b20', M.plain, B0); }, U / 12); for (const x of [-3, 3]) F.jaw(k, x, 1.3, 2.3, .8); for (const e of [-1, 1]) k.strut([e * 4.5, 0, 0], [e * 6.4, 0, 0], .34, 'hull2', M.bare, 8); k.mod('store', 'Sealed vault', 0, 0, 0, 1.4);
  // engine for three times this ship, and two small ones that turn, so that nobody blocks its way
  stern(k, D, { d, top: [-20.4, 6.4], side: [-19.8, 6.9] }); k.mir((q) => { q.strut([7.6, -.5, 1.5], [7.4, -.7, 2.6], .16, 'hull2', M.bare, 6); q.track(7.4, -.7, 2.9, (g) => { g.loft([[-.7, .4, .4], [.3, .42, .42], [1.1, .06, .06]], T, 'hull', CER, { smooth: false }); g.loft([[-.2, .45, .45], [-.05, .45, .45]], T, 'nev', NEV, { smooth: false }); g.bell(-.6, 0, 0, .34, { len: .8 }); }, { amp: .5, slow: true }); }); F.seat(k, S, T, 3, 9.6, .5, (q) => sink(q, 0, 0, 0, .7, 'guard', { amp: .8 }), .12); k.sensor?.(9, 3.2, 0, .7); for (const z of [-1, 1]) { jet(k, 16.4, -.5, z * .92, 1.2); jet(k, -8.6, -.9, z * 3.0, 1.2); }
};
export const nmb = { o16: ['Signed For', 'Courier: one box and a very large engine. Do not ask what is in the box. It is on the invoice', courier] };

// ---- 21. the escort of the Congress, 240 m tall. Many minds fly as one ship, and one electric pulse can cut the thread between them. This star holds the thread. Its four arms are thin, because they are antennas, and the slits in them shine while it speaks
const keeper = (k) => { const C = star(120, 92, 25, [.13, .15]), t = trim(C, .5), slit = (a, b, w, name) => ({ kind: 'pane', a, b, w, deep: 3, name });
  hull(k, C, .3, { front: [slit([28, 0], [104, 0], 1.15, 'Link, upper and lower'), slit([0, 24], [0, 78], 1.05, 'Link, left and right'), ...t.jets], back: [engine(up(C, .4, 17), up(C, .4, 78), 1.35, 8, 52), engine(side(C, .4, 20), side(C, .4, 60), 1.2, 8, 46), ...t.jets] }); put(k, [['bridge', 'Mind core', 7, 0, 10], ['reactor', 'Reactor', -10, 0, 9], ['drive', 'Swivel engine', -16, 0, 12]]); };
export const cng = { o17: ['Voice Vote', 'Escort: it holds the thread between many minds. Kill it first, and the others are alone', keeper] };
