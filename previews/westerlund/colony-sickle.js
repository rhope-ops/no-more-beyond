// No More Beyond, colonies. The form is a curved blade. The outside is closed, dark armour; the inside of the curve is land under glass, and it looks at one long lamp. Gravity plates lie under the land, so nothing turns.
// The capital is two blades that close on each other like an eye. The colony is one sickle with a string of light between its points. The new one is a sickle whose plates are not all on yet. 1 unit = 10 m (colony.js)
import { M, TAU, LIT, bx, beam, boat, lift, land, glass, traffic, sparks } from './colony.js';
import { CER, SM } from './parts-nmb.js';
import { arch, ribAt, place, swell, blade, lamp } from './blade-nmb.js';
import { lean } from './lean.js';
const { sin, cos, PI, max, abs, floor } = Math, CARB = [.5, .35, 0, 1], CW = [.34, .08, 0, 2], SUN = [1, 0, .85, 0];
const GROUND = { tone: '#4c6a48', wood: '#1b3a30', field: '#6d7a52', lamp: '#ffd0a0', air: '#8f86d8' };
// Land on the inner side of a blade o, from t0 to t1, w: half width. The lathe of colony.js turns round x, so its angle is counted from +y to +x here. n: houses
const inside = (k, o, t0, t1, w, q) => k.at(0, 0, 0, (g) => { const { R } = o, at = (t) => PI / 2 - (o.a0 + (o.a1 - o.a0) * t), A = at(t1), arc = at(t0) - A, a0 = A / TAU, sweep = arc / TAU, glassy = [[-w, R - w * .06], [-w * .8, R - w * .34], [-w * .35, R - w * .5], [w * .35, R - w * .5], [w * .8, R - w * .34], [w, R - w * .06]];
  land(g, [[-w, R - w * .05], [-w * .5, R - w * .02], [w * .5, R - w * .02], [w, R - w * .05]], { ...GROUND, n: 180, a0, arc: sweep, tile: q.tile, sea: q.sea, town: q.town, seed: q.seed, haze: .2, ...(q.tones || {}) }); glass(g, [...glassy].reverse(), { n: 180, a0, arc: sweep, a: .07, col: '#a99ae0' });
  for (let i = 0; i <= q.bows; i++) g.at(0, 0, 0, (p) => { for (let j = 0; j < 5; j++) beam(p, [glassy[j][0], glassy[j][1], 0], [glassy[j + 1][0], glassy[j + 1][1], 0], w * (i % 4 ? .008 : .02), 'dark', CARB, i % 4 ? 3 : 4); }, A + arc * i / q.bows);
  // the town: towers point to the lamp. The tallest stand in the middle of the blade, in groups
  for (let i = 0; i < q.n; i++) { const c = (floor(g.r() * q.groups) + .5) / q.groups, a = c + (g.r() - .5) * (.7 / q.groups) * (.3 + g.r()), x = (g.r() - .5) * 1.7 * w, near = max(.12, 1 - abs(a - c) * q.groups * 2.4) * (1 - abs(x) / w * .7), h = w * (.03 + .33 * g.r() ** 2 * near), s = w * (.012 + .016 * g.r()); if (a < .01 || a > .99) continue; g.at(0, 0, 0, (p) => bx(p, x, R - w * .02 - h / 2, 0, s * 2, h, s * 2, i % 4 ? 'hull' : 'c5', CW), A + arc * a); } }, 0, PI / 2);
