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
// The state goes to the inner page in the address. Where a site does not hand the address on, the inner page takes the same words from the page around it
export const pack = (name, o) => (globalThis.nmbGave = `#${name}=${encodeURIComponent(JSON.stringify(o))}`), given = (name, hash) => { if (hash.startsWith(`#${name}=`)) return hash; try { const h = globalThis.parent !== globalThis && globalThis.parent?.nmbGave; return typeof h === 'string' && h.startsWith(`#${name}=`) ? h : ''; } catch { return ''; } }, unpack = (name, hash) => { try { const h = given(name, hash); return h ? JSON.parse(decodeURIComponent(h.slice(name.length + 2))) : null; } catch { return null; } };
export const armed = (h) => h.parts.some((p) => ['gun', 'missiles'].includes(p.kind));
