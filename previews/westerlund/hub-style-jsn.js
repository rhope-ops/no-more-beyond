// The bridge of the Navy: silence before a shot. A long low slit of graphite and wet glass. Five standing shells in a row hold a person at 3 g. One flat blade of light lies at the height of the eyes: it is the map, and the faces are seen through it. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow. The shells stand at z = ROW and look to -z; the sheet of light is at z = PANE; people walk between them
import { S, KIND, lerp } from './hub-room-kit.js';
const { PI, sin, cos, abs, min, max, hypot, exp } = Math, TAU = PI * 2, ROW = .42, PANE = -.98, EYE = [-4.0, 1.66, -2.95], AISLE = -.42, AT = [-1.35, -.05, 1.25, 2.55, 3.85];
const graphite = S('#4c5158', .40, .15, { k: KIND.stone }), wet = S('#2a2e34', .20, 0, { k: KIND.stone }), pad = S('#3b4048', .75, 0, { k: KIND.weave }), rim = S('#9aa3ab', .18, 1), light = (w, e = 3) => S('#cfe6ee', 1, 0, { e, w, k: KIND.lamp }), mark = (e, c = '#d9f2f6') => S(c, 1, 0, { e, w: 0, k: KIND.lamp }), amber = '#ffa23c';
// the slit: floor and roof are two lids that nearly touch all round. Between them is the one blade of light, exact at the height of the eyes
const MX = -.7, MZ = -1.5, LX = 7.0, LZ = 3.6, round = (a, k) => { const c = cos(a), s = sin(a), q = (c ** 4 + s ** 4) ** -.25; return [MX + LX * c * q * k, MZ + LZ * s * q * k]; };
function slit(f) {
  // a square net that is pulled out to the round form, so that there is no pole in the middle
  const lid = (y, m, other) => { const at = (u, v) => { const a = 2 * u - 1, b = 2 * v - 1, k = max(abs(a), abs(b), 1e-6), [x, z] = round(Math.atan2(b, a), k); return [x, y(k), z]; }; f.skin(at, 38, 34, m, { dense: 26, other, pu: (u, v) => { const p = at(u, v); return [p[0], p[2]]; } }); };
  lid((k) => 1.562 * k ** 8, wet, true); lid((k) => 2.46 - .85 * k ** 5, graphite, false);
  f.sheet((u, v) => { const [x, z] = round(u * TAU, 1.012); return [x, lerp(1.545, 1.625, v), z]; }, 72, 1, light(34, 3.6));
}
// a shell: half an egg that is open to the front, higher than a person. Its inside is soft, its edge is a hair of polished metal
function shell(f, x, k) { f.at([x, 0, ROW], (g) => {
  const H = 2.10, prof = (v) => .43 * sin(PI * min(1, .13 + v * .80)) ** .62 * (1 - .22 * v), arc = 1.92, back = (u, v, d) => { const a = lerp(-arc, arc, u), r = prof(v) + d, open = 1 + .10 * abs(a / arc) ** 3; return [sin(a) * r * open, -.02 + v * H, cos(a) * r * .86 + .10 + .10 * (v - .5) ** 2 + (v > .8 ? -.35 * (v - .8) : 0)]; };
  g.skin((u, v) => back(1 - u, v, 0), 18, 18, pad, { dense: 0 }); g.skin((u, v) => back(u, v, .075), 18, 14, graphite, { dense: 0 });
  for (const s of [0, 1]) g.skin((u, v) => { const p = back(s, v, .075 * (s ? u : 1 - u)); return [p[0], p[1], p[2] - .012 * sin(PI * u)]; }, 3, 18, rim, { dense: 0 });
  g.skin((u, v) => back(1 - u, 1, .075 * v), 18, 2, rim, { dense: 0, other: true });
  // three pads take the weight of the body: loins, shoulders, head. They are worn where people lie against them each day
  for (const [y, w, h, d] of [[1.02, .20, .10, .10], [1.38, .24, .12, .09], [1.66, .11, .085, .12]]) g.skin((u, v) => { const a = u * TAU, r = v; return [cos(a) * r * w, y + sin(a) * r * h, .10 + prof(y / H) * .86 - .02 - d * (1 - r ** 4) + .02 * cos(a) ** 2 * r]; }, 16, 5, { ...pad, f: (p, c) => c.map((q) => q * (1 + 1.5 * exp(-(((p[1] - y) / .05) ** 2)))) }, { dense: 0, wrap: true, other: true });
}, { ry: (k - 2) * .05 }); }
// ---------- the pane: a sheet of light with no frame. Lines of a chart: the ways of ships, a world with its rings of height, marks of 5 degrees
function pane(f) {
  const Y0 = 1.28, Y1 = 1.90, B = (x) => PANE - .10 * (1 - ((x - 1.2) / 3.6) ** 2), line = (P, w, m) => { for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = hypot(c - a, d - b) || 1, n = [-(d - b) / l * w, (c - a) / l * w], q = (x, y) => [x, y, B(x)]; if (min(b, d) < Y0 || max(b, d) > Y1) continue; for (const o of [0, 1]) { const k = [q(a - n[0], b - n[1]), q(c - n[0], d - n[1]), q(c + n[0], d + n[1]), q(a + n[0], b + n[1])]; f.quad(...(o ? k.reverse() : k), m); } } }, ring = (x, y, r, w, m, a0 = 0, a1 = TAU, n = 40) => line(Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [x + cos(a) * r, y + sin(a) * r]; }), w, m), dot = (x, y, r, m, n = 10) => { const c = [x, y, B(x)], P = Array.from({ length: n }, (_, i) => [x + cos(i / n * TAU) * r, y + sin(i / n * TAU) * r, B(x)]); P.forEach((p, i) => { const q = P[(i + 1) % n]; f.tri([c, q, p], [[0, 0, -1], [0, 0, -1], [0, 0, -1]], m); f.tri([c, p, q], [[0, 0, 1], [0, 0, 1], [0, 0, 1]], m); }); };
  const W = mark(1.5), T = mark(.55), A = mark(2.2, amber); line([[-2.5, 1.585], [-.2, 1.585]], .0022, T); line([[1.0, 1.585], [4.9, 1.585]], .0022, T); line(Array.from({ length: 25 }, (_, i) => [lerp(-2.6, 5.0, i / 24), Y1 - .002]), .0035, W); line(Array.from({ length: 25 }, (_, i) => [lerp(-2.6, 5.0, i / 24), Y0 + .003]), .0035, W); for (let i = 0; i <= 76; i++) { const x = -2.6 + i * .1; line([[x, Y0 + .004], [x, Y0 + (i % 5 ? .014 : .034)]], .0016, i % 5 ? T : W); }
  for (let i = 0; i < 9; i++) ring(.45, 1.55, .035 + i * .030, i % 4 ? .0013 : .0026, i % 4 ? T : W, 0, TAU, 48); for (let i = 0; i < 7; i++) line(Array.from({ length: 17 }, (_, k) => { const a = lerp(-PI / 2, PI / 2, k / 16), q = (i - 3) / 3.2; return [.45 + .275 * q * cos(a), 1.55 + .275 * sin(a)]; }), .0011, T);
  ring(.45, 1.55, .98, .0016, T, -.36, .36, 14); ring(.45, 1.55, 1.75, .0016, T, -.2, .2, 12); dot(1.42, 1.61, .024, W, 14); ring(1.42, 1.61, .046, .0014, T, 0, TAU, 20); dot(3.55, 1.74, .042, T, 18); ring(3.55, 1.74, .075, .0018, W, .6, 5.2, 24);
  const own = Array.from({ length: 34 }, (_, i) => { const t = i / 33; return [lerp(-2.2, 2.9, t), 1.40 + .30 * sin(t * 2.7) - .10 * t]; }); line(own, .0034, A); const wedge = (x, y, l, t, m) => { const c = cos(t), s = sin(t), p = (u, v) => [x + u * c - v * s, y + u * s + v * c, B(x + u * c)], Q = [p(l, 0), p(-l * .7, l * .42), p(-l * .4, 0), p(-l * .7, -l * .42)], n = [[0, 0, 1], [0, 0, 1], [0, 0, 1]], b = [[0, 0, -1], [0, 0, -1], [0, 0, -1]]; for (const k of [[0, 1, 2], [0, 2, 3]]) { f.tri(k.map((i) => Q[i]), n, m); f.tri([k[0], k[2], k[1]].map((i) => Q[i]), b, m); } };
  for (const [i, l] of [[13, .050], [11, .032], [10, .028]]) wedge(own[i][0], own[i][1] + (l < .05 ? (i % 2 ? .05 : -.055) : 0), l, .30, A); for (const [x, y, t] of [[2.35, 1.42, 2.9], [2.62, 1.48, 2.9], [2.52, 1.36, 2.9], [3.0, 1.62, 3.3], [4.2, 1.45, 2.8], [-1.6, 1.74, .2]]) wedge(x, y, .034, t, W);
  for (let i = 0; i < 110; i++) { const x = f.rand(-2.5, 4.9), y = f.rand(Y0 + .05, Y1 - .04); dot(x, y, f.rand(.0018, .0042), i % 5 ? T : W, 5); }
  // the light that the sheet gives to the faces: a soft band without a body, that only the light tool sees from the side of the people
  f.sheet((u, v) => { const x = lerp(-2.6, 5.0, u); return [x, Y1 + .012 - .010 * v, B(x) + .001]; }, 16, 1, light(80, 1.8)); f.sheet((u, v) => { const x = lerp(-2.6, 5.0, 1 - u); return [x, Y1 + .012 - .010 * v, B(x) - .001]; }, 16, 1, light(60, 1.8));
}
export const room = { wait: [], dress: [3, '#3d434b', '#2a2e34', '#cfe6ee', .7],
  L: 12, H: 2.6, W: 5.2, F: 2, door: { x: -1, z: AISLE }, aisle: AISLE, tone: 'dark', rest: -1, open: 1.9, seed: 17, dense: 30,
  eye: EYE, look: [1.1, 1.30, .02], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [0, 0, 0], gain: 6, age: 0,
  probe: [.6, 1.3, -1.9], box: [[-6.6, 0, -5.1], [6.2, 2.4, 1.9]], air: { thick: .020, mist: [.016, .020, .024], lamps: [] },
  lamps: [[.2, 1.75, -1.3], [2.8, 1.75, -1.3]], people: { spot: 46, glow: 3.4, fill: 1.1, tones: ['#d4ebf2', '#d4ebf2'] },
  posts: AT.map((x) => ({ p: [x, ROW + .06], yaw: PI / 2, do: 'brace' })),
  build: [slit, (f) => AT.forEach((x, k) => shell(f, x, k)), pane],
};
