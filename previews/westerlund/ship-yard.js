// What a design costs, how long it takes, where it can be built, and who sells the parts. Pure. Test: ship-yard.test.mjs. The check of a design is in ship-rules.js
//   bill(design)                  { credits, goods: kg of each good, kg, hours }
//   build(design, { by, yards, level })   { ok, why } or { ok, credits, goods, days, yard }. yards: ids of SLIP (build-data.js) that work here
//   refit(old, new, { ... })      the same for the difference: new parts are paid, old parts give a part of their price back
//   sells(maker, part, { standing, knows })   { ok, why }
//   prize(design, hurt)           a beaten ship that is towed in: what it is worth as it is, and what its repair costs
import { PARTS, FIT, TIERS } from './parts.js';
import { STYLE, SLIP, ARMS, TIER, TECH, SOVYARD } from './build-data.js';
import { COST } from './intel-data.js';
import { SEATS, ARMOR, S, area, sheet, check, real } from './ship-rules.js';

// samples. frame, steel: credits for a section and for a tonne of plate (as on the builder screen). back: share of its price that an old part gives. tow: a wreck costs this share of its parts
export const PRICE = { frame: 6000, steel: 40, back: .5, wreck: .35, mend: .6 };
export const HOURS = { core: 2.5, ring: 4, stern: 3, bow: 3, side: 2, pair: 1.5, belt: 4 }; // for each section of a part, as on the builder screen. A component is faster: 1
export const work = (id) => { const P = PARTS[id], D = SEATS[id]; return D.len * (P.comp ? 1 : HOURS[D.seat]) * TIER[P.tier] * Math.max(1, Math.sqrt(P.mass / 600)); }; // a heavier part needs longer, by the root of its mass
// kg of each good in a part. A stand-in with the rule of inside() in eco-data.js (branch westerlund-construction): give the real one as `inside` until both are in one branch
const EYES = { sensor: [.3, .05], laser: [.08, .03], lance: [.06, .03], emp: [.12, .02], shield: [.12, .02], relay: [.3, .03], pd: [.1, .03] }, OWN = { cargo: .15, tank: .3 };
export const insideOf = (id) => { const P = PARTS[id], kg = P.mass * 1000 * (OWN[id] ?? 1), e = EYES[P.arm] || EYES[P.kind] || [0, 0], electronics = kg * Math.max(P.tier === 'basic' ? .005 : .05, e[0]), rare = kg * e[1], nevenite = P.nev || 0; return { electronics, rare, nevenite, parts: Math.max(0, kg - electronics - rare - nevenite) }; };
const plates = (d) => (d.armor || []).map(([i, side, mm]) => area(SEATS[d.parts[i][0]], side) * mm * ARMOR.t), sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
const goodsOf = (list, plate, inside) => { const o = { plate: plate * 1000, parts: 0, electronics: 0, rare: 0, nevenite: 0 }; for (const id of list) { const q = inside(id); for (const g in q) o[g] = (o[g] || 0) + q[g]; } return o; };
export function bill(d, { inside = insideOf } = {}) { const ids = d.parts.map(([id]) => id), t = sum(plates(d), (x) => x), goods = goodsOf(ids, t + d.n * 38, inside); return { credits: Math.round(d.n * PRICE.frame + sum(ids, (id) => PARTS[id].cost) + t * PRICE.steel), goods, kg: sheet(d).tonnes * 1000, hours: d.n * 2 + sum(ids, work) + t / 20 }; }
// days: a usual ship of its size takes COST.build days (intel-data.js); a design with more work in it takes longer. USUAL: hours of such a ship, from FIT (parts.js). speed: the style of the faction, and the arms of a yard with better technology
export const USUAL = FIT.map((F, c) => [13, 50, 125, 500][c] * 2 + Object.values(F).reduce((n, v) => n + (Array.isArray(v) ? work(v[0]) * v[1] : 0), 0));
export const speed = (by, level = 1) => { const Z = STYLE[by] || STYLE.exu; return Math.sqrt(Z.place * Z.gangs) * TECH.arms[Math.max(1, Math.min(3, level)) - 1]; };
const days = (hours, c, table, by, level) => Math.max(1, Math.round(table[c] * (.25 + .75 * hours / USUAL[c]) / speed(by, level) * 10) / 10);
// the smallest yard that is long enough. A Sovereign yard builds nothing else
export function place(d, yards, c = check(sheet(d)).n.cls) { const len = d.n * S, l = yards.filter((y) => (SLIP[y] || 0) >= len && (y === 'home' || SOVYARD.test(y) === (c === 3))).sort((a, b) => SLIP[a] - SLIP[b]); return l[0] || null; }
const secret = (d, knows) => { const id = d.parts.map(([q]) => q).find((q) => real(q) && !knows?.has(q) && (PARTS[q].needs === 'research' || knows && PARTS[q].tier !== 'basic')); return id ? { ok: false, why: `${PARTS[id].name}: nobody here can build it yet. First a laboratory must understand it.` } : null; }; // knows: Lab.known (research.js). With it, each part above the basic tier must be in it. Without it only the human copies of Xenoform things are refused
export function build(d, { by = 'exu', yards = ['home'], level = 1, inside, knows = null } = {}) { const no = secret(d, knows); if (no) return no; const c = check(sheet(d)); if (!c.ok) return { ok: false, why: c.faults[0].say, faults: c.faults }; const y = place(d, yards, c.n.cls); if (!y) return { ok: false, why: `No yard here is long enough for ${d.n * S} m.` }; const b = bill(d, { inside }); return { ok: true, ...b, days: days(b.hours, c.n.cls, COST.build, by, level), yard: y, gangs: ARMS[y] || 8 }; }
// what changes. The frame stays: another length is another ship
const count = (d) => { const m = new Map(); for (const [id] of d.parts) m.set(id, (m.get(id) || 0) + 1); return m; };
// hurt: the damage of each part of the old ship, 0 (whole) to 1 (gone). captured: a prize. Its old parts give no more than prize() says, so to strip it is never better than to sell it
// Of equal parts the most damaged go first. A damaged part that stays is repaired, and a part that is gone is paid new
export function refit(a, b, { by = 'exu', yards = ['home'], level = 1, inside = insideOf, knows = null, hurt = [], captured = false, gives = true } = {}) { // gives: false = the old parts belong to somebody else, so they give nothing back
  captured ||= !!a.prize; // once a prize, always a prize: the design keeps the mark (save() in ship-rules.js), so take `design` of the answer as the new ship
  if (a.n !== b.n) return { ok: false, why: 'A refit does not change the length of the frame.' }; const c = check(sheet(b)); if (!c.ok) return { ok: false, why: c.faults[0].say, faults: c.faults }; const y = place(b, yards, c.n.cls); if (!y) return { ok: false, why: `No yard here is long enough for ${b.n * S} m.` };
  const A = new Map(), B = count(b), fresh = [], old = [], mend = []; a.parts.forEach(([id], i) => { if (!A.has(id)) A.set(id, []); A.get(id).push(Math.min(1, Math.max(0, hurt[i] || 0))); });
  for (const id of new Set([...A.keys(), ...B.keys()])) { const l = (A.get(id) || []).sort((p, q) => q - p), n = B.get(id) || 0; while (l.length > n) old.push([id, l.shift()]); for (const h of l) { if (h >= 1) { old.push([id, 1]); fresh.push(id); } else if (h) mend.push([id, h]); } for (let i = l.length; i < n; i++) fresh.push(id); }
  const no = secret({ parts: fresh.map((id) => [id]) }, knows); if (no) return no;
  const where = (d) => new Set(d.parts.map(([id, x, t = 0]) => `${id}.${x}.${t}`)), was = where(a), moved = Math.max(0, [...where(b)].filter((k) => !was.has(k)).length - fresh.length);
  const armor = (d) => new Map((d.armor || []).map(([i, side], k) => [`${d.parts[i].slice(0, 3)}.${side}`, plates(d)[k]])), P = armor(a), Q = armor(b); let on = 0, off = 0; for (const k of new Set([...P.keys(), ...Q.keys()])) { const x = (Q.get(k) || 0) - (P.get(k) || 0); if (x > 0) on += x; else off -= x; }
  const back = Math.round((sum(old, ([id, h]) => PARTS[id].cost * (1 - h)) + off * PRICE.steel) * (!gives ? 0 : captured ? PRICE.wreck : PRICE.back)), cost = Math.round(sum(fresh, (id) => PARTS[id].cost) + sum(mend, ([id, h]) => PARTS[id].cost * h * PRICE.mend) + on * PRICE.steel), hours = sum(fresh, work) + sum(old, ([id]) => work(id)) / 3 + sum(mend, ([id, h]) => work(id) * h) + moved * 4 + (on + off) / 20;
  const goods = goodsOf(fresh, on, inside); for (const [id, h] of mend) { const q = inside(id); for (const g in q) goods[g] += q[g] * h; } return { ok: true, credits: cost - back, goods, hours, days: hours ? days(hours, c.n.cls, COST.work, by, level) : 0, yard: y, fresh, old: old.map(([id]) => id), mend: mend.map(([id]) => id), design: captured ? { ...b, prize: true } : b };
}
// ---------- who sells what to whom. standing: 0 (enemy) to 5 (one of them). A faction sells the parts that it makes; a better tier asks for more trust. NEED: samples
export const NEED = { basic: 1, complex: 2, advanced: 3 };
export function sells(maker, id, { standing = 0, knows = null } = {}) { const P = PARTS[id]; if (!P || P.kind === 'plate' && !P.cost) return { ok: false, why: 'Nobody makes this.' }; if (P.from !== maker && !P.by?.includes(maker)) return { ok: false, why: 'This faction does not make it.' }; if (P.needs === 'research' && !knows?.has(id)) return { ok: false, why: 'Nobody can build it yet. First a laboratory must understand it.' }; const n = NEED[P.tier]; return standing >= n ? { ok: true } : { ok: false, why: `They sell a part of the tier ${P.tier} only to friends. Your standing is ${standing}, and it asks for ${n}.` }; }
// ---------- a beaten ship. hurt: for each part 0 (whole) to 1 (gone)
export function prize(d, hurt = []) { const l = d.parts.map(([id], i) => [id, Math.min(1, Math.max(0, hurt[i] || 0))]), worth = Math.round((sum(l, ([id, h]) => PARTS[id].cost * (1 - h)) + sum(plates(d), (t) => t) * PRICE.steel) * PRICE.wreck), repair = Math.round(sum(l, ([id, h]) => PARTS[id].cost * (h >= 1 ? 1 : h * PRICE.mend))), hours = sum(l, ([id, h]) => work(id) * h); return { worth, repair, hours, lost: l.filter(([, h]) => h >= 1).map(([id]) => id) }; }
export { TIERS };
