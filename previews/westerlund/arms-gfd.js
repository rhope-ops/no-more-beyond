// Golden Federation: guns from a state arsenal. Long built-up barrels in brass sleeves and recoil cradles, round-fronted gun houses, everything in rows.
import { M } from './kit.js';
import { ARMS, spare } from './arms.js';
const Q = Math.PI / 2, up = (k, x, y, z, fn) => k.at(x, y, z, fn, 0, 0, Q), B = [.52, .8, 0, 1], E = [.42, .1, 0, 1];
// plan of a gun house: round in front, square behind
const PLAN = [[1, .9], [.62, 1], [-.62, 1], [-1, .9], [-1, -.1], [-.82, -.62], [-.45, -.94], [0, -1.04], [.45, -.94], [.82, -.62], [1, -.1]], SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const slat = (k, x0, x1, y, z, h, w, col = 'brass', mat = B) => k.loft([[x0, w / 2, h / 2, y, z], [x1, w / 2, h / 2, y, z]], SQ, col, mat);
const base = (k, s, r) => up(k, 0, 0, 0, (q) => { q.cyl(0, s * .22, s * r, s * r * .96, 0, 0, 'dark', M.dark, 'oct'); q.cyl(s * .08, s * .16, s * r * 1.06, s * r * 1.06, 0, 0, 'brass', B, 'oct'); });
// one barrel: breech, brass sleeve, recoil cradle under it, three steps of steel, a swell at the muzzle
const barrel = (k, x, l, r, y, z) => { slat(k, x - r, x + l * .36, y - r * 1.5, z, r * .9, r * 1.3, 'brass2'); k.loft([[x, r * 1.55, r * 1.55, y, z], [x + l * .2, r * 1.55, r * 1.55, y, z]], 'oct', 'brass', B); k.loft([[x + l * .2, r * 1.15, r * 1.15, y, z], [x + l * .5, r * 1.1, r * 1.1, y, z], [x + l * .5, r * .86, r * .86, y, z], [x + l * .93, r * .72, r * .72, y, z], [x + l * .95, r, r, y, z], [x + l, r, r, y, z]], 'oct', 'gun', M.bare, { smooth: false }); k.cyl(x + l * .47, x + l * .51, r * 1.35, r * 1.35, y, z, 'brass', B, 'oct'); };
const ring = (k, x, r, t, w, col = 'brass', mat = B, n = 20) => k.ring(x, r, t, w, col, mat, { n });

