// The Congress, the colonies: cities of minds. Nobody of flesh lives in them, and no person goes inside; machine bodies come and go through slits. So there is no wheel, no street, no garden and no window.
// The forms are severe and the same on all sides: the capital is a closed ball with narrow, hard cuts, and the other colonies are stars with six points. Nothing hangs at the sides. One unit is 10 m.
// Each colony has separate sections (k.sec), so that the page can show it half built, damaged or dead.
import * as THREE from 'three';
import { traffic, sparks } from './colony.js';
import { M } from './kit.js';
import { dia, shard } from './hull-cng.js';
import { facet, plane, folds, slitOn, FRONT, BACK, WALL } from './station-cng.js';
const { sin, cos, PI, abs, max, min } = Math, LINE = '#ffe9c4', EMBER = '#ff8a3a', EDGE = [.34, .6, 0, 13], V = (x, y, z) => new THREE.Vector3(x, y, z), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), RAD = PI / 180;
// groups of ships in open space, the same on both sides
const groups = (k, L, s) => { for (const [x, y, z] of L) for (const e of [1, -1]) for (const [a, b] of [[0, 1], [-1, 0], [1, 0]]) k.at(x * e + a * s * .7, y + b * s * .5, z * e, (q) => shard(q, dia(-s * .5, 0, s * .5, s * .12, s * .13, s * .13), 0)); };
const marks = (k, low, a, b) => { k.mod('bridge', 'First mind store', 0, a, 0, 60); k.marks.bridge = [0, a, 0]; k.mod('reactor', 'Reactor', 0, b, 0, 50); k.marks.reactor = [0, b, 0]; k.marks.anchor = [0, low, 0]; };

// ---------- the capital: a ball, 80 km. Four tall blades are cut into it, with straight, hard edges, and four needles between them. All other metal is closed
const R = 4000;
// a cut: half its width at the height f (radians). [height of its points, half width in the middle], in degrees
const BLADE = [80, 7], NEEDLE = [52, 1.5], BALL = [.62, .5, 0, 11], width = ([tip, w]) => (f) => RAD * w * max(0, 1 - abs(f) / RAD / tip);
const ball = (k) => {
  const on = (r, f, l) => V(r * cos(f) * cos(l), r * sin(f), r * cos(f) * sin(l)), marksAt = [-90, -80, -52, 0, 52, 80, 90], F = []; marksAt.slice(1).forEach((b, i) => { const a = marksAt[i], n = Math.ceil((b - a) / 3.4); for (let q = 0; q < n; q++) F.push((a + (b - a) * q / n) * RAD); }); F.push(PI / 2);
  const put = (P, col, m, n) => { const c = P.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(.25), N = n ? P.map(() => n) : P.map((p) => p.clone().normalize()), g = P[2].clone().sub(P[0]).cross(P[3].clone().sub(P[1])); g.dot(n || c) > 0 ? k.quad(...P, k.c(col), m, N) : k.quad(...[...P].reverse(), k.c(col), m, [...N].reverse()); };
  const cutOut = (c, w, deep, t, r) => { const [f, g] = [F[t], F[t + 1]]; if (w(f) + w(g) < 1e-6) return; const low = R - deep; // hard walls down to a dark floor, and one line of light along the foot of each wall
    for (const e of [1, -1]) { const A = on(R, f, c + e * w(f)), B = on(R, g, c + e * w(g)), C = on(low, g, c + e * w(g)), D = on(low, f, c + e * w(f)), n = B.clone().sub(A).cross(D.clone().sub(A)).normalize(), mid = on(R - deep / 2, (f + g) / 2, c); if (n.dot(mid.sub(A)) < 0) n.negate(); put([A, B, C, D], 'hull3', WALL, n); k.strut(A.toArray(), B.toArray(), r, 'edge', EDGE, 4); k.strut(on(low + 5, f, c + e * w(f) * .97).toArray(), on(low + 5, g, c + e * w(g) * .97).toArray(), r * 1.4, LINE, M.glow, 4); for (let j = 0; j < 3; j++) put([on(low, f, c + e * w(f) * j / 3), on(low, f, c + e * w(f) * (j + 1) / 3), on(low, g, c + e * w(g) * (j + 1) / 3), on(low, g, c + e * w(g) * j / 3)], 'hull3', WALL); } };
  const wide = width(BLADE), thin = width(NEEDLE), H = PI / 4;
  for (let q = 0; q < 4; q++) { const c = q * PI / 2; k.sec(`Side ${q + 1}`, [R * .7 * cos(c), 0, R * .7 * sin(c)], [cos(c), 0, sin(c)], () => { for (let t = 0; t + 1 < F.length; t++) { const [f, g] = [F[t], F[t + 1]]; for (const e of [1, -1]) { const L = (h, j) => c + e * (wide(h) + (H - thin(h) - wide(h)) * j / 12); for (let j = 0; j < 12; j++) put([on(R, f, L(f, j)), on(R, f, L(f, j + 1)), on(R, g, L(g, j + 1)), on(R, g, L(g, j))], 'hull', BALL); } cutOut(c, wide, 1100, t, 3); cutOut(c + H, thin, 500, t, 2.2); }
    // ships wait in the cut, one over the other
    for (const y of [-1500, -900, 900, 1500]) { const r = Math.sqrt(R * R - y * y) - 260; k.at(r * cos(c), y, r * sin(c), (p) => shard(p, dia(-95, 0, 95, 26, 34, 34), 0), 0, -c); } }); }
  k.info.ball = R; k.info.lamps = []; for (let q = 0; q < 4; q++) k.info.lamps.push([3350 * cos(q * PI / 2), 0, 3350 * sin(q * PI / 2), '#ffdcae', 700]); marks(k, -R, 900, -900);
  for (let q = 0; q < 4; q++) { const a = [cos(q * PI / 2), sin(q * PI / 2)]; traffic(k, [[a[0] * 5200, 300, a[1] * 5200], [a[0] * 3300, 0, a[1] * 3300], [160, 900, 160]], 60, { s: 3, time: 150 }); } groups(k, [[3000, 1000, 3000], [3000, -1300, -3000]], 130); };

