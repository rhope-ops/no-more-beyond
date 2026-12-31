// The Demiurges: ships that somebody left. The body plans of the Xenoforms (fleet-xft.js), but calm, closed and whole: no gap, no part missing, no mark of a fight.
// No text says which came first. The same forms as in ships-demis.js (pictures), here as metal. No window and no engine: they would show a crew and a purpose.
import { ST, DK } from './arms-xft.js';
import { shell, polar } from './fleet-xft.js';
// smooth old skin with a little play of colour
const SM = [.34, .5, 0, 4], FLAT = [.36, .52, 0, 0]; // FLAT: for a ship so large that the grain would glitter
const U = Math.PI * 2, X = [1, 0, 0], O3 = [0, 0, 0], lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// exact places come from index math, small differences from a fixed sum, never from chance
const h1 = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + 1.7) * 43758.5453; return x - Math.floor(x); };
export const pal = { arms: 'xft', hull: '#2b2830', hull2: '#1d1b23', dark: '#100f14', skin: '#2a2731', skin2: '#4d4754', pale: '#857c8a', rib: '#5d5664', ink: '#08070b', heart: '#b7c4ff', cold: '#b7c4ff' };
export const look = { plate: 0, wear: 0, iri: '#33304e', drift: 0, plume: '#000000', panel: 14, rim: '#25253d' };
export const langs = { A: ['At Rest', 'Every plate lies on the next one. Nobody has seen it move.'] };

// a fine raised line on a plate f(u, v), from u0 to u1 at v(u). w: half its width in v, h: how high. The plates are large, so these lines give the eye their size
const line = (k, f, v, u0, u1, w, h, n = 8, col = 'rib') => { const c = k.c(col), e = 1e-3, P = [], nor = (u, x) => { const a = f(u + e, x).sub(f(u - e, x)), b = f(u, x + e).sub(f(u, x - e)), q = b.cross(a); return q.lengthSq() < 1e-14 ? new k.V(0, 1, 0) : q.normalize(); };
  for (let i = 0; i <= n; i++) { const t = i / n, u = lerp(u0, u1, t), x = v(u), end = Math.min(1, 4 * Math.min(t, 1 - t) + .02), N = nor(u, x); P.push([f(u, x - w * end), f(u, x).addScaledVector(N, h * end), f(u, x + w * end)]); }
  for (let i = 0; i < n; i++) { const [a, b, d] = P[i], [A, B, D] = P[i + 1]; k.quad(a, b, B, A, c, SM); k.quad(b, d, D, B, c, SM); } };
const edge = (k, f, th, u0 = .42, u1 = .985) => { for (const v of [.055, .945]) line(k, f, () => v, u0, u1, .020, th, 7, 'rib'); };

// ---------- the bud: rows of long leaves, each one on the next. L: half of its length
const BL = 560, RB = (x) => { const u = Math.min(1, Math.max(0, (x + 1.42) / 2.84)); return .43 * Math.pow(Math.sin(Math.PI * Math.pow(u, .8)), .86) * (1 - .18 * u) + .004; };
const ROW = .158, NL = 13, J0 = -9, J1 = 6;
const budRow = (k, j, lift = 0) => { const x0 = j * ROW, l = ROW * 3.7, w = U / NL; for (let i = 0; i < NL; i++) { const id = h1(i, j + 20), a = i * w + (((j % 2) + 2) % 2 * .5 + j * .09) * w, tone = id < .3 ? ['skin', 'hull2'] : id < .8 ? ['skin', 'skin2'] : ['hull', 'pale'];
  const a0 = Math.max(-1.335, x0 - l * .04), a1 = Math.min(1.435, x0 + l * .96), th = .0085, f = (up) => (u, v) => { const t = Math.min(1, Math.max(0, u)), x = lerp(a0, a1, t), q = 2 * v - 1, h = w * .90 * Math.pow(Math.max(.0005, Math.sin(Math.PI * Math.pow(t, .78))), .82), R = RB(x), y = q * h * R; return polar(k, x * BL, (R + .006 + (.040 + .018 * (id - .5)) * t * sm(0, .12, R) + lift + up - .066 * y * y / Math.max(R, .08)) * BL, a + q * h); }, top = f(th * .45);
  shell(k, f(0), 9, 4, th * BL, { a: tone[0], b: tone[1], ph: id * 6, oil: .4, mat: SM }); edge(k, top, th * .5 * BL);
  for (let m = 0; m < 5; m++) { const p = h1(i * 7 + m, j), q = .5 + (m - 2) * .155; if (p > .25) line(k, top, () => q, .42 + .18 * p, .80 - .05 * Math.abs(m - 2) + .10 * h1(m, i), .010, th * .4 * BL, 2); } } };
