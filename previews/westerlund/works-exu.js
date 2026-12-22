// Extrasolar Union: shipyards and defenses. State dockyards: bolted plate over square frames, box girders, everything on a rail and everything numbered.
// info.slip = the free room for one ship: { p: middle, way: the direction in which it leaves, up, l, h, w }. Nothing of the yard stands in it or before it (check: works-slip).
import { M } from './kit.js';
const U = Math.PI * 2, OCT = [[1, .42], [.62, 1], [-.62, 1], [-1, .42], [-1, -.5], [-.7, -1], [.7, -1], [1, -.5]], CG = ['c1', 'c2', 'c1', 'white', 'c1', 'c3'];
export const row = (n, a, b, fn) => { for (let i = 0; i < n; i++) fn(n < 2 ? (a + b) / 2 : a + (b - a) * i / (n - 1), i); };
// a plain bar: 16 triangles, for small parts and for edges that nobody sees near. A box has 64
export const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]], bar = (k, x, y, z, l, h, w, col = 'hull2', mat = M.hull) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);
export const lamp = (k, x, y, z, l, h, w) => bar(k, x, y, z, l, h, w, 'window', M.glow);
// marks the free room. way and up are unit vectors
export const slip = (k, p, way, up, l, h, w) => { k.info.slip = { p, way, up, l, h, w }; k.mod('frame', 'Slip', ...p, Math.min(h, w) * .4); };
// habitat drum with bolted ribs on two bearings; it has its own axle
const drum = (k, x, l, R, g, band, way = 1) => k.spin(x, R, g, (q) => { q.cyl(x - l / 2, x + l / 2, R, R, 0, 0, 'hull', M.win); for (const e of [-.5, .5]) q.ring(x + l * e, R, R * .045, l * .05, 'dark', M.bare, { n: 40 }); q.radial(12, (p, i) => p.box(x, R * 1.02, 0, l * .82, R * .06, R * (i % 4 ? .11 : .36), i % 4 ? 'hull2' : band, M.hull)); }, way);
// a store of ship plate: posts with arms, and stacks of single plates that stand on edge between them. x0..x1 long, root at y 0, grows to +y
const plates = (k, x0, x1, h, w, n) => { k.mod('store', 'Plate store', (x0 + x1) / 2, h / 2, 0, h * .6); const L = (x1 - x0) / n; bar(k, (x0 + x1) / 2, .8, 0, x1 - x0 + 2, 1.6, w + 2, 'hull2', M.hull); row(n + 1, x0, x1, (x) => { for (const e of [-1, 1]) bar(k, x, h * .52, e * w * .52, 1.8, h * 1.04, 1.8, 'hull2', M.hull); bar(k, x, h * .4, 0, 1, 1, w, 'dark', M.bare); bar(k, x, h * 1.05, 0, 2, 1.2, w + 2.4, 'trim', M.haz); });
  for (let i = 0; i < n; i++) { const m = 5 + Math.floor(k.r() * 4); for (let j = 0; j < m; j++) { const a = h * k.rand(.62, .94), l = L * k.rand(.76, .88); bar(k, x0 + L * (i + .5), 1.6 + a / 2, (j - 3.5) * w / 8.4, l, a, w * .055, ['white', 'hull', 'tank', 'hull'][(i + j) % 4], M.hull); } } };
// containers on a wall, each on its rails, one loose piece for a group
const boxes = (k, x0, n, s, rows, r, group = 3) => { const l = s * 2.4 * 1.06; k.mod('store', 'Parts store', x0 + n * l / 2, r + rows * s / 2, 0, s * 2); for (const e of [-.36, .36]) bar(k, x0 + n * l / 2, r + s * .06, e * s, n * l, s * .14, s * .12, 'dark', M.bare); row(n + 1, x0, x0 + n * l, (x) => { bar(k, x, r + s * .05, 0, s * .1, s * .2, s * 1.1, 'hull2', M.bare); });
  for (let i = 0; i < n; i += group) k.loose([x0 + (i + group / 2) * l, r + rows * s / 2, 0], (q) => { for (let u = i; u < Math.min(n, i + group); u++) for (let v = 0; v < rows; v++) q.can(x0 + l * (u + .5), r + s * (.64 + v * 1.04), 0, s * 2.4, s, CG[Math.floor(q.r() * CG.length)]); }); };
