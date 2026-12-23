// Weapon objects that stand in the picture. Each visible part has one job, and a stranger can see it: where the power comes in, where it runs together, where it leaves, and what takes the recoil
//   lens(k, x, s)        gravity weapon for the bow (NMB). Returns { focus, coils }: the hole hangs in the focus
//   field(k, x, R)       gravity shield round a ship (NMB): a thin coil, field poles that look outward, pipes that take the heat away
//   mine.body(k), mine.eyes(k), mine.door(k)     mine of the Navy, 2 m wide. Two doors, x = out. The door turns round its own z axis at mine.hinge; the lower one is the same, half a turn round x
//   nozzles(k, x, r, s, n)         n small thrusters that look to the side: they turn a missile or a mine
// They only build geometry in a Kit: no draw call of their own
import { M } from './kit.js';
const TAU = Math.PI * 2;

// a coil: a thin winding in light clamps. t: thickness of the winding. arc: part of a circle, for a coil that breaks
export function coil(k, R, t, { n = 6, arc = 1, live = 'nev', x = 0 } = {}) {
  const o = { n: Math.round(96 * arc), arc }; k.ring(x, R, t, t * 1.25, 'hull2', M.bare, o); for (const s of [-1, 1]) k.ring(x + s * t * 1.1, R, t * .8, t * .22, 'dark', M.bare, o); k.ring(x, R - t * 1.12, t * .16, t * .5, live, M.glow, o);
  for (let i = 0; i < Math.round(n * arc); i++) k.at(x, 0, 0, (q) => { q.box(0, R, 0, t * 3.4, t * 2.7, t * 2.6, 'hull', M.hull, { bevel: t * .3 }); q.box(0, R + t * 1.45, 0, t * 1.7, t * .3, t * .9, 'trim', M.plain, { bevel: t * .06 }); }, (i + .5) / n * TAU);
}
// one pole of the front coil. x = 0 is the coil
function pole(z) { const R = COILS[2][1], b = [10, R * .5, 0]; z.strut([1, R, 0], b, .62, 'hull', M.hull, 8); z.strut(b, [14, R * .3, 0], .4, 'dark', M.bare, 8); z.ball(14, R * .3, 0, .34, 'nev', M.glow); }
// a sixth of the front coil with its pole, for the shot that breaks it
export function piece(k) { const [, R, t] = COILS[2]; coil(k, R, t, { arc: 1 / 6 }); k.at(0, 0, 0, pole, TAU / 12); }
export function nozzles(k, x, r, s = 1, n = 4, turn = 0) { const dark = k.pal.gun ? 'gun' : 'dark'; k.radial(n, (q) => q.at(x, r, 0, (w) => { w.cyl(-.1 * s, .04 * s, .1 * s, .1 * s, 0, 0, 'dark', M.bare, 'hex'); w.cyl(.04 * s, .2 * s, .05 * s, .11 * s, 0, 0, dark, M.bare, 'hex', { open: true }); }, 0, 0, Math.PI / 2), turn); }
const COILS = [[24, 20, .8], [50, 15.5, .7], [74, 11, .62]], FOCUS = 92;
export const LENS = { coils: COILS, focus: FOCUS };
// three coils, each one smaller than the last, on three thin booms. Six poles at the end look at one point: there the hole hangs. The front coil burns with each shot, so it is a cartridge (front: false leaves it out)
export function lens(k, x, s = 1, { front = true } = {}) { k.at(x, 0, 0, (q) => {
  q.cyl(-20, -14, 11.6, 13, 0, 0, 'hull', M.hull, 'oct'); q.cyl(-14, -12, 13, 13, 0, 0, 'dark', M.bare, 'oct'); q.radial(9, (z) => { z.cyl(-12, 3, 2.7, 2.7, 9.4, 0, 'hull', M.hull); z.cyl(-10.6, -9.6, 2.85, 2.85, 9.4, 0, 'trim', M.plain); z.cyl(3, 4.2, 1.5, .8, 9.4, 0, 'dark', M.bare); z.strut([4, 9.4, 0], [8, 5.2, 0], .3); }, .17);      // the store of energy
  q.cyl(-12, 8, 5, 5, 0, 0, 'hull2', M.bare, 'oct'); q.cyl(8, 26, 3.4, 3, 0, 0, 'dark', M.bare); for (const e of [11, 14, 17, 20]) q.ring(e, 3.6, .3, .5, 'hull2', M.bare); q.cyl(26, 29, 3, .3, 0, 0, 'nev', M.glow);                                         // the feed
  const at = [[4, 11.5], [COILS[0][0], COILS[0][1] + 1.9], [COILS[1][0], COILS[1][1] + 1.8], [COILS[2][0] + 3, COILS[2][1] + 1.6]];
  q.radial(3, (z) => { for (let i = 0; i < 3; i++) { const [a, b] = at[i], [c, d] = at[i + 1]; z.strut([a, b, 0], [c, d, 0], .85, 'hull', M.hull, 8); for (const w of [-1.15, 1.15]) z.strut([a, b - .2, w], [c, d - .2, w], .26, 'dark', M.bare, 6); const n = 4; for (let j = 1; j < n; j++) { const e = j / n; z.box(a + (c - a) * e, b + (d - b) * e, 0, 1.1, 1.1, 3.2, 'hull2', M.bare, { bevel: .15 }); } }
    z.cyl(-6, 4, 1.5, 1.5, 13.4, 0, 'hull2', M.bare); z.cyl(4, 13, .75, .75, 13.4, 0, 'dark', M.bare); z.strut([13, 13.4, 0], [16, 17, 0], .7, 'hull2', M.bare, 6);      // the recoil: the booms run back into these cylinders
    for (const [a, R] of COILS) z.box(a, R + 1.5, 0, 3, 2.4, 2.8, 'hull2', M.bare, { bevel: .2 }); }, .52);
  for (const [a, R, t] of front ? COILS : COILS.slice(0, 2)) coil(q, R, t, { x: a });
  if (front) for (let i = 0; i < 6; i++) q.at(COILS[2][0], 0, 0, pole, (i + .5) / 6 * TAU);                                                                  // the poles
}, 0, 0, 0, s); return { focus: x + FOCUS * s, coils: COILS.map(([a, R, t]) => [x + a * s, R * s, t * s]) }; }

