// To whom the people on a ship belong. Three numbers of 0 to 100 for each person: captain, from (their home) and now (the faction that the player serves). Pure. Plan: docs/tasks/westerlund-crew-5.md
// The Administrator, 2026-12-23: loyalty to the captain, to the first and to the present faction changes how people work, whether they follow an order in danger, and whether they tell what the captain keeps back. Skill says how well, never whether
// Mood (mood.js) is the feeling of the month and starts things. Loyalty is slow and moves the limits. Only the crew of the player has it. A robot has none: it does what the ship says
//   begin(crew, i, 'hired')            the start.   passed(crew, days, { stance })   time.   deed(crew, 'attack', { f })   what the player did
//   heart(crew, i, foe)                 work and fights, times.   refuse(crew, foe)   who does not fight against their own people
//   obey(who, danger, foe), instead(who, danger, foe), answer(who, order, o), quality(who)     who: captainOf() in captains.js, a plain object. Nobody known: always 1
//   risk(crew, f, items, o), talk(crew, f, items, o)                                            who may tell faction f what the player keeps back
// Every number is a sample
import { DEPT, KIND, HOME, hash } from './people.js';
import { TRAITS, traitsOf, SHOWS } from './traits.js'; import { slip } from './secrets.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), here = (crew) => [...crew.id.keys()].filter((i) => crew.out[i] >= 0), tenth = (x) => Math.round(clamp(x, 0, 100) * 10) / 10;
export const man = (crew, i) => crew.own && KIND[crew.kind[i]] !== 'machine';
const add = (crew, i, k, by) => { crew[k][i] = tenth(crew[k][i] + by); };

// ---- the start
export const START = { hired: [50, 55, 45], born: [55, 60, 60], rescued: [70, 50, 40], prisoner: [30, 60, 25], quest: [60, 50, 45] }, PUSH = 1; // PUSH: steps of captain for each step `loyal` of a trait
export function begin(crew, i, how = 'hired', day = crew.clock) {
  const home = HOME[crew.home[i]], S = START[how === 'hired' && home === crew.serve ? 'born' : how] || START.hired, id = crew.id[i]; ['captain', 'from', 'now'].forEach((k, n) => { crew[k][i] = S[n] + hash(id, 71 + n) % 11 - 5; }); crew.came[i] = day; crew.step[i] = 0; crew.moved[i] = day;
  if (man(crew, i)) { const { all, hidden } = traitsOf(id); add(crew, i, 'captain', PUSH * all.filter((t) => t !== hidden || crew.days[i] >= SHOWS).reduce((n, t) => n + (TRAITS[t].loyal || 0), 0)); } // a hidden trait moves it on the day when it shows, so nothing tells it before
}
// ---- how they stand
export const bond = (crew, i, f) => (!f ? 0 : Math.max(HOME[crew.home[i]] === f ? crew.from[i] : 0, crew.serve === f ? crew.now[i] : 0));       // loyalty to a faction
export const torn = (crew, i, f) => (man(crew, i) && bond(crew, i, f) > 0 ? bond(crew, i, f) - crew.captain[i] : -100);                              // over 0: more theirs than the captain's
const most = (crew, i) => Math.max(torn(crew, i, HOME[crew.home[i]]), torn(crew, i, crew.serve));
export const lean = (crew, i) => (man(crew, i) ? clamp((50 - crew.captain[i]) / 4, -10, 10) : 0);                                                      // moves the limits of mood.js: for leaving, for a mutiny, for a captain who goes
export const STEPS = [0, 20, 40, 50, 65], STAY = 20, WORDS = ['devoted', 'loyal', 'steady', 'doubtful', 'torn'], SIGNS = ['', 'writes home often', 'does not want to fight their own people', 'asks for the next port of their people', 'is seen where nobody has work']; // torn, refuses, leaves, betrays. STAY: days on each step, so nothing is sudden
export const word = (crew, i) => (!man(crew, i) ? 'steady' : crew.step[i] > 0 ? 'torn' : crew.captain[i] < 40 || most(crew, i) >= 12 ? 'doubtful' : crew.captain[i] >= 75 ? 'devoted' : crew.captain[i] >= 60 ? 'loyal' : 'steady');
export const sign = (crew, i) => (man(crew, i) ? SIGNS[crew.step[i]] : '');

