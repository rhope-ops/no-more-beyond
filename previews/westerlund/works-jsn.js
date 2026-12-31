// Jovian Systems Navy: shipyards and defenses. A closed black stone, and lines of cold light where a door will be. Stores and weapons come out only when the doors open.
import { fits as gunFits } from './gun-fit.js';
import { M } from './kit.js';
import { bar, upright, cool } from './works-exu.js';
const U = Math.PI * 2, B = [.4, .45, 0, 1], S = [.32, .5, 0, 0], S0 = [.3, .5, 0, 1];
const cold = (k, x, y, z, l, h, w) => bar(k, x, y, z, l, h, w, 'fold', [1, 0, .8, 0]);
const G = (fn) => (k) => { const h = k.pal; k.pal = { ...h, hull: h.gun, hull2: '#33373d' }; fn(k); k.pal = h; }; // what lies behind a door is grey, so that it can be read
// two flush doors on +y, and a block that rises between them. l along x, w along z, d = how far it rises. from: its place in the sequence
const door = (k, x, y, z, l, w, d, fn, o = {}) => k.at(x, y, z, (q) => { const t = Math.max(.3, l * .008), f = o.from ?? 0; bar(q, 0, t * .3, 0, l * .98, t * .5, w * .98, 'void', M.void); q.mir((p) => { cold(p, 0, t * .7, w * .47, l * .94, t * .3, w * .012); p.open({ slide: [0, 0, w * .52], from: f, to: f + .4 }, (g) => g.box(0, t * 1.3, w * .25, l * 1.02, t, w * .505, 'hull', B, { bevel: t * .2 })); });
  q.open({ slide: [0, d + t, 0], from: f + .35, to: Math.min(1, f + .85) }, (g) => { g.box(0, -d * .5 - (o.deep || d) * .5, 0, l * .82, o.deep || d, w * .8, 'hull2', B); g.at(0, -d, 0, fn); }); }, o.rx || 0, o.ry || 0, o.rz || 0);

const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];

// the yard comes after the tone of this fort is approved
export const yards = {};

