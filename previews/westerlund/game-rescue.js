// Rescue, a stand-in: who is near hears the call and comes. The session "Rescue, salvage and towing" replaces this file
import { rel } from './game-core.js';
import { point } from './game-hex.js';
import { newShip, START, TANK, welcome } from './game-me.js';
import { way, burn, cls } from './game-map.js';
export const FEE = 6000, LOAN = 25000, DROP = 140;                          // credits. Samples. LOAN: an old ship from your employer. DROP: for each kg of nevenite that somebody brings, more than any port pays for it
export default {
  id: 'rescue', v: 1, up: {}, after: ['me'], every: 0, start: () => ({ call: null, debt: 0, done: 0 }),
  on: { call(w, my, x, e) { if (e.who !== 'me') return; const by = harbour(w, e.at); const f = w.places[by].own, friend = ['trade', 'ally', 'own'].includes(rel(w, 'me', f)); my.call = { at: e.at, to: by, by: f, fee: friend ? 0 : FEE, days: 3 + Math.floor(x.r() * 8) }; } },
  acts: {
    // it waits in the pod. The fee can become a debt, and the employer lends a ship: so the game goes on
    wait(w, my, x) { const c = my.call; if (!c) return { ok: false, why: 'You are not in a pod.' }; const s = newShip(x, c.to); x.make(s, 'nevenite', START.nevenite / 2, 'loan'); x.set('me', { ship: s }); my.debt += LOAN; if (c.fee && !x.pay('me', c.by, c.fee, 'rescue')) my.debt += c.fee; x.say('rescued', { who: 'me', by: c.by, fee: c.fee }); my.done++; my.call = null; return { ok: true, days: c.days, said: `${c.fee ? `They took ${c.fee} credits.` : 'They took nothing.'} Your employer lends you a ship.` }; },
    // a ship that cannot fly any more is towed to the next port that takes it, also from a port that has no nevenite to sell. Where no other port takes it, somebody brings the nevenite for one jump. It costs, also as a debt
    tow(w, my, x) {
      const s = w.ships[w.me.ship]; if (!s?.at) return { ok: false, why: 'You need no tow here.' }; const port = welcome(w, s.at), need = lacks(w, s); if (port && !(need > 0)) return { ok: false, why: 'You need no tow here.' };
      const other = (p) => p !== s.at, to = harbour(w, s.at, (p) => other(p) && sells(w, p) >= 2 * burn(s)) || harbour(w, s.at, (p) => other(p) && !port); // a port without nevenite only when the ship lies in the open
      if (to) { if (!x.pay('me', w.places[to].own, FEE, 'tow')) my.debt += FEE; x.go(w.me.ship, to, 12); return { ok: true, days: 12, credits: -FEE }; }
      const kg = Number.isFinite(need) ? Math.ceil(need) + 1 : 0; if (!(kg > 0)) return { ok: false, why: 'Nobody answers.' }; x.make(w.me.ship, 'nevenite', kg, 'loan'); my.debt += FEE + kg * DROP; return { ok: true, days: 12, kg, said: `Somebody brings you ${kg} kg of nevenite. You owe for it.` };
    },
    repay(w, my, x, { credits = Infinity } = {}) { const n = Math.floor(Math.min(credits, my.debt, w.money.me || 0)); if (n <= 0) return { ok: false, why: my.debt ? 'You have no money.' : 'You have no debt.' }; x.pay('me', w.me.faction, n, 'debt'); my.debt -= n; return { ok: true, credits: -n }; },
  },
  asks: { days: (w, my) => my.call?.days ?? null },
  view: (w, my) => ({ call: my.call, debt: my.debt }),
};
const far = (w, a, b) => { const p = point(w, a) || [0, 0, 0], q = w.places[b].pos; return Math.hypot(p[0] - q[0], p[2] - q[2]); };
// kg that a port sells at one time (buy() in game-trade.js)
const sells = (w, p) => (w.places[p]?.store.nevenite || 0) * .5;
// kg of nevenite that are missing for the shortest way out, after all that can be bought here. 0 or less: the ship can leave. Infinity: no way at all
export const lacks = (w, s) => { const least = Math.min(...Object.keys(w.places).filter((p) => p !== s.at).map((p) => way(w, s, p)).filter((q) => !q.no).map((q) => q.kg)), have = s.hold.nevenite || 0; return least - have - (welcome(w, s.at) ? Math.max(0, Math.floor(Math.min(TANK[cls(s)] - have, sells(w, s.at)))) : 0); };
// the nearest port that lets the player in. The employer always does, whatever happened
export const harbour = (w, at, test = () => true) => Object.keys(w.places).filter((p) => (welcome(w, p) || w.places[p].kind === 'capital' && w.places[p].own === w.me.faction) && test(p)).sort((a, b) => far(w, at, a) - far(w, at, b))[0];
