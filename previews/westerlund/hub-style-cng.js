// The bridge of The Congress: a parliament that was cut from one stone. Rows of seats go round a pit, walls of large facets, blades of light from open slits. Over the pit hangs one large crystal: it breaks the light, and each seat sees its own side of the matter. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow, the middle of the pit is [CX, CZ]; the floor of the door is at 0, the pit is lower, the far rows are higher
import { S, KIND, lerp, sub, unit, cross } from './hub-room-kit.js';
const { PI, sin, cos, abs, min, max, hypot, atan2, floor: down } = Math, TAU = PI * 2, CX = 1.75, CZ = -1.55, N = 11, PIT = -.96, HALF = .62; // HALF: half the width of the way down
const hash = (a, b, c = 0) => { const x = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5; return x - down(x); }, smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const stone = (h, r = .26) => S([.105 + .040 * h, .115 + .043 * h, .126 + .047 * h], r, 0, { k: KIND.stone }), cut = S('#59626a', .16, .05, { k: KIND.stone }), slit = (w, e = 3.2) => S('#e6f0ff', 1, 0, { e, w, k: KIND.lamp });
// a flat stone face that looks to the place `to`, or up when there is none
const face = (f, a, b, c, d, m, to) => { const n = cross(sub(c, a), sub(d, b)); return (to ? n[0] * (to[0] - a[0]) + n[1] * (to[1] - a[1]) + n[2] * (to[2] - a[2]) : n[1]) < 0 ? f.quad(d, c, b, a, m) : f.quad(a, b, c, d, m); };
const corner = (i, r, y) => { const a = (i / N) * TAU + PI + PI / N; return [CX + cos(a) * r, y, CZ + sin(a) * r]; };
// rows: from the pit up. r: inner edge, y: height. On the side of the door the rows are lower, so that it is open there
const ROWS = [[1.62, 0], [2.52, .50], [3.42, 1.00], [4.32, 1.50]], rise = (i) => (i === 0 || i === N - 1 || i === N ? 0 : 1), tall = (k, i) => PIT + .48 + (k ? .48 : 0) + (k > 1 ? (k - 1) * .5 * rise(i) : 0);
function rows(f) {
  const top = (a, b, c, d, m) => face(f, a, b, c, d, m), side = (a, b, c, d, m, to = [CX, 9, CZ]) => face(f, a, b, c, d, m, [to[0], a[1], to[2]]);
  const pit = Array.from({ length: N }, (_, i) => corner(i, 1.62, PIT)); for (let i = 0; i < N; i++) { const a = pit[i], b = pit[(i + 1) % N], c = [CX, PIT, CZ]; top(c, b, [(a[0] + b[0]) / 2, PIT, (a[2] + b[2]) / 2], a, stone(hash(i, 1), .07)); }
  for (let i = 0; i < N; i++) { const way = i === N - 1; ROWS.forEach(([r], k) => { const y = tall(k, i), was = k ? tall(k - 1, i) : PIT, r2 = ROWS[k + 1]?.[0] ?? 7.4, A = corner(i, r, 0), B = corner(i + 1, r, 0), C = corner(i + 1, r2, 0), D = corner(i, r2, 0), at = (p, h) => [p[0], h, p[2]];
      if (way && k < 2) { // the way down is cut through these rows: two stones, one on each side of it
        const g = (p, q, s) => { const t = (CZ + s * HALF - p[2]) / (q[2] - p[2]); return [lerp(p[0], q[0], t), 0, CZ + s * HALF]; }, s1 = Math.sign(A[2] - CZ), a = g(A, B, s1), b = g(A, B, -s1), c = g(D, C, -s1), d = g(D, C, s1), m = stone(hash(i, k));
        side(at(a, was), at(A, was), at(A, y), at(a, y), m); side(at(B, was), at(b, was), at(b, y), at(B, y), m); top(at(A, y), at(D, y), at(d, y), at(a, y), m); top(at(b, y), at(c, y), at(C, y), at(B, y), m); side(at(a, PIT), at(a, y), at(d, y), at(d, PIT), stone(.9), [a[0], 0, CZ]); side(at(c, PIT), at(c, y), at(b, y), at(b, PIT), stone(.9), [b[0], 0, CZ]); return; }
      if (y > was + .01) { const lip = .035; side(at(B, was), at(A, was), at(A, y - lip), at(B, y - lip), stone(hash(i, k))); const A2 = corner(i, r + lip, y), B2 = corner(i + 1, r + lip, y); top(at(B, y - lip), at(A, y - lip), A2, B2, cut); }
      const e = corner(i, r + (y > was + .01 ? .035 : 0), y), h = corner(i + 1, r + (y > was + .01 ? .035 : 0), y); top(h, e, at(D, y), at(C, y), stone(hash(i, k, 3), .16)); }); }
  // where the rows of two fields have different heights the stone shows its cut side
  for (let i = 0; i < N; i++) ROWS.forEach(([r], k) => { const y0 = tall(k, i), y1 = tall(k, (i + 1) % N), r2 = ROWS[k + 1]?.[0] ?? 7.4; if (abs(y0 - y1) < .01) return; const lo = min(y0, y1), hi = max(y0, y1), a = corner(i + 1, r, lo), b = corner(i + 1, r2, lo); face(f, a, b, [b[0], hi, b[2]], [a[0], hi, a[2]], stone(hash(i, k, 11)), corner(i + (y0 < y1 ? .5 : 1.5), r, lo)); });
  f.box(CX - 3.04, -.10, CZ, .90, .20, HALF * 2, stone(.8, .16), { b: .01, e: cut });
  // the way down: long steps, polished by feet in the middle
  for (let i = 0; i < 5; i++) { const x0 = CX - 2.62 + i * .22, y = -.19 * i - .0; f.box(x0 + .11 + .02, (y + PIT) / 2 - .06, CZ, .26, y - PIT + .12 - .0, HALF * 2, stone(.8, .12), { b: .014, e: cut }); }
}
// the walls: great flat facets that lean in, no two alike. Between some of them the stone is open and the light comes in as a blade
const OPEN = [[1, .10], [3, .16], [4, .05], [6, .13], [8, .08]];
function walls(f) {
  const r0 = 5.5, V = []; for (let i = 0; i <= N; i++) { const j = i % N; V.push([0, 1, 2, 3].map((k) => { const h = [-.1, 1.7, 3.6, 5.6][k] + (k && k < 3 ? .7 * (hash(j, k) - .5) : 0), r = [r0, r0 + .35, r0 - .75, 1.3][k] + (k && k < 3 ? .55 * (hash(j, k, 5) - .5) : 0); return corner(j + (k && k < 3 ? .5 * (hash(j, k, 9) - .5) : 0), r, h); })); }
  for (let i = 0; i < N; i++) { const gap = OPEN.find(([n]) => n === i)?.[1] || 0; if (i === N - 1) { /* the door: only the stone over it */ } for (let k = 0; k < 3; k++) { let [a, b, c, d] = [V[i][k], V[i + 1][k], V[i + 1][k + 1], V[i][k + 1]]; if (i === N - 1 && k === 0) { a = [a[0], 2.35, a[2]]; b = [b[0], 2.35, b[2]]; if (c[1] < 2.5) c = [c[0], 2.5, c[2]]; if (d[1] < 2.5) d = [d[0], 2.5, d[2]]; } if (gap && k < 2) { const w = gap / hypot(...sub(b, a)); b = b.map((v, q) => lerp(v, a[q], w)); c = c.map((v, q) => lerp(v, d[q], w * (k ? .4 : 1.3))); }
      // each large facet is broken one time more: a ridge from corner to corner
      const m = [0, 1, 2].map((q) => (a[q] + b[q] + c[q] + d[q]) / 4), t = .22 * (hash(i, k, 2) - .3), o = unit([CX - m[0], 1.2 - m[1], CZ - m[2]]), p = [lerp(b[0], d[0], .5) + o[0] * t, lerp(b[1], d[1], .5) + o[1] * t, lerp(b[2], d[2], .5) + o[2] * t]; for (const [x, y, z] of [[a, d, p], [d, c, p], [c, b, p], [b, a, p]]) { const h = hash(i, k, x[1] + z[0]); face(f, x, [(x[0] + y[0]) / 2, (x[1] + y[1]) / 2, (x[2] + y[2]) / 2], y, z, stone(h * 1.3, .10 + .22 * h), [CX, 1.4, CZ]); } }
    if (gap) { const [a, b, c] = [corner(i + .5, r0 + .9, -.5), corner(i + 1.4, r0 + .9, -.5), 4.2]; face(f, a, [a[0], c, a[2]], [b[0], c, b[2]], b, slit(gap * 160, 2.4), [CX, 1.4, CZ]); } }
  // the eye in the roof, straight over the crystal
  const top = Array.from({ length: N }, (_, i) => V[i][3]); for (let i = 0; i < N; i++) f.tri([[CX, 5.9, CZ], top[i], top[(i + 1) % N]], [0, 1, 2].map(() => [0, -1, 0]), slit(9, 2.6));
}
// ---------- the crystal: clear facets, each with its own side of the light; under it the light lies broken on the rows
const HUE = ['#dff2ff', '#9fd0ff', '#ffe2b0', '#cbbcff', '#a9f0dd', '#ffffff', '#ffc9a6'];
function crystal(f) {
  const Q = 9, ring = (r, y, t) => Array.from({ length: Q }, (_, i) => { const a = (i + t) / Q * TAU, k = r * (1 + .16 * (hash(i, y) - .5)); return [CX + cos(a) * k, y + .16 * (hash(i, r, 4) - .5), CZ + sin(a) * k]; }), L = [ring(.30, 3.95, 0), ring(.68, 3.20, .5), ring(.78, 2.45, 0), ring(.46, 1.65, .5)], lo = [CX + .04, .98, CZ - .02], hi = [CX, 4.65, CZ]; let n = 0;
  const tri = (a, b, c) => { let d = unit(cross(sub(b, a), sub(c, a))); const m = [0, 1, 2].map((q) => (a[q] + b[q] + c[q]) / 3); if (d[0] * (m[0] - CX) + d[2] * (m[2] - CZ) + d[1] * .3 * (m[1] - 2.1) < 0) { [b, c] = [c, b]; d = d.map((x) => -x); } n++;
    // a clear body: in one facet stands the bright slit, in the next the dark stone. The light changes along each facet
    // what is behind it comes through broken: each facet shows four pieces of the room, and one of them can be the light itself
    const mid = (p, q) => p.map((x, i) => (x + q[i]) / 2), [ab, bc, ca] = [mid(a, b), mid(b, c), mid(c, a)]; [[a, ab, ca], [ab, b, bc], [ca, bc, c], [bc, ca, ab]].forEach(([A, B, C], j) => { const h = hash(n, j, 3), e = h < .42 ? 0 : h < .80 ? .05 + .16 * hash(n, j, 5) : .5 + 1.1 * hash(n, j, 6), hue = h > .9 ? '#ffffff' : HUE[down(hash(n, j, 8) * HUE.length)]; const s = e ? S(hue, .03, 0, { e, w: e * 1.6, k: KIND.lamp, f: (p, q) => { const t = (p === A ? 1 : p === B ? .30 : .04); return q.map((x) => x * t); } }) : S('#2c353e', .02, 0, { k: KIND.stone }); f.tri([A, B, C], [d, d, d], s); }); };
  for (let i = 0; i < Q; i++) { const j = (i + 1) % Q; tri(hi, L[0][i], L[0][j]); tri(L[3][i], L[3][j], lo); for (let k = 0; k < 3; k++) { const A = L[k], B = L[k + 1]; if (k % 2 === 0) { tri(A[i], A[j], B[i]); tri(A[j], B[j], B[i]); } else { tri(A[i], A[j], B[j]); tri(A[i], B[j], B[i]); } } }
  // slim edges, where two facets meet, take the light
  const edge = S('#f2f8ff', 1, 0, { e: 1.5, w: 0, k: KIND.lamp }); for (let k = 0; k < 4; k++) for (let i = 0; i < Q; i++) { const a = L[k][i], b = L[k][(i + 1) % Q]; if (hash(i, k, 8) > .35) f.rod(a, b, .0035, edge, { n: 3, caps: false }); const c = k < 3 ? L[k + 1][i] : lo; if (hash(i, k, 6) > .3) f.rod(a, c, .0035, edge, { n: 3, caps: false }); }
  // it hangs on nothing but one thread of the same clear stone
  f.rod([CX, 5.75, CZ], [CX, 4.63, CZ], .012, S('#cfe3f2', .05, 0, { k: KIND.stone }), { n: 6, caps: false });
  // broken light: splinters of colour that lie on the steps
  for (let i = 0; i < 150; i++) { const s = 1 + down(hash(i, 1) * 9), k = down(hash(i, 2) * 4), r0 = ROWS[k][0] + .1, r1 = (ROWS[k + 1]?.[0] ?? 5.0) - .1, r = lerp(r0, r1, hash(i, 3)) / 1, a = (s + .5 + .82 * (hash(i, 4) - .5)) / N * TAU + PI + PI / N, in1 = cos(PI / N) / cos(((((s + .5 + .82 * (hash(i, 4) - .5)) % 1) - .5) / N) * TAU), y = tall(k, s) + .003, p = [CX + cos(a) * r, y, CZ + sin(a) * r], l = .05 + .16 * hash(i, 5) ** 2, w = .008 + .018 * hash(i, 6), d = [cos(a), 0, sin(a)], e = [-sin(a), 0, cos(a)], P = (u, v) => [p[0] + d[0] * u + e[0] * v, y, p[2] + d[2] * u + e[2] * v]; if (r * 1 < r0 / in1 + .04 || s >= N - 1) continue; f.tri([P(-l, 0), P(l * .2, w), P(l, 0)], [[0, 1, 0], [0, 1, 0], [0, 1, 0]], S(HUE[i % 7], 1, 0, { e: .30 + .5 * hash(i, 9), w: 0, k: KIND.lamp })); f.tri([P(-l, 0), P(l, 0), P(l * .2, -w)], [[0, 1, 0], [0, 1, 0], [0, 1, 0]], S(HUE[i % 7], 1, 0, { e: .22 + .4 * hash(i, 9), w: 0, k: KIND.lamp })); }
}
const sectorOf = (x, z) => { const a = ((atan2(z - CZ, x - CX) - PI - PI / N) % TAU + TAU * 2) % TAU; return down(a / TAU * N); }, radius = (x, z) => { const i = sectorOf(x, z), a = (i + .5) / N * TAU + PI + PI / N; return ((x - CX) * cos(a) + (z - CZ) * sin(a)) / cos(PI / N); };
// how high the ground is
const ground = (x, z) => { const r = radius(x, z), i = sectorOf(x, z); if (abs(z - CZ) < HALF - .05 && x < CX) return lerp(0, PIT, smooth(CX - 2.7, CX - 1.45, x)); let y = PIT; ROWS.forEach(([q], k) => { y = lerp(y, tall(k, i), smooth(q - .62, q - .17, r)); }); return y; };
const on = (i, r, t = 0) => { const a = (i + .5 + t) / N * TAU + PI + PI / N; return [CX + cos(a) * r, CZ + sin(a) * r]; }, facing = (p) => atan2(p[1] - CZ, CX - p[0]);
const seat = (i, k, t, o) => { const p = on(i, ROWS[k][0] + .17, t); return { p, yaw: facing(p), do: 'seat', o: { y: 0, step: .48, from: 0, lean: .02, ...o } }; };
export const room = { wait: [], floor: ground, dress: [7, '#5b636b', '#39434c', '#bfe6ff', .5],
  L: 12, H: 5, W: 5.4, F: 3, door: { x: -1, z: CZ }, aisle: CZ, tone: 'dark', rest: -1, open: 1.6, seed: 28, dense: 26,
  eye: [-3.05, 1.66, CZ + .95], look: [1.9, 1.02, CZ - .10], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [.02, .022, .026], gain: 3.6, age: 0,
  probe: [CX - 1.3, 1.6, CZ], box: [[-3.7, -.9, -7], [7.2, 5.4, 3.9]], air: { thick: .018, mist: [.030, .036, .046], lamps: [{ at: [CX, 2.2, CZ], c: [.5, .6, .8] }] },
  lamps: [[CX, 4.6, CZ], [CX - 1.2, 3.0, CZ + 1.4]], people: { spot: 26, glow: 2.4, fill: .5, tones: ['#e4eeff', '#fff2e2'] },
  posts: [seat(3, 1, .1), seat(6, 1, -.15, { lean: .10 }), { p: [CX - .95, CZ - .85], yaw: -.75 + PI / 2 * 0 + .3, do: 'look' }, seat(7, 2, .05), { p: on(4, ROWS[2][0] + .55, -.2), yaw: facing(on(4, ROWS[2][0] + .55, -.2)), do: 'look' }],
  build: [rows, walls, crystal],
};
