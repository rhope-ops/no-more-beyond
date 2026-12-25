// The bridge of the Spacers Guild: a working ship that hangs on its lines. A great rock stands outside, and the ship is tied to it; the lines come in through the ring of the window and people work them by hand. The hull has been mended by three generations. Their map is a net of cord in a hoop, and each world on it is a stone that somebody brought from there. Few things are green: one old small tree with its own lamp, and a strip of moss. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow and to the window, the middle of the hull is z = C, y = M. People float. The hull goes on below y = 0
import { S, KIND, lerp, sub, add, mul, unit, cross, rgb } from './hub-room-kit.js';
const { PI, sin, cos, abs, min, max, sign, sqrt, hypot, exp, floor: down } = Math, TAU = PI * 2, C = -1.2, M = 1.5, AISLE = -.35, XW = 4.35, RW = 1.92;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, hash = (a, b) => { const x = sin(a * 127.1 + b * 311.7) * 43758.5; return x - down(x); };
const coat = (c, r = .52) => S(c, r, .35, { k: KIND.stone }), bare = S('#a9a8a2', .30, 1), worn = S('#cfc9ba', .20, 1), frame = S('#50545a', .42, .3, { k: KIND.stone }), cord = (c, r = .85) => S(c, r, .7, { k: KIND.stone }), linen = cord('#d3c7a8'), live = cord('#d2612a', .6), grip = cord('#3b3733', .75), glow = (c, e, w) => S(c, 1, 0, { e, w, k: KIND.lamp });
// ---------- the hull. a: angle round it, PI is the port side, out: metres to the outside
const girth = (x) => (1 - .17 * smooth(2.4, XW, x)) * sqrt(max(0, 1 - max(0, (-5 - x) / 1.7) ** 2.4)), soft = (c) => sign(c) * abs(c) ** .84;
const shell = (x, a, out = 0) => { const g = girth(x); return [x, M + (2.32 * g + out) * soft(sin(a)), C + (2.72 * g + out) * soft(cos(a))]; };
const FRAMES = [-3.4, -1.85, -.3, 1.25, 2.8];
const PAINT = ['#a6a8a5', '#a9aaa5', '#9da09f', '#b1afa6', '#969a99', '#66777e', '#a5793f', '#7f8580'].map((c) => coat(c));
function hull(f) {
  // plates of three generations: each has its own colour, and dust and hands have made them dark along the frames
  const NU = 42, NV = 35, cell = (i, j) => { const r = down(j / 5); return [down((i + (r % 2) * 3) / 6), r]; }, skinOf = PAINT.map((s) => ({ ...s, f: (p, c) => { const d = min(...FRAMES.map((x) => abs(x - p[0]))), k = 1 - .38 * exp(-((d / .22) ** 1.5)) - .22 * smooth(.6, -.7, p[1]); return c.map((v, i) => v * k * (1 - [0, .04, .09][i] * smooth(.8, -.6, p[1]))); } }));
  f.skin((u, v) => shell(lerp(-6.69, XW, u), v * TAU), NU, NV, skinOf[0], { dense: 22, other: true, tint: (i, j) => { const [a, b] = cell(i, j), h = hash(a, b); return skinOf[down(h ** 1.25 * 7.99)]; } });
  // the frames: a deep dark web, and an edge that a thousand hands have made bright
  for (const x of FRAMES) { f.skin((u, v) => { const q = [[-.075, .04], [-.045, -.10], [-.02, -.155], [.02, -.155], [.045, -.10], [.075, .04]], k = u * 5, i = min(4, down(k)), e = k - i; return shell(x + lerp(q[i][0], q[i + 1][0], e), v * TAU, lerp(q[i][1], q[i + 1][1], e)); }, 5, 40, frame, { dense: 0, other: true }); f.skin((u, v) => shell(x + .034 * cos(u * TAU), v * TAU, -.165 - .022 * sin(u * TAU)), 4, 40, { ...worn, f: (p, c) => c.map((q) => q * (.55 + .45 * smooth(.2, .8, .5 + .5 * sin(p[1] * 3 + p[2] * 2.3 + x)))) }, { dense: 0 }); }
  // rails for the hands, from end to end
  for (const a of [.42, 1.12, 2.02, 2.86, 3.72, 5.75]) f.tube(Array.from({ length: 11 }, (_, i) => shell(lerp(-6, XW - .1, i / 10), a, -.125)), .0165, { ...worn, f: (p, c) => c.map((q) => q * (.7 + .3 * sin(p[0] * 4 + a * 9))) }, { n: 6, k: 1, soft: false });
}
// plates that somebody put over a hole, with the seam of the weld round them. x, angle, half length, half height in radians
function mended(f) { for (const [x, a, l, h, c, t] of [[.42, 3.42, .42, .15, '#b5823c', .10], [2.02, 3.02, .46, .20, '#8f9ba0', -.12], [-.98, 2.45, .36, .13, '#6f8188', .08], [2.05, 1.35, .40, .16, '#c0b9a8', .1], [1.95, 6.05, .36, .18, '#8b5b3a', -.08], [.55, .55, .44, .14, '#a7a69e', .06]]) {
  const P = (u, v, o) => { const p = 2 * u - 1, q = 2 * v - 1, r = max(abs(p), abs(q)) / (abs(p) ** 5 + abs(q) ** 5 + 1e-9) ** .2, X = p * r * l, Y = q * r * h; return shell(x + X + t * Y, a + Y - t * X * .3, -o); }, e = (v) => smooth(0, .06, min(v, 1 - v));
  f.skin((u, v) => P(u, v, .004 + .018 * e(u) * e(v)), 10, 8, { ...S(c, .38, 1), f: (p, k) => k.map((q) => q * (.75 + .35 * hash(down(p[0] * 9), 3))) }, { dense: 0, other: true });
  f.tube(Array.from({ length: 33 }, (_, i) => { const s = i / 32 * 4, k = down(s) % 4, z = s % 1; return P(...[[z, 0], [1, z], [1 - z, 1], [0, 1 - z]][k], .006 + .003 * sin(i * 7)); }), (z) => .0095 + .002 * sin(z * 190), S('#77726a', .4, 1), { n: 3, k: 1, soft: false }); } }
