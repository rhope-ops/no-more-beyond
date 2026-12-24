// Direction 5 of the new alien faction, "Herd". The ship is forty equal hulls that close to one body and part again. No hull is the leader and none has a bridge: each one holds a part of the mind.
// The section of a hull is a lozenge with round corners, because lozenges fill a space. The ink stripes are the radiators. They stand at the same step on every hull, so in the closed ship they run through all hulls as one drawing.
// 1 unit = 1 metre, +x = bow. Order: docs/tasks/westerlund-mines-and-minds.md, section 2
import { M } from './kit.js';
import { net, slab, h1 } from './fleet-mi4.js';
export const pal = { hull: '#a68f68', hull2: '#82704f', dark: '#1a1a1e', edge: '#8c857b', grey: '#7d776e', ink: '#1b1c22', ink2: '#2c2d34', pane: '#241d18', rad: '#1b1c22', engine: '#e8f0ff', fold: '#e8f0ff', beacon: '#fff0cc', window: '#ffe2ae', trim: '#8c857b', tank: '#a08c68' };
export const look = { plate: .34, wear: .06, panel: 1.3, iri: '#5a4a3a', plume: '#dfe9ff', rim: '#1a1714', lamp: '#fff0cc', haz: '#7d776e' };
export const langs = { A: ['Close and part', 'Forty equal hulls. Closed they are one ship; open they are forty places from which a shot can come.'] };
const { PI, sin, cos, hypot, min, max, abs, sign } = Math, TAU = PI * 2, mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SHELL = [.46, .12, 0, 1], INK = [.6, .3, 0, 0], GREY = [.5, .6, 0, 0], METAL = [.32, .85, 0, 0], DULL = [.7, .2, 0, 0];
// L: length, W and H: half of the step between two hulls to the side and up, s: size of a small part, p: step of the stripes, k: rake of the stripes
export const SIZE = { ship1: { L: 52, W: 9.6, H: 6.6, s: .16, p: 52 / 6 }, ship3: { L: 300, W: 56, H: 35, s: .62, p: 50 } };
const RAKE = .55, PW = 2 / 1.34, FIT = .845;
// half size of the hull at u (0 stern, 1 bow): side, up, middle
const girth = (u) => { const a = mix(.74, 1, sm(0, .16, u)), n = max(0, (u - .62) / .38), b = (1 - n ** 2.3) ** .56; return [a * mix(.13, 1, b) , a * mix(.17, 1, b) * (1 - .10 * sm(.5, .85, u)), -.17 * sm(.6, 1, u)]; };
const skin = (o) => (V, x, a, d = 0) => { const [w, h, m] = girth(x / o.L + .5), c = cos(a), s = sin(a), W = o.W * FIT * w + d, H = o.H * FIT * h + d, y = sign(s) * abs(s) ** PW * H, u = x / o.L + .5; return new V(x + RAKE * y * sm(0, .1, u) * (1 - sm(.62, .9, u)), y + m * o.H, sign(c) * abs(c) ** PW * W); };

