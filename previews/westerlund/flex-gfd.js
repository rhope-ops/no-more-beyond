// Golden Federation, the flexible cruiser. A blade cut into slices: point and hilt stay, and between them five slices of one form sit on a gilded backbone. A slice is a full section of the hull, with its own armour, its own gun and its own officers.
// Each slice is broader behind than before, so the gold edge of each one covers the joint of the next. A yard draws the backbone apart, lifts one slice out and puts another in: five days, and a parade on the sixth
import { M } from './kit.js';
import { G1, HEXA, array, atop, broad, brow, dirk, fan, foot, neck, relief, slope, vent, wide } from './fleet-gfd.js';
const B0 = { bevel: 0 };
const t = .5, L = 35, o = { th: 1, r: 1.9 };
const cut = (n, a, b) => Array.from({ length: n }, (_, i) => a.map((v, j) => v + (b[j] - v) * i / n));
// up: a gun that has another slice in front of it stands on a tall ring and shoots over that slice
const gun = (q, S, x, e = 1, turn = 0, up = 1) => q.sec('Deck gun mount', [x, e * wide(S, x)[1], 0], [.1, e, .2], (p) => atop(p, S, x, e, (w) => foot(w, 20, 18, up, (v) => v.at(0, 0, 0, (g) => g.rail(0, 0, 0, 7.2, { amp: .5, ry: turn }), 0, 0, Math.atan((wide(S, x - 2)[1] - wide(S, x + 2)[1]) / 4)) /* level, although the deck falls to the bow */)), { tear: 1, dist: 90, ang: 2 });
export const gfdFlex = (k) => {
  const S1 = [...cut(5, [112, 66, 31], [160, 36, 24]), [160, 36, 24], [286, 3.6, 4]], T = [[-280, 66, 28], ...cut(7, [-256, 112, 42], [-188, 72, 40]), [-188, 72, 40], [-116, 60, 32]], X = [-94, -53, -12, 29, 70], shape = (x) => { const S = [[x, 80, 35], [x + 7, 77, 34.6], [x + L, 64, 31]]; S.b = .17; return S; };
  // the backbone: two gilded keels and a dark core. The slices hang on it
  for (const e of [-1, 1]) { k.loft([[-120, 13, 4, e * 17], [118, 13, 4, e * 17]], HEXA(.7), 'hull2', M.hull, { smooth: false }); for (const z of [-11, 11]) k.strut([-120, e * 20, z], [118, e * 20, z], 1.3, 'gold', G1, 4); } k.cyl(-120, 118, 9, 9, 0, 0, 'dark', M.bare, 'oct');
  for (const x of [...X.map((v) => v - 3), 108.6]) { k.loft([[x - 1.6, 58, 27], [x + 1.6, 58, 27]], HEXA(t), 'hull2', M.hull, { smooth: false }); for (const e of [-1, 1]) for (const z of [-34, -12, 12, 34]) k.box(x, e * (z * z > 500 ? 15 : 26), z, 4.4, 4, 6, 'gold3', G1, B0); }
  neck(k, t, -117, -97, 46, 26, [-112, -103], 1.4, 1, 13); for (const x of [-112, -103]) k.folder(x, 0, 0, 22, { col: 'hull2' });
  const KIND = {
    guns: (q, S, x) => { gun(q, S, x + 17, 1, 0, 5); q.mir((p) => { for (let i = 0; i < 2; i++) slope(p, S, t, x + 10 + i * 15, 0, (g) => g.at(0, 0, 1.2, (v) => broad(v, 4, 13, 1))); }); gun(q, S, x + 17, -1, 0, 5); },
    lances: (q, S, x) => { q.mir((p) => p.mirY((w) => slope(w, S, t, x + 17, .5, (g) => foot(g, 27, 21, 1.4, (v) => v.cells(0, 0, 0, 5, 4, 4.7)), 1))); atop(q, S, x + 17, 1, (p) => foot(p, 26, 30, 1.2, (v) => v.cells(0, 0, 0, 4, 5, 5.2))); },
    guard: (q, S, x) => { q.mir((p) => p.mirY((w) => slope(w, S, t, x + 17, .5, (g) => foot(g, 13, 12, 1.2, (v) => v.guard(0, 0, 0, 4)), 1))); atop(q, S, x + 17, 1, (p) => foot(p, 19, 19, 1.4, (v) => v.shield(0, 0, 0, 7.4))); atop(q, S, x + 17, -1, (p) => foot(p, 19, 19, 1.4, (v) => v.shield(0, 0, 0, 7.4))); },
    robots: (q, S, x) => { q.mir((p) => slope(p, S, t, x + 17, 0, (g) => { g.box(0, 0, -.5, 25, 9.6, 1.4, 'gold3', G1, B0); g.hangar(0, 0, .3, 22, 7.6, 12); })); atop(q, S, x + 17, 1, (p) => { foot(p, 24, 34, 1, () => {}); for (const z of [-10, 0, 10]) { p.box(0, 1.2, z, 20, 1, 7.6, 'hull3', M.hull, B0); p.box(0, 1.8, z, 18, .5, .7, 'gold3', G1, B0); } }); q.mod('store', 'Sealed vault', x + 17, 0, 0, 24); },
  };
  for (const [i, kind] of ['guard', 'guns', null, 'robots', 'lances'].entries()) if (kind) k.sec('Slice', [X[i] + 17, 0, 0], [0, 1, .1], (q) => { const x = X[i], S = shape(x); dirk(q, S, t, { ...o, n: 2 }); relief(q, S, t, x + 3, x + L - 4, 3, 5, 1.6); KIND[kind](q, S, x); }, { tear: 1, dist: 90 });
  k.sec('Bow', [112, 0, 0], [1, .08, .12], (q) => { q.torn(110, 20, 26, -1); dirk(q, S1, t, { ...o, n: 7, tip: 308 }); relief(q, S1, t, 120, 262, 13, 5, 1.6); atop(q, S1, 128, 1, (p) => brow(p, 0, .8, 4.8, { w: 1.2 })); atop(q, S1, 186, 1, (p) => array(p, 6), .9); gun(q, S1, 160, 1); atop(q, S1, 148, -1, (p) => p.cells(0, 0, 0, 8, 4, 4.6), .4); q.mir((p) => slope(p, S1, t, 136, .5, (g) => foot(g, 13, 12, 1.2, (v) => v.guard(0, 0, 0, 4)), 1)); q.mir((p) => slope(p, S1, t, 206, .5, (g) => foot(g, 13, 12, 1.2, (v) => v.laser(0, 0, 0, 5)), 1)); }, { dist: 60 });
  k.sec('Stern', [-117, 0, 0], [-1, 0, -.12], (q) => { q.torn(-118, 14, 26); dirk(q, T, t, { ...o, n: 7 }); relief(q, T, t, -250, -126, 11, 5, 1.6); q.marks.reactor = [-214, 0, 0]; q.mod('reactor', 'Reactor', -214, 14, 0, 22);
    q.mir((p, s) => { p.sec(s > 0 ? 'Starboard radiator' : 'Port radiator', [-230, 0, 70], [-.2, 0, 1], (w) => fan(w, [[-228, 94], [-276, 146], [-298, 146], [-268, 94]], 1.1), { tear: 1, dist: 90, ang: 1.6 }); slope(p, T, t, -218, .5, (g) => foot(g, 10, 9, 3.2, (v) => v.guard(0, 0, 0, 3.4)), 1); });
    gun(q, T, -210, -1, 0, 5.5); atop(q, T, -232, 1, (p) => foot(p, 20, 18, 3.4, (v) => v.rail(0, 0, 0, 7.4, { amp: .5, ry: Math.PI }))); for (const z of [-28, 0, 28]) for (const y of [-11, 11]) if (z || y > 0) vent(q, -280, z ? y * .8 : 0, z, 11, z ? 7 : 15); }, { dist: 60 });
};
