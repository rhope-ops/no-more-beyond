// Pay, mood, leaving and mutiny, for the crew of the player. Pure. A year has 365 days, about 5 hours of play, with one payday (the Maintainer, 2026-12-23).
//   const news = worked(crew, ship, days, { fits, player });       time goes on: wages grow, mood moves, beds empty. news: what the player must hear
//   const bill = due(crew, player); payday(crew, paid, player);    at the end of the year, or when the player wants. The caller moves the credits (economy.pay)
//   dock(crew);                                                    who has had enough leaves here
//   const M = mutiny(crew);  talk | settle | fight | yield_
// Every number is a sample, if the line does not say who decided it. 1 cr is the credit of parts.js
import { KINDS, pace } from './crew.js';
import { DEPT, KIND, HOME, HAND, LEADER, DEAD, GONE, CALM, hash, dice } from './people.js';
import { nature, perksOf, able, SULLEN, succeed } from './staff.js';
import { effects } from './perks.js';
export const YEAR = 365;
// ---- pay
export const WAGE = 2500, SERVICE = 1800, RANKED = [1, 1.2, 1.5, 2, 3, 4], RARITY = [1, 1.3, 1.8, 3], STEP = .05; // cr a year: a baseline human who begins, and the parts for one robot (the Maintainer: robots cost parts and service). RANKED: by rank. STEP: for each level
export const LOCAL = { exu: 1, gfd: 1.1, jsn: .9, spc: .95, nmb: .8, uic: .7, mma: .5, cng: .6, asi: .4 };            // what people of a faction ask. The Reach and The Congress want other things than credits
export function wage(crew, i) { const kind = KIND[crew.kind[i]], home = HOME[crew.home[i]]; return kind === 'machine' ? SERVICE * (LOCAL[home] ?? 1) : Math.round(WAGE * Math.cbrt(KINDS[kind].cost) * RANKED[crew.rank[i]] * RARITY[crew.rare[i]] * (1 + STEP * (crew.level(i) - 1)) * (LOCAL[home] ?? 1) * (nature(crew, i)?.wage ?? 1)); }
const here = (crew) => [...crew.id.keys()].filter((i) => crew.out[i] >= 0), sum = (l, f) => l.reduce((n, x) => n + f(x), 0), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), human = (crew, i) => KIND[crew.kind[i]] !== 'machine';
const E = (crew, player) => effects(perksOf(crew, player));
export const payroll = (crew, player) => Math.round(sum(here(crew), (i) => wage(crew, i)) * E(crew, player).wage);         // for a full year
export const owed = (crew, i) => wage(crew, i) * Math.min(crew.days[i], crew.since) / YEAR;                               // it grows each day, so nobody works for nothing who leaves or is sent away before payday
export const due = (crew, player) => Math.round(crew.debt + sum(here(crew), (i) => owed(crew, i)) * E(crew, player).wage);
export function payday(crew, paid = Infinity, player = null) { const all = due(crew, player); crew.debt = Math.max(0, all - Math.max(0, paid)); crew.since = 0; return { due: all, paid: Math.min(all, Math.max(0, paid)), debt: crew.debt }; }
export function dismiss(crew, i) { const p = crew.who(i); crew.debt = Math.round(crew.debt + owed(crew, i)); crew.drop(new Set([i])); succeed(crew); return p; }
export function farewell(crew) { const l = [...crew.id.keys()].filter((i) => crew.out[i] < 0); crew.debt = Math.round(crew.debt + sum(l, (i) => owed(crew, i))); const names = l.map((i) => ({ name: crew.name(i), gone: crew.out[i] === GONE })); crew.bury(); succeed(crew); return names; } // the pay of the dead goes to their people
// what a ship of each size brings in a year of normal play, after fuel, food and repair. ASSUMPTION: 15 jobs in 5 hours, one job worth 12,000 / 50,000 / 200,000 / 800,000 cr. The aim: pay takes 15 to 30% of it
export const INCOME = [12000, 50000, 200000, 800000].map((x) => x * 15);

