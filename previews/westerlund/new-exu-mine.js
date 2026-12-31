// Extrasolar Union, the mining ship in the new shape: a flat wedge over an open hall, and two armoured prongs that carry the lasers. People do all the work, so a person works each laser, in a low armoured post that grows out of the prong. new-exu.js puts it into set P.
import { M } from './kit.js';
import { CH, chisel, cheek, drives, seat, vane, conn, jets, bar, hull, top, ports } from './hull-exu.js';
import { cab, TONE, LIT } from './new-exu-roles.js';
import { craft } from './new-exu-craft.js';
import { stamp } from './carrier-bay.js';
const tug = (k) => { k.haul = () => k; craft.craft3[2](k); }; // the tug of the fleet, parked: without its load and its lines
export const mine = {
  craft2: ['Sapper 12', 'Mining ship: warship lasers for hard rock, and a crew that sees what it cuts', (k) => {
    const A = [[-76, 16, 9], [-70, 19, 11], [-40, 23, 13], [-34, 21, 12]], D = [[-22, 24, 13], [-16, 27, 15], [32, 27, 15]], N = [[24, 17, 5, 11.4], [33, 17.6, 5.6, 11.4], [66, 4.4, 1.7, 9.2], [71, 2.8, 1.1, 9]], G = [[20, 6, 6, 0, 21], [36, 7, 6.6, 0, 21.6], [72, 2.6, 2.2, 0, 18.4], [77, 1.3, 1.1, 0, 18]], R = { x0: -8, x1: 32, y0: -10, y1: 8, z: 15.4 };
    k.cyl(-38, -18, 5, 5, 0, 0, 'dark', M.bare, 'oct'); k.folder(-28, 0, 0, 10); k.marks.folder = [-28, 0, 0]; k.mir((q) => cheek(q, [[-37, 21.6, 1], [-19, 23.6, 1]], 13, 8, { t: .5, n: 3 }));
    chisel(k, D, { t: .55, n: [5, 4, 4], band: 'mars', at: [1, 0] });
    // the hall: cut out of the hull, open only ahead. Lit walls, a flat deck, and a yellow edge where the deck ends
    { const { x0, x1, y0, y1, z } = R, c = (y0 + y1) / 2, h = y1 - y0, l = x1 - x0; k.carve(k.cur, k.m.clone().invert(), [x0, y0, -z], [x1 + 30, y1, z]); bar(k, x0 - .6, x1, y0 - .4, 0, .9, z * 2 + 1.6, 'hull2'); bar(k, x0, x1 - .5, y0 + .1, 0, .14, z * 2 - .4, 'hull', [.8, 0, .14, 0]); bar(k, x0 - .6, x1, y1 + .4, 0, .9, z * 2 + 1.6, 'hull2'); bar(k, x0 - .8, x0, c, 0, h, z * 2 + 1.6, 'hull', [.8, 0, .2, 0]); k.mir((q) => { bar(q, x0, x1, c, z + .4, h, .8, 'hull', [.8, 0, .2, 0]); bar(q, x1 - .4, x1 + .5, c, z + .9, h + 2, 1.8, 'trim', M.haz); bar(q, x0 + 1, x1 - 2, y1 - .3, z * .55, .4, 1.4, 'bay', M.glow); for (const x of [-4, 2.4, 8.8]) { q.box(x, y0 + 2.8, z - 2.1, 5.6, 5.4, 3.8, x > 0 ? 'c1' : 'c2', M.hull, { bevel: .2 }); bar(q, x - 2.2, x + 2.2, y0 + 4.4, z - 4.05, .4, .1, 'trim', M.haz); } });
      bar(k, x1 - .4, x1 + .5, y0 - .9, 0, 1.8, z * 2 + 3.6, 'trim', M.haz); for (const w of [-7.5, -2.5, 2.5, 7.5]) bar(k, x0, x0 + .3, y0 + 9, w, 5, 3.6, 'bay', LIT); for (const x of [4, 16, 27]) bar(k, x - .5, x + .5, y1 - .8, 0, 1.4, z * 2, 'hull2', M.bare); k.mod('tank', 'Processing bay', 12, -4, 0, 10); k.info.bay = [12, y0, 0];
      k.rock(9, y0 + 4.2, 0, 4.6, 'ore'); for (const [x, w, r] of [[17, 3, 1.2], [19, -2.4, .9], [15, -5, .8], [2, 5.4, 1], [22, 1, .7]]) k.rock(x, y0 + r * .7, w, r, 'ore'); for (const [x, w, a] of [[15.4, .4, Math.PI], [9.6, 6.6, 1.7], [7, -6.8, -1.6], [19.6, 5, 2.6], [23, -5, 0]]) k.suit(x, y0 + .1, w, a); }
    conn(k, 24.6, 16, 3.8, -.02); k.mir((q) => { seat(q, D, CH, 0, -10, .5, (p) => { p.box(0, .2, 0, 3.4, 1.8, 3, 'hull2', M.hull, { bevel: .2 }); p.guard(0, 1.1, 0, 2.2, { amp: 1.1 }); }); ports(q, D, CH, 0, 0, 22, .3, 9); seat(q, D, CH, 6, 6, .45, (p) => { p.box(0, .1, 0, 3.4, .5, 3, 'hull2', M.haz, { bevel: .1 }); p.box(0, .3, 0, 2.4, .4, 2.1, 'hull', M.hull, { bevel: .1 }); }, .4); }); k.crane(-16.4, 14.8, 0, 3.6, { ry: Math.PI, slow: 0, amp: .5 });
    k.sec('Laser bow', [28, 6, 0], [1, .05, .2], (q) => { chisel(q, N, { t: .4, n: [5, 4, 4], band: 'earth', at: [1, 0] }); cab(q, 51, top(N, 51) - .34, 0, 3); q.sensor(37, top(N, 37) - .3, 0, 3.4);
      q.mir((p, m) => { hull(p, G, CH, { t: .4, n: (j) => [5, 4, 5, 0, 4, 4, 4, 0][j], col: (j, i, s) => (j < 3 && s === 1 && i === 0 ? (m > 0 ? 'white' : 'mars') : TONE(j, i, s)) });
        const g = (x) => { const t = (x - 36) / 36; return [6.6 - t * 4.4, 21.6 - t * 3.2]; };
        for (const s of [1, -1]) p.at(0, 0, 0, (w) => { const [y, z] = g(47); w.box(47, y - .2, z, 9, 1.6, 6.4, 'hull2', M.hull, { bevel: .3 }); w.cutter(48, y + .5, z, 4.2, { amp: .1, slow: 0 }); }, 0, 0, 0, [1, s, 1]);
        { const [y, z] = g(38); bar(p, 36, 40.6, y + .3, z, 1, 3); cab(p, 38.4, y + .8, z, 1, { band: 'mars' }); }
        // three anchor guns on the inside of each prong: they hold a piece while the lasers cut it off
        p.box(38, -1, 14.4, 5, 5.4, 3, 'hull2', M.hull, { bevel: .2 }); p.box(40.4, -1, 14.4, .7, 5, 2.8, 'trim', M.haz, { bevel: .1 }); for (const e of [-1.6, 0, 1.6]) { p.cyl(40.7, 42, .5, .5, -1 + e, 14.4, 'dark', M.bare, 'oct'); p.loft([[41.9, .32, .32, -1 + e, 14.4], [43.4, .05, .05, -1 + e, 14.4]], 'oct', 'white', M.hull); }
        jets(p, 68, 2.5, 18.7, 1); jets(p, 62, 9.6, 3.6, 1, .6); p.box(60, -2.2, 16.6, 1.4, .8, .5, 'window', M.glow, { bevel: .1 }); p.box(34.6, 5, 11, .8, .8, 2, 'window', M.glow, { bevel: .1 }); }); }, { weak: 1, dist: 48 });
    k.sec('Drive block', [-34, 0, 0], [-1, 0, -.2], (q) => { q.torn(-35, 15, 9); chisel(q, A, { t: .55, n: [4, 3, 3], band: 'mars', at: [0, 0] }); q.marks.reactor = [-58, 0, 0]; q.mod('reactor', 'Reactor', -58, 0, 0, 8); drives(q, -77, 16, 7.6, 3, 12); q.mir((p) => { vane(p, -56, 0, 20, [-14, 15], [-11, 6], 17); jets(p, -72, 7, 12, 1.4, .7); });
      for (const x of [-61, -45.5]) { const y = top(A, x); q.at(x, y + 2.5, 0, (p) => stamp(p, tug)); for (const e of [-2.6, 0]) q.box(x + e, y + .7, 0, .9, 2.4, 2.2, 'hull2', M.bare, { bevel: .1 }); bar(q, x - 4.6, x + 3, y + .1, 0, .5, 4.6, 'trim', M.haz); } }, { weak: 1, dist: 50 });
    k.hold(1.6, 15.2, 2, 2.8); }],
};
