// Ultramarine Interstellar Combine, new ships of the own list (docs/reviews/2026-12-28-own-ships/GAPS.md). White ceramic, ultramarine conductors, a person on board, no robot and no AI.
import { M } from './kit.js';
const U = Math.PI * 2, CER = [.34, .08, 0, 1], SM = [.3, .08, 0, 0], CARB = [.5, .35, 0, 1], COIL = [.35, .3, .34, 0], GLASS = [.08, .2, 0, 0], SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const bar = (k, x, y, z, l, h, w, col, mat = M.bare) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);
const oct = (c) => [[1, 1 - c], [1 - c, 1], [c - 1, 1], [-1, 1 - c], [-1, c - 1], [c - 1, -1], [1 - c, -1], [1, c - 1]];
const HEX = [[1, -.1], [.62, 1], [-.62, 1], [-1, -.1], [-.55, -1], [.55, -1]];

// ---- the fighter, 19 m. It does not hunt: it stands between a weapon and somebody else. So its shield is the largest thing on it, and it goes in front.
// Two tall leaves of ceramic make the prow. Each leaf holds the coil of a shield. The pilot sits behind them and looks over them, and the stunner looks out of the slot between them.
// Four engines turn on their mounts: two large ones at the stern, two small ones behind the leaves. So it can slide to the side and keep its shield toward the shot.
const leaf = (k) => { // stands on its lower edge: root at the slot, tip far out and back. A: [x, z] along the leaf
  const A = [[8.7, .62], [7.2, 1.9], [4.2, 3.9], [.6, 5.5]], top = [.95, 1.55, 1.45, .55], low = [-1.15, -1.95, -1.75, -.75], t = .34, V = (p) => new k.V(...p), white = k.c('hull'), dark = k.c('dark');
  const P = (i, v, d) => { const n = [[.55, .83], [.62, .78], [.45, .89], [.36, .93]][i], y = low[i] + (top[i] - low[i]) * v, b = .34 * Math.sin(Math.PI * v); return [A[i][0] + n[0] * (d + b), y, A[i][1] + n[1] * (d + b)]; };
  const vs = [0, .06, .30, .5, .70, .94, 1], e = (v) => (v === 0 || v === 1 ? .16 : 0); for (let i = 0; i < 3; i++) for (let j = 0; j + 1 < vs.length; j++) { const a = vs[j], b = vs[j + 1], s = i ? .05 : 0, L = (q, u) => { const m = P(i, q, 0), n = P(i + 1, q, 0); return u ? n : m; };
    const f = (d, u, v) => { const x = P(i + u, v, d - e(v) * Math.sign(d || 1) * (d > 0 ? 1 : 0)); return x; }; k.quad(V(f(t, 0, a)), V(f(t, 0, b)), V(f(t, 1, b)), V(f(t, 1, a)), white, CER); k.quad(V(f(0, 1, a)), V(f(0, 1, b)), V(f(0, 0, b)), V(f(0, 0, a)), dark, CARB); }
  for (const v of [0, 1]) for (let i = 0; i < 3; i++) { const q = [P(i, v, 0), P(i, v, t - .16), P(i + 1, v, t - .16), P(i + 1, v, 0)].map(V); v ? k.quad(...q, white, CER) : k.quad(...q.reverse(), white, CER); } for (const i of [0, 3]) for (let j = 0; j + 1 < vs.length; j++) { const q = [P(i, vs[j], 0), P(i, vs[j], t - e(vs[j])), P(i, vs[j + 1], t - e(vs[j + 1])), P(i, vs[j + 1], 0)].map(V); i ? k.quad(...q, white, CER) : k.quad(...q.reverse(), white, CER); }
  // the coil: one ultramarine conductor in three turns, sunk in the face. When the shield stands, it glows
  const E = (u, v, d) => { const s = Math.min(2.999, u * 3), i = s | 0, f = s - i, a = P(i, v, d), b = P(i + 1, v, d); return a.map((q, j) => q + (b[j] - q) * f); };
  for (const [u0, u1, v0, v1] of [[.10, .93, .12, .88], [.17, .84, .22, .78], [.25, .74, .32, .68]]) { const L = [[u0, v0], [1 / 3, v0], [2 / 3, v0], [u1, v0 + .03], [u1, v1 - .03], [2 / 3, v1], [1 / 3, v1], [u0, v1], [u0, v0]]; for (let i = 0; i + 1 < L.length; i++) { const [a, b] = [L[i], L[i + 1]], n = Math.max(1, Math.ceil(Math.abs(b[1] - a[1]) / .12)); for (let j = 0; j < n; j++) { const m = (q) => E(a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n, t + .02); k.strut(m(j), m(j + 1), .05, 'trim', COIL, 4); } } }
  for (const i of [1, 2]) for (let j = 0; j < 8; j++) k.strut(P(i, .06 + j * .11, t), P(i, .06 + (j + 1) * .11, t), .03, 'dark', M.bare, 4); // the joints of the ceramic
  for (const v of [.2, .5, .8]) for (let i = 0; i < 3; i++) k.strut(P(i, v, -.06), P(i + 1, v, -.06), .07, 'hull2', M.bare, 5); for (const u of [.12, .5, .88]) for (let j = 0; j < 6; j++) k.strut(E(u, .08 + j * .14, -.05), E(u, .08 + (j + 1) * .14, -.05), .06, 'hull2', M.bare, 5); // ribs on the back
  for (const [u, v] of [[.3, .25], [.3, .75], [.72, .3], [.72, .7]]) bar(k, ...E(u, v, -.12), .5, .34, .3, 'hull2');
};
// an engine on a fork: it turns down, up and to the side
const pod = (k, s) => {
  k.loft([[-.55 * s, .6 * s, .6 * s], [-.45 * s, .7 * s, .7 * s], [.85 * s, .66 * s, .66 * s], [1.35 * s, .4 * s, .4 * s], [1.45 * s, .2 * s, .2 * s]], oct(.55), 'hull', CER); // the housing of the reactor of this engine
  for (const x of [-.4, .5]) k.loft([[x * s - .05 * s, .73 * s, .73 * s], [x * s + .05 * s, .73 * s, .73 * s]], oct(.55), 'hull2', M.bare); bar(k, .05 * s, 0, .69 * s, .6 * s, .12 * s, .03, 'trim', SM);
  k.cyl(-1.45 * s, -.5 * s, .36 * s, .42 * s, 0, 0, 'dark', M.bare, 'oct'); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * U, c = Math.cos(a) * s, d = Math.sin(a) * s; k.strut([-.55 * s, c * .56, d * .56], [-1.5 * s, c * .44, d * .44], .05 * s, 'hull2', M.bare, 5); if (i % 2) k.strut([-.75 * s, c * .5, d * .5], [-1.3 * s, c * .46, d * .46], .1 * s, 'tank', M.bare, 6); } // pumps and pipes, open to the hand
  k.loft([[-1.58 * s, .52 * s, .52 * s], [-1.44 * s, .52 * s, .52 * s]], 'oct', 'hull2', M.bare); k.bell(-1.5 * s, 0, 0, .56 * s, { len: 1.25 * s });
};
const fork = (k, a, b, s) => { k.strut(a, b, .2 * s, 'hull2', M.bare, 8); k.at(...b, (q) => { q.cyl(-.3 * s, .3 * s, .3 * s, .3 * s, 0, 0, 'dark', M.bare, 'oct'); }, 0, U / 4, 0); };
const fighter = (k) => {
  // the spine: one keel that carries all, with the tanks and the reactor open to space for the work on deck
  k.loft([[-6.6, .52, .3, -.35], [-5.4, .62, .42, -.35], [5.4, .5, .36, -.42], [7.4, .32, .24, -.42]], oct(.4), 'hull2', M.hull);
  // the cell: the one room with air. It is a ceramic egg with flat sides, and the pilot lies in it
  k.loft([[-1.9, .55, .5, .12], [-1.35, .95, .82, .18], [.3, 1.08, .98, .26], [2.5, .92, .86, .22], [4.0, .55, .5, .04], [4.7, .3, .26, -.1]], HEX, 'hull', CER);
  k.loft([[.35, .60, .10, 1.2], [.7, .66, .36, 1.12], [1.9, .62, .40, .98], [3.0, .42, .30, .72], [3.65, .2, .12, .48]], [[1, -.4], [.62, .8], [-.62, .8], [-1, -.4]], '#10151d', GLASS); for (const [x, w, h, y] of [[.7, .69, .39, 1.12], [1.9, .65, .43, .98], [3.0, .45, .33, .72]]) k.loft([[x - .045, w, h, y], [x + .045, w, h, y]], [[1, -.4], [.62, .8], [-.62, .8], [-1, -.4]], 'hull2', M.bare); k.strut([.5, 1.45, 0], [3.4, .72, 0], .035, 'hull2', M.bare, 4);
  bar(k, -.8, 1.13, 0, .9, .05, .7, 'trim', SM); k.mir((q) => { bar(q, -.6, .3, 1.05, .95, .8, .05, 'hull2', M.hull); bar(q, -.6, .3, 1.08, .8, .66, .03, 'hull', CER); q.strut([-1.6, -.1, .8], [3.6, -.12, .72], .03, 'trim', SM, 4); }); // the hatch, with a blue line for hands that search in smoke
  // tanks and reactor behind the cell
  k.mir((q) => { q.capsule?.(-3.35, -.12, .78, .56, 1.9, 'hull', CER); for (const x of [-4.1, -2.6]) q.loft([[x - .06, .6, .6, -.12, .78], [x + .06, .6, .6, -.12, .78]], 'oct', 'hull2', M.bare); }); k.capsule?.(-3.3, .72, 0, .5, 1.7, 'hull', CER); k.cyl(-5.9, -4.7, .72, .72, .25, 0, 'dark', M.bare, 'oct'); for (const x of [-5.7, -5.3, -4.9]) k.loft([[x - .05, .8, .8, .25], [x + .05, .8, .8, .25]], 'oct', 'hull2', M.bare); k.mod('reactor', 'Reactor', -5.3, .25, 0, .8); k.mod('tank', 'Tank', -3.3, 0, 0, .8); k.mod('bridge', 'Cell', 1, .3, 0, 1);
  // the shadow of the reactor stops here, so the pilot lives
  k.loft([[-2.3, 1.05, .95, .2], [-2.12, 1.05, .95, .2]], HEX, '#22262b', CARB);
  // the stunner: a short coil gun in the slot between the leaves. It takes the current out of a ship and leaves the people alone
  k.cyl(4.4, 8.9, .2, .2, -.42, 0, 'dark', M.bare, 'oct'); for (let i = 0; i < 6; i++) k.loft([[5.3 + i * .56, .3, .3, -.42], [5.5 + i * .56, .3, .3, -.42]], 'oct', i % 2 ? 'hull2' : 'trim', i % 2 ? M.bare : COIL); k.loft([[8.7, .34, .34, -.42], [9.2, .26, .26, -.42]], 'oct', 'hull', CER); k.cyl(9.2, 9.22, .15, .15, -.42, 0, 'void', M.void, 'oct'); k.mod('gun', 'Stunner', 7, -.42, 0, .8); k.mouth?.('beam', 9.2, -.42, 0, .15, { d: [1, 0, 0] });
  k.mir((q) => { leaf(q); q.mod('gun', 'Shield emitter', 4.6, -.1, 3.6, 1.6); for (const [a, b] of [[[5.6, -.5, .4], [6.6, -.6, 1.95]], [[3.4, .1, .85], [4.4, .3, 3.5]], [[3.2, -.5, .5], [3.6, -.9, 3.9]], [[-.4, -.35, .6], [1.3, -.1, 4.9]]]) { q.strut(a, b, .085, 'hull2', M.bare, 6); } q.strut([3.4, .1, .85], [1.3, -.1, 4.9], .05, 'dark', M.bare, 5);
    // four engines that turn
    fork(q, [-4.6, -.35, .5], [-5.3, -.3, 2.3], 1.15); q.track(-5.3, -.3, 2.95, (g) => pod(g, 1.15), { amp: .18, slow: true, rz: 0 }); q.mod('drive', 'Drive', -5.3, -.3, 2.95, .9); fork(q, [1.6, -.45, .4], [2.0, -.75, 1.75], .55); q.track(2.0, -.75, 2.15, (g) => pod(g, .5), { amp: .5, slow: true });
    // attitude jets at both ends of the keel
    for (const [x, y] of [[-6.3, -.35], [7.1, -.42]]) { bar(q, x, y, .55, .34, .24, .2, 'hull2'); q.at(x, y, .66, (g) => g.cyl(0, .05, .07, .07, 0, 0, 'dark', M.hot, 'oct'), 0, -U / 4, 0); }
    // two black skins that give the heat away. They stand on edge to the front, so the leaves cover them
    q.at(-3.9, .75, .45, (g) => { g.plate([[1.5, 0], [-1.3, 0], [-2.7, 3.2], [-.9, 3.2]], .06, '#15181c', CARB); g.strut([1.5, 0, 0], [-.9, 0, 3.2], .05, 'hull', CER, 5); for (const u of [.3, .62, .92]) g.strut([1.5 - 2.4 * u, .035, 3.2 * u], [-1.3 - 1.4 * u, .035, 3.2 * u], .022, 'trim', SM, 4); }, -.95, 0, 0); q.mod('radiator', 'Radiator', -4.4, 2, 1.8, 1); });
  // the eyes: one flat plate under the cell and one on the back
  k.sensor?.(4.9, .2, 0, .3); bar(k, -1.2, -.85, 0, 1.4, .1, .7, 'hull2'); bar(k, -1.2, -.92, 0, 1.2, .06, .56, '#10151d', GLASS);
  for (const z of [-1, 1]) k.box(.62, .6, z * 5.56, .16, .1, .1, z > 0 ? '#58ff9a' : '#ff5a4a', M.glow, { bevel: 0 });
  k.marks.reactor = [-5.3, .25, 0]; k.marks.bridge = [1.2, .5, 0];
};
export const uic = { o2: ['Standard Deviation', 'Fighter: one pilot behind two tall shields. It stands in the way of a shot that was meant for you, and it stuns more than it kills', fighter] };
