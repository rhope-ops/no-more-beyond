// Rescue, a stand-in: who is near hears the call and comes. The session "Rescue, salvage and towing" replaces this file
import { rel } from './game-core.js';
import { point, hexAt, parse } from './game-hex.js';
import { newShip, START, welcome, FIRST } from './game-me.js';
export const FEE = 6000, LOAN = 25000;                          // credits. Samples. LOAN: an old ship from your employer
export default {
  id: 'rescue', v: 1, up: {}, after: ['me'], every: 0, start: () => ({ call: null, debt: 0, done: 0 }),
  on: { call(w, my, x, e) { if (e.who !== 'me') return; const by = harbour(w, e.at); const f = w.places[by].own, friend = ['trade', 'ally', 'own'].includes(rel(w, 'me', f)); my.call = { at: e.at, to: by, by: f, fee: friend ? 0 : FEE, days: 3 + Math.floor(x.r() * 8) }; } },
  acts: {
    // it waits in the pod. The fee can become a debt, and the employer lends a ship: so the game goes on
    wait(w, my, x) { const c = my.call; if (!c) return { ok: false, why: 'You are not in a pod.' }; const s = newShip(x, c.to); x.make(s, 'nevenite', START.nevenite / 2, 'loan'); x.set('me', { ship: s }); my.debt += LOAN; if (c.fee && !x.pay('me', c.by, c.fee, 'rescue')) my.debt += c.fee; x.say('rescued', { who: 'me', by: c.by, fee: c.fee }); my.done++; my.call = null; return { ok: true, days: c.days, said: `${c.fee ? `They took ${c.fee} credits.` : 'They took nothing.'} Your employer lends you a ship.` }; },
    // a ship that cannot fly any more is towed to the next port that takes it. It costs, also as a debt
    tow(w, my, x) { const s = w.ships[w.me.ship]; if (w.sys.me.meet) return FIRST; if (w.sys.me.trip) return { ok: false, why: 'The jumps of your trip are paid. Fly on, or stay here first.' }; if (!s?.at || welcome(w, s.at)) return { ok: false, why: 'You need no tow here.' }; const to = harbour(w, s.at); if (!to) return { ok: false, why: 'Nobody answers.' }; if (!x.pay('me', w.places[to].own, FEE, 'tow')) my.debt += FEE; x.go(w.me.ship, to, 12); return { ok: true, days: 12, credits: -FEE }; },
    repay(w, my, x, { credits = Infinity } = {}) { const n = Math.floor(Math.min(credits, my.debt, w.money.me || 0)); if (n <= 0) return { ok: false, why: my.debt ? 'You have no money.' : 'You have no debt.' }; x.pay('me', w.me.faction, n, 'debt'); my.debt -= n; return { ok: true, credits: -n }; },
  },
  asks: { days: (w, my) => my.call?.days ?? null },
  view: (w, my) => ({ call: my.call, debt: my.debt }),
};
const far = (w, a, b) => { const p = point(w, a) || [0, 0, 0], q = w.places[b].pos; return Math.hypot(p[0] - q[0], p[2] - q[2]); };
// the nearest port that lets the player in. In the same star system: a free port always does
export const harbour = (w, at) => Object.keys(w.places).filter((p) => w.places[p].kind !== 'gate' && w.places[p].system === parse(hexAt(w, at) || at).y && welcome(w, p)).sort((a, b) => far(w, at, a) - far(w, at, b))[0];
