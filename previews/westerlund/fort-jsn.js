// Jovian Systems Navy: three forms for the fort Light Sleeper, to choose from. Each one is Jupiter, said with black squares only: its belts, its great storm, the ways of its four moons. In peace it is shut and tells you nothing. In a fight the stones move, the weapons are there, and only then you see red.
// Inside upright(), +x is up, +z is the side of the enemy. Only the form and the opening are worked out here: sections, crew marks and the exact places of the guns come with the full version of the form that is chosen.
import { M } from './kit.js';
import { pal, look } from './fleet-jsn.js';
import { bar, upright } from './works-exu.js';
export { pal, look };
const U = Math.PI * 2, B = [.4, .45, 0, 1], EDGE = [.3, .6, 0, 0], GLOSS = [.2, .6, 0, 0], LINE = [.24, .85, 0, 0], RED = '#e01505', STEEL = '#59626d';
const G = (fn) => (k) => { const h = k.pal; k.pal = { ...h, hull: h.gun, hull2: '#33373d' }; fn(k); k.pal = h; }; // what lies behind a plate is grey, so that it can be read
// a block of black armour. Its long edges carry a thin strip of polished metal: the outline that you see against black space
const stone = (k, x0, x1, y0, y1, z0, z1, e = 1.6) => { const x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2, l = x1 - x0, h = y1 - y0, w = z1 - z0; k.box(x, y, z, l, h, w, 'hull', B, { bevel: e }); for (const a of [-1, 1]) for (const b of [-1, 1]) bar(k, x, y + a * (h / 2 - e * .5), z + b * (w / 2 - e * .5), l - e * 2, e * .9, e * .9, '#6a7480', EDGE); };
// the inlay. It lies flush in a face that looks along +y: a square ring of metal, polished black or dull black. a, b: middle; l along x, w along z; t: width of the line
const ring = (k, a, y, b, l, w, t, col = STEEL, mat = LINE) => { for (const e of [-1, 1]) { bar(k, a + e * (l - t) / 2, y, b, t, .5, w, col, mat); bar(k, a, y, b + e * (w - t) / 2, l - t * 2, .5, t, col, mat); } };
// fn draws on a face that looks along +y. f: which side, 0 = +y, 1 = +z, 2 = -y, 3 = -z
const on = (k, f, fn) => k.at(0, 0, 0, fn, f * U / 4);


const red = (k, x, y, z, l, h, w) => bar(k, x, y, z, l, h, w, RED, M.glow);
// a fixed railgun that looks along +y of the face it stands behind. r: half its width, l: its length, y: where it starts
const gun = (k, x, y, z, l, r, o = {}) => k.spine(x, y, z, l, r, { rz: U / 4, ...o });

// A. The belts. Nine square stones, one on the other, as thick and as thin as the bands of the planet, and flat at the poles like it. The bright zones stand out, the dark belts lie back. In a fight the stones part and two zones turn by an eighth against the others, as the winds do. The two great belts put out their guns
const belts = (k) => upright(k, (k) => {
  const T = [120, 40, 124, 100, 170, 100, 124, 40, 120], GAP = 30, W = 500, half = T.reduce((a, b) => a + b, 0) / 2, R = [365, 400, 445, 460, W, 460, 445, 400, 365]; let x = half;
  T.forEach((t, i) => { const a = x - t, b = x, m = (a + b) / 2, up = (4 - i) * GAP, r = R[i]; x = a;
    k.open({ slide: [up, 0, 0], axis: [1, 0, 0], at: [0, 0, 0], ang: i === 2 ? U / 8 : i === 6 ? -U / 8 : 0, from: 0, to: .6 }, (g) => { if (i % 2) g.box(m, 0, 0, t, r * 2 - 40, r * 2 - 40, '#0f1115', [.3, .55, 0, 1], { bevel: 1 }); else { stone(g, a + .4, b - .4, -r, r, -r, r, 2.6); for (let f = 0; f < 4; f++) on(g, f, (q) => { for (const e of i === 4 ? [-.2, .2] : [i < 4 ? -.22 : .22]) bar(q, m + e * t, r + .2, 0, 2, .5, r * 2 - 6, STEEL, LINE); }); } });
    if (i !== 3 && i !== 5) return; G((q) => { for (let f = 0; f < 4; f++) on(q, f, (p) => p.open({ slide: [up, 130, 0], from: .55, to: 1 }, (g) => { const y = r - 170, storm = i === 5 && f === 1; for (const z of storm ? [-330, 260] : [-290, 0, 290]) { bar(g, m, y, z, 84, 120, 120, 'hull2', B); gun(g, m, y + 22, z, 122, 33); } if (storm) { bar(g, m, y, -60, 90, 120, 190, 'hull2', B); for (const e of [-1, 1]) { red(g, m + e * 38, y + 61, -60, 3, 2, 170); red(g, m, y + 61, -60 + e * 84, 76, 2, 3); } gun(g, m, y - 14, -60, 150, 38, { beam: 1 }); } })); })(k); });
  G((q) => bar(q, 0, 0, 0, half * 2 - 60, 330, 330, '#23272d', B))(k); k.open({ slide: [GAP * 3, 0, 0], from: 0, to: .6 }, (g) => bar(g, 150, 0, 0, half * 2 - 400, 300, 300, '#23272d', B)); k.open({ slide: [-GAP * 3, 0, 0], from: 0, to: .6 }, (g) => bar(g, -150, 0, 0, half * 2 - 400, 300, 300, '#23272d', B));
});

