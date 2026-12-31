// Pay, mood, leaving and mutiny, for the crew of the player. Pure. The crew is paid at each dock for the days since the last pay (the Administrator, 2026-12-24). Who is a year without a dock has a payday on the way: a year has 365 days, about 5 hours of play.
//   const news = worked(crew, ship, days, { fits, player });       time goes on: wages grow, mood moves, beds empty. news: what the player must hear
//   const bill = due(crew, player); payday(crew, paid, player);    at the end of the year, or when the player wants. The caller moves the credits (economy.pay)
//   dock(crew);                                                    who has had enough leaves here
//   const M = mutiny(crew);  talk | settle | fight | yield_
// Every number is a sample, if the line does not say who decided it. 1 cr is the credit of parts.js
import { KINDS, pace } from './crew.js';
import { DEPT, KIND, HOME, HAND, LEADER, DEAD, GONE, CALM, hash, dice } from './people.js';
import { nature, perksOf, able, SULLEN, succeed } from './staff.js'; import { lean, deed } from './loyal.js'; import { grow } from './crew-bonds.js'; import { feeling } from './crew-mix.js'; import { fade } from './neven-mind.js';
import { effects } from './perks.js'; import { TRAITS, known } from './traits.js';
export const YEAR = 365;
// ---- pay
export const WAGE = 2500, SERVICE = 1800, RANKED = [1, 1.2, 1.5, 2, 3, 4], RARITY = [1, 1.3, 1.8, 3], STEP = .05; // cr a year: a baseline human who begins, and the parts for one robot (the Administrator: robots cost parts and service). RANKED: by rank. STEP: for each level
export const LOCAL = { exu: 1, gfd: 1.1, jsn: .9, spc: .95, nmb: .8, uic: .7, mma: .5, cng: .6, asi: .4 };            // what people of a faction ask. The Reach and The Congress want other things than credits
export function wage(crew, i) { const kind = KIND[crew.kind[i]], home = HOME[crew.home[i]]; return kind === 'machine' ? SERVICE * (LOCAL[home] ?? 1) : Math.round(WAGE * Math.cbrt(KINDS[kind].cost) * RANKED[crew.rank[i]] * RARITY[crew.rare[i]] * (1 + STEP * (crew.level(i) - 1)) * (LOCAL[home] ?? 1) * (crew.own ? known(crew.id[i], crew.days[i]).reduce((n, t) => n * (TRAITS[t].wage ?? 1), 1) : 1)); } // who has a hidden trait asks for another wage only when it shows, so the pay tells no secret
const here = (crew) => [...crew.id.keys()].filter((i) => crew.out[i] >= 0), sum = (l, f) => l.reduce((n, x) => n + f(x), 0), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), human = (crew, i) => KIND[crew.kind[i]] !== 'machine';
const E = (crew, player) => effects(perksOf(crew, player));
export const payroll = (crew, player) => Math.round(sum(here(crew), (i) => wage(crew, i)) * E(crew, player).wage);         // for a full year
export const owed = (crew, i) => wage(crew, i) * crew.earned[i] / YEAR;                               // it grows each day, so nobody works for nothing who leaves or is sent away before payday
export const due = (crew, player) => Math.round(crew.debt + sum(here(crew), (i) => owed(crew, i)) * E(crew, player).wage);
export function payday(crew, paid = Infinity, player = null) { farewell(crew); const all = due(crew, player); crew.debt = Math.max(0, all - Math.max(0, paid)); crew.since = 0; crew.bill = 0; crew.earned.fill(0); if (crew.debt <= 0 && all > 0) deed(crew, 'payday'); return { due: all, paid: Math.min(all, Math.max(0, paid)), debt: crew.debt }; }
const billed = (crew, player) => { const old = crew.debt; crew.debt = due(crew, player); crew.bill = crew.debt - old; crew.since = 0; crew.earned.fill(0); return crew.debt; }; // what nobody pays is a debt from that day on
export const SOON = 5; // sample: days of work that are worth a payday. With an open debt the next bill waits until the GRACE of the last one is over
export function ashore(crew, player = null) { if (crew.since < (crew.debt > 0 ? GRACE : SOON)) return null; const all = billed(crew, player); return all > 0 ? { kind: 'payday', due: all, say: `Payday at the dock. The crew gets ${all.toLocaleString('en-US')} credits.` } : null; } // the ship is at a dock: the bill
export function dismiss(crew, i) { if (crew.debt > 0) deed(crew, 'unpaid'); const p = crew.who(i); crew.debt = Math.round(crew.debt + owed(crew, i)); crew.drop(new Set([i])); succeed(crew); return p; }
export function farewell(crew) { const l = [...crew.id.keys()].filter((i) => crew.out[i] < 0); crew.debt = Math.round(crew.debt + sum(l, (i) => owed(crew, i))); const names = l.map((i) => ({ name: crew.name(i), gone: crew.out[i] === GONE })); crew.bury(); succeed(crew); return names; } // the pay of the dead goes to their people
// what a ship of each size brings in a year of normal play. The large one is measured: a trader who makes no mistake earns 1.4 to 2.4 million, the economy session takes 800,000 for a normal player (confidence low). The other sizes are an ASSUMPTION: a step of 4 to 4.5. The aim: pay takes 15 to 30% of it
export const INCOME = [180000, 800000, 3200000, 12800000];

