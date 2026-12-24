// The draft of the dock hall in the campaign (switch: draft.js, campaign-a1). Two things looked like toys: lit windows that were one blank pane, and lifting corners that were one plain amber block.
import { M } from './kit.js';
import { block, hash } from './draft.js';
const DIM = (g) => [.3, 0, g, 0], INK = [.6, .3, 0, 0];
// a room behind a window: x, y, z = the middle of the pane, w along x, h along y. The room looks to e (1: +z, -1: -z). Its light is at the top, shelves and people's things stand before it, and no two rooms are equally bright. id: a number of the window
export const pane = (k, x, y, z, w, h, e, id) => { const g = .10 + .22 * hash(id, 1), b = (X, Y, l, t, d, col, mat) => { const v = (p, q) => new k.V(x + (X + e * p * l / 2) * w, y + (Y + q * t / 2) * h, z + e * d); k.quad(v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), k.c(col), mat); };
  b(0, 0, 1, 1, 0, k.c('bay').map((v) => v * (.25 + .5 * hash(id, 8))), DIM(g)); b(0, .42, .86, .05, .03, 'window', DIM(.75)); b(0, -.2, 1, .025, .03, 'dark', INK); if (hash(id, 2) < .7) b(0, .14, 1, .02, .03, 'dark', INK);
  for (let i = 0; i < 3; i++) { const l = .13 + .14 * hash(id, i, 3), t = .1 + .16 * hash(id, i, 4), low = hash(id, i, 5) < .6; b(-.34 + i * .34, (low ? -.5 : -.19) + t / 2, l, t, .035, hash(id, i, 6) < .3 ? 'hull2' : 'dark', INK); }
  b((hash(id, 7) - .5) * .5, 0, .035, 1, .05, 'hull2', INK); };
// one arm of the corner of an empty place: cast steel with a thin amber line on top, not a thick amber bar
export const arm = (k, x, y, z, l, w) => { k.box(x, y, z, l, .2, w, 'hull2', M.bare, { bevel: .03 }); block(k, x, y + .11, z, l * (l > w ? .86 : .26), .02, w * (l > w ? .26 : .86), 'trim', M.plain, 'y-'); };
// a lifting corner: a cast steel cap with a hole for the hook, and a thin amber line round it
export const corner = (k, x, y, z) => { k.box(x, y, z, .9, .24, .9, 'hull2', M.bare, { bevel: .04 }); block(k, x, y + .125, z, .5, .02, .26, 'dark', M.dark, 'y- x+ x- z+ z-'); block(k, x, y - .15, z, .64, .06, .64, 'trim', M.plain, 'y+ y-'); };