// the hoop stands well away from the hull on pairs of thin rods. Its poles look out and forward, where the shells come from. Two thick pipes carry the heat to the radiators at root
export function field(k, x, R, { root = -42, hub = 12 } = {}) {
  coil(k, R, 1.05, { n: 12, x }); k.ring(x, hub + 1.6, .9, 4, 'hull2', M.bare); for (const e of [-3.4, 3.4]) k.ring(x + e, hub + 1.8, .5, .5, 'trim', M.plain);
  k.radial(6, (z) => { for (const e of [-1, 1]) z.strut([x + e * 3, hub + 2, 0], [x + e * 1.2, R - 1.4, 0], .42, 'hull', M.hull, 6); z.strut([x, hub + 2, .1], [x, R - 1.2, .1], .24, 'dark', M.bare, 6); const m = (hub + R) / 2; z.box(x, m, 0, 4.6, .5, .7, 'hull2', M.bare, { bevel: .1 }); });
  k.radial(12, (z) => { const a = [x + 1.4, R + 1, 0], b = [x + 5.6, R + 6.4, 0], c = [x + 7.6, R + 9, 0]; z.strut(a, b, .5, 'hull', M.hull, 8); z.strut(b, c, .3, 'dark', M.bare, 8); z.ball(...c, .42, 'nev', M.glow); }, Math.PI / 12);
  k.radial(2, (z) => { z.strut([x - 1.6, R - .8, 1.3], [x - 3.6, hub + 3.4, 1.3], .75, 'hull2', M.bare, 8); z.strut([x - 3.6, hub + 3.4, 1.3], [root + 14, hub + 3.4, 1.3], .75, 'hull2', M.bare, 8); for (let i = 0; i < 4; i++) z.box(x - 8 - i * 6, hub + 3.4, 1.3, .9, 2, 2, 'dark', M.bare, { bevel: .1 }); }, .35);
}

