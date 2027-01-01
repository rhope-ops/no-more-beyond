// Jovian Systems Navy, a second square set, in the form of a fleet file. Set P waits for a Yes.
// Echelon: thick square slabs, one beside the other, and each one stands a step behind or ahead of its neighbour. The step is there for the guns: every slab has one long gun along its full length and its own drives, and the step gives each gun a free mouth past the slab next to it.
// Deep grooves part the slabs. In them lie the keel and the cold plates, with a slab of armour on both sides. No crew ring: a warship makes its own gravity. From ahead each ship is one black square with grooves. In a fight the slabs move apart, then the doors open. A ship that loses a slab still has the others.
import { M } from './kit.js';
import { fits as gunFits } from './gun-fit.js';
import { lean } from './lean.js';
import { pal, look } from './fleet-jsn.js';
import { wing, carrier } from './wing-jsn.js';
export { pal, look };
const U = Math.PI * 2, B = [.4, .45, 0, 1], EDGE = [.3, .6, 0, 0];
const G = (fn) => (k) => { const h = k.pal; k.pal = { ...h, hull: h.gun, hull2: '#33373d' }; fn(k); k.pal = h; };
// a weapon behind two flush doors, as in set A. d: how deep it lies. The doors go first, then it rises
// Doors and lifts that move the same way at the same time are one mesh (one draw). merged() collects the moves of the hatches in fn and then makes one moving part for each way. reach: how far a lift comes up; hatches with the same reach share a lift
const move = (k, o, fn) => { if (!k.moves) return k.open(o, fn); const v = new k.V(...o.slide).applyMatrix4(k.m).sub(new k.V().applyMatrix4(k.m)), id = [v.x, v.y, v.z, o.from * 10, o.to * 10].map((n) => Math.round(n * 10) || 0).join(); if (!k.moves.has(id)) k.moves.set(id, []); k.moves.get(id).push({ m: k.m.clone(), o, fn }); };
const merged = (k, fn) => { k.moves = new Map(); fn(); const all = k.moves, m = k.m; k.moves = null; for (const L of all.values()) { k.m = L[0].m; k.open(L[0].o, () => { for (const q of L) { k.m = q.m; q.fn(k); } }); } k.m = m; };
const hatch = (k, x, y, z, l, w, d, fn, o = {}) => k.at(x, y, z, (q) => { const t = Math.max(.25, l * .008), f = o.from ?? 0; q.box(0, t * .4, 0, l * .98, t * .5, w * .98, 'void', M.void, { bevel: .01 }); q.mir((p) => { p.box(0, t * .9, w * .47, l * .94, t * .3, w * .012, 'fold', [1, 0, .8, 0], { bevel: .01 }); move(p, { slide: [0, 0, w * .52], from: f, to: f + .4 }, (g) => g.box(0, t * 1.4, w * .25, l * 1.02, t, w * .505, 'hull', B, { bevel: t * .2 })); }); const r = k.moves ? Math.max(d + t, o.reach ?? 0) : d + t; move(q, { slide: [0, r, 0], from: f + .35, to: Math.min(1, f + .85) }, (g) => { if (!o.bare) g.box(0, t - r - d * .42, 0, l * .3, d * .9, w * .4, 'hull2', B); g.at(0, t - r, 0, fn); }); }, o.rx || 0, 0, o.rz || 0);
// the long gun of a slab. Its mouth lies on the axis of a square door in the front face; in a fight it comes out by d. L: length of the gun, r: its half width
const nose = (k, x, L, r, d, o = {}) => hatch(k, x, 0, 0, r * 2.5, r * 2.9, d, G((g) => g.spine(0, d * .92 - L, 0, L, r, { rz: U / 4, beam: o.beam })), { rz: -U / 4, bare: 1, from: o.from ?? .3 });
// a line of engine light across the back end of a slab
const slit = (k, x, w, h) => { k.box(x + h * .4, 0, 0, h * 1.4, h * 1.7, w * 1.06, 'dark', M.dark, { bevel: h * .1 }); k.box(x - h * .32, 0, 0, h * .1, h * .8, w * .96, 'engine', M.glow, { bevel: .02 }); const n = Math.max(1, Math.round(w / h / 2)); for (let i = 0; i < n; i++) k.exhaust(x - h * .3, 0, (i - (n - 1) / 2) * w / n, h * .75, w / n / h * .6); };
// Lights of a true size, on the side of a slab: a hatch of 2 m is a thin cold frame, a lamp of .4 m stands beside it, and a deck is 3 m high. A small ship has a few, a large ship has hundreds. n: decks
const pins = (k, x, y, z, l, n) => { const p = (a, b, w, h, c, m) => k.quad(new k.V(a - w / 2, b - h / 2, z + .06), new k.V(a + w / 2, b - h / 2, z + .06), new k.V(a + w / 2, b + h / 2, z + .06), new k.V(a - w / 2, b + h / 2, z + .06), k.c(c), m), c = Math.max(2, Math.min(40, Math.round(l / 14))); let q = Math.round(l * 7 + x * x) % 9973 + 1; const r = () => (q = (q * 16807 + 11) % 2147483647) / 2147483647;
  for (let j = 0; j < n; j++) for (let i = 0; i < c; i++) { const a = x + (i + .5 - c / 2) * l / c + r() * 4, b = y - j * 3, d = r(); if (d < .35) { for (const e of [-1, 1]) { p(a + e * .6, b, .1, 2.1, 'fold', [1, 0, .7, 0]); p(a, b + e, 1.3, .1, 'fold', [1, 0, .7, 0]); } p(a + 1.4, b + .8, .4, .4, 'fold', M.glow); } else if (d < .75) for (let e = 0; e < 3; e++) p(a + e * 2.2, b, .8, .5, 'window', [.2, 0, .8, 0]); } };
