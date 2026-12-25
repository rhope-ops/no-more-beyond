// Metahuman accelerationists: human guns under grown-looking hoods. The hood is a plate of the ship's own body, so a parked gun looks like one more rib or scale.
// o.stem: length of the lift column below the mount, in units of s. The fleet file uses it to raise a gun out of the body.
import { ARMS, spare, turned } from './arms.js';
import { M } from './kit.js';
const Q = Math.PI / 2, BONE = [.5, .06, 0, 4], WET = [.24, .3, 0, 4], U = Math.PI * 2;
// curved plate: f(u, v) gives a point, u and v go from 0 to 1. th = thickness, out = a direction that the front faces
export const patch = (k, f, nu, nv, th, col, mat, out) => {
  const V = (p) => new k.V(...p), c = k.c(col), h = 1e-3, m = V(f(.5, .5)), t = V(f(.5 + h, .5)).sub(m).cross(V(f(.5, .5 + h)).sub(m)), g = t.dot(out ? V(out) : new k.V(0, m.y, m.z)) < 0 ? (u, v) => f(u, 1 - v) : f;
  const P = [], N = []; for (let i = 0; i <= nu; i++) { P.push([]); for (let j = 0; j <= nv; j++) P[i].push(V(g(i / nu, j / nv))); }
  for (let i = 0; i <= nu; i++) { N.push([]); for (let j = 0; j <= nv; j++) { const a = P[Math.min(nu, i + 1)][j].clone().sub(P[Math.max(0, i - 1)][j]), b = P[i][Math.min(nv, j + 1)].clone().sub(P[i][Math.max(0, j - 1)]); N[i].push(a.cross(b).normalize()); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) k.quad(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], c, mat, [N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1]]);
  const edge = (i, j, a, b) => k.quad(P[i][j], P[i][j].clone().addScaledVector(N[i][j], -th), P[a][b].clone().addScaledVector(N[a][b], -th), P[a][b], c, mat);
  for (let i = 0; i < nu; i++) { edge(i, 0, i + 1, 0); edge(i + 1, nv, i, nv); } for (let j = 0; j < nv; j++) { edge(nu, j, nu, j + 1); edge(0, j + 1, 0, j); } return k;
};
// ---- living tissue: dark and wet beside the pale shell. Each piece does the work of a machine part, and its ends sit in steel
const FLESH = '#3b2028', PALE = '#4d3036', SLICK = [.16, .02, 0, 4];
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// tendon from a to b: it carries a load. Three strands that lie close together, thin at both ends, each end in a steel shoe. belly > 1: a muscle, thick in the middle
export const sinew = (k, a, b, r, belly = 1) => { const d = new k.V(...b).sub(new k.V(...a)).normalize(), u = new k.V(0, 0, 1).cross(d); if (u.length() < .1) u.set(1, 0, 0).cross(d); u.normalize(); const w = d.clone().cross(u); for (let i = 0; i < 3; i++) { const c = (t) => { const g = i / 3 * U + t * 1.6, e = r * (.42 + (belly - 1) * .5 * Math.sin(Math.PI * t)), p = lerp(a, b, t); return [p[0] + (u.x * Math.cos(g) + w.x * Math.sin(g)) * e, p[1] + (u.y * Math.cos(g) + w.y * Math.sin(g)) * e, p[2] + (u.z * Math.cos(g) + w.z * Math.sin(g)) * e]; }; k.tube([0, .25, .5, .75, 1].map(c), (t) => r * .5 * (.75 + (belly - .75) * Math.sin(Math.PI * t) ** 1.5), i ? FLESH : PALE, SLICK, { n: 7, k: 5 }); } for (const t of [.03, .97]) k.strut(lerp(a, b, t - .03), lerp(a, b, t + .03), r * 1.15, 'hull2', M.bare, 6); };
// duct: tissue where a pipe or a bellows would be. It swells at even steps, so that it can bend
export const duct = (k, P, r, n = 9) => { k.tube(P, (t) => r * (.82 + .24 * Math.abs(Math.sin(Math.PI * n * t))), FLESH, SLICK, { n: n * 3, k: 6 }); };
// film: a thin skin between two ribs. Its vessels carry coolant, so it gives heat to space. A faint light comes through it and fades to the free edges. Tendons hold the free edges. f(u, v): a point on it, u from rib to rib
export const film = (k, f, th, r) => { const N = 10, mix = (a, b, e) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - e) + parseInt(b.slice(i, i + 2), 16) * e).toString(16).padStart(2, '0')).join(''); for (let i = 0; i < N; i++) { const e = Math.sin(Math.PI * (i + .5) / N); patch(k, (u, v) => f(u, (i + v) / N), 6, 1, th, mix('#2a161c', '#45272f', e), [.3, .02, .03 + .09 * e, 4]); } for (const v of [0, 1]) k.tube([0, .25, .5, .75, 1].map((u) => f(u, v)), r * .85, FLESH, SLICK, { n: 6, k: 5 }); for (const v of [.24, .5, .76]) k.tube([0, .3, .65, 1].map((u) => f(u, v + .07 * Math.sin(u * 5 + v * 9))), (t) => r * (.75 - .5 * Math.sin(Math.PI * t)), FLESH, SLICK, { n: 6, k: 4 }); };
// hood: half a shell over a gun, open below, with a rounded tail and a cut front. w = half width, h = height over y
const hood = (k, x0, x1, y, w, h, th, col = 'hull', a = 1.75, mat = BONE) => patch(k, (u, v) => { const q = (v * 2 - 1) * a, r = Math.pow(Math.sin(Math.PI * (.12 + .5 * u)), .55), e = (1 - (v * 2 - 1) ** 2) * (x1 - x0) * .16; return [x0 + (x1 - x0) * u - e * (1 - u) + e * u, y + Math.cos(q) * h * r, Math.sin(q) * w * r]; }, 4, 6, th, col, mat, [0, 1, 0]);
const stem = (k, s, o, r = .3) => { k.at(0, 0, 0, (q) => { q.cyl(-s * (o?.stem || 0), s * .2, s * r, s * r, 0, 0, 'hull2', M.bare, 'oct'); q.cyl(s * .08, s * .24, s * .56, s * .5, 0, 0, 'dark', M.bare, 'oct'); }, 0, 0, Q); };
const claw = (k, x, y, r, t, l, n, a0, col = 'hull') => { for (let i = 0; i < n; i++) k.at(0, y, 0, (q) => q.tube([[x, r * .7, 0], [x + l * .4, r * 1.12, 0], [x + l, r * .8, 0]], (u) => t * (1 - u * .6), col, BONE, { n: 5, k: 5, flat: 1.5 }), a0 + i / n * U); };
const hoop = (k, x, r, t, y = 0, col = 'hull') => k.ring(x, r, t, t * 1.3, col, BONE, { y, n: 10 });

