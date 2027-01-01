// How a flight on the map looks and sounds: how fast time runs, where the eye hangs, where each thing is drawn between two minutes, how it fades, and which line stands on the screen. Pure: no drawing, no page. Rules of the flight itself: voyage.js. The page: far-map.js. Plan: docs/plans/2026-12-28-westerlund-slower-flight-larger-space.md
//   Units: 1 = 1,000 km. D: how far the eye is from the ship. d: how far the nearest thing is that the player knows
import { HEX } from './hex-scene.js'; import { CREEP } from './voyage.js';
// sample: all numbers. hull: units per second on the screen with the eye at the hull. eye: how much each unit of distance of the eye adds. near: how much of the way to the nearest thing goes by in a second
export const TIME = { hull: .8, eye: .17, top: 22, near: .28, least: .3, soft: .9, rest: 3, hush: .1, back: 1.6, grip: .1 }, GAZE = { near: 7, far: 95, k: 1.6, soft: 2, pit: .17 /* low behind the ship: the giant, the rings and the sky stand in the picture */ }, FADE = 1.5, GLIDE = .8;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, toward = (dt, s) => 1 - Math.exp(-dt / s);
// law: the farther the eye, the faster; the nearer a thing, the slower. One curve without steps. From far out a near thing slows it less, because the eye has more time for it
export const speed = (D, d) => Math.min(TIME.hull + TIME.eye * D, TIME.near * Math.max(d, D / 2) + TIME.least, TIME.top);

// ---------- the clock: minutes of the voyage for each second in front of the page
export class Clock {
  constructor() { this.rate = 0; this.quiet = 0; this.k = 1; }
  // a surprise: time drops for s seconds and comes back by itself
  hush(s) { this.quiet = Math.max(this.quiet, s); }
  // o: { D, d, creep: the pilot feels his way, way: the ship flies or coasts, grip: something comes for the player, and he has not answered }
  want({ D, d, creep, way, grip }) { const n = way ? speed(D, d) / ((creep ? CREEP.v : HEX.cruise) * .06) : TIME.rest; return grip ? Math.min(TIME.grip, n) : n; }
  step(dt, o) { this.quiet = Math.max(0, this.quiet - dt); this.k = mix(this.k, this.quiet > 0 ? TIME.hush : 1, toward(dt, this.quiet > 0 ? .25 : TIME.back)); const w = this.want(o) * (o.grip ? 1 : this.k); this.rate = this.rate > .01 ? Math.exp(mix(Math.log(this.rate), Math.log(w), toward(dt, w < this.rate && (this.quiet > 0 || o.grip) ? .25 : TIME.soft))) : Math.max(.02, w * .15); return this.rate * dt; }
  rest() { this.rate = 0; }
}

// ---------- where a thing is drawn between two minutes. A stop finishes its minute, and a jump of the rules is a short glide
export class Between {
  constructor() { this.a = new Map(); this.b = new Map(); this.h = 1; this.fly = true; }
  // now: a Map of id -> { p, d?, v? }. d and v only for a thing that flies a curve
  minute(now) { this.a = this.b.size ? this.b : now; this.b = now; this.h -= 1; this.fly = true; }
  jump(now) { const l = new Map(); for (const [id, q] of now) l.set(id, this.b.has(id) ? { ...q, p: this.at(id).p } : q); this.a = l; this.b = now; this.h = 0; this.fly = false; }
  snap(now) { this.a = this.b = now; this.h = 1; this.fly = true; }
  // more: minutes that may go by. still: no new minute will come
  step(dt, more, still) { this.h += this.fly ? more : dt / GLIDE; if (still || !this.fly) this.h = Math.min(1, this.h); }
  at(id) {
    const b = this.b.get(id), a = this.a.get(id) || b, x = clamp(this.h), y = x * x, z = y * x; if (!b) return null; if (!this.fly) { const k = 3 * y - 2 * z; return { p: a.p.map((q, i) => mix(q, b.p[i], k)), d: b.d, v: b.v }; }
    if (!b.d || !a.d) return { p: a.p.map((q, i) => mix(q, b.p[i], x)), d: b.d, v: b.v }; return { p: a.p.map((q, i) => (2 * z - 3 * y + 1) * q + (z - 2 * y + x) * a.d[i] * a.v * 60 + (3 * y - 2 * z) * b.p[i] + (z - y) * b.d[i] * b.v * 60), d: a.d.map((q, i) => mix(q, b.d[i], x)), v: mix(a.v, b.v, x) };
  }
}

// ---------- the eye behind the ship: far from it in empty space, closer near a thing
export const gaze = (d) => clamp(d * GAZE.k, GAZE.near, GAZE.far);
export const trail = (D, d, dt) => Math.exp(mix(Math.log(D), Math.log(gaze(d)), toward(dt, GAZE.soft)));
export const fade = (now, want, dt) => (now < want ? Math.min(want, now + dt / FADE) : Math.max(want, now - dt / FADE));

