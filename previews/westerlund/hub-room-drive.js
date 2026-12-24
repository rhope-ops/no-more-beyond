// The drive room: a narrow gallery on a grating, along the cold field coils that hold the throat of the drive. Seen along the gallery. Plain numbers, no three.js.
// Space of the room: x to the bow, the throat lies along x at y 1.12, z -2.8. The gallery is z -1.15 to .3. The heat is at the stern end, x = -5.2
import { S, KIND, lerp } from './hub-room-kit.js';
import { m, reach, keys, print, bolt, grab, loom, pipe, cup, scuff, jacket, netBag } from './hub-room-things.js';
const { PI, sin, cos, abs, min, max } = Math, BACK = PI / 2, TAU = PI * 2, P = (x, z, yaw, act, o) => ({ p: [x, z], yaw, do: act, ...(o && { o }) });
const L = 11, e = L / 2, Y = 1.12, Z = -2.8, R = 1.5, COILS = [-3.9, -2.35, -.8, .75, 2.3, 3.85], Z1 = .42;
const frost = S('#b9c6cc', .8), frosted = { ...S('#8f9aa0', .6), f: (p, c) => { const k = max(0, min(1, .5 + 1.4 * sin(p[0] * 3.1 + p[2] * 2) * sin(p[1] * 4 + p[0]) - (p[1] - 1) * .3)); return c.map((v, i) => lerp(v * .55, [.55, .62, .66][i], k)); } }, cryo = S('#a7a69c', .42), rim = S('#6d7173', .32, .9);
// steel that was hot: straw, violet, blue, grey with the distance from the fire
const hot = { ...S('#7d8184', .3, .92), f: (p, c) => { const t = (p[0] + 5.2) / 3.4, C = [[.10, .075, .07], [.32, .20, .07], [.24, .10, .16], [.09, .12, .26], [.22, .23, .24]], a = max(0, min(3.999, t * 4)), i = Math.floor(a); return [0, 1, 2].map((k) => lerp(C[i][k], C[i + 1][k], a - i)); } };
const coils = (from, to) => (f) => f.at([0, Y, Z], (q) => {
    for (const [i, x] of COILS.entries()) { if (i < from || i >= to) continue; const w = .4, r = R - .02 * (i % 2); q.turn([[x - w - .02, 1.12], [x - w - .02, r - .05], [x - w + .03, r], [x - w + .1, r]], rim, { n: 64, hard: true }); q.turn([[x - w + .1, r - .012], [x - .13, r - .012]], cryo, { n: 64 }); q.turn([[x - .13, r], [x - .12, r + .055], [x + .12, r + .055], [x + .13, r]], i % 3 === 1 ? S('#8a4f30', .45) : S('#51616b', .5), { n: 64, hard: true }); q.turn([[x + .13, r - .012], [x + w - .1, r - .012]], cryo, { n: 64 }); q.turn([[x + w - .1, r], [x + w - .03, r], [x + w + .02, r - .05], [x + w + .02, 1.12]], rim, { n: 64, hard: true });
      for (let j = 0; j < 30; j++) { const a = j / 30 * TAU; if (cos(a) > .97 && sin(a) < 0) continue; for (const s of [-1, 1]) q.at([0, 0, 0], (p) => p.at([r, x + s * (w - .055), 0], (b) => b.turn([[0, .017], [.016, .015], [.016, 0]], m.worn, { n: 6, hard: true }), { rz: -BACK }), { ry: a }); } }
  }, { rz: -BACK });
