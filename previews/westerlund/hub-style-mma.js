// The bridge of Perdition's Reach: the inside of something that lives. Ribs of bone, and a skin between them that breathes, with warm light behind it. The pilot lies in a cradle that hangs on tendons. On the port side a ring of bone holds a skin like a drum, and the space outside pushes against it from behind: worlds and ships as large shapes that a hand can feel. Clean, no blood. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow, the keel is z = C, the drum is at -z. No lamp is in the room: all light comes through the skin
import { S, KIND, lerp, sub, add, mul, unit, cross, dot } from './hub-room-kit.js';
import { reach } from './hub-room-things.js';
const { PI, sin, cos, abs, min, max, sqrt, hypot, exp, atan2, floor: down } = Math, TAU = PI * 2, C = -1.2, X0 = -6.6, BAY = 1.62, N = 7, XB = X0 + BAY * N, RX = .55, RY = 1.92, RA = 2.30, RB = 1.56; // XB: the end of the room. RX, RY, RA, RB: middle and half sizes of the ring
const bone = S('#ece7dc', .38, .26, { k: KIND.stone }), keel = S('#cdc6b8', .22, .20, { k: KIND.stone }), skin = S('#e4cdbf', .40, .8, { k: KIND.skin }), drum = S('#ead8c8', .34, .35, { k: KIND.skin }), sinew = S('#ddd3c2', .28, .2, { k: KIND.stone }), dark = S('#3a2a24', .8), sun = (w, c = '#ffeedd') => S(c, 1, 0, { e: 1, w, k: KIND.lamp });
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// the line of a rib: t from the keel (0) to the spine (1), s: side. No two are the same
const swell = (a) => (a < 0 ? [-1.88 * abs(sin(a)) ** .62, cos(a) ** .55] : [2.12 * sin(a), cos(a) ** .84]), wall = (y) => { const a = y < 1.74 ? -Math.asin(min(1, max(0, (1.74 - y) / 1.88)) ** (1 / .62)) : Math.asin(min(1, (y - 1.74) / 2.12)); return C - 2.62 * swell(a)[1]; };
const rib = (i, t, s, out = 0) => { const a = lerp(-1.22, PI / 2 - .05, t), w = 1 + (s > 0 ? .022 * sin(i * 2.3) : 0), [h, c] = swell(a), k = 2.62 * w + out; return [X0 + BAY * i - .34 * (sin(a) + 1) + .05 * sin(t * PI * 2 + i), 1.74 + h * (1 + out * .3) - .16 * exp(-t * 16), C + s * c * k]; };
const inRing = (p, k = 1) => p[2] < C && hypot((p[0] - RX) / (RA * k), (p[1] - RY) / (RB * k)) < 1;
// a bone along a line: thick at its ends, with a soft ridge on the inner side
function limb(f, P, R, s, { n = 10, m = 19, flat = .62, inner = [0, 1.7, C], ring = false } = {}) {
  const Q = Array.from({ length: m + 1 }, (_, i) => P(i / m)), F = Q.map((p, i) => { const t = unit(ring ? sub(Q[(i + 1) % m], Q[(i - 1 + m) % m]) : sub(Q[min(m, i + 1)], Q[max(0, i - 1)])), c = ring ? [p[0], p[1], 0] : [p[0], inner[1], inner[2]], d = sub(c, p), r = unit(sub(d, mul(t, dot(d, t)))); return [r, cross(t, r)]; });
  const at = (v) => { const x = v * m, i = min(m - 1, down(x)), e = x - i; return [Q[i].map((q, k) => lerp(q, Q[i + 1][k], e)), unit(F[i][0].map((q, k) => lerp(q, F[i + 1][0][k], e))), unit(F[i][1].map((q, k) => lerp(q, F[i + 1][1][k], e)))]; };
  f.skin((u, v) => { const [p, r, w] = at(v), a = u * TAU, q = R(v), k = 1 + .16 * max(0, cos(a)) ** 3; return add(p, add(mul(r, cos(a) * q * k), mul(w, sin(a) * q * flat))); }, n, m, s, { dense: 0, wrap: true });
}
function cage(f) {
  const thick = (i) => (t) => smooth(-.05, .10, t) * (.062 + .055 * sin(t * PI) ** 2 + .13 * exp(-t * 11) + .10 * exp(-(1 - t) * 12) + .012 * sin(t * 17 + i));
  for (let i = 0; i <= N; i++) for (const s of [-1, 1]) { const T = Array.from({ length: 101 }, (_, k) => k / 100), stop = T.filter((t) => inRing(rib(i, t, s, .02))); if (!stop.length) { limb(f, (t) => rib(i, t, s, .02), thick(i + s), bone); continue; } // the ribs of the port side that meet the ring end in it
    for (const [a, b] of [[0, stop[0]], [stop.at(-1), 1]]) if (b - a > .03) limb(f, (t) => rib(i, lerp(a, b, t), s, .02), (t) => thick(i + s)(lerp(a, b, t)) + .06 * exp(-(a ? t : 1 - t) * 6), bone, { m: 9 }); }
  // the ring that holds the drum
  limb(f, (t) => { const a = t * TAU, y = RY + RB * sin(a); return [RX + RA * cos(a), y, wall(y) + .06]; }, (t) => .105 + .03 * sin(t * TAU * 3 + 1) + .02 * sin(t * TAU * 5), bone, { n: 10, m: 62, flat: .8, inner: [0, RY, -1.2], ring: true });
  // the bones that close the end of the room
  for (const u of [.24, .42, .60, .78]) limb(f, (t) => add(face(lerp(u, .5, .72 * t ** 1.6), lerp(.0, 1, t)), [-.02, 0, 0]), (t) => .05 + .035 * sin(t * PI) + .06 * exp(-t * 10), bone, { m: 14, inner: [0, 1.7, C] });
  // the spine: one bone for each pair of ribs, that lies on the next
  for (let i = 0; i <= N; i++) { const p = rib(i, 1, 1); f.at([p[0], 3.86, C], (q) => q.skin((u, v) => { const a = u * TAU, r = .15 * sin(PI * min(1, .04 + v * .92)) ** .45 * (1 + .30 * cos(2 * a) + .16 * cos(3 * a + .4)), e = exp(-(((a - PI * 1.5) / .5) ** 2)); return [(v - .5) * 1.45 - .30 * e * v, -.02 + sin(a) * r * (1 - .1 * v) - .16 * e * sin(PI * v) ** 2, cos(a) * r * 1.25]; }, 12, 9, bone, { dense: 0, wrap: true, other: true })); }
}
// the skin of both sides in one piece: tied to each rib, blown out between them
function walls(f) {
  const puff = (x) => abs(sin(x * PI)) ** .75, at = (x, t, s, more = 0) => { const i = min(N - 1, down(x)), e = x - i, a = rib(i, t, s, .06 + more), b = rib(i + 1, t, s, .06 + more), k = puff(e) * (.30 + .06 * sin(i * 3 + s)) * sin(PI * min(1, .12 + t * .86)) ** .6, p = a.map((q, j) => lerp(q, b[j], e)), d = unit([0, p[1] - 1.7, p[2] - C]), g = s < 0 ? hypot((p[0] - RX) / (RA + .1), (p[1] - RY) / (RB + .1)) : 9; return add(add(p, mul(d, k * smooth(1, 1.3, g))), [0, 0, -1.5 * smooth(.90, .74, g)]); }; // behind the drum it makes a deep hollow
  for (const s of [-1, 1]) f.skin((u, v) => at((s > 0 ? 1 - u : u) * N, .02 + v * .97, s), N * 8, 20, skin, { dense: 20, live: (u, v) => puff(u * N % 1) * sin(PI * v), other: false });
  // behind the skin: soft suns, and dark branches between them and the skin, so that their shadows lie on it
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) { if (s < 0 && i > 2 && i < 6) continue; const w = [.7, .5, .9, .45, 1.0, .6, .8][(i + (s > 0 ? 3 : 0)) % 7] * (s > 0 ? .62 : .30), x = X0 + BAY * (i + .5) - .4, y = 1.5 + .7 * sin(i * 2.1 + s), z = C + s * 3.9; const q = [[x - .55, y - .7, z], [x + .55, y - .7, z], [x + .55, y + .7, z], [x - .55, y + .7, z]]; f.quad(...(s < 0 ? q : q.reverse()), sun(w, i % 3 === 1 ? '#ffcfb8' : '#ffead6')); }
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { if (s < 0 && i > 2 && i < 6) continue; const x0 = i + .18 + .28 * j, p = Array.from({ length: 5 }, (_, k) => at(min(N - .05, x0 + .16 * sin(k * 1.7 + j + i * 2) + .05 * k), .12 + .17 * k + .03 * j, s, .10)); f.tube(p, (e) => .030 * (1 - .75 * e), dark, { n: 4, k: 2 }); }
}
// the keel: long plates of old polished bone, each a finger over the next, that go up at the sides
function ground(f) { const Q = 8, D = 13, L = 1.5, X = (u) => { const i = u * Q * D + 1e-7, p = min(Q - 1, down(i / D)), k = i - p * D, e = min(1, k / (D - 1)); return [-7.3 + (p + (1 - (1 - e) ** 1.7) * .99 + .01 * max(0, k - D + 1)) * L, k > D - 1 ? D - k : e]; }; // the rows are close at the end of each plate, where it steps down
  f.skin((u, v) => { const [x, e] = X(u), z = lerp(2.42, -2.62, v), a = abs(z), s = z < 0 ? 1.95 : 1.62, k = smooth(2.2, 1.5, a); return [x + .22 * cos(z * .8), -.024 + (.022 * e * e - .02 * smooth(.93, 1, e)) * k + .15 * max(0, (a - s) / .6) ** 2.2, C + z]; }, Q * D, 16, { ...keel, f: (p, c) => { const e = ((p[0] - .22 * cos((p[2] - C) * .8) + 7.3) / L % 1 + 1) % 1, walk = exp(-(((p[2] + 2.15) / .42) ** 2)); return c.map((v) => v * (1 - .5 * exp(-e / .05)) * (1 + .22 * walk)); } }, { dense: 28 }); }
