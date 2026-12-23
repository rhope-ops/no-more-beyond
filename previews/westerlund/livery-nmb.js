// No More Beyond: stark lines. Few, hard and long, in black or violet on white ceramic. They cut across the whole hull and take no notice of its parts.
// Every line is a cut through the ship by a plane, so it goes on from the side over the top without a break.
import { DRAFT } from './draft.js';
import { marks } from './draft-small.js';
import { letters } from './livery.js';
export const sides = 'same', guns = true, finish = { rough: .3, metal: .05, wear: .06 };
const BLACK = '#0b0b0e', VIOLET = '#5b3d9e';
export function sheet(ctx, s) {
  const { W, H, rnd, view } = s, side = view === 'side', D = s.L * s.px, form = Math.floor(rnd() * 4), a = .2 + rnd() * .5, lean = (rnd() < .5 ? -1 : 1) * (.7 + rnd() * .9), b = rnd(), t = D * .011;
  // a line needs a hull to cut: from the wanted place it moves to the nearest one with much plate round it
  const full = Math.max(...Array.from({ length: 24 }, (_, i) => s.girth((i + .5) / 24))), on = (q, w = .02) => { let best = q, top = -1; for (let i = -12; i <= 12; i++) { const x = q + i * .015; if (x < .06 || x > .9) continue; const v = Math.min(s.girth(x), s.girth(x + w)) / full - Math.abs(i) * .02; if (v > top) { top = v; best = x; } } return best; };
  // a cut across the ship. at: 0 stern, 1 bow, measured on the middle height. w: width along the ship. k: lean; the top shows the same cut, straight across where the cut meets the deck
  const cut = (at, w, k, col) => { ctx.fillStyle = col; const x = at * W; if (side) { const d = k * H / 2; ctx.beginPath(); ctx.moveTo(x + d, 0); ctx.lineTo(x + d + w, 0); ctx.lineTo(x - d + w, H); ctx.lineTo(x - d, H); ctx.fill(); } else { const d = k * s.D / 2; ctx.fillRect(x + d, 0, w, H); } };
  // a line along the ship. y: 0 to 1 of the height or the width
  const run = (y, h, col, x0 = 0, x1 = 1) => { ctx.fillStyle = col; ctx.fillRect(x0 * W, y * H - h / 2, (x1 - x0) * W, h); };
  if (form === 0) { const q = on(a, .04); cut(q, t * 3.2, lean, BLACK); cut(q + .035, t * .6, lean, VIOLET); }
  else if (form === 1) { run(side ? .5 : .5, t * .9, BLACK); cut(on(.2 + b * .5), t * 1.4, lean, VIOLET); }
  else if (form === 2) { const q = on(a, .05); cut(q, t * .8, lean, BLACK); cut(q + .05, t * .8, lean, BLACK); cut(on(q + .2, .05), t * 5, lean, BLACK); }
  else { const q = on(.62); run(side ? .56 : .5, t * 2.2, BLACK, 0, q); cut(q, t * 2.2, lean, BLACK); }
  if (DRAFT.on && s.key.endsWith('drone1')) marks(ctx, s, false, letters);
}
