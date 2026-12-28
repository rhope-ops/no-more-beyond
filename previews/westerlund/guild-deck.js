// A deal in open space, by radio: you put goods and money on the deck of the Guild, and four families look at it. Nobody owes anybody out here. Pure: no drawing. The goods and prices are those of the station (guild-port.js)
//   const D = new Deck(G)    D.put(id, n)   above 0: you give, below 0: you ask for it. id: a good or 'money'
//   D.hear()  -> { mine, theirs, parts: [{ f, near 0 to 1, yes, miss }], can, why }     D.settle()   money fills up what is missing, or pays you what is too much. D.owed(): how much that is     D.close()
import { PEOPLE } from './guild-data.js'; import { family, liking } from './guild-port.js';
const EASY = .995; // prices move while you talk: nobody goes back on a word for so little
export const CARE = .9, PURSE = 20000; // each family counts only this share of a good that another family looks after. The most money that they lay on the deck. Samples
const need = (f) => 1 + (liking(f) - 1) / 2; // who does not like you wants a little more
export class Deck {
  constructor(G) { this.G = G; this.plan = {}; }
  room() { let n = this.G.room(); for (const g in this.plan) if (g !== 'money' && g !== 'nevenite') n += this.plan[g]; return n; }
  most(g) { const { G } = this; if (g === 'money') return { give: Math.max(0, Math.floor(G.credits)), take: PURSE }; const n = this.plan[g] || 0, all = g === 'nevenite' ? G.most(g).take : this.room() - n; return { give: Math.floor(G.hold[g]), take: Math.floor(Math.max(0, Math.min(G.stock[g] / 2, all))) }; }
  put(g, x) { const m = this.most(g), n = Math.round(Math.max(-m.take, Math.min(m.give, x))); if (n) this.plan[g] = n; else delete this.plan[g]; return n; }
  // what lies there: each good in credits, for the family f
  sides(f) { let give = 0, take = 0; for (const g in this.plan) if (g !== 'money') { const n = this.plan[g], v = this.G.worth(g, n); if (n > 0) give += v * (!f || family(g) === f ? 1 : CARE); else take += v; } return [give, take]; }
  hear() {
    const M = this.plan.money || 0, parts = Object.keys(PEOPLE).map((f) => { const [give, take] = this.sides(f), has = give + Math.max(0, M), wants = (take + Math.max(0, -M)) * need(f); return { f, near: wants ? Math.min(1, has / wants) : 1, yes: has >= wants * EASY - .5, miss: Math.max(0, Math.ceil(wants - has)) }; }), [give, take] = this.sides(), some = Object.keys(this.plan).length > 0, asks = take + Math.max(0, -M) > 0;
    return { mine: give + Math.max(0, M), theirs: take + Math.max(0, -M), parts, some, can: some && asks && parts.every((p) => p.yes), why: !some ? 'The deck is empty.' : !asks ? 'You ask for nothing yet.' : this.short() };
  }
  short() { const { G } = this; for (const g in this.plan) { const n = this.plan[g], m = this.most(g), t = g === 'money' ? (n > m.give ? 'You don’t have that much money.' : '') : G.over(g, n, m); if (t) return t; } return ''; }
  trim() { for (const g in this.plan) this.put(g, this.plan[g]); }
  // money that makes all four agree: above 0 you add it, below 0 they do
  owed() { const l = Object.keys(PEOPLE).map((f) => [...this.sides(f), need(f)]), miss = Math.max(...l.map(([g, t, n]) => t * n - g)); return miss > 0 ? Math.ceil(miss) : -Math.min(PURSE, ...l.map(([g, t, n]) => Math.floor(g / n - t))) || 0; }
  settle() { const n = this.owed(); return this.put('money', n) === n; }
  close() { const h = this.hear(), { G } = this; if (h.why) return { ok: false, say: h.why }; if (!h.can) return { ok: false, say: 'They don’t all agree yet.' }; for (const g in this.plan) if (g === 'money') G.credits -= this.plan[g]; else G.move(g, this.plan[g], G.worth(g, this.plan[g])); this.plan = {}; return { ok: true, say: 'Done.' }; }
}
