// The bridge of the Extrasolar Union: a good workshop at the end of the day. A ring of wood with no first place; it was grown to its form, not cut. It holds a bowl of sand, and the sand builds the map. A true window goes from side to side, and a low sun shines in. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow and to the window, the middle of the ring is [CX, CZ]
import { S, KIND, lerp } from './hub-room-kit.js';
import { reach } from './hub-room-things.js';
const { PI, sin, cos, abs, min, max, sqrt, hypot, exp, atan2 } = Math, TAU = PI * 2, CX = 1.15, CZ = -1.45, RI = .98, RO = 1.30, TOP = .93, AISLE = -3.35;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, hash = (a, b) => { const x = sin(a * 127.1 + b * 311.7) * 43758.5; return x - Math.floor(x); };
// wood is not the same in all places. The years themselves are drawn by the page (KIND.wood)
const years = (c, a, b, k = 1) => { const q = b * 3 + 1.6 * sin(a * 1.1 + b * 2), n = .5 + .5 * sin(q), m = .5 + .5 * sin(q * 2.7 + a); return c.map((x) => x * (.93 + .08 * n + .05 * m * k)); };
const oak = (r = .42) => S('#c39a68', r, 0, { k: KIND.wood }), dark = S('#80603f', .38, 0, { k: KIND.wood }), sand = S('#e2cda2', .96, .10, { k: KIND.stone }), wool = (c) => S(c, 1, 0, { k: KIND.weave }), steel = S('#b7b2a6', .28, 1), clay = S('#94705c', .7, .2, { k: KIND.stone });
// the hull of the room: ribs of wood that come out of the floor, bend over the heads and go down on the other side, and boards between them
const half = (x) => 3.55 - .035 * (x - .4) ** 2 - .9 * smooth(3.2, 6, x) * .4, ZM = -1.5;
const shell = (x, t) => { const w = half(x), a = t * PI, y = 3.05 * sin(a) ** .62, z = ZM + w * Math.sign(cos(a)) * abs(cos(a)) ** .72; return [x, y, z]; };
const ALONG = [0]; for (let i = 1; i <= 36; i++) { const a = shell(0, (i - 1) / 36), b = shell(0, i / 36); ALONG.push(ALONG[i - 1] + hypot(b[1] - a[1], b[2] - a[2])); } // metres round the hull, for the years of the wood
const BOARD = [.86, .93, 1, 1.06, 1.12].map((k) => ({ ...oak(.5), f: (p, c) => years(c, p[0], p[1] * .5 + p[2] * .35).map((x) => x * k) })); // no two boards are alike
function hull(f) {
  f.skin((u, v) => shell(lerp(-6.4, 4.9, u), v), 34, 36, { ...oak(.5), f: (p, c) => years(c, p[0], p[1] * .5 + p[2] * .35) }, { dense: 18, other: true, pu: (u, v) => [u * 11.3, ALONG[Math.round(v * 36)]], tint: (i, j) => { const k = hash(Math.floor(j / 2), Math.floor((i + (Math.floor(j / 2) % 3) * 5) / 13)); return BOARD[Math.floor(k * 5)]; } });
  for (let i = 0; i < 8; i++) { const x0 = -5.6 + i * 1.42, P = Array.from({ length: 25 }, (_, k) => { const v = k / 24, p = shell(x0 + .22 * sin(v * PI) * (i % 2 ? 1 : .6), v); const n = [0, (p[1] - 1.2) * .035, (p[2] - ZM) * .025]; return [p[0], p[1] - n[1], p[2] - n[2]]; }); f.tube(P, (e) => .055 + .085 * abs(2 * e - 1) ** 5 + .012 * sin(e * 17 + i), { ...dark, f: (p, c) => years(c, p[1] + p[2], p[0] * 2) }, { n: 8, k: 1, soft: false }); }
  // the floor: wide boards, worn pale where people walk round the ring
  for (let i = 0; i < 17; i++) { const z = 2.1 - i * .43, m = { ...oak(.40), f: (p, c) => { const d = hypot(p[0] - CX, p[2] - CZ), w = .32 * exp(-(((d - 1.85) / .35) ** 2)) + .22 * exp(-(((p[2] - AISLE) / .3) ** 2)); return years(c, p[0], p[2] * .8 + i).map((q, k) => q * (.55 + .30 * hash(i, 4)) * (1 + w) + w * [.05, .04, .025][k]); } }; f.sheet((u, v) => [lerp(-6.6, 5.0, u), 0, z - .43 * v + .004 * (v - .5)], 46, 1, m); }
}
// ---------- the window: one pane from side to side, and what stands outside: a world at evening, the sun low over its edge
const SUN = [30, 1.95, 3.4];
function world(f) {
  const X = 13, air = (y, z) => { const d = y - (.62 - .012 * (z - 2) ** 2) /* the edge of the world */, s = hypot(y - 1.9, z - .55); if (d < 0) { const l = exp(d * 1.1), b = .5 + .5 * sin(y * 9 + z * 2.2 + 1.5 * sin(z * 1.3)); return [.30 * l + .07 * b * l, .15 * l + .05 * b * l, .11 * l + .05 * b]; } const h = exp(-d * 1.5), g = exp(-s * .55); return [.09 + 1.05 * h + .9 * g, .09 + .50 * h + .52 * g, .16 + .20 * h + .22 * g]; };
  f.sheet((u, v) => [X, lerp(-5, 7.5, v ** 1.0), lerp(-11, 9, u)], 30, 26, S('#ffffff', 1, 0, { e: .95, w: 5, k: KIND.lamp, f: (p) => air(p[1], p[2]) }));
  f.at([X - .2, 1.90, .55], (g) => { for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, b = (i + 1) / 26 * TAU, r = .40; g.tri([[0, 0, 0], [0, r * sin(a), r * cos(a)], [0, r * sin(b), r * cos(b)]].map((v) => g.p(v)), [0, 1, 2].map(() => [-1, 0, 0]), S('#fff0cc', 1, 0, { e: 4, w: 0, k: KIND.lamp })); } });
  // the light of the sun itself: small and strong, so that the shadows are long
  f.quad([9.0, 3.1, -.1], [9.0, 3.1, -1.0], [9.0, 4.0, -1.0], [9.0, 4.0, -.1], S('#fff1e0', 1, 0, { e: 0.001, w: 300, k: KIND.lamp }));
}
function pane(f) { // the frame: wood that grew round the opening like a lip round a mouth, and a bench of the same piece under it
  const Z0 = 1.55, Z1 = -4.6, xAt = (z) => 4.55 - .10 * (z - ZM) ** 2 * .5, lip = (v, up) => { const z = lerp(Z0, Z1, v), e = sin(PI * v) ** .35; return [xAt(z), up ? lerp(1.5, 2.45, e) : lerp(1.3, .80, e), z]; };
  const loop = [...Array.from({ length: 22 }, (_, i) => lip(i / 21, true)), ...Array.from({ length: 22 }, (_, i) => lip(1 - i / 21, false))]; loop.push(loop[0], loop[1]); f.tube(loop, (e) => .075 + .018 * sin(e * 40), { ...oak(.3), f: (p, c) => years(c, p[2], p[1] * 2) }, { n: 9, k: 2 });
  for (const up of [0, 1]) f.sheet((u, v) => { const p = lip(up ? 1 - u : u, up), y = up ? lerp(p[1], 3.2, v) : lerp(p[1], 0, v); return [p[0] + .02 + (up ? -.5 * v ** 2 : .10 * v), y, p[2]]; }, 26, 5, { ...oak(.45), f: (p, c) => years(c, p[2], p[1]) }, { two: true });
  f.skin((u, v) => { const z = lerp(.95, -4.1, u), k = v * PI * .9, x = xAt(z); return [x - .02 - .52 * sin(min(PI / 2, k)) - (k > PI / 2 ? -.16 * (1 - cos(k - PI / 2)) : 0), v < .5 ? .46 - .02 * sin(v * TAU) : lerp(.46, .0, (v - .5) * 2), z]; }, 30, 14, { ...oak(.34), f: (p, c) => years(c, p[2], p[0] * 1.5) }, { dense: 0, two: true });
  // wool on the bench, and a blanket that somebody left there
  f.skin((u, v) => { const z = lerp(.80, -3.95, u), x = xAt(z); return [lerp(x - .06, x - .50, v), .475 + .075 * (sin(PI * v) * sin(PI * u) ** .2) ** .4 - .012 * cos(u * TAU * 6), z]; }, 40, 8, { ...wool('#8a5a4a'), f: (p, c) => c.map((q, i) => q * (abs(((p[2] * 1.7 + 40) % 1) - .5) < .12 ? [1.6, 2.6, 2.2][i] : 1)) }, { dense: 0, two: true });
  f.skin((u, v) => { const z = -2.65 - .62 * u, x = xAt(z), t = v * 1.15; return [t < .55 ? x - .02 - t : x - .57 - .03 * sin(u * 16), (t < .55 ? .575 : .575 - (t - .55) * .75) + .012 * sin(u * 16 + t * 3), z + .02 * sin(t * 6)]; }, 18, 20, { ...wool('#d8ceb8'), f: (p, c) => c.map((q, i) => q * (((p[2] * 9 + 90) % 1) < .22 ? [.32, .42, .55][i] : 1)) }, { dense: 0, two: true });
}
// ---------- the ring: a closed branch as thick as a body, on roots that go into the floor. No place on it is the first
function ring(f) {
  const wob = (a) => .035 * sin(a * 3 + 1) + .02 * sin(a * 5), g = (u, v) => { const a = u * TAU, t = v * TAU, w = (RO - RI) / 2, r = (RO + RI) / 2 + wob(a), c = cos(t), s = sin(t); return [CX + cos(a) * (r + w * Math.sign(c) * abs(c) ** .7), TOP - .085 + .085 * Math.sign(s) * abs(s) ** .62 - .02 * (s < 0 ? -s * (1 + sin(a * 4)) : 0), CZ + sin(a) * (r + w * Math.sign(c) * abs(c) ** .7)]; };
  f.skin(g, 84, 18, { ...oak(.22), f: (p, c) => { const a = atan2(p[2] - CZ, p[0] - CX), r = hypot(p[0] - CX, p[2] - CZ), w = .16 * max(0, sin(a * 5 + .5)) * smooth(.9, .94, p[1]); return years(c, a * 1.2, r * 1.4 + p[1]).map((q) => q * (1.05 + w)); } }, { dense: 0, wrap: true, other: true });
  // it stands on its own stem, wide and folded like the foot of an old tree
  f.skin((u, v) => { const a = u * TAU, R = [[.0, .92], [.10, .74], [.30, .60], [.52, .66], [.70, .86], [.84, 1.16]], k = v * 5, i = min(4, k | 0), e = k - i, q = (j, c) => R[max(0, min(5, j))][c], [y, r] = [0, 1].map((c) => .5 * (2 * q(i, c) + (q(i + 1, c) - q(i - 1, c)) * e + (2 * q(i - 1, c) - 5 * q(i, c) + 4 * q(i + 1, c) - q(i + 2, c)) * e * e + (3 * q(i, c) - q(i - 1, c) - 3 * q(i + 1, c) + q(i + 2, c)) * e ** 3)), b = a + .35 * v, w = 1 + (.20 * (1 - v) ** 2 + .07) * (abs(sin(b * 3.5)) ** .7 - .5) * 1.4 * (1 - v ** 6) ; return [CX + cos(a) * r * w, y - .01, CZ + sin(a) * r * w]; }, 70, 16, { ...oak(.34), f: (p, c) => { const a = atan2(p[2] - CZ, p[0] - CX); return years(c, p[1] * 1.4, a * 1.6); } }, { dense: 0, wrap: true, other: true });
  // the bowl under the sand: honest metal, hammered
  f.skin((u, v) => { const a = u * TAU, r = lerp(.02, RI + .03, v); return [CX + cos(a) * r, .52 + .34 * (r / RI) ** 2.4 + .004 * sin(a * 24) * sin(r * 40), CZ + sin(a) * r]; }, 48, 10, steel, { dense: 0, wrap: true });
}
// the sand stands up into the map: two worlds, the ways round them raked by the ring, the ships as small dunes with a sharp back
const SHIPS = [[-.42, .30, .9, .17], [-.56, .12, .9, .12], [-.30, .50, .9, .12], [.50, -.38, 3.6, .14], [.62, -.18, 3.6, .11], [.14, .64, .4, .10]];
const dune = (x, z) => { const r = hypot(x, z), d = hypot(x + .10, z + .16), e = hypot(x - .48, z - .34); let h = .012 * sin(x * 5 + 1) * sin(z * 4); h += d < .30 ? sqrt(.30 ** 2 - d * d) * 1.02 : .040 * exp(-(d - .30) * 9); h += e < .12 ? sqrt(.0144 - e * e) * 1.05 : 0; if (d > .32) h += .0065 * sin(d * 105) * smooth(.32, .36, d) * smooth(.95, .80, r) * smooth(.13, .17, e); for (const [a, b, t, l] of SHIPS) { const c = cos(t), s = sin(t), u = (x - a) * c + (z - b) * s, w = -(x - a) * s + (z - b) * c, q = max(0, 1 - abs(u) / l); h += .95 * l * q ** .8 * max(0, 1 - abs(w) / (.30 * l * (.35 + q))) ** 1.2 * .55; } return h + .035 * smooth(.80, .98, r); };
function grains(f) {
  f.skin((u, v) => { const a = u * TAU, r = (RI - .005) * v ** .9; return [CX + cos(a) * r, TOP - .115 + dune(cos(a) * r, sin(a) * r), CZ + sin(a) * r]; }, 84, 40, { ...sand, f: (p, c) => c.map((q) => q * (.86 + .22 * hash(p[0] * 91, p[2] * 57))) }, { dense: 0, wrap: true });
  // a thread of sand that falls from a hand and builds the next hill
  for (let i = 0; i < 300; i++) { const t = f.r(), p = [HAND[0] + f.rand(-.007, .007) * (1 + t), lerp(HAND[1] - .03, TOP - .07, t ** .8), HAND[2] + f.rand(-.007, .007) * (1 + t)], s = .0036, n = [-.95, .3, .1]; f.tri([[p[0], p[1] - s, p[2] - s], [p[0], p[1] - s, p[2] + s], [p[0], p[1] + s, p[2]]], [n, n, n], S('#e6c890', .9)); }
}
const HAND = [CX + .80, 1.17, CZ + .02];
// what stays in a workshop: bowls of sand of other colours in a shelf that grew out of the wall, a coat of wool, a small tree
function kept(f) {
  for (const [y, x0, x1] of [[1.05, .2, 3.7], [1.58, .7, 3.3]]) f.skin((u, v) => { const x = lerp(x0, x1, u), t = v * TAU, k = sin(PI * u) ** .3, w = shell(x, y > 1.3 ? .865 : .915); return [x, y + .028 * sin(t) * (.5 + .5 * k), w[2] + .13 + (.17 * k) * cos(t)]; }, 26, 10, { ...oak(.3), f: (p, c) => years(c, p[0], p[2] * 2) }, { dense: 0, wrap: true, two: true });
  [[.7, 1.08, .13, '#7a5444'], [1.2, 1.08, .10, '#3d5560'], [1.62, 1.08, .15, '#c7a56b'], [2.35, 1.08, .12, '#8a8f86'], [2.95, 1.08, .15, '#50342a'], [1.2, 1.61, .11, '#d7cdb9'], [1.75, 1.61, .09, '#6c7a4e'], [2.5, 1.61, .13, '#a2573a']].forEach(([x, y, r, c], i) => { const z = shell(x, y > 1.3 ? .865 : .915)[2] + .15; f.at([x, y, z], (g) => { g.turn([[0, 0], [0, r * .45], [r * .30, r * .82], [r * .78, r], [r * .80, r * .94], [r * .62, r * .86]], i % 3 === 1 ? steel : clay, { n: 18 }); g.turn([[r * .62, r * .87], [r * .74, r * .5], [r * .95, 0]], { ...sand, c }, { n: 14 }); }); });
  // the tree
  f.at([3.45, 0, .62], (g) => { g.turn([[0, 0], [0, .20], [.16, .27], [.34, .28], [.35, .25], [.31, .24], [.31, 0]], clay, { n: 22 }); const T = [[0, .3, 0], [-.05, .8, .03], [.04, 1.25, -.04], [-.06, 1.7, .0]]; g.tube(T, (e) => .032 - .018 * e, { ...dark }, { n: 7, k: 4 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1.05 + i * .085, r = .42 - .022 * i, p = [-.02, y, 0], q = [cos(a) * r, y + .22, sin(a) * r]; g.tube([p, [q[0] * .5, y + .16, q[2] * .5], q], (e) => .011 - .007 * e, dark, { n: 5, k: 3 }); for (let j = 0; j < 13; j++) { const t = .35 + .65 * f.r(), c = [q[0] * t + f.rand(-.09, .09), y + .20 * t + f.rand(-.05, .09), q[2] * t + f.rand(-.09, .09)], b = f.rand(0, TAU), l = f.rand(.13, .22), e = [cos(b) * l, f.rand(-.05, .02), sin(b) * l], w = [-sin(b) * l * .24, 0, cos(b) * l * .24], n = [0, 1, 0], m = S(j % 5 ? '#66763a' : '#a58a3a', .5, 0, { k: KIND.blade }), P = [c, c.map((x, k) => x + e[k] * .5 + w[k]), c.map((x, k) => x + e[k]), c.map((x, k) => x + e[k] * .5 - w[k])].map((v) => g.p(v)), U = [[0, 0], [.5, .9], [1, 0], [.5, -.9]]; for (const o of [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]]) g.tri(o.map((i) => P[i]), [n, n, n], m, o.map((i) => U[i]), null, [-1, .5]); } } });
}
const round = (a, d, look, right, left, o = {}) => { const x = CX + cos(a) * d, z = CZ + sin(a) * d, yaw = atan2(sin(a), -cos(a)); return reach(x, z, yaw, 'desk', right, left, look, o); }, rim = (a, r = 1.17) => [CX + cos(a) * r, TOP + .045, CZ + sin(a) * r];
export const room = { wait: [], dress: [5, '#6b4a40', '#4a4a44', '#a99c84', .96],
  L: 12, H: 3.1, W: 5, F: 2, door: { x: -1, z: AISLE }, aisle: AISLE, tone: 'light', rest: -1, open: 1.4, seed: 26, dense: 30,
  eye: [-4.05, 1.66, -.15], look: [1.4, 1.28, -1.72], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [.10, .07, .05], gain: 17, age: 0,
  probe: [CX - .9, 1.45, CZ], box: [[-6, 0, -5], [4.6, 3, 2]], air: { thick: .016, mist: [.10, .062, .034], lamps: [] },
  lamps: [[3.6, 2.2, -.6], [-1.2, 2.6, -1.4]], people: { spot: 22, glow: 1.8, fill: .55, tones: ['#ffcf98', '#ffdcb4'] },
  posts: [round(-2.88, 1.68, [CX - .1, 1.0, CZ - .1], rim(-2.73), rim(-3.03)), round(-1.62, 1.66, [CX + .3, 1.0, CZ + .1], rim(-1.49), rim(-1.75)), round(.26, 1.70, [HAND[0] - .1, 1.0, HAND[2]], rim(.40), HAND, { grip: .5 }), round(-.85, 1.66, [CX, 1.05, CZ], rim(-.72), rim(-.98)), { p: [3.92, -2.35], yaw: PI - .15, do: 'seat', o: { y: .545, step: .51, from: 0, lean: .06 } }],
  build: [hull, world, pane, ring, grains, kept],
};
