// The ship hub in the one world: where everybody on the player's ship is, how well each module works with them, and what a move would change. No state of its own, no drawing. Contract: docs/tasks/westerlund-world.md
// It reads the design (join-yard.js) and the people (join-crew.js). A move itself is the act `post` of the crew system, everybody back to the automatic choice is its act `assign`
//   view().hub            null, or { ship: { id, name, state, wear, hold }, design: text, at: { person id: key }, on: [ids of all with a station], work: { key: { n, need, speed, waste, risk, damage, stock } } }. n: people with a station there. damage: 0 whole to 1 broken, of this part (join-fight.js). stock: 0 to 1, what lies in it now; no field for a module that stores nothing. Who is only off watch there is in `at`, not in n
//   moveAll(ask, act, moves)   checks all moves first, then does them: so half a swap is not possible
//   ask('hub', 'plan', { moves: [[person id, key], ...] })     the same { at, work } after these moves, or { why }. It changes nothing
import { Crew } from './people.js';
import { Player } from './deeds.js';
import { work, assign, frame, SETTLE } from './work.js';
import { designOf } from './join-yard.js'; import { read } from './crew-read.js';
import { save, toShip } from './ship-rules.js';
import { PARTS } from './parts.js';
import { modulesOf, settle, allowed } from './hub-data.js';
import damage from './join-fight.js';
import supply, { tankOf } from './join-supply.js';
import { room } from './game-me.js';
// the state of each module as the other systems know it: { hurt: [by part number], stock(module) }. Heat outside of a fight is known to nobody, so it is not here
function facts(w) {
  const S = w.ships[w.me.ship], hurt = []; if (w.sys.damage) for (const p of damage.view(w, w.sys.damage).parts) hurt[p.i] = p.hurt; const v = w.sys.supply ? supply.view(w, w.sys.supply) : null, of = (g) => v?.stores?.find((s) => s.id === g)?.share, am = (g) => (v?.ammo?.[g]?.full ? Math.min(1, v.ammo[g].n / v.ammo[g].full) : undefined);
  const STOCK = { tank: () => of('fuel'), reactor: () => of('gas'), missiles: () => am('missiles'), crew: () => of('food'), gun: (m) => (PARTS[m.id].arm === 'rail' ? am('slugs') : undefined), cargo: () => { const T = tankOf(S), load = Object.entries(S.hold).reduce((n, [g, kg]) => n + (g === 'nevenite' ? 0 : Math.max(0, kg - (T[g] || 0))), 0) /* what the tanks do not hold, as in room() */, all = load + Math.max(0, room(S)); return all > 0 ? load / all : 0; } };
  return { hurt, stock: (m) => STOCK[m.kind]?.(m) };
}
const own = (w) => { const id = w.me.ship, S = w.ships[id], text = w.sys.crew?.crews?.[id]; return S?.own === 'me' && S.state !== 'wreck' && text && designOf(S) ? { id, S, d: designOf(S), c: Crew.load(text), posts: w.sys.crew.posts?.[id] || {} } : null; };
const persons = (c) => c.id.map((id, i) => ({ id, i, name: c.name(i), kind: c.who(i).kind, bed: Math.max(0, Math.ceil(c.out[i])), gone: c.out[i] < 0 })).filter((p) => !p.gone);
export async function moveAll(ask, act, moves) { const r = await ask('hub', 'plan', { moves }); if (!r || r.why) return { ok: false, why: r?.why || 'You have no ship.' }; for (const [id, to] of moves) { const a = await act('crew', 'post', { id, to }); if (!a.ok) return a; } return { ok: true }; }
export function planWork(w, moves = []) {
  const q = own(w); if (!q) return null; if (moves.length && q.S.state === 'yard') return { why: 'Your ship is in the yard. People can move when the work is done.' }; const { c, d } = q, mods = modulesOf(d), P = persons(c), player = w.sys.crew.player ? new Player(JSON.parse(JSON.stringify(w.sys.crew.player))) : null, ship = toShip(d), o = { player, ship }, posts = { ...q.posts }, places = mods.filter((m) => m.room), seats = () => { const l = assign(c, places, { ...o, posts }); return [l, settle(mods, P, l)]; }; let [stations, at] = seats();
  for (const [id, key] of moves) { const why = allowed(mods, P, at, id, key, moves.length > 1); if (why) return { why }; if (posts[id]?.[0] !== key) posts[id] = [key, w.day]; }
  if (moves.length) [stations, at] = seats(); const F = frame(c, o), fresh = new Set(Object.keys(posts).filter((id) => w.day - posts[id][1] < SETTLE).map(Number)), by = {}; for (const p of P) if (!p.bed && stations[p.id] === at.get(p.id)) (by[at.get(p.id)] ??= []).push(p.i); // who is off watch does no work there
  return { at: Object.fromEntries(at), on: P.filter((p) => !p.bed && stations[p.id] === at.get(p.id)).map((p) => p.id), work: Object.fromEntries(places.map((m) => { const l = by[m.key] || [], { good, speed, waste, risk } = work(c, l, m.what, { need: m.need || m.room, place: m.place, hands: m.hands, fresh, F }); return [m.key, { n: l.length, need: m.need, good, speed, waste, risk }]; })), places, words: () => { const job = {}; for (const m of places) { const l = by[m.key] || [], seats = Math.max(1, Math.round(m.need || m.room)); for (const i of l) job[i] = { what: m.what, place: m.place, mates: l, seats, F, fresh: fresh.has(c.id[i]) }; } return Object.fromEntries(P.map((p) => { const R = read(c, p.i, { post: job[p.i] || null, ship: F.mates }); return [p.id, { works: R.works, obeys: R.obeys, why: [...R.why.works, ...R.why.obeys].map((q) => q.say) }]; })); } };
}
export function state(w, moves = [], words = false) {
  const p = planWork(w, moves); if (!p || p.why) return p; const now = facts(w);
  return { at: p.at, on: p.on, ...(words && { words: p.words() }), work: Object.fromEntries(p.places.map((m) => [m.key, { ...p.work[m.key], damage: now.hurt[m.i] || 0, ...((s) => Number.isFinite(s) && { stock: s })(now.stock(m)) }])) };
}
export default {
  id: 'hub', v: 1, up: {}, after: ['crew', 'yard'], every: 0, start: () => ({}), step() {},
  asks: { plan: (w, my, { moves = [] } = {}) => state(w, moves), work: (w, my, { moves = [] } = {}) => { const p = planWork(w, moves); return p && !p.why ? p.work : null; } },
  view(w) { const q = own(w); if (!q) return null; const { S } = q; return { ship: { id: q.id, name: S.name || q.d.name, state: S.state, wear: S.wear || 0, hold: { ...S.hold } }, design: save(q.d), ...state(w, [], true) }; },
};