// the living mouth of the plasma gun. A sleeve of muscle, a swollen lip, and a gullet that gets narrower in rings which can close. Wet ridges run over the lip into the throat, and teeth of bone stand round it, one large and one small. X: metres behind the lip, in r. D: how deep the throat is
export const gullet = (k, X, r, D) => { const FLESH = '#351a1a', DEEP = '#1c0c0e', RAW = '#57302b', GLOW = [.4, 0, .22, 4], S = [[X(D + .1), r * .7], [X(2.3), r * .78, 'skin', WET], [X(1.3), r * .90, 'skin', WET], [X(.8), r * 1.0, FLESH, WET], [X(.4), r * 1.12, FLESH, WET], [X(.08), r * 1.14, RAW, WET], [X(-.12), r * 1.02, RAW, WET], [X(-.16), r * .88, RAW, WET], [X(-.02), r * .72, RAW, WET], [X(.22), r * .62, FLESH, WET]];
  for (let i = 0, x = .3; x + .42 < D; i++, x += .46) { const q = r * (.62 - .035 * i); S.push([X(x), q * .82, RAW, WET], [X(x + .12), q * .74, i > 1 ? RAW : FLESH, i > 1 ? GLOW : WET], [X(x + .24), q * .84, FLESH, WET], [X(x + .36), q, DEEP, WET]); } S.push([X(D), r * .1, RAW, GLOW]); turned(k, S, 30);
  for (let i = 0; i < 14; i++) k.at(0, 0, 0, (q) => { const t = .8 + .35 * ((i * .618) % 1), y = [[X(2.1), .80], [X(1.1), .98], [X(.35), 1.17], [X(-.17), 1.0], [X(0), .74], [X(.5), .56], [X(1.3), .50]].map(([x, a], j) => [x, r * a, r * .09 * Math.sin(j * 1.9 + i)]); q.tube(y, (u) => r * .075 * t * (1 - .5 * u), i % 3 ? 'skin' : FLESH, WET, { n: 12, k: 5 }); }, i / 14 * U);
  for (let i = 0; i < 12; i++) k.at(0, 0, 0, (q) => { const b = i % 2 ? .62 : 1, x = -.1 - .95 * b; q.tube([[X(.45), r * 1.1, 0], [X(-.1), r * 1.2, 0], [X(x * .7), r * 1.12, 0], [X(x), r * (.98 - .1 * b), 0]], (u) => r * .15 * b * (1 - u) ** .7 + r * .008, 'hull', BONE, { n: 7, k: 6, flat: 1.3 }); }, (i + .5) / 12 * U); };