// ---------- the window, and the rock that they live from
const ROCK = [17.5, .1, -4.6], RR = 4.4, SUN = unit([-.42, .52, .74]), toEye = unit(sub([-4, 1.6, .4], ROCK)), RU = unit(cross([0, 1, 0], toEye)), RV = cross(toEye, RU), dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rough = (d) => { const [x, y, z] = d; let h = .16 * sin(x * 2.3 + 1.7 * y + 1) + .12 * sin(z * 3.1 - y * 2 + .5), k = 5, a = .05; for (let i = 0; i < 4; i++) { h += a * (1 - 2 * abs(sin(x * k + 2.1 * sin(y * k * .6 + i)) * cos(z * k * .9 + 1.7 * sin(x * k * .5 - i)))); k *= 1.95; a *= .55; } for (const [cx, cy, cz, r] of [[-.75, .55, .35, .30], [-.90, -.05, .42, .16], [-.55, -.1, .83, .22], [-.88, .40, -.25, .13]]) { const q = hypot(x - cx, y - cy, z - cz) / r; h += q < 1 ? -.32 * r * (1 - q * q) : .10 * r * exp(-(q - 1) * 5); }
  // the mine: steps cut into the side that the ship looks at
  const m = hypot((x + .93) / 1.2, y + .22, z - .16) / .40; if (m < 1) { const s = (1 - m) * 6, i = down(s), e = s - i; h = lerp(h, .04 - .055 * (i + smooth(.0, .16, e)), smooth(1, .93, m)); } return 1 + h; };
