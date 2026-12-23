// The Congress, the colonies: cities of minds. Nobody of flesh lives in them, and no person goes inside; machine bodies come and go through slits and shafts. So there is no wheel, no street, no garden and no window.
// The form: a flat roof that hangs far over, and everything grows down from it, step under step. The capital is an inverted pyramid that is stretched to 56 km. The other colonies are round: an assembly hall, turned over, with its rows of seats as upright walls. One unit is 10 m.
// Each colony has separate sections (k.sec), so that the page can show it half built, damaged or dead.
import * as THREE from 'three';
import { traffic, sparks } from './colony.js';
import { M } from './kit.js';
import { dia, shard } from './hull-cng.js';
import { facet, plane, folds, slitOn, FRONT, BACK, WALL } from './station-cng.js';
const { sin, cos, PI, hypot, min, max } = Math, LINE = '#ffe9c4', EMBER = '#ff8a3a', V = (x, y, z) => new THREE.Vector3(x, y, z);
// a small group of ships, two to five as always
const group = (k, x, y, z, s) => { const n = 2 + Math.floor(k.r() * 4); for (let i = 0; i < n; i++) { const h = s * k.rand(.5, 1), a = i / n * 6.3; k.at(x + cos(a) * s * .8, y + k.rand(-.4, .4) * s, z + sin(a) * s * .5, (q) => shard(q, dia(-h * .5, h * .06, h * .5, h * .11, h * .13, h * .13), 0)); } };

