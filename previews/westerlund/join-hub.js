// The ship hub in the one world: where everybody on the player's ship is, how well each module works with them, and what a move would change. No state of its own, no drawing. Contract: docs/tasks/westerlund-world.md
// It reads the design (join-yard.js) and the people (join-crew.js). A move itself is the act `post` of the crew system, everybody back to the automatic choice is its act `assign`
//   view().hub            null, or { ship: { id, name, state, wear, hold }, design: text, at: { person id: key }, work: { key: { n, need, speed, waste, risk } } }
//   ask('hub', 'plan', { moves: [[person id, key], ...] })     the same { at, work } after these moves, or { why }. It changes nothing
import { Crew } from './people.js';
import { Player } from './deeds.js';
import { work, assign, frame, SETTLE } from './work.js';
import { designOf } from './join-yard.js';
import { save, toShip } from './ship-rules.js';
import { modulesOf, settle, allowed } from './hub-data.js';
const own = (w) => { const id = w.me.ship, S = w.ships[id], text = w.sys.crew?.crews?.[id]; return S?.own === 'me' && S.state !== 'wreck' && text && designOf(S) ? { id, S, d: designOf(S), c: Crew.load(text), posts: w.sys.crew.posts?.[id] || {} } : null; };
const persons = (c) => c.id.map((id, i) => ({ id, i, name: c.name(i), bed: Math.max(0, Math.ceil(c.out[i])), gone: c.out[i] < 0 })).filter((p) => !p.gone);
export function state(w, moves = []) {
  const q = own(w); if (!q) return null; const { c, d } = q, mods = modulesOf(d), P = persons(c), player = w.sys.crew.player ? new Player(structuredClone(w.sys.crew.player)) : null, ship = toShip(d), o = { player, ship }, posts = { ...q.posts }, places = mods.filter((m) => m.room), now = settle(mods, P, assign(c, places, { ...o, posts }));
  for (const [id, key] of moves) { const why = allowed(mods, P, now, id, key, moves.length > 1); if (why) return { why }; if (posts[id]?.[0] !== key) posts[id] = [key, w.day]; }
  const at = moves.length ? settle(mods, P, assign(c, places, { ...o, posts })) : now, F = frame(c, o), fresh = new Set(Object.keys(posts).filter((id) => w.day - posts[id][1] < SETTLE).map(Number)), by = {}; for (const p of P) (by[at.get(p.id)] ??= []).push(p.i);
  return { at: Object.fromEntries(at), work: Object.fromEntries(places.map((m) => { const l = by[m.key] || [], { speed, waste, risk } = work(c, l, m.what, { need: m.need || m.room, place: m.place, hands: m.hands, fresh, F }); return [m.key, { n: l.length, need: m.need, speed, waste, risk }]; })) };
}
export default {
  id: 'hub', v: 1, up: {}, after: ['crew', 'yard'], every: 0, start: () => ({}), step() {},
  asks: { plan: (w, my, { moves = [] } = {}) => state(w, moves) },
  view(w) { const q = own(w); if (!q) return null; const { S } = q; return { ship: { id: q.id, name: S.name || q.d.name, state: S.state, wear: S.wear || 0, hold: { ...S.hold } }, design: save(q.d), ...state(w) }; },
};
