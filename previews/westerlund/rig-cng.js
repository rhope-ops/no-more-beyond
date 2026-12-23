// The Congress: one mind in many bodies. Set P waits for a Yes. The form is that of a fleet file.
// Nobody sits in it and it has no air. But the Congress does not call it a robot: it looks down on thinking programs, because they have no soul, and it holds that its own mind has one.
// An upright crystal in two halves on four blades. It is the same from every side and has no front that looks at you. The halves part by a finger, and the beam comes out of the gap. Relay plates send the beam round a corner or pass it to the next body, so ten of them can cut with one line.
import { pal, look as base } from './fleet-cng.js';
import { M } from './kit.js';
import { U, SQ, lerp, link, rod, bar, disc, pin } from './rig-kit.js';
export { pal }; export const look = { ...base, panel: 9 };
export const langs = { P: ['Delegates', 'An upright crystal on four blades, the same for every one of them. They stand in a row, and one line of light passes from body to body.'] };
const SK = [.4, .62, 0, 0], ED = [.26, .75, 0, 0], DK = [.6, .5, 0, 0], MIR = [.06, 1, 0, 0], LIT = [.3, 0, .8, 0];
const up = (k, x, y, z, fn, ry = 0) => k.at(x, y, z, (q) => q.at(0, 0, 0, fn, 0, 0, U / 4), 0, ry); // local x points up
const HALF = [[.02, -.985], [.1, -.95], [1, -.09], [1, .09], [.1, .95], [.02, .985]], RH = [[1, 0], [0, 1], [-1, 0], [0, -1]];
// one half of the crystal, on the starboard side. lo, mid, hi: heights of the points and of the waist
const half = (k, lo, mid, hi, w, d) => up(k, 0, 0, 0, (q) => { const f = (y) => (y < mid ? .05 + .95 * (y - lo) / (mid - lo) : .05 + .95 * (hi - y) / (hi - mid)); q.loft([lo, lo + (mid - lo) * .3, mid - .05, mid + .05, hi].map((y) => { const s = Math.min(1, f(y)); return [y, w * s, d * s]; }), HALF, 'hull', SK, { smooth: false }); });
const leg = (k, a, wide) => k.at(0, 0, 0, (q) => { const H = [.36, 1.78, 0], N = [.98 * wide, 1.62, 0], F = [1.3 * wide, .0, 0]; pin(q, H, .085, .06, 'hull2', 'edge'); link(q, H, N, [[-.06, .03, .05], [.2, .034, .1], [.8, .028, .085], [1.05, .022, .045]], 'hull', SK, RH); pin(q, N, .06, .05, 'hull2', 'edge'); link(q, N, lerp(N, F, .93), [[-.05, .02, .05], [.12, .034, .12], [.5, .028, .1], [1, .018, .045]], 'hull', SK, RH);
  // the tip splits in two blades across the leg and two along it; they close on the stone like fingers on a pen
  const T = lerp(N, F, .9); pin(q, T, .032, .04, 'hull2', 0); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) link(q, [T[0] + x * .01, T[1], z * .02], [F[0] + x * .1, .0, z * .1], [[0, .016, .03], [.35, .016, .038], [1, .003, .004]], 'edge', ED, SQ); rod(q, [H[0] + .1, H[1] - .12, 0], [N[0] - .06, N[1] - .22, 0], .018, 'hull2', DK); bar(q, H[0] + .09, H[1] - .08, 0, .06, .1, .05, 'hull2', DK); bar(q, N[0] - .015, N[1] - .2, 0, .12, .05, .04, 'hull2', DK); }, 0, a);
