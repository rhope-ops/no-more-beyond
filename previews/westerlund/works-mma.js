// Metahuman accelerationists: shipyards and defenses. A steel frame that people built, and living tissue where a machine would need a motor: tendons hold and pull, muscle closes, skin gives heat away.
// The pale shell protects both. Every tendon ends in a steel shoe, and every shoe is bolted to the frame.
import { M } from './kit.js';
import { sinew, duct, film, patch } from './arms-mma.js';
import { slip, row, lamp, light, weld, upright, cool } from './works-exu.js';
const U = Math.PI * 2, BONE = [.55, .05, 0, 4], WET = [.16, .02, 0, 4], HEART = [.3, 0, .55, 0], GON = Array.from({ length: 14 }, (_, i) => [Math.cos(i / 14 * U), Math.sin(i / 14 * U)]);
// a smooth line through points, t from 0 to 1
const along = (P) => (t) => { const n = P.length - 1, i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i, g = (j) => P[Math.max(0, Math.min(n, j))]; return P[0].map((_, a) => { const [p, q, r, s] = [g(i - 1)[a], g(i)[a], g(i + 1)[a], g(i + 2)[a]]; return .5 * (2 * q + (r - p) * u + (2 * p - 5 * q + 4 * r - s) * u * u + (3 * q - p - 3 * r + s) * u ** 3); }); };
// sleeves of shell on a steel core along x: S = [x, radius]. Between two sleeves the tissue shows, dark and wet
const sleeves = (k, S, gap = 3) => { for (let i = 0; i < S.length - 1; i++) { const [a, r] = S[i], [b, q] = S[i + 1]; k.loft([[a + gap * .5, r * .86, r * .86], [a + gap * .5 + r * .16, r, r], [b - gap * .5 - q * .2, q * 1.04, q * 1.04], [b - gap * .5, q * .9, q * .9]], GON, i % 4 === 2 ? 'hull2' : 'hull', i % 4 === 2 ? M.hull : BONE); } };
// a bone: a pale tube with a steel rod on its back that takes the load. P = points, r0 to r1
const bone = (k, P, r0, r1, n = 12) => { const f = along(P); k.tube(Array.from({ length: n + 1 }, (_, i) => f(i / n)), (t) => r0 + (r1 - r0) * t, 'hull', BONE, { n: n * 2, k: 7, flat: 1.35 }); return f; };

export const inSlip = { yard1: { set: 'A', key: 'ship1', done: .68 } };

