// Jovian Systems Navy, new ships of the own list (docs/reviews/2026-12-28-own-ships/GAPS.md). Black slabs, true-size cold light, no decoration.
import { M } from './kit.js';
import { cut } from './slab-jsn.js';
const U = Math.PI * 2, B = [.4, .45, 0, 1], COLD = [1, 0, .8, 0], COIL = [.3, .3, .5, 0], SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const bar = (k, x, y, z, l, h, w, col, mat = M.bare) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);

// ---- the jammer, 340 m. It carries no gun. The ship is one standing slab with a square hole in it, and the hole is the weapon: a coil as large as a house, wound round nothing.
// It turns its broad side to you and every machine that looks at it goes blind. At work the two outer slabs slide away fore and aft, and the winding stands free.
const X = 34, HOLE = 37; // centre and half width of the hole
const frame = (k, h, t, d, z, col = 'hull2', mat = B) => { for (const e of [-1, 1]) { bar(k, X, e * (h + t / 2), z, (h + t) * 2, t, d, col, mat); bar(k, X + e * (h + t / 2), 0, z, t, h * 2, d, col, mat); } };
const jammer = (k) => {
  // two leaves of armour make the body, and the space between them holds the crew, the power and the winding
  for (const e of [-1, 1]) k.at(0, e > 0 ? 3.5 : -3.5, e * 12, (q) => {
    const h = 118, w = 11, L = [-163, X - HOLE - 9, X + HOLE + 9, 158], off = e * 6; // the leaves stand a step apart
    cut(q, (L[0] + L[1]) / 2 + off, 0, 0, L[1] - L[0] - Math.abs(off) * 0, h, w, { d: 2.2, n: 7 });
    cut(q, (L[2] + L[3]) / 2 + off * .4, 0, 0, L[3] - L[2] - 6, h, w, { d: 2.2, n: 5 });
    for (const s of [-1, 1]) cut(q, X, s * (HOLE + 9 + (59 - HOLE - 9) / 2), 0, (HOLE + 9) * 2 - 2, 59 - HOLE - 9, w, { d: 1.1, n: 5, t: 1.4 });
  });
  bar(k, -86, 0, 0, 148, 104, 13, 'hull2', B); bar(k, 120, 0, 0, 64, 104, 13, 'hull2', B); for (const s of [-1, 1]) bar(k, X, s * 53, 0, 110, 8, 13, 'hull2', B);
  // the winding: five steps down to the hole, a conductor on each step. The steps go in from both sides
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const h = HOLE + 7.2 - i * 2.4, z = e * (16.5 - i * 3.6); frame(k, h, 2.4, 3.4, z, i % 2 ? '#23272f' : 'hull2', M.bare); for (const c of [.5, 1.3]) frame(k, h + c, .28, .3, z + e * 1.8, 'fold', i === 3 ? COLD : COIL); }
  frame(k, HOLE - 2.6, 2.6, 5, 0, '#4a4f57', M.bare); for (const e of [-1, 1]) for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const p = (i + .5) / 12 * 2 - 1; bar(k, X + p * HOLE, s * (HOLE + 1), e * 9, 1.1, 1.4, 12, 'gun'); bar(k, X + s * (HOLE + 1), p * HOLE, e * 9, 1.4, 1.1, 12, 'gun'); } // clamps
  // in the middle hangs the feed: a small square on four arms. The pulse starts here and the great frame throws it
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { k.strut([X + a * (HOLE - 2), b * (HOLE - 2), 0], [X + a * 6, b * 6, 0], .75, 'hull2', M.bare, 6); k.strut([X + a * (HOLE - 2), b * (HOLE - 2), 2.2], [X + a * 6, b * 6, 1.2], .16, 'fold', COIL, 4); }
  for (const e of [-1, 1]) { bar(k, X, e * 6.5, 0, 16, 3, 5, 'hull', B); bar(k, X + e * 6.5, 0, 0, 3, 10, 5, 'hull', B); for (const f of [-1, 1]) { bar(k, X, e * 5.2, f * 2.6, 10.4, .3, .2, 'fold', COLD); bar(k, X + e * 5.2, 0, f * 2.6, .3, 10.4, .2, 'fold', COLD); } } k.mod('gun', 'Jammer', X, 0, 0, HOLE);
  // two shutters lie over the winding at rest: a black ship with a hole in it. At work they slide apart
  for (const e of [-1, 1]) for (const s of [-1, 1]) k.open({ slide: [s * 52, 0, 0], from: 0, to: .7 }, (g) => { const y = e > 0 ? 3.5 : -3.5, c = HOLE + 7, w = 4.6; for (const t of [-1, 1]) { bar(g, X + s * (c + w / 2) / 2, t * c + y, e * 19.2, c + w / 2, w, 1.8, 'hull', B); bar(g, X + s * c / 2, t * (c - w / 2 + .1) + y, e * 20.1, c - w / 2, .3, .14, 'fold', COLD); } bar(g, X + s * c, y, e * 19.2, w, c * 2 - w, 1.8, 'hull', B); });
  // the stern: four square engines in a row, in a step of the slab, and between them the heat goes out
  for (const y of [-42, -14, 14, 42]) { bar(k, -166, y, 0, 14, 22, 20, 'dark', M.dark); for (const e of [-1, 1]) { bar(k, -170, y + e * 10.4, 0, 16, 1.6, 22, 'hull2', B); bar(k, -170, y, e * 10.4, 16, 20, 1.6, 'hull2', B); } k.bell(-168, y, 0, 8, { len: 13 }); }
  // engines on arms for the turn of the broad side: two at the stern, two at the bow. They lie flush in the edge of the slab
  for (const [x, s] of [[-128, 1], [-128, -1], [132, 1], [132, -1]]) k.at(x, s * 61, 0, (q) => { bar(q, 0, 0, 0, 26, 5, 15, 'dark', M.dark); q.track(0, s * 4, 0, (g) => { bar(g, 1, 0, 0, 15, 6.4, 8.4, 'hull', B); for (const e of [-1, 1]) bar(g, 1, 0, e * 4.4, 9, 3, .8, 'hull2'); g.bell(-6, 0, 0, 2.7, { len: 5 }); }, { amp: .35, slow: true }); });
  // black radiators lie in the trenches of the back edge; the windows of the bridge are cameras, so there is only one cold line at the bow
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) bar(k, -112 + i * 11, s * 57, 0, 8, 9, .5, 'rad', M.plain); k.mod('radiator', 'Radiator', -70, 57, 0, 20);
  bar(k, 158.5, 16, 0, 1, .5, 12, 'fold', COLD); bar(k, 158.6, 20, 0, 1, 5, 9, 'dark', M.dark); for (const z of [-3, 0, 3]) bar(k, 159.2, 20, z, .2, 1.6, 1.8, 'lens', [.1, .3, .5, 0]);
  k.guard(112, 62.6, 12, 3.4); k.guard(-60, -62.6, -12, 3.4, { rx: U / 2 }); k.sensor?.(92, 62.6, 12, 5);
  k.mod('reactor', 'Reactor', -96, 0, 0, 22); k.marks.reactor = [-96, 0, 0]; k.marks.bridge = [128, 8, 0]; k.marks.folder = [-40, 0, 0]; // as on the Navy ships of today, nobody sees the folder engine
};
// ---- 9. the supply tender, 42 m. A warship that hides needs somebody who hides better. Two cold black slabs hold the boxes between them, and the engines are small and slow. It drops the load in the dark, and the ship that needs it picks it up
const tender = (k) => {
  for (const e of [-1, 1]) k.at(0, e > 0 ? -.4 : .4, e * 4.4, (q) => cut(q, e * .8, 0, 0, 37, 8.2, 1.3, { d: .17, t: .26, n: 7, u: .035 }));
  bar(k, 0, -3.6, 0, 34, .7, 7.4, 'hull2', B); for (const x of [-16.4, -5.2, 6, 14.6]) bar(k, x, -1.6, 0, .7, 4.6, 7.4, 'hull2', B); for (const x of [-10.8, .4]) for (const s of [-1, 1]) k.strut([x - 5, -3.2, s * 3.5], [x + 5, 3, s * 3.5], .12, 'dark', M.bare, 4);
  // three rows of boxes: black too, with one cold line that says what is inside
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (const z of [-1.72, 1.72]) { if (i === 2 && j && z > 0) continue; const x = -10.8 + i * 5.6 + (i === 2 ? .3 : 0), y = -1.7 + j * 2.9; k.box(x, y, z, 5, 2.7, 3.2, (i + j) % 2 ? '#2b2f36' : '#1f2329', M.hull, { bevel: .08 }); for (const a of [-2.3, 2.3]) k.box(x + a, y, z, .24, 2.84, 3.34, '#3a3f47', M.bare, B0); k.box(x, y + 1.37, z, 3, .03, .1, 'fold', COLD, B0); for (const a of [-1.2, 0, 1.2]) k.box(x + a, y, z + Math.sign(z) * 1.62, .12, 2.3, .06, '#3a3f47', M.bare, B0); }
  // the crew: two people in one closed block between the slabs, and the arm that sets the boxes free
  bar(k, 11.6, -.3, 0, 5.6, 5.4, 6.2, 'hull', B); bar(k, 14.8, -.6, 0, 1.6, 3.6, 5, 'hull2', B); for (const z of [-1.4, 0, 1.4]) bar(k, 15.64, .2, z, .08, .5, .8, 'lens', [.1, .3, .5, 0]); bar(k, 15.62, -.9, 0, .06, .08, 4, 'fold', COLD); for (const e of [-1, 1]) bar(k, 11.6, 2.45, e * .9, 1.8, .03, .05, 'fold', COLD); for (const x of [10.7, 12.5]) bar(k, x, 2.45, 0, .05, .03, 1.8, 'fold', COLD);
  k.at(7.6, 2.4, 0, (q) => q.track(0, 0, 0, (g) => { g.cyl(-.4, .4, .8, .8, 0, 0, 'dark', M.bare, 'oct'); bar(g, -3.4, 1.3, 0, 7.4, .6, .8, 'hull2', B); bar(g, -.4, .7, 0, 1.2, 1.4, 1.2, 'hull2', B); bar(g, -8.2, 1.3, 0, 3.4, .4, .5, 'gun'); for (const z of [-.9, .9]) g.strut([-9.6, 1.2, 0], [-10, .1, z], .12, 'gun', M.bare, 5); }, { amp: .12, slow: true })); k.mod('gun', 'Crane', 4, 3.6, 0, 2);
  // the cold store: a block of ice takes the heat of the engines as long as the ship must not be seen
  bar(k, -17.6, -.2, 0, 3.4, 6.4, 6.6, 'hull', B); for (let i = 0; i < 6; i++) bar(k, -17.6, -2.8 + i * 1.05, 0, 3.6, .14, 6.8, 'rad', M.plain); for (const y of [-1.8, 1.5]) for (const z of [-1.8, 1.8]) { bar(k, -20, y, z, 1.8, 2.4, 2.4, 'dark', M.dark); for (const e of [-1, 1]) { bar(k, -20.4, y + e * 1.25, z, 2, .18, 2.7, 'hull2', B); bar(k, -20.4, y, z + e * 1.25, 2, 2.4, .18, 'hull2', B); } k.bell(-20, y, z, .85, { len: 1.6 }); }
  for (const [x, e] of [[-14, 1], [-14, -1], [13, 1], [13, -1]]) k.at(x, e > 0 ? -.4 : .4, e * 5.05, (q) => { bar(q, 0, 0, e * .1, 2.6, 2, .3, 'dark', M.dark); q.track(0, 0, e * .5, (g) => { g.loft([[-.7, .30, .62, 0, -e * .22], [.2, .30, .62, 0, -e * .22], [2.3, .03, .56, 0, -e * .44]], SQ2, 'hull', B, { smooth: false }); g.bell(-.55, 0, -e * .2, .27, { len: .7 }); }, { amp: .5, slow: true }); }); // it turns on four small engines, flush in the slabs
  k.sensor?.(9, 2.5, -1.8, .6); k.mod('store', 'Cargo hold', -5, 0, 0, 7); k.mod('reactor', 'Reactor', -17, 0, 0, 2.4); k.mod('radiator', 'Radiator', -17.6, 2, 0, 2); k.marks.reactor = [-17, 0, 0]; k.marks.bridge = [12, 0, 0];
};
const B0 = { bevel: 0 }, SQ2 = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
export const jsn = { o3: ['Pasithee', 'Jammer: a black slab with a hole in it. Turn your back, or lose your eyes, your lock and your missiles', jammer] };
export const jsn2 = { o15: ['Helike', 'Supply tender: two cold slabs with the boxes between them. Nobody sees it come, and that includes the ship it feeds', tender] };
