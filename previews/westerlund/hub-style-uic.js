// The bridge of the Ultramarine Interstellar Combine: a clearing for people who study. A round room of white ceramic under a ceiling of soft daylight, wide steps to sit on, a ring of still water, moss. No front seat. In the middle stands a cloud of fine white dust that takes each form; people hold parts of it. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow, the middle of the clearing is [CX, CZ]
import { S, KIND, lerp, sub, add, mul, unit, cross } from './hub-room-kit.js';
import { reach } from './hub-room-things.js';
const { PI, sin, cos, abs, min, max, sqrt, hypot, exp } = Math, TAU = PI * 2, CX = 1.15, CZ = -1.55, R = 5.3, EYE = [-3.55, 1.66, .30], DOOR = -2.87 /* the way in: a tall cut in the wall */;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, at = (a, r, y) => [CX + cos(a) * r, y, CZ + sin(a) * r];
const white = S('#cfcfca', .22), wall = S('#8f999d', .5), water = S('#8fa9b4', .05, .55, { k: KIND.liquid }), moss = S('#5d6f35', .8, 0, { k: KIND.hedge }), cloth = S('#c9c3b4', 1, 0, { k: KIND.weave }), sky = (w, e = 1.15) => S('#eef5ff', 1, 0, { e, w, k: KIND.lamp });
// how high the ground is at a place: a flat floor, then steps that rise and sink like contour lines round the clearing. Open to the passage (a = half a turn) and along the wall behind the people
const open = (a) => { const d = abs(((a % TAU) + TAU + PI) % TAU - PI); return smooth(2.62, 2.25, d); };
const ground = (a, r) => { const k = open(a), wave = .16 * sin(a * 2 + .6) + .10 * sin(a * 5 + 2); let y = 0; for (const [q, h] of [[3.42, .43], [4.12, .43], [4.78, .44]]) y += h * k * smooth(q + wave - .045, q + wave + .045, r); return y; };
function bowl(f) {
  // rows of the net lie close together where a step goes up
  const rows = [2.52, 2.9]; for (const q of [3.42, 4.12, 4.78]) for (const d of [-.30, -.27, -.24, -.20, -.10, 0, .10, .20, .24, .27, .30]) rows.push(q + d); rows.push(5.2, 5.45);
  f.skin((u, v) => { const n = rows.length - 1, i = min(n - 1, v * n | 0), r = lerp(rows[i], rows[i + 1], v * n - i), a = u * TAU; return at(a, r, ground(a, r)); }, 72, rows.length - 1, white, { dense: 24, wrap: true });
  // the ring of water, and the round floor within it
  f.skin((u, v) => { const a = u * TAU, r = lerp(2.22, 2.54, v), e = sin(PI * v); return at(a, r, .004 - .055 * e ** .5); }, 72, 6, S('#aebfc4', .3), { dense: 0, wrap: true });
  f.skin((u, v) => at(u * TAU, lerp(2.225, 2.535, v), -.012), 72, 2, water, { dense: 0, wrap: true });
  f.skin((u, v) => at(u * TAU, lerp(.002, 2.225, v), .004 + .03 * exp(-((v * 2.2 / .5) ** 2))), 60, 8, white, { dense: 30, wrap: true });
  // the wall leans in and becomes the edge of the sky
  f.skin((u, v) => { const a = DOOR + .13 + u * (TAU - .26), t = v * PI / 2; return at(a, 5.42 - .50 * (1 - cos(t)) ** 1.4, .5 + 2.42 * sin(t) ** .95); }, 60, 14, wall, { dense: 16 });
  f.skin((u, v) => { const a = u * TAU, r = lerp(4.93, 4.74, v); return at(a, r, 2.91 + .07 * sin(v * PI)); }, 60, 5, white, { dense: 0, wrap: true });
}
// the ceiling: a sheet of daylight, brighter in the middle, with soft folds like a cloud seen from below
function day(f) { const Q = 12; for (let k = 0; k < Q; k++) { const v0 = k / Q, v1 = (k + 1) / Q, e = lerp(1.25, .70, k / Q); f.sheet((u, v) => { const r = 4.86 * lerp(v0, v1, v) + .005, a = -u * TAU; return at(a, r, 2.93 + 1.45 * max(0, 1 - (r / 4.86) ** 2) ** .8 + .07 * sin(a * 3 + r * 1.9) * (1 - r / 4.86)); }, 40, 1, { ...sky(.22 * e, e), f: (p, c) => c.map((q, i) => q * (1 + .10 * sin(p[0] * 2.1 + 1.3 * sin(p[2] * 1.7)) * [1.2, 1, .7][i])) }); } }
// moss that has grown over the steps, and cloth that somebody left there
function life(f) {
  for (const [a, r, l, w, h] of [[-1.15, 3.95, .95, .36, .16], [-.35, 4.60, 1.3, .42, .20], [.62, 3.86, .8, .30, .14], [-2.05, 4.55, .9, .34, .2], [1.35, 4.6, 1.1, .4, .2], [-.62, 5.2, 2.2, .34, .26], [.25, 5.15, 1.3, .3, .22], [-1.7, 5.15, 1.7, .3, .28]]) f.skin((u, v) => { const t = u * TAU, q = v, k = 1 + .18 * sin(t * 3 + a * 5) + .10 * sin(t * 7 + a), da = cos(t) * q * k * l / r, dr = sin(t) * q * k * w; const y = ground(a + da, r + dr); return at(a + da, r + dr, y - .02 + h * (1 - q * q) ** .6 * (1 + .15 * sin(t * 5 + q * 6))); }, 22, 6, { ...moss, f: (p, c) => c.map((x) => x * (.8 + .5 * sin(p[0] * 5) * sin(p[2] * 6))) }, { dense: 0, wrap: true, other: true, pu: (u, v) => [cos(u * TAU) * v * l * 5 + a * 9, sin(u * TAU) * v * w * 5] });
  // grass stems that stand in the moss
  for (const [a, r] of [[-1.15, 3.95], [-.35, 4.6], [.62, 3.86], [1.35, 4.6], [-2.05, 4.55]]) for (let i = 0; i < 34; i++) { const b = a + f.rand(-.16, .16), q = r + f.rand(-.2, .2), p = at(b, q, ground(b, q) + .04), h = f.rand(.18, .46), g = f.rand(0, TAU), t = [cos(g) * h * .35, h, sin(g) * h * .35], s = mul(unit(cross(t, sub(EYE, p))), .005), n = unit(sub(EYE, p)), m = S('#7e8f4a', .6, 0, { k: KIND.blade }); f.tri([sub(p, s), add(p, s), add(p, t)], [n, n, n], m, [[0, -.6], [0, .6], [1, 0]], null, [-1, .3]); }
  f.skin((u, v) => { const a = lerp(-.98, -.72, u), r = lerp(3.22, 3.95, v), w = .16 * sin(a * 2 + .6) + .10 * sin(a * 5 + 2); return at(a + .02 * sin(v * 5), r + w, ground(a, r + w) + .018 + .014 * sin(u * 14 + v * 3) * sin(v * 5 + 1)); }, 16, 22, cloth, { dense: 50, two: true });
}
// ---------- the dust. Each grain is one small face that looks to the eye. A world with bands and a ring, its moons, and the way of a ship as a stream
const MID = [CX, 1.50, CZ], TILT = .42;
export const HELD = [[CX - 1.18, 1.36, CZ - .52], [CX + 1.02, 1.42, CZ - .98], [CX + 1.32, 1.20, CZ + .30]]; // the parts that people hold
function dust(f) {
  const grain = (p, s, k = 1) => { const n = unit(sub(EYE, p)), a = unit(cross([0, 1, 0], n)), b = cross(n, a), t = f.rand(0, TAU), q = (o) => add(p, add(mul(a, cos(t + o) * s), mul(b, sin(t + o) * s))); f.tri([q(0), q(2.09), q(4.19)], [n, n, n], S([lerp(.035, 1, k), lerp(.06, .985, k), lerp(.20, .96, k)], 1, 0, { e: .95, w: 0, k: KIND.lamp })); };
  const ball = (c, r, N, s, shade) => { for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, a = i * 2.39996, q = sqrt(1 - y * y), d = [cos(a) * q, y, sin(a) * q], see = d[0] * -.86 + d[1] * .1 + d[2] * .35; if (see < -.35 && i % 3) continue; const j = r * (1 + .02 * f.rand(-1, 1)), l = smooth(-.55, .95, d[0] * -.35 + d[1] * .85 + d[2] * .30); grain(add(c, mul(d, j)), s * f.rand(.7, 1.25), (.02 + 1.05 * l) * (shade ? shade(d) : 1)); } };
  ball(MID, .50, 5600, .0098, (d) => { const y = d[1] * cos(TILT) + d[0] * sin(TILT); return .72 + .28 * sin(y * 17 + .5 * sin(d[2] * 6)) * (1 - abs(y)); });
  for (let i = 0; i < 4600; i++) { const a = f.rand(0, TAU), q = f.r(), r = .68 + .46 * q; if (abs(q - .56) < .05 || q > .9 && i % 2) continue; const u = cos(a) * r, v = sin(a) * r; grain([MID[0] + u * cos(TILT), MID[1] - u * sin(TILT) + f.rand(-.004, .004), MID[2] + v], .0072 * f.rand(.7, 1.3), .55 + .5 * sin(q * 26) ** 2); }
  ball(HELD[0], .105, 700, .0062, (d) => .8 + .3 * sin(d[0] * 9) * sin(d[1] * 11 + d[2] * 5)); ball(HELD[1], .07, 420, .0058); ball(HELD[2], .125, 800, .0064, (d) => .7 + .4 * smooth(-.2, .3, sin(d[1] * 6 + d[2] * 4)));
  // the stream: from the first moon round the world to the third, and grains that float free
  const P = [HELD[0], [CX - .95, 1.95, CZ + .30], [CX + .1, 2.18, CZ + .75], [CX + 1.05, 1.80, CZ + .75], HELD[2]]; for (let i = 0; i < 900; i++) { const t = (i / 900) * 3.999, k = t | 0, e = t - k, g = (j, c) => P[max(0, min(4, j))][c], p = [0, 1, 2].map((c) => .5 * (2 * g(k, c) + (g(k + 1, c) - g(k - 1, c)) * e + (2 * g(k - 1, c) - 5 * g(k, c) + 4 * g(k + 1, c) - g(k + 2, c)) * e * e + (3 * g(k, c) - g(k - 1, c) - 3 * g(k + 1, c) + g(k + 2, c)) * e ** 3) + f.rand(-1, 1) * .012), s = i > 560 && i < 620 ? 1.7 : 1; grain(p, .0055 * s, 1); }
  for (let i = 0; i < 700; i++) { const a = f.rand(0, TAU), r = .5 + .62 * f.r(); grain([MID[0] + cos(a) * r, MID[1] + f.rand(-.8, .8) * (1.5 - r * .8), MID[2] + sin(a) * r], .0038, .7); }
}
const hold = (p, a, o = {}) => { const x = p[0] + cos(a) * .52, z = p[2] + sin(a) * .52, yaw = Math.atan2(sin(a), -cos(a)), s = [-sin(a), 0, cos(a)], q = (k) => [p[0] - s[0] * k + cos(a) * .05, p[1] - .16, p[2] - s[2] * k + sin(a) * .05]; return reach(x, z, yaw, 'desk', q(-.12), q(.12), p, { d: [.8, .5, 0], n: [0, 1, 0], grip: .25, ...o }); };
export const room = { wait: [], floor: (x, z) => ground(Math.atan2(z - CZ, x - CX), hypot(x - CX, z - CZ)), dress: [2, '#d9dad6', '#c9cbc8', '#33437c', .75],
  L: 12, H: 4.4, W: 5.4, F: 3, door: { x: -1, z: -3.0 }, aisle: -3.0, tone: 'light', rest: -1, open: .8, seed: 12, dense: 30,
  eye: EYE, look: [1.15, 1.40, -1.75], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [.3, .33, .36], gain: 5, age: 0,
  probe: [CX - .6, 1.5, CZ], box: [[-4.3, 0, -7], [6.5, 4.1, 3.9]], air: { thick: .004, mist: [.05, .055, .06], lamps: [] },
  lamps: [[1.1, 3.7, -1.5], [-1.5, 3.5, .5]], people: { spot: 26, glow: 3, fill: .55, tones: ['#f2f6ff', '#fff8ee'] },
  posts: [hold(HELD[0], -2.55), hold(HELD[1], -.75), hold(HELD[2], .12), { p: at(.35, 3.62, 0).filter((_, i) => i !== 1), yaw: PI - .35, do: 'seat', o: { y: 0, lean: .12, from: 0 } }, { p: at(-1.28, 3.55, 0).filter((_, i) => i !== 1), yaw: -PI / 2 - .3, do: 'seat', o: { y: 0, lean: -.05, from: 0 } }],
  build: [bowl, day, life, dust],
};
