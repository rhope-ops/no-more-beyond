// Extrasolar Union, the small craft in the new shape: crew shuttle, tug and cargo tender. People do all the work, and they do it behind plate: each one has a small citadel, half sunk in the hull, with one slit to look out. The same form as new-exu-roles.js
import { M } from './kit.js';
import { bay, fins, leg, pipe, slab, tank } from './craft-gear.js';
import { small } from './small.js';
import { CH, chisel, drives, seat, vane, jets, bar, hull } from './hull-exu.js';
import { tug } from './tug-exu.js';
import { cab, row, SQU, CHBOX, TONE } from './new-exu-roles.js';
const U = Math.PI * 2;
export const craft = {
  craft1: ['Cutter 7', 'Crew shuttle: navy liberty boat, two pilots and sixteen seats', (k) => {
    const D = [[-6.4, 2.3, 1.3], [-5.2, 2.8, 1.6], [3.4, 2.7, 1.6]], N = [[3.3, 2.7, 1.6], [9.4, 1, .42]];
    chisel(k, D, { t: .07, n: [4, 3, 3], band: 'earth', at: [1, 0] }); chisel(k, N, { t: .07, n: [2, 2, 2] }); cab(k, 4.6, 1.16, 0, 2, { rz: -.13 }); k.loft([[-3.4, .7, .06, 1.6], [-2.4, 1, .42, 1.7], [2.8, 1.05, .5, 1.72]], SQU, 'hull', M.hull, { smooth: false }); k.marks.reactor = [-5, 0, 0]; k.mod('reactor', 'Reactor', -5, 0, 0, 1.4); drives(k, -6.5, 2.3, 1.05, 2, 1.7);
    k.mir((q) => { for (let i = 0; i < 6; i++) seat(q, D, CH, 0, -2.6 + i * .95, .36, (p) => { p.box(0, 0, 0, .52, .12, .44, 'hull2', M.bare, { bevel: .03 }); p.box(0, .05, 0, .38, .08, .3, 'window', M.glow, { bevel: .02 }); }, .06); // one port for each row of seats
      seat(q, D, CH, 6, 1.6, .45, (p) => { p.box(0, .05, 0, 1.3, .12, 1.1, 'hull2', M.haz, { bevel: .04 }); p.box(0, .12, 0, 1, .08, .8, 'hull', M.hull, { bevel: .03 }); }, .05); vane(q, -4.3, .2, 2.5, [-1.2, 1.3], [-1, .7], 2.2); seat(q, D, CH, 0, -4.4, .6, (p) => p.guard(0, 0, 0, .5)); jets(q, 8, .5, 1.1, .3, .6); jets(q, -5.8, .7, 2, .3, .7); q.box(8.5, -.2, .98, .4, .16, .2, 'window', M.glow, { bevel: .03 }); });
    // machines in the open: coolers and air bottles beside the lock, pump bays in the slopes, fuel under the keel between the legs
    for (const [x, d, w] of [[-2.45, 1.1, 1.5], [1.75, 1.3, 1.6]]) k.at(x, x < 0 ? 2.12 : 2.22, 0, (q) => (x < 0 ? fins(q, d, w, 9, .22) : bay(q, d, w, 2)));
    k.mir((q) => { pipe(q, [[-4.6, 1.72, .8], [-3.3, 1.72, 1.12], [3, 1.7, 1.12], [4, 1.4, .95]], .06, 'trim'); pipe(q, [[-3.2, 1.62, 1.2], [2.6, 1.62, 1.2]], .04, 'mars'); for (const x of [-2.6, -.8, 1, 2.6]) slab(q, x, 1.7, 1.15, .14, .2, .3, 'hull2', M.bare); seat(q, D, CH, 6, -3.6, .5, (p) => bay(p, 1.2, .8, 0)); seat(q, N, CH, 0, 5.2, .42, (p) => bay(p, 1.1, .62, 1));
      tank(q, -1.6, -1.75, .62, .34, 3.4); tank(q, 1.9, -1.72, .62, .3, 2.4, 'hull2'); pipe(q, [[.1, -1.75, .62], [.75, -1.75, .62]], .09); q.at(-4.7, -1.56, .7, (p) => leg(p, 1.7), U / 2); for (let i = 0; i < 3; i++) slab(q, 1.6, -.5 - i * .3, 2.5 - i * .24, .7, .05, .22, 'hull2', M.bare); }); k.at(5, -1.28, 0, (q) => leg(q, 1.9), U / 2, 0, -.18);
    k.at(-.4, 2.2, 0, (q) => q.dock(0, 0, 0, .8), 0, 0, U / 4); k.sensor(-3, 1.6, .7, .6); }],

  craft3: ['Bosun', 'Tug: a low armoured tractor for heavy loads. The rock hangs far behind on four lines, and the drives stand outboard, so the hot gas does not touch it. The crew of two sits behind plate, one of them looks to the rear', tug],

  craft4: ['Quartermaster', 'Cargo tender: an open deck between the bow and the drives. The bridge is an armoured chin under the bow, for a pilot and a loader. It carries four bundles of containers', (k) => {
    const A = [[-13.6, 3, 1.3], [-12.4, 3.5, 1.7], [-9, 3.5, 1.7], [-8.2, 3.1, 1.4]], H = [[7.8, 3.3, 1.3], [8.8, 3.5, 1.6], [15, .9, .42]], s = 3, Y = .7;
    chisel(k, A, { t: .08, n: [2, 2, 2] }); chisel(k, H, { t: .08, n: [3, 3, 3], band: 'earth', at: [1, 0] }); cab(k, 11, -1.2, 0, 2, { up: -1, rz: -.16 }); k.marks.reactor = [-11, 0, 0]; k.mod('reactor', 'Reactor', -11, 0, 0, 1.6); drives(k, -13.8, 3, 1.1, 3, 2.2);
    bar(k, -8.6, 8.2, .3, 0, .5, 6.6, 'hull2'); k.mir((q) => { hull(q, [[-8.6, .3, .8, 0, 3.4], [8, .3, .8, 0, 3.4]], CHBOX, { t: .05, n: (j) => [5, 0, 5, 0][j], col: TONE }); for (let i = 0; i < 6; i++) q.strut([-8 + i * 2.7, -.9, 0], [-8 + i * 2.7 + 1.3, 0, 3.2], .12, 'hull2', M.bare, 4); row(q, -7.7, 2, s, Y, 1.56, { group: 1, gap: 0 }); vane(q, -11, 0, 3.3, [-1.4, 1.4], [-1.1, .7], 2.6); jets(q, 13, .5, 1.2, .34, .6); jets(q, -12.8, .9, 2.4, .34, .7); q.box(13.6, -.2, 1.2, .4, .16, .2, 'window', M.glow, { bevel: .03 }); bar(q, -7.6, 7.6, .5, 3.74, .12, .06, 'window', M.glow); });
    bar(k, -8.6, 8.2, -.9, 0, .4, .5); // the loader stands at the front end of the deck, behind a rail, and sees each clamp
    // machines in the open: fuel and air under the deck, pumps in the stern, the arm of the loader folded on the bow, legs
    k.mir((q) => { tank(q, -5.2, -1.02, 1.55, .5, 4.4); tank(q, .4, -1.02, 1.55, .5, 5, 'hull2'); tank(q, 5.4, -.98, 1.55, .42, 3); pipe(q, [[-7.8, -.7, 2.5], [6.8, -.7, 2.5]], .09, 'trim'); pipe(q, [[-7.8, -.86, 2.75], [6.8, -.86, 2.75]], .05, 'mars'); for (let i = 0; i < 6; i++) slab(q, -6.9 + i * 2.7, -.55, 2.6, .18, .7, .5, 'hull2', M.bare);
      seat(q, A, CH, 0, -10.7, .5, (p) => bay(p, 2, 1.5, 0)); q.at(-10.8, -1.66, 1, (p) => leg(p, 2.4), U / 2); small(q, () => { for (let i = 0; i < 7; i++) q.strut([-7.4 + i * 2.45, .8, 3.66], [-7.4 + i * 2.45, 1.5, 3.66], .035, 'trim', M.bare, 4); }); pipe(q, [[-7.4, 1.5, 3.66], [7.3, 1.5, 3.66]], .035, 'trim'); });
    k.at(-9.1, 1.72, 0, (q) => fins(q, .9, 2, 7, .3)); k.at(9.3, 1.5, 0, (q) => { small(q, () => q.cyl(-.5, .5, .42, .42, .2, 0, 'hull2', M.bare, 'oct')); slab(q, 1.2, .5, .2, 2.8, .26, .3, 'trim', M.haz); slab(q, .9, .8, -.1, 2.2, .2, .22, 'hull2'); for (const z of [-.12, .12]) slab(q, -.4, .8, z - .1, .7, .1, .07, 'dark', M.bare); }, 0, 0, -.17);
    k.sensor(-10, 1.6, .8, .7); k.guard(-11.6, 1.66, 0, .6); }],
};
export const models = { P: craft };
