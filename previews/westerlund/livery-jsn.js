// Jovian Systems Navy: signs that nobody outside can read. Black on black: polished black, dull black and the hull between them, so most of it shows only when light moves over it. A few cold pale lines.
// The rules behind it, for the builders only. All signs stand on one lattice; a module is 1/16 of the face. There are four signs:
//   Seat     nested squares, polished and dull by turns. One square for each step of rank. The inner ones move toward the bow
//   Measure  a circle cut by chords between twelve points. The first chord belongs to the set, the others to the ship
//   Count    a field of ticks in rows of twelve, three lengths: a number in base three
//   Fan      straight lines from one lattice point to equal steps on a wall
// They stand on one axis. A ship of the line shows all four, a small ship two. Ships of one set share the axis and the first chord, so they read as relatives. No sign follows, avoids or frames a door.
import { DRAFT } from './draft.js';
import { structure } from './draft-jsn.js';
import { marks } from './draft-small.js';
import { hash, mulberry } from './livery.js';
export const sides = 'same', finish = { rough: [.07, .85], metal: .12, wear: 0 };
const GLOSS = '#030304', DULL = '#24262b', PALE = '#a3b6ca', FAINT = '#4b5561', TAU = Math.PI * 2;
const RANK = { ship1: 2, ship2: 3, ship3: 5, ship4: 6, carrier1: 5, fighter1: 1, role1: 2, role2: 2, role3: 3, role4: 3, role5: 4, role6: 2, role7: 5, role8: 5, role9: 2, role10: 6, station1: 2, station2: 4, station3: 6 };
export function sheet(ctx, s) {
  if (DRAFT.on) structure(ctx, s);
  const { W, H, rnd } = s, kin = mulberry(hash(`kin${s.set}`)), m = Math.min(H / 16, W / 34), snap = (v) => Math.round(v / m) * m, hair = Math.max(1.15, m * .04), rank = RANK[s.key.split('-')[1]] || 2;
  const line = (pts, col, w = hair) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.stroke(); }, axis = snap(H * (.36 + .3 * kin())), first = Math.floor(kin() * 12), step = 4 + Math.floor(kin() * 3);
  const turned = rnd() < .5; // two forms of the Seat
  const signs = {
    seat(x, r, n) {
      if (turned) { for (let i = 0, q = r; i <= n; i++, q *= Math.SQRT1_2) { ctx.beginPath(); if (i % 2) { const e = q * Math.SQRT2; ctx.moveTo(x - e, axis); ctx.lineTo(x, axis - e); ctx.lineTo(x + e, axis); ctx.lineTo(x, axis + e); ctx.closePath(); } else ctx.rect(x - q, axis - q, q * 2, q * 2); ctx.fillStyle = i % 2 ? DULL : GLOSS; ctx.fill(); if (i >= n - 1) { ctx.strokeStyle = i === n ? PALE : FAINT; ctx.lineWidth = hair; ctx.stroke(); } } return; } // each square stands on the middles of the sides of the one before
      for (let i = 0; i <= n; i++) { const q = r * (1 - i / (n + 1.6)), cx = x + (r - q) * .5; ctx.beginPath(); ctx.rect(cx - q, axis - q, q * 2, q * 2); ctx.fillStyle = i % 2 ? DULL : GLOSS; ctx.fill(); if (i === n) { ctx.strokeStyle = PALE; ctx.lineWidth = hair; ctx.stroke(); } } },
    measure(x, r) { const pt = (i, q = r) => { const a = i / 12 * TAU; return [x + Math.cos(a) * q, axis + Math.sin(a) * q]; }; ctx.save(); ctx.beginPath(); ctx.arc(x, axis, r, 0, TAU); ctx.fillStyle = DULL; ctx.fill(); ctx.clip(); ctx.beginPath(); ctx.arc(x, axis, r, first / 12 * TAU, (first + step) / 12 * TAU); ctx.closePath(); ctx.fillStyle = GLOSS; ctx.fill(); line([pt(first), pt(first + step)], PALE); for (let i = 0; i < 3; i++) { const p = Math.floor(rnd() * 12); line([pt(p), pt(p + 3 + Math.floor(rnd() * 5))], i ? FAINT : PALE); } ctx.restore();
      ctx.beginPath(); ctx.arc(x, axis, r, 0, TAU); ctx.strokeStyle = FAINT; ctx.lineWidth = hair; ctx.stroke(); ctx.beginPath(); ctx.arc(x, axis, r + m * .5, (first + step) / 12 * TAU, (first + 12) / 12 * TAU); ctx.strokeStyle = PALE; ctx.stroke(); for (let i = 0; i < 12; i++) line([pt(i, r + m * .3), pt(i, r + m * .7)], FAINT); },
    count(x, r) { const rows = 2 + rank, p = r * 2 / 12; for (let j = 0; j < rows; j++) for (let i = 0; i < 12; i++) { const l = [.16, .4, .78][Math.floor(rnd() * 3)] * m, X = x - r + (i + .5) * p, y = axis + (j - rows * .5 + .9) * m; line([[X, y], [X, y - l]], j === rows - 1 ? PALE : FAINT); } },
    fan(x, r) { const n = 7 + rank * 2, up = rnd() < .5 ? -1 : 1, dir = rnd() < .5 ? -1 : 1, px = x - r * dir, py = axis + up * r, wall = x + r * dir; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(wall, axis + r); ctx.lineTo(wall, axis - r); ctx.closePath(); ctx.fillStyle = GLOSS; ctx.fill(); for (let i = 0; i <= n; i++) line([[px, py], [wall, axis - r + i / n * r * 2]], i === first % n ? PALE : FAINT); },
  };
  // which signs, and where. The Seat stands nearest to the bow on one half of the fleet and in the middle on the other half
  const order = rank < 3 ? (rnd() < .5 ? ['seat', 'count'] : ['measure', 'seat']) : [['count', 'measure', 'fan', 'seat'], ['measure', 'count', 'seat', 'fan'], ['fan', 'seat', 'count', 'measure'], ['count', 'seat', 'fan', 'measure']][Math.floor(rnd() * 4)], size = { seat: 6.2, measure: 5, count: 3.6, fan: 4.6 };
  const len = order.reduce((n, k) => n + size[k] * 2 * m, 0), room = Math.max(m, Math.min(m * 9, (W * .9 - len) / (order.length + .2))); let x = snap(W * .52 + rnd() * W * .06 - (len + room * (order.length - 1)) / 2); x = Math.max(m, x); let was = 0;
  for (const k of order) { const r = size[k] * m; if (was) line([[was, axis], [x - (k === 'measure' ? m * .8 : 0), axis]], FAINT); signs[k](x + r, r, rank); x += r * 2; was = x + (k === 'measure' ? m * .8 : 0); x = snap(x + room * (.7 + .6 * rnd())); } 
  // the border of the lattice: single ticks at the thirds of the face, along the whole ship
  for (const y of [snap(H / 6), snap(H * 5 / 6)]) for (let i = 0; i * m * 4 < W; i++) line([[i * m * 4, y], [i * m * 4 + m * (i % 3 ? .2 : .7), y]], FAINT);
  if (DRAFT.on) structure(ctx, s, .4);
  if (DRAFT.on && s.key === 'A-craft3') marks(ctx, s, true);
}
