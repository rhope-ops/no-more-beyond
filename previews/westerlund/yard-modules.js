// Whole modules that the player saved from beaten ships: the list, repair, fit, sale, gift. A part of join-yard.js (its my.mods, my.fitted, my.sunk, my.sold). The plan: docs/tasks/westerlund-modules.md. No drawing
// An entry: { id, part, share, hurt, kg, level, fleet, from, mine, at }. at: a ship or a place, and the good `modules` there has the same kg. from: the wreck. mine: it was the own ship, so it teaches nothing
// It hears module.saved (join-salvage.js). It says module.new { id, part, share, about, from, at }, module.gone { id, part, how, to, worth }, module.filled (join-salvage.js puts it into a captured ship), module.studied { part, share, from, open } (join-research.js)
// how: sell, give, back, destroy, open, fit, lost. Money for a module is paid here. What a faction thinks of it is the work of the leaders
// Every number is a sample
import { PARTS } from './parts.js';
import { PRICE, work as hours } from './ship-yard.js';
import { Market, value } from './salvage.js';
import { scrap } from './rescue-data.js';
import { HULLS } from './intel-data.js';
import { welcome, room, TANK } from './game-me.js';
import { cls } from './game-map.js';
import { SEATS } from './ship-rules.js';
import { rel } from './game-core.js';
import { list, num, own, payee } from './join-safe.js';
export const YARD = ['capital', 'station'];       // kinds of places that have a yard
export const FOREIGN = 1.5;                       // a part of a better builder gives at most so much more than a usual one (the coordinator, 2026-12-23)
export const WHOLE = .1, BOARD = .8, KIT = .05, HANDS = 60, MANY = 60; // hurt under WHOLE can be fitted. On board people repair damage up to BOARD. KIT: kg of machine parts for a kg of module and all its damage. HANDS: hours of work in a day of a yard. MANY: entries at most
const GOOD = 'modules', sum = (l, f) => l.reduce((n, q) => n + f(q), 0), mark = ({ part, share, level, hurt, kg, fleet, from, mine }) => ({ part, share, level, hurt, kg, fleet, from, mine });
const me = (w) => { const s = w.ships[w.me.ship]; return s?.own === 'me' ? s : null; }, spot = (w, at) => (w.places[at] ? at : w.ships[at]?.at ?? null), port = (w) => { const at = me(w)?.at, P = w.places[at]; return P?.own && welcome(w, at) ? { at, P, f: P.own } : null; };
const work = (id) => (SEATS[id] ? hours(id) : HANDS); // a part that no builder of the player knows yet
const slip = (w) => { const H = port(w); return H && YARD.includes(H.P.kind) ? H : null; };
const market = (my) => Object.assign(new Market(), { sold: my.sold });
export const reach = (w, my) => { const s = me(w); return s?.at == null ? [] : my.mods.filter((m) => spot(w, m.at) === s.at && (w.places[m.at] ? !!port(w) : w.ships[m.at]?.own === 'me')); }; // what the player can touch now
const find = (w, my, id) => reach(w, my).find((m) => m.id === id) || null, NONE = { ok: false, why: 'This module is not here.' }, BUSY = { ok: false, why: 'First answer the ship in front of you.' };
// ---------- the list
export function add(w, my, x, at, m) { if (!x.make(at, GOOD, m.kg, 'module')) return null; const e = { id: ++my.last, ...mark(m), at }; my.mods.push(e); if (my.mods.length > MANY) { const l = [...my.mods].sort((a, b) => value(a) - value(b))[0]; drop(w, my, x, l, 'lost', null, value(l)); if (l === e) return null; } x.say('module.new', { id: e.id, part: e.part, share: e.share, about: e.fleet, from: e.from, at }); return e; }
function drop(w, my, x, m, how, to = null, worth = 0) { x.use(m.at, GOOD, Math.min(m.kg, w.ships[m.at]?.hold[GOOD] ?? w.places[m.at]?.store[GOOD] ?? 0), how); my.mods.splice(my.mods.indexOf(m), 1); x.say('module.gone', { id: m.id, part: m.part, how, to, worth: Math.round(worth) }); }
export function saved(w, my, x, e) {
  const at = e.ship ?? e.at, P = PARTS[e.part]; if (!P || P.kind === 'plate' || e.fleet === 'xft' || !(e.share > 0) || !(e.kg >= 0) || !(e.hurt >= 0 && e.hurt < 1)) return; const l = my.fitted[e.from] || [], i = l.findIndex((q) => q.part === e.part), old = i < 0 ? null : l.splice(i, 1)[0]; // it was saved before: its first wreck counts
  add(w, my, x, at, { part: e.part, share: e.share, hurt: e.hurt, kg: e.kg, level: Math.min(FOREIGN, old?.level ?? (my.sunk.includes(e.from) ? 1 : e.level || 1)), fleet: old?.fleet ?? e.fleet, from: old?.from ?? e.from, mine: old?.mine ?? my.sunk.includes(e.from) });
}
// the kg and the entries agree each day. What is lost: the lightest first
export function tally(w, my, x) {
  for (const m of [...my.mods]) if (!w.ships[m.at] && !w.places[m.at] || w.ships[m.at] && w.ships[m.at].own !== 'me' && w.ships[m.at].state !== 'wreck') drop(w, my, x, m, 'lost', w.ships[m.at]?.own ?? null, value(m));
  for (const at of new Set([...my.mods.map((m) => m.at), ...Object.keys(w.places).filter((p) => w.places[p].store?.[GOOD]), ...Object.keys(w.ships).filter((q) => w.ships[q].own === 'me' && w.ships[q].hold[GOOD])])) { const kg = (w.ships[at]?.hold ?? w.places[at].store)[GOOD] || 0, l = my.mods.filter((m) => m.at === at).sort((a, b) => a.kg - b.kg); let n = sum(l, (m) => m.kg); while (l.length && n > kg + 1) { if (n - kg < .1 * l[0].kg) { l[0].kg -= n - kg; n = kg; break; } /* a few kg are only small things from it */ const m = l.shift(); n -= m.kg; my.mods.splice(my.mods.indexOf(m), 1); x.say('module.gone', { id: m.id, part: m.part, how: 'lost', to: null, worth: Math.round(value(m)) }); } if (kg > n + 1) x.use(at, GOOD, kg - n, 'no module'); }
  for (const s in my.fitted) if (!w.ships[s] || w.ships[s].own !== 'me' && w.ships[s].state !== 'wreck' || !my.fitted[s].length) delete my.fitted[s]; my.sunk = my.sunk.filter((s) => w.ships[s] && w.ships[s].state !== 'fit');
}
export function shut(w, my, x, p) { if (w.places[p]?.own && rel(w, 'me', w.places[p].own) !== 'war') return; for (const m of my.mods.filter((q) => q.at === p)) drop(w, my, x, m, 'lost', w.places[p]?.own ?? null, value(m)); }
// ---------- a design takes its new parts from the list first. One part of a design is a share of 1: equal parts of one level add up, the lowest id first
const pool = (w, my) => reach(w, my).filter((m) => m.hurt < WHOLE && port(w)), key = (m) => `${m.part}|${m.level}`;
export function stock(w, my) { const o = new Map(), n = new Map(); for (const m of pool(w, my)) n.set(key(m), (n.get(key(m)) || 0) + m.share); for (const [k, s] of n) { const id = k.split('|')[0]; o.set(id, (o.get(id) || 0) + Math.floor(s + 1e-9)); } return o; }
export const worn = (my, ship) => { const o = new Map(); for (const m of my.fitted[ship] || []) o.set(m.part, (o.get(m.part) || 0) + 1); return o; };
function cut(w, my, x, m, share) { const kg = m.kg * share / m.share, e = { ...mark(m), share, kg }; if (share > m.share - 1e-9) { drop(w, my, x, m, 'fit', null, value(m)); return e; } x.use(m.at, GOOD, kg, 'fit'); m.share -= share; m.kg -= kg; return e; }
// used: { part: how many }. Gives the marks of the fitted parts
export function take(w, my, x, used) {
  const out = []; for (const id in used) for (let k = 0; k < used[id]; k++) { const l = pool(w, my).filter((m) => m.part === id), lv = [...new Set(l.map((m) => m.level))].sort((a, b) => b - a).find((v) => sum(l.filter((m) => m.level === v), (m) => m.share) > 1 - 1e-9); let left = 1; const got = []; for (const m of l.filter((q) => q.level === lv).sort((a, b) => a.id - b.id)) { if (left < 1e-9) break; const s = Math.min(left, m.share); got.push(cut(w, my, x, m, s)); left -= s; } if (got.length) out.push({ ...got[0], share: 1, kg: sum(got, (q) => q.kg), hurt: sum(got, (q) => q.hurt * q.share) }); }
  return out;
}
// the marked parts that a refit took out come back to the list, where the ship lies
export function loose(w, my, x, ship, out) { const l = my.fitted[ship] || []; for (const id in out) for (let k = 0; k < out[id]; k++) { const i = l.findIndex((m) => m.part === id); if (i >= 0) add(w, my, x, w.ships[ship].at, l.splice(i, 1)[0]); } }
export const lift = (my, ship, q) => { const l = [...(my.fitted[ship] || [])]; if (!l.length || !q) return q; return { ...q, parts: q.parts.map((p) => { const i = l.findIndex((m) => m.part === p.part); return i < 0 ? p : { ...p, level: (p.level || 1) * l.splice(i, 1)[0].level }; }) }; }; // for the fight
// ---------- repair. In a yard: credits and machine parts of the place. On board: machine parts of the hold, and two times the days
export function repairs(w, my, m) { const H = slip(w), P = PARTS[m.part], parts = Math.ceil(m.kg * m.hurt * KIT), days = Math.max(1, Math.ceil(work(m.part) * m.share * m.hurt / HANDS)); return m.hurt < 1e-3 ? { ok: false, why: 'It is whole.' } : H ? { ok: true, credits: Math.ceil(P.cost * m.share * m.hurt * PRICE.mend), parts, days, at: H.at, f: H.f } : m.hurt > BOARD ? { ok: false, why: 'It is too damaged for your people. Bring it to a yard.' } : { ok: true, credits: 0, parts, days: days * 2, at: w.me.ship, f: null }; }
const price = (w, my, m, H) => market(my).quote(m, H.at, w.day), sure = (w) => (w.sys.me?.meet ? BUSY : null), hands = (w) => (me(w)?.crew > 0 ? null : { ok: false, why: 'You have no people for this.' });
export const acts = {
  mend(w, my, x, { id } = {}) { const no = sure(w) || hands(w), m = find(w, my, id); if (no || !m) return no || NONE; const q = repairs(w, my, m); if (!q.ok) return q; if ((w.money.me || 0) < q.credits) return { ok: false, why: `The yard asks for ${q.credits} credits.` }; if (!x.use(q.at, 'parts', q.parts, 'module')) return { ok: false, why: q.f ? 'The port has too few machine parts now.' : `Your people need ${q.parts} kg of machine parts in your hold.` }; if (q.credits) x.pay('me', payee(w, q.at), q.credits, 'module'); m.hurt = 0; return { ok: true, credits: -q.credits, kg: q.parts, days: q.days }; },
  // from ship to ship, or between a ship and the port
  carry(w, my, x, { id, to } = {}) { const no = sure(w), m = find(w, my, id), s = me(w); if (no || !m) return no || NONE; if (to === m.at) return { ok: false, why: 'It is there already.' }; const S = own(w.ships, to), P = own(w.places, to); if (!(S && S.own === 'me' && S.state === 'fit' && S.at === s.at) && !(P && to === port(w)?.at)) return { ok: false, why: 'It cannot go there.' }; if (S && room(S) < m.kg) return { ok: false, why: `It weighs ${Math.ceil(m.kg / 1000)} t. That is too heavy for the hold.` }; if (!x.move(m.at, to, GOOD, m.kg)) return NONE; m.at = to; return { ok: true, kg: m.kg }; },
  // into an empty place of a captured ship. join-salvage.js keeps what that ship has
  fill(w, my, x, { ship, id, place } = {}) { const no = sure(w), m = find(w, my, id), H = port(w), S = own(w.ships, ship), p = HULLS[S?.hull]?.parts[place]; if (no || !m) return no || NONE; if (!H || S?.at !== H.at) return { ok: false, why: 'Both must be in a port that lets you in.' }; if (m.hurt >= WHOLE) return { ok: false, why: 'First repair it.' }; if (!p || !x.ask('salvage', 'fits', { ship, place, part: m.part, share: m.share })) return { ok: false, why: 'It does not fit there.' }; const e = cut(w, my, x, m, Math.min(p.share, m.share)); (my.fitted[ship] ??= []).push(e); x.say('module.filled', { ship, place, part: e.part, share: e.share, hurt: e.hurt, kg: e.kg }); return { ok: true, days: Math.max(1, Math.ceil(work(m.part) * e.share / HANDS)) }; },
  // open: it is taken apart, and more is learned
  study(w, my, x, { id, open = false } = {}) { const no = sure(w) || hands(w), m = find(w, my, id); if (no || !m) return no || NONE; const t = x.ask('research', 'teaches', m); if (!open && !(t?.study > 0)) return { ok: false, why: t?.why || 'Nobody here can learn from it.' }; x.say('module.studied', { part: m.part, share: m.share, from: m.from, mine: m.mine, open: !!open }); const days = t?.days ?? 5; if (!open) return { ok: true, days, learned: t.study };
    const g = scrap(m.part, m.kg), k = 1 - m.hurt * .5; drop(w, my, x, m, 'open'); for (const q in g) { const s = me(w), n = Math.floor(Math.min(g[q] * k, q === 'nevenite' ? Math.max(0, TANK[cls(s)] - (s.hold.nevenite || 0)) : room(s))); if (n > 0) x.make(w.me.ship, q, n, 'module'); } return { ok: true, days, learned: t?.open || 0 }; },
  trade(w, my, x, { id } = {}) { const no = sure(w), m = find(w, my, id), H = port(w); if (no || !m) return no || NONE; if (!H || H.f === 'me') return { ok: false, why: 'Nobody buys it here.' }; const cr = Math.round(price(w, my, m, H)); if (!x.pay(H.f, 'me', cr, 'module')) return { ok: false, why: 'They have no money now.' }; const M = market(my); M.part(m, H.at, w.day); my.sold = M.sold; drop(w, my, x, m, 'sell', H.f, cr); return { ok: true, credits: cr }; },
  hand(w, my, x, { id } = {}) { const no = sure(w), m = find(w, my, id), H = port(w); if (no || !m) return no || NONE; if (!H || H.f === 'me') return { ok: false, why: 'Nobody takes it here.' }; const how = m.fleet === H.f ? 'back' : 'give'; drop(w, my, x, m, how, H.f, value(m)); return { ok: true, how, to: H.f }; },
  destroy(w, my, x, { id } = {}) { const no = sure(w), m = find(w, my, id); if (no || !m) return no || NONE; drop(w, my, x, m, 'destroy', null, value(m)); return { ok: true }; },
};
// what the player can do with this one now, and what comes of it
export function choices(w, my, { id }, x) {
  const m = find(w, my, id); if (!m) return null; const H0 = port(w), H = H0?.f === 'me' ? null : H0, P = PARTS[m.part], t = x.ask('research', 'teaches', m), q = repairs(w, my, m), o = (what, why, more = {}) => ({ what, ok: !why, why: why || '', ...more });
  return [o('mend', q.why, q.ok ? { credits: q.credits, kg: q.parts, days: q.days } : {}), o('fit', m.hurt >= WHOLE ? 'First repair it.' : !H0 ? 'Only in a port.' : '', { over: P.over || 0 }), o('study', t?.study > 0 ? '' : t?.why || 'Nobody here can learn from it.', { days: t?.days ?? 5, learned: t?.study || 0 }), o('open', '', { days: t?.days ?? 5, learned: t?.open || 0 }), o('trade', H ? '' : 'Nobody buys it here.', H ? { credits: Math.round(price(w, my, m, H)), to: H.f } : {}), o('hand', H ? '' : 'Nobody takes it here.', H ? { to: H.f, back: m.fleet === H.f, worth: Math.round(value(m)) } : {}), o('destroy', '')];
}
// an order that nobody finishes: the modules go into the hold of the ship when there is room, else they are lost with the yard
export function undo(w, my, x, j, sunk = false) { for (const m of j.set || []) { const S = w.ships[j.ship]; if (!sunk && S?.own === 'me' && room(S) >= m.kg) add(w, my, x, j.ship, m); else x.say('module.gone', { id: 0, part: m.part, how: 'lost', to: w.places[j.at]?.own ?? null, worth: Math.round(value(m)) }); } }
// a ship is sold: each part goes to the same few buyers as a module, so the price falls in the same way
export function worthOf(w, my, x, at, parts, wear) { const K = market({ sold: { ...my.sold } }); /* a copy: a sale that is refused changes nothing */ let cr = 0; for (const [id] of parts) cr += K.part({ part: id, share: 1, hurt: wear, kg: PARTS[id].mass * 1000 }, at, w.day); return { cr: Math.round(cr), done: () => { my.sold = K.sold; } }; }
export const holds = (my, at) => my.mods.some((m) => m.at === at);
// fills: the empty places of the other ships of the player in this port that this module can take · mend, sell: what it costs and brings here, null when nobody does it here
export const view = (w, my) => { const H = port(w), near = H ? Object.keys(w.ships).filter((s) => w.ships[s].own === 'me' && w.ships[s].at === H.at && s !== w.me.ship && w.ships[s].gone?.length && HULLS[w.ships[s].hull]) : []; return reach(w, my).slice(0, MANY).map((m) => { const q = repairs(w, my, m); return { ...m, name: PARTS[m.part].name, tier: PARTS[m.part].tier, mend: q.ok ? { credits: q.credits, kg: q.parts, days: q.days } : null, sell: H && H.f !== 'me' ? Math.round(price(w, my, m, H)) : null, fills: near.flatMap((s) => w.ships[s].gone.filter((i) => HULLS[w.ships[s].hull].parts[i]?.part === m.part).slice(0, 1).map((i) => ({ ship: s, name: w.ships[s].name || HULLS[w.ships[s].hull].name, place: i }))) }; }); };
// a damaged save
const fine = (m) => { const P = own(PARTS, m.part); return P && m.share > 0 && m.share < 1000 && Number.isFinite(m.kg) && m.kg >= 0 && m.kg < 1e12 && Number.isFinite(m.hurt) && m.hurt >= 0 && m.hurt < 1 && typeof m.fleet === 'string' && typeof m.from === 'string'; }, put = (m) => ({ ...mark(m), level: num(m.level, .1, FOREIGN, 1), mine: !!m.mine });
export const marks = (l) => list(l).filter(fine).map(put), counts = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([id, n]) => own(PARTS, id) && Number.isInteger(n) && n > 0 && n < 1000));
export function repair(w, my) {
  const ids = new Set();
  my.mods = list(my.mods).filter((m) => fine(m) && Number.isInteger(m.id) && m.id > 0 && !ids.has(m.id) && ids.add(m.id) && (own(w.ships, m.at) || own(w.places, m.at))).map((m) => ({ id: m.id, ...put(m), at: m.at })); my.last = Math.max(num(my.last, 0, 1e12, 0), 0, ...my.mods.map((m) => m.id));
  my.fitted = Object.fromEntries(Object.entries(my.fitted && typeof my.fitted === 'object' ? my.fitted : {}).filter(([s, l]) => own(w.ships, s) && Array.isArray(l)).map(([s, l]) => [s, marks(l)])); my.sunk = (Array.isArray(my.sunk) ? my.sunk : []).filter((s) => own(w.ships, s));
  my.sold = Object.fromEntries(Object.entries(my.sold && typeof my.sold === 'object' ? my.sold : {}).filter(([, q]) => q && Number.isFinite(q.n) && q.n >= 0 && Number.isFinite(q.day)).map(([k, q]) => [k, { n: q.n, day: q.day }]));
}
