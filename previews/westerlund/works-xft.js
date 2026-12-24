// Xenoforms. Two large things that people found. The names of the parts are the words of the crews that measured them. Nobody knows what they do, and this file does not say it.
import { ST, SK, DK, lit, rule, hoop } from './arms-xft.js';
import './arms.js';
import { light, upright } from './works-exu.js';
const U = Math.PI * 2, GA = U * (1 - 1 / 1.6180339887), SIX = Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * U), Math.sin(i / 6 * U)]);
const ODD = { rail: 'Unknown emitter', laser: 'Unknown emitter', guard: 'Small unknown emitter', shield: 'Field source (?)' }, arm = (k, job, x, y, z, s, o = {}) => k.arm(job, ODD[job], x, y, z, s, { amp: .3, ...o }, 1);
// a stem along x with six cut sides, thin at both ends or cut flat at one of them. e0, e1: half width at the ends
const stem = (k, x0, x1, r, e0, e1, col = 'hull', mat = ST) => { const l = Math.min(60, (x1 - x0) * .3); k.loft([[x0, e0, e0], [x0 + l, r, r], [x1 - l, r, r], [x1, e1, e1]], SIX, col, mat, { smooth: false }); };
// the skin of a stem: rows of long scales on all six sides, each tip over the root of the next one. R = half width at x, s = the way the tips point
const HIDE = ['#2c2740', '#1c1926', '#352e48', '#453d5e'], scales = (k, x0, x1, R, n, s = 1) => { const l = (x1 - x0) / n * s; for (let j = 0; j < 6; j++) k.at(0, 0, 0, (q) => { for (let i = 0; i < n; i++) { const a = (s > 0 ? x0 : x1) + l * (i + (j % 2) * .5), b = a + l * 1.5; if (b > x1 || b < x0) continue; const r = R(a) * .87, w = r * .56, V = (...p) => new q.V(...p), A = V(a, r, -w), B = V(a, r, w), C = V(b, R(b) * .87 + r * .15, 0), D = V(a + l * .12, r * 1.09, 0), c = q.c(HIDE[(rule(i * 3 + j) + i % 2) % 4]), t = (e, f, g) => s > 0 ? q.tri(e, f, g, c, SK) : q.tri(g, f, e, c, SK); t(A, D, C); t(D, B, C); t(A, C, B); } }, j / 6 * U); };
// a cut end at X; the stem goes on along s. It is hollow and goes down in steps, and far down there is a little light
const well = (k, X, s, r) => { const H = (a, b, R, q, e) => { const u = X + s * a * r, v = X + s * b * r; hoop(k, Math.min(u, v), Math.max(u, v), 6, R * r, q * r, 0, e ? 'hull2' : 'hull', ST, { in: 'dark', inMat: DK }); }; H(0, 3.2, .866, .72); H(.8, 3.2, .72, .56, 1); H(1.7, 3.2, .56, .4); const f = X + s * 2.9 * r; k.loft([[f - .2 * r, r * .6, r * .6], [f + .2 * r, r * .6, r * .6]], SIX, 'cold', lit(.42), { smooth: false }); };

export const inSlip = { yard1: { set: 'B', key: 'ship1', done: .6 } };

