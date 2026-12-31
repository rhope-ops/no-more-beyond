// No More Beyond, the flexible cruiser. A white arrow like its sisters, but its middle is a cage: three beams, and between them four places for a sealed vault. Three claws hold a vault, and the scales close over it when it stays longer. Nobody outside learns what is in one
import { M } from './kit.js';
import { keep } from './keel-nmb.js';
import { ships } from './keel-fleet-nmb.js';
import { STATS } from './keel-stats.js';
import * as F from './scale-form.js';
import { CER, SM, NEV, XEN, BLADE, C3, MID, bar, sink, pan, beams, cowl } from './parts-nmb.js';
const U = Math.PI * 2, T = F.TRI, INK = '#191b20', LACQ = [.3, .55, 0, 1], B0 = { bevel: 0 };
const rd = { d: 27, t: 1.4, w: 17 }, sc = { d: 15, w: 16.5, t: 1.6, glow: .1, mat: SM };
export const nmbFlex = keep(STATS.flex, ships.flex);
export const nmbFlexBefore = (k) => { // the hull before the keel
  const S = [[124, 45], [176, 40], [262, 14], [312, 1]], B = [[-146, 48], [128, 46]], D = [[-256, 36], [-206, 48], [-146, 48]], X = [87, 25, -37, -99];
  k.sec('Armour bow', [128, 0, 0], [1, .04, .06], (q) => { q.torn(126, 40, 40, -1); F.hull(q, S, T); q.marks.bridge = [186, 14, 0];
    for (const j of [1, 5]) { const s = 6.6; F.scales(q, S, T, j, 128, 308, { ...sc, mask: [[163, 200, .4, .6], [221, 243, .3, .7]] }); pan(q, S, T, j, 232, .5, 17, 5, 2, (w) => sink(w, 0, 0, 0, 5, 'laser', { from: .1, up: .05 })); pan(q, S, T, j, 182, .5, s * 5.4, s, 2, (w) => sink(w, -1.27 * s, 0, 0, s, 'rail', { from: .1, up: .05 })); }
    F.scales(q, S, T, 3, 128, 308, sc); for (const e of [0, 2, 4]) F.ridge(q, S, T, e, 128, 304, rd); F.beak(q, S, T, 296, 1.2); q.mir((p) => F.line(p, S, T, 4, 130, 292, 2.6, .6)); F.seat(q, S, T, 3, 170, .5, (w) => w.cells(0, .6, 0, 8, 4, 5.4), 1.2); }, { dist: 90 });
  // the cage
  beams(k, -148, 128, 50, 48, 1.2); k.mir((q) => F.line(q, B, T, 4, -140, 122, 3.6, .7)); k.cyl(-146, 128, 7, 7, 0, 0, 'dark', M.bare, 'oct');
  for (const x of [118, 56, -6, -68, -130]) { k.loft([[x - 2.4, 45, 45], [x + 2.4, 45, 45]], T, 'dark', M.dark, { smooth: false }); for (const e of [-1, 1]) k.radial(3, (q) => { q.box(x + e * 3, 44, 0, 2, 5, 78, 'hull', CER, { bevel: .6 }); q.box(x + e * 3.2, 22, 0, 1.4, 34, 5, 'hull2', M.bare, B0); }, U / 6); }
  // a vault: black lacquer, six sides, a saffron seal, violet light in the lock. l, r: its size. fn(q): what looks out of one of its faces, y out
  const claws = (q, x, r, far = 0) => { for (const e of [-1, 1]) q.radial(3, (p) => { p.box(x + e * 15, 56 - far * .3, 0, 7, 11, 13, 'hull', CER, { bevel: 1.2 }); for (const z of [-3.4, 3.4]) p.strut([x + e * 15, 53, z], [x + e * 15, r + 2 + far, z * .7], 1.5, '#8d9397', M.bare, 6); p.box(x + e * 15, r + 1.4 + far, 0, 6.4, 2, 8, 'dark', M.bare, B0); }); };
  // the section of a vault: the three-sided section of the ship with its corners cut off, so that it fills the bay and still clears the beams
  const BOX = [[.404, 1.3], [-.404, 1.3], [-1.328, -.3], [-.924, -1], [.924, -1], [1.328, -.3]];
  const vault = (x, l, r, col, out) => k.sec('Vault', [x, 0, 0], [0, 1, .2], (q) => { q.loft([[x - l / 2, r * .82, r * .82], [x - l / 2 + 4, r, r], [x + l / 2 - 4, r, r], [x + l / 2, r * .82, r * .82]], BOX, col, col === INK ? LACQ : CER, { smooth: false }); for (const e of [-1, 0, 1]) q.loft([[x + e * l * .3 - 1.1, r * 1.03, r * 1.03], [x + e * l * .3 + 1.1, r * 1.03, r * 1.03]], BOX, e ? '#4a4f57' : 'trim', e ? M.bare : M.plain, { smooth: false }); for (const e of [-1, 1]) q.loft([[x + e * (l / 2 + .2) - .3, r * .5, r * .5], [x + e * (l / 2 + .2) + .3, r * .5, r * .5]], BOX, 'nev', NEV, { smooth: false }); claws(q, x, r * 1.3 - 1); if (out) for (const a of [U / 6, -U / 6, U / 2]) q.at(x, 0, 0, (p) => out(p, r, a), a); q.mod('store', 'Sealed vault', x, 0, 0, r); }, { tear: 1, dist: 90 });
  vault(X[0], 50, 41, INK, null);
  vault(X[1], 50, 39, 'hull', (p, y, a) => { if (Math.abs(a) < 2) p.at(-6, y, 0, (w) => { w.box(6, .4, 0, 40, 1.6, 20, 'hull2', M.bare, B0); w.loft([[-7, 7, 6, 6], [7, 7, 6, 6]], [[1, 1], [-1, 1], [-1.25, -1], [1.25, -1]], 'hull', CER, { smooth: false }); w.rail(0, 12, 0, 8.4, { amp: .4 }); }); });
  k.sec('Empty place', [X[2], 0, 0], [0, 1, 0], (q) => { claws(q, X[2], 40, 4); for (const e of [-1, 1]) q.radial(6, (p) => p.box(X[2] + e * 27, 15, 0, 3, 5, 5, '#8d9397', M.bare, B0)); }, { tear: 1, dist: 60 });
  vault(X[3], 48, 41, INK, (p, y, a) => { if (Math.abs(a) < 2) { p.cells(0, y + .5, 0, 6, 4, 6); } else p.shield(0, y + .4, 0, 9); });
  // the scales: a full belly, and over the upper faces only where a vault stays for the season
  F.scales(k, B, T, 3, -144, 126, { ...sc, w: 19 }); for (const [j, a, b] of [[1, 68, 116], [5, 68, 116], [1, -128, -70]]) { F.scales(k, B, T, j, a, b, { ...sc, rib: 1, glow: .6 }); } for (const e of [0, 2, 4]) F.ridge(k, B, T, e, -144, 126, { ...rd, w: 13 });
  k.sec('Stern', [-146, 0, 0], [-1, 0, -.06], (q) => { q.torn(-144, 40, 40); F.hull(q, D, T); q.marks.reactor = [-196, 0, 0]; q.mod('reactor', 'Reactor', -196, 0, 0, 22); q.mod('folder', 'Folder engine', -160, 0, 0, 22);
    for (const j of [1, 5]) { F.scales(q, D, T, j, -206, -144, { ...sc, mask: [[-184, -164, .36, .64]], tone: (x, v) => (Math.abs(v - .5) < .24 ? XEN : null) }); F.seat(q, D, T, j, -174, .5, (w) => w.guard(0, .6, 0, 5), 1); q.sec(j === 5 ? 'Starboard radiator' : 'Port radiator', [-230, 34, j === 5 ? 60 : -60], [-.2, .5, j === 5 ? 1 : -1], (w) => { w.mod('radiator', 'Radiator', -230, 34, j === 5 ? 50 : -50, 28); F.scales(w, D, T, j, -254, -204, { ...BLADE, d: 36, t: 1.8, cols: C3, lift: 8, tone: MID }); }, { tear: 1, dist: 90, ang: 1.6 }); }
    F.scales(q, D, T, 3, -206, -144, { ...sc, mask: [[-184, -164, .16, .84]] }); for (const v of [.3, .7]) F.seat(q, D, T, 3, -174, v, (w) => w.guard(0, .6, 0, 5), 1); F.scales(q, D, T, 3, -254, -204, { ...BLADE, d: 36, t: 1.8, cols: C3 }); for (const e of [0, 2, 4]) F.ridge(q, D, T, e, -200, -146, rd);
    q.radial(3, (p, i) => { const [xe, ye] = i ? [-316, 132] : [-324, 128]; const y = F.point(p, [[-196, 88], [xe, ye]], [[-190, -262, 40], [-244, xe, 34]], 7, 2); p.strut([-262, 0, 0], [-262, y(-262) - 26, 0], 6, 'hull2', M.bare, 4); if (i) p.strut([-216, y(-216) + 3, 0], [xe + 8, y(xe + 8) + 1.6, 0], .8, 'trim', M.plain, 4); }); q.radial(3, (p) => cowl(p, -262, 28, 24), U / 6); q.cyl(-268, -252, 32, 44, 0, 0, 'hull2', M.bare, 'tri'); }, { dist: 90 });
};
