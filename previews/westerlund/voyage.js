// The way from the relay to the wreck and everything on it, as one place with one clock: the ship flies in arcs, minute by minute, and the rules of hex-scene.js hold all the time. Pure: no drawing. Plan: docs/plans/2026-12-28-westerlund-map-and-flying.md
//   const v = new Voyage({ seed, ...what a Scene takes }); v.go({ p } or { id }, sure) -> { ok, text }; v.tick() -> one minute: { t, p, dir, v, news, here }; v.stop(); v.dark(on); v.save() -> plain data, Voyage.load(data)
//   v.wide(km) -> units of the map (1 = 1,000 km, the body at [0, 0, 0]); v.flat(units) -> km of the scene (the wreck lies near [0, 0, 0]); v.round(direction): from the one to the other
import { Scene, HEX } from './hex-scene.js'; import { away, know, reach } from './hex-sense.js'; import { way, BODY } from './hex-maps-law.js'; import { THINGS } from './union-map.js'; import { RELAY, SITE, MOONS, KIND, CAP, spots } from './union-space.js';
export { MOONS }; // units of the map. A way goes over or round them
// sample: all numbers. km, minutes, km/s
export const AT = { relay: RELAY, site: SITE }, CREEP = { km: 4500, v: 2, wait: 12 } /* near a place that nobody has seen yet the pilot flies slowly, and a ship that finds you takes some minutes to come */, NEAR = 1500, KEEP = 2600, FAR = 8000, FIELD = 30000, FIELDS = 8, SHOW = 38 /* units: from here a place stands on the chart where it is. The sensors add its name and its facts */;
const SURE = [9, 9, 1, .5, .16, .05], clamp = (x, a, b) => Math.max(a, Math.min(b, x)); // sample. radians to each side, for what the sensors know: nothing, a dot, the size, the kind, all of it, hidden threats
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), len = (a) => Math.hypot(...a), unit = (a) => { const n = len(a) || 1; return a.map((x) => x / n); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export class Voyage extends Scene {
  constructor(o = {}) {
    super(o); this.o = { ...o }; const start = this.flat(AT.relay);
    this.places = spots(o.seed ?? 7).map((q) => { const K = KIND[q.what]; return { id: q.id, kind: 'place', what: q.what, p: this.flat(q.p), len: K.size, drive: !!K.drive, stuff: q.what === 'rocks' ? 'rock' : q.what === 'dust' ? 'dust' : 'metal', rough: K.rough, name: q.name, facts: [], chart: !!K.chart, pick: q.pick, course: K.drive ? [0, 0, 0] : null, turn: q.turn, pace: q.pace, did: [] }; }); this.stops = { credits: 0, warned: false, did: 0 };
    this.things.push(...this.places); Object.assign(this.me, { p: start, dir: this.round([-.3, 0, .95]), v: 0 }); this.way = null; this.fields = []; this.scans = 0; this.hush = [0, 0]; this.near = false; this.best.clear(); this.note(); this.log.length = 0;
  }
  // the scene lies in the map turned by half a round: a ship from the relay comes to the relay of the wreck first
  round(d) { return [-d[0], d[1], -d[2]]; }
  wide(km) { return add(AT.site, this.round(km), .001); }
  flat(u) { return this.round(sub(u, AT.site)).map((x) => x * 1000); }
  // ships that go their own way
  others(dt) { for (const q of this.places) if (q.course) { const u = this.wide(q.p), R = Math.hypot(u[0], u[2]) || 1, a = q.turn * q.pace * .06 * dt / R, c = Math.cos(a), s = Math.sin(a), n = [u[0] * c - u[2] * s, u[1], u[0] * s + u[2] * c]; q.p = this.flat(n); q.course = this.round([-n[2] / R * q.turn * q.pace, 0, n[0] / R * q.turn * q.pace]); } }
  think(q) { const was = q.mind; super.think(q); if (was === 'works' && q.mind === 'comes') q.holds = this.t + CREEP.wait; }
  // a line for a thing that the player reads for the first time. w: how much it matters, see Voice in map-flight.js. A new place is only for the log
  word(n) { const q = this.get(n.id); if (q.kind !== 'place') return super.word(n); return n.was < 2 ? { text: `${q.rough[0].toUpperCase()}${q.rough.slice(1)} on the chart.`, w: 0 } : ''; }
  // a place shows where it is as soon as it is near enough for the chart
  knows(q, scan) { const n = super.knows(q, scan); if (q.kind !== 'place') return n; const near = away(this.me.p, q.p) < SHOW * 1000; return q.what === 'still' ? (near ? 2 : 0) : q.chart || near ? Math.max(n, q.chart ? 4 : 2) : n; }
  // near a place on the way there is no more to reach, but it has something to do
  choices(id) { const l = super.choices(id), q = this.get(id); if (q?.kind !== 'place' || this.over) return l; const here = away(this.me.p, q.p) < NEAR; if (here) { for (const c of l) if (c.id === 'go') c.why = 'You’re there'; for (const d of KIND[q.what].do) l.push({ id: d.id, text: d.text, note: d.min >= 10 ? `About ${d.min} minutes` : '', why: q.did.includes(d.id) ? 'Done' : null }); } return l; }
  // what a stop gives: money, a warning about the ship at the wreck, or what lies round it on the chart. It stays apart from the order (stops)
  stop_(q, d) {
    q.did.push(d.id); this.stops.did++; if (d.loud) this.shout(d.min + 5); this.rest(); this.spend(d.min); if (this.over) return { ok: true, text: '' }; const pick = (l) => l[Math.floor(q.pick * 97) % l.length], foe = this.things.find((f) => f.id === 'raider' && f.mind === 'works'), warn = d.warn && foe && !this.stops.warned && (this.best.get('raider')?.step || 0) < 3 && q.pick < d.warn; let text = warn ? d.warned : pick(d.texts), more = '';
    if (warn) { this.stops.warned = true; this.best.set('raider', { step: 1, now: 0, way: [0, 0, 1], ...this.best.get('raider'), t: this.t, mark: true, p: [...foe.p] }); more = ' Whoever it is, they’re on your map now.'; }
    if (d.cr) { const n = Math.min(CAP - this.stops.credits, Math.round((d.cr[0] + (d.cr[1] - d.cr[0]) * ((q.pick * 31) % 1)) / 50) * 50); this.stops.credits += n; if (n) more += ` That’s ${n.toLocaleString('en')} credits.`; }
    if (d.look) for (const f of this.places) if (f.what !== 'still' && !f.course && away(f.p, q.p) < 110000) { const o = this.best.get(f.id); this.best.set(f.id, { now: 0, way: [0, 0, 1], ...o, step: Math.max(4, o?.step || 0), t: this.t, p: [...f.p] }); }
    return { ok: true, text: this.say(text + more) };
  }
  say(text, foe, w = foe ? 3 : 2) { if (text?.text) { w = text.w; text = text.text; } if (!text) return ''; super.say(text, foe); this.log.at(-1).w = w; return text; }

  // ---- the way. sure: the player wants to go although somebody is there
  go(to, sure = false) {
    if (this.over) return { ok: false, text: '' }; const q = to.id && this.get(to.id), o = q && this.best.get(q.id); let p = q ? (o?.now >= 2 || q.kind === 'rock' ? q.p : o?.p || q.p) : to.p, near = q ? (q.kind === 'place' ? KIND[q.what].stop : q.r ? q.r + 6 : q.foe ? 4 : .8) : 0, text = null; if (!p || q && !(o?.step >= 2 || o?.mark)) return { ok: false, text: 'We don’t know where that is yet.' };
    const u = this.wide(p), R = Math.hypot(u[0], u[2]); if (R < BODY.r * 1.2) return { ok: false, text: 'That’s inside the clouds. We’d burn up.' }; const moon = !q && MOONS.find((m) => away(m.p, u) < m.r + 1.5); if (moon) { const d = unit(sub([u[0], u[1] + .01, u[2]], moon.p)); p = this.flat(add(moon.p, d, moon.r + 1.5)); }
    const foe = this.things.find((f) => f.foe && ((this.best.get(f.id)?.step || 0) >= 3 || this.best.get(f.id)?.mark) /* somebody told him who waits there */ && away(this.best.get(f.id).p || f.p, p) < HEX.fight * 1.5), stay = foe && !sure ? Math.max(KEEP, reach(foe, this.me, 3) * 1.15) : 0; if (stay > near) { if (away(this.me.p, foe.p) < stay * 1.05) return { ok: false, ask: true, text: know(foe, this.me, { rocks: this.rocks }) >= 3 ? 'That Congress ship’s right there, and it’s looking at us. Say it again and I’ll take us in.' : `Any closer and ${this.best.get(foe.id).step >= 4 ? foe.name : 'that Congress ship'} knows what we are. Say it again and I’ll take us in.` }; near = stay; text = 'I’ll stop where they can’t make us out. From there it’s your call.'; }
    if (!this.me.drive) this.dark(false); const from = this.me.p, D = away(from, p); if (D - near < .5) return { ok: false, text: 'You’re there.' }; const W = this.arc(from, p, q?.id); W.end = Math.max(0, W.len - near); W.goal = q ? { id: q.id } : { p: [...p] }; W.sure = sure; this.way = W; return { ok: true, text };
  }
  // the points of a way in km: far ways go round the body, near ones are one soft curve from the present course
  arc(from, to, but) {
    const L = away(from, to), P = []; if (L > FAR) { const W = way(this.wide(from), this.round(this.me.dir), this.wide(to), MOONS, 160), n = W.p.length - 1, U = L / 1000; /* one wide bow: a little out from the body and over the plane */ W.p.forEach((p, i) => { const s = Math.sin(Math.PI * i / n) ** 2, r = Math.hypot(p[0], p[2]) || 1, out = Math.min(26, U * .09) * s; P.push(this.flat([p[0] * (1 + out / r), p[1] + Math.min(5, U * .02) * s, p[2] * (1 + out / r)])); }); }
    else { const slow = Math.min(1, this.me.v / 1.5), a = add(unit(sub(to, from)).map((x) => x * (1 - slow) * L), this.me.dir, slow * Math.min(L * 1.6, 900 + L)), b = sub(to, from).map((x) => x * .9); for (let i = 0; i <= 160; i++) { const f = i / 160, g = f * f, h = g * f; P.push([0, 1, 2].map((j) => (2 * h - 3 * g + 1) * from[j] + (h - 2 * g + f) * a[j] + (3 * g - 2 * h) * to[j] + (h - g) * b[j])); } }
    P[0] = [...from]; P[P.length - 1] = [...to];
    // round a ship that the player does not want to meet, when it is not the goal
    for (const f of this.things) { const o = f.foe && f.id !== but && this.best.get(f.id); if (!o || o.step < 3 || !o.p || away(o.p, to) < KEEP || away(o.p, from) < KEEP) continue; let m = 0, d = 1e12; P.forEach((p, i) => { const x = away(p, o.p); if (x < d) { d = x; m = i; } }); if (d >= KEEP) continue; const c = unit(sub(P[Math.min(m + 1, P.length - 1)], P[Math.max(0, m - 1)])), s = sub(P[m], o.p), side = unit([-c[2], 0, c[0]]), k = dot(s, side) < 0 ? -1 : 1, n = Math.max(6, KEEP * 2.2 / (L / P.length)); P.forEach((p, i) => { const g = Math.exp(-(((i - m) / n) ** 2)) * Math.min(1, i / 8) * Math.min(1, (P.length - 1 - i) / 8), q = add(p, side, k * (KEEP * 1.25 - d) * g); p[0] = q[0]; p[2] = q[2]; }); }
    const sum = [0]; for (let i = 1; i < P.length; i++) sum.push(sum[i - 1] + away(P[i], P[i - 1])); return { P, sum, len: sum.at(-1), s: 0, k: 0 };
  }
  spot(W, s) { const S = W.sum; let k = W.k; while (k < S.length - 2 && S[k + 1] < s) k++; while (k > 0 && S[k] > s) k--; W.k = k; const f = Math.max(0, Math.min(1, (s - S[k]) / (S[k + 1] - S[k] || 1))); return { p: add(W.P[k], sub(W.P[k + 1], W.P[k]), f), d: unit(sub(W.P[k + 1], W.P[k])) }; }
  // near a goal that nobody has seen yet the pilot feels his way
  creeps() { const W = this.way, o = W?.goal.id && this.best.get(W.goal.id); return !!o && o.step < 3 && this.get(W.goal.id)?.kind !== 'place' && W.end - W.s < CREEP.km; }
  // how far the nearest thing is that the player knows, in units of the map: what the time of map-flight.js goes by. The small rocks do not count, and what he has not found does not either
  nearest(p = this.me.p) { const u = this.wide(p), W = this.way; let d = (len(u) - BODY.r) * 2 /* the giant is large: it needs less time */; for (const m of MOONS) d = Math.min(d, away(u, m.p) - m.r); d = Math.min(d, away(u, AT.relay)); if (W) d = Math.min(d, away(p, this.spot({ ...W }, W.end).p) / 1000 * (W.goal.id ? 1 : 3) + (W.goal.id ? 0 : 1)); /* an empty place needs no slow look */ for (const q of this.things) { const o = this.best.get(q.id); if (q.r || !o || o.step < 2 && !o.mark) continue; d = Math.min(d, away(p, o.now >= 2 ? q.p : o.p || q.p) / 1000); } return Math.max(0, d); }
  // the engines for dt minutes: they push with 1 g, never above the cruise, and brake in time. Without the drive the ship goes on as it goes
  move(dt) {
    const me = this.me, W = this.way; let left = dt * 60; if (!me.drive) { me.p = add(me.p, me.dir, me.v * left); return this.clear(); } if (!W) { const v = Math.max(0, me.v - HEX.push * left); me.p = add(me.p, me.dir, (me.v + v) / 2 * left); me.v = v; return this.clear(); }
    const top = this.creeps() ? CREEP.v : HEX.cruise; while (left > 1e-9) { const h = Math.min(5, left), stop = Math.sqrt(2 * HEX.push * Math.max(0, W.end - W.s)), v = Math.max(0, Math.min(stop, me.v > top ? Math.max(top, me.v - HEX.push * h) : Math.min(me.v + HEX.push * h, top))); W.s = Math.min(W.end, W.s + Math.max((me.v + v) / 2, .002) * h); me.v = v; left -= h; if (W.end - W.s < .05) { W.s = W.end; me.v = 0; break; } }
    const q = this.spot(W, W.s); me.p = q.p; me.dir = unit(add(me.dir.map((x) => x * .25), q.d, .75)); this.clear(); if (W.s >= W.end) { this.came = W.goal; this.way = null; }
  }
  // never inside a rock and never inside the body
  clear() { const me = this.me; for (const q of this.rocks) if (away(me.p, q.p) < q.r + 2) me.p = add(q.p, unit(add(sub(me.p, q.p), [0, .01, 0])), q.r + 2); const u = this.wide(me.p), R = len(u), low = BODY.r * 1.06; for (const m of MOONS) { const d = away(u, m.p); if (d < m.r + .4) me.p = this.flat(add(m.p, unit(sub(u, m.p)), m.r + .4)); } if (R < low) { me.p = this.flat(u.map((x) => x * low / R)); if (!me.drive && !this.sunk) { this.sunk = true; this.dark(false); this.say('We’re skimming the clouds! Drive’s back on.', true); } } }
  // time that goes by for another reason (a call, a sample, the crew on the wreck) moves the ship too, when it flies
  pass(min, move) { let was = 0; return super.pass(min, (m) => { this.move(m - was); was = m; move?.(m); }); }
  meet(...a) { super.meet(...a); if (this.over) this.rest(); }
  rest() { this.way = null; this.me.v = 0; }
  // a liner or a tug that is out of sight is gone: nobody knows where it is some minutes later
  lost() { for (const q of this.places) { const o = q.course && this.best.get(q.id); if (!o || o.now) continue; if (this.way?.goal.id === q.id) { this.stop(); this.say('We lost them. They’ve moved on.'); } if (this.t - o.t > 20) { this.best.delete(q.id); this.faces?.delete(q.id); } } }
  tick() {
    if (this.over) return null; this.came = null; const f = this.pass(1).at(-1); this.lost(); const here = this.places.find((q) => !q.told && away(this.me.p, q.p) < NEAR); if (here) { here.told = true; const t = KIND[here.what].here; this.best.set(here.id, { ...this.best.get(here.id), step: 4, now: 4, t: this.t, p: [...here.p], way: [0, 0, 1] }); this.say(t[Math.floor(here.pick * 97) % t.length], false, this.way?.goal.id === here.id || this.came?.id === here.id ? 2 : 1); }
    if (this.way?.goal.id) { const o = this.best.get(this.way.goal.id), q = this.get(this.way.goal.id); if (!q) this.way = null; else if (q.course && away(this.me.p, q.p) < NEAR) { this.came = { id: q.id }; this.way = null; this.me.p = add(q.p, unit(sub(this.me.p, q.p)), KIND[q.what].stop); this.me.v = 0; /* it comes alongside */ } else if (o?.now >= 2 && away(q.p, this.way.P.at(-1)) > 60 + away(this.me.p, q.p) * .02) { const s = this.way.sure; this.go({ id: q.id }, s); } }
    if (!this.near && len(this.me.p) < FAR) { this.near = true; if (this.loud > this.t) this.say('This is the place. We’ve been lighting everything up, so anybody who’s around knows we’re coming.'); else if (!this.known()) this.say('This is the place, and nobody’s noticed us so far.'); }
    const last = this.log.at(-1)?.t ?? 0; if (this.way && !this.near && this.t - last > 140 && this.hush[0] < THINGS.quiet.here.length) this.say(THINGS.quiet.here[(this.o.seed + this.hush[0]++) % THINGS.quiet.here.length], false, 1);
    return { t: this.t, p: [...this.me.p], dir: [...this.me.dir], v: this.me.v, news: f?.news || [], here: here?.id || null, came: this.came };
  }
  // where a ship points: the own ship and one under way along the course, one that comes at the player, one that waits at what it watches. A wreck, a rock and a station have no such side
  aim(q) { if (q.course) return unit(q.course); if (q.kind !== 'ship' || q.hulk) return null; return unit(sub(q.mind === 'comes' ? this.me.p : this.get('wreck').p, q.p)); }
  // what the player knows of it, as sure as the sensors are: the direction, and how many radians it may be off to each side. An old look gets wider with the minutes until nothing is left of it
  note(...a) { const n = super.note(...a); this.faces ??= new Map(); for (const q of this.things) { const now = this.best.get(q.id)?.now || 0, d = now >= 2 && this.aim(q); if (!d) continue; const sure = SURE[Math.min(5, now)], x = ((Math.sin(q.id.charCodeAt(0) * 12.9 + q.id.length * 78.2 + (this.o?.seed ?? 7) * 3.7) * 43758.5) % 1) * sure * .7, c = Math.cos(x), s = Math.sin(x); this.faces.set(q.id, { dir: [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c], sure, t: this.t }); } return n; }
  facing(id) { const f = this.faces?.get(id), sure = f ? f.sure + (this.t - f.t) * .02 : 9, q = this.get(id); return !f || sure > 1.5 || !q || !this.aim(q) ? null : { dir: f.dir, sure }; }
  // which side of it the player looks at: 'front', 'side' or 'back', and null when that is not clear yet
  side(id) { const f = this.facing(id), p = this.best.get(id)?.p; if (!f || !p) return null; const a = Math.acos(clamp(dot(f.dir, unit(sub(this.me.p, this.best.get(id).now >= 2 ? this.get(id).p : p))), -1, 1)); return a + f.sure < 1.05 ? 'front' : a - f.sure > 2.09 ? 'back' : a - f.sure > .7 && a + f.sure < 2.45 ? 'side' : null; }
  stop() { const W = this.way; if (W) { W.end = Math.min(W.end, W.s + this.me.v ** 2 / 2 / HEX.push + .05); W.goal = { p: this.spot(W, W.end).p }; W.k = 0; } }
  dark(on) { if (on) this.way = null; return super.dark(on); }
  // a scan covers a round field, and a chart of it is worth money once
  scan() { this.scans++; if (this.fields.length < FIELDS && !this.fields.some((p) => away(p, this.me.p) < FIELD)) this.fields.push([...this.me.p]); const n = super.scan(), l = this.log.at(-1); if (!this.over && l) l.text = n.length ? 'That lit up everything around us. Any ship out there knows where we are now.' : 'Nothing new, and now any ship out there knows where we are.'; return n; }
  // hours to the goal
  left() { const W = this.way; if (!W) return 0; const d = W.end - W.s, o = W.goal.id && this.best.get(W.goal.id), slow = o && o.step < 3 && this.get(W.goal.id)?.kind !== 'place' ? Math.min(d, CREEP.km) : 0; return (d - slow) / HEX.cruise / 60 + slow / CREEP.v / 60 + this.me.v / HEX.push / 120; }
  // the page asks for "go" as any other act: then the ship gets a way and no frames
  act(id, what) { const q0 = this.get(id), d0 = q0?.kind === 'place' && what !== 'go' && KIND[q0.what].do.find((x) => x.id === what); if (d0) { const c = this.choices(id).find((x) => x.id === what); return !c || c.why ? { ok: false, text: c?.why || 'You can’t do that.' } : this.stop_(q0, d0); } if (what !== 'go') { if (['hide', 'accept', 'trap', 'board'].includes(what)) this.rest(); return super.act(id, what); } const a = this.go({ id }, this.asked === id); this.asked = a.ask ? id : null; if (a.text) this.say(a.text); return a; }

  save() { const { stops, t, me, things, best, log, over, loud, tally, drawn, fields, scans, way: W, places, hush, near, faces } = this; return { stops, faces: [...(faces || [])], v: 2, hush, near, o: this.o, t, me, things: things.map((q) => ({ ...q })), best: [...best], log: log.slice(-40), over, loud: loud === Infinity ? 'ever' : loud, tally, drawn, fields, scans, goal: W ? { ...W.goal, sure: W.sure } : null, told: places.filter((q) => q.told).map((q) => q.id) }; }
  static load(d) {
    if (d?.v !== 2 && !(d?.v === 1 && d.near)) return null; d = JSON.parse(JSON.stringify(d)); const v = new Voyage(d.o); if (d.v === 1) { /* from the smaller map, but at the wreck already: only the places are new */ const old = new Set(d.things.filter((q) => q.kind === 'place').map((q) => q.id)); d.things = [...d.things.filter((q) => !old.has(q.id)), ...v.places]; d.best = [...d.best.filter(([id]) => !old.has(id)), ...v.best]; d.faces = []; d.stops = v.stops; if (d.goal && !d.goal.id || old.has(d.goal?.id)) d.goal = null; } while (v.drawn < d.drawn) v.r(); Object.assign(v, { t: d.t, me: d.me, things: d.things, best: new Map(d.best), log: d.log, over: d.over, loud: d.loud === 'ever' ? Infinity : d.loud, tally: d.tally, fields: d.fields, scans: d.scans, stops: d.stops, hush: d.hush, near: d.near, faces: new Map(d.faces || []) });
    v.rocks = v.things.filter((q) => q.kind === 'rock'); v.places = v.things.filter((q) => q.kind === 'place'); if (d.goal && v.me.drive) v.go(d.goal.id ? { id: d.goal.id } : d.goal, d.goal.sure); return v;
  }
}
