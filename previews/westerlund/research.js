// Research: what a faction or the player studies, from what, and what comes out. Pure: no drawing, no page. Test: research.test.mjs. A war that uses it: research-war.js
//   const w = new World({ seed, factions });  w.day();  w.labs.nmb.known, .done, .now
//   lab.open()                       topics that it can study now.   lab.why(id): why not, in words.   lab.pick(id): the choice of the player
//   lab.step(eat)                    one day. eat('salvage', kg) gives the share (0..1) that was in the store. Without salvage people learn at .3 of the speed
//   lab.saw(foe, source), lab.sample(find, source), lab.built(source), lab.took(part), lab.piece(id, here)      the evidence
//   lab.lead(), lab.level(), lab.days(), lab.gain(kind)         what it is worth
// A topic: { id, field, rank, after: one of these must be done, all: each of these must be done, kg: price in kg of study, proof: [key, how much], say }
// The web comes from the seed and the faction: which earlier topic opens a later one, the price, and the field in which this run is lucky. A topic asks only for lower ranks, so none is out of reach
// Every number is a sample, if the line does not say measured
import { PARTS, FIT } from './parts.js';
import { HABITS } from './doctrine.js';
import { FINDS, HOMES, RESULTS, outcome, need } from './xeno-lab.js';

export const FACTIONS = ['exu', 'gfd', 'jsn', 'nmb', 'spc', 'mma', 'cng', 'uic', 'asi'];
export const FIELDS = { parts: 'Modules', craft: 'Better parts', build: 'Construction', counter: 'Counters', xeno: 'Xenoform copies', demi: 'The Demiurges' };
export const CAP = .05;                          // the most that research adds to the strength of a ship. Measured: at +5% the order of strength.js stays, at +12% it does not (docs/tasks/westerlund-research.md)
export const BEND = .1;                         // how slowly the sum of all topics comes near to CAP: half of it at .07 points, about 12 good topics
// The price of growth: kg of study for construction level 1, 2, 3 (LAB in eco-data.js), and structures that must stand: a faction learns to build by building. Row 11 of docs/tasks/westerlund-waiting.md waits for the Maintainer: change the letter in the second line
export const GROWTH = { A: { levels: [0, 1500, 6000], works: [0, 3, 10] }, B: { levels: [0, 750, 3000], works: [0, 2, 5] }, C: { levels: [0, 1500, 6000], works: [0, 0, 0] } };
export const { levels: LEVELS, works: WORKS } = GROWTH.A;
export const ALONE = .3, SPREAD = .7, HALF = 120, STALE = .5; // ALONE: speed without salvage. SPREAD: ten times the people are five times as fast. HALF: days after which a counter is worth half: the enemy changes. STALE: the same source teaches half as much each time
// kg of study in a day (FACTION.labs in eco-data.js), and how fast it is in each field. likes: what it reaches for
const F = (kg, fast, likes) => ({ kg, fast, likes: { parts: 1, craft: 1, build: 1, counter: 1, xeno: 1, demi: 1, ...likes } });
export const LABS = {
  exu: F(15, { craft: 1.2, xeno: .7 }, { craft: 2, build: 1.5, xeno: .4, demi: .5 }), gfd: F(15, { build: 1.4, counter: .8 }, { build: 2.5, craft: 1.2, demi: 1.5 }), jsn: F(20, { counter: 1.4, craft: 1.1 }, { counter: 2.5 }), nmb: F(45, { xeno: 1.5, build: .8 }, { xeno: 3, craft: 1.2 }), spc: F(5, { build: 1.2, craft: 1.3 }, { craft: 1.6, build: 1.4 }),
  mma: F(20, { xeno: 1.6, craft: .6, build: .7 }, { xeno: 3, demi: 2, craft: .5 }), cng: F(40, { demi: 1.4, xeno: 1.1, counter: .8 }, { demi: 2.5, xeno: 1.5 }), uic: F(60, { xeno: 1.2, demi: 1.2, counter: .7 }, { xeno: 2, demi: 2, counter: .4 }), asi: F(60, { xeno: 1.3, counter: 1.5, demi: .9 }, { xeno: 2.5, counter: 2 }),
  own: F(5, {}, {}), // a first laboratory of the player: 20 people
};
// how knowledge moves. shares: gives it to all who are not its enemies. sells, buys, steals (chance in ten days). ASI gives nothing and takes everything
export const TRADE = { uic: { shares: true }, jsn: { shares: 'counter' }, spc: { sells: true, steals: .04 }, nmb: { sells: true, buys: true }, gfd: { buys: true, steals: .02 }, exu: { steals: .02 }, asi: { buys: true, steals: .15 }, cng: { sells: true }, mma: { steals: .05 }, own: {} };
export const COPY = { share: .3, buy: .5, steal: .4, most: .85, cr: 250 }; // how much of a topic a copy gives. Copies of two sources add up, but not over most: the rest is always own work. cr: for each kg of study that the buyer saves

