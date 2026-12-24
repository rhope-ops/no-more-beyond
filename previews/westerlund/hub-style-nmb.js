// The bridge of No More Beyond: a board room that is a weapon. One poured shell of pearl without a corner, a floor of black basalt that hangs free in it, and a blade 8 m long. All stand on its blunt side and look over the edge; the other side of the table is the war. A black liquid lies on the blade and stands up into ships and moons. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow, the middle of the shell is z = C. Nobody sees a lamp: the light comes from behind the edge of the canopy and from under the floor
import { S, KIND, lerp } from './hub-room-kit.js';
const { PI, sin, cos, abs, min, max, sqrt, hypot, exp, sign } = Math, TAU = PI * 2, C = -1.2, A = 6.3, B = 3.15, YC = 1.55, HH = 2.05, E1 = .42, E2 = .74;
const pearl = S('#b9b6b8', .30), basalt = S('#50525c', .20, 0, { k: KIND.stone }), black = S('#3a3b45', .20, 0, { k: KIND.stone }), liquid = S('#747b8a', .035, 1, { k: KIND.liquid }), cold = (w) => S('#cfdfff', 1, 0, { e: 2.2, w, k: KIND.lamp }), violet = S('#8d5cff', 1, 0, { e: 4.2, w: .55, k: KIND.lamp });
const pw = (v, e) => sign(v) * abs(v) ** e, smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// the shell: a = angle in the section (0: +z, a quarter: up), t: -1 to 1 along the room, k: size
const egg = (a, t, k = 1) => { const p = t * PI / 2, r = cos(p) ** E1; return [A * pw(sin(p), E1) * (k + (1 - k) * .4), YC + HH * k * r * pw(sin(a), E2), C + B * k * r * pw(cos(a), E2)]; };
const HOLE = -.62; // where the shell opens to the passage, behind the eye
// the line where the canopy ends on the far side: low beside the eye, high over the blade's end
const brow = (t) => PI - (-.10 + .62 * smooth(-.5, .75, t)), low = (t) => .16 + .1 * t;
function shell(f) {
  const T = (v) => lerp(HOLE, 1, 1 - (1 - v) ** 1.25); f.skin((u, v) => egg(-u * TAU + .7, T(v)), 60, 34, pearl, { dense: 28, wrap: true, other: true });
  const k = .915; f.skin((u, v) => { const t = T(v) * .985; return egg(lerp(brow(t), low(t), u), t, k); }, 36, 36, pearl, { dense: 26, other: true });
  // its lip, as thick as a hand, and behind it the light that runs down the shell
  for (const [edge, s] of [[brow, 1], [low, -1]]) { const line = (d, k) => (v) => { const t = T(v) * .985; return egg(edge(t) - s * d, t, k); }, a = line(0, k), b = line(-.004, k + .022), c = line(.05, k + .024), W = 44; f.skin((u, v) => { const q = [a, line(-.012, k + .011), b, c].map((g) => g(s > 0 ? v : 1 - v)), x = u * 3, i = min(2, x | 0), e = x - i; return q[i].map((n, j) => lerp(n, q[i + 1][j], e)); }, 5, W, pearl, { dense: 0, other: true });
    const d0 = line(.06, k + .028), d1 = line(.16, k + .028); f.sheet((u, v) => { const w = s > 0 ? 1 - v : v, q = d0(w), r = d1(w); return q.map((n, j) => lerp(r[j], n, u)); }, 1, 22, cold(s > 0 ? 1.25 : 1.0)); }
}
// half the width of the floor at x
const half = (x) => 2.32 * (1 - min(1, max(0, (x + 1) / 6.75)) ** 3.2) ** .5;
function floor(f) {
  const X = (u) => lerp(-7, 5.74, 1 - (1 - u) ** 1.4); f.skin((u, v) => { const x = X(u); return [x, 0, C + (1 - 2 * v) * half(x)]; }, 40, 10, basalt, { dense: 32 });
  for (const s of [1, -1]) { f.skin((u, v) => { const x = X(s > 0 ? u : 1 - u), h = half(x), a = v * PI / 2; return [x, -.05 * (1 - cos(a)) - .02 * v, C + s * (h - .05 + .05 * sin(a) - (v > .99 ? 0 : 0))]; }, 40, 3, basalt, { dense: 0 }); f.sheet((u, v) => { const x = X(s > 0 ? 1 - u : u), h = max(0, half(x) - .12); return [x, -.10 - .10 * v, C + s * h]; }, 22, 1, cold(.55)); }
  // the line of nevenite: it runs in the floor under the edge of the blade, to the end of the floor, and up the shell to the canopy
  const zl = (x) => edge(x) - .05 + .0 * x, P = []; for (let i = 0; i <= 40; i++) { const x = lerp(-6.9, 5.42, i / 40); P.push([x, zl(x)]); } f.sheet((u, v) => { const i = min(39, u * 40 | 0), e = u * 40 - i, x = lerp(P[i][0], P[i + 1][0], e), z = lerp(P[i][1], P[i + 1][1], e); return [x, .003, z + (.5 - v) * .026]; }, 40, 1, violet);
  const z = zl(5.4), wall = (y, d) => { const r = (abs((y - YC) / HH) ** (2 / E2) + abs((z - C) / B) ** (2 / E2)) ** (E2 / 2); return [A * (1 - r ** (2 / E1)) ** (E1 / 2) - .012, y, z + d]; }; f.sheet((u, v) => wall(-.02 + v * 2.35, (.5 - u) * -.026), 1, 24, violet);
  f.quad([-6.9, .35, C + 1.5], [-6.9, .35, C - 1.5], [-6.9, 2.9, C - 1.5], [-6.9, 2.9, C + 1.5], S('#dfe4ff', 1, 0, { e: .6, w: .13, k: KIND.lamp })); // the light of the passage, behind the eye
}
// ---------- the blade. Its blunt side is straight at z = BACK, the edge is at edge(x)
const BK = -1.78, X0 = -3.9, X1 = 4.5, TOP = .965, wide = (x) => 1.24 * (min(1, max(0, (x - X0) / 4.6)) ** .78) * (1 - .55 * smooth(1.5, X1, x)), edge = (x) => BK + (x < X0 ? .0 : max(.0, wide(x)));
function blade(f) {
  const X = (u) => lerp(X0, X1, u), dull = { ...black, f: (p, c) => { const k = exp(-max(0, p[2] - BK) / .045) * (.35 + .65 * abs(sin(p[0] * 2.86 + .3)) ** 3) * (p[0] > -2.2 && p[0] < 3.6 ? 1 : 0); return c.map((v, i) => v + [.085, .08, .075][i] * k); } }; // where hands lie each day the black is worn to the grey of the stone
  f.skin((u, v) => { const x = X(u), w = wide(x); return [x, TOP, BK + w * (1 - v)]; }, 44, 8, dull, { dense: 40 });
  f.skin((u, v) => { const x = X(1 - u), w = wide(x), d = min(1, w / .5), P = [[0, 0], [-.022 * d, -.012], [-.03 * d, -.04], [.02, -.10 * d - .01], [.16, -.30 * d - .01], [.34, -.36 * d - .01], [.62, -.25 * d - .008], [1, -.006]], q = v * 7, i = min(6, q | 0), e = q - i, z = (n) => (n < 3 ? n < 0 ? 0 : P[n][0] : P[n][0] * w); return [x, TOP + lerp(P[i][1], P[i + 1][1], e), BK + lerp(z(i), z(i + 1), e)]; }, 36, 14, black, { dense: 28, other: true });
  // the edge itself: a hair of light
  f.skin((u, v) => { const x = X(u), w = wide(x); return [x, TOP - .006 + v * .006, BK + w + .0015]; }, 36, 1, S('#dbe6ff', 1, 0, { e: .55, w: .02, k: KIND.lamp }), { dense: 0 });
  // the fin that carries it grows out of the floor
  f.skin((u, v) => { const a = u * TAU, y = v * .66, k = v, l = 1.75 - 1.0 * sin(k * PI * .55) + .75 * k * k + .55 * (1 - k) ** 6, t = .055 + .20 * (1 - k) ** 5 + .05 * k * k; return [1.0 + .5 * k + cos(a) * l, y, BK + .42 - sin(a) * t]; }, 26, 12, black, { dense: 28, wrap: true, other: true });
}
// ---------- the liquid: a film with a round rim, that rises to each thing that stands on it
const THINGS = [ // x, z, height, kind, size, turn, lean
  [.10, -1.20, .165, 'flag', 1.62, .72, .05], [1.18, -.90, .10, 'escort', .62, .80, .05], [-1.30, -1.38, .085, 'escort', .54, .78, .06], [.80, -1.52, .10, 'escort', .54, .66, .05],
  [2.32, -1.26, .235, 'moon', .215, 0, 0], [1.72, -1.50, .075, 'moon', .06, 0, 0], [2.78, -.95, .125, 'foe', .46, PI + .45, -.05], [3.12, -1.42, .10, 'foe', .34, PI + .3, -.04], [2.02, -.80, .07, 'foe', .27, PI + .6, -.06], [3.42, -1.18, .07, 'foe', .24, PI + .2, -.03]];
