// The bridge of the Golden Federation: a throne room that goes to war. High and narrow, dark lacquer, one deep red cloth. Steps go up to one seat; the crew sits below the line of the floor on both sides. All light comes from behind the seat, so all shadows are long. Over the heads turns a gold orrery as large as the room: it is the map. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow and to the seat, z = C is the middle, the pits are on both sides
import { S, KIND, lerp, add, mul, sub, unit, cross } from './hub-room-kit.js';
const { PI, sin, cos, abs, min, max, exp } = Math, TAU = PI * 2, C = -1.2, HW = 2.75, SEAT = [4.05, C], TOP = 1.32;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lacquer = S('#2b1c1c', .12, 0, { k: KIND.stone }), floor0 = S('#2a1b1a', .09, 0, { k: KIND.stone }), red = S('#7c1518', .95, 0, { k: KIND.weave }), gold = S('#e0ad4c', .24, 1), old = S('#c49038', .32, 1), lit = (e, c = '#e8b04c') => S(c, 1, 0, { e, w: 0, k: KIND.lamp, f: (p, q) => { const x = .30 + .70 * smooth(-1.5, 4.5, p[0] + .5 * sin(p[2] * 2 + p[1])); return q.map((v) => v * x); } }) /* gold that has caught the light: a room so dark has nothing to show in a mirror */, sun = (w, e = 2.6) => S('#ffd9a0', 1, 0, { e, w, k: KIND.lamp });
// the hall: two walls that lean in and meet far over the heads, cut into tall folds with an edge of gold
function hall(f) {
  const Y = (v) => -1.0 + 7.6 * v, fold = (x) => { const e = (x + 40) / 1.55 % 1; return .34 * (e < .82 ? e / .82 : (1 - e) / .18); }, wall = (x, y, s) => { const k = max(0, y - 1.2) / 5.4; return [x, y, C + s * (HW + .22 - fold(x) * (1 - .5 * k) - 2.35 * k ** 2.1)]; };
  // corners just at the folds
  const X = []; for (let i = -5; i <= 4; i++) { const a = i * 1.55 - 40 % 1.55 + .3; for (const e of [0, .41, .82]) X.push(-40 + 1.55 * (Math.floor((a + 40) / 1.55) + e)); } X.sort((p, q) => p - q); const xs = X.filter((x) => x > -6.9 && x < 6.6), m = xs.length - 1, at = (u) => { const i = min(m - 1, u * m | 0); return lerp(xs[i], xs[i + 1], u * m - i); };
  for (const s of [-1, 1]) { f.skin((u, v) => wall(at(s < 0 ? u : 1 - u), Y(v), s), m, 26, lacquer, { dense: 20 });
    for (let i = 0; i < m; i++) if (fold((xs[i] + xs[i + 1]) / 2) > .2 && fold(xs[i + 1]) > .33) { const x = xs[i + 1]; f.tube(Array.from({ length: 16 }, (_, j) => { const p = wall(x, Y(j / 15 * .985), s); return [p[0], p[1], p[2] - s * .004]; }), .011, lit(.30), { n: 5, k: 1, soft: false }); } }
  // the end wall behind the seat: a tall cut of light, as high as the room, between two leaves of lacquer
  for (const s of [-1, 1]) f.skin((u, v) => { const k = s < 0 ? u : 1 - u, y = Y(v), z = C + s * lerp(HW + .4, .44 - .30 * smooth(1.5, 6, y), k); return [6.1 - .55 * k ** 1.5, y, z]; }, 8, 20, lacquer, { dense: 20 });
  for (const s of [-1, 1]) f.tube(Array.from({ length: 14 }, (_, j) => { const y = Y(j / 13); return [5.545, y, C + s * (.44 - .30 * smooth(1.5, 6, y))]; }), .014, gold, { n: 5, k: 1, soft: false });
  f.quad([6.35, .1, C - .75], [6.35, .1, C + .75], [6.35, 6.6, C + .75], [6.35, 6.6, C - .75], sun(30, 2.3));
}
// the floor: a causeway between two pits, then the steps. Each step is one slab that hangs a hand over the next
const STEP = [[1.55, .33, 1.70], [2.10, .66, 1.45], [2.65, .99, 1.22], [3.15, TOP, 1.02]], PIT = [-3.1, 1.5];
function ground(f) {
  f.box(-.35, -.55, C, 13.3, 1.10, 1.70, floor0, { b: .02, e: old }); for (const s of [-1, 1]) { const z = C + s * 1.90; f.box(-4.95, -.55, z, 3.7, 1.1, 2.1, floor0); f.box(3.95, -.55, z, 4.9, 1.1, 2.1, floor0); f.box(-.8, -1.0, z, 4.65, .1, 2.1, S('#2c1a1a', .3, 0, { k: KIND.stone })); f.box(-.8, -.5, C + s * 2.93, 4.6, 1.0, .1, lacquer);
    // the desk of the crew: one long lip of lacquer in front of all of them, with a line of low light under it
    // a place for each: between two of them four steps go down
    for (const [cx, q] of CREW) if (q === s) f.skin((u, v) => { const x = cx + lerp(-.62, .26, s < 0 ? u : 1 - u), a = v * PI; return [x, -.36 + .05 * sin(a) + .10 * v, C + s * (.86 + .34 * (1 - v) + .02)]; }, 6, 6, { ...lacquer, r: .16 }, { dense: 0, two: true });
    for (const [cx, q] of CREW) if (q === s) for (let i = 0; i < 4; i++) f.box(cx + .56, -.95 * smooth(.85, 1.55, .94 + i * .175) - .27, z - s * 1.05 + s * (.09 + i * .175), .46, .56, .175, floor0, { b: .008, e: old }); f.box(-.8, -.42, C + s * .872, 4.4, .012, .012, sun(8, 1.8)); }
  STEP.forEach(([x, y, w], i) => { const x1 = 5.6; f.box((x + x1) / 2, y - .045, C, x1 - x, .09, w * 2, floor0, { b: .012, e: gold }); f.box((x + .16 + x1) / 2, y - .21, C, x1 - x - .16, .24, w * 2 - .3, lacquer); if (!i) return; });
  // the red cloth: it comes from the seat over the steps and along the causeway. The way of all who were called here is worn into it
  const K = [[3.75, TOP + .022], [3.095, TOP + .022], [3.095, 1.014], [2.595, 1.014], [2.595, .684], [2.045, .684], [2.045, .354], [1.495, .354], [1.495, .018], [-6.4, .018]], P = [K[0]], R = .055; // it lies soft over each edge
  for (let i = 1; i < K.length - 1; i++) { const [a, b, c] = [K[i - 1], K[i], K[i + 1]], to = (p) => { const l = Math.hypot(p[0] - b[0], p[1] - b[1]); return [b[0] + (p[0] - b[0]) / l * R, b[1] + (p[1] - b[1]) / l * R]; }, p = to(a), q = to(c); for (let j = 0; j <= 4; j++) { const t = j / 4; P.push([0, 1].map((k) => (1 - t) ** 2 * p[k] + 2 * t * (1 - t) * b[k] + t * t * q[k])); } }
  for (let j = 1; j <= 8; j++) P.push([lerp(1.44, -6.4, j / 8), .018]); const way = [0]; for (let i = 1; i < P.length; i++) way.push(way[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const n = P.length - 1, long = way[n], on = (u) => { const l = min(1, max(0, u)) * long; let i = 0; while (i < n - 1 && way[i + 1] < l) i++; const e = (l - way[i]) / (way[i + 1] - way[i]); return P[i].map((a, k) => lerp(a, P[i + 1][k], e)); };
  f.skin((u, v) => { const q = on(u), z = (v - .5) * .92; return [q[0], q[1], C + z]; }, 120, 6, { ...red, f: (p, c) => { const k = exp(-(((p[2] - C) / .17) ** 2)) * (p[0] < 3 ? .5 : .1); return c.map((q, i) => q * (1 - k * .45) + [.03, .018, .014][i] * k); } }, { dense: 30 });
}
// the seat: a single leaf of lacquer that comes up out of the floor, bends to carry the body and ends high over the head
function throne(f) { f.at([SEAT[0], TOP, SEAT[1]], (g) => { const L = [[-.36, .0], [-.35, .24], [-.26, .43], [-.05, .43], [.20, .47], [.33, .85], [.42, 1.35], [.60, 2.0], [.95, 2.75]], n = L.length - 1, at = (v) => { const k = v * n, i = min(n - 1, k | 0), e = k - i, c = (j, q) => L[max(0, min(n, j))][q]; return [0, 1].map((q) => .5 * (2 * c(i, q) + (c(i + 1, q) - c(i - 1, q)) * e + (2 * c(i - 1, q) - 5 * c(i, q) + 4 * c(i + 1, q) - c(i + 2, q)) * e * e + (3 * c(i, q) - c(i - 1, q) - 3 * c(i + 1, q) + c(i + 2, q)) * e ** 3)); }, W = (v) => .40 + .07 * sin(v * PI) - .36 * smooth(.62, 1, v), P = (u, v, d) => { const [x, y] = at(v), z = (2 * u - 1) * W(v), a = at(min(1, v + .01)), b = at(max(0, v - .01)), t = unit([a[0] - b[0], a[1] - b[1], 0]), k = d + .05 * (2 * u - 1) ** 4; return [x - t[1] * k, y + t[0] * k, z]; };
  g.skin((u, v) => P(1 - u, v, 0), 12, 44, { ...red, k: KIND.stone, r: .18 }, { dense: 0, other: true }); g.skin((u, v) => P(u, v, -.05), 12, 44, lacquer, { dense: 0, other: true }); for (const s of [0, 1]) g.tube(Array.from({ length: 30 }, (_, i) => P(s, i / 29, -.02)), .020, gold, { n: 7, k: 1 });
  for (const s of [-1, 1]) g.skin((u, v) => { const a = u * TAU; return [lerp(.30, -.42, v), .70 + .02 * sin(v * PI) + sin(a) * .022, s * (.36 + .03 * v) + cos(a) * .055]; }, 10, 8, lacquer, { dense: 0, wrap: true, two: true }); }); }
// ---------- the orrery: rings of gold round one sun, tilted, over all heads. Each world is a stone, each ship a needle
const MID = [1.9, 3.72, C];
function orrery(f) {
  const ringAt = (r, tx, tz) => { const u = unit([cos(tz), sin(tz), 0]), v = unit(cross([0, 1, 0], u)), w = unit(add(mul(v, cos(tx)), mul(cross(u, v), -sin(tx)))); return (a) => add(MID, add(mul(u, cos(a) * r), mul(w, sin(a) * r))); };
  const ball = (p, r, s, n = 18) => f.at(p, (q) => q.turn(Array.from({ length: 11 }, (_, i) => [-cos(i / 10 * PI) * r, sin(i / 10 * PI) * r]), s, { n }));
  const R = [[.62, .20, .10, .012], [.98, -.16, -.14, .015], [1.36, .24, .20, .018], [1.72, -.10, -.10, .020], [2.02, .30, .05, .024]], G = R.map(([r, a, b, w], i) => { const g = ringAt(r, a, b), n = 40 + i * 10; f.skin((u, v) => { const t = u * TAU, q = v * TAU, c = g(t), o = unit(sub(c, MID)); return add(c, [o[0] * cos(q) * w * 1.9, o[1] * cos(q) * w * 1.9 + sin(q) * w * .55, o[2] * cos(q) * w * 1.9]); }, n, 7, lit(i % 2 ? .62 : .85), { dense: 0, wrap: true, other: true }); return g; });
  ball(MID, .20, S('#ffcf80', 1, 0, { e: 2.4, w: 13, k: KIND.lamp }), 24); const st = (c, r = .12) => S(c, r, 0, { k: KIND.stone });
  [[0, 2.4, .050, '#9a8b7c'], [1, 4.4, .085, '#5b7f94'], [2, 3.5, .135, '#a5643a'], [3, 5.3, .10, '#c7b48c'], [4, 2.75, .19, '#6d2a22'], [4, 5.0, .07, '#8c94a0'], [2, .7, .045, '#8a8f7c']].forEach(([i, a, r, c]) => { const p = G[i](a); ball(p, r, st(c), 20); f.at(p, (q) => q.turn([[-.008, r * 1.22], [0, r * 1.30], [.008, r * 1.22], [0, r * 1.20], [-.008, r * 1.22]], gold, { n: 24 }), { rx: .4, rz: .3 }); });
  for (const [i, a, l] of [[3, 3.6, .30], [3, 3.78, .20], [3, 3.45, .18], [4, 3.9, .24], [4, 4.05, .16], [1, 1.2, .16]]) { const p = G[i](a), q = G[i](a + l / R[i][0]); f.rod(add(p, [0, .06, 0]), add(q, [0, .06, 0]), .020, gold, { n: 6, r2: .002 }); }
  // the axis on which all of it turns: one line from the roof
  f.tube([[MID[0], 6.4, C], [MID[0], 4.24, C]], (e) => .012 + .02 * (1 - e) ** 3, old, { n: 6, k: 2, soft: false });
}
const crew = (x, s) => ({ p: [x, C + s * 1.62], yaw: s * PI / 2, do: 'seat', o: { y: .43, from: s * PI / 2, lean: .10 } });
function stools(f) { for (const [x, s] of CREW) f.at([x, -.95, C + s * 1.66], (g) => g.skin((u, v) => { const a = u * TAU, r = v < .5 ? .15 + .10 * (v * 2) ** 3 : lerp(.25, .01, (v - .5) * 2), y = v < .5 ? .40 * v * 2 : .40 + .03 * sin((v - .5) * PI); return [cos(a) * r, y, sin(a) * r]; }, 16, 10, red, { dense: 0, wrap: true })); }
const CREW = [[-2.35, -1], [-.95, -1], [.45, -1], [-1.65, 1], [-.1, 1]];
// how high the ground is: the pits, their steps, and the steps to the seat
const floor = (x, z) => { const d = abs(z - C); if (d > .85 && x > PIT[0] && x < PIT[1]) return -.95 * smooth(.85, 1.55, d); let y = 0, was = 0; for (const [a, h] of STEP) { y += (h - was) * smooth(a - .16, a + .04, x); was = h; } return y; };
export const room = { wait: [], floor, dress: [4, '#1b1416', '#7a1417', '#c8923a', .66],
  L: 12, H: 6.6, W: 4.4, F: 2, door: { x: -1, z: C }, aisle: C, tone: 'dark', rest: -1, open: .2, seed: 14, dense: 26,
  eye: [-4.6, 1.66, C + .42], look: [1.6, 2.02, C - .22], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [0, 0, 0], gain: 20, age: 0,
  probe: [-.4, 1.9, C], box: [[-6.6, 0, C - 2.7], [6.1, 6.2, C + 2.7]], air: { thick: .022, mist: [.040, .024, .015], lamps: [{ at: [5.9, 2.6, C], c: [5, 3.6, 2.1] }] },
  lamps: [[4.6, 3.6, C], [1.9, 3.5, C]], people: { spot: 26, glow: 2, fill: .5, tones: ['#ffd7a0', '#ffcf90'] },
  posts: [{ p: [SEAT[0] - .02, SEAT[1]], yaw: PI, do: 'seat', o: { y: .47, arms: 1, from: 0, lean: -.14 } }, ...CREW.map(([x, s]) => crew(x, s)), { p: [2.36, C - .92], yaw: PI + .12, do: 'look' }, { p: [1.80, C + 1.12], yaw: PI - .5, do: 'look' }],
  build: [hall, ground, throne, orrery, stools],
};