// ---------- the topics
// a line of better parts: the kinds of parts that it touches. fight: false = it helps travel or life, not the fight
const LINES = { power: ['Reactors and batteries', ['reactor', 'battery']], cooling: ['Radiators and cold stores', ['radiator', 'cold', 'sink']], rails: ['Railguns', ['rail']], light: ['Lasers and lances', ['laser', 'lance']], dose: ['Particle beams and pulses', ['beam', 'emp']], cells: ['Missiles', ['missiles']], coils: ['Shields', ['shield']], steel: ['Armour', ['belt', 'plate']], screens: ['Flak and point defence', ['flak', 'pd']], thrust: ['Drives', ['drive']], hops: ['Folder engines', ['folder'], false], eyes: ['Sensors', ['sensor'], false], life: ['Life on board', ['crew'], false] };
export const lineOf = (P) => Object.keys(LINES).find((k) => LINES[k][1].includes(P.arm) || LINES[k][1].includes(P.kind)) || 'life';
// The Demiurges: ids of TECH in demi-lore.js (branch westerlund-demiurge) and the line that a study helps. It never says who they were
export const DEMI = { door: 'hops', drain: 'cooling', lee: 'coils', return: 'light', ear: 'eyes', hush: 'screens', weight: 'thrust', spring: 'power', mend: 'steel', hold: 'life', anchor: 'hops', voice: 'eyes' };
const COPIES = { nmb: { skin: 'scales', needle: 'lancex' } }; // the parts of parts.js that only a study of the Xenoforms gives
const LEAD = { craft: [.008, .005, .003], build: .004, counter: .008, xeno: .02, demi: .01 }; // what a finished topic adds before CAP bends it
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const roll = (o) => { o.s = (o.s + 0x6D2B79F5) >>> 0; let t = o.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, dice = (s) => { const o = { s: hash(s) }; return () => roll(o); };
const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), round = (x) => Math.round(x / 10) * 10;
export const START = Object.fromEntries([...FACTIONS, 'own'].map((f) => { const s = new Set(Object.keys(PARTS).filter((id) => PARTS[id].tier === 'basic' || id === 'plate')); if (f !== 'own') { for (const T of FIT) for (const v of Object.values(T)) if (Array.isArray(v)) s.add(v[0]); for (const id in PARTS) if (PARTS[id].from === f && PARTS[id].needs !== 'research') s.add(id); if (f === 'cng') s.add('relay'); } return [f, s]; })); // a faction can build what it flies and what it sells. The player begins with the basic tier
const webs = new Map(); // the web follows from the seed, so it is made one time and never saved
export const web = (f, seed, home = f) => { const k = `${f}|${seed}|${home}`; if (!webs.has(k)) { if (webs.size > 60) webs.clear(); webs.set(k, weave(f, seed, home)); } return webs.get(k); };
function weave(f, seed, home) {
  const r = dice(`${seed}:${f}`), T = {}, add = (id, field, rank, kg, o) => { T[id] = { id, field, rank, kg, after: [], all: [], proof: null, ...o }; };
  for (const [k, [name]] of Object.entries(LINES)) [250, 700, 1600].forEach((kg, i) => add(`craft:${k}:${i + 1}`, 'craft', i + 1, kg, { line: k, all: i ? [`craft:${k}:${i}`] : [], say: `${name}, step ${i + 1} of 3` }));
  for (const l of [2, 3]) add(`build:${l}`, 'build', l === 2 ? 1 : 3, LEVELS[l - 1], { all: l === 3 ? ['build:2'] : [], proof: ['built', WORKS[l - 1]], fixed: true, say: `Construction, level ${l}` });
  for (const g of [...FACTIONS, 'xft']) if (g !== f && g !== home) add(`counter:${g}`, 'counter', 1, 300, { foe: g, proof: [`foe:${g}`, 1.7], again: true, say: `How to fight against ${g === 'xft' ? 'the Xenoforms' : HOMES[g].name}` });
  for (const id in FINDS) add(`xeno:${id}`, 'xeno', 2, 1200, { find: id, proof: [`xft:${id}`, 1], gives: COPIES[home]?.[id] ? [COPIES[home][id]] : [], say: `${FINDS[id].name}: ${RESULTS[id][home].name}` });
  for (const id in DEMI) add(`demi:${id}`, 'demi', 3, 2500, { proof: [`demi:${id}`, 1], line: DEMI[id], say: `A work of the Demiurges: ${id}` });
  for (const id in PARTS) { const P = PARTS[id]; if (START[f].has(id) || P.needs === 'research') continue; add(`part:${id}`, 'parts', P.tier === 'advanced' ? 3 : P.over >= 1000 ? 2 : 1, P.tier === 'advanced' ? 900 : P.over >= 1000 ? 500 : 250, { line: lineOf(P), gives: [id], all: P.small && T[`part:${P.small}`] ? [`part:${P.small}`] : [], say: P.name }); }
  for (const t of Object.values(T)) for (const id of t.all) if (T[id].rank >= t.rank) t.rank = T[id].rank + 1; // the larger form comes after the smaller one
  // one of two or three earlier topics opens a later one. Which ones: the seed
  const L = Object.values(T), usable = L.filter((t) => ['craft', 'parts'].includes(t.field)); for (const t of L) { if (t.rank < 2 || t.fixed && t.rank < 3) continue; const near = usable.filter((q) => q.rank < t.rank && q.rank >= t.rank - 2 && q.id !== t.all[0]), own = near.filter((q) => q.line === t.line), n = 2 + (r() < .4); while (t.after.length < n && near.length) { const l = own.length && r() < .5 ? own : near, q = l.splice(Math.floor(r() * l.length), 1)[0]; if (!t.after.includes(q.id)) t.after.push(q.id); } }
  const luck = Object.keys(FIELDS)[Math.floor(r() * 6)]; for (const t of L) if (!t.fixed) t.kg = round(t.kg * (.6 + r()) * (t.field === luck ? .7 : 1)); return { topics: T, luck };
}

