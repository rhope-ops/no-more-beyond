// Jovian Systems Navy, round 2. A black slab tells you nothing. Everything that could name the ship is behind a door.
import { waits } from './draft.js';
import { relief } from './draft-jsn.js';
import { fits } from './gun-fit.js';
import { lean } from './lean.js';
import { M } from './kit.js';
import { cut } from './slab-jsn.js';
import { guide, holds } from './yard.js';
import { parked, push, blade as blades, blade2 } from './tug-jsn.js';
export const pal = { arms: 'jsn', suit: '#8f959c', ore: '#3a3430', hull: '#1b1e24', hull2: '#282c33', dark: '#08090b', trim: '#30343a', rad: '#15171a', tank: '#1a1d21', truss: '#24272c', window: '#cfe2ff', bay: '#d8e6ff', engine: '#dfe9ff', fold: '#b8d4ff', beacon: '#cfe2ff', lens: '#3a5a8a', hot: '#3a1c14', gun: '#4a4f57', c1: '#1d2025', c2: '#24272c', c3: '#1d2025' };
export const look = { plate: .45, wear: .02, haz: '#3a3f46', iri: '#141a26', plume: '#cfe0ff', panel: 22, rim: '#35425c' };
const U = Math.PI * 2, SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]], B = [.4, .45, 0, 1], S = [.32, .5, 0, 0];
const slab = (k, x, y, z, l, h, w, o) => k.box(x, y, z, l, h, w, 'hull', B, { bevel: Math.min(l, h, w) * .02, ...o });
// a weapon bay: a raised well with guide rails, two doors on hinges at its long edges, and a deck that lifts the gun to the lip
const liftBay = (k, x, y, z, l, w, d, fn, o = {}) => k.at(x, y, z, (q) => { const t = Math.max(.25, l * .008), f = o.from ?? 0, h = Math.max(t * 3, Math.min(d * .2, w * .12)), e = Math.max(t, w * .035); q.box(0, t * .3, 0, l * .96, t * .4, w * .96, 'void', M.void, { bevel: .01 });
  for (const s of [-1, 1]) { q.box(0, h * .5, s * (w * .5 + e * .5), l * 1.06, h, e, 'hull2', B, { bevel: e * .15 }); q.box(s * (l * .5 + e * .5), h * .5, 0, e, h, w * .99, 'hull2', B, { bevel: e * .15 }); q.box(0, h * .62, s * w * .492, l * .94, h * .1, e * .3, 'fold', [1, 0, .8, 0], { bevel: .01 }); for (const x of [-.3, 0, .3]) q.box(x * l, h * .22, s * w * .488, l * .08, h * .14, e * .3, 'window', M.glow, { bevel: .01 }); for (const x of [-.44, 0, .44]) q.cyl(x * l - e, x * l + e, e * .6, e * .6, h * 1.02, s * w * .53, 'dark', M.dark, 'oct'); for (const x of [-.44, .44]) q.box(x * l, h * .5, s * w * .46, e * .8, h, e * .8, 'trim', M.bare, { bevel: .01 }); }
  for (const s of [-1, 1]) q.open({ ang: s * 1.95, axis: [1, 0, 0], at: [0, h * 1.02, s * w * .53], from: f, to: f + .4 }, (g) => { g.box(0, h + t * .6, s * w * .265, l * 1.04, t * 1.2, w * .53, 'hull', B, { bevel: t * .2 }); g.box(0, h - t * .1, s * w * .27, l * .9, t * .3, w * .42, 'dark', M.dark, { bevel: .01 }); for (const x of [-.3, .3]) g.box(x * l, h - t * .4, s * w * .28, e, t * .4, w * .46, 'trim', M.bare, { bevel: .01 }); });
  q.open({ slide: [0, d + h, 0], from: f + .4, to: Math.min(1, f + .9) }, (g) => { g.box(0, -d - e * .5, 0, l * .9, e, w * .88, 'trim', M.haz, { bevel: .01 }); g.box(0, -d * 1.42, 0, l * .3, d * .84, w * .4, 'hull2', B); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * l * .36, -d * 1.5, z * w * .34, e, d, e, 'trim', M.bare, { bevel: .01 }); g.at(0, -d, 0, fn); }); }, o.rx || 0, o.ry || 0, o.rz || 0);