const onRock = (u, v) => { const a = u * TAU, t = v * 1.62, d = add(mul(toEye, cos(t)), add(mul(RU, sin(t) * cos(a)), mul(RV, sin(t) * sin(a)))); return add(ROCK, mul(d, RR * rough(d))); };
function outside(f) {
  const shade = (p) => { const d = unit(sub(p, ROCK)), t = unit(cross(abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0], d)), b = cross(d, t), e = .012, q = (v) => { const w = unit(v); return mul(w, rough(w)); }, o = q(d), n = unit(cross(sub(q(add(d, mul(t, e))), o), sub(q(add(d, mul(b, e))), o))), l = max(0, dot3(n, SUN)), m = hypot((d[0] + .93) / 1.2, d[1] + .22, d[2] - .16) / .40, c = m < .97 ? [.62, .36, .22] : [.33, .28, .245], k = l * 1.9 + .035; return c.map((v) => v * k * (.85 + .3 * hash(down(d[1] * 60), down(d[2] * 60)))); };
  f.skin(onRock, 57, 26, S('#ffffff', 1, 0, { e: 1, w: .4, k: KIND.lamp, f: shade }), { dense: 0, wrap: true, other: true });
  // lamps of the people who work in the mine: they show how large it is
  for (let i = 0; i < 15; i++) { const a = i * 2.4, r = .06 + .30 * hash(i, 1), d = unit([-.93, -.22 + r * sin(a), .16 + r * cos(a)]), p = add(ROCK, mul(d, RR * rough(d) + .05)), s = .018 + .02 * hash(i, 2), n = toEye; f.tri([add(p, mul(RU, -s)), add(p, mul(RU, s)), add(p, mul(RV, s * 1.6))], [n, n, n], glow('#ffd9a0', 5, 0)); }
  for (let i = 0; i < 130; i++) { const y = f.rand(-13, 16), z = f.rand(-24, 14), s = .014 + .035 * f.r() ** 5; f.tri([[34, y - s, z - s], [34, y - s, z + s], [34, y + s, z]], [0, 1, 2].map(() => [-1, 0, 0]), glow(['#ffffff', '#cfdcff', '#ffe2c0'][i % 3], .5 + 2.2 * f.r(), 0)); }
  // the sun, that nobody sees from here: its light comes through the window and lies on the port side
  f.quad([10.2, 3.2, 2.4], [10.2, 3.2, 3.4], [10.2, 4.2, 3.4], [10.2, 4.2, 2.4], glow('#fff6ea', .001, 105));
}
function ring(f) { // the ring of the window: thick, turned from one piece
  const P = [[-.34, .46], [-.30, .10], [-.16, .02], [-.02, 0], [.10, .05], [.20, .04], [.30, .10]], q = (k, c) => { const i = min(5, down(k * 6)), e = k * 6 - i; return lerp(P[i][c], P[i + 1][c], e); };
  f.skin((u, v) => { const a = v * TAU, r = RW + q(u, 1); return [XW + q(u, 0), M + .06 + r * sin(a) * .97, C + r * cos(a)]; }, 9, 48, { ...S('#6a6e72', .30, 1), f: (p, c) => c.map((v) => v * (.8 + .3 * abs(sin(hypot(p[1] - M, p[2] - C) * 22)))) }, { dense: 0 });
}
// ---------- the lines. Each one comes from the rock, through an eye in the ring, over a block, to the place where hands work it
const eyeAt = (a) => [XW - .10, M + .06 + (RW - .10) * .97 * sin(a), C + (RW - .10) * cos(a)], DRUM = [-.10, .62, -3.12];
const PULL = [[3.42, 1.80, -1.98], [3.42, 1.72, -1.36]]; // where the pilot holds the two lines of the bow
function eyeRing(f, p, s = .055) { f.along(p, add(p, [.4, 0, 0]), (g) => g.turn([[-.035, s * 1.25], [-.02, s * .8], [0, s * .62], [.02, s * .8], [.035, s * 1.25], [.03, s * 1.6], [-.03, s * 1.6], [-.035, s * 1.25]], worn, { n: 14 })); }
function block(f, p, d, r = .11) { // a wheel in two cheeks. d: the way its strap goes to the hull
  const y = unit(d); f.along(p, add(p, y), (g) => { for (const s of [-1, 1]) g.box(0, .02, s * .036, r * 1.5, r * 2.3, .016, grip, { b: .006 }); g.at([0, 0, -.022], (q) => q.turn([[0, 0], [0, r], [.012, r * .82], [.032, r * .82], [.044, r], [.044, 0]], bare, { n: 18, hard: true }), { rx: PI / 2 }); }); f.tube([add(p, mul(y, r)), add(p, mul(y, r + .5))], .018, grip, { n: 5, k: 1, soft: false }); }