// lapped segments round a mouth: every one lies on the next
const collar = (k, x, r, n, l, th, o = {}) => { for (let i = 0; i < n; i++) { const id = h1(i, n), w = U / n; shell(k, (u, v) => { const q = (u - .5) * 2; return polar(k, x + q * l * (1 + .1 * (id - .5)), r + th * (1.0 * v - q * q * 1.1) + (o.lean || 0) * q, (i + v * 1.12) * w); }, 6, 4, th * .5, { a: id < .5 ? 'hull2' : 'skin', b: 'skin2', ph: id * 5, oil: .5 }); } };

// ---------- the iris: blades in the turn of a shell round an eye, ring behind ring
const IR = 1050, NB = 24, EY = .56, dome = (r) => .34 * Math.max(1 - r, 0) ** 2 - .1 * r * r;
const blade = (k, i, lay, s, x0) => { const w = U / NB, id = h1(i, lay + 7), tip = EY + .055 * h1(i, lay + 2), c = id < .35 ? ['skin', 'hull2'] : id < .82 ? ['skin', 'skin2'] : ['hull', 'pale'];
  const th = .020 * s, f = (up) => (u, v) => { const t = Math.min(1, Math.max(0, u)), r = lerp(tip - .05, 1.008, t), q = 2 * v - 1, h = w * .80 * Math.pow(Math.max(.0005, Math.sin(Math.PI * .5 * Math.min(1, t * 1.55))), 1.25), a = i * w + 1.35 * Math.log(r) + q * h; return polar(k, (x0 + (dome(r) + .070 * q * (.35 + .65 * r)) * s - up) * IR, r * s * IR, a); }, top = f(th * .45);
  shell(k, f(0), lay < 2 ? 14 : 8, lay < 2 ? 5 : 3, th * IR, { a: c[0], b: c[1], ph: id * 6, oil: .45, mat: FLAT }); if (lay < 2) { edge(k, top, -th * .5 * IR, .04, .97); for (let m = 0; m < 4; m++) line(k, top, () => .5 + (m - 1.5) * .18, .20 + .2 * h1(m, i), .97, .012, -th * .4 * IR, 7); } };
const ring = (k, lay, s, x0) => { for (let i = 0; i < NB; i++) blade(k, i, lay, s, x0); for (let l = 0; l < 3; l++) collar(k, (x0 + (-.135 + .055 * l) * s) * IR, (1.045 - .016 * l) * s * IR, 17 + 4 * l, .066 * s * IR, .024 * s * IR); k.ring((x0 - .10 * s) * IR, 1.02 * s * IR, .02 * s * IR, .05 * s * IR, 'dark', DK, { n: 72 }); };

// ---------- the knot: one closed band of plates that crosses itself three times, and a needle through it that it never touches
const KR = 560, NP = 104, C0 = (t) => { const a = 3 * t, r = .60 + .205 * Math.cos(a); return [.56 * Math.sin(a), r * Math.cos(2 * t), r * Math.sin(2 * t)]; };
// the place on the band at t: its middle, its way, and the two sides of a plate there. A plate turns a little more than the one before it: three half turns in all, so the band closes on itself
const frame = (k, t) => { const V3 = (a) => new k.V(...a), o = V3(C0(t)), T = V3(C0(t + 1e-3)).sub(V3(C0(t - 1e-3))).normalize(), R = new k.V(0, Math.cos(2 * t), Math.sin(2 * t)).multiplyScalar(.60), N0 = o.clone().sub(R); N0.addScaledVector(T, -N0.dot(T)).normalize(); const B0 = T.clone().cross(N0), w = 1.5 * t, c = Math.cos(w), n = Math.sin(w); return { o, T, B: B0.clone().multiplyScalar(c).addScaledVector(N0, n), N: N0.clone().multiplyScalar(c).addScaledVector(B0, -n) }; };
const knot = (k) => { for (let i = 0; i < NP; i++) { const id = h1(i, 3), c = id < .3 ? ['skin', 'hull2'] : id < .8 ? ['skin', 'skin2'] : ['hull', 'pale'], pit = U / NP, W = .166 + .010 * id;
    // one plate: a lens across the band, thick in front, its back under the next one. Two faces, each one a shell
    for (const side of [-1, 1]) shell(k, (u, v) => { const F = frame(k, (i + (u - .5) * 1.10) * pit), q = (2 * v - 1), z = side * (.0045 + (.028 + .017 * u) * (1 - q * q)); return F.o.addScaledVector(F.B, q * W).addScaledVector(F.N, z).multiplyScalar(KR); }, 2, 8, 4, { a: c[0], b: c[1], ph: id * 6, oil: .4, mat: SM, flip: side < 0 ? 1 : 0 }); }
  // the dark band under the plates closes every joint
  shell(k, (u, v) => { const F = frame(k, u * U), a = v * U; return F.o.addScaledVector(F.B, Math.cos(a) * .150).addScaledVector(F.N, Math.sin(a) * .020).multiplyScalar(KR); }, 156, 8, 1, { loop: 1, a: 'ink', b: 'dark', mat: DK }); };
