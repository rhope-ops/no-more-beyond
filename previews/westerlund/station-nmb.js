// No More Beyond, stations. One form in three sizes: a broadhead, the point of a hunting arrow. Two, three or four blades on one core, with a slot in each blade. The ships lie between the blades, behind the armour. Nothing turns: gravity plates carry the floors.
// All lengths are given in u, the distance of a berth from the axis, so the three sizes have the same line. The points of the blades look to -x, the berths to +x. The living port (port-site.js) finds the berths by the dock rings
import { M } from './kit.js';
import * as F from './scale-form.js';
import { SM, NEV, XEN, BLADE, C3, MID, bar, sink } from './parts-nmb.js';
import { BL, blade, cut, lamp, on, frame } from './blade-nmb.js';
import { gallery, lock } from './true-size.js';
const U = Math.PI * 2, { max, min, round } = Math;
// the outline of a blade: the outer part with the edge, and the inner part. The slot lies between them. [x, half thickness, y low, y high]
const OUT = [[-2.3, .015, -.02, .03], [-1.35, .05, .2, .5], [-.6, .085, .56, .94], [.1, .08, 1.02, 1.36], [.62, .045, 1.4, 1.66], [1.02, .006, 1.86, 1.9]];
const IN = [[-1.95, .02, .02, .06], [-1.35, .07, .02, .13], [-.6, .12, .04, .48], [.1, .11, .1, .93], [.4, .05, .72, 1.12]];
const decks = (k, Q, j, x, v, l, n, t, step) => frame(k, Q, j, x, v, l + 1, n * 2.8, t, (q) => q.at(0, t * .07, 0, (p) => gallery(p, l, n, { step })));
// a dock: a collar with six sides, three jaws of scales round a dark mouth, and one violet line. All of it lies behind the place where the bow stops, so the survey of the port finds the place free
const HEX = Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * U), Math.sin(i / 6 * U)]);
const collar = (k, x, y, s) => { (k.info.docks ??= []).push({ p: new k.V(x, y, 0).applyMatrix4(k.m), d: new k.V(1, 0, 0).transformDirection(k.m), s }); k.loft([[x, s * 1.16, s * 1.16, y], [x + s * .3, s * 1.1, s * 1.1, y], [x + s * .42, s * .92, s * .92, y]], HEX, 'hull2', M.hull, { smooth: false }); k.cyl(x + s * .4, x + s * .44, s * .7, s * .7, y, 0, 'dark', M.dark); k.ring(x + s * .43, s * .8, s * .035, s * .02, 'nev', NEV, { y, n: 6 });
  k.at(0, y, 0, (q) => q.radial(6, (p, i) => p.loft([[x - s * .5, s * .5, s * .12, s * 1.2], [x + s * .1, s * .56, s * .16, s * 1.16], [x + s * .46, s * .2, s * .08, s * .98]], [[1, -1], [0, 1], [-1, -1]], i % 3 === 1 ? XEN.col : 'hull', i % 3 === 1 ? XEN.mat : SM, { smooth: false }), U / 12)); };