// ---------- the drum: what is outside pushes in. y, z, radius, how deep
const WORLDS = [[1.86, .30, .66, .50], [1.14, 1.56, .24, .24], [2.46, 1.62, .15, .16], [2.38, -.92, .20, .18]], SHIPS = [[1.58, 1.30, .56, .30, .22], [2.10, 1.95, .36, .1, .16], [2.62, .98, .38, .35, .16], [1.16, -.58, .36, .5, .15], [1.92, -1.02, .26, .2, .12], [.94, .56, .36, -.3, .14], [1.66, 2.05, .24, -.2, .11]]; // y, x, length, turn, depth
const press = (y, z) => { let h = 0; const up = (v) => { h = (h ** 3 + v ** 3) ** (1 / 3); }; for (const [a, b, r, d] of WORLDS) { const q = hypot(y - a, z - b), g = atan2(y - a, z - b); up(q < r * .8 ? d * sqrt(max(0, 1 - (q / r) ** 2 * .72)) : d * .734 * exp(-(q - r * .8) / (r * .52)) * (1 + .05 * sin(g * 11) * smooth(r * .9, r * 1.5, q))); }
  for (const [a, b, l, t, d] of SHIPS) { const c = cos(t), s = sin(t), u = (z - b) * c + (y - a) * s, w = -(z - b) * s + (y - a) * c, e = max(-.5, min(.5, u / l)), q = hypot(u - e * l, w), m = (.6 + .8 * (e + .5)) * (e < -.38 ? .7 : 1); up(d * m * exp(-((q / (.055 + .05 * m)) ** 1.15)) * (1 + .08 * sin(atan2(w, u) * 9) * smooth(.08, .2, q))); } return h; };