// the hatch: the lift bay above, or flat doors for each model that waits (the last lines of this file)
const hatch = (k, x, y, z, l, w, d, fn, o = {}) => (k.old ? flush : liftBay)(k, x, y, z, l, w, d, fn, o);
// a weapon behind two flush doors. It is built below the surface and rises when the ship decides to fight. d = depth it needs
const flush = (k, x, y, z, l, w, d, fn, o = {}) => k.at(x, y, z, (q) => { const t = Math.max(.25, l * .008), f = o.from ?? 0; q.box(0, t * .4, 0, l * .98, t * .5, w * .98, 'void', M.void, { bevel: .01 }); q.mir((p) => { p.box(0, t * .9, w * .47, l * .94, t * .3, w * .012, 'fold', [1, 0, .8, 0], { bevel: .01 }); p.open({ slide: [0, 0, w * .52], from: f, to: f + .4 }, (g) => g.box(0, t * 1.4, w * .25, l * 1.02, t, w * .505, 'hull', B, { bevel: t * .2 })); }); q.open({ slide: [0, d + t, 0], from: f + .35, to: Math.min(1, f + .85) }, (g) => { g.box(0, -d * 1.42, 0, l * .3, d * .9, w * .4, 'hull2', B); g.at(0, -d, 0, fn); }); }, o.rx || 0, o.ry || 0, o.rz || 0);
const slit = (k, x, y, z, w, h) => { k.box(x + h * .4, y, z, h * 1.4, h * 1.7, w * 1.06, 'dark', M.dark, { bevel: h * .1 }); k.box(x - h * .32, y, z, h * .1, h * .8, w * .96, 'engine', M.glow, { bevel: .02 }); const n = Math.max(1, Math.round(w / h / 2)); for (let i = 0; i < n; i++) k.exhaust(x - h * .3, y, z + (i - (n - 1) / 2) * w / n, h * .75, w / n / h * .6); };
// gravity ring in a hole cut right through a slab. Two flush bars across the hole hold its axle. half = half the thickness of the slab; face: the axis that the ring turns about
const well = (k, R, t, g, half, way = 1, face = 'y', o = {}) => k.at(0, 0, 0, (q) => { q.spin(0, R, g, (p) => { p.ring(0, R, t, t * .8, 'hull', S, { n: 96 }); p.ring(0, R + t * .9, t * .16, t * .3, 'hull2', B, { n: 96 }); p.radial(3, (w) => { w.at(0, 0, 0, (v) => v.box(R * .5, 0, 0, R * .98, t * .3, t * .5, 'hull2', B), 0, 0, U / 4); w.box(0, R - t * 1.02, 0, t * .5, t * .08, R * .5, 'window', [.3, 0, .7, 0], { bevel: .01 }); }); p.cyl(-t * .7, t * .7, t * 1.1, t * 1.1, 0, 0, 'hull', S); }, way); if (o.bars !== 0) for (const e of [-1, 1]) q.box(e * (half - t * .22), 0, 0, t * .4, t * .9, (R + t) * 2.52, 'hull', B); if (o.axle !== 0) q.cyl(-half + t * .1, half - t * .1, t * .5, t * .5, 0, 0, 'hull2', B, 'box'); }, 0, face === 'z' ? -U / 4 : 0, face === 'y' ? U / 4 : 0);
// upright line of engine light on the back end of a slab that stands on its edge
const tall = (k, x, y, z, h, w) => k.at(x, y, z, (q) => slit(q, 0, 0, 0, h, w), U / 4);
const shard = (k, a, b, w, h, o = {}) => { k.loft(a < b ? [[a, w, h], [b, w * .02, h * .02]] : [[b, w * (o.end ?? .3), h * (o.end ?? .3)], [a, w, h]], SQ.map(([p, q]) => [p * q > 0 ? p : 0, p * q > 0 ? 0 : q]), 'hull', B); };
const blade = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // four-sided cross-section, edge outward
const facet = (k, secs) => k.loft(secs.map(([x, w, h]) => [x, w, h]), blade, 'hull', B, { smooth: false });
const half = (k, secs) => k.loft(secs.map(([x, w, h]) => [x, w, h]), [[1, 0], [0, 1], [-1, 0]], 'hull', B, { smooth: false }); // the upper half of a blade, flat below
const G = (fn) => (k) => { const h = k.pal; k.pal = { ...h, hull: h.gun, hull2: '#33373d' }; fn(k); k.pal = h; };
// a catch of a small tug: place A on the hull, place C on the rock, B = the x where the line ends. Each launcher has its own three
const tow = (k, A, C, B = C[0]) => { const F = k.m.clone(), R = F.clone().invert(); return (role) => ({ role, A, C, B, F, R }); };
// the rock of a small tug. It gives back a function: how far the surface of this rock is from its axis at x, in direction w. The pads sit on the real surface
const boulder = (k, o, C, r) => { k.part('haul', o('rock'), (q) => q.rock(...C, r, 'ore')); const p = k.all.at(-1).pos; return (x, w) => { const c = Math.cos(w), s = Math.sin(w); let best = 0; for (let i = 0; i < p.length; i += 9) { const [a, b, d] = [0, 3, 6].map((j) => [p[i + j] - x, p[i + j + 1] * -s + p[i + j + 2] * c, p[i + j + 1] * c + p[i + j + 2] * s]), D = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-9) continue; const u = (-a[0] * (d[1] - a[1]) + (d[0] - a[0]) * a[1]) / D, v = (-(b[0] - a[0]) * a[1] + a[0] * (b[1] - a[1])) / D; if (u >= 0 && v >= 0 && u + v <= 1) best = Math.max(best, a[2] + u * (b[2] - a[2]) + v * (d[2] - a[2])); } return best; }; };

