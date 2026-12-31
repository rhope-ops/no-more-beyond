// Golden Federation, stations of set A: one family of spires. Dark blue armour on eight equal sides, gold only on the points and the sharp edges.
// Each size has its own outline: Toll House a sword with its guard low, Old Arsenal a trident with a dock in each fork, Capital Roads one broad disc high on a needle.
// Each spire stands upright. In the frame of up(), +x leads up, -y to the front (where ships berth), +y to the back (freight, stores)
import { M } from './kit.js';
import { vane, hull as armour, sect } from './hull-gfd.js';
const U = Math.PI * 2, LIT = [1, 0, .5, 0], G1 = [.2, 1, 0, 1], G3 = [.5, .92, 0, 1], SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
// hull plate that takes no painted scene (livery.js paints only plate with no light of its own). The disc stays plain blue, as in the approved picture
const CALM = [M.hull[0], M.hull[1], .0005, M.hull[3]];
const ngon = (n) => Array.from({ length: n }, (_, i) => [Math.cos((i + .5) / n * U), Math.sin((i + .5) / n * U)]), OCT = ngon(8), DISC = ngon(12);
const bx = (k, x, y, z, l, h, w, col = 'hull', mat = M.hull) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);
// a window that lies on a plate and looks to +y: two triangles. Some rooms are dark
const pane = (k, x, y, z, l, w) => { const v = (a, b) => new k.V(x + a * l / 2, y, z + b * w / 2), on = k.r(), c = k.c('window').map((q) => q * (on < .16 ? .05 : .45 + on * .6)); k.quad(v(-1, -1), v(-1, 1), v(1, 1), v(1, -1), c, LIT); };
// rows of windows on one face. x0..x1 along the spire, z0..z1 across it
const rooms = (k, x0, x1, y, z0, z1, nx, nz, fill = .62) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) pane(k, x0 + (x1 - x0) * (i + .5) / nx, y, z0 + (z1 - z0) * (j + .5) / nz, (x1 - x0) / nx * fill, (z1 - z0) / nz * fill); };
const flat = Math.cos(U / 16); // from the corner of an octagon to the middle of its side
const up = (k, y, fn) => k.at(0, y, 0, fn, 0, 0, U / 4);
// armour with a gold point. S: [x, radius], n: plates along the length, tip(i): is this length of the hull gold
const spire = (k, S, n, t, tip) => { const R = S.map(([x, r]) => [x, r, r]); armour(k, R, OCT, { n: () => n, t, col: (j, m, i) => (tip(i) ? 'gold' : (j * 5 + m * 3 + i) % 11 === 0 ? 'hull2' : 'hull'), mat: (j, m, i) => (tip(i) ? G1 : M.hull) }); return (x) => sect(R)(x)[0]; };
// thin gold lines on four of the eight edges
const lines = (k, S, r, from, to, t) => { const X = [from, ...S.map((q) => q[0]).filter((x) => x > from && x < to), to]; k.radial(4, (q) => { for (let i = 1; i < X.length; i++) q.strut([X[i - 1], r(X[i - 1]) + t * .7, 0], [X[i], r(X[i]) + t * .7, 0], t, 'gold', G1, 4); }, U / 16); };
// the disc: two fixed covers, and between them a flat ring that turns, with the rooms. x0, x1: the gap, R: corner of the rim, b, c: radius at the foot and at the mast, lo, hi: depth of the covers, s: storeys, N: windows round it
const disc = (k, { x0, x1, R, b, c, lo, hi, g, s, N, t, lamps }) => { const e = (x1 - x0) * .09, rim = lo * .16, in1 = R * .966, cos = Math.cos(U / 24);
  armour(k, [[x0 - rim - lo, b, b], [x0 - rim, R * .975, R * .975], [x0, R, R]], DISC, { n: () => 5, t, col: (j, m, i) => (i ? 'gold' : (j + m) % 5 ? 'hull' : 'hull2'), mat: (j, m, i) => (i ? G1 : CALM) });
  armour(k, [[x1, R, R], [x1 + rim, R * .975, R * .975], [x1 + rim + hi, c, c]], DISC, { n: () => 5, t, col: (j, m, i) => (!i ? 'gold' : (j * 2 + m) % 5 ? 'hull' : 'hull2'), mat: (j, m, i) => (!i ? G1 : CALM) });
  k.radial(12, (q) => { q.strut([x1 + rim, R * .98, 0], [x1 + rim + hi, c * 1.02, 0], t * .75, 'gold', G1, 4); q.strut([x0 - rim, R * .98, 0], [x0 - rim - lo, b * 1.02, 0], t * .75, 'gold', G1, 4); }, U / 24);
  // lamps under the disc light the berths
  const a = Math.atan2(lo, (R * .975 - b) * cos), l = R * .1; k.radial(12, (q) => { for (const f of lamps) q.at(x0 - rim - lo * (1 - f), (b + (R * .975 - b) * f) * cos, 0, (w) => rooms(w, -l * .14, l * .14, t * 1.25, -l / 2, l / 2, 2, 7, .7), 0, 0, a); });
  k.cyl(x0 - t, x1 + t, c * 1.05, c * 1.05, 0, 0, 'dark', M.dark); const r = R * cos * .968, h = x1 - x0 - e * 2;
  k.spin((x0 + x1) / 2, r, g, (q) => { q.cyl(x0 + e, x1 - e, r, r, 0, 0, 'hull2', M.hull); const n = N / 6, w = U * r / N; q.radial(n, (p, i) => { for (let v = 0; v < s; v++) for (let z = 0; z < 5; z++) p.at(0, 0, 0, (o) => pane(o, x0 + e + h * (v + .5) / s, r + t * .2, 0, h / s * .5, w * .7), (z - 2) / N * U); bx(p.at ? p : q, (x0 + x1) / 2, r + t * .1, 0, h, t * .5, 0.01 + w * .3, i % 2 ? 'gold3' : 'hull', i % 2 ? G3 : M.hull); }); for (let v = 1; v < s; v += 2) q.cyl(x0 + e + h * v / s - h * .012, x0 + e + h * v / s + h * .012, r + t * .4, r + t * .4, 0, 0, 'hull3', M.hull, 'round', { open: true }); });
  return in1; };
