// Trade, a stand-in: five goods, and a price that follows the store of the place. The economy session replaces this file
import { welcome, room, TANK, FIRST } from './game-me.js';
import { cls } from './game-map.js';
import { word } from './game-core.js';
export const GOODS = { plate: ['Plate', 30, 2e8], parts: ['Machine parts', 220, 4e7], supplies: ['Supplies', 120, 2e7], fuel: ['Fuel', 40, 4e7], nevenite: ['Nevenite', 45000, 5e4] }; // name, credits for a tonne, kg that a place likes to have. Samples
// each place needs some goods more than others: .55 to 1.6 times, fixed for the whole game, so that a player can learn it
const taste = (w, at, g) => (g === 'nevenite' ? 1 : .55 + 1.05 * (word(`${w.seed}/${at}/${g}`) % 1000) / 1000);
const near = (n) => Math.max(.45, Math.min(2.6, n));
export const price = (w, at, g) => { const p = w.places[at], [, base, want] = GOODS[g]; return base / 1000 * (p.own === 'free' ? (g === 'nevenite' ? 2.2 : 1.2) : 1) * taste(w, at, g) * near((want / ((p.store[g] || 0) + want * .05)) ** .3); }; // credits for a kg
export default {
  id: 'trade', v: 1, up: {}, after: ['me'], every: 0, start: () => ({}),
  acts: {
    buy(w, my, x, { good, kg }) { const s = w.ships[w.me.ship]; if (w.sys.me.meet) return FIRST; if (!s?.at || !GOODS[good]) return { ok: false, why: 'Nobody sells here.' }; if (!welcome(w, s.at)) return { ok: false, why: 'They do not trade with you.' }; const p = price(w, s.at, good) * 1.03, free = good === 'nevenite' ? TANK[cls(s)] - (s.hold.nevenite || 0) : room(s, good); kg = Math.floor(Math.min(kg, free, (w.places[s.at].store[good] || 0) * .5, (w.money.me || 0) / p)); if (!(kg > 0)) return { ok: false, why: free < 1 ? 'Your ship is full.' : (w.money.me || 0) < p ? 'You have no money for it.' : 'They have none to sell.' }; const c = Math.ceil(kg * p); if (c > w.money.me) kg = Math.max(0, kg - 1); const pay = Math.min(w.money.me, Math.ceil(kg * p)); if (!x.pay('me', w.places[s.at].own, pay, 'goods')) return { ok: false, why: 'You have no money for it.' }; x.move(s.at, w.me.ship, good, kg); x.say('trade', { who: 'me', at: s.at, good, kg, credits: -pay }); return { ok: true, kg, credits: -pay }; },
    sell(w, my, x, { good, kg }) { const s = w.ships[w.me.ship]; if (w.sys.me.meet) return FIRST; if (!s?.at || !GOODS[good]) return { ok: false, why: 'Nobody buys here.' }; if (!welcome(w, s.at)) return { ok: false, why: 'They do not trade with you.' }; const p = price(w, s.at, good) * (w.places[s.at].own === 'free' ? .5 : .95), own = w.places[s.at].own; kg = Math.floor(Math.min(kg, s.hold[good] || 0, (w.money[own] || 0) / p)); if (!(kg > 0)) return { ok: false, why: s.hold[good] ? 'They have no money now.' : 'You have none.' }; const c = Math.floor(kg * p); x.move(w.me.ship, s.at, good, kg); x.pay(own, 'me', c, 'goods'); x.stand('me', own, Math.min(1, c / 20000), 'trade'); x.say('trade', { who: 'me', at: s.at, good, kg, credits: c }); return { ok: true, kg, credits: c }; },
  },
  asks: { price: (w, my, { at, good }) => (GOODS[good] && w.places[at]?.own ? price(w, at, good) : null) },
  view(w, my) { void my; const at = w.ships[w.me.ship]?.at; if (!at || !welcome(w, at)) return { goods: null }; return { goods: Object.entries(GOODS).map(([id, [name, base]]) => ({ id, name, price: price(w, at, id) * 1000, usual: base, stock: w.places[at].store[id] || 0 })) }; },
};