export const langs = {
  A: ['Monolith', 'Black slabs with square edges. The small and the large ship are one slab. Four slabs fused round one axis make the capital ship, and six make the Sovereign.'],
  B: ['Split Blade', 'Four-sided black blades on one axle. In the gap between them, a black ring turns. In a fight the forward blade splits, and the gun that it was built round is there.'],
};
export const models = {
  A: {
    ship1: ['Io', 'Scout', (f) => {
      f.cyl(-10, 10, 4, 4, 0, 0, 'dark', M.bare, 'box'); f.marks.folder = [0, 0, 0]; f.folder(0, 0, 0, 7.4);
      f.sec('Forward slab', [6, 0, 0], [1, .1, .3], (q) => { q.torn(8, 14, 6, -1); cut(q, 46, 0, 0, 76, 16, 36); q.marks.bridge = [70, 0, 0]; hatch(q, 40, 8, 0, 26, 13, 7, G((p) => p.rail(-3, 0, 0, 3.6, { wait: 1 }))); hatch(q, 62, 8, 0, 9, 9, 5, G((p) => p.guard(0, 0, 0, 2.6, { wait: 1 })), { from: .1 }); }, { weak: 1, dist: 46 });
      f.sec('Drive slab', [-6, 0, 0], [-1, 0, -.3], (q) => { q.torn(-8, 14, 6); cut(q, -40, 0, 0, 64, 16, 36); q.marks.reactor = [-46, 0, 0]; slit(q, -72.5, 0, 0, 30, 4); hatch(q, -34, 8, 0, 18, 13, 4, G((p) => p.cells(0, 0, 0, 5, 3, 3)), { from: .15 }); q.mir((p) => hatch(p, -50, 0, 18, 16, 9, 5, G((w) => w.laser(0, 0, 0, 3, { wait: 1 })), { rx: U / 4, from: .1 })); }, { weak: 1, dist: 46 }); }],
    ship2: ['Ganymede', 'Guard cruiser: two plates closed over one gun', (f) => {
      const COLD = [1, 0, .85, 0], WIN = [.2, 0, .85, 0];
      f.mir((q) => { cut(q, 0, 0, 59, 200, 42, 14, { n: 4, d: 1.8, t: 3 }); q.box(0, 0, 66.5, 190, 2.2, .8, 'fold', COLD); for (let i = -3; i <= 3; i++) q.box(i * 24, 12, 66.5, 6, 1.8, .6, 'window', WIN); }); well(f, 44, 6, .35, 21); f.marks.folder = [0, 0, 0];
      f.sec('Bow slab', [94, 0, 0], [1, .06, .15], (q) => { q.torn(96, 60, 18, -1); cut(q, 113, 0, 0, 36, 42, 132, { n: 2, d: 2, t: 3 }); q.marks.bridge = [112, 0, 40]; G((g) => g.spine(142, 0, 0, 113, 9))(q); for (const [x, z] of [[165, -46], [165, 46], [235, -46], [235, 46]]) q.box(x, 0, z, 26, 39, 16, 'hull2', B);
        q.mirY((p) => p.open({ slide: [0, 15, 0], from: 0, to: .4 }, (g) => { cut(g, 195, 10.6, 0, 127, 21, 132, { n: 3, d: 2, t: 3 }); g.box(176, 22.0, 0, 68, 2.4, 34, '#232b37', B, { bevel: .8 }); hatch(g, 176, 21, -40, 66, 28, 18, G((w) => w.rail(-8, 0, 0, 9, { wait: 1 })), { from: .3 }); hatch(g, 176, 21, 40, 66, 28, 18, G((w) => w.rail(-8, 0, 0, 9, { wait: 1 })), { from: .36 }); hatch(g, 232, 21, 0, 26, 24, 14, G((w) => w.laser(0, 0, 0, 7.5, { wait: 1 })), { from: .4 }); })); }, { dist: 80 });
      f.sec('Stern slab', [-94, 0, 0], [-1, 0, -.15], (q) => { q.torn(-96, 60, 18); cut(q, -170, 0, 0, 152, 46, 132, { n: 4, d: 2.2, t: 3.5 }); q.mirY((y) => y.mir((w) => w.box(-148, 24.4, 48, 92, 3.2, 22, '#222a36', B, { bevel: .9 }))); q.mir((p) => { p.box(-170, 0, 66.6, 142, 2.2, .8, 'fold', COLD); for (let i = -2; i <= 2; i++) p.box(-170 + i * 24, 14, 66.6, 6, 1.8, .6, 'window', WIN); }); q.marks.reactor = [-190, 0, 0]; slit(q, -247, 0, 0, 112, 9); hatch(q, -150, 23, 0, 74, 44, 6, G((p) => p.cells(0, 0, 0, 10, 6, 6.6)), { from: .15 }); q.mir((p) => { hatch(p, -160, 0, 66, 60, 24, 15, G((w) => w.shield(0, 0, 0, 10)), { rx: U / 4, from: .15 }); hatch(p, -214, 23, 40, 15, 15, 9, G((w) => w.guard(0, 0, 0, 5, { wait: 1 })), { from: .1 }); }); }, { dist: 80 }); }],
    ship3: ['Jupiter Ascending', 'Capital ship: four slabs fused round one railgun', (k) => {
      const T = 72, D = 172, one = (q, x0, x1) => slab(q, (x0 + x1) / 2, D / 2 - 4, 0, x1 - x0, D, T); k.box(0, 0, 0, 150, 84, 84, 'hull2', B); well(k, 116, 15, .6, 40, 1, 'x', { bars: 0, axle: 0 }); k.cyl(-38, 38, 58, 58, 0, 0, 'hull2', B); k.marks.folder = [0, 0, 0];
      k.sec('Bow slabs', [46, 0, 0], [1, .05, .12], (q) => { q.torn(50, 90, 90, -1); q.radial(4, (p) => one(p, 46, 170)); q.marks.bridge = [110, 120, 0]; G((g) => g.spine(180, 0, 0, 440, 24))(q);
        q.radial(4, (p, i) => { for (const x of [230, 500]) p.box(x, 82, 0, 46, 150, 34, 'hull2', B); p.open({ slide: [0, 92, 0], from: 0, to: .45 }, (g) => { one(g, 171, 636); g.mir((w) => { hatch(w, 250, 104, T / 2, 124, 54, 38, G((v) => v.rail(-18, 0, 0, 18, { wait: 1 })), { rx: U / 4, from: .35 }); i % 2 ? hatch(w, 400, 104, T / 2, 130, 96, 13, G((v) => v.cells(0, 0, 0, 10, 7, 12)), { rx: U / 4, from: .42 }) : hatch(w, 410, 104, T / 2, 124, 54, 38, G((v) => v.rail(-18, 0, 0, 18, { wait: 1 })), { rx: U / 4, from: .4 }); hatch(w, 545, 104, T / 2, 60, 56, 30, G((v) => v.laser(0, 0, 0, 16, { wait: 1 })), { rx: U / 4, from: .45 }); }); hatch(g, 330, D - 4, 0, 38, 36, 22, G((v) => v.guard(0, 0, 0, 12, { wait: 1 })), { from: .4 }); }); }); }, { dist: 180 });
      k.sec('Stern slabs', [-46, 0, 0], [-1, 0, -.12], (q) => { q.torn(-50, 90, 90); q.marks.reactor = [-430, 0, 0]; q.radial(4, (p, i) => { one(p, -590, -46); for (const z of [-17, 17]) tall(p, -595, 96, z, 140, 16); p.mir((w) => { hatch(w, -150, 104, T / 2, 124, 54, 38, G((v) => v.rail(-18, 0, 0, 18, { wait: 1 })), { rx: U / 4, from: .1 }); i % 2 ? hatch(w, -330, 104, T / 2, 110, 60, 34, G((v) => v.shield(0, 0, 0, 22)), { rx: U / 4, from: .15 }) : hatch(w, -330, 104, T / 2, 130, 96, 13, G((v) => v.cells(0, 0, 0, 10, 7, 12)), { rx: U / 4, from: .15 }); }); for (const x of [-220, -480]) hatch(p, x, D - 4, 0, 38, 36, 22, G((v) => v.guard(0, 0, 0, 12, { wait: 1 })), { from: .08 }); }); }, { dist: 180 }); }],
    // Sovereigns: one for each faction at any time, built only for war. In flight nothing shows; in a fight the forward slabs move apart and the beam that they were built round is there
    ship4: ['Zeus', 'Sovereign: six slabs fused round one beam', (k) => {
      const T = 150, D = 420, F = [1500, 1360, 1360, 1500, 1360, 1360], one = (q, x0, x1) => slab(q, (x0 + x1) / 2, D / 2 - 8, 0, x1 - x0, D, T); k.cyl(-150, 150, 130, 130, 0, 0, 'hull2', B, 'hex'); well(k, 300, 32, .8, 90, 1, 'x', { bars: 0, axle: 0 }); k.marks.folder = [0, 0, 0];
      k.sec('Bow slabs', [90, 0, 0], [1, .04, .08], (q) => { q.torn(96, 200, 200, -1); q.radial(6, (p) => one(p, 90, 330)); q.marks.bridge = [220, 330, 0]; G((g) => g.spine(330, 0, 0, 1010, 64, { beam: 1 }))(q);
        q.radial(6, (p, i) => { for (const x of [460, 820, 1150]) p.box(x, 208, 0, 80, 380, 56, 'hull2', B); p.open({ slide: [0, 250, 0], from: 0, to: .5 }, (g) => { one(g, 332, F[i]); g.mir((w) => { hatch(w, 500, 270, T / 2, 270, 112, 50, G((v) => v.rail(-36, 0, 0, 36, { wait: 1 })), { rx: U / 4, from: .4 }); i % 3 ? hatch(w, 820, 260, T / 2, 300, 200, 26, G((v) => v.cells(0, 0, 0, 11, 7, 25)), { rx: U / 4, from: .45 }) : hatch(w, 810, 270, T / 2, 270, 112, 50, G((v) => v.rail(-36, 0, 0, 36, { wait: 1 })), { rx: U / 4, from: .44 }); hatch(w, 1120, 270, T / 2, 130, 110, 52, G((v) => v.laser(0, 0, 0, 34, { wait: 1 })), { rx: U / 4, from: .5 }); }); for (const x of [620, 1010]) hatch(g, x, D - 8, 0, 72, 72, 40, G((v) => v.guard(0, 0, 0, 22, { wait: 1 })), { from: .48 }); }); }); }, { dist: 400 });
      k.sec('Stern slabs', [-90, 0, 0], [-1, 0, -.08], (q) => { q.torn(-96, 200, 200); q.marks.reactor = [-900, 0, 0]; q.radial(6, (p, i) => { one(p, -1400, -90); for (const z of [-38, 38]) tall(p, -1409, 240, z, 330, 34); p.mir((w) => { hatch(w, -330, 270, T / 2, 270, 112, 50, G((v) => v.rail(-36, 0, 0, 36, { wait: 1, amp: .42 })), { rx: U / 4, from: .08 }); i % 3 ? hatch(w, -680, 270, T / 2, 220, 110, 62, G((v) => v.shield(0, 0, 0, 42)), { rx: U / 4, from: .15 }) : hatch(w, -700, 260, T / 2, 300, 200, 26, G((v) => v.cells(0, 0, 0, 11, 7, 25)), { rx: U / 4, from: .15 }); }); for (const x of [-420, -1010]) hatch(p, x, D - 8, 0, 72, 72, 40, G((v) => v.guard(0, 0, 0, 22, { wait: 1 })), { from: .1 }); }); }, { dist: 400 }); }],
    // small craft: a crew shuttle (no Folder engine, stays in one system), a mining ship and its tug
    craft1: ['Pebble', 'Crew shuttle: a black brick with sixteen seats', (k) => {
      cut(k, 1.5, 0, 0, 14, 3.4, 5, { d: .2, t: .3 }); k.mir((q) => { q.box(3, 0, 2.52, 1.5, 2.2, .05, 'hull2', S, { bevel: .02 }); q.box(3.8, 0, 2.55, .05, 2.2, .04, 'window', M.glow, { bevel: .01 }); }); k.box(8.52, .9, 0, .05, .08, 3.6, 'dark', M.bare, { bevel: .01 }); k.marks.bridge = [7, 0, 0]; hatch(k, 0, 1.7, 0, 2.6, 2.2, 1.4, G((q) => q.guard(0, 0, 0, .7, { wait: 1 })));
      k.sec('Drive brick', [-5.8, 0, 0], [-1, 0, .2], (q) => { q.torn(-6, 2.2, 1.5); q.box(-5.8, 0, 0, 1.4, 2.4, 3.6, 'hull2', B); cut(q, -7.6, 0, 0, 3.4, 3.4, 5, { d: .2, t: .3, n: 2 }); q.marks.reactor = [-7.6, 0, 0]; slit(q, -9.4, 0, 0, 4, .9); }, { weak: 1, dist: 12 }); }],
    craft2: ['Undertow', 'Mining ship: a black slab that opens to work', (k) => {
      for (const y of [-1, 1]) slab(k, 0, y * 12.6, 0, 84, 3.4, 44); slab(k, 0, 0, -20.4, 84, 23, 3.2); k.bay(-36, 40, -10.6, 20, 36, { n: 4 }); k.marks.folder = [-30, 14, 0]; k.marks.bridge = [44, 12, 0]; k.box(42.2, 12.6, 0, .4, .5, 30, 'dark', M.bare, { bevel: .05 });
      k.open({ slide: [0, 0, 0], ang: 2.9, axis: [1, 0, 0], at: [0, 14.3, 22], from: 0, to: .7 }, (g) => slab(g, 0, 0, 21.4, 84, 28, 1.6)); // the side wall folds up over the roof
      k.mirY((q) => hatch(q, 26, 14.3, 0, 30, 20, 12, G((w) => w.cutter(-6, 0, 0, 5)), { from: .2 })); for (const z of [-9, 9]) hatch(k, -14, 14.3, z, 12, 17, 8, G((w) => parked(w, { slit })), { from: .3 });
      k.sec('Drive slab', [-44, 0, 0], [-1, 0, -.1], (q) => { q.torn(-45, 20, 10); q.box(-43, 0, 0, 6, 25, 41, 'hull2', B); slab(q, -58, 0, 0, 26, 28.6, 44); q.marks.reactor = [-58, 0, 0]; q.mod('reactor', 'Reactor', -58, 0, 0, 8); for (const y of [-7, 7]) slit(q, -72.4, y, 0, 36, 5); q.mir((p) => hatch(p, -58, 14.3, 12, 9, 9, 5, G((w) => w.guard(0, 0, 0, 2.6, { wait: 1 })), { from: .1 })); }, { weak: 1, dist: 44 }); }],
    craft3: ['Remora', 'Tug: a cut black stone for two people. It puts its broad flat face to the rock and pushes. Eight posts shoot out of shut lids and carry the force', (k) => push(k, { slit })],
    station1: ['Listening Stone', 'Watch post: it listens first', (k) => {
      slab(k, 0, 0, 0, 44, 300, 110); for (const e of [-1, 1]) k.at(e * 22.1, 0, 0, (q) => relief(q, 292, 104, 21, 5 + e, { skip: e > 0 ? (x, z) => (Math.abs(x - 60) < 12 && Math.abs(z) < 19) || (Math.abs(x + 60) < 14 && Math.abs(z) < 36) : null }), 0, 0, -e * U / 4); k.box(22.6, 60, 0, 1, 1.2, 70, 'window', M.glow, { bevel: .05 }); k.marks.reactor = [0, -110, 0]; k.box(22.4, -60, 0, 1.4, 22, 34, 'void', M.void, { bevel: .1 }); k.mir((q) => q.box(22.8, -60, 17.5, 1, 22, .8, 'window', M.glow, { bevel: .05 }));
      flush(k, 0, 150, 0, 34, 60, 24, G((q) => q.sensor(0, 0, 0, 13)), {}); k.mirY((q) => q.mir((p) => flush(p, 0, 96, 55, 34, 34, 22, G((w) => w.rail(-2, 0, 0, 7, { wait: 1 })), { rx: U / 4 }))); flush(k, 22, 104, 0, 34, 34, 18, G((q) => q.laser(0, 0, 0, 9, { wait: 1 })), { rz: -U / 4 }); }],
    station2: ['Europa Gate', 'Naval base in a black frame', (k) => {
      const R = 520, w = 150; k.at(0, 0, 0, (q) => { for (const s of [-1, 1]) { slab(q, 0, s * R, 0, 240, w, 2 * R + w); slab(q, 0, 0, s * R, 240, 2 * R - w, w); } for (const e of [-1, 1]) { q.box(e * 84, 0, 0, 44, 2 * R - w * .6, 60, 'hull2', B); q.cyl(e * 84 - 30, e * 84 + 30, 74, 74, 0, 0, 'hull2', B, 'box'); } }); k.spin(0, 330, .8, (q) => { q.ring(0, 330, 34, 60, 'hull', S, { n: 128 }); q.ring(0, 296, 2, 40, 'hull2', M.win, { n: 128 }); q.radial(4, (p) => p.at(0, 0, 0, (v) => v.box(165, 0, 0, 300, 18, 30, 'hull2', B), 0, 0, U / 4)); q.cyl(-62, 62, 62, 62, 0, 0, 'hull', S); }); k.marks.reactor = [0, -520, 0]; k.marks.folder = [0, 0, 0];
      k.radial(4, (q, i) => { for (const z of [-250, 0, 250]) q.box(121, R, z, 2, 40, 90, 'void', M.void, { bevel: .1 }); for (const z of [-296, -204, -46, 46, 204, 296]) q.box(122, R, z, 2, 40, 2, 'window', M.glow, { bevel: .1 }); hatch(q, 0, R + w / 2, i % 2 ? 0 : 200, 200, 90, 58, G((p) => p.rail(-20, 0, 0, 28, { wait: 1 })), { from: i * .04 }); hatch(q, 0, R + w / 2, i % 2 ? 260 : -200, 110, 90, 50, G((p) => p.laser(0, 0, 0, 28, { wait: 1 })), { from: .1 }); }); }],
    station3: ['The Quorum', 'City: the table where the allies meet', (k) => {
      k.spin(0, 1500, .9, (q) => { q.radial(12, (p, i) => { slab(p, 0, 1500, 0, 1300, 190, 560); p.box(0, 1403, 0, 1100, 4, 420, 'hull2', M.win, { bevel: .5 }); p.box(652, 1500, 0, 4, 8, 380, 'window', M.glow, { bevel: .3 }); }); for (const x of [-420, 420]) q.ring(x, 1500, 26, 40, 'hull2', B, { n: 120 }); q.radial(4, (p) => p.at(0, 0, 0, (v) => v.box(735, 0, 0, 1370, 40, 90, 'hull2', B), 0, 0, U / 4)); });
      k.ball(0, 0, 0, 420, 'hull', S, 1, 36); k.ring(0, 430, 10, 14, 'fold', M.glow, { n: 120 }); k.marks.folder = [0, 0, 0]; k.cyl(-1300, 1300, 60, 60, 0, 0, 'hull2', B, 'box'); for (const s of [-1, 1]) { slab(k, s * 1200, 0, 0, 300, 700, 260); k.box(s * 1200 + s * 152, 0, 0, 4, 420, 60, 'void', M.void, { bevel: .1 }); k.box(s * 1200 + s * 152, 0, 34, 5, 420, 4, 'window', M.glow, { bevel: .1 }); }
      k.mirY((q) => { hatch(q, 1200, 350, 0, 220, 150, 110, G((p) => p.rail(-30, 0, 0, 52, { wait: 1 }))); hatch(q, -1200, 350, 0, 220, 150, 110, G((p) => p.rail(-30, 0, 0, 52, { wait: 1 })), { from: .1 }); }); k.marks.reactor = [-1200, 0, 0]; }],
    mod: ['Jovian modules, doors open', 'The Navy’s own weapons. In flight, all of this is hidden', (k) => { k.engine = function (x, y, z, r) { slit(this, x, y, z, r * 2.4, r * .5); }; G(guide)(k); }],
  },
  B: {
    // Escort: compact stepped dual-slab gun-escort (rectilinear Navy monolith, never ASI sliver)
    ship1: ['Amalthea', 'Escort: stepped upper bow slab over a recessed armoured keel', (k) => {
      k.cyl(-10, 10, 4, 4, 0, 0, 'dark', M.bare, 'box'); k.folder(0, 0, 0, 9); k.marks.folder = [0, 0, 0];
      k.sec('Forward step', [6, 0, 0], [1, .1, .3], (q) => { q.torn(8, 13, 9, -1); cut(q, 52, 4, 0, 86, 12, 26); slab(q, 38, -7, 0, 56, 10, 18); q.marks.bridge = [72, 6, 0]; hatch(q, 34, 10, 0, 26, 13, 7, G((v) => v.rail(-3, 0, 0, 3.2, { wait: 1 }))); q.mir((p) => hatch(p, 52, 4, 13, 14, 9, 5, G((v) => v.laser(0, 0, 0, 2.8, { wait: 1 })), { rx: U / 4, from: .12 })); }, { weak: 1, dist: 46 });
      k.sec('Drive step', [-6, 0, 0], [-1, 0, -.3], (q) => { q.torn(-8, 13, 9); cut(q, -36, 0, 0, 62, 18, 30); q.marks.reactor = [-40, 0, 0]; slit(q, -67.5, 0, 0, 24, 5); hatch(q, -32, 9, 0, 18, 13, 4, G((w) => w.cells(0, 0, 0, 5, 3, 3)), { from: .15 }); q.at(0, 0, 0, (p) => hatch(p, -34, 9, 0, 10, 10, 5, G((w) => w.guard(0, 0, 0, 2.6, { wait: 1 })), { from: .1 }), Math.PI); }, { weak: 1, dist: 46 }); }],
    // Line cruiser (514 m): twin horizontal armored side-hulls flanking a recessed central grav-ring and split forward beam gallery (distinct from Ganymede and totally distinct from Great Red)
    ship2: ['Callisto', 'Line cruiser: twin horizontal armoured hulls flanking a central gravity wheel and recessed bow beam', (k) => {
      k.cyl(-44, 44, 12, 12, 0, 0, 'dark', M.bare, 'box'); k.spin(0, 62, .4, (q) => { q.ring(0, 62, 7, 16, 'hull', S, { n: 96 }); q.ring(0, 54, .7, 10, 'hull2', M.win, { n: 96 }); q.radial(3, (p) => p.at(0, 0, 0, (v) => v.box(33, 0, 0, 42, 4, 10, 'hull2', B), 0, 0, U / 4)); }); k.marks.folder = [0, 0, 0];
      k.sec('Forward hulls', [30, 0, 0], [1, .06, .15], (q) => { q.torn(32, 44, 24, -1); slab(q, 62, 0, 0, 54, 30, 136); q.spine(78, 0, 0, 210, 7.5, { beam: 1 }); q.marks.bridge = [72, 18, 0];
        q.mir((p) => p.open({ slide: [0, 0, 14], from: 0, to: .4 }, (g) => { slab(g, 194, 0, 42, 212, 30, 52); slab(g, 240, 0, 74, 116, 20, 18); g.mirY((y) => { hatch(y, 140, 15, 42, 62, 26, 16, G((w) => w.rail(-8, 0, 0, 8.2, { wait: 1 })), { from: .3 }); hatch(y, 226, 15, 42, 30, 24, 14, G((w) => w.laser(0, 0, 0, 7, { wait: 1 })), { from: .36 }); }); hatch(g, 176, 0, 68, 16, 15, 9, G((w) => w.guard(0, 0, 0, 4.6, { wait: 1 })), { rx: U / 4, from: .25 }); })); }, { dist: 80 });
      k.sec('Drive hull', [-30, 0, 0], [-1, 0, -.15], (q) => { q.torn(-32, 44, 24); slab(q, -124, 0, 0, 180, 34, 136); q.mir((p) => slab(p, -156, 0, 82, 108, 22, 32)); q.marks.reactor = [-124, 0, 0]; slit(q, -215, 0, 0, 112, 10); q.mir((p) => { hatch(p, -110, 17, 42, 52, 32, 6, G((g) => g.cells(0, 0, 0, 7, 4, 6)), { from: .12 }); hatch(p, -110, -17, 42, 46, 24, 14, G((g) => g.shield(0, 0, 0, 9.5)), { rx: Math.PI, from: .15 }); hatch(p, -172, 17, 42, 15, 15, 9, G((g) => g.guard(0, 0, 0, 4.6, { wait: 1 })), { from: .1 }); }); }, { dist: 80 }); }],
    // Capital dreadnought (1,367 m): towering double-deck citadel fortress with deeply paneled wing bastions and twin rings — unmistakable from Callisto
    ship3: ['Great Red', 'Dreadnought: a towering double-deck black citadel with broad wing bastions and twenty-one heavy guns', (k) => {
      k.cyl(-110, 110, 34, 34, 0, 0, 'dark', M.bare, 'box'); for (const [x, w] of [[-46, -1], [46, 1]]) k.spin(x, 148, .7, (q) => { q.ring(x, 148, 17, 32, 'hull', S, { n: 120 }); q.ring(x, 131, 1.4, 22, 'hull2', M.win, { n: 120 }); q.radial(4, (p) => p.at(x, 0, 0, (v) => v.box(78, 0, 0, 106, 9, 24, 'hull2', B), 0, 0, U / 4)); }, w); k.marks.folder = [0, 0, 0];
      const COLD = [1, 0, .85, 0], WIN = [.2, 0, .85, 0];
      k.sec('Citadel bow', [94, 0, 0], [1, .05, .12], (q) => { q.torn(98, 130, 86, -1);
        // paneled core + stepped dorsal/ventral citadel towers + wide outer broadside wing bastions with recessed trenches and viewports
        cut(q, 380, 0, 0, 560, 112, 240, { n: 6, d: 4.5, t: 8 });
        q.mirY((y) => { cut(y, 300, 106, 0, 360, 104, 156, { n: 5, d: 4, t: 7 }); y.box(290, 162, 0, 260, 10, 36, '#222a36', B, { bevel: 2.5 }); y.mir((w) => { w.box(300, 106, 78.6, 330, 3.2, 1.2, 'fold', COLD); for (let i = -4; i <= 4; i++) w.box(300 + i * 32, 134, 78.6, 9, 2.6, .8, 'window', WIN); }); });
        q.mir((p) => { cut(p, 410, 0, 186, 440, 86, 128, { n: 5, d: 3.8, t: 6 }); cut(p, 560, 0, 116, 220, 62, 74, { n: 3, d: 3, t: 5 }); p.box(410, 0, 250.6, 400, 3.4, 1.2, 'fold', COLD); for (let i = -4; i <= 4; i++) p.box(410 + i * 40, 22, 250.6, 10, 2.4, .8, 'window', WIN); });
        q.spine(190, 0, 0, 560, 22); q.marks.bridge = [220, 116, 0];
        q.mirY((y) => {
          y.mir((w) => {
            for (const x of [175, 295, 415]) hatch(w, x, 158, 42, 108, 52, 34, G((g) => g.rail(-16, 0, 0, 17, { wait: 1 })), { from: .22 });
            hatch(w, 575, 43, 186, 56, 46, 26, G((g) => g.laser(0, 0, 0, 15, { wait: 1 })), { from: .3 });
            for (const x of [240, 490]) hatch(w, x, 43, 186, 36, 34, 20, G((g) => g.guard(0, 0, 0, 11, { wait: 1 })), { from: .18 });
          });
        });
        q.mir((w) => {
          hatch(w, 290, 0, 250, 124, 54, 36, G((g) => g.rail(-18, 0, 0, 18, { wait: 1 })), { rx: U / 4, from: .25 });
          hatch(w, 460, 0, 250, 124, 54, 36, G((g) => g.rail(-18, 0, 0, 18, { wait: 1 })), { rx: U / 4, from: .28 });
        }); }, { dist: 180 });
      k.sec('Drive citadel', [-94, 0, 0], [-1, 0, -.12], (q) => { q.torn(-98, 130, 86);
        cut(q, -340, 0, 0, 492, 118, 250, { n: 5, d: 4.5, t: 8 }); q.mirY((y) => { cut(y, -300, 108, 0, 340, 98, 160, { n: 4, d: 4, t: 7 }); y.mir((w) => { w.box(-300, 108, 80.6, 300, 3.2, 1.2, 'fold', COLD); }); }); q.mir((p) => { cut(p, -360, 0, 186, 380, 92, 124, { n: 4, d: 3.8, t: 6 }); p.box(-360, 0, 248.6, 340, 3.4, 1.2, 'fold', COLD); });
        q.marks.reactor = [-340, 0, 0]; for (const z of [-186, 0, 186]) slit(q, -588, 0, z, 96, 30);
        q.mirY((y) => {
          y.mir((w) => {
            hatch(w, -210, 157, 42, 110, 68, 14, G((g) => g.cells(0, 0, 0, 9, 5, 12.5)), { from: .12 });
            hatch(w, -380, 157, 42, 110, 52, 34, G((g) => g.rail(-16, 0, 0, 17, { wait: 1 })), { from: .16 });
            hatch(w, -510, 46, 186, 36, 34, 20, G((g) => g.guard(0, 0, 0, 11, { wait: 1 })), { from: .08 });
          });
        });
        q.mir((w) => {
          hatch(w, -250, 0, 248, 104, 60, 26, G((g) => g.shield(0, 0, 0, 24)), { rx: U / 4, from: .15 });
          hatch(w, -430, 0, 248, 120, 74, 14, G((g) => g.cells(0, 0, 0, 9, 5, 12.5)), { rx: U / 4, from: .15 });
        }); }, { dist: 180 }); }],
    // Sovereign (3,129 m): four heavy square stepped monolith arms round one giant gun (rectilinear Navy architecture, zero ASI slivers) + 20 PD mounts (40 barrels)
    ship4: ['Cronus', 'Sovereign: four massive stepped square monolith arms round one gun', (k) => {
      k.cyl(-240, 240, 68, 68, 0, 0, 'dark', M.bare, 'box'); for (const [x, w] of [[-110, -1], [0, 1], [110, -1]]) k.spin(x, 390, .8, (q) => { q.ring(x, 390, 34, 52, 'hull', S, { n: 150 }); q.ring(x, 355, 3, 34, 'hull2', M.win, { n: 150 }); q.radial(4, (p) => p.at(x, 0, 0, (v) => v.box(210, 0, 0, 300, 18, 46, 'hull2', B), 0, 0, U / 4)); }, w); k.marks.folder = [0, 0, 0];
      k.sec('Forward monoliths', [220, 0, 0], [1, .04, .08], (q) => { q.torn(226, 220, 220, -1); slab(q, 280, 0, 0, 140, 260, 260); q.marks.bridge = [330, 0, 0]; G((g) => g.spine(260, 0, 0, 1240, 34))(q); q.radial(4, (p) => { for (const x of [340, 680]) p.box(x, 150, 0, 60, 230, 44, 'hull2', B); });
        q.radial(4, (p, i) => p.open({ slide: [0, 120, 0], from: 0, to: .6 }, (g) => {
          const L = i % 2 ? 1240 : 1440;
          slab(g, 250 + L / 2, 220, 0, L, 170, 168); slab(g, 250 + L * .36, 326, 0, L * .66, 62, 118);
          g.mir((v) => {
            hatch(v, 440, 230, 84, 190, 84, 44, G((w) => w.rail(-26, 0, 0, 27, { wait: 1 })), { rx: U / 4, from: .3 });
            hatch(v, 760, 230, 84, 190, 84, 44, G((w) => w.rail(-26, 0, 0, 27, { wait: 1 })), { rx: U / 4, from: .34 });
            hatch(v, 1060, 230, 84, 76, 70, 40, G((w) => w.laser(0, 0, 0, 24, { wait: 1 })), { rx: U / 4, from: .38 });
          });
          for (const x of [520, 920]) hatch(g, x, 357, 0, 66, 62, 34, G((w) => w.guard(0, 0, 0, 20, { wait: 1 })), { from: .25 });
          hatch(g, 1280, 305, 0, 66, 62, 34, G((w) => w.guard(0, 0, 0, 20, { wait: 1 })), { from: .25 });
        })); }, { dist: 400 });
      k.sec('Drive monoliths', [-220, 0, 0], [-1, 0, -.08], (q) => { q.torn(-226, 220, 220); q.marks.reactor = [-620, 0, 0]; slab(q, -680, 0, 0, 910, 310, 310); slit(q, -1138, 0, 0, 200, 60);
        q.radial(4, (p) => {
          slab(p, -760, 250, 0, 1060, 180, 176); slit(p, -1293, 250, 0, 130, 48);
          p.mir((v) => {
            hatch(v, -540, 250, 88, 170, 84, 16, G((w) => w.cells(0, 0, 0, 8, 3, 18)), { rx: U / 4, from: .12 });
            hatch(v, -880, 250, 88, 66, 62, 34, G((w) => w.guard(0, 0, 0, 20, { wait: 1 })), { rx: U / 4, from: .05 });
          });
          hatch(p, -680, 340, 0, 190, 96, 48, G((w) => w.shield(0, 0, 0, 38)), { from: .15 });
        }); }, { dist: 400 }); }],
    // Courier shuttle (20 m): sleek wide flat twin-prow Navy catamaran (distinct from Pebble brick and Pilot Fish clamp tug)
    craft1: ['Sliver', 'Crew shuttle: twelve seats in a wide twin-prow black catamaran', (k) => {
      slab(k, 1, 0, 0, 11, 2.6, 5.2); k.mir((q) => slab(q, 2.2, 0, 3.3, 14, 2.2, 2.1)); k.marks.bridge = [4.5, 0, 0]; k.box(6.6, .6, 0, .06, .1, 3.2, 'window', M.glow, { bevel: .01 }); hatch(k, -1.5, 1.3, 0, 2.6, 2.2, 1.2, G((p) => p.guard(0, 0, 0, .6, { wait: 1 })));
      k.sec('Drive block', [-5.4, 0, 0], [-1, 0, .2], (q) => { q.torn(-5.5, 2.4, 1.5); slab(q, -7.8, 0, 0, 4.6, 2.6, 6.2); q.marks.reactor = [-7.8, 0, 0]; slit(q, -10.2, 0, 0, 5.2, .9); }, { weak: 1, dist: 12 }); }],
    craft2: ['Riptide', 'Mining ship: one shut black blade. Four lasers rise and cut the rock ahead, and small pieces go through two doors in the belly into a closed hold', (k) => blade2(k, { slit, hatch, G })],
    craft3: ['Pilot Fish', 'Tug: one sharp black blade that splits. The two halves lie flat on two sides of a rock and push together. One pilot sits in the upper half', (k) => blades(k, { slit })],
    station1: ['Buoy Zero', 'Mooring and early warning', (k) => {
      k.at(0, 0, 0, (q) => { facet(q, [[8, 40, 40], [190, .5, .5]]); facet(q, [[-120, .5, .5], [-8, 40, 40]]); q.cyl(-14, 14, 11, 11, 0, 0, 'hull2', B, 'oct'); }, 0, 0, U / 4); k.at(0, 0, 0, (q) => q.spin(0, 58, .35, (p) => { p.ring(0, 58, 5, 9, 'hull', S, { n: 80 }); p.ring(0, 53, .5, 6, 'hull2', M.win, { n: 80 }); p.radial(2, (w) => w.at(0, 0, 0, (v) => v.box(31, 0, 0, 48, 3, 6, 'hull2', B), 0, 0, U / 4)); }), 0, 0, U / 4); k.marks.reactor = [0, -40, 0];
      k.radial(1, (q) => q.mir((p) => p.at(14, 50, 14, (v) => hatch(v, 0, 0, 0, 20, 18, 9, G((g) => g.laser(0, 0, 0, 5, { wait: 1 })), { ry: -U / 8, rz: -U / 4 + .22 })))); }],
    station2: ['Himalia Station', 'Two blades and a ring harbour', (k) => {
      facet(k, [[70, 180, 180], [860, 2, 2]]); facet(k, [[-860, 2, 2], [-70, 180, 180]]); k.cyl(-80, 80, 80, 80, 0, 0, 'dark', M.bare, 'oct'); k.spin(0, 480, .8, (q) => { q.ring(0, 480, 46, 80, 'hull', S, { n: 140 }); q.ring(0, 433, 3, 54, 'hull2', M.win, { n: 140 }); q.radial(4, (p) => { p.at(0, 0, 0, (v) => v.box(260, 0, 0, 360, 24, 44, 'hull2', B), 0, 0, U / 4); p.box(81, 480, 0, 3, 34, 110, 'void', M.void, { bevel: .1 }); for (const z of [-56, 56]) p.box(82, 480, z, 3, 34, 2.4, 'window', M.glow, { bevel: .1 }); }); }); k.marks.folder = [0, 0, 0]; k.marks.reactor = [-300, 0, 0];
      k.radial(4, (q, i) => { q.at(260, 68, 68, (v) => hatch(v, 0, 0, 0, 150, 60, 44, G((g) => g.rail(-18, 0, 0, 22, { wait: 1 })), { rx: U / 8, rz: -.16 })); q.at(-260, 68, 68, (v) => hatch(v, 0, 0, 0, 80, 60, 40, G((g) => g.laser(0, 0, 0, 22, { wait: 1 })), { rx: U / 8, rz: .16, from: .1 })); }); }],
    station3: ['Metis Crown', 'Home port of the fleet', (k) => {
      k.radial(8, (q, i) => q.at(0, 900, 0, (p) => { facet(p, [[60, 170, 170], [i % 2 ? 1300 : 1700, 2, 2]]); facet(p, [[-1000, 2, 2], [-60, 170, 170]]); }, 0, 0, 0)); [[0, 1220, 1], [-300, 560, -1]].forEach(([x, R, w]) => k.spin(x, R, .9, (q) => { q.ring(x, R, 70, 150, 'hull', S, { n: 160 }); q.ring(x, R - 72, 4, 110, 'hull2', M.win, { n: 160 }); }, w));
      k.ring(0, 900, 60, 60, 'hull2', B, { n: 128 }); k.radial(4, (q) => q.at(0, 0, 0, (p) => p.box(480, 0, 0, 760, 50, 90, 'hull2', B), 0, 0, U / 4)); k.ball(0, 0, 0, 240, 'hull', S, 1, 30); k.ring(0, 246, 7, 10, 'fold', M.glow, { n: 100 }); k.marks.folder = [0, 0, 0]; k.cyl(-420, 300, 60, 60, 0, 0, 'hull2', B, 'oct'); k.marks.reactor = [-420, 0, 0];
      for (const [x, R, a, b] of [[172, 1190, 980, 1190], [-172, 1190, 980, 1190], [-462, 590, 590, 800], [-138, 590, 590, 760]]) { k.ring(x, R, 16, 22, 'hull2', B, { n: 128 }); k.radial(8, (q) => q.box(x, (a + b) / 2, 0, 30, b - a, 40, 'hull2', B)); } // tracks that carry the turning rings
      k.radial(4, (q) => q.at(420, 966, 66, (v) => hatch(v, 0, 0, 0, 210, 90, 70, G((g) => g.rail(-26, 0, 0, 34, { wait: 1 })), { rx: U / 8, rz: -.13 }))); }],
    mod: ['Jovian modules, doors open', 'The Navy’s own weapons. In flight, all of this is hidden', (k) => { k.engine = function (x, y, z, r) { slit(this, x, y, z, r * 1.8, r * .6); }; G(guide)(k); }],
  },
};
// where each ship keeps its cargo: see Yard.hold
holds(models, { Aship1: [-57.8, 8.5, 2, 2.8, 0, .6], Aship2: [-220.6, 22.1, 3, 4.2, 0, 1.4], Aship3: [104.8, 168, 3, 8.4, 0, 1], Acraft2: [-34.2, 14.8, 1, 2.8, 0, 2.4], Bship1: [18, 11.5, 2, 2.1, 0, 2.3], Bship2: [-44.8, 37.9, 2, 5.6, 0, 6], Bship3: [-160, 97.9, 3, 8.4, 0, 9], Bcraft2: [-10, 12.8, 2, 2.8, 0, .8] });
fits('jsn', models);
// the lift bay needs 10 to 115 % more triangles than the flat doors, so it waits here. Metis Crown (Bstation3) has it: 8 % more
waits(models, ['Acraft1', 'Acraft2', 'Aship1', 'Aship2', 'Aship3', 'Aship4', 'Astation2', 'Astation3', 'Bcraft1', 'Bcraft2', 'Bship1', 'Bship2', 'Bship3', 'Bship4', 'Bstation1', 'Bstation2']);
// the length of each model in metres: details too small to see at that size cost no triangles (lean.js)
lean(models, { Aship1: 158, Aship2: 511, Aship3: 1237, Aship4: 2922, Acraft1: 18, Acraft2: 117, Acraft3: 14, Astation1: 111, Astation2: 1196, Astation3: 3190,
  Bship1: 164, Bship2: 514, Bship3: 1367, Bship4: 3129, Bcraft1: 20, Bcraft2: 168, Bcraft3: 18, Bstation1: 126, Bstation2: 1720, Bstation3: 2700 });