// ---------- one laboratory
export const MOST = { people: 1e5, skill: 20 }; // more than this is a damaged save
export class Lab {
  constructor(f, seed = 1, { home = f === 'own' ? 'nmb' : f, people = 0, skill = 3 } = {}) { this.skill = skill; /* mean of the people in the laboratory, 1 to 5 and more: the department Sensors and signals (staff.js). 3 is usual */ this.f = f; this.home = home; this.seed = seed; Object.assign(this, web(f, seed, home)); this.known = new Set(START[f]); this.done = {}; this.part = {}; this.copied = {}; this.from = {}; this.proof = {}; this.tags = {}; this.here = new Set(); this.now = null; this.t = 0; this.rng = { s: hash(`lab${seed}:${f}`) }; this.people = people; this.log = []; const r = dice(`taste${seed}:${f}`); this.taste = Object.fromEntries(Object.keys(FIELDS).map((k) => [k, LABS[f].likes[k] * (.5 + r())])); }
  // ---- evidence. The same source again teaches half as much each time, so nobody learns without end from one enemy or one wreck
  learn(key, source, n = 1) { const k = `${key}|${source}`, was = this.tags[k] || 0; this.tags[k] = was + 1; this.proof[key] = (this.proof[key] || 0) + n * STALE ** was; }
  saw(foe, source = 'fight') { this.learn(`foe:${foe}`, source); } sample(find, source = 'wreck') { this.learn(`xft:${find}`, source); } built(n = 1) { this.proof.built = (this.proof.built || 0) + n; } took(id) { this.proof[`part:${id}`] = 1; } // took: somebody cut open a part that this laboratory cannot build
  piece(id, here = true) { if (here) { this.here.add(id); this.proof[`demi:${id}`] = 1; } else { this.here.delete(id); delete this.proof[`demi:${id}`]; } } // a work of the Demiurges is studied only while it is there. Nobody uses it up, nobody copies it
  // ---- topics
  price(t) { return t.kg * (this.proof[t.id] ? .5 : 1); } // a part that was taken apart halves its price
  why(id) { const t = this.topics[id]; if (!t) return 'Nobody knows this topic.'; if (this.done[id] != null && !(t.again && this.fresh(id) < .5)) return 'It is known.'; const no = t.all.find((q) => this.done[q] == null); if (no) return `First: ${this.topics[no].say}.`; if (t.after.length && !t.after.some((q) => this.done[q] != null)) return `First one of these: ${t.after.map((q) => this.topics[q].say).join('; ')}.`; if (t.proof && !((this.proof[t.proof[0]] || 0) >= t.proof[1])) return { built: `Only who builds learns this. ${t.proof[1]} structures must stand.`, foe: 'Nobody has seen enough of their fights.', xft: 'There is no such piece in the laboratory.', demi: 'The work is not here.' }[t.proof[0].split(':')[0]]; return ''; }
  open() { return Object.keys(this.topics).filter((id) => !this.why(id)); }
  pick(id) { if (this.why(id)) return false; this.now = id; return true; }
  choose() { const l = this.open(); if (!l.length) return null; const w = l.map((id) => { const t = this.topics[id]; return this.taste[t.field] / Math.sqrt(Math.max(50, this.price(t) * (1 - (this.part[id] || 0)))); }); let x = (this.dice ? this.dice() : roll(this.rng)) * sum(w, (v) => v); /* dice: those of a host, as in game-core.js */ for (let i = 0; i < l.length; i++) if ((x -= w[i]) <= 0) return l[i]; return l.at(-1); }
  rate(t) { const L = LABS[this.f]; return L.kg * (this.people ? (this.people / 20) ** SPREAD : 1) * (.7 + .1 * this.skill) * (t ? L.fast[t.field] || 1 : 1); }
  step(eat = () => 1, auto = true) { this.t++; if (this.now && this.why(this.now)) this.now = null; if (!this.now && auto) this.now = this.choose(); if (!this.now) return null; const t = this.topics[this.now], kg = this.rate(t), got = Math.max(0, Math.min(1, eat('salvage', LABS[this.f].kg * (this.people ? (this.people / 20) ** SPREAD : 1)))); this.part[t.id] = (this.part[t.id] || 0) + kg * (ALONE + (1 - ALONE) * got) / this.price(t); if (this.part[t.id] < 1) return null; return this.finish(t); }
  finish(t) { this.part[t.id] = 0; this.done[t.id] = this.t; this.now = null; for (const id of t.gives || []) this.known.add(id); if (t.again) this.proof[t.proof[0]] = 0; const e = { t: this.t, f: this.f, id: t.id, say: t.say, gives: t.gives || [] }; this.log.push(e); return e; } // an old counter needs new reports
  // ---- what it is worth
  fresh(id) { return this.done[id] == null ? 0 : 2 ** (-(this.t - this.done[id]) / HALF); }
  copy(find) { if (this.done[`xeno:${find}`] == null) return null; const r = RESULTS[find][this.home], n = need(this.home, r), cap = HOMES[this.home].cap; return outcome(find, this.home, Math.round(n + (cap - n) * (1 - .5 ** Math.max(0, (this.proof[`xft:${find}`] || 1) - .5)))); } // more pieces, a better copy, up to the limit of the faction
  points() { let n = 0; for (const id in this.done) { const t = this.topics[id]; if (t.field === 'craft') n += LINES[t.line][2] === false ? 0 : LEAD.craft[t.rank - 1]; else if (t.field === 'build') n += LEAD.build; else if (t.field === 'counter') n += LEAD.counter * this.fresh(id); else if (t.field === 'xeno') n += LEAD.xeno * (.4 + .6 * this.copy(t.find).part); else if (t.field === 'demi') n += LEAD.demi; } return n; }
  lead() { return 1 + CAP * (1 - Math.exp(-this.points() / BEND)); } // 1 to 1 + CAP: each further topic adds less. The construction level is inside
  level() { return this.done['build:3'] != null ? 3 : this.done['build:2'] != null ? 2 : 1; }
  days() { return [1, .8, .65][this.level() - 1]; }            // share of the days of a new ship or a refit
  thrift() { return 1 - .05 * [1, 2, 3].filter((i) => this.done[`craft:hops:${i}`] != null).length - (this.done['demi:door'] != null ? .05 : 0); } // nevenite for a hop
  gain(kind) { const k = Object.keys(LINES).find((q) => LINES[q][1].includes(kind)); if (!k) return 1; let n = 0; for (const id in this.done) { const t = this.topics[id]; if (t.line !== k || t.field === 'parts') continue; n += t.field === 'demi' ? .02 : [.02, .012, .008][t.rank - 1]; } return 1 + Math.min(CAP, n); } // for one ship of the player: how much more each part of this kind gives
  understands() { return Math.min(.9, .08 * Object.keys(this.done).filter((id) => id.startsWith('demi:')).length + .02 * this.here.size); } // of the Demiurges. Never all of it: the mystery stays open (the Maintainer)
  hated() { return this.here.size > 0; }                         // every faction wants a work of the Demiurges for itself
  state() { return { v: 1, f: this.f, home: this.home, seed: this.seed, people: this.people, skill: this.skill, t: this.t, now: this.now, s: this.rng.s, done: this.done, part: this.part, copied: this.copied, from: this.from, proof: this.proof, tags: this.tags, here: [...this.here] }; } // plain data
  save() { return JSON.stringify(this.state()); } static load(text) { const o = JSON.parse(text), why = Lab.wrong(o); if (why) throw new Error(`This research cannot be read: ${why}.`); return Lab.of(o); }
  // what is wrong in a saved state, or ''. A save from outside can be damaged
  static wrong(o) {
    const num = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0, map = (q) => q && typeof q === 'object' && !Array.isArray(q); if (!map(o) || o.v !== 1) return 'it is from another version'; if (!Object.hasOwn(LABS, o.f) || !FACTIONS.includes(o.home)) return 'its owner is unknown'; if (![o.people, o.skill, o.t, o.s].every(num) || !Number.isFinite(o.seed) || o.people > MOST.people || o.skill > MOST.skill) return 'a number is wrong'; const T = web(o.f, o.seed, o.home).topics, has = (id) => Object.hasOwn(T, id);
    for (const k of ['done', 'part', 'copied', 'proof', 'tags']) { if (!map(o[k])) return `${k} is missing`; for (const id in o[k]) if (!num(o[k][id])) return `a number of ${id} is wrong`; } for (const k of ['done', 'part', 'copied']) for (const id in o[k]) if (!has(id)) return `the topic ${id} is unknown`; for (const id in o.part) if (o.part[id] > 1) return `a number of ${id} is wrong`; if (o.now != null && (typeof o.now !== 'string' || !has(o.now) || Object.hasOwn(o.done, o.now) && !T[o.now].again)) return 'its topic is unknown'; const key = (k) => { const [a, b, ...more] = k.split(':'); return k === 'built' || !more.length && (a === 'foe' ? FACTIONS.includes(b) || b === 'xft' || b === 'pir' : a === 'xft' ? Object.hasOwn(FINDS, b) : a === 'demi' ? Object.hasOwn(DEMI, b) : a === 'part' && Object.hasOwn(PARTS, b)); }; for (const k in o.proof) if (!key(k)) return `${k} is no evidence`; for (const k in o.tags) if (!k.includes('|') || !key(k.split('|')[0])) return `${k} is no evidence`; if (!map(o.from) || Object.entries(o.from).some(([id, l]) => !has(id) || !Array.isArray(l) || l.some((f) => !Object.hasOwn(LABS, f)))) return 'its sources are wrong'; if (!Array.isArray(o.here) || o.here.some((id) => !Object.hasOwn(DEMI, id))) return 'a work of the Demiurges is unknown';
    for (const id in o.done) { const t = T[id]; if (o.done[id] > o.t || t.all.some((q) => !Object.hasOwn(o.done, q)) || t.after.length && !t.after.some((q) => Object.hasOwn(o.done, q))) return `${id} is done, but what comes before it is not`; } return '';
  }
  static of(o) { if (o.v !== 1) throw new Error('This research is from another version.'); const l = new Lab(o.f, o.seed, o); Object.assign(l, { t: o.t, now: o.now, done: o.done, part: o.part, copied: o.copied, from: o.from, proof: o.proof, tags: o.tags, here: new Set(o.here) }); l.rng.s = o.s; for (const id in l.done) for (const p of l.topics[id].gives || []) l.known.add(p); return l; }
}
// a part of a ship with what its owner knows. A second call counts from the first level (base) again: improve(ship, lab)
export const improve = (ship, lab) => ({ ...ship, parts: ship.parts.map((p) => { const base = p.base ?? p.level ?? ship.level ?? 1; return { ...p, base, level: base * lab.gain(p.arm || p.kind) }; }) });

