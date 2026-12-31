// Numbers of the construction simulation. No logic, no three.js. Every number is a sample for the preview if the line does not say law or known. Units: kg, m, s, J, W.
import { PARTS, FIT, form } from './parts.js';
export const DAY = 86400;
// ---------- goods. stone and ice come from rocks, slag is what nobody can use
export const GOODS = ['ore', 'ice', 'nevenite', 'plate', 'parts', 'supplies', 'fuel', 'slag'];
export const NAMES = { ore: 'Ore', ice: 'Ice', nevenite: 'Nevenite', plate: 'Plate', parts: 'Machine parts', supplies: 'Supplies', fuel: 'Fuel', slag: 'Slag' };
export const RECIPE = { ore: { plate: .5, parts: .12, slag: .38 }, ice: { fuel: .6, supplies: .3, slag: .1 } }; // ordinary ore has no nevenite in it: no recipe makes it
// ---------- rocks. kg of a body, kg/m3. nevenite (the Administrator, 2026-12-22): very rare, but large when found
export const FIELD = { ore: { bodies: 6, kg: [2.5e7, 6e7], density: 3200, parts: { ore: 1 } }, ice: { bodies: 3, kg: [1.2e7, 2.5e7], density: 950, parts: { ice: 1 } } };
export const NEVENITE = { chance: .004, kg: [4e8, 1.2e9], density: 5200, parts: { nevenite: .02, slag: .98 }, far: 9e6 }; // chance: for each rock that a miner opens. far: m from the base. One deposit gives 8,000 to 24,000 t
export const LIGHT = 40e6;                                              // W of mining light at the rock: with .3 of it at work and 2,000 J/kg (deposit.js) that is 6 t/s
// ---------- places, m from the base
export const PLACE = { rocks: 4e5, site: 2.4e6 };
// ---------- craft. dry kg, load kg, push m/s2 with a full load, max speed m/s. Fuel follows from the rocket equation (law); jet: exhaust speed
export const JET = 3e4;
export const CRAFT = { miner: { name: 'Miner', dry: 9e5, load: 1.68e6, push: .35, top: 1500 }, freighter: { name: 'Freighter', dry: 6e5, load: 1.68e6, push: .3, top: 2400 } , tug: { name: 'Tug', dry: 3e5, load: 0, push: .5, top: 1500, len: 60 } };
CRAFT.miner.len = 110; CRAFT.freighter.len = 130;
export const DOCK = 420;                                                // s to come alongside and unload, or to load
export const REFINE = { batch: 4.2e5, rate: 6000 };                     // kg of rock for each batch, and kg/s for each line (one line for ore, one for ice)
// ---------- what crews do
export const GANG = { people: 24, place: 45, weld: .02, repair: 25 };  // a gang: people, kg/s of plate that they put in place in the jig or by hand, m/s of seam (known: heavy seams take about 1 to 5 cm/s with electron beams), kg/s of repair
export const TIER = { basic: 1, complex: 1.5, advanced: 2.5 };          // how much longer a gang needs for the section of such a module
export const LIFT = { kg: 2e6, speed: .25, turn: 900, fuel: 2e-3 };     // one tug moves up to 2,000 t, m/s at which a section goes in, s to take it and to bring it to its way, kg of fuel for each kg
export const SITE = { gangs: 5, jigs: 3, shelter: 900 };                 // shelter: s after an attack in which the crews stay under cover
export const TEAM = 1e6, LARGE = 3e7;                                     // one gang for each 1,000 t of a section, as long as gangs are free. A site heavier than LARGE gets more gangs and jigs, by the root of its mass
export const YARD = { gangs: 8, place: 3 };                             // a yard builds in its slip: more gangs, and arms on rails put plate in place this many times faster. Nothing has to fly in                              // groups of workers and places in the jig at an outpost or on its own site. A yard adds its own
export const CUT = { watts: 8e6, batch: 6e5, back: { plate: .8, parts: .5, nevenite: .9, supplies: .1, fuel: 0 } }; // the salvage cutter (8 MW, parts.js), kg for each batch, share of each good that comes back from a wreck
export const START = { fuel: 2.5e6, supplies: 2e5, plate: 0, parts: 1e5 }; // what the base has at the start
export const FLEET = { miner: 3, freighter: 2 };
// ---------- what makes an empire build faster. Each one is a thing with a place and a mass, and an enemy can hit it
// technology: what a tool of level 1, 2 or 3 does, times level 1. The level is fixed on the day the tool is built. light, load: miner. load: freighter. lift: tug. line: refinery. arms: slip of a yard
export const TECH = { light: [1, 1.6, 2.4], load: [1, 1.5, 2.2], lift: [1, 2, 4], line: [1, 1.6, 2.5], arms: [1, 1.5, 2.2] };
export const HUB = { near: 5e4, host: 3e5, works: .7, trips: 3 };         // m: a refinery so near to a hub is a part of it. m: how near its station must be. share of the mass that a refinery, station or yard needs to work. trips to the ice in the first fuel of a new hub
export const SLIP = { yard1: 330, yard2: 900, yard3: 2600, yard4: 5600, yard5: 330, yard6: 900, yard7: 2600, yard8: 5600, home: 2600 }; // m: the longest ship of a slip. yard5 to yard8: the four sizes again, in a new form
export const ARMS = { yard1: 8, yard2: 16, yard3: 30, yard4: 60, yard5: 8, yard6: 16, yard7: 30, yard8: 60 }; // gangs of a yard. While its slip is empty they work at a site
export const SOVYARD = /yard[48]$/;                                         // the id of a Sovereign yard
export const REACH = 5e6, SEAM = 500;                                     // m: how far a yard sends its gangs. m of seam for one gang
export const REPLACE = { days: 1, from: 'the home yards' };             // a craft that is lost comes back from there
// ---------- what each structure needs for each kg of plate, beside its modules: cable, pipes and motors, then gas, wire and paint, then fuel for the first days
export const MIX = { station: { parts: .05, supplies: .03, fuel: .004 }, yard: { parts: .08, supplies: .012, fuel: .006 }, def: { parts: .06, supplies: .006, fuel: .01 }, ship: { parts: .05, supplies: .02, fuel: .03 }, refinery: { parts: .3, supplies: .02, fuel: .005 } };
export const kindOf = (id) => { const k = id.split('-')[2]; return k === 'refinery' ? k : /^yard/.test(k) ? 'yard' : /^def/.test(k) ? 'def' : /^(station|colony)/.test(k) ? 'station' : 'ship'; };
// ---------- the module of a model -> the part in parts.js. frame: only a room, so no part
export const PART = { reactor: 'reactor1', drive: 'drive2', folder: 'folder1', tank: 'tank', missiles: 'cells', gun: 'rail', laser: 'laser', lance: 'lance', beam: 'beam', emp: 'emp', radiator: 'rad2', bridge: 'bridge1', battery: 'bank', shield: 'shield', flak: 'flak', guard: 'guard', pd: 'guard', sand: 'sand', decoy: 'decoy', sensor: 'sensor', crew: 'berths', hab: 'wheel', cargo: 'cargo', store: 'cargo', crane: 'crane', gyro: 'bank', cold: 'sink', sink: 'sink', belt: 'belt', tool: 'cutter', green: 'green', rocks: 'rocks' };
export const partOf = (m, len) => { const id = m.part || (m.kind === 'gun' && /guard|point|defen[cs]e/i.test(m.name) ? 'guard' : PART[m.kind]); return id ? form(id, m.part ? 1e9 : len) || id : null; };
// fuel that a module takes in before it works, share of its mass
const FILL = { tank: .7, reactor: .01 };
// ---------- the bill: for each section, kg of each good. Modules weigh what parts.js says; nevenite is PARTS[id].nev and nothing else
export function bill(bp, mix = MIX[kindOf(bp.id)]) {
  const fit = bp.tonnes ? FIT[bp.tonnes < 2e4 ? 0 : bp.tonnes < 2e5 ? 1 : bp.tonnes < 1.5e6 ? 2 : 3] : null, same = {}; for (const m of bp.mods) { const id = partOf(m, bp.len); same[id] = (same[id] || 0) + 1; }
  // a ship has the usual fit of its size, whatever number of modules the model shows: they share it (parts.js)
  const part = (id) => (fit ? (Object.values(fit).find((f) => Array.isArray(f) && f[0] === id)?.[1] ?? 1) / same[id] : 1), secs = bp.sec.map(() => ({ plate: 0, parts: 0, supplies: 0, fuel: 0, nevenite: 0 })), mods = bp.mods.map((m) => { const id = partOf(m, bp.len), P = id && PARTS[id], q = P ? part(id) : 0, kg = (P?.mass || 0) * 1000 * q, nev = (P?.nev || 0) * q, fuel = kg * (FILL[P?.kind] || 0); return { ...m, id, tier: P?.tier || 'basic', kg, need: { parts: kg - nev - fuel, fuel, nevenite: nev } }; });
  const inside = mods.reduce((s, m) => s + m.kg, 0), extra = mix.parts + mix.supplies + mix.fuel, plate = bp.tonnes ? Math.max(bp.tonnes * 200, (bp.tonnes * 1000 - inside) / (1 + extra)) : bp.kg, k = plate / bp.kg;
  bp.sec.forEach((s, i) => { const b = secs[i]; b.plate = s.kg * k; for (const g in mix) b[g] += b.plate * mix[g]; for (const j of s.mods) for (const g in mods[j].need) b[g] += mods[j].need[g]; }); const all = { plate: 0, parts: 0, supplies: 0, fuel: 0, nevenite: 0 }; for (const b of secs) for (const g in all) all[g] += b[g]; return { secs, mods, all, kg: Object.values(all).reduce((a, b) => a + b, 0), k };
}
// ---------- how each faction builds. All numbers are samples, times those of the Union. Who works: docs/specs/westerlund-decisions.md, "who flies and who works" and "Kinds of crew" (speed of work: baseline 3, robot 2, metahuman 3, cybernetic 5 at a station, digital 4)
// people: 0 = nobody is there: no crew, no scaffold, no lamp, and no cover after an attack. slips: ships that the capital builds at one time (2 if not given)
// place, weld, repair: speed of one gang. gangs, jigs: how many at a site. back: share that comes back from a wreck. cut: speed of the cutter. mix: goods beside plate
export const STYLE = {
  exu: { crew: 'people', place: 1, weld: 1, repair: 1, gangs: 1, jigs: 1, back: 1, cut: 1, mix: {}, how: 'People in suits build large sections in steel jigs. The thickest plate goes on first.' },
  gfd: { crew: 'robots', place: .67, weld: .67, repair: .67, gangs: 2, jigs: 2, back: 1, cut: 1, mix: { supplies: .4, parts: 1.2 }, how: 'Many robots work at many sections at the same time. Each one is slow, and none of them rests.' },
  jsn: { crew: 'cybernetic people', place: 1.67, weld: 1.67, repair: 1.2, gangs: .75, jigs: .7, back: 1, cut: 1, mix: { parts: 1.2 }, how: 'A few crews close one block completely before the next one starts. The site stays dark.' },
  nmb: { crew: 'machines, with few people to lead them', place: 1.5, weld: 1.5, repair: 1.3, gangs: .8, jigs: 1, back: 1.05, cut: 1.2, mix: { parts: 1.5, supplies: .5 }, how: 'Machine arms place finished modules. It is fast, and it needs many machine parts.' },
  spc: { crew: 'people', place: 1, weld: .9, repair: 1.3, gangs: 1.2, jigs: 1, back: 1.18, cut: 2, mix: { parts: .7 }, how: 'Families build from what they find. A wreck gives them more metal, and in half of the time.' },
  mma: { crew: 'metahumans and tissue', place: 1, weld: .8, repair: 3, gangs: 1, jigs: 1, back: 1.1, cut: 1.5, mix: { supplies: 4 }, how: 'Frames come first, and tissue closes the seams. It eats supplies, and it heals damage fast.' },
  cng: { crew: 'machine bodies', place: 1.33, weld: 1.33, repair: 1, gangs: 1.2, jigs: .8, back: 1, cut: 1, mix: { supplies: .15, parts: 1.3 }, how: 'One mind moves many bodies. Nobody there needs air, food or light.' },
  // two factions of the decisions file, "Two new factions". UIC: people of all kinds, no robots and no AI, slightly behind No More Beyond. ASI: nobody is on board, it grows its ships in the dark
  uic: { crew: 'people of all kinds, no robots', place: 1.15, weld: 1.2, repair: 1.2, gangs: 1.1, jigs: 1.2, back: 1, cut: 1, mix: { parts: 1.35, supplies: 1.5 }, how: 'Open research yards, bright and clean. Everybody may look, and people do every job by hand.' },
  asi: { crew: 'nobody', place: 1.1, weld: .9, repair: .4, gangs: 1.6, jigs: 1.6, back: 1.18, cut: 2, mix: { parts: 1.8, supplies: .05 }, people: 0, slips: 4, how: 'A hull grows in the dark from many points at the same time. It does not repair much: it takes the wreck and grows the next one.' },
};
// ---------- defense: a rail fort. A slug corrects 30 m at the end of its flight (battle.js); a cruiser of 600 m slips away sideways with the push of its class
export const CRUISER = { push: FIT[1].push, half: 60 };                 // half: m, half of the width that it shows
// ---------- the names of the outside world
export const TRADER = 'the Shipping Union';
