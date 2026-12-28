// The firing solution: both sides build a lock, and it never stands still. Pure: no drawing, no clock of its own. Plan: docs/tasks/westerlund-firing-solution.md
//   const f = new Fight({ fight: 1, seed, how, crew… })   f.step(dt, { on: { k, err }, weave })   dt: seconds of the player, any length; inside it runs in steps of 1/120 s
//   f.fire()  f.dodge()  f.burn()  f.face('port', k)  f.missiles(part)  f.paint({ share, parts })   f.take() → what happened since the last call
// on.err: how far the cursor is from the middle of the mark of ship k, 1 = its edge. The lock grows with the cursor on the mark and with how steady the ship flies.
// Time: f.t are seconds of the fight, f.u seconds of the pass clock of the guns. The fight can run slower than the player (f.rate); each moment then lasts longer for the hand
import { add, angle, cross, dot, len, mul, sub, unit } from './duel-law.js'; import { Helm, Way, ease, shows } from './lock-fly.js'; import { FIGHTS, GUNS, KIND, PARTS, factors } from './lock-ships.js';
export const STEP = 1 / 120, HELD = 3 /* locks at most */, HOW = { dips: true, crew: true, lead: true, turns: false /* several of them can finish at the same moment (the Maintainer, 2026-12-28) */, sweep: true /* one perfect dodge breaks every lock that finishes then */, feeds: true, apart: true, paint: 'perfect' /* 'key', 'off' */ };
export const PASS = 2.2 /* seconds of one pass */, MID = 1.35 /* when the gate of a pass comes */, HALF = .085 /* s from the middle of the gate to its edge */, TIGHT = .13 /* of its width that it loses with each pass that the player waits */, READ = .15 /* so much faster their locks grow with each such pass */;
export const FLARE = .85 /* s from the flare to the shot */, PERFECT = .045, GOOD = .30, LATE = .09 /* s round the moment when the red line meets the circle */, GAP = 1.15 /* s between two flares, when they take turns */, APART = .7, TOGETHER = .3 /* s: flares this near to each other are one moment */;
export const LOCK = { grow: .33, fade: .11, crew: .10, most: .62 /* so far the crew bring a lock alone */, fires: .3 /* below it no gun speaks */, match: 1.5 /* s until a ship flies steady again */ };
export const HEAT = { hot: 70, limit: 100, open: 55, weave: 9, early: 9, burn: 30, sheds: 7.5 }, BURN = { rest: 3, again: 60 }, RANGE = { near: .66, mid: 1, far: 1.45 }, PAUSE = .01 /* so slowly the fight creeps on while the player thinks */;
const rollOf = (seed) => { let z = (Math.imul(Math.floor(seed) + 1, 2654435761) ^ 0x9e3779b9) >>> 0; return () => { z = (z + 0x6d2b79f5) >>> 0; let t = z; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), SPREAD = { 1: [0], 2: [-17, 17], 3: [2, -18, 23], 4: [-8, 10, -20, 25], 5: [2, -11, 14, -21, 26] };
export class Fight {
  constructor({ fight = 0, seed = 1, how = {}, crew = 'steady', sensors = 'fair', counter = 'some', jets = 'some', theirs = 'steady' } = {}) {
    this.how = { ...HOW, ...how }; this.r = rollOf(seed * 7919 + fight); this.set = FIGHTS[fight]; this.t = this.u = this.left = 0; this.rate = 1; this.over = null; this.log = []; this.later = []; const n = this.set.foes.length;
    const own = KIND.own; this.me = { ...own, k: 0, hull: own.hull, sh: own.shield, has: { ...own.has, crew, sensors, counter, jets }, hurt: [], heat: 12, p: [0, 0, 0], course: 0, side: 'bow', ref: 1, hit: -9, way: new Way({ az: 0, el: 0, R: 0, wide: 0, tall: 0, beat: 9, near: 0, in: 1, ph: 0 }) };
    this.steady = 1; this.range = 'mid'; this.reach = 1; this.paused = false; this.flow = 0; this.weaving = 0; this.blocked = 0; this.burnt = -99; this.burnRest = 0; this.empty = 0; this.waited = 0; this.wave = { left: 2, ready: 0 }; this.painting = null; this.painted = -99; this.lag = 0; this.lastFlare = -9; this.cur = 1; this.turned = -9; this.gift = true;
    this.s = [this.me, ...this.set.foes.map(([kind, name, more], i) => { const K = { ...KIND[kind], ...more }, s = { ...K, kind, name, k: i + 1, top: K.shield, sh: K.shield, full: K.hull, has: { ...K.has, crew: theirs }, hurt: [], L: 0, T: 0, phase: 'line', until: 0, flare: null, down: 0, seat: SPREAD[n][i], jink: 2 + 3 * this.r(), side: this.r() < .5 ? -1 : 1, saved: true }; s.way = new Way(this.slot(s, 0), 0); s.rest = .8 + 1.6 * i /* they begin one after the other */; return s; })];
    this.me.full = own.hull; this.me.top = own.shield; for (const s of this.s) s.x = factors({ ...s.has, hurt: s.hurt }); const to = unit(this.s[1].way.rel(0)); this.me.helm = new Helm(...Object.values(shows('bow', to))); for (const s of this.foes) { const w = mul(unit(s.way.rel(0)), -1); s.helm = new Helm(w, [0, 1, 0], 1.25 * s.quick + .4); }
    this.guns = GUNS.map((g) => ({ ...g, ready: 0 })); this.last = [1]; this.pass = null; this.next(0, .5); this.lines();
  }
  get foes() { return this.s.filter((s) => s.k && !s.gone); }
  say(kind, more = {}) { this.log.push({ kind, t: this.t, ...more }); }
  take() { const l = this.log; this.log = []; return l; }
  // where a ship lines up: its seat among the others, a little elsewhere each time. An escort comes in close from there
  slot(s, t) { const w = (x) => (this.r() - .5) * 2 * x; void t; return { az: s.seat + w(5), el: 8 + w(8) + (s.k % 2 ? 5 : -3) * (this.set.foes.length > 1), R: s.R[0] * (1 + w(.08)), near: s.R[1] * (1 + w(.1)), in: 9 + 3 * this.r(), wide: s.swing[0], tall: s.swing[1], beat: 6.5 + 3 * this.r(), ph: 6.28 * this.r() }; }
  // ---------- places
  rel(k, t = this.t) { return k ? mul(this.s[k].way.rel(t), this.reach) : this.me.way.off(t); }
  at(k, t = this.t) { return add(this.me.p, this.rel(k, t)); }
  to(k) { return sub(this.rel(k), this.rel(0)); } // from the own ship to ship k
  // the engines: { a: m/s², w: rad/s }
  push(k) { const h = .07, t = this.t, o = this.rel(k, t), a = mul(add(sub(this.rel(k, t + h), o), sub(this.rel(k, t - h), o)), 1 / (h * h)); return { a, w: this.s[k].helm.w }; }
  // the mark of ship k: where its slugs must go. It runs ahead of the ship, softly, and jumps to the other side when the ship pushes hard
  mark(k) { const s = this.s[k]; return this.how.lead ? add(this.at(k), s.ahead || [0, 0, 0]) : this.at(k); }
  // ---------- the guns
  // does gun g bear on ship k?
  bears(g, k) { if (g.arc >= 180) return true; const { n, up } = this.me.helm, r = cross(n, up), y = g.yaw * Math.PI / 180, w = add(mul(n, Math.cos(y)), r, Math.sin(y)); return angle(w, unit(this.to(k))) <= g.arc; }
  // each gun takes the ship under the cursor when it bears on it, else the best lock that it can reach
  aimed(g) { const l = this.foes.filter((s) => s.L >= LOCK.fires && this.last.includes(s.k)).sort((a, z) => (z.k === this.cur) - (a.k === this.cur) || z.L - a.L); return l.find((s) => this.bears(g, s.k))?.k ?? null; }
  // a new pass: a new place of the gate, a new speed of the lines, and which of them meet in it. The third one brings all
  next(q, wait = 0, full = false) {
    const r = this.r, u0 = this.u + wait, mid = u0 + (full ? .95 : MID + (r() - .5) * .3), all = full || q >= 2, one = Math.floor(r() * this.guns.length);
    this.pass = { q, u0, mid, end: mid + .5, all, zone: r() * 2 * Math.PI, dir: r() < .5 ? -1 : 1, spin: 2.6 + 1.1 * r(), off: Object.fromEntries(this.guns.map((g, i) => [g.id, all || i === one || r() < (q ? .62 : .42) ? 0 : (r() < .5 ? -1 : 1) * (.3 + .2 * r())])) }; this.clicked = false; this.lines();
  }
  // half of the gate, in seconds
  get half() { const L = this.s[this.cur]?.L || 0; return HALF * (.55 + .65 * L) * this.me.x.gate * (1 - TIGHT * Math.min(3, this.pass.q)) * (this.me.heat > HEAT.hot ? .72 : 1); }
  // the lines of this pass: { id, to, c: when it is in the middle of the gate }
  lines() { const p = this.pass; this.line = this.locked ? [] : this.guns.filter((g) => g.ready <= p.mid + .05).map((g) => ({ id: g.id, g, to: this.aimed(g), c: p.mid + p.off[g.id] })).filter((l) => l.to != null); return this.line; }
  get locked() { return this.hotLock || this.empty > this.t; }
  // what a click now would do: the share of each line
  shares(u = this.u) { const h = this.half; return this.line.map((l) => { const x = Math.abs(u - l.c) / h; return x <= 1 ? 1 - .24 * x * x : x < 1.7 ? .3 : 0; }); }
  // ---------- what the player does
  fire() {
    if (this.over || this.painting || this.locked || this.paused) return null; const l = this.line, w = this.shares(), n = w.filter((x) => x > .7).length; if (!w.some(Boolean)) { this.empty = this.t + PASS * .5; this.say('empty', { none: !l.length }); return { n: 0 }; }
    const full = n === l.length && n >= 2 && this.guns.filter((g) => this.aimed(g) != null).length === n, best = Math.min(...w), T = this.s[this.cur], on = this.on?.k === this.cur ? this.on.err : 2, perfect = full && best > .9 && T.L > .8 && on < 1.15; let last = this.t;
    l.forEach((x, i) => { if (!w[i]) return; const g = x.g, s = this.s[x.to], own = x.to === this.cur, err = own ? on : .8, R = len(this.to(x.to)), k = clamp((R - 1500) / 3500), harm = (g.near + (g.far - g.near) * k) * w[i] * (.35 + .65 * s.L) * (perfect ? 1.15 : 1); g.ready = this.u + g.load / this.me.x.load; this.me.heat += g.heat;
      for (let j = 0; j < g.n; j++) { const go = this.t + j * .11 + i * .05, land = go + (g.what === 'beam' ? 0 : R / (g.what === 'light' ? 5200 : 4300)), a = 6.283 * this.r(), far = g.what === 'beam' ? .1 : (.25 + .45 * this.r()) * (1.25 - .7 * s.L) + Math.max(0, err - .8) * .9, miss = far > 1; last = Math.max(last, land); this.say('shot', { k: 0, to: x.to, gun: g.id, what: g.what, j, go, land, miss, off: [Math.cos(a) * far, Math.sin(a) * far] }); if (!miss) this.later.push({ t: land, do: () => this.hurt(x.to, harm / g.n, g.what) }); } });
    if (perfect) this.later.push({ t: last + .02, do: () => this.breaks(this.cur) }); this.say('fire', { n, of: l.length, full, perfect, to: this.cur }); this.waited = 0; this.gift = true; this.next(0, .55); if (perfect) { this.flow = Math.min(3, this.flow + 1); if (this.how.paint === 'perfect') this.mayPaint(T.k, last + .25); } return { n, full, perfect };
  }
  // a perfect strike breaks the shield, or a part when the shield is down, and shakes the lock of that ship
  breaks(k) { const s = this.s[k]; if (s.gone) return; if (s.sh > 1) { s.sh = 0; s.down = this.t + 8; this.say('broke', { k }); } else this.wreck(s, PARTS.filter((p) => !s.hurt.includes(p))[0]); if (!s.gone) this.leaves(s, 'struck'); }
  wreck(s, part) { if (!part || s.hurt.includes(part)) return; s.hurt.push(part); s.x = factors({ ...s.has, hurt: s.hurt }); this.say('part', { k: s.k, part }); }
  hurt(k, bite, what, part = null) { const s = this.s[k]; if (s.gone || this.over) return; const held = this.t < s.down ? 0 : Math.min(s.sh, bite); s.sh -= held; s.hull -= bite - held; s.hit = this.t; this.say('hit', { k, what, held, bite }); if (part && bite > held) this.wreck(s, part); if (s.hull <= 0) { s.gone = true; s.T = 0; s.flare = null; s.way.go({ ...this.slot(s, this.t), el: s.way.polar(this.t)[1] - 16, R: s.way.polar(this.t)[2] * 1.7, near: s.way.polar(this.t)[2] * 2.2, wide: 0, tall: 0 }, this.t, 14); /* a wreck drifts away */ this.say('beaten', { k }); if (!this.foes.length) this.over = { won: true, t: this.t }; else if (this.cur === k) this.cur = this.last.find((q) => !this.s[q].gone) ?? this.foes[0].k; } }
  // an enemy lost its lock: it flies off in a wide curve and lines up again
  leaves(s, why) { s.T = 0; s.flare = null; s.phase = 'off'; const secs = (3.4 + 1.6 * this.r()) * this.me.x.again / (.55 + .45 * s.quick); s.until = this.t + secs; const n = this.slot(s, this.t); s.way.go({ ...n, az: n.az + (this.r() < .5 ? -1 : 1) * 4 }, this.t, secs + .6, (this.r() < .5 ? -.45 : 1) * (15 + 14 * this.r()) * (.5 + .5 * s.quick)); this.say('leaves', { k: s.k, why }); }
  // the red line that is about to arrive
  get threat() { return this.foes.filter((s) => s.flare).sort((a, z) => a.flare.hit - z.flare.hit)[0] || null; }
  dodge() {
    if (this.over || this.painting || this.paused) return null; const s = this.threat; if (!s || this.t < this.blocked) return null; const x = s.flare.hit - this.t, d = this.me.x.dodge; if (x > GOOD * d) { this.blocked = this.t + 1.2; this.me.heat += HEAT.early; this.say('early', { k: s.k }); return 'early'; }
    const away = unit(this.to(s.k)), up = shows('bow', away).up, r = cross(away, up), a = this.side = -(this.side || 1), dir = unit(add(mul(r, a), up, .35 * (this.r() - .3)));
    const same = this.how.sweep ? this.foes.filter((e) => e.flare && Math.abs(e.flare.hit - s.flare.hit) <= TOGETHER) : [s];
    if (Math.abs(x) <= PERFECT * d) { for (const e of same) this.leaves(e, 'dodged'); this.me.way.slide(dir, 330, this.t, 1.05); this.me.helm.roll(this.t, 2 * Math.PI * a, 1.15); this.flow = Math.min(3, this.flow + 1); const feeds = this.how.feeds && this.gift && this.s[this.cur].L >= .5; if (feeds) { this.gift = false; for (const g of this.guns) g.ready = Math.min(g.ready, this.u); this.next(this.pass.q, 0, true); } this.say('perfect', { k: s.k, n: same.length, dir, feeds }); return 'perfect'; }
    for (const e of same) { e.T = .5; e.flare = null; e.rest = 1; } this.me.way.slide(dir, 170, this.t, 1); this.me.helm.roll(this.t, .7 * a, .5); this.me.helm.roll(this.t + .5, -.7 * a, .9); this.steady = Math.min(this.steady, .5); if (!this.pass.all || this.pass.mid - this.u < .5) this.next(this.pass.q, .2); this.say('good', { k: s.k, dir }); return 'good';
  }
  // the last way out: all locks break, the own ones too. A second one soon after hurts hull and crew
  burn() { if (this.over || this.painting || this.t < this.burnRest) return null; const again = this.t - this.burnt < BURN.again; this.burnt = this.t; this.burnRest = this.t + BURN.rest; for (const s of this.foes) { s.T = 0; s.flare = null; s.L = 0; s.rest = 1.6; } this.steady = 0; this.flow = 0; this.me.heat += HEAT.burn; const { n, up } = this.me.helm, d = unit(add(mul(cross(n, up), this.r() < .5 ? -1 : 1), up, .7)); this.me.way.slide(d, 620, this.t, 1.3, 7); this.next(0, 1.4); if (again) { this.me.hull -= this.me.full * .12; if (!this.me.hurt.includes('crew')) { this.me.hurt.push('crew'); this.me.x = factors({ ...this.me.has, hurt: this.me.hurt }); } this.dead('burn'); } this.say('burn', { again }); return again ? 'hurt' : 'clean'; }
  // which side the ship shows, and to whom. It stays so until the next order. A new side throws back the locks that are on their way
  face(side, k = this.cur) { if (this.over || this.painting || (side === this.me.side && k === this.me.ref)) return; this.me.side = side; this.me.ref = k; this.steady = .3; this.waited = 0; if (this.t - this.turned > 3) for (const s of this.foes) if (!s.flare) s.T *= .75; this.turned = this.t; this.say('face', { side, k }); }
  // how far away the fight stands: near: the batteries bite, and every lock grows faster on both sides
  stand(range) { if (this.over || !RANGE[range] || range === this.range) return; this.range = range; this.steady = Math.min(this.steady, .5); this.say('range', { range }); }
  // four missiles at a part. They need a full lock
  missiles(part = 'engines') { const s = this.s[this.cur]; if (this.over || this.painting || !this.wave.left || this.t < this.wave.ready || s.gone || s.L < .95) return false; this.wave.left--; this.wave.ready = this.t + 9; this.me.heat += 5; s.L -= .3; const land = this.t + 1.9; for (let j = 0; j < 4; j++) { this.say('shot', { k: 0, to: s.k, gun: 'tubes', what: 'missile', j, go: this.t + j * .09, land: land + j * .09, off: [0, 0], part }); this.later.push({ t: land + j * .09, do: () => this.hurt(s.k, 4, 'missile', j === 3 ? part : null) }); } this.say('missiles', { k: s.k, part }); return true; }
  // the painted shot: the eye goes to the target and time all but stands still, until the page says what was painted
  mayPaint(k, t) { if (this.how.paint === 'off' || this.t - this.painted < 12) return; this.later.push({ t, do: () => { if (!this.s[k].gone && !this.over && !this.threat) this.close(k); } }); }
  close(k = this.cur) { if (this.painting || this.over || this.s[k].gone || this.t - this.painted < 12) return false; this.painting = { k }; this.painted = this.t; this.say('close', { k }); return true; }
  paint({ share = 0, parts = [] } = {}) { const q = this.painting; if (!q) return; this.painting = null; for (const s of this.foes) { if (s.flare) s.flare.hit += .7; else s.rest = Math.max(s.rest, .7); } if (share > 0) { this.hurt(q.k, 5 + 17 * share, 'paint'); for (const p of parts) if (!this.s[q.k].gone) this.wreck(this.s[q.k], p); } this.say('painted', { k: q.k, share }); }
  // ---------- time
  step(dt, { on = null, weave = false } = {}) { this.on = on; this.weaving = weave; this.left += dt; while (this.left >= STEP - 1e-9) { this.left -= STEP; this.tick(STEP); if (this.over && this.t > this.over.t + 3) { this.left = 0; break; } } return this; }
  // near a moment that counts the fight runs slower, so that the hand has time
  slow() { if (!this.how.dips) return 1; const f = this.threat, p = this.pass, near = (x, a, b) => x > -b && x < a, L = this.s[this.cur]?.L || 0, big = p.all && this.line.length > 1 && L > .5 && near(p.mid - this.u, .34, .14); return f && near(f.flare.hit - this.t, .34, .08) ? .42 : big ? .42 : 1; }
  tick(h) {
    const M = this.me, to = this.painting ? .001 : this.over ? .6 : this.slow(); this.rate += (to - this.rate) * (1 - Math.exp(-h * (to < this.rate ? 22 : 9))); if (this.painting) this.rate = .001; else if (this.paused && !this.over) this.rate = PAUSE; const dt = h * this.rate; this.t += dt; const t = this.t;
    for (const e of this.later.filter((q) => q.t <= t)) e.do(); this.later = this.later.filter((q) => q.t > t);
    this.reach += (RANGE[this.range] - this.reach) * (1 - Math.exp(-dt * .9)); const close = this.reach ** -.5;
    // the ways: the own ship flies a long curve, the others keep their places beside it
    M.course += (.10 + .05 * Math.sin(t * .21)) * dt; M.v = mul([Math.cos(M.course), .12 * Math.sin(t * .17), Math.sin(M.course)], 330 + 90 * this.flow); M.p = add(M.p, M.v, dt); const ref = this.s[M.ref].gone ? this.s[this.cur] : this.s[M.ref], w = this.weaving && !this.over ? 1 : 0, sway = this.sway = (this.sway || 0) + (w - (this.sway || 0)) * (1 - Math.exp(-dt * 4)), u = unit(this.to(ref.k)), S = shows(M.side, u); this.swayT = (this.swayT || 0) + dt * 2.6; const lean = .5 * sway * Math.sin(this.swayT); M.helm.step(dt, S.n, add(mul(S.up, Math.cos(lean)), cross(S.n, S.up), Math.sin(lean)));
    if (w && t > (this.nextSway || 0)) { this.nextSway = t + 1.2; this.swaySide = -(this.swaySide || 1); const r = cross(u, S.up); M.way.slide(mul(r, this.swaySide), 95, t, 1.1, 1.6); }
    for (const s of this.s) if (s.k) this.fly(s, dt); if (this.over) return;
    // the own locks
    this.steady += (1 - this.steady) * (1 - Math.exp(-dt * 2.3 / LOCK.match * M.x.steady)); if (this.on && this.on.err < 1.6 && !this.s[this.on.k].gone && this.on.k !== this.cur) { this.cur = this.on.k; this.last = [this.cur, ...this.last.filter((k) => k !== this.cur)].slice(0, HELD); this.say('target', { k: this.cur }); } this.last = this.last.filter((k) => !this.s[k].gone); for (const s of this.foes) if (this.last.length < HELD && !this.last.includes(s.k)) this.last.push(s.k); /* the crew look for the next one on their own */
    for (const s of this.foes) { const mine = this.on && this.on.k === s.k ? clamp((1.5 - this.on.err) / .5) : 0, x = M.x, held = this.last.includes(s.k); if (s.k === this.cur && mine) s.L = clamp(s.L + LOCK.grow * x.grow * mine * this.steady * (1 + .14 * this.flow) * close * (w ? .6 : 1) / s.x.hide * dt); else if (s.k !== this.cur && held && this.how.crew) { const most = Math.min(.92, LOCK.most * x.crew); s.L += s.L < most ? Math.min(most - s.L, LOCK.crew * x.crew * this.steady / s.x.hide * dt) : -Math.min(s.L - most, .035 / x.keep * dt); } else s.L = Math.max(0, s.L - LOCK.fade * (held ? 1 : 2) / x.keep * dt); }
    // the pass clock: it waits a little when a flare and the gate would come together
    let du = dt; if (this.how.apart) { const f = this.threat, d = f ? f.flare.hit - t : null, m = this.pass.mid - this.u; if (d != null && m > -.1 && d > -.05 && m < d + APART && m > .12) du = dt * clamp((m - .1) / (d + APART + .05), .12, 1); } this.u += du; if (this.u > this.pass.end) { this.waited = Math.min(3, this.waited + 1); if (this.pass.all) this.gift = true; this.next(this.pass.all && this.line.length ? 0 : this.pass.q + 1); if (this.pass.q === 0) this.say('missed', {}); } this.lines();
    // heat, shield
    M.heat = Math.max(0, M.heat + (w ? HEAT.weave * dt : 0) - HEAT.sheds * M.x.cool * dt); if (M.heat >= HEAT.limit && !this.hotLock) { this.hotLock = true; this.say('hot', {}); } if (this.hotLock && M.heat < HEAT.open) this.hotLock = false; if (M.side !== 'bow' && t - this.turned > 1.5) M.sh = Math.min(M.top, M.sh + 6.5 * dt); /* the shield mends only while the bow is turned away */ for (const s of this.foes) if (t > s.down && t - (s.hit ?? -9) > 5) s.sh = Math.min(s.top, s.sh + 1.6 * dt);
    this.enemies(dt, w, close);
  }
  fly(s, dt) {
    const t = this.t, u = unit(sub(this.rel(0), this.rel(s.k))), h = .12, a = this.rel(s.k, t + h), b = this.rel(s.k, t - h), v = mul(sub(a, b), .5 / h), along = dot(v, u), side = sub(v, mul(u, along)), fast = len(side); if (s.gone) return; const off = s.phase === 'off' && t < s.until - 1.1;
    const go = fast > 1 ? unit(side) : [0, 1, 0], R = len(this.to(s.k)), far = s.len * .62 + Math.min(s.len * .5 + R * .035, fast * .42), want = mul(go, far * clamp(fast / 60, .25, 1)); s.ahead = (s.ahead || want).map((x, i) => x + (want[i] - x) * (1 - Math.exp(-dt * 5.5))); const n = off ? unit(add(mul(u, .55), unit(v))) : u; s.helm.step(dt, n, off ? add([0, 1, 0], go, .9) : s.helm.up); s.speed2 = fast;
  }
  enemies(dt, w, close) {
    const M = this.me, t = this.t, flares = this.foes.filter((s) => s.flare), wait = 1 + READ * this.waited; for (const s of this.foes) {
      s.rest = Math.max(0, s.rest - dt); if (s.phase === 'off') { if (t < s.until) continue; s.phase = 'line'; }
      // what the enemy does when it feels the lock of the player: a hard push that throws its mark
      if (s.L > .55 && !s.flare && !s.hurt.includes('engines')) { s.jink -= dt; if (s.jink <= 0) { s.jink = (3.2 + 3.5 * this.r()) / s.quick; const u = unit(this.to(s.k)), S = shows('bow', u), a = 6.283 * this.r(), d = unit(add(mul(cross(u, S.up), Math.cos(a)), S.up, .6 * Math.sin(a))); s.way.slide(d, (s.kind === 'escort' ? 210 : 320) * s.x.throw, t, .85, 3.5); s.helm.roll(t, (this.r() < .5 ? -1 : 1) * Math.PI, 1); s.L = Math.max(0, s.L - .1 * s.x.throw); s.rest = Math.max(s.rest, .8); this.say('jink', { k: s.k }); } if (s.L > .97 && s.hull < s.full * .35 && s.saved) { s.saved = false; s.L = .25; this.leaves(s, 'burn'); continue; } }
      if (s.flare) { if (t >= s.flare.hit + LATE) this.strikes(s); continue; } if (s.rest) continue;
      const c = Math.abs(dot(M.helm.n, unit(this.to(s.k)))), shows2 = .72 + .5 * Math.sqrt(1 - c * c); /* a side is a larger thing to aim at than a bow */ s.T = Math.min(1, s.T + s.speed * s.x.grow * shows2 / M.x.hide * (.55 + .45 * this.steady) * wait * close * (w ? 1 - .5 * M.x.weave : 1) * (M.heat > HEAT.hot ? 1.2 : 1) * dt);
      const busy = this.how.turns && (flares.length >= 2 || t - this.lastFlare < GAP), m = this.pass.mid - this.u; if (s.T >= 1 && !busy && !(this.how.apart && this.pass.all && this.line.length > 1 && m > -.15 && m < .5)) { s.flare = { from: t, hit: t + FLARE }; this.lastFlare = t; flares.push(s); this.say('flare', { k: s.k }); }
    }
  }
  // the enemy shoots at the side that it sees
  strikes(s) {
    const M = this.me, u = unit(this.to(s.k)), a = angle(M.helm.n, u), wall = a < 52 ? 'bow' : a > 128 ? 'stern' : 'side', bite = s.harm * (s.hurt.includes('guns') ? .55 : 1) * { bow: 1, side: .92, stern: 1.35 }[wall], held = wall === 'bow' ? Math.min(M.sh, bite) : 0; M.sh -= held; M.hull -= bite - held; M.hit = this.t; this.flow = 0; this.steady = Math.min(this.steady, .55); s.flare = null; s.T = .12; s.rest = 1.2; if (held) this.say('held', { by: s.k }); this.say('shot', { k: s.k, to: 0, gun: 'all', what: 'beam', j: 0, go: this.t, land: this.t, held: held > bite * .5, wall }); this.say('struck', { by: s.k, bite, held, wall });
    if (bite - held > 14 && this.r() < .22) { const l = PARTS.filter((p) => !M.hurt.includes(p)); if (l.length) { const p = l[Math.floor(this.r() * l.length)]; M.hurt.push(p); M.x = factors({ ...M.has, hurt: M.hurt }); this.say('part', { k: 0, part: p }); } } this.dead('struck'); if (!this.over && this.r() < .55) this.leaves(s, 'shot');
  }
  dead(why) { if (this.me.hull <= 0 && !this.over) { this.over = { won: false, why, t: this.t }; this.say('lost', { why }); } }
}
// where the lines and the gate stand on the ring now: angles for the picture. → { zone, half, lines: [{ id, to, a, in, x }] }
export function ringOf(f) { const p = f.pass, h = f.half, k = p.spin, in0 = ease((f.u - p.u0) / .35); return { zone: p.zone, half: h * k, k: in0, q: p.q, all: p.all, lines: f.line.map((l) => { const x = f.u - l.c; return { id: l.id, to: l.to, x, a: p.zone + p.dir * k * x, in: Math.abs(x) <= h }; }) }; }
export { FIGHTS };
