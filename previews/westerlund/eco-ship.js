// What a used ship is worth: whole, damaged or a wreck. One rule with the used modules: value() of salvage.js for each part. Pure: no world, no drawing. Who buys: acts of join-economy.js
//   shipPrice(rec, { flies, spot, sold, all })   rec: the ledger of join-salvage.js { fleet, cls, hull, frame, pieces, mods }. Gives { credits, pieces, x }. pieces: what its modules and its steel bring one by one on the same market
// Every number is a sample
import { value } from './salvage.js';
import { USED, BACK, BASE } from './rescue-data.js';
import { STRENGTH } from './strength.js';
export const SCALE = .5;                                                 // the one factor for the prices of new parts, new ships, refits and missing parts, against the price list of parts.js. A used part gives USED.part (.25) of the list. A whole ship gives at most .25 x WHOLE x 1.5 = .49 of it: always less than new parts cost, so nobody earns with a refit
export const WHOLE = 1.3, WRECK = .8, SPOT = .35, MAKER = [.8, 1.5], AGAIN = .85, FRAME = 2; // times the worth of the parts: a ship that flies (nobody has to take it apart and build it in), a wreck in a port, a wreck where it lies (the buyer sends the tug and the people). MAKER: what the name of the builder can do. AGAIN: for each ship sold before, half of it is forgotten in USED.half days. FRAME: times the worth of the plate for a hull that flies
export const maker = (f, cls) => Math.max(MAKER[0], Math.min(MAKER[1], Math.sqrt(STRENGTH[f]?.level[cls] ?? 1)));
const sum = (l, f) => l.reduce((n, q) => n + f(q), 0), plate = (kg) => kg * BACK.plate * BASE.plate;
export function shipPrice(rec, { flies = false, spot = false, sold = 0, all = 0 } = {}) {
  const pieces = sum(rec.mods, value), hull = plate(rec.hull + (flies ? 0 : sum(rec.pieces || [], (p) => p.kg * .3))), x = (flies ? pieces * WHOLE * maker(rec.fleet, rec.cls) + hull * FRAME * (rec.hull / Math.max(1, rec.frame)) : (pieces + hull) * (spot ? SPOT : WRECK)) * AGAIN ** sold, G = USED.glut, F = (z) => -G / (1 + z / G);
  return { credits: Math.floor(F(all + x) - F(all)), pieces: Math.round(F(all + pieces + hull) - F(all)), x };
}
