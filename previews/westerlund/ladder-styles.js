// The second difficulty test compares four ways to attack (the Maintainer, 2026-12-30: "make the diff test have multiple styles, like the firing in turns/groups. it needs to actually test"). Four fights against the same six ships from the same places, one for each style (lock-styles.js). The order is mixed, and he hears the name of a style only after its fight. Pure rules, no page
//   const c = new Compare({ level, seed }); c.next → { n, style, list, how, seed } or null: all four are done   c.done({ won, … })   c.replay(style)   c.load(fights): a run that was kept   c.last(style) → its newest fight   c.togo
// It has the same handles as Climb (ladder.js), so the page treats both alike
import { lineup } from './ladder.js'; import { STYLES } from './lock-styles.js';
export const SHIPS = 6, ORDER = Object.keys(STYLES);
// 0, 1, 2 … in an order that hangs on the seed
const mixed = (l, seed) => { const o = [...l]; let z = seed * 9301 + 49297; for (let i = o.length - 1; i > 0; i--) { z = (z * 9301 + 49297) % 233280; const j = Math.floor(z / 233280 * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
export class Compare {
  constructor({ level = 'normal', seed = 1 } = {}) { this.level = level; this.seed = seed; this.fights = []; this.order = mixed(ORDER, seed); this.left = [...this.order]; this.plan(); }
  // a style that he plays again has other luck, everything else stays
  plan() { const k = this.left[0]; this.now = k ? { n: SHIPS, what: 'style', style: k, list: lineup(SHIPS), seed: this.seed * 31 + 1 + 7 * this.tries(k), how: { each: true, cross: true, falls: true, holds: this.level, style: k } } : null; }
  get next() { return this.now; }
  get togo() { return this.left.length; }
  tries(k) { return this.fights.filter((q) => q.style === k).length; }
  last(k) { return this.fights.findLast((q) => q.style === k) || null; }
  done(r) { const { n, what, style, seed } = this.now, q = { ...r, n, what, style, seed }; this.fights.push(q); this.left.shift(); this.plan(); return q; }
  says(word) { const q = this.fights.at(-1); if (q) q.word = word; }
  replay(k) { this.left = [k]; this.plan(); }
  load(l) { this.fights = l; this.left = this.order.filter((k) => !this.tries(k)); this.plan(); return this; }
}