// the needle: seven long scales in each row, each row in the gaps of the one before it. Under them it is dark and closed
const needle = (k) => { const R = (x) => .074 * Math.pow(Math.max(1 - (x / 1.52) ** 2, 0), .8) + .012 * Math.exp(-(((x + .1) / .35) ** 2)), n = 22, l = 3.02 / n; shell(k, (u, v) => { const x = lerp(-1.515, 1.515, u); return polar(k, x * KR, Math.max(.3, (R(x) - .003) * KR), v * U); }, 30, 14, 1, { loop: 1, a: 'ink', b: 'dark', mat: DK });
  for (let j = 0; j < n; j++) for (let i = 0; i < 7; i++) { const id = h1(i, j + 40), c = id < .3 ? ['skin', 'hull2'] : id < .8 ? ['skin', 'skin2'] : ['hull', 'pale'], a0 = -1.51 + j * l, a1 = Math.min(1.512, a0 + l * 2.1), m = (i + j * .5) * U / 7; shell(k, (u, v) => { const t = Math.min(1, Math.max(0, u)), x = lerp(a0, a1, t), h = U / 7 * .62 * Math.pow(Math.max(.001, Math.sin(Math.PI * Math.pow(t, .75))), .7); return polar(k, x * KR, (R(x) + .001 + .010 * t * Math.min(1, R(x) / .03)) * KR, m + (2 * v - 1) * h); }, 6, 3, 1.6, { a: c[0], b: c[1], ph: id * 6, oil: .4, mat: FLAT }); } };

// The names are guesses about the purpose, as on a form (the Administrator, 2026-12-24). Nobody knows the purpose
export const models = { A: {
  ship1: ['Presumed Carrier', 'Closed plates, more than one kilometre long. Nobody has seen it open', (k) => {
    k.wide = 1; k.mod('reactor', 'Heat source (?)', -.05 * BL, 0, 0, .12 * BL); k.marks.reactor = [-.05 * BL, 0, 0]; k.mod('folder', 'Bends space (?)', .45 * BL, 0, 0, .1 * BL); k.marks.folder = [.45 * BL, 0, 0];
    // the body under the leaves is dark and closed, so no light comes through a joint
    shell(k, (u, v) => { const x = lerp(-1.30, 1.40, u); return polar(k, x * BL, Math.max(.002, RB(x) - .012) * BL, v * U); }, 20, 26, 2, { loop: 1, a: 'ink', b: 'dark', mat: DK });
    for (let j = J0; j <= J1; j++) budRow(k, j);
    for (let l = 0; l < 2; l++) collar(k, (-1.335 + .03 * l) * BL, (.112 + .014 * l) * BL, 13 + 3 * l, .046 * BL, .011 * BL, { lean: .012 * BL }); for (let i = 0; i < 7; i++) k.ring((-1.31 + .055 * i) * BL, .094 * BL, .011 * BL, .011 * BL, 'hull2', ST, { n: 44 }); }],
  ship2: ['Presumed Gate Ship', 'A ring of plates, more than two kilometres wide. What you see through it is not what is behind it', (k) => {
    k.wide = 1; k.mod('reactor', 'Heat source (?)', .5 * IR, 0, 0, .12 * IR); k.marks.reactor = [.5 * IR, 0, 0]; k.mod('folder', 'Bends space (?)', 0, 0, 0, .3 * IR); k.marks.folder = [0, 0, 0];
    let s = 1, x = 0; for (let i = 0; i < 6; i++) { const S = s, Y = x; if (!i) ring(k, 0, S, Y); else k.turn(O3, X, (i % 2 ? -1 : 1) * .00004 * (1 + i * .3), (g) => g.at(0, 0, 0, (q) => ring(q, i, S, Y), i * 1.7)); x += s * .27; s *= .64; }
    k.ball(x * IR, 0, 0, s * IR, 'ink', [.3, .2, 0, 0], .4, 16); k.ring(x * IR - s * IR * .3, s * IR * 1.0, s * IR * .09, s * IR * .09, 'rib', SM, { n: 60 }); }],
  ship3: ['Presumed Power Ship', 'A closed band of plates round a needle. The two do not touch', (k) => {
    k.wide = 1; k.mod('reactor', 'Heat source (?)', 0, 0, 0, .1 * KR); k.marks.reactor = [0, 0, 0]; k.mod('folder', 'Bends space (?)', .5 * KR, 0, 0, .08 * KR); k.marks.folder = [.5 * KR, 0, 0];
    needle(k); k.turn(O3, X, .00005, (g) => knot(g)); }],
} };