// ---------- the capital. The plan is a long hexagon; d: how far a level lies inside the outline of the roof. All levels keep the same directions, so every side is one flat face
const X = 1150, N = [.616, .788], H = 2205, plan = (d) => { const x = X - d, h = H - d, z = (h - N[0] * x) / N[1], e = h / N[1]; return [[x, z], [0, e], [-x, z], [-x, -z], [0, -e], [x, -z]]; };
const LEVEL = [[900, 0], [810, 0], [690, 430], [560, 446], [430, 690], [250, 708], [-420, 880], [-1500, 1040]]; // [height, d]: roof, edge, three undersides with walls between them, then the long keel
const house = (k) => {
  const ring = (i) => plan(LEVEL[i][1]).map(([x, z]) => [x, LEVEL[i][0], z]), side = (i, j) => { const a = ring(i), b = ring(i + 1), n = (j + 1) % 6; return facet([a[j], a[n], b[n], b[j]], [0, (LEVEL[i][0] + LEVEL[i + 1][0]) / 2, 0], a[j][0] + a[n][0] > 0 ? 'front' : 'back'); }, along = (f, i, u, v) => { const [a, b, c, d] = [f.a, f.b, f.c, f.d], m = (p, q, t) => p.map((w, s) => w + (q[s] - w) * t); return m(m(a, b, u), m(d, c, u), v); };
  const band = (i, holes) => { const S = []; for (let j = 0; j < 6; j++) { const f = side(i, j), a = ring(i), b = ring(i + 1), n = (j + 1) % 6; Object.assign(f, { a: a[j], b: a[n], c: b[n], d: b[j] }); S.push(f); plane(k, THREE, f, f.tag === 'front' ? FRONT : BACK, holes ? holes(f, j).filter(Boolean) : []); } folds(k, S, 1.6); return S; };
  const cap = (i, up, holes = []) => plane(k, THREE, { p: ring(i), n: [0, up ? 1 : -1, 0] }, FRONT, holes);
  const long = (j) => j === 2 || j === 5; // the two long sides, 38 km each
  // shafts for ships in the underside: a rhombus, a wall that goes up, and a line of light round the mouth. Some are open and dark, in others a ship stands
  const ships = [], shaft = (f, i, u, v, s, deep) => { const c = along(f, i, u, v), y = (x, z) => (f.n[0] * (c[0] - x) + f.n[2] * (c[2] - z)) / f.n[1] + c[1]; if (k.r() < .55) ships.push([c, s]); return { p: [[s, 0], [0, s * .6], [-s, 0], [0, -s * .6]].map(([a, b]) => [c[0] + a, y(c[0] + a, c[2] + b), c[2] + b]), ceil: c[1] + deep, room: 1 }; };
  k.sec('Roof', [0, 860, 0], [0, 1, 0], () => { // the aisle: one deep, straight cut along the middle of the roof. All minds meet there, and ships of the fleet go down into it
    const L = 1900, w = 74, aisle = { p: [[w, 900, -L], [w, 900, L], [0, 900, L + 120], [-w, 900, L], [-w, 900, -L], [0, 900, -L - 120]], d: 190, taper: 0, room: 1 }; cap(0, 1, [aisle]); k.box(0, 711.5, 0, 9, 2, L * 2, LINE, M.glow, { bevel: .1 }); for (const x of [w - 1.5, 1.5 - w]) k.strut([x, 850, -L], [x, 850, L], 2.6, LINE, M.glow, 4);
    band(0, (f, j) => { const n = long(j) ? 9 : 4; return Array.from({ length: n }, (_, q) => slitOn(f, along(f, 0, (q + .2) / n, .5), along(f, 0, (q + .75) / n, .5), 3, 10)); }); });
  k.sec('First terrace', [0, 740, 0], [0, 1, 0], () => { band(1, (f, j) => { const n = long(j) ? 17 : 5; return Array.from({ length: n * 2 }, (_, q) => shaft(f, 1, (Math.floor(q / 2) + (q % 2 ? .75 : .3)) / n, q % 2 ? .32 : .66, q % 2 ? 24 : 38, 60)); }); band(2); });
  k.sec('Second terrace', [0, 480, 0], [0, 1, 0], () => { band(3, (f, j) => { const n = long(j) ? 13 : 3; return Array.from({ length: n }, (_, q) => shaft(f, 3, (q + .5) / n, .5, 44, 70)); }); band(4); });
  k.sec('Keel', [0, 0, 0], [0, -1, 0], () => { band(5, (f, j) => { const n = long(j) ? 19 : 3; return Array.from({ length: n }, (_, q) => { const t = (q + .5) / n, b = .42 + .5 * k.r(); return slitOn(f, along(f, 5, t, .06), along(f, 5, t, b), q % 3 ? 2.6 : 5, 16); }); });
    band(6, (f, j) => { const n = long(j) ? 9 : 2; return Array.from({ length: n }, (_, q) => slitOn(f, along(f, 6, (q + .5) / n, .08), along(f, 6, (q + .5) / n, .5 + .4 * k.r()), 4, 16)); }); cap(7, 0); });
  // lines of light in the two walls between the terraces: they show how deep each terrace lies under the one above it
  for (const i of [2, 4]) { const P = ring(i), y = (LEVEL[i][0] + LEVEL[i + 1][0]) / 2; P.forEach((p, j) => { const q = P[(j + 1) % 6], o = .985; k.strut([p[0] * o, y, p[2] * o], [q[0] * o, y, q[2] * o], 2.4, LINE, M.glow, 4); }); }
  k.sec('Ships in the shafts', [0, 600, 0], [0, -1, 0], () => { for (const [c, s] of ships) k.at(c[0], c[1] + s * .2, c[2], (q) => shard(q, dia(-s * 1.25, 0, s * 1.25, s * .5, s * .84, s * .84), 0, 'hull')); }, { tear: 1 });
  for (const [x, y, z] of [[1500, 500, 900], [1400, 1150, -1300], [700, 1250, 300], [1250, -300, -600], [900, 60, 1900]]) group(k, x, y, z, 80);
  k.info.lamps = [[1000, 80, 1500, '#e4e9f0', 760], [1000, 80, -1500, '#e4e9f0', 760]]; k.marks.anchor = [0, -1500, 0]; k.mod('bridge', 'First mind store', 0, 300, 0, 90); k.marks.bridge = [0, 300, 0]; k.mod('reactor', 'Reactor', 0, -900, 0, 60); k.marks.reactor = [0, -900, 0];
  traffic(k, [[1900, 300, 0], [1000, 640, 0], [200, 300, 2400]], 170, { s: 2.6, time: 110 }); traffic(k, [[0, 1500, 0], [0, 940, 0], [90, 200, 1800]], 80, { s: 2.6, time: 90 }); traffic(k, [[1500, -900, 0], [420, 200, 0], [100, 500, 1500]], 60, { time: 140 }); };

