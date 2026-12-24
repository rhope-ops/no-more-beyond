// What cybernetic people may tell at a dock. Pure, no dice: the throw itself is that of loyal.js, one in 30 days. Law 5: docs/tasks/westerlund-mines-and-minds.md, section 3. Lines for the other files: docs/tasks/westerlund-people-lines.md
//   question(crews, f, items, H)           null, or { f, items: [{ id, n }] }: what has no answer for this port yet. There is no silent answer
//   order(crews, H, f, items, 'keep' | 'tell')      the answer of the player. To keep a thing costs those who know it COST of their loyalty to the captain, one time for each secret and person, and no more than CEIL for one dock. dues(), price(): the same as numbers, before the answer
//   slip(crew, i, f, item, H)              the chance that person i tells it: 1 with leave, 0 without an answer, a chance against an order only under LOW
// items: [{ id, d: the day the ship learned it, matters 0..1, secret }], from the leaders. H: { item: { port owner: 'keep' | 'tell', paid: [port owners] } }, plain data in the save
// The Maintainer, 2026-12-24: the player orders them to keep a thing back. They obey, but each secret costs loyalty. A leak comes only when loyalty is very low
import { KIND, HOME, DEPT } from './people.js';
// COST and LOW: the Maintainer and law 5. LEAK: the chance at a loyalty of 0, as for other people who are torn to the end (TELLS in loyal.js). CEIL: the most that one dock costs a person, so much news is no trap: 4 pieces cost 8, and 8, 12 or 20 pieces cost 8 too (without it 16, 24 and 40). A new hand has about 50; one dock leaves them over 40, where doubt begins (loyal.js), and the fifth dock in a row brings them under LOW. MOST: orders that are remembered, as many as the crew remembers talks
export const COST = 2, CEIL = 8, LOW = 15, LEAK = .5, MOST = 60;
export const linked = (crew, i, f) => KIND[crew.kind[i]] === 'cyborg' && (HOME[crew.home[i]] === f || crew.serve === f); // their link opens at the docks of their own people and of those whom they serve
export const knowers = (crew, f, q, zero = 0) => [...crew.id.keys()].filter((i) => crew.fit(i) && linked(crew, i, f) && crew.came[i] + zero < q.d && (!q.secret || ['command', 'sensors'].includes(DEPT[crew.dept[i]])));
export function question(crews, f, items, H, zero = () => 0) { const l = items.filter((q) => !H?.[q.id]?.[f]).map((q) => ({ id: q.id, n: crews.reduce((n, c) => n + knowers(c, f, q, zero(c)).length, 0) })).filter((q) => q.n); return l.length ? { f, items: l } : null; }
// what silence about these things costs each person: [[crew, i, loyalty]]. spent: { person id: what this dock has cost them already }
export function dues(crews, H, f, items, zero = () => 0, spent = {}) {
  const out = []; for (const c of crews) { const by = new Map(); for (const q of items) { const had = H?.[q.id]?.paid || []; if (had.includes(f)) continue; for (const i of knowers(c, f, q, zero(c))) if (!had.some((g) => linked(c, i, g))) by.set(i, (by.get(i) || 0) + COST); } for (const [i, x] of by) { const y = Math.min(x, CEIL - (spent[c.id[i]] || 0)); if (y > 0) out.push([c, i, y]); } } return out;
}
export const price = (l) => ({ n: l.length, most: l.reduce((m, [, , x]) => Math.max(m, x), 0), sum: l.reduce((m, [, , x]) => m + x, 0) }); // for the page: how many people, the most that one of them loses, all together
export function order(crews, H, f, items, how, zero = () => 0, spent = {}) {
  if (how === 'keep') for (const [c, i, x] of dues(crews, H, f, items, zero, spent)) { c.captain[i] = Math.round(Math.max(0, c.captain[i] - x) * 10) / 10; spent[c.id[i]] = (spent[c.id[i]] || 0) + x; }
  for (const q of items) { const E = (H[q.id] ??= {}); E[f] = how; if (how === 'keep' && !E.paid?.includes(f)) E.paid = [...(E.paid || []), f]; }
  const l = Object.keys(H); for (const id of l.slice(0, Math.max(0, l.length - MOST))) delete H[id];
}
export const slip = (crew, i, f, q, H) => { const how = linked(crew, i, f) ? H?.[q.id]?.[f] : null; return how === 'tell' ? 1 : how === 'keep' && crew.captain[i] < LOW ? LEAK * (LOW - crew.captain[i]) / LOW * (q.matters ?? .5) : 0; };
