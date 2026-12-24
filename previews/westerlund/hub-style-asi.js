// The bridge of the ASI: a place that is not made for people. A dense lattice of blocks fills the ship and moves a little all the time; one narrow slot is left for one guest. There is no map to look at: the lattice itself takes the form of the space outside, and thin lines of light run where it thinks. Plain numbers, no three.js. Plan: docs/tasks/westerlund-hub-styles.md
// Space of the room: x to the bow. The slot runs along z = G; the void opens in front of it
import { S, KIND } from './hub-room-kit.js';
const { PI, sin, cos, abs, min, max, sqrt, hypot, exp, floor: down } = Math, G = -.35;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, hash = (a, b, c = 0) => { const x = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5; return x - down(x); };
const grey = (h) => S([.075 + .05 * h, .079 + .05 * h, .086 + .052 * h], .34 + .12 * h, .55, { k: KIND.block }), run = (w) => S('#d6ecff', 1, 0, { e: 2.6, w, k: KIND.run });
// ---------- what the lattice shows: far forms stand out of its faces. a, b: metres on the face. The answer: how far the block comes out
const WORLD = [1.75, 1.95, 1.30]; // x, y, radius, on the far side
const far = (x, y) => { const d = hypot(x - WORLD[0], y - WORLD[1]), r = WORLD[2]; let h = d < r ? 1.25 * sqrt(1 - (d / r) ** 2) : 0; // a world
  const u = (x - WORLD[0]) * cos(.5) + (y - WORLD[1]) * sin(.5), v = -(x - WORLD[0]) * sin(.5) + (y - WORLD[1]) * cos(.5), e = hypot(u / 2.25, v / .55); if (abs(e - 1) < .15 && !(d < r && v > 0)) h = max(h, .62); // its ring
  const m = hypot(x + .55, y - 2.9); if (m < .5) h = max(h, .75 * sqrt(1 - (m / .5) ** 2)); for (const [sx, sy, l, t] of [[-.1, 1.2, .95, .22], [-1.2, 1.75, .6, .30], [-1.0, .75, .5, .15]]) { const c = cos(t), s = sin(t), p = (x - sx) * c + (y - sy) * s, q = -(x - sx) * s + (y - sy) * c; if (abs(p) < l && abs(q) < .10 + .10 * (l - p) / l) h = max(h, .55 + .25 * (1 - abs(p) / l)); } return h; };
