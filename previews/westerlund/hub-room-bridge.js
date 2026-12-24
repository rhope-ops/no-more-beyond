// The bridge: low and dark. Two seats at the window, two at the sides, a chart of light between them that all can reach. Seen from the hatch, past the back of an empty seat. Plain numbers, no three.js.
// Space of the room: x to the bow, the window at x = 5.2. The middle of the room is z = -1.5
import { S, KIND, lerp, rgb } from './hub-room-kit.js';
import { m, print, bolt, grab, loom, pipe, cup, armed, quilt, jacket, hang, netBag, books, plant } from './hub-room-things.js';
const { PI, sin, cos, abs, min, max } = Math, BACK = PI / 2, TAU = PI * 2, P = (x, z, yaw, act, o) => ({ p: [x, z], yaw, do: act, ...(o && { o }) });
const L = 10.8, e = L / 2, H = 2.42, C = -1.5, HALF = 2.0, Z0 = C - HALF, Z1 = C + HALF, amber = (a, w) => S('#ffb768', 1, 0, { e: a, w, k: KIND.lamp }), leather = m.cloth('#3a302a'), skin = S('#3f474c', .5);
// a seat that can take the thrust of the drive: shell, worn pads, head rest, belts, arm rests with small controls, a rail in the deck. It looks to +x, the hip at 0
export const seat = (f, x, z, ry = 0, { coat, seed = 1 } = {}) => f.at([x, 0, z], (q) => {
  for (const s of [-1, 1]) q.box(.05, .012, s * .17, 1.3, .024, .035, m.worn, { no: '-y' }); q.box(.05, .1, 0, .42, .15, .4, m.iron, { b: .02 }); q.turn([[.15, .09], [.33, .075]], m.dark, { n: 14 });
  const pad = (g, a, b, c, l, h, w, s = leather) => g.sheet((u, v) => { const k = (abs(sin(u * PI)) * abs(sin(v * PI))) ** .28; return [a + (u - .5) * l, b + h * k * (1 + .05 * sin(v * PI * 6)), c + (.5 - v) * w]; }, 8, 10, s);
  q.box(.12, .39, 0, .56, .08, .52, S('#4a4d4b', .45), { b: .025 }); pad(q, .13, .42, 0, .54, .085, .5);
  q.at([-.2, .44, 0], (b) => { b.box(-.03, .4, 0, .07, .86, .52, S('#4a4d4b', .45), { b: .03 }); b.at([.0, .4, 0], (g) => pad(g, 0, 0, 0, .8, .07, .46), { rz: -BACK }); b.box(-.03, .95, 0, .07, .26, .3, S('#4a4d4b', .45), { b: .03 }); b.at([.0, .95, 0], (g) => pad(g, 0, 0, 0, .24, .08, .28), { rz: -BACK }); for (const s of [-1, 1]) b.tube([[.0, .84, s * .1], [.085, .7, s * .12], [.1, .35, s * .13], [.12, .06, s * .16]], .014, m.cloth('#8a7a45'), { n: 6, k: 3 }); if (coat) hang(b, -.075, .88, 0, .46, .62, m.cloth(coat), { ry: -BACK, n: 4, fold: .035, seed }); for (const s of [-1, 1]) b.rod([-.065, .3, s * .2], [-.065, .55, s * .2], .01, m.worn, { n: 6 }); }, { rz: .13 });
  for (const s of [-1, 1]) { q.box(.14, .66, s * .31, .46, .05, .085, S('#4a4d4b', .45), { b: .018, top: leather }); q.rod([.0, .4, s * .29], [.05, .64, s * .31], .014, m.iron, { n: 8 }); } q.at([.33, .69, .31], (p) => { p.turn([[0, .02], [.02, .02], [.03, .01], [.075, .011], [.09, .02], [.105, 0]], m.black, { n: 10 }); });
}, { ry });
function shell(f) {
  // sides lean in; ribs; pads; the deck of worn plates
  const prof = (t) => (t < .5 ? [HALF, t / .5 * 1.15] : t < .85 ? [HALF - (t - .5) / .35 * .42, 1.15 + (t - .5) / .35 * .95] : [HALF - .42 - (t - .85) / .15 * .5, 2.1 + (t - .85) / .15 * .32]);
  for (const s of [-1, 1]) f.at([0, 0, C], (g) => { const at = (x, t, d = 0) => { const [z, y] = prof(t); return [x, y, z - d]; }; // the side at +z, seen from -z
    for (let i = 0; i < 7; i++) { const x = -e + (i + .5) * L / 7, w = L / 7 - .1; f.sheet((u, v) => at(x + (.5 - u) * w, v * .999, .015 + .035 * (abs(sin(u * PI)) * abs(sin(v * PI * 2))) ** .5), 8, 18, m.blanket(i % 2 ? '#4a4b45' : '#54524a')); }
    for (let i = 0; i <= 7; i++) { const x = -e + i * L / 7; for (const [a, b] of [[0, .5], [.5, .85], [.85, 1]]) { const p = at(x, a, .05), q = at(x, b, .05), l = Math.hypot(q[1] - p[1], q[2] - p[2]); g.at([x, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], (k) => k.box(0, 0, 0, .1, l + .02, .1, skin, { b: .015, e: S('#6b7276', .4) }), { rx: Math.atan2(q[2] - p[2], q[1] - p[1]) }); } }
    loom(g, [[-e, 2.0, HALF - .52], [0, 2.0, HALF - .52], [e, 2.0, HALF - .52]], [[.016, m.black], [.012, m.orange], [.018, m.hose], [.012, m.black]], { up: [0, .5, 1], w: .034, clamp: .77 }); grab(g, [-3.6, 1.28, HALF - .12], [-1.9, 1.28, HALF - .12], [0, 0, -1]); }, { ry: s > 0 ? 0 : PI });
  f.quad([-e, 0, Z1], [e, 0, Z1], [e, 0, Z0], [-e, 0, Z0], m.dark); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) f.box(-4.8 + i * 1.2, .008, C + (j - 1) * 1.22, 1.185, .016, 1.205, S((i * 2 + j) % 7 === 3 ? '#4c4a43' : '#303436', .6), { b: .004, no: '-y' });
  f.quad([-e, H, Z0 + .8], [e, H, Z0 + .8], [e, H, Z1 - .8], [-e, H, Z1 - .8], m.dark); for (const z of [Z0 + .1, Z1 - .1]) f.box(0, .035, z, L - .6, .014, .014, amber(1.6, 4)); // light at the foot of the walls
  f.quad([-e, 0, Z1], [-e, 0, Z0], [-e, H, Z0], [-e, H, Z1], m.paint);
}
// the bow: a slit of thick glass across the room. The stars behind it are the real ones: the wall has a hole there
function bow(f) {
  const x = e - .15, a = 1.18, b = 1.83, w = 1.62; f.at([x, 0, C], (q) => { // looks to -x
    for (const [y, h] of [[a / 2, a], [(b + H) / 2, H - b]]) q.box(.05, y, 0, .3, h, HALF * 2, skin, { b: .03, no: '+x-y' }); for (const s of [-1, 1]) q.box(.05, (a + b) / 2, s * (w + (HALF - w) / 2), .3, b - a, HALF - w, skin, { b: .03, no: '+x' }); for (const z of [-.56, .56]) q.box(.02, (a + b) / 2, z, .2, b - a, .07, skin, { b: .02 });
    for (const y of [a, b]) for (let i = 0; i < 15; i++) q.at([-.102, y + (y === a ? -.05 : .05), -1.6 + i * .229], (p) => p.turn([[0, .014], [.012, .012], [.012, 0]], m.worn, { n: 6, hard: true }), { rz: BACK });
    q.box(-.16, a - .13, 0, .16, .05, 3.3, m.dark, { b: .012 }); });
  // under the window: the shelf with what the pilots need, and the old brass plate of the ship
  f.at([x - .1, .72, C], (q) => { q.box(-.06, 0, 0, .3, .5, 3.4, m.dark, { b: .02, no: '+x' }); q.at([-.215, .06, 0], (p) => { print(p, 'mark0', 0, 0, 0, .56, .2); for (const s of [-1, 1]) { print(p, 'scr2', s * .74, .02, 0, .4, .25, { glow: 1.1 }); print(p, 'warn0', s * 1.3, .1, 0, .3, .064); } }, { ry: -BACK }); cup(q, -.1, .26, -.62, '#31505e'); plant(q, -.08, .25, .02, { r: .17, n: 11, seed: 3 }); });
}
// one place at the window. s: -1 port, 1 starboard
function pilot(f, s) {
  const z = C + s * .86; seat(f, 2.5, z, 0, { seed: s + 2 }); f.at([3.1, 0, z], (q) => { // displays on arms in front of the hands, low, so that the window stays free
    q.at([.02, .93, 0], (p) => { p.box(0, 0, 0, .22, .025, .5, m.black, { b: .008 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 11; j++) p.box(-.07 + i * .045, .018, -.21 + j * .042, .036, .014, .034, (i * 5 + j) % 9 === 2 ? amber(.5, .02) : m.dark, { no: '-y' }); }, { rz: .18 });
    q.rod([.35, 0, 0], [.3, .7, 0], .035, m.iron); q.rod([.3, .7, 0], [.05, .9, 0], .02, m.iron); for (const [n, a, y, w, h, g] of [['scr7', 0, 1.12, .44, .3, 1.7], [s > 0 ? 'scr1' : 'scr0', .44 * s, 1.1, .34, .22, 1.5], ['scr6', -.4 * s, 1.12, .2, .27, 1.4]]) q.at([.24 - abs(a) * .3, y, a], (p) => { p.rod([.1, -.35, 0], [.03, 0, 0], .011, m.iron, { n: 6 }); p.box(.01, 0, 0, .016, h, w, m.black, { b: .005 }); p.at([.0005, 0, 0], (k) => print(k, n, 0, 0, 0, w - .025, h - .025, { glow: g }), { ry: -BACK }); }, { ry: a * .9, rz: -.22 }); });
}
// the side places: display wall with depth, keys, books, straps. The seat looks to the side
function side(f, s, x) {
  f.at([x, 0, C], (g) => g.at([0, 0, 0], (q) => { const z = -HALF; // here the wall is at -z
    q.box(0, .78, z + .32, 1.5, .05, .52, S('#4a4f50', .45), { b: .015, e: m.worn }); q.box(0, .38, z + .2, 1.4, .72, .3, m.dark, { b: .015 }); for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) q.box(-.27 + i * .046, .812, z + .4 + j * .04, .038, .014, .032, (i * 7 + j) % 13 ? m.black : amber(.5, .02), { no: '-y' });
    for (const [n, a, y, w, h, t, gl] of [[s > 0 ? 'scr3' : 'scr1', -.36, 1.2, .62, .39, .16, 1.6], [s > 0 ? 'scr4' : 'scr2', .34, 1.24, .5, .32, -.16, 1.4], ['scr6', .76, 1.13, .22, .3, -.4, 1.2]]) q.at([a, y, z + .26 + abs(a) * .1], (p) => { p.rod([0, -.4, -.05], [0, 0, -.02], .013, m.iron, { n: 6 }); p.box(0, 0, 0, w, h, .018, m.black, { b: .005 }); print(p, n, 0, 0, .0095, w - .025, h - .025, { glow: gl }); }, { ry: t, rx: -.08 });
    print(q, s > 0 ? 'photo1' : 'photo3', -.6, 1.52, z + .31, .13, s > 0 ? .1 : .17, { turn: .05 }); cup(q, .58, .805, z + .5, s > 0 ? '#a5482b' : '#c0b9a4'); q.box(-.62, .815, z + .44, .2, .014, .28, S('#a39a84', .8)); q.box(0, 1.68, z + .5, 1.5, .02, .22, m.dark); books(q, -.7, 1.69, z + .5, .6, s + 4); q.tube([[-.74, 1.8, z + .6], [-.3, 1.79, z + .605], [.06, 1.8, z + .6]], .005, m.black, { n: 4, k: 1 }); netBag(q, .42, 1.8, z + .46, .5, .2, .16, m.cloth('#5d5a4a')); q.box(-.2, 1.655, z + .52, .9, .012, .03, amber(2.2, 5)); }, { ry: s > 0 ? PI : 0 }));
  seat(f, x, C + s * .98, s > 0 ? -BACK : BACK, { seed: s + 5, coat: s < 0 && '#5b4326' });
}
// the chart: a low round table that throws the way of the ship into the air. Light, not a screen: thin rings and one path
function chart(f) {
  f.at([.55, 0, C], (q) => { q.turn([[0, .3], [.04, .3], [.1, .13], [.62, .11], [.7, .34], [.78, .47], [.82, .48], [.83, .44], [.815, .42], [.815, 0]], S('#43494b', .42), { n: 36 }); q.at([0, .83, 0], (p) => p.turn([[0, .425], [.006, .432]], S('#9fdce8', 1, 0, { e: 2, w: 12, k: KIND.lamp }), { n: 36 })); for (let i = 0; i < 3; i++) q.at([0, 0, 0], (p) => grab(p, [.46, .7, -.12], [.46, .7, .12], [1, 0, 0]), { ry: i * TAU / 3 + .5 });
    const cy = S('#5fb6c8', 1, 0, { e: .9, w: .05, k: KIND.lamp }), am = amber(2.4, .3), ring = (r, y, t, s, n = 40, k = .0026) => q.at([0, y, 0], (p) => p.tube(Array.from({ length: n + 1 }, (_, i) => [r * cos(i / n * TAU), 0, r * .86 * sin(i / n * TAU)]), k, s, { n: 3, k: 1 }), { rx: t, rz: t * .6 }); for (const r of [.13, .21, .3, .4]) ring(r, 1.18, .22, cy); ring(.4, 1.18, .22 + .5, cy, 40, .0016);
    q.at([0, 1.18, 0], (p) => { p.turn([[-.03, 0], [-.02, .022], [0, .03], [.02, .022], [.03, 0]], am, { n: 12 }); for (const [r, a, z] of [[.13, 1, .01], [.21, 2.6, .012], [.3, 4.4, .015], [.4, .4, .011]]) p.at([r * cos(a), 0, -r * .86 * sin(a)], (g) => g.turn([[-z, 0], [-z * .6, z * .8], [z * .6, z * .8], [z, 0]], cy, { n: 8 })); p.tube([[.21 * cos(2.6), 0, -.18 * sin(2.6)], [-.1, .1, -.3], [.18, .14, -.2], [.4 * cos(.4), .0, -.344 * sin(.4)]], .0042, am, { n: 4, k: 8 }); }, { rx: .22, rz: .132 }); });
  // over it: the ring of hand holds and the lamp that is off
  f.at([.55, H - .03, C], (q) => { q.turn([[0, .0], [0, .34], [-.05, .36], [-.09, .3], [-.09, 0]].reverse(), skin, { n: 28 }); for (let i = 0; i < 4; i++) q.at([0, -.02, 0], (p) => grab(p, [.42, 0, -.16], [.42, 0, .16], [0, -1, 0]), { ry: i * BACK }); });
}
// near the eye: the back of the seat of the officer of the watch, the hatch rim, a panel of real breakers, coats
function near(f) {
  seat(f, -2.55, C + .62, 0, { seed: 7, coat: '#39474f' }); f.at([-1.95, 0, C + .62], (q) => { q.rod([.1, 0, -.36], [.06, .85, -.36], .022, m.iron); q.at([.0, .95, -.3], (p) => { p.box(0, 0, 0, .016, .26, .36, m.black, { b: .005 }); p.at([-.009, 0, 0], (k) => print(k, 'scr3', 0, 0, 0, .34, .24, { glow: 1.5 }), { ry: -BACK }); }, { rz: -.3, ry: -.35 }); });
  for (const s of [-1, 1]) f.at([-3.2, 1.2, C + s * (HALF - .09)], (q) => { q.box(0, .1, 0, .9, .9, .1, S('#4b5154', .5), { b: .012, e: m.worn }); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { q.box(-.34 + i * .085, -.14 + j * .17, .055, .05, .085, .02, m.black, { no: '-z' }); q.box(-.34 + i * .085, -.14 + j * .17 + ((i * 5 + j * 3) % 11 ? .016 : -.016), .072, .022, .03, .026, (i + j * 2) % 9 ? S('#b9b4a4', .5) : m.orange, { no: '-z' }); } print(q, 'tape6', .22, .49, .052, .16, .04, { turn: .03 }); print(q, 'plate0', -.2, .49, .052, .2, .08); }, { ry: s > 0 ? PI : 0 });
  jacket(f, -4.4, 1.75, C - HALF + .16, m.cloth('#6a3a28'), { l: .74, seed: 4 }); f.box(-3.7, H - .12, C, .6, .05, .1, m.dark); f.box(-3.7, H - .15, C, .5, .012, .05, amber(2.2, 8));
}
export const bridge = {
  L, H, W: -Z0, F: Z1, door: { x: -1, z: C }, aisle: C, tone: 'dark', rest: C + .4, open: .1, seed: 3,
  eye: [-4.05, 1.66, C - .28], look: [2.6, 1.06, C + .1], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [.003, .004, .006], gain: 34, age: .5,
  lamps: [[.55, 1.9, C], [3.4, 1.7, C]], shine: [{ at: [.55, 1.3, C], c: '#9fdce8', k: .5 }, { at: [3.3, 1.2, C], c: '#8fd0d6', k: .5 }, { at: [-3.7, 2.2, C], c: '#ffb768', k: .6 }], people: { spot: 4, glow: 1, fill: .22, tones: ['#a8dbe6', '#a8dbe6'] },
  posts: [P(2.5, C - .86, 0, 'sit'), P(2.5, C + .86, 0, 'sit'), P(-.42, C + .06, 0, 'table'), P(-1.05, C - .98, BACK, 'sit'), P(1.0, C + .98, -BACK, 'sit'), P(-2.55, C + .62, 0, 'sit'), P(.6, C - 1.05, -1.3, 'slate')],
  build: [shell, bow, (f) => pilot(f, -1), (f) => pilot(f, 1), (f) => side(f, -1, -1.05), (f) => side(f, 1, 1.0), chart, near],
};
