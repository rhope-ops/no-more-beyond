// Aggregated Synthetic Intelligence. No designer drew these hulls: a calculation cut each face where the load, the heat and the radar of the enemy put it. A hull holds a drive, a weapon and a mind, and nothing else.
// It has no deck, no window, no door, no lamp and no color. It takes the light away, so you see first the stars that are missing, then one thin line on an edge. The machine shows only when the slivers open.
import { cut, draw, hollow, prism, rect, sliver, hone, split, grow, shoal, jaw, depth, lance, graser, mind, heart, slit, trap, rod, dress, vec, flank, splinters, moved } from './shard-asi.js';
const { PI, cos, sin } = Math, { unit } = vec, roll = (k, a, fn) => k.at(0, 0, 0, fn, a);
import { stationsA } from './station-asi.js';
import { withHeads } from './draft-heads.js';
export { dress };
export const pal = { arms: 'cng', hull: '#040506', cut: '#0a0c10', pit: '#060709', edge: '#30363e', dark: '#050506', mach: '#3a3f47', mach2: '#1d2025', mach3: '#6a717b', mind: '#0a0b0f', spark: '#eaf2ff', hull2: '#15171b', trim: '#24272c', rad: '#0c0d10', tank: '#15171b', truss: '#22252a', window: '#1a1c20', engine: '#8d9cb4', fold: '#aab4c4', beacon: '#1a1c20', lens: '#0a0b0f', hot: '#1a1614', ore: '#2b2826' };
export const look = { wear: 0, haz: '#15171b', iri: '#05060a', plume: '#6f86b8' };
export const langs = { A: ['Slivers', 'Closed shards that give back almost no light. In a fight the slivers part, and what was between them kills.'] };
// the fighter. small: parked on a carrier, with fewer parts
export const blade = (k, small) => { const S = hone(sliver(-6.4, 7.6, 1.5, 2.5, .8, .55, { tip: [-.1, .3], at: [.36, .24, .4, .5], st: .3 }), .2, 4), r = .008; if (small) return draw(k, sliver(-6.4, 7.6, 1.5, 2.5, .8, .55, { tip: [-.1, .3], at: [.36, .24, .4, .5], st: .3 }), .012), k;
  const N = unit([.05, .35, 1]), [P, Q] = cut(S, N, .3, .02), H = [-4.6, 0, .5]; k.sec('Left half', [-1, 0, -.8], [0, 0, -1], (q) => { draw(q, hollow([Q], prism(-3.4, 1.6, rect(.42, .46, 0, .3))), r); trap(q, -.6, 0, .3, .4); q.mouth('tube', 1.2, 0, .3, .1, { in: 0 }); });
  graser(k, 5.2, -.02, .3, .15, 3, { n: 7 }); mind(k, -2.6, 0, .3, .24); heart(k, -3.3, 0, .3, .2); slit(k, -6.42, [.12, -.2], [0, .5], .06, .7); rod(k, [-4.8, 0, .3], [2.6, 0, .3], .05, .12, 'mach2');
  k.sec('Right half', [-1, 0, 1], [0, 0, 1], (q) => q.open({ at: H, axis: [0, 1, 0], ang: -.3, from: 0, to: .7 }, (g) => { draw(g, hollow([P], prism(-3.4, 5.4, rect(.42, .46, 0, .3), rect(.18, .18, 0, .3))), r); rod(g, [-4.7, 0, .7], [-4.3, 0, .2], .07, .12, 'mach2'); })); return k; };