// the crane of the Union: a portal of two armoured legs on bogies and a double box girder, with a trolley between the girders. Rails at y 0, half gauge g, height h
const portal = (k, x, g, h, o = {}) => k.at(x, 0, 0, (q) => { const l = o.l || 26, t = l * .24; q.mod('crane', 'Gantry', 0, h, 0, l * .6);
  q.mir((p) => { p.box(0, 1.6, g, l * 1.15, 3.2, 6, 'dark', M.dark); row(4, -l * .42, l * .42, (a) => bar(p, a, 1, g, 3.6, 2.2, 7, 'hull2', M.bare)); for (const e of [-1, 1]) { p.box(e * l * .36, h / 2 + 1, g, t, h, 6.4, 'hull', M.hull, { taper: [1, .9] }); bar(p, e * l * .36, h * .5, g + 3.4, t * .5, h * .7, .8, 'hull2', M.dark); } p.box(0, h * .42, g, l * .6, 2.4, 3, 'hull2', M.hull); p.box(0, 4.6, g + 3.2, l * .5, 2.2, 1, 'trim', M.haz); p.box(0, h * .7, g + 1, l * .5, h * .16, 4, 'hull', M.win); });
  for (const e of [-1, 1]) { q.box(e * l * .36, h + t * .5, 0, t, t, g * 2 + 12, 'hull', M.hull); q.box(e * l * .36, h + t * 1.05, 0, t * .7, 1, g * 2 + 4, 'hull2', M.dark); bar(q, e * l * .52, h + t * .5, 0, .8, t * .5, g * 1.7, 'trim', M.haz); q.row(5, -g * .8, g * .8, (z) => bar(q, e * l * .36, h + t * .5, z, t * 1.08, t * 1.06, 1.4, 'hull2', M.bare)); }
  const z = o.z ?? g * .3; q.box(0, h + t * .9, z, l * .95, t * .8, l * .62, 'hull2', M.hull); q.box(-l * .1, h + t * 1.5, z, l * .4, t * .8, l * .36, 'hull', M.win); for (const e of [-1, 1]) bar(q, e * l * .16, h - 1, z, 2, t * 1.6, 5, 'dark', M.bare); q.box(0, h - t * .9, z, l * .62, 1.8, 9, 'trim', M.haz); for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) bar(q, a * l * .24, h - t * .9 - 1.4, z + b * 3.2, 2.2, 1.4, 2.2, 'dark', M.bare); for (const e of [-1, 1]) lamp(q, e * l * .2, h - .6, z + e * 6, 3, .7, 1.4); });
// control tower that looks along +x: a stepped house with a deep window band
const tower = (k, x, y, z, s) => k.at(x, y, z, (q) => { q.bridge(0, s * .4, 0, s, { mast: 0 }); q.box(-s * 1.1, s * .9, 0, s * .5, s * 1.5, s * .5, 'hull2', M.hull); q.sensor(-s * 1.1, s * 1.6, 0, s * .8); });

