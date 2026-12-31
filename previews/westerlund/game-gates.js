// Gates between the stars, and the free ports. A gate is a place of the kind 'gate' with `link`: the gate at its other end. Who holds a gate decides who comes in there
// The Administrator, 2026-12-23: gates are the only way between stars, a system has only a few, and the factions fight to control them
// The coordinator: one free port in each star system, so that no game stops. It is no comfort: dear nevenite, thieves, and no faction likes it
import { rel } from './game-core.js';
// every number is a sample
export const TOLL = 2500, SHUT = 10, SLIP = .35;              // credits for a stranger. SHUT: times the toll, for who is not let in and pays all the same. SLIP: chance to get through unseen, never less
export const STOCK = { plate: 2e6, parts: 6e5, supplies: 5e5, fuel: 1e6, nevenite: 1500 }, PURSE = 4e5; // what a free port gets again from its smugglers, and its money
export const linked = (p) => p.kind === 'gate' && !!p.link;
// may this one come in at the far end? { ok, toll, why, by }. The leaders decide when they are there
export function pass(w, x, from, to, who = 'me') { const q = x?.ask('leaders', 'pass', { from, to, who }); if (q) return { ...q, toll: q.ok ? q.toll ?? 0 : q.toll || TOLL * SHUT, /* a shut gate is never free */ by: w.places[to]?.own ?? null, leader: q.by ?? null }; /* the money goes to who holds the gate, the word is that of a leader */ const by = w.places[to]?.own ?? null, r = rel(w, who, by); if (!by || by === who || who === 'me' && by === w.me.faction) return { ok: true, toll: 0, why: by ? 'They know you.' : 'Nobody holds this gate.', by }; return ['trade', 'ally', 'own'].includes(r) ? { ok: true, toll: 0, why: 'You are welcome.', by } : r === 'war' ? { ok: false, toll: TOLL * SHUT, why: 'They do not let an enemy in.', by } : { ok: true, toll: r === 'cold' ? TOLL * 2 : TOLL, why: 'They ask for a toll.', by }; }

export default {
  id: 'gates', v: 1, up: {}, after: ['me'], every: 10, start(w, x) { this.step(w, null, x); return {}; },
  step(w, my, x) { for (const p in w.places) if (w.places[p].own === 'free') { for (const g in STOCK) { const n = STOCK[g] - (w.places[p].store[g] || 0); if (n > 0) x.make(p, g, w.day ? n * .2 : n, 'smugglers'); } } const n = PURSE - (w.money.free || 0); if (n > 0) x.pay(null, 'free', w.day ? n * .2 : n, 'smugglers'); },
  // thieves: some of the money of who docks at a free port
  on: { dock(w, my, x, e) { if (w.places[e.at]?.own !== 'free' || e.ship !== w.me.ship || x.r() > .15) return; const n = Math.round(Math.min(4000, (w.money.me || 0) * (.02 + .05 * x.r()))); if (n > 50 && x.pay('me', 'free', n, 'thieves')) x.say('thieves', { at: e.at, credits: n }); } },
  asks: { pass: (w, my, { from, to, who }, x) => pass(w, x, from, to, who) },
};
