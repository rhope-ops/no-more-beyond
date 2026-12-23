// A field for a fight, made from what a hex holds. Pure: no drawing, no library, plain data in the form of a place in field-data.js. The same input gives the same field.
//   makeField({ content: { kind, body: { seed, family }, left }, seed, ships, war }) -> a place, with { made, kind, fair }
// Where the rocks stand decides more than how many guns a ship has. So a hex takes a field from a stock that was tested in fights (field-stock.js, made by field-stock.mjs). fair: true when the stock was tested with these two ships
import { big, ridge } from './field-data.js';
import { STOCK } from './field-stock.js';
import { place } from './space-gen.js';
const TAU = Math.PI * 2, hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ (h >>> 13)) >>> 0; };
export const dice = (seed) => { let s = hash(seed); const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.in = (a, b) => a + (b - a) * r(); r.sign = () => (r() < .5 ? -1 : 1); return r; };
// a long body in front of a ship, over or under it: near. side: 1 for the player, -1 for the enemy, who looks the other way
const shield = (r, at, side, o = {}) => ridge(at[0] + side * r.in(560, 700), at[1] + r.in(-40, 40), o.r ?? r.in(150, 185), o.long ?? r.in(720, 860), r.in(1.45, 1.7), (at[2] || 0) + r.sign() * r.in(o.low ?? 150, o.top ?? 185), o.thin ? { thin: true } : {});
const loose = (r, n, far, o = {}) => Array.from({ length: n }, () => big(r.in(2600, far - 2600), r.sign() * r.in(350, 1500), r.in(o.r0 ?? 150, o.r1 ?? 260), r.in(0, 3), r.in(-160, 160)));
// what each kind holds. far: m between the ships
export const KINDS = {
  quiet: (r) => { const far = r.in(14500, 18000); return { at: [[0, 0], [far, r.in(-300, 300)]], rocks: [big(far * r.in(.4, .6), r.sign() * r.in(900, 1500), r.in(150, 260), r.in(0, 3), r.in(-150, 150))] }; },
  rocks: (r) => { const at = [[0, r.in(-60, 60)], [r.in(12000, 14000), r.in(-200, 200)]]; return { at, rocks: [shield(r, at[0], 1), shield(r, at[1], -1), ...loose(r, 3 + Math.floor(r() * 4), at[1][0])] }; },
  ice: (r) => { const at = [[0, r.in(-60, 60)], [r.in(12000, 14000), r.in(-200, 200)]], o = () => ({ r: r.in(150, 170), long: r.in(690, 780), low: 145, top: 165 }); return { at, ice: true, rocks: [shield(r, at[0], 1, o()), shield(r, at[1], -1, o()), ...loose(r, 2 + Math.floor(r() * 3), at[1][0], { r0: 180, r1: 300 })] }; }, // thick blocks. Thinner ones hide nobody (field-make.test.mjs)
  wreck: (r) => { const at = [[0, r.in(-60, 60)], [r.in(12000, 14500), r.in(-200, 200)]], o = () => ({ thin: true, r: r.in(150, 175), long: r.in(700, 800), low: 145, top: 170 }); return { at, rocks: [shield(r, at[0], 1, o()), shield(r, at[1], -1, o()), ...Array.from({ length: 1 + Math.floor(r() * 3) }, () => ridge(r.in(3500, at[1][0] - 3500), r.sign() * r.in(200, 1300), r.in(80, 110), r.in(500, 800), r.in(0, 3), r.in(-150, 150), { thin: true })), ...loose(r, 1, at[1][0])] }; },
  ring: (r) => { const h = r.sign(), at = [[0, 0, h * r.in(140, 190)], [r.in(13000, 15500), r.in(-250, 250), h * r.in(140, 200)]]; return { at, sheet: { y: 0, half: r.in(6, 14), tau: r.in(.3, .8) }, rocks: loose(r, 2 + Math.floor(r() * 3), at[1][0]) }; },
  moon: (r) => { const far = r.in(12500, 14500), R = r.in(3200, 4200), top = -r.in(190, 240), at = [[0, 0], [far, r.in(-200, 200)]]; return { at, rocks: [{ balls: [[far / 2, top - R + 90, r.in(-300, 300), R]] }, ...loose(r, 2, far)] }; }, // its horizon lies between the ships: who goes down is behind it
};
export const lay = (kind, n) => { const r = dice(`${kind}/${n}`), q = KINDS[kind](r); return { made: true, kind, n, seed: 1000 + n, vary: .1, jump: [32, 16], yaw: [r.in(1.1, 1.5), Math.PI - r.in(1.1, 1.5)], ...q }; };
// a stock entry -> the place: [number of the layout, ship of the enemy, mass of its arms, style of a good player]
export const FIT = { mass: 1.1, missiles: .5 }, OWN = 'nmb-P-role5';
export const field = (kind, [n, foe, mass, style]) => { const L = lay(kind, n), open = kind === 'quiet'; return { ...L, ships: [OWN, foe], mass, fit: FIT, plan: { style, ...(!open && { cover: 'peek' }) }, enemy: { style: 'habit', ...(!open && { cover: 'peek' }) } }; };
// words of the world -> a kind here. What is not built yet gives the nearest one. An unknown word gives open space
const WORD = { quiet: 'quiet', rocks: 'rocks', ice: 'ice', wreck: 'wreck', ring: 'ring', moon: 'moon', dust: 'rocks', gas: 'quiet', place: 'quiet', sun: 'quiet', mines: 'rocks', mine: 'rocks', demiurge: 'quiet', xeno: 'wreck', cache: 'rocks', signal: 'quiet' }, MOST = 12;
export function makeField({ content = {}, seed = 0, ships = [], war = false } = {}) {
  const kind = Object.hasOwn(WORD, content.kind ?? '') ? WORD[content.kind] : 'quiet', r = dice(`hex/${seed}`), all = STOCK[kind] || [], mine = all.filter((e) => e[1] === ships[1]?.id && ships[0]?.id === OWN), list = mine.length ? mine : all, e = list.length ? list[Math.floor(r() * list.length)] : [Math.floor(r() * 1e6), null, 0, 'full'];
  const L = field(kind, e), at = L.at, rocks = L.rocks.map((q) => ({ ...q, balls: q.balls.map((b) => [...b]) })), near = (p, d) => at.some((s) => Math.hypot(p[0] - s[0], p[1] - (s[2] || 0), p[2] - s[1]) < d), old = [];
  for (const o of content.left || []) { const w = o.kind === 'scar' || o.pos ? o : { len: 600, yaw: r.in(0, TAU), ...o, pos: [r.in(2600, at[1][0] - 2600), r.in(-150, 150), r.sign() * r.in(450, 1300)] }; /* the world may know only that a wreck is here, not where */ if (w.kind === 'scar') { const q = rocks[w.rock]; if (q && !q.thin) for (const b of q.balls) b[3] *= w.share; } else if (w.pos && !near(w.pos, 450 + w.len / 2)) old.push(ridge(w.pos[0], w.pos[2], Math.max(40, w.len * .14), w.len * .72, -(w.yaw || 0), w.pos[1], { thin: true, left: true })); } // nothing old lies in a ship
  if (war) for (let i = 0, n = 1 + Math.floor(r() * 2); i < n; i++) old.push(ridge(r.in(3500, at[1][0] - 3500), r.sign() * r.in(500, 1400), 85, r.in(450, 700), r.in(0, 3), r.in(-150, 150), { thin: true }));
  old.sort((a, b) => b.balls[0][3] - a.balls[0][3]); rocks.push(...old.slice(0, Math.max(0, MOST - rocks.length))); // the smallest go first
  let sky = { a: '#05070a', b: '#2c3540', c: '#16283a', dust: .35 }; if (content.body?.family) { const p = place(content.body.seed, content.body.family), [b, c] = p.sky.colours; sky = { a: '#05060a', b, c, dust: Math.min(.6, p.sky.gain * .45) }; }
  const plain = !content.left?.length && !war; return { ...L, ships: ships.length === 2 ? ships.map((s) => s.id) : L.ships, ...(mine.length ? {} : { mass: 0 }), rocks, sky, seed: hash(`fight/${seed}`) % 1e6, fair: mine.length > 0 && plain };
}
