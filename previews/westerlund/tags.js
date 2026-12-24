// Tags: one short list of words that describes everything in the game, and the search over them. Hand-made quests and generated quests both use this file. No three.js here.
// A tag is `group:value`. A thing in the world is { id, name, model?, faction?, place?, tags: [...], hidden?: [...], live?: { add: [...], drop: [...] } }.
//   tags    what it is. Models: content.js (written by tag-models.mjs). Places: the generator. By hand: TOLD in tag-models.mjs
//   live    what happened to it in this game. drop takes a tag away, or a whole group with `can:*`
//   hidden  true, but the player does not know it. A search sees it; describe() and quest text do not
import { WORK_TAGS } from './demi-form.js'; // the words for the works of the Demiurges
import { PLACE_TAGS } from './space-gen.js'; // the words for places live with the generator that makes them
export const VOCAB = {
  kind: ['ship', 'suit', 'station', 'colony', 'place', 'gate', 'person'],
  faction: ['spc', 'exu', 'jsn', 'nmb', 'gfd', 'mma', 'cng', 'uic', 'asi', 'xft'],
  size: ['tiny', 'small', 'large', 'capital', 'sovereign', 'outpost', 'base', 'city', 'seat', 'normal', 'crescent'],
  role: ['patrol', 'cruiser', 'flagship', 'sovereign', 'gunboat', 'gunship', 'frigate', 'missiles', 'siege', 'freighter', 'trader', 'clan', 'carrier', 'salvage', 'tender', 'boarding', 'radiation', 'fighter', 'drones', 'attack', 'probe', 'shuttle', 'miner', 'tug', 'suit', 'port', 'yard', 'defense', 'home', 'unknown'],
  can: ['fight', 'carry', 'mine', 'tow', 'salvage', 'ferry', 'launch', 'scout', 'dock', 'trade', 'repair', 'board', 'build'],
  has: ['folder', 'habitat', 'crane', 'cutter', 'sensors', 'shield', 'bay', 'greenhouse', 'hangar', 'tether'],
  arms: ['rail', 'cannon', 'laser', 'beam', 'missiles', 'flak', 'rocks', 'unknown'],
  cargo: ['containers', 'hold'],
  goods: ['food', 'ore', 'parts', 'supplies', 'water', 'fuel', 'nevenite', 'xenotech', 'raremetal', 'gas', 'electronics', 'salvage'],
  job: ['captain', 'broker', 'officer', 'foreman', 'scholar', 'engineer', 'preacher', 'survivor', 'envoy', 'prisoner', 'specialist'],
  state: ['wreck', 'damaged', 'adrift', 'abandoned', 'besieged', 'hidden', 'building', 'intercepted', 'open', 'shut', 'stolen'],
  demi: ['ruin', 'gate', 'tech', 'mind'], // work of the Demiurges
  war: ['front'], hide: ['place'], // a place where ships of enemy factions are; a place where a ship can lie hidden
  mood: ['grand', 'homely'],
  story: ['relic', 'debt', 'family', 'faith', 'spoils', 'secret'],
};
for (const [g, l] of [...Object.entries(PLACE_TAGS), ...Object.entries(WORK_TAGS)]) VOCAB[g] = [...new Set([...(VOCAB[g] || []), ...l])];
const ALL = new Set(Object.entries(VOCAB).flatMap(([g, l]) => l.map((v) => `${g}:${v}`)));
export const known = (tag) => ALL.has(tag);
export const check = (tag) => { if (!ALL.has(tag)) throw new Error(`Unknown tag "${tag}". The list is VOCAB in tags.js.`); return tag; };

// what is true of a thing now
const covers = (p, tag) => p === tag || (p.endsWith(':*') && tag.startsWith(p.slice(0, -1)));
const still = new WeakMap(); // most things have no live part: one set for each list of tags. Do not change the set
export function now(thing) { if (!thing.live) { let s = still.get(thing.tags); if (!s) still.set(thing.tags, (s = new Set(thing.tags))); return s; } const { add = [], drop = [] } = thing.live; return new Set([...thing.tags.filter((t) => !drop.some((d) => covers(d, t))), ...add]); }
export const change = (thing, add = [], drop = []) => { add.forEach(check); drop.forEach((d) => d.endsWith(':*') ? VOCAB[d.slice(0, -2)] || check(d) : check(d)); const l = thing.live || { add: [], drop: [] }; return { ...thing, live: { add: [...new Set([...l.add.filter((t) => !drop.some((d) => covers(d, t))), ...add])], drop: [...new Set([...l.drop.filter((d) => !add.includes(d)), ...drop])] } }; };
export const wreck = (thing) => change(thing, ['state:wreck'], ['can:*', 'arms:*']); // a dead ship does nothing and shoots at nobody. What it has can still be taken
export const describe = (thing) => [...now(thing)].filter((t) => !(thing.hidden || []).some((h) => covers(h, t))).sort();

// A search: words with a space between them, and all of them must fit. a|b: one of these values. -word: must not fit. model:spc/R/role6 is one exact model.
// A wreck fits only a search that names a state, so no quest sends the player to talk to a dead ship.
const parsed = new Map();
export function parse(q) {
  let r = parsed.get(q); if (r) return r;
  r = q.trim().split(/\s+/).filter(Boolean).map((w) => { const no = w[0] === '-', [g, v] = (no ? w.slice(1) : w).split(/:(.*)/s); if (!v) throw new Error(`"${w}" is not group:value.`); return { no, g, any: g === 'model' ? [v] : v.split('|').map((x) => check(`${g}:${x}`)) }; });
  if (!r.length) throw new Error('Empty search.'); r.state = r.some((w) => w.g === 'state' && !w.no); parsed.set(q, r); return r;
}
export function fits(thing, q) { const w = parse(q), t = now(thing); return (w.state || !t.has('state:wreck')) && w.every(({ no, g, any }) => (g === 'model' ? any[0] === thing.model : any.some((x) => t.has(x))) !== no); }
export const find = (things, q) => things.filter((x) => fits(x, q));
