// What a trader knows about prices (the Administrator, 2026-12-23: only the prices of places visited or with contacts, with the age of the news). Pure. It reads the economy and never changes it.
//   const n = new News(eco); n.step() after each day of the economy
//   n.visit('jsn')              the trader is there: all prices of today
//   n.contact('spc')            somebody there writes each day. The letter needs the days of the way to the trader. n.contact('spc', false) ends it
//   n.at = 'exu'                where the trader is: a faction whose capital it is near. Letters go there
//   n.known('jsn', 'gas')       { price, day, age, how: 'visit' | 'contact' } or null: never heard
//   n.best('gas')               { buy, sell }: the cheapest and the dearest place that the trader knows, each with the age of the news, or null
import { GOODS, WAY } from './eco-data.js';
const LONG = 40;                                                        // letters on their way for one contact: more than any way needs
export class News {
  constructor(eco, at = null) { this.eco = eco; this.at = at; this.book = {}; this.friends = new Set(); this.mail = {}; }
  look(f) { const o = {}; for (const g of GOODS) o[g] = this.eco.price(f, g); return o; }
  keep(f, prices, day, how) { const b = this.book[f]; if (!b || day >= b.day) this.book[f] = { prices, day, how }; } // old news never wins over newer news
  visit(f) { if (!this.eco.F[f]) return false; this.at = f; this.keep(f, this.look(f), this.eco.day, 'visit'); return true; }
  contact(f, on = true) { if (!this.eco.F[f]) return false; if (on) { this.friends.add(f); this.mail[f] ??= []; } else { this.friends.delete(f); delete this.mail[f]; } return true; }
  way(f) { const H = this.eco.home; return Math.max(1, (this.at && this.eco.hop[H[f]]?.[H[this.at]] || 0) * WAY.days); }
  step() { const day = this.eco.day; for (const f of this.friends) { const l = this.mail[f]; if (!this.eco.F[f].blocked) { l.push({ day, due: day + this.way(f), prices: this.look(f) }); if (l.length > LONG) l.shift(); } /* nothing gets through a blockade */ while (l.length && l[0].due <= day) { const m = l.shift(); this.keep(f, m.prices, m.day, 'contact'); } } }
  known(f, g) { const b = this.book[f]; return b && g in b.prices ? { price: b.prices[g], day: b.day, age: this.eco.day - b.day, how: b.how } : null; }
  best(g) { let buy = null, sell = null; for (const f in this.book) { const k = { f, ...this.known(f, g) }; if (!buy || k.price < buy.price) buy = k; if (!sell || k.price > sell.price) sell = k; } return buy && { buy, sell }; }
}