// ---------- the round colonies: steps under a round roof, inside the outline of a ball. About 13 km wide
const TOP = 92, RIM = 655, polar = (r, y, a) => V(r * cos(a * 2 * PI), y, r * sin(a * 2 * PI));
// a surface turned round the upright axis. L: [[radius, height], ...]. a0, arc: turns. out(d): the side that is seen, as [radius, height]
const turned = (k, L, col, mat, { a0 = 0, arc = 1, n = 96 } = {}) => { const m = max(1, Math.round(n * arc)), c = k.c(col); for (let i = 0; i + 1 < L.length; i++) { const [p, q] = [L[i], L[i + 1]], d = [p[1] - q[1], q[0] - p[0]], l = hypot(...d) || 1, N = (a) => polar(d[0] / l, d[1] / l, a).setY(d[1] / l); for (let j = 0; j < m; j++) { const a = a0 + arc * j / m, b = a0 + arc * (j + 1) / m, P = [polar(...p, a), polar(...p, b), polar(...q, b), polar(...q, a)], M4 = [N(a), N(b), N(b), N(a)], g = P[2].clone().sub(P[0]).cross(P[3].clone().sub(P[1])); g.dot(N((a + b) / 2)) > 0 ? k.quad(...P, c, mat, M4) : k.quad(...[...P].reverse(), c, mat, [...M4].reverse()); } } };
// a solid part of a ring: line L goes round its section, from the outer top down, in and up. The two ends are closed
const solid = (k, L, o, col = 'hull', mat = FRONT, end = 'hull3') => { turned(k, [...L, L[0]], col, mat, o); if (o.arc > .999) return; for (const [a, w] of [[o.a0, -1], [o.a0 + o.arc, 1]]) { const P = L.map(([r, y]) => polar(r, y, a)), n = V(-sin(a * 2 * PI), 0, cos(a * 2 * PI)).multiplyScalar(w), f = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).dot(n) > 0; for (let i = 1; i + 1 < P.length; i++) k.tri(P[0], P[f ? i : i + 1], P[f ? i + 1 : i], k.c(end), WALL, n, n, n); } };
// the steps: [radius of the wall, its top, its bottom, slits round the full circle]. Each one stands back under the one above it
const STEP = [[508, 22, -188, 132], [432, -188, -322, 104], [336, -322, -424, 76], [226, -424, -500, 48], [116, -500, -556, 24]];
// one step from a0 over arc. Slits cut the wall from top to bottom, with a dark wall and sometimes a line of light behind them. low: a bottom that is not at the end yet
const step = (k, i, a0, arc, { low, lit = .22 } = {}) => { const [r, y0, end, all] = STEP[i], y1 = low ?? end, n = max(1, Math.round(all * arc)), w = 2.2 / r / 2 / PI, back = r - 26, inn = max(8, (STEP[i + 1]?.[0] ?? 30) - 40); turned(k, [[back, y0], [back, y1]], 'hull3', WALL, { a0, arc });
  for (let q = 0; q < n; q++) { const s = arc / n, a = a0 + q * s, wide = q % 4 === 0 ? 2.4 : 1; solid(k, [[r, y0], [r, y1], [r - 34, y1 - 9], [r - 34, y0]], { a0: a + w * wide, arc: s - w * (wide + ((q + 1) % 4 === 0 ? 2.4 : 1)), n: 120 }); if (k.r() < lit) { const h = y0 - y1, t = y0 - h * k.rand(.04, .3), b = y1 + h * k.rand(.03, .4); k.strut(polar(r - 19, t, a).toArray(), polar(r - 19, b, a).toArray(), wide * .6, LINE, M.glow, 4); } }
  turned(k, [[r - 34, y1 - 9], [inn, y1 - 1]].map(([x, y]) => [x, y]), 'hull', BACK, { a0, arc }); };
const RIML = [[RIM, TOP], [RIM, 62], [604, 40], [470, 22], [70, 22], [70, TOP]]; // the roof hangs 1.5 km over the first step
// ships that hang under the edge of the roof, each in its own place, and the light beside them
const berths = (k, n, a0, arc, full) => { for (let i = 0; i < n; i++) { const a = a0 + arc * (i + .5) / n; k.strut(polar(598, 35, a).toArray(), polar(552, 29, a).toArray(), 1.2, LINE, M.glow, 4); if (k.r() < full) { const h = k.rand(18, 30), p = polar(575, 27 - h * .6, a + .4 / n); k.at(p.x, p.y, p.z, (q) => shard(q, dia(-h, 0, h, h * .36, h * .3, h * .3), 0), 0, -a * 2 * PI); } } };
const mark = (k, y, a, b) => { k.mod('bridge', 'First mind store', 0, a, 0, 50); k.marks.bridge = [0, a, 0]; k.mod('reactor', 'Reactor', 0, b, 0, 40); k.marks.reactor = [0, b, 0]; k.marks.anchor = [0, y, 0]; };
const lower = (k) => {
  k.sec('Roof', [0, 80, 0], [0, 1, 0], () => { solid(k, RIML, { a0: 0, arc: 1 }); for (let i = 0; i < 72; i++) if (i % 6) k.strut(polar(RIM + .4, 78, i / 72).toArray(), polar(RIM + .4, 78, (i + .5) / 72).toArray(), .9, LINE, M.glow, 4); turned(k, [[.1, 40], [70, 40]], 'hull3', WALL); turned(k, [[69.4, 52], [69.4, 48]].reverse(), LINE, M.glow); }); // the round well in the roof: bodies and blocks go down here
  STEP.forEach((e, i) => k.sec(`Step ${i + 1}`, [0, (e[1] + e[2]) / 2, 0], [0, -1, 0], () => { step(k, i, 0, 1); if (i === 4) turned(k, [[84, e[2] - 9], [.1, e[2] - 9]], 'hull', BACK); }));
  k.sec('Ships under the roof', [566, 10, 0], [1, 0, 0], () => berths(k, 44, 0, 1, .6), { tear: 1 }); k.info.ball = 1; mark(k, -569, -100, -300); for (const [x, y, z] of [[500, 230, 260], [540, -330, -240], [120, 330, 330]]) group(k, x, y, z, 34);
  k.info.lamps = [[520, -520, 700, '#e4e9f0', 420]]; traffic(k, [[1000, 40, 0], [600, 10, 0], [80, 60, 420]], 70, { s: 1.6, time: 80 }); traffic(k, [[0, 500, 0], [0, 100, 0], [30, 120, 30]], 40, { s: 1.6, time: 60 }); };