// a berth on a wedge arm that stands out to the front. x: height, y0: face of the hull, l: how far the port stands out, w0: half width at the root, r: port
const arm = (k, x, y0, l, w0, r) => k.at(x, 0, 0, (q) => { q.loft([[y0 * .8, w0 * .52, w0], [l, r * 1.16, r * 1.16]], OCT, 'hull', M.hull, { smooth: false }); const f = (y) => (y - y0 * .8) / (l - y0 * .8), hi = (y) => w0 + (r * 1.16 - w0) * f(y), wd = (y) => w0 * .52 + (r * 1.16 - w0 * .52) * f(y);
  for (const e of [-1, 1]) for (const z of [-1, 1]) q.strut([y0, e * hi(y0) * .93, z * wd(y0) * .39], [l, e * r * 1.08, z * r * .45], r * .07, 'gold', G1, 4); const m = y0 + (l - y0) * .55; q.mir((p) => p.at(m, 0, wd(m) * flat * 1.0, (o) => rooms(o, -r * .85, r * .85, r * .12, -r * .3, r * .3, 5, 2), U / 4)); q.dock(l, 0, 0, r); }, 0, 0, -U / 4);
// a mount that lies on a cover of the disc
const onDisc = (k, n, a0, x, y, slope, s, fn) => k.radial(n, (q, i) => q.at(x, y, 0, (w) => { bx(w, 0, 0, 0, s * 2.4, s * .5, s * 2.4, 'hull2'); fn(w, s * .25, i); }, 0, 0, slope), a0);