// ---------- a star in space with six points. From each side it is the same star with four points. X: half its width, Y: half its height, I: the inner corners
const X = 620, Y = 900, I = .24;
const star = () => { const S = []; for (const a of [1, -1]) for (const b of [1, -1]) for (const c of [1, -1]) { const x = [a * X, 0, 0], y = [0, b * Y, 0], z = [0, 0, c * X], xy = [a * X * I, b * Y * I, 0], yz = [0, b * Y * I, c * X * I], xz = [a * X * I, 0, c * X * I], o = [a, b, c].map((v, i) => v * [X, Y, X][i] * I * .72); for (const [t, arm] of [[[xy, y, o], b > 0 ? 'Upper point' : 'Lower point'], [[y, yz, o], b > 0 ? 'Upper point' : 'Lower point'], [[x, xy, o], a > 0 ? 'Front point' : 'Back point'], [[xz, x, o], a > 0 ? 'Front point' : 'Back point'], [[yz, z, o], c > 0 ? 'Right point' : 'Left point'], [[z, xz, o], c > 0 ? 'Right point' : 'Left point']]) S.push({ ...facet(t, [0, 0, 0]), arm }); } return S; };
const DIR = { 'Upper point': [0, 1, 0], 'Lower point': [0, -1, 0], 'Front point': [1, 0, 0], 'Back point': [-1, 0, 0], 'Right point': [0, 0, 1], 'Left point': [0, 0, -1] };
// slits on a face: they all run to the point of the arm
const slits = (f) => { const d = DIR[f.arm], tip = f.p.reduce((a, b) => (a.reduce((s, v, i) => s + v * d[i], 0) > b.reduce((s, v, i) => s + v * d[i], 0) ? a : b)), m = f.p.filter((p) => p !== tip), up = d[1] !== 0; return [.3, .5, .7].map((t, i) => { const c = mix(m[0], m[1], t); return slitOn(f, mix(c, tip, .1), mix(c, tip, i === 1 ? .7 : .42), up ? 2 : 1.6, 14); }); };
const skin = (k, S, r = 1.3) => { folds(k, S, r); for (const arm of Object.keys(DIR)) { const L = S.filter((f) => f.arm === arm), d = DIR[arm]; if (L.length) k.sec(arm, d.map((v, i) => v * [X, Y, X][i] * .5), d, () => { for (const f of L) plane(k, THREE, f, f.n[0] >= 0 ? FRONT : BACK, f.p.length === 3 ? slits(f) : []); }); } };
const lower = (k) => { skin(k, star()); marks(k, -Y, 120, -160); k.info.lamps = [[420, -420, 420, '#e4e9f0', 260]]; groups(k, [[330, 420, 330], [330, -470, -330]], 36); traffic(k, [[900, 60, 260], [380, 40, 20], [120, 90, 240]], 70, { s: 1.6, time: 90 }); traffic(k, [[-900, -60, -260], [-380, -40, -20], [120, 90, 240]], 70, { s: 1.6, time: 90 }); };

