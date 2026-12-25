// The ship of the player in every scene of the Union way: plain data for the fight. Pure. The picture of the same ship: start-view.js. ship: what person() of start-union.js gives
import { HULLS } from './intel-data.js'; import { toShip } from './ship-rules.js'; import { PARTS } from './parts.js';
const copy = (o) => JSON.parse(JSON.stringify(o)), hands = (h, n) => { while (h.crew.length < n) h.crew.push({ kind: 'person', at: -1, p: [...h.citadel] }); return h; };
// Two ships of the plan have a model and no line in intel-hulls.js. Every ship of one size has the same total of each kind of part (shipdata.js), so they borrow a hull of the same yard: a sample
const BORROW = {
  watch: (s) => hands({ ...copy(HULLS['exu-P-role3']), id: 'exu-P-ship1', name: s.name }, s.people),
  // a miner: no gun and no missile. Its crew: those whose place is still there, and the rest outside of a station
  ilmenite: (s) => { const h = copy(HULLS['exu-P-role1']), old = h.parts, keep = old.filter((p) => !['gun', 'missiles'].includes(p.kind)); h.parts = [...keep, ...[['cutter', [58, 0, 14]], ['cutter', [58, 0, -14]], ['crane', [6, 9, 0]]].map(([part, p]) => ({ part, kind: PARTS[part].kind, name: PARTS[part].name, p, r: 4, share: 1, run: 'inter', seats: 1, plate: null }))]; h.crew = h.crew.map((m) => ({ ...m, at: keep.indexOf(old[m.at]) })); h.crew.splice(0, h.crew.length, ...[...h.crew].sort((a, b) => b.at - a.at).slice(0, s.people)); return { ...h, id: 'exu-P-mining', name: s.name }; },
};
// dead: people that the ship lost on the way
export function hullOf(ship) { const h = whole(ship); for (let n = Math.min(ship.dead || 0, h.crew.length - 3); n > 0; n--) { const i = h.crew.findLastIndex((m) => m.at === -1); h.crew.splice(i < 0 ? h.crew.length - 1 : i, 1); } return h; }
function whole(ship) { if (ship.design) return hands(toShip(ship.design, { name: ship.name, fleet: 'exu' }), ship.people); return BORROW[ship.id]?.(ship) || { ...copy(HULLS[ship.hull]), name: ship.name }; }
// what one page gives to the next behind the # of its address: plain data as text. A line that is damaged gives null
export const pack = (name, o) => `#${name}=${encodeURIComponent(JSON.stringify(o))}`, unpack = (name, hash) => { try { return hash.startsWith(`#${name}=`) ? JSON.parse(decodeURIComponent(hash.slice(name.length + 2))) : null; } catch { return null; } };
export const armed = (h) => h.parts.some((p) => ['gun', 'missiles'].includes(p.kind));
// The raider of the first order fits the ship of the player. A small ship of 12 people meets one that an old fight left with half a gun and nothing else: sample, measured in own-ship.test.mjs
export function raider(ship, early = false) { // early: a part of its crew is still on the wreck
  const h = strong(ship); if (early) { const n = Math.ceil(h.crew.length * .6); h.crew = h.crew.slice(0, n); } return h;
}
function strong(ship) {
  const h = { ...copy(HULLS['spc-R-role1']) }; if (ship && !ship.design && ship.id !== 'ilmenite') return h;
  const old = h.parts, keep = old.filter((p) => !['cells', 'beam'].includes(p.part) && !(p.arm === 'laser')); for (const p of keep) { if (p.arm === 'rail') p.share *= RAID.gun; if (p.plate) p.plate.t *= RAID.plate; if (p.kind === 'shield') p.share *= RAID.shield; } h.parts = keep; h.crew = h.crew.map((m) => ({ ...m, at: keep.indexOf(old[m.at]) })).slice(0, RAID.crew); return h;
}
// after so many turns it has enough and runs, sooner from a ship that has no gun for the long way
export const nerve = (ship) => (!ship || hullOf(ship).parts.some((p) => p.arm === 'rail') ? 10 : 4);
export const RAID = { gun: .5, plate: .5, shield: .3, crew: 12 };