// ---- time. stance: what the leaders of the served faction think of the player, -100 to 100
export const YEARLY = 3, FADE = 4, FLOOR = 20, DAYS = 30;
export function passed(crew, days, { stance = 0 } = {}) {
  if (!crew.own) return []; const news = []; for (const i of here(crew)) { if (!man(crew, i)) continue; const home = HOME[crew.home[i]], id = crew.id[i];
    add(crew, i, 'captain', days * (YEARLY / 365 + (crew.mood[i] < 45 ? -1 : crew.mood[i] > 70 ? .5 : 0) / DAYS)); if (home !== crew.serve && home !== 'mma' && crew.from[i] > FLOOR) crew.from[i] = Math.max(FLOOR, tenth(crew.from[i] - days * FADE / 365)); const to = 50 + stance / 2, gap = to - crew.now[i]; add(crew, i, 'now', clamp(gap, -days * 2 / DAYS, days * 2 / DAYS));
    const { hidden } = traitsOf(id); if (hidden && crew.days[i] >= SHOWS && crew.days[i] - days < SHOWS) add(crew, i, 'captain', PUSH * (TRAITS[hidden].loyal || 0));
    const D = most(crew, i), s = crew.step[i]; if (s < 4 && D >= STEPS[s + 1] && crew.clock - crew.moved[i] >= STAY) { crew.step[i]++; crew.moved[i] = crew.clock; news.push({ i, step: crew.step[i], sign: SIGNS[crew.step[i]] }); } else if (s > 0 && D < STEPS[s] - 3) { crew.step[i]--; crew.moved[i] = crew.clock; } } return news;
}
// the player goes over to another faction
export function serves(crew, f) { if (crew.serve === f) return; const old = crew.serve; crew.serve = f; if (old == null) return; for (const i of here(crew)) if (man(crew, i)) { crew.now[i] = 40; if (HOME[crew.home[i]] === old) add(crew, i, 'from', 5); } }

// ---- what the player did. Good deeds fade when they repeat, bad ones count in full
export const GOOD = { payday: 2, won: 2, rescue: 2, kept: 3, help: 4 }, SHIFT = { now: 2, from: 1 }, BAD = { broke: -8, unpaid: -4 }, HIT = .15;
const DEED = { attack: 'attack', destroy: 'attack', kill: 'attack', rob: 'attack', help: 'help', save: 'help', food: 'help', gift: 'help', spare: 'help', kept: 'kept', broke: 'broke', betray: 'broke' }; // the words of leaders-data.js
export function deed(crew, what, { f = null, size = 1 } = {}) {
  if (!crew.own) return; const kind = DEED[what] || what, l = here(crew).filter((i) => man(crew, i)), theirs = (i) => f && (HOME[crew.home[i]] === f || crew.serve === f); size = clamp(size, 0, 2);
  if (kind === 'dead') { for (const i of l) add(crew, i, 'captain', -20 * size); return; } // size: share of the crew
  if (kind === 'attack') { for (const i of l) if (theirs(i)) { add(crew, i, 'captain', -HIT * bond(crew, i, f) * Math.min(1, size)); if (HOME[crew.home[i]] === f) add(crew, i, 'from', 3); } return; }
  if (BAD[kind]) { for (const i of l) add(crew, i, 'captain', BAD[kind] * Math.min(1, size) * (theirs(i) || !f ? 1 : .5)); return; }
  if (!GOOD[kind]) return; if (kind === 'payday') { if (crew.clock - (crew.ties.payday ?? -999) < 360) return; crew.ties.payday = crew.clock; } const key = `${kind}/${f || ''}`, was = kind === 'payday' ? [0, 0] : crew.ties[key] || [0, crew.clock], n = was[0] * .5 ** ((crew.clock - was[1]) / 180), x = .5 ** n * size; if (kind !== 'payday') crew.ties[key] = [Math.round((n + 1) * 100) / 100, Math.round(crew.clock)];
  for (const i of l) add(crew, i, 'captain', (kind === 'rescue' && theirs(i) ? 6 : kind === 'help' && !theirs(i) ? 0 : GOOD[kind]) * x);
  if (kind === 'won') for (const i of l) { const home = HOME[crew.home[i]]; add(crew, i, 'now', SHIFT.now * x); if (home !== crew.serve && home !== 'mma' && crew.from[i] > FLOOR) crew.from[i] = Math.max(FLOOR, tenth(crew.from[i] - SHIFT.from * x)); } // the Reach does not forget its own
}

