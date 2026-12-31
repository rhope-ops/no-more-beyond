// Spacers Guild, the flexible cruiser. A long triangle of struts with nine cradles of one pitch, and in the cradles whatever somebody had to spare: each module still wears the colors of the yard that built it. Straps hold it, not a mount, because no two of them fit
import { M } from './kit.js';
import { bar, tripod } from './hull-exu.js';
import { C, U, cabin, can, garden, lashed, motor, patch, row } from './spc-hulls.js';
import { hull } from './hull-exu.js';
// flat old paint. The Guild paints its ships, but nobody paints a module that goes back next month
const WORN = [.92, .12, 0, 1];
const B0 = { bevel: 0 }, SLAB = [[1, .72], [.8, 1], [-.8, 1], [-1, .72], [-1, -1], [1, -1]];
// a cradle for a module l long, w half wide, h high: two feet on the struts, two saddles with ears, and two straps over the top with a ratchet on one side
const X0 = -196, X1 = 170, R0 = 34, R1 = 61, LEAN = Math.atan((R1 - R0) / (X1 - X0)); // the triangle is wider ahead, so its three long beams lean, and a cradle lies on its beam
const cradle = (k, x, l, w, h, fn, o = {}) => k.at(x, R0 + (R1 - R0) * (x - X0) / (X1 - X0) + 4.6, 0, (q) => { for (const e of [-1, 1]) { const a = e * l * .32; bar(q, a - 2.4, a + 2.4, 0, 0, 5, w * 2 + 8, 'hull2', M.bare); for (const s of [-1, 1]) { q.strut([a, -1, s * (w * .85)], [a - e * 15, -4.6, 0], 1.7, 'truss', M.bare, 5); q.box(a, -4.4, s * 3.4, 7, 6, 1.6, 'hull2', M.bare, { bevel: .4 }); q.box(a, 5, s * (w + 3), 6, 10, 2.4, 'hull2', M.bare, { bevel: .5 }); }
    if (!o.bare) { const y = h + 3.4, z = w + 1; for (const [p, r] of [[[4, -z], [y - 6, -z]], [[y - 6, -z], [y, -z + 7]], [[y, -z + 7], [y, z - 7]], [[y, z - 7], [y - 6, z]], [[y - 6, z], [4, z]]]) q.strut([a, p[0], p[1]], [a, r[0], r[1]], 1.1, 'trim', M.haz, 4); q.box(a, h * .55, z + 1.6, 4, 6, 3, 'hull2', M.bare, B0); } }
  for (const s of [-1, 1]) bar(q, -l * .5, l * .5, 1, s * w * .55, 3, 3, 'dark', M.bare); if (fn) q.at(0, 2.6, 0, fn); }, 0, 0, LEAN);