ARMS.mma = spare({
  spine(k, l, r, beam) { // the ship's breastbone: hoops at one exact step, bolted to the rails that they hide
    const n = Math.max(3, Math.round(l / (r * 2.1))); k.row(n, r * .4, l - r * .5, (x, i) => { const g = 1 - .22 * i / n; k.ring(x, r * g * (beam ? .94 : .76), r * .12, r * (beam ? .3 : i % 5 === 4 ? .8 : .62), i % 5 === 4 ? 'skin' : 'hull', BONE, { n: 24 }); for (const e of [-1, 1]) k.box(x, 0, e * r * .8 * g, r * .5, r * .3, r * .36, 'hull2', M.bare); });
    k.mir((q) => { q.box(l * .49, 0, r * .56, l * .98, r * .2, r * .2, 'hull2', M.bare); q.tube([[0, -r * .6, r * .5], [l * .3, -r * .86, r * .3], [l * .62, -r * .7, r * .4]], r * .09, 'dark', M.dark, { n: 8, k: 5 }); });
    if (beam) { k.cyl(-r * .2, l * .9, r * .16, r * .12, 0, 0, 'heart', [.3, 0, .8, 0], 'oct'); k.row(Math.ceil(n / 2), r * .9, l * .86, (x) => { k.cyl(x - r * .06, x + r * .06, r * .62, r * .62, 0, 0, 'lens', M.glass, 'oct'); k.box(x, 0, 0, r * .16, r * .2, r * 1.3, 'hull2', M.bare); }); k.cyl(l * .9, l * .93, r * .56, r * .56, 0, 0, 'lens', M.glass); k.mouth('beam', l * .93, 0, 0, r * .56); claw(k, l * .9, 0, r * .95, r * .16, r * 1.6, 6, Q); }
    else { for (const e of [-1, 1]) k.box(l * .5, e * r * .27, 0, l, r * .2, r * .56, 'dark', M.bare); k.row(Math.ceil(n * .7), r, l * .94, (x) => k.box(x, 0, 0, r * .36, r * .9, r * 1.1, 'hull2', M.bare)); k.box(l * .985, 0, 0, r * .3, r * 1, r * .9, 'hull2', M.bare); k.box(l * .97, 0, 0, r * .08, r * 1.06, r * .96, 'trim', M.haz); k.mouth('spine', Math.max(l, l * .985 + r * .15), 0, 0, r * .17, { bore: 1 }); }
    k.box(-r * .4, 0, 0, r * 1.2, r * 1.5, r * 1.6, 'hull2', M.hull);
  },
  cut(k, s) { // mining laser: a plain industrial tube, held by four grown fingers at the lens
    stem(k, s, null, .6); for (const z of [-.56, .56]) k.box(0, s * .66, s * z, s * .8, s * 1.1, s * .16, 'hull2', M.hull, { taper: [1, .7] }); k.cyl(-s * .8, s * 1.7, s * .42, s * .42, s * 1, 0, 'hull2', M.hull, 'oct'); k.cyl(s * 1.7, s * 2.5, s * .34, s * .46, s * 1, 0, 'dark', M.bare); k.cyl(s * 2.5, s * 2.54, s * .38, s * .38, s * 1, 0, 'lens', M.glass); k.mouth('cut', s * 2.54, s, 0, s * .36); k.cyl(s * 1.5, s * 1.68, s * .46, s * .46, s * 1, 0, 'trim', M.haz);
    claw(k, s * 1.5, s, s * .62, s * .12, s * 1.5, 4, Q / 2); hood(k, -s * 1.1, s * 1.2, s * .9, s * .72, s * .72, s * .07); for (const z of [-.2, .2]) k.tube([[-s * .7, s * .9, s * z], [-s * 1.25, s * .5, s * z * 1.4], [-s * .6, 0, s * z]], s * .09, 'dark', M.dark, { n: 7, k: 5 });
  },
  rail(k, s, o) { // railgun: two honest rails in bone hoops, breech and crew hatch under a hood
    stem(k, s, o); k.box(-s * .2, s * .5, 0, s * 1.7, s * .5, s * .62, 'hull2', M.hull); for (const y of [-1, 1]) k.box(s * 2, s * (.54 + y * .11), 0, s * 3.4, s * .09, s * .24, 'dark', M.bare); k.box(s * 3.72, s * .54, 0, s * .16, s * .4, s * .36, 'trim', M.haz); k.mouth('rail', s * 3.8, s * .54, 0, s * .08, { bore: 1 });
    for (const x of [1, 1.62, 2.24, 2.86, 3.48]) hoop(k, s * x, s * (.36 - x * .025), s * .05, s * .54); hood(k, -s * 1.25, s * 1.05, s * .42, s * .72, s * .68, s * .06); hood(k, -s * .75, s * 1.3, s * .46, s * .56, s * .76, s * .05, 'skin', 1, WET);
    k.mir((q) => { q.tube([[-s * .9, s * .4, s * .3], [-s * 1.1, s * .2, s * .42], [-s * .2, s * .16, s * .46]], s * .06, 'dark', M.dark, { n: 6, k: 5 }); q.box(-s * .1, s * .3, s * .33, s * .5, s * .18, s * .06, 'trim', M.plain); });
  },
  laser(k, s, o) { // beam director: a square periscope head between two leaves of shell
    stem(k, s, o); k.box(-s * .1, s * .62, 0, s * 1.2, s * .7, s * .6, 'hull2', M.hull); k.box(s * .72, s * .7, 0, s * .5, s * .5, s * .5, 'dark', M.bare); k.box(s * .98, s * .7, 0, s * .04, s * .36, s * .36, 'lens', M.glass, { bevel: s * .06 }); k.mouth('laser', s, s * .7, 0, s * .17);
    k.mir((q) => { patch(q, (u, v) => { const a = -.5 + 2.1 * v, r = Math.pow(Math.sin(Math.PI * (.14 + .62 * u)), .6); return [s * (-1 + 2.5 * u + .3 * Math.sin(v * 3.14)), s * .6 + Math.cos(a) * s * .74 * r, s * .06 + Math.sin(a) * s * .62 * r]; }, 4, 4, s * .06, 'hull', BONE, [0, .4, 1]); q.box(s * .2, s * .24, s * .4, s * .5, s * .16, s * .12, 'trim', M.plain); }); k.tube([[-s * .7, s * .6, 0], [-s * 1.05, s * .3, 0], [-s * .4, s * .1, 0]], s * .08, 'dark', M.dark, { n: 6, k: 5 });
  },
  guard(k, s, o) { // point defence: a rotary cannon with one curved shell on its back, like a wing case
    stem(k, s, o, .26); k.box(-s * .1, s * .46, 0, s * .8, s * .36, s * .4, 'hull2', M.hull); k.cyl(s * .2, s * .5, s * .17, s * .17, s * .48, 0, 'dark', M.bare, 'hex'); k.mouth('guard', s * 1.45, s * .48, 0, s * .12); for (let i = 0; i < 3; i++) k.cyl(s * .5, s * 1.45, s * .05, s * .045, s * (.48 + .08 * Math.cos(i * 2.1)), s * .08 * Math.sin(i * 2.1), 'dark', M.bare, 'hex'); hoop(k, s * 1.2, s * .16, s * .04, s * .48);
    hood(k, -s * .85, s * .75, s * .4, s * .48, s * .46, s * .05); k.mir((q) => q.box(-s * .2, s * .28, s * .27, s * .4, s * .3, s * .18, 'trim', M.plain));
  },
  cells(k, s, nx, nz) { // missile cells: hexagonal tubes in a comb, each under its own lid; the tray below is bolted steel
    k.box(0, s * .12, 0, (nx + .5) * s, s * .24, (nz + .9) * s, 'hull2', M.hull); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - (nx - 1) / 2) * s, z = (j - (nz - 1) / 2 + (i % 2 ? .25 : -.25)) * s; k.at(x, 0, z, (q) => { q.cyl(s * .2, s * .46, s * .54, s * .5, 0, 0, 'dark', M.dark, 'hex'); q.cyl(s * .455, s * .465, s * .43, s * .43, 0, 0, 'void', M.void, 'hex'); const lid = q.lid({ at: [s * .47, s * .42, 0], ang: 1.9 }, () => q.loft([[s * .47, s * .44, s * .44], [s * .58, s * .36, s * .36], [s * .64, s * .12, s * .12]], 'hex', (i * 2 + j) % 5 ? 'hull' : 'skin', BONE)); q.mouth('cell', s * .47, 0, 0, s * .38, { lid, in: s * .45 }); }, 0, 0, Q); }
    for (const e of [-1, 1]) k.row(Math.min(6, nx), -nx * s * .45, nx * s * .45, (x) => k.box(x, s * .26, e * (nz + .7) * s / 2, s * .14, s * .1, s * .14, 'trim', M.bare));
  },
  shield(k, s) { // shield emitter: a row of gill plates over a coil that any yard could sell
    k.box(0, s * .12, 0, s * 1.7, s * .24, s * 1.3, 'hull2', M.hull); k.box(0, s * .3, 0, s * 1.4, s * .14, s * .2, 'heart', [.3, 0, .6, 0]); k.row(6, -s * .66, s * .66, (x, i) => { const h = s * (.5 + .22 * Math.sin((i + .5) / 6 * Math.PI)); patch(k, (u, v) => { const a = (v * 2 - 1) * 1.5; return [x - u * s * .22 + s * .1, s * .2 + Math.cos(a) * h * (.72 + .28 * u), Math.sin(a) * s * .6 * (.8 + .2 * u)]; }, 2, 6, s * .05, i % 5 === 4 ? 'skin' : 'hull', BONE, [-1, 1, 0]); }); for (const x of [-.72, .72]) for (const z of [-.54, .54]) k.box(s * x, s * .28, s * z, s * .14, s * .1, s * .14, 'trim', M.bare);
  },
  sensor(k, s) { // three bristles that bend a little, in a very ordinary bracket
    k.box(0, s * .1, 0, s * .5, s * .2, s * .34, 'hull2', M.hull); for (const [x, z, h] of [[-.14, 0, 1.3], [.06, .1, 1], [.06, -.1, 1]]) k.tube([[s * x, s * .1, s * z], [s * (x - .03), s * h * .5, s * z * 1.6], [s * (x - .24), s * h, s * z * 2.4]], (t) => s * .035 * (1 - t * .7), 'hull', BONE, { n: 5, k: 5 }); k.box(0, s * .22, 0, s * .3, s * .06, s * .4, 'trim', M.bare);
  },
});
