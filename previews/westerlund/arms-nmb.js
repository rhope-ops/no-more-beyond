// NMB Corp weapons: sold as products. Each gun is one closed white case with a black glass strip, and its roof is the cover that lies flush with the hull.
// Same jobs and signatures as in arms.js. All point along +x and stand on +y. Height with roof: rail 1 s, laser 1.3 s, guard .8 s (fleet-nmb.js sinks them by that).
import { lid } from './draft-uic.js';
import { M } from './kit.js';
import { ARMS, spare, turned } from './arms.js';
const NEV = [.7, 0, .55, 0]; // the light of Xenoform matter: only in the long guns, behind thin slots
const Q = Math.PI / 2, CER = [.3, .08, 0, 0], RR = [[1, .5], [.88, .88], [.5, 1], [-.5, 1], [-.88, .88], [-1, .5], [-1, -.5], [-.88, -.88], [-.5, -1], [.5, -1], [.88, -.88], [1, -.5]], SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const up = (k, x, y, z, fn) => k.at(x, y, z, fn, 0, 0, Q), bar = (k, x, y, z, l, h, w, col, mat = M.plain) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);
const along = (l, step, fn) => { const n = Math.max(2, Math.round(l / step)); for (let i = 0; i < n; i++) fn(l * (i + .5) / n, l / n, i); };
const foot = (k, s, r, h) => up(k, 0, 0, 0, (q) => { q.cyl(0, s * h, s * r, s * r * .92, 0, 0, 'dark', M.dark, 'oct'); q.cyl(s * h * .3, s * h * .45, s * r * 1.12, s * r * 1.12, 0, 0, 'hull2', M.bare, 'oct'); });
const roof = (k, s, x, y, l, w) => { k.box(x, y - s * .04, 0, l, s * .08, w, 'hull', CER, { bevel: s * .02 }); bar(k, x, y - s * .09, 0, l * .96, s * .05, w * .9, 'dark', M.dark); };