// ---------- the same star while it grows. The upper half is ready. Its flat lower side is the edge of the melt, and the lower point comes down out of it
const first = (k) => { const C = -34, cut = (f) => { const o = []; f.p.forEach((a, i) => { const b = f.p[(i + 1) % 3], u = a[1] - C, v = b[1] - C; if (u >= 0) o.push(a); if (u * v < 0) o.push(mix(a, b, u / (u - v))); }); return { ...f, p: o }; }, S = star().map(cut).filter((f) => f.p.length > 2), rim = [];
  skin(k, S); for (const f of S) f.p.forEach((a, i) => { const b = f.p[(i + 1) % f.p.length]; if (abs(a[1] - C) < .01 && abs(b[1] - C) < .01) rim.push([a, b]); });
  k.sec('Edge of the melt', [0, C, 0], [0, -1, 0], () => { const P = new Map(); for (const [a, b] of rim) { k.strut(a, b, 3.4, EMBER, M.glow, 4); for (const p of [a, b]) P.set(p.map(Math.round).join(), p); } const L = [...P.values()].sort((a, b) => Math.atan2(a[2], a[0]) - Math.atan2(b[2], b[0])); plane(k, THREE, { p: L, n: [0, -1, 0] }, WALL, [], 'hull3'); for (const p of L) k.strut([p[0] * .2, C - 1, p[2] * .2], mix(p, [0, C, 0], .06).map((v, i) => (i === 1 ? C - 1 : v)), 1.4, EMBER, M.glow, 4); });
  // the lower point: ready at its end, still soft where it leaves the melt
  k.sec('New point', [0, -300, 0], [0, -1, 0], () => { const r = X * I, T = 8, at = (t) => Array.from({ length: T }, (_, i) => { const q = (i % 2 ? .72 * Math.SQRT2 : 1) * r * .8 * (1 - t); return [q * cos(i * PI / 4), C - t * 560, q * sin(i * PI / 4)]; }), a = at(0), N = []; for (let i = 0; i < T; i++) N.push(facet([a[i], a[(i + 1) % T], [0, C - 560, 0]], [0, C - 100, 0])); folds(k, N, 1.2); for (const f of N) plane(k, THREE, f, f.n[0] >= 0 ? FRONT : BACK); for (const t of [0, .03, .075]) { const b = at(t); b.forEach((p, i) => k.strut(p, b[(i + 1) % T], 3.2 - t * 20, EMBER, M.glow, 4)); } });
  sparks(k, rim.flatMap(([a, b]) => [mix(a, b, .3), mix(a, b, .8)]).map((p) => [p[0], p[1] - 3, p[2]]), 8); marks(k, C - 560, 160, 40); k.info.lamps = [[0, C - 150, 300, EMBER, 240], [0, C - 150, -300, EMBER, 240]]; groups(k, [[330, 420, 330], [300, -300, -300]], 36); traffic(k, [[700, -420, 200], [300, -90, 60], [160, 80, 200]], 70, { s: 1.6, time: 70 }); traffic(k, [[-700, -420, -200], [-300, -90, -60], [160, 80, 200]], 70, { s: 1.6, time: 70 }); };

export const colonies = {
  colony1: ['Committee of the Whole', 'Capital: one closed ball with four tall cuts. Nine million minds sit in it, and each of them has a voice', ball],
  colony2: ['Lower House', 'A star with six points. A million minds live in it, and ships go in and out through its slits', lower],
  colony3: ['First Reading', 'A star that still grows. 300,000 minds pull its lower half down out of the melt', first],
};
