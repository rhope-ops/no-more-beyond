// Extrasolar Union, Monitor 44 as the Administrator chose it (2026-12-28, 7:29 PM Central: "old hull, proper engines, with the new barrel"). A test ship: it stands on the test frame and on the page of Monitor 44 only.
// The hull is the old one (refined.js, monitor): the same lines, plates, red marks and length. The barrel is that of the redrawn ship (turn-gun.js).
// What is new: 1. The side engines turn in bays that are cut into the edge of the hull. Armour lies over and under them and holds the bearings of the trunnion. No part hangs outside any more.
// 2. The prongs end 16 m sooner, with thick ends, so that the split muzzle stands free and the ship stays as long as before.
import { M, U, hull, chisel, prong, seat, bar, drives, citadel, lid, ports, jets, eye, top, low, CH, PRONG, sect } from './hull-exu.js';
import { small } from './small.js';
import { B0, tone, tray, run, mill, BURNT, STEEL, IRON } from './turn-exu.js';
const A = [[-80, 29, 7.6], [-72, 36, 9.6], [-26, 40, 11.4], [4, 38, 11]], at = sect(A), F0 = [[2, 38.4, 11], [40, 30, 8.8], [96, 11, 2.2]], gap = 7.4, f = sect(F0), FRONT = -51, PLAINB = [.8, .2, 0, 0];
const cutA = (a, b) => [[a, ...at(a).slice(0, 2)], ...A.filter(([x]) => x > a && x < b), [b, ...at(b).slice(0, 2)]], cutF = (a, b) => [[a, ...f(a).slice(0, 2)], ...F0.filter(([x]) => x > a && x < b), [b, ...f(b).slice(0, 2)]], half = (S) => S.map(([x, w, h]) => [x, (w - gap) / 2, h, 0, (w + gap) / 2]);
// how high the skin of the old hull is at a part u of its half width: 0 the middle, 1 the edge
const up = (u) => .05 + .95 * Math.min(1, (1 - u) / .66), down = (u) => -.1 - .9 * Math.min(1, (1 - u) / .54), upP = (u) => .05 + .95 * Math.min(1, (1 - u) / 1.32), downP = (u) => -.1 - .9 * Math.min(1, (1 - u) / 1.08);
const red = (j, m, i) => (i === 1 && m === 0 && (j === 0 || j === 2) ? 'mars' : (i * 5 + j * 3 + m) % 7 === 0 ? '#646b6f' : 'hull'), burnt = (j, m) => ((j + m) % 3 ? BURNT : '#37312f');
// a bay in the edge: the shelf of armour over it and the one under it. S: the hull there, u0 to u1: from the wall to the open side, n: tiles
const shelf = (q, S, u0, u1, hi, lo, th, n, col) => { hull(q, S, [[u1, hi(u1)], [u0, hi(u0)], [u0, hi(u0) - th], [u1, hi(u1) - th * .8]], { n: (j) => [n, 0, n, n][j], t: .34, g: .1, lean: .4, col: (j, m, i) => (j === 2 ? burnt(j, m) : col(j, m, i)) }); hull(q, S, [[u1, lo(u1)], [u1, lo(u1) + th * .8], [u0, lo(u0) + th], [u0, lo(u0)]], { n: (j) => [n, n, 0, n][j], t: .34, g: .1, lean: .4, col: (j, m, i) => (j === 1 ? burnt(j, m) : tone(j, m, i)) }); };
// the bearing of the trunnion goes right through the shelf: one sees its cap from above and from below
const bearing = (q, x, y, z, s, e, lean) => q.at(x, y, z, (g) => g.at(0, 0, 0, (w) => { w.cyl(-1.7, .9, 4.2, 3.9, 0, 0, 'hull', M.hull); w.cyl(.9, 1.4, 2.9, 2.9, 0, 0, 'dark', M.bare); w.cyl(1.4, 2, 1.6, 1.6, 0, 0, STEEL, M.bare); small(w, () => w.radial(12, (b) => b.cyl(.7, 1.2, .28, .28, 3.4, 0, 'hull2', M.bare, 'hex'))); }, 0, 0, e * U / 4, s), e * lean);
// the open side of a bay is no square bite: at each end the edge of the hull runs in on a slant. s: the section at the wall [x, half width, height, middle], u: where the shelf ends, l: how long the slant is
const slant = (q, x, l, r, h, c, u, hi, lo) => { const z1 = c + u * r, s = (t) => { const R = r * (1 - t * .86); return [x + l * t, R, h, 0, z1 - u * R]; }, P = [[1, hi(1) + .03], [u, hi(u)], [u, lo(u)], [1, lo(1) - .03]], S = [s(0), s(1)]; hull(q, l < 0 ? S.reverse() : S, P, { n: (j) => [1, 0, 1, 1][j], t: .5, g: .1, lean: .2, col: () => 'hull' }); };
const collar = (k, x, l, r) => { k.loft([[x - l / 2, r * .93, r * .93], [x - l / 2 + .4, r, r], [x + l / 2 - .4, r, r], [x + l / 2, r * .93, r * .93]], 'oct', 'hull2', M.bare, { smooth: false }); small(k, () => k.radial(8, (q) => q.cyl(x - l / 2 - .3, x + l / 2 + .3, .32, .32, r * .84, 0, STEEL, M.bare, 'hex'), .39)); };
// pose 0: at rest. The stern engines look back and help to push, the bow engines are cold. 1: a hard turn. 2: at rest, but the bow engines have their flame ready, for the page that turns them itself
export const monitor44 = (pose = 0) => (k) => {
  const U0 = .55, U1 = .8, REAR = cutA(-80, FRONT), CORE = [[U0, up(U0)], [.34, 1], [-.34, 1], [-U0, up(U0)], [-U0, down(U0)], [-.46, -1], [.46, -1], [U0, down(U0)]], SR = .64, X = -62, Z = 26.4;
  k.sec('Stern', [0, 0, 0], [-1, 0, -.1], (q) => {
    hull(q, REAR, CORE, { n: (j) => [3, 4, 3, 3, 3, 3, 3, 3][j], t: .7, col: red }); chisel(q, cutA(FRONT, 4), { t: .7, n: [4, 3, 3] }); drives(q, -81, 22.4, 6.8, 4, 9); citadel(q, -30, top(A, -30) - .1, 0, 4.6, { band: 'mars' }); q.marks.reactor = [-62, 0, 0]; q.mod('reactor', 'Reactor', -62, 7, 0, 8);
    // the radiators lie in the back over the reactor. On the old ship two of them stood out at the sides, where the engines are now
    small(q, () => { for (let i = 0; i < 11; i++) for (const e of [-1, 1]) q.box(-73 + i * 1.7, top(A, -73 + i * 1.7) + .5, e * 4.7, .4, 1.3, 7.6, 'rad', M.plain, B0); }); for (const e of [-1, 0, 1]) q.loft([[-74.4, .5, .9, top(A, -74) + .3, e * 9], [-55, .5, .9, top(A, -55) + .3, e * 9]], [[1, 1], [-1, 1], [-1, -1], [1, -1]], 'hull', M.hull); for (const e of [-1, 1]) q.mod('radiator', 'Radiator', -65, top(A, -65), e * 4.7, 6);
    q.mir((p, m) => { const w = at(X)[0], h = at(X)[1];
      shelf(p, cutA(-71, FRONT + .3), U0 - .02, U1, up, down, .125, 2, (j, a, i) => (j === 0 && a === 0 ? 'mars' : tone(j, a, i)));
      // the walls of the bay: burnt plate with ribs. The front one is a full bulkhead
      const face = [[.985, .055], [U0, up(U0) - .01], [U0, down(U0) + .01], [.985, -.1]]; p.loft([[FRONT - .5, at(FRONT)[0], at(FRONT)[1]], [FRONT + .1, at(FRONT)[0], at(FRONT)[1]]], face, BURNT, M.bare, { smooth: false }); small(p, () => { for (let i = 0; i < 3; i++) { const u = .6 + i * .07; p.box(FRONT - .8, h * (up(u) + down(u)) / 2, u * at(FRONT)[0], .6, h * (up(u) - down(u)) * .86, .4, 'dark', M.bare, B0); } for (let i = 0; i < 6; i++) p.box(-74 + i * 4, -.4, w * U0 + .7, .5, 8.6, .8, 'dark', M.bare, B0); });
      run(p, [-73, 2.2, w * U0 + 1], [-52, 2.4, w * U0 + 1.4], .4, 7, 'tank'); run(p, [-73, -3.4, w * U0 + 1], [-52, -3.6, w * U0 + 1.4], .3, 8);
      slant(p, FRONT, -5.5, at(FRONT)[0], at(FRONT)[1], 0, U1, up, down);
      const u = Z / w; bearing(p, X, h * up(u) + .1, Z, .66, 1, .42); bearing(p, X, h * down(u) - .1, Z, .66, -1, .5);
      p.at(X, h * (up(u) + down(u)) / 2, Z, (g) => mill(g, 0, 0, pose === 1 && m > 0 ? -U / 4 * .82 : 0, SR), U / 4, 0, 0, SR); p.strut([FRONT - .4, 1.6, Z - 3], [X + 3.4, 1.2, Z - 2], .45, STEEL, M.bare, 8);
      seat(p, A, CH, 0, -14, .5, (g) => g.rail(0, -.4, 0, 3.4, { amp: .4 })); seat(p, A, CH, 0, -44, .5, (g) => g.guard(0, 0, 0, 1.9)); ports(p, A, CH, 0, -46, -20, .8, 12, .7); seat(p, A, CH, 0, -78, .72, (g) => tray(g, 0, .3, 0, .9, 0)); });
    q.at(0, 0, 0, (p) => { p.cells(-24, 11.6, 0, 6, 4, 2.6); eye(p, -46, low(A, -46), 3); }, U / 2); q.folder(-3, 0, 0, 9); }, { weak: 1, dist: 55 });
  k.sec('Prongs', [6, 0, 0], [1, .05, .1], (q) => { const a = 13, b = 34, END = 80, V0 = 0, V1 = .52, SB = .52, XB = 23.5;
    q.mir((p, m) => { const [w, h] = f(XB), c = (w + gap) / 2, r = (w - gap) / 2, ZB = c + r * .29, u = (ZB - c) / r, mid = h * (upP(u) + downP(u)) / 2, yb = [upP, downP];
      hull(p, half(cutF(2, a)), PRONG, { n: (j) => [1, 1, 1, 1, 1, 0][j], t: .7, col: tone }); hull(p, half(cutF(b, END)), PRONG, { n: (j) => [3, 3, 2, 2, 3, 0][j], t: .7, col: tone });
      hull(p, half(cutF(a, b)), [[V0, upP(V0)], [-.32, 1], [-1, 1], [-1, -1], [-.08, -1], [V0, downP(V0)]], { n: (j) => [2, 2, 1, 1, 2, 2][j], t: .7, col: tone });
      shelf(p, half(cutF(a - .2, b + .2)), V0 - .02, V1, upP, downP, .125, 2, tone);
      for (const [x, e] of [[a, -1], [b, 1]]) { const [W, H] = f(x), C = (W + gap) / 2, R = (W - gap) / 2; p.loft([[x - .3, R, H, 0, C], [x + .3, R, H, 0, C]], [[.985, .055], [V0, upP(V0) - .01], [V0, downP(V0) + .01], [.985, -.1]], BURNT, M.bare, { smooth: false }); small(p, () => { for (let i = 0; i < 2; i++) { const v = .14 + i * .18; p.box(x - e * .8, H * (upP(v) + downP(v)) / 2, C + R * v, .5, H * (upP(v) - downP(v)) * .84, .4, 'dark', M.bare, B0); } }); }
      for (const [x, l] of [[a, 5], [b, -5.4]]) { const [W, H] = f(x); slant(p, x, l, (W - gap) / 2, H, (W + gap) / 2, V1, upP, downP); }
      run(p, [a + 1, h * .42, c + .9], [b - 1, h * .4, c + .6], .35, 6, 'tank'); bearing(p, XB, h * upP(u) + .1, ZB, .56, 1, .5); bearing(p, XB, h * downP(u) - .1, ZB, .56, -1, .55);
      p.at(XB, mid, ZB, (g) => mill(g, 0, 0, -U / 4 * (pose === 1 && m < 0 ? 1.14 : 1), pose === 2 || (pose === 1 && m < 0) ? SB : 0, !(pose === 1 && m < 0)), U / 4, 0, 0, SB);
      // the end of a prong: a thick bare plate with bolts
      const [We, He] = f(END); p.loft([[END - .4, (We - gap) / 2 * .97, He * .97, 0, (We + gap) / 2], [END + .9, (We - gap) / 2 * .88, He * .86, 0, (We + gap) / 2]], PRONG, IRON, M.bare, { smooth: false }); small(p, () => { for (const y of [-1.8, 0, 1.6]) for (const z of [-2.4, 0]) p.cyl(END + .8, END + 1.25, .32, .32, y, (We + gap) / 2 + z, STEEL, M.bare, 'hex'); });
      seat(p, F0, CH, 0, 7.5, .5, (g) => g.guard(0, 0, 0, 1.9)); /* the rest of the prong is free for the number of the ship */ jets(p, 70, f(70)[1] * .99, 9.4, 1.2);
      // the runway of the barrel: a rail with rollers on the inner wall of the prong
      p.loft([[41, .35, 1.1, 0, 7.1], [79, .35, .8, 0, 7.1]], [[1, 1], [-1, 1], [-1, -1], [1, -1]], STEEL, M.bare); small(p, () => { for (let i = 0; i < 9; i++) p.box(44 + i * 4, 0, 6.6, 1.1, 3.4 - i * .1, .9, 'hull2', M.bare, B0); }); });
    lid(q, F0.slice(0, 2), gap, 2.4, 4);
    // the seat: a frame between the prongs. The barrel comes out of it, and the two buffers that catch the shot stand on it
    q.loft([[36, 7.2, 7.4], [41.4, 7.2, 7.2], [42.2, 6.4, 6.4]], 'oct', 'hull', M.hull, { smooth: false }); q.cyl(42, 43, 5.2, 4.9, 0, 0, IRON, M.bare); small(q, () => q.radial(12, (g) => g.cyl(42, 42.8, .4, .4, 5.7, 0, STEEL, M.bare, 'hex')));
    q.mir((p) => { p.cyl(42, 50.6, 1.15, 1.15, 0, 5.75, 'hull2', M.bare); p.cyl(50.6, 51.3, 1.35, 1.35, 0, 5.75, IRON, M.bare, 'oct'); p.cyl(51, 58.5, .7, .7, 0, 5.75, STEEL, M.bare); });
    // two saddles tie the prongs together over and under the barrel
    for (const x of [55, 73.5]) for (const e of [-1, 1]) { const H = Math.max(5.1, f(x)[1] * .96); bar(q, x - 1.5, x + 1.5, e * (H + .2), 0, 1.3, 19.6 - (x - 55) * .1, 'hull', M.hull); small(q, () => { for (const z of [-1.9, 1.9]) q.box(x, e * (H - .7), z, 2, .7, 1.4, IRON, M.bare, B0); for (const z of [-7.6, 7.6]) q.cyl(x - .9, x + .9, .3, .3, e * (H + .95), z, STEEL, M.bare, 'hex'); }); } }, { weak: 1, dist: 55 });
  // the barrel: the bare slide, on which it runs back 7 m into the seat, then the jacket, then the thin part
  k.sec('Gun', [60, 0, 0], [1, 0, 0], (q) => { q.cyl(30, 52, 3.7, 3.7, 0, 0, STEEL, M.bare); q.cyl(50.6, 65, 4.4, 4.2, 0, 0, '#3c4144', M.bare, 'oct'); q.cyl(65, 77, 3.9, 3.8, 0, 0, '#3c4144', M.bare, 'oct'); collar(q, 59.4, 2.6, 4.9); q.mir((p) => p.box(59.4, 0, 5.4, 2.2, 2.6, 2.6, IRON, M.bare, { bevel: .15 }));
    // the muzzle: four heavy tines, and the blast leaves between them. The steel is stained by the heat of the shots
    const O = 76.4, TINE = [[1.75, 2.0], [2.35, 3.2], [1.5, 4.2], [-1.5, 4.2], [-2.35, 3.2], [-1.75, 2.0], [-.85, 2.42], [.85, 2.42]], HOT = ['#3c4144', '#3e4040', '#423e3b', '#463d37', '#463c36', '#413b3b', '#393a40', '#313640', '#2a2e36', '#24272d', '#1f2226', '#1a1c1f'];
    q.radial(4, (g, n) => { const x1 = O + [24, 23.4, 24, 23.4][n], z = (t) => 1.02 - .27 * t; for (let i = 0; i < 12; i++) { const a = i / 12, b = (i + 1) / 12; g.loft([[O + (x1 - O) * a, z(a), z(a)], [O + (x1 - O) * b + .02, z(b), z(b)]], TINE, HOT[i], M.bare, { smooth: false }); } g.loft([[x1 - .5, .76, .76], [x1 + .1, .68, .71]], TINE, '#17191c', PLAINB, { smooth: false }); small(g, () => { for (let i = 0; i < 5; i++) g.box(O + 2.5 + i * 3.6, 4.12 - i * .16, 0, .42, .2, .42, '#26292c', M.bare, B0); }); }, U / 8);
    q.cyl(O, O + 12, 1.9, 1.9, 0, 0, '#17191c', PLAINB, 'round'); q.loft([[O + 12, 1.9, 1.9], [O + 12.4, 1.5, 1.5], [O + 5, 1.4, 1.4]], 'round', '#0d0e10', PLAINB, { open: true }); for (const x of [4, 10.6, 17]) q.loft([[O + x - .35, 2.5, 2.5], [O + x + .35, 2.5, 2.5]], 'round', '#26292c', M.bare, { open: true });
    q.loft([[O - 1.4, 4.5, 4.5], [O - .8, 4.8, 4.8], [O + 1.4, 4.7, 4.7], [O + 2, 4.3, 4.3]], 'oct', IRON, M.bare, { smooth: false }); q.mod('gun', 'Spine railgun', 60, 0, 0, 8); q.mouth?.('beam', O + 24, 0, 0, 2.2, { d: [1, 0, 0] }); });
};