// a black square block. Shut: only four slits for the eyes. Open: 36 barrels look at one place, the eyes stand out, the rear plate takes the recoil, and four corners with small nozzles turn it to the target
export const mine = {
  hinge: [.62, .86],
  body(k) {
    const B = { bevel: .035 }, b = { bevel: .012 }; k.box(-.18, 0, 0, 1.36, 1.7, 1.7, 'hull', M.hull, B); k.box(.52, 0, 0, .1, 1.56, 1.56, 'hull2', M.bare, b);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const y = (i - 2.5) * .245, z = (j - 2.5) * .245; k.at(0, y, z, (q) => { q.cyl(.5, .72, .1, .1, 0, 0, 'gun', M.bare, 'oct', { open: true }); q.cyl(.5, .6, .092, .092, 0, 0, 'dark', M.dark, 'hex'); q.cyl(.6, .69, .034, .008, 0, 0, 'truss', M.bare, 'hex'); }); }
    k.box(-.98, 0, 0, .1, 1.34, 1.34, 'hull2', M.bare, b); k.box(-1.12, 0, 0, .14, 1.62, 1.62, 'hull', M.hull, B); for (const y of [-.5, .5]) for (const z of [-.5, .5]) k.cyl(-1.06, -.84, .1, .1, y, z, 'gun', M.bare);       // plate on four springs
    for (const y of [-1, 1]) for (const z of [-1, 1]) k.at(-.62, y * .85, z * .85, (q) => { q.box(0, 0, 0, .3, .2, .2, 'hull2', M.bare, b); q.cyl(-.24, -.15, .07, .035, 0, 0, 'gun', M.bare, 'oct', { open: true }); q.at(0, 0, 0, (w) => w.cyl(.1, .19, .035, .06, 0, 0, 'gun', M.bare, 'oct', { open: true }), 0, 0, y * Math.PI / 2); q.at(0, 0, 0, (w) => w.cyl(.1, .19, .035, .06, 0, 0, 'gun', M.bare, 'oct', { open: true }), 0, -z * Math.PI / 2, 0); });
    for (const y of [-1, 1]) for (const z of [-.5, .5]) { k.box(.44, y * .82, z, .34, .13, .3, 'gun', M.bare, b); for (const e of [-.1, .1]) k.strut([.5, y * .84, z + e], [.64, y * .86, z + e], .045, 'gun', M.bare, 6); }       // the hinges
    k.radial(4, (q) => { q.box(-.1, .853, 0, .05, .012, 1.1, 'window', M.glow, { bevel: .003 }); });
  },
  eyes(k) { for (const z of [-1, 1]) k.at(0, 0, z * .85, (q) => { q.strut([-.1, 0, 0], [.42, 0, z * .5], .028, 'gun', M.bare, 6); q.box(.5, 0, z * .52, .24, .3, .16, 'hull2', M.bare, { bevel: .02 }); q.cyl(.62, .66, .06, .06, .07, z * .52, 'lens', M.bare); q.cyl(.62, .66, .04, .04, -.08, z * .52, 'window', M.glow); }); },
  door(k) { k.box(.05, -.43, 0, .1, .84, 1.7, 'hull', M.hull, { bevel: .02 }); k.box(-.02, -.43, 0, .05, .7, 1.5, 'hull2', M.bare, { bevel: .01 }); for (const z of [-.5, .5]) { k.box(-.05, -.12, z, .08, .24, .12, 'gun', M.bare, { bevel: .01 }); k.at(.01, .01, z, (q) => q.cyl(-.13, .13, .06, .06, 0, 0, 'gun', M.bare), 0, Math.PI / 2); } },
};