// B. The storm. One upright square plate with the bands drawn across it. Low on one side lies a square in a square in a square, flush with the face. In a fight these frames come forward one after the other and each turns a little more than the last: a storm made of squares, and the beam in its eye
const storm = (k) => upright(k, (k) => {
  const H = 560, D = 80, X = -170, Y = -150, R = 215, N = 7, t = 26, deep = 44, STEP = 46, IN = R - N * t;
  // the plate stands round a square hole
  stone(k, X + R, H, -H, H, -D, D, 2.4); stone(k, -H, X - R, -H, H, -D, D, 2.4); stone(k, X - R, X + R, Y + R, H, -D, D, 2.4); stone(k, X - R, X + R, -H, Y - R, -D, D, 2.4); k.box(X, Y, -D + 20, R * 2, R * 2, 40, 'hull', B, { bevel: 1 });
  for (const f of [1, 3]) on(k, f, (q) => { for (const [x, w] of [[470, 1.8], [395, 1.8], [330, 3], [150, 3], [96, 1.8], [-440, 3], [-492, 1.8]]) bar(q, x, D + .2, 0, w, .5, H * 2 - 6, STEEL, LINE); bar(q, 433, D + .1, 0, 72, .4, H * 2 - 6, '#0d0f13', GLOSS); bar(q, 123, D + .1, 0, 51, .4, H * 2 - 6, '#0d0f13', GLOSS); bar(q, -466, D + .1, 0, 50, .4, H * 2 - 6, '#0d0f13', GLOSS); });
  for (const f of [0, 2]) on(k, f, (q) => { for (const x of [330, 150, -440]) bar(q, x, H + .2, 0, 3, .5, D * 2 - 6, STEEL, LINE); });
  // the frames. The first one stays, and each next one goes one step further out
  for (let i = 0; i < N; i++) { const r = R - i * t - .5, z1 = D, z0 = D - deep; k.open({ slide: [0, 0, i * STEP], axis: [0, 0, 1], at: [X, Y, 0], ang: i * .13, from: i * .04, to: .75 + i * .03 }, (g) => { for (const e of [-1, 1]) { stone(g, X + (e > 0 ? r - t + .5 : -r), X + (e > 0 ? r : t - r - .5), Y - r, Y + r, z0, z1, 1.4); stone(g, X - r + t, X + r - t, Y + (e > 0 ? r - t + .5 : -r), Y + (e > 0 ? r : t - r - .5), z0, z1, 1.4); } if (i) for (const e of [-1, 1]) { red(g, X + e * (r - t - .4), Y, z0 + 5, .8, (r - t) * 2, 5); red(g, X, Y + e * (r - t - .4), z0 + 5, (r - t) * 2, .8, 5); } }); }
  k.open({ slide: [0, 0, (N - 1) * STEP], axis: [0, 0, 1], at: [X, Y, 0], ang: (N - 1) * .13, from: .3, to: .95 }, (g) => { g.box(X, Y, D - 26, IN * 2 - 1, IN * 2 - 1, 50, '#0f1115', [.3, .55, 0, 1], { bevel: 1 }); });
  G((q) => q.open({ slide: [0, 0, (N - 1) * STEP + 66], from: .7, to: 1 }, (g) => g.at(X, Y, -30, (p) => p.spine(0, 0, 0, 104, 24, { beam: 1, ry: -U / 4 }))))(k);
  // one belt is a long door. It slides up over the zone above it, and missile cells lie in a row behind it
  on(k, 1, (q) => { q.open({ slide: [96, 0, 0], from: .1, to: .6 }, (g) => { g.box(240, D + 4, 0, 90, 8, H * 2 - 90, 'hull', B, { bevel: 1.2 }); }); G((p) => { bar(p, 240, D + .3, 0, 84, .8, H * 2 - 100, '#2b3036', B); for (let i = 0; i < 6; i++) p.cells(240, D - 6, (i - 2.5) * 170, 4, 9, 14); })(q); });
});

