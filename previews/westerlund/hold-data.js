// Numbers of the holdings: places that the player owns. No logic. The plan: docs/tasks/westerlund-holdings.md. Every number is a sample. Units: kg, days, credits
export const EVERY = 5;                                                   // days in one step
// need: goods that go into it. people: the least to begin, then for full work. store: kg that lie there at most. ground: what must be in the hex
export const KINDS = {
  camp: { name: 'Camp', need: { plate: 1.7e5, parts: 3e4, supplies: 2e4, food: 1e4 }, least: 4, people: 6, beds: 12, store: 1.5e6 },
  mine: { name: 'Mine', from: 'camp', need: { plate: 6e5, parts: 5e5, electronics: 1e4 }, least: 4, people: 16, beds: 24, store: 6e6, ground: ['ore', 'ice'] },
  farm: { name: 'Farm', from: 'camp', need: { plate: 3.5e5, parts: 1.8e5, supplies: 4e4, food: 1e4 }, least: 4, people: 10, beds: 16, store: 4e6 },
  refinery: { name: 'Refinery', from: 'camp', need: { plate: 5e5, parts: 4e5, electronics: 1.2e4 }, least: 4, people: 12, beds: 18, store: 6e6 },
  dock: { name: 'Dock', from: 'camp', need: { plate: 6e5, parts: 3.5e5, electronics: 8e3 }, least: 4, people: 12, beds: 20, store: 5e6 },
  post: { name: 'Listening post', from: 'camp', need: { plate: 2.5e5, parts: 1.5e5, electronics: 2e4 }, least: 4, people: 6, beds: 10, store: 2e6 },
};
export const FARM = { food: 150, supplies: 300 }, REFINE = { ore: 4e4, ice: 4e4 }, DOCK = { mend: .05, plate: 2e4, parts: 8e3 }, POST = { range: 12, rest: 15 };
export const GROUND = { rocks: ['ore', 1.6e8, 4.2e8], moon: ['ore', 3e8, 8e8], ring: ['ice', 1.8e8, 4.8e8], ice: ['ice', 1.6e8, 4.2e8] }; // what a hex gives: rock, from kg, to kg
export const DIG = { day: { ore: 1.5e5, ice: 1.8e5 }, yield: .68, spare: .002, hand: .35, heap: .25 };                 // kg of rock in a day at full work. yield: a small furnace against a refinery. spare: machine parts for each kg of rock. hand: what a camp digs without machines, share of a mine: enough for the pay, and it helps to build the mine. heap: share of the store at which a camp stops to dig
export const ASSEMBLE = 1500;                                             // kg of machine parts and electronics that one person puts in place in a day. Plate: GANG in build-data.js
export const QUIET = .7;                                                   // work of a mine that shows no light and few flights
export const EAT = { food: 1.8, supplies: 5 }, RESERVE = 90;              // kg for each person and day (food: decisions of 2026-12-23). RESERVE: days that stay in the store when goods are sold
export const WEAR = .0006, MEND = .01, DEAD = .25;                        // hull: lost in a day, mended in a step at most, given up under this share
export const HOME = { weight: .4, room: 30, own: .6, green: .3 };         // how people live there (needs() in mood.js)
export const OWN = .5;                                                    // share of the tanks of the ship (join-supply.js) that founding never touches
export const HIRE = .15, MOST = 24;                                       // fee for settlers, share of a year of pay. MOST: in one band
export const AGAIN = .4;                                                  // share of the goods to build on a ruin
export const LIMIT = { first: 2, most: 8 };                               // holdings: at the start, and with much Command
export const CHARTER = { share: .25, plate: 4e6, load: 3e6, least: 3e5, wait: 30, lot: 2, budget: .3, floor: 5000, stay: 10, again: 20, back: .9 }; // share of the sale for the port. plate: for its ship. load, least: kg. wait: days until it flies with less. lot: days of need that a port buys in one day (LOT in join-economy.js). budget: share of the money of the player that the leader may spend in 30 days on what is missing there. floor: credits that the leader leaves to the player (food and water are bought also under it). stay: days that a freighter waits with goods that the port does not buy. again: days until the leader finds another freighter for one that is lost, and between two orders. back: share of the plate that the port gets back from a freighter that it cuts up
export const FLAG = .15, CLAIM = { share: .1, least: 1500, days: 365 };   // share of each sale for the flag. CLAIM: what a faction asks from a holding without a flag, one time a year
export const DANGER = { young: 60, rest: 45, near: 10, pirates: .15, fleet: .3, quiet: .5, armed: .8, open: 1, cover: .3 }; // young: days without an attack after the founding. rest: days between two. near: hexes. pirates, fleet: chance in a step when they are there. quiet, open: how well it is seen. armed: times that. cover: when a fleet of the flag is there
export const ASKS = { share: .25, least: 1500, most: 30000 };             // a demand, share of the worth of the store
export const FORCE = { person: .01, armed: .35 }, ROB = { store: .4, hull: [.1, .3] }, ARMS = { parts: 4e4, electronics: 2e3 }; // strength in Union ships of the middle size (might() in intel.js). ROB: at most. ARMS: goods for the guns