export const yards = {
  yard1: ['Refectory', 'Small shipyard: a frame with muscles, that closes round the ship and opens again', (k) => {
    // Six pairs of ribs stand on a steel keel. Muscle moves them: they close on the hull to hold it, and lie open when a plate must pass
    slip(k, [10, 0, 0], [1, 0, 0], [0, 1, 0], 188, 40, 80); const F = -62;
    k.radial(1, () => 0); for (const [y, z] of [[F, -16], [F, 16], [F - 22, 0]]) k.strut([-112, y, z], [112, y, z], 3, 'hull2', M.bare, 6); row(11, -108, 108, (x, i) => { const p = [[x, F, -16], [x, F, 16], [x, F - 22, 0]]; for (let j = 0; j < 3; j++) { k.strut(p[j], p[(j + 1) % 3], 1.5, 'truss', M.bare, 4); if (i < 10) k.strut(p[j], [x + 21.6, p[(j + 1) % 3][1], p[(j + 1) % 3][2]], 1.1, 'truss', M.bare, 4); } });
    patch(k, (u, v) => { const a = (v - .5) * 2.3; return [-104 + 208 * u, F - 4 - Math.cos(a) * 24 * Math.sin(Math.PI * (.12 + .76 * u)) ** .4, Math.sin(a) * 24]; }, 10, 8, 1.6, 'hull', BONE, [0, -1, 0]);
    const X = [-84, -48, -12, 24, 60, 94], open = [0, 0, 0, .62, .72, 0], rib = (e, o) => { const h = [F + 2, 20], P = [[F + 2, 20], [-50, 48], [-22, 66], [12, 68], [40, 55], [52, 38]], c = Math.cos(o), s = Math.sin(o); return P.map(([y, z]) => { const a = y - h[0], b = z - h[1]; return [h[0] + a * c - b * s, (h[1] + b * c + a * s) * e]; }); };
    const all = []; X.forEach((x, i) => { for (const e of [-1, 1]) { const o = e > 0 ? open[i] : 0, P = rib(e, o).map((q) => [x, ...q]), f = bone(k, P, 4.2, 2, 12); all.push([i, e, f]); k.strut([x - 5, F, 18 * e], [x + 5, F, 18 * e], 4.6, 'hull2', M.bare, 8);
      // the muscle that moves the rib: from an outrigger on the keel to the back of the rib
      const g = [x, F - 14, 46 * e]; k.strut([x, F - 20, 4 * e], g, 1.8, 'hull2', M.bare, 5); k.strut([x, F, 16 * e], g, 1.5, 'hull2', M.bare, 5); const q = f(.36), out = o ? 0 : 3; sinew(k, g, [q[0], q[1], q[2] + e * out], 3.4, 2);
      // the end of a rib: a steel head with a tool. Closed ribs hold the hull with one thin tendon
      const t = f(1), l = f(.95); k.strut(l, t, 2.8, 'hull2', M.bare, 6); if (!o) { const h = [x + 3, 21, 26 * e]; if (i === 1 || i === 2 || i === 5) { k.strut(t, [x + 2, 40, 30 * e], 1, 'hull2', M.bare, 5); k.strut([x + 2, 40, 30 * e], [x + 2, 25, 29 * e], .8, 'hull2', M.bare, 5); k.box(x + 2, 24.6, 29 * e, 2.4, 1.6, 2.4, 'dark', M.bare, { bevel: .3 }); lamp(k, x + 2, 23.6, 29 * e, 1, .6, 1, '#bfe0ff'); weld(k, x + 2, 22.6, 28.4 * e); } } } });
    // skin between the closed ribs at the stern: it keeps the warmth and the dust in, and it feels every leak
    for (const e of [-1, 1]) for (const i of [0, 1]) { const a = all.find((q) => q[0] === i && q[1] === e)[2], b = all.find((q) => q[0] === i + 1 && q[1] === e)[2]; film(k, (u, v) => { const t = .16 + v * .7, p = a(t), q = b(t), s = 1 - .05 * Math.sin(Math.PI * u); return [p[0] + (q[0] - p[0]) * u, (p[1] + (q[1] - p[1]) * u) * s, (p[2] + (q[2] - p[2]) * u) * s]; }, .8, 1); }
    // ducts along the keel feed the muscles
    for (const e of [-1, 1]) duct(k, [[-100, F + 1, 9 * e], [-40, F + 4, 8 * e], [30, F + 4, 8 * e], [90, F + 1, 9 * e]], 2.2, 16); k.mod('crane', 'Gantry', 40, F + 10, 60, 18);
    // the head: shell sleeves over the steel, with the crew, the tanks that feed the tissue, and the power
    k.cyl(-262, -92, 8, 8, F + 6, 0, 'hull2', M.bare, 'oct'); k.at(0, F + 6, 0, (q) => { q.mod('crew', 'Crew quarters', -140, 24, 0, 20); q.loft([[-176, 11, 11], [-166, 22, 22], [-140, 27, 27], [-116, 22, 22], [-106, 12, 12]], GON, 'hull', BONE); q.radial(5, (p, i) => { if (i !== 2) p.at(-140, 26.6, 0, (v) => { v.box(0, 0, 0, 17, 1.6, 4, 'dark', M.bare, { bevel: .4 }); row(4, -6, 6, (x) => { if (v.r() < .7) lamp(v, x, .9, 0, 2.4, .4, 1.6); }); }); }, .5); k.marks.bridge = [-116, F + 28, 0]; q.sensor(-146, 26, 0, 9); q.radial(3, (p) => { p.mod('tank', 'Tank', -198, 15, 0, 9); p.loft([[-214, 3, 3, 15], [-208, 8, 8, 15], [-190, 8, 8, 15], [-184, 3, 3, 15]], GON, 'grey', M.hull); duct(p, [[-184, 15, 0], [-178, 17, 0], [-168, 15, 0]], 1.8, 4); }, U / 6); q.drum(-248, 15, 22);
      // its radiators are skin on two steel spars. They widen away from the reactor, in the shadow of its shield
      q.loft([[-234, 9, 9], [-230, 17, 17], [-226, 9, 9]], GON, 'hull', BONE); q.radial(4, (p) => cool(p, -226, -178, 8, 44), U / 8); q.at(-262, 0, 0, (p) => p.dock(0, 0, 0, 6), 0, U / 2); });
    k.at(0, F - 22, 0, (q) => { q.mod('store', 'Plate store', -44, -8, 0, 12); q.mod('store', 'Parts store', 40, -8, 0, 12); }); for (const x of [-64, 48]) k.at(x, F - 25, 0, (q) => q.guard(0, 0, 0, 4.6), U / 2); k.at(-124, F + 28.6, 0, (q) => q.shield(0, 0, 0, 6));
    row(5, -86.4, 86.4, (x) => lamp(k, x, F + 1.7, 0, 13, 1, 3, 'bay')); light(k, [[40, 50, 66], 1500, '#ffe0bd'], [[-24, 60, 30], 1000, '#ffe0bd'], [[50, -46, 40], 900, '#e8c8b0']);
  }],
};

