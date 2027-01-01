// Where everything of the living new game is, and what moves there. Metres; for the Union the middle is the hub at the end of the western cylinder of Two Rivers, x runs out of the hub along the axis, y is up on the picture.
// Also drives live 3D worlds for all nine playable factions (each with its own sky/planet, real 3D capital colony, and clickable docked/station-keeping starter ships).
import { V, rot, go, turned, nose, quat, ONE } from './alive.js';
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const R_EARTH = 6.371e6, UP = [0, 1, 0], SUN = V.unit([.62, .34, .71]);
const DOWN = V.unit([.30, -.80, -.52]), HIGH = 2.35; export const EARTH = V.mul(DOWN, R_EARTH * HIGH); // the middle of the home world
const HUB = [18300, 0, -15000]; // the hub in the space of the model of the capital
export const TILT = rot([.35, .1, 1], .42);
export const SPIN = TAU / 130; // one turn in 130 s: 0.95 g on the ground
export const look = (f, up = UP) => { const b = V.mul(V.unit(f), -1), r = V.unit(V.cross(up, b)); return [r, V.cross(b, r), b]; };
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d *= s; if (d > .9995) { const q = a.map((x, i) => x + (b[i] * s - x) * t), l = Math.hypot(...q); return q.map((x) => x / l); } const w = Math.acos(d), z = Math.sin(w), p = Math.sin((1 - t) * w) / z, r = Math.sin(t * w) / z * s; return a.map((x, i) => x * p + b[i] * r); };
const rows = ([x, y, z, w]) => [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]];
const dice = (s) => () => ((s = (s * 48271) % 2147483647) / 2147483647);

// the turn of a place: the way of the sun and of the Earth in the place, as nearly as both can be had (the sun exactly)
const seen = (sun, earth) => { const base = (a, b) => { const z = V.unit(V.cross(a, b)); return [a, V.cross(z, a), z]; }, L = base(V.unit(sun), V.unit(earth)), W = base(SUN, DOWN); return ONE.map((_, i) => [0, 1, 2].map((k) => L[0][i] * W[0][k] + L[1][i] * W[1][k] + L[2][i] * W[2][k])); };
const AXIS = [[0, 0, -1], [0, 1, 0], [1, 0, 0]]; // a place whose -z runs along the axis into the cylinder

// ---------- Union places (all six jobs around and inside Two Rivers)
export const PLACES = {
  dock: { at: [2100, 1350, 2400], turn: seen([-.72, .54, .42], [.05, -.50, -.86]), eye: [34, 26, 246], aim: [6, 2, 0], fov: 56, side: .10, ways: [[44, 62, 440]], sr: 300 },
  pier: { at: [2600, -400, -2200], turn: seen([-.62, .48, .62], [.05, -.50, -.86]), eye: [32, 20, 224], aim: [4, 2, 0], fov: 55, side: .11, ways: [[40, 56, 420]], sr: 320 },
  survey: { at: [1800, 1650, -1800], turn: seen([-.80, .44, .40], [.05, -.50, -.86]), eye: [30, 20, 224], aim: [4, 6, -12], fov: 55, side: .11, ways: [[38, 56, 420]], sr: 310 },
  yard: { at: [2300, -1500, 2600], turn: seen([-.78, .50, .30], [.05, -.50, -.86]), eye: [32, 12, 196], aim: [2, 0, 0], fov: 54, side: .12, ways: [[40, 60, 420]], sr: 330 },
  harbour: { at: [-1900, 0, 0], turn: AXIS, eye: [38, 34, 206], aim: [2, -16, 0], fov: 58, side: .13, inside: true, ways: [[24, 40, 420], [20, 34, 1000]], sr: 230 },
  arrivals: { at: [-1100, 0, 0], turn: AXIS, eye: [34, 40, 218], aim: [2, 6, -18], fov: 58, side: .13, inside: true, ways: [[24, 44, 420], [20, 36, 680]], sr: 240 },
};

// a ship from near: the eye goes along `ways` to `eye`. points: real parts of the ship, in its own space, for the words (new-game.js)
export const NEAR = {
  'dock:jackal': { eye: [14, 30, 102], aim: [-56, 4, 8], fov: 54, ways: [[44, 36, 152]], points: [[72, 4, 0], [10, 14, 0], [-18, 12, 18], [-48, 10, 0]] },
  'dock:watch': { eye: [-8, 30, 112], aim: [62, 6, 2], fov: 52, ways: [[12, 26, 156]], points: [[101, 5.6, 4.4], [46, 14, 0], [10, 18.5, 0], [-24, 12, 0]] },
  'pier:calm': { eye: [14, 30, 102], aim: [-58, 5, 8], fov: 54, ways: [[42, 34, 152]], points: [[96, 1, 0], [4, 12, 0], [-22, 12, 0], [-62, 4, -24]] },
  'pier:mine': { eye: [-10, 32, 104], aim: [62, 4, 10], fov: 54, ways: [[16, 26, 150]], points: [[50, 9, 21], [25, 19, 0], [-16, 19, 0], [-53, 15, 0]] },
  'survey:look': { eye: [14, 30, 104], aim: [-58, 5, 8], fov: 54, ways: [[42, 34, 152]], points: [[60, 5, 0], [4, 12, 0], [-22, 12, 0], [-80, 11, 0]] },
  'survey:mine': { eye: [-10, 32, 104], aim: [60, 4, 10], fov: 54, ways: [[16, 26, 150]], points: [[50, 9, 21], [25, 19, 0], [-16, 19, 0], [-53, 15, 0]] },
  'yard:haul': { eye: [20, 31, 98], aim: [-46, 2, 6], fov: 54, ways: [[52, 40, 150]], points: [[50, 9, 21], [25, 19, 0], [-16, 19, 0], [-53, 15, 0]] },
  'yard:calm': { eye: [10, 29, 100], aim: [52, 4, 14], fov: 54, ways: [[20, 12, 140]], points: [[97, 1, 0], [4, 12, 0], [-22, 12, 0], [-62, 4, -25]] },
  'harbour:watch': { eye: [-12, 12, 116], aim: [-58, -11, 8], fov: 52, ways: [[0, 22, 160]], points: [[101, 5.6, 4.4], [46, 14, 0], [10, 18.5, 0], [-24, 12, 0]] },
  'harbour:look': { eye: [16, 28, 112], aim: [58, -12, 12], fov: 56, ways: [[26, 26, 160]], points: [[60, 5, 0], [4, 12, 0], [-22, 12, 0], [-80, 11, 0]] },
  'arrivals:fight': { eye: [10, 28, 102], aim: [-64, -12, -8], fov: 56, ways: [[22, 26, 154]], points: [[72, 4, 0], [10, 14, 0], [-18, 12, 18], [-48, 10, 0]] },
  'arrivals:haul': { eye: [-8, 30, 116], aim: [64, -12, 18], fov: 56, ways: [[10, 26, 164]], points: [[50, 9, 21], [25, 19, 0], [-16, 19, 0], [-53, 15, 0]] },
  'arrivals:look': { eye: [8, 56, 72], aim: [-64, 36, -48], fov: 56, ways: [[16, 48, 134]], points: [[60, 5, 0], [4, 12, 0], [-22, 12, 0], [-80, 11, 0]] },
  'arrivals:blank': { eye: [10, 54, 62], aim: [62, 34, -46], fov: 56, ways: [[18, 46, 126]], points: [[46, 46, -24], [78, 46, -64], [46, 22, -64], [78, 22, -24]], worldPts: true },
};