export const yards = {
  yard1: ['Number Three Dock', 'Small shipyard: a graving box, plate on five sides', (k) => {
    // the box: the room inside is 200 x 62 x 108 m, open to +x
    const X0 = -100, X1 = 104, Y0 = -36, Y1 = 34, Z = 55, T = 12, c = (X0 + X1) / 2, L = X1 - X0; slip(k, [2, -1, 0], [1, 0, 0], [0, 1, 0], 196, 61, 105);
    k.box(c, Y0 - 6, 0, L, 12, Z * 2 + T * 2, 'hull', M.hull, { bevel: 2 }); k.box(c, Y0 - 13, 0, L * .94, 4, Z * 1.5, 'hull2', M.dark); k.greeb(c, Y0 - 14, 0, L * .84, Z * 1.6, 34, 5, -1);
    k.mir((q, s) => {
      q.box(c, (Y0 + Y1) / 2, Z + T / 2, L, Y1 - Y0 + 2, T, 'hull', M.hull, { bevel: 1.6 }); q.plating(X0 + 4, X1 - 4, 9, Z + T + 1, 40, 9, 2.4); bar(q, c, Y0 + 9, Z + T + .8, L * .97, 9, 2.4, 'hull2', M.dark);
      row(8, X0 + 8, X1 - 8, (x) => { q.box(x, -3, Z + T + 3, 5, Y1 - Y0 + 4, 8, 'hull2', M.hull, { taper: [1, 1] }); bar(q, x, Y1 + .4, Z + T * .5, 7, 3, T + 2, 'hull2', M.hull); }); q.box(X1 - 3, (Y0 + Y1) / 2, Z + T / 2, 8, Y1 - Y0 + 8, T + 5, 'hull2', M.hull); bar(q, X1 + 1.4, (Y0 + Y1) / 2, Z + T / 2, 1, Y1 - Y0 - 4, 5, 'trim', M.haz);
      bar(q, c, Y1 + 2.4, Z + 7, L * .98, 1.4, 2.6, 'dark', M.bare); // crane rail
      // inside: two galleries, light along each, and shores that wait against the wall
      for (const y of [-14, 10]) { bar(q, c, y, Z - .7, L * .94, 1.2, 2, 'hull2', M.bare); bar(q, c, y + 7, Z - .1, L * .9, 5, .6, 'dark', M.win); lamp(q, c, y + 11.6, Z - .3, L * .9, .5, .7); } row(9, X0 + 14, X1 - 12, (x) => bar(q, x, -2, Z - .4, 2.4, Y1 - Y0 - 8, 1.4, 'hull2', M.hull)); for (const i of [0, 1, 2]) bar(q, X1 - 14 - i * 5, 18, Z + T + 2.9, 2.6, 18, .8, 'white', M.hull); // dock number three
      row(6, X0 + 25, X1 - 23, (x) => { bar(q, x, -22, Z - .8, 9, 6, 1.4, 'trim', M.haz); bar(q, x, -22, Z - 1.5, 5, 3, .6, 'dark', M.bare); });
      row(5, X0 + 24, X1 - 14, (x) => { bar(q, x, Y1 + 5, Z + 1.6, 7, 3.4, 2, 'dark', M.dark); lamp(q, x, Y1 + 4.6, Z + .5, 5.6, 2.2, .5); }); // flood lights
      s > 0 ? q.at(0, 4, Z + T + 6, (p) => plates(p, -74, 78, 30, 26, 6), U / 4) : q.at(0, 0, 0, (p) => { for (const y of [-19, 6]) p.at(0, y, Z + T + 5, (w) => { w.box(1, .3, 0, 168, 2, 20, 'hull2', M.hull); boxes(w, -79, 4, 15.6, 1, 1.3, 2); }, U / 4); });
    });
    // keel blocks in two lines, and the head of the dock
    for (const z of [-15, 15]) row(12, X0 + 14, X1 - 14, (x, i) => bar(k, x, Y0 + 1.6, z, 7, 3.4, 9, i % 3 ? 'hull2' : 'trim', i % 3 ? M.bare : M.haz)); for (const z of [-38, 38]) bar(k, c, Y0 + .3, z, L * .94, .7, 3, 'trim', M.haz);
    k.box(X0 - 13, -3, 0, 28, Y1 - Y0 + 18, Z * 2 + T * 2 + 6, 'hull', M.win, { bevel: 4 }); bar(k, X0 + 1.4, -4, 0, 1.4, 44, 92, 'hull2', M.dark); for (const y of [-19, 11]) lamp(k, X0 + 2.2, y, 0, .5, .8, 84); bar(k, X0 + 2.4, -4, 0, 1.6, 26, 34, 'dark', M.dark); bar(k, X0 + 3.2, -17.5, 0, 1.2, 2, 36, 'trim', M.haz); bar(k, X0 + 3.2, 9.5, 0, 1.2, 2, 36, 'trim', M.haz); row(5, -13, 13, (z) => bar(k, X0 + 3.4, -4, z, .5, 25, 1, 'hull2', M.bare));
    k.mirY((q) => q.greeb(X0 - 13, 39, 0, 22, 110, 14, 6)); k.box(X0 - 13, -3, 0, 6, Y1 - Y0 + 20, Z * 2 + T * 2 + 8, 'earth', M.hull); tower(k, X0 - 12, 41, 0, 9);
    // the roof: armoured leaves, shut over the after half, and the portal over the open half
    k.mir((q) => { for (let i = 0; i < 3; i++) { q.box(X0 + 15 + i * 26, Y1 + 5, Z * .52, 25, 5, Z * 1.02, i === 1 ? 'hull2' : 'hull', M.hull, { bevel: 1 }); bar(q, X0 + 15 + i * 26, Y1 + 8, Z * .5, 5, 1.6, Z * .9, 'hull2', M.dark); bar(q, X0 + 15 + i * 26, Y1 + 5, Z + 4, 20, 4, 6, 'dark', M.bare); } bar(q, X0 + 41, Y1 + 8, 2, 76, 1.2, 2.2, 'trim', M.haz); }); k.at(0, Y1 + 3, 0, (q) => portal(q, 40, Z + 7, 20));
    // behind the head: crew drum, reactor, radiators
    k.cyl(X0 - 24, -214, 11, 11, -3, 0, 'dark', M.bare, 'oct'); k.at(0, -3, 0, (q) => { q.mod('crew', 'Crew quarters', -152, 30, 0, 20, 1); drum(q, -152, 34, 42, .35, 'earth'); q.loft([[-184, 16, 16], [-180, 24, 24], [-174, 24, 24], [-171, 14, 14]], 'oct', 'hull', M.hull); q.drum(-200, 20, 26); q.mir((p) => p.heat(-198, 0, 18, 40, 92)); q.dock(-214, 0, 0, 0.01); q.at(-214, 0, 0, (p) => p.dock(0, 0, 0, 9), 0, Math.PI); });
    k.mir((q) => { q.guard(X0 - 13, 42, 46, 4.4); q.at(0, 0, 0, (p) => p.guard(60, 49, 40, 4.4), Math.PI); }); k.shield(-40, -50, 0, 10, { rx: Math.PI });
  }],
};

