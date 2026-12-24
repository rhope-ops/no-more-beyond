// The bridge of the Spacers Guild: a garden with a ship in it. No floor and no ceiling: hoops of bent ash, sails of patchwork that the families have sewn, vines on all sides, one sun behind leaves. People float. The map is a web of cords in the middle of the air: worlds are knots, ships are beads, and the cords pull themselves to where things are. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow, the middle of the garden is z = C, y = M. The garden goes on below y = 0
import { S, KIND, lerp, sub, add, mul, unit, cross, dot, rgb } from './hub-room-kit.js';
const { PI, sin, cos, abs, max, hypot, floor: down } = Math, TAU = PI * 2, C = -1.2, M = 1.45, EYE = [-4.15, 1.66, .45], AISLE = -.35;
const weave = (c, r = .9) => S(c, r, 0, { k: KIND.weave }), ash = S('#b0987a', .42, .3, { k: KIND.stone }), cord = (c) => S(c, .85, .8, { k: KIND.stone }), linen = cord('#d8c8a2'), glass = (c) => S(c, .08), leafy = (c) => S(c, .42, 0, { k: KIND.blade });
const FAMILY = ['#b9ab8c', '#85594a', '#46566a', '#a98a55', '#667360', '#74463f', '#cbc2ae', '#4c5f62', '#96755a', '#6b6472'];
// a leaf of 8 triangles with a fold along its middle. It looks to the eye; the light that comes through it from behind is in the light picture
function leaf(f, p, d, l, w, c, live = .5) {
  d = unit(d); const see = unit(sub(EYE, p)); let side = cross(d, unit(add(see, [f.rand(-.7, .7), f.rand(-.1, .9), f.rand(-.7, .7)]))); side = unit(side); let n = cross(side, d); if (dot(n, see) < 0) { side = mul(side, -1); n = mul(n, -1); }
  const at = (u, v, h) => add(add(p, mul(d, u * l)), add(mul(side, v * w), mul(n, h * l - .28 * u * u * l))), P = { b: at(0, 0, 0), l1: at(.34, -1, .10), r1: at(.34, 1, .10), m1: at(.36, 0, 0), l2: at(.70, -.68, .06), r2: at(.70, .68, .06), m2: at(.72, 0, .0), t: at(1, 0, -.02) }, U = { b: [0, 0], l1: [.34, -1], r1: [.34, 1], m1: [.36, 0], l2: [.7, -.68], r2: [.7, .68], m2: [.72, 0], t: [1, 0] }, nl = unit(add(n, mul(side, .32))), nr = unit(add(n, mul(side, -.32))), s = leafy(c);
  for (const [a, b, e, m] of [['b', 'm1', 'l1', nl], ['l1', 'm1', 'm2', nl], ['l1', 'm2', 'l2', nl], ['l2', 'm2', 't', nl], ['b', 'r1', 'm1', nr], ['r1', 'm2', 'm1', nr], ['r1', 'r2', 'm2', nr], ['r2', 't', 'm2', nr]]) { const k = [a, b, e]; f.tri(k.map((q) => f.p(P[q])), k.map(() => f.d(m)), s, k.map((q) => U[q]), null, k.map((q) => [-1, live * U[q][0]])); }
}
const GREEN = ['#56743a', '#466536', '#6f8746', '#3b5733', '#838f4c', '#4f6d3f'], green = (f, k = 1) => rgb(GREEN[down(f.rand(0, 5.99))]).map((v) => v * k * f.rand(.7, 1.15));
// a vine along points: a thin stem, and leaves that turn to the sun
const SUN = [5.6, 4.15, -1.95];
function vine(f, P, { gap = .10, l = .13, thick = .009 } = {}) { f.tube(P, (e) => thick * (1.2 - .8 * e), S('#6d6a38', .7, .4, { k: KIND.stone }), { n: 3, k: 2 }); let left = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = hypot(...sub(b, a)); for (; left < L; left += gap * f.rand(.6, 1.4)) { const p = a.map((v, k) => lerp(v, b[k], left / L)), s = unit(sub(SUN, p)), g = f.rand(0, TAU), k = f.rand(.6, 1.3) * l; leaf(f, p, [cos(g) + s[0] * .5, sin(g) * .8 + s[1] * .3 - .15, sin(g * 1.7) + s[2] * .5], k, k * .36, green(f)); } left -= L; } }
// ---------- the hoops: x, tilt, radius in y and z
const HOOPS = [[-2.7, .10, 2.75, 2.75], [.1, -.05, 3.15, 3.2], [2.7, .06, 3.1, 3.1], [5.0, -.04, 2.3, 2.35]], hoop = (i, a) => { const [x, t, ry, rz] = HOOPS[i]; return [x + t * 4 * sin(a) * .6 + .12 * cos(a * 2 + i), M + ry * sin(a), C + rz * cos(a)]; };
function frame(f) {
  // the hedge at the end of the garden, all round
  f.skin((u, v) => { const a = u * TAU, b = v * PI, r = 1 + .035 * sin(a * 7 + b * 5) + .025 * sin(a * 13 - b * 9); return [-cos(b) * 7.4 * r, M + sin(b) * sin(a) * 4.9 * r, C + sin(b) * cos(a) * 4.8 * r]; }, 36, 18, { ...leafy('#47632f'), k: KIND.hedge, r: .7, m: 1, f: (p, c) => { const k = .75 + .35 * sin(p[0] * 2.1 + p[1] * 1.6) * sin(p[2] * 1.9 - p[1] * 2.3); return c.map((v) => v * max(.25, k + .3)); } }, { dense: 14, wrap: true });
  for (let i = 0; i < 4; i++) { f.skin((u, v) => { const a = v * TAU, p = hoop(i, a), q = hoop(i, a + .01), t = unit(sub(q, p)), n = unit(sub([p[0], M, C], p)), w = cross(t, n), b = u * TAU; return add(p, add(mul(n, cos(b) * .030), mul(w, sin(b) * .075))); }, 8, 44, ash, { dense: 0, wrap: true });
    for (let j = 0; j < 9; j++) { const a = j * TAU / 9 + i, p = hoop(i, a), q = hoop(i, a + .05), c = S(FAMILY[(i * 3 + j * 7) % 10], .9, .9, { k: KIND.stone }); f.along(p, q, (g, l) => g.at([0, 0, 0], (k) => k.turn([[0, .078], [.012, .087], [l - .012, .087], [l, .078]], c, { n: 7 }))); } }
}
// ---------- the sails. Four corners, pulled tight: the sides curve in, the middle is a saddle. Patches of many families
function sail(f, a, b, c, d, seed, { nu = 13, nv = 10, sag = .3, pull = .13, calm = 1 } = {}) {
  const n = unit(cross(sub(c, a), sub(d, b))), P = (u, v) => { const x = u + pull * (1 - 2 * u) * 4 * v * (1 - v), y = v + pull * (1 - 2 * v) * 4 * u * (1 - u), p = [0, 1, 2].map((k) => lerp(lerp(a[k], b[k], x), lerp(d[k], c[k], x), y)); return add(p, mul(n, sag * ((2 * u - 1) ** 2 - (2 * v - 1) ** 2) * .5 + .012 * sin(u * 23 + seed) * sin(v * 3) * (1 - abs(2 * u - 1)))); };
  const cu = [0], cv = [0]; const r = (i) => { const x = sin(i * 91.7 + seed * 57.3) * 43758.5; return x - down(x); }; while (cu.at(-1) < nu) cu.push(cu.at(-1) + 2 + down(r(cu.length) * 3)); while (cv.at(-1) < nv) cv.push(cv.at(-1) + 2 + down(r(cv.length + 40) * 3)); const cell = (l, i) => l.findIndex((q) => q > i) - 1, main = [seed * 3 % 10, seed * 7 % 10, 6, 0];
  const colour = (i, j) => { const x = cell(cu, i), y = cell(cv, j), k = r(x * 7 + y * 13), h = rgb(FAMILY[k < .62 ? main[down(k * 6.4)] : down(r(x * 5 + y * 3 + 9) * 9.99)]), strip = r(x * 3 + y * 11 + 5) > .72 && (i - cu[x]) % 2 ? .62 : 1; return weave(h.map((v) => v * strip * (.78 + .3 * r(x + y * 17)))); }, made = new Map();
  f.skin(P, nu, nv, linen, { dense: 26, two: true, pu: (u, v) => [u * nu * .25, v * nv * .25], seam: (i, j) => (cu.includes(i) && i ? 1 : 0) + (cu.includes(i + 1) && i + 1 < nu ? 2 : 0) + (cv.includes(j) && j ? 4 : 0) + (cv.includes(j + 1) && j + 1 < nv ? 8 : 0), live: (u, v) => calm * sin(PI * u) * sin(PI * v) * 1.6, tint: (i, j) => { const k = i * 99 + j; if (!made.has(k)) made.set(k, colour(i, j)); return made.get(k); } });
  for (const [g, h] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = P(g, h), q = [a, b, c, d][[0, 1, 3, 2][g + h * 2]], o = unit(sub(q, [0, M, C])); f.tube([p, add(q, mul([0, o[1], o[2]], .25))], .010, linen, { n: 5, k: 1, soft: false }); }
  for (const s of [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]]) f.tube(Array.from({ length: 9 }, (_, i) => P(lerp(s[0], s[2], i / 8), lerp(s[1], s[3], i / 8))), .012, linen, { n: 4, k: 1 });
}
function sails(f) {
  const h = hoop; sail(f, h(0, 2.7), h(1, 2.9), h(1, 1.85), h(0, 1.75), 1); // high on the far side
  sail(f, h(1, 2.55), h(2, 2.75), h(2, 1.95), h(1, 1.7), 4, { sag: -.35 }); sail(f, h(1, 3.75), h(2, 3.9), h(2, 3.0), h(1, 3.05), 7, { sag: .25 });
  sail(f, h(2, 3.4), h(3, 3.3), h(3, 2.0), h(2, 2.3), 2); sail(f, h(0, 4.3), h(1, 4.2), h(1, 3.35), h(0, 3.3), 5, { sag: -.3 });
  sail(f, h(1, 5.0), h(2, 5.1), h(2, 4.2), h(1, 4.1), 8, { sag: .35 }); sail(f, h(2, .9), h(3, .7), h(3, -.4), h(2, -.3), 3, { sag: .3 }); sail(f, h(1, 1.2), h(2, 1.25), h(2, .35), h(1, .2), 6, { sag: -.25 });
}
// ---------- the map: a web that hangs in the air. Its middle knot is the star
const MID = [1.45, 1.58, -2.25], AX = unit([-.62, .60, .50]), AU = unit(cross([0, 1, 0], AX)), AV = cross(AX, AU), RING = [.22, .42, .66, .92, 1.2], WAY = 15;
const node = (r, a) => add(MID, add(add(mul(AU, r * cos(a)), mul(AV, r * sin(a))), mul(AX, .16 * r * sin(a * 2 + .6)))), spoke = (i) => i / WAY * TAU + .10 * sin(i * 2.7), pulled = (k, i) => RING[k] * (1 + .10 * sin(i * 1.9 + k * 2.3)); // each crossing is pulled a little to its place
function web(f) {
  const knot = (p, r, s, n = 9) => f.at(p, (q) => q.turn([[-r * .9, 0], [-r * .7, r * .62], [-r * .2, r], [r * .25, r * .96], [r * .72, r * .6], [r * .9, 0]], s, { n })), gold = S('#e6a640', .35, .4, { k: KIND.stone });
  for (let i = 0; i < WAY; i++) { const a = spoke(i), P = [MID, ...RING.map((_, k) => node(pulled(k, i), a))], q = P.at(-1), d = unit(sub(q, MID)), end = add(q, mul(d, 6)); let e = q; for (let k = 1; k < 200; k++) { const p = q.map((v, j) => lerp(v, end[j], k / 200)); if (hypot((p[1] - M) / 3.05, (p[2] - C) / 3.05) > 1 || p[0] > 5.4 || p[0] < -2.9 || (p[2] > -1.62 && p[1] > .1 && p[1] < 2.5)) break; e = p; } const keep = e[0] > -2.2 && !(e[2] > -1.75 && e[1] > 0 && e[1] < 2.6); f.tube([...P, keep ? e : add(q, mul(d, .10))], .0052, linen, { n: 4, k: 1, soft: false }); if (keep && i % 2 === 0) for (let k = 0; k < 4; k++) knot(q.map((v, j) => lerp(v, e[j], .12 + k * .06 + .02 * sin(i + k))), .013 + .005 * sin(i * k), glass(FAMILY[(i + k * 3) % 10]), 6); }
  RING.forEach((_, k) => { for (let i = 0; i < WAY; i++) f.tube([node(pulled(k, i), spoke(i)), node(pulled(k, (i + 1) % WAY), spoke((i + 1) % WAY) + (i + 1 === WAY ? TAU : 0))], .0042, k === 3 ? cord('#a9603a') : linen, { n: 4, k: 1, soft: false }); });
  for (let k = 0; k < 5; k++) for (let i = 0; i < WAY; i++) if ((i * 7 + k * 5) % 3) knot(node(pulled(k, i), spoke(i)), .0125, linen, 5);
  knot(MID, .085, S('#ffc668', 1, 0, { e: 2.6, w: 9, k: KIND.lamp }), 16); for (const [k, i, r, c] of [[0, 4, .032, '#8d8579'], [1, 11, .048, '#c98f4a'], [2, 6, .060, '#3f7896'], [3, 1, .044, '#a5533a'], [4, 9, .092, '#c7b089'], [4, 3, .040, '#7b9a93']]) knot(node(pulled(k, i), spoke(i)), r, S(c, .16, .2, { k: KIND.stone }), 16);
  // the way of this ship: a gold cord from world to world, with a bead that is us
  const T = [[2, 6], [2, 7], [3, 8], [4, 9]].map(([k, i]) => node(pulled(k, i), spoke(i))); f.tube(T.map((p) => add(p, mul(AX, .012))), .0085, gold, { n: 6, k: 4 }); for (const [e, r] of [[.42, .024], [.47, .017], [.38, .015]]) knot(T[1].map((v, j) => lerp(v, T[2][j], e * 2 - .3) + AX[j] * .012), r, glass('#e9efe6'), 10);
  for (let j = 0; j < 26; j++) { const k = 1 + j % 4, i = (j * 11) % WAY, e = .2 + .6 * abs(sin(j * 5.3)), a = node(pulled(k, i), spoke(i)), b = node(pulled(k, (i + 1) % WAY), spoke((i + 1) % WAY) + (i + 1 === WAY ? TAU : 0)); knot(a.map((v, q) => lerp(v, b[q], e)), .014, glass(j % 4 ? '#7a2f28' : '#dfe6dc'), 6); }
  for (const s of [-1, 1]) f.tube(s > 0 ? [-6.9, -3, 1, 5.1].map((x) => [x, 1.35, AISLE + .32]) : [[-6.9, 1.35], [-4.6, 1.35], [-3.5, 1.37], [-2.95, 1.62], [-2.75, 2.3], [-2.58, 4.13]].map(([x, y]) => [x, y, AISLE - .32]), .0045, cord(s > 0 ? '#8a7a5c' : '#5d6a66'), { n: 6, k: 3 }); // the two cords by which people pull themselves along. The inner one goes up and away where people leave the way for their work
}
function garden(f) {
  const on = (i, a, b, n, off = .12) => Array.from({ length: n }, (_, k) => { const p = hoop(i, lerp(a, b, k / (n - 1))); return add(p, [off * sin(k * 2.4 + i), .06 * sin(k * 3.1), off * cos(k * 1.9)]); });
  for (const [i, a, b] of [[0, 1.2, 2.9], [0, 3.6, 5.2], [1, .6, 1.9], [1, 2.2, 3.3], [1, 3.9, 5.4], [2, 1.1, 2.5], [2, 2.9, 4.4], [2, 5.0, 6.6], [3, .2, 2.6], [3, 3.0, 5.6]]) vine(f, on(i, a, b, 12), { gap: .085, l: .15 });
  for (const [p, l] of [[[.6, 4.5, -2.3], 1.5], [[2.0, 4.4, -.9], 1.1], [[3.6, 4.0, -2.4], 1.4], [[-.6, 4.45, -.6], .9], [[4.4, 3.5, -.9], 1.3], [[-1.5, 4.2, -2.4], 1.2]]) vine(f, Array.from({ length: 6 }, (_, k) => add(p, [.12 * sin(k * 1.3 + p[0]), -l * k / 5, .10 * cos(k * 1.7 + p[2])])), { gap: .07, l: .12 });
  // the hedge: large leaves in front of it, where the eye looks
  for (let i = 0; i < 640; i++) { const a = f.rand(0, TAU), b = f.rand(.32 * PI, .97 * PI), k = f.rand(.86, .97), p = [-cos(b) * 7.3 * k, M + sin(b) * sin(a) * 4.8 * k, C + sin(b) * cos(a) * 4.7 * k], s = unit(sub(SUN, p)); leaf(f, p, [f.rand(-1, .4) + s[0] * .4, f.rand(-.8, .8), f.rand(-.8, .8) + s[2] * .4], f.rand(.28, .62), f.rand(.09, .19), green(f, .9), .7); }
  // near the eye: a plant that grows into the picture from below, and one from above
  for (const [p, n, up] of [[[-3.25, .52, -1.75], 9, 1], [[-2.6, .15, .55], 8, 1], [[-3.0, 3.05, -1.2], 7, -1]]) for (let i = 0; i < n; i++) { const a = i * 2.4 + p[0]; leaf(f, add(p, [.03 * cos(a), .02 * i, .03 * sin(a)]), [cos(a) * .8 + .25, up * f.rand(.5, 1.1), sin(a) * .8], f.rand(.42, .66), f.rand(.07, .11), green(f, 1.05), .6); }
}
function sun(f) { const d = unit(sub([-1, 1.3, -1.2], SUN)), u = unit(cross([0, 1, 0], d)), v = cross(d, u), q = (r, a, o) => add(add(SUN, mul(d, o)), add(mul(u, r * cos(a)), mul(v, r * sin(a)))), s = S('#ffd98c', 1, 0, { e: 7, w: 30, k: KIND.lamp }); for (let i = 0; i < 12; i++) f.tri([SUN, q(.42, i / 12 * TAU, 0), q(.42, (i + 1) / 12 * TAU, 0)].map((p) => f.p(p)), [d, d, d], s);
  // soft light of the garden from other sides: bright leaves behind the leaves
  for (const [x, y, z, l, w, c] of [[-3.5, 5.3, -1.0, 2.2, 1.0, '#ffe7b0'], [-1.0, 1.9, 3.3, 2.6, .8, '#fbf3d6'], [-6.6, 1.8, -1.2, 1.8, .9, '#fff0cf'], [1.0, -3.2, -1.2, 2.6, .35, '#dfe8b8']]) { const p = [x, y, z], n = unit(sub([.6, M, C], p)), a = unit(cross(abs(n[1]) > .8 ? [1, 0, 0] : [0, 1, 0], n)), b = cross(n, a), k = (i, j) => add(p, add(mul(a, i * l / 2), mul(b, j * l / 2))); f.quad(k(-1, -1), k(1, -1), k(1, 1), k(-1, 1), S(c, 1, 0, { e: .25, w, k: KIND.lamp })); } }