// ---------- the same place while it grows. The roof comes first. Then each part is pulled down out of the melt in its edge, step after step; it ends in a line of hot metal
const GROWN = [4.4, 5, 3.6, 3.9, 2.8, 3.2, 2, 1.45, .5]; // steps that are ready, for each of the nine parts round the axis
const first = (k) => { const A = .18, W = .84, w = W / 9, hot = [];
  k.sec('Roof', [0, 80, 0], [0, 1, 0], () => { solid(k, RIML, { a0: A, arc: W }); for (const a of [A, A + W]) { const e = a === A ? -.0006 : .0006; for (let i = 0; i < 9; i++) { const r = 110 + i * 60; k.strut(polar(r, 86, a + e).toArray(), polar(r, 28 + max(0, r - 480) * .13, a + e).toArray(), 2.2, 'hull', FRONT, 4); } k.strut(polar(74, 24, a + e).toArray(), polar(470, 24, a + e).toArray(), 1.8, EMBER, M.glow, 4); k.strut(polar(470, 24, a + e).toArray(), polar(604, 42, a + e).toArray(), 1.8, EMBER, M.glow, 4); for (let i = 0; i < 6; i++) hot.push(polar(120 + i * 90, 22, a).toArray()); } });
  k.sec('Core', [0, -160, 0], [0, -1, 0], () => { solid(k, [[64, 24], [64, -430], [20, -470], [20, 24]], { a0: 0, arc: 1, n: 24 }); for (let i = 0; i < 12; i++) k.strut(polar(64.5, 0, i / 12).toArray(), polar(64.5, -400 + 60 * (i % 3), i / 12).toArray(), 1.1, LINE, M.glow, 4); });
  GROWN.forEach((g, q) => { const a = A + q * w, c = polar(420, -200, a + w / 2); k.sec(`Part ${q + 1}`, c.toArray(), [c.x / 420, -.3, c.z / 420], () => { for (let i = 0; i < Math.ceil(g); i++) { const [r, y0, y1] = STEP[i], part = min(1, g - i), low = y0 + (y1 - y0) * part; step(k, i, a + .0012, w - .0024, { low, lit: part < 1 ? 0 : .22 }); if (i === Math.ceil(g) - 1) { for (const x of [r - 2, r - 32]) for (let j = 0; j < 6; j++) k.strut(polar(x, low - (x < r - 9 ? 9 : 1), a + w * (j + .06) / 6).toArray(), polar(x, low - (x < r - 9 ? 9 : 1), a + w * (j + 1) / 6).toArray(), 2.4, EMBER, M.glow, 4); for (let j = 0; j < 5; j++) hot.push(polar(r - 12, low - 8, a + w * (j + .5) / 5).toArray()); } } }); });
  k.sec('Ships under the roof', [566, 10, 0], [1, 0, 0], () => berths(k, 34, A + .02, .8, .4), { tear: 1 }); for (const [x, y, z] of [[-420, 210, 330], [500, -330, -260]]) group(k, x, y, z, 34);
  k.info.ball = 1; k.info.lamps = [[420, -430, 300, '#ff8246', 260], [-420, -260, 620, '#e4e9f0', 260]]; sparks(k, hot, 9); mark(k, -470, -60, -200);
  traffic(k, [[640, -420, 420], [300, -120, 220], [160, 160, 200]], 80, { s: 1.6, time: 60 }); traffic(k, [[1000, 40, 0], [600, 10, 0], [80, 60, 420]], 40, { s: 1.6, time: 80 }); };

export const colonies = {
  colony1: ['The House', 'Capital: an inverted pyramid, stretched under a flat roof. Nine million minds sit in it, and each of them has a voice', house],
  colony2: ['Lower House', 'Round steps under a wide, flat roof, each one smaller than the one above it. A million minds live in it, and ships hang under its edge', lower],
  colony3: ['First Reading', 'A colony that still grows. 300,000 minds pull it down out of the melt, one step after the other', first],
};
