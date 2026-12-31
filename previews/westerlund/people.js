// Every person on a ship: name, kind, department, rank, level, experience, days until they are well. Pure: no drawing, no fight.
// A ship has up to several hundred people, so a person is one place in a few columns of small numbers, and the name is made from a seed when somebody asks for it.
//   const c = new Crew('exu', 7); const i = c.add('person', 'gunnery'); c.name(i); c.level(i); c.skill(i); const text = c.save(); Crew.load(text)
// A later system adds a column to COLUMNS, or a line to more[id] when only a few people have it. Every number here is a sample, if the line does not say who decided it
import { KINDS } from './crew.js'; import { joined, forget, past } from './crew-bonds.js';
export const KIND = ['person', 'xeno', 'cyborg', 'machine', 'body', 'tissue'];                                                          // a save holds the place in this list: only add at the end
export const DEPT = ['command', 'helm', 'gunnery', 'engineering', 'control', 'sensors', 'medical', 'marines', 'deck'];              // the same. The nine of the Administrator, 2026-12-23
export const HAND = 0, DEPUTY = 1, LEADER = 2;                                                                                        // role
export const DEAD = -1, GONE = -2;                                                                                                    // out: days until well, 0 = fit. GONE: taken by somebody, alive

// ---- growth. The Administrator: baseline humans have the lowest cap, speed and cap follow kind and faction, robots do not learn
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
export const HOME = ['exu', 'gfd', 'jsn', 'spc', 'cng', 'mma', 'nmb', 'uic', 'asi', 'xft'], RARE = ['ordinary', 'veteran', 'expert', 'legendary']; // a save holds the place in these lists: only add at the end
export const CALM = 60; // mood of somebody who has no reason to complain (mood.js)
// how each column looks in a save: one digit, or so many digits of base 36. The others are lists of numbers
const COLUMNS = { id: 7, home: 1, kind: 1, dept: 1, rank: 1, role: 1, rare: 1, mood: 2, xp: 0, out: 0, days: 0, earned: 0, captain: 2, from: 2, now: 2, step: 1, came: 0, moved: 0 }, TENTH = new Set(['mood', 'captain', 'from', 'now']); // the last six: loyal.js. came: the day on which this person came on board. moved: the day of the last step
const pack = (l, w) => (w ? l.map((x) => x.toString(36).padStart(w, '0')).join('') : l), unpack = (t, w) => (w ? Array.from({ length: t.length / w }, (_, i) => parseInt(t.slice(i * w, i * w + w), 36)) : t);
const KEEP = ['faction', 'seed', 'next', 'fights', 'own', 'since', 'debt', 'bill', 'air', 'away', 'brew', 'clock', 'talked', 'serve', 'ties', 'more', 'seen', 'bond'];
export class Crew {
  // own: the crew of the player. Only there do traits, mood, pay and perks count; every other crew is an average one, so the fights stay as they are tuned
  // days: of service. earned: days since this person was paid; both go along when somebody moves to another ship. since: days since the last payday of the crew. debt: cr that were not paid. bill: the part of it from the last payday. air: what deaths and victories left behind. away: days since the last dock. brew: days since a mutiny is in the air (both mood.js). clock: days since this crew exists. talked: the day of the last talk with mutineers more: { id: { name, perk, special, notable } } for the few who have more to tell. seen: how often this crew did the same thing (deeds.js)
  constructor(faction, seed = 1, own = false) { Object.assign(this, { faction, seed: seed >>> 0, next: 0, fights: 0, own, since: 0, debt: 0, bill: 0, air: 0, away: 0, brew: 0, clock: 0, talked: -999, serve: null, ties: {}, more: {}, seen: {}, bond: null }); for (const k in COLUMNS) this[k] = []; }
  get n() { return this.id.length; }
  add(kind, dept, xp = 0) { const had = this.names ??= new Set(this.id.map((_, i) => this.name(i))), like = (b) => nameOf(this.faction, kind, hash(this.seed, b)); let b = this.next; for (let k = 0; k < 200 && had.has(like(b)); k++) b++; this.next = b + 1; had.add(like(b)); // two people with one name do not serve on one ship
    return this.join({ id: hash(this.seed, b), home: this.faction, kind, dept, xp }); }
  // somebody who exists already: from another ship, a station, a pod or a quest. The person stays the same: name, traits and home go along
  join({ id, home = this.faction, kind = 'person', dept = 'deck', xp = 0, rank = 0, rare = 'ordinary', mood = CALM, days = 0, earned = 0, out = 0, more = null, captain = 50, from = 55, now = 45, step = 0, aboard = 0, past: before = null }) {
    if (id == null) { id = hash(this.seed, this.next++); } this.id.push(id); this.home.push(Math.max(0, HOME.indexOf(home))); this.kind.push(KIND.indexOf(kind)); this.dept.push(DEPT.indexOf(dept)); this.rank.push(rank); this.role.push(HAND); this.rare.push(RARE.indexOf(rare)); this.mood.push(Math.round(mood * 10) / 10); this.xp.push(Math.round(xp)); this.out.push(out); this.days.push(days); this.earned.push(earned); this.captain.push(captain); this.from.push(from); this.now.push(now); this.step.push(step); this.came.push(this.clock - aboard); this.moved.push(this.clock); if (more) this.more[id] = more; this.names?.add(this.name(this.n - 1)); joined(this, id, before); return this.n - 1; }
  who(i) { const id = this.id[i]; return { id, home: HOME[this.home[i]], kind: KIND[this.kind[i]], dept: DEPT[this.dept[i]], xp: this.xp[i], rank: this.rank[i], rare: RARE[this.rare[i]], mood: this.mood[i], days: this.days[i], earned: this.earned[i], out: this.out[i], more: this.more[id] || null, captain: this.captain[i], from: this.from[i], now: this.now[i], step: this.step[i], aboard: this.clock - this.came[i], past: past(this, id) }; }
  drop(gone) { const stay = this.id.map((_, i) => !gone.has(i)); this.id.forEach((b, i) => { if (!stay[i]) { delete this.more[b]; forget(this, b); } }); for (const k in COLUMNS) this[k] = this[k].filter((_, i) => stay[i]); this.names = null; } // the numbers of the others change, so call it between fights only
  move(i, to) { const p = this.who(i); this.drop(new Set([i])); return to.join(p); }
  name(i) { return this.more[this.id[i]]?.name || nameOf(HOME[this.home[i]], KIND[this.kind[i]], this.id[i]); }
  cap(i) { return capOf(KIND[this.kind[i]], HOME[this.home[i]]); }
  level(i) { return levelAt(this.xp[i], this.cap(i)); }
  skill(i) { return skillAt(KIND[this.kind[i]], this.level(i)); }
  fit(i) { return this.out[i] === 0; }
  learn(i, xp) { this.xp[i] = Math.min(need(this.cap(i)), this.xp[i] + Math.round(xp * rateOf(KIND[this.kind[i]], HOME[this.home[i]]))); }
  rest(days) { this.out = this.out.map((d) => (d > 0 ? Math.max(0, d - days) : d)); }
  leads(dept, rank = 0, skill = 0) { return this.role.some((r, i) => r === LEADER && this.fit(i) && DEPT[this.dept[i]] === dept && this.rank[i] >= rank && this.skill(i) >= skill); } // is there a leader who can do that?
  bury() { this.drop(new Set([...this.out.keys()].filter((i) => this.out[i] < 0))); } // takes the dead and the lost off the list
  save() { const o = { v: 3 }; for (const k of KEEP) o[k] = this[k]; for (const k in COLUMNS) o[k] = pack(TENTH.has(k) ? this[k].map((x) => Math.round(x * 10)) : COLUMNS[k] ? this[k] : this[k].map((x) => Math.round(x * 100) / 100), COLUMNS[k]); return JSON.stringify(o); }
  static load(text) { const o = JSON.parse(text); if (o.v !== 3 && o.v !== 2) throw new Error(`This crew was saved by another version (${o.v}).`); const c = new Crew(o.faction, o.seed); for (const k of KEEP) if (o[k] !== undefined) c[k] = o[k]; const n = o.id.length / COLUMNS.id, old = { captain: 500, from: 550, now: 450, step: 0, came: 0, moved: 0 }; for (const k in COLUMNS) { c[k] = o[k] === undefined ? Array(n).fill(old[k]) : unpack(o[k], COLUMNS[k]); if (TENTH.has(k)) c[k] = c[k].map((x) => x / 10); } /* version 2 had no loyalty */ return c; } // version 1 was never on the page
}