// ---------- one voice. w: 3 danger, 2 an answer or the goal, 1 small talk, 0 only for the log
export const VOICE = { least: 3.5, letters: 17, stay: 3, quiet: 25 }, reading = (t) => Math.max(VOICE.least, t.length / VOICE.letters);
export class Voice {
  constructor() { this.t = 0; this.now = null; this.next = null; this.last = 0; }
  put(l) { this.now = { ...l, from: this.t }; this.last = this.t; }
  // asked: the player just did something, and this is the answer
  say(text, { foe = false, w = 2, asked = false } = {}) { if (!text || !w) return; const l = { text, foe, w }; if (w === 3 || asked || !this.line() && w > 1) { this.next = asked || w === 3 ? null : this.next; return this.put(l); } if (w === 1) { if (!this.line() && !this.next && this.t - this.last >= VOICE.quiet) this.put(l); return; } if (!this.next || w >= this.next.w) this.next = l; }
  line() { const q = this.now; if (q && this.t >= q.from + reading(q.text) + (this.next ? 0 : VOICE.stay)) { this.last = this.t; this.now = null; } if (!this.now && this.next) { const l = this.next; this.next = null; this.put(l); } return this.now; }
  step(dt) { this.t += dt; return this.line(); }
  hush() { this.now = this.next = null; }
}

// ---------- all of it together, for one voyage. The page gives the distance of its eye, draws what at() says and shows line(). minute(): what the page does with each minute, it gives true when the time stands
// a ship that asks for an answer: it hunts, or it guards its place and has said so
const near = (v, q) => q.foe && q.mind === 'comes' && (q.hailed || !(q.holds > v.t + 1e6));
export class Flight {
  constructor(v) { this.v = v; this.clock = new Clock(); this.draw = new Between(); this.voice = new Voice(); this.grip = false; this.known = v.known(true); this.met = new Set(v.things.filter((q) => near(v, q)).map((q) => q.id)); /* a voyage that goes on after a reload tells nothing twice */ this.read = v.log.length; this.draw.snap(this.places()); }
  places() { const m = new Map([['me', { p: [...this.v.me.p], d: [...this.v.me.dir], v: this.v.me.v }]]); for (const q of this.v.things) if (!q.r) m.set(q.id, { p: [...q.p] }); return m; }
  at(id) { return this.draw.at(id); }
  // the rules moved things without a flight: an order that takes minutes, a rest, a fight. cut: the picture was dark meanwhile
  jump(cut) { if (cut) this.draw.snap(this.places()); else this.draw.jump(this.places()); }
  // the new lines of the log go to the one voice. asked: they answer the player
  lines(asked) { const l = this.v.log.slice(this.v.log.length < this.read ? -1 : this.read); this.read = this.v.log.length; if (!asked) { for (const q of l) this.voice.say(q.text, { foe: q.foe, w: q.w }); return; } const end = l.at(-1), foe = l.slice(0, -1).filter((q) => q.foe).at(-1); if (end) this.voice.say(end.text, { foe: end.foe, w: end.w, asked }); if (foe) this.voice.next = { text: foe.text, foe: true, w: 3 }; /* a danger that came with the order stands right after the answer */ }
  // an order of the player: he has answered
  order() { this.grip = false; this.clock.quiet = 0; }
  tick() {
    const v = this.v, f = v.tick(); this.draw.minute(this.places()); if (!f) return { over: true, news: [] }; let dot = false, foe = null; for (const n of f.news) { const q = v.get(n.id); if (!q || q.r || q.kind === 'place' || q.call) continue; if (n.foe) foe = q; if (!n.was && !v.best.get(n.id)?.mark) dot = true; }
    if (dot || foe) this.clock.hush(5); const k = v.known(true), seen = k > this.known && k >= 3; if (seen) this.clock.hush(5); this.known = k;
    const c = v.things.find((q) => near(v, q) && (v.best.get(q.id)?.now || 0) >= 1); if (!c) this.grip = false; else if (!this.met.has(c.id)) { this.met.add(c.id); this.grip = true; } if (seen && this.v.log.length === this.read) v.say('They’ve seen us. They know what we are.', true); this.lines(); return { ...f, foe, seen };
  }
  // o: { D, moving() , minute() }. moving: the ship flies, coasts or waits. Gives true when a minute went by
  step(dt, { D, moving, minute }) {
    const v = this.v, on = moving(), way = !!v.way || v.me.v > .002, u = this.at('me').p; const more = on ? this.clock.step(dt, { D, d: v.nearest(u), creep: v.creeps(), way, grip: this.grip }) : Math.max(this.clock.rate, 1) * dt; this.draw.step(dt, more, !on); this.voice.step(dt); let n = 0;
    while (this.draw.h >= 1 && moving() && n < 60) { n++; if (minute()) break; } if (!moving() && this.draw.h >= 1) this.clock.rest(); return n > 0;
  }
}
