// What cybernetic people may tell at a dock. Pure, no dice: the throw itself is that of loyal.js, one in 30 days. Law 5: docs/tasks/westerlund-mines-and-minds.md, section 3. The design: "Secrets, second design" in docs/tasks/westerlund-people.md
//   open(ships, f, items, H)               the pieces that have no answer for the faction f yet, the most important first. Nothing is saved: the page, the answer and the hold of the ship ask each time
//   price(ships, f, items, H)              what "keep" costs now: { n: people who pay or can break it, most: the most that one of them loses, low: how many then stand under LOW }
//   order(ships, f, items, H, 'keep' | 'tell')      the answer of the player, one time for each piece, faction and ship. To keep a piece costs each person who knows it COST of their loyalty to the captain. To tell is free
//   slip(crew, i, f, item, { H, ship, waits })       the chance that person i tells it: 1 with leave, else a chance only under LOW. waits: the question stands at the dock of the player, so nobody speaks without an order
// ships: { ship: crew }. items: [{ id, d: the day the ship learned it, matters 0..1, secret }], from the leaders. H: { item: { faction: { ship: 'keep' | 'tell' } } }, plain data in the save
import { KIND, HOME, DEPT } from './people.js';
// COST and LOW: the Administrator and law 5. LEAK: the chance at a loyalty of 0, as for other people who are torn to the end (TELLS in loyal.js)
export const COST = 2, LOW = 15, LEAK = .5;
const linked = (crew, i, f) => KIND[crew.kind[i]] === 'cyborg' && (HOME[crew.home[i]] === f || crew.serve === f); // their link opens at the docks of their own people and of those whom they serve
export const knowers = (crew, f, q, zero = 0) => [...crew.id.keys()].filter((i) => crew.fit(i) && linked(crew, i, f) && crew.came[i] + zero < q.d && (!q.secret || ['command', 'sensors'].includes(DEPT[crew.dept[i]])));
const asked = (ships, f, q, H, zero) => Object.entries(ships).flatMap(([s, c]) => (H[q.id]?.[f]?.[s] ? [] : knowers(c, f, q, zero(c)).map((i) => [s, c, i]))), never = () => 0;
export const open = (ships, f, items, H, zero = never) => items.filter((q) => asked(ships, f, q, H, zero).length).sort((a, b) => b.matters - a.matters || a.d - b.d || (a.id < b.id ? -1 : 1));
// [crew, i, loyalty]: who paid for a piece for one faction pays nothing for it for a second one
function dues(ships, f, items, H, zero) { const by = new Map(); for (const q of items) for (const [s, c, i] of asked(ships, f, q, H, zero)) { const k = `${s}/${i}`, D = by.get(k) || [c, i, 0], had = Object.entries(H[q.id] || {}).some(([g, l]) => l[s] === 'keep' && linked(c, i, g)); by.set(k, D); if (!had) D[2] = Math.min(c.captain[i], D[2] + COST); } return [...by.values()]; }
const left = ([c, i, x]) => Math.round((c.captain[i] - x) * 10) / 10;
export const price = (ships, f, items, H, zero = never) => { const l = dues(ships, f, items, H, zero); return { n: l.length, most: l.reduce((m, q) => Math.max(m, q[2]), 0), low: l.filter((q) => left(q) < LOW).length }; };
export function order(ships, f, items, H, how, zero = never) { if (how === 'keep') for (const q of dues(ships, f, items, H, zero)) q[0].captain[q[1]] = left(q); for (const q of items) for (const s in ships) ((H[q.id] ??= {})[f] ??= {})[s] ??= how; }
export const slip = (crew, i, f, q, { H, ship, waits = false }) => { const how = H[q.id]?.[f]?.[ship]; return !linked(crew, i, f) || !how && waits ? 0 : how === 'tell' ? 1 : crew.captain[i] < LOW ? LEAK * (LOW - crew.captain[i]) / LOW * (q.matters ?? .5) : 0; };
