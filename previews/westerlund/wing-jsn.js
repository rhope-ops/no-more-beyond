// Jovian Systems Navy: a fighter and its carrier, in the square slabs of new-jsn.js. One cybernetic human flies the fighter. The pilot is wired into a sealed pod and sees through the sensors, so there is no glass. The Navy flies no drones.
// new-jsn.js gives its own parts to carrier(), so both files have one set of slabs, hatches and guns.
import { M } from './kit.js';
import { cut } from './slab-jsn.js';
import { carrierBay, bayBox, stamp } from './carrier-bay.js';
const U = Math.PI * 2, B = [.4, .45, 0, 1], EDGE = [.3, .6, 0, 0], COLD = [1, 0, .8, 0], SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]], OCT = Array.from({ length: 8 }, (_, i) => [Math.cos((i + .5) * U / 8), Math.sin((i + .5) * U / 8)]);
const bar = (k, x, y, z, l, h, w, col, mat = M.plain) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);
// ---- the fighter: 17 m. Two standing slabs: the starboard one is a step ahead and a step lower, so the pod looks over it. Between them, from bow to stern: the gun, the pod, the tanks, the reactor
const GUN = { x: -2.6, y: -.95, l: 10.4 }, GRIPS = [[-4.2, 2.75], [.6, 2.75]], TUBE = [[7.62, .1, 1.75], [5.42, 1.2, -1.75]];
const leaf = (k, x, z, y0, fine) => k.at(0, y0, 0, (k) => { const l = 13.6, h = 3.6, w = 1.15, s = Math.sign(z); if (fine) cut(k, x, 0, z, l, h, w, { d: .11, t: .2, n: 5, u: .03 }); else bar(k, x, 0, z, l, h, w, 'hull', B); if (!fine) for (const y of [-1, 1]) for (const e of [-1, 1]) bar(k, x, y * (h / 2 - .03), z + e * (w / 2 - .03), l + .02, .09, .09, '#6a7480', EDGE); if (!fine) for (const a of [-1, 1]) for (const e of [-1, 1]) bar(k, x + a * (l / 2 - .03), 0, z + e * (w / 2 - .03), .09, h, .09, '#6a7480', EDGE); if (!fine) for (const a of [-1, 1]) for (const y of [-1, 1]) bar(k, x + a * (l / 2 - .03), y * (h / 2 - .03), z, .09, .09, w, '#6a7480', EDGE);
  bar(k, x - .6, -.5, z + s * (w / 2 + .01), 6.4, .06, .03, 'fold', COLD); bar(k, x + 3.6, .5, z + s * (w / 2 + .02), 1, .4, .04, 'gun', EDGE); // the seam of the armour, and the plate with the number
  for (const a of [-1, 1]) { bar(k, x + a * 5.9, a * 1.1, z + s * (w / 2), .9, .9, .16, '#4a4f57', M.bare); for (const e of [-1, 1]) bar(k, x + a * 5.9 + e * .22, a * 1.1, z + s * (w / 2 + .06), .28, .6, .1, 'hot', M.hot); } // thrusters, flush
});
// fine: the fighter alone, with armour blocks and trenches. In a bay it keeps few triangles
const body = (k, fine) => { leaf(k, 1.1, 1.75, -.75, fine); leaf(k, -1.1, -1.75, .35, fine);
  bar(k, -.6, -1.75, 0, 12.4, .5, 2.4, 'hull2', B); for (const x of [-6.4, -.7, 4.6]) bar(k, x, -.2, 0, .5, 2.6, 2.4, 'hull2', B); // keel and frames
  // the pod: a closed box on shock legs. A cable as thick as an arm goes from it to the reactor: the pilot is a part of the craft
  k.loft([[-.2, .72, .7, .85], [.1, .95, .95, .85], [3.9, .95, .95, .85], [4.3, .7, .7, .85]], SQ, '#4a4f57', M.hull); for (const y of [-.12, 1.82]) bar(k, 2, y, 0, 3.6, .06, 1.3, 'fold', COLD); for (const x of [.7, 3.3]) k.loft([[x - .09, 1, 1, .85], [x + .09, 1, 1, .85]], SQ, 'dark', M.bare); k.strut([-.2, 1.2, .3], [-5.6, 1.2, .3], .13, 'gun', M.bare, 5); k.strut([-.2, 1.2, -.3], [-5.6, 1.2, -.3], .13, 'gun', M.bare, 5);
  // the roof: a third slab, flush with the port one. It closes the craft from above. A cold square shows the hatch over the pod
  { const x0 = -7, x1 = 5.7, y = 2.02, z = 1.16; bar(k, (x0 + x1) / 2, y - .1, 0, x1 - x0, .3, z * 2, 'hull', B); for (const e of [-1, 1]) bar(k, (x0 + x1) / 2, y + .04, e * (z - .03), x1 - x0, .07, .08, '#6a7480', EDGE); for (const x of [x0, x1]) bar(k, x, y - .1, 0, .06, .32, z * 2, '#6a7480', EDGE); for (const e of [-1, 1]) { bar(k, 2.4 + e * .6, y + .06, 0, .05, .02, 1.3, 'fold', COLD); bar(k, 2.4, y + .06, e * .62, 1.2, .02, .05, 'fold', COLD); } }
  // eyes of the pilot: four lenses in the step of the bow
  bar(k, 6, 1.1, 0, 2.4, .7, 1.5, 'hull2', B); for (const [y, z] of [[1.25, -.45], [1.25, 0], [1.25, .45], [.95, 0]]) bar(k, 7.21, y, z, .04, .16, .26, 'lens', [.1, .3, .5, 0]);
  // tanks and reactor
  for (const y of [.15]) for (const z of [-.6, .6]) k.loft([[-5.4, .3], [-5.1, .52], [-1.5, .52], [-1.1, .3]].map(([x, r]) => [x, r, r, y, z]), OCT, '#33373d', M.bare, { smooth: true }); bar(k, -3.3, -1, 0, 3.6, .9, 2, 'dark', M.bare);
  // the gun: two rails in square sleeves on the middle line
  { const { x, y, l } = GUN; bar(k, x + .8, y, 0, 2, 1.1, 1.1, '#4a4f57', M.hull); for (const e of [-1, 1]) { bar(k, x + l / 2, y, e * .17, l, .36, .14, 'dark', M.bare); } for (const u of [.36, .56, .76]) bar(k, x + l * u, y, 0, .7, .6, .7, '#4a4f57', M.bare); bar(k, x + l - .3, y, 0, .6, .66, .76, '#4a4f57', M.bare); bar(k, x + l + .01, y, 0, .02, .24, .18, 'void', M.void); }
  for (const [x, y, z] of TUBE) { bar(k, x + .14, y, z, .12, .56, .56, '#4a4f57', M.bare); bar(k, x + .21, y, z, .03, .4, .4, 'void', M.void); } // one missile in each slab
  // drive: one slit across the stern between the slabs
  bar(k, -7.4, .1, 0, 1.6, 3.4, 2.3, 'hull2', B); k.loft([[-8.7, 1.0, 1.6, .1], [-7.8, .8, 1.3, .1]], SQ, 'dark', M.hot, { open: true, smooth: false }); k.loft([[-8.7, 1.08, 1.75, .1], [-7.6, 1.15, 1.85, .1]], SQ, '#4a4f57', M.bare, { open: true, smooth: false }); for (const y of [-.8, .1, 1]) bar(k, -8.22, y, 0, .04, .34, 1.4, 'engine', M.glow);
  for (const [x, y] of GRIPS) { bar(k, x, 2.38, 0, .6, .76, .5, '#4a4f57', M.bare); } };
