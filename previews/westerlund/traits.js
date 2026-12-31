// What makes a person: traits, rarity, story. Pure. All of it follows from the number of the person, so it costs no storage and stays the same everywhere.
//   person('spc', 'head/3', { family: 'Halloran' })  ->  { name, kind, traits: ['bold', ...], rare: 'expert' }      the same key gives the same person
// Every number is a sample. Decided (the Administrator, 2026-12-23): 1 to 3 traits, most with a good and a bad side, some show only after service. Four ranks of rarity, about 1 in 1,000 is legendary
import { hash, dice, nameOf, KIND, RARE } from './people.js';
import { STAFF } from './doctrine.js';
// what a trait changes: skill: { department: steps }, all: steps everywhere, learn, wage, heal, span: times. mood: steps of the own mood, near: steps of mood for the others of the department. events: times, how much deaths and victories weigh. loyal: how much lower the mood must fall before this one leaves or joins a mutiny
export const TRAITS = {
  steady: { good: 'Bad news does not shake them', bad: 'Learns slowly', events: .5, learn: .85 }, curious: { good: 'Learns fast', bad: 'Bored on board', learn: 1.25, mood: -4 },
  proud: { good: 'Does the work well', bad: 'Leaves early when treated badly', all: .4, loyal: -6 }, greedy: { good: 'Works well for good pay', bad: 'Wants more pay', all: .4, wage: 1.3 },
  loyal: { good: 'Stays in bad times', bad: 'Never looks for a better way, learns slowly', loyal: 12, learn: .9 }, hot: { good: 'Strong in a fight on board', bad: 'Takes everything to heart', skill: { marines: 1 }, events: 1.6 },
  careful: { good: 'Repairs well', bad: 'Slow to aim', skill: { control: .8, engineering: .5, gunnery: -.6 } }, bold: { good: 'Quick at the guns and at the helm', bad: 'Hurts themselves, heals slowly', skill: { gunnery: .5, helm: .5 }, heal: .75 },
  kind: { good: 'The others like to work with them', bad: 'Deaths weigh more', near: 3, events: 1.4 }, cold: { good: 'Deaths do not weigh on them', bad: 'The others keep away', near: -3, events: .3 },
  frugal: { good: 'Needs less pay', bad: 'Saves at the wrong place', wage: .8, all: -.3 }, homesick: { good: 'Keeps the job, because somebody at home needs the pay', bad: 'Never quite happy', loyal: 5, mood: -5 },
  old: { good: 'Has seen it all', bad: 'Heals and learns slowly', all: .7, heal: .7, learn: .6 }, young: { good: 'Learns fast and heals fast', bad: 'Makes mistakes', learn: 1.3, heal: 1.3, all: -.5 },
  tinkerer: { good: 'Makes old parts run', bad: 'Slow to follow orders', skill: { engineering: .8, deck: .4, command: -.6 } }, marksman: { good: 'A very good eye', bad: 'No interest in anything else', skill: { gunnery: 1, sensors: .5, deck: -.8, medical: -.8 } },
  'born-leader': { good: 'Can lead more people', bad: 'Wants more pay', span: 1.3, wage: 1.25 }, loner: { good: 'Works well alone', bad: 'Leads few people', all: .4, span: .7 },
  honest: { good: 'Says what is wrong, and stays', bad: 'Says it to everybody', loyal: 6, near: -1 }, schemer: { good: 'Good at talks and signals', bad: 'First to join a mutiny', skill: { command: .6, sensors: .6 }, loyal: -10 },
  devout: { good: 'Calm in danger', bad: 'Cares more about what is right', events: .7, values: 2 }, joker: { good: 'Keeps the others happy', bad: 'Does the work less well', near: 4, all: -.4 },
  stubborn: { good: 'Never gives up a repair', bad: 'Never gives up a grudge', skill: { control: .6 }, loyal: -4 }, dreamer: { good: 'Sees what others miss', bad: 'Forgets the rest', skill: { sensors: 1, engineering: -.6 } },
};
export const IDS = Object.keys(TRAITS), NEVER = [['kind', 'cold'], ['bold', 'careful'], ['old', 'young'], ['loyal', 'schemer'], ['honest', 'schemer'], ['greedy', 'frugal'], ['born-leader', 'loner'], ['steady', 'hot'], ['homesick', 'loner']];
export const SHOWS = 180; // days of service until a hidden trait shows
const clash = (a, b) => NEVER.some(([x, y]) => x === a && y === b || x === b && y === a);
export function traitsOf(id) { const r = dice(hash(id, 11)), n = r() < .3 ? 1 : r() < .65 ? 2 : 3, l = []; while (l.length < n) { const t = IDS[Math.floor(r() * IDS.length)]; if (!l.includes(t) && !l.some((q) => clash(q, t))) l.push(t); } return { all: l, hidden: l.length > 1 && r() < .45 ? l.at(-1) : null }; }
export const known = (id, days) => { const { all, hidden } = traitsOf(id); return days >= SHOWS ? all : all.filter((t) => t !== hidden); }; // what the player can read. A hidden trait works from the first day
const memo = new Map(), NONE = { all: 0, learn: 1, wage: 1, heal: 1, span: 1, mood: 0, near: 0, events: 1, loyal: 0, values: 1, skill: {} };
// days: of service. Without it all traits count, with it only those that show
export function sumOf(id, days = SHOWS) { const { all, hidden } = traitsOf(id), part = hidden && days < SHOWS, key = part ? -1 - id : id; let s = memo.get(key); if (s) return s; s = { ...NONE, skill: {} }; for (const t of part ? all.filter((q) => q !== hidden) : all) { const T = TRAITS[t]; for (const k of ['all', 'mood', 'near', 'loyal']) s[k] += T[k] || 0; for (const k of ['learn', 'wage', 'heal', 'span', 'events', 'values']) s[k] *= T[k] ?? 1; for (const d in T.skill) s.skill[d] = (s.skill[d] || 0) + T.skill[d]; } if (memo.size > 2e4) memo.clear(); memo.set(key, s); return s; }

// ---- rarity
export const ODDS = [.84, .13, .029, .001]; // ordinary, veteran, expert, legendary
export const rareOf = (id, luck = 1) => { const x = hash(id, 23) / 4294967296; let top = 0; for (let k = 3; k > 0; k--) { top += ODDS[k] * luck; if (x < top) return k; } return 0; };
const pick = (r, l) => l[Math.floor(r() * l.length)];
const STORY = { was: ['held a broken bridge alone for eleven hours', 'brought home a ship that had no drive', 'refused an order, and forty people lived', 'walked out of a wreck after three weeks', 'talked a fleet out of a battle', 'was sold two times and escaped two times', 'found a way through a field that has no way'], now: ['Nobody knows why they still sign on.', 'They never speak about it.', 'Every dock has another version of it.', 'They keep one bolt of that ship.', 'They still get letters from the people who lived.'] };
export const storyOf = (id) => { const r = dice(hash(id, 31)); return `This one ${pick(r, STORY.was)}. ${pick(r, STORY.now)}`; };

// ---- anybody, for a leader of a faction, a quest or a rumour
const text = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export function person(faction, key, { family, kind } = {}) { const id = hash(text(`${faction}/${key}`), 5), S = STAFF[faction]?.crew || { person: 1 }, k = kind || Object.keys(S).reduce((a, b) => (S[b] > S[a] ? b : a)), name = nameOf(faction, k, id); return { id, name: family ? `${name.split(/[ ,]/)[0]} ${family}` : name, kind: KIND.includes(k) ? k : 'person', traits: traitsOf(id).all, rare: RARE[rareOf(id)] }; }
