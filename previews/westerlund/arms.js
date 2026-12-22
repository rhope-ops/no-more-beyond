// Weapons and sensors of each fleet. Every faction builds its own, so a gun tells you whose ship it is. All point along +x and stand on +y.
// A function gets the yard k at the mount, the size s and the options o. yard.js calls ARMS[fleet][job]; pal.arms names the fleet.
import { M } from './kit.js';
const Q = Math.PI / 2, U4 = Math.PI / 4, up = (k, x, y, z, fn) => k.at(x, y, z, fn, 0, 0, Q), plug = (k, h, r0, r1, col = 'dark', mat = M.dark, prof = 'round') => up(k, 0, 0, 0, (q) => q.cyl(0, h, r0, r1, 0, 0, col, mat, prof));
const WEDGE = [[1, -1], [1, .1], [.7, 1], [-.7, 1], [-1, .1], [-1, -1]], EDGE = [[1, 0], [0, 1], [-1, 0], [0, -1]], BK = [.4, .45, 0, 1];
// whip antennas: a few thin rods of different lengths
const whips = (k, s, n, o = {}) => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * s * .22, z = (i % 2 - .5) * s * .2, h = s * (o.h ?? 1.5) * (1 - i * .19); k.strut([x, 0, z], [x - h * .1, h, z * 1.5], s * .018, 'hull2', M.bare, 5); k.box(x, s * .05, z, s * .09, s * .1, s * .09, 'dark', M.dark); } };

// muzzle to breech along +x, from 0 to l. r is the half width of the gun. A ship is built round one of these
const along = (l, step, fn) => { const n = Math.max(2, Math.round(l / step)); for (let i = 0; i < n; i++) fn(l * (i + .5) / n, i, n); };

