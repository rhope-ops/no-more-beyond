// The third difficulty test: battles against several types of ship (the Maintainer, 2026-12-30: "the difficulty test needs to add more ship types in battles in anticipation of squadron combat and fleet combat"). Four fights, always in this order: each type comes in a small fight first. Before each fight he reads which types are in it and what answers them. The rules of the types: lock-mix.js. Pure rules, no page
//   const c = new Mixed({ level, seed }); c.next → { n, id, types, list, how, seed, foe } or null   c.done({ won, … })   c.replay(id)   c.load(fights)   c.last(id)   c.togo
import { TYPES, mixOf } from './lock-mix.js';
export const BATTLES = { missiles: ['gunboat', 'missile', 'cruiser'], spinal: ['gunboat', 'gunship', 'siege'], five: ['gunboat', 'gunship', 'cruiser', 'missile', 'siege'], six: ['gunboat', 'gunboat', 'gunship', 'gunship', 'missile', 'siege'] }, ROUND = Object.keys(BATTLES), FOE = 'gfd';
// the two fights with three ships were too easy: he kept 57 and 90 percent of his hull (the Maintainer, 2026-12-30: "i said it was unfair because i still feel too strong"). So better people sit in them: a captain who presses (lock-styles.js), and crews who aim sooner. No hull and no harm more. Counted, 100 fights each with a hand like his: won 77 → 68 and 87 → 70, their shots in a minute 18 → 29 and 21 → 31. The fights with five and six ships stay as they are until he has played them with the warnings
export const CREWS = { missiles: { style: 'pressure', sharp: 1.3 }, spinal: { style: 'pressure', sharp: 1.3 } };
// what a type does, and what answers it. All of it is the right button
export const ANSWER = {
  gunboat: ['Fires one quick shot at a time.', 'Right click on time'],
  gunship: ['Fires three shots in a row, with uneven pauses.', 'Right click for each shot'],
  cruiser: ['Fires one heavy shot at a time.', 'Right click on time'],
  missile: ['Launches four missiles that follow your ship. They rattle, faster the nearer they are. A dodge does not stop them.', 'Hold right click. Decoys draw them away one by one'],
  siege: ['Charges a spinal gun that takes most of your hull. It growls while it charges, and gets loud when it aims.', 'Right click twice when it gets loud and the double crescent comes in'],
};
// the types of a battle, each once: { id, name, n, ships, does, answer }
export const typesOf = (l) => [...new Set(l)].map((id) => { const n = l.filter((x) => x === id).length; return { id, n, model: TYPES[id].model, name: TYPES[id].name, ships: TYPES[id].names.slice(0, n), does: ANSWER[id][0], answer: ANSWER[id][1] }; });
export const WAITS = 'The first shot waits until you do';
export class Mixed {
  constructor({ level = 'normal', seed = 1, tour = ROUND } = {}) { this.level = level; this.seed = seed; this.tour = tour; this.fights = []; this.left = [...tour]; this.plan(); }
  plan() { const id = this.left[0], l = BATTLES[id]; this.now = l ? { n: l.length, what: 'mixed', id, types: typesOf(l).map((t) => (t.id === 'siege' && !this.knows ? { ...t, answer: `${t.answer}. ${WAITS}` } : t)), list: mixOf(l), foe: FOE, seed: this.seed * 31 + 1 + ROUND.indexOf(id) * 7 + 101 * this.tries(id), how: { each: true, cross: true, falls: true, holds: this.level, learns: !this.knows /* the first spinal shot waits for him (lock-mix.js) */, ...CREWS[id] } } : null; }
  get next() { return this.now; }
  get knows() { return this.fights.some((q) => q.spinal?.some((x) => x[0] === 'evaded')); }
  get togo() { return this.left.length; }
  tries(id) { return this.fights.filter((q) => q.id === id).length; }
  last(id) { return this.fights.findLast((q) => q.id === id) || null; }
  done(r) { const { n, what, id, seed } = this.now, q = { ...r, n, what, id, seed }; this.fights.push(q); this.left.shift(); this.plan(); return q; }
  says(word) { const q = this.fights.at(-1); if (q) q.word = word; }
  replay(id) { this.left = [id]; this.plan(); }
  load(l) { this.fights = l; this.left = this.tour.filter((id) => !this.tries(id)); this.plan(); return this; }
}