// the size of a real thing on a face of a blade: a gallery is l metres long and has n decks
const build = (o) => (k) => { const { u, n, core, seed } = o, by = (S) => S.map((q) => q.map((v) => v * u)), A = by(OUT), B = by(IN), Q = cut(A), P = cut(B), t = max(.5, u * .006), X = .12 * u, turn = U / n, sides = n * 2;
  // the core: a long spindle, closed. Its rear end is the hall where goods are weighed, with the only large window
  const C = [[-2.05, .02], [-1.2, .13], [-.3, core], [.02, core], [.1, core * .84]].map(([x, r]) => [x * u, r * u, r * u]), prof = Array.from({ length: sides }, (_, i) => { const a = (i + .5) / sides * U, r = i % 2 ? 1 : 1; return [Math.sin(a) * r, Math.cos(a) * r]; }).reverse();
  k.loft(C, prof, 'hull', SM, { smooth: false }); k.loft([[.1 * u, core * .8 * u, core * .8 * u], [.105 * u, core * .8 * u, core * .8 * u]], prof, 'glassy', M.glass); for (let i = -3; i <= 3; i++) bar(k, .108 * u, i * core * .2 * u, 0, .01 * u, core * .035 * u, core * 1.1 * u * Math.cos(i * .36), 'window', [.2, 0, .8, 0]); k.ring(.1 * u, core * .8 * u, .012 * u, .02 * u, 'nev', NEV, { n: sides });
  k.mod('reactor', 'Reactor', -.75 * u, 0, 0, core * .8 * u); k.marks.reactor = [-.75 * u, 0, 0]; k.mod('crew', 'Crew quarters', -.1 * u, 0, 0, core * u); k.marks.bridge = [.1 * u, core * .4 * u, 0]; k.sensor(-.12 * u, core * (n === 4 ? .9 : .62) * u, 0, core * .5 * u, {});
  k.radial(n, (q0, i) => q0.sec(`Blade ${i + 1}`, [-.2 * u, core * u * Math.cos(i * turn), core * u * Math.sin(i * turn)], [0, Math.cos(i * turn), Math.sin(i * turn)], (q) => {
    blade(q, A, [-1.35, -.6, .1].map((x) => x * u)); blade(q, B, [-.6].map((x) => x * u), { col: '#c4c5c0' });
    F.line(q, Q, BL, 0, A[0][0], .95 * u, .004 * u, max(.12, .0045 * u)); // the one saffron line: the edge
    // the slot: dark ribs across it, and one line of light on each side
    for (const x of [-1.1, -.72, -.34, .04, .3]) { const f = (S) => { let j = 0; while (j < S.length - 2 && x > S[j + 1][0]) j++; const a = S[j], b = S[j + 1], s = (x - a[0]) / (b[0] - a[0]); return a.map((v, z) => v + (b[z] - v) * s); }, a = f(IN), b = f(OUT); q.loft([[(x - .025) * u, .03 * u, (b[2] - a[3]) * .6 * u, (a[3] + b[2]) / 2 * u], [(x + .025) * u, .03 * u, (b[2] - a[3]) * .6 * u, (a[3] + b[2]) / 2 * u]], [[1, 1], [-1, 1], [-1, -1], [1, -1]], 'dark', M.bare); }
    q.mir((p) => { lamp(p, [-1.3 * u, .17 * u, .03 * u], [-.6 * u, .52 * u, .045 * u], .004 * u); lamp(p, [-.6 * u, .52 * u, .045 * u], [.1 * u, .975 * u, .045 * u], .004 * u); lamp(p, [.1 * u, .975 * u, .045 * u], [.38 * u, 1.16 * u, .03 * u], .004 * u); });
    // where people live and work: rows of windows with the size of real windows. A large station has many, a small one has few
    for (const j of [1, 5]) for (const [x, v, l, d] of o.decks) decks(q, Q, j, x * u, v, l, d, t, o.step); for (const j of [2, 4]) for (const [x, v, l, d] of o.low) decks(q, Q, j, x * u, v, l, d, t, o.step); for (const j of [1, 5]) for (const [x, v, l, d] of o.halls) decks(q, P, j, x * u, v, l, d, t, o.step);
    for (const j of [1, 5]) for (const [x, v] of o.locks) frame(q, P, j, x * u, v, 6.4, 3, t, (w) => w.at(-1, t * .07, 0, lock));
    // scales over the root: some of them are not ours. The long ones behind are the radiators
    for (const j of [2, 4]) { F.scales(q, P, BL, j, -1.3 * u, .05 * u, { d: .17 * u, w: .2 * u, t: .014 * u, glow: .12, mat: SM, tone: (x, v) => (q.r() < .3 ? XEN : null) }); }
    q.mod('radiator', 'Radiator', -.95 * u, .3 * u, 0, .2 * u); for (const j of [1, 5]) F.scales(q, Q, BL, j, -1.75 * u, -.95 * u, { ...BLADE, d: .17 * u, t: .012 * u, cols: C3, lift: .035 * u, tone: MID });
    // guns: closed, each one is a plate more in the face
    for (const [j, x, v, s] of o.rails) frame(q, Q, j, x * u, v, s * 5.4, s, t, (w) => sink(w, -1.2 * s, 0, 0, s, 'rail', { from: i * .06, up: .1, turn: j > 3 ? -.05 : .05, amp: .06 })); for (const [j, x, v, s] of o.guards) on(q, Q, j, x * u, v, (w) => sink(w, 0, 0, 0, s, 'guard', { rise: .7, amp: 1.2 }), t);
    if (o.shield) q.mir((p) => on(p, P, 5, -.02 * u, .3, (w) => w.shield(0, 0, 0, o.shield), t)); }, { tear: 1, dist: u * 1.4 }));
  // the docks, one between each two blades: a small blade with a cut end. The ship lies with its bow on that end (port-site.js)
  const D = by([[-1.5, .02, .1, .2], [-.8, .09, .1, .5], [-.12, .17, .3, 1.12], [.08, .17, .72, 1.2], [.12, .15, .8, 1.17]]), d = o.ring; k.radial(n, (q, i) => { const G = blade(q, D, [-.8 * u, -.12 * u], {}); collar(q, X, u, d);
    q.mir((p) => { lamp(p, [-.7 * u, .57 * u, .1 * u], [X, .98 * u, .165 * u], .005 * u); }); for (const j of [1, 5]) for (const [x, v, l, e] of o.piers) decks(q, G, j, x * u, v, l, e, t, o.step);
    // sealed containers, each one in its own well in the foot of the dock. The machines take them from here
    q.mir((p, s) => p.at(0, 0, 0, (w) => { const c = o.box, m = o.wells; for (let a = 0; a < m; a++) for (const b of [0, 1]) on(w, G, 4, (-.62 + a * .46 / m) * u, .3 + b * .36, (z) => { bar(z, 0, .1, 0, c * 2.7, t, c * 1.25, 'dark', M.dark); bar(z, 0, c * .3, 0, c * 2.4, c * .75, c, ['c1', 'c4', 'c5', 'c2', 'c3'][(a * 3 + b * 2 + i + (s > 0)) % 5], M.box); }); }));
    q.box(-.1 * u, .22 * u, 0, .3 * u, .3 * u, .05 * u, 'hull2', M.bare, { bevel: .004 * u }); }, turn / 2);
  k.info.cans = 1; k.info.sealed = true; };