// ---------- all laboratories, and how knowledge moves between them
export class World {
  constructor({ seed = 1, factions = FACTIONS, own = null, foes = () => false, pay = () => true, eat = null, labs = null, dice = null } = {}) { this.dice = dice; /* labs, dice: from a host that keeps them */ this.seed = seed; this.t = 0; this.fs = factions; this.foes = foes; this.pay = pay; this.eat = eat; this.rng = { s: hash(`world${seed}`) }; this.log = []; this.labs = labs || Object.fromEntries(factions.map((f) => [f, new Lab(f, seed)])); if (own) this.labs.own = new Lab('own', seed, own); }
  save() { return JSON.stringify({ v: 1, seed: this.seed, t: this.t, s: this.rng.s, labs: Object.fromEntries(Object.entries(this.labs).map(([f, l]) => [f, l.save()])) }); }
  static load(text, o = {}) { const q = JSON.parse(text); if (q?.v !== 1) throw new Error('This research is from another version.'); if (![q.seed, q.t, q.s].every(Number.isFinite) || !q.labs || typeof q.labs !== 'object') throw new Error('This research cannot be read: a number is wrong.'); const w = new World({ ...o, seed: q.seed, factions: Object.keys(q.labs).filter((f) => f !== 'own') }); w.t = q.t; w.rng.s = q.s; for (const f in q.labs) { const l = Lab.load(q.labs[f]); if (l.f !== f) throw new Error(`This research cannot be read: the laboratory of ${l.f} stands under ${f}.`); w.labs[f] = l; } return w; } // o: foes, pay, eat are functions, so the caller gives them again
  say(kind, o) { const e = { t: this.t, kind, ...o }; this.log.push(e); if (this.log.length > 4000) this.log.splice(0, 1000); return e; }
  // for the option `lab` of the economy
  step(f, eat) { const e = this.labs[f].step(eat, f !== 'own'); if (e) this.say('done', { f, id: e.id, gives: e.gives }); return e; } lead(f) { return this.labs[f].lead(); } level(f) { return this.labs[f].level(); }
  day() { this.t++; for (const f in this.labs) this.step(f, this.eat ? (g, kg) => this.eat(f, g, kg) : undefined); if (this.t % 10 === 0) this.trade(); return this; }
  // a copy brings a topic a part of the way. The source must have finished it, and a faction sells only what is mostly its own work, so nobody lives from trade in copies
  give(to, from, id, how) { const A = this.labs[from], B = this.labs[to], t = B.topics[id]; if (!t || !A.topics[id] || A.done[id] == null || B.done[id] != null || t.field === 'demi' || t.field === 'build' && how !== 'share') return false; const was = B.part[id] || 0, had = (B.from[id] ??= []), more = Math.min(COPY.most - was, COPY[how]); if (more < .05 || had.includes(from) || how === 'buy' && (A.copied[id] || 0) > .3) return false; const cr = how === 'buy' ? Math.round(more * B.price(t) * COPY.cr) : 0; if (cr && !this.pay(to, from, cr)) return false; had.push(from); B.copied[id] = (B.copied[id] || 0) + more; B.part[id] = was + more; this.say(how, { f: to, from, id, cr }); return true; }
  trade() { const r = () => (this.dice ? this.dice() : roll(this.rng)); for (const a in this.labs) for (const b in this.labs) { if (a === b) continue; const A = TRADE[a], B = TRADE[b], war = this.foes(a, b), l = Object.keys(this.labs[a].done).filter((id) => this.labs[b].topics[id] && this.labs[b].done[id] == null), one = (q) => q[Math.floor(r() * q.length)]; if (!l.length) continue;
    if (A.shares && !war) { const id = one(A.shares === true ? l : l.filter((q) => q.startsWith(A.shares))); if (id) this.give(b, a, id, 'share'); } if (A.sells && B.buys && !war && r() < .5) this.give(b, a, one(l), 'buy'); if (B.steals && r() < B.steals) this.give(b, a, one(l), 'steal'); } }
}