// rows of small lights on the side faces: streets, halls and yards behind the armour. e: face, f: place on it (0 at the inner side), s: length of a light
const row = (k, o, e, f, t0, t1, n, s, lit = .7) => { const c = k.c('window'); for (let i = 0; i < n; i++) { if (k.r() > lit) continue; const t = t0 + (t1 - t0) * (i + .5) / n, P = (u, v, z) => { const q = ribAt(o, u, 1), a = q[e], b = q[e + 1]; return place(k, o, u, a[0] + (b[0] - a[0]) * v, (a[1] + (b[1] - a[1]) * v) + z); }, d = s / (o.R * abs(o.a1 - o.a0)), z = (e < 2 ? 1 : -1) * s * .12, h = s * .22 / o.H(t); k.quad(P(t - d, f - h, z), P(t + d, f - h, z), P(t + d, f + h, z), P(t - d, f + h, z), c, LIT); k.quad(P(t - d, f + h, z), P(t + d, f + h, z), P(t + d, f - h, z), P(t - d, f - h, z), c, LIT); } };
// one violet line along the inner rim, on both sides
const rim = (k, o, t0, t1, r, n = 28) => { for (const s of [1, -1]) { let l = null; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, p = place(k, o, t, 0, s * o.W(t) * 1.0).toArray(); if (l) lamp(k, l, p, r); l = p; } } };
// the edge of the blade, in saffron
const edge = (k, o, t0, t1, r, n = 28) => { let l = null; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, p = place(k, o, t, o.H(t) * (1 + (o.step ?? .05)), 0).toArray(); if (l) beam(k, l, p, r, 'trim', M.plain, 4); l = p; } };
// docks for ships: slim blades that stand out from a side face, each with a lamp line
const quays = (k, o, list, l, w) => { for (const [t, s] of list) { const p = place(k, o, t, o.H(t) * .35, s * o.W(t) * .98), a = o.a0 + (o.a1 - o.a0) * t; k.at(p.x, p.y, p.z, (q) => q.at(0, 0, 0, (g) => { blade(g, [[-l * .12, w * .5, -w * 2, w * 2], [l * .55, w * .4, -w * 1.5, w * 1.2], [l, w * .06, -w * .2, w * .1]], [l * .4], { mat: SM }); for (const e of [-1, 1]) lamp(g, [0, w * .3, e * w * .56], [l * .8, w * .1, e * w * .3], w * .05); for (let i = 0; i < 4; i++) boat(g, l * (.25 + i * .18), (i % 2 ? 1 : -1) * w * 2.6, 0, w * (2 + g.r() * 3)); }, 0, s > 0 ? -PI / 2 : PI / 2), 0, 0, a); } };

const eye = (k) => { const C = 1150, o = { R: 1500, a0: PI / 2 - .92, a1: PI / 2 + .92, ...swell(470, 290), n: 7, step: .045 };
  for (const s of [0, 1]) k.at(0, 0, 0, (q) => q.at(0, -C, 0, (p) => p.sec(s ? 'Lower blade' : 'Upper blade', [0, o.R, 0], [0, 1, 0], (g) => {
    arch(g, o); inside(g, o, .16, .84, 205, { tile: 900, sea: s ? .5 : .4, town: .75, seed: 3 + s * 4, n: 520, groups: 9, bows: 36 }); rim(g, o, .1, .9, 5); edge(g, o, .04, .96, 6);
    for (const e of [0, 4]) for (const [f, n] of [[.3, 90], [.52, 110], [.7, 70]]) row(g, o, e, f, .1, .9, n, 7); for (const e of [1, 3]) for (const [f, n] of [[.16, 100], [.34, 80], [.62, 40]]) row(g, o, e, f, .14, .86, n, 8, .5);
    quays(g, o, [[.3, 1], [.42, -1], [.58, 1], [.7, -1]], 330, 22); }, { dist: 900 })), 0, 0, s * PI);
  // the corners of the eye: two straight blades that hold both curved ones
  for (const s of [0, 1]) k.at(0, 0, 0, (q) => { blade(q, [[-1720, 3, -8, 8], [-1330, 70, -90, 90], [-1060, 96, -150, 150], [-900, 30, -60, 60]], [-1330, -1060]); for (const e of [-1, 1]) { lamp(q, [-1600, 0, e * 40], [-1060, 0, e * 100], 4); for (let i = 0; i < 40; i++) if (q.r() < .7) bx(q, -1300 + i * 7, -34 + (i % 3) * 12, e * (76 + i * .5), 4, 3, 12, 'window', LIT); } }, 0, s * PI, 0);
  // the pupil: a needle of light, 18 km long. It is the sun of both lands
  k.mod('reactor', 'Reactor', 0, 0, 0, 60); k.mod('crew', 'Crew quarters', 0, 380, 0, 120); k.loft([[-880, 2, 2], [-320, 17, 24], [320, 17, 24], [880, 2, 2]], 'dia', 'nev', SUN, { smooth: false }); for (const x of [-560, -190, 190, 560]) { k.ring(x, 34 - abs(x) * .02, 4, 12, 'dark', CARB, { n: 6 }); for (const s of [-1, 1]) for (const e of [-1, 1]) beam(k, [x, s * 26, 0], [x * .96, s * (Math.sqrt(1500 ** 2 - (x * .96) ** 2) - C), e * 214], 4, 'dark', CARB, 4); }
  k.marks.anchor = [0, -40, 700]; traffic(k, [[-1500, 0, 300], [1500, 0, 300], [300, 300, 300]], 80); traffic(k, [[0, 0, 900], [0, 0, 260], [900, 200, 200]], 60, { time: 200 }); };

