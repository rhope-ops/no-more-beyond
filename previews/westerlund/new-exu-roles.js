// Extrasolar Union, the roles in the new shape: flat angular hulls, one outline for each job. The same form as new-nmb.js: set P, with the keys of roles-exu.js. pal and look are those of fleet-exu.js.
// The language is that of ship1 to ship4 (hull-exu.js): sloped plate, guns behind plate, drives in one flat row, radiators as slats behind a shoulder.
import { M } from './kit.js';
import { pal, look } from './fleet-exu.js';
import { CH, chisel, prong, cheek, drives, gyro, seat, vane, conn, jets, bar, ports, tripod, hull, lid, louvre, top, low } from './hull-exu.js';
export { pal, look };
const U = Math.PI * 2;
const under = (k, fn) => k.at(0, 0, 0, fn, U / 2);                                  // the same place on the belly. Left and right change sides
const TONE = (j, i, m) => ((i * 5 + j * 3 + (m || 0)) % 7 === 0 ? '#646b6f' : 'hull');
// half of a delta: a sharp outer edge and a flat inner face against the hull. S: [x, z inside, z outside, half height, y]
const FIN = [[1, 0], [-.5, 1], [-1, 1], [-1, -1], [-.5, -1]];
const delta = (k, S, o = {}) => hull(k, S.map(([x, a, b, h, y = 0]) => [x, (b - a) / 2, h, y, (a + b) / 2]), FIN, { n: (j) => [o.n || 5, 3, 0, 3, o.n || 5][j], t: o.t, lean: o.lean, col: (j, i, m) => (o.band && i === (o.at ?? 1) && (j === 0 || j === 4) ? o.band : TONE(j, i, m)) });
// a long gun inside a blade: two half blades, armour over and under the bore, and only the muzzle is open. S: the blade, from the breech to the bow
const sheath = (k, S, gap, r, o = {}) => { k.mir((q) => prong(q, S, gap, { t: o.t, n: o.n || 4 })); lid(k, S, gap, r * .5, o.slots || 6); const x0 = S[0][0] - (o.back || 0), x1 = S.at(-1)[0]; 
  // plate hides the gun, so only its rails, the coils under the slots and the muzzle are drawn. The module is that of Yard.spine
  const l = (x1 - x0) * .98, m = x0 + l; k.mod('gun', o.beam ? 'Spine beam' : 'Spine railgun', x0 + l * .5, 0, 0, Math.min(l * .16, r * 3)); for (const e of [-1, 1]) { bar(k, x0, m, 0, e * r * .5, r, r * .3, 'dark', M.bare); bar(k, m - r * 1.4, m, e * r * .62, 0, r * .3, r * 1.3, 'hull2', M.hull); }
  k.row(6, x0 + l * .1, x0 + l * .9, (x) => bar(k, x - r * .3, x + r * .3, 0, 0, r * 1.5, r * 1.5, 'hull2', M.hull)); bar(k, x0 - r * 1.2, x0 + r, 0, 0, r * 2, r * 2.2); if (o.beam) k.cyl(m - r * .7, m - r * .6, r * .55, r * .55, 0, 0, 'lens', M.glass, 'oct'); };

