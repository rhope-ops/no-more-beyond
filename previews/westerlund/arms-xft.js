// Xenoform emitters. No barrel, no lens, no mount: an ordered set of small parts with an empty line through it. In a fight the line points at you.
// Same jobs and signatures as the other fleets in arms.js. fleet-xft.js names them for the labels, because nobody can read them.
import { M } from './kit.js';
import { ARMS, spare } from './arms.js';
const Q = Math.PI / 2;
export const ST = [.92, .3, 0, 4], SK = [.22, .72, 0, 4], DK = [.7, .3, 0, 0]; // dull grown stone (rough enough that the shader draws no veins), smooth skin, the dark inside
export const lit = (e) => [.7, 0, e, 0];                                        // faint light: brighter at a flat angle, never a lamp
// the one rule of language A: how often 2 divides the number. 0 1 0 2 0 1 0 3 ...
export const rule = (i) => { let n = 0; for (i = Math.abs(i) + 1; i % 2 === 0 && n < 5; i /= 2) n++; return n; };
// flat ring with n straight sides about the x axis. R and r = distance from the axis to the middle of a side
export const hoop = (k, x0, x1, n, R, r, rot = 0, col = 'hull2', mat = ST, o = {}) => {
  const c = k.c(col), f = 1 / Math.cos(Math.PI / n), P = (x, q, j) => { const a = rot + (j + .5) / n * Math.PI * 2; return new k.V(x, Math.cos(a) * q * f + (o.y || 0), Math.sin(a) * q * f + (o.z || 0)); };
  for (let j = 0; j < n; j++) { const [A, B, C, D] = [P(x0, R, j), P(x1, R, j), P(x1, R, j + 1), P(x0, R, j + 1)], [a, b, d, e] = [P(x0, r, j), P(x1, r, j), P(x1, r, j + 1), P(x0, r, j + 1)]; k.quad(A, D, C, B, c, mat); k.quad(a, b, d, e, o.in ? k.c(o.in) : c, o.inMat || mat); k.quad(B, C, d, b, c, mat); k.quad(A, a, e, D, c, mat); } };
// the small part: a blade on +y. It is thickest a third of the way up, gets thin to the top, and leans, as a grown crystal does. A flat base part (h under 1.2 r) stays a plain post. r = half width of a flat side, sl = how much lower the +x end is
export const post = (k, x, y, z, r, h, col = 'hull', o = {}) => {
  const blade = !o.n && h > r * 1.2, n = o.n || 4, f = 1 / Math.cos(Math.PI / n), c = k.c(col), w = r * (o.t ?? 1) * (blade ? 1.04 : 1), b = blade ? w * .62 : Math.min(r * .22, h * .3), low = blade ? h * .42 : h - b, m = o.mat || ST, bow = blade ? Math.min(h * .16, r * .8) : 0, P = (q, v, j) => { const a = (j + .5) / n * Math.PI * 2 + (o.rot || 0), u = Math.cos(a); return new k.V(x + u * q * f * (o.sx || 1) + bow * (v / h) ** 2, y + (v > 0 && o.sl ? v * (1 - o.sl * (.5 + .5 * Math.sign(u))) : v), z + Math.sin(a) * q * f * (o.sz || 1)); }, T = [];
  for (let j = 0; j < n; j++) { const s = P(r, 0, j), t = P(r, 0, j + 1), S = P(w, low, j), U = P(w, low, j + 1), A = P(w - b, h, j), B = P(w - b, h, j + 1); k.quad(s, S, U, t, c, m); k.quad(S, A, B, U, c, m); T.push(A); }
  for (let j = 1; j < n - 1; j++) k.tri(T[0], T[j + 1], T[j], c, m); };
// one plate of a column: four points with drawn-in sides, wider at the front, so that each plate laps over the next like a scale. No back face: the plate behind covers it
export const slab = (k, x0, x1, R, rot, col, mat = ST, back = true) => { const c = k.c(col), P = (x, j, g) => { const a = rot + (j + 1) / 8 * Q * 4, q = R * g * (j % 2 ? .93 : Math.SQRT2 * .98); return new k.V(x, Math.cos(a) * q, Math.sin(a) * q); }, m = new k.V(x1, 0, 0), b = new k.V(x0, 0, 0); for (let j = 0; j < 8; j++) { k.quad(P(x0, j, .86), P(x0, j + 1, .86), P(x1, j + 1, 1), P(x1, j, 1), c, mat); k.tri(m, P(x1, j, 1), P(x1, j + 1, 1), c, mat); if (back) k.tri(b, P(x0, j + 1, .86), P(x0, j, .86), c, mat); } };
const front = (k, x, fn) => k.at(x, 0, 0, fn, 0, 0, -Q);

