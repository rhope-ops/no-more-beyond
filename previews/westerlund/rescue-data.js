// Numbers and tables of rescue.js, salvage.js and tow.js. Data and small sums only. Every number is a sample, if the line does not say law or name who decided it. Units: kg, m, s, J, W, day, credits (cr).
import { PARTS } from './parts.js';
import { SITES, WAR, NAMES, HOPDAYS, HULLS } from './intel-data.js';
import { CUT } from './build-data.js';
import { CARRY } from './yard-life.js';
export { SITES, NAMES, HOPDAYS, CARRY };
export const DAY = 86400, SIGMA = 5.67e-8; // law: Stefan and Boltzmann
export const FLEETS = ['spc', 'exu', 'jsn', 'nmb', 'gfd', 'mma', 'cng', 'uic', 'asi'];

// ---- what a body needs. air: share of the oxygen of a person. heat: W that it gives off. sleeps: cold sleep works for it. core: it leaves in its own core (the Reach, The Congress)
export const BODY = {
  person: { air: 1, heat: 100, sleeps: true }, xeno: { air: .9, heat: 110, sleeps: true }, cyborg: { air: .8, heat: 100, sleeps: true },
  tissue: { air: .5, heat: 80, sleeps: true, core: true }, machine: { air: 0, heat: 40, sleeps: true }, body: { air: 0, heat: 60, sleeps: true, core: true },
};
export const O2 = .84;                              // law: kg of oxygen for a person and day (NASA planning value)
// a pod: kg of oxygen, J of battery and kg of ice for each seat. area: m2 of skin. Its radiator opens and shuts, so it loses between shut and open
export const POD = { o2: O2 * 20, J: 2.5e8, ice: 40, area: 12, seat: 3, spare: 1.1 /* seats for 110% of the crew */, least: 2, push: 60 /* m/s */, dv: 300, beacon: 100, life: 60 /* W for each body that is awake */, open: .8, shut: .01, takes: .2 /* share of the light of the star that it takes in, open */ };
export const HULK = { o2: O2 * 60, area: 200, each: 2, ice: 400, beacon: 1000 }; // a dead ship: people wait in the citadel. The battery is the one of the fight
export const COLD = 293, WARM = 313, ICE = 3.34e5;  // K, K, J/kg (law)
export const SLEEP = { share: .1, risk: .0006, beacon: 5 }; // cold sleep: share of air and heat, chance of death for each body and day, W of a beacon that calls now and then
// ---- who hears. A radio call is heard by the root of its power (law), and an array hears three times as far
export const RADIO = { m: 4e10, watts: 100, array: 3, leak: .12, dust: .8, shadow: .05 }; // leak: chance that somebody else hears an aimed call. shadow: for each rock, chance that an ear is behind it, up to one day
export const TRIP = { least: .2, far: 2.2, late: .25 }; // days for the way inside one site: least + far x d / 1e11 m. late: days until somebody decides
export const PASS = .012;                           // chance for each day and ear that a silent boat is found by accident, times what the site hides
export const SWEEP = 150;                           // days: the longest drift. Scavengers look through every old field, so who still lives then is found