export const langs = { P: ['Naval Yard, roles', 'Flat hulls of sloped plate. Each job has its own outline, so you know the ship before you see a mark on it.'] };
const role = {
  // two knives and a short hull between them. Each knife is the armour of one long gun, and the guns stand far apart: one hit cannot stop both
  role1: ['Jackal', 'Gunboat: two blades, and a railgun inside each of them', (k) => {
    const F = [[-7, 8, 5], [-1, 10, 6.2], [47, 1.6, 1.1]], A = [[-54, 8.6, 5], [-48, 10, 6], [-24, 10, 6], [-20, 8, 5]];
    k.cyl(-22, -4, 2.6, 2.6, 0, 0, 'dark', M.bare, 'oct'); k.folder(-13.5, 0, 0, 8.4); k.radial(4, (q) => q.capsule(-13, 4.6, 0, 1.8, 8), U / 8);
    chisel(k, F, { t: .34, n: [5, 4, 4] }); conn(k, 5, 5.5, 2.8, -.1); k.rail(18, top(F, 18) - .3, 0, 3.4, { amp: .4 }); under(k, (q) => q.cells(12, low(F, 12) - .3, 0, 4, 3, 2.3));
    chisel(k, A, { t: .34, n: [4, 3, 3] }); k.marks.reactor = [-40, 0, 0]; k.mod('reactor', 'Reactor', -40, 3, 0, 6); drives(k, -55, 8, 4, 1, 7); under(k, (q) => q.guard(-36, 5.8, 0, 1.8));
    k.mir((q, m) => { // the wing roots carry the thrust and the recoil from blade to hull: swept triangles, plate over a frame
      for (const [P, t] of [[[[-50, 7], [-26, 7], [-34, 15], [-52, 15]], 5.4], [[[-4, 7], [16, 6], [2, 15], [-12, 15]], 4.6]]) { q.plate(P, t * .8, 'hull2', M.dark); q.plate(P.map(([x, z], i) => [x + (i === 1 || i === 2 ? -1.2 : 1.2), z]), t, 'hull', M.hull); }
      q.strut([-26, 0, 8], [-12, 0, 14], .6, 'hull2', M.bare); q.strut([-6, 0, 8], [-24, 0, 14], .6, 'hull2', M.bare);
      q.sec(m > 0 ? 'Starboard blade' : 'Port blade', [-20, 0, 15], [0, 0, 1], (p) => p.at(0, 0, 20, (w) => { const D = [[-56, 6, 4.8], [-48, 8, 6.2], [2, 8, 6.2], [34, 6.2, 4.9]], B = [[31, 6.5, 5.1], [88, 2.7, 2.2], [96, 1.8, 1.4]];
        chisel(w, D, { t: .34, n: [4, 3, 3], band: m > 0 ? 'mars' : 'white', at: [1, 0] }); sheath(w, B, 1.5, 1.5, { t: .3, n: 2, back: 8, slots: 3 }); drives(w, -57, 6, 4.4, 1, 7); vane(w, -36, 0, 6.6, [-13, 14], [-11, 5], 11);
        w.laser(-8, 6, 0, 2.4); seat(w, D, CH, 0, 12, .5, (g) => g.guard(0, 0, 0, 1.8)); under(w, (g) => g.guard(-14, 6, 0, 1.8)); jets(w, 78, 2.4, 1.4, .9); }), { weak: 1, dist: 45 }); });
    k.hold(-34, 6.1, 1, 2.8, 0, 1.6); k.sensor(-49, 5.6, 0, 3.2); }],

  // a needle and a delta: the long gun in front, and far behind it a wide tail that carries the guard guns and hides the radiators
  role3: ['Tranquility', 'Frigate: a long needle with a delta tail full of guard guns', (k) => {
    const D = [[-12, 13, 8.6], [-4, 15.4, 10], [46, 8.8, 6.2]], B = [[43, 9.1, 6.4], [90, 3.6, 2.8], [98, 2.4, 1.8]], A = [[-88, 14, 7.6], [-80, 16, 9.6], [-38, 15, 9.6], [-31, 12, 8]];
    k.cyl(-34, -8, 4.4, 4.4, 0, 0, 'dark', M.bare, 'oct'); k.folder(-25, 0, 0, 12.4); k.folder(-19, 0, 0, 12.4); tripod(k, -33, -10, 8, 8, 2, .5, 'hull2', U / 2);
    k.sec('Weapons bow', [-11, 0, 0], [1, .06, .1], (q) => { q.collar(-11, 7); chisel(q, D, { t: .45, n: [5, 4, 4], band: 'luna', at: [1, 0] }); sheath(q, B, 2.4, 2.1, { t: .4, back: 14 }); conn(q, 4, 9.2, 3.4, -.08); q.rail(22, top(D, 22) - .4, 0, 4.2, { amp: .4 }); under(q, (p) => p.cells(14, low(D, 14) - .3, 0, 3, 3, 2.7));
      q.mir((p) => { seat(p, D, CH, 0, 30, .5, (w) => w.laser(0, -.3, 0, 2.6)); seat(p, D, CH, 0, 4, .5, (w) => w.guard(0, 0, 0, 2)); ports(p, D, CH, 0, 0, 12, .24, 6, .7); jets(p, 84, 2.8, 2.6, 1.2, .6); }); }, { weak: 1, dist: 60 });
    k.sec('Drive block', [-34, 0, 0], [-1, 0, -.1], (q) => { q.collar(-33, 7); chisel(q, A, { t: .45, n: [4, 4, 4] }); q.marks.reactor = [-66, 0, 0]; q.mod('reactor', 'Reactor', -66, 6, 0, 8); q.hold(-58, 9.8, 2, 2.8, 0, 1.4); q.sensor(-80, 8.8, 0, 3.4); drives(q, -89, 14, 6.6, 2, 9);
      q.mir((p, m) => { const T = [[-93, 13, 43, 2.4], [-86, 13, 45, 3.2], [-34, 13, 16, 2.4]]; delta(p, T, { t: .4, n: 6, band: m > 0 ? 'luna' : 0, at: 0 }); for (const s of [-1, 1]) p.at(0, 0, 0, (w) => vane(w, -66, 5.6, 11.6, [-14, 16], [-13, 2], 15, { rx: -.34 }), s < 0 ? 0 : 0, 0, 0, [1, s, 1]);
        for (const [x, z] of [[-80, 36], [-62, 25.6]]) p.guard(x, 1.6, z, 2.1); under(p, (w) => w.guard(-78, 1.6, 34, 2.1)); jets(p, -90, 1.4, 38, 1.2); }); }, { weak: 1, dist: 60 }); }],

  // the outline is a saw: every tube has its own step, so each missile leaves straight ahead and passes no other tube
  role4: ['Baikonur', 'Missile ship: twenty-four launch tubes, each pair on its own step', (k) => {
    const H = [[96, 26, 21], [112, 27, 21], [268, 6, 5], [284, 4, 3]], A = [[-276, 44, 21], [-262, 48, 25], [-206, 60, 28], [-196, 54, 25]], N = 6, P = 14, Z0 = 21, R = 6.1, fx = (i) => 104 - i * 27, hy = (i) => 19.5 - i * .9;
    k.cyl(-200, -110, 9, 9, 0, 0, 'dark', M.bare, 'oct'); gyro(k, -158, 44, 25, .35, 1, 'earth'); for (const x of [-124, -188]) k.folder(x, 0, 0, 28); k.mir((q) => cheek(q, [[-202, 54, 1], [-108, 82, 1]], 38, 21, { t: 1.2, n: 4 })); louvre(k, -199, -111, 28, 24, 39, 7, 5);
    k.sec('Magazines', [-10, 0, 0], [.2, 1, 0], (q) => { q.torn(-108, 60, 16); bar(q, -112, 104, 0, 0, 30, 42, 'hull2', M.hull); hull(q, [[-114, 21, 19], [-104, 21, 21], [104, 21, 21]], [[1, 1], [-1, 1], [-1, -1], [1, -1]], { t: 1.2, n: (j) => [6, 0, 6, 0][j], col: TONE });
      q.mir((p) => { for (let i = 0; i < N; i++) { const z = Z0 + P * (i + .5), h = hy(i), x0 = -114 + i * 5, x1 = fx(i), end = i === N - 1;
        hull(p, [[x0, P / 2, h * .9, 0, z], [x0 + 9, P / 2, h, 0, z], [x1 - 3, P / 2, h, 0, z]], end ? [[1.5, .04], [.8, 1], [-1, 1], [-1, -1], [.8, -1], [1.5, -.1]] : [[1, 1], [-1, 1], [-1, -1], [1, -1]], { t: 1, n: (j) => (end ? [5, 5, 0, 5, 5, 0] : [5, 0, 5, 0])[j], col: (j, a) => (i === 3 && a === 4 && j === 0 ? 'mars' : TONE(j, a, i)) });
        for (const s of [-1, 1]) { p.plate([[x1 - 5, z - P / 2 + .3], [x1 + 13, z - P / 2 + .3], [x1 - 1, z + P / 2 - .3], [x1 - 5, z + P / 2 - .3]], 1.6, 'hull', M.hull, s * (h - .6)); const y = s * h * .46, spent = i === 2 && s < 0; // the roof of a step is a triangle: it covers the lids from above
          p.cyl(x1 - 8, x1 + .6, R * 1.16, R * 1.16, y, z, 'hull2', M.bare, 'oct'); p.cyl(x1 + .6, x1 + .8, R, R, y, z, 'void', M.void, 'oct'); if (!spent) p.loft([[x1 + .7, R * .9, R * .9, y, z], [x1 + 1.8, R * .9, R * .9, y, z], [x1 + 2.8, R * .6, R * .6, y, z]], 'oct', 'white', M.hull); } } });
      q.mod('missiles', 'Launch tubes', 20, 0, 60, 40); q.mods.at(-1).n = 12; q.mod('missiles', 'Launch tubes', 20, 0, -60, 40); q.mods.at(-1).n = 12; q.mir((p) => { for (const x of [-70, -20]) p.guard(x, hy(3), Z0 + P * 3.5, 3.8); p.at(0, 0, 0, (w) => w.guard(-46, hy(3), Z0 + P * 3.5, 3.8), 0, 0, 0, [1, -1, 1]); p.laser(20, hy(1) + .4, Z0 + P * 1.5, 5.6); }); }, { dist: 60 });
    k.sec('Command wedge', [100, 0, 0], [1, .05, .1], (q) => { q.torn(102, 20, 16, -1); chisel(q, H, { t: 1.1, n: [6, 5, 5], band: 'mars', at: [0, 1] }); conn(q, 190, top(H, 190) - .8, 6.4, -.1); q.hold(140, top(H, 140) - .4, 2, 5.6, 0, 6); q.at(172, 0, -top(H, 172) - 3, (p) => p.dock(0, 0, 0, 4), 0, U / 4); q.sensor(112, 20.6, 0, 8);
      q.mir((p) => { ports(p, H, CH, 0, 124, 160, .3, 12); seat(p, H, CH, 0, 226, .5, (w) => w.guard(0, 0, 0, 3.6)); jets(p, 256, 5, 5, 2.6, .6); }); under(q, (p) => p.shield(160, low(H, 160) - .6, 0, 7)); }, { dist: 60 });
    k.sec('Drive block', [-200, 0, 0], [-1, 0, -.1], (q) => { q.torn(-200, 44, 18); chisel(q, A, { t: 1.2, n: [4, 4, 4] }); q.marks.reactor = [-240, 0, 0]; q.mod('reactor', 'Reactor', -240, 16, 0, 20); q.cells(-232, 26, 0, 9, 4, 5.6); under(q, (p) => p.cells(-232, 26, 0, 9, 4, 5.6)); drives(q, -278, 44, 17, 4, 22);
      q.mir((p, s) => { p.sec(s > 0 ? 'Starboard radiator' : 'Port radiator', [-236, 0, 52], [-.2, 0, 1], (w) => vane(w, -236, 0, 46, [-34, 34], [-26, 16], 52), { tear: 1, dist: 90, ang: 1.6 }); seat(p, A, CH, 0, -256, .5, (w) => w.guard(0, 0, 0, 3.8)); jets(p, -268, 15, 30, 3, .7); }); }, { dist: 60 }); }],

  // a trident: the long lance in the middle, and a gun hull on each side of it. The three points stand free of each other, so every gun has a clear line ahead
  role5: ['Syrtis Major', 'Cruiser: a lance between two gun hulls', (k) => {
    const S = [[-66, 92, 24], [-52, 95, 26], [30, 92, 23], [38, 88, 20]], C = [[24, 34, 23], [150, 25, 17]], B = [[145, 25.6, 17.4], [268, 9, 7.4], [286, 6, 4]], A = [[-262, 62, 21], [-248, 66, 25], [-186, 88, 27], [-172, 86, 25]], G = [[24, 24, 19, 0, 66], [40, 25, 20, 0, 66], [196, 4.6, 4, 0, 57], [204, 3, 2.6, 0, 56.6]];
    k.cyl(-176, -60, 9, 9, 0, 0, 'dark', M.bare, 'oct'); k.mir((q, m) => q.at(0, 0, 31, (p) => { gyro(p, -108, 60, 21.6, .3, m, m > 0 ? 'mars' : 'luna'); p.cyl(-176, -60, 5, 5, 0, 0, 'dark', M.bare, 'oct'); })); for (const x of [-154, -164]) k.folder(x, 0, 0, 24);
    k.mir((q) => cheek(q, [[-176, 87, 1], [-62, 91, 1]], 58, 20, { t: 1.2 })); louvre(k, -172, -64, 25.4, 29, 58, 6, 6);
    k.sec('Prow block', [-62, 0, 0], [1, .05, .1], (q) => { q.torn(-64, 70, 18, -1); chisel(q, S, { t: 1.2, n: [4, 4, 4] }); chisel(q, C, { t: 1.1, n: [5, 4, 4] }); sheath(q, B, 5, 4.4, { t: 1, back: 40, beam: 1 }); conn(q, 2, 24, 8, -.06); q.sensor(-40, 25, 0, 8);
      q.mir((p, m) => { chisel(p, G, { t: 1, n: [6, 5, 5], band: m > 0 ? 'mars' : 'white', at: [1, 0] }); for (const x of [60, 104]) { const u = (x - 40) / 156, z = 66 - u * 9, y = 20 - u * 16; p.rail(x, y - .8, z, 7.6 - u * 1.4, { amp: .4 }); }
        seat(p, G, CH, 0, 150, .5, (w) => w.guard(0, 0, 0, 3.6)); seat(p, S, CH, 0, -30, .5, (w) => w.guard(0, 0, 0, 3.8)); seat(p, C, CH, 0, 100, .5, (w) => w.shield(0, -.6, 0, 6)); seat(p, S, CH, 0, 10, .4, (w) => w.laser(0, -.6, 0, 5.6)); ports(p, S, CH, 0, -44, 0, .4, 16); jets(p, 250, 7, 8, 3, .6); });
      under(q, (p) => { p.cells(-14, 23.6, 0, 9, 8, 5.6); for (const z of [-64, 64]) p.cells(58, 16.8, z, 7, 3, 5.6); }); }, { dist: 60 });
    k.sec('Stern', [-174, 0, 0], [-1, 0, -.1], (q) => { q.torn(-174, 60, 18); chisel(q, A, { t: 1.2, n: [5, 5, 4] }); q.marks.reactor = [-226, 0, 0]; q.mod('reactor', 'Reactor', -226, 12, 0, 20); q.hold(-202, 26.4, 1, 5.6, 0, 2); q.hold(-202, 26.4, 1, 5.6, 14, 2); q.hold(-202, 26.4, 1, 5.6, -14, 2); q.rail(-226, 25.6, 0, 7.6, { ry: Math.PI, amp: .4 }); under(q, (p) => p.cells(-212, 25.4, 0, 6, 6, 5.6)); drives(q, -264, 60, 17, 5, 22);
      q.mir((p, s) => { p.sec(s > 0 ? 'Starboard radiator' : 'Port radiator', [-222, 0, 80], [-.2, .1, 1], (w) => vane(w, -222, 0, 64, [-36, 40], [-26, 20], 54), { tear: 1, dist: 90, ang: 1.6 }); seat(p, A, CH, 0, -240, .5, (w) => w.guard(0, 0, 0, 3.8)); jets(p, -252, 16, 40, 3.2, .7); }); }, { dist: 60 }); }],
};
export const models = { P: role };