const MOUTH = [[4300, 500, 2100], [2700, 380, 760], [1300, 60, 110], [400, 36, -22]]; // from space to the mouth of the tunnel
for (const p of Object.values(PLACES)) { p.to = (v) => V.add(p.at, go(p.turn, v)); p.way = (v) => go(p.turn, v); }

// ---------- All 9 factions: sky mode, sun/ambient palette, and capital camera framing for non-Union live 3D views
export const FACTIONS = {
  exu: { skyMode: 0, sunc: [3.4, 3.25, 3.0], air: [.004, .005, .007], ec: [.17, .24, .34], beacon: [1, .76, .42] },
  spc: { skyMode: 1, sunc: [3.6, 3.0, 2.2], air: [.014, .010, .006], ec: [.30, .22, .12], beacon: [1, .76, .34], capEye: [-1750, 920, 3850], capAim: [-280, -40, 0], shipAt: [[1135, -36, 1980], [1295, 36, 1930]], bayEye: [1085, 68, 2225], bayAim: [1205, 0, 1955] },
  mma: { skyMode: 2, sunc: [3.3, 2.0, 1.5], air: [.016, .006, .005], ec: [.32, .10, .07], beacon: [1, .36, .18], capEye: [-1680, 740, 3700], capAim: [-260, -40, 0], shipAt: [[1130, -40, 1980], [1298, 40, 1925]], bayEye: [1150, 72, 2235], bayAim: [1210, 0, 1950] },
  gfd: { skyMode: 3, sunc: [3.6, 3.1, 2.3], air: [.012, .009, .006], ec: [.30, .24, .12], beacon: [1, .82, .38], capEye: [-2050, 1180, 4450], capAim: [-320, -40, 0], shipAt: [[1135, -42, 2020], [1305, 40, 1960]], bayEye: [1155, 76, 2275], bayAim: [1218, 0, 1990] },
  jsn: { skyMode: 4, sunc: [3.1, 3.3, 3.7], air: [.007, .010, .016], ec: [.16, .22, .34], beacon: [.55, .82, 1.], capEye: [-1850, 960, 3900], capAim: [-280, -40, 0], shipAt: [[1135, -42, 1980], [1305, 40, 1925]], bayEye: [1155, 74, 2240], bayAim: [1215, 0, 1950] },
  nmb: { skyMode: 5, sunc: [3.3, 3.2, 3.7], air: [.010, .009, .018], ec: [.24, .20, .38], beacon: [.74, .58, 1.], capEye: [-1900, 1050, 4100], capAim: [-300, -40, 0], shipAt: [[1135, -40, 2000], [1305, 40, 1945]], bayEye: [1155, 74, 2260], bayAim: [1215, 0, 1970] },
  uic: { skyMode: 6, sunc: [3.4, 3.5, 3.7], air: [.008, .012, .018], ec: [.14, .26, .44], beacon: [.45, .90, 1.], capEye: [-1950, 1050, 4200], capAim: [-300, -40, 0], shipAt: [[1135, -42, 2000], [1305, 42, 1945]], bayEye: [1155, 76, 2260], bayAim: [1218, 0, 1970] },
  cng: { skyMode: 7, sunc: [3.7, 3.75, 3.85], air: [.009, .010, .012], ec: [.22, .24, .28], beacon: [.86, .94, 1.], capEye: [-2100, 1100, 4600], capAim: [-320, -40, 0], shipAt: [[1135, -40, 2000], [1310, 42, 1945]], bayEye: [1155, 76, 2265], bayAim: [1218, 0, 1970] },
  asi: { skyMode: 8, sunc: [3.2, 3.8, 4.1], air: [.010, .022, .026], ec: [.14, .34, .38], beacon: [.35, 1., .88], capEye: [-1650, 860, 3300], capAim: [-240, -30, 0], shipAt: [[1130, -40, 1980], [1300, 40, 1925]], bayEye: [1150, 74, 2240], bayAim: [1215, 0, 1950] },
};

// ---------- a curve through points, by its length
function curve(P) {
  const n = P.length, q = (i) => (i < 0 ? V.add(V.mul(P[0], 2), P[1], -1) : i >= n ? V.add(V.mul(P[n - 1], 2), P[n - 2], -1) : P[i]);
  const at = (t) => { const x = clamp(t) * (n - 1), i = Math.min(n - 2, Math.floor(x)), w = x - i, [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)], k = (u, v) => Math.max(1e-3, Math.sqrt(V.len(V.sub(u, v)))), A = k(a, b), B = k(b, c), C = k(c, d); return [0, 1, 2].map((j) => { const m = ((b[j] - a[j]) / A - (c[j] - a[j]) / (A + B) + (c[j] - b[j]) / B) * B, o = ((c[j] - b[j]) / B - (d[j] - b[j]) / (B + C) + (d[j] - c[j]) / C) * B; return b[j] + m * w + (-3 * b[j] + 3 * c[j] - 2 * m - o) * w * w + (2 * b[j] - 2 * c[j] + m + o) * w * w * w; }); };
  const N = 40 * (n - 1), L = new Float64Array(N + 1); let o = at(0); for (let i = 1; i <= N; i++) { const p = at(i / N); L[i] = L[i - 1] + V.len(V.sub(p, o)); o = p; } const len = L[N];
  return { len, by: (u) => { const s = clamp(u) * len; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= s) a = m; else b = m; } return at((a + (s - L[a]) / Math.max(1e-6, L[b] - L[a])) / N); } };
}

// ---------- the way of the eye over the Earth: from the home view, round the edge, to the capital
const OVER = (() => { const eye = [-38000, 33000, 74000], f = V.sub([-19500, 1500, 15000], eye); return { eye, turn: look(f, V.unit([.06, 1, -.1])), fov: 42, side: .07 }; })();
const THETA = 2.2, FAR = 78; const AROUND = (() => { const c = V.mul(DOWN, -1), x = V.unit(V.cross(c, SUN)), y = V.cross(x, c); const last = V.unit(V.sub(V.mul(OVER.eye, FAR), EARTH)); let best = null; for (let i = 0; i < 180; i++) { const a = i / 180 * TAU, n = V.add(V.mul(x, Math.cos(a)), y, Math.sin(a)), h = go(rot(n, THETA), c), e = .7 * Math.abs(V.dot(h, SUN) - .05) - .5 * V.dot(h, last); if (!best || e < best.e) best = { e, n, h }; } return { ...best, c }; })();
const HOME = (() => { const f = V.mul(AROUND.h, -1), r = V.unit(V.add(SUN, f, -V.dot(SUN, f))), u = V.cross(V.mul(f, -1), r); return { eye: V.add(EARTH, AROUND.h, R_EARTH * 1.78), turn: look(V.add(V.add(f, r, .30), u, .15), V.add(u, r, -.12)), fov: 42 }; })();
const orbit = (s) => {
  s = clamp(s); const p1 = V.sub(V.mul(OVER.eye, FAR ** (1 - ease(smooth(.16, 1, s) * .5 + clamp((s - .16) / .84) * .5))), EARTH), k = ease(clamp(s / .60)), r1 = V.len(p1), d0 = AROUND.h, d1 = V.mul(p1, 1 / r1), w = Math.acos(clamp(V.dot(d0, d1), -1, 1)), z = Math.sin(w);
  return V.add(EARTH, V.add(V.mul(d0, Math.sin((1 - k) * w) / z), d1, Math.sin(k * w) / z), R_EARTH * 1.78 * (1 - k) + r1 * k);
};