// The slab. Heavy stepped 3D armor plates, shadow-casting flank trenches, recessed bow sensor bays and subtle chamfered seams convey massive capital scale
const slab = (k, l, h, w) => {
  const b = Math.max(.4, h * .045), COLD = [1, 0, .85, 0], M2 = [.32, .52, 0, 1], DARK = [.36, .42, 0, 1];
  k.box(0, 0, 0, l, h, w, 'hull', B, { bevel: b });
  // thick 3D stepped dorsal & ventral armor bastions casting real shadow across each slab roof (clamped clear of gun doors)
  const nSeg = Math.max(3, Math.min(7, Math.round(l / 240)));
  for (let i = 0; i < nSeg; i++) {
    const sx = (i + .5 - nSeg / 2) * (l * .88 / nSeg), sl = (l * .88 / nSeg) * .80, sh = Math.min(3.4, h * (i % 2 ? .06 : .04));
    for (const y of [-1, 1]) k.box(sx, y * (h / 2 + sh * .35), 0, sl, sh, w * (i % 2 ? .72 : .64), i % 2 ? '#232a36' : '#1b212b', M2, { bevel: b * .3 });
  }
  // deep shadow-casting side armor trenches, raised bulkhead buttresses, and cold blue seam lines (clamped clear of side hatches)
  for (const z of [-1, 1]) {
    const dOut = Math.min(2.2, h * .025);
    k.box(0, 0, z * (w / 2 + dOut * .5), l * .92, h * .24, dOut, '#19202b', M2, { bevel: b * .2 });
    k.box(0, 0, z * (w / 2 + dOut), l * .88, h * .07, .8, '#0c1017', M.dark, { bevel: .15 });
    k.box(0, 0, z * (w / 2 + dOut + .5), l * .86, Math.max(.4, h * .018), .22, 'fold', COLD, { bevel: .02 });
    for (let i = 1; i < nSeg; i++) {
      const rx = (i - nSeg / 2) * (l * .88 / nSeg);
      k.box(rx, 0, z * (w / 2 + dOut * .6), Math.max(2.2, l * .012), h * .84, dOut * 1.1, '#2e3746', DARK, { bevel: b * .2 });
    }
  }
  // recessed bow face armor collar and fine horizontal sensor louver strips
  for (const sz of [-.34, .34]) {
    k.box(l / 2 + b * .15, 0, sz * w, b * .7, h * .44, w * .18, '#161b24', M.dark, { bevel: b * .15 });
    for (const ly of [-.12, 0, .12]) k.box(l / 2 + b * .52, ly * h, sz * w, b * .12, Math.max(.5, h * .022), w * .12, 'fold', COLD, { bevel: .02 });
  }
  // subtle dark-steel corner ribs (localized, never a bright toy wireframe box)
  for (const y of [-1, 1]) for (const z of [-1, 1]) k.box(0, y * (h / 2 - b * .55), z * (w / 2 - b * .55), l - b * 2, b * .55, b * .55, '#3b4454', DARK, { bevel: b * .15 });
};
// Keel and slabs. o.at: slabs from the top down, [name, x of the middle, y, thickness, way that it moves in a fight, length]. w: width, core: half the side of the keel.
// arm(q, i, h, l): what slab i carries, in its own frame
const stack = (k, o, arm) => { const A = o.at, n = A.length, y0 = A[0][2], y1 = A[n - 1][2]; k.box(0, (y0 + y1) / 2, 0, o.core * 2, y0 - y1, o.core * 2, 'hull2', B); k.marks.folder = [0, A[o.fold ?? 0][2], 0];
  for (let i = 0; i + 1 < n; i++) { const [, xa, ya, ha, , la] = A[i], [, xb, yb, hb, , lb] = A[i + 1], f = Math.max(xa - la / 2, xb - lb / 2), e = Math.min(xa + la / 2, xb + lb / 2), top = ya - ha / 2, bot = yb + hb / 2, y = (top + bot) / 2, H = top - bot + o.sink * 2, m = H * .5 + 4;
    { const a = f + m, b = e - m; k.box((a + b) / 2, y, 0, b - a, H, o.w * .46, 'dark', M.dark, { bevel: 1 }); const c = Math.max(3, Math.round((b - a) / (o.w * .11))); for (let j = 0; j < c; j++) k.box(a + (b - a) * (j + .5) / c, y, 0, (b - a) / c * .4, H, o.w * .88, '#38404d', EDGE, { bevel: .4 }); } } // heavy cold plates and structural struts carrying the slabs
  A.forEach(([name, x, y, h, up, l], i) => k.sec(name, [0, y, 0], [.1, Math.sign(y) || .2, .1], (q) => q.open({ slide: [0, up, 0], from: 0, to: .35 }, (g) => g.at(x, y, 0, (p) => { slab(p, l, h, o.w); p.mir((v) => { for (const e of [-1, 1]) pins(v, e * l * .02, h * (e > 0 ? .38 : -.34), o.w / 2, l * .86, Math.max(2, Math.round(h / 36))); }); arm(p, i, h, l); })), { dist: o.dist })); };