ARMS.nmb = spare({
  spine(k, l, r, beam) {
    if (beam) { // beam: a white tube in exact lengths, black glass between them. At the front a deep bore with a thick wall, and six rails of bare metal that stand out of it. The rails and the lip are burned
      const D = Math.min(r * 4.4, l * .5), X = (a) => l - r * a, INK = [.5, .8, 0, 0], COLD = [.5, .6, .5, 0], GLASS = [.18, .3, 0, 0], ink = '#17191d', cold = '#5f8fd8', deep = '#24406e', scorch = '#6f665c', burn = '#3a3430';
      k.cyl(0, l - D, r * .62, r * .62, 0, 0, 'glassy', M.glass); k.radial(6, (q) => bar(q, l * .45, r * .63, 0, l * .88, r * .04, r * .09, 'nev', NEV)); along(l * .9, r * 2.6, (x, d) => { k.cyl(x - d * .4, x + d * .4, r * .84, r * .84, 0, 0, 'hull', CER, 'round', { open: true }); for (const e of [-1, 1]) k.ring(x + e * d * .4, r * .72, r * .13, r * .03, 'hull2', M.bare, { n: 28 }); k.radial(3, (q) => bar(q, x, r * .85, 0, d * .5, r * .05, r * .3, 'hull2')); });
      turned(k, [[l - D, r * .62], [X(1.62), r * .62, 'glassy', M.glass], [X(1.62), r * .9, 'hull2', M.bare], [X(1.5), r * 1.0, 'hull', CER], [X(.72), r * 1.14, 'hull', CER], [X(.70), r * 1.09, 'dark', M.dark], [X(.60), r * 1.09, 'dark', M.dark], [X(.58), r * 1.16, 'hull', CER], [X(.2), r * 1.17, 'hull', CER], [X(.05), r * 1.13, scorch, M.bare], [X(0), r * 1.05, burn, M.bare], [X(0), r * .86, burn, M.bare], [X(.12), r * .80, ink, INK],
        ...[.75, 1.7, 2.8].flatMap((a, i) => { const q = r * (.80 - .1 * i), n = q - r * .1; return [[X(a), q, ink, INK], [X(a), n * 1.05, deep, COLD], [X(a + .03), n * 1.01, cold, COLD], [X(a + .07), n, cold, COLD], [X(a + .2), n, deep, INK]]; }), [X(D / r - .1), r * .48, ink, INK], [X(D / r - .1), 0, ink, GLASS]], 36);
      k.radial(6, (q) => { q.box(X(.34), r * .75, 0, r * 1.05, r * .12, r * .13, '#4a4f57', M.bare); q.box(X(-.13), r * .75, 0, r * .2, r * .1, r * .11, burn, M.bare); q.box(X(.3), r * 1.19, 0, r * .42, r * .1, r * .3, 'hull2', M.bare); }); k.mouth('beam', l, 0, 0, r * .6); return; }
    for (const e of [-1, 1]) bar(k, l * .5, e * r * .24, 0, l, r * .22, r * .5, 'dark', M.bare); bar(k, l * .3, 0, 0, l * .6, r * .1, r * .42, 'nev', NEV); // railgun: two black rails inside white half shells, with an open gap on both sides
    along(l * .94, r * 3.4, (x, d, i) => { for (const e of [-1, 1]) k.box(x, e * r * .62, 0, d * .94, r * .6, r * (1.5 - .3 * x / l), 'hull', CER, { bevel: r * .12 }); k.box(x - d * .5, 0, 0, d * .1, r * 1.5, r * .9, 'hull2', M.bare, { bevel: r * .06 }); if (i % 3 === 1) for (const e of [-1, 1]) bar(k, x, e * r * .93, 0, d * .3, r * .03, r * .5, 'hull2'); });
    k.box(-r * .4, 0, 0, r * 1.6, r * 2.1, r * 2, 'hull', CER); k.box(l * .97, 0, 0, l * .02 + r * .3, r * 1.9, r * 1.3, 'hull2', M.bare, { bevel: r * .1 }); k.mouth('spine', Math.max(l, l * .98 + r * .15), 0, 0, r * .13, { bore: l * .98 + r * .15 >= l });
  },
  cut(k, s) { // mining laser: one long case, slots for cooling along the side, a flat lens
    foot(k, s, .7, .34); for (const z of [-.6, .6]) k.box(-s * .1, s * .66, s * z, s * .9, s * .9, s * .16, 'hull2', M.hull, { taper: [.7, 1] }); k.loft([[-s * .9, s * .34, s * .3, s], [-s * .7, s * .48, s * .42, s], [s * 1.4, s * .48, s * .42, s], [s * 2.7, s * .34, s * .32, s]], RR, 'hull', CER, { smooth: false }); for (const e of [-1, 1]) { bar(k, s * .5, s * 1, e * s * .48, s * 1.6, s * .3, s * .03, 'dark', M.dark); k.row(9, -s * .2, s * 1.2, (x) => bar(k, x, s * 1, e * s * .49, s * .05, s * .28, s * .05, 'hull', CER)); }
    k.box(s * 2.76, s, 0, s * .16, s * .72, s * .78, 'hull2', M.bare); k.cyl(s * 2.84, s * 2.88, s * .28, s * .28, s, 0, 'lens', M.glass); k.mouth('cut', s * 2.88, s, 0, s * .28); bar(k, s * 1.9, s * 1.41, 0, s * .9, s * .03, s * .05, 'trim');
  },
  rail(k, s, o) { // the case is as slim as the barrel; two black tips are all that shows of the gun
    foot(k, s, .42, .4); k.loft([[-s * 1.35, s * .24, s * .15, s * .58], [-s * 1.15, s * .36, s * .22, s * .58], [s * .6, s * .36, s * .22, s * .58], [s * 2.9, s * .2, s * .14, s * .64]], RR, 'hull', CER, { smooth: false });
    for (const e of [-1, 1]) { bar(k, s * 3.3, s * (.64 + e * .08), 0, s * 1.1, s * .07, s * .2, 'dark', M.bare); k.box(-s * .1, s * .58, e * s * .355, s * 1.5, s * .12, s * .03, 'glassy', M.glass, { bevel: .01 }); bar(k, -s * .1, s * .58, e * s * .372, s * 1.3, s * .03, s * .01, 'nev', NEV); } bar(k, s * 3.82, s * .64, 0, s * .1, s * .32, s * .3, 'hull2', M.bare); k.mouth('rail', s * 3.87, s * .64, 0, s * .075, { bore: 1 }); for (const x of [-1, .2, 1.4]) bar(k, s * x, s * .84, 0, s * .16, s * .2, s * .3, 'hull2', M.bare); roof(k, s, s * 1.25, s, s * 5.3, s * .86); if (o?.lid) lid(k, s, s * 1.25, s, s * 5.3, s * .86); bar(k, -s * 1.36, s * .6, 0, s * .03, s * .03, s * .4, 'trim');
  },
  laser(k, s) { // a flat white tablet that stands on edge; its face is black glass with one large and two small windows
    foot(k, s, .5, .3); k.loft([[-s * .55, s * .62, s * .34, s * .72], [-s * .35, s * .78, s * .46, s * .72], [s * .4, s * .78, s * .46, s * .72], [s * .46, s * .74, s * .42, s * .72]], RR, 'hull', CER, { smooth: false }); k.loft([[s * .44, s * .7, s * .39, s * .72], [s * .5, s * .69, s * .38, s * .72]], RR, 'glassy', M.glass, { smooth: false }); for (const [z, r] of [[-.24, .28], [.24, .13], [.5, .1]]) { k.cyl(s * .48, s * .62, s * r, s * r, s * .72, s * z, 'hull2', M.bare, 'round', { open: true }); k.cyl(s * .5, s * .54, s * r * .9, s * r * .9, s * .72, s * z, 'lens', M.glass); }
    k.mouth('laser', s * .62, s * .72, -s * .24, s * .25); for (const z of [-.5, .5]) bar(k, 0, s * 1.2, s * z, s * .3, s * .16, s * .12, 'hull2', M.bare); roof(k, s, 0, s * 1.3, s * 1.5, s * 1.76); k.row(5, -s * .3, s * .2, (x) => { for (const e of [-1, 1]) bar(k, x, s * .72, e * s * .78, s * .04, s * .5, s * .03, 'dark', M.dark); });
  },
  guard(k, s) { // point defence: a short case with a slot; the barrels stay inside
    foot(k, s, .36, .24); k.loft([[-s * .6, s * .26, s * .16, s * .46], [-s * .45, s * .36, s * .22, s * .46], [s * .45, s * .36, s * .22, s * .46], [s * .95, s * .2, s * .15, s * .46]], RR, 'hull', CER, { smooth: false }); bar(k, s * .96, s * .46, 0, s * .04, s * .16, s * .26, 'dark', M.dark); for (const z of [-.06, .06]) { k.cyl(s * .9, s * 1.12, s * .04, s * .04, s * .46, s * z, 'dark', M.bare, 'hex'); k.mouth('guard', s * 1.12, s * .46, s * z, s * .034); } bar(k, 0, s * .7, 0, s * .4, s * .08, s * .3, 'hull2', M.bare); roof(k, s, s * .16, s * .8, s * 1.66, s * .84); k.box(s * .2, s * .46, s * .35, s * .4, s * .1, s * .04, 'glassy', M.glass, { bevel: .01 });
  },
  cells(k, s, nx, nz) { // a flat white deck with exact lids and one line of light where the crew stands
    k.box(0, s * .08, 0, (nx + .5) * s, s * .16, (nz + .5) * s, 'hull', CER, { bevel: s * .05 }); bar(k, 0, s * .17, 0, (nx + .1) * s, s * .03, (nz + .1) * s, 'dark', M.dark); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - (nx - 1) / 2) * s, z = (j - (nz - 1) / 2) * s; up(k, x, s * .17, z, (q) => { q.box(s * .018, 0, 0, s * .006, s * .74, s * .74, 'void', M.void, { bevel: .001 }); const lid = q.lid({ at: [s * .02, s * .43, 0], ang: 1.8 }, () => q.loft([[s * .025, s * .43, s * .43], [s * .07, s * .42, s * .42]], RR, 'hull', CER, { smooth: false })); q.mouth('cell', s * .022, 0, 0, s * .37, { lid, in: s }); }); }
  },
  shield(k, s) { // a black glass disc in a white bezel
    up(k, 0, 0, 0, (q) => { q.cyl(0, s * .16, s * .95, s * .9, 0, 0, 'hull', CER); q.cyl(s * .16, s * .2, s * .74, s * .72, 0, 0, 'glassy', M.glass); q.ring(s * .18, s * .8, s * .02, s * .03, 'fold', M.glow, { n: 32 }); q.radial(4, (p) => bar(p, s * .17, s * .86, 0, s * .04, s * .05, s * .2, 'hull2', M.bare)); });
  },
  sensor(k, s) { // one thin white blade and a small black glass eye beside it; large ships add a second blade
    k.box(0, s * .04, 0, s * .7, s * .08, s * .3, 'hull2', M.bare, { bevel: s * .02 }); for (const [x, h] of s > 7 ? [[-.16, 1.1], [.12, .7]] : [[-.1, 1]]) k.at(s * x, 0, 0, (q) => up(q, 0, 0, 0, (p) => p.loft([[0, s * .03, s * .09], [s * h * .6, s * .022, s * .07], [s * h, s * .012, s * .03]], RR, 'hull', CER, { smooth: false }))); up(k, s * .26, 0, 0, (q) => q.cyl(s * .06, s * .16, s * .09, s * .08, 0, 0, 'glassy', M.glass, 'oct'));
  },
});
