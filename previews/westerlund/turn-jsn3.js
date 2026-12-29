// Jovian Systems Navy: the tender Silent Watch again, as a real ship of that navy (the Maintainer, 2026-12-28, 7:01 PM Central: "their reworks dont look JSN, they look ASI"). A test ship: it stands on the test frame only.
// The language is that of the approved set P (new-jsn.js): two square slabs, one a step ahead of the other, upright flat ends, a thin edge of polished metal, cold plates and pipes in the groove, windows of a true size, and the skin with its signs that the fleet painter lays on (livery-jsn.js).
// What this ship does: she brings fuel, food and rounds to ships that hide. The lower slab is the hold: it opens in the belly and at both sides. The upper slab has the crew, the reactor and the drive. Nothing stands out of the hull at rest.
import { M } from './kit.js';
import { small } from './small.js';
import { slit, hatch } from './new-jsn.js';
import { throat } from './turn-jsn.js';
const U = Math.PI * 2, B = [.4, .45, 0, 1], EDGE = [.3, .6, 0, 0], B0 = { bevel: 0 }, COLD = [1, 0, .8, 0], STEEL = '#6d727a', SILVER = '#6a7480', S = 1 / 8, W = 16, IN = 2.7;
const box = (k, a, b, c, d, e, f, col = 'hull', m = B) => k.box((a + b) / 2, (c + d) / 2, (e + f) / 2, b - a, d - c, f - e, col, m, B0);
// a slab from x0 to x1 and y0 to y1. hole: [x, x, y, y], the place of a side engine in both flanks: there the armour is open, and a flush cover closes it
const slab = (k, x0, x1, y0, y1, hole) => { const w = W / 2, [a, b, c, d] = hole, e = .12; box(k, x0, x1, y0, y1, -w + IN, w - IN);
  for (const s of [-1, 1]) { const z = [s * (w - IN), s * w].sort((p, q) => p - q); box(k, x0, a, y0, y1, ...z); box(k, b, x1, y0, y1, ...z); box(k, a, b, y0, c, ...z); box(k, a, b, d, y1, ...z); }
  // the outline that one sees against black space: a strip of polished metal on all twelve edges
  for (const y of [y0, y1]) { for (const z of [-w, w]) k.box((x0 + x1) / 2, y, z, x1 - x0 + e, e, e, SILVER, EDGE, B0); for (const x of [x0, x1]) k.box(x, y, 0, e, e, W, SILVER, EDGE, B0); } for (const x of [x0, x1]) for (const z of [-w, w]) k.box(x, (y0 + y1) / 2, z, e, y1 - y0, e, SILVER, EDGE, B0); };
// a side engine. At rest: a cover in the plane of the armour, with a thin dark joint. For a hard turn the cover sinks in and slides aft under the skin, and a flat bell looks out of the opening
const side = (k, [a, b, c, d], open) => { const w = W / 2, x = (a + b) / 2, y = (c + d) / 2, L = b - a, H = d - c, g = .07; box(k, a, b, c, d, w - IN, w - IN + .1, '#08090b', M.dark);
  if (!open) { box(k, a + g, b - g, c + g, d - g, w - .5, w); small(k, () => { for (const e of [-1, 1]) k.box(x + e * (L / 2 - .5), y, w + .02, .3, .9, .06, '#1b1f26', M.bare, B0); }); return; }
  box(k, a - .02, a + .5, c + g, d - g, w - .75, w - .35, '#14171c'); for (const e of [c, d]) box(k, a, b, e - .05, e + .05, w - IN, w - .3, STEEL, M.bare); // the end of the cover in its slot, and the two rails it runs on
  k.at(x + .3, y, w - 1.75, (q) => q.at(0, 0, 0, (n) => { throat(n, L * .33 / S, H * .39 / S, 13, { f: .45, core: '#5e3220' }); n.exhaust(-5, 0, 0, H * .3, L * .27 / (H * .3)); small(n, () => { for (const e of [-1, 1]) for (const f of [-1, 1]) n.strut([-9, f * H * .3 / S, e * (L * .33 / S + 1.6)], [2, f * H * .3 / S, e * (L * .33 / S + 1.6)], .8, STEEL, M.bare, 6); }); }, 0, U / 4, 0), 0, 0, 0, S); };
