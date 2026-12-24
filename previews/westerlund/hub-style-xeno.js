// A bridge of the Xenoforms, as boarders find it. Nobody lives here now and nobody can own it. Scales and gaps, no up and no down; the sizes are wrong for a person. It has no light of its own that we understand: what you see is what the lamp of the boarders finds, and a violet depth behind the gaps. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow. The hollow turns round a line that is never straight
import { S, KIND, lerp, add, mul, sub, unit, cross } from './hub-room-kit.js';
const { PI, sin, cos, abs, min, max, hypot, exp, floor: down } = Math, TAU = PI * 2, EYE = [-4.3, 1.66, -1.05];
const hash = (a, b, c = 0) => { const x = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5; return x - down(x); }, smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const scale = S('#34353b', .30, 0, { k: KIND.scale }), under = S('#3c3140', .5, 0, { k: KIND.scale }), deep = (e) => S('#7a3cff', 1, 0, { e, w: e * 2.2, k: KIND.lamp }), white = S('#f3f6ff', 1, 0, { e: 4, w: 60, k: KIND.lamp });
// the line of the hollow and how wide it is
const mid = (x) => [x, 1.35 + .35 * sin(x * .55 + .6), -1.5 + .55 * sin(x * .48 + 2.2)], wide = (x, a) => (2.55 + .30 * sin(a * 2 + x * .8) + .22 * sin(a * 3 - x * 1.1)) * (1 - .55 * smooth(2.2, 5.4, x)), wall = (x, a, d = 0) => { const m = mid(x), r = wide(x, a) - d; return [x, m[1] + sin(a) * r * .84, m[2] + cos(a) * r * 1.12]; };
// one scale: a thick curved leaf with a sharp edge, that starts at the wall and stands out over the next. l, w: its size, open: how far its free end lifts, q: how much it is hollow
function leaf(f, p, along, out, l, w, open, q, nu = 9, nv = 6, tint = 1, dense = 0) {
  const u = unit(along), n = unit(sub(out, mul(u, out[0] * u[0] + out[1] * u[1] + out[2] * u[2]))), s = cross(u, n), P = (a, b, d) => { const t = 2 * b - 1, h = w * (sin(PI * min(1, .10 + a * .90)) ** .75) * (1 - .25 * a), y = open * a ** 1.7 * l - q * w * t * t * (1 - .4 * a) + .07 * w * exp(-((t / .16) ** 2)) * (1 - a) + d * (1 - a ** 3) * (1 - t * t); return [0, 1, 2].map((k) => p[k] + u[k] * a * l + s[k] * t * h + n[k] * y); };
  const m = { ...scale, f: (v, c) => { const a = min(1, hypot(...sub(v, p)) / l); return c.map((x, i) => x * tint * (.75 + .45 * a) + [.030, .016, .044][i] * smooth(.80, 1, a)); } };
  f.skin((a, b) => P(a, b, .03), nu, nv, m, { dense, other: true }); f.skin((a, b) => P(a, b, -.03), nu >> 1, nu > 9 ? 6 : 2, { ...under, r: .3 }, { dense: 0 });
}
function hollow(f) {
  // behind all: the depth. It is far, soft and violet, brighter where the hollow ends
  f.skin((u, v) => { const x = lerp(-6.6, 6.8, u), p = wall(x, v * TAU, -.75); return p; }, 22, 20, { ...S('#5a26b8', 1, 0, { e: .16, w: .30, k: KIND.lamp }), f: (p, c) => { const k = max(0, .12 + .88 * (.5 + .5 * sin(p[0] * 1.7 + p[1] * 1.1)) * (.5 + .5 * sin(p[2] * 1.9 - p[1] * 1.4 + 1))) * (.35 + .9 * smooth(-3, 5, p[0])); return c.map((x, i) => x * k * [1, 1, 1][i]); } }, { dense: 0, wrap: true, two: true });
  // rows of scales, that go round in a long screw. Most lie flat, here and there a field stands open, as if it breathes in
  let n = 0; for (let i = 0; i < 24; i++) { const x = -5.8 + i * .43, C = 17 + (i % 2); for (let j = 0; j < C; j++) { const a = (j + i * .5 + (x < -2.6 ? .04 : .22) * hash(i, j)) / C * TAU + i * .07, b = x < -2.6 ? .5 : hash(i, j, 2) /* near the eye they lie in order, no tip comes through its neighbour */, big = b > .86 ? 1.7 : b < .2 ? .62 : 1, gone = hash(i, j, 7) > .965 && i > 5, up = .12 + .50 * smooth(.35, 1, sin(x * 1.25 + a * 2 + 1)) * smooth(-2.4, -.6, x); if (gone) continue; const m = mid(x), p = wall(x, a, .04), o = unit([0, m[1] - p[1], m[2] - p[2]]), e = wall(x + .4, a + .12, .04); if (hypot(...sub(p, EYE)) < 1.75) continue; const near = x < -3 ? .7 : 1; leaf(f, p, sub(e, p), o, .86 * big * near, .43 * big, up * near, .30, i > 15 ? 5 : 7, 4, .8 + .5 * hash(i, j, 4)); n++; } }
}
// far too large, and far too small: five leaves as long as a boat that close the bow like a fist, and seeds no larger than a finger in the joints
function fist(f) {
  const c = mid(3.5); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + .35, s = k % 2, p = wall(1.75 + .30 * s, a, -.10), o = [-.5, -sin(a), -cos(a)], t = [c[0] + .25 - .55 * s, c[1] + .34 * sin(a + .9), c[2] + .40 * cos(a + .9)]; leaf(f, p, sub(t, p), o, hypot(...sub(t, p)) * 1.02, .66, -.10, .42, 20, 12, 1.25, 30); }
  // what the fist holds. It is smooth, it is exact, and it does not answer the lamp
  f.at([c[0] + .55, c[1], c[2]], (g) => g.skin((u, v) => { const a = u * TAU, b = v * PI; return [-cos(b) * .62, sin(b) * sin(a) * .44, sin(b) * cos(a) * .44]; }, 32, 18, S('#08070b', .02, .9, { k: KIND.stone }), { dense: 0, wrap: true }));
  // behind it stands the light of the depth, so that you see only its edge
  f.at([c[0] + 1.35, c[1], c[2]], (g) => { for (let k = 0; k < 5; k++) g.sheet((u, v) => { const r = max(.02, lerp(k, k + 1, v) / 5 * 1.05), a = -u * TAU; return [0, sin(a) * r, cos(a) * r]; }, 28, 1, { ...deep(2.1), w: 2.4, f: (p, q) => { const r = hypot(p[1] - c[1], p[2] - c[2]) / 1.05; return q.map((x) => x * max(0, 1 - r) ** 1.7); } }); });
}
// the lamps of the boarders: one at the eye, and one that somebody put down and left. It is as long as a hand; all other sizes follow from it
function lamps(f) { const e = [EYE[0] - .10, EYE[1] + .28, EYE[2] + .34]; f.quad([e[0], e[1] - .09, e[2] + .09], [e[0], e[1] - .09, e[2] - .09].map((v) => v), [e[0], e[1] + .09, e[2] - .09], [e[0], e[1] + .09, e[2] + .09], { ...white, w: 150 }); const a = -1.35, p = wall(.15, a, .34); f.at(p, (g) => { g.turn([[0, 0], [0, .032], [.13, .032], [.13, 0]], S('#d98a2b', .5), { n: 14, hard: true }); g.turn([[.13, .028], [.20, .028], [.21, 0]], { ...white, c: '#fff1d8', e: 5, w: 34 }, { n: 14 }); }, { rz: .5, rx: .3 }); }
export const room = { wait: [], ground: false,
  L: 12, H: 4, W: 5, F: 2, door: { x: -1, z: -1.2 }, aisle: -1.2, tone: 'dark', rest: -1, open: .6, seed: 66, dense: 24,
  eye: EYE, look: [1.6, 1.36, -1.62], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [.01, .004, .03], gain: 26, age: 0,
  probe: [-.8, 1.4, -1.5], box: [[-6, -.9, -4.4], [5, 3.6, 1.4]], air: { thick: .045, mist: [.012, .008, .026], lamps: [] },
  lamps: [[-3.8, 2.0, -.6], [.2, .3, -1.3]], people: { spot: 20, glow: 1, fill: .5, tones: ['#ffffff', '#ffffff'] },
  posts: [], build: [hollow, fist, lamps],
};

