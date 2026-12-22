// Things on a hull that have the size of a person or of a small craft. They never grow with the ship, so the eye can read how large the ship is: a small ship has a few of them, a large ship has hundreds.
// Each one stands on a face: +y goes out of the hull, +x to the bow. DECK: from floor to floor. A door is 2 m high, a window is .8 m, a handrail 1.1 m
import { M } from './kit.js';
import { stamp } from './carrier-bay.js';
export const DECK = 3;
const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]], LIT = [.2, 0, .9, 0];
const bar = (k, x, y, z, l, h, w, col, mat = M.plain) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);
const pane = (k, x, z, l, w, y, col, mat) => k.quad(new k.V(x - l / 2, y, z + w / 2), new k.V(x + l / 2, y, z + w / 2), new k.V(x + l / 2, y, z - w / 2), new k.V(x - l / 2, y, z - w / 2), k.c(col), mat);
// Rows of windows behind one strip of black glass, a row for each deck. l: length in m, n: decks, lit: share of the windows with light
export const gallery = (k, l, n, o = {}) => { let q = Math.abs(Math.round((k.m.elements[12] * 7 + k.m.elements[13] * 13 + l * 31) * 10)) + 1; const r = () => (q = (q * 16807 + 11) % 2147483647) / 2147483647, s = o.step || 2.4, w = o.w || n * DECK, c = Math.floor((l - 1) / s); bar(k, 0, .08, 0, l, .16, w, o.col || 'glassy', M.glass); for (let j = 0; j < n; j++) { const z = (j + .5 - n / 2) * DECK; if (j) bar(k, 0, .18, (j - n / 2) * DECK, l, .1, .25, o.edge || 'hull2', M.bare); let on = r() < .6; for (let i = 0; i < c; i++) { if (r() < .3) on = r() < (o.lit ?? .6); if (on) pane(k, (i + .5 - c / 2) * s, z, s * .55, .8, .18, 'window', LIT); } } };
// An airlock: a door of 2 m in a frame, a lamp over it, a handrail on both sides, and the number of the lock
export const lock = (k, o = {}) => { bar(k, 0, .12, 0, 2.6, .24, 3.2, o.col || 'hull2', M.bare); pane(k, 0, 0, 1.3, 2, .26, 'dark', M.dark); pane(k, 0, -1.35, 1, .22, .27, 'window', [1, 0, 1, 0]); for (const e of [-1, 1]) { k.strut([e * 1.8, 0, -1], [e * 1.8, .5, -1], .05, 'trim', M.plain, 3); k.strut([e * 1.8, .5, -1], [e * 1.8, .5, 1], .05, 'trim', M.plain, 3); k.strut([e * 1.8, .5, 1], [e * 1.8, 0, 1], .05, 'trim', M.plain, 3); } for (const i of [0, 1, 2]) pane(k, 2.9 + i * .7, .2, .4, 1.2 - i * .25, .06, 'dark', M.dark); };
// A handrail along a walk, with a post each 3 m
export const walk = (k, l) => { const n = Math.round(l / 3); k.strut([-l / 2, 1.1, 0], [l / 2, 1.1, 0], .07, 'trim', M.plain, 3); for (let i = 0; i <= n; i++) k.strut([-l / 2 + i * l / n, 0, 0], [-l / 2 + i * l / n, 1.1, 0], .05, 'hull2', M.bare, 3); };
// A small craft on the hull: it hangs by its grips, upside down, on two short posts
export const berth = (k, craft) => { const g = craft.grips, y = g[0][1] + 1.6; bar(k, (g[0][0] + g[1][0]) / 2, .3, 0, g[1][0] - g[0][0] + 4, .6, 3, 'hull2', M.bare); for (const [x] of g) { bar(k, x, .85, 0, .7, 1.7, .7, 'dark', M.bare); bar(k, x, 1.55, 0, 1, .4, 1, 'trim'); } k.at(0, y, 0, (q) => stamp(q, craft.draw), Math.PI); };