// ---------- lanes of ships (trimmed slightly for 3M-corner target while keeping dense live traffic)
const LANES = [
  { p: [[900, 40, 0], [5200, 900, 1200], [16000, 7000, 9000], [60000, 30000, 26000]], n: 22, v: 420, w: 120, s: ['craft2', 'role3', 'craft4'] }, { p: [[52000, -9000, 41000], [15000, -1800, 12500], [5200, -500, 3300], [900, -60, 60]], n: 22, v: 380, w: 130, s: ['craft4', 'craft2', 'ship1'] },
  { p: [[900, 0, -30], [4200, -2600, -900], [9000, -15000, -9000], [15000, -52000, -33000]], n: 26, v: 520, w: 110, s: ['craft4', 'craft2', 'craft4'] }, { p: [[22000, -50000, -22000], [12000, -14000, -3000], [4600, -2100, 700], [900, 50, 40]], n: 26, v: 480, w: 120, s: ['craft4', 'role3', 'craft2'] },
  { p: [[800, 500, 700], [2600, 1500, 9000], [2600, 1400, 21000], [800, 420, 29300]], n: 18, v: 260, w: 160, s: ['craft4', 'craft3', 'craft4'] }, { p: [[800, -500, 29300], [2300, -1500, 21000], [2300, -1500, 9000], [800, -640, 700]], n: 18, v: 240, w: 160, s: ['craft4', 'craft3', 'craft2'] },
  { p: [[2500, 900, 2300], [-6000, 5600, 3600], [-20000, 5900, 2600], [-36000, 5400, 1200]], n: 12, v: 220, w: 260, s: ['craft2', 'craft4'] }, { p: [[-36000, -5200, 6100], [-20000, -5800, 6500], [-5000, -5400, 5600], [2600, -2600, 3600]], n: 12, v: 220, w: 260, s: ['craft2', 'role3'] },
  { p: [[2900, -1190, 3230], [2520, -1270, 2790], [2130, -1330, 2360], [1300, -900, 1500], [900, -200, 300]], n: 7, v: 46, w: 26, s: ['craft4', 'craft3', 'craft3'] }, { p: [[900, 120, 330], [1500, -700, 1700], [2060, -1630, 2700], [2900, -2100, 3300]], n: 7, v: 42, w: 26, s: ['craft3', 'craft4', 'craft3'] },
];
const INNER = [
  { p: [[380, -70, 60], [-900, -66, 52], [-1900, -120, 160], [-5200, -900, 700], [-15000, -400, -900]], n: 12, v: 78, w: 16, s: ['craft4', 'craft3', 'craft3'] }, { p: [[-15000, 600, 700], [-5000, 500, -500], [-2300, 96, -96], [-900, 74, -40], [380, 74, -40]], n: 12, v: 72, w: 16, s: ['craft3', 'craft4', 'craft3'] },
  { p: [[-1500, 200, 230], [-2100, 60, 215], [-2600, -170, 90], [-2300, -230, -90], [-1700, -190, -140], [-1450, 60, -230]], n: 5, v: 20, w: 6, s: ['craft3'] }, { p: [[-3500, 1200, 900], [-9000, 1900, -1300], [-15000, -1500, -1500], [-9000, -1900, 1400], [-3500, 900, 1500]], n: 16, v: 130, w: 300, s: ['craft3', 'craft4'] },
];
const SIZE = { craft3: 14.7, craft4: 31, role1: 160, craft2: 166, role3: 196, ship1: 209 };

// ---------- people at each of the six Union job places
const pierCrew = (x0, x2) => [
  ...[[-1, -80, 80], [0, -55, 65], [1, -75, 70]].flatMap(([k, a, b], i) => { const x = k < 0 ? x0 : k > 0 ? x2 : 0; return [0, 1].map((j) => ({ is: 'walk', a: [x + j * 1.2, -11.8, a + j * 8], b: [x + j * 1.2, -11.8, b], o: i * 8.3 + j * 3 })); }),
  ...[[-32, 12, 36], [30, 10, 64], [-58, 22, -26], [56, 20, -28], [4, 6, 52]].map((p, i) => ({ is: 'drift', p, r: 2.2 + i % 3, o: i * 2.5 })),
  ...[[6.5, -11.8, 36, 1], [-6.5, -11.8, 12, -1], [x0 + 6, -11.8, 34, 1], [x2 - 6, -11.8, 38, -1]].map(([x, y, z, d], i) => ({ is: 'work', p: [x, y, z], d: [d, 0, .2], o: i * 1.5, spark: i % 2 === 0 })),
];
const CREW = {
  dock: pierCrew(-112, 126),
  pier: pierCrew(-116, 126),
  survey: pierCrew(-114, 122),
  yard: [...[[-118, -90, 90], [-115, 60, -20], [0, -60, 60], [2.5, 100, 20], [-2, -20, -110], [128, -90, 70], [125, 100, 10]].flatMap(([x, a, b], i) => [0, 1].map((k) => ({ is: 'walk', a: [x + k * 1.2, -11.8, a + k * 9], b: [x + k * 1.2, -11.8, b], o: i * 9.1 + k * 3 }))), ...[[-34, 14, 40], [-88, 8, 22], [-30, 2, 66], [30, 12, 74], [96, 10, 30], [64, 28, -30], [-62, 30, -30], [40, 2, 96], [-6, 4, 60], [20, 20, 20]].map((p, i) => ({ is: 'drift', p, r: 2.2 + i % 3, o: i * 2.7 })), ...[[7.4, -11.8, 44, 1], [-7.4, -11.8, 8, -1], [6.4, -11.8, -34, 1], [-109, -11.8, 44, 1], [119, -11.8, 46, -1], [-6.6, -11.8, 46, -1]].map(([x, y, z, d], i) => ({ is: 'work', p: [x, y, z], d: [d, 0, .2], o: i * 1.3, spark: i % 3 === 0 }))],
  harbour: [...[[-120, -12.9, -120, 100], [121, -10.9, 110, -90], [-119, -12.9, 60, -60], [119, -10.9, -30, 80], [122, -10.9, 40, 130]].flatMap(([x, y, a, b], i) => [0, 1].map((k) => ({ is: 'walk', a: [x + k * 1.3, y, a + k * 6], b: [x + k * 1.3, y, b], o: i * 8 + k * 2 }))), ...[[30, 4, 40], [-32, 0, 20], [66, 10, 30], [-60, 8, 60], [90, 0, 70], [24, -4, 90]].map((p, i) => ({ is: 'drift', p, r: 2 + i % 3, o: i * 3.1 }))],
  arrivals: [...[[-120, -11.2, -110, 100], [120, -11.2, 100, -100]].flatMap(([x, y, a, b], i) => [0, 1].map((k) => ({ is: 'walk', a: [x + k * 1.2, y, a + k * 6], b: [x + k * 1.2, y, b], o: i * 7 + k * 2 }))), ...[[28, 12, 34], [-34, 8, 22], [58, 28, -20], [-56, 24, -36]].map((p, i) => ({ is: 'drift', p, r: 2.2 + i % 2, o: i * 2.9 }))],
};