// ---- work and fights
export const heart = (crew, i, foe = null) => { if (!man(crew, i)) return 1; const D = most(crew, i), c = crew.captain[i], at = foe ? torn(crew, i, foe) : -100; return (D >= 20 ? 1 - .15 * (D - 20) / 80 : c > 65 ? 1 + .04 * (c - 65) / 35 : 1) * (at >= 20 ? 1 - .4 * (at - 20) / 80 : 1); };
// who stays in the citadel in a fight against their own people. At most a third of the crew. The player knows it before the fight
export function refuse(crew, foe) { if (!foe || !crew.own) return []; const fit = here(crew).filter((i) => crew.fit(i)); return fit.filter((i) => crew.step[i] >= 2 && torn(crew, i, foe) >= STEPS[2]).sort((a, b) => torn(crew, b, foe) - torn(crew, a, foe) || a - b).slice(0, Math.floor(fit.length / 3)); }

// ---- orders. danger: 0 quiet, .3 a usual fight, .6 half of the strength lost or a stronger enemy, 1 a last stand
export const LOWEST = .1;
const against = (who, foe) => (foe && who.home === foe ? Math.max(0, who.from - who.captain) : 0);
export const obey = (who, danger = 0, foe = null) => (who?.captain == null ? 1 : clamp(1 - clamp(danger, 0, 1) * (.9 * Math.max(0, 60 - who.captain) / 60 + against(who, foe) / 100 + 1 - (who.firm ?? 1)), LOWEST, 1));
export const quality = (who) => (who?.skill == null ? 1 : .7 + .1 * who.skill);                            // how late and how exact, never whether
const ELSE = [['late', .5], ['safer', .3], ['holds', .15], ['flees', .05]];                                  // what they do in place of it, the usual first. Nobody flees whose obey() is .4 or more
export function instead(who, danger = 0, foe = null) { const p = 1 - obey(who, danger, foe), l = p > .6 ? ELSE : ELSE.slice(0, 3), all = l.reduce((n, [, x]) => n + x, 0); return p <= 0 ? [] : l.map(([does, x]) => ({ does, chance: p * x / all })); }
// one time for each ship and turn. The same seed and turn give the same answer. missed: this ship did not follow in the turn before, so now it does: never two in a row
export function answer(who, order = {}, { danger = 0, foe = null, seed = 1, turn = 0, missed = false } = {}) {
  const late = Math.round(Math.max(0, 1.5 - quality(who)) * 10) / 10, yes = { does: 'order', ...order, late: who?.skill == null ? 0 : late }; if (missed || who?.captain == null) return yes; let x = hash(hash(seed, who.id || 0), 9000 + turn) / 4294967296; const p = obey(who, danger, foe); if (x < p) return yes; x -= p;
  for (const q of instead(who, danger, foe)) { if (x < q.chance) return q.does === 'late' ? { ...yes, does: 'late', late: late + 3 } : { does: q.does, style: who.style || 'outlast', at: null, late: 0 }; x -= q.chance; } return { ...yes, does: 'late', late: late + 3 };
}
export const says = (p) => (p >= .95 ? 'will obey' : p >= .75 ? 'will probably obey' : p >= .5 ? 'may not obey' : 'will hardly obey'); // one word for the screen