ARMS.xft = spare({
  spine(k, l, r, beam) { // a corridor of frames, each turned a little more than the last. beam: eight sides, and light on every inner face
    const n = Math.max(5, Math.round(l / (r * (beam ? 1.5 : 1.1)))), s = l / n, m = beam ? 8 : 4; for (let i = 0; i < n; i++) { const q = r * (.82 + .1 * rule(i)); hoop(k, i * s, (i + .72) * s, m, q, r * .5, i * (beam ? .07 : .13), i % 4 === 3 ? 'nacre' : 'hull2', ST, { in: 'heart', inMat: lit(beam ? .32 : .16) }); hoop(k, (i + .7) * s, (i + 1.02) * s, 8, r * .66, r * .56, 0, 'dark', DK); } k.mouth(beam ? 'beam' : 'spine', (n + .02) * s, 0, 0, r * .5); },
  cut(k, s) { // comb: many thin plates with light between them. It takes rock apart, it does not break it
    k.box(-s * .5, s * .8, 0, s * .8, s * 1.3, s * 1.9, 'hull2', ST, { bevel: s * .06 }); post(k, -s * .5, 0, 0, s * .5, s * .3, 'dark'); for (let i = -4; i <= 4; i++) { const h = s * (1.5 - .14 * rule(i + 7)); k.box(s * .7, s * .8, i * s * .21, s * (2 - Math.abs(i) * .1), h, s * .07, i % 4 ? 'hull' : 'nacre', ST, { bevel: s * .012 }); if (i < 4) k.box(s * .45, s * .8, (i + .5) * s * .21, s * 1.2, s * .9, s * .04, 'heart', lit(.5), { bevel: s * .01 }); } k.mouth('cut', s * 1.7, s * .8, 0, s * .7); },
  rail(k, s) { // five empty frames in line. The bore is air
    post(k, 0, 0, 0, s * .62, s * .24, 'dark'); for (const z of [-1, 1]) k.box(s * 1.1, s * .3, z * s * .3, s * 3.9, s * .16, s * .14, 'hull2', ST); for (let i = 0; i < 5; i++) k.at((i * .86 - .7) * s, s * .86, 0, (q) => { const R = s * (.66 - i * .055); hoop(q, 0, s * .34, 4, R, R * .56, i * .2, i % 2 ? 'hull' : 'nacre', ST, { in: 'heart', inMat: lit(.2) }); }); k.mouth('rail', s * 3.08, s * .86, 0, s * .24); },
  laser(k, s) { // three standing leaves that lean to one point, with a dark cut between them
    post(k, 0, 0, 0, s * .66, s * .3, 'hull2', { n: 6 }); k.at(0, s * .95, 0, (q) => { hoop(q, -s * .75, -s * .3, 6, s * .62, s * .2, 0, 'hull2'); q.radial(3, (p) => p.at(-s * .4, s * .5, 0, (w) => w.box(s * .8, 0, 0, s * 1.9, s * .13, s * .62, 'nacre', SK, { bevel: s * .03, taper: [.24, .6] }), 0, 0, -.2)); hoop(q, -s * .62, -s * .5, 6, s * .3, s * .02, 0, 'heart', lit(.5)); }); k.mouth('laser', s * 1.36, s * .95, 0, s * .14); },
  guard(k, s) { // a bundle of posts that end at different lengths. Which one works is not clear
    post(k, 0, 0, 0, s * .46, s * .26, 'dark', { n: 6 }); k.at(-s * .3, s * .56, 0, (q) => { hoop(q, -s * .2, s * .25, 6, s * .5, s * .02, 0, 'hull2'); front(q, s * .2, (p) => { post(p, 0, 0, 0, s * .15, s * .5, 'heart', { n: 6, mat: lit(.25) }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; post(p, Math.cos(a) * s * .31, 0, Math.sin(a) * s * .31, s * .14, s * (.62 + .24 * rule(i)), i % 3 ? 'hull' : 'nacre', { n: 6 }); } }); }); k.mouth('guard', s * .45, s * .56, 0, s * .15); },
  cells(k, s, nx, nz) { // a field of six-sided pits. Some are full
    k.box(0, s * .12, 0, (nx + .6) * s, s * .24, (nz + .6) * s, 'dark', DK); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) k.at((i - (nx - 1) / 2) * s, 0, (j - (nz - 1) / 2 + (i % 2 ? .22 : -.22)) * s, (q) => { q.at(0, 0, 0, (p) => hoop(p, 0, s * (.6 + .1 * rule(i + j * 3)), 6, s * .47, s * .33, 0, (i + j) % 3 ? 'hull' : 'hull2'), 0, 0, Q); if (rule(i * 5 + j) > 0) post(q, 0, s * .2, 0, s * .3, s * .3, 'heart', { n: 6, mat: lit(.14) }); q.mouth('cell', 0, s * (.6 + .1 * rule(i + j * 3)), 0, s * .33, { d: [0, 1, 0], in: s * .4 }); }); },
  shield(k, s) { // flat frames in a stack, each one turned
    post(k, 0, 0, 0, s * .5, s * .3, 'dark'); k.at(0, 0, 0, (q) => { for (let i = 0; i < 5; i++) hoop(q, s * (.2 + i * .17), s * (.34 + i * .17), 4, s * (.95 - i * .13), s * (.6 - i * .11), i * .26, i % 2 ? 'nacre' : 'hull2', ST, { in: 'heart', inMat: lit(.2) }); }, 0, 0, Q); },
  sensor(k, s) { post(k, 0, 0, 0, s * .4, s * .14, 'dark'); for (let i = -1; i < 2; i++) k.box(0, s * (.5 + .12 * i), i * s * .2, s * .5, s * (.9 + .24 * i), s * .06, 'hull2', ST); }, // three plates. Perhaps it listens
});
