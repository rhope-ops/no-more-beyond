// Berths: a passage along four closed bunks, and the place at its end where the crew eats. Seen from the entry along the passage. Plain numbers, no three.js.
// Space of the room: x to the bow, y up from the deck, z = -2.95 the wall behind the bunks, z = .5 the wall of the lockers. The passage is z -1.95 to -.45
import { S, lerp, seeded } from './hub-room-kit.js';
import { m, reach, print, bolt, grab, loom, pipe, cup, boot, hang, jacket, netBag, scuff, plant, quilt, books } from './hub-room-things.js';
const { PI, sin, cos, abs, min, max } = Math, BACK = PI / 2, P = (x, z, yaw, act, o) => ({ p: [x, z], yaw, do: act, ...(o && { o }) });
const L = 10.4, H = 2.36, Z0 = -2.95, Z1 = .5, BED = [.4, 1.33], BAY = [1.62, -.62], ZB = -2.42; // BED: height under the mattress. BAY: the middle of each bay
const COVER = ['#3e5360', '#7d6638', '#4c5a3c', '#54626a'], CURTAIN = ['#4a5046', '#3f4a49', '#5a5340', '#454c58'], LINING = ['#7f8583', '#8a887c', '#7a837c', '#868079'], DOOR = ['#5c6769', '#63695c', '#56616a', '#6d6a5e', '#5a6361'];