const S = { R: 460, a0: PI / 2 - 1.75, a1: PI / 2 + 1.35, ...swell(172, 94), step: .05 }, ends = [S.a0 + .1, S.a1 - .1].map((a) => [cos(a) * S.R, sin(a) * S.R, 0]);
// the string: light between the two points of the sickle
const string = (k) => { k.mod('reactor', 'Reactor', ...ends[0], 24); k.strut(ends[0], ends[1], 3.6, 'nev', SUN, 6); for (const e of [-1, 1]) k.strut([ends[0][0], ends[0][1], e * 9], [ends[1][0], ends[1][1], e * 9], .8, 'dark', CARB, 4); for (let i = 1; i < 12; i++) k.at(...ends[0].map((v, j) => v + (ends[1][j] - v) * i / 12), (q) => q.box(0, 0, 0, 5, 9, 21, 'dark', CARB, { bevel: .5 }), 0, 0, Math.atan2(ends[1][1] - ends[0][1], ends[1][0] - ends[0][0])); };
const sickle = (k) => k.at(0, -110, 0, (g) => { g.mod('crew', 'Crew quarters', 0, S.R + 40, 0, 40); const o = { ...S, n: 7 }; arch(g, o); inside(g, o, .13, .87, 62, { tile: 330, sea: .42, town: .55, seed: 5, n: 420, groups: 7, bows: 32 }); rim(g, o, .06, .94, 1.5); edge(g, o, .03, .97, 1.9);
  for (const e of [0, 4]) for (const [f, n] of [[.34, 90], [.66, 80]]) row(g, o, e, f, .1, .9, n, 2.6); for (const e of [1, 3]) for (const [f, n] of [[.14, 90], [.3, 70], [.55, 40]]) row(g, o, e, f, .14, .86, n, 2.8, .5); quays(g, o, [[.3, 1], [.5, -1], [.7, 1]], 120, 7); string(g);
  g.marks.anchor = [0, 200, 180]; traffic(g, [[0, 480, 200], [700, 500, 700], [120, 120, 120]], 40, { s: 2.4 }); });

