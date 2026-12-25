// Numbers of the economy. No logic beyond small sums, no drawing. Every number is a sample if the line does not say law or known. Units: kg, day, credits (cr), GW.
// Who gives, who needs and what a good costs. The rules are in eco.js, the link to the building war in eco-war.js. The request: docs/specs/westerlund-decisions.md, "Interview: crew, experience, economy", answer 10.
import { PARTS, FIT } from './parts.js';
import { RECIPE as ROCK, NEVENITE } from './build-data.js';
// ---------- goods. old: they are in the stores of build.js too. The five new ones exist only here
export const OLD = ['ore', 'ice', 'plate', 'parts', 'supplies', 'fuel', 'nevenite'], NEW = ['rare', 'gas', 'food', 'electronics', 'salvage'], GOODS = [...OLD, ...NEW]; // slag has no buyer: it is what nobody can use
export const NAMES = { ore: 'Ore', ice: 'Ice', plate: 'Plate', parts: 'Machine parts', supplies: 'Supplies', fuel: 'Fuel', nevenite: 'Nevenite', rare: 'Rare metals', gas: 'Reactor gas', food: 'Food', electronics: 'Electronics', salvage: 'Salvaged technology' };
// gas is helium-3 and deuterium for reactors. fuel is what the drives throw out: it comes from ice
export const BASE = { ore: .002, ice: .003, plate: .008, parts: .03, supplies: .02, fuel: .008, nevenite: 50, rare: 2, gas: 100, food: .1, electronics: .5, salvage: 500 }; // cr for each kg when a buyer has exactly what it wants. Set so that no part of parts.js costs less than the goods in it
// ---------- recipes: kg of the inputs -> kg of the outputs. Mass in = mass out. rate: what sets the limit
export const RECIPE = {
  ore: { in: { ore: 1 }, out: ROCK.ore }, ice: { in: { ice: 1 }, out: ROCK.ice },
  electronics: { in: { rare: .1, parts: .95 }, out: { electronics: 1, slag: .05 } }, // workshops with clean rooms: each faction has its own number of them
  food: { in: { supplies: 1.1 }, out: { food: 1, slag: .1 } },                       // a farm: water, air and salts out of ice. An ocean world needs none of it
};
// ---------- what is inside a part: share of its mass. The rest is machine parts (and what bill() says: fuel, nevenite)
export const INSIDE = { basic: { electronics: .005 }, complex: { electronics: .05 }, advanced: { electronics: .05 } };
export const EYES = { sensor: { electronics: .3, rare: .05 }, laser: { electronics: .08, rare: .03 }, lance: { electronics: .06, rare: .03 }, emp: { electronics: .12, rare: .02 }, shield: { electronics: .12, rare: .02 }, relay: { electronics: .3, rare: .03 }, pd: { electronics: .1, rare: .03 } }; // by kind or arm: these win over the tier when they are more
export const HOLD = { cargo: .15, tank: .3 };                              // share that is the part itself. The rest is what somebody puts in it: goods in containers, fuel in a tank (bill() says 70%)
export const WIRE = { station: 4e-4, yard: 6e-4, def: 8e-4, ship: 3e-4, refinery: 1e-3 }; // electronics for each kg of a structure, beside its modules: lamps, valves, radios
export function inside(id) { const P = PARTS[id], kg = P.mass ? P.mass * 1000 * (HOLD[id] ?? 1) : 0, a = INSIDE[P.tier] || INSIDE.basic, b = EYES[P.arm] || EYES[P.kind] || {}, o = { electronics: kg * Math.max(a.electronics, b.electronics || 0), rare: kg * (b.rare || 0), nevenite: P.nev || 0 }; o.parts = Math.max(0, kg - o.electronics - o.rare - o.nevenite); return o; }
// the usual ship of a size (0 to 3) with the arms of a faction. fit: words of doctrine.js. plain: only basic modules with switches and telescopes in place of electronics, no laser, no Folder engine of its own (a larger ship or a gate takes it along). It needs none of the five new goods and no nevenite, so a faction that lost everything can still build it
export function shipGoods(cls, fit = {}, plain = false) {
  const F = FIT[cls], o = { plate: 0, parts: 0, supplies: 0, fuel: 0, nevenite: 0, electronics: 0, rare: 0 }; for (const [k, v] of Object.entries(F)) { if (!Array.isArray(v)) continue; const P = PARTS[v[0]]; if (plain && (P.tier !== 'basic' || P.arm === 'laser')) continue; const n = v[1] * (fit[k] ?? 1), q = inside(v[0]); if (plain) { q.parts += q.electronics + q.rare; q.electronics = q.rare = 0; } for (const g in q) o[g] += q[g] * n; }
  const kg = F.tonnes * 1000, in0 = o.parts + o.electronics + o.rare + o.nevenite; o.plate = Math.max(kg * .2, (kg - in0) / 1.1); o.parts += o.plate * .05; o.supplies = o.plate * .02; o.fuel = o.plate * .03; if (plain) o.parts += kg * WIRE.ship; else o.electronics += kg * WIRE.ship; return o;
}
// ---------- what is burnt, eaten and studied in a day
export const FUSE = 3.54e14;                                             // law: J in 1 kg of deuterium and helium-3 (18.35 MeV for 5 units of mass)
export const BURN = .01;                                                 // share of the gas that burns before it leaves the reactor
export const gasFor = (gw) => gw * 1e9 * 86400 / FUSE / BURN;            // kg for a day of gw of heat: 24 kg for 1 GW
export const BERTH = .1; // sample: share of LOAD that a Sovereign uses while it lies at its capital: the reactors stand by
export const LOAD = .3, HOMEPOWER = 5e-6, EAT = .8;                      // share of its full power that a ship uses on a usual day. GW for each person at home. kg of food for each person (deposit.js)
export const HEAT = [0, 1, 2, 3].map((c) => FIT[c].reactor[1] * (PARTS[FIT[c].reactor[0]].out + PARTS[FIT[c].reactor[0]].heat) / 1000); // GW of heat of a ship at full power
export const SPARE = 2e-5;                                               // kg of electronics for each kg of the fleet: what breaks
export const CREWS = 1.2e-4;                                             // kg of supplies for each kg of the fleet: water and air. The food of crews is small beside that of the people at home; the player's own ship counts it (eco-supply.js)
export const LAB = { level: [0, 1500, 6000], fade: .004, edge: .029, half: 1500 }; // kg of study for level 1, 2, 3. After that a lead: up to edge more strength, half of it at half kg of study, and it fades by this share each day, because the others learn too
export const STUDY = { wreck: 2e-5, xft: 4000 };                         // kg worth a study in each kg of a wreck, times worth of its builder (strength.js). kg in a dead Xenoform
// ---------- the places: what each site of intel-data.js gives. [site, good, kg for each day, days until it is used up at this rate, or 0 = it does not end in any run]. body: what is there
// A gas giant (1e27 kg) and an ocean do not end. There the scoops and the boats are the limit, and those can be lost
export const PLACES = [
  ['Calder', 'an ocean world', ['food', 3.4e6, 0]], ['Meridian', 'a desert world near the star', ['rare', 4.6e4, 420], ['ore', 1.5e7, 700]], ['Vane', 'an iron belt', ['ore', 2e7, 600], ['rare', 1.4e4, 260], ['ice', 4.5e6, 500]],
  ['North Shoal', 'a belt of ice and old wrecks', ['ice', 8e6, 800], ['ore', 0.8e7, 500], ['food', 2e6, 0, 'farm'], ['salvage', 55, 300]], ['South Shoal', 'a belt that Xenoforms guard', ['nevenite', 1500, 900], ['ore', 1e7, 600], ['ice', 3e6, 500]],
  ['Ostrava', 'a gas giant with rings of ice', ['gas', 1500, 0], ['ice', 13e6, 900]], ['Sable', 'a broken moon', ['ore', 2.2e7, 800]], ['Tern', 'a gas giant', ['gas', 900, 0], ['ice', 6e6, 600]], ['Corrie', 'a moon of rock', ['ore', 0.9e7, 500], ['nevenite', 250, 300]],
  ['Lantern', 'a field of wrecks and tissue', ['ore', 1.5e7, 600], ['ice', 6e6, 600], ['food', 9.5e5, 0, 'farm'], ['gas', 170, 700], ['salvage', 50, 400], ['nevenite', 300, 400]], ['Quiet Reach', 'a dead world', ['rare', 3e4, 380], ['ore', 1.3e7, 700], ['ice', 3e6, 600], ['nevenite', 300, 400]],
  ['The Narrows', 'a storm giant that nobody owns', ['gas', 800, 0], ['salvage', 40, 200]], ['West Drift', 'an ice world with gardens', ['ice', 8e6, 800], ['ore', 0.9e7, 500], ['food', 2e6, 0, 'farm']], ['Cold Lane', 'a lava world', ['rare', 4.4e4, 400], ['ore', 2e7, 700], ['ice', 3e6, 500], ['nevenite', 350, 400]],
];
export const HEART = { ore: 3e6, ice: 2e6 };                             // the rock at the capital of each faction. Nobody can take it, so a faction can always begin again
export const CORE = { gas: .45, food: .45 };                               // share of the first need of a faction that its capital makes itself: old gardens, and gas out of ice. Little, but nobody can take it
// ---------- the factions: people in colonies (they eat), tonnes of electronics that the workshops can make in a day, kg that the laboratories study in a day, credits. way: how it lives
export const FACTION = {
  exu: { people: 3.0e6, shops: 4.5e4, labs: 15, purse: 6e6, way: 'The inner worlds: oceans, metal and people. No gas giant is theirs.' },
  gfd: { people: .9e6, shops: 3e4, labs: 15, purse: 8e6, way: 'The rings and moons of a giant: gas and ice without end. No rare metals and few farms.' },
  jsn: { people: 1.2e6, shops: 1.7e5, labs: 20, purse: 6e6, way: 'Fine workshops above a gas giant. They buy the metals for them, and food.' },
  nmb: { people: .35e6, shops: 1.5e5, labs: 45, purse: 9e6, way: 'No world. Nevenite from Xenoform space, and the best workshops. Gas, food and metals come from customers.' },
  spc: { people: .9e6, shops: 1e4, labs: 5, purse: 5e6, way: 'Growers, salvagers and haulers: food, old technology, and freight for everybody.' },
  mma: { people: .8e6, shops: 2.5e4, labs: 20, purse: 5e6, way: 'It grows what it eats. Nobody trades with it, so it takes what it lacks.' },
  cng: { people: 0, shops: 1.9e5, labs: 40, purse: 7e6, way: 'Machine bodies: no food at all. Metals and electronics to sell, no gas.' },
  uic: { people: 1.2e6, shops: 1.7e5, labs: 60, purse: 6e6, way: 'Gardens and open laboratories. They buy metals, and every wreck that teaches something.' },
  asi: { people: 0, shops: 1.6e5, labs: 60, purse: 1.4e7, way: 'One mind and its machines. It pays absurd prices for Xenoform technology.' },
};
export const PAYS = { asi: { salvage: 4 }, nmb: { salvage: 1.5 }, uic: { salvage: 1.5 }, mma: { salvage: 1.5 } }; // times BASE: what a good is worth to a faction beside its need
export const NOTRADE = [['exu', 'gfd'], ...['exu', 'gfd', 'jsn', 'nmb', 'spc', 'cng', 'uic', 'asi'].map((f) => ['mma', f])]; // decisions, "Who the factions are": Union and Federation do not trade, nobody trades with the Reach
// ---------- market and freight
export const MARKET = { days: 30, floor: 2e4, k: .6, least: .25, most: 6, fee: .03 }; // days: the stock that a faction wants. floor: cr of stock that it wants of anything. price = (wanted / stock) ^ k, between least and most
export const PURSE = { least: .5, most: 1.5 };                           // how much the money of a faction moves its prices: the root of purse / first purse, between these
export const WAY = { cr: 8e-4, fuel: .01, days: 2, lost: .004, war: .06, room: 6e7 }; // for each hop: cr and kg of fuel for each kg, days (the Folder engine cools), chance that a convoy is lost, and beside an enemy. room: kg that the carriers of one faction take on in a day
// ---------- the war for places
export const ARMY = { guard: .35, fort: 1.5, home: 8, want: .9, keep: .34, rest: 12, hold: 12, take: .5, back: .02 }; // guard: share of a fleet that watches its places. fort: large ships of the Union that the guns of a place are worth, home: beside the capital. want: it fights for a good only when its price there is at least this many times BASE (without the purse). keep: share that stays at home. rest: days between two attacks. hold: days of a blockade. take: what works on the day after a place was taken; back: repair for each day
export const PLAIN = .6, LEVEL = .01;                                    // strength of a ship with basic modules only, against its usual one. more for each level of technology. Level and lead together stay under 5%, measured by the research session: more breaks the order of strength.js
export const XFT = { chance: .016, ships: 3, works: .25, dies: .2 };     // for each day: they appear at a place. ships that they destroy, what works after it, chance that one of them dies there
export const RAID = .5;                                                  // share of a convoy that a raider keeps
// ---------- a place of space-gen.js, read as a source: what a body, a ring, a field or a comet gives. The same goods and the same units as PLACES
export function gives(p) {
  const o = {}, add = (g, rate, days) => { const q = o[g]; if (!q) o[g] = { good: g, rate, days }; else { q.days = q.days && days ? Math.max(q.days, days) : 0; q.rate += rate; } }, body = (w, k) => { if (!w) return; if (w.type === 'gas') add('gas', 900 * k, 0); if (w.type === 'ice') add('ice', 2e7 * k, 900); if (w.type === 'ocean') { add('food', 3e6 * k, 0); add('ice', 1e7 * k, 0); } if (w.type === 'desert' || w.type === 'dead') { add('ore', 2.5e7 * k, 800); add('rare', 1.2e4 * k, 400); } if (w.type === 'lava') { add('rare', 3.5e4 * k, 400); add('ore', 2e7 * k, 800); } }; // lava: heat has parted the metals already
  body(p.world, 1); for (const m of p.moons || []) body(m, .4); if (p.ring) add(p.ring.ice ? 'ice' : 'ore', 3e7, p.ring.kind === 'vast' ? 0 : 900); const f = p.field; if (f) { if (f.ice) add('ice', 1.5e7 * f.many, 500); else add('ore', 2.5e7 * f.many, 600); if (f.metal) { add('rare', 4e4 * f.many, 300); add('ore', 1e7, 300); } if (f.neven) add('nevenite', 900, 500); } if (p.comet) add('ice', 1.2e7, 200); if (p.event?.kind === 'tide') add(p.event.icy ? 'ice' : 'ore', 4e7, 900);
  return Object.values(o);
}
export const QUEST = { raremetal: 'rare', gas: 'gas', food: 'food', electronics: 'electronics', salvage: 'salvage' }; // the words of quests.js and tags.js -> goods
export const YEAR = 365;                                                 // days between two paydays. The unit of money is the credit of the price list in parts.js. Sample: 2,500 cr for an ordinary crew member and year
export { NEVENITE };