export const yards = {
  yard1: ['Needle Yard', 'Eighty-four needles round an empty space. New ships come out of it', (k) => {
    // every needle points at the same emptiness and touches nothing. The length follows one rule, the direction follows another
    const N = 84, A = [118, 84, 88], keep = []; k.info.slip = { p: [0, 0, 0], way: [1, 0, 0], up: [0, 1, 0], l: 192, h: 142, w: 147 }; k.mod('frame', 'The empty place', 0, 0, 0, 40);
    for (let i = 0; i < 112 && keep.length < N; i++) { const x = -1 + (i + .5) / 112 * 2, a = i * GA, q = Math.sqrt(1 - x * x), d = [x, Math.cos(a) * q, Math.sin(a) * q]; if (x > .55 || (Math.hypot(d[1] * 1, d[2] - .1) < .28)) continue; keep.push([d, i]); }
    k.info.free = keep.length; keep.forEach(([d, i]) => { const n = rule(i), L = 64 + n * n * 15 + n * 22, r = 2 + n * .9, t = 1 / Math.sqrt((d[0] / A[0]) ** 2 + (d[1] / A[1]) ** 2 + (d[2] / A[2]) ** 2), s = Math.max(t * 1.12, 1 / Math.max(Math.abs(d[0]) / 112, Math.abs(d[1]) / 80, Math.abs(d[2]) / 82)); k.at(0, 0, 0, (q) => q.at(0, 0, 0, (p) => { p.part('sweep', { at: [s + L / 2, 0, 0], axis: [1, 0, 0], amp: n > 1 ? .5 : 0, ph: i, slow: 1 }, (v) => { stem(v, s, s + L, r, r * .34, .3, n > 2 ? 'hull2' : 'hull'); const E = Math.min(60, L * .3); scales(v, s + 2, s + L * .94, (x) => { const u = x - s; return u < E ? r * (.34 + .66 * u / E) : u > L - E ? .3 + (r - .3) * (L - u) / E : r; }, Math.min(14, Math.round(L / r / 2))); v.loft([[s + L * .3 - 1, r * 1.03, r * 1.03], [s + L * .3 + 1, r * 1.03, r * 1.03]], SIX, 'dark', DK, { smooth: false }); v.loft([[s - .3, r * .2, r * .2], [s + .4, r * .28, r * .28]], SIX, 'cold', lit(n > 1 ? .8 : .3), { smooth: false }); }); }, 0, Math.acos(d[0]), 0), i * GA + U / 4); });
    k.info.free = keep.length; k.mod('reactor', 'Heat source (?)', -190, 0, 0, 30); k.marks.reactor = [-190, 0, 0]; k.marks.bridge = [-120, 90, 0]; light(k, [[70, 50, 70], 900, '#d8ccff'], [[-40, 66, 56], 800, '#d8ccff'], [[30, -60, 40], 600, '#b7a0ff']);
  }],
};

export const defences = {
  def1: ['Quad Laser Fort', 'Thirteen needles. Each has a gap, and all the gaps lie in one flat plane', (k) => upright(k, (k) => {
    // each needle has a gap, and all the gaps lie in one tilted disk of nothing. The two halves of a needle do not touch. Sometimes the gap is wider
    const N = 13, tilt = .3; k.info.free = N * 2; for (let i = 0; i < N; i++) { const a = i * GA, R = i ? 34 * Math.sqrt(i + .4) : 0, n = rule(i), y = Math.cos(a) * R, z = Math.sin(a) * R, c = 60 + z * tilt, g = 15, r = i ? 5 + n * 1.5 : 10, up = 150 + n * 90 + (i ? 0 : 130), dn = 420 + ((i * 5) % N) * 34 + (i ? 0 : 160);
      for (const [s, L] of [[1, up], [-1, dn]]) k.at(0, y, z, (q) => { const X = c + s * g; const W = X + s * r * 3; if (s > 0) stem(q, W, X + L, r, r, .3, 'hull2'); else stem(q, X - L, W, r, .3, r, 'hull2'); well(q, X, s, r); const F = X + s * L, E = Math.min(60, (L - r * 3) * .3); scales(q, Math.min(X + s * 3, F - s * 12), Math.max(X + s * 3, F - s * 12), (x) => { const u = Math.abs(F - x); return u < E ? .3 + (r - .3) * u / E : r; }, Math.min(26, Math.round(L / r / 2.2)), s);
        if (s < 0) { const job = ['laser', 'guard', 'guard', 'shield', 'guard', 'laser', 'guard', 'rail', 'guard', 'laser', 'shield', 'guard', 'laser'][i], u = X - 60 - (i * 29) % 80; arm(q, job, u, r * .8, 0, job === 'guard' ? 5 : 8); } }); }
    k.mod('gun', 'The empty line', 60, 0, 0, 40, 0); k.mod('reactor', 'Heat source (?)', -300, 0, 0, 30); k.marks.reactor = [0, -300, 0]; k.marks.bridge = [0, 60, 0];
  })],
};