// ---- mood, 0 to 100. The Administrator: pay, gravity, space and recreation, deaths and victories, and whether the deeds of the player fit the values of their faction
export const FEEL = { fits: 14, debt: -45 }, MONTHS = 30 / Math.log(4 / 3), FADES = 90; // steps of mood. debt: for a full year without pay, at most half as much again. In 30 days a quarter of the way to the target, for any number of small steps. FADES: days until deaths and victories weigh a third
// what each kind of crew needs on board, and how much of the mood each need moves between nothing and all of it. weight: gravity. room: space. own: a place of one's own. fun: green, games, a table for all. care: somebody who heals or repairs them. rest: enough people for the work, and a dock now and then
// The Congress has no body that is tired: a mind wants a quiet place of its own, spare parts, and work that is shared. The Reach lives in its tissue: it wants to be fed and tended, not amused. Robots need service and no mood
export const NEEDS = {
  person: { weight: 9, room: 14, own: 8, fun: 7, care: 5, rest: 10 }, xeno: { weight: 5, room: 11, own: 7, fun: 5, care: 3, rest: 7 }, cyborg: { weight: 3, room: 6, own: 5, fun: 4, care: 9, rest: 6 },
  tissue: { weight: 0, room: 3, own: 0, fun: 0, care: 15, rest: 5 }, body: { weight: 0, room: 0, own: 9, fun: 3, care: 6, rest: 3 }, machine: {},
};
export const ROOM = [10, 40], AWAY = 180, WARDS = 25; // m3 for each person: a bunk, a cabin. days without a dock until people are tired of the ship. WARDS: people for each medic
// each need from 0 to 1; .5 is what a sailor takes for normal. ship.home comes from the design (research session): { weight 0..1, room m3 for each person, own 0..1, green 0..1 }. Without it: large ships have gravity (the Administrator: "bigger ships will have artificial gravity"), and a wheel gives it
export function needs(ship, crew) {
  const n = here(crew).length || 1, H = ship.home || {}, plain = !ship.parts?.length, part = (id) => ship.parts?.some((q) => q.part === id && q.kind !== 'none'), ward = here(crew).filter((i) => DEPT[crew.dept[i]] === 'medical' && crew.fit(i)).length, hands = here(crew).filter((i) => crew.fit(i)).length / Math.max(1, ship.crew?.length || n);
  return { weight: clamp(H.weight ?? (plain ? .5 : ship.cls > 1 ? .8 : part('wheel') ? .5 : 0), 0, 1), room: H.room == null ? .5 : clamp((H.room - ROOM[0]) / (ROOM[1] - ROOM[0]), 0, 1), own: clamp(H.own ?? .5, 0, 1), fun: clamp(H.green ?? (plain ? .5 : part('green') ? .8 : .4), 0, 1), care: ward ? clamp(.4 + .6 * ward * WARDS / n, 0, 1) : .4, rest: clamp(hands - .5, 0, 1) * (1 - .5 * clamp(crew.away / AWAY, 0, 1)) };
}
export function target(crew, i, L, { fits = 0, debt = 0, near = 0, more = 0 } = {}) {
  const N = nature(crew, i) || { mood: 0, events: 1, values: 1 }, W = NEEDS[KIND[crew.kind[i]]]; let own = 0; for (const k in W) own += W[k] * (L[k] - .5);
  return clamp(CALM + own + crew.air * N.events + clamp(fits, -1, 1) * FEEL.fits * N.values + FEEL.debt * Math.min(1.5, debt) + N.mood + near + more, 0, 100);
}
// for others: pay 0..1 (share of a year that is not owed), mood 0..1, mutiny 0..1 (1: a leader takes the ship). stir(): what one person thinks of a deed
export const pulse = (crew) => { const l = here(crew).filter((i) => human(crew, i)), all = payroll(crew); return { pay: all ? 1 - Math.min(1, crew.debt / all) : 1, mood: l.length ? sum(l, (i) => crew.mood[i]) / l.length / 100 : 1, mutiny: Math.min(1, crew.brew / WARN) }; };
export const stir = (crew, i, steps) => { if (human(crew, i)) crew.mood[i] = clamp(Math.round(crew.mood[i] + steps), 0, 100); };
export const GRACE = 30; // days that people wait for their pay without a bad word
export const LEAVES = 30, REVOLT = 15, QUARTER = .25, WARN = 45;                                                          // under LEAVES somebody goes at the next dock. A leader under REVOLT and a QUARTER of the crew under LEAVES for WARN days: mutiny. Loyal people hold out longer
export const limit = (crew, i) => LEAVES + lean(crew, i) + (hash(crew.id[i], 61) % 17) - 8; // no two people have the same patience
const angry = (crew, i) => human(crew, i) && crew.fit(i) && crew.mood[i] < limit(crew, i);
const head = (crew) => here(crew).filter((i) => crew.role[i] === LEADER && crew.fit(i) && human(crew, i) && crew.mood[i] < REVOLT + lean(crew, i)).sort((a, b) => crew.mood[a] - crew.mood[b])[0];
export function worked(crew, ship, days, { fits = 0, player = null } = {}) {
  if (!crew.own) throw new Error('Only the crew of the player has a mood.'); const news = [], P = E(crew, player), lost = farewell(crew), l = here(crew); let bill = 0; if (lost.length) news.push({ kind: 'lost', names: lost, say: `${lost.length} are not with us any more.` }); const was = l.filter((i) => human(crew, i) && crew.mood[i] < SULLEN).length;
  for (let left = days; left > 1e-9;) { const step = Math.min(30, left, YEAR - crew.since), L = needs(ship, crew), all = payroll(crew, player), k = 1 - Math.exp(-step / MONTHS), near = {}, feel = feeling(crew); for (const i of l) { const x = nature(crew, i)?.near; if (x) near[crew.dept[i]] = clamp((near[crew.dept[i]] || 0) + x, -8, 8); }
    for (const i of l) if (human(crew, i)) { const to = target(crew, i, L, { fits, debt: all ? Math.max(0, crew.debt - (crew.since < GRACE ? crew.bill : 0)) / all : 0, near: near[crew.dept[i]] || 0, more: P.mood + feel(i) }), m = (crew.mood[i] + (to - crew.mood[i]) * k) * 10; crew.mood[i] = clamp(Math.floor(m) + (hash(crew.id[i], Math.round((crew.clock + step) * 24)) / 4294967296 < m % 1), 0, 1000) / 10; } // tenths; the rest is rounded by chance, so that small steps are not lost
    crew.air *= Math.exp(-step / FADES); left -= step; grow(crew, { days: step }); fade(crew, step); crew.clock += step; crew.since += step; crew.away += step; for (const i of l) { crew.days[i] += step; crew.earned[i] += step; } crew.brew = l.filter((i) => angry(crew, i)).length >= l.length * QUARTER && head(crew) != null ? crew.brew + step : 0;
    if (crew.since >= YEAR - 1e-9) bill = billed(crew, player); } // payday comes by itself
  crew.rest(days); const now = l.filter((i) => human(crew, i) && crew.mood[i] < SULLEN).length, go = l.filter((i) => angry(crew, i)).length; if (now > was) news.push({ kind: 'sullen', n: now, say: `${now} of ${l.length} are unhappy. They work slower.` }); if (go) news.push({ kind: 'leaving', n: go, say: `${go} will leave at the next dock.` });
  if (crew.brew > 0) news.push({ kind: crew.brew >= WARN ? 'mutiny' : 'brewing', say: crew.brew >= WARN ? 'The crew takes the ship.' : `${crew.name(head(crew))} speaks against you, and people listen.` }); if (bill) news.push({ kind: 'payday', due: bill, say: `Payday. The crew gets ${bill.toLocaleString('en-US')} credits.` }); return news;
}
// at a dock. What they still had to get is lost for them: unpaid says how much, and their faction hears of it
export function dock(crew) { crew.away = 0; const l = here(crew).filter((i) => angry(crew, i)); if (!l.length) return { left: [], unpaid: 0 }; const n = here(crew).length, share = Math.round(crew.debt * l.length / n), unpaid = Math.round(share + sum(l, (i) => owed(crew, i))), left = l.map((i) => ({ ...crew.who(i), name: crew.name(i) })); crew.debt -= share; crew.drop(new Set(l)); succeed(crew); crew.brew = 0; return { left, unpaid }; }