export const ARMS = {
  // Spacers: welded from what there was. Open frames, coils, drums, a container as a breech
  spc: {
    spine(k, l, r, beam) {
      if (beam) { // cutting beam: a row of salvaged lenses in hoops, strung on three pipes, and foil bottles at the back
        k.radial(3, (q) => q.cyl(0, l * .97, r * .09, r * .09, r * .86, 0, 'truss', M.bare)); along(l, r * 1.9, (x, i, n) => { k.ring(x, r * .8, r * .13, r * .12, i % 3 ? 'hull2' : 'trim', i % 3 ? M.bare : M.haz, { n: 24 }); k.cyl(x - r * .03, x + r * .03, r * .7, r * .7, 0, 0, 'lens', M.glass); }); k.cyl(0, l * .99, r * .1, r * .1, 0, 0, 'hot', M.bare, 'hex'); k.cyl(l * .97, l, r * .98, r * 1.1, 0, 0, 'trim', M.haz, 'round', { open: true }); k.radial(5, (q) => q.cyl(-r * 1.1, r * .4, r * .26, r * .26, r * .62, 0, 'foil', M.foil), .3); return; }
      for (const s of [-1, 1]) k.box(l * .5, 0, s * r * .34, l, r * .5, r * .16, 'hull2', M.bare); k.radial(4, (q) => q.cyl(0, l * .97, r * .07, r * .07, r * .92, 0, 'truss', M.bare), .78); // mass driver: two bars, coils of every make, a container as a breech
      along(l, r * 1.1, (x, i) => { k.ring(x, r * .78, r * .16, r * (i % 4 === 1 ? .3 : .2), ['hull2', 'rust', 'dark', 'hull2', 'teal'][i % 5], M.bare, { n: 20 }); if (i % 4 === 2) k.box(x, r * 1.02, 0, r * .5, r * .3, r * .5, 'trim', M.haz); }); k.box(-r * .7, 0, 0, r * 1.8, r * 1.5, r * 1.5, 'c1', M.hull); k.row(4, -r * 1.4, 0, (x) => k.box(x, 0, 0, r * .1, r * 1.6, r * 1.6, 'dark', M.bare)); k.ring(l * .98, r * .8, r * .2, r * .12, 'trim', M.haz, { n: 24 });
    },
    cut(k, s) { // mining laser: three tubes in a cage that was once a crane, with thick hoses
      plug(k, s * .3, s * .7, s * .6, 'hull2', M.bare, 'oct'); for (const z of [-.6, .6]) k.strut([0, s * .2, s * z], [s * .1, s * 1.1, s * z], s * .1, 'trim', M.haz, 6); k.at(0, s * 1.05, 0, (q) => { q.cyl(-s * .8, s * .3, s * .5, s * .55, 0, 0, 'hull2', M.hull, 'oct'); q.radial(3, (p) => { p.cyl(s * .2, s * 2.6, s * .2, s * .17, s * .3, 0, 'bone', M.hull); p.cyl(s * 2.6, s * 2.64, s * .14, s * .14, s * .3, 0, 'lens', M.glass); p.cyl(s * 1.2, s * 1.4, s * .25, s * .25, s * .3, 0, 'rust', M.bare); }); for (const x of [.9, 1.7, 2.45]) q.ring(s * x, s * .54, s * .05, s * .08, 'trim', M.haz, { n: 18 }); }); k.tube([[-s * .7, s * .9, 0], [-s * 1.2, s * .6, s * .2], [-s * .9, 0, s * .3]], s * .09, 'dark', M.dark);
    },
    rail(k, s, o) {
      k.box(-s * .2, s * .1, 0, s * 2.4, s * .2, s * .9, 'hull2', M.bare); const lattice = o.v ?? k.r() < .45;
      if (lattice) { // lattice gun: three rods in rings, and a container full of capacitors
        for (const [y, z] of [[.86, 0], [.5, -.24], [.5, .24]]) k.strut([-s * .6, s * y, s * z], [s * 4.3, s * y, s * z], s * .05, 'truss', M.bare, 5); k.row(9, -s * .1, s * 4.2, (x, i) => k.ring(x, s * .27, s * .035, s * .06, i % 4 ? 'dark' : 'trim', i % 4 ? M.bare : M.haz, { y: s * .62, n: 14 }));
        k.box(-s * .95, s * .66, 0, s * 1.3, s * .72, s * .72, ['c1', 'c2', 'c3'][Math.floor(k.r() * 3)], M.hull); k.row(4, -s * 1.4, -s * .5, (x) => k.box(x, s * .66, 0, s * .05, s * .77, s * .77, 'dark', M.bare));
      } else { // coil gun: a pipe with thick windings, three bottles behind it
        k.cyl(-s * .7, s * 3.9, s * .15, s * .13, s * .62, 0, 'dark', M.bare); k.row(7, s * .15, s * 3.3, (x, i) => { k.cyl(x - s * .13, x + s * .13, s * .3, s * .3, s * .62, 0, i % 3 === 1 ? 'rust' : 'hull2', M.bare); }); k.cyl(s * 3.75, s * 4.05, s * .2, s * .2, s * .62, 0, 'trim', M.haz);
        for (const z of [-.3, 0, .3]) k.cyl(-s * 1.45, -s * .6, s * .15, s * .15, s * (z ? .42 : .72), s * z, 'foil', M.foil);
      }
      for (const x of [-.3, .7, 1.7]) for (const z of [-.36, .36]) k.strut([s * Math.min(x, .9), s * .16, s * z], [s * x, s * .56, s * z * .5], s * .055, 'truss', M.bare, 5); k.box(-s * .2, s * .3, s * .5, s * .5, s * .36, s * .22, 'trim', M.haz);
    },
    laser(k, s) { // rock cutter in an open frame: one big lens, two small ones, flaps against the glare
      plug(k, s * .22, s * .6, s * .56, 'hull2', M.bare, 'oct'); for (const z of [-.72, .72]) { k.strut([-s * .3, s * .2, s * z], [0, s * 1.02, s * z], s * .07, 'trim', M.haz, 6); k.strut([s * .4, s * .2, s * z], [0, s * 1.02, s * z], s * .07, 'trim', M.haz, 6); } k.strut([0, s * 1.02, -s * .74], [0, s * 1.02, s * .74], s * .08, 'dark', M.bare, 6);
      for (const [y, z, r, l] of [[.92, 0, .34, 1.1], [1.42, -.26, .17, .8], [1.42, .26, .17, .95]]) { k.cyl(-s * .7, s * l, s * r, s * r * .92, s * y, s * z, r > .3 ? 'hull' : 'hull2', M.hull); k.cyl(s * l, s * (l + .03), s * r * .76, s * r * .76, s * y, s * z, 'lens', M.glass); } for (const e of [-1, 1]) k.box(s * 1.24, s * (.92 + e * .38), 0, s * .34, s * .03, s * .66, 'dark', M.dark); k.cyl(-s * 1, -s * .7, s * .22, s * .3, s * .92, 0, 'dark', M.bare);
    },
    guard(k, s) { // twin autocannon on a post, ammunition drum on one side only
      for (const a of [0, 2.1, 4.2]) k.strut([Math.cos(a) * s * .45, 0, Math.sin(a) * s * .45], [0, s * .5, 0], s * .07, 'truss', M.bare, 5); k.box(-s * .1, s * .66, 0, s * .8, s * .3, s * .34, 'hull', M.hull); for (const z of [-.09, .09]) { k.cyl(s * .2, s * 1.5, s * .045, s * .04, s * .7, s * z, 'dark', M.bare, 'hex'); k.cyl(s * .3, s * .85, s * .07, s * .07, s * .7, s * z, 'hull2', M.bare, 'hex'); }
      k.at(-s * .1, s * .66, s * .38, (q) => q.cyl(-s * .17, s * .17, s * .34, s * .34, 0, 0, 'trim', M.haz), 0, Q, 0); k.box(s * .24, s * .78, 0, s * .06, s * .62, s * .9, 'hull2', M.hull);
    },
    cells(k, s, nx, nz) { // launch tubes in a frame: the lids do not match, and some are gone
      k.box(0, s * .1, 0, (nx + .3) * s, s * .2, (nz + .3) * s, 'dark', M.dark); for (const z of [-1, 1]) for (const y of [.35, .8]) k.box(0, s * y, z * (nz + .15) * s / 2, (nx + .4) * s, s * .1, s * .1, 'truss', M.bare); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(x * (nx + .2) * s / 2, s * .5, z * (nz + .15) * s / 2, s * .14, s, s * .14, 'trim', M.haz);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - (nx - 1) / 2) * s, z = (j - (nz - 1) / 2) * s, t = k.r(); up(k, x, 0, z, (q) => { q.cyl(s * .1, s * .84, s * .38, s * .38, 0, 0, 'hull2', M.bare, 'oct'); q.cyl(s * .84, s * (t < .15 ? .85 : .94), s * .32, s * .3, 0, 0, t < .15 ? 'void' : t < .5 ? 'rust' : t < .75 ? 'bone' : 'teal', t < .15 ? M.void : M.plain, 'oct'); }); }
    },
    shield(k, s) { // a flat coil on four legs
      for (let i = 0; i < 4; i++) { const a = i * Q + .78; k.strut([Math.cos(a) * s * .5, 0, Math.sin(a) * s * .5], [Math.cos(a) * s * .8, s * .55, Math.sin(a) * s * .8], s * .05, 'truss', M.bare, 5); } up(k, 0, 0, 0, (q) => { q.ring(s * .58, s * .86, s * .1, s * .09, 'rust', M.bare, { n: 28 }); for (const r of [.62, .4, .2]) q.ring(s * .58, s * r, s * .05, s * .05, r === .4 ? 'fold' : 'hull2', r === .4 ? M.glow : M.bare, { n: 24 }); q.radial(4, (w) => w.box(s * .55, s * .44, 0, s * .05, s * .84, s * .07, 'truss', M.bare)); });
    },
    sensor(k, s) { // flat arrays from different ships, bolted to one post, and a few whips. Small mounts get one panel, large ones three
      whips(k, s, 2, { h: s < 3 ? 1.5 : 1.25 }); if (s < 3) return; const big = s > 7, H = big ? .62 : .4;
      const panel = (q, x, y, z, h, w, col, ry, tilt) => q.at(x * s, y * s, z * s, (p) => { p.box(0, 0, 0, s * .07, s * h, s * w, col, M.hull, { bevel: s * .012 }); const n = Math.round(w / .15), m = Math.round(h / .15); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) p.box(s * .04, s * h * .9 * ((j + .5) / m - .5), s * w * .9 * ((i + .5) / n - .5), s * .02, s * h * .78 / m, s * w * .78 / n, 'dark', M.glass, { bevel: 0 }); p.box(-s * .06, 0, 0, s * .06, s * h * .5, s * w * .4, 'hull2', M.bare, { bevel: s * .01 }); }, 0, ry, tilt);
      k.at(-s * .42, 0, 0, (q) => { q.box(0, s * .04, 0, s * .3, s * .08, s * .3, 'hull2', M.bare, { bevel: s * .015 }); q.strut([0, 0, 0], [0, s * H, 0], s * .045, 'truss', M.bare, 6); panel(q, .1, H, 0, big ? .46 : .3, big ? .6 : .45, 'bone', 0, .16); if (big) { panel(q, -.06, H - .02, .12, .32, .46, 'rust', -Q * 1.35, .1); panel(q, -.06, H - .02, -.12, .32, .46, 'teal', Q * 1.35, .1); } }); },
  },

  // Exun: warship guns from a state yard. Closed armour, turrets with barrels in rows
  exu: {
    spine(k, l, r, beam) {
      if (beam) { // lance: mirror stages in armoured collars, a deep square shade at the front
        k.cyl(0, l * .9, r * .34, r * .3, 0, 0, 'dark', M.bare, 'oct'); along(l * .9, r * 2.2, (x, i) => { k.cyl(x - r * .5, x + r * .5, r * .96, r * .96, 0, 0, i % 2 ? 'hull' : 'hull2', M.hull, 'oct'); k.cyl(x + r * .5, x + r * .53, r * .8, r * .8, 0, 0, 'lens', M.glass, 'oct'); k.radial(4, (q) => q.box(x, r * 1, 0, r * .7, r * .12, r * .5, 'white', M.plain)); }); k.loft([[l * .88, r * .9, r * .9], [l * .92, r * 1.16, r * 1.16], [l, r * 1.16, r * 1.16]], 'oct', 'hull', M.hull, { open: true }); k.loft([[l, r * 1.02, r * 1.02], [l * .92, r * .9, r * .9], [l * .89, r * .5, r * .5]], 'oct', 'dark', M.dark, { open: true }); k.cyl(l * .885, l * .892, r * .6, r * .6, 0, 0, 'lens', M.glass, 'oct'); return; }
      for (const s of [-1, 1]) { k.box(l * .48, 0, s * r * .62, l * .96, r * 1.5, r * .5, 'hull', M.hull, { bevel: r * .1 }); k.box(l * .5, 0, s * r * .3, l, r * .8, r * .14, 'dark', M.bare); } // spinal railgun: two armoured beams, bolted cross frames, plate over plate
      along(l * .94, r * 2.4, (x, i) => { k.box(x, 0, 0, r * .5, r * 1.9, r * 2.1, 'hull2', M.hull, { bevel: r * .12 }); if (i % 2) k.box(x, 0, 0, r * .16, r * 1.94, r * 2.14, 'trim', M.plain); }); k.box(-r * .5, 0, 0, r * 1.4, r * 2, r * 2.3, 'hull', M.hull); for (const y of [-1, 1]) k.box(l * .96, y * r * .72, 0, r * 1.1, r * .3, r * 1.9, 'hull2', M.hull);
    },
    cut(k, s) { // mining laser: a square armoured barrel with cooling ribs, on a warship mount
      plug(k, s * .24, s * .8, s * .74, 'hull2', M.hull, 'oct'); for (const z of [-.62, .62]) k.box(0, s * .75, s * z, s * 1, s * 1.1, s * .2, 'hull', M.hull, { taper: [.7, 1] }); k.box(s * .1, s * 1, 0, s * 1.7, s * .9, s * .9, 'hull', M.hull); k.box(s * 1.7, s * 1, 0, s * 1.9, s * .56, s * .56, 'hull2', M.hull); k.row(6, s * 1.1, s * 2.3, (x) => k.box(x, s * 1, 0, s * .08, s * .72, s * .72, 'dark', M.bare)); k.box(s * 2.7, s * 1, 0, s * .3, s * .72, s * .72, 'trim', M.haz); k.box(s * 2.86, s * 1, 0, s * .04, s * .46, s * .46, 'lens', M.glass);
    },
    rail(k, s) {
      const n = s > 16 ? 3 : s > 5 ? 2 : 1; plug(k, s * .26, s * .86, s * .8, 'dark', M.dark, 'oct'); k.loft([[-s * 1.25, s * .52, s * .24, s * .54], [-s * .9, s * .86, s * .36, s * .6], [s * .3, s * .86, s * .36, s * .6], [s * .95, s * .56, s * .18, s * .46]], WEDGE, 'hull', M.hull, { smooth: false }); k.box(-s * .5, s * .98, 0, s * .8, s * .06, s * .8, 'hull2', M.hull); k.box(-s * .75, s * .74, 0, s * .26, s * .2, s * 1.96, 'hull2', M.hull);
      for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * s * .46; k.box(s * 1.05, s * .52, z, s * .7, s * .3, s * .3, 'hull2', M.hull); for (const e of [-1, 1]) k.box(s * 2.5, s * (.52 + e * .085), z, s * 2.7, s * .07, s * .17, 'dark', M.bare); k.row(3, s * 1.75, s * 3.7, (x) => k.box(x, s * .52, z, s * .14, s * .3, s * .26, 'hull2', M.plain)); }
    },
    laser(k, s) { // beam director: a short armoured telescope between two cheeks, half behind its shutter
      plug(k, s * .24, s * .8, s * .74, 'hull2', M.hull, 'oct'); for (const z of [-.74, .74]) k.box(-s * .05, s * .72, s * z, s * 1.15, s * 1.05, s * .2, 'hull', M.hull, { taper: [.7, 1] }); k.loft([[-s * .75, s * .36, s * .36, s * .86], [-s * .55, s * .58, s * .52, s * .86], [s * .62, s * .58, s * .52, s * .86], [s * .8, s * .5, s * .45, s * .86]], 'oct', 'hull2', M.hull); k.cyl(s * .78, s * .83, s * .4, s * .4, s * .86, 0, 'lens', M.glass, 'oct');
      k.box(s * .86, s * 1.24, 0, s * .08, s * .34, s * .98, 'hull', M.hull); k.box(s * .86, s * .5, 0, s * .08, s * .3, s * .98, 'hull', M.hull); k.box(-s * .1, s * 1.42, 0, s * .8, s * .06, s * .3, 'trim', M.plain);
    },
    guard(k, s) { // flat gun house, four barrels in a square bundle
      plug(k, s * .16, s * .62, s * .6, 'dark', M.dark, 'oct'); k.loft([[-s * .65, s * .4, s * .16, s * .32], [-s * .3, s * .56, s * .22, s * .36], [s * .3, s * .5, s * .2, s * .36], [s * .62, s * .26, s * .12, s * .32]], WEDGE, 'hull', M.hull, { smooth: false }); for (const y of [-.06, .06]) for (const z of [-.06, .06]) k.cyl(s * .5, s * 1.55, s * .04, s * .035, s * (.36 + y), s * z, 'dark', M.bare, 'hex'); k.box(s * 1.2, s * .36, 0, s * .08, s * .26, s * .26, 'hull2', M.bare); k.box(-s * .2, s * .62, s * .2, s * .24, s * .14, s * .2, 'hull2', M.plain);
    },
    cells(k, s, nx, nz) { k.box(0, s * .16, 0, (nx + .7) * s, s * .36, (nz + .7) * s, 'hull', M.hull); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - (nx - 1) / 2) * s, z = (j - (nz - 1) / 2) * s; k.box(x, s * .36, z, s * .84, s * .1, s * .84, 'hull2', M.hull, { bevel: s * .05 }); k.box(x - s * .4, s * .43, z, s * .08, s * .06, s * .5, 'dark', M.bare); if (j % 4 === 0) k.box(x + s * .2, s * .415, z, s * .1, s * .02, s * .5, 'trim', M.plain); } }, // armoured deck hatches with a hinge each
    shield(k, s) { k.box(0, s * .12, 0, s * 1.7, s * .24, s * 1.7, 'hull2', M.hull); for (const x of [-.4, .4]) for (const z of [-.4, .4]) { k.box(s * x, s * .3, s * z, s * .7, s * .16, s * .7, 'hull', M.hull); k.box(s * x, s * .385, s * z, s * .5, s * .03, s * .5, 'dark', M.glass); } k.box(0, s * .3, 0, s * 1.5, s * .05, s * .035, 'fold', M.glow); k.box(0, s * .3, 0, s * .035, s * .05, s * 1.5, 'fold', M.glow); }, // four flat plates with a lit cross
    sensor(k, s) { if (s < 3) return whips(k, s, 2); k.box(0, s * .3, 0, s * .5, s * .6, s * .5, 'hull', M.hull, { taper: [.7, .7] }); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) k.box(x * s * .23, s * .32, z * s * .23, x ? s * .05 : s * .3, s * .34, z ? s * .05 : s * .3, 'dark', M.glass); k.at(0, s * .58, 0, (q) => { q.strut([0, 0, 0], [0, s * .8, 0], s * .025, 'hull2', M.bare, 5); for (const y of [.36, .58]) q.strut([0, s * y, -s * .2], [0, s * y, s * .2], s * .018, 'hull2', M.bare, 4); }); }, // four fixed flat panels and one yard mast
  },

  // Jovian Navy: black blocks without a visible mechanism; a line of light is the only sign of what they do
  jsn: {
    spine(k, l, r, beam) {
      if (beam) { // a needle of light between black fins that never touch it
        k.box(l * .48, 0, 0, l * .96, r * .16, r * .16, 'fold', M.glow, { bevel: r * .02 }); along(l * .96, r * 2.6, (x, i) => { k.box(x, 0, 0, r * .5, r * 1.6, r * 1.6, 'hull2', BK, { bevel: r * .04 }); }); k.radial(4, (q) => q.box(l * .48, r * .68, 0, l * .96, r * .4, r * .1, 'hull', BK, { bevel: r * .02 }), U4); return; }
      for (const s of [-1, 1]) k.box(l * .5, 0, s * r * .56, l, r * 1.3, r * .7, 'hull', BK, { bevel: r * .04 }); k.box(l * .5, 0, 0, l * .985, r * .5, r * .5, 'dark', M.bare, { bevel: r * .02 }); along(l * .96, r * 1.7, (x) => k.box(x, r * .3, 0, r * .7, r * .1, r * .34, 'fold', M.glow, { bevel: r * .02 })); k.box(-r * .4, 0, 0, r * 1, r * 1.5, r * 1.9, 'hull2', BK); // one bar cut along its length, with cold light in the cut
    },
    cut(k, s) { k.box(0, s * .2, 0, s * 1.4, s * .4, s * .9, 'hull2', BK); for (const e of [-1, 1]) k.box(s * .9, s * .8, e * s * .3, s * 3, s * .8, s * .34, 'hull', BK, { taper: [.5, .8] }); k.box(s * .9, s * .84, 0, s * 2.8, s * .1, s * .28, 'fold', M.glow, { bevel: .01 }); k.box(-s * .7, s * .7, 0, s * .5, s * .7, s * .8, 'hull2', BK); }, // mining laser: two wedges with the beam between them
    rail(k, s) { k.box(-s * .3, s * .22, 0, s * 1.5, s * .44, s * .9, 'hull2', BK); for (const e of [-1, 1]) k.at(0, 0, 0, (q) => q.box(s * 1.35, s * .72, e * s * .26, s * 5, s * .62, s * .36, 'hull', BK, { taper: [1, .9] })); k.box(s * 1.3, s * .7, 0, s * 4.7, s * .05, s * .18, 'fold', M.glow, { bevel: .01 }); k.box(-s * .95, s * .7, 0, s * .38, s * .56, s * .3, 'hull2', BK); },                                     // one bar, split along its length
    laser(k, s) { k.box(-s * .1, s * .2, 0, s * 1.2, s * .4, s * .8, 'hull2', BK); k.loft([[-s * .9, s * .3, s * .3, s * .85], [-s * .2, s * .62, s * .62, s * .85], [s * 2.6, s * .1, s * .1, s * .85]], EDGE, 'hull', BK, { smooth: false }); k.box(s * 2.62, s * .85, 0, s * .12, s * .12, s * .12, 'lens', M.glass); for (const e of [-1, 1]) k.strut([-s * .1, s * .87, e * s * .615], [s * 2.5, s * .85, e * s * .115], s * .022, 'fold', M.glow, 4); }, // a spike with two lit edges
    guard(k, s) { k.box(0, s * .4, 0, s * .8, s * .8, s * .8, 'hull', BK); k.box(s * .405, s * .52, 0, s * .02, s * .06, s * .6, 'fold', M.glow, { bevel: .005 }); for (const z of [-.18, .18]) k.box(s * .8, s * .34, s * z, s * .9, s * .13, s * .13, 'hull2', BK); },                                                                        // a cube with two square barrels
    cells(k, s, nx, nz) { k.box(0, s * .1, 0, (nx + .3) * s, s * .2, (nz + .3) * s, 'dark', M.dark); for (let i = 0; i < nx; i++) { k.box((i - (nx - 1) / 2) * s, s * .4, 0, s * .8, s * .5, nz * s, 'hull', BK, { bevel: s * .02 }); for (let j = 0; j < nz; j++) k.box((i - (nx - 1) / 2) * s, s * .66, (j - (nz - 1) / 2) * s, s * .5, s * .03, s * .62, 'void', M.void, { bevel: .005 }); k.box((i - (nx - 1) / 2 + .5) * s, s * .22, 0, s * .06, s * .04, nz * s * .96, 'fold', M.glow, { bevel: .005 }); } }, // slats with dark slots
    shield(k, s) { k.box(0, s * .1, 0, s * .8, s * .2, s * 1.2, 'hull2', BK); for (const x of [-.24, 0, .24]) { k.box(s * x, s * .75, 0, s * .07, s * 1.3, s * (1.3 - Math.abs(x)), 'hull', BK, { bevel: .01 }); k.box(s * x, s * 1.41, 0, s * .05, s * .03, s * (1.2 - Math.abs(x)), 'fold', M.glow, { bevel: .005 }); } },                                 // three standing panes
    sensor(k, s) { k.box(0, s * .1, 0, s * .8, s * .2, s * .5, 'hull2', BK); k.row(3, -s * .25, s * .25, (x, i) => k.box(x, s * (.6 + i * .16), 0, s * .06, s * (1 + i * .32), s * .3, 'hull', BK, { bevel: .01 })); },                                                                                                                            // three thin blades
  },
};
