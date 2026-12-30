// The fourth difficulty test: ships that fly, get behind each other and have pilots of different levels (the Maintainer, 2026-12-30: "plan another diff test where enemy ships begin flanking and trying to get behind the player … the player tries to shake its flankers while keeping on its target"). Five fights, always in this order, then four new ones with one new thing each (the Administrator, 2026-12-30: "more fights"), and one more with six ships for whoever wants it. The first five stay as they were, so his runs can be compared. The rules: lock-wings.js, the repairs: lock-crew.js. Pure rules, no page
//   const c = new Flight({ level, seed, only: true for the new ones alone }); c.next → { n, id, types, list, how, seed, foe } or null   c.done, c.says, c.replay, c.load, c.last, c.togo: as in ladder-mixed.js
// The levels of the pilots stay hidden until the results: after a fight he says which pilot was the best
import { ANSWER, Mixed, WAITS } from './ladder-mixed.js'; import { TYPES } from './lock-mix.js';
const typed = (type, name) => { const { kind, model, len, hull, harm, speed } = TYPES[type]; return [kind, name, { model, len, hull, harm, ...(speed && { speed }), type }]; };
export const CLASSES = {
  gunboat: ['escort', 'Lictor', { model: 'gfdRrole1', len: 166 }], gunship: ['escort', 'Bailiff', { model: 'gfdRrole2', len: 168 }],
  cruiser: ['cruiser', 'Praetorian', { model: 'gfdAship2', len: 599 }], flagship: ['cruiser', 'Ultimatum', { model: 'gfdRrole8', len: 1394 }], gunboat2: ['escort', 'Cavalier', { model: 'gfdRrole1', len: 166 }], gunship2: ['escort', 'Emissary', { model: 'gfdRrole2', len: 168 }],
  missile: typed('missile', 'Quaestor'), siege: typed('siege', 'Strategos') };
export const KINDS = { gunboat: 'Gunboat', gunship: 'Gunship', cruiser: 'Cruiser', flagship: 'Flagship', missile: 'Missile ship', siege: 'Siege ship' };
// one ship of a fight: its class, what it does, the level of its whole crew, and what is different on one post
const ship = (c, does, level, more = {}) => ({ c, does, level, ...more }), ESCORT = ['watch', 'Tranquility', -38];
export const FLIGHTS = {
  runner: { l: [ship('cruiser', 'runs', 4)] },
  tail: { l: [ship('cruiser', 'runs', 4), ship('gunboat', 'flanks', 7)] },
  screen: { l: [ship('cruiser', 'runs', 5), ship('gunboat', 'flanks', 8), ship('gunship', 'flanks', 3)], wing: [ESCORT] },
  captain: { l: [ship('flagship', 'attack', 3, { leads: true, post: { captain: 8 } }), ship('cruiser', 'attack', 3), ship('gunboat', 'flanks', 2), ship('gunship', 'flanks', 4)], wing: [ESCORT] },
  elite: { l: [ship('cruiser', 'attack', 9, { leads: true }), ship('gunboat', 'flanks', 10)] },
  // the new ones: missiles in a chase · a spinal gun while others come from behind · a pack that sits on his tail · all of it together
  rockets: { l: [ship('missile', 'runs', 6), ship('gunboat', 'flanks', 8)] },
  spinal: { l: [ship('siege', 'attack', 5, { leads: true, post: { captain: 7 } }), ship('gunboat', 'flanks', 7), ship('gunship', 'flanks', 4)], wing: [ESCORT] },
  pack: { l: [ship('gunboat', 'flanks', 8), ship('gunship', 'flanks', 5), ship('gunboat2', 'flanks', 3)] },
  all: { l: [ship('siege', 'attack', 3, { leads: true, post: { captain: 6 } }), ship('missile', 'runs', 4), ship('gunboat', 'flanks', 7), ship('gunship', 'flanks', 3)], wing: [ESCORT, ['watch', 'Kourou', 34]] },
  six: { l: [ship('flagship', 'attack', 4, { leads: true, post: { captain: 6 } }), ship('cruiser', 'runs', 5), ship('gunboat', 'flanks', 7), ship('gunship', 'flanks', 4), ship('gunboat2', 'flanks', 3), ship('gunship2', 'attack', 3)], wing: [ESCORT, ['watch', 'Kourou', 34]] } };
export const OLD = ['runner', 'tail', 'screen', 'elite', 'captain'] /* the hardest one last */, NEW = ['rockets', 'spinal', 'pack', 'all'], TOUR = [...OLD, ...NEW], EXTRA = 'six';
// what he reads before a fight
export const DOES = { runs: ['Runs from you and breaks hard to one side.', 'Hold W. Your engines burn, and you catch up. Heat stops them after a while'], flanks: ['Flies round you to your stern. From there it aims faster and hits your engines.', 'A or D breaks away. S brakes hard, and a close ship flies past you'], attack: ['Keeps its bow on you and fires.', 'Dodge, then fire'], leads: ['Its captain decides how the others attack. Without it they stop working together.', 'Destroy it early'], escort: ['Your escort. It covers your stern.', 'It fights by itself'] };
const named = (c) => KINDS[c.replace(/\d$/, '')];
export const rowsOf = (F) => { const l = [], put = (name, ships, model, [does, answer]) => { const was = l.find((r) => r.name === name && r.does === does); if (was) was.n++; else l.push({ n: 1, name, ships, model, does, answer }); }; for (const s of F.l) put(named(s.c), CLASSES[s.c][1], CLASSES[s.c][2].model, s.c === 'missile' || s.c === 'siege' ? [`${s.does === 'runs' ? 'Runs from you. ' : ''}${ANSWER[s.c][0]}`, ANSWER[s.c][1]] : DOES[s.leads && F.l.length > 2 ? 'leads' : s.does]); for (const w of F.wing || []) put(w[1], w[1], 'exuPship1', DOES.escort); return l; };
export const listOf = (F) => F.l.map(({ c, ...more }) => { const [kind, name, K] = CLASSES[c]; return [kind, name, { ...K, sort: named(c), ...more }]; });
// the pilots of a fight as he can name them, and the best of them
export const pilotsOf = (id) => FLIGHTS[id].l.map((s) => ({ ship: CLASSES[s.c][1], name: named(s.c), model: CLASSES[s.c][2].model, level: s.post?.pilot ?? s.level })), asksOf = (id) => { const l = pilotsOf(id); return l.length > 1 && new Set(l.map((p) => p.name)).size === l.length; } /* only when he can name each of them by its kind */, bestOf = (id) => [...pilotsOf(id)].sort((a, b) => b.level - a.level)[0];
const ORDER = [...OLD.slice(0, 3), 'captain', 'elite', EXTRA, ...NEW]; // the seeds of the first six stay as they were
export class Flight extends Mixed {
  constructor(o = {}) { super({ ...o, tour: o.only ? NEW : TOUR }); this.only = !!o.only; }
  plan() { const id = this.left[0], F = FLIGHTS[id]; this.now = F ? { n: F.l.length, what: 'flight', id, types: rowsOf(F).map((r) => (r.answer === ANSWER.siege[1] && !this.knows ? { ...r, answer: `${r.answer}. ${WAITS}` } : r)), list: listOf(F), foe: 'gfd', seed: this.seed * 37 + 1 + ORDER.indexOf(id) * 11 + 101 * this.tries(id), how: { each: true, cross: true, falls: true, holds: this.level, learns: !this.knows, flies: true, soft: true, crews: true, ...(F.wing && { wing: F.wing }) } } : null; }
}