// sides of a slab: one weapon on port and one on starboard
const side = (k, w, x, l, h, d, fn, from, reach) => k.mir((q) => hatch(q, x, 0, w / 2, l, h, d, G(fn), { rx: U / 4, from, reach }));
const rail = (s) => (v) => v.rail(-s, 0, 0, s, { wait: 1 }), laser = (s) => (v) => v.laser(-s * .9, 0, 0, s, { wait: 1 }), guard = (s) => (v) => v.guard(0, 0, 0, s, { wait: 1 });

// A side door is a little wider than its weapon and no more: open, its leaves still lie inside the edges of the slab
const deck = (q, h, turn, fn) => q.at(0, 0, 0, (p) => fn(p, h / 2), turn);

// two slabs, steep vertical step (clearly distinct from flat single-slab Io)
const scout = (k) => stack(k, { w: 28, core: 5, sink: 5.5, dist: 46, at: [['Upper slab', 28, 12, 11, 3.2, 96], ['Lower slab', -28, -12, 11, -3.2, 96]] }, (q, i, h, l) => {
  nose(q, l / 2, 52, 2.4, 9, { from: .3 }); slit(q, -l / 2 - .4, 19, 2.6); side(q, 28, i ? 12 : -16, 15, 5, 5, laser(3), .35);
  if (i) { q.marks.reactor = [-46, -12, 0]; deck(q, h, U / 2, (p, y) => { hatch(p, -10, y, 0, 18, 13, 4, G((v) => v.cells(0, 0, 0, 5, 3, 3)), { from: .35 }); hatch(p, 32, y, 0, 9, 9, 5, G(guard(2.6)), { from: .3 }); }); }
  else { q.marks.bridge = [56, 12, 0]; deck(q, h, 0, (p, y) => { hatch(p, 14, y, 0, 26, 13, 5.6, G(rail(3.6)), { from: .3 }); hatch(p, 38, y, 0, 9, 9, 5, G(guard(2.6)), { from: .35 }); p.hold(-28, y, 2, 2.8); }); } });

