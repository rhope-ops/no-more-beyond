// The bridge of Perdition's Reach. There is no bridge and no crew: the pilot is the ship. This is the inside of the pilot. One mind hangs in the body of the ship, and its nerves run through skin and bone to the guns, the eyes, the engine, the reactor and the shield. Where the pilot turns its attention, that nerve is bright; a part that is hurt burns, and then it is quiet. Clean, no blood. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow, the body turns round the line mid(x). All light comes through the skin, or from the pilot
import { S, KIND, lerp, sub, add, mul, unit, cross, dot } from './hub-room-kit.js';
const { PI, sin, cos, abs, min, max, sqrt, hypot, exp, atan2, floor: down } = Math, TAU = PI * 2, X0 = -6.4, BAY = 1.55, N = 8;
const bone = S('#ece7dc', .36, .22, { k: KIND.stone }), skin = S('#dcbcae', .40, .8, { k: KIND.skin }), flesh = S('#c98f7e', .34, .45, { k: KIND.skin }), pearl = S('#efe0d6', .22, .15, { k: KIND.skin }), dark = S('#3a2a24', .8), sun = (w, c = '#ffeedd', e = 1) => S(c, 1, 0, { e, w, k: KIND.lamp }), nerve = (state) => S(['#f3cfae', '#fff4e2', '#b9a398'][state], .24, state / 2, { k: KIND.nerve });
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// ---------- the body: a hollow that is never the same twice, tied to rings of bone
const mid = (x) => [x, 1.72 + .10 * sin(x * .5), -1.25 + .12 * sin(x * .42 + 1)], girth = (x) => 1 - .42 * smooth(2.6, 6, x), wall = (x, a, out = 0) => { const m = mid(x), g = girth(x), s = sin(a), c = cos(a); return [x - .30 * s, m[1] + (s > 0 ? 2.05 : 1.75) * g * s * (1 + .04 * cos(a * 3)) + out * s, m[2] + 2.75 * g * c * (1 + .03 * sin(a * 4 + x)) + out * c]; };
// a long soft body along a line. R: how thick, state: how it bulges
function limb(f, P, R, s, { n = 8, m = 24, flat = 1, wrap = false, dense = 0, pu, back } = {}) {
  const Q = Array.from({ length: m + 1 }, (_, i) => P(i / m)); let w0 = null; const F = Q.map((p, i) => { const t = unit(wrap ? sub(Q[(i + 1) % m], Q[(i - 1 + m) % m]) : sub(Q[min(m, i + 1)], Q[max(0, i - 1)])); w0 ??= abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; const r = unit(sub(w0, mul(t, dot(w0, t)))); w0 = r; return [r, cross(t, r)]; });
  const at = (v) => { const x = min(1, max(0, v)) * m, i = min(m - 1, down(x)), e = x - i; return [Q[i].map((q, k) => lerp(q, Q[i + 1][k], e)), unit(F[i][0].map((q, k) => lerp(q, F[i + 1][0][k], e))), unit(F[i][1].map((q, k) => lerp(q, F[i + 1][1][k], e)))]; };
  f.skin((u, v) => { const [p, r, w] = at(v), a = u * TAU, q = R(v, a); return add(p, add(mul(r, cos(a) * q), mul(w, sin(a) * q * flat))); }, n, m, s, { dense, wrap: true, pu, back });
}
function body(f) {
  // the skin, blown out between the bones
  const puff = (x) => abs(sin(x * PI)) ** .75; f.skin((u, v) => { const k = u * N; return wall(X0 + k * BAY, -v * TAU, .05 + .34 * puff(k) * (1 + .12 * sin(v * TAU * 3 + down(min(N - .01, k))))); }, N * 5, 28, skin, { dense: 18, live: (u) => puff(u * N) });
  for (let i = 2; i <= N; i++) { const x = X0 + i * BAY; limb(f, (t) => wall(x, t * TAU + PI / 2, -.02), (t) => { const e = min(t, 1 - t), b = abs(t - .5); return .075 + .04 * sin(t * PI * 2) ** 2 + .17 * exp(-e * 26) + .10 * exp(-b * 24) + .012 * sin(t * 41 + i); }, bone, { n: 8, m: 44, flat: .72, wrap: true }); }
  // the spine over all, the breastbone below: one piece for each ring
  for (let i = 2; i < N; i++) for (const a of [PI / 2, -PI / 2]) limb(f, (t) => wall(X0 + (i + t * .96 + .02) * BAY, a, -.10), (t, b) => (.13 + .08 * abs(2 * t - 1) ** 3) * (1 + .22 * cos(2 * b)) * sin(PI * min(1, .03 + t * .94)) ** .22, bone, { n: 8, m: 8 });
  f.quad([-5.9, .9, -2.2], [-5.9, .9, -.2], [-5.9, 2.7, -.2], [-5.9, 2.7, -2.2].map((v) => v), sun(1.5, '#ffeadd', .001)); // the light of the body behind the eye: without it all that looks at the pilot is black
  // behind the skin: soft suns, and dark branches whose shadows lie on it
  for (let i = 0; i < N; i++) for (const [a, w] of [[2.5, 1.0], [-2.6, .60], [.55, .75], [-.6, .45]]) { const p = wall(X0 + (i + .5) * BAY, a, 1.0), n = unit([0, mid(p[0])[1] - p[1], mid(p[0])[2] - p[2]]), t = [1, 0, 0], s = cross(n, t), q = (u, v) => add(p, add(mul(t, u * .55), mul(s, v * .7))); f.quad(q(-1, 1), q(1, 1), q(1, -1), q(-1, -1), sun(w * [1, .55, 1.2, .7][(i * 3 + down(abs(a))) % 4], i % 3 === 1 ? '#ffc9ae' : '#ffead6')); }
  for (let i = 0; i < 24; i++) { const a = i * 2.4, x = X0 + (i % N + .15 + .7 * f.r()) * BAY; f.tube(Array.from({ length: 5 }, (_, k) => wall(x + .18 * sin(k * 1.7 + i), a + k * .16, .46)), (e) => .032 * (1 - .75 * e), dark, { n: 4, k: 1 }); }
}
// ---------- the mind: folded, pale, with its own light inside
const MIND = [.60, 1.95, -2.0];
const folds = (d) => { const [x, y, z] = d, a = x * 5 + 1.6 * sin(y * 4.2 + z * 2) + .9 * sin(z * 7 + x * 3), b = z * 6 + 1.7 * sin(x * 4.6 - y * 3) + .8 * sin(y * 8 + 1), r = 1 - min(abs(sin(a + .6 * sin(b))), abs(sin(b * .9 + .5 * sin(a * 1.3)))) ** .55; return -.115 * r - .16 * exp(-((z / .055) ** 2)) * max(0, y + .35); };
function mind(f) {
  f.at(MIND, (g) => { g.skin((u, v) => { const a = u * TAU, t = .02 + v * (PI - .04), d = [cos(a) * sin(t), cos(t), sin(a) * sin(t)], k = 1 + folds(d); return [d[0] * .74 * k, d[1] * (d[1] < 0 ? .44 : .55) * k, d[2] * .58 * k]; }, 60, 34, { ...pearl, f: (p, c) => { const d = unit([(p[0] - MIND[0]) / .74, (p[1] - MIND[1]) / .55, (p[2] - MIND[2]) / .58]), k = -folds(d); return c.map((q, i) => q * max(.1, 1 - k * [2.6, 4.2, 4.6][i])); } }, { dense: 0, wrap: true, live: () => .35 }); });
  // the light of the thought, that comes through its skin; and the web of fine threads that holds it
  f.at(MIND, (g) => g.turn(Array.from({ length: 7 }, (_, i) => [-cos(i / 6 * PI) * .20, sin(i / 6 * PI) * .24]), sun(.11, '#ffe2bd', .5), { n: 10 }));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .2 * sin(i * 5), x = MIND[0] + .45 * sin(i * 2.7), p = add(MIND, [.42 * sin(i * 2.7), .44 * sin(a), .48 * cos(a)]), q = wall(X0 + BAY * Math.round((x + .9 * sin(i * 1.9) - X0) / BAY), a, .0), m = [0, 1, 2].map((k) => lerp(p[k], q[k], .5) - (k === 1 ? .06 : 0)); limb(f, (t) => [0, 1, 2].map((k) => (1 - t) ** 2 * p[k] + 2 * t * (1 - t) * m[k] + t * t * q[k]), (t) => .007 + .05 * exp(-(1 - t) * 13) + .03 * exp(-t * 16), pearl, { n: 5, m: 9 }); }
}
// ---------- the parts that the pilot feels as its own
const HEART = [2.35, .62, -1.85], RING = [.50, 1.05, -3.45], EYE = [5.35, 1.95, -1.30], GUNS = [[1.35, 1.46, .52], [1.15, .74, .36]], FAN = [1.55, 3.12, .38];
const ball = (f, c, r, fn, s, nu, nv, o = {}) => f.at(c, (g) => g.skin((u, v) => { const a = u * TAU, t = .02 + v * (PI - .04), d = [cos(a) * sin(t), cos(t), sin(a) * sin(t)], k = r * (1 + fn(a, t, d)); return mul(d, k); }, nu, nv, s, { dense: 0, wrap: true, ...o }));
function heart(f) { // the reactor: it glows through its own wall, and bone holds it
  ball(f, HEART, .52, (a, t) => .10 * abs(sin(a * 4 + .7 * sin(t * 3))) ** .6 - .06 + .10 * cos(t) ** 3, { ...flesh, c: '#e0a070' }, 36, 16, { live: () => .8 }); f.at(HEART, (g) => g.turn(Array.from({ length: 7 }, (_, i) => [-cos(i / 6 * PI) * .30, sin(i / 6 * PI) * .30]), sun(.42, '#ffa548', 1.2), { n: 10 }));
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; limb(f, (t) => { const b = lerp(-1.35, 1.35, t), r = .66 + .05 * sin(b * 4); return add(HEART, [cos(a) * r * cos(b), sin(b) * r * 1.12, sin(a) * r * cos(b)]); }, (t) => .022 + .055 * abs(2 * t - 1) ** 4, bone, { n: 5, m: 8 }); } }
function ring(f) { // the engine: rings of bone that turn space, with a cold light in their middle
  f.at(RING, (g) => { for (const [r, w, x] of [[.86, .10, 0], [.60, .075, .16], [.38, .055, .30]]) g.skin((u, v) => { const a = u * TAU, b = v * TAU, k = w * (1 + .30 * abs(sin(a * 4)) ** .5 - .15), q = r + cos(b) * k; return [x + sin(b) * k * 1.3, sin(a) * q, cos(a) * q]; }, 44, 9, bone, { dense: 0, wrap: true, other: true }); g.sheet((u, v) => { const r = lerp(.05, .34, v), a = u * TAU; return [.30 + .10 * (1 - v), sin(a) * r, cos(a) * r]; }, 24, 3, sun(.9, '#a9c6ff', .9), { two: true });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, p = (r, x, d) => [x, sin(a + d) * r, cos(a + d) * r]; g.tube([p(.84, .02, 0), p(.70, .13, .12), p(.58, .16, .2), p(.46, .26, .34), p(.37, .30, .42)], (e) => .022 - .010 * sin(e * PI), pearl, { n: 4, k: 1 }); } }, { ry: .95 }); }