const core = (k, w, d, lo, mid, hi, gap) => {
  k.mod('reactor', 'Cell', 0, mid + .25, 0, .3); k.marks.reactor = [0, mid + .2, 0]; k.marks.bridge = [0, mid + .7, 0];
  // the spine between the halves: a flat black blade with the beam path in it. Its edge glows, and the light shows only when the halves part
  up(k, 0, 0, 0, (q) => q.loft([[lo + .1, .02, .03], [mid, .02, d * .93], [hi - .12, .02, .03]], SQ, 'dark', DK)); bar(k, 0, mid, 0, .5, .2, w * 1.1, 'hull2', DK);
  { const e = (y) => d * .955 * (y < mid ? .05 + .95 * (y - lo) / (mid - lo) : .05 + .95 * (hi - y) / (hi - mid)); for (const [a, b] of [[lo + (mid - lo) * .68, mid - .06], [mid + .06, hi - .45]]) for (const s of [-1, 1]) link(k, [s * e(a), a, 0], [s * e(b), b, 0], [[0, .006, .02], [1, .006, .02]], 'fold', LIT, SQ); }
  for (const s of [-1, 1]) k.open({ slide: [0, 0, s * gap], from: 0, to: .5 }, (q) => q.at(0, 0, s * .012, (p) => (s > 0 ? half(p, lo, mid, hi, w, d) : p.at(0, 0, 0, (m) => half(m, lo, mid, hi, w, d), 0, U / 2))));
  for (let i = 0; i < 4; i++) leg(k, U / 8 + i * U / 4, w > .5 ? 1 : .9);
  const y = lo + (mid - lo) * .52, x = d * .56; k.mod('gun', 'Beam', x, y, 0, .25); return [x, y];
};
// a relay: a mirror in the form of the body, on a blade with two joints
const relay = (k, a, b, c, n, s = 1) => { pin(k, a, .05, .05, 'hull2', 'edge'); link(k, a, b, [[0, .022, .035], [.3, .024, .06], [1, .018, .03]], 'hull', SK, RH); pin(k, b, .038, .04, 'hull2', 0); link(k, b, c, [[0, .018, .03], [.3, .02, .045], [1, .014, .02]], 'hull', SK, RH); k.at(...c, (q) => { q.loft([[-.022, .13 * s, .25 * s], [.0, .15 * s, .28 * s], [.014, .14 * s, .26 * s]], [[1, 0], [.12, .88], [0, 1], [-.12, .88], [-1, 0], [-.12, -.88], [0, -1], [.12, -.88]].filter((_, i) => i % 2 === 0), 'edge', ED); q.at(.017, 0, 0, (p) => p.loft([[-.002, .115 * s, .225 * s], [.001, .115 * s, .225 * s]], RH, '#cfd8dc', MIR)); }, 0, ...n); };
export const models = { P: {
  rig1: ['Working Delegate', 'Mining body, 3.4 m high. No pilot and no air. The crystal parts and the beam comes out of the gap; two mirrors on blades turn it to the stone, so the body need not move. The case at its back is for the metal', (k) => {
    const [x, y] = core(k, .56, .62, .5, 1.8, 3.4, .03); k.at(x + .0, y, 0, (q) => { q.box(-.1, 0, 0, .24, .3, .05, 'hull2', DK, { bevel: .01 }); q.loft([[-.02, .022, .06], [.05, .022, .06]], SQ, 'dark', DK); disc(q, .052, 0, 0, .02, 'lens', M.glow); q.mouth('cut', .056, 0, 0, .024); });
    relay(k, [.3, 1.8, .3], [.95, 1.75, .5], [1.35, 1.1, .3], [.35, -.35]); relay(k, [.3, 1.8, -.3], [.9, 1.75, -.5], [1.2, .75, -.34], [-.4, .3]);
    // the case: a smaller crystal on the back edge
    k.at(-.86, 1.86, 0, (q) => { up(q, 0, 0, 0, (p) => p.loft([[-.62, .02, .02], [-.06, .2, .2], [.06, .2, .2], [.62, .02, .02]], RH, 'hull3', SK)); for (const h of [-.12, .12]) bar(q, .22, h, 0, .3, .04, .05, 'hull2', DK); }); }],
  rig2: ['Dissenting Vote', 'Boarding body, 3.4 m high and narrower than the mining body, for the main corridors of a ship. The same four blades to stand on, and four more that lie flat on it, each with a cutter in the tip. It asks once. Then every one of them answers at the same time', (k) => {
    const [x, y] = core(k, .43, .56, .55, 1.8, 3.4, .03); k.at(x, y, 0, (q) => { q.box(-.1, 0, 0, .24, .3, .05, 'hull2', DK, { bevel: .01 }); q.loft([[-.02, .022, .06], [.05, .022, .06]], SQ, 'dark', DK); disc(q, .052, 0, 0, .02, 'lens', M.glow); q.mouth('cut', .056, 0, 0, .024); });
    // four blades, flat on the crystal until the order comes; then all four swing forward and the tips meet the hull on the corners of a door
    for (const s of [-1, 1]) for (const [h, u, i] of [[2.02, 1, .08], [1.42, -1, .0]]) { bar(k, .25, h, s * (.2 - (1 - i * 12.5) * .03), .1, .09, .2, 'hull2', DK); k.open({ at: [.25, h, s * .31], axis: [0, 0, 1], ang: -u * U * .235, from: .4, to: 1 }, (q) => { pin(q, [.25, h, s * .31], .055, .035, 'hull2', 'edge'); const a = [.25, h, s * .31], c = [.25, h + u * .92, s * .31]; link(q, a, c, [[-.05, .016, .05], [.18, .024, .1], [.7, .02, .07], [1, .013, .016]], 'edge', ED, RH); q.mouth('cut', c[0], c[1] + u * .01, c[2], .016, { d: [0, u, 0] }); }); }
    for (const s of [-1, 1]) up(k, -.3, 0, s * .34, (q) => { q.loft([[1.2, .012, .02], [1.8, .02, .14], [2.7, .012, .02]], RH, 'hull3', SK); }, 0); for (const s of [-1, 1]) bar(k, -.3, 1.8, s * .27, .08, .1, .14, 'hull2', DK); }],
} };