// ours are blades like the table: a long bow, a sharp side, a keel. Theirs are heavy and round, with horns
const hull = (f, kind, l) => { const end = (v) => (1 - v ** 14) ** .5, big = kind === 'flag', G = kind === 'foe' ? (v) => [.20 * sin(PI * v ** .75) ** .6 * (1 - .35 * exp(-(((v - .52) / .07) ** 2))), .115 * sin(PI * v ** .8) ** .7, .10 * sin(PI * v ** .8) ** .8] : (v) => [(.004 + .086 * smooth(0, .8, v) ** 1.2) * end(v) * (big ? 1 : 1.25), (.002 + .034 * smooth(0, .7, v) + .045 * smooth(.58, .72, v) * smooth(1.02, .80, v)) * end(v), (.002 + .05 * smooth(0, .55, v) * smooth(1.25, .6, v)) * end(v)];
  f.skin((u, v) => { const [w, h, d] = G(v), a = u * TAU, s = sin(a), e = kind === 'foe' ? .9 : 1.9; return [(.5 - v) * l, (s > 0 ? pw(s, e) * h : -(abs(s) ** e) * d) * l, -pw(cos(a), kind === 'foe' ? .9 : 1.1) * w * l]; }, big ? 24 : 14, big ? 30 : 16, liquid, { dense: 0, wrap: true, other: true });
  if (kind === 'foe') for (const [s, t] of [[-1, .1], [1, .1], [0, .2]]) f.tube([[.05 * l, .06 * l, s * .10 * l], [.30 * l, (.10 + t * .4) * l, s * .20 * l], [.62 * l, (.02 + t * .5) * l, s * .13 * l]], (e) => l * .030 * (1.02 - e), liquid, { n: 6, k: 3 });
  else for (const s of [-1, 1]) f.skin((u, v) => { const a = u * TAU, r = 1 - .7 * v; return [(-.33 - .10 * v + cos(a) * .10 * r) * l, (.002 - sin(a) * .006 * r - .03 * v) * l, s * (.07 + .11 * v) * l]; }, 8, 4, liquid, { dense: 0, wrap: true, two: true }); };