// one face of the lattice: blocks in rows, that look along n. o: a point of the face, u, v: its two ways, depth(a, b): how far it comes out
function face(f, o, u, v, n, nu, nv, depth, id, { lines = 0, Q = .30, tone = () => 1 } = {}) {
  const H = [], at = (i, j) => (i < 0 || j < 0 || i >= nu || j >= nv ? -9 : H[i * nv + j]); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) H.push(depth((i + .5) * Q, (j + .5) * Q, hash(i, j, id)));
  const P = (a, b, h) => [0, 1, 2].map((k) => o[k] + u[k] * a + v[k] * b + n[k] * h), g = .009, ax = abs(n[0]) > .5 ? 0 : abs(n[1]) > .5 ? 1 : 2, sg = n[ax];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const h = at(i, j); if (h < -8) continue; const r = hash(i, j, id + 3), k0 = tone((i + .5) * Q, (j + .5) * Q), g0 = grey(r), m = k0 === 1 ? g0 : { ...g0, c: g0.c.map((x) => x * k0) }, a0 = i * Q + g, a1 = (i + 1) * Q - g, b0 = j * Q + g, b1 = (j + 1) * Q - g, es = [-20 - ax * 2 - (sg > 0 ? 1 : 0), r * 6.283], from = f.n;
    f.quad(P(a0, b0, h), P(a1, b0, h), P(a1, b1, h), P(a0, b1, h), m); const lo = (q) => max(q < -8 ? h - .7 : q - .10, h - 1.5);
    for (const [q, A, B] of [[at(i - 1, j), [a0, b1], [a0, b0]], [at(i + 1, j), [a1, b0], [a1, b1]], [at(i, j - 1), [a0, b0], [a1, b0]], [at(i, j + 1), [a1, b1], [a0, b1]]]) { if (q >= h + .02) continue; const l = lo(q); f.quad(P(...A, l), P(...B, l), P(...B, h), P(...A, h), m); }
    for (let k = from; k < f.n; k++) { f.es[k * 2] = es[0]; f.es[k * 2 + 1] = es[1]; } }
  // the thought: a way through the gaps that turns at the blocks
  for (let k = 0; k < lines; k++) { let i = down(hash(k, id, 5) * nu), j = down(hash(k, id, 6) * nv), t = down(hash(k, id, 7) * 4); for (let s = 0; s < 13; s++) { if (hash(k, s, id + 9) < .34) t = (t + (hash(s, k, id) < .5 ? 1 : 3)) % 4; const [di, dj] = [[1, 0], [0, 1], [-1, 0], [0, -1]][t], i2 = i + di, j2 = j + dj; if (i2 < 1 || j2 < 1 || i2 >= nu || j2 >= nv) { t = (t + 1) % 4; continue; } const h = max(at(i, j), at(i - 1, j), at(i, j - 1), at(i2, j2), at(i2 - 1, j2), at(i2, j2 - 1)) + .004; if (h > -8 && h < 9) { const w = .0042, a = min(i, i2) * Q, b = min(j, j2) * Q, A = a + (di ? Q : w), B = b + (dj ? Q : w); f.quad(P(a - w, b - w, h), P(A, b - w, h), P(A, B, h), P(a - w, B, h), run(1.5)); } i = i2; j = j2; } }
}
function lattice(f) {
  const calm = (x) => .10 * sin(x * 1.7), z0 = -4.5;
  // the far side, that is the space outside
  face(f, [-5.4, -.6, z0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 64, 27, (a, b, h) => { const x = a - 5.4, y = b - .6, q = far(x, y); return (q ? .03 : .16) * h + 1.25 * q + .5 * smooth(1.0, 0, y) + .7 * smooth(3.0, 3.9, y); }, 1, { Q: .17, lines: 9, tone: (a, b) => (far(a - 5.4, b - .6) ? 2.5 : 1) });
  // the bow: blocks that come nearer in steps, so that the void closes
  face(f, [6.0, -.6, -4.5], [0, 0, 1], [0, 1, 0], [-1, 0, 0], 21, 15, (a, b, h) => .5 * h + .5 * (1 + sin(a * 1.1 + 1)) * (1 + sin(b * 1.3)) * .55 + .9 * smooth(4.7, 6.3, a), 2, { lines: 8 });
  // over the slot and the void
  face(f, [-5.4, 4.0, z0], [1, 0, 0], [0, 0, 1], [0, -1, 0], 38, 21, (a, b, h) => { const x = a - 5.4, z = z0 + b, s = exp(-(((z - G) / .55) ** 2)); return .34 * h + calm(a) + .55 * (1 - s) * smooth(-1, -3.5, x) + (z > .5 ? .9 : 0) + .5 * smooth(-3.2, -4.4, z); }, 3, { lines: 14 });
  // the starboard side stands close to the guest
  face(f, [6.0, -.6, 1.62], [-1, 0, 0], [0, 1, 0], [0, 0, -1], 38, 15, (a, b, h) => .26 * h + .30 * (1 + sin(a * .9)) * smooth(.3, 1.6, b) * .5, 4, { lines: 8 });
  // the ground of the void is lower than the slot
  face(f, [-5.4, -1.2, 1.2], [1, 0, 0], [0, 0, -1], [0, 1, 0], 38, 19, (a, b, h) => { const x = a - 5.4, z = 1.2 - b; return z > G - .62 && z < G + .62 ? -9 : .35 * h + .55 * smooth(.9, 1.6, abs(z - G)) * (.5 + .5 * sin(x * .8 + z)) + (z > G ? .5 : 0); }, 5, { lines: 14 });
  // the slot: one line of plates for one guest, and a hair of light on each side of it
  for (let i = 0; i < 9; i++) f.box(-6.4 + i * 1.02, -.16, G, .99, .32, .98, S('#3a3c41', .38, 0, { k: KIND.stone }), { b: .012 });
  for (const s of [-1, 1]) f.box(-1.9, -.035, G + s * .512, 9.1, .008, .008, run(1.1));
}
// where the thought is dense: a core of light deep behind the world, seen only in the gaps
function core(f) { for (const [x, y, z, p] of [[-1.9, 3.35, -2.7, 9], [.2, 3.35, -2.9, 9], [2.9, 3.35, -2.6, 8], [-4.4, 3.35, -1.2, 5]]) f.quad([x, y, z], [x + .9, y, z], [x + .9, y, z + .05], [x, y, z + .05], S('#d8e8ff', 1, 0, { e: 2, w: p * 2.2, k: KIND.lamp })); }
export const room = { wait: [], dress: [3, '#6a6d72', '#54575c', '#ffffff', .8],
  L: 12, H: 4, W: 5, F: 1, door: { x: -1, z: G }, aisle: G, tone: 'dark', rest: -1, open: .9, seed: 31, dense: 30,
  eye: [-4.35, 1.66, .30], look: [1.2, 1.45, -1.75], lens: 48, near: .06, turns: [.5, .3], zoom: [.9, 1.05], gate: [-.3, 1.5, 12], sky: [.01, .012, .016], gain: 20, age: 0,
  probe: [.4, 1.5, -1.4], box: [[-5.6, -1, -4.2], [5.6, 3.6, 1.4]], air: { thick: .022, mist: [.022, .026, .034], lamps: [] },
  lamps: [[.2, 3.3, -1.6], [-2, 3.0, -1]], people: { spot: 24, glow: 2, fill: .55, tones: ['#e3efff', '#e3efff'] },
  posts: [{ p: [1.15, G], yaw: .95, do: 'look' }],
  build: [lattice, core],
};