// a frame round an opening that is shut: a dark joint, and one thin cold line at the lower side
const gate = (k, x, y, l, h, z) => { for (const e of [-1, 1]) { k.box(x + e * l / 2, y, z, .12, h, .06, '#050506', M.dark, B0); k.box(x, y + e * h / 2, z, l, .12, .06, '#050506', M.dark, B0); } k.box(x, y, z, .1, h, .06, '#050506', M.dark, B0); k.box(x, y - h / 2 - .28, z, l * .96, .07, .06, 'fold', [1, 0, .7, 0], B0); };
// windows, 50 by 30 cm, in small groups: [x of the first one, how many]. A deck is 3 m high
const rows = (k, y, L) => small(k, () => { for (const [x, n] of L) for (let i = 0; i < n; i++) k.box(x + i * .85, y, W / 2 + .02, .5, .3, .05, (i + n) % 4 ? 'window' : '#0c1420', (i + n) % 4 ? [.2, 0, .8, 0] : [.06, .55, 0, 0], B0); });
export const watch = (pose = 0) => (k) => { const A = [-22, 12.5, .9, 6.3], C = [-12.5, 22, -7.2, -.9], HA = [-19.6, -14.9, 2, 5.2], HC = [14.9, 19.6, -5.8, -2.4], w = W / 2;
  k.sec('Upper slab', [0, 3.6, 0], [.1, 1, .1], (q) => { slab(q, ...A, HA); q.mir((p, m) => { side(p, HA, pose && m > 0); rows(p, 5.1, [[-7.2, 3], [-1.6, 5], [5.4, 2], [9, 3]]); rows(p, 2.6, [[-5.8, 2], [4, 4]]);
      // the crew door, 2.2 m high, with its frame, two steps and a lamp. A person next to it gives the size of the ship
      small(p, () => { p.box(-9.6, 2.3, w + .02, 1.7, 2.5, .06, SILVER, EDGE, B0); p.box(-9.6, 2.3, w + .05, 1.3, 2.15, .06, '#1b1f26', M.bare, B0); p.box(-9.6, 3.72, w + .05, .7, .1, .08, 'fold', M.glow, B0); }); });
  }, { dist: 14 });
  k.at(A[0], 3.6, 0, (q) => slit(q, .5, 10.4, 1.5));
  // the bridge: a slit with dark panes in the front face of the upper slab
  k.at(A[1], 4.7, 0, (q) => { q.box(.04, 0, 0, .1, .9, 8.6, '#050506', M.dark, B0); for (let i = 0; i < 9; i++) q.box(.1, 0, (i - 4) * .94, .06, .62, .8, '#0c1420', [.06, .55, 0, 0], B0); small(q, () => { for (const i of [1, 2, 6]) q.box(.14, -.16, (i - 4) * .94, .04, .1, .5, 'window', M.glow, B0); }); });
  k.at(-8, A[3], 0, (q) => { for (const e of [-1, 1]) { q.box(0, .06, e * 3.6, 12.6, .12, 6, '#0f1216', B, { bevel: .04 }); q.mod('radiator', 'Radiator', 0, 0, e * 3.6, 4); } }); small(k, () => { for (const [x, z] of [[4.2, -4.6], [4.2, 4.6], [8.6, 0]]) { k.box(x, A[3] + .05, z, 1.5, .1, 1.5, '#1b1f26', M.bare, B0); k.box(x + 1.1, A[3] + .05, z, .16, .1, .5, 'fold', [1, 0, .7, 0], B0); } });
  k.sec('Lower slab', [0, -4, 0], [.1, -1, .1], (q) => { slab(q, ...C, HC); q.mir((p, m) => { side(p, HC, pose && m < 0); gate(p, 1.4, -4.2, 11.6, 4.2, w + .03); rows(p, -2.4, [[-10.6, 2], [10, 2]]); });
    // the belly: two long doors over the load, as the gun doors of the fleet
    q.at(0, 0, 0, (p) => hatch(p, 3, -C[2], 0, 19, 11.4, 3, (v) => { for (let i = 0; i < 4; i++) for (const z of [-2.6, 2.6]) { v.box(-6.9 + i * 4.6, -1.3, z, 4, 2.4, 4.4, i % 2 ? '#2b2f36' : '#1f2329', M.hull, { bevel: .08 }); v.box(-6.9 + i * 4.6, -.05, z, 3.2, .16, .3, STEEL, M.bare, B0); } }), U / 2);
    // the front: the collar that couples to a ship in the dark, sunk in the armour
    q.at(C[1], -4, 0, (p) => { p.box(.04, 0, 0, .1, 4.2, 4.2, SILVER, EDGE, B0); p.box(.08, 0, 0, .1, 3.7, 3.7, '#050506', M.dark, B0); for (const e of [-1, 1]) p.box(.12, 0, e * .92, .08, 3.4, 1.7, '#14171c', B, B0); small(p, () => { for (const y of [-1, 1]) for (const z of [-1, 1]) { p.box(.12, y * 2.5, z * 2.5, .16, .6, .6, STEEL, M.bare, B0); p.box(.2, y * 2.5, z * 3.1, .04, .1, .26, 'fold', M.glow, B0); } }); }); }, { dist: 14 });
  // the groove: the keel, the cold plates that carry the slabs, and between them the pipes and bottles of the load
  const f = C[0] + 1.2, e = A[1] - 1.2, n = 11, p = (e - f) / n; box(k, f, e, -1.4, 1.4, -3.4, 3.4, 'dark', M.dark); for (let i = 0; i <= n; i++) k.box(f + p * i, 0, 0, p * .3, 2.4, W * .84, 'hull2', B, { bevel: .04 });
  k.mir((q) => small(q, () => { for (const [y, r, z] of [[.5, .17, 5.9], [.05, .12, 6.2], [-.45, .2, 5.7]]) q.strut([f, y, z], [e, y, z], r, y > 0 ? STEEL : 'hull2', M.bare, 6); for (const i of [1, 4, 5, 8]) q.cyl(f + p * i + p * .24, f + p * (i + 1) - p * .24, .62, .62, 0, 4.5, i % 4 ? '#8b939c' : '#2b2f36', M.bare, 'round'); q.strut([f, .72, 6.5], [e, .72, 6.5], .035, 'fold', COLD, 4); }));
  k.mod('store', 'Cargo hold', 3, -4, 0, 6); k.mod('reactor', 'Reactor', -13, 3.6, 0, 2.6); k.mod('sensor', 'Sensor', 20, -1.5, 0, 1); k.marks.reactor = [-13, 3.6, 0]; k.marks.bridge = [10.5, 4.6, 0]; };