// ---- mood, 0 to 100. The Maintainer: pay, gravity, space and recreation, deaths and victories, and whether the deeds of the player fit the values of their faction
export const FEEL = { light: -6, heavy: 3, tight: -20, green: 5, fits: 14, debt: -45 }, MONTHS = 30 / Math.log(4 / 3), FADES = 90; // steps of mood. debt: for a full year without pay, at most half as much again. In 30 days a quarter of the way to the target, for any number of small steps. FADES: days until deaths and victories weigh a third
// ship.home: { gravity, green, beds } from the builder. Without it: large ships have gravity (the Maintainer: "bigger ships will have artificial gravity"), a wheel gives it, and there are beds enough
export function living(ship, n) { const has = (id) => ship.parts?.some((q) => q.part === id && q.kind !== 'none'), beds = sum((ship.parts || []).filter((q) => q.kind === 'crew'), (q) => ({ berths: 4, wheel: 12 }[q.part] || 0) * (q.share || 1)), H = { gravity: ship.cls > 1 || has('wheel'), green: has('green'), beds: beds || n, ...ship.home }; return { ...H, room: Math.min(1, H.beds / Math.max(1, n)) }; }
export function target(crew, i, L, { fits = 0, debt = 0, near = 0, more = 0 } = {}) {
  const N = nature(crew, i) || { mood: 0, events: 1, values: 1 }, flesh = !KINDS[KIND[crew.kind[i]]].hard;
  return clamp(CALM + (flesh ? (L.gravity ? FEEL.heavy : FEEL.light) + FEEL.tight * (1 - L.room) + (L.green ? FEEL.green : 0) : 0) + crew.air * N.events + clamp(fits, -1, 1) * FEEL.fits * N.values + FEEL.debt * Math.min(1.5, debt) + N.mood + near + more, 0, 100);
}
export const LEAVES = 30, REVOLT = 15, QUARTER = .25, WARN = 45;                                                          // under LEAVES somebody goes at the next dock. A leader under REVOLT and a QUARTER of the crew under LEAVES for WARN days: mutiny. Loyal people hold out longer
export const limit = (crew, i) => LEAVES - (nature(crew, i)?.loyal || 0) + (hash(crew.id[i], 61) % 17) - 8; // no two people have the same patience
const angry = (crew, i) => human(crew, i) && crew.fit(i) && crew.mood[i] < limit(crew, i);
const head = (crew) => here(crew).filter((i) => crew.role[i] === LEADER && crew.fit(i) && human(crew, i) && crew.mood[i] < REVOLT - (nature(crew, i)?.loyal || 0)).sort((a, b) => crew.mood[a] - crew.mood[b])[0];
export function worked(crew, ship, days, { fits = 0, player = null } = {}) {
  if (!crew.own) throw new Error('Only the crew of the player has a mood.'); const news = [], P = E(crew, player), l = here(crew), was = l.filter((i) => human(crew, i) && crew.mood[i] < SULLEN).length;
  for (let left = days; left > 0; left -= 30) { const step = Math.min(30, left), L = living(ship, l.length), all = payroll(crew, player), k = 1 - Math.exp(-step / MONTHS), near = {}; for (const i of l) { const x = nature(crew, i)?.near; if (x) near[crew.dept[i]] = clamp((near[crew.dept[i]] || 0) + x, -8, 8); }
    for (const i of l) if (human(crew, i)) { const to = target(crew, i, L, { fits, debt: all ? crew.debt / all : 0, near: near[crew.dept[i]] || 0, more: P.mood }), m = crew.mood[i] + (to - crew.mood[i]) * k; crew.mood[i] = clamp(Math.floor(m) + (hash(crew.id[i], Math.round(crew.since + step)) / 4294967296 < m % 1), 0, 100); } // whole numbers; the rest is rounded by chance, so that small steps are not lost
    crew.air *= Math.exp(-step / FADES); crew.since += step; crew.days = crew.days.map((d) => d + step); crew.brew = l.filter((i) => angry(crew, i)).length >= l.length * QUARTER && head(crew) != null ? crew.brew + step : 0; }
  crew.rest(days); const now = l.filter((i) => human(crew, i) && crew.mood[i] < SULLEN).length, go = l.filter((i) => angry(crew, i)).length; if (now > was) news.push({ kind: 'sullen', n: now, say: `${now} of ${l.length} are unhappy. They work slower.` }); if (go) news.push({ kind: 'leaving', n: go, say: `${go} will leave at the next dock.` });
  if (crew.brew > 0) news.push({ kind: crew.brew >= WARN ? 'mutiny' : 'brewing', say: crew.brew >= WARN ? 'The crew takes the ship.' : `${crew.name(head(crew))} speaks against you, and people listen.` }); if (crew.since >= YEAR) news.push({ kind: 'payday', due: due(crew, player), say: `Payday. The crew gets ${due(crew, player).toLocaleString('en-US')} credits.` }); return news;
}
// at a dock. What they still had to get is lost for them: unpaid says how much, and their faction hears of it
export function dock(crew) { const l = here(crew).filter((i) => angry(crew, i)); if (!l.length) return { left: [], unpaid: 0 }; const n = here(crew).length, share = Math.round(crew.debt * l.length / n), unpaid = Math.round(share + sum(l, (i) => owed(crew, i))), left = l.map((i) => ({ ...crew.who(i), name: crew.name(i) })); crew.debt -= share; crew.drop(new Set(l)); succeed(crew); crew.brew = 0; return { left, unpaid }; }

