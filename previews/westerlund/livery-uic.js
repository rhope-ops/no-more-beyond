// Ultramarine Interstellar Combine: white, with calm ultramarine lines and the marks of a laboratory. Two lines run the length of the ship, one broad and one thin, like the head of a form.
// On the thin line stands a rule in true metres, so that anybody can measure the ship from a picture. A ring that is open on one side marks the open archive. No logo of the company that built the first hulls.
import { letters } from './livery.js';
export const sides = 'own', finish = { rough: .36, metal: .05, wear: .1 };
const ULTRA = '#1c2f9c', PALE = '#5c77cf';
export function sheet(ctx, s) {
  const { W, H, rnd, view, px, L } = s, side = view === 'side', low = rnd() < .5, no = 100 + Math.floor(rnd() * 900), lab = 'ABCDEFGH'[Math.floor(rnd() * 8)], h = Math.max(1.6, Math.min(H * .06, W * .011)), y = side ? H * (low ? .6 : .42) : H * .5;
  const run = (y, h, x0, x1, col = ULTRA) => { ctx.fillStyle = col; ctx.fillRect(x0 * W, y - h / 2, (x1 - x0) * W, h); };
  if (side) { run(y, h, .04, .9); run(y + h * 1.7, h * .32, .04, .96, PALE); } else for (const e of [-1, 1]) { run(y + e * H * .2, h * .8, .04, .8); run(y + e * (H * .2 + h * 1.5), h * .3, .04, .9, PALE); }
  // the rule: a stroke for each step of 1, 2, 5, 10 ... metres, a long one each fifth
  const step = [1, 2, 5, 10, 20, 50, 100].find((q) => L / q < 42) || 200, y0 = side ? y + h * 1.7 : y + H * .2 + h * 1.5; ctx.fillStyle = ULTRA; for (let m = step, i = 1; m < L * .9; m += step, i++) if (m > L * .06) ctx.fillRect(m * px - h * .08, y0, Math.max(1, h * .16), h * (i % 5 ? .7 : 1.4));
  const at = s.place(3.4, { max: Math.min(H * .34, W * .07), x: .66, y: side ? (low ? .36 : .66) : .5, clear: true }); if (!at) return;
  // the mark: a ring that is open on the side of the bow, a dot in it, then the letter of the laboratory and the number of the ship
  s.word(ctx, at.x + at.w / 2, (c) => { const r = at.h * .36, x = at.x + at.h * .5, m = at.y + at.h / 2; c.clearRect(at.x - at.h * .15, at.y, at.w + at.h * .3, at.h); /* the lines stop for the mark */ c.strokeStyle = c.fillStyle = ULTRA; c.lineWidth = at.h * .13; c.beginPath(); c.arc(x, m, r, .75, Math.PI * 2 - .75); c.stroke(); c.beginPath(); c.arc(x, m, r * .3, 0, Math.PI * 2); c.fill(); letters(c, `${lab}${no}`, at.x + at.h * 1.25, at.y + at.h * .2, at.h * .6); });
}