function lines(f) {
  const far = (i) => { const d = unit(add([-.93, -.12, .16], [0, .24 * sin(i * 2.4 + 1), .30 * cos(i * 2.4)])); return add(ROCK, mul(d, RR * rough(d))); }, go = (P, r, s, n = 6) => f.tube(P, r, s, { n, k: 1, soft: false });
  [[2.62, 0], [3.35, 1], [3.85, 2], [5.6, 3], [.35, 4], [1.95, 5]].forEach(([a, i]) => { const e = eyeAt(a); eyeRing(f, e); f.tube([e, far(i)], (t) => .013 + .012 * t, live, { n: 5, k: 1, soft: false }); });
  // two lines of the bow: to the hands of the pilot, and slack behind them
  for (const [k, a, s] of [[0, 2.62, -1], [1, 1.95, 1]]) { const e = eyeAt(a), h = PULL[k]; go([e, h], .011, live); f.tube([h, add(h, [.02, -.12, .04 * s]), add(h, [.16, -.50, .26 * s]), add(h, [.30, -.98, .40 * s]), add(h, [.62, -.95, .22 * s]), add(h, [.60, -.62, .10 * s])], .011, live, { n: 6, k: 6 }); }
  // the heavy line: over a block on the last frame to the drum
  { const b = [2.8, .72, -3.10]; go([eyeAt(3.85), add(b, [.05, .12, 0]), add(b, [-.04, .125, 0]), [DRUM[0] + .12, DRUM[1] + .345, DRUM[2] + .02]], .0165, live, 7); block(f, b, [0, -.5, -.8]); }
  { const c = [1.25, 2.95, -2.75]; go([eyeAt(3.35), [2.8, 1.62, -3.22], c, [-.3, 2.72, -2.95], [-3.4, 2.5, -3.05]], .012, live, 5); block(f, c, [0, .5, -.5], .08); }
  { go([eyeAt(.35), [2.75, 2.45, .72], [1.25, 3.05, .30], [-3.4, 3.05, .35]], .012, live, 5); block(f, [1.25, 3.08, .30], [0, .8, .3], .08); }
  // the cord by which people pull themselves along the way
  go([shell(-1.85, .30, -.12), [-1.2, 1.35, AISLE + .32], [4.1, 1.35, AISLE + .32]], .005, grip, 5);
}
function drum(f) { // the winch: a line as long as a day's walk, wound by hand
  const [x, y, z] = DRUM, L = .74; f.at([x - L / 2, y, z], (g) => {
    g.skin((u, v) => { const a = -v * TAU, w = u * L, r = .305 + .016 * abs(sin(w / .034 * PI + a * .5)) + .028 * smooth(.35, .3, u) * smooth(.02, .08, u) + .02 * smooth(.62, .7, u); return [w, r * sin(a), r * cos(a)]; }, 60, 18, { ...live, f: (p, c) => c.map((v) => v * (.72 + .5 * hash(down((p[0] + 9) / .068), 7))) }, { dense: 0, other: true });
    for (const s of [0, 1]) g.at([s * L, 0, 0], (q) => q.turn([[-.028, .06], [-.028, .40], [-.018, .455], [0, .47], [.018, .455], [.028, .40], [.028, .06]], { ...coat('#7f8b8c', .36), f: (p, c) => c.map((v) => v * (hypot(p[1] - y, p[2] - z) > .43 ? 1.5 : .8)) }, { n: 32 }), { rz: -PI / 2 });
    g.rod([-.16, 0, 0], [L + .16, 0, 0], .05, bare, { n: 14 }); });
  for (const s of [-1, 1]) f.skin((u, v) => { const t = v, a = u * TAU, p = [x + s * (L / 2 + .11), y - .02 - .55 * t * t, z - .05 - .62 * t], w = .10 + .10 * t * t; return add(p, [cos(a) * .035, sin(a) * w * .8, sin(a) * w * .35]); }, 12, 7, frame, { dense: 0, wrap: true, two: true });
}
// ---------- the map: a net of cord in a bent hoop. The middle is the star, and each world is a stone from that world
const MID = [1.62, 1.62, -2.05], AX = unit([-.72, .34, .60]), AU = unit(cross([0, 1, 0], AX)), AV = cross(AX, AU), RING = [.22, .42, .66, .92], RIM = 1.12, WAY = 15;
const node = (r, a) => add(MID, add(add(mul(AU, r * cos(a)), mul(AV, r * sin(a))), mul(AX, .10 * r * sin(a * 2 + .6)))), spoke = (i) => i / WAY * TAU + .10 * sin(i * 2.7), pulled = (k, i) => RING[k] * (1 + .10 * sin(i * 1.9 + k * 2.3));
const WORLDS = [[0, 4, .036, '#8d8579'], [1, 11, .052, '#c98f4a'], [2, 6, .066, '#3f6f88'], [3, 1, .050, '#a5533a'], [3, 9, .098, '#c7b089'], [3, 5, .044, '#7b9a93'], [2, 13, .034, '#5d5a62']], at = (k, i) => node(pulled(k, i), spoke(i));
function stone(f, p, r, c, n = 1) { f.at(p, (g) => g.skin((u, v) => { const a = -u * TAU, t = .02 + v * (PI - .04), d = [cos(a) * sin(t), cos(t), sin(a) * sin(t)]; let h = 9; for (let i = 0; i < 9; i++) { const y = 1 - 2 * (i + .5) / 9, q = i * 2.4 + n, s = sqrt(1 - y * y), k = d[0] * s * cos(q) + d[1] * y + d[2] * s * sin(q); if (k > .1) h = min(h, (.82 + .16 * hash(i, n)) / k); } return mul(d, r * min(1.12, h)); }, 14, 9, { ...S(c, .55, .5, { k: KIND.stone }), f: (q, k) => k.map((v) => v * (.75 + .5 * hash(down(q[0] * 60), down(q[1] * 50)))) }, { dense: 0, wrap: true, other: true })); }
function map(f) {
  const knot = (p, r, s, n = 6) => f.at(p, (q) => q.turn([[-r * .9, 0], [-r * .5, r * .8], [r * .4, r * .85], [r * .9, 0]], s, { n })), rim = (a) => RIM * (1 + .012 * sin(a * 3 + 1));
  // the hoop: a rail from an older ship, bent on somebody's knee, wrapped where hands take it
  f.tube(Array.from({ length: 61 }, (_, i) => node(rim(i / 60 * TAU), i / 60 * TAU)), .017, worn, { n: 7, k: 1, soft: false }); for (const [a, l] of [[.6, .30], [2.5, .34], [3.7, .26], [5.4, .32]]) f.tube(Array.from({ length: 9 }, (_, i) => node(rim(a + l * i / 8), a + l * i / 8)), (e) => .024 + .002 * sin(e * 80), grip, { n: 7, k: 2 });
  for (let i = 0; i < WAY; i++) { const a = spoke(i); f.tube([MID, ...RING.map((_, k) => at(k, i)), node(rim(a), a)], .0052, linen, { n: 4, k: 1, soft: false }); f.at(node(rim(a), a), (q) => q.turn([[-.028, .021], [0, .025], [.028, .021]], linen, { n: 6 })); }
  RING.forEach((_, k) => { for (let i = 0; i < WAY; i++) { f.tube([at(k, i), node(pulled(k, (i + 1) % WAY), spoke((i + 1) % WAY) + (i + 1 === WAY ? TAU : 0))], .0045, linen, { n: 4, k: 1, soft: false }); knot(at(k, i), .0115, linen, 4); } });
  f.at(MID, (q) => q.turn(Array.from({ length: 9 }, (_, i) => [-cos(i / 8 * PI) * .078, sin(i / 8 * PI) * .078]), glow('#ffb860', 2.4, 7), { n: 16 })); WORLDS.forEach(([k, i, r, c], n) => stone(f, at(k, i), r, c, n + 1));
  // the way of this ship: a line of the colour of the live lines, and small beads of steel that are ships
  f.tube([[2, 6], [2, 7], [3, 8], [3, 9]].map(([k, i]) => add(at(k, i), mul(AX, .012))), .008, live, { n: 6, k: 4 }); for (const [k, i, e] of [[2, 6, .5], [2, 7, .45], [1, 2, .4], [3, 12, .6], [0, 9, .5], [2, 0, .3]]) knot(at(k, i).map((v, j) => lerp(v, at(k, (i + 1) % WAY)[j], e) + AX[j] * .014), .019, worn, 9);
  // it hangs on the hull by five cords
  for (const a of [.35, 1.35, 2.35, 3.95, 5.35]) { const p = node(rim(a), a), d = unit(sub(p, MID)); let e = p; for (let i = 0; i < 80; i++) { const q = add(e, mul(d, .05)); if (hypot((q[1] - M) / 2.2, (q[2] - C) / 2.6) > 1 || (q[2] > -1.35 && q[1] < 2.75)) break; e = q; } if (hypot(...sub(e, p)) > .5) f.tube([p, e], .007, linen, { n: 5, k: 1, soft: false }); }
}
// ---------- the tools: they stand behind two bands on the port side, each in its place. Local: y up along the hull, z into the room
const onWall = (f, x, a, fn, out = -.02) => { const p = shell(x, a, out), q = shell(x, a - .02, out), t = unit(sub(q, p)); f.at(p, fn, { rx: Math.atan2(t[2], t[1]) }); };
function tools(f) {
  const steel = S('#8f9190', .26, 1), dark = S('#4c4a47', .36, 1), red = coat('#8d3a22', .45), yellow = coat('#c08a2c', .45), A = 2.72;
  for (const a of [A - .10, A + .10]) f.skin((u, v) => { const x = lerp(-.12, 1.08, u); return shell(x, a + (v - .5) * .022, -.045 - .030 * abs(sin(u * PI * 7)) ** .6); }, 56, 2, grip, { dense: 0, two: true });
  const put = (i, fn) => onWall(f, -.035 + i * .171, A, fn, -.05);
  put(0, (g) => { g.tube([[0, -.52, 0], [0, .40, 0], [0, .49, .02], [.0, .55, .07]], (e) => .015 - .004 * smooth(.9, 1, e), dark, { n: 7, k: 3, caps: true }); g.box(0, -.55, 0, .045, .10, .010, steel, { b: .004 }); });
  put(1, (g) => { g.turn([[-.46, .016], [-.44, .021], [-.20, .019], [.24, .014]], cord('#b08a5a', .6), { n: 9 }); g.box(0, .29, 0, .07, .075, .075, steel, { b: .012 }); g.at([.035, .29, 0], (q) => q.turn([[0, .034], [.05, .040], [.075, .036], [.08, 0]], steel, { n: 12 }), { rz: -PI / 2 }); g.box(-.095, .29, 0, .12, .022, .05, steel, { b: .008 }); });
  put(2.05, (g) => { g.turn([[-.40, 0], [-.40, .036], [-.12, .042], [-.10, .062], [.10, .066], [.13, .05], [.16, .028], [.20, .024]], yellow, { n: 14 }); g.skin((u, v) => { const a = u * TAU, y = .20 + v * .38, r = .012 + .020 * (.5 + .5 * cos(a - v * 26)); return [cos(a) * r, y, sin(a) * r]; }, 9, 26, steel, { dense: 0, wrap: true, other: true }); g.tube([[.04, -.02, 0], [.13, -.05, .01], [.13, -.20, .01], [.04, -.24, 0]], .014, grip, { n: 6, k: 3 }); });
  put(3.2, (g) => { g.turn([[-.50, .014], [.42, .014]], steel, { n: 8 }); for (const s of [-1, 1]) g.tube([[0, .40, 0], [s * .05, .47, 0], [s * .055, .54, 0], [s * .02, .60, 0]], (e) => .014 - .007 * e, steel, { n: 6, k: 3 }); g.turn([[-.52, .02], [-.36, .022]], red, { n: 9 }); });
  put(4.2, (g) => { for (let i = 0; i < 4; i++) { const r = .135 + .006 * sin(i * 2.4), z = .012 + .013 * (i % 3); g.tube(Array.from({ length: 21 }, (_, k) => [cos(k / 20 * TAU) * r * .72, sin(k / 20 * TAU) * r * 1.5 - .05 + .008 * i, z]), .0075, i % 2 ? linen : live, { n: 5, k: 1, soft: false }); } g.tube([[-.03, .16, .06], [.035, .17, .06], [.03, .10, .07], [-.03, .11, .06], [-.02, .17, .07]], .0085, live, { n: 5, k: 3 }); });
  put(5.4, (g) => { g.box(0, -.10, .01, .115, .40, .075, red, { b: .02 }); g.box(0, -.10, .05, .07, .24, .02, grip, { b: .008 }); g.turn([[.10, .030], [.17, .030], [.22, .018], [.44, .015], [.47, .024], [.52, .021], [.52, .012]], dark, { n: 12 }); });
}
// ---------- what is only theirs: the hand of each child of the ship, in paint; one blanket; the tree that a grandmother brought
function hands(f) { const c = ['#b4512c', '#3f6f88', '#d0a040', '#e6dfcf', '#5a7a52', '#8a3b30']; for (let i = 0; i < 11; i++) { const m = S(c[(i * 5) % 6], .8, .3, { k: KIND.stone }), s = i % 2 ? 1 : -1, x = -.95 + .17 * ((i * 3) % 4) + .02 * sin(i * 5), a = 3.10 - i * .040 - .02 * (i % 2); onWall(f, x, a, (g) => { const blob = (x, y, a, b, t) => { const P = Array.from({ length: 11 }, (_, k) => { const q = k / 10 * TAU, u = cos(q) * a, v = sin(q) * b; return [x + u * cos(t) - v * sin(t), y + u * sin(t) + v * cos(t), .003]; }); for (let k = 0; k < 10; k++) g.tri([[x, y, .003], P[k], P[k + 1]].map((p) => g.p(p)), [0, 1, 2].map(() => g.d([0, 0, 1])), m); }; blob(0, 0, .036, .040, 0); blob(s * .050, -.004, .011, .032, -s * .85); [[-.030, .066, .034, .16], [-.010, .080, .038, .04], [.012, .078, .037, -.06], [.032, .060, .030, -.18]].forEach(([x, y, l, t]) => blob(x * s, y, .0095, l, t * s)); }); } }
const FAMILY = ['#b9ab8c', '#85594a', '#46566a', '#a98a55', '#667360', '#74463f', '#cbc2ae', '#4c5f62'];
function blanket(f) { const NU = 20, NV = 14, P = (u, v) => shell(lerp(.02, 1.92, u) - .05 * sin(PI * v), lerp(5.98, 5.42, v), -.10 - .20 * sin(PI * u) * sin(PI * v) - .012 * sin(u * 21) * sin(v * 9)); // a bed: somebody can sleep behind it
  f.skin(P, NU, NV, S('#b9ab8c', .95, 0, { k: KIND.weave }), { dense: 26, two: true, pu: (u, v) => [u * NU * .25, v * NV * .25], live: (u, v) => .5 * sin(PI * u) * sin(PI * v), seam: (i, j) => (i % 4 === 0 && i ? 1 : 0) + (i % 4 === 3 && i + 1 < NU ? 2 : 0) + (j % 4 === 0 && j ? 4 : 0) + (j % 4 === 3 && j + 1 < NV ? 8 : 0), tint: (i, j) => { const k = hash(down(i / 4) + 3, down(j / 4) + 1); return S(rgb(FAMILY[down(k * 7.99)]).map((v, q) => lerp(v, [.17, .13, .10][q], .68) * (.75 + .35 * hash(down(i / 4), down(j / 4) + 9))), .95, 0, { k: KIND.weave }); } });
  for (const [u, v] of [[0, 0], [.33, 0], [.66, 0], [1, 0], [0, 1], [.33, 1], [.66, 1], [1, 1]]) { const p = P(u, v), a = lerp(5.98, 5.42, v) + (v ? -.10 : .10); f.tube([p, shell(p[0] + (u - .5) * .1, a, -.02)], .009, linen, { n: 5, k: 1, soft: false }); } }