// ---- mutiny: a real event, some stay loyal. The Administrator: talk, pay, fight with the marines, or give up the ship
export const AGAIN = 90; // days until rebels listen to a second talk
export function mutiny(crew) { if (crew.brew < WARN) return null; const lead = head(crew); if (lead == null) return null; const r = dice(hash(crew.seed, 5e6 + Math.floor(crew.clock) + crew.fights * 1e4)), rebels = [], loyal = []; for (const i of here(crew)) { if (!crew.fit(i)) continue; const x = r(), p = human(crew, i) ? clamp((SULLEN - crew.mood[i] + (50 - crew.captain[i]) / 3) / 30, 0, .95) : 0; (i === lead || x < p ? rebels : loyal).push(i); } return { lead, name: crew.name(lead), rebels, loyal, talked: crew.clock - crew.talked < AGAIN, r }; } // a robot follows the ship, so it stays
const calm = (crew, l, to) => { for (const i of l) crew.mood[i] = Math.max(crew.mood[i], to); crew.brew = 0; };
export const chance = (crew, M, player) => clamp(.1 + .07 * ((player?.skill('diplomacy') ?? 2) - 2) + .04 * ((player?.skill('command') ?? 2) - 2) + E(crew, player).talk + sum(M.rebels, (i) => crew.mood[i]) / M.rebels.length / 100 - (crew.debt > 0 ? .1 : 0), .02, .9);
export function talk(crew, M, player) { if (M.talked) return false; M.talked = true; crew.talked = crew.clock; const ok = M.r() < chance(crew, M, player); if (ok) calm(crew, M.rebels, LEAVES + 8); return ok; } // one time. It wins time and no more: the reasons stay
export const price = (crew, M) => Math.round(crew.debt + sum(M.rebels, (i) => wage(crew, i)) / 2);                        // the debt, and half a year more for each of them
export function settle(crew, M) { crew.debt = 0; calm(crew, M.rebels, SULLEN + 5); return true; }                           // call it when price() is paid
// both sides lose in proportion to the other side, with the numbers of a sailor who defends (brawl() in crew.js has them for boarders, who bring arms). Marines fight like two
export function fight(crew, M, player = null) {
  const P = E(crew, player), man = (i) => { const d = DEPT[crew.dept[i]], q = { i, kind: KIND[crew.kind[i]], at: -1, job: -1, state: 'fit', skill: able(crew, i, d, P) }; return { ...q, hit: KINDS[q.kind].hand * pace(q) * (d === 'marines' ? 2 : 1), tough: KINDS[q.kind].tough }; }, A = M.loyal.map(man), B = M.rebels.map(man), out = { won: false, dead: [], wounded: [] }, owe = [0, 0], up = [A, B], first = [A.length, B.length], strong = (l) => sum(l, (q) => q.hit);
  const breaks = (k) => up[k].length <= first[k] * .4; // a side gives up when 6 of 10 are down
  for (let t = 0; t < 3600 && A.length && B.length && !breaks(0) && !breaks(1); t++) { const hit = [strong(B), strong(A)]; for (const k of [0, 1]) { owe[k] += hit[k] * sum(up[k], (q) => q.tough) / Math.max(1, up[k].length); while (owe[k] >= 1 && up[k].length) { owe[k]--; const q = up[k].splice(Math.floor(M.r() * up[k].length), 1)[0], dead = M.r() < .3; out[dead ? 'dead' : 'wounded'].push(q.i); crew.out[q.i] = dead ? DEAD : 10 + Math.floor(M.r() * 40); } } }
  out.won = A.length > 0 && B.length === 0 || A.length > 0 && breaks(1) && !breaks(0) || A.length > 0 && B.length > 0 && !breaks(0) && strong(A) >= strong(B); const lose = out.won ? M.rebels : [...crew.id.keys()]; for (const i of lose) if (crew.out[i] >= 0) crew.out[i] = GONE; crew.brew = 0; if (out.won) { crew.air -= 10; succeed(crew); } return out; // won: the rebels who live are locked up and leave the crew. Lost: the player leaves in a pod, and nobody of this crew is with the player any more
}
export function yield_(crew, M) { const gone = new Set(M.rebels); crew.brew = 0; for (const i of here(crew)) if (gone.has(i)) crew.out[i] = GONE; return { ship: 'lost', with: M.loyal.length }; } // the player and the loyal leave in the pods. The ship and the rebels are gone