// ---- mutiny: a real event, some stay loyal. The Maintainer: talk, pay, fight with the marines, or give up the ship
export function mutiny(crew) { if (crew.brew < WARN) return null; const lead = head(crew); if (lead == null) return null; const r = dice(hash(crew.seed, 5e6 + Math.round(crew.since) + crew.fights * 400)), rebels = [], loyal = []; for (const i of here(crew)) { if (!crew.fit(i)) continue; const x = r(), p = human(crew, i) ? clamp((SULLEN - crew.mood[i] - (nature(crew, i)?.loyal || 0)) / 30, 0, .95) : 0; (i === lead || x < p ? rebels : loyal).push(i); } return { lead, name: crew.name(lead), rebels, loyal, talked: false, r }; } // a robot follows the ship, so it stays
const calm = (crew, l, to) => { for (const i of l) crew.mood[i] = Math.max(crew.mood[i], to); crew.brew = 0; };
export const chance = (crew, M, player) => clamp(.1 + .07 * ((player?.skill('diplomacy') ?? 2) - 2) + .04 * ((player?.skill('command') ?? 2) - 2) + E(crew, player).talk + sum(M.rebels, (i) => crew.mood[i]) / M.rebels.length / 100 - (crew.debt > 0 ? .1 : 0), .02, .9);
export function talk(crew, M, player) { if (M.talked) return false; M.talked = true; const ok = M.r() < chance(crew, M, player); if (ok) calm(crew, M.rebels, LEAVES + 8); return ok; } // one time. It wins time and no more: the reasons stay
export const price = (crew, M) => Math.round(crew.debt + sum(M.rebels, (i) => wage(crew, i)) / 2);                        // the debt, and half a year more for each of them
export function settle(crew, M) { crew.debt = 0; calm(crew, M.rebels, SULLEN + 5); return true; }                           // call it when price() is paid
// both sides lose in proportion to the other side, with the numbers of a sailor who defends (brawl() in crew.js has them for boarders, who bring arms). Marines fight like two
export function fight(crew, M, player = null) {
  const P = E(crew, player), man = (i) => { const d = DEPT[crew.dept[i]], q = { i, kind: KIND[crew.kind[i]], at: -1, job: -1, state: 'fit', skill: able(crew, i, d, P) }; return { ...q, hit: KINDS[q.kind].hand * pace(q) * (d === 'marines' ? 2 : 1), tough: KINDS[q.kind].tough }; }, A = M.loyal.map(man), B = M.rebels.map(man), out = { won: false, dead: [], wounded: [] }, owe = [0, 0], up = [A, B], first = [A.length, B.length], strong = (l) => sum(l, (q) => q.hit);
  const breaks = (k) => up[k].length <= first[k] * .4; // a side gives up when 6 of 10 are down
  for (let t = 0; t < 3600 && A.length && B.length && !breaks(0) && !breaks(1); t++) { const hit = [strong(B), strong(A)]; for (const k of [0, 1]) { owe[k] += hit[k] * sum(up[k], (q) => q.tough) / Math.max(1, up[k].length); while (owe[k] >= 1 && up[k].length) { owe[k]--; const q = up[k].splice(Math.floor(M.r() * up[k].length), 1)[0], dead = M.r() < .3; out[dead ? 'dead' : 'wounded'].push(q.i); crew.out[q.i] = dead ? DEAD : 10 + Math.floor(M.r() * 40); } } }
  out.won = B.length === 0 || A.length > 0 && breaks(1) && !breaks(0) || A.length > 0 && B.length > 0 && !breaks(0) && strong(A) >= strong(B); const lose = out.won ? M.rebels : [...M.loyal]; for (const i of lose) if (crew.out[i] >= 0) crew.out[i] = GONE; crew.brew = 0; if (out.won) { crew.air -= 10; succeed(crew); } return out; // won: the rebels who live are locked up and leave the crew. Lost: the player leaves in a pod, and the loyal are prisoners
}
export function yield_(crew, M) { const gone = new Set(M.rebels); crew.brew = 0; for (const i of here(crew)) if (gone.has(i)) crew.out[i] = GONE; return { ship: 'lost', with: M.loyal.length }; } // the player and the loyal leave in the pods. The ship and the rebels are gone