// the eye, from behind: what it sees shines through the back of it, a world at the edge of night, and ships
const seen = (y, z) => { const wx = z + .34, wy = y + .26, r = hypot(wx, wy), l = (wx * .75 + wy * .62) / .62, c = [.010, .013, .024]; if (r < .62) { const b = .5 + .5 * sin(wy * 17 + 2 * sin(wx * 5)), d = smooth(-.15, .95, l); return [(.95 + .15 * b) * d + .02, (.62 + .20 * b) * d + .02, (.42 + .18 * b) * d + .03]; } const g = exp(-(r - .62) * 13) * smooth(-.4, .8, l); return [c[0] + .55 * g, c[1] + .62 * g, c[2] + .80 * g]; };
function eye(f) {
  f.at(EYE, (g) => { const R = 1.12; g.skin((u, v) => { const a = -u * TAU, r = max(.004, v) * R; return [-.42 * sqrt(max(0, 1 - (r / R) ** 2)), sin(a) * r, cos(a) * r]; }, 44, 22, { ...sun(.30, '#ffffff', .8), f: (p) => { const y = p[1] - EYE[1], z = p[2] - EYE[2], r = hypot(y, z) / R, a = atan2(y, z), vein = smooth(.93, 1, abs(sin(a * 4 + 2.2 * r + .8 * sin(r * 7 + a * 2)))) * smooth(.30, .8, r); return seen(y, z).map((q, i) => (q * (1 - .35 * vein) + [.30, .10, .06][i] * smooth(.62, 1, r) * .9) * (1 - .55 * smooth(.85, 1, r))); } }, { dense: 0, wrap: true });
    for (let i = 0; i < 60; i++) { const y = f.rand(-.8, .85), z = f.rand(-.85, .85), r = hypot(y, z), s = f.rand(.003, .008); if (r > .85 || hypot(z + .34, y + .26) < .68) continue; const x = -.42 * sqrt(1 - (r / R) ** 2) - .012; g.tri([[x, y - s, z - s], [x, y - s, z + s], [x, y + s, z]].map((v) => g.p(v)), [0, 1, 2].map(() => [-1, 0, 0]), sun(0, '#ffffff', 2)); }
    for (const [y, z, l] of [[.42, .30, .17], [.52, .12, .10], [.30, .50, .11]]) { const x = -.42 * sqrt(1 - (hypot(y, z) / R) ** 2) - .015, q = [[x, y, z - l], [x, y - l * .16, z + l * .5], [x, y - l * .02, z + l * .36], [x, y + l * .20, z + l * .5]]; for (const o of [[0, 1, 2], [0, 2, 3]]) g.tri(o.map((i) => g.p(q[i])), [0, 1, 2].map(() => [-1, 0, 0]), sun(0, '#ffcf9a', 1.3)); }
    limb(g, (t) => [-.03, sin(t * TAU) * 1.17, cos(t * TAU) * 1.17], (t) => .13 + .03 * sin(t * TAU * 5), bone, { n: 8, m: 30, wrap: true }); });
  // the flesh round the eye closes the body
  f.skin((u, v) => { const a = -u * TAU, p = wall(5.55, a, .10), e = [EYE[0] + .02, EYE[1] + sin(a) * 1.16, EYE[2] + cos(a) * 1.16], k = v ** .8; return [0, 1, 2].map((i) => lerp(e[i], p[i], k) + (i ? 0 : -.35 * sin(k * PI) - .6 * k)); }, 36, 6, flesh, { dense: 16, wrap: true, two: true });
}
function guns(f) { for (const [i, g] of GUNS.entries()) f.at(g, (q) => { q.turn([[0, 0], [.02, .12], [.12, .20], [.30, .23], [.46, .17], [.62, .16], [.80, .215], [1.05, .20], [1.22, .14], [2.2, .115], [3.0, .10], [3.10, .125], [3.22, .115], [3.30, .07]], bone, { n: 14 });
    // muscle holds the gun and turns it: four long bundles
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; q.skin((u, v) => { const b = u * TAU, r = .05 * sin(PI * min(1, .06 + v * .9)) ** .7 + .006, c = a + .7 * v, R = .19 + .05 * sin(v * PI) - .05 * v; return [cos(c) * (R + cos(b) * r) - sin(c) * sin(b) * r * 1.5, .16 + v * 1.45, sin(c) * (R + cos(b) * r) + cos(c) * sin(b) * r * 1.5]; }, 6, 10, flesh, { dense: 0, wrap: true, other: true }); } }, { rz: -PI / 2 + .02 * (i + 1), ry: .05 }); }
function fan(f) { // the shield: a sail of skin between long fingers. It is hurt: it hangs, and its light is out
  const T = [[3.95, 3.05, .35], [3.75, 2.55, .85], [3.25, 2.05, 1.12], [2.55, 1.86, 1.20]], P = (k, t) => { const q = T[k]; return [0, 1, 2].map((i) => lerp(FAN[i], q[i], t) + (i === 1 ? .22 * sin(t * PI) : 0)); }; T.forEach((_, k) => limb(f, (t) => P(k, t), (t) => .020 + .05 * exp(-t * 9) + .018 * exp(-(((t - .5) / .05) ** 2)), bone, { n: 6, m: 10 }));
  for (let k = 0; k < 3; k++) f.skin((u, v) => { const t = .05 + .93 * v - .13 * v * sin(u * PI), a = P(k, t), b = P(k + 1, t); return [0, 1, 2].map((i) => lerp(a[i], b[i], u) - (i === 1 ? .16 * sin(u * PI) * v : 0)); }, 7, 11, { ...skin, c: '#8d6f68', f: (p, c) => { const s = smooth(.35, .75, .5 + .5 * sin(p[0] * 7 + 2 * sin(p[2] * 9))); return c.map((q) => q * (.55 + .5 * s)); } }, { dense: 0, two: true }); }