const face = (u, v) => { const t = .0 + v * .985, a = rib(N, t, -1, .04), b = rib(N, t, 1, .04), y = lerp(a[1], b[1], u), z = lerp(a[2], b[2], u); return [a[0] + .02 + 1.0 * (sin(PI * u) * sin(PI * min(1, .12 + v * .8))) ** .8, y, z]; };
// a point of the drum: u, v on a square that is bent to the ring
const tight = (u, v) => { const a = 2 * u - 1, b = 2 * v - 1, x = a * sqrt(1 - b * b / 2), y = b * sqrt(1 - a * a / 2), X = RX + x * RA * .99, Y = RY + y * RB * .99, e = min(1, (1 - x * x - y * y) * 2.4); return [X, Y, wall(Y) + .05 + press(Y, X) * e]; };
function map(f) {
  f.skin((u, v) => tight(u, v), 60, 48, drum, { dense: 40, live: (u, v) => .45 * sin(PI * u) * sin(PI * v) });
  for (const [y, x, r, d] of WORLDS) f.at([x, y, wall(y) + .05 + d - r * .98 - .05], (q) => q.turn(Array.from({ length: 8 }, (_, i) => [-cos(i / 7 * PI) * r * .84, sin(i / 7 * PI) * r * .84]), dark, { n: 14 })); // the true bodies behind it: the skin is dark where they touch it
  for (const [y, x, l, t, d] of SHIPS) f.at([x, y, wall(y) + d * .6 - .02], (q) => q.rod([-cos(t) * l * .5, -sin(t) * l * .5, 0], [cos(t) * l * .5, sin(t) * l * .5, 0], .022, dark, { n: 6, r2: .05 }));
  const z = -4.75; f.quad([RX - 1.5, .7, z], [RX + 1.5, .7, z], [RX + 1.5, 3.0, z], [RX - 1.5, 3.0, z], sun(.040, '#e2eaff')); f.quad([RX + 1.0, 2.6, z + .25], [RX + 1.8, 2.6, z + .25], [RX + 1.8, 3.2, z + .25], [RX + 1.0, 3.2, z + .25], sun(.34, '#f4f6ff'));
  f.skin((u, v) => face(u, v), 26, 18, skin, { dense: 16, live: (u, v) => sin(PI * u) * sin(PI * v) }); f.quad([XB + 1.6, .6, C + 1.6], [XB + 1.6, .6, C - 1.6], [XB + 1.6, 3.0, C - 1.6], [XB + 1.6, 3.0, C + 1.6], sun(.34, '#ffcfae'));
}
// ---------- the cradle. It hangs on the ribs and takes the shape of who lies in it. yaw: where the pilot looks
export const CRADLE = [1.25, -.72, 1.35];
function cradle(f) {
  const [x, z, yaw] = CRADLE, L = [[-.98, 1.42], [-.80, 1.20], [-.50, .92], [-.22, .64], [.02, .52], [.26, .56], [.48, .70], [.70, .62], [.92, .46], [1.08, .40]], at = (v) => { const k = v * (L.length - 1), i = min(L.length - 2, down(k)), e = k - i, g = (j, c) => L[max(0, min(L.length - 1, j))][c]; return [0, 1].map((c) => { const [a, b, d, h] = [g(i - 1, c), g(i, c), g(i + 1, c), g(i + 2, c)]; return .5 * (2 * b + (d - a) * e + (2 * a - 5 * b + 4 * d - h) * e * e + (3 * b - a - 3 * d + h) * e ** 3); }); };
  const wide = (v) => .10 + .25 * sin(PI * min(1, .10 + v * .86)) ** .7, lip = (v) => .20 * (1 - .75 * exp(-(((v - .5) / .13) ** 2))), P = (u, v, d = 0) => { const [a, b] = at(v), [c, e] = at(min(1, v + .01)), [g, h] = at(max(0, v - .01)), t = unit([c - g, e - h, 0]), n = [-t[1], t[0]], q = 2 * u - 1, r = abs(q) ** 2.4 * lip(v) - d * (1 - .6 * abs(q) ** 6); return [a + n[0] * r, b + n[1] * r, q * (wide(v) + .02 * abs(q) ** 3)]; };
  f.at([x, 0, z], (g) => { g.skin((u, v) => P(u, v), 14, 28, S('#c9a27c', .55, .25, { k: KIND.skin }), { dense: 48 }); g.skin((u, v) => P(1 - u, v, .035), 12, 22, bone, { dense: 0 });
    for (const s of [0, 1]) g.tube(Array.from({ length: 15 }, (_, i) => P(s, i / 14, .012)), .021, sinew, { n: 7, k: 2, caps: true }); }, { ry: yaw });
  // tendons: from the rim to the ribs, broad where they take hold
  const c = cos(yaw), s = sin(yaw), out = (p) => [x + p[0] * c + p[2] * s, p[1], z - p[0] * s + p[2] * c], tie = (v, rim, i, side, t, to) => { const a = out(P(rim > 0 ? 1 : 0, v, .012)), b = to || rib(i, t, side, -.05), m = a.map((q, k) => lerp(q, b[k], .5) - (k === 1 ? .04 : 0)); f.tube([a, m, b], (e) => .0085 + .026 * exp(-e * 22) + .05 * exp(-(1 - e) * 16), sinew, { n: 7, k: 8 }); };
  for (const [v, t, k] of [[.03, .60, 0], [.09, .74, 1], [.18, .86, 0], [.30, .96, 1]]) { tie(v, 1, 6 - k, 1, t); tie(v, -1, 3 + k, 1, t); } // the head hangs on the ribs of the starboard side
  for (const [v, w] of [[.60, .30], [.72, .42], [.84, .30], [.97, .16]]) for (const q of [1, -1]) tie(v, q, 0, 0, 0, [x + .22 + q * w, 3.74, C + .06 * sin(v * 40 + q)]); // the feet hang on the spine
}
// somebody who feels the drum with both hands. x: where they stand, y: height of the hands
const feel = (x, y, o = {}) => { const w = (a, b) => [a, b - .15, tight(.5, .5) && wall(b) + .05 + press(b, a) + .035], p = w(x + .20, y), q = w(x - .20, y + .08), z = max(p[2], q[2]) + .50; return reach(x, z, PI / 2, 'desk', p, q, [x + .1, y + .1, p[2]], { d: [.25, .95, 0], n: [1, 0, 0], grip: .06, ...o }); };
const [CX, CZ, CY] = CRADLE;
export const room = { wait: [],
  L: 12, H: 4, W: 4.6, F: 2.2, door: { x: -1, z: -2.15 }, aisle: -2.15, tone: 'dark', rest: -1, open: .6, seed: 9, dense: 44,
  eye: [-3.75, 1.66, .38], look: [1.1, 1.34, -1.72], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [0, 0, 0], gain: 30, age: 0,
  probe: [.4, 1.8, -1.0], box: [[-6.8, -.05, -4.0], [5.2, 3.9, 1.6]], air: { thick: .016, mist: [.055, .038, .028], lamps: [] },
  lamps: [[.4, 2.5, -2.9], [-1.4, 2.7, .7]], people: { spot: 14, glow: 2, fill: .5, tones: ['#ffdcb4', '#ffcda6'] },
  posts: [{ p: [CX, CZ], yaw: CY, do: 'cradle', o: { from: PI / 2 } }, feel(-.95, 1.52), feel(2.25, 1.40), { p: [2.75, -1.05], yaw: 2.9, do: 'look' }],
  build: [cage, walls, ground, map, cradle],
};
