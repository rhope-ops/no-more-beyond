// The fight that the player flies by hand inside a battle (big.js): the firing solution of lock.js with its eye on at most five ships of that world. It lasts as long as the battle: between two fights the same ship runs on.
//   const m = new Melee(war, { crew, prefer … })   m.step(dt, { on, weave })   dt: seconds of the player. The war goes on by the seconds of the fight, so a slow moment is slow for all
//   m.course({ hex, edge })   the flagship and her group go there. In a fight that is breaking off
//   f.s[k].of: the ship of the war behind ship k. m.free: nobody is in the eye. Everything else is as in lock.js
import { add, angle, cross, dot, len, mul, sub, unit } from './duel-law.js'; import { Fight, LOCK, RANGE } from './lock.js'; import { Helm, Way, ease, rad, shows } from './lock-fly.js'; import { KIND, MATCH, MOVES, match } from './lock-ships.js'; import { BRAKE, CAPTAIN, RUN, sideOf, wreck } from './big-law.js';
const SEATS = [3, -15, 21, -29, 34], TALL = [12, 3, 6, 15, 10], NEAR = 13000 /* m: so near an enemy can come into the eye */;
const SHARED = ['hull', 'sh', 'top', 'hurt', 'since', 'x', 'down', 'hit', 'has', 'gone', 'walls', 'downs', 'hits4', 'each', 'facing', 'outer', 'outerTop', 'outerDown', 'outerWalls', 'outerEach', 'outerDowns', 'inner', 'innerTop', 'layers', 'round', 'oneShield', 'shieldKind', 'guard', 'bone', 'boneHits', 'mount', 'real', 'greatGun'];
const polar = (v) => { const R = len(v) || 1; return { az: Math.atan2(v[2], v[0]) / rad, el: Math.asin(Math.max(-1, Math.min(1, v[1] / R))) / rad, R }; }, near = (a, b) => a - 360 * Math.round((a - b) / 360);
const mirror = (dst, src, keys) => { for (const f of keys) { if (!(f in src)) continue; Object.defineProperty(dst, f, { get: () => src[f], set: (x) => { src[f] = x; }, enumerable: true, configurable: true }); } };
// a way that begins where the ship is, with the speed that it has
class Drift extends Way { constructor(slot, t, v) { super(slot, t); this.v0 = v; this.t0 = t; } off(t) { const a = Math.max(0, t - this.t0); return a > 14 ? super.off(t) : add(super.off(t), this.v0, a * Math.exp(-a / 1.6)); } }
export class Melee extends Fight {
  constructor(war, o = {}) {
    super({ fight: 0, seed: war.seed * 31 + 7, ship: war.me.rolls ? 'capital' : 'own', ...o, how: { paint: 'off', ...o.how } });
    this.war = war; const own = this.own = war.me; war.pulled = true; own.eye = false; const M = this.me; this.s = [M];
    M.of = own; M.name = own.name; M.len = own.len; own.has = M.has;
    // keep the war ship's shield/layer/bone/mount/real-gun state synchronized as ONE shared object
    for (const k of ['walls', 'downs', 'hits4', 'each', 'facing', 'outerWalls', 'outerEach', 'outerDowns', 'inner', 'innerTop', 'layers', 'round', 'oneShield', 'shieldKind', 'guard', 'bone', 'boneHits', 'mount', 'real', 'greatGun']) {
      if (M[k] !== undefined) own[k] = M[k];
    }
    if (own.walls && !own.hits4) own.hits4 = {};
    for (const k of ['sh', 'top', 'down', 'outer', 'outerTop', 'outerDown']) {
      const desc = Object.getOwnPropertyDescriptor(M, k);
      if (desc?.get) Object.defineProperty(own, k, { ...desc, configurable: true });
    }
    const initHull = own.full, initTop = own.top;
    own.hull = initHull;
    if (!Object.getOwnPropertyDescriptor(own, 'sh')?.get) own.sh = initTop;
    for (const k of ['hurt', 'since', 'x']) own[k] = M[k];
    mirror(M, own, ['hull', 'sh', 'top', 'down', 'outer', 'outerTop', 'outerDown', 'hurt', 'since', 'x', 'walls', 'downs', 'hits4', 'each', 'facing', 'outerWalls', 'outerEach', 'outerDowns', 'bone', 'boneHits', 'mount', 'real']);
    M.full = own.full; own.x = M.x;
    this.roam = true; this.cur = 0; this.last = []; this.line = []; this.wins = {}; this.wins[0] = { strike: .3, dodge: .3 }; M.ref = 0; M.p = [...own.p]; M.v = [0, 0, 0]; this.nimble = M.helm?.k ?? 1; M.helm = new Helm(own.n, [0, 1, 0], this.nimble); this.base = 0; this.came = -9; this.eyes = o.eyes || war.eyes; this.mark0 = [0, 0, 0];
  }
  get allShips() { return this.war.ships; }
  // the ships of the eye share their body and defense state with the ships of the war
  take1(s, surprise, m1 = null) {
    const k = this.s.length, t = this.t, used = this.foes.map((q) => q.place), place = [0, 1, 2, 3, 4].find((i) => !used.includes(i)), K = s, e = { ...K, k, of: s, g: undefined, R: [s.R * 1.1, s.R * .92], L: 0, T: Math.min(.4, s.T), far: 0, phase: 'line', until: 0, flare: null, jink: 2 + 3 * this.r(), saved: true, rest: .8 + this.r(), place, seat: 0, speed: s.speed * 1.12 };
    mirror(e, s, SHARED); if (!this.foes.length) { let m = [0, 0, 0]; for (const q of this.wants()) m = add(m, unit(sub(q.p, this.me.p))); this.base = polar(unit(m, unit(sub(s.p, this.me.p)))).az; this.me.course = Math.atan2(this.me.v[2], this.me.v[0]); this.reach = RANGE[this.range]; }
    const o = this.me.way.off(t), rel = mul(sub(s.p, this.me.p), 1 / this.reach), v = mul(sub(s.v, this.velocity()), 1 / this.reach), q = polar(rel); e.seat = near(this.base + SEATS[place], q.az); this.s.push(e); void o; const slot = this.slot(e, t); e.way = new Drift({ az: q.az, el: q.el, R: q.R, near: q.R, in: 1, wide: 0, tall: 0, beat: 9, ph: 0 }, t, v); e.way.go(slot, t, 5 + Math.min(6, Math.abs(q.az - slot.az) / 22) + Math.abs(q.R - slot.R) / 900); e.helm = s.helm; e.up0 = s.helm.up; s.eye = true; s.tg = this.own; s.flare = null; s.T = 0;
    const back = m1?.from; if (back && back !== 'ahead') { e.T = back === 'behind' ? .95 : .5; e.rest = 0; if (this.t > (this.shaken || 0)) { this.shaken = this.t + 3.2; this.me.helm.k = .22; } } /* they came at our side or our back: she needs time to come round */ const from = sideOf(s.n, unit(sub(this.me.p, s.p))), wake = s.wake > this.war.t ? s.wake - this.war.t : 0; if (wake) e.rest = wake; if (surprise && from !== 'bow') { e.L = from === 'stern' ? 1 : .55; e.open = t + Math.max(wake, 1); this.say('caught', { k, from }); this.next(0, .5, true); for (const g of this.guns) g.ready = Math.min(g.ready, this.u); } this.wins[k] = null; delete this.wins[k]; if (this.roam) { this.roam = false; this.cur = k; this.me.ref = k; this.last = [k]; this.me.side = 'bow'; this.turned = -9; this.waited = 0; this.next(0, 1.2); this.say('fight', {}); } if (!this.s[this.cur] || this.s[this.cur].gone || this.cur === 0) this.cur = k; if (!this.me.ref || this.s[this.me.ref].gone) this.me.ref = this.cur; this.last = [...new Set([this.cur, ...this.last, k])].filter((q2) => q2 && !this.s[q2].gone).slice(0, 3); this.size(); return e;
  }
  // a ship leaves the eye, and flies on in the war from where it is
  lets(e) { const s = e.of; if (!s) return; this.back(e); s.eye = false; s.T = 0; s.tg = null; s.rest = 1; this.drop(e); }
  back(e) { const h = .05, t = this.t, a = this.at(e.k, t), b = this.at(e.k, t - h); e.of.p = a; e.of.v = add(this.velocity(), mul(sub(this.rel(e.k, t), this.rel(e.k, t - h)), 1 / h)); void b; e.of.n = e.helm.n; }
  drop(e) { e.out = true; for (const f of ['gone']) Object.defineProperty(e, f, { value: true, writable: true, configurable: true, enumerable: true }); e.flare = null; e.T = 0; this.last = this.last.filter((k) => k !== e.k); if (this.cur === e.k || this.me.ref === e.k) { const n = this.last[0] || this.foes[0]?.k || 0; if (this.cur === e.k) this.cur = n; if (this.me.ref === e.k) this.me.ref = n; } if (!this.foes.length) this.rest(); }
  rest() { this.roam = true; this.cur = 0; this.me.ref = 0; this.last = []; this.line = []; this.pass.all = false; this.me.side = 'bow'; this.weaving = false; }
  velocity() { return this.me.v || [0, 0, 0]; }
  get foes() { return (this.s || []).filter((s) => s.k && !s.gone); } get mates() { return []; }
  get far1() { return this.big > 1 ? 1.35 : 1; } // a capital ship fights from farther away
  slot(s, t) { if (s.place == null) return super.slot(s, t); const w = (x) => (this.r() - .5) * 2 * x; return { az: s.seat + w(5), el: TALL[s.place] + w(3), R: s.R[0] * this.far1 * (1 + w(.08)), near: s.R[1] * this.far1 * (1 + w(.1)), in: 9 + 3 * this.r(), dart: 0, wide: s.swing[0], tall: s.swing[1], beat: 6.5 + 3 * this.r(), ph: 6.28 * this.r() }; }
  // which enemies want the eye: near, awake or caught, those who aim at the player first
  wants() { const l = [], w = this.war; for (const g of w.mine.near) { if (g.hidden || g.state === 'flee' || g.state === 'away') continue; for (const s of g.ships) if (!s.gone && !s.away && !s.eye) { const far = len(sub(s.p, this.me.p)); if (far < NEAR) l.push({ s, far: far - (s.tg === this.own ? 2500 : 0) + (s.tg ? 1200 : 0) }); } } return l.sort((a, b) => a.far - b.far).map((q) => q.s); }
  eye(dt) {
    const w = this.war; void dt; if (w.over) return; for (const e of this.foes) { if (e.of.g.state === 'flee' || !e.of.eye) this.lets(e); else if (len(this.to(e.k)) > NEAR * 1.4 && this.t - e.since0 > 8) this.lets(e); } if (w.mine.state !== 'fight') { for (const e of this.foes) this.lets(e); return; }
    const n = this.foes.length, pals = w.mine.ships.filter((s) => !s.gone).length + (w.groups.some((g) => !g.side && g !== w.mine && g.state === 'fight' && len(sub(g.p, w.mine.p)) < 12000) ? 2 : 0), most = Math.min(5, Math.max(2, this.eyes + (pals < 3 ? 1 : 0))); if (n >= most || this.t - this.came < (n ? 2.4 : .1)) return; const s = this.wants()[0]; if (!s) return; this.came = this.t; const m = w.mine.met[s.g.id]; const e = this.take1(s, m && w.t < (m.till ?? 0) + 3 && m.from !== 'ahead', s.g.met[w.mine.id] && w.t < (s.g.met[w.mine.id].till ?? 0) ? s.g.met[w.mine.id] : null); e.since0 = this.t;
  }
  course({ hex, edge = null, foes = [] }) { const w = this.war; if (this.war.over) return; if (!this.roam) { for (const e of this.foes) { if (e.flare) this.strikes(e); this.lets(e); } this.me.heat += 18; this.say('breakoff', {}); } w.go(w.mine, hex, edge, foes[0]); w.mine.told = true; }
  // ---------- the moments
  why(kind, k) { const s = this.s[k]; if (!k || !s) return { mine: [], theirs: [], secs: .3 }; const know = this.wise * MATCH.know, M = this.me, back = this.aft(s); return kind === 'strike' ? match(kind, M, s, this.t, { mine: { ...(know && { know }), ...(back === 'stern' || s.phase === 'off' && s.behind ? { behind: MATCH.behind } : back === 'side' || s.phase === 'off' ? { away: MATCH.away } : {}) } }) : match(kind, M, s, this.t, { mine: M.side === 'bow' ? { bow: MATCH.bow } : {}, theirs: know ? { know } : {} }); }
  aft(s) { return sideOf(s.helm.n, unit(mul(this.to(s.k), -1))); } // the side of ship s that the player sees
  // every hit on a ship of the eye goes through the same door as all others: the side decides
  hurt(k, bite, what, part = null) {
    const s = this.s[k]; if (!k || this.war.over) return; const o = s.of; if (s.out && !o.gone) { this.war.wound(o, bite, this.at(0), { by: this.own, what, part }); return; } /* it left the eye while the shot was on its way */ if (s.gone) return; o.p = this.at(k); o.n = s.helm.n; const was = [...o.hurt], h = this.war.wound(o, bite, this.at(0), { by: this.own, what, part });
    if (h.brokeLayer) this.say('layerbreak', { k, wall: h.sector });
    if (h.boneEvent) this.say(h.boneEvent, { k, wall: h.sector, bone: h.bone });
    this.say('hit', { k, what, held: h.held, bite: h.bite, wall: h.wall, bone: h.bone });
    for (const p of o.hurt) if (!was.includes(p)) this.say('part', { k, part: p });
    if (o.gone) { this.say('beaten', { k }); this.back1 = this.at(k); o.p = this.at(k); this.drop(s); }
  }
  breaks(k) { const s = this.s[k]; if (k && s && !s.gone) super.breaks(k); }
  wreck(s, part) { if (s === this.me) { super.wreck(s, part); this.own.hurt = s.hurt; } else if (part && !s.hurt.includes(part)) { wreck(s.of, part, this.war.t); this.say('part', { k: s.k, part }); } }
  // a full hit from behind goes into the engines, for the player as for everybody
  strikes(...a) { const n = this.log.length, r = super.strikes(...a), h = this.log.slice(n).find((e) => e.kind === 'struck'); if (h?.wall === 'stern' && h.share === 1 && !this.over) this.wreck(this.me, 'engines'); return r; }
  leaves(s, why, more = 1) { super.leaves(s, why, more); }
  dead(why) { if (this.me.hull <= 0 && !this.war.over) { this.over = { won: false, why, t: this.t }; this.say('lost', { why }); this.own.p = this.at(0); this.war.dies(this.own, null); } }
  // ---------- time
  tick(h) {
    const w = this.war, M = this.me; if (this.shaken && this.t > this.shaken) { this.shaken = 0; M.helm.k = this.nimble; } this.eye(h); if (this.roam) this.runs(h); else { super.tick(h); M.v = this.velocity(); }
    // the war hears where the own ship is and where the ships of the eye are
    if (w.t + 1 / 30 <= this.t - this.lagged()) { const o = this.own; o.p = this.at(0); o.v = this.velocity(); o.n = M.helm.n; for (const e of this.foes) this.back(e); w.run(this.t - this.t0war); for (const e of this.s) if (e.k && !e.out && e.of.gone) { this.say('beaten', { k: e.k, by: 'them' }); this.drop(e); } if (w.over && !this.over) this.over = { won: w.over.won, why: w.over.why, t: this.t }; }
  }
  lagged() { this.t0war ??= this.t - this.war.t; return this.t0war; }
  // no fight: the ship runs with her group. The same clock, the same heat
  runs(h) {
    const M = this.me, w = this.war, g = w.mine, to = this.paused ? .01 : 1; this.rate += (to - this.rate) * (1 - Math.exp(-h * 9)); if (this.paused) this.rate = .01; const dt = h * this.rate; this.t += dt; const t = this.t; for (const e of this.later.filter((q) => q.t <= t)) e.do(); this.later = this.later.filter((q) => q.t > t);
    M.heat = Math.max(0, M.heat - 7.5 * M.x.cool * dt); if (this.hotLock && M.heat < 55) this.hotLock = false; M.sh = Math.min(M.top, M.sh + 5 * dt); this.steady += (1 - this.steady) * (1 - Math.exp(-dt)); this.flow = 0; for (const k in this.wounds) this.wounds[k] = Math.max(0, this.wounds[k] - dt / 18);
    let want = [0, 0, 0]; if (g.goal && (g.state === 'run' || g.state === 'flee')) { w.trail(g); const l = g.goal.way; let left = 0, p = M.p; for (const q of l) { left += len(sub(q, p)); p = q; } let v = sub(l[0], M.p); if (l.length > 1 && len(v) < 2600) { l.shift(); v = sub(l[0], M.p); } const most = Math.min(RUN, Math.sqrt(2 * BRAKE * Math.max(0, Math.min(left, w.ahead(g, M.p, v)))) + 90); want = mul(unit(v), most); if (left < 700) { g.left.clear(); g.state = 'still'; g.still = 0; g.goal = null; w.say('arrives', { g: g.id, side: 0 }); } }
    const dv = sub(want, M.v), a = len(dv), cap = (g.left.size ? 2000 : 1700) * dt; M.v = a > cap ? add(M.v, dv, cap / a) : want; M.p = add(M.p, M.v, dt); g.p = [...M.p]; g.v = M.v; const fast = len(M.v); if (fast > 150) { g.n = unit([M.v[0], 0, M.v[2]]); M.course = Math.atan2(M.v[2], M.v[0]); } const n = fast > 150 ? unit(M.v) : g.n; M.helm.step(dt, n, [0, 1, 0]);
  }
  fly(s, dt) { if (s.gone) return; const n0 = s.helm.n, wake = s.of.wake > this.war.t; if (wake) { super.fly(s, 0); s.helm.step(dt, n0, s.helm.up); } else super.fly(s, dt); s.of.n = s.helm.n; }
  // who does not see the player before its guns cannot aim
  enemies(dt, w, close) { const u0 = this.at(0); for (const s of this.foes) if (!s.flare && s.phase === 'line' && (s.of.wake > this.war.t || angle(s.helm.n, unit(sub(u0, this.at(s.k)))) > CAPTAIN.bears + 6)) s.rest = Math.max(s.rest, dt * 1.5); super.enemies(dt, w, close); }
  // what a player may do only in a fight
  fire() { return this.roam ? null : super.fire(); } dodge() { return this.roam ? null : super.dodge(); } missiles(p, held = false) { return this.roam ? false : super.missiles(p, held); } volley(p) { return this.roam ? false : super.volley(p); } great() { return this.roam ? false : super.great(); } face(side, k = this.cur) { if (!this.roam) super.face(side, k); } burn() { return this.roam ? null : super.burn(); } size(dt) { if (this.war) super.size(dt); }
  get threat() { return this.s ? this.foes.filter((s) => s.flare).sort((a, z) => a.flare.hit - z.flare.hit)[0] || null : null; }
  aimed(g) { return this.war && !this.roam ? super.aimed(g) : null; } lines() { if (!this.war) { this.line = []; return this.line; } return super.lines(); }
}
void [cross, dot, ease, shows, KIND, MOVES, LOCK];
