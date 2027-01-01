// Jovian Systems Navy, the flexible cruiser. Still a monolith: one black slab. But its middle is a row of slabs that part along straight cuts, and each one slides out to the side like a file from a safe. The deck, the keel and the wall between them are one beam that never leaves the ship
import { M } from './kit.js';
import { hatch, slit } from './new-jsn.js';
import { bar } from './flex-kit.js';
const U = Math.PI * 2, B = [.4, .45, 0, 1], LEAF = [.46, .64, 0, 1], B0 = { bevel: 0 };
const OWN = [.38, .50, 0, 1], EDGE = [.34, .46, 0, 1], COLD = [1, 0, .82, 0]; // textured modular Navy plating
export const jsnFlex = (k) => {
  const W = 128, H = 86, h2 = H / 2, T = 19, y1 = h2 - T, S = 21, G = 3.2, z2 = W / 2; // S: half width of the deck and the keel, G: a cut
  const slab = (q, a, b, c, d, z = W) => {
    const cx = (a + b) / 2, cy = (c + d) / 2, lx = b - a, ly = d - c;
    q.box(cx, cy, 0, lx, ly, z, 'hull', B, { bevel: 2.2 });
    // stepped top/bottom armor plates with real depth and dark recessed seams (no thick uniform pale edge bars)
    for (const s of [-1, 1]) q.box(cx, cy + s * (ly / 2 + .6), 0, lx * .82, 2.4, z * .78, '#1e242e', OWN, { bevel: .7 });
  }, groove = (q, a, b, y, z) => q.box((a + b) / 2, y, z, b - a, 1.2, .7, '#2d3542', EDGE, B0);
  // one half of a place, on the side +z. d: how far it stays behind the skin
  const half = (p, x, l, d, col) => { const z = z2 - d; p.box(x, 0, (S + G + z) / 2, l - 1.4, H - 1.6, z - S - G, col, OWN, { bevel: 1.8 }); p.box(x, 0, (5 + S + G) / 2, l - 2, y1 * 2 - G * 2, S + G - 5, 'dark', M.bare, B0);
    // stepped armor panel relief, crane frame, and lit cold-seam window strips on the module flank
    p.box(x, 0, z + .4, l - 8, H * .56, 1.8, '#232a35', OWN, { bevel: .6 });
    p.box(x, 0, z + 1.35, l - 14, 1.0, .35, 'fold', COLD, B0);
    for (const e of [-1, 1]) { p.box(x + e * (l / 2 - 4.2), 0, z + .35, 1.6, H - 10, .9, '#394250', EDGE, B0); p.box(x, e * (h2 - 5), z + .35, l - 8, 1.6, .9, '#394250', EDGE, B0);
      for (const s of [-1, 1]) p.box(x + e * (l / 2 - 1.4), s * h2 * .5, z - 1.4, 3.2, 7.5, 4.2, '#4a5360', LEAF, B0); }
    for (let wi = -2; wi <= 2; wi++) p.box(x + wi * (l * .15), h2 - 12, z + 1.4, 2.2, 1.1, .25, 'window', [.2, 0, .85, 0], B0); };
  const V = (x, l, d, col, side, top) => k.mir((p, m) => p.sec('Module', [x, 0, z2 * .6], [0, .1, 1], (q) => { half(q, x, l, d, col); side?.(q, x, z2 - d); if (top) for (const e of [-1, 1]) q.at(0, 0, 0, (w) => top(w, x), e > 0 ? 0 : U / 2); }, { tear: 1, dist: 90 }));
  k.sec('Bow and deck', [110, 0, 0], [1, .1, .1], (q) => { q.torn(-170, 50, 6); slab(q, 100, 252, -h2, -4.5); slab(q, 100, 252, 4.5, h2); q.box(150, 0, 0, 100, 12, W - 26, '#15181d', B, B0); q.box(203, 0, 0, 1.6, 1.8, W - 34, 'fold', COLD, B0);
    // visible recessed forward sensor emitter gallery inside the split bow
    for (const z of [-36, -12, 12, 36]) { q.box(236, 0, z, 28, 7.2, 14, 'dark', M.bare, { bevel: .4 }); q.box(250, 0, z, 1.5, 5.2, 10, 'lens', M.glass, B0); }
    slab(q, -174, 104, y1, h2, S * 2);
    q.mir((p) => p.box(152, h2 + 1.8, 36, 88, 3.2, 24, '#222934', OWN, { bevel: .9 }));
    for (const x of [-120, -40, 40, 118, 212]) q.box(x, h2 + 1.0, 0, 8, 2.4, x > 95 ? W * .88 : S * 2.1, '#394250', EDGE, { bevel: .4 });
    q.mir((p) => { for (const x of [126, 150, 174, 198, 222]) p.box(x, 16, z2 + .4, 6, 1.8, .4, 'window', [.2, 0, .85, 0], B0); groove(p, 104, 248, 24, z2 + .2); groove(p, 104, 248, -14, z2 + .2); });
    q.marks.bridge = [160, 6, 0]; q.mod('gun', 'Sensor', 204, 0, 0, 9);
    for (const e of [-1, 1]) { hatch(q, 176, e * h2, 0, 62, 30, 18, (p) => p.rail(-8, 0, 0, 9, { wait: 1 }), { rx: e > 0 ? 0 : U / 2, from: .3 }); hatch(q, 230, e * h2, 0, 20, 20, 13, (p) => p.guard(0, 0, 0, 5, { wait: 1 }), { rx: e > 0 ? 0 : U / 2, from: .1 }); }
    q.mir((p) => hatch(p, 176, -24, z2, 34, 22, 16, (w) => w.laser(-6, 0, 0, 7, { wait: 1 }), { rx: U / 4, from: .15 })); }, { dist: 80 });
  k.sec('Stern and keel', [-190, 0, 0], [-1, -.1, -.12], (q) => { slab(q, -270, -178, -h2, h2); slab(q, -182, 104, -h2, -y1, S * 2); for (const [a, b] of [[-178, -9], [45, 102]]) q.box((a + b) / 2, 0, 0, b - a, y1 * 2 + 2, 7, '#15181d', B, B0); q.marks.reactor = [-222, 0, 0]; q.mod('reactor', 'Reactor', -222, 0, 0, 19); q.mod('folder', 'Folder engine', -196, 0, 0, 18); for (const y of [-22, 0, 22]) q.at(-270, y, 0, (p) => slit(p, 0, 100, 8));
    q.mir((p) => { hatch(p, -226, 0, z2, 40, 22, 14, (w) => w.guard(0, 0, 0, 5, { wait: 1 }), { rx: U / 4, from: .1 }); groove(p, -270, -179, -y1, z2 + .1); groove(p, -270, -179, y1, z2 + .1); }); }, { dist: 80 });
  // the modules, from bow to stern: every module closes flush with crisp recessed bay seams
  const door = (l, w, d, fn) => (p, x, z) => hatch(p, x, 0, z, l, w, d, fn, { rx: U / 4, from: .2 }), lid = (dx, l, fn) => (w, x) => { for (const u of dx) hatch(w, x + u, h2 - .4, (S + G + z2) / 2, l, 26, 9, fn, { from: .15 }); };
  V(74.5, 46, 0, '#1e242e', door(34, 24, 16, (p) => p.rail(-6, 0, 0, 8.4, { wait: 1 })));
  V(19, 50, 1.5, '#191f28', null);
  V(-58, 102, 0, '#1c222b', null, lid([-25, 25], 42, (w) => w.cells(0, 0, 0, 6, 4, 5.6)));
  V(-134, 43, 1.5, '#222934', door(24, 24, 14, (p) => p.shield(0, 0, 0, 9)));
  V(-166.8, 17, 2.5, '#151a22', null);
};
