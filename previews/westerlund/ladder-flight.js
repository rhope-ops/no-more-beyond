// The fourth difficulty test: ships that fly, get behind each other and have pilots of different levels (the Maintainer, 2026-12-30: "plan another diff test where enemy ships begin flanking and trying to get behind the player … the player tries to shake its flankers while keeping on its target"). Five fights, always in this order, and one more with six ships for whoever wants it. The rules: lock-wings.js, the repairs: lock-crew.js. Pure rules, no page
//   const c = new Flight({ level, seed }); c.next → { n, id, types, list, how, seed, foe } or null   c.done, c.says, c.replay, c.load, c.last, c.togo: as in ladder-mixed.js
// The levels of the pilots stay hidden until the results: after a fight he says which pilot was the best
import { Mixed } from './ladder-mixed.js';
export const CLASSES = {
  gunboat: ['escort', 'Lictor', { model: 'gfdRrole1', len: 166 }], gunship: ['escort', 'Bailiff', { model: 'gfdRrole2', len: 168 }],
  cruiser: ['cruiser', 'Praetorian', { model: 'gfdAship2', len: 599 }], flagship: ['cruiser', 'Ultimatum', { model: 'gfdRrole8', len: 1394 }], gunboat2: ['escort', 'Cavalier', { model: 'gfdRrole1', len: 166 }], gunship2: ['escort', 'Emissary', { model: 'gfdRrole2', len: 168 }] };
export const KINDS = { gunboat: 'Gunboat', gunship: 'Gunship', cruiser: 'Cruiser', flagship: 'Flagship' };
// one ship of a fight: its class, what it does, the level of its whole crew, and what is different on one post
const ship = (c, does, level, more = {}) => ({ c, does, level, ...more }), ESCORT = ['watch', 'Tranquility', -38];
export const FLIGHTS = {
  runner: { l: [ship('cruiser', 'runs', 4)] },
  tail: { l: [ship('cruiser', 'runs', 4), ship('gunboat', 'flanks', 7)] },
  screen: { l: [ship('cruiser', 'runs', 5), ship('gunboat', 'flanks', 8), ship('gunship', 'flanks', 3)], wing: [ESCORT] },
  captain: { l: [ship('flagship', 'attack', 3, { leads: true, post: { captain: 8 } }), ship('cruiser', 'attack', 3), ship('gunboat', 'flanks', 2), ship('gunship', 'flanks', 4)], wing: [ESCORT] },
  elite: { l: [ship('cruiser', 'attack', 9, { leads: true }), ship('gunboat', 'flanks', 10)] },
  six: { l: [ship('flagship', 'attack', 4, { leads: true, post: { captain: 6 } }), ship('cruiser', 'runs', 5), ship('gunboat', 'flanks', 7), ship('gunship', 'flanks', 4), ship('gunboat2', 'flanks', 3), ship('gunship2', 'attack', 3)], wing: [ESCORT, ['watch', 'Kourou', 34]] } };
export const TOUR = ['runner', 'tail', 'screen', 'elite', 'captain'] /* the hardest one last */, EXTRA = 'six';
// what he reads before a fight
export const DOES = { runs: ['Runs from you and breaks hard to one side.', 'Hold W to close in, and keep your cursor on it'], flanks: ['Flies round you to your stern. From there it aims faster and hits your engines.', 'A or D breaks its aim. Dodge its shots as always'], attack: ['Keeps its bow on you and fires.', 'Dodge, then fire'], leads: ['Its captain decides how the others attack. Without it they stop working together.', 'Destroy it early'], escort: ['Your escort. It covers your stern.', 'It fights by itself'] };
const named = (c) => KINDS[c.replace(/\d$/, '')];
export const rowsOf = (F) => { const l = [], put = (name, ships, [does, answer]) => { const was = l.find((r) => r.name === name && r.does === does); if (was) was.n++; else l.push({ n: 1, name, ships, does, answer }); }; for (const s of F.l) put(named(s.c), CLASSES[s.c][1], DOES[s.leads && F.l.length > 2 ? 'leads' : s.does]); for (const w of F.wing || []) put(w[1], w[1], DOES.escort); return l; };
export const listOf = (F) => F.l.map(({ c, ...more }) => { const [kind, name, K] = CLASSES[c]; return [kind, name, { ...K, ...more }]; });
// the pilots of a fight as he can name them, and the best of them
export const pilotsOf = (id) => FLIGHTS[id].l.map((s) => ({ ship: CLASSES[s.c][1], name: named(s.c), level: s.post?.pilot ?? s.level })), bestOf = (id) => [...pilotsOf(id)].sort((a, b) => b.level - a.level)[0];
export class Flight extends Mixed {
  get tour() { return TOUR; }
  plan() { const id = this.left[0], F = FLIGHTS[id]; this.now = F ? { n: F.l.length, what: 'flight', id, types: rowsOf(F), list: listOf(F), foe: 'gfd', seed: this.seed * 37 + 1 + Object.keys(FLIGHTS).indexOf(id) * 11 + 101 * this.tries(id), how: { each: true, cross: true, falls: true, holds: this.level, flies: true, soft: true, crews: true, ...(F.wing && { wing: F.wing }) } } : null; }
}