function war(f) {
  const x0 = -2.55, x1 = 3.95, zone = (x) => { const w = wide(x), m = smooth(0, .5, x - x0) ** .5 * smooth(0, .4, x1 - x) ** .5; return [BK + .16, BK + .16 + max(.0, w - .29) * m + .0]; };
  // the liquid itself stands up: a swell under each ship, sharp at its crest, and the ship is what the crest becomes. Behind the ship it falls away in a long wake
  const rise = (x, z) => { let h = .0016 * sin(x * 9 + z * 5), up = 0; for (const [a, b, y, k, l, t] of THINGS) { const c = cos(t), s = sin(t), u = (x - a) * c - (z - b) * s, w = (x - a) * s + (z - b) * c, moon = k === 'moon', q = moon ? hypot(u, w) / (l * .62) : hypot(max(0, abs(u + .06 * l) - .24 * l) / (u < 0 ? .24 * l : .10 * l), w / (.028 + .055 * l)); up = hypot(up, (y + (moon ? -l * .80 : .012 * l)) * exp(-(q ** 1.15))); if (moon) h += .004 * cos(q * 5) * exp(-q * .7); else h += .004 * cos(w * 60 / (.5 + l)) * exp(-abs(w) * 5 / l) * smooth(.1, -.4, u / l) * exp(min(0, u) / l); } return h + up; };
  f.skin((u, v) => { const x = lerp(x0, x1, u), [a, b] = zone(x), z = lerp(b, a, v), rim = (1 - (2 * v - 1) ** 10) ** .5 * (1 - (2 * u - 1) ** 40) ** .5; return [x, TOP + .003 + (.010 + rise(x, z)) * rim, z]; }, 190, 34, liquid, { dense: 0 });
  for (const [x, z, y, k, l, t, lean] of THINGS) f.at([x, TOP + y, z], (q) => { if (k === 'moon') q.skin((u, v) => { const a = u * TAU, b = v * PI, r = l * (1 + .012 * sin(a * 3 + b * 5) * sin(b * 4) - .03 * exp(-(((b - 1.1) / .16) ** 2 + ((a - 4.2) / .2) ** 2))); return [-cos(a) * sin(b) * r, -cos(b) * r, sin(a) * sin(b) * r].map((n) => n); }, 24, 16, liquid, { dense: 0, wrap: true }); else hull(q, k, l); }, { ry: t, rz: lean });
}
const stand = (x, look) => ({ p: [x, BK - .30], yaw: -PI / 2, do: 'table', o: { look } });
export const room = { wait: [], dress: [1, '#17181d', '#17181d', '#8d5cff', .58],
  L: 12.4, H: 3.6, W: 4.4, F: 2.0, door: { x: -1, z: -2.3 }, aisle: -2.98, tone: 'dark', rest: -1, open: -.2, seed: 5, dense: 48,
  eye: [-4.35, 1.66, -.42], look: [1.25, 1.02, -1.62], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [0, 0, 0], gain: 34, age: 0,
  probe: [.6, 1.45, -1.05], box: [[-6.3, -.1, -4.3], [6.2, 3.5, 1.9]], air: { thick: .012, mist: [.03, .035, .05], lamps: [] },
  lamps: [[-.5, 2.6, .9], [3.2, 2.6, .6]], people: { spot: 17, glow: 2.5, fill: .6, tones: ['#dfe8ff', '#dfe8ff'] },
  posts: [-1.62, -.42, .78, 1.98, 3.12].map((x) => stand(x)),
  build: [shell, floor, blade, war],
};