// a hull of plates, as another yard would build it: length, half width, height, colors
const shell = (k, l, w, h, col, o = {}) => hull(k, [[-l / 2, w * .93, h * .48, h * .5], [-l * .44, w, h * .5, h * .5], [l * .44, w, h * .5, h * .5], [l / 2, w * .93, h * .48, h * .5]], o.P || SLAB, { t: 1, lean: .5, n: () => o.n || 4, col: typeof col === 'function' ? col : () => col, mat: o.mat });
export const spcFlex = (k) => {
  for (const [x, R] of [[X0, R0], [X1, R1]]) k.radial(3, (q) => { q.strut([x, R, 0], [x, -R / 2, R * .866], 3, 'truss', M.bare, 6); q.strut([x, 30, 0], [x, R, 0], 3.4, 'hull2', M.bare, 6); q.box(x, R, 0, 9, 8, 9, 'hull2', M.bare, { bevel: 1 }); }); // the ends of the three beams are tied
  tripod(k, X0, X1, R0, R1, 6.4, 2.6, 'truss', 0); k.cyl(X0 - 6, X1 + 14, 9, 9, 0, 0, 'hull2', M.bare, 'hex'); for (const [i, x] of [-196, -74, 48, 170].entries()) { k.ring(x, 33, 5.4, 6, ['hull', 'bone', 'hull2', 'hull'][i], M.bare, { n: 3 }); k.radial(3, (q) => q.strut([x, 9, 0], [x, 31, 0], 3, 'hull2', M.bare, 6)); }
  // the people live ahead, behind a tank of water
  k.sec('Cabins', [180, 0, 0], [1, 0, .1], (q) => { q.cyl(172, 190, 26, 36, 0, 0, 'hull2', M.bare, 'hex'); cabin(q, 226, 30, 'bone', 'teal'); can(q, 224, 0, 45, 78, 15, 'rust'); can(q, 220, 0, -45, 70, 15, 'hull'); for (const e of [-1, 1]) for (const x of [204, 240]) q.strut([x, 0, e * 20], [x, 0, e * 34], 4, 'hull2', M.bare, 6); q.sensor(196, 40, 0, 11, { rz: .1 }); q.at(0, 0, 0, (p) => { p.sensor(204, 34, 0, 8); p.shield(182, 38, 0, 9); }, Math.PI); for (const e of [-1, 1]) q.at(0, 0, 0, (p) => { p.box(181, 34, 0, 13, 5, 13, 'hull2', M.bare, { bevel: 1 }); p.guard(181, 37, 0, 4.6); }, e * .8); }, { dist: 90 });
  // nine cradles, three on each side of the triangle. The pitch is one, the loads are not
  const P = [108, -13, -134], S = 'Cradles';
  k.sec(`${S} above`, [-20, 40, 0], [0, 1, .1], (q) => {
    cradle(q, P[0], 104, 27, 21, (p) => { shell(p, 104, 27, 20, (j, i, m) => (((i || 0) * 3 + j + (m || 0)) % 5 ? '#6d7377' : '#565c60'), { mat: WORN }); p.at(8, 20.6, 0, (v) => { v.box(0, 1.6, 0, 26, 3.2, 26, 'hull2', M.bare, { bevel: 1 }); v.box(0, 5, 0, 17, 5, 17, 'hull2', M.bare, { bevel: 1.6 }); v.rail(0, 7.4, 0, 10, { amp: .45 }); }); p.box(-30, 21.4, 0, 18, 2.4, 22, 'hull2', M.bare, { bevel: .6 }); }); // a gun house of the Union, plate and all
    cradle(q, P[1], 88, 22, 26, (p) => { for (const e of [-1, 1]) p.capsule(0, 13, e * 11.6, 11, 58, e > 0 ? 'foil' : 'tank', e > 0 ? M.foil : M.hull); });
    cradle(q, P[2], 96, 25, 16, (p) => { shell(p, 96, 25, 15, '#22252b', { P: [[1, 1], [-1, 1], [-1, -1], [1, -1]], n: 5, mat: WORN }); for (const x of [-26, 20]) p.cells(x, 15.4, 0, 5, 6, 5.4); }); }, { dist: 110 });
  k.sec(`${S} starboard`, [-20, -20, 40], [0, -.5, 1], (q) => q.at(0, 0, 0, (w) => {
    cradle(w, P[0] - 6, 92, 22, 24, (p) => garden(p, 0, 11, 0, 84, 21, 24, { col: 'teal', leaf: 6 }));
    cradle(w, P[1], 0.01 + 96, 24, 0, null, { bare: 1 }); // this one waits for a load
    cradle(w, P[2] + 4, 104, 26, 24, (p) => { shell(p, 100, 26, 22, patch('ochre', 'rust', 3), { mat: WORN }); lashed(p, 14, 22.4, 8.6, (x, y) => p.rail(x, y, 0, 10, { amp: .4, ry: -.4 })); p.at(-30, 22.4, 0, (v) => v.guard(0, .6, 0, 5.6)); }); }, U / 3), { dist: 110 });
  k.sec(`${S} port`, [-20, -20, -40], [0, -.5, -1], (q) => q.at(0, 0, 0, (w) => {
    cradle(w, P[0], 100, 22, 28, (p) => { row(p, -44, 3, 11.6, 6.2, -12); row(p, -44, 3, 11.6, 6.2, 0); row(p, -44, 3, 11.6, 6.2, 12); row(p, -44, 2, 11.6, 18.4, -6); });
    cradle(w, P[1] + 5, 92, 24, 20, (p) => { shell(p, 92, 24, 18, (j) => (j === 1 ? '#e9ecef' : '#dfe3e6'), { n: 3, mat: WORN }); for (const [i, x] of [-28, 0, 28].entries()) p.at(x, 18.4, i === 1 ? 6 : -7, (v) => (i === 1 ? v.shield(0, 0, 0, 7) : v.guard(0, 0, 0, 5))); });
    cradle(w, P[2], 100, 23, 24, (p) => { can(p, -4, 11.6, 0, 92, 11.6, 'navy'); can(p, 0, 22, -14, 60, 7, 'bone'); p.hold(20, 23.4, 1, 6); }); }, -U / 3), { dist: 110 });
  // the drive: one new motor and two old ones
  k.sec('Drive', [-210, 0, 0], [-1, 0, .1], (q) => { q.cyl(-214, -196, 34, 30, 0, 0, 'hull2', M.bare, 'hex'); for (const x of [-206]) q.folder(x, 0, 0, 27); q.box(-205, 35, 0, 15, 6, 17, 'hull2', M.bare, { bevel: 1 }); q.laser(-205, 38.4, 0, 6.4, { ry: Math.PI }); q.drum(-236, 19, 34); q.marks.reactor = [-236, 0, 0]; motor(q, -284, 0, 0, 60, 24, 'navy', { home: 1, n: 5, s: 2 }); q.mir((p, m) => { p.strut([-214, 6, 26], [-238, 4, 54], 5, 'truss', M.bare, 6); p.strut([-214, -10, 24], [-262, 0, 52], 4, 'truss', M.bare, 6); motor(p, -262, 2, 62, 66, 19, m > 0 ? 'rust' : 'ochre', { home: 1, n: 4, s: m > 0 ? 4 : 8 }); p.strut([-226, 8, 12], [-226, 25, 47], 4.4, 'truss', M.bare, 6); p.strut([-206, 16, 26], [-222, 24, 44], 2.6, 'truss', M.bare, 6); p.heat(-226, 24, 46, 40, 74, { rx: -.5 }); }); }, { dist: 110 });
};
