// What cybernetic people may tell at a dock. Pure, no dice: the throw itself is that of loyal.js, one in 30 days. Law 5: docs/tasks/westerlund-mines-and-minds.md, section 3. Lines for the other files: docs/tasks/westerlund-people-lines.md
//   question(crew, f, items, H)            null, or { f, items: [{ id, n }] }: what has no answer for this port yet. There is no silent answer
//   order(crews, H, f, items, 'keep' | 'tell')      the answer of the player. To keep a thing costs those who know it COST of their loyalty to the captain, one time for each secret and person
//   slip(crew, i, f, item, H)              the chance that person i tells it: 1 with leave, 0 without an answer, a chance against an order only under LOW
// items: [{ id, d: the day the ship learned it, matters 0..1, secret }], from the leaders. H: { item: { port owner: 'keep' | 'tell', paid: [port owners] } }, plain data in the save
// The Maintainer, 2026-12-24: the player orders them to keep a thing back. They obey, but each secret costs loyalty. A leak comes only when loyalty is very low
import { KIND, HOME, DEPT } from './people.js';
// COST and LOW: the Maintainer and law 5. LEAK: the chance at a loyalty of 0, as for other people who are torn to the end (TELLS in loyal.js). MOST: orders that are remembered, as many as the crew remembers talks
export const COST = 2, LOW = 15, LEAK = .5, MOST = 60;
export const linked = (crew, i, f) => KIND[crew.kind[i]] === 'cyborg' && (HOME[crew.home[i]] === f || crew.serve === f); // their link opens at the docks of their own people and of those whom they serve
export const knowers = (crew, f, q, zero = 0) => [...crew.id.keys()].filter((i) => crew.fit(i) && linked(crew, i, f) && crew.came[i] + zero < q.d && (!q.secret || ['command', 'sensors'].includes(DEPT[crew.dept[i]])));
export function question(crew, f, items, H, zero = 0) { const l = items.filter((q) => !H?.[q.id]?.[f]).map((q) => ({ id: q.id, n: knowers(crew, f, q, zero).length })).filter((q) => q.n); return l.length ? { f, items: l } : null; }
export function order(crews, H, f, items, how, zero = () => 0) {
  for (const q of items) { const E = (H[q.id] ??= {}); E[f] = how; if (how !== 'keep' || E.paid?.includes(f)) continue; const had = E.paid || []; E.paid = [...had, f]; for (const c of crews) for (const i of knowers(c, f, q, zero(c))) if (!had.some((g) => linked(c, i, g))) c.captain[i] = Math.round(Math.max(0, c.captain[i] - COST) * 10) / 10; }
  const l = Object.keys(H); for (const id of l.slice(0, Math.max(0, l.length - MOST))) delete H[id];
}
export const slip = (crew, i, f, q, H) => { const how = linked(crew, i, f) ? H?.[q.id]?.[f] : null; return how === 'tell' ? 1 : how === 'keep' && crew.captain[i] < LOW ? LEAK * (LOW - crew.captain[i]) / LOW * (q.matters ?? .5) : 0; };
