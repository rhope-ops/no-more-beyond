// Extrasolar Union, the small craft in the new shape: crew shuttle, tug and cargo tender. People do all the work, and they do it behind plate: each one has a small citadel, half sunk in the hull, with one slit to look out. The same form as new-exu-roles.js
import { M } from './kit.js';
import { CH, chisel, drives, seat, vane, jets, bar, hull } from './hull-exu.js';
import { cab, row, SQU, CHBOX, TONE } from './new-exu-roles.js';
const U = Math.PI * 2;
export const craft = {
  craft1: ['Cutter 7', 'Crew shuttle: navy liberty boat, two pilots and sixteen seats', (k) => {
    const D = [[-6.4, 2.3, 1.3], [-5.2, 2.8, 1.6], [3.4, 2.7, 1.6]], N = [[3.3, 2.7, 1.6], [9.4, 1, .42]];
    chisel(k, D, { t: .07, n: [4, 3, 3], band: 'earth', at: [1, 0] }); chisel(k, N, { t: .07, n: [2, 2, 2] }); cab(k, 4.6, 1.16, 0, 2, { rz: -.13 }); k.loft([[-3.4, .7, .06, 1.6], [-2.4, 1, .42, 1.7], [2.8, 1.05, .5, 1.72]], SQU, 'hull', M.hull, { smooth: false }); k.marks.reactor = [-5, 0, 0]; k.mod('reactor', 'Reactor', -5, 0, 0, 1.4); drives(k, -6.5, 2.3, 1.05, 2, 1.7);
    k.mir((q) => { for (let i = 0; i < 6; i++) seat(q, D, CH, 0, -2.6 + i * .95, .36, (p) => { p.box(0, 0, 0, .52, .12, .44, 'hull2', M.bare, { bevel: .03 }); p.box(0, .05, 0, .38, .08, .3, 'window', M.glow, { bevel: .02 }); }, .06); // one port for each row of seats
      seat(q, D, CH, 6, 1.6, .45, (p) => { p.box(0, .05, 0, 1.3, .12, 1.1, 'hull2', M.haz, { bevel: .04 }); p.box(0, .12, 0, 1, .08, .8, 'hull', M.hull, { bevel: .03 }); }, .05); vane(q, -4.3, .2, 2.5, [-1.2, 1.3], [-1, .7], 2.2); seat(q, D, CH, 0, -4.4, .6, (p) => p.guard(0, 0, 0, .5)); jets(q, 8, .5, 1.1, .3, .6); jets(q, -5.8, .7, 2, .3, .7); q.box(8.5, -.2, .98, .4, .16, .2, 'window', M.glow, { bevel: .03 }); });
    k.at(-.4, 2.2, 0, (q) => q.dock(0, 0, 0, .8), 0, 0, U / 4); k.sensor(-3, 1.6, .7, .6); }],

  craft3: ['Bosun', 'Tug: two arms and a line gun with six hooks. The pilot sits below the deck and sees the load and both arms through one slit', (k) => {
    const D = [[-5, 1.5, .8], [-4.2, 1.9, 1.05], [.2, 1.8, 1]]; chisel(k, D, { t: .06, n: [3, 2, 2], band: 'mars', at: [1, 0] }); k.marks.reactor = [-3.6, 0, 0]; k.mod('reactor', 'Reactor', -3.6, 0, 0, .9); cab(k, -2, 1.02, 0, 1);
    // the arms are two wedges. Their pads lie on the load, and the thrust goes straight through them to the drives
    k.mir((q) => { hull(q, [[-.6, .45, .7, .1, 1.5], [.4, .5, .74, .12, 1.52], [5.2, .26, .44, .44, 1.3]], CHBOX, { t: .05, n: (j) => [3, 2, 3, 2][j], col: TONE }); q.at(5.35, .46, 1.16, (p) => { p.box(0, 0, 0, .3, .9, .7, 'dark', M.plain, { bevel: .06 }); p.box(-.2, 0, 0, .14, 1, .8, 'trim', M.haz, { bevel: .03 }); }, 0, .5); q.strut([.6, .1, .2], [3.2, .3, 1.2], .1, 'hull2', M.bare, 5);
      q.at(-3.4, 0, 2.7, (p) => { chisel(p, [[-1.5, .6, .6], [-1.1, .72, .72], [1.6, .3, .3]], { t: .05, n: [2, 2, 2] }); drives(p, -1.6, .6, .55, 1, 1.1); }); bar(q, -4, -2.8, 0, 1.9, .5, 1); jets(q, .1, .9, 1.4, .24, .6); vane(q, -3.5, .7, 1.2, [-.6, .6], [-.5, .3], 1.1, { rx: -.7 }); q.box(.6, .84, 1.5, .24, .16, .2, 'window', M.glow, { bevel: .02 }); });
    // the line gun, right in front of the citadel
    k.box(.1, 1.3, 0, 1, .7, 1.5, 'hull2', M.hull, { bevel: .06 }); bar(k, -.6, .5, .95, 0, .3, 1.1); k.box(.58, 1.5, 0, .16, .7, 1.5, 'trim', M.haz, { bevel: .03 }); for (const h of [-.18, .18]) for (const w of [-.48, 0, .48]) k.cyl(.64, .7, .13, .13, 1.52 + h, w, 'dark', M.dark, 'oct'); k.haul({ hooks: 6 }); k.sensor(-4.4, 1, .4, .5); }],

  craft4: ['Quartermaster', 'Cargo tender: an open deck between the bow and the drives. The bridge is an armoured chin under the bow, for a pilot and a loader. It carries four bundles of containers', (k) => {
    const A = [[-13.6, 3, 1.3], [-12.4, 3.5, 1.7], [-9, 3.5, 1.7], [-8.2, 3.1, 1.4]], H = [[7.8, 3.3, 1.3], [8.8, 3.5, 1.6], [15, .9, .42]], s = 3, Y = .7;
    chisel(k, A, { t: .08, n: [2, 2, 2] }); chisel(k, H, { t: .08, n: [3, 3, 3], band: 'earth', at: [1, 0] }); cab(k, 11, -1.2, 0, 2, { up: -1, rz: -.16 }); k.marks.reactor = [-11, 0, 0]; k.mod('reactor', 'Reactor', -11, 0, 0, 1.6); drives(k, -13.8, 3, 1.1, 3, 2.2);
    bar(k, -8.6, 8.2, .3, 0, .5, 6.6, 'hull2'); k.mir((q) => { hull(q, [[-8.6, .3, .8, 0, 3.4], [8, .3, .8, 0, 3.4]], CHBOX, { t: .05, n: (j) => [5, 0, 5, 0][j], col: TONE }); for (let i = 0; i < 6; i++) q.strut([-8 + i * 2.7, -.9, 0], [-8 + i * 2.7 + 1.3, 0, 3.2], .12, 'hull2', M.bare, 4); row(q, -7.7, 2, s, Y, 1.56, { group: 1, gap: 0 }); vane(q, -11, 0, 3.3, [-1.4, 1.4], [-1.1, .7], 2.6); jets(q, 13, .5, 1.2, .34, .6); jets(q, -12.8, .9, 2.4, .34, .7); q.box(13.6, -.2, 1.2, .4, .16, .2, 'window', M.glow, { bevel: .03 }); bar(q, -7.6, 7.6, .5, 3.74, .12, .06, 'window', M.glow); });
    bar(k, -8.6, 8.2, -.9, 0, .4, .5); // the loader stands at the front end of the deck, behind a rail, and sees each clamp
    k.sensor(-10, 1.6, .8, .7); k.guard(-11.6, 1.66, 0, .6); }],
};
export const models = { P: craft };