const half = (k) => k.at(0, -110, 0, (g) => { g.mod('crew', 'Crew quarters', S.R + 20, 90, 0, 40); const N = 20, DONE = 9, o = { ...S, n: N }, all = { ...S, n: N }; let s = 71; const r = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647, on = Array.from({ length: N * 6 }, () => r()), keep = (i, e) => i < DONE || (i < DONE + 5 && e < 5 && on[i * 6 + e] > (i - DONE + 1) / 6); // plates stand in full up to DONE, and then one by one
  arch(g, { ...o, keep }); inside(g, o, .1, .42, 62, { tile: 330, sea: .35, town: .4, seed: 9, n: 130, groups: 3, bows: 14, tones: { tone: '#6a6550', field: '#7d7660' } }); rim(g, o, .06, .44, 1.5, 14); edge(g, o, .03, .44, 1.9, 14); for (const e of [0, 4, 1, 3]) row(g, o, e, .3, .08, .42, 44, 2.7, .5);
  // the ribs of the part that is still open, and the five long beams that carry them
  const P = (t, [h, z]) => place(g, all, t, h * .96, z * .96).toArray(); for (let i = 26; i <= 60; i++) { const t = i / 60, L = ribAt(all, t); for (let j = 0; j < 6; j++) beam(g, P(t, L[j]), P(t, L[(j + 1) % 6]), i % 5 ? 1.5 : 3, 'hull2', CARB, 4); } for (const j of [0, 1, 2, 4, 5]) { let l = null; for (let i = 26; i <= 60; i++) { const p = P(i / 60, ribAt(all, i / 60)[j]); if (l) beam(g, l, p, 2.6, 'dark', CARB, 4); l = p; } }
  // plates on their way, each one on the arm of a crane that stands on the ribs, and a stack of them beside the work
  const Z = []; for (let i = 0; i < 9; i++) { const t = .47 + i * .055, e = i % 2 ? 1 : -1, a = o.a0 + (o.a1 - o.a0) * t, p = place(g, all, t, o.H(t) * .35, e * o.W(t) * .96); Z.push(p.toArray()); g.at(p.x, p.y, p.z, (q) => q.at(0, 0, 0, (w) => { lift(w, 0, 0, 0, 58, r() * 6, { col: 'hull' }); w.at(26, 52, 0, (v) => v.box(0, 0, 0, 40, 2.4, 26, 'hull', CER, { bevel: .4 }), .2, r() * 3); }, e > 0 ? PI / 2 : -PI / 2), 0, 0, a); }
  g.at(-330, 120, 190, (q) => { q.truss(-90, 90, 9, 0, 0, 'truss', .8, 14); for (let i = 0; i < 9; i++) q.box(-72 + i * 18, 0, 0, 3, 46, 62, i % 3 ? 'hull' : '#4d3c70', CER, { bevel: .5 }); for (const x of [-60, 20]) beam(q, [x, 0, -30], [-67 + x * .3, 113 + x * .2, -160], 2.4, 'dark', CARB, 4); }); g.at(-250, 330, 150, (q) => boat(q, 0, 0, 0, 90)); for (let i = 0; i < 22; i++) boat(g, -120 - r() * 380, 60 + r() * 460, (r() - .5) * 420, 12 + r() * 26, { ry: r() * 6 });
  for (let i = 0; i < 26; i++) { const t = .44 + r() * .28, L = ribAt(all, t, 0), j = floor(r() * 5); Z.push(P(t, L[j])); } sparks(g, Z, 11); g.marks.anchor = [0, 200, 180]; traffic(g, [[-330, 120, 190], [-300, 330, 60], [90, 120, 90]], 50, { s: 2.4, time: 70 }); });

export const colonies = {
  colony1: ['Beneficial Owner', 'Capital: two curved blades, 34 km from corner to corner, closed round a needle of light. Six million people live on the inner sides. From outside you see an eye', eye],
  colony2: ['Fringe Benefit', 'Colony: a sickle of 10 km. The land lies on the inner side of the blade, and the string of light between its points is the sun of 800,000 people', sickle],
  colony3: ['Forward Guidance', 'Less than half of the plates are on. 200,000 people live behind them, and the rest of the blade is ribs, cranes and sparks', half],
};
lean({ K: colonies }, { Kcolony1: 3440, Kcolony2: 1100, Kcolony3: 1100 }); // in units, as the other colonies