function throat(f) {
  f.at([0, Y, Z], (g) => g.at([0, 0, 0], (q) => { // here +y is the axis, to the bow
    q.turn([[-e, 1.02], [-3.2, .98], [-1.6, 1.0], [0, 1.02], [2, 1.02], [4.6, 1.0]], hot, { n: 40 }); for (const x of [-3.12, -1.58, -.02, 1.52, 3.08]) { q.turn([[x - .05, 1.03], [x - .05, 1.13], [x + .05, 1.13], [x + .05, 1.03]], hot, { n: 40, hard: true }); for (let i = 0; i < 18; i++) q.at([0, 0, 0], (p) => p.box(1.135, x, 0, .02, .13, .045, rim, { no: '-x' }), { ry: i / 18 * TAU }); }
    // the injector head at the bow end
    q.turn([[4.6, 1.0], [4.72, .92], [4.78, .5], [5.1, .42], [5.2, .2], [5.2, 0]], rim, { n: 36 });
  }, { rz: -BACK }));
  // tie rods from coil to coil, and the saddles that carry them. Copper straps bring the current
  for (const a of [.35, 1.05, 1.75]) f.rod([-4.5, Y + sin(a) * 1.24, Z + cos(a) * 1.24], [4.5, Y + sin(a) * 1.24, Z + cos(a) * 1.24], .032, rim, { n: 8 });
  for (const x of COILS) { f.box(x, .08, Z + .95, .3, .5, .5, m.warn, { b: .015, no: '-y' }); }
  for (let i = 0; i < 5; i++) for (const k of [0, 1]) { const a = COILS[i] + .22, b = COILS[i + 1] - .22, z = Z + 1.44, y = Y + .42 - k * .1; f.tube([[a, y, z + .02], [a + .16, y, z + .12], [b - .16, y, z + .12], [b, y, z + .02]], .021, m.copper, { n: 6, k: 3 }); if (!k) for (const X of [a, b]) f.box(X, y - .05, z + .01, .09, .22, .05, m.copper, { b: .012 }); }
}
function deck(f) {
  // the grating: bars along the gallery, cross bars, a frame; under it pipes, a drain and light
  for (let i = 0; i < 19; i++) f.box(0, -.018, -1.12 + i * .076, L, .036, .012, m.iron, { no: '-y-x+x' }); for (let i = 0; i < 21; i++) f.box(-5.25 + i * .525, -.022, -.43, .012, .026, 1.42, m.iron, { no: '-y-z+z' }); for (const z of [-1.17, .3]) f.box(0, -.02, z, L, .08, .05, m.worn, { no: '-y' }); for (let i = 0; i < 5; i++) f.box(-4.4 + i * 2.2, -.1, -.43, .08, .12, 1.45, m.iron);
  f.quad([-e, -.75, .4], [e, -.75, .4], [e, -.75, -4.3], [-e, -.75, -4.3], S('#24282a', .5)); pipe(f, [[-e, -.36, -.75], [e, -.36, -.75]], .085, frosted, { n: 22, flange: 1.8 }); pipe(f, [[-e, -.32, -.3], [e, -.32, -.3]], .05, m.copper, { n: 10, flange: 1.6 }); loom(f, [[-e, -.34, .05], [0, -.35, .08], [e, -.34, .05]], [[.02, m.black], [.02, m.orange], [.024, m.black]], { up: [0, 0, 1], w: .05, clamp: 1.2 }); for (const x of [-3, .4, 3.6]) f.box(x, -.62, -.1, .7, .04, .06, m.cold(1.2, 4));
}
// the outer wall bends over the head. Ribs, blankets, three cold lines, the cable way
function wall(f) {
  const W = (t) => { const a = t * 1.9; return t < .42 ? [Z1, t / .42 * 1.5] : [Z1 - (1 - cos((t - .42) / .58 * 1.75)) * 1.15, 1.5 + sin((t - .42) / .58 * 1.75) * 1.18]; }, at = (x, t, d = 0) => { const [z, y] = W(t), [z2, y2] = W(t + .01), l = Math.hypot(z2 - z, y2 - y), n = [-(y2 - y) / l, (z2 - z) / l]; return [x, y + n[1] * d, z + n[0] * d]; };
  for (let i = 0; i < 9; i++) { const x = -e + i * L / 8; f.sheet((u, v) => at(x + (.5 - u) * .09, .02 + v * .98, .1), 1, 14, S('#7d817d', .5)); for (const s of [-1, 1]) f.sheet((u, v) => (s > 0 ? at(x + .045, .02 + v * .98, .1 * u) : at(x - .045, .02 + v * .98, .1 * (1 - u))), 1, 14, S('#5d625f', .5)); for (let j = 0; j < 6; j++) { const p = at(x, .1 + j * .16, .102); f.box(...p, .026, .026, .026, m.worn); } }
  for (let i = 0; i < 8; i++) { const x = -e + (i + .5) * L / 8, fix = i === 4; f.sheet((u, v) => at(x + (.5 - u) * 1.29, .02 + v * .98, .012 + (fix ? .004 : .045 * (abs(sin(u * PI)) * abs(sin(v * PI * 2))) ** .5)), fix ? 1 : 8, fix ? 10 : 20, fix ? m.paint : m.blanket(['#7b7564', '#6e7169', '#7b7564', '#80775f'][i % 4])); }
  f.quad([-e, 2.72, -4.3], [e, 2.72, -4.3], [e, 2.72, -.95], [-e, 2.72, -.95], m.dark); f.quad([-e, -.75, -4.3], [e, -.75, -4.3], [e, 2.72, -4.3], [-e, 2.72, -4.3], m.dark);
  // a repair with other metal over the plain panel: where something came through
  { const x = -e + 4.5 * L / 8; f.box(x, 1.12, Z1 - .02, .62, .5, .012, S('#8f8566', .4, .7), { b: .004 }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) f.at([x - .27 + i * .108, 1.12 + s * .22, Z1 - .026], (q) => bolt(q, 0, 0, 0, .011), { ry: PI }); f.at([x, 1.12, Z1 - .028], (q) => { print(q, 'tape7', .08, .08, 0, .26, .06, { turn: .05 }); print(q, 'tag', -.18, -.06, 0, .1, .1, { turn: -.08 }); }, { ry: PI }); }
  // lines at the shoulder of the wall
  pipe(f, [[-e, 1.66, .3], [e, 1.66, .3]], .058, frosted, { n: 22, flange: 1.37 }); pipe(f, [[-e, 1.84, .25], [-1.3, 1.84, .25], [-1.05, 1.84, .22], [-.9, 2.1, .02], [-.7, 2.42, -.4], [-.62, 2.56, -1.0], [-.62, 2.56, -1.7], [-.62, 2.42, -2.05]], .045, frosted, { n: 10, flange: 1.37 }); pipe(f, [[-e, 1.98, .19], [e, 1.98, .19]], .03, m.copper, { n: 8, flange: 1.37 });
  loom(f, [[-e, 2.46, -.42], [-1.8, 2.45, -.42], [1.8, 2.46, -.42], [e, 2.46, -.42]], [[.024, m.black], [.018, m.orange], [.026, m.hose], [.014, m.black], [.02, m.hose], [.014, S('#8a7a30', .7)]], { up: [.0, .25, 1], w: .05, clamp: .69, k: 4 });
  for (const x of [1.2, 3.2]) f.tube([[x, 2.44, -.5], [x + .06, 2.3, -.7], [x + .2, 2.36, -1.1], [x + .16, 2.3, -1.6]], .022, m.hose, { n: 7 }); f.tube([[4.6, 2.3, -.1], [4.2, 1.95, .1], [4.45, 1.5, .24], [4.35, 1.1, .3]], .03, m.orange, { n: 8 });
  // grab rail at the hand, foot loops
  f.at([0, 0, 0], () => { grab(f, [-4.6, 1.02, Z1 - .1], [-1.9, 1.02, Z1 - .1], [0, 0, -1]); grab(f, [1.8, 1.02, Z1 - .1], [4.4, 1.02, Z1 - .1], [0, 0, -1]); });
}
// where hands work: the display and keys on an arm, the open junction, a tool roll, a tray of bolts, the lamp on its cable
function work(f) {
  f.at([.95, 1.32, -1.16], (q) => { q.rod([.4, .9, -.1], [.36, .16, .0], .018, m.iron); q.rod([.36, .16, 0], [0, .16, .02], .016, m.iron); q.box(0, .16, .03, .5, .33, .02, m.black, { b: .007 }); print(q, 'scr0', 0, .16, .042, .47, .3, { glow: 2.8 }); for (const s of [-.12, .12]) q.tube([[s, .02, .03], [s, -.12, .03], [s, -.19, .1]], .009, m.iron, { n: 6 }); q.at([0, -.17, .12], (p) => { p.box(0, 0, 0, .46, .02, .17, m.dark, { b: .006 }); keys(p, 0, .01, 0, .44, .15); }, { rx: .3 }); q.box(.3, .16, .03, .09, .33, .02, m.black, { b: .005 }); print(q, 'photo3', .3, .17, .042, .075, .1, { turn: .06 }); }, { ry: .55 });
  // the junction box, its lid open, wires that somebody sorts
  f.at([-1.6, 1.36, Z1 - .1], (q) => { q.box(0, 0, -.03, .5, .4, .16, m.dark, { b: .01 }); q.box(0, 0, .052, .46, .36, .004, m.black); for (let i = 0; i < 9; i++) q.tube([[-.2 + i * .05, -.17, .05], [-.2 + i * .05, -.02, .09 + .02 * (i % 3)], [-.18 + ((i * 4) % 9) * .045, .15, .06]], .006, [m.orange, S('#3c6a8a', .6), S('#8a8a3a', .6), m.black][i % 4], { n: 5, k: 3 }); q.at([.25, 0, .055], (p) => { p.box(.24, 0, 0, .48, .38, .014, m.warn, { b: .004, e: m.worn }); scuff(p, .12, -.12, -.0076, .2, .12); print(p, 'plate1', .24, .05, -.0075, .2, .08); }, { ry: -.6 }); print(q, 'paper', -.36, .02, -.05, .13, .18, { turn: .05 }); }, { ry: PI });
  f.at([.35, 1.28, Z1 - .11], (q) => { q.box(0, 0, 0, .82, .34, .02, m.cloth('#5b4a2c')); for (let i = 0; i < 8; i++) { const h = .16 + .05 * sin(i * 2.7); q.rod([-.35 + i * .1, -.1, .025], [-.35 + i * .1, -.1 + h, .025], .009 + .004 * (i % 3), m.steel, { n: 6 }); q.rod([-.35 + i * .1, -.13, .025], [-.35 + i * .1, -.06, .025], .015, [m.orange, m.black, S('#3c5a6a', .5)][i % 3], { n: 7 }); } q.box(0, -.07, .04, .82, .05, .008, m.cloth('#6d5a36')); print(q, 'tape6', 0, .2, .012, .2, .05); }, { ry: PI });
  f.at([.62, .98, .16], (q) => { q.box(0, 0, 0, .3, .02, .2, m.steel, { b: .005 }); for (let i = 0; i < 14; i++) q.at([-.11 + (i * 37 % 23) / 100, .01, -.07 + (i * 53 % 14) / 100], (p) => p.turn([[0, .012], [.01, .012], [.01, 0]], i % 4 ? m.steel : m.brass, { n: 6, hard: true })); }); cup(f, 1.05, 1.0, .24, '#8f8b7c'); f.box(1.05, .985, .24, .12, .02, .14, m.dark);
  // the work lamp: a cage on a hook at a coil, its cable goes to the wall
  f.at([-.25, 1.98, -1.02], (q) => { q.turn([[.1, .03], [.17, .036], [.2, .015]], m.orange, { n: 12 }); q.turn([[-.12, .0], [-.12, .03], [-.07, .042], [.06, .042], [.1, .03]], m.warm(1.9, 26), { n: 14 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; q.tube([[cos(a) * .035, .1, sin(a) * .035], [cos(a) * .066, .06, sin(a) * .066], [cos(a) * .066, -.1, sin(a) * .066], [0, -.16, 0]], .003, m.worn, { n: 4, k: 2 }); } q.tube([[0, .2, 0], [.02, .4, .05], [.3, .42, .5], [.8, .1, 1.0], [1.05, -.42, 1.24]], .009, m.orange, { n: 6, k: 5 }); });
  // a coat, a net with spare lagging
  jacket(f, -3.55, 1.55, .3, m.cloth('#4c5a66'), { l: .74, seed: 2, ry: PI }); netBag(f, 4.75, .75, .3, .6, .5, -.22, m.cloth('#6a6a5a'));
  f.at([-.8, Y, Z], (q) => { for (const [t, n, w, h] of [[.36, 'plate1', .26, .1]]) q.at([0, 0, 0], (p) => print(p, n, 0, 0, R + .06, w, h), { rx: -t }); }); f.at([2.3, Y, Z], (q) => q.at([0, 0, 0], (p) => print(p, 'warn0', 0, 0, R + .06, .5, .1), { rx: -.62 })); f.at([.75, Y, Z], (q) => q.at([0, 0, 0], (p) => print(p, 'tape5', .24, 0, R + .002, .17, .045, { turn: .03 }), { rx: -.5 }));
}
// the two ends: at the stern the fire wall with its round window, at the bow the way in
function ends(f) {
  f.quad([-e, -.75, .45], [-e, -.75, -4.3], [-e, 2.75, -4.3], [-e, 2.75, .45], S('#5c5049', .6)); f.at([-e + .01, 0, 0], (q) => { q.box(.03, 1.3, -.4, .06, 2.0, 1.1, S('#6f655c', .5), { b: .012, no: '-x' }); q.at([.065, 1.55, -.4], (p) => { p.at([0, 0, 0], (g) => { g.turn([[0, .2], [.03, .19], [.035, .13], [.0, .125]], m.worn, { n: 28 }); g.turn([[.004, .0], [.004, .125]].reverse(), S('#ff7a2a', 1, 0, { e: 1.7, w: 40, k: KIND.lamp }), { n: 24, hard: true }); }, { rz: -BACK }); }); q.at([.066, .95, -.4], (p) => { print(p, 'warn0', 0, 0, 0, .8, .16); print(p, 'plate2', 0, -.24, 0, .34, .14); }, { ry: BACK }); for (const s of [-1, 1]) q.box(.09, 1.3, -.4 + s * .47, .05, .3, .05, m.worn, { b: .01 }); });
  f.quad([e, -.75, -4.3], [e, -.75, .45], [e, 2.75, .45], [e, 2.75, -4.3], m.paint); f.box(4.9, 2.36, -.62, .5, .05, .12, m.dark); for (const x of [4.0, 1.5, -2.9]) { f.box(x, 2.42, -.78, 1.0, .07, .2, m.dark, { b: .015, e: m.worn }); for (const s of [-1, 1]) { f.box(x + s * .49, 2.36, -.78, .03, .09, .2, m.worn, { b: .008 }); f.rod([x - .48, 2.325, -.78 + s * .06], [x + .48, 2.325, -.78 + s * .06], .006, m.worn, { n: 6 }); } for (let i = 0; i < 4; i++) f.box(x - .36 + i * .24, 2.325, -.78, .012, .012, .16, m.worn); f.box(x, 2.38, -.78, .9, .012, .11, m.cold(1.5, 10)); }
}
export const drive = {
  L, H: 2.7, W: 4.3, F: Z1, door: { x: 1, z: -.35 }, aisle: -.5, wait: [[1.7, -.2, 1.2], [-4.3, -.8, 1.2]], tone: 'plain', rest: -.35, open: .02,
  eye: [4.5, 1.7, -.02], look: [-1.6, .98, -1.02], lens: 50, near: .06, turns: [.45, .3], zoom: [.9, 1.05], gate: [.3, 1.5, 12], sky: [.004, .005, .007], gain: 20, age: .75,
  lamps: [[-.25, 2.2, -.7], [2.6, 2.3, -.7]], shine: [{ at: [-.25, 1.98, -.9], c: '#ffcf94', k: 1.4 }, { at: [1.5, 2.3, -.78], c: '#cfe2ff', k: 1.2 }, { at: [4.0, 2.3, -.78], c: '#cfe2ff', k: 1.2 }], people: { spot: 9, glow: 1, fill: .3, tones: ['#ffcf94', '#d8e8ff'] },
  posts: [reach(1.0, -.52, BACK, 'desk', [1.1, 1.2, -.96], [.9, 1.2, -.92], [.98, 1.48, -1.16]), P(-.95, -.66, BACK, 'tool'), reach(-1.6, -.28, -BACK, 'bench', [-1.72, 1.32, .13], [-1.5, 1.3, .13], [-1.6, 1.36, .3]), P(-.3, -.3, 2.6, 'slate'), P(-2.7, -.66, BACK, 'tool', { d: [1, .25, 0] }), P(-3.7, -.42, .2, 'look')],
  ride: [[.5, -.45], [-.75, -.45], [-2.0, -.45], [1.7, -.45], [-3.2, -.45], [-4.35, -.45]].map((p) => ({ p, yaw: 0, do: 'sit', seat: 1 })),
  build: [throat, coils(0, 2), coils(2, 4), coils(4, 6), deck, wall, work, ends],
};