export const defences = {
  def1: ['Sanctuary Battery', 'Catch pin: tendons 700 m long take hold of a ship and pull it up to the lasers', (k) => upright(k, (k) => {
    // The planet pulls on everything that hangs, so the tendons stay straight and need no power. A shoe that touches a hull holds it. Then the winches pull it up, to where the short lasers cannot miss
    const H = 90, n = 6;
    // the needle: steel, with sleeves of shell. In the gaps the feeding tissue shows
    k.loft([[-760, 3, 3], [-300, 6, 6], [40, 10, 10], [330, 3, 3], [420, .6, .6]], GON, 'hull2', M.bare); sleeves(k, [[-700, 5.4], [-618, 6.2], [-536, 7], [-454, 7.8], [-372, 8.6], [-290, 9.6], [-208, 10.6], [-126, 12], [-44, 13.6], [20, 15]], 7); sleeves(k, [[190, 12], [250, 9], [310, 6], [366, 4]], 5);
    // the head: three plates of shell round the crew, the winches and the magazine
    k.loft([[14, 12, 12], [40, 24, 24], [92, 31, 31], [140, 24, 24], [188, 11, 11]], GON, '#241a1f', [.3, .05, 0, 4]); k.radial(6, (q, i) => patch(q, (u, v) => { const x = 26 + u * 144, a = (v - .5) * U / 6 * .86, r = 3.4 + 31 * Math.sin(Math.PI * (.2 + .6 * (x - 14) / 174)) ** 1.3; return [x, Math.cos(a) * r, Math.sin(a) * r]; }, 8, 4, 2.6, 'hull', BONE, [0, 1, 0]), U / 12); k.mod('crew', 'Crew quarters', 110, 30, 0, 22); k.marks.bridge = [-30, 150, 0];
    k.radial(6, (q, i) => { if (i % 2) q.at(104, 34.4, 0, (p) => { p.box(0, 0, 0, 26, 2, 4, 'dark', M.bare, { bevel: .5 }); row(5, -10, 10, (x) => { if (p.r() < .75) lamp(p, x, 1.1, 0, 2.6, .5, 1.6); }); }); }, U / 12);
    // six booms carry the tendons far out. A muscle under each boom lifts it, a steel tie over it takes the pull
    const B = Array.from({ length: n }, () => along([[H + 10, 29, 0], [H + 56, 84, 0], [H + 66, 146, 0], [H + 44, 204, 0]]));
    k.radial(n, (q, i) => { const f = bone(q, [0, .33, .66, 1].map(B[i]), 7, 3, 14); q.box(H + 10, 30, 0, 16, 10, 12, 'hull2', M.bare, { bevel: 2 }); sinew(q, [H - 46, 30, 0], f(.42), 5.4, 2.2); q.strut([H + 96, 17, 0], f(.62), 1, 'hull2', M.bare, 5); q.strut([H + 96, 17, 0], f(.96), .8, 'hull2', M.bare, 5); q.box(H - 48, 28, 0, 12, 10, 9, 'hull2', M.bare, { bevel: 1.6 });
      // the winch at the tip, the tendon, and the shoe: a flat steel pad with magnets
      const t = f(1), L = [-560, -470, -600, -500, -570, -450][i]; q.cyl(t[0] - 7, t[0] + 5, 6, 5, t[1], 0, 'hull2', M.bare, 'oct'); q.mod('gun', 'Winch', t[0], t[1], 0, 9, 0); q.mouth('tether', L + 19, t[1], 0, 2.6); sinew(q, [t[0] - 5, t[1], 0], [L + 14, t[1], 0], 3, 1); q.loft([[L - 4, 5, 5, t[1]], [L, 9, 9, t[1]], [L + 6, 9, 9, t[1]], [L + 18, 2.6, 2.6, t[1]]], 'hexv', 'hull2', M.bare, { smooth: false }); lamp(q, L + 8, t[1] + 7, 0, 1.4, 1, 1.4, 'beacon'); });
    // the skin between the booms is the radiator: its vessels carry the coolant. It shades the lasers below
    k.radial(n, (q, i) => { const d = U / n; film(q, (u, v) => { const p = B[0](.1 + v * .66), a = (u - .5) * d * .97, s = 1 - .1 * Math.sin(Math.PI * u) * v; return [p[0] - 7 * Math.sin(Math.PI * u) - 1, Math.cos(a) * p[1] * s, Math.sin(a) * p[1] * s]; }, 1, 1.5); q.mod('radiator', 'Radiator', H + 50, 100, 0, 26); }, U / n / 2);
    // under the skin: the short lasers in one ring, and the flak that guards the tendons
    k.radial(3, (q, i) => { q.box(16, 20, 0, 12, 14, 10, 'hull2', M.bare, { bevel: 1.6 }); q.at(14, 26, 0, (p) => p.laser(0, 0, 0, 9, { amp: 1 }), 0, 0, .5); }); k.radial(3, (q) => { q.box(18, 19, 0, 10, 12, 9, 'hull2', M.bare, { bevel: 1.6 }); q.at(16, 24, 0, (p) => p.guard(0, 0, 0, 6), 0, 0, .5); }, U / 6); k.radial(3, (q) => q.shield(176, 17, 0, 7), U / 12); k.at(330, 0, 0, (q) => q.at(0, 4, 0, (p) => p.sensor(0, 0, 0, 9)));
    // the low end: tanks that feed the tissue, then the shield and the reactor
    k.radial(3, (q) => { q.mod('tank', 'Tank', -640, 14, 0, 9); q.loft([[-668, 2, 2, 13], [-660, 7, 7, 13], [-622, 7, 7, 13], [-614, 2, 2, 13]], GON, 'grey', M.hull); duct(q, [[-614, 13, 0], [-600, 14, 0], [-584, 8, 0]], 1.6, 5); }); k.loft([[-746, 5, 5], [-736, 15, 15], [-726, 5, 5]], GON, 'hull', BONE); k.at(-774, 0, 0, (q) => q.drum(0, 13, 26)); k.marks.reactor = [0, -774, 0]; k.at(-330, 0, 0, (q) => { q.cyl(-8, 8, 11, 11, 0, 0, 'hull2', M.bare, 'oct'); q.mir((p) => p.at(0, 0, 10, (v) => v.dock(0, 0, 0, 6), 0, -U / 4)); });
  })],
};
