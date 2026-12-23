// Every person on a ship: name, kind, department, rank, level, experience, days until they are well. Pure: no drawing, no fight.
// A ship has up to several hundred people, so a person is one place in a few columns of small numbers, and the name is made from a seed when somebody asks for it.
//   const c = new Crew('exu', 7); const i = c.add('person', 'gunnery'); c.name(i); c.level(i); c.skill(i); const text = c.save(); Crew.load(text)
// A later system (pay, mood, traits, rare people) adds a column to COLUMNS, or a line to more[i] when only a few people have it. Every number here is a sample, if the line does not say who decided it
import { KINDS } from './crew.js';
export const KIND = ['person', 'xeno', 'cyborg', 'machine', 'body', 'tissue'];                                                          // a save holds the place in this list: only add at the end
export const DEPT = ['command', 'helm', 'gunnery', 'engineering', 'control', 'sensors', 'medical', 'marines', 'deck'];              // the same. The nine of the Maintainer, 2026-12-23
export const HAND = 0, DEPUTY = 1, LEADER = 2;                                                                                        // role
export const DEAD = -1, GONE = -2;                                                                                                    // out: days until well, 0 = fit. GONE: taken by somebody, alive

// ---- growth. The Maintainer: baseline humans have the lowest cap, speed and cap follow kind and faction, robots do not learn
// cap: level at which skill reaches KINDS.best. A faction with a higher cap goes on above it by the same step. rate: speed of learning
export const GROW = { person: { cap: 16, rate: 1 }, cyborg: { cap: 18, rate: 1.1 }, body: { cap: 20, rate: 1.2 }, tissue: { cap: 20, rate: .9 }, xeno: { cap: 24, rate: 1.3 }, machine: { cap: 1, rate: 0 } };
export const SCHOOL = { exu: { rate: 1.1 }, jsn: { rate: 1.1 }, spc: { cap: 1 }, nmb: { cap: 1 }, uic: { cap: 1, rate: 1.1 }, gfd: { rate: .9 } }; // cap: levels more. rate: times
export const capOf = (kind, faction) => (GROW[kind].rate ? GROW[kind].cap + (SCHOOL[faction]?.cap || 0) : 1);
export const rateOf = (kind, faction) => GROW[kind].rate * (SCHOOL[faction]?.rate || 1);
export const need = (level) => 50 * level * (level - 1);                                                                              // experience for a level: 100 for the second, 100 more for each next step
export const levelAt = (xp, cap = Infinity) => Math.min(cap, Math.floor((1 + Math.sqrt(1 + xp / 12.5)) / 2 + 1e-9));
export const skillAt = (kind, level) => { const k = KINDS[kind]; return level <= 1 ? k.skill : k.skill + (k.best - k.skill) * (level - 1) / (GROW[kind].cap - 1); }; // level 1 is exactly the number that the fights are tuned with

// ---- names. All are invented: they are put together from syllables
export const hash = (a, b = 0) => { let t = (a >>> 0) + Math.imul(b + 1, 0x9E3779B9) >>> 0; t = Math.imul(t ^ (t >>> 16), 0x85EBCA6B); t = Math.imul(t ^ (t >>> 13), 0xC2B2AE35); return (t ^ (t >>> 16)) >>> 0; };
export const dice = (seed) => { let n = 0; return () => hash(seed, n++) / 4294967296; };
const w = (s) => s.split(' '), big = (s) => s[0].toUpperCase() + s.slice(1);
const STYLE = {
  exu: { a: w('hal bren cor ved mar ost tam wil ren dor'), b: w('ric a en wyn ek is ard une'), c: w('stern hollo brack ander wex thorn kell mar garr low'), d: w('ford wick man ley by ton ow ridge') },
  gfd: { a: w('aur cass oct val tib luc ser hon dom max'), b: w('ian ora ius ella en ita or ane'), c: w('valer corv aurel domit sever calv regul flav titan crann'), d: w('an ine ius esh ora ast ell ard') },
  jsn: { a: w('io cal gan the am leda him eu the car'), b: w('ra lis neo mi an do sen ri'), c: w('tide storm belt deep wake calm north helm drift still'), d: w('mark well strand holm crest wen lund sund') },
  spc: { a: w('jun tek rae pim ko dax lio nes ozz bit'), b: w('o a i ey us in et ly'), c: w('tether rivet salvage patch ballast hatch cable lantern cinder tack'), d: w('hand son side wright knot er bright lock') },
  nmb: { a: w('syl vex ari nyx zar eli oru thal ky ist'), b: w('ene is ar ione ael eth ux ine'), c: w('mer quor aster vant lor cyn hal sol prax ver'), d: w('row idian ance ell ux yn ord aine') },
  uic: { a: w('mira sola teo ilva ide juno rafe lina oska pera'), b: w('l n s ra th ne m x'), c: w('marin azur reef lagoon tidal survey atoll sound cobalt shoal'), d: w('er i ane en ow el os ette') },
  mma: { a: w('oss mar ten ulk ser gra vis cor nerv hep'), b: w('u a ek om is og ith un'), one: w('Opened Remade Unshelled Listening Rooted Threaded Offered Many-Handed Wakeful Undivided Grown Returned Willing Unafraid Kneeling Hollowed') },
  body: { a: w('quor del sen cens leg ord ver mand tal cor'), b: w('ord um ent ul us ate is er ian or'), one: w('First Second Third Fourth Fifth Sixth Seventh Eighth Ninth Tenth Eleventh Twelfth'), of: w('Seat Bench Chamber Motion Session Reading Vote Charter') },
  machine: { word: w('Plumb Anvil Tally Gauge Shim Ratchet Ingot Spindle Caliper Flange Gantry Mallet Crucible Rivulet Bushing Trammel Dowel Ferrule Gimbal Hopper') },
};
export function nameOf(faction, kind, id) {
  const S = STYLE[kind === 'machine' ? 'machine' : kind === 'body' ? 'body' : faction] || STYLE.exu, r = dice(id), pick = (l) => l[Math.floor(r() * l.length)];
  if (S.word) return `${pick(S.word)} ${100 + Math.floor(r() * 9900)}`;
  const first = big(pick(S.a) + pick(S.b)); if (S.of) return `${first}, ${pick(S.one)} ${pick(S.of)}`; if (S.one) return `${first} ${pick(S.one)}`;
  return `${first} ${big(pick(S.c) + pick(S.d))}`;
}

