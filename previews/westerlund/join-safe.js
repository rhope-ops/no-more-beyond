// A part of a save can be damaged. whole(system, repair): the system with one check of its complete part, before anything reads it. repair(w, my) puts right what is wrong, in place. It runs one time for each loaded game
// An order without data is an empty order
const seen = new WeakSet();
export const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
export function whole(sys, repair) {
  const ready = (w, my) => { if (my && !seen.has(my)) { repair(w, my); seen.add(my); } }, each = (o, f) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, f(v)])), out = { ...sys };
  // no part at all: this system rests, and the game goes on
  const run = (f, none) => (w, my, ...more) => { if (!plain(my)) return none; ready(w, my); return f(w, my, ...more); };
  for (const k of ['step', 'fight', 'view']) if (sys[k]) out[k] = run(sys[k], k === 'view' ? null : undefined); out.on = each(sys.on, (f) => run(f)); out.asks = each(sys.asks, (f) => run((w, my, q, ...x) => f(w, my, q ?? {}, ...x), null)); out.acts = each(sys.acts, (f) => run((w, my, x, o) => f(w, my, x, plain(o) ? o : {}), { ok: false, why: 'This part of the game is lost in the save.' })); return out;
}
export const list = (l) => (Array.isArray(l) ? l.filter(plain) : []), num = (v, a, b, none = a) => (Number.isFinite(v) && v >= a && v <= b ? v : none), own = (o, k) => (typeof k === 'string' && Object.hasOwn(o, k) ? o[k] : undefined);
// the economy joins under the id trade; the stand-in of the same id keeps nothing
export const economy = (w) => !!w.sys.trade?.need;
// who gets the money of the player at a place. At a place of the player it goes to other people (null: the world outside), else the work would cost nothing
export const payee = (w, at) => { const f = w.places[at]?.own ?? null; return f === 'me' ? null : f; };
// somebody who can owe money: an owner with a purse, but not the player and not the outside world
export const purse = (w, f) => typeof f === 'string' && f !== 'me' && Object.hasOwn(w.money, f);
