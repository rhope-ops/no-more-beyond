// A capital ship has a shield all round (the Maintainer, 2026-12-29: "a capital ship would undoubtedly have a total shield"). It has four sides, and each has its own strength: what breaks at the bow still stands at the stern. All smaller ships keep the one arc before the bow. Pure rules, no picture.
//   walled(s, each)   from now on s.sh, s.top and s.down speak of the side that s.facing names, so all other rules stay as they are   sideOf(helm, u): which side looks along u   s.walls: { bow, port, star, stern }
import { angle, cross, dot } from './duel-law.js';
export const SIDES = ['bow', 'port', 'star', 'stern'], WALL = { mine: 60, theirs: 85 /* one side */, rest: 4 /* s without a hit, then it mends */, mends: 3.5 /* in a second, own */, theirs2: 1, fresh: .4 /* so much a side needs before they turn it to you */, rate: .5 /* rad/s */, again: 6 /* s between two turns */, round: 2.6 /* a capital ship with one shield all round has so many sides' worth in it */ };
export const YAW = { bow: 0, port: -Math.PI / 2, star: Math.PI / 2, stern: Math.PI };
export const sideOf = (h, u) => { const a = angle(h.n, u); return a < 52 ? 'bow' : a > 128 ? 'stern' : dot(cross(h.n, h.up), u) > 0 ? 'star' : 'port'; };
export function walled(s, each) {
  s.walls = Object.fromEntries(SIDES.map((k) => [k, each])); s.downs = Object.fromEntries(SIDES.map((k) => [k, 0])); s.hits4 = {}; s.facing = 'bow'; s.each = each;
  Object.defineProperties(s, { sh: { enumerable: true, configurable: true, get() { return this.walls[this.facing]; }, set(x) { this.walls[this.facing] = x; } }, top: { enumerable: true, configurable: true, get() { return this.each; }, set(x) { this.each = x; } }, down: { enumerable: true, configurable: true, get() { return this.downs[this.facing]; }, set(x) { this.downs[this.facing] = x; } } }); return s;
}
// what happens at another side than the one that looks at the enemy: missiles go round
export const seenFrom = (s, side, act) => { if (!s.walls || !side) return act(); const was = s.facing; s.facing = side; try { return act(); } finally { s.facing = was; } };
export const whole = (s) => { if (s.walls) for (const k of SIDES) { s.walls[k] = s.each; s.downs[k] = 0; } };
// a side that is gone, and a fresh one: the best other side, or null. The far side only when it is much better
export function better(s, t) { const v = (k) => (t < s.downs[k] ? 0 : s.walls[k]), far = { bow: 'stern', stern: 'bow', port: 'star', star: 'port' }[s.facing], l = SIDES.filter((k) => k !== s.facing).map((k) => [k, v(k) * (k === far ? .6 : 1)]).sort((a, b) => b[1] - a[1]); return l[0][1] >= s.each * WALL.fresh ? l[0][0] : null; }