ARMS.gfd = spare({
  spine(k, l, r, beam) {
    const n = Math.max(3, Math.round(l / r / 3.4));
    if (beam) { // the great lamp: four steel rails through brass focus rings, a dark lens in every ring, and a closed lamp house at the back
      k.radial(4, (q) => slat(q, 0, l * .985, r * .74, 0, r * .16, r * .2, 'gun', M.bare), Q / 2); k.cyl(0, l * .93, r * .2, r * .13, 0, 0, 'hot', M.bare, 'oct');
      for (let i = 0; i < n; i++) { const x = l * (i + .5) / n; ring(k, x, r * .88, r * .15, r * (i % 3 ? .12 : .26), i % 3 ? 'brass' : 'brass2', B, 24); k.cyl(x - r * .03, x + r * .03, r * .76, r * .76, 0, 0, 'lens', M.glass, 'oct'); if (i % 3 === 0) k.radial(4, (q) => q.box(x, r * 1.02, 0, r * .5, r * .16, r * .34, 'hull', M.hull)); }
      k.loft([[-r * 1.2, r * .8, r * .8], [-r * .9, r, r], [r * .3, r, r], [r * .5, r * .84, r * .84]], 'oct', 'hull', M.hull); ring(k, l * .985, r * .94, r * .2, r * .22, 'brass', B, 28); k.cyl(l * .97, l * .975, r * .8, r * .8, 0, 0, 'lens', M.glass); k.mouth('beam', l * .985 + r * .22, 0, 0, r * .74); return;
    }
    // the great gun: built up from jackets that step down to the muzzle, a brass hoop on every step, four recoil cylinders along the breech
    k.loft([[0, r * .84, r * .84], [l * .34, r * .82, r * .82], [l * .34, r * .7, r * .7], [l * .68, r * .66, r * .66], [l * .68, r * .56, r * .56], [l * .95, r * .5, r * .5], [l * .96, r * .72, r * .72], [l, r * .72, r * .72]], 'round', 'gun', M.bare, { smooth: false }); k.cyl(l - r * .02, l + r * .02, r * .44, r * .44, 0, 0, 'void', M.void, 'oct');
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, R = t < .34 ? .84 : t < .68 ? .7 : .56; k.cyl(l * t - r * .14, l * t + r * .14, r * R * 1.1, r * R * 1.1, 0, 0, i % 4 === 2 ? 'enamel' : 'brass', i % 4 === 2 ? E : B); } for (const t of [.34, .68]) k.cyl(l * t - r * .3, l * t + r * .1, r * (t < .5 ? .96 : .8), r * (t < .5 ? .96 : .8), 0, 0, 'brass2', B);
    k.radial(4, (q) => { q.cyl(-r * .4, l * .22, r * .17, r * .17, r * .94, 0, 'brass', B, 'oct'); q.cyl(l * .22, l * .33, r * .09, r * .09, r * .94, 0, 'gun', M.bare, 'oct'); q.box(l * .33, r * .9, 0, r * .3, r * .4, r * .4, 'hull', M.hull); }, Q / 2); k.box(-r * .6, 0, 0, r * 1.5, r * 2, r * 2, 'hull', M.hull); k.box(-r * .6, 0, 0, r * .3, r * 2.08, r * 2.08, 'brass', B); k.mouth('spine', l + r * .02, 0, 0, r * .44);
  },
  cut(k, s) { // mining laser: a brass telescope of four drawn tubes, on trunnions between two navy cheeks
    base(k, s, .8); for (const z of [-.62, .62]) { k.box(0, s * .7, s * z, s * 1.1, s * 1.1, s * .18, 'hull', M.hull, { taper: [.6, 1] }); k.at(s * .1, s * 1.02, s * z, (q) => q.cyl(-s * .14, s * .14, s * .24, s * .24, 0, 0, 'brass', B, 'oct'), 0, Q, 0); }
    k.loft([[-s * .95, s * .3, s * .3, s], [-s * .8, s * .5, s * .5, s], [s * .8, s * .5, s * .5, s]], 'round', 'hull', M.hull, { smooth: false }); [[.8, 1.6, .42], [1.6, 2.4, .34], [2.4, 3.1, .26]].forEach(([a, b, r], i) => { k.cyl(s * a, s * b, s * r, s * r, s, 0, i % 2 ? 'brass2' : 'gun', i % 2 ? B : M.bare); k.cyl(s * (b - .1), s * b, s * r * 1.12, s * r * 1.12, s, 0, 'brass', B); }); k.cyl(s * 3.1, s * 3.13, s * .2, s * .2, s, 0, 'lens', M.glass, 'oct');
    for (const z of [-.5, .5]) k.cyl(-s * .5, s * 1.3, s * .09, s * .09, s * .62, s * z * .7, 'brass', B, 'oct'); k.box(-s * .3, s * 1.52, 0, s * .8, s * .1, s * .36, 'enamel', E); k.mouth('cut', s * 3.13, s, 0, s * .2);
  },
  rail(k, s, o = {}) { // main battery: a round-fronted gun house on a brass training ring
    const n = o.n || (s > 16 ? 3 : 2), w = s * (.5 + n * .24); base(k, s, .88); up(k, 0, 0, 0, (q) => { q.loft([[s * .2, w, s * 1.02], [s * .66, w * .97, s], [s * .86, w * .76, s * .8]], PLAN, 'hull', M.hull); q.loft([[s * .3, w * 1.02, s * 1.045], [s * .37, w * 1.02, s * 1.045]], PLAN, 'enamel', E); q.loft([[s * .85, w * .6, s * .55], [s * .92, w * .56, s * .5]], PLAN, 'hull2', M.hull); });
    for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * s * .46; barrel(k, s * .8, s * 3, s * .13, s * .52, z); k.mouth('rail', s * 3.8, s * .52, z, s * .08, { bore: 1 }); } k.box(-s * .98, s * .5, 0, s * .3, s * .34, w * 1.1, 'hull2', M.hull); for (const z of [-1, 1]) k.box(-s * .35, s * .62, z * w * 1.01, s * .22, s * .16, s * .16, 'brass2', B);
  },
  laser(k, s) { // signal lamp grown into a weapon: a wide brass drum with a stepped dark lens and a row of shutter blades, in a fork
    base(k, s, .7); for (const z of [-.72, .72]) k.box(0, s * .66, s * z, s * .5, s * 1.05, s * .14, 'hull', M.hull, { bevel: s * .04 }); k.loft([[-s * .72, s * .28, s * .28, s * .9], [-s * .5, s * .56, s * .56, s * .9], [s * .3, s * .62, s * .62, s * .9], [s * .3, s * .56, s * .56, s * .9], [s * .42, s * .56, s * .56, s * .9]], 'round', 'hull', M.hull, { smooth: false });
    k.at(0, s * .9, 0, (q) => { for (const x of [-.42, .3, .5]) q.cyl(s * x - s * .05, s * x + s * .05, s * .64, s * .64, 0, 0, 'brass', B); [[.56, .43], [.4, .47], [.22, .51]].forEach(([r, x]) => q.cyl(s * x, s * (x + .05), s * r, s * r, 0, 0, 'lens', M.glass, 'oct')); for (let i = -2; i < 3; i++) slat(q, s * .56, s * .62, i * s * .2, 0, s * .03, s * 1.06 * Math.sqrt(1 - i * i * .1), 'brass2'); }); k.box(-s * .1, s * 1.55, 0, s * .5, s * .12, s * .3, 'enamel', E); k.mouth('laser', s * .63, s * .9, 0, s * .5);
  },
  guard(k, s) { // quick-firing battery: eight short barrels in two rows, a curved shield, a brass ammunition drum at each side
    base(k, s, .56); up(k, -s * .1, 0, 0, (q) => q.loft([[s * .2, s * .46, s * .5], [s * .66, s * .42, s * .46]], PLAN, 'hull', M.hull)); k.box(s * .42, s * .5, 0, s * .1, s * .56, s * 1.24, 'hull2', M.hull, { bevel: s * .03 }); for (const y of [.4, .6]) for (let i = 0; i < 4; i++) { const z = (i - 1.5) * s * .24; slat(k, s * .4, s * 1.35, s * y, z, s * .075, s * .075, 'gun', M.bare); k.cyl(s * .45, s * .72, s * .078, s * .078, s * y, z, 'brass', B, 'hex'); k.mouth('guard', s * 1.35, s * y, z, s * .037); }
    for (const z of [-.6, .6]) k.at(-s * .05, s * .46, s * z, (q) => q.cyl(-s * .12, s * .12, s * .28, s * .28, 0, 0, 'brass2', B, 'oct'), 0, Q, 0);
  },
  cells(k, s, nx, nz) { // round hatches in ordered rows, each in its own brass seat
    k.box(0, s * .12, 0, (nx + .5) * s, s * .28, (nz + .5) * s, 'hull', M.hull); for (const z of [-1, 1]) slat(k, -(nx + .5) * s / 2, (nx + .5) * s / 2, s * .3, z * (nz + .3) * s / 2, s * .1, s * .12);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) up(k, (i - (nx - 1) / 2) * s, 0, (j - (nz - 1) / 2) * s, (q) => { q.loft([[s * .24, s * .46, s * .46], [s * .33, s * .42, s * .42], [s * .33, s * .32, s * .32]], 'hex', 'brass', B, { open: true }); const h = [0, 1, 2, 3, 4, 5].map((n) => new q.V(s * .325, -Math.sin(n * Math.PI / 3) * s * .33, Math.cos(n * Math.PI / 3) * s * .33)), c = q.c('void'); q.quad(h[0], h[1], h[2], h[3], c, M.void); q.quad(h[0], h[3], h[4], h[5], c, M.void); const lid = q.lid({ at: [s * .34, s * .33, 0], ang: 1.9 }, () => q.loft([[s * .33, s * .33, s * .33], [s * .39, s * .26, s * .26]], 'hex', j % 4 === 0 ? 'enamel' : 'hull2', j % 4 === 0 ? E : M.hull)); q.mouth('cell', s * .33, 0, 0, s * .29, { lid, in: s * .7 }); });
  },
  shield(k, s) { // three standing half hoops, one inside the other, with a lit seam between them
    k.box(0, s * .1, 0, s * 1.1, s * .2, s * 1.9, 'hull', M.hull); [[.84, .2], [.62, 0], [.4, -.2]].forEach(([r, x], i) => k.ring(s * x, s * r, s * .07, s * .09, i % 2 ? 'brass2' : 'brass', B, { n: 10, a0: -.25, arc: .5, y: s * .18 })); k.ring(s * .1, s * .73, s * .025, s * .03, 'fold', M.glow, { n: 10, a0: -.25, arc: .5, y: s * .18 }); k.box(0, s * .24, 0, s * .7, s * .12, s * .3, 'hull2', M.hull); slat(k, -s * .3, s * .3, s * .92, 0, s * .06, s * .1); slat(k, -s * .02, s * .02, s * .56, 0, s * .8, s * .1);
  },
  sensor(k, s) { // a direction-finding loop that stands still, and one or two whips
    k.box(0, s * .08, 0, s * .4, s * .16, s * .3, 'hull2', M.hull); k.strut([0, s * .1, 0], [0, s * .5, 0], s * .035, 'brass2', B, 5); if (s > 3) k.ring(0, s * .22, s * .02, s * .035, 'brass', B, { n: 14, y: s * .7 }); for (const z of s > 3 ? [-.13, .13] : [.1]) k.strut([-s * .1, s * .1, s * z], [-s * .2, s * (z > 0 ? 1.3 : .95), s * z * 1.6], s * .015, 'dark', M.bare, 4);
  },
});
