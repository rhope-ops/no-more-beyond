// A turn of the fight with automatic ways and firing windows: 60 s that run while the player looks, and volleys that are decided in the middle of it. Pure.
//   const b = new Pass([RESOLUTION(), STAR()], { at })   const T = b.engage([{ face, range }, …])   while (b.tick());   b.volley(0, share, t) → the shots of a volley, for the film
// It keeps the hull, armor, shields and heat of duel.js. New here: where the ships are (flight.js) and what a volley does (volley.js)
import { Duel, CASTING, RESOLUTION } from './duel.js'; import { ARMS, SECS, unit } from './duel-law.js'; import { fly } from './flight.js'; import { place, moment } from './volley.js';
const RATE = 4.6; // seconds of the rules in one second of film (duel-reel.js)
export const HARM = 34 /* what a volley with top 1 and a perfect hand does before shield and armor */, FAST = 1.5 * RATE /* no slug flies longer than 1.5 s of film */, GAP = .17 * RATE, REST = 3 * RATE /* between two windows */;
// Casting Vote as the Maintainer wants its stars: a weapon in each point, all of them fire ahead
export const STAR = () => { const S = CASTING(); return { ...S, tips: true, turn: 9, shield: { ...S.shield, holds: .25 }, mods: S.mods.map((m) => (m.gun ? { ...m, at: 'nose', mount: 'narrow', yaw: 0 } : m)) }; };
export const ARMSOF = { bow: [['slug1', 'slug', .72, 'Great railgun'], ['light1', 'light', .14, 'Light guns'], ['light1', 'light', .14, 'Light guns']], port: [['slug2', 'slug', .4, 'Port battery, fore'], ['slug2', 'slug', .4, 'Port battery, aft'], ['light1', 'light', .2, 'Light guns']], star: [['slug3', 'slug', .4, 'Starboard battery, fore'], ['slug3', 'slug', .4, 'Starboard battery, aft'], ['light1', 'light', .2, 'Light guns']], /* a weapon in each point: the module in it can be lost, the other points fire on */ tips: ['beam1', 'slug1', 'slug2', 'light1'].map((id, i) => [id, 'beam', .25, ['Upper point', 'Right point', 'Lower point', 'Left point'][i], i]) };
export class Pass extends Duel {
  constructor(ships, o = {}) { super(ships, o); this.s.forEach((s, k) => { s.up3 = o.at?.[k]?.up || [0, 1, 0]; s.target = { ship: 1 - k, part: 'hull' }; }); this.hold = []; }
  faceOf(k, o = this.o) { return this.s[k].spec.tips ? 'tips' : o[k].face; }
  state(k) { const s = this.s[k]; return { p: s.p, v: s.v, n: s.n, up: s.up3, hard: s.hard, tips: !!s.spec.tips }; }
  // what the orders of both would give: for the buttons, and for the enemy that looks ahead
  plan(orders) { return fly([0, 1].map((k) => this.state(k)), orders, { seed: this.seed * 31 + this.turns }); }
  // the best second for the own volley: when the ship lies as ordered, and not so late that the shots land after the turn
  mine(f, face) { const from = Math.max(20, Math.min(37, Math.ceil(f.turn[0] * .9))); return moment(f, 0, face, from, Math.max(36, from)); }
  engage(orders) {
    this.o = orders; this.turns++; this.t0 = this.t; this.sec = 0; this.hold = []; const f = this.flight = fly([0, 1].map((k) => this.state(k)), orders, { seed: this.seed * 31 + this.turns - 1 }); for (const s of this.s) { s.o = {}; s.books = { guns: 0, shield: 0, engines: 0, cooled: 0 }; s.up = true; s.open = true; s.once = {}; s.hot = {}; s.fired = null; }
    // one window for each side. The own one comes when the ship lies as ordered; the other one keeps its distance to it
    const mine = this.mine(f, this.faceOf(0)), his = mine + REST + 4; /* the player strikes first, and the answer finds the ship as it was ordered to lie: so the bar for the cover is true */ this.win = [0, 1].map((k) => ({ k, t: k ? his : mine, ...place(this.faceOf(k), f.d(k ? his : mine)) })); return this.win;
  }
  tick() {
    if (this.over || this.sec >= SECS) return false; this.sec++; this.t++; for (const k of [0, 1]) { const s = this.s[k], q = this.flight.at(k, this.sec); s.p = q.p; s.v = q.v; s.n = q.n; s.up3 = q.up; this.warm(s, .05, 'engines'); this.cool(s); } this.hold = this.hold.filter((h) => h.t1 > this.sec); if (!this.hold.length) for (const s of this.s) this.broken(s); return !this.over && this.sec < SECS;
  }
  // how much of the volley of a side its guns can still give: 0 … 1
  able(k, face = this.faceOf(k)) { const s = this.s[k]; return ARMSOF[face].reduce((n, [id, , part]) => { const m = this.mod(s, id); return n + (m ? part * Math.min(1, .4 + .6 * m.hp / m.max) : 0); }, 0); }
  // every gun that bears fires, the light ones first against the shield. t: the second of the turn. got: the share that the timing gives
  volley(k, got, t) {
    const s = this.s[k], F = this.s[1 - k], w = this.win[k], face = this.faceOf(k), f = this.flight, l = ARMSOF[face].filter(([id]) => this.mod(s, id)).sort((a, z) => (a[1] === 'light' ? 0 : 1) - (z[1] === 'light' ? 0 : 1)), out = [], from = s.p, was = [F.p, F.n], t0 = this.t; s.fired = { got, top: w.top };
    l.forEach(([id, kind, part, name, tip], i) => {
      const a = t + (tip == null ? i * GAP : i * GAP * .6), d = f.d(a), secs = kind === 'beam' ? 0 : Math.min(FAST, d / ARMS[kind].speed), land = a + secs, m = this.mod(s, id), bite = HARM * w.top * part * got * Math.min(1, .4 + .6 * m.hp / m.max); this.warm(s, ARMS[kind].heat * part * 1.1);
      const q = f.at(1 - k, land); F.p = q.p; F.n = q.n; s.p = f.at(k, a).p; const old = { hull: F.hull, sh: F.sh, heat: F.heat }, n = this.log.length; this.t = this.t0 + land; this.strike(F, s.p, bite, kind, k, `v${this.turns}${k}${i}`, tip == null ? id : 'beam1'); const news = this.log.slice(n).map((e) => ({ ...e, t: land })), hit = news.find((e) => e.kind === 'hit'); this.t = this.t0 + a; this.say(k, kind === 'beam' ? 'beam' : 'launch', { what: kind, gun: tip == null ? id : 'beam1', id: hit?.id, secs, d }); const go = { ...this.log.at(-1), t: a }; this.t = t0;
      const shot = { id: hit?.id, k, what: kind, gun: tip == null ? id : 'beam1', n: 1, i, tip, name, target: s.target, t0: a, t1: land, res: hit ? [hit] : [], done: kind === 'beam', news: [go, ...news], less: { hull: Math.max(0, old.hull) - Math.max(0, F.hull), sh: old.sh - F.sh, heat: F.heat - old.heat } }; out.push(shot); this.hold.push(shot);
    });
    s.p = from; [F.p, F.n] = was; return out;
  }
  // what a ship shows while shots at it are still on their way
  shown(k, t) { const s = this.s[k], q = { hull: s.hull, sh: s.sh, heat: s.heat }; for (const h of this.hold) if (h.k !== k && h.t1 > t) { q.hull += h.less.hull; q.sh += h.less.sh; q.heat -= h.less.heat; } return q; }
}
// how well a side is covered: 0 … 1. It is what the bar on a button shows
// top: what the enemy can do at the distance from which it will fire (volley.js), 0: do not count it
export function cover(b, k, face, top = 0) { const s = b.s[k], a = s.armor, arc = s.spec.shield.kind === 'arc', sh = s.sh / Math.max(1, b.shieldTop(s)); return Math.min(1, .85 / Math.max(.85, top)) * Math.min(1, (face === 'bow' ? a.nose : face === 'port' ? a.left : a.right) / 60 + (arc && face !== 'bow' ? 0 : .5 * sh)); }
// the enemy of the first page: it comes near, strikes, and falls back. Its hand is not perfect
export const ITS = [{ face: 'bow', range: 'gun' }, { face: 'bow', range: 'close' }, { face: 'bow', range: 'gun' }], SAYS = ['comes nearer', 'dives in close', 'falls back to gun range'];
// the fight of the page: about 150 km apart, the starboard armor of the own ship worn by an old wound, so that its two sides differ
export function opening(seed) { const R = RESOLUTION(), b = new Pass([{ ...R, brave: true, shield: { ...R.shield, holds: .4 } }, { ...STAR(), brave: true }], { seed, at: startAt(seed) }); Object.assign(b.s[0].armor, { left: 36, right: 9 }); b.s[1].armor.nose = 24; return b; }
export const startAt = (seed) => { const u = (Math.sin(seed * 7.7) * .5) * 20; return [{ p: [-72, -u / 2, 14], v: [1.1, 0, -.1], n: unit([.86, 0, .5]) }, { p: [72, u / 2, -14], v: [-1, .05, .2], n: [-1, 0, 0] }]; };
