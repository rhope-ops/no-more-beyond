// The difficulty test (the Maintainer, 2026-12-29: "i start off facing 1 ship and get a full reset each victory, and you keep adding more ships until i lose. track damage taken and stats", then "design the difficulty tuner to be clever and minimize wasted tests"). It finds how many ships a hand can beat, with as few fights as it can. Pure rules, no page
//   const c = new Climb(); c.next → { n, list, how, what } or null: it is over   c.done({ won, left, … })   c.limit → { n, low, high }
import { HOLD } from './lock-holds.js';
// nine ships stand by in every fight, and the first n of them are in it: always the same ones in the same order, so that runs can be compared. An escort, an escort, a cruiser, and so on. Beyond nine, two escorts become cruisers with each step, until all nine are
const E = 'escort', C = 'cruiser', NAMES = ['Point of Order', 'Roll Call', 'Casting Vote', 'Show of Hands', 'Quorum Call', 'Second Reading', 'Any Objections', 'Moved and Seconded', 'Closing Remarks']; export const SEATS = 9, MOST = 12, BASE = [E, E, C, E, E, C, E, E, C];
export const lineup = (n, big = false) => { const kinds = [...BASE], turns = [0, 1, 3, 4, 6, 7]; for (let i = 0; i < 2 * (n - SEATS); i++) kinds[turns[i]] = C; let here = kinds.map((_, i) => i < n); if (big) /* a cruiser in the place of two escorts */ { const out = kinds.map((k, i) => (here[i] && k === E ? i : -1)).filter((i) => i >= 0).slice(-2), more = kinds.findIndex((k, i) => !here[i] && k === C); if (out.length === 2 && more >= 0) { here[out[0]] = here[out[1]] = false; here[more] = true; } else if (out.length) { kinds[out.at(-1)] = C; if (out.length === 2) here[out[0]] = false; } } return kinds.map((k, i) => [k, NAMES[i], here[i] ? {} : { absent: true }]); };
export const count = (list) => { const l = list.filter((q) => !q[2].absent); return { all: l.length, cruisers: l.filter((q) => q[0] === C).length }; };
// what a step is called: up to nine the number of ships, after that the cruisers count
export const called = (n) => (n > SEATS ? `${SEATS} ships, ${n >= MOST ? 'all' : 3 + 2 * (n - SEATS)} of them cruisers` : `${n} ${n === 1 ? 'ship' : 'ships'}`);
// how a limit shows itself. At the limit t a hand wins one fight of two, with n ships `(n / t) ** steep` to 1 against it. A win with little hull left says more than a clean one: left is `full - per * n / t`, give or take `wide`. slip: anybody can lose or win one by accident. Measured with the test players of four hands (lock-robot.mjs), 60 fights for each number of ships
export const CURVE = { steep: 4.5, full: 1.05, per: .5, wide: .22, slip: .05 }, CLIMB = { jumps: [1, 3, 5, 8, 10, 12], least: 4, most: 8, sure: .2 /* of the limit, up and down */, same: 3 /* never more fights with one number */, easy: .8 };
const GRID = Array.from({ length: 121 }, (_, i) => Math.exp(Math.log(.6) + i * Math.log(24 / .6) / 120)), START = GRID.map((t) => Math.exp(-.5 * (Math.log(t / 6) / .9) ** 2));
export const wins = (n, t) => CURVE.slip + (1 - 2 * CURVE.slip) / (1 + (n / t) ** CURVE.steep);
export class Climb {
  // the level of the rule about their lock. seed: the places and the luck of the fights
  constructor({ level = 'normal', seed = 1 } = {}) { this.level = level; this.seed = seed; this.fights = []; this.p = START; this.checks = null; this.plan(); }
  get climbs() { return this.fights.filter((q) => q.what === 'climb'); }
  // the middle of what he can beat, and how sure that is
  get limit() { let all = 0; for (const x of this.p) all += x; const at = (share) => { let s = 0; for (let i = 0; i < GRID.length; i++) { s += this.p[i]; if (s >= share * all) return GRID[i]; } return GRID.at(-1); }; return { t: at(.5), low: at(.16), high: at(.84), n: Math.max(1, Math.min(MOST, Math.round(at(.5)))) }; }
  plan() {
    if (this.checks) return void (this.now = this.checks[0] || null); const l = this.climbs, last = l.at(-1), L = this.limit; if (!last) return void (this.now = this.fight(1, 'climb')); const best = Math.max(0, ...l.filter((q) => q.won).map((q) => q.n)), lost = l.some((q) => !q.won), sure = (L.high - L.low) / 2 / L.t < CLIMB.sure;
    if (l.length >= CLIMB.most || lost && l.length >= CLIMB.least && sure || best === MOST && l.filter((q) => q.n === MOST && q.won).length > 1 || !best && l.length > 2 || !last.won && l.filter((q) => q.n === 1).length >= CLIMB.same) { this.checks = this.tries(); this.now = this.checks[0] || null; return; }
    // on the way up in jumps, as long as it was easy. After that where it can learn most: at the limit that it believes in
    let n = L.n; if (!lost) n = last.easy ? CLIMB.jumps.find((x) => x > last.n) ?? MOST : Math.max(last.n + 1, Math.min(n, last.n + 3)); else if (!last.won) n = Math.min(n, last.n); /* never more ships right after a loss */ n = Math.min(MOST, n); const often = (x) => l.filter((q) => q.n === x).length; if (often(n) >= CLIMB.same) n = Math.max(1, n + (last.won ? 1 : -1)); this.now = this.fight(n, 'climb');
  }
  fight(n, what, how = {}, big = false) { const i = this.fights.length; return { n, what, list: lineup(n, big), seed: this.seed * 31 + i * 7 + 1, how: { each: true, cross: true, holds: this.level, falls: true, ...how } }; }
  // at his limit, one thing changed in each: is it the number of ships, their lock, or their size? The order is mixed, and he hears it afterwards
  tries() { const n = this.limit.n, l = [this.fight(n, 'free', { holds: null }), ...Object.keys(HOLD.keeps).filter((k) => k !== this.level).map((k) => this.fight(n, k, { holds: k })), ...(n > 2 && n < MOST ? [this.fight(n, 'big', {}, true)] : [])]; let z = this.seed * 9301 + 49297; for (let i = l.length - 1; i > 0; i--) { z = (z * 9301 + 49297) % 233280; const j = Math.floor(z / 233280 * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l.map((q, i) => ({ ...q, seed: q.seed + 13 * i })); }
  get next() { return this.now; }
  // left: hull and shield at the end, 0 … 1. word: 'too easy', 'right', 'too hard', it can come later (says)
  done(r) {
    const q = { ...r, n: this.now.n, what: this.now.what, seed: this.now.seed, easy: r.won && r.left >= CLIMB.easy }; this.fights.push(q); if (q.what === 'climb') this.p = this.p.map((x, i) => { const t = GRID[i], w = wins(q.n, t); return x * (q.won ? w * (.15 + Math.exp(-.5 * ((q.left - Math.min(1, CURVE.full - CURVE.per * q.n / t)) / CURVE.wide) ** 2)) : 1 - w); }); else this.checks.shift(); this.plan(); return q;
  }
  // his word about the fight before. Too easy: the next jump is as large as after a clean win
  says(word) { const q = this.fights.at(-1); if (!q) return; q.word = word; if (word === 'too easy' && q.won && q.left > .5) q.easy = true; if (word === 'too hard') q.easy = false; if (!this.checks || q.what === 'climb') { this.checks = null; this.plan(); } }
  // about how many fights are still to come
  get togo() { const l = this.climbs.length; return this.checks ? this.checks.length : Math.max(1, (l < 5 ? 7 : 9) - l) + 4; }
}