export const spires = ({ array, stow }) => ({
  station1: ['Rhea Customs Post', 'Customs post: a dark needle with its guard low. Friends pay, others do not leave', (k) => {
    up(k, -34, (q) => {
      const A = [[-98, .5], [-80, 4.4], [-58, 9.6], [-30, 12], [-6, 11], [4, 15]], Z = [[17, 15.5], [27, 10.4], [98, 7.2], [136, 3.4], [176, .4]];
      const a = spire(q, A, 9, .45, (i) => i < 1), z = spire(q, Z, 9, .4, (i) => i > 2); lines(q, A, a, -80, -6, .34); lines(q, Z, z, 27, 136, .28);
      disc(q, { x0: 7, x1: 13, R: 50, b: 15, c: 15.4, lo: 6, hi: 5, g: .3, s: 2, N: 120, t: .42, lamps: [.35, .75] });
      // control rooms at the foot of the mast, and cabins up the mast
      q.radial(8, (p, i) => { rooms(p, 28.5, 32.5, 10.4 * flat + .3, -3.2, 3.2, 1, 4, .8); if (i % 2) rooms(p, 40, 74, 9.3, -1.6, 1.6, 12, 2); rooms(p, -28, -12, 12 * flat + .15, -2.6, 2.6, 5, 3); });
      arm(q, 97, 6.6, 34, 14, 9.5); arm(q, -44, 10.4, 57, 15, 9.5);
      q.mod('reactor', 'Reactor', -58, 0, 0, 9); q.mir((p) => { vane(p, -62, 0, 7.6, [-13, 13], [-6, 12], 34, { rx: 0 }); });
      onDisc(q, 4, U / 8, 16.4, 32, -1.36, 3, (w, y) => w.rail(0, y, 0, 3, { amp: 1.2 })); q.radial(2, (p) => p.guard(-16, 11.4, 0, 2.4), U / 4);
      q.at(60, 8.9, 0, (w) => array(w, 3)); q.at(114, 0, 0, (w) => w.shield(0, 5.6, 0, 3.4), U / 2 - .8);
    }); k.marks.reactor = [0, -92, 0]; k.marks.bridge = [0, -3.5, 0]; }],

  station2: ['Iapetus Arsenal', 'Fleet base: a trident of armour, with a dry dock in each fork and gun halls over them', (k) => {
    up(k, -20, (q) => {
      const A = [[-640, 1], [-560, 20], [-430, 44], [-250, 54], [150, 50], [236, 74]], Z = [[306, 76], [346, 48], [500, 29], [596, 13], [716, 1]];
      const a = spire(q, A, 12, 2, (i) => i < 1), z = spire(q, Z, 8, 1.7, (i) => i > 2); lines(q, A, a, -560, 150, 1.5); lines(q, Z, z, 346, 596, 1.2);
      disc(q, { x0: 254, x1: 290, R: 216, b: 72, c: 75, lo: 30, hi: 22, g: .6, s: 6, N: 240, t: 2, lamps: [.3, .55, .8] });
      q.radial(8, (p, i) => { rooms(p, 350, 368, 48 * flat + 1, -15, 15, 2, 7, .7); if (i % 2) rooms(p, 380, 480, 38, -7, 7, 16, 4); if (i !== 2 && i !== 6) rooms(p, 20, 110, 48.4, -12, 12, 12, 5); }, U / 2);
      // the tines: a tall wedge of armour on each side. Its sharp edges look to the front and to the back, so the wall to the dock stays flat
      const T = [[-616, .8, 2], [-450, 15, 44], [-320, 22, 66], [50, 22, 66], [190, 10, 27], [272, .6, 1.6]], W = [[1, 0], [.86, .5], [.34, 1], [-.34, 1], [-1, .62], [-1, -.62], [-.34, -1], [.34, -1], [.86, -.5]];
      q.mir((p, m) => { p.at(0, 0, 336, (o) => { armour(o, T, W, { n: () => 13, t: 1.8, col: (j, n, i) => (i > 3 ? 'gold' : (j * 5 + n * 3) % 9 ? 'hull' : 'hull2'), mat: (j, n, i) => (i > 3 ? G1 : CALM) });
          for (const e of [-1, 1]) for (let i = 0; i < 4; i++) o.strut([T[i][0], e * T[i][2] * 1.012, 0], [T[i + 1][0], e * T[i + 1][2] * 1.012, 0], 2.2, 'gold', G1, 4); for (const x of [-262, -140, -18]) o.at(0, 0, 0, (g) => rooms(g, x - 24, x + 24, 24.6, -19, 19, 7, 6), U / 4); });
        // bridges of armour carry the tines at both ends of the dock
        for (const [x, h, d] of [[-372, 19, 44], [92, 20, 46]]) { p.at(x, 0, 0, (o) => o.loft([[38, h * 1.5, d * .8], [150, h, d * .6], [322, h * 1.3, d]], [[.9, .5], [0, 1], [-.9, .5], [-.9, -.5], [0, -1], [.9, -.5]], 'hull', M.hull, { smooth: false }), 0, -U / 4); }
        // the dock: a cradle of four arms, and a hull that is built in it (one side) or repaired (the other)
        const C = -140, zc = 190; for (const x of [-250, -140, -30]) for (const [z0, z1] of [[44, 156], [316, 224]]) { bx(p, x, 0, (z0 + z1) / 2, 13, 17, Math.abs(z1 - z0), 'hull2'); bx(p, x, 0, z1 + (z1 > zc ? 3 : -3), 26, 46, 7, 'hull3', M.bare); }
        p.at(0, 0, zc, (o) => { const F = m > 0 ? [[-330, 24, 26], [-290, 32, 36], [-60, 32, 34], [14, 18, 24], [44, 2, 5]] : [[-316, 22, 24], [-280, 32, 34], [-70, 32, 33], [-6, 16, 20]], H = [[1, -.3], [.8, .5], [.3, 1], [-.3, 1], [-.8, .5], [-1, -.3], [-.4, -1], [.4, -1]];
          armour(o, F, H, { n: (j) => (m > 0 || j % 3 ? 11 : 0), t: 1.6, core: 'dark', col: (j, n) => ((j * 7 + n * 3) % 8 ? 'hull3' : 'hull2') }); for (let i = 0; i < 9; i++) { const x = -300 + i * 34, [w, h] = sect(F)(x); if (m < 0) bx(o, x, 0, 0, 3, h * 2.02, w * 1.7, 'truss', M.bare); } o.cyl(F[0][0] - 16, F[0][0] + 4, 15, 13, 0, 0, 'gun', M.bare, 'round', { open: true }); });
        for (const x of [-196, -84]) p.at(x, 0, 315, (o) => o.crane(0, 1, 40, 20, { amp: .34 }), -U / 4);
        p.at(0, 0, 336, (o) => arm(o, -120, 54, 124, 38, 24)); });
      arm(q, -120, 44, 124, 42, 24); arm(q, -470, 32, 124, 36, 24);
      q.mod('reactor', 'Reactor', -480, 0, 0, 34); q.mir((p) => vane(p, -482, 0, 30, [-62, 62], [-40, 46], 150, { rx: 0 }));
      onDisc(q, 2, U / 4, 302, 150, -1.45, 17, (w, y) => w.rail(0, y, 0, 17, { amp: 1 })); onDisc(q, 2, 0, 302, 150, -1.45, 8, (w, y) => w.guard(0, y, 0, 8));
      bx(q, -20, 55, 0, 136, 22, 66, 'hull2'); q.cells(-20, 67, 0, 8, 4, 13); q.at(440, 35, 0, (w) => array(w, 13), 0, 0, -.12);
    }); k.marks.reactor = [0, -500, 0]; k.marks.bridge = [0, 338, 0]; }],

  station3: ['Enceladus Anchorage', 'City: one broad disc on a needle 3.4 km high. The fleets of the rings lie in the roads below it', (k) => {
    const f = 5.27; up(k, 33 * f, (q) => {
      const A = [[-352, .8], [-312, 7.1], [-262, 15], [-196, 21], [-34, 17], [14, 30]].map((p) => p.map((v) => v * f)), Z = [[62, 31], [84, 20], [150, 13], [226, 6.1], [286, .7]].map((p) => p.map((v) => v * f));
      const a = spire(q, A, 16, 3.4, (i) => i < 1), z = spire(q, Z, 12, 3, (i) => i > 2); lines(q, A, a, -262 * f, -34 * f, 3); lines(q, Z, z, 84 * f, 226 * f, 2.6);
      disc(q, { x0: 34 * f, x1: 48 * f, R: 121 * f, b: 30 * f, c: 31 * f, lo: 22 * f, hi: 16 * f, g: .9, s: 8, N: 432, t: 4, lamps: [.3, .55, .8] });
      // the state rooms at the foot of the mast, halls up the mast, and a town along the stem
      q.radial(8, (p, i) => { rooms(p, 86 * f, 91 * f, 20 * f * flat + 1, -34, 34, 3, 14, .7); if (i % 2) rooms(p, 100 * f, 142 * f, 88, -26, 26, 26, 8); rooms(p, -32 * f, -26 * f, 17.6 * f * flat + 8, -30, 30, 3, 12, .7); if (i % 2) for (const [x0, x1, n] of [[-96, -40, 34], [-180, -128, 30]]) rooms(p, x0 * f, x1 * f, a(x0 * f) * flat + 3, -30, 30, n, 6, .55); });
      arm(q, -92 * f, 90, 62 * f, 27 * f, 10 * f); arm(q, -188 * f, 100, 62 * f, 27 * f, 10 * f);
      q.mod('reactor', 'Reactor', -215 * f, 0, 0, 90); q.mir((p) => { vane(p, -226 * f, 0, 96, [-30 * f, 26 * f], [-6 * f, 24 * f], 62 * f, { rx: 0 }); vane(p, -150 * f, 0, 92, [-26 * f, 26 * f], [0, 22 * f], 62 * f, { rx: 0, twin: 1 }); });
      onDisc(q, 4, U / 8, 58.6 * f, 74 * f, -1.39, 34, (w, y) => w.rail(0, y, 0, 34, { amp: 1.2 })); onDisc(q, 4, 0, 56.4 * f, 92 * f, -1.39, 20, (w, y) => w.guard(0, y, 0, 20)); q.radial(4, (p) => p.guard(-143 * f, 19.1 * f, 0, 18), U / 8);
      q.radial(4, (p) => p.shield(158 * f, 12.2 * f, 0, 30), U / 8); q.at(112 * f, 16.6 * f, 0, (w) => array(w, 40), 0, 0, -.1);
      // freight lies on the back of the stem, away from the berths of the state
      for (const [name, x] of [['Upper freight quay', -86 * f], ['Lower freight quay', -200 * f]]) q.sec(name, [x, 100, 0], [.1, 1, 0], (p) => { bx(p, x, 168, 0, 560, 26, 230); bx(p, x, 154, 0, 500, 12, 150, 'hull2'); for (const e of [-1, 1]) { p.strut([x - 280, 182, e * 115], [x + 280, 182, e * 115], 4, 'gold', G1, 4); for (const u of [-200, 0, 200]) { p.strut([x + u, 74, e * 40], [x + u, 158, e * 78], 11, 'hull3', M.hull, 5); } } for (const e of [-50, 50]) p.at(0, 0, e, (w) => stow(w, x - 234, 4, 46, 184, 3, 5, .05)); }, { dist: 600 });
    }); k.marks.reactor = [0, -182 * f, 0]; k.marks.bridge = [0, 120 * f, 0]; }],
});
