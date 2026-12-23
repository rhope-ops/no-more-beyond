// Extrasolar Union: the marks of an old state navy. "EXUN", the code of the class and four digits, as large as the plate allows, near the bow and on top for landing. Small marks at the hatches, scale marks, and one faded band in the color of the world that paid.
// The Maintainer ordered "EXUN" for the hull. In all other text the name is Extrasolar Union.
import { letters } from './livery.js';
export const sides = 'own', finish = (s) => ({ rough: .62, metal: .05, wear: s.kind === 'fighter' || s.kind === 'craft' ? .3 : .42 });
// three letters for each class. The key wins over the size: a role has its own trade
export const CODES = { ship1: 'DDG', ship2: 'CLG', ship3: 'BCV', ship4: 'BBS', role1: 'PGM', role2: 'LSG', role3: 'FFG', role4: 'GMS', role5: 'CGL', role6: 'AKR', role7: 'CVF', role8: 'BMR', role9: 'ARS', role10: 'BBX', role11: 'PTB', role12: 'EMS', role13: 'AGP', craft1: 'LCP', craft2: 'AOM', craft3: 'YTB', craft4: 'YFT', fighter1: 'FSF', rig1: 'RMN', rig2: 'RBD', station1: 'SOP', station2: 'SNB', station3: 'SCS', yard3: 'SYD', def1: 'SDP', more1: 'BMX' };
const WORLD = [['earth', '#3d6187'], ['mars', '#8a5238'], ['luna', '#b4b3aa'], ['mercury', '#2c2927']], WHITE = '#d3d3ca', DARK = '#17191b';
export const mark = (s) => { let r = s.seed; for (const c of s.key) r = Math.imul(r ^ c.charCodeAt(0), 2654435761) >>> 0; return { code: CODES[s.key.split('-')[1]] || 'AUX', num: String(1000 + ((r ^ r >>> 13) >>> 0) % 9000), world: WORLD[(r >>> 5) % 4] }; };
export function sheet(ctx, s) {
  const { code, num, world } = mark(s), { W, H, px } = s, small = px * s.L < 700, put = (text, b, o = {}) => s.word(ctx, b.x + b.w / 2, () => {
    if (!o.turned && s.view === 'top' && b.y + b.h / 2 < H * .42) { ctx.save(); ctx.translate(b.x * 2 + b.w, b.y * 2 + b.h); ctx.rotate(Math.PI); put(text, b, { ...o, turned: true }); ctx.restore(); return; } // on the left half of the roof the text reads from the left
    const h = b.h * (o.of || 1), x = b.x + b.w / 2, y = b.y + b.h * (o.top || 0); if (h > 9) { ctx.save(); ctx.fillStyle = DARK; letters(ctx, text, x + h * .032, y + h * .032, h, { align: .5 }); ctx.restore(); } letters(ctx, text, x, y, h, { align: .5 }); }), ratio = (t, o) => letters(ctx, t, 0, 0, 100, { measure: true, ...o }) / 100;
  // the band: all the way round the hull at one place along the ship, where the hull has the most plate, with a thin line on each side
  let at = .2, top = -1; for (let i = 0; i < 16; i++) { const q = .1 + i * .014, n = Math.min(s.girth(q), s.girth(q + .03)) * (1 - Math.abs(q - .24)); if (n > top) { top = n; at = q; } }
  const bx = W * at, bw = W * .026; ctx.globalAlpha = .82; ctx.fillStyle = world[1]; ctx.fillRect(bx, 0, bw, H); ctx.fillRect(bx - bw * .42, 0, bw * .16, H); ctx.fillRect(bx + bw * 1.26, 0, bw * .16, H); ctx.globalAlpha = 1;
  // the great mark. One line or two, whichever gives the taller letters
  ctx.fillStyle = WHITE; const main = s.share >= .45, one = main ? `EXUN ${code}${num}` : code + num, r1 = ratio(one), r2 = Math.max(ratio('EXUN'), ratio(code + num)) / 2.3, want = { x: s.view === 'side' ? .76 : .62, y: .5, pull: .5, from: at + .05, cover: .95, steps: .3, min: Math.max(5, px * .5), max: Math.max(px * 26, H * .3) * (main ? 1 : .7) }, find = (o) => [s.place(r1 * 1.04, o), main && s.place(r2 * 1.04, { ...o, max: o.max * 2.3 })]; let [a, b] = find(want); if (!a && !b) [a, b] = find({ ...want, from: 0, cover: .9, steps: .6, pad: 0, min: Math.max(4, px * .2) }); let big = null; const used = [];
  const two = b && (!a || b.h / 2.3 > a.h * 1.25), write = (q) => { if (two) { put('EXUN', q, { of: 1 / 2.3 }); put(code + num, q, { of: 1 / 2.3, top: 1.3 / 2.3 }); } else put(one, q); }; big = two ? b : a;
  if (big) { write(big); const y = H - big.y - big.h; if (s.view === 'top' && Math.abs(y - big.y) > big.h * 1.2) { let n = 0; for (let i = 0; i < 60; i++) n += s.plate.at(big.x + big.w * (i % 12 + .5) / 12, y + big.h * (Math.floor(i / 12) + .5) / 5); if (n > 54) write({ ...big, y }); } } // the same mark on the other slope
  if (small) return;
  // a second, smaller number at the stern
  const c = s.place(ratio(code + num) * 1.05, { x: .12, y: .5, pull: .8, min: 6, max: big ? big.h * .5 : px * 8 }); if (c && c.x + c.w < bx - bw) { put(code + num, c); used.push(c); } if (big) used.push(big);
  // scale marks at the bow and the stern: a row of ticks in metres up the plate, long at each fifth
  for (const x of [.93, .06]) { const X = W * x, t = Math.max(3, px * .5), st = px * Math.max(1, Math.ceil(6 / px)); let i = 0; for (let y = H - st; y > 0; y -= st, i++) if (s.plate.at(X, y)) ctx.fillRect(X, y, (i % 5 ? 1 : 2.2) * t, Math.max(1, st * .14)); }
  // small marks near doors and guns: a corner frame, the number again, two lines of small text
  const u = Math.max(7, px * .55); let n = 0; for (let i = 0; i < 26 && n < 9; i++) { const q = s.place(4.6, { x: s.rnd(), y: s.rnd(), pull: .97, max: u * 2.6, min: u * 2.6, clear: true }); if (!q || q.x < bx + bw * 1.6 && q.x + q.w * 1.3 > bx - bw || used.some((b) => q.x < b.x + b.w && q.x + q.w * 1.3 > b.x && q.y < b.y + b.h && q.y + q.h > b.y)) continue; n++; used.push(q); const k = i % 3; ctx.fillStyle = WHITE; s.word(ctx, q.x + q.w / 2, () => {
    if (k === 0) { letters(ctx, 'EXUN ' + num, q.x, q.y, u); ctx.fillRect(q.x, q.y + u * 1.4, q.w * .5, Math.max(1, u * .12)); ctx.fillRect(q.x, q.y + u * 1.75, q.w * .36, Math.max(1, u * .12)); }
    else if (k === 1) { const l = Math.max(1, u * .16), m = u * .8; for (const [x, y, e, f] of [[0, 0, 1, 1], [q.h, 0, -1, 1], [0, q.h, 1, -1], [q.h, q.h, -1, -1]]) { ctx.fillRect(q.x + x, q.y + y, m * e, l * f); ctx.fillRect(q.x + x, q.y + y, l * e, m * f); } letters(ctx, code, q.x + q.h * 1.3, q.y + q.h * .3, u * .9); }
    else { ctx.globalAlpha = .8; ctx.fillStyle = DARK; letters(ctx, String(i * 7 % 90 + 10), q.x, q.y, u * 1.3); for (let e = 0; e < 4; e++) ctx.fillRect(q.x + u * 3.6 + e * u * .5, q.y, u * .22, u * 1.3); ctx.globalAlpha = 1; } }); }
}
