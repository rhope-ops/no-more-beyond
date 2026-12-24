// Aggregate Super Intelligence, stations. There is no station as people know it: no deck, no hall, no lamp. A black core thinks, and beside it lie the moulds: empty forms with the exact shape of the ships that come (dock-asi.js moves them).
// Units: metres. info.moulds: the places. m: frame of a mould (x: where the bow of the ship points, y: away from the core), ship: the body that fits
import { cut, draw, hone, sliver, split, shoal, splinters, mind, heart, rod, hollow, prism, rect, crystal, moved, vec } from './shard-asi.js';
const U = Math.PI * 2, { cos, sin } = Math, { unit } = vec;
// size of each body: x0 and x1, and the largest distance from its axis. dock-asi-fit.mjs compares them with the models
export const BODY = { ship1: { x0: -113, x1: 80, r: 19 }, ship2: { x0: -301, x1: 342, r: 45 }, ship3: { x0: -701, x1: 521, r: 115 } };
export const OPEN = 1.5;                                          // how far a sliver of a mould stands off, in half widths of its ship
export const room = (ship) => BODY[ship].r * (2.35 + OPEN);      // the free half width that a mould needs when it is open
const mould = (k, ship, a, R, x, turn = 0) => k.at(x, cos(a) * R, sin(a) * R, () => { (k.info.moulds ??= []).push({ ship, m: k.m.toArray() }); }, a + turn);
// the core: one long sliver in pieces that do not touch, with a mind in the gap. s: its half length
const core = (k, s, seed, n, arms) => { const w = s * .075, r = s * .0006, G = [w * .1, w * .2], S = hone(sliver(-s, s * 1.15, w * .8, w * 1.35, w * .7, w * .5, { tip: [w * .1, -w * .3], at: [.48, .3, .4, .55], st: .22 }), w * .22, seed);
  split(k, S, [[unit([1, .3, -.4]), -s * .12], [unit([.08, .4, 1]), w * .05], [unit([.7, -.4, .5]), s * .34]], r, { pit: [prism(-s * .5, s * .45, rect(w * .24, w * .24, ...G))] });
  mind(k, -s * .1, ...G, w * .2); heart(k, -s * .4, ...G, w * .2); splinters(k, S, G, Array.from({ length: n }, (_, i) => [-s * .7 + ((i * 137) % 100) / 100 * s * 1.1, i * 2.399 + .4, s * (.2 + (i * 71 % 50) / 180), w * (.09 + (i * 3 % 7) / 60)]), r, { lift: w * .5 });
  for (const [a, R, x, t] of arms) rod(k, [x, cos(a) * w * .3, sin(a) * w * .3], [x, cos(a) * R, sin(a) * R], t, t * 2.4, 'mach2'); }; // what was taken goes to the core along one bar for each mould
// the places of a station: [s: half length of the core, seed, number of splinters, [ship, angle round the core, x]]. Moulds side by side do not touch when they are open, and no ship flies through the mould of another one (dock-asi.test.mjs)
export const PLAN = { station1: [260, 4, 7, [['ship1', .5, -10], ['ship1', 3.5, 40]]], station2: [620, 7, 10, [['ship2', .2, -60], ['ship1', 2.0, 120], ['ship2', 3.5, 60], ['ship1', 5.1, -160]]], station3: [1500, 2, 13, [['ship3', 0.09, -466], ['ship2', 1.44, 1007], ['ship1', 2.17, -269], ['ship3', 3.27, 653], ['ship2', 4.66, -669], ['ship1', 5.32, 583]]] };
export const far = (s, ship) => s * .1 + room(ship) * 1.02;   // from the axis of the core to the axis of a mould
const build = (key) => (k) => { if (k.draft) k.info.fine = 1; const [s, seed, n, list] = PLAN[key], arms = []; for (const [ship, a, x] of list) { const R = far(s, ship); mould(k, ship, a, R, x); arms.push([a, R - BODY[ship].r * (1.95 + OPEN), x, BODY[ship].r * .035]); } core(k, s, seed, n, arms); };
export const stationsA = {
  station1: ['Fixed Point', 'Outpost: a black core and two empty moulds. An escort comes in at full speed, and the form closes on it', build('station1')],
  station2: ['Steady State', 'Base: four moulds. From outside you see nothing of the ship, only the stars that are missing', build('station2')],
  station3: ['Global Optimum', 'City: six moulds round the largest mind. Nobody lives here', build('station3')],
};