const CRAFT = { box: [-8.8, 8, -2.7, 2.8, -2.55, 2.55], grips: GRIPS, draw: body };
const fighterHull = (k) => body(k, true);
const fighter = (k) => { stamp(k, fighterHull); k.info.eye = [2.4, .95, 0]; k.info.look = [1, 0, 0]; k.info.grips = GRIPS.map(([x, y]) => [x, y, 0]); k.marks.bridge = [2, .85, 0]; k.marks.reactor = [-7, .1, 0]; k.mod('bridge', 'Pilot pod', 2, .85, 0, 1.1); k.mod('reactor', 'Reactor', -7, .1, 0, 1.2); for (const z of [-.6, .6]) k.mod('tank', 'Tank', -3.3, .15, z, .6);
  k.mod('gun', 'Spine railgun', 1, GUN.y, 0, .8); k.mouth('spine', GUN.x + GUN.l + .02, GUN.y, 0, .1, { in: 3 }); k.mod('missiles', 'Missile tube', 5, .9, 0, .8); k.mods.at(-1).n = 2; for (const [x, y, z] of TUBE) k.mouth('tube', x + .32, y, z, .16, { in: 2.4 }); for (const y of [-.7, .9]) k.exhaust(-8.5, y, 0, .5, 1.2); };