export const stationsP = {
  station1: ['Point of Sale', 'Outpost: two blades on one core, and a crew of thirty. A ship lies on each side, and the price is not open to talk', build({ u: 92, n: 2, core: .3, ring: 10, box: 3.2, wells: 4, decks: [[-.05, .55, 26, 2], [.35, .5, 14, 1]], low: [], halls: [[-.25, .5, 24, 2]], locks: [[.12, .5]], piers: [[-.35, .55, 20, 1]], rails: [[1, -.45, .5, 3.6], [5, -.45, .5, 3.6]], guards: [[1, .62, .4, 2.6], [5, .62, .4, 2.6]] })],
  station2: ['Terms and Conditions', 'Base: three blades. Rare goods go in at the core, and credits go out. Nobody asks where the scales come from', build({ u: 284, n: 3, core: .24, ring: 26, box: 7, wells: 6, decks: [[-.3, .62, 60, 4], [.02, .4, 74, 5], [.4, .5, 44, 3]], low: [[-.2, .5, 50, 2]], halls: [[-.42, .5, 40, 3], [-.1, .4, 70, 5]], locks: [[.16, .3], [.16, .6]], piers: [[-.5, .55, 40, 3], [-.12, .5, 46, 4]], rails: [[1, -.72, .5, 9], [5, -.72, .5, 9]], guards: [[1, .72, .5, 5], [5, .72, .5, 5], [1, -.1, .8, 5], [5, -.1, .8, 5]], shield: 12 })],
  station3: ['Controlling Interest', 'City: four blades, two and a half kilometres long. Ninety thousand people were born here, and none of them has seen a sky', build({ u: 780, n: 4, core: .26, ring: 58, box: 13, wells: 8, decks: [[-.48, .6, 110, 7], [-.22, .34, 150, 8], [.0, .62, 170, 9], [.28, .38, 150, 8], [.52, .55, 90, 6]], low: [[-.35, .5, 130, 5], [.05, .5, 150, 6]], halls: [[-.5, .5, 120, 7], [-.22, .35, 150, 9], [-.02, .62, 130, 9]], locks: [[.16, .25], [.16, .5], [.22, .7]], piers: [[-.56, .55, 120, 6], [-.26, .4, 150, 8], [-.04, .6, 90, 8]], step: 7, rails: [[1, -.8, .5, 20], [5, -.8, .5, 20], [1, .42, .75, 16], [5, .42, .75, 16]], guards: [[1, .75, .4, 11], [5, .75, .4, 11], [1, -.12, .85, 11], [5, -.12, .85, 11]], shield: 26 })],
};