// one hull. rich: false leaves out the parts that nobody sees in a crowd
export const one = (k, o, x = 0, y = 0, z = 0, rich = true) => k.at(x, y, z, (k) => {
  const { L, W, H, s, p } = o, F = skin(o), na = o.lite ? 14 : 24, X = [], K = [], add = (x, d, c) => { X.push([x, d]); K.push(c); }, half = L / 2;
  // rows from the stern to the bow. Each stripe is a groove with ribs in it: the heat leaves there. A wide and a narrow stripe make one step
  add(-half, -s * 2, 'grey'); add(-half + s * 1.5, 0, 'grey'); let at = -half + s * 1.5; const S = []; for (let i = -6; i < 7; i++) for (const [f, w] of [[0, .27], [.47, .10]]) S.push([(i + f) * p, (i + f + w) * p]);
  for (const [a, b] of S) { if (a < -half + L * .055 || b > L * .30) continue; K[K.length - 1] = K.length > 2 ? 'hull' : 'grey'; if (a - at > p * .34) add(mix(at, a, .5), 0, 'hull'); add(a, 0, 'ink'); const n = o.lite ? 1 : max(1, Math.round((b - a) / (s * 11))); for (let i = 0; i < n; i++) { add(mix(a, b, (i + .30) / n), -s * 1.7, 'ink'); add(mix(a, b, (i + .70) / n), i === n - 1 ? -s * 1.7 : -s * .3, i % 2 ? 'ink2' : 'ink'); } add(b, 0, 'hull'); at = b; }
  for (const u of [.40, .435, .462, .481, .492]) if (L * u > at + s * 2) add(L * u, 0, 'hull'); add(half, 0, 'grey');
  net(k, X.map(([x, d]) => Array.from({ length: na }, (_, j) => F(k.V, x, (j + .0) / na * TAU, d))), { loop: true, crease: .86, col: (i, j) => K[i], mat: (i) => (K[i] === 'hull' ? SHELL : K[i] === 'grey' ? GREY : INK) });
  k.bare ??= k.col.length / 3; // the points of the plain hull come first: they are enough for a shadow
  // the bow: one gun, deep in the nose
  const r = H * FIT * .135, my = -.17 * H; k.loft([[half - s * 2, r * 1.5, r * 1.3, my], [half + s * 1.2, r * 1.5, r * 1.3, my], [half + s * 1.8, r * 1.3, r * 1.12, my]], 'round', 'edge', METAL, { open: true }); k.loft([[half + s * 1.8, r * 1.3, r * 1.12, my], [half + s, r, r * .9, my], [half - r * 2.2, r * .9, r * .8, my]], 'round', 'dark', DULL, { open: true }); k.loft([[half - r * 2.1, r * .9, r * .8, my], [half - r * 2.2, r * .1, r * .1, my]], 'round', 'dark', DULL);
  if (!o.lite) for (const u of [.335, .395, .44]) { const g = 14, R = Array.from({ length: g + 1 }, (_, i) => F(k.V, L * u, i / g * TAU, s * .12)); for (let i = 0; i < g; i++) k.strut(R[i].toArray(), R[i + 1].toArray(), s * .3, 'edge', METAL, 3); }
  // the stern: one flat drive in a dark plate
  const sw = W * FIT * .40, sh = H * FIT * .13; k.loft([[-half + s * .2, W * FIT * .56, H * FIT * .50], [-half - s * .4, W * FIT * .52, H * FIT * .46]], 'round', 'dark', DULL); k.loft([[-half - s * .3, sw * 1.12, sh * 1.5], [-half - s * 5, sw * 1.18, sh * 1.8], [-half - s * 6, sw * 1.12, sh * 1.6]], 'round', 'edge', METAL, { open: true }); k.loft([[-half - s * 6, sw * 1.12, sh * 1.6], [-half - s * 1.5, sw, sh]], 'round', 'dark', M.hot, { open: true }); k.loft([[-half - s * 1.2, sw, sh], [-half - s * 1.6, sw * .98, sh * .96]], 'round', 'engine', M.glow);
  // a frame on a face of the lozenge. q: which face (0..3), fn gets x along the ship, y out of the face, z along the face
  const face = (x, a, fn) => { const P = F(k.V, x, a), T = F(k.V, x + s, a).sub(F(k.V, x - s, a)).normalize(), A = F(k.V, x, a + .04).sub(F(k.V, x, a - .04)), N = A.clone().cross(T).negate().normalize(); if (N.dot(P.clone().setX(0).setY(P.y + .17 * H * 0)) < 0) N.negate(); const B = T.clone().cross(N); k.st.push(k.m.clone()); k.m.multiply(new k.m.constructor().makeBasis(T, N, B).setPosition(P)); fn(k); k.m = k.st.pop(); };
  const Q = [PI / 4, PI * 3 / 4, PI * 5 / 4, PI * 7 / 4];
  // the faces that touch: a grey rail on each, with claws that hold the next hull
  for (const a of Q) { const x0 = -.34 * L, x1 = .16 * L, n = o.lite ? 2 : 6; for (let i = 0; i < n; i++) { const xm = mix(x0, x1, (i + .5) / n), l = (x1 - x0) / n; face(xm, a, (q) => { slab(q, 0, s * .2, 0, l * .97, s * 1.4, s * 5, 'grey', GREY, .06); slab(q, 0, s * 1.05, 0, l * .97, s * .5, s * 1.2, 'dark', DULL, 0); if (i % 2 === 0) { for (const e of [-1, 1]) slab(q, 0, s * .5, e * s * 4.4, s * 7, s * 2, s * 2.6, 'edge', METAL, .2); slab(q, 0, s * 1.4, 0, s * 3.4, s * 1.2, s * 3.4, 'edge', METAL, .3); } }); } }
  // the place of the minds: a long dark pane low on each side of the nose. It looks at the other hulls
  for (const a of [PI * 1.17, PI * 1.83]) for (let i = 0; i < 4; i++) face(L * (.205 + i * .044), a, (q) => { slab(q, 0, s * .1, 0, L * .040, s * 1.1, s * 9, 'grey', GREY, .1); slab(q, 0, s * .5, 0, L * .034, s * .7, s * 6.4, 'pane', [.08, .1, 0, 0], .08); });
  if (rich && !o.lite) { // small parts: thrusters, hatches, eyes
    for (const u of [-.43, .345]) for (const a of [PI * .30, PI * .70, PI * 1.30, PI * 1.70]) face(L * u, a, (q) => { slab(q, 0, s * .2, 0, s * 8, s * 1.2, s * 4.4, 'grey', GREY, .15); for (const e of [-1, 1]) slab(q, e * s * 2, s * .75, 0, s * 2.2, s * .3, s * 2.4, 'dark', DULL, .1); });
    for (let i = 0; i < 16; i++) { const a = h1(i, 4) * TAU, u = mix(-.40, .36, h1(i, 7)); face(L * u, a, (q) => { h1(i, 9) > .45 ? (slab(q, 0, s * .1, 0, s * 4, s * .7, s * 3, 'hull2', SHELL, .12), slab(q, s * 1.1, s * .5, 0, s * .7, s * .3, s * 1.6, 'dark', DULL, 0)) : slab(q, 0, s * .1, 0, s * 7, s * .8, s * 1.4, 'grey', GREY, .2); }); }
    for (const e of [-1, 1]) face(L * .44, e > 0 ? PI * .12 : PI * .88, (q) => { q.ball(0, 0, 0, s * 2.2, 'pane', [.06, .2, 0, 0], .5, 8); q.ring(0, s * 2.2, s * .5, s * .6, 'edge', METAL, { n: 10 }); }); }
});
// only the panes of the minds, as thin plates: a film lights them
export const panes = (k, o) => { const F = skin(o); for (const a of [PI * 1.17, PI * 1.83]) for (let i = 0; i < 4; i++) { const x = o.L * (.205 + i * .044), P = F(k.V, x, a, o.s * 1.1), T = F(k.V, x + o.s, a).sub(F(k.V, x - o.s, a)).normalize(), B = F(k.V, x, a + .04).sub(F(k.V, x, a - .04)).normalize(), l = o.L * .0165, w = o.s * 3, q = (u, v) => P.clone().addScaledVector(T, u * l).addScaledVector(B, v * w); k.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), k.c('window'), [.5, 0, 1, 0]); } };
// the closed ship: the place of each of the forty hulls. A hull has four neighbours at its faces, and one before and one behind it. The step along the ship is always a whole number of stripes
export const closed = (key) => { const o = SIZE[key], P = [], big = key === 'ship3', I = big ? 4 : 2, J = big ? 1 : 2;
  // neighbours stand half a hull apart along the ship, like bricks, so no seam goes through the whole body
  for (let j = -J; j <= J; j++) for (let i = -I; i <= I; i++) { if ((i + j) & 1) continue; const a = abs(i), back = big ? [0, 3, 2, 5, 4][a] : [0, 3, 2][a] + (abs(j) === 2 ? 2 : 0), n = i === 0 && j === 0 ? 4 : 3; for (let q = 0; q < n; q++) P.push([o.L * (n === 4 ? 1.5 : 1.25) - back * o.p - q * 6 * o.p * 1.0 - (q ? 0 : 0) + RAKE * j * o.H, j * o.H, i * o.W, i, j, q]); } return P; };