// C. The orbits. One square plate that stands on its corner. It is made of four frames, one in the other, round a black square: the ways of the four great moons round the planet. Each frame holds one polished square, its moon. In a fight the frames swing out round one upright axis, one to the left and the next one to the right, and guns look out of their corners in eight directions
const orbits = (k) => upright(k, (k) => {
  const N = 4, t = 74, D = 46, R = 500, core = R - N * t, turn = (fn) => (g) => g.at(0, 0, 0, fn, 0, 0, U / 8);
  for (let i = 0; i < N; i++) { const r = R - i * t - .5, n = r - t + 1, c = r * Math.SQRT2; k.open({ axis: [1, 0, 0], at: [0, 0, 0], ang: [.4, -.29, .19, -.1][i] * U / 2, from: (N - 1 - i) * .06, to: .7 }, (g) => { turn((q) => { for (const e of [-1, 1]) { const s = (a, b) => e > 0 ? [a, b] : [-b, -a]; stone(q, ...s(n, r), -r, r, -D, D, 2); stone(q, -n, n, ...s(n, r), -D, D, 2); }
      for (const f of [1, 3]) on(q, f, (p) => { const m = (r + n) / 2, [a, b] = [[m, .3], [-.42, m], [-m, -.1], [.2, -m]][i], w = t - 22; bar(p, Math.abs(a) < 1 ? a * r : a, D + .1, Math.abs(b) < 1 ? b * r : b, w, .5, w, '#0b0d11', [.1, .8, 0, 0]); ring(p, Math.abs(a) < 1 ? a * r : a, D + .3, Math.abs(b) < 1 ? b * r : b, w + 3, w + 3, 1.8); }); })(g);
    G((q) => { for (const e of [-1, 1]) q.open({ slide: [0, e * 96, 0], from: .65, to: 1 }, (h) => { h.at(0, e * (c - 178), 0, (p) => p.spine(0, 0, 0, 140, 27), 0, 0, e * U / 4); }); })(g); }); }
  // the planet: two square stones. They part to the front and to the back, and the beam comes out
  for (const e of [-1, 1]) k.open({ slide: [0, 0, e * 62], from: .2, to: .7 }, turn((q) => { stone(q, -core + .5, core - .5, -core + .5, core - .5, ...(e > 0 ? [.4, D] : [-D, -.4]), 2); on(q, e > 0 ? 1 : 3, (p) => { ring(p, 0, D + .3, 0, 88, 88, 2.4); ring(p, 0, D + .3, 0, 300, 300, 2); }); }));
  G(turn((q) => { q.box(0, 0, 0, 320, 320, 60, '#2b3036', B, { bevel: 2 }); for (const e of [-1, 1]) for (const z of [-1, 1]) { red(q, e * 163, 0, z * 34, 3, 326, 3); red(q, 0, e * 163, z * 34, 326, 3, 3); } }))(k);
  G((q) => q.open({ slide: [0, 0, 150], from: .65, to: 1 }, (g) => g.spine(0, 0, -40, 84, 40, { beam: 1, ry: -U / 4 })))(k);
});
export const forms = {
  formA: ['The belts', 'The stones part and turn against each other, and the two great belts put out their guns', belts],
  formB: ['The storm', 'Squares in squares come forward and turn. The beam stands in the eye', storm],
  formC: ['The orbits', 'Four square frames swing out round a black square. Guns look out of their corners', orbits],
};
