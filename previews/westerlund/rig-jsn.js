// Jovian Systems Navy: a black slab. Set P waits for a Yes. The form is that of a fleet file.
// Shut, it is one square block without a mark on it, and that is how it flies. When it touches down, the lid lifts, four flat legs swing out of the gap and unfold, and the tools come after them. Nothing hangs outside that is not in use.
// A person works it, no robot: a cybernetic pilot who lies sealed in the lid and is wired to it, so there is no window and no lever. Each leg and tool is a limb of that person.
import { pal, look as base } from './fleet-jsn.js';
import { M } from './kit.js';
import { U, C8, C12, SQ, link, rod, bar, disc, pin, bottle } from './rig-kit.js';
export { pal }; export const look = { ...base, panel: .9 };
export const langs = { P: ['Slabs', 'One black block that opens. Legs, cutter and catch tray lie folded in the gap between the lid and the base.'] };
const K = [.4, .45, 0, 0], S = [.5, .4, 0, 0], EDGE = [.3, .6, 0, 0], LIT = [.3, 0, .55, 0], ROD = [.16, 1, 0, 0], L = 2.9, W = 2.2, D = U / 360;
// heights, before the shift that brings the pads to y = 0: base B0..B1, gap B1..G1 when shut, lid G1..T1
const B0 = .72, B1 = .98, G1 = 1.3, T1 = 1.84, UP = .4, DOWN = -.069, PIN = '#6a7480';
const strips = (q, y, s) => { const b = .018; for (const z of [-1, 1]) bar(q, 0, y - s * b * .45, z * (W / 2 - b * .4), L - .03, b, b, PIN, EDGE); for (const x of [-1, 1]) bar(q, x * (L / 2 - b * .4), y - s * b * .45, 0, b, b, W - .03, PIN, EDGE); };
const posts = (q, y0, y1) => { for (const x of [-1, 1]) for (const z of [-1, 1]) bar(q, x * (L / 2 - .008), (y0 + y1) / 2, z * (W / 2 - .008), .018, y1 - y0, .018, PIN, EDGE); };
// one leg, built folded, for the corner +x +z. The thigh turns out about an upright axle, the shin drops, and last the pad turns level
const leg = (k) => { const z = .85, X = 1.3, e = .12; rod(k, [X, B1, z], [X, 1.27, z], .06, 'hull2', S, .06, C12); k.box(X, B1 + .02, z, .2, .04, .22, 'hull2', S, { bevel: .01 });
  k.open({ at: [X, 0, z], axis: [0, 1, 0], ang: 142 * D, from: .25, to: .6 }, (a) => { a.box(X, 1.205, z, .2, .1, .2, 'hull', K, { bevel: .02 }); a.box((X + e) / 2 - .02, 1.205, z, X - e - .1, .095, .19, 'hull', K, { bevel: .012 }); bar(a, (X + e) / 2, 1.205, z + .097, .8, .012, .006, 'fold', LIT); pin(a, [e, 1.13, z], .05, .1, 'hull2', 'dark'); for (const s of [-1, 1]) bar(a, e, 1.165, z + s * .075, .1, .07, .03, 'hull2', S);
    a.open({ at: [e, 1.13, z], axis: [0, 0, 1], ang: -96 * D, from: .55, to: .85 }, (b) => { link(b, [e - .03, 1.12, z], [1.15, 1.075, z], [[0, .055, .04], [.08, .075, .045], [.8, .075, .042], [1, .05, .03]], 'hull', K); rod(b, [e + .2, 1.075, z], [.86, 1.055, z], .016, '#8d949c', ROD); for (const s of [e + .2, .86]) bar(b, s, 1.07, z, .05, .05, .06, 'hull2', S); pin(b, [1.14, 1.05, z], .034, .06, 'hull2', 0);
      b.open({ at: [1.14, 1.05, z], axis: [0, 0, 1], ang: 96 * D, from: .7, to: .95 }, (c) => { c.box(1.0, 1.012, z, .34, .03, .3, 'hull', K, { bevel: .006 }); for (let i = 0; i < 6; i++) bar(c, .865 + i * .054, .996, z, .036, .008, .27, 'dark', M.dark); bar(c, 1.0, 1.012, z + .151, .28, .006, .005, 'fold', LIT); bar(c, 1.12, 1.035, z, .07, .035, .09, 'hull2', S); }); }); }); };