// one bunk, its middle at 0, the opening to +z, 2.06 long, .8 high inside
function bunk(f, i) {
  const l = 1.03, d = .47, h = .84, r = seeded(i * 31 + 5), s = S(LINING[i], .6);
  // the shell: ceiling, back, ends with round corners, a lip that hands and knees have worn
  f.quad([-l, h, d], [-l, h, -d], [l, h, -d], [l, h, d], s); f.quad([-l, 0, -d], [l, 0, -d], [l, h, -d], [-l, h, -d], s); f.quad([-l, 0, d], [-l, 0, -d], [-l, h, -d], [-l, h, d], s); f.quad([l, 0, -d], [l, 0, d], [l, h, d], [l, h, -d], s);
  quilt(f, .05, .43, -d + .005, 1.7, .48, m.cloth(i % 2 ? '#6f6a5c' : '#77694f'), { nx: 5, ny: 2, d: .022 });
  f.box(0, .035, d + .005, 2.06, .15, .035, S('#7b776a', .4), { b: .014, e: m.worn });
  // mattress, sheet, blanket, pillow
  f.box(0, .075, -.02, 2.0, .13, .86, m.cloth('#8f8a7c'), { b: .035, e: m.cloth('#8f8a7c'), no: '-y' });
  const messy = [.9, .35, .65, 1][i], k = [.16, -.32, .1, -.1][i]; f.sheet((u, v) => { const x = lerp(-.42 + k * .5, .97, u), z = lerp(.44, -.44, v), t = u * 6 + i, a = .165 + .03 * messy * (sin(t * 2.1 + v * 5) * sin(v * 7 + t) + .5 * sin(u * 23 + v * 11 + i)) + .07 * messy * Math.exp(-((u - .05) ** 2) * 160) * (1 + .5 * sin(v * 9)) + .02; return [x + .05 * messy * sin(v * 6 + i), v < .06 ? .09 + (a - .09) * v / .06 : a, z + (v < .06 ? .02 : 0)]; }, 22, 12, m.cloth(COVER[i]), { uv: null });
  f.sheet((u, v) => { const a = v * PI * 2, w = sin(min(1, u * 1.0) * PI) ** .35; return [-.78 + cos(a) * .17 * w, .215 + sin(a) * .06 * w + .008 * sin(u * 14 + a * 2), (.5 - u) * .6]; }, 9, 12, m.cloth('#a5a08f'));
  // the reading lamp at the head, a small fan, the shelf with a net, photos where the eye falls when one lies down
  f.at([-.96, .66, -.3], (q) => { q.rod([0, 0, 0], [.07, .02, .06], .008, m.iron, { n: 6 }); q.at([.1, .015, .09], (p) => { p.turn([[0, .012], [.02, .034], [.07, .04]], m.dark, { n: 12 }); if (i !== 2) p.turn([[.062, 0], [.062, .034]].reverse(), m.warm(12, 34), { n: 10, hard: true }); }, { rz: -2.35, ry: -.5 }); });
  f.box(.52, .66, -.36, .74, .016, .2, m.shellDark, { no: '-z' }); books(f, .2, .67, -.38, .24, i + 1); if (i !== 1) cup(f, .56, .668, -.33, ['#b0893c', '#31505e', '#8f8c80', '#3a3a38'][i]); f.box(.76, .7, -.36, .16, .07, .13, S(['#45606b', '#6d6440', '#6b6b5a', '#2f3a30'][i], .6), { b: .01 }); f.tube([[.16, .74, -.262], [.5, .735, -.255], [.88, .74, -.262]], .004, m.black, { n: 4, k: 1 });
  [[-.55, .5, .15, .11, 'photo' + i, .04], [-.34, .56, .1, .135, 'photo' + (3 + i % 2), -.05], [-.36, .4, .1, .07, 'card' + i % 2, .1], [-.02, .5, .19, .19, i === 1 ? 'sketch' : 'paper', -.03]].slice(0, [4, 3, 2, 4][i]).forEach(([x, y, w, q, n, t]) => { print(f, n, x, y, -d + .036, w, q, { turn: t }); });
  // the curtain on its rail, pushed to one side
  f.rod([-l, h - .035, d - .015], [l, h - .035, d - .015], .007, m.steel, { n: 6, caps: false }); const w = [.62, .3, 1.15, .4][i], cx = [.68, .84, -.42, .8][i]; hang(f, cx, h - .035, d - .015, w, .74, m.cloth(CURTAIN[i]), { fold: .03, n: w > 1 ? 12 : 8, seed: i + 2, taper: .04 });
  return r;
}
const sleep = (a) => (f) => BED.forEach((y, b) => f.at([BAY[a], y, ZB], (q) => bunk(q, a * 2 + b)));
function bunks(f) {
  for (const x of BAY) for (const y of BED) for (const s of [-.75, .55]) scuff(f, x + s, y + .04, ZB + .47 + .0235, .5, .12);
  for (const x of BAY) { f.box(x, .2, -1.985, 2.06, .33, .05, m.shellDark, { b: .008 }); for (const s of [-.52, .52]) { f.box(x + s, .2, -1.952, .96, .26, .02, m.shell, { b: .006, e: m.worn }); f.tube([[x + s - .09, .27, -1.94], [x + s - .08, .27, -1.915], [x + s + .08, .27, -1.915], [x + s + .09, .27, -1.94]], .006, m.worn, { n: 5, k: 1 }); print(f, `tape${(x > 0 ? 0 : 2) + (s > 0 ? 1 : 0)}`, x + s + .3, .27, -1.9395, .17, .042, { turn: .02 * s }); } f.box(x, 1.285, -1.965, 2.06, .07, .04, m.shellDark, { b: .006, e: m.worn }); f.box(x, 2.25, -2.0, 2.06, .16, .06, m.shellDark, { b: .008 }); }
  // the posts between the bays carry the ladder and the names of who sleeps there
  for (const [i, x] of [2.74, .5, -1.74].entries()) { f.box(x, H / 2, -2.42, .18, H, .98, m.shell, { b: .03, e: S('#9d988a', .45), no: '+y-y-z' }); scuff(f, x, 1.2, -1.9285, .16, 1.1); for (let j = 0; j < 4; j++) { const y = .42 + j * .36; f.tube([[x - .068, y, -1.93], [x - .06, y, -1.875], [x + .06, y, -1.875], [x + .068, y, -1.93]], .011, m.worn, { n: 6, k: 2 }); } if (i < 2) for (const [j, y] of [1.82, 1.94].entries()) print(f, `tape${4 + i * 2 + j}`, x, y, -1.929, .125, .034, { turn: j ? .03 : -.02 }); }
  boot(f, 1.28, .0, -1.8, .35); boot(f, 1.42, .0, -1.76, .1); boot(f, -.9, 0, -1.78, -.2, S('#4a3a2a', .75)); f.at([-.74, .06, -1.8], (q) => boot(q, 0, 0, 0, 1.2, S('#4a3a2a', .75)), { rz: 1.45 });
  jacket(f, 2.74, 1.86, -1.84, m.cloth('#5c4a2a'), { l: .78, seed: 1 }); jacket(f, -1.74, 1.72, -1.86, m.cloth('#33434c'), { l: .7, seed: 2.4 });
}
// the lockers across the passage; one is open. They look to -z
function lockers(f) {
  f.at([0, 0, -.45], (q) => { for (let i = 0; i < 5; i++) { const x = -1.9 + i * .56, open = i === 3; // seen from the passage +x is to the left
      q.box(x, 1.02, -.42, .55, 1.96, .02, m.dark); for (const s of [-1, 1]) q.box(x + s * .272, 1.02, -.21, .012, 1.96, .42, m.paint); q.box(x, .03, -.21, .55, .06, .42, m.dark); q.box(x, 2.0, -.21, .55, .03, .42, m.paint);
      const door = (g) => { g.box(0, 0, 0, .53, 1.9, .022, S(DOOR[i], .5), { b: .009, e: m.worn }); g.box(.2, .02, .02, .025, .16, .025, m.worn, { b: .006 }); for (let j = 0; j < 4; j++) g.box(0, .74 + j * .035, .0125, .26, .012, .004, m.black); scuff(g, .17, .04, .0117, .16, .42); scuff(g, .02 - i * .05, -.82, .0117, .44, .16); if (i % 2) scuff(g, -.18, -.35 + i * .1, .0117, .1, .3); print(g, `tape${i}`, -.05, .55, .0125, .2, .05, { turn: i % 2 ? .03 : -.015 }); if (i === 0) { print(g, 'sketch', -.02, .2, .0125, .3, .3, { turn: -.04 }); print(g, 'photo2', .04, -.12, .013, .16, .12, { turn: .08 }); } if (i === 2) { print(g, 'photo4', -.08, .28, .0125, .13, .17, { turn: .05 }); print(g, 'card1', .06, .12, .0125, .12, .08, { turn: -.1 }); } if (i === 4) print(g, 'chart', 0, .1, .0125, .42, .31, { turn: .01 }); };
      if (!open) q.at([x, 1.02, .0], door); else { q.at([x - .27, 1.02, .0], (g) => g.at([-.265, 0, 0], (e) => { door(e); print(e, 'photo0', .0, .3, -.012, .18, .13); }, { mx: 1 }), { ry: -1.95 }); q.box(x, 1.5, -.21, .53, .015, .4, m.paint); q.box(x, .52, -.21, .53, .015, .4, m.paint); jacket(q, x + .05, 1.4, -.2, m.cloth('#4f5a48'), { l: .72, seed: 3, ry: 1.2 }); boot(q, x - .1, .53, -.2, .1, S('#30343a', .5)); boot(q, x + .04, .53, -.19, 0, S('#30343a', .5)); netBag(q, x, .28, -.36, .42, .36, .24, m.cloth('#7a7460')); q.box(x - .08, 1.58, -.22, .24, .14, .24, S('#6d6a4a', .6), { b: .02 }); books(q, x + .08, 1.51, -.25, .14, 4); } }
    // bags in nets above the lockers
    for (const [x, w, c] of [[-1.55, .9, '#5b5a48'], [-.5, .8, '#4c3a30'], [.3, .5, '#36454b']]) netBag(q, x, 2.17, -.34, w, .26, .3, m.cloth(c)); }, { ry: PI });
}
// the entry, close to the eye: grab rail, the panel for the air, a towel that hangs near
function entry(f) {
  f.box(3.55, H / 2, .06, .16, H, 1.02, m.shell, { b: .03, e: m.worn, no: '+y-y+z' }); f.box(3.95, H / 2, -2.45, 2.2, H, .06, m.paint, { no: '-z+y-y' });
  f.at([3.55, 0, -.455], (q) => { grab(q, [0, .85, 0], [0, 1.75, 0]); }, { ry: PI });
  f.at([3.1, 0, .02], (q) => { q.box(0, 1.02, 0, .72, 2.04, .04, m.paint, { no: '-z' }); q.box(0, 1.32, .03, .5, .62, .05, m.shellDark, { b: .012 }); print(q, 'scr4', 0, 1.42, .056, .38, .24, { glow: 1.1 }); for (let i = 0; i < 6; i++) q.at([-.18 + i * .072, 1.16, .055], (g) => g.turn([[0, .018], [.02, .016], [.02, 0]], i === 4 ? m.warn : m.dark, { n: 10, hard: true }), { rx: BACK }); print(q, 'plate0', 0, 1.71, .021, .3, .12, {}); hang(q, -.12, .98, .06, .3, .62, m.cloth('#8c8263'), { n: 5, fold: .022, seed: 4 }); grab(q, [-.32, .98, .02], [.3, .98, .02], [0, 0, 1]); }, { ry: PI });
}
// the end of the passage: the table for four, the galley wall, plants, a lamp that somebody made
function mess(f) {
  const x = -3.55, T = -2.02; // T: the middle of the table. The way past it stays free
  f.box(x, .87, T, .78, .035, 1.24, m.wood, { b: .012, e: S('#94714b', .5, 0, { k: 6 }) }); f.rod([x, 0, T], [x, .86, T], .05, m.iron, { n: 14 }); f.at([x, 0, T], (q) => q.turn([[0, .22], [.02, .22], [.035, .06]], m.iron, { n: 18, hard: true }));
  for (const [a, w] of [[-4.42, 1.24], [-2.78, 1.1]]) { f.box(a, .5, T, .36, .07, w, m.cloth('#3a4a40'), { b: .02, e: m.cloth('#4a5b50') }); for (const s of [-1, 1]) f.box(a, .23, T + s * (w / 2 - .2), .3, .46, .05, m.iron, { b: .01 }); }
  f.box(-4.64, .98, T, .08, .56, 1.24, m.cloth('#3a4a40'), { b: .03, e: m.cloth('#4a5b50') });
  // on the table: cups in a rack, a game that waits for its next move, a plate, a lamp
  f.box(x + .1, .895, T - .4, .2, .02, .36, m.dark, { b: .004 }); cup(f, x + .1, .9, T - .5); cup(f, x + .1, .9, T - .31, '#8f8b7c'); cup(f, x - .2, .888, T + .3, '#2f4a56');
  f.box(x + .02, .897, T, .3, .02, .3, S('#2b2119', .5), { b: .004 }); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) f.quad([x - .11 + i * .044, .9078, T - .13 + j * .044 + .044], [x - .066 + i * .044, .9078, T - .13 + j * .044 + .044], [x - .066 + i * .044, .9078, T - .13 + j * .044], [x - .11 + i * .044, .9078, T - .13 + j * .044], S('#8d7a58', .5)); for (const [a, b, c] of [[0, 1, 0], [1, 4, 0], [2, 3, 1], [4, 2, 1], [3, 5, 0], [5, 0, 1], [4, 5, 1], [1, 1, 0]]) f.at([x - .088 + a * .044, .908, T - .108 + b * .044], (q) => q.turn([[0, .014], [.012, .012], [.024, .007], [.034, .009], [.04, 0]], c ? S('#bdb59d', .4) : S('#3b1d16', .4), { n: 9 }));
  f.at([x - .02, .888, T + .42], (q) => { q.turn([[0, .05], [.012, .1], [.016, .1], [.006, .05], [.006, 0]], S('#a39c8a', .35), { n: 18 }); q.rod([-.09, .02, .02], [.08, .02, -.03], .004, m.steel, { n: 5 }); });
  f.at([x, 1.83, T], (q) => { q.tube([[0, .5, 0], [.02, .3, .01], [0, .13, 0]], .006, m.black, { n: 5 }); q.turn([[.14, .02], [.12, .06], [.0, .2]], m.copper, { n: 22 }); q.turn([[0, .19], [.115, .05], [.13, 0]], S('#d8b98a', .5), { n: 22 }); q.at([0, .02, 0], (p) => p.turn([[0, 0], [.0, .075]], m.warm(7, 24), { n: 14, hard: true })); });
  // the end wall: pads, a chart with pins, drawings, the galley under it
  f.at([-5.2, 0, -1.25], (q) => { q.box(0, H / 2, -.04, 3.5, H, .08, m.paint, { no: '-z' }); quilt(q, 0, 1.62, .0, 3.2, 1.3, m.cloth('#6b6250'), { nx: 7, ny: 3 }); print(q, 'chart', -.62, 1.66, .052, .92, .69); print(q, 'sketch', .16, 1.82, .052, .3, .3, { turn: .05 }); print(q, 'photo1', .52, 1.9, .052, .24, .18, { turn: -.03 }); print(q, 'photo4', .5, 1.62, .053, .13, .17, { turn: .04 }); print(q, 'paper', .2, 1.5, .053, .16, .22, { turn: -.06 }); print(q, 'card0', .74, 1.68, .053, .14, .09, { turn: .12 }); print(q, 'sign', .95, 1.98, .052, .5, .19); for (const X of [-.62, .5]) { q.rod([X, 2.2, 0], [X, 2.16, .3], .008, m.iron, { n: 6 }); q.box(X, 2.14, .32, .46, .035, .05, m.dark, { b: .008 }); q.quad([X - .2, 2.121, .3], [X + .2, 2.121, .3], [X + .2, 2.15, .294], [X - .2, 2.15, .294].slice(), m.warm(3, 5)); q.quad([X - .2, 2.121, .34], [X - .2, 2.121, .3], [X + .2, 2.121, .3], [X + .2, 2.121, .34], m.warm(3, 5)); } const B = (t) => [-1.5 + t * 3, 2.24 - .1 * abs(sin(t * PI * 4)), .1 + .02 * sin(t * 9)]; q.tube(Array.from({ length: 17 }, (_, i) => B(i / 16)), .004, m.black, { n: 4, k: 1 }); for (let i = 0; i < 11; i++) { const p = B((i + .5) / 11); q.box(p[0], p[1] - .022, p[2], .017, .03, .017, m.warm(6, 9)); } }, { ry: BACK });
}
function galley(f) {
  // along the locker side, looks to -z
  f.at([-3.7, 0, .12], (q) => { q.box(0, .45, -.24, 2.2, .9, .62, m.shell, { b: .012, e: m.worn, no: '-z' }); q.box(0, .92, -.22, 2.24, .035, .68, m.steel, { b: .008, e: m.worn }); for (let i = 0; i < 4; i++) { q.box(-.82 + i * .55, .5, .078, .5, .68, .018, i === 2 ? S('#7a6a4c', .5) : m.shellDark, { b: .005, e: m.worn }); q.box(-.82 + i * .55, .78, .098, .2, .018, .022, m.worn); } q.box(0, 1.35, -.53, 2.2, .8, .03, m.white, { no: '-z' }); q.box(0, 1.76, -.38, 2.2, .03, .32, m.shellDark, { b: .005 }); q.box(0, 1.735, -.3, 1.7, .012, .05, m.day(9, 22), {});
    q.box(-.62, 1.12, -.33, .42, .36, .34, m.dark, { b: .02 }); print(q, 'scr5', -.7, 1.18, -.158, .16, .1, { glow: .9 }); q.box(-.52, 1.06, -.155, .12, .2, .012, m.steel, { b: .004 }); q.at([.05, .94, -.3], (p) => { p.turn([[0, .085], [.02, .09], [.15, .075], [.19, .03], [.2, 0]], m.steel, { n: 18 }); p.tube([[.06, .14, 0], [.13, .17, 0], [.15, .2, 0]], .012, m.steel, { n: 7 }); p.tube([[-.05, .17, 0], [-.07, .27, 0], [.05, .27, 0], [.05, .17, 0]], .008, m.black, { n: 6 }); }); for (let i = 0; i < 6; i++) { const X = .32 + i * .105; q.rod([X, 1.68, -.42], [X, 1.68, -.36], .005, m.steel, { n: 5 }); cup(q, X, 1.56, -.38, ['#b0893c', '#8f8b7c', '#31505e', '#6b6b5a', '#c0b9a4', '#3a3a38'][i]); } for (let i = 0; i < 7; i++) q.at([-.95 + i * .13, 1.776, -.38], (p) => p.turn([[0, .045], [.13, .045], [.14, .05], [.16, .05], [.165, 0]], [S('#8c5a2c', .5), S('#5a6a3a', .5), S('#8a8574', .5)][i % 3], { n: 12, hard: true })); plant(q, .55, 1.78, -.36, { r: .2, n: 13, seed: 2 }); plant(q, .85, 1.78, -.36, { r: .15, n: 10, seed: 5, c: '#5a7a34', pot: '#4b5355' }); hang(q, .92, .84, .1, .22, .42, m.cloth('#7d7450'), { n: 3, fold: .018 }); print(q, 'tape5', -.27, .72, .0885, .16, .04); print(q, 'tape6', .28, .72, .0885, .16, .04); }, { ry: PI });
  // beyond the bunks: a net of food boxes and the water tank
  f.at([-2.55, 0, -2.6], (q) => { q.at([0, 1.05, 0], (p) => p.turn([[-.75, .05], [-.68, .2], [.68, .2], [.75, .05]], m.shell, { n: 22 })); for (const y of [.55, 1.5]) q.at([0, y, 0], (p) => p.turn([[0, .207], [.04, .207]], m.iron, { n: 22, hard: true })); print(q, 'plate1', 0, 1.15, .203, .2, .08); pipe(q, [[.0, 1.8, 0], [0, 2.1, 0], [.3, 2.2, 0], [.9, 2.22, -.1]], .022, m.copper, { n: 8 }); q.tube([[.1, .5, .18], [.2, .42, .24], [.32, .6, .2]], .012, m.hose, { n: 6 }); });
  f.at([-4.1, 0, -2.93], (q) => { for (let j = 0; j < 4; j++) { q.box(0, .3 + j * .5, .16, 1.5, .02, .32, m.shellDark); for (let i = 0; i < 4; i++) if ((i * 3 + j) % 5) q.box(-.54 + i * .36 + .02 * sin(i + j * 3), .31 + .17, .15, .32, .33 - .05 * ((i + j) % 3), .27, S(['#77705a', '#5b6660', '#8a7347', '#69503c'][(i + j * 2) % 4], .7), { b: .008 }); } for (let i = 0; i <= 7; i++) q.tube([[-.75 + i * .214, .1, .335], [-.75 + i * .214, 1, .35], [-.75 + i * .214, 2.1, .335]], .004, m.black, { n: 4, k: 1 }); for (let j = 0; j < 9; j++) q.tube([[-.75, .2 + j * .23, .337], [0, .2 + j * .23, .352], [.75, .2 + j * .23, .337]], .004, m.black, { n: 4, k: 1 }); });
}
// deck, ceiling and the walls behind all
function hull(f) {
  const e = L / 2; f.quad([-e, 0, Z1], [e, 0, Z1], [e, 0, Z0], [-e, 0, Z0], m.deck); f.quad([-e, H, Z0], [e, H, Z0], [e, H, Z1], [-e, H, Z1], m.shellDark); f.quad([-e, 0, Z0], [e, 0, Z0], [e, H, Z0], [-e, H, Z0], m.paint); f.quad([e, 0, Z1], [-e, 0, Z1], [-e, H, Z1], [e, H, Z1], m.paint); f.quad([e, 0, Z0], [e, 0, Z1], [e, H, Z1], [e, H, Z0], m.paint);
  // the runner in the passage: rubber tiles, worn in the middle, held by strips
  for (let i = 0; i < 13; i++) f.box(-4.7 + i * .78, .008, -1.2, .765, .016, 1.3, S(i % 5 === 3 ? '#4a453c' : '#2f3230', .8), { b: .004, no: '-y' }); for (const z of [-1.9, -.5]) f.box(0, .012, z, L, .024, .05, m.worn, { no: '-y' });
  // over the head: duct, cables, pipes, ribs
  f.box(.2, 2.24, -.62, 8.6, .2, .3, m.shell, { b: .03, no: '+y' }); for (let i = 0; i < 8; i++) { f.box(-3.7 + i * 1.12, 2.24, -.62, .04, .22, .32, m.iron); if (i % 2) f.at([-3.2 + i * 1.12, 2.135, -.62], (q) => { q.box(0, 0, 0, .34, .01, .18, m.dark); for (let j = 0; j < 5; j++) q.box(0, -.008, -.07 + j * .035, .32, .012, .008, m.steel, {}); }); }
  for (let i = 0; i < 7; i++) f.box(-4.4 + i * 1.5, H - .05, -1.2, .07, .1, 1.5, m.iron, { b: .01, no: '+y' });
  loom(f, [[-5.1, 2.2, -1.72], [-1.7, 2.2, -1.72], [1.5, 2.2, -1.72], [5.1, 2.2, -1.72]], [[.013, m.black], [.01, m.orange], [.015, m.hose], [.009, m.black]], { up: [0, 0, 1], w: .034, clamp: .75 }); pipe(f, [[-5.1, 2.21, -1.52], [5.1, 2.21, -1.52]], .026, m.copper, { flange: 1.5, n: 8 }); pipe(f, [[-5.1, 2.23, -1.42], [5.1, 2.23, -1.42]], .018, m.white, { flange: 2, n: 8 });
  // night light: three small lamps over the passage and a dim strip at the foot of the bunks
  for (const x of [2.1, -.62]) { f.box(x, 2.16, -1.12, .34, .05, .09, m.dark, { b: .012 }); f.box(x, 2.131, -1.12, .28, .01, .05, m.warm(5, 30)); } f.box(4.3, 2.3, -1.2, .5, .04, .1, m.cold(2.5, 9)); for (const x of BAY) f.box(x, .03, -1.945, 1.7, .012, .012, m.warm(4, 9));
  for (const [x, y] of [[2.62, 1.05], [-1.62, 1.05]]) f.at([x, y, -.45], (q) => grab(q, [-.0, -.3, 0], [0, .5, 0]), { ry: PI });
}
export const berths = {
  L, H, W: -Z0, F: Z1, door: { x: 1, z: -1.2 }, aisle: -1.15, tone: 'home', rest: -1.15,
  eye: [3.35, 1.62, -.98], look: [-3.2, 1.12, -1.42], lens: 50, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [.3, 1.5, 12], sky: [.01, .01, .012], gain: 17, open: -.44,
  lamps: [[-3.55, 1.9, -2.0], [1.2, 2.1, -1.12]],
  people: { spot: 9, glow: 1.2, fill: .35 },
  posts: [reach(-4.38, -2.1, 0, 'sit', [-3.88, .94, -1.94], [-3.9, .94, -2.26], [-3.53, .92, -2.02]), P(BAY[0], ZB, 0, 'lie', { y: BED[0] + .15 }), reach(-3.75, -.44, -BACK, 'bench', [-3.88, .99, .04], [-3.62, .99, .04], [-3.74, 1.0, .3]), P(-.62, ZB, 0, 'lie', { y: BED[0] + .15 }), P(-1.5, -.98, -BACK, 'slate'), reach(-2.78, -1.95, PI, 'sit', [-3.24, .94, -2.1], [-3.24, .94, -1.8], [-3.53, .92, -2.02]), P(BAY[0], ZB, 0, 'lie', { y: BED[1] + .15 }), P(-.62, ZB, 0, 'lie', { y: BED[1] + .15 })],
  ride: [[-.15, -.84], [-.15, -1.55], [-1.3, -.84], [-1.3, -1.55], [.95, -1.2]].map((p) => ({ p, yaw: 0, do: 'sit', seat: 1 })), // couches under drive, away from the eye
  build: [hull, sleep(0), sleep(1), bunks, lockers, entry, mess, galley],
};
