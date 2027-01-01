// A capital ship has a shield all round (the Maintainer, 2026-12-29: "a capital ship would undoubtedly have a total shield"). It has four sides, and each has its own strength: what breaks at the bow still stands at the stern. All smaller ships keep the one arc before the bow. Pure rules, no picture.
//   walled(s, each)   from now on s.sh, s.top and s.down speak of the side that s.facing names, so all other rules stay as they are   sideOf(helm, u): which side looks along u   s.walls: { bow, port, star, stern }
import { angle, cross, dot } from './duel-law.js';
export const SIDES = ['bow', 'port', 'star', 'stern'], WALL = { mine: 60, theirs: 85 /* one side */, rest: 4 /* s without a hit, then it mends */, mends: 3.5 /* in a second, own */, theirs2: 1, fresh: .4 /* so much a side needs before they turn it to you */, rate: .5 /* rad/s */, again: 6 /* s between two turns */, round: 2.6 /* a capital ship with one shield all round has so many sides' worth in it */, outer: .45 /* share of total shield in the outer layer on a 2-layer ship */, outerDown: 10 /* s before a broken outer layer begins to mend */ };
export const YAW = { bow: 0, port: -Math.PI / 2, star: Math.PI / 2, stern: Math.PI };
export const sideOf = (h, u) => { const a = angle(h.n, u); return a < 52 ? 'bow' : a > 128 ? 'stern' : dot(cross(h.n, h.up), u) > 0 ? 'star' : 'port'; };
export function walled(s, each) {
  s.walls = Object.fromEntries(SIDES.map((k) => [k, each])); s.downs = Object.fromEntries(SIDES.map((k) => [k, 0])); s.hits4 = {}; s.facing = 'bow'; s.each = each;
  Object.defineProperties(s, {
    sh: {
      enumerable: true, configurable: true,
      get() { return this.walls[this.facing] + (this.outerWalls ? this.outerWalls[this.facing] : 0); },
      set(x) {
        if (!this.outerWalls) { this.walls[this.facing] = x; return; }
        if (x <= 0) { this.walls[this.facing] = 0; this.outerWalls[this.facing] = 0; }
        else if (x >= this.each + this.outerEach) { this.walls[this.facing] = this.each; this.outerWalls[this.facing] = this.outerEach; }
        else { this.walls[this.facing] = Math.min(x, this.each); this.outerWalls[this.facing] = Math.max(0, x - this.each); }
      },
    },
    top: {
      enumerable: true, configurable: true,
      get() { return this.each + (this.outerEach || 0); },
      set(x) {
        if (!this.outerWalls) { this.each = x; return; }
        const o = Math.max(1, Math.round(x * WALL.outer)); this.outerEach = o; this.each = Math.max(1, Math.round(x - o));
      },
    },
    down: { enumerable: true, configurable: true, get() { return this.downs[this.facing]; }, set(x) { this.downs[this.facing] = x; } },
  }); return s;
}
// two concentric layers on the largest ships (modular 4-sector OR encompassing round). Never shared between ships.
// Outer layer absorbs hits first; a breaking blow shatters the outer layer without bleeding into the inner layer.
export function layered(s, total) {
  s.layers = 2;
  const oTop = Math.max(1, Math.round(total * WALL.outer)), iTop = Math.max(1, Math.round(total - oTop));
  if (s.walls) {
    s.each = iTop;
    for (const k of SIDES) { s.walls[k] = iTop; s.downs[k] = 0; }
    s.outerEach = oTop;
    s.outerWalls = Object.fromEntries(SIDES.map((k) => [k, oTop]));
    s.outerDowns = Object.fromEntries(SIDES.map((k) => [k, 0]));
    Object.defineProperties(s, {
      outer: { enumerable: true, configurable: true, get() { return this.outerWalls[this.facing]; }, set(x) { this.outerWalls[this.facing] = x; } },
      outerTop: { enumerable: true, configurable: true, get() { return this.outerEach; }, set(x) { this.outerEach = x; } },
      outerDown: { enumerable: true, configurable: true, get() { return this.outerDowns[this.facing]; }, set(x) { this.outerDowns[this.facing] = x; } },
    });
  } else {
    s.innerTop = iTop; s.inner = iTop;
    s.outerTop = oTop; s.outer = oTop; s.outerDown = 0;
    Object.defineProperties(s, {
      sh: { enumerable: true, configurable: true, get() { return this.inner + this.outer; }, set(x) { if (x <= 0) { this.inner = 0; this.outer = 0; } else if (x >= this.innerTop + this.outerTop) { this.inner = this.innerTop; this.outer = this.outerTop; } else { this.inner = Math.min(x, this.innerTop); this.outer = Math.max(0, x - this.innerTop); } } },
      top: { enumerable: true, configurable: true, get() { return this.innerTop + this.outerTop; }, set(x) { const o = Math.max(1, Math.round(x * WALL.outer)); this.outerTop = o; this.innerTop = Math.max(1, Math.round(x - o)); } },
    });
  }
  return s;
}
// absorb a hit on a 2-layer ship's outer layer first; returns { held, removed, brokeLayer, rem }
// carry: true for great weapons (railgun stays flat 170 through a weakened outer layer); false for ordinary volleys (breaking blow shatters outer layer without bleeding into inner layer)
export function hitOuter(s, bite, t, soft = 1, carry = false) {
  if (s.layers !== 2 || bite <= 0) return { held: 0, removed: 0, brokeLayer: false, rem: bite };
  if (t < (s.outerDown || 0) || !(s.outer > 0)) return { held: 0, removed: 0, brokeLayer: false, rem: bite };
  const eff = bite * soft;
  if (eff < s.outer) { s.outer -= eff; return { held: bite, removed: eff, brokeLayer: false, rem: 0 }; }
  const removed = s.outer;
  s.outer = 0; s.outerDown = t + WALL.outerDown;
  if (carry) return { held: removed / soft, removed, brokeLayer: true, rem: Math.max(0, bite - removed / soft) };
  // ordinary breaking blow shatters the outer layer without bleeding into the inner layer
  return { held: removed / soft, removed, brokeLayer: true, rem: 0 };
}
// what happens at another side than the one that looks at the enemy: missiles go round
export const seenFrom = (s, side, act) => { if (!s.walls || !side) return act(); const was = s.facing; s.facing = side; try { return act(); } finally { s.facing = was; } };
export const whole = (s) => {
  if (s.walls) for (const k of SIDES) { s.walls[k] = s.each; s.downs[k] = 0; if (s.outerWalls) { s.outerWalls[k] = s.outerEach; s.outerDowns[k] = 0; } }
  else if (s.layers === 2) { s.inner = s.innerTop; s.outer = s.outerTop; s.outerDown = 0; }
};
// a side that is gone, and a fresh one: the best other side, or null. The far side only when it is much better
export function better(s, t) { const v = (k) => (t < s.downs[k] ? 0 : s.walls[k] + (s.outerWalls && t >= s.outerDowns[k] ? s.outerWalls[k] : 0)), far = { bow: 'stern', stern: 'bow', port: 'star', star: 'port' }[s.facing], l = SIDES.filter((k) => k !== s.facing).map((k) => [k, v(k) * (k === far ? .6 : 1)]).sort((a, b) => b[1] - a[1]); return l[0][1] >= s.each * WALL.fresh ? l[0][0] : null; }