// ---- who comes and what it wants. The order of the three: friend, neutral, foe. go: chance that it comes at all. The interview of 2026-12-23 and "Boarding by faction" decide the character, the numbers are samples
// end: free | fee | favor | prison | convert | robbed. ask: false = nobody asks the person in the pod. x: times the usual fee
const T = (end, o = {}) => ({ end, ask: end !== 'prison' && end !== 'robbed', x: 1, ...o });
export const COMES = {
  exu: { go: [.95, .75, .7], terms: [T('free'), T('fee', { x: .5 }), T('prison', { days: 60, ransom: 30000 })], holds: .1, says: ['We bring you home', 'You pay for the fuel, nothing more', 'You are a prisoner of the Union, and you get a trial'] },
  gfd: { go: [.9, .6, .8], terms: [T('free'), T('favor', { days: 14 }), T('prison', { days: 110, ransom: 60000 })], holds: .5, says: ['Back under our flag', 'Friend or foe. Show us which one you are', 'You belong to the Emperor now'] },
  jsn: { go: [1, .95, .85], terms: [T('free'), T('free'), T('prison', { days: 21, ransom: 0 })], holds: 0, says: ['Rest. You are safe', 'Nobody is left out here', 'You sleep, and then we send you home'] },
  nmb: { go: [.9, .7, .5], terms: [T('fee', { x: .6 }), T('fee', { x: 1.6 }), T('fee', { x: 3 })], holds: 0, says: ['A small invoice, for a friend', 'Here is the contract', 'Our price for you is higher'] },
  spc: { go: [.95, .85, .6], terms: [T('free'), T('fee', { x: .8 }), T('robbed', {})], holds: 0, says: ['Family does not pay', 'A fair price, and you can owe it', 'We take what you have, and we let you go'] },
  uic: { go: [1, .95, .9], terms: [T('free'), T('free'), T('free')], holds: 0, says: ['Welcome', 'We ask for nothing', 'You shot at us. Come in, you are cold'] },
  cng: { go: [.9, .8, .7], terms: [T('free'), T('convert', { days: 5 }), T('convert', { days: 30 })], holds: 0, joins: .12, says: ['A room with air is ready for you', 'You are free to go. First, listen to our offer', 'The same offer for everybody. Think about it for a month'] },
  mma: { go: [.8, .8, .9], terms: [T('free'), T('convert', { ask: false }), T('convert', { ask: false })], holds: 1, says: ['You are one of us', '', ''] },
  asi: { go: [.6, .3, .15], terms: [T('favor', { days: 20 }), T('favor', { days: 30 }), T('robbed', {})], holds: 0, says: ['You are useful', 'I want something, later', 'You have nothing else that I want'] },
};
export const PIRATE = { share: .09, terms: { end: 'robbed', ask: false, x: 1 } }; // share of the ships that fly a flag that is not theirs (decisions: any ship can turn up stolen)
export const FEE = { base: 2000, seat: 700, hop: 2500, debt: 1.15, year: .1 }; // cr. debt: times, when it is not paid at once. year: interest
export const PURSE = 20000;                         // cr: the most that a person carries
export const STAND = { friend: .3, foe: -.3 };
export const REFUGE = 'The Narrows';                // nobody owns it: an anchorage of scavengers, open to all
export const WORK = { days: 20, more: 15, most: 110 }; // days of work for the first small ship on loan, more for each one that was lost
export const OUT = { ask: .45, late: 25, hurt: 30 }; // prison: chance to get away, days more when it fails. hurt: days in bed for who breaks out of a ship of the Reach
export const OWNROOMS = ['mma', 'cng', 'asi'];       // whose hulls nobody else can live in
export const home = (P) => (P.kind === 'tissue' ? 'mma' : P.kind === 'body' ? 'cng' : P.faction === 'asi' ? 'asi' : 'human'); // a robot of the Federation lives in the hulls of people
export const lives = (P, f) => (OWNROOMS.includes(f) ? f : 'human') === home(P);
export const LENT = { exu: 'exu-P-role1', gfd: 'gfd-R-role3', jsn: 'jsn-A-ship1', nmb: 'nmb-P-role1', spc: 'spc-R-role1', uic: 'uic-A-ship2', mma: 'mma-P-ship1', cng: 'cng-A-ship2', asi: 'asi-A-ship1' }; // the usual small ship. The Congress has none, so it lends a place on a larger one

// ---- calls of others. TRAP: chance by who makes them. signs: [what is seen, chance when it is real, chance when it is a trap]
export const TRAP = { chance: .16, by: { mma: 3, asi: 2, spc: .5, uic: 0, jsn: .2, exu: .3, gfd: .6, cng: .3, nmb: .5 } };
export const SIGNS = { listen: [['The voice repeats itself word for word', .12, .5], ['It names no ship', .15, .5], ['Other pods answer each other', .55, .12]], scan: [['No debris near it', .1, .55], ['A warm body behind it', .06, .6], ['The hull shows real damage', .85, .3], ['Its battery is falling', .7, .2]] };
export const REWARD = { own: 900, other: 300, hand: 1200 }; // cr for each person: from their own faction, from others, from who wants the prisoner
export const FEEL = { rescued: .06, gone: -.02, handed: -.25, robbed: -.2 };