// three slabs on edge, a stair to one side
const cruiser = (k) => k.at(0, 0, 0, (f) => stack(f, { w: 130, core: 15, sink: 14, fold: 1, dist: 80, at: [['Starboard slab', -76, 50, 34, 11, 250], ['Middle slab', 0, 0, 34, 0, 250], ['Port slab', 76, -50, 34, -11, 250]] }, (q, i, h, l) => {
  if (i === 1) { q.marks.bridge = [60, 0, 20]; q.marks.reactor = [-80, 0, 0]; } nose(q, l / 2, 120, 7, 22, { from: .3 + i * .04 }); slit(q, -l / 2 - .6, 88, 7);
  side(q, 130, 58, 60, 15.4, 18, rail(9), .32 + i * .04); side(q, 130, 106, 29, 15, 14, laser(7.5), .4); i === 1 ? side(q, 130, -6, 42, 15.4, 15, (v) => v.shield(0, 0, 0, 10), .36) : side(q, 130, -8, 56, 15.4, 6, (v) => v.cells(0, 0, 0, 8, 2, 6.6), .36);
  if (i === 1) q.at(0, 0, 0, (p) => p.hold(-78, 65, 2, 5.6), -U / 4); else deck(q, h, i ? U / 2 : 0, (p, y) => { hatch(p, 0, y, 0, 74, 44, 6, G((v) => v.cells(0, 0, 0, 10, 6, 6.6)), { from: .36 }); hatch(p, 76, y, 0, 60, 26, 18, G(rail(9)), { from: .32 }); for (const z of [-44, 44]) hatch(p, -76, y, z, 15, 15, 9, G(guard(5)), { from: .3 }); }); }), U / 4);

// four slabs, bold diagonal stair with varied slab thicknesses (clearly distinct from Jupiter Ascending's radial + cross, Class 4 Battlecruiser < 1,300 m)
const capital = (k) => { const W = 320, Y = [165, 55, -55, -165], X = [276, 92, -92, -276], H = [56, 68, 68, 56];
  stack(k, { w: W, core: 50, sink: 32, fold: 1, dist: 180, at: ['Top slab', 'Second slab', 'Third slab', 'Lowest slab'].map((n, i) => [n, X[i], Y[i], H[i], [30, 12, -12, -30][i], 660]) }, (q, i, h, l) => {
    if (i === 1) q.marks.bridge = [X[1] + 60, Y[1], 0]; if (i === 2) q.marks.reactor = [X[2] - 190, Y[2], 0]; nose(q, l / 2, 300, 15, 44, { from: .3 + i * .03 }); slit(q, -l / 2 - 1, 210, 12);
    side(q, W, 205, 124, 30, 38, rail(18), .3 + i * .03); side(q, W, -215, 124, 30, 38, rail(18), .34 + i * .03); side(q, W, 300, 56, 29, 30, laser(15), .4); i % 2 ? side(q, W, -60, 90, 30, 32, (v) => v.shield(0, 0, 0, 20), .36) : side(q, W, -40, 150, 30, 13, (v) => v.cells(0, 0, 0, 11, 2, 12.6), .36);
    if (i % 3 === 0) deck(q, h, i ? U / 2 : 0, (p, y) => { hatch(p, 60, y, 0, 160, 120, 13, G((v) => v.cells(0, 0, 0, 12, 8, 12)), { from: .36 }); for (const x of [-270, 270]) for (const z of [-110, 110]) hatch(p, x, y, z, 38, 36, 22, G(guard(12)), { from: .3 }); if (!i) p.hold(-150, y, 3, 8.4); }); }); };