const TREE = [2.25, 1.62, .62];
function tree(f) {
  const [x, y, z] = TREE, bark = S('#5b4533', .8, .8, { k: KIND.stone }), leaf = (p, d, l, c) => { d = unit(d); const s = unit(cross(d, unit(sub([-4.1, 1.7, .45], p)))), n = unit(cross(s, d)), w = l * .30, b = add(p, add(mul(d, l * .5), mul(s, w))), e = add(p, mul(d, l)), g = add(p, add(mul(d, l * .5), mul(s, -w))), m = S(c, .42, 0, { k: KIND.blade }); f.tri([p, b, e], [n, n, n], m, [[0, 0], [.5, 1], [1, 0]]); f.tri([p, e, g], [n, n, n], m, [[0, 0], [1, 0], [.5, -1]]); };
  // the pot broke one time: the seam is of bright metal
  f.at([x, y - .30, z], (g) => { g.skin((u, v) => { const a = -u * TAU, q = [[.02, 0], [.12, .01], [.17, .09], [.165, .17], [.135, .215], [.115, .20]], k = v * 5, i = min(4, down(k)), e = k - i, r = lerp(q[i][0], q[i + 1][0], e); return [cos(a) * r, lerp(q[i][1], q[i + 1][1], e), sin(a) * r]; }, 26, 10, S('#8f9a96', .28, .3, { k: KIND.stone }), { dense: 0, wrap: true }); g.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = 2.6 + .5 * t + .12 * sin(i * 2.6), r = lerp(.145, .172, sin(t * PI)) + .002; return [cos(a) * r, .035 + t * .16, sin(a) * r]; }), .0045, S('#e0b45a', .22, 1), { n: 4, k: 1 }); g.sheet((u, v) => { const a = -u * TAU, r = .125 * (1 - v) + .001; return [cos(a) * r, .20 + .035 * sin(v * PI / 2) + .006 * sin(a * 5) * (1 - v), sin(a) * r]; }, 18, 4, S('#4f6632', .95, .4, { k: KIND.hedge }), { two: true }); });
  // an old trunk that turned many times, because nobody told it where up is
  const T = [[0, -.09, 0], [.02, .02, .01], [-.05, .10, .02], [-.03, .18, -.03], [.06, .24, -.03], [.08, .32, .02], [.02, .39, .04]].map((p) => add(TREE, p)); f.tube(T, (e) => .030 * (1 - .62 * e) + .014 * exp(-e * 14), bark, { n: 8, k: 4 });
  const B = [[1, [-.17, .13, .10]], [2, [-.20, .24, -.04]], [3, [.20, .20, .13]], [4, [.24, .28, -.10]], [5, [.16, .42, .10]], [6, [-.08, .50, .06]], [6, [.07, .50, -.05]], [4, [-.12, .33, -.14]]]; for (const [i, e] of B) { const a = T[i], b = add(TREE, e), m = a.map((v, k) => lerp(v, b[k], .5) + (k === 1 ? .025 : 0)); f.tube([a, m, b], (t) => .0105 * (1 - .7 * t), bark, { n: 5, k: 3 }); for (let j = 0; j < 30; j++) { const q = f.rand(0, TAU), h = f.rand(-.6, 1), s = f.rand(.02, .075), p = add(b, [cos(q) * s * 1.2, h * .032, sin(q) * s * 1.2]); leaf(p, [cos(q) + .1, .55 + h * .4, sin(q)], f.rand(.024, .042), ['#5f7f3a', '#4d6d33', '#7c9446', '#3f5a2e'][j % 4]); } }
  // its lamp: a hood of beaten metal, on an arm from the frame; and three cords, so that it does not drift away
  f.at([x + .03, y + .74, z], (g) => { g.turn([[0, .15], [.05, .115], [.085, .05], [.09, .012]], S('#a8763c', .28, 1), { n: 22 }); g.quad([-.05, .03, -.05], [.05, .03, -.05], [.05, .03, .05], [-.05, .03, .05], glow('#fff0d0', 6, 70)); });
  f.tube([[x + .03, y + .82, z], [x + .10, y + 1.0, z + .05], [x + .42, y + 1.12, z + .22], [2.8, y + 1.02, z + .52]], .011, bare, { n: 7, k: 5 }); for (const [a, e] of [[.3, [2.8, .72, z + .72]], [2.5, [1.25, .95, 1.10]], [4.4, [2.8, .15, 0]]]) f.tube([[x + cos(a) * .165, y - .17, z + sin(a) * .165], e], .005, linen, { n: 4, k: 1, soft: false });
  // the strip of moss: it lives where water comes out of the air, along one frame
  f.skin((u, v) => { const a = lerp(6.10, 7.0, u), e = sin(PI * u) ** .3; return shell(2.8 - .085 - .06 * sin(v * PI) * e, a, lerp(-.13, .03, v) * (.6 + .4 * e) - .02 * sin(u * 40) * sin(v * PI)); }, 26, 5, S('#46602c', .98, 1, { k: KIND.stone }), { dense: 0, two: true });
}
function light(f) { // work light: long lamps behind the edge of the frames, over the heads
  for (const [x, a, b] of [[-.3, 1.15, 2.05], [2.8, 1.25, 1.95], [-3.4, 1.0, 2.2]]) for (let i = 0; i < 10; i++) { const q = (e, s) => shell(x - .10 + s * .035, lerp(a, b, e), -.10 - .02 * s), P = [q(i / 10, -1), q((i + 1) / 10, -1), q((i + 1) / 10, 1), q(i / 10, 1)]; f.quad(...P, glow('#fff0de', 1.6, 5)); f.quad(...P.reverse(), glow('#fff0de', 1.6, 5)); }
}
// somebody who floats with both hands on their work. p, q: the right and the left hand, yaw: where they look, far: how far the body is from the work
function work(p, q, yaw, o = {}) { const c = cos(yaw), s = sin(yaw), m = p.map((v, k) => (v + q[k]) / 2), far = o.far ?? .43, x = m[0] - c * far, z = m[2] + s * far, loc = (v) => { const a = v[0] - x, b = v[2] - z; return [a * c - b * s, v[1], a * s + b * c]; }, y = m[1] - (o.up ?? .33); return { p: [x, z], yaw, do: 'drift', o: { y, from: PI, lean: .18, back: .34, look: loc(o.see || m), hands: [p, q].map((v, i) => ({ p: loc(v), d: unit(o.d || [.9, .25, i ? .25 : -.25]), n: o.n || [0, 0, i ? 1 : -1], grip: o.grip ?? .85 })), ...o.o } }; }
const near = (k, i) => add(at(k, i), mul(AX, .03));
export const room = { wait: [], dress: [6, '#6f6a5c', '#4f5a5c', '#7a5a42', .96], move: 'float', ground: false,
  L: 12, H: 4.6, W: 5.4, F: 2.6, door: { x: -1, z: AISLE }, aisle: AISLE, tone: 'dark', rest: -1, open: .7, seed: 21, dense: 24,
  eye: [-4.15, 1.66, .45], look: [1.35, 1.5, -1.75], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [.001, .0012, .002], gain: 16, age: 0,
  probe: [.2, 1.6, -1.2], box: [[-6.6, -.8, -3.9], [XW, 3.8, 1.5]], air: { thick: .012, mist: [.045, .045, .045], lamps: [] },
  lamps: [[2.6, 2.6, .6], [-1.6, 3.0, -1.0]], people: { spot: 42, glow: 4, fill: .75, tones: ['#ffe0b8', '#dfe8f4'] },
  posts: [work(PULL[1], PULL[0], .06, { see: [12, .6, -4], grip: .95, o: { from: -PI / 2 } }), work([DRUM[0] + .20, DRUM[1] + .36, DRUM[2] + .16], [DRUM[0] - .16, DRUM[1] + .35, DRUM[2] + .18], PI / 2, { far: .56, up: .30, n: [0, -1, 0], d: [.9, -.35, 0], grip: .5, o: { lean: .34 } }), work(near(3, 14), near(3, 13), .69, { far: .46 }), work([2.10, 1.70, .70], [2.06, 1.64, .50], -.22, { far: .44, o: { lean: .10 } }) /* somebody looks after the tree each day */],
  build: [hull, mended, outside, ring, lines, drum, map, tools, hands, blanket, tree, light],
};