// ---------- the nerves. Each is a bundle: it leaves the mind as one, and opens into threads where it takes hold. state 0: at rest, 1: the pilot is here, 2: hurt
function nerves(f) {
  const go = (a, b, bend, state, n, thick) => { const L = hypot(...sub(b, a)) * 1.12, t = unit(sub(b, a)), s = unit(cross(t, [0, 1, 0])), w = cross(s, t); for (let k = 0; k < n; k++) { const o = k / n * TAU; limb(f, (x) => { const c = [0, 1, 2].map((i) => (1 - x) ** 3 * a[i] + 3 * x * (1 - x) ** 2 * lerp(a[i], bend[i], .9) + 3 * x * x * (1 - x) * lerp(b[i], bend[i], .7) + x ** 3 * b[i]), r = (k ? thick * 1.5 : 0) * (.75 + .3 * sin(x * 9 + k)) + (k ? .17 : 0) * smooth(.68, 1, x) + (k ? .05 * smooth(.16, 0, x) : 0), q = o + x * 5.5; return add(c, add(mul(s, cos(q) * r), mul(w, sin(q) * r))); }, (x) => (k ? .62 : 1) * thick * (1 + .8 * exp(-x * 18) - .85 * exp(-(1 - x) * 26) + .5 * exp(-(1 - x) * 8) + .16 * max(0, sin(x * L * 19)) ** 6), nerve(state), { n: k ? 5 : 6, m: k ? 20 : 26, pu: (u, v) => [v * L, k * .61 + state] }); } };
  const m = (x, y, z) => add(MIND, [x, y, z]);
  go(m(.30, -.22, .42), add(GUNS[0], [.10, .10, -.10]), [1.0, 1.25, -.55], 1, 5, .036); go(m(.05, -.32, .36), add(GUNS[1], [.12, .10, -.12]), [.7, .80, -.75], 1, 4, .028);
  go(m(.66, .0, .02), add(EYE, [-.10, -1.02, -.30]), [3.0, .95, -1.55], 0, 4, .034); go(m(.60, .16, -.16), add(EYE, [-.10, .92, -.62]), [3.2, 2.95, -2.2], 0, 3, .022);
  go(m(.45, -.30, .02), add(HEART, [-.10, .50, .12]), [1.6, 1.35, -1.95], 0, 4, .034); go(m(-.45, -.16, -.34), add(RING, [-.02, .84, .06]), [.35, 1.45, -2.75], 0, 4, .034);
  go(m(.10, .42, .26), add(FAN, [.12, .02, -.04]), [1.10, 3.0, -.55], 2, 5, .034);
  // the cord along the back: all that the pilot is, on its way to the drives behind you
  go(m(-.55, .22, .06), [-5.6, 3.10, -.95], [-1.2, 3.05, -1.35], 0, 5, .046);
}
export const room = { wait: [], ground: false,
  L: 12, H: 4, W: 4.6, F: 2.2, door: { x: -1, z: -1.2 }, aisle: -1.2, tone: 'dark', rest: -1, open: .6, seed: 9, dense: 30,
  eye: [-3.05, 1.66, .10], look: [1.55, 1.70, -1.42], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [0, 0, 0], gain: 40, age: 0,
  probe: [-.6, 1.8, -.9], box: [[-6.4, -.1, -4.0], [5.4, 3.8, 1.5]], air: { thick: .020, mist: [.050, .030, .022], lamps: [{ at: [MIND[0], MIND[1], MIND[2]], c: [.10, .075, .05] }] },
  lamps: [[.4, 2.5, -2.9], [-1.4, 2.7, .7]], people: { spot: 14, glow: 2, fill: .5, tones: ['#ffdcb4', '#ffcda6'] },
  posts: [], build: [body, mind, heart, ring, eye, guns, fan, nerves],
};