export const craft = CRAFT;

// ---- the carrier: 560 m. Four slabs in a stair. The two in the middle are bays: from outside they are closed black faces like all the others
const BAY = { craft: CRAFT, cols: 6, rows: 2, back: [2, 3], doors: 'jaw', hide: 1, lit: .5, store: 7, skin: { wall: 'hull', in: 'dark', rim: 'hull', rail: '#4a4f57', lamp: 'bay', mark: '#5a626c', back: '#9fb2c6', mat: B } };
export const carrier = (k, { G, merged, hatch, nose, slit, stack, side, deck, rail, pins }) => { const { W, H, L } = bayBox(BAY), w = 140, h = 30, F = L + 1.5, l = 420;
  const at = [['Gun slab', 72, 57, h, 10, l], ['Upper bay', 24 - F / 2, 19, h, 3, l - F], ['Lower bay', -24 - F / 2, -19, h, -3, l - F], ['Drive slab', -72, -57, h, -10, l]];
  stack(k, { w, core: 17, sink: 10, fold: 0, dist: 90, at }, (q, i, _, len) => { const X = len / 2; slit(q, -X - .5, 96, 6); if (i === 0) q.marks.bridge = [X - 60, 0, 0]; if (i === 3) q.marks.reactor = [-X + 90, 0, 0];
const f = .3 + i * .03, R = 24, up = (a, fn) => (v) => v.at(0, 0, 0, fn, 0, 0, a), long = up(.2, (v) => v.rail(-8.4, 0, 0, 8.4, { wait: 1, amp: .1 })); merged(q, () => { side(q, w, 60, 56, 14, 18, long, f, R); side(q, w, -90, 56, 14, 18, long, f, R); side(q, w, -20, 58, 14, 6, (v) => v.cells(0, 0, 0, 9, 2, 6), f, R); side(q, w, 110, 27, 14, 14, up(.35, (v) => v.laser(-6.3, 0, 0, 7, { wait: 1, amp: .35 })), f, R); side(q, w, -150, 40, 14, 15, (v) => v.shield(0, 0, 0, 9), f, R); });
    if (i === 1 || i === 2) { // the front of the slab is a hollow box round the bay
      const a = (h - H) / 2, b = (w - W) / 2, m = X + F / 2, E = (x, y, z, L1, h1, w1) => bar(q, x, y, z, L1, h1, w1, '#6a7480', EDGE), t = .8; for (const e of [-1, 1]) { q.box(m, e * (h / 2 - a / 2), 0, F, a, w, 'hull', B, { bevel: .3 }); q.box(m, 0, e * (w / 2 - b / 2), F, H, b, 'hull', B, { bevel: .1 }); for (const s of [-1, 1]) { E(m, e * (h / 2 - .4), s * (w / 2 - .4), F, t, t); E(X + F - .4, 0, 0, .1, .1, .1); } E(X + F - .35, e * (h / 2 - .4), 0, t, t, w); E(X + F - .35, 0, e * (w / 2 - .4), t, h, t); }
      q.at(X + F - 1, 0, 0, (p) => carrierBay(p, { ...BAY, empty: i === 1 ? [7] : [4, 10] })); for (const e of [-1, 1]) q.at(X + F, 0, e * (W / 2 + b / 2), (p) => { bar(p, .02, 0, 0, .06, H * .8, .5, 'fold', COLD); });
      q.mir((p) => pins(p, m, h * .3, w / 2, F * .8, 3)); return; }
    nose(q, X, 150, 6.4, 22, { from: .3 }); const s = i ? U / 2 : 0; merged(q, () => deck(q, h, s, (p, y) => { hatch(p, -10, y, 0, 84, 60, 6, G((v) => v.cells(0, 0, 0, 12, 9, 6.4)), { from: .32, reach: 15.4 }); hatch(p, 90, y, 0, 42, 19, 15, G(rail(6)), { from: .32, reach: 15.4 }); for (const x of [-120, 150]) for (const z of [-46, 46]) hatch(p, x, y, z, 15, 15, 9, G((v) => v.at(0, 0, 0, (g) => g.guard(0, 0, 0, 5, { wait: 1, amp: 1.7 }), 0, 0, .025)), { from: .32, reach: 15.4 }); if (!i) p.hold(-160, y, 2, 5.6); })); }); };
export const wing = { fighter1: ['Isonoe', 'Fighter: one pilot, wired into the pod. No glass, no robot, no second gun', fighter] };