const ship = (key, name, line) => [name, line, (k) => { const o = SIZE[key]; k.wide = 1; const P = closed(key); k.mod('bridge', 'A part of the mind', 0, 0, 0, o.L * .1); k.marks.bridge = [0, 0, 0]; const m = P.find((p) => !p[3] && !p[4] && p[5] === 1); k.mod('reactor', 'Reactor', m[0], 0, 0, o.H); k.marks.reactor = [m[0], 0, 0]; k.mod('folder', 'Folder engine', m[0] - o.L, 0, 0, o.H); k.marks.folder = [m[0] - o.L, 0, 0];
  for (const [x, y, z, i, j, q] of P) { one(k, o, x, y, z, true); k.mouth('gun', x + o.L / 2, y - .17 * o.H, z, o.H * .1); if (abs(j) + abs(i) < 9 && q === (i || j ? 2 : 3)) k.exhaust(x - o.L / 2 - o.s * 4, y, z, o.H * .22, 1.7); if (q === 0) k.mod('gun', 'Bow gun', x + o.L * .4, y, z, o.H * .5); if (!j && q === 1 && i) k.mod('radiator', 'Radiator stripes', x, y, z, o.H); } }];
export const models = { A: { ship1: ship('ship1', 'Forty Walk', 'Scout: forty hulls of 52 metres'), ship3: ship('ship3', 'Forty Turn', 'Capital ship: forty hulls of 300 metres') } };