// Five slabs in a deep canyon profile with tiered heights & lengths (distinct from Zeus's 6-way star and Ouranos's broad hull), with 20 PD mounts (40 barrels)
const sovereign = (k) => { const W = 680;
  stack(k, { w: W, core: 125, sink: 84, fold: 2, dist: 400, at: [['Top slab', 520, 424, 108, 86, 2040], ['Upper slab', 40, 220, 126, 36, 1980], ['Beam slab', -480, 0, 162, 0, 1920], ['Lower slab', 40, -220, 126, -36, 1980], ['Lowest slab', 520, -424, 108, -86, 2040]] }, (q, i, h, l) => {
    const e = Math.abs(i - 2), s = i < 2 ? 0 : U / 2; for (const z of [-160, 160]) q.at(0, 0, z, (p) => slit(p, -l / 2 - 2, 250, 24));
    if (!e) { q.marks.bridge = [-100, 0, 0]; q.marks.reactor = [-1000, 0, 0]; nose(q, l / 2, 900, 44, 110, { beam: 1, from: .3 }); } else nose(q, l / 2, 640, 28, 84, { from: .3 + e * .06 });
    side(q, W, 690, 250, 60, 50, rail(36), .32 + e * .04); side(q, W, 900, 130, 58, 52, laser(34), .4); side(q, W, 370, 300, 60, 26, (v) => v.cells(0, 0, 0, 11, 2, 25.5), .36); side(q, W, -560, 250, 60, 50, rail(36), .34 + e * .04); side(q, W, -860, 190, 60, 62, (v) => v.shield(0, 0, 0, 42), .36);
    if (e === 2) { deck(q, h, s, (p, y) => { hatch(p, 160, y, 0, 320, 240, 26, G((v) => v.cells(0, 0, 0, 12, 9, 25)), { from: .4 }); for (const x of [620, -640]) for (const z of [-200, 200]) hatch(p, x, y, z, 270, 112, 50, G(rail(36)), { from: .36 }); for (const x of [880, 0, -900]) for (const z of [-260, 260]) hatch(p, x, y, z, 72, 72, 40, G(guard(22)), { from: .32 }); if (!i) p.hold(-300, y, 4, 12); });
      deck(q, h, s + U / 2, (p, y) => { for (const z of [-200, 200]) hatch(p, 860, y, z, 130, 110, 52, G(laser(34)), { from: .45 }); }); }
    if (e === 1) { deck(q, h, s + U / 2, (p, y) => { for (const z of [-250, 250]) hatch(p, 860, y, z, 72, 72, 40, G(guard(22)), { from: .45 }); }); side(q, W, -260, 72, 60, 40, guard(22), .36); } }); };

export { slit, hatch }; // for the test ships in turn-jsn3.js
import { jsnFlex } from './flex-jsn.js';
export const langs = { P: ['Echelon', 'Square slabs, each a step from the next. Every slab has its own long gun, and the step gives it a free mouth.'] };
export const models = { P: {
  ...wing,
  carrier1: ['Kallichore', 'Missile cruiser: four stepped slabs with recessed missile magazines and flush point defence', (k) => carrier(k, { G, merged, hatch, nose, slit, stack, side, deck, rail, pins })],
  flex1: ['Thebe', 'Modular cruiser: a clean monolithic slab with four flush-closing swappable weapon and utility bays', jsnFlex],
  ship1: ['Aitne', 'Scout: two slabs, steep step', scout],
  ship2: ['Eukelade', 'Guard cruiser: three slabs on edge', cruiser],
  ship3: ['Hegemone', 'Capital ship: four slabs in a steep diagonal stair, and a long gun in each', capital],
  ship4: ['Pax Iovis', 'Sovereign: four outer slabs frame a deep central beam canyon', sovereign],
} };
gunFits('jsn', models);
// the length of each model in metres: details too small to see at that size cost no triangles (lean.js)
lean(models, { Pfighter1: 17, Pcarrier1: 567, Pflex1: 525, Pship1: 152, Pship2: 406, Pship3: 1212, Pship4: 3000 });
