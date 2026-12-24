// What a ship uses in a day, what its tanks hold, what a shot weighs, and what a module on board can make. Pure: no world, no drawing. The world: join-supply.js. The plan: docs/tasks/westerlund-supply.md
// Units: kg, day, credits, t. Every number is a sample if the line does not say law
import { PARTS } from './parts.js';
import { gunShot } from './battle.js';
import { HEAT, gasFor, RECIPE } from './eco-data.js';
export const STORES = ['supplies', 'food', 'gas', 'fuel', 'parts'], NAME = { supplies: 'Water and air', food: 'Food', gas: 'Reactor gas', fuel: 'Fuel', parts: 'Spare parts' };
export const USE = { supplies: .12, fuel: .1, parts: .02, food: 1.8, cruise: .06, small: 4000, power: .75 }; // kg for each t of a small ship; food: for each person. cruise: share of full power on a quiet day. A larger ship uses less for each t (power), else its tanks are larger than its hold
export const DAYS = [60, 120, 240, 240];                                 // full tanks, by size of the ship
// kg in a day. moves: under way (in a gate it burns no fuel)
export function use({ tonnes, cls = 0, crew = 0, food = null, moves = true }) { const t = USE.small * (tonnes / USE.small) ** USE.power; return { supplies: t * USE.supplies, food: food ?? crew * USE.food, gas: gasFor(HEAT[cls] * USE.cruise), fuel: moves ? t * USE.fuel : 0, parts: t * USE.parts }; }
export const tanks = (ship) => { const u = use({ ...ship, moves: true }); for (const g in u) u[g] = Math.ceil(u[g] * DAYS[ship.cls || 0]); return u; };

// ---------- ammunition. In the hold in kg; in a fight in shots
export const MISSILE = { plate: 90, parts: 80, fuel: 50, electronics: 10 }, HEAVY = 230; // the masses of MISSILE in battle.js: 80 dry, 60 of charge, the rest is what it burns
export const ARMS = { missile: 400, slug: 3, times: 4, shots: 40, fights: 3 }; // credits for one at least, times the worth of the goods, slugs that a gun fires in a usual fight, fights that the hold has shots for
// what the launchers and guns of a ship of battle.js load: pieces, and kg of one slug (the mean of its guns)
export function load(ship) { let missiles = 0, slugs = 0, kg = 0; for (const p of ship?.parts || []) { const P = PARTS[p.part], n = p.share || 0; if (!P || !n) continue; if (P.kind === 'missiles') missiles += (P.load || 0) * n; if (P.arm === 'rail') { slugs += ARMS.shots * n; kg += ARMS.shots * n * gunShot(P.mw).kg; } } return { missiles: Math.round(missiles), slugs: Math.round(slugs), slug: slugs ? kg / slugs : 0 }; }

// ---------- making on board. form: 0 small, 1 medium, 2 large, 3 capital, 4 a structure
export const FORM = [.6, .68, .8, .9, 1], PACE = [.1, .5, 1, 1.5, 1], TECH = { usual: 1, master: .6, xeno: .2 }; // yield, speed, and the share of the loss that is left with a better technology
const wide = (o) => ({ in: o.in, out: o.out });
export const STEPS = {                                                   // rate: kg of input in a day for each t of module. gw: heat for each t, so it uses gas. least: t of the smallest module
  refinery: { ...wide(RECIPE.ore), rate: 100, gw: 6e-5, least: 110, line: 'metal' }, ice: { ...wide(RECIPE.ice), rate: 100, gw: 6e-5, least: 110, line: 'gas' }, farm: { ...wide(RECIPE.food), rate: 6, gw: 3e-5, least: 110, line: 'food' }, electronics: { ...wide(RECIPE.electronics), rate: 10, gw: 9e-5, least: 110, line: 'electronics' },
  missiles: { in: { plate: 90 / HEAVY, parts: 80 / HEAVY, fuel: 50 / HEAVY, electronics: 10 / HEAVY }, out: { missiles: 1 }, rate: 20, gw: 6e-5, least: 110, line: 'arms' }, slugs: { in: { plate: 1 }, out: { slugs: 1 }, rate: 20, gw: 6e-5, least: 110, line: 'arms' },
};
export const DEMIURGE = { gives: 1.25, most: 500 };                      // out for 1 in, kg in a day. Its surplus has its own line in the book
export const SKILL = {                                                   // how well a faction does a step. 0: not at all. Over 1: faster, not more than there is in the rock
  exu: { metal: 1.1, gas: .7, food: 1.1, electronics: .8, arms: 1.1 }, gfd: { metal: .9, gas: 1.2, food: .7, electronics: .7, arms: 1.1 }, jsn: { metal: .8, gas: 1.1, food: .8, electronics: 1.1, arms: 1.1 }, nmb: { metal: 1.1, gas: .7, food: .5, electronics: 1.2, arms: 1.1 }, spc: { metal: 1, gas: 1, food: 1.2, electronics: .5, arms: .7 },
  mma: { metal: .8, gas: .8, food: 1.2, electronics: .6, arms: .9 }, cng: { metal: 1.1, gas: .6, food: 0, electronics: 1.2, arms: 1 }, uic: { metal: .9, gas: .8, food: 1.1, electronics: 1.2, arms: .9 }, asi: { metal: 1.1, gas: 1, food: 0, electronics: 1.2, arms: 1.1 },
};
const skill = (by, step) => { const k = by ? SKILL[by][STEPS[step].line] : 1; return k && Math.max(1, k); };
// share of what a structure gets, 0 to 1, and kg of input in a day
export const yieldOf = ({ step, form = 0, tech = 'usual', by = null, crew = 1 }) => Math.min(1, (1 - (1 - FORM[form]) * TECH[tech]) * Math.min(1, by ? SKILL[by][STEPS[step].line] : 1) * crew);
export const rateOf = ({ step, form = 0, tonnes, by = null, speed = 1 }) => (tonnes < STEPS[step].least ? 0 : STEPS[step].rate * PACE[form] * tonnes * skill(by, step) * speed);
// one day of a module. kg: what goes in at most. { in, out, gas }: mass in = mass out, the loss is slag
export function make({ kg = Infinity, demiurge = false, ...m }) { const T = STEPS[m.step], n = Math.min(kg, demiurge ? DEMIURGE.most / DEMIURGE.gives / Object.values(T.in).reduce((a, b) => a + b, 0) : rateOf(m)), k = demiurge ? DEMIURGE.gives : yieldOf(m), goods = {}, out = {}; for (const g in T.in) goods[g] = T.in[g] * n; const all = Object.values(T.in).reduce((a, b) => a + b, 0) * n; let made = 0; for (const g in T.out) if (g !== 'slag') { out[g] = demiurge ? T.out[g] / (1 - (T.out.slag || 0) / Object.values(T.out).reduce((a, b) => a + b, 0)) * n * k : T.out[g] * n * k; made += out[g]; } if (!demiurge) out.slag = Math.max(0, all - made); return { in: goods, out, gas: gasFor(T.gw * m.tonnes) * (n > 0 ? 1 : 0) }; }
