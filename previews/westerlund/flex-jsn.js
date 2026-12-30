// Jovian Systems Navy, the flexible cruiser. Still a monolith: two great slabs that grip each other. In the grip stand the modules, whole slabs that slide out to the side like files from a safe. In flight only thin slits tell where one ends
import { M } from './kit.js';
import { hatch, slit } from './new-jsn.js';
import { bar } from './flex-kit.js';
const U = Math.PI * 2, B = [.4, .45, 0, 1], LEAF = [.46, .64, 0, 1], B0 = { bevel: 0 };
export const jsnFlex = (k) => {
  const W = 128, T = 19, H = 86, y1 = H / 2 - T, G = 3.4, V = (x, l, d, col, fn, o = {}) => k.sec(o.name || 'Module', [x, 0, 0], [0, .1, o.way || 1], (q) => { // d: how much of its width is missing on each side; a smaller load does not reach the skin
      const z = W / 2 - d, h = y1 * 2 - 3; q.box(x, 0, 0, l, h, z * 2, col, B, { bevel: 1.1 });
      q.mir((p) => { for (const e of [-1, 1]) { p.box(x + e * (l / 2 - 4.4), 0, z + .15, 1.1, h - 9, .5, 'dark', M.bare, B0); p.box(x, e * (h / 2 - 4.4), z + .15, l - 8.8, 1.1, .5, 'dark', M.bare, B0); for (const s of [-1, 1]) p.box(x + e * (l / 2 - 1.2), s * h * .3, z - 1.6, 2.6, 6, 3.6, '#3a3f46', LEAF, B0); } }); fn?.(q, x, z, h); }, { tear: 1, dist: 90 });
  // the frame: two slabs like two hands. The bow and the deck are one piece, the stern and the keel are the other one, and the modules stand between them
  const slab = (q, a, b, c, d) => q.box((a + b) / 2, (c + d) / 2, 0, b - a, d - c, W, 'hull', B, { bevel: 1.2 }), groove = (q, a, b, y, z) => q.box((a + b) / 2, y, z, b - a, .9, .5, 'dark', M.bare, B0), h2 = H / 2;
  k.sec('Bow and deck', [110, 0, 0], [1, .1, .1], (q) => { q.torn(-170, 50, 6); slab(q, 100, 252, -h2, y1 + 2); slab(q, -174, 252, y1, h2); q.marks.bridge = [196, 6, 0]; q.mod('gun', 'Sensor', 246, 0, 0, 9); for (const e of [-1, 1]) hatch(q, 176, e * h2, 0, 62, 30, 18, (p) => p.rail(-8, 0, 0, 9, { wait: 1 }), { rx: e > 0 ? 0 : U / 2, from: .3 });
    q.mir((p) => { groove(p, 101, 252, y1, W / 2 + .1); }); for (const z of [-46, 46]) bar(q, -172, 250, h2 + .1, z, .5, 1.1, 'dark'); bar(q, -172, 98, y1 - .9, 30, 1.8, 5, '#3a3f46'); bar(q, -172, 98, y1 - .9, -30, 1.8, 5, '#3a3f46'); }, { dist: 80 });
  k.sec('Stern and keel', [-190, 0, 0], [-1, -.1, -.12], (q) => { slab(q, -270, -178, -y1 - 2, h2); slab(q, -270, 96, -h2, -y1); q.box(-41, 0, 0, 270, y1 * 2, 7, '#15181d', B, B0); q.marks.reactor = [-222, 0, 0]; q.mod('reactor', 'Reactor', -222, 0, 0, 19); q.mod('folder', 'Folder engine', -196, 0, 0, 18); for (const y of [-22, 0, 22]) q.at(-270, y, 0, (p) => slit(p, 0, 100, 8));
    q.mir((p) => { hatch(p, -226, 0, W / 2, 40, 22, 14, (w) => w.guard(0, 0, 0, 5, { wait: 1 }), { rx: U / 4, from: .1 }); groove(p, -270, -179, -y1, W / 2 + .1); }); for (const z of [-46, 46]) bar(q, -268, 94, -h2 - .1, z, .5, 1.1, 'dark'); for (const z of [-30, 30]) bar(q, -176, 94, -y1 + .9, z, 1.8, 5, '#3a3f46'); }, { dist: 80 });
  // the modules, from bow to stern. One is twice as long as the others; the second place is empty
  const door = (l, w, d, fn) => (q, x, z) => q.mir((p) => hatch(p, x, 0, z, l, w, d, fn, { rx: U / 4, from: .2 }));
  V(70, 46, 0, 'hull', door(34, 24, 16, (p) => p.rail(-6, 0, 0, 8.4, { wait: 1 })));
  k.sec('Empty place', [19, 0, 0], [0, 0, 1], (q) => { q.mir((p) => { for (const e of [-1, 1]) { for (const z of [20, 44]) p.box(19, e * (y1 - 3.4), z, 46, 2.2, 3, '#4a4f57', M.bare, B0); for (const s of [-1, 1]) p.box(19 + s * 20, e * (y1 - 2.6), 57, 5, 4, 7, '#3a3f46', LEAF, B0); } for (const y of [-10, 0, 10]) p.box(19, y, 5.4, 9, 5, 3, '#4a4f57', M.bare, B0); for (const s of [-1, 1]) p.box(19 + s * 14, 0, 4.2, 1, 30, .6, 'fold', [1, 0, .8, 0], B0); }); }, { tear: 1, dist: 60 });
  V(-58, 102, 2.4, '#1f232a', (q, x, z) => q.mir((p) => { for (const e of [-1, 1]) hatch(p, x + e * 25, 0, z, 42, 32, 7, (w) => w.cells(0, 0, 0, 6, 4, 6.2), { rx: U / 4, from: .15 }); }), { name: 'Long module' });
  V(-133, 40, 7.5, 'hull', door(24, 24, 14, (p) => p.shield(0, 0, 0, 9)));
  V(-165.6, 19, 0, '#15181d', null);
};