const line = [1, 3];
export const models = { A: {
  ...stationsA,
  // a hunter: one shard, one gun
  ship1: ['Best Response', 'Escort: one lance with a drive behind it', (k) => roll(k, .62, (k) => {
    const S = hone(sliver(-112, 136, 11, 19, 7, 6, { tip: [-2, 3], at: [.46, .27, .36, .55], st: .2 }), 2.4, 3), [F, B] = cut(S, unit([1, .3, -.42]), -18, .3), r = .09, G = [.4, 2.6];
    draw(k, hollow([B], prism(-70, 60, rect(2.6, 2.6, ...G))), r); lance(k, -64, 62, ...G, 2.5, 1.1, { n: 40 }); mind(k, -72, .4, 2.6, 1.9); heart(k, -84, 0, 2, 2); slit(k, -112.3, [1, -1.6], [.2, 3.4], .5, 6);
    jaw(k, F, G, [-2.3, -.5, 1.2, 2.7], r, { gap: .3, turn: [.13, .24, .1, .19], pit: prism(-60, 78, rect(2.7, 2.7, ...G), rect(1.1, 1.1, ...G)), tips: [22, 0, 47, 9] }); })],
  // three slivers that touch only at the back
  ship2: ['Dominant Strategy', 'Cruiser: three slivers round one lance. The enemy sees one ship, and it fights three', (k) => roll(k, 1.35, (k) => {
    const S = hone(sliver(-300, 380, 27, 48, 34, 20, { tip: [6, -10], at: [.44, .3, .38, .5], st: .25 }), 7, 11), [F, B] = cut(S, unit([1, -.2, .5]), -120, .6), r = .22, G = [3, 8];
    split(k, B, [[unit([.7, .2, -.6]), -170], [unit([.1, .3, 1]), 5]], r, { pit: [prism(-230, 100, rect(7, 7, ...G))] }); lance(k, -215, 190, ...G, 6.6, 3, { n: 36 }); mind(k, -238, 3, 6, 4.4); heart(k, -262, 2, 4, 5); slit(k, -300.4, [4, -3], [0, 6], 1, 12);
    jaw(k, F, G, [-1.9, .5, 2.4], r, { gap: 6, turn: [.2, .11, .26], pit: prism(-160, 215, rect(7.4, 7.4, ...G), rect(3.4, 3.4, ...G)), tips: [0, 150, 70] });
    shoal(k, B, [2, 6], [[-262, .3, 170, 6], [-240, 2.2, 230, 7], [-270, 3.9, 140, 6], [-225, 5.2, 120, 5]], r, { t: .09, up: .16 }); })],
  // the mind of a fleet
  ship3: ['Instrumental Convergence', 'Flagship: it commands, and it kills what it commands against', (k) => roll(k, -.9, (k) => {
    const S = hone(sliver(-700, 800, 64, 118, 46, 36, { tip: [-14, 20], at: [.5, .24, .34, .58], st: .22 }), 15, 5), [F, B] = cut(S, unit([1, .34, -.5]), -60, 1), r = .4, G = [2, 22];
    split(k, B, [[unit([.8, .1, .6]), -330], [unit([.05, 1, .22]), 9], [unit([.5, -.2, -.8]), -190]], r, { pit: [prism(-420, 300, rect(15, 15, ...G))] });
    lance(k, -400, 400, ...G, 14, 6, { n: 58 }); mind(k, -450, 4, 14, 11); heart(k, -520, 2, 6, 11); slit(k, -700.3, [3, -3], [1, 9], 1.6, 20);
    jaw(k, F, G, [-2.6, -1.4, -.35, .8, 1.5, 2.6], r, { gap: 1.4, turn: [.11, .2, .07, .16, .24, .09], pit: prism(-300, 470, rect(15, 15, ...G), rect(5, 5, ...G)), tips: [190, 0, 330, 60, 410, 120] });
    flank(k, hone(sliver(-610, 330, 13, 19, 24, 15, { tip: [6, -8], at: [.6, .4, .3, .5] }), 5, 2).map((f) => ({ ...f, p: f.p.map((p) => [p[0], p[1] - 34, p[2] - 62]) })), r, { to: [0, 0], x: [-380, -140], w: 1.8, go: [-50, -16, -30] });
    flank(k, hone(sliver(-560, 90, 10, 15, 17, 12, { tip: [-3, 5], at: [.3, .5, .4, .6] }), 4, 8).map((f) => ({ ...f, p: f.p.map((p) => [p[0], p[1] + 40, p[2] + 66]) })), r, { to: [4, 14], x: [-420, -210], w: 1.6, go: [40, 20, 26] });
    splinters(k, B, [2, 14], Array.from({ length: 9 }, (_, i) => [-560 + (i * 137) % 370, i * 2.399 + 1, 150 + (i * 71) % 210, 6 + (i * 3) % 7]), r, { lift: 26 }); })],
  // the last ship
  ship4: ['Objective Function', 'Sovereign: one gun, and all else is there to aim it', (k) => roll(k, .4, (k) => {
    const S = hone(sliver(-2800, 3600, 230, 430, 190, 140, { tip: [-40, 60], at: [.5, .22, .33, .56], st: .2 }), 60, 9), [F, B] = cut(S, unit([1, .4, -.55]), -420, 4), r = 1.5, G = [12, 80];
    split(k, B, [[unit([.8, .1, .6]), -1500], [unit([.04, 1, .2]), 34], [unit([.5, -.2, -.8]), -800], [unit([.7, -.5, .3]), -620], [unit([.1, .5, -.9]), -84]], r, { pit: [prism(-1900, 900, rect(62, 62, ...G))] });
    lance(k, -1800, 1500, ...G, 58, 26, { n: 96 }); mind(k, -2000, 16, 50, 42); heart(k, -2280, 8, 30, 38); slit(k, -2801, [9, -8], [3, 28], 5, 70);
    jaw(k, F, G, [-2.75, -2.1, -1.35, -.6, .1, .75, 1.3, 1.95, 2.8], r, { gap: 5, turn: [.10, .19, .06, .15, .23, .09, .17, .05, .13], pit: prism(-1300, 1900, rect(62, 62, ...G), rect(20, 20, ...G)), tips: [900, 1700, 0, 1250, 300, 2000, 700, 1500, 420] });
    for (const [a, b, y, z, w, sd, go] of [[-2500, 1300, -150, -250, 60, 2, [-200, -70, -120]], [-2300, 300, 170, 230, 46, 8, [150, 90, 90]], [-1900, 900, -170, 150, 40, 4, [240, -90, 40]], [-2620, -500, 150, -190, 38, 6, [-90, 80, -70]]]) flank(k, hone(sliver(a, b, w, w * 1.5, w * 1.7, w, { tip: [w * .2, -w * .3], at: [.6, .4, .3, .5] }), w * .4, sd).map((f) => ({ ...f, p: f.p.map((p) => [p[0], p[1] + y, p[2] + z]) })), r, { to: [y * .1, z * .1], x: [a + (b - a) * .28, a + (b - a) * .5], w: w * .1, go });
    splinters(k, B, [0, 40], Array.from({ length: 22 }, (_, i) => [-2150 + (i * 677) % 1500, i * 2.399, 520 + (i * 311) % 900, 20 + (i * 13) % 26]), r, { lift: 130 }); })],
  // the warhead is the fighter
  fighter1: ['Sunk Cost', 'Fighter: a blade with a warhead in the middle. It does not have to come back', (k) => blade(k)],
  // no hull: the fighters are the hull
  carrier1: ['Divide and Conquer', 'Carrier: 56 fighters hold on to one thin spine. When they leave, the ship is almost gone', (k) => roll(k, .3, (k) => {
    const S = hone(sliver(-430, 470, 15, 20, 17, 12, { tip: [4, 6], at: [.5, .3, .4, .5], st: .5 }), 5, 6), r = .2, G = line, [F, B] = cut(S, unit([1, .2, .4]), 180, .5); split(k, B, [[unit([1, .1, .3]), -210], [unit([1, -.3, -.1]), -20]], r, { pit: [prism(-380, 190, rect(4.5, 4.5, ...G))] }); mind(k, -330, ...G, 3.2); mind(k, -250, ...G, 2.4, { name: 'Second mind' }); heart(k, -290, ...G, 3.4); slit(k, -430.4, [4, -4], [-1, 7], 1, 12);
    lance(k, -120, 330, ...G, 4, 2, { n: 34 }); jaw(k, F, G, [-1.7, .4, 2.3], r, { turn: [.12, .2, .09], pit: prism(100, 360, rect(4.6, 4.6, ...G), rect(2.2, 2.2, ...G)), tips: [90, 0, 40] });
    for (let i = 0; i < 56; i++) { const a = i * 2.39996, x = -350 + i * 8.9, d = depth(S, [x, ...G], [0, cos(a), sin(a)]) + .3; k.mod('hangar', 'Blade berths', x, G[0] + cos(a) * d, G[1] + sin(a) * d, 5); k.at(x, G[0] + cos(a) * d, G[1] + sin(a) * d, (p) => p.berth('fighter1', [0, 1, 0], (b) => blade(b, true)), a); }
    grow(k, [-400, 2, 4], .5, 560, 22, 9, .11, .13, 3, r, { name: 'Outer sliver' }); grow(k, [-385, 0, 3], 2.6, 700, 26, 10, .09, .11, 4, r, { name: 'Outer sliver' }); grow(k, [-405, 0, 0], 4.6, 480, 20, 9, .13, .15, 5, r, { name: 'Outer sliver' }); })],
} };
withHeads(models, ['asi-A-ship2']);