export const defences = {
  def1: ['Right of Reply', 'Long gun: one railgun behind a face plate', (k) => {
    k.at(-88, 0, 0, (q) => q.spine(0, 0, 0, 236, 10));
    // face plate: two courses of tiles, leaning back from the muzzle, on a frame that carries the shock into the hull
    const F = 118, course = (r0, r1, x, t, th, col, gap) => k.radial(8, (q, i) => q.at(x, r0, 0, (p) => { const a = r0 * .414 - gap, b = r1 * .414 - gap; p.plate([[0, -a], [0, a], [(r1 - r0) / Math.cos(t), b], [(r1 - r0) / Math.cos(t), -b]], th, Array.isArray(col) ? col[i % col.length] : col, M.hull); }, 0, 0, U / 4 + t), U / 16);
    course(14, 40, F, .3, 5, ['hull', 'hull2'], .6); course(37, 66, F - 13, .42, 6, ['hull2', 'hull'], .8); course(16, 60, F - 9, .38, 2, 'dark', -.4); k.radial(8, (q) => { q.box(F - 2, 17, 0, 9, 5, 10, 'hull2', M.hull); q.strut([F - 27, 46, 0], [38, 24, 0], 2.6, 'hull2', M.bare, 6); q.strut([F - 13, 25, 0], [40, 21, 0], 2, 'dark', M.bare, 6); q.box(F - 28, 48, 0, 5, 4, 28, 'hull2', M.bare); });
    k.ring(F + 3, 15, 2.4, 3, 'earth', M.hull, { n: 8, a0: 1 / 16 });
    // hull round the breech: capacitor blocks between armoured frames
    for (const e of [-1, 1]) k.box(-8, e * 21, 0, 100, 18, 44, 'hull', M.hull, { bevel: 2.4 }); k.mir((q) => { q.plating(-54, 38, 0, 23, 46, 5, 3); q.box(-8, 0, 25, 92, 8, 4, 'hull2', M.dark); }); for (const x of [-60, 44]) k.loft([[x - 5, 27, 33], [x + 5, 27, 33]], OCT, 'hull2', M.hull); row(6, -46, 30, (x) => { for (const e of [-1, 1]) { k.box(x, e * 31, 0, 9, 5, 34, 'hull2', M.bare); k.box(x, e * 33.6, 0, 6, 1, 26, 'dark', M.dark); } }); k.mod('battery', 'Capacitor vault', -8, 26, 0, 22);
    // three pairs of gyros aim the whole fort: closed wheels, one pair for each axis
    const gyro = (q, r, t) => { q.mod('gyro', 'Gyro housing', 0, t, 0, r); q.at(0, 0, 0, (p) => p.loft([[-t, r, r], [t * .5, r, r], [t * .8, r * .9, r * .9], [t * .8, r * .74, r * .74], [t * 1.05, r * .68, r * .68], [t * 1.05, r * .3, r * .3], [t * 1.18, r * .26, r * .26]], 'oct', 'hull', M.hull), 0, 0, U / 4); q.at(0, t * .1, 0, (p) => p.cyl(-t * .14, t * .14, r * 1.02, r * 1.02, 0, 0, 'hull2', M.dark, 'oct'), 0, 0, U / 4); row(8, 0, U * 7 / 8, (a) => q.box(Math.cos(a) * r * .82, t * .82, Math.sin(a) * r * .82, r * .09, t * .12, r * .09, 'dark', M.bare)); };
    k.mir((q) => q.at(-8, 0, 28, (p) => { gyro(p, 24, 12); }, U / 4)); k.mirY((q) => q.at(-8, 34, 0, (p) => gyro(p, 20, 11))); k.at(-104, 0, 0, (q) => { gyro(q, 27, 8); q.at(0, 0, 0, (p) => p.box(0, -8, 0, 40, 4, 40, 'hull2', M.hull)); }, 0, 0, U / 4);
    k.box(-78, 0, 0, 40, 36, 36, 'hull', M.win, { bevel: 3 }); k.mod('crew', 'Crew quarters', -78, 0, 14, 12); tower(k, -74, 18, 0, 7.4);
    // behind: reactor and radiators, all of it in the shadow of the plate
    k.cyl(-112, -150, 9, 9, 0, 0, 'dark', M.bare, 'oct'); k.cyl(-150, -156, 14, 11, 0, 0, 'hull2', M.hull, 'oct'); k.drum(-138, 18, 24); k.mir((q) => q.heat(-134, 0, 16, 34, 46)); k.at(-154, 0, 0, (q) => q.dock(-2, 0, 0, 8), 0, Math.PI);
    for (const a of [1, 3, 5, 7]) k.at(0, 0, 0, (q) => q.guard(46, 34, 0, 4.4), a * U / 8); k.mir((q) => q.shield(44, 0, 27, 8, { rx: U / 4 }));
  }],
};