export const defences = {
  def1: ['Thelxinoe Battery', 'Laser fort: one beam, made in a shaft 1 km long and turned by a mirror at the top', (k) => upright(k, (k) => {
    // The longer the shaft, the stronger the beam. So the shaft is the fort, and all other parts are as small as they can be. It hangs upright, because the planet pulls more on the low end
    const black = (S) => k.loft(S.map(([x, r]) => [x, r * .71, r * .71]), SQ, 'hull', S0, { smooth: false });
    // the shaft: closed blocks of black plate. In the gaps the coils show, and a crew can cut a dead block out there
    k.cyl(-650, 330, 12.5, 12.5, 0, 0, 'hull2', B, 'oct'); let x = -520; for (const [l, r] of [[96, 24], [96, 24], [128, 24], [128, 22.5], [96, 22.5], [96, 21], [96, 21]]) { black([[x + 2, r - 3, r - 3], [x + 6, r, r], [x + l - 9, r, r], [x + l - 5, r - 3, r - 3]]); k.cyl(x + l - 4, x + l + 1, 15, 15, 0, 0, 'hull2', B, 'oct'); x += l; }
    k.radial(4, (q, i) => { q.at(0, 0, 0, (p) => { for (let j = 0; j < 7; j++) bar(p, -466 + j * 110, 15.8, 0, j % 3 === i % 3 ? 30 : 12, .8, 6, 'hull2', B); }); if (i % 2) q.strut([-516, 17.4, 9], [212, 15, 9], 1, 'hull2', B, 4); }); // access plates on the flat sides, and one pipe on each of two sides
    // the shield: three flat slabs, on the side of the enemy only. They stand away from the shaft, so what breaks through spends itself in the gap. A crew can change one slab and the fort still works
    for (const [a, b] of [[60, 146], [150, 236], [240, 326]]) { const m = (a + b) / 2; k.box(m, -60, 0, b - a, 9, 112, 'hull', S0, { bevel: .8 }); k.mir((q) => { bar(q, m, -53, 30, b - a - 14, 6, 6, 'hull2', B); q.strut([a + 12, -56.4, 56.2], [b - 12, -56.4, 56.2], .4, 'fold', [1, 0, .8, 0], 4); if (b < 300) for (const x of [a + 14, b - 14]) { q.strut([x, -12, 9], [x, -51, 30], 2, 'hull2', B, 4); q.strut([x, -12, 9], [x + (x < m ? 20 : -20), -51, 30], 1.1, 'hull2', B, 4); } else q.strut([254, -20, 18], [254, -51, 30], 2.4, 'hull2', B, 4); }); }
    k.box(236, 0, 0, 34, 46, 46, 'hull', S0, { bevel: 1.6 }); k.mir((q) => { bar(q, 240, 6, 23.2, 1.4, 22, .4, 'window', M.glow); bar(q, 230, -8, 23.2, 1.2, 12, .4, 'window', M.glow); }); k.mod('crew', 'Crew quarters', 236, 0, 0, 26); k.marks.bridge = [0, 240, 23];
    // the head: a flat mirror in a square block. The beam comes up out of the shaft, meets the mirror and leaves to the side, above the shield. The whole head turns on one ring
    k.cyl(308, 326, 22, 22, 0, 0, 'hull2', B, 'oct'); k.part('sweep', { at: [326, 0, 0], axis: [1, 0, 0], amp: .5, ph: 1, slow: 1 }, (h) => h.at(0, 0, 0, (q) => { q.mod('gun', 'Laser', 350, 0, 0, 34, 1); q.mouth('laser', 362, 29, 0, 14, { d: [0, 1, 0] }); q.cyl(327, 334, 25, 25, 0, 0, 'hull', S0, 'oct');
      q.mir((p) => p.box(362, 0, 20, 62, 54, 6, 'hull', S0, { bevel: .8 })); q.box(390, 0, 0, 6, 54, 46, 'hull', S0, { bevel: .8 }); // two walls and a lid: a black block, open to one side
      q.at(359, -2, 0, (p) => p.at(0, 0, 0, (v) => { v.box(0, 0, 0, 46, 3.6, 32, 'hull2', B, { bevel: .6 }); v.box(0, 2, 0, 43, .5, 29, '#2b3440', [.04, 1, 0, 0], { bevel: .1 }); for (const e of [-1, 1]) v.strut([0, -1, e * 15], [0, -1, e * 17.6], 3, 'hull2', B, 8); }, 0, 0, U / 8)); q.loft([[333, 2, 17.4], [388, 2, 17.4]].map(([u, a, b]) => [u, b, a, -24.6, 0]), [[1, 1], [-1, 1], [-1, -1], [1, -1]], 'hull', S0, { smooth: false }); bar(q, 334.6, 8, 0, .8, 24, 18, 'hull2', B); }, U / 2));
    // sensors stand far out on thin booms: far from the heat of the shaft, and far from each other, so that together they measure distance
    k.radial(3, (q, i) => { const X = [-60, 10, -170][i], L = [190, 160, 210][i]; bar(q, X, 24, 0, 16, 10, 9, 'hull2', B); q.strut([X, 26, 0], [X, L, 0], 1, 'hull2', B, 4); q.strut([X - 34, 21, 0], [X, L * .55, 0], .6, 'hull2', B, 4); q.strut([X + 34, 20, 0], [X, L * .55, 0], .6, 'hull2', B, 4); q.mod('gun', 'Sensor', X, L, 0, 10, 0); q.box(X, L + 5, 0, 26, 11, 1.4, 'hull', S0, { bevel: .3 }); q.box(X, L + 5, .9, 23, 8.6, .4, 'glassy', M.glass, { bevel: .1 }); }, .4);
    // short lasers and shield emitters lie under flush doors in the shaft
    k.at(0, 0, 0, (q) => q.radial(4, (p, i) => { for (const [u, d] of [[-440, 17], [-88, 16], [140, 15.4]]) p.at(u + 20, d, 0, (v) => door(v, 0, 0, 0, 15, 14, 8, G((g) => u === -88 && i % 2 ? g.shield(0, 0, 0, 5.4) : g.guard(0, 0, 0, 4.4, { wait: 1 })), { from: .1, deep: 3 })); })); k.at(-330, 16, 0, (p) => p.dock(0, 0, 0, 6), 0, 0, U / 4);
    // heat and power stay at the low end, as far as possible from the mirror and from the enemy. The radiators stand edge-on to him
    k.box(-548, 0, 0, 46, 54, 54, 'hull', S0, { bevel: 2 }); k.mod('cold', 'Cold store', -548, 0, 0, 30); k.radial(4, (q) => cool(q, -642, -578, 14, 62)); black([[-668, 40, 40], [-660, 40, 40], [-648, 17, 17]]); k.cyl(-700, -664, 9, 9, 0, 0, 'hull2', B, 'oct'); black([[-744, 14, 14], [-734, 25, 25], [-694, 25, 25], [-686, 14, 14]]); k.mod('reactor', 'Reactor', -714, 0, 0, 24); k.marks.reactor = [0, -714, 0];
  })],
};
gunFits('jsn', { Y: yards, D: defences });