// ---- the people of one ship
const COLUMNS = ['born', 'kind', 'dept', 'rank', 'role', 'xp', 'out'], TIGHT = new Set(['kind', 'dept', 'rank', 'role']); // TIGHT: one digit for each person in a save
export class Crew {
  constructor(faction, seed = 1) { this.faction = faction; this.seed = seed >>> 0; this.next = 0; this.fights = 0; this.more = {}; this.seen = {}; for (const k of COLUMNS) this[k] = []; } // more: { born: { ... } } for the few who have more to tell. seen: how often this crew did the same thing (deeds.js)
  get n() { return this.born.length; }
  add(kind, dept, xp = 0) { const had = this.names ??= new Set(this.born.map((_, i) => this.name(i))), like = (b) => nameOf(this.faction, kind, hash(this.seed, b)); let b = this.next; for (let k = 0; k < 200 && had.has(like(b)); k++) b++; this.next = b + 1; had.add(like(b)); // two people with one name do not serve on one ship
    this.born.push(b); this.kind.push(KIND.indexOf(kind)); this.dept.push(DEPT.indexOf(dept)); this.rank.push(0); this.role.push(HAND); this.xp.push(Math.round(xp)); this.out.push(0); return this.n - 1; }
  name(i) { return this.more[this.born[i]]?.name || nameOf(this.faction, KIND[this.kind[i]], hash(this.seed, this.born[i])); }
  cap(i) { return capOf(KIND[this.kind[i]], this.faction); }
  level(i) { return levelAt(this.xp[i], this.cap(i)); }
  skill(i) { return skillAt(KIND[this.kind[i]], this.level(i)); }
  fit(i) { return this.out[i] === 0; }
  learn(i, xp) { this.xp[i] = Math.min(need(this.cap(i)), this.xp[i] + Math.round(xp * rateOf(KIND[this.kind[i]], this.faction))); }
  rest(days) { this.out = this.out.map((d) => (d > 0 ? Math.max(0, d - days) : d)); }
  // takes the dead and the lost off the list. The numbers of the others change, so call it between fights only
  bury() { const stay = this.out.map((d) => d >= 0); this.born.forEach((b, i) => { if (!stay[i]) delete this.more[b]; }); for (const k of COLUMNS) this[k] = this[k].filter((_, i) => stay[i]); this.names = null; }
  save() { const o = { v: 1, faction: this.faction, seed: this.seed, next: this.next, fights: this.fights, more: this.more, seen: this.seen }; for (const k of COLUMNS) o[k] = TIGHT.has(k) ? this[k].join('') : this[k]; return JSON.stringify(o); }
  static load(text) { const o = JSON.parse(text); if (o.v !== 1) throw new Error(`This crew was saved by another version (${o.v}).`); const c = Object.assign(new Crew(o.faction, o.seed), { next: o.next, fights: o.fights, more: o.more, seen: o.seen }); for (const k of COLUMNS) c[k] = TIGHT.has(k) ? [...o[k]].map(Number) : o[k]; return c; }
}
