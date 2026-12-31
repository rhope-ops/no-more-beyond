// Extrasolar Union: the marks of an old state navy. The code of the class and four digits, on two places only: the roof and the belly, one straight under the other and of the same height. Frames without text at the hatches, scale marks, and one faded band in the color of the world that paid.
// No faction name on the hull (the Administrator, 2026-12-22). In all text the name is Extrasolar Union.
import { letters } from './livery.js';
export const sides = 'same', belly = true, finish = (s) => ({ rough: .62, metal: .05, wear: s.kind === 'fighter' || s.kind === 'craft' ? .3 : .42 });
// three letters for each class. The key wins over the size: a role has its own trade
export const CODES = { ship1: 'DDG', ship2: 'CLG', ship3: 'BCV', ship4: 'BBS', ship5: 'BBT', carrier1: 'CVL', taker1: 'LCA', role1: 'PGM', role2: 'LSG', role3: 'FFG', role4: 'GMS', role5: 'CGL', role6: 'AKR', role7: 'CVF', role8: 'BMR', role9: 'ARS', role10: 'BBX', role11: 'PTB', role12: 'EMS', role13: 'AGP', craft1: 'LCP', craft2: 'AOM', craft3: 'YTB', craft4: 'YFT', fighter1: 'FSF', rig1: 'RMN', rig2: 'RBD', station1: 'SOP', station2: 'SNB', station3: 'SCS', yard3: 'SYD', def1: 'SDP', more1: 'BMX', o4: 'LPD', o5: 'DDH', o6: 'ACS', o7: 'CBG', r4: 'LSM', r5: 'EWS' };
// height of the mark in metres: one for each size of ship, never one for a single ship (the Administrator, 2026-12-22). A new ship must have room for it on roof and belly; if not, the console says so
export const tall = (s) => { const big = /-(craft|role11$)/.test(s.key); return s.L < 8 ? .16 : s.L < 60 ? .75 : big ? 3 : s.L < 270 ? 4.6 : s.L < 400 ? 8 : s.L < 900 ? 12 : s.L < 2200 ? 42 : 66; };
const WORLD = [['earth', '#3d6187'], ['mars', '#8a5238'], ['luna', '#b4b3aa'], ['mercury', '#2c2927']], WHITE = '#d3d3ca', DARK = '#17191b';
export const mark = (s) => { let r = s.seed; for (const c of s.key) r = Math.imul(r ^ c.charCodeAt(0), 2654435761) >>> 0; return { code: CODES[s.key.split('-')[1]] || 'AUX', num: String(1000 + ((r ^ r >>> 13) >>> 0) % 9000), world: WORLD[(r >>> 5) % 4] }; };
export function sheet(ctx, s) {
  const { code, num, world } = mark(s), { W, H, px } = s, small = px * s.L < 700, put = (text, b, o = {}) => (o.turned ? (c, x, f) => f() : s.word)(ctx, b.x + b.w / 2, () => {
    if (!o.turned && s.view === 'top' && s.belly !== b.y + b.h / 2 < H * .42) { ctx.save(); ctx.translate(b.x * 2 + b.w, b.y * 2 + b.h); ctx.rotate(Math.PI); put(text, b, { ...o, turned: true }); ctx.restore(); return; } // the text stands upright for an eye over the roof and for an eye under the belly, both with the bow to the right; on the left half it reads from the left
    const h = b.h * (o.of || 1), x = b.x + b.w / 2, y = b.y + b.h * (o.top || 0); if (h > 9) { ctx.save(); ctx.fillStyle = DARK; letters(ctx, text, x + h * .032, y + h * .032, h, { align: .5 }); ctx.restore(); } letters(ctx, text, x, y, h, { align: .5 }); }), ratio = (t, o) => letters(ctx, t, 0, 0, 100, { measure: true, ...o }) / 100;
  // the band: all the way round the hull at one place along the ship, where the hull has the most plate, with a thin line on each side
  let at = .2, top = -1; for (let i = 0; i < 16; i++) { const q = .1 + i * .014, n = Math.min(s.girth(q), s.girth(q + .03)) * (1 - Math.abs(q - .24)); if (n > top) { top = n; at = q; } }
  const bx = W * at, bw = W * .026; ctx.globalAlpha = .82; ctx.fillStyle = world[1]; ctx.fillRect(bx, 0, bw, H); ctx.fillRect(bx - bw * .42, 0, bw * .16, H); ctx.fillRect(bx + bw * 1.26, 0, bw * .16, H); ctx.globalAlpha = 1;
  // the mark, two times on one ship: on the roof, and on the belly at the same place along and across the ship, as in a mirror under it
  ctx.fillStyle = WHITE; if (s.view === 'top') { const line = code + num, r = ratio(line) * 1.04, h = tall(s) * px, want = { twin: true, x: .66, y: .7, pull: .95, min: h, max: h }, step = (from, i) => [from, [.995, .98, .95, .9, .8][i], .15 + i * .2, i < 2 ? .14 : i < 3 ? .07 : 0], tries = [...[0, 1, 2].map((i) => step(at + .05, i)), ...[0, 1, 2].map((i) => step(0, i)), ...[3, 4].flatMap((i) => [step(at + .05, i), step(0, i)])];
    let a = null; for (const [from, cover, steps, pad] of tries) if ((a = s.place(r, { ...want, from, cover, steps, pad }))) break;
    if (!a) { if (s.kind !== 'station') console.warn(`No room for the mark of ${s.key}: ${tall(s)} m`); a = s.place(r, { ...want, cover: .85, steps: .8, pad: 0, max: s.kind === 'station' ? H * .3 : h, min: 1 }); } if (a) put(line, a); }
  if (small) return;
  // scale marks at the bow and the stern: a row of ticks in metres up the plate, long at each fifth
  for (const x of [.93, .06]) { const X = W * x, t = Math.max(3, px * .5), st = px * Math.max(1, Math.ceil(6 / px)); let i = 0; for (let y = H - st; y > 0; y -= st, i++) if (s.plate.at(X, y)) ctx.fillRect(X, y, (i % 5 ? 1 : 2.2) * t, Math.max(1, st * .14)); }
  // small marks near doors and guns: a corner frame, or a row of bars. No text
  const u = Math.max(7, px * .55); for (let i = 0, n = 0; i < (s.key === 'P-o4' ? 0 : 26) && n < 5; i++) { const q = s.place(4.6, { x: s.rnd(), y: s.rnd(), pull: .97, max: u * 2.6, min: u * 2.6, clear: true }); if (!q || q.x < bx + bw * 1.6 && q.x + q.w > bx - bw) continue; ctx.fillStyle = n % 2 ? DARK : WHITE;
    if (n++ % 2) for (let e = 0; e < 4; e++) ctx.fillRect(q.x + e * u * .5, q.y, u * .22, u * 1.3); else { const l = Math.max(1, u * .16), m = u * .8; for (const [x, y, e, f] of [[0, 0, 1, 1], [q.h, 0, -1, 1], [0, q.h, 1, -1], [q.h, q.h, -1, -1]]) { ctx.fillRect(q.x + x, q.y + y, m * e, l * f); ctx.fillRect(q.x + x, q.y + y, l * e, m * f); } } }
}