export const room = { wait: [], dress: [6, '#8a744f', '#52625c', '#74493a', .95], move: 'float', ground: false,
  L: 12, H: 4.6, W: 5.4, F: 2.6, door: { x: -1, z: AISLE }, aisle: AISLE, tone: 'dark', rest: -1, open: .7, seed: 21, dense: 26,
  eye: EYE, look: [1.35, 1.5, -1.95], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [.004, .006, .003], gain: 19, age: 0,
  probe: [.4, 1.5, -1.2], box: [[-7, -3.3, -5.8], [7, 6.2, 3.4]], air: { thick: .030, mist: [.085, .095, .05], lamps: [{ at: SUN, c: [4, 3.3, 1.9] }] },
  lamps: [[2.6, 4.2, -3.4], [-1.6, 3.0, 1.0]], people: { spot: 42, glow: 4, fill: .75, tones: ['#ffe0a0', '#f0f2c8'] },
  posts: [{ p: [-.36, -2.72], yaw: -.28, do: 'drift', o: { y: 1.12 } }, { p: [1.05, -1.05], yaw: 1.2, do: 'drift', o: { y: .72, lean: .1 } }, { p: [2.55, -1.10], yaw: 2.0, do: 'drift', o: { y: 1.42, back: .45 } }, { p: [3.35, -1.95], yaw: 2.9, do: 'drift', o: { y: 1.0, back: .5, lean: .3 } }],
  build: [frame, sails, web, garden, sun],
};