export class World {
  constructor(a, base = './', faction = 'exu') {
    this.a = a; this.base = base; this.faction = FACTIONS[faction] ? faction : 'exu'; this.cfg = FACTIONS[this.faction];
    this.eye = HOME.eye; this.q = quat(HOME.turn); this.fov = HOME.fov; this.side = 0; this.wake = {}; this.v = [0, 0, 0]; this.here = 'home'; this.fly = null; this.t = 0; this.pull = [0, 0]; this.black = 0; const r = dice(77);
    this.lanes = [...LANES.map((l) => [l, false]), ...INNER.map((l) => [l, true])].map(([l, inside]) => ({ ...l, inside, c: curve(l.p), ships: Array.from({ length: l.n }, (_, i) => { const a = r() * TAU, w = Math.sqrt(r()) * l.w; return { u: (i + r() * .85) / l.n, a: Math.cos(a) * w, b: Math.sin(a) * w, is: l.s[Math.floor(r() * l.s.length)], k: .9 + r() * .3, z: r() }; }) }));
    this.stock = {}; for (const [k] of Object.entries(SIZE)) for (const far of ['', '-far']) this.stock[k + far] = a.copies(new Float32Array(12 * 160)); this.crew = {}; for (const [k, n] of [['walk', 8], ['drift', 4], ['work', 4]]) for (let i = 0; i < n; i++) this.crew[k + i] = a.copies(new Float32Array(12 * 32));
    this.lamps = { data: new Float32Array(12 * 1200), n: 0 }; this.jets = { data: new Float32Array(12 * 1400), n: 0 }; this.sets = {}; this.things = {}; this.facMeta = null;
  }
  async pictures() { const p = `${this.base}stills/alive/`; if (this.faction === 'exu') await Promise.all([this.a.pictures({ cloud: `${p}cloud.webp` }, { repeat: true }), this.a.pictures({ day: `${p}day.webp`, night: `${p}night.webp`, ground: `${p}ground.webp` }, { repeat: true })]); }
  async city() {
    const a = this.a;
    if (this.faction !== 'exu') {
      this.facMeta = await a.load(import(`./alive-f-${this.faction}.js`));
      this.facLamps();
      this.ready = true;
      return;
    }
    await Promise.all([a.pictures({ lands: `${this.base}stills/alive/lands.webp` }, { repeat: false }), a.load(import('./alive-capital.js')), a.load(import('./alive-ships.js')), a.load(import('./alive-port.js')).then((x) => { this.port = x; }), a.load(import('./alive-tunnel.js')).then((x) => { this.tunnel = x; })]);
    this.lights(); this.ready = true;
  }
  async place(n) {
    if (this.faction !== 'exu' || this.things[n]) return;
    const a = this.a, [x] = await Promise.all([a.load(import(`./alive-${n}.js`)), !a.things.walk0 ? a.load(import('./alive-crew.js')) : null, PLACES[n].inside && !a.houses ? a.town(import('./alive-houses.js')) : null]);
    this.things[n] = x; this.sets[n] = { n: x.lamps.length, data: new Float32Array(x.lamps.flat()), at: PLACES[n].at, turn: PLACES[n].turn };
    for (const s of Object.values(x.ships)) { s.world = PLACES[n].to(s.at); s.R = turned(PLACES[n].turn, s.turn); }
  }
  // subtle pinpoint approach & navigation markers around a non-Union faction capital (no oversized glowing orbs)
  facLamps() {
    const L = [], bc = this.cfg.beacon;
    for (const sp of this.cfg.shipAt || []) {
      for (const [dx, dy, dz] of [[-75, -18, 0], [75, -18, 0], [0, -18, -55], [0, -18, 55]]) {
        L.push(sp[0] + dx, sp[1] + dy, sp[2] + dz, 1.4, bc[0] * 1.4, bc[1] * 1.4, bc[2] * 1.4, 0, 0, 0, 0, 0);
      }
    }
    this.facBeacon = L.length ? { n: L.length / 12, data: new Float32Array(L), at: [0, 0, 0] } : null;
  }
  // the lamps of Two Rivers: along the ribs of both cylinders, round their ends, and on the port
  lights() {
    const r = dice(5), L = []; const put = (x, y, z, s, c, b = 0) => L.push(x, y, z, s, ...c, b, r(), 0, 0, 0), warm = [1, .72, .40], white = [1, .92, .80], red = [1, .12, .05]; this.cyl = [];
    for (const e of [0, 1]) { L.length = 0; for (let k = 0; k < 3; k++) for (let i = 0; i < 1500; i++) { const a = (k / 3 + .185 * r()) * TAU, x = -2100 - 32000 * r() ** 1.25, c = Math.floor(r() * 9); put(c < 5 ? Math.round(x / 700) * 700 + r() * 30 : x, 4110 * Math.cos(a), 4110 * Math.sin(a), 9 + 9 * r(), V.mul(c ? warm : white, .5 + 1.6 * r())); } for (const x of [-2050, -34400]) for (let i = 0; i < 120; i++) { const a = i / 120 * TAU; put(x, 4260 * Math.cos(a), 4260 * Math.sin(a), 13, V.mul(white, 3)); } for (let k = 0; k < 24; k++) for (let i = 0; i < 14; i++) { const a = k / 24 * TAU, f = i / 14, R = 900 + 3000 * Math.sin(f * 1.5); put(-300 - 1700 * (1 - Math.cos(f * 1.5)), R * Math.cos(a), R * Math.sin(a), 10, V.mul(warm, 2)); }
      this.cyl.push({ n: L.length / 12, data: new Float32Array(L), at: [0, 0, e * 30000], e: e ? -1 : 1 }); }
    L.length = 0; for (let j = 0; j < 60; j++) for (const y of [-520, 520]) put(140, y, 700 + j * 480, 9, V.mul(j % 6 ? warm : red, 3), j % 6 ? 0 : .5); this.frame = { n: L.length / 12, data: new Float32Array(L), at: [0, 0, 0] };
    // precompute each port sector's actual world center `mid` for true per-sector distance LOD
    this.ports = [0, 1].flatMap((e) => Array.from({ length: 12 }, (_, i) => { const at = [400, 0, e * 30000], turn = turned(AXIS, rot([0, 0, 1], i / 12 * TAU)); return { at, turn, mid: V.add(at, go(turn, [0, 560, 80])) }; }));
    this.portLamps = this.ports.map((p) => ({ ...p, n: this.port.lamps.length, data: new Float32Array(this.port.lamps.flat()) }));
    this.rings = Array.from({ length: 11 }, (_, i) => ({ at: [340 - i * 120, 0, 0], turn: AXIS })); this.ringLamps = this.rings.map((p) => ({ ...p, n: this.tunnel.lamps.length, data: new Float32Array(this.tunnel.lamps.flat()) }));
    // subtle perimeter guide beacons around the far tunnel opening (replaces the flat 330 m white disc)
    L.length = 0; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put(-920, 144 * Math.cos(a), 144 * Math.sin(a), 6, [2.2, 1.85, 1.35], 0); }
    this.mouthRing = { n: L.length / 12, data: new Float32Array(L), at: [0, 0, 0] };
  }

  // ---------- the camera. stand(name): where it stops. go(): a flight from where it is now
  stand(n) {
    if (n === 'home') return { ...HOME, q: quat(HOME.turn) };
    if (this.faction !== 'exu') {
      const C = this.cfg;
      if (n === 'capital') return { eye: C.capEye, q: quat(look(V.sub(C.capAim, C.capEye), UP)), fov: 44, side: .09 };
      if (n === 'bay') return { eye: C.bayEye, q: quat(look(V.sub(C.bayAim, C.bayEye), UP)), fov: 50, side: .12 };
      if (typeof n === 'string' && n.startsWith('bay:')) {
        const idx = n.endsWith('s1') || n.endsWith('s3') ? 1 : 0, sp = C.shipAt[idx], eye = V.add(sp, [-110, 46, 210]);
        return { eye, q: quat(look(V.sub(sp, eye), UP)), fov: 48, side: .12, ways: [V.add(sp, [-50, 70, 340])] };
      }
      return { eye: C.capEye, q: quat(look(V.sub(C.capAim, C.capEye), UP)), fov: 44, side: .09 };
    }
    if (n === 'capital') return { ...OVER, q: quat(OVER.turn) };
    if (typeof n !== 'string') return n;
    const z = NEAR[n];
    if (z) { const p = PLACES[n.split(':')[0]], eye = p.to(z.eye); return { eye, q: quat(look(V.sub(p.to(z.aim), eye), p.turn[1])), fov: z.fov, side: p.side, ways: z.ways.map(p.to) }; }
    const p = PLACES[n], eye = p.to(p.eye); return { eye, q: quat(look(V.sub(p.to(p.aim), eye), p.turn[1])), fov: p.fov, side: p.side };
  }
  go(to, sec = 4.5, now = this.t) {
    const A = { eye: this.eye, q: this.q, fov: this.fov, side: this.side }, B = this.stand(to), name = typeof to === 'string' ? to.split(':')[0] : this.here, from = this.here, v0 = this.v; let path; const far = V.len(V.sub(A.eye, B.eye));
    if (this.faction !== 'exu') {
      if ((from === 'home' && name === 'capital') || (from === 'capital' && name === 'home')) {
        const H0 = HOME.eye, C0 = this.cfg.capEye, D0 = V.sub(H0, C0), dir = from === 'home';
        const approach = (s) => {
          const e = ease(s), k = Math.pow(1e-4, e);
          const off = V.mul(D0, k);
          return V.add(C0, [off[0], off[1] + Math.sin(e * Math.PI) * 1400, off[2]]);
        };
        path = (s) => (dir ? (s <= 0 ? A.eye : approach(s)) : (s <= 0 ? A.eye : approach(1 - s)));
      } else {
        const c = curve([A.eye, ...(B.ways || [V.mix(A.eye, B.eye, .5)]), B.eye]);
        path = (s) => c.by(ease(s));
      }
      this.fly = { path, A, B, t0: now, sec: Math.min(sec, 4.5), v0, from, far: Math.min(far, 12000), look: null }; this.here = name; this.near = B.ways ? B : null; return sec;
    }
    if (from === 'home' && name === 'capital') path = (s) => orbit(s); else if (from === 'capital' && name === 'home') path = (s) => orbit(1 - s);
    else if (name === from || far < 900) { const c = curve([A.eye, ...(B.ways || this.near?.ways || [V.mix(A.eye, B.eye, .5)]), B.eye]); path = (s) => c.by(ease(s)); }
    else if (far > 15000) { const k = Math.log(far / 260), P = PLACES[name] || PLACES[from], near = P?.ways[0] && P.to(P.ways[0]), out = !PLACES[name]; const W = (s) => (Math.exp(-k * s) - Math.exp(-k)) / (1 - Math.exp(-k)), up = out ? A.eye : B.eye, dn = out ? B.eye : A.eye, side = V.add(V.sub(near || up, up), [900, 700, 0]); path = (s) => { const x = out ? 1 - s : s, w = W(smooth(0, 1, x) * .55 + x * .45); return V.add(V.add(up, V.sub(dn, up), w), side, 4 * w ** .35 * (1 - w ** .35) * .9); }; }
    else { const a = PLACES[from], b = PLACES[name], P = [A.eye, ...(a ? a.ways.map(a.to) : [])]; if (a?.inside && !b?.inside) P.push(...[...MOUTH].reverse()); if (!a?.inside && b?.inside) P.push(...MOUTH); if (b) P.push(...[...b.ways].reverse().map(b.to)); P.push(B.eye); const c = curve(P); path = (s) => c.by(ease(s)); }
    this.fly = { path, A, B, t0: now, sec, v0, from, far, look: PLACES[name]?.inside && !PLACES[from]?.inside && far < 15000 ? [400, 0, 0] : null }; this.here = name; this.near = B.ways ? B : null; return sec;
  }
  move(t) {
    const dt = Math.max(1e-3, Math.min(.1, t - this.t)); this.t = t; const f = this.fly; if (!f) { this.v = V.mul(this.v, .9); return; } const s = clamp((t - f.t0) / f.sec), P = f.path(s), e = .02, d = V.sub(f.path(Math.min(1, s + e)), f.path(Math.max(0, s - e))), l = V.len(d), T = t - f.t0; const was = this.eye;
    this.eye = V.add(P, f.v0, T * Math.exp(-T * 2.2) * (1 - ease(s))); const u = ease(smooth(0, 1, s)), ahead = smooth(0, .22, s) * (1 - smooth(.55, .97, s)) * (f.far > 900 ? .94 : 0); const A0 = f.A.side || 0; let q = slerp(f.A.q, f.B.q, u);
    if (this.faction === 'exu' && f.from === 'home') { const z = quat(look(V.add(V.unit(V.sub([-19500, 1500, 15000], this.eye)), V.unit(V.sub(EARTH, this.eye)), .95 * Math.sin(Math.PI * clamp((s - .02) / .74)) ** .8), rows(slerp(f.A.q, f.B.q, smooth(0, .7, s)))[1])); q = slerp(slerp(f.A.q, z, ease(clamp(s / .52))), f.B.q, smooth(.75, 1, s)); } else if (ahead > 0 && l > 1e-6 && this.faction === 'exu') { const up = V.unit(V.mix(rows(f.A.q)[1], rows(f.B.q)[1], u)), g = f.look && V.sub(f.look, this.eye), way = this.here === 'home' ? V.mul(d, -1) : g ? V.mix(V.unit(g), V.unit(d), g[0] > 0 ? 1 : smooth(1500, 300, V.len(g))) : d; q = slerp(q, quat(look(way, up)), ahead); }
    this.q = q; this.side = A0 + ((f.B.side || 0) - A0) * u; this.fov = f.A.fov + (f.B.fov - f.A.fov) * u + (this.faction === 'exu' && f.from === 'home' ? 12 * Math.sin(Math.PI * clamp(s * 1.35)) ** 2 : f.far > 900 && f.far < 15000 ? 14 * Math.sin(Math.PI * s) ** 2 : 0); this.v = V.mul(V.sub(this.eye, was), 1 / dt); if (s >= 1) { this.fly = null; this.v = [0, 0, 0]; }
  }
  points(n) {
    if (this.faction !== 'exu') {
      const idx = n.endsWith('s1') || n.endsWith('s3') ? 1 : 0, sp = this.cfg.shipAt[idx], sc = this.facShipScale(idx);
      return [[42, 8, 0], [6, 14, 0], [-22, 10, 12], [-46, 6, 0]].map((q) => V.add(sp, V.mul(q, sc)));
    }
    const [p, k] = n.split(':'), z = NEAR[n];
    if (z?.worldPts) return z.points.map((q) => PLACES[p].to(q));
    const s = this.things[p]?.ships[k]; return s ? z.points.map((q) => V.add(s.world, go(s.R, q))) : [];
  }
  facShipScale(idx) { const key = `s${idx}`, L = this.facMeta?.ships?.[key]?.len || 160; return clamp(160 / Math.max(L, 12), .7, 3.2); }
  spot(p) { const R = this.shown, d = V.sub(p, R.eye), z = -V.dot(d, R.turn[2]); if (z < .1) return null; const t = Math.tan(R.fov * Math.PI / 360) * z, a = this.a.canvas.width / this.a.canvas.height; return [V.dot(d, R.turn[0]) / (t * a) * .5 + .5, .5 - V.dot(d, R.turn[1]) / t * .5, z]; }
  seen() { const f = this.fly, a = f && PLACES[f.from], b = PLACES[this.here]; if (a && f.from !== this.here && (!b || V.len(V.sub(this.eye, a.at)) < V.len(V.sub(this.eye, b.at)))) return f.from; return b ? this.here : null; }

  fill(t, inside, eye) { // ships in their lanes, people, jets, sparks
    for (const k in this.stock) this.stock[k].n = 0; for (const k in this.crew) this.crew[k].n = 0; const lamp = this.lamps, jet = this.jets; lamp.n = jet.n = 0; const put = (c, p, s, q, z) => { const d = c.data, o = c.n * 12; if (o >= d.length) return; d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = s; d[o + 4] = q[0]; d[o + 5] = q[1]; d[o + 6] = q[2]; d[o + 7] = q[3]; d[o + 8] = z; c.n++; };
    const light = (p, r, c, b = 0, z = 0) => { const d = lamp.data, o = lamp.n * 12; if (o >= d.length) return; d.set([...p, r, ...c, b, z, 0, 0, 0], o); lamp.n++; }, streak = (p, w, q, k, c) => { const d = jet.data, o = jet.n * 12; if (o >= d.length) return; d.set([...p, w, ...q, k, ...c, 0], o); jet.n++; };
    for (const l of this.lanes) { if (l.inside !== inside) continue; for (const s of l.ships) { const u = (s.u + t * l.v / l.c.len) % 1, p0 = l.c.by(u), p1 = l.c.by(Math.min(1, u + 30 / l.c.len)), p9 = u + 30 / l.c.len > 1 ? V.add(p0, V.sub(p0, l.c.by(u - 30 / l.c.len))) : p1, f = V.unit(V.sub(p9, p0)), N = nose(f), grow = smooth(0, .02, u) * smooth(1, .98, u), p = V.add(V.add(p0, N[1], s.a), N[2], s.b), z = V.len(V.sub(p, eye)), size = SIZE[s.is]; if (z < size * 1.1) continue; if (z < size * 140) put(this.stock[s.is + (z < size * 7 ? '' : '-far')], p, s.k * grow, quat(N), s.z);
      const back = V.add(p, f, -size * .47 * s.k); light(V.add(p, N[1], size * .11), Math.max(.5, size * .016), [9 * grow, 8 * grow, 6.4 * grow], 1 / (1.1 + s.z), s.z); light(V.add(p, N[2], size * .24), Math.max(.3, size * .009), [.8 * grow, 7 * grow, 3 * grow]); light(V.add(p, N[2], -size * .24), Math.max(.3, size * .009), [8 * grow, .7 * grow, .3 * grow]); const burn = (inside ? .16 : l.v < 60 ? .25 : 1) * grow, jl = size * (inside ? .5 : l.v < 60 ? .5 : 1.7) * (1 + .06 * Math.sin(t * 31 + s.z * 90)); if (l.v > 30) { streak(back, size * .045, V.add(back, f, -jl), 1, [3.2 * burn, 5.6 * burn, 9.5 * burn]); light(back, size * .05, [2.2 * burn, 3.6 * burn, 6 * burn]); } } }
    const n = this.seen(); if (n && this.things[n] && !!PLACES[n].inside === inside && CREW[n]) { const P = PLACES[n], up = P.turn[1]; for (const m of CREW[n]) { if (m.is === 'walk') { const L = V.len(V.sub(m.b, m.a)), T = L / .757 / 1.75 * 1.75, w = 2.5, cyc = ((t + m.o * 3) % (2 * (T + w))), back = cyc > T + w, k = clamp((back ? cyc - T - w : cyc) / T), go1 = k < 1 && k > 0, q = V.mix(m.a, m.b, back ? 1 - k : k), d = V.unit(P.way(V.mul(V.sub(m.b, m.a), back ? -1 : 1))); put(this.crew[`walk${go1 ? Math.floor(((t + m.o) / 1.75 % 1) * 8) : 0}`], P.to(q), 1, quat(nose(d, up)), 0); }
      else if (m.is === 'drift') { const a = t * .06 + m.o, q = V.add(m.p, [Math.cos(a) * m.r, Math.sin(a * 1.3) * m.r * .6, Math.sin(a) * m.r]), d = P.way([-Math.sin(a), .2 * Math.cos(a * 1.3), Math.cos(a)]), w = P.to(q); put(this.crew[`drift${Math.floor((t * .5 + m.o) % 4)}`], w, 1, quat(nose(d, V.unit(V.add(up, P.way([.3, 0, .2]), Math.sin(a * .7 + m.o))))), 0); light(V.add(w, up, 1.75), .05, [9, 8.4, 7]); const h = (t * .37 + m.o) % 1; if (h < .06) for (const e of [-1, 1]) streak(V.add(V.add(w, up, 1.2), V.cross(d, up), e * .2), .03, V.add(V.add(w, up, 1.2 - .8 * Math.sin(h * 52)), V.cross(d, up), e * .55), 1, [2, 2.2, 2.6]); }
      else { const d = P.way(m.d), w = P.to(m.p); put(this.crew[`work${Math.floor((t * 1.6 + m.o) % 4)}`], w, 1, quat(nose(d, up)), 0); light(V.add(w, up, 1.75), .05, [9, 8.4, 7]); if (m.spark) this.sparks(V.add(V.add(w, d, .8), up, 1.1), t + m.o, 26, 3.2, .010, up, streak, light, 1); } }
      if (n === 'yard' && this.things.yard.marks?.cuts) for (const [i, p] of this.things.yard.marks.cuts.entries()) this.sparks(P.to(p), t + i * 7.7, 46, 24, .07, up, streak, light, 9); }
    for (const c of [...Object.values(this.stock), ...Object.values(this.crew)]) if (c.n) c.set(); lamp.fresh = jet.fresh = true;
  }
  berth(n, have, P, t) {
    const l = [];
    if (P.inside) {
      for (const [k, q] of Object.entries(have.ships)) {
        if (k === 'watch' || k === 'fight') l.push({ at: V.add(V.add(q.world, q.R[0], 56), V.add(V.mul(P.turn[1], 36), P.turn[2], 64)), r: 240, c: [.62, .86, 1.18] });
      }
    }
    for (const [k, q] of Object.entries(have.ships)) { const id = `${n}:${k}`, w = this.wake[id] ||= { v: 0, to: 0, t }, dt = clamp(t - w.t, 0, .1); w.t = t; w.v += clamp(w.to - w.v, -dt * 1.4, dt * .9); if (w.v <= .001) continue; const side = V.mul(P.turn[1], 26); for (const [i, x] of [-62, 44].entries()) { const a = smooth(i * .3, i * .3 + .7, w.v); l.push({ at: V.add(V.add(q.world, q.R[0], x), V.add(side, P.turn[2], 26)), r: 95, c: V.mul([.88, .96, 1.08], a * (P.inside ? .32 : .38)) }); } }
    return l.slice(0, 4);
  }
  risers(t) {
    const L = this.lamps, J = this.jets; L.n = J.n = 0; this.rise ||= (() => { const r = dice(311), e = V.unit(V.sub(HOME.eye, EARTH)), R0 = HOME.turn, o = []; for (let i = 0; i < 26; i++) { const a = r() * TAU, b = .12 + .62 * Math.sqrt(r()), p = V.unit(V.add(V.add(e, R0[0], Math.cos(a) * b * 1.15), R0[1], Math.sin(a) * b)), w = r() * TAU, x = V.unit(V.cross(p, R0[1])), y = V.cross(p, x); o.push({ p, d: V.add(V.mul(x, Math.cos(w)), y, Math.sin(w)), u: r(), T: 34 + 30 * r(), down: i % 3 === 2, k: .5 + r() * .8, way: .14 + .16 * r() }); } return o; })();
    const bc = this.cfg.beacon;
    for (const q of this.rise) { const f = (q.u + t / q.T) % 1, at = (g) => { const h = q.down ? 1 - g : g, a = q.way * h ** 1.7, n = V.add(V.mul(q.p, Math.cos(a)), q.d, Math.sin(a)); return V.add(EARTH, n, R_EARTH * (1.004 + .085 * h ** 1.25)); }, p = at(f), g = smooth(0, .06, f) * smooth(1, .9, f), tail = at(Math.max(0, f - (q.down ? .05 : .11))), c = this.faction === 'exu' ? (q.down ? [1, .74, .5] : [.72, .86, 1.1]) : bc; L.data.set([...p, 4600 * q.k, ...V.mul(c, 9 * g), 0, q.u, 0, 0, 0], L.n++ * 12); J.data.set([...p, 3400 * q.k, ...tail, 1, ...V.mul(c, 3.4 * g), 0], J.n++ * 12); }
    L.fresh = J.fresh = true;
  }
  sparks(p, t, n, v, w, up, streak, light, r) {
    const on = smooth(0, .2, t % 5.3) * (1 - smooth(4.1, 4.2, t % 5.3)); if (on <= 0) return; const f = .75 + .5 * Math.abs(Math.sin(t * 47) * Math.sin(t * 29 + 1)); light(p, r * .11, [70 * on * f, 88 * on * f, 120 * on * f]); light(p, r * .6, [.9 * on * f, 1.1 * on * f, 1.6 * on * f]);
    for (let i = 0; i < n; i++) { const life = .5 + .9 * ((i * .618) % 1), b = Math.floor(t / life + i * .37), a = (t / life + i * .37) % 1, z = Math.sin(b * 91.7 + i * 12.9) * 43758.5453, r1 = z - Math.floor(z), r2 = (z * 7.13) % 1, r3 = (z * 3.77) % 1, d = V.unit([Math.cos(r1 * TAU) * (.4 + Math.abs(r2)), .25 + Math.abs(r3), Math.sin(r1 * TAU) * (.4 + Math.abs(r2))]), s = v * (.35 + .65 * Math.abs(r2)) * life, x = 1 - (1 - a) ** 2, y = 1 - (1 - Math.max(0, a - .07)) ** 2, k = on * (1 - a) ** 1.4; streak(V.add(p, d, s * y), w, V.add(p, d, s * x), 0, [26 * k, (15 - 8 * a) * k, (6 - 5 * a) * k]); }
  }
  draw(t) {
    this.move(t);
    const calm = this.calm, [r0, u0, b0] = rows(this.q), a1 = Math.atan(2 * this.side * Math.tan(this.fov * Math.PI / 360) * this.a.canvas.width / this.a.canvas.height), c1 = Math.cos(a1), s1 = Math.sin(a1), R0 = [V.add(V.mul(r0, c1), b0, -s1), u0, V.add(V.mul(b0, c1), r0, s1)], [px, py] = this.pull;
    const isExu = this.faction === 'exu', near = isExu ? (PLACES[this.here] || typeof this.here !== 'string') : this.here === 'bay', sway = this.fly || calm ? 0 : 1;
    this.swing = (this.swing || 0) + (sway - (this.swing || 0)) * .03;
    const g = near ? 1.1 : this.here === 'capital' ? (isExu ? 260 : 28) : 9000, sw = this.swing, eye = V.add(V.add(this.eye, R0[0], (Math.sin(t * .21) * .8 + px * 2.4) * g * sw), R0[1], (Math.sin(t * .17 + 1) * .5 - py * 1.3) * g * sw), turn = R0;
    this.shown = { eye, turn, fov: this.fov };
    const e = V.sub(EARTH, eye), spin = (this.phase ?? 4.71) + t * .0042;
    const s = { eye, turn, fov: this.fov, time: t, earth: V.mul(e, 1 / R_EARTH), sun: SUN, sunc: this.cfg.sunc, air: this.cfg.air, ec: this.cfg.ec, skyMode: this.cfg.skyMode, tilt: TILT, spin, drift: t * .00006, items: [], lamps: [], streaks: [], shades: [null, null], near: 1, far: 2.6e5, ex: 1, black: 1 - this.black, vig: .5, houseCount: 14000 };

    if (!isExu) {
      const away = V.len(eye);
      if (this.ready && away < 4e5) {
        s.near = 2; s.far = 2.6e5;
        const Rcap = rot([0, 1, 0], t * .018);
        s.items.push({ is: 'cap', at: [0, 0, 0], turn: Rcap, plate: 140, dark: 1 });
        s.shades[0] = { at: [0, 0, 0], r: 2200 };
        const [p0, p1] = this.cfg.shipAt, sc0 = this.facShipScale(0), sc1 = this.facShipScale(1);
        const R0s = rot([0, 1, 0], -.55 + Math.sin(t * .12) * .04), R1s = rot([0, 1, 0], -.95 + Math.cos(t * .11) * .04);
        if (this.a.things.s0) s.items.push({ is: 's0', at: p0, turn: R0s, big: sc0, plate: 24, dark: 2 });
        if (this.a.things.s1) s.items.push({ is: 's1', at: p1, turn: R1s, big: sc1, plate: 24, dark: 2 });
        s.lights = [
          { at: V.add(this.cfg.capEye, [320, 420, -400]), r: 3200, c: V.mul(this.cfg.beacon, this.faction === 'asi' ? .85 : .24) },
          { at: V.add(p0, [-40, 70, 90]), r: 220, c: V.mul(this.cfg.beacon, .45) },
          { at: V.add(p1, [40, 70, 90]), r: 220, c: V.mul(this.cfg.beacon, .45) },
        ];
        if (this.here === 'bay') s.shades[1] = { at: this.cfg.bayAim, r: 360 };
      } else {
        s.near = 1e3; s.far = 1e8; this.risers(t); s.lamps.push(this.lamps); s.streaks.push(this.jets);
      }
      this.a.draw(s); return s;
    }

    const inside = this.ready && this.eye[0] < 380 && Math.hypot(this.eye[1], this.eye[2]) < 1500;
    const inMouth = !inside && this.eye[0] < 540 && Math.hypot(this.eye[1], this.eye[2]) < 260;
    const away = V.len(eye);
    if (this.ready && away < 4e6) {
      const n = this.seen(), P = n && PLACES[n], have = n && this.things[n]; this.fill(t, inside, eye); const I = s.items; s.near = clamp(away * .004, .6, 600); s.far = away > 9e4 ? away * 1.5 : 2.6e5;
      const A = SPIN * t;
      if (!inside) {
        const at = V.mul(HUB, -1);
        if (!inMouth) {
          I.push({ is: 'frame', at, plate: 420, dark: 1 });
          for (const [is, k] of [['west', 1], ['east', -1]]) {
            const R = rot([1, 0, 0], k * A), m = [0, 0, -15000 * k];
            I.push({ is, at: V.add(at, V.sub(m, go(R, m))), turn: R, plate: 420, dark: 1 });
            // skin detail on cylinders: no shadow pass needed (macro cylinder already casts shadow), and skip east skin when > 24 km away
            if (k > 0 || away < 24000) for (let j = 0; j < 3; j++) I.push({ is: 'skin', at: [-18300, 0, k > 0 ? 0 : 30000], turn: rot([1, 0, 0], k * A + (j / 3 + .0925) * TAU), plate: 160, dark: 0 });
          }
          s.windows = [{ at: [0, 0, 0], spin: A }, { at: [0, 0, 30000], spin: -A }];
          for (const c of this.cyl) { c.turn = rot([1, 0, 0], c.e * A); s.lamps.push(c); }
          s.lamps.push(this.frame);
          const capVis = away > 7000 || V.dot(V.unit(V.sub([-12000, 0, 0], eye)), V.mul(turn[2], -1)) > .15;
          if (capVis) s.shades[0] = away > 9000 ? { at: [-16000, 0, 15000], r: 36000 } : { at: [-3000, 0, 1000], r: 9000 };
          for (const [i, p] of this.ports.entries()) {
            const d = V.len(V.sub(p.mid, eye));
            if (d < 55000) {
              if (d < 1350 && eye[0] > 520) I.push({ is: 'port', at: p.at, turn: p.turn, plate: 60, dark: 0 });
              else I.push({ is: 'port-far', at: p.at, turn: p.turn, plate: 60, dark: 0 });
              if (d < 26000) s.lamps.push(this.portLamps[i]);
            }
          }
        }
      } else {
        const S = [0, 1, 2].map((k) => { const a = (k / 3 + .2592) * TAU + A; return V.unit([.38, Math.cos(a), Math.sin(a)]); });
        Object.assign(s, { inside: { spin: A }, sun: S[0], s2: S[1], s3: S[2], sunc: [3, 2.6, 2.05], c2: [2.2, 1.5, .88], c3: [.04, .06, .11], air: [0, 0, 0], ec: [0, 0, 0], glow: .5 });
        const deep = smooth(-700, -1100, eye[0]); for (const k of ['sunc', 'c2', 'c3']) s[k] = V.mul(s[k], .04 + .96 * deep); s.glow = 1 - .5 * deep;
      }
      if (inside || (away < 2400 && eye[0] > -200 && Math.hypot(eye[1], eye[2]) < 1200)) {
        for (const [i, p] of this.rings.entries()) { I.push({ is: 'tunnel', ...p, plate: 40, dark: 0 }); s.lamps.push(this.ringLamps[i]); }
        if (!inside && this.mouthRing) s.lamps.push(this.mouthRing);
      }
      if (have && !!P.inside === inside) {
        const hasFar = !!this.a.things[`${n}-far`];
        I.push({ is: n, at: P.at, turn: P.turn, plate: 14, dark: hasFar ? 0 : 2 });
        if (hasFar) I.push({ is: `${n}-far`, at: P.at, turn: P.turn, plate: 14, dark: 2, ghost: true });
        for (const [k, q] of Object.entries(have.ships)) I.push({ is: `${n}-${k}`, at: q.world, turn: q.R, plate: 4, dark: 2, moved: undefined });
        s.lamps.push(this.sets[n]); s.shades[1] = { at: P.at, r: P.sr }; s.lights = this.berth(n, have, P, t);
      }
      for (const [k, c] of Object.entries(this.stock)) if (c.n) I.push({ is: k, copies: c, plate: 30, dark: k.endsWith('-far') ? 0 : 2 });
      for (const [k, c] of Object.entries(this.crew)) if (c.n) I.push({ is: k, copies: c, plate: 0, dark: 0, moved: [.05, .05, .05] });
      s.lamps.push(this.lamps); s.streaks.push(this.jets);
    } else { s.near = 1e3; s.far = 1e8; }
    if (away >= 4e6) { this.risers(t); s.lamps.push(this.lamps); s.streaks.push(this.jets); if (this.ready) { this.starSet ||= { at: [0, 0, 0], n: 1, data: new Float32Array([-15000, 0, 15000, 26000, 6, 5.6, 5, 0, 0, 0, 0, 0]) }; s.lamps.push(this.starSet); } }
    this.a.draw(s); return s;
  }
}
