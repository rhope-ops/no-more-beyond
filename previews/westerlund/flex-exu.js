// Extrasolar Union, the flexible cruiser. A sister of Standing Order: the same bow, the same drives, the same two shells of armour. Between them stands a third shell without a slope to spare: wide, flat and cut open, with four wells of one size above and four below
import { M } from './kit.js';
import { bar as rod, citadel, drives, eye, hull, jets, louvre, vane } from './hull-exu.js';
import { shell, scales, armour as slab, post, nest, gear, waist, both, up, high, SH, ROOF, under } from './new-exu-line.js';
import { bay, box, empty, bar } from './flex-kit.js';
export const exuFlex = (k) => {
  const g = 5, F = up([[128, 60, 19], [150, 60, 18], [232, 43, 12.4], [292, 22, 6], [300, 19, 4.6]], g), D = up([[-168, 62, 20], [-160, 65, 22], [108, 65, 22], [118, 62, 20]], g), A = up([[-292, 42, 13], [-272, 54, 18], [-196, 62, 20], [-180, 60, 19]], g), L = 25, W = 27, H = 10.5, X = [82, 16, -50, -116], core = (S) => S.map(([x, w]) => [x, w]);
  k.cyl(-184, -164, 12, 12, 0, 0, 'dark', M.bare, 'oct'); k.cyl(114, 132, 12, 12, 0, 0, 'dark', M.bare, 'oct');
  k.sec('Bow', [130, 0, 0], [1, .05, .1], (q) => { q.torn(129, 42, 15, -1); waist(q, core(F), g, 13, 13, { lit: 4, free: [[250, 310]] });
    both(q, (p, s) => { shell(p, F, { t: 1.2, n: 5, r: 4 }); for (const j of [1, 3]) { scales(p, F, j, 154, 290, 5, .1, .9, 1.6, { skip: [1] }); post(p, F, SH, j, 194, .5, (w) => (s > 0 ? w.laser(0, 1.6, 0, 5.4) : w.guard(0, 1.6, 0, 3.8))); /* a small beam that needs no magazine */ } slab(p, F, ROOF, 206, 290, .06, .94, 1.8); if (s < 0) slab(p, F, ROOF, 140, 200, .1, .9, 1.8); });
    citadel(q, 168, high(F, 168) + .4, 0, 9.6, { band: 'luna' }); eye(q, 196, high(F, 196) + 1, 4.4, -.14); q.mir((p) => jets(p, 284, 9, 16, 2.8, .4)); }, { dist: 60 });
  // the module deck. The frames between two wells reach over the slope to the edge of the shell, so the load goes round the holes
  k.sec('Module deck', [-26, 0, 0], [0, 1, .1], (q) => { waist(q, core(D), g, 15, 16.5, { lit: 5, rib: .5 });
    const gun = (ry = 0) => box(L, W, H, 'hull', (v) => { v.at(0, 0, 0, (p) => p.cyl(0, 2.6, 11, 9.8, 0, 0, 'hull2', M.bare, 'oct'), 0, 0, Math.PI / 2); v.rail(0, 2.6, 0, 9.6, { amp: .4, ry }); for (const e of [-1, 1]) v.box(-19, .9, e * 15, 7, 1.8, 7, 'hull2', M.hull); }),
      cells = box(L, W, H, '#646b6f', (v) => { for (const e of [-1, 1]) v.cells(0, .4, e * 10.6, 6, 3, 6.2); }),
      cover = box(L, W, H, '#596064', (v) => { v.shield(5, .4, 0, 9); for (const e of [-1, 1]) v.guard(-13, .4, e * 14, 4.4); }),
      cool = (v, r) => { box(L, W, H, 'dark', null, { y: -5 })(v, r); for (let i = 0; i < 9; i++) v.at(-20 + i * 5, -1.6, 0, (p) => p.box(0, 0, 0, 1.1, 5.4, 46, i % 3 ? 'hull2' : 'hull', M.bare, { bevel: 0 }), 0, 0, .42); v.mod('radiator', 'Radiator', 0, -2, 0, 22); },
      tanks = (v) => { for (const e of [-1, 1]) v.capsule(0, -4.4, e * 12, 7.6, 29); for (const x of [-13, 13]) v.box(x, -1.2, 0, 2.4, 9, 48, 'hull2', M.bare, { bevel: 0 }); },
      blank = box(L, W, H, 'hull', (v) => { for (const e of [-1, 1]) v.box(0, .3, e * 12, 30, .7, 9, 'hull2', M.hull); }), store = box(L, W, H, '#646b6f', (v) => { v.hold(0, .4, 2, 5.6, 0, 2); });
    const T = [gun(), cells, empty(L, W, H), gun(Math.PI)], B = [cover, tanks, gun(), cool]; // the aft gun looks aft
    both(q, (p, s) => { shell(p, D, { t: 1.4, n: 9, r: 8 }); X.forEach((x, i) => { p.at(x, high(D, x), 0, (v) => bay(v, L, W, H, (s > 0 ? T : B)[i], { t: 2.6, rim: 1.6 }));
        for (const j of [1, 3]) if (s < 0 || i % 3 === 0) slab(p, D, j, x - 24, x + 24, .14, .9, 1.6, (i + j + (s > 0)) % 3 ? 'hull' : '#596064'); });
      if (s > 0) for (const j of [1, 3]) slab(p, D, j, X[2] - 24, X[1] + 24, .14, .9, 1.6, 'hull'); // one whole plate for the name and the number of the ship
      for (const x of [115, 49, -17, -83, -149]) { const y = high(D, x); p.box(x, y + .9, 0, 8, 2.6, 66, 'hull', M.hull, { bevel: .8 }); if (s < 0 || x !== -17) for (const j of [1, 3]) slab(p, D, j, x - 4.6, x + 4.6, .02, .98, 2.8, 'hull2', { cut: 1 }); }
      for (const j of [1, 3]) for (const x of s > 0 ? [49, -83] : [-17]) post(p, D, SH, j, x, .5, (w) => w.guard(0, 2.6, 0, 3.8)); }); }, { dist: 60 });
  k.sec('Stern', [-180, 0, 0], [-1, 0, -.1], (q) => { q.torn(-178, 42, 15); waist(q, core(A), g, 13, 13, { lit: 4, free: [[-270, -196]] }); q.marks.reactor = [-226, 0, 0]; q.mod('reactor', 'Reactor', -226, 0, 0, 18);
    for (const x of [-196]) q.mod('folder', 'Folder engine', x, 0, 0, 18);
    both(q, (p, s) => { shell(p, A, { t: 1.2, n: 4, r: 4 }); for (const j of [1, 3]) { scales(p, A, j, -288, -186, 4, .1, .9, 1.6, { skip: [2] }); post(p, A, SH, j, -224, .5, (w) => w.guard(0, 1.6, 0, 3.8)); } for (const v of [.06, .72]) slab(p, A, ROOF, -284, -190, v, v + .22, 1.6); gear(p, A, ROOF, -280, -190, .34, .66, 12, 1.5); });
    drives(q, -296, 42, 13, 4, 18); q.mir((p, m) => { p.sec(m > 0 ? 'Starboard radiator' : 'Port radiator', [-232, 0, 62], [-.2, 0, 1], (w) => { vane(w, -234, 0, 56, [-34, 34], [-30, 18], 40, { twin: 1 }); }, { tear: 1, dist: 90, ang: 1.6 }); jets(p, -284, 14, 26, 3.2, .4); }); }, { dist: 60 });
};