const chassis = (k, fn, lid) => k.at(0, DOWN, 0, (q) => {
  k.mod('reactor', 'Power cell', -.9, 1.55, 0, .4); k.marks.reactor = [-.9, 1.5, 0]; k.marks.bridge = [.2, 1.5, 0];
  q.box(0, (B0 + B1) / 2, 0, L, B1 - B0, W, 'hull', K, { bevel: .008 }); strips(q, B0, -1); posts(q, B0 + .01, B1); for (let i = 0; i < 15; i++) bar(q, -1.12 + i * .16, B1 + .008, 0, .03, .03, 1.0, 'rad', S);
  for (const x of [-1.34, 1.34]) for (const z of [-.58, .58]) rod(q, [x, B1, z], [x, G1 + UP + .05, z], .035, '#8d949c', ROD);
  q.mir((a) => { leg(a); a.at(0, 0, 0, leg, 0, 0, 0, [-1, 1, 1]); }); fn(q);
  q.open({ slide: [0, UP, 0], from: 0, to: .3 }, (p) => { p.box(0, (G1 + T1) / 2, 0, L, T1 - G1, W, 'hull', K, { bevel: .008 }); for (const z of [-1, 1]) bar(p, 0, (B1 + G1) / 2 + .003, z * (W / 2 - .02), L, G1 - B1 - .004, .04, 'hull', K); for (const x of [-1, 1]) bar(p, x * (L / 2 - .02), (B1 + G1) / 2 + .003, 0, .04, G1 - B1 - .004, W - .08, 'hull', K); strips(p, T1, 1); posts(p, B1 + .004, T1 - .01);
    for (const x of [-1.34, 1.34]) for (const z of [-.58, .58]) rod(p, [x, G1 - .22, z], [x, G1 + .02, z], .05, 'hull2', S, .05, C8); for (const z of [-.62, .62]) bar(p, 0, G1 - .004, z, 2.3, .008, .014, 'window', [.3, 0, .8, 0]); // light for the work, only in the gap
    // the cradle of the pilot shows from below as one long sealed tray with the trunk lines of the nerves
    p.loft([[-1.1, .16, .02, G1 - .01], [-1.0, .22, .035, G1 - .02], [.9, .22, .035, G1 - .02], [1.0, .16, .02, G1 - .01]], SQ, 'hull2', S); for (const z of [-.12, -.04, .04, .12]) bar(p, 0, G1 - .06, z, 1.7, .012, .022, 'dark', M.dark);
    // drive: one slit across the whole back, and the slits of the cold side above it
    bar(p, -L / 2 - .001, 1.44, 0, .01, .07, 1.96, 'void', M.void); bar(p, -L / 2 - .006, 1.44, 0, .008, .018, 1.9, 'engine', M.glow); for (const z of [-.75, -.25, .25, .75]) (p.info.jets ??= []).push({ p: new p.V(-L / 2 - .02, 1.44, z).applyMatrix4(p.m).toArray(), d: [-1, 0, 0], r: .05 }); for (let i = 0; i < 6; i++) bar(p, -L / 2 - .001, 1.6 + i * .032, 0, .006, .012, 1.7, 'void', M.void); lid?.(p); });
});
export const models = { P: {
  rig1: ['Quiet Bench', 'Mining rig. Shut: a black block, 2.9 x 2.2 x 1.1 m, that flies. Open: four flat legs, a laser on a slide, two holding forks and a tray for the ore. The pilot lies sealed in the lid and is wired to it', (k) => chassis(k, (q) => {
    // the cutter: one square case. It slides out through the front of the gap, then bows to the rock
    q.box(.2, B1 + .025, 0, 2.2, .03, .2, 'hull2', S, { bevel: .006 }); q.open({ slide: [.95, 0, 0], from: .35, to: .75 }, (a) => { a.box(.3, 1.045, 0, 1.5, .05, .17, 'hull2', S, { bevel: .01 }); pin(a, [1.0, 1.12, 0], .045, .1, 'hull2', 'dark'); bar(a, 1.0, 1.08, 0, .1, .06, .16, 'hull2', S);
      a.open({ at: [1.0, 1.12, 0], axis: [0, 0, 1], ang: -.4, from: .7, to: .95 }, (b) => { b.mod('gun', 'Mining laser', 1.1, 1.15, 0, .3); b.box(.98, 1.155, 0, .66, .15, .2, 'hull', K, { bevel: .01 }); for (const y of [-1, 1]) bar(b, 1.36, 1.155 + y * .062, 0, .12, .02, .2, 'hull', K); for (const z of [-1, 1]) bar(b, 1.36, 1.155, z * .09, .12, .11, .02, 'hull', K); for (const z of [-1, 1]) bar(b, 1.0, 1.155, z * .1015, .55, .008, .004, 'fold', LIT); disc(b, 1.315, 1.155, 0, .048, 'lens', M.glass, C12); b.mouth('cut', 1.32, 1.155, 0, .045); for (let i = 0; i < 5; i++) bar(b, .74 + i * .06, 1.232, 0, .02, .012, .16, 'dark', M.dark); }); });
    // forks: two flat bars with sticky pads that hold the piece while it is cut
    q.mir((m) => { bar(m, .3, B1 + .025, .42, 2.0, .03, .12, 'hull2', S); m.open({ slide: [.8, 0, 0], from: .4, to: .85 }, (a) => { a.box(.6, 1.04, .42, 1.5, .045, .11, 'hull', K, { bevel: .008 }); a.box(1.27, 1.1, .42, .24, .1, .06, 'hull', K, { bevel: .008 }); bar(a, 1.27, 1.1, .386, .2, .08, .012, 'dark', M.dark); bar(a, .6, 1.04, .477, 1.2, .006, .004, 'fold', LIT); }); });
    // the tray: a drawer in the base
    q.open({ slide: [.86, 0, 0], from: .45, to: .9 }, (a) => { a.box(L / 2 - .028, .85, 0, .05, .2, 1.3, 'hull', K, { bevel: .004 }); bar(a, .95, .775, 0, 1.0, .03, 1.24, 'hull2', S); for (const z of [-1, 1]) bar(a, .95, .84, z * .61, 1.0, .15, .025, 'hull2', S); bar(a, .46, .84, 0, .03, .15, 1.2, 'hull2', S); for (let i = 0; i < 9; i++) bar(a, .6 + i * .09, .793, 0, .03, .01, 1.1, 'dark', M.dark); for (const [x, z, l, w] of [[.86, -.36, .3, .28], [1.18, -.3, .22, .3], [1.05, .22, .34, .3], [.72, .3, .18, .26]]) a.rock(x, .86, z, Math.min(l, w) * .42, 'ore'); });
  })],
  rig2: ['Soft Landing', 'Boarding rig, the same block of 2.9 x 2.2 x 1.1 m. A square seal comes out of the base and closes on the hull; four small cutters inside it open the plate, and sleeping gas goes in. No sound and no dead. The plate that rises from the lid blinds the sensors round it', (k) => chassis(k, (q) => {
    // two square collars, one in the other. The lower lip is soft
    const ring = (p, y0, y1, s, t, col = 'hull') => { for (const e of [-1, 1]) { bar(p, 0, (y0 + y1) / 2, e * (s - t / 2), s * 2, y1 - y0, t, col, K); bar(p, e * (s - t / 2), (y0 + y1) / 2, 0, t, y1 - y0, s * 2 - t * 2, col, K); } }; ring(q, B0 - .012, B0 + .02, .68, .06, 'hull2');
    q.open({ slide: [0, -.34, 0], from: .75, to: .9 }, (a) => { ring(a, B0 - .008, 1.09, .61, .045); a.open({ slide: [0, -.311, 0], from: .85, to: 1 }, (b) => { ring(b, B0, 1.08, .56, .045); ring(b, B0, B0 + .035, .565, .075, 'dark'); b.mod('gun', 'Mining laser', 0, .95, 0, .4); b.box(0, 1.04, 0, 1.06, .05, .2, 'hull2', S, { bevel: .008 }); bar(b, 0, 1.04, 0, .2, .05, 1.06, 'hull2', S); bar(b, 0, 1.0, 0, .26, .06, .26, 'hull2', S);
      for (const [x, z] of [[.4, 0], [-.4, 0], [0, .4], [0, -.4]]) b.at(x, 1.02, z, (p) => { p.loft([[0, .05, .05], [.12, .05, .05]], C8, 'hull', K); disc(p, .121, 0, 0, .036, 'lens', M.glass); p.mouth('cut', .124, 0, 0, .034); }, 0, 0, -U / 4); for (const s of [-1, 1]) rod(b, [s * .08, .97, .06], [s * .08, .9, .06], .02, 'hull2', S); }); });
    // the gas: four bottles in the gap, two in front and two behind
    for (const x of [-1.0, -.78, .78, 1.0]) { q.at(x, B1 + .13, 0, (p) => bottle(p, 0, 0, 0, .085, .66, 'tank', K), 0, U / 4); for (const z of [-.2, .2]) bar(q, x, B1 + .03, z, .1, .06, .05, 'hull2', S); }
  }, (p) => { // the blinder: a flat plate that rises from the lid
    p.box(.5, T1 - .017, 0, .72, .028, .72, 'hull2', S, { bevel: .004 }); p.open({ slide: [0, .2, 0], from: .6, to: .9 }, (a) => { a.box(.5, T1 - .021, 0, .68, .036, .68, 'hull', K, { bevel: .006 }); rod(a, [.5, T1 - .24, 0], [.5, T1 - .02, 0], .07, '#8d949c', ROD); for (let i = 0; i < 9; i++) bar(a, .5 + (i - 4) * .066, T1 - .03, 0, .02, .012, .6, 'fold', LIT); }); })],
} };