// ---- what the captain keeps back. items: [{ id, d: the day the ship learned it, matters 0..1, secret }] from the leaders. f: the owner of the port. zero: the day of the world on which the clock of this crew was 0
export const TELLS = .5, ALL = .4, KEPT = .3, WINDOW = 30, LOG = .05; // chance of one person who is torn to the end, of all together, times when nobody goes ashore. One throw for each thing and port owner in WINDOW days. LOG: a yard of its home reads the log of a robot
const num = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
// a mind of The Congress and the ASI tell their own side everything, always. They say so on the first day
export const open = (crew, i) => ['cng', 'asi'].includes(HOME[crew.home[i]]) && KIND[crew.kind[i]] === 'body';
function chances(crew, f, q, { ashore = true, wiped = {}, zero = 0, hush = null } = {}) {
  const l = []; for (const i of here(crew)) { if (!crew.fit(i) || crew.came[i] + zero >= q.d || q.secret && !['command', 'sensors'].includes(DEPT[crew.dept[i]])) continue; const home = HOME[crew.home[i]], m = clamp(q.matters ?? .5, 0, 1); if (open(crew, i)) { if (home === f) l.push([i, 1]); continue; } if (KIND[crew.kind[i]] === 'machine') { if (home === f && crew.serve !== f && !wiped[crew.id[i]]) l.push([i, LOG * m]); continue; } if (hush && KIND[crew.kind[i]] === 'cyborg') { const p = slip(crew, i, f, q, hush); if (p > 0) l.push([i, p]); continue; } if (home === 'mma' && f !== 'mma') continue; const D = torn(crew, i, f); if (D >= STEPS[1] && crew.step[i] > 0) l.push([i, TELLS * (D - 20) / 80 * m]); }
  const sure = l.find(([, p]) => p >= 1); if (sure) return { all: 1, l: [sure] }; const all = Math.min(ALL, 1 - l.reduce((n, [, p]) => n * (1 - p), 1)) * (ashore ? 1 : KEPT); return { all, l };
}
export function talk(crew, f, items, { seed = 1, day = 0, ...o } = {}) { if (!crew.own) return []; const out = []; for (const q of items) { const C = chances(crew, f, q, o); if (!C.l.length) continue; const k = hash(hash(seed, num(`${q.id}/${f}`)), Math.floor(day / WINDOW)); if (C.all < 1 && k / 4294967296 >= C.all) continue; let x = hash(k, 5) / 4294967296 * C.l.reduce((n, [, p]) => n + p, 0), i = C.l[0][0]; for (const [j, p] of C.l) { i = j; if ((x -= p) < 0) break; } out.push({ item: q.id, i, sure: q.secret || ['command', 'sensors', 'gunnery'].includes(DEPT[crew.dept[i]]) ? .9 : .5 }); } return out; }
// before docking: the chance that anything is told, a word for it, and those of whom the player has a sign
export function risk(crew, f, items, o = {}) { if (!crew.own) return { chance: 0, word: 'none', who: [] }; const p = 1 - items.reduce((n, q) => n * (1 - chances(crew, f, q, o).all), 1), who = [...new Set(items.flatMap((q) => chances(crew, f, q, o).l.filter(([, x]) => x > 0).map(([i]) => i)))]; return { chance: Math.round(p * 100) / 100, word: p <= 0 ? 'none' : p < .1 ? 'small' : p < .3 ? 'real' : 'high', who: who.map((i) => crew.name(i)) }; }
// ---- what the captain can do about it
export function reassure(crew, i, player = null) { if (!man(crew, i) || crew.clock - (crew.ties.talk ?? -999) < DAYS) return false; crew.ties.talk = crew.clock; add(crew, i, 'captain', 3 + Math.max(0, (player?.skill('diplomacy') ?? 2) - 2)); return true; }
export function bonus(crew, cr, year) { const had = crew.clock - (crew.ties.bonus?.[1] ?? -999) < 90 ? crew.ties.bonus[0] : 0, n = Math.min(6 - had, Math.floor(cr / Math.max(1, year * .02))); if (n < 1) return 0; crew.ties.bonus = [had + n, had ? crew.ties.bonus[1] : crew.clock]; for (const i of here(crew)) if (man(crew, i)) add(crew, i, 'captain', n); return n; }