// ---- salvage. A wreck belongs to somebody. holds: days that the builder's fleet asks for its ship (Infinity: a warship keeps its flag). law: who may take it, in order
export const LAW = {
  exu: { holds: Infinity, core: 0 }, gfd: { holds: Infinity, core: 0 }, jsn: { holds: 60, core: 0 }, nmb: { holds: 90, core: 0 }, spc: { holds: 5, core: 0 },
  uic: { holds: 20, core: 0 }, cng: { holds: 30, core: 1 }, mma: { holds: 20, core: 1 }, asi: { holds: 0, core: 0 }, xft: { holds: 0, core: 0 },
};
export const CLAIM = -.06;                           // what another claimant thinks of who takes the wreck
export const FREE = 30;                             // days after which an old field belongs to nobody
// what the builder's people think of each act, if they know it: change of standing. bodies: for each ten dead
export const MIND = {
  exu: { cut: -.12, tow: -.1, take: -.15, home: .12, left: -.02, robbed: -.2, back: .25 }, gfd: { cut: -.2, tow: -.2, take: -.3, home: .06, left: 0, robbed: -.1, back: .3 }, jsn: { cut: -.05, tow: -.06, take: -.08, home: .15, left: -.05, robbed: -.25, back: .2 },
  nmb: { cut: -.08, tow: -.08, take: -.1, home: .03, left: 0, robbed: -.05, back: .25 }, spc: { cut: 0, tow: 0, take: -.02, home: .08, left: -.03, robbed: -.15, back: .15 }, uic: { cut: -.02, tow: -.02, take: -.03, home: .12, left: -.03, robbed: -.2, back: .15 },
  cng: { cut: -.06, tow: -.06, take: -.1, home: .02, left: 0, robbed: 0, back: .15, core: .35, sold: -.7 }, mma: { cut: -.03, tow: -.03, take: -.05, home: 0, left: 0, robbed: 0, back: .05, core: .3, sold: -.6 }, asi: { cut: -.02, tow: -.02, take: -.02, home: 0, left: 0, robbed: 0, back: .05 }, xft: {},
};
export const RACE = { spc: .3, asi: .2, nmb: .15, uic: .1, exu: .06, gfd: .12, jsn: .05, cng: .06, mma: .12, own: .4, winner: .35 }; // chance that a ship that sees the field comes for the wreck
export const JOB = { gang: 6, move: 1.2e5, hand: 2e4, seam: 5e4, eff: .3, safe: { reactor: 1, ammo: .5 }, blow: { reactor: .35, ammo: .05 }, hot: .3, hours: 1 / 8, fight: .04, rough: { fast: 3, back: .6, hurt: [.3, .6] } }; // gang: people. move: kg of modules for each gang and day. hand: kg of hull without a cutter. seam: J of light for each kg of wreck that comes off. eff: share of the light that does work. safe: days to make it safe. blow: chance for each day while it is not. hot: share of the work that people can do near an open reactor. hours: longest step, days. rough: work without care: times the speed, share of the plate and scrap that is still good, damage that each part gets
export const KEEP = { slow: .4, fail: .08, hurt: .35, rash: .2, more: [.15, .4] }; // to save a whole module: share of the usual speed. chance that a try fails: at least, more by its damage, more without care. more: the damage that a failed try adds
export const STRAY = { share: .5, days: .1 };        // share of the loose pieces that a crew can still catch, less for each day: they drift away
export const XENO = { kg: 60, day: 4, wakes: .05 };  // research goods that people can take out of a dead Xenoform: kg in all for 60,000 t, kg for each gang and day, chance for each day that something in it moves
export const BACK = CUT.back;                       // share of each good that comes back
// ---- money, until eco.js of the economy session is here: the same unit and the same base prices. A swap changes this block only
export const BASE = { plate: .008, parts: .03, supplies: .02, fuel: .008, nevenite: 50, ore: .002, food: .1, electronics: .5, rare: 2, salvage: 500 };
export const USED = { part: .25, again: .8, all: .9, half: 90, glut: 8e5, want: { plate: 6e7, parts: 2e7, nevenite: 4000, salvage: 40, electronics: 1e6, rare: 2e5, food: 5e6, supplies: 5e6, fuel: 2e7, ore: 1e8 }, k: .6, least: .25 }; // part: share of the price of a new one. again: times for each one sold at this place, all: at any place. glut: cr of used things that all places together take before the price is at a quarter. half: days in which half of that is forgotten. want: kg of a good that a place takes at the full price
export const scrap = (id, kg) => { const P = PARTS[id], nev = Math.min(kg, (P?.nev || 0) * kg / Math.max(1, (P?.mass || 1) * 1000)); return { parts: (kg - nev) * BACK.parts, nevenite: nev * BACK.nevenite }; }; // the goods in a cut part. The rest is slag
// ---- towing and refit
export const LEAST = .25;                            // share of the hull that must hang together for a tow or a flight
export const TOW = { most: 3, tear: .08, ambush: .05, tug: 9000, spin: .5 }; // most: the field closes round so many times what the ship is rated for (assumption, a question for the Administrator). tear: chance for each hop that a badly hurt hull loses a piece. ambush: for each hop. tug: cr for each hop of a hired tug and 10,000 t
export const YARD = { hull: 2.5, foreign: 1.3, rooms: .08, labor: .1, fit: .15, least: 2, slow: 1.25, slip: [330, 900, 2600, 5600], days: [14, 26, 48, 90] }; // hull: times the price of plate, for a seam in place. fit: share of the price of a part to take it out and put it in. days: for a new ship of the size (COST.build in intel-data.js)
export const SPOT = { rate: 3e4, spare: .1, most: .85, to: .25 }; // repair on the spot: kg of a hurt part for each gang and day, spares as a share of what is hurt, a part above most is lost, and the damage that stays
export const foes = (a, b) => a !== b && WAR.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
export const site = (name) => SITES.find((s) => s[0] === name);
export const hops = (a, b) => { const p = site(a), q = site(b); return a === b ? 0 : Math.max(1, Math.ceil(Math.hypot(p[1] - q[1], p[2] - q[2]) / .4)); };
export const bases = (f) => SITES.filter((s) => s[3] === f).map((s) => s[0]);
// one random source for each question, so nothing that happens elsewhere moves the dice
export const rnd = (...key) => { let h = 2166136261; for (const c of key.join('/')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// what a new ship costs: its parts and the hull round them
export const priceNew = (ship) => { let cr = 0, t = 0; for (const p of ship.parts) if (p.kind !== 'none') { cr += (PARTS[p.part]?.cost || 0) * p.share; t += (PARTS[p.part]?.mass || 0) * p.share; } return cr + Math.max(ship.tonnes * 200, (ship.tonnes - t) * 1000) * BASE.plate * YARD.hull; };
export const priceOf = (f) => Math.ceil(priceNew(HULLS[LENT[f]]));
