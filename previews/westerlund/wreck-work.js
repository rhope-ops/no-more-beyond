// Work on a wreck, hour by hour: the crew is split between four jobs, what comes out leaves the wreck, and somebody can come. Pure: no drawing. The ledger of the wreck: salvage.js (each kg is in one place, total(w) never changes). Plan: docs/tasks/westerlund-union.md, section 5
//   const s = new Site(wreckOf(side, …), { crew: [{ id, name, kind }], room, seed, guests })
//   s.put(id, job)            job: search | salvage | strip | tow | null (stays on the ship). s.left(job) -> hours until it is done with these people
//   s.hour() -> events        one hour of work. It stops at once when somebody shows on the sensors
//   s.call() -> { min }       all come back. s.back(min) lets minutes pass: who is on board. s.outside() -> who is still out, and for how long
//   s.leave()                 go without those who are outside: { left, hidden }. Baseline people remember it, machines wait in the wreck, cyborgs live 6 hours outside
// crew kind: person | cyborg | machine. guests: [{ id, name, hour, warn, what }]: who heard the call or saw the heat. warn: minutes from the first sign until it is here
import { BACK, scrap, rnd } from './rescue-data.js'; import { value, whole } from './salvage.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), add = (o, g, kg) => { if (kg > 0) o[g] = (o[g] || 0) + kg; }, sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
export const JOBS = { search: 'Search', salvage: 'Take out modules', strip: 'Cut up the hull', tow: 'Prepare a tow' };
export const WORK = { search: 12, tow: 24, strip: 200, small: 4000, module: [10, 40, 2e5], rare: .1, team: 4, way: [3, 20], cyborg: 360 }; // sample (the plan): person-hours of each job for a wreck of so many tonnes; a module: least, most, and the kg at which it is the most; chance of a rare find for each hour of a team of four; minutes of the way back; minutes that a cyborg lives outside
const PAPER = ['the log of the bridge', 'letters that nobody sent', 'a chart with one place marked', 'the list of the crew', 'the last orders'], RARE = { exu: ['a sealed Navy cipher', 'the medal of Line Nine'], spc: ['a chart of a quiet road', 'a safe with three names on it'], any: ['a module of a maker that you do not know', 'a core with a voice in it'] };
export class Site {
  constructor(w, { crew = [], room = 4e5, seed = 1, guests = [], names = [] } = {}) {
    const k = Math.max(.25, (w.tonnes / WORK.small) ** (2 / 3)); Object.assign(this, { w, room, seed, guests: guests.map((g) => ({ ...g })), t: 0, me: { goods: {}, items: [] }, k, log: [], done: { search: 0, tow: 0, strip: 0 }, lift: 0, pick: null, got: [], rare: 0, calls: false, live: [...names], safe: 0 }); // names: people who still live on it
    this.hull0 = w.hull; this.crew = crew.map((m) => ({ kind: 'person', ...m, job: null, home: 0, out: false, left: false })); this.r = rnd(seed, w.id, 'site');
  }
  need(job) { return job === 'search' ? WORK.search * this.k : job === 'tow' ? WORK.tow * this.k : job === 'strip' ? WORK.strip * this.k : this.hours(this.next()); }
  // the module that comes next: the one that the player picked, else the one that sells best for each hour
  mods() { return this.w.mods.filter((m) => m.at === 'main' && m.kind !== 'cargo' && m.hurt < 1 && whole(this.w, m)); }
  hours(m) { return m ? WORK.module[0] + (WORK.module[1] - WORK.module[0]) * clamp(m.kg / WORK.module[2], 0, 1) : 0; }
  next() { const l = this.mods().filter((m) => m.kg <= this.free()); return l.find((m) => m.i === this.pick) || l.sort((a, b) => value(b) / this.hours(b) - value(a) / this.hours(a))[0] || null; }
  held() { return sum(Object.values(this.me.goods), (x) => x) + sum(this.me.items, (m) => m.kg); } free() { return Math.max(0, this.room - this.held()); }
  team(job) { return this.crew.filter((m) => m.job === job && !m.left); }
  over(job) { return job === 'salvage' ? !this.next() : job === 'strip' ? this.w.hull < 1 || this.free() < 1 : this.done[job] >= this.need(job) - 1e-6; }
  left(job) { const n = this.team(job).length; if (this.over(job)) return 0; return n ? (this.need(job) - (job === 'salvage' ? this.lift : this.done[job])) / n : Infinity; }
  put(id, job) { const m = this.crew.find((q) => q.id === id); if (!m || m.left || this.calls || job != null && !JOBS[job]) return false; m.job = job; m.out = job != null || m.out; if (job == null) m.out = false; else m.home = this.way(m); return true; }
  // the way back: short at first, and longer the deeper the work goes
  way(m) { const deep = m.job === 'search' ? this.done.search / this.need('search') : m.job === 'salvage' ? .6 : m.job === 'tow' ? .15 : .3; return Math.round(WORK.way[0] + (WORK.way[1] - WORK.way[0]) * clamp(deep, 0, 1)); }
  say(kind, text, o = {}) { const e = { t: this.t, kind, text, ...o }; this.log.push(e); return e; }
  // somebody who comes: the first sign, warn minutes before it is here
  sign() { return this.guests.find((g) => !g.gone && !g.seen && g.hour * 60 - g.warn < this.t + 60) || null; }
  coming() { return this.guests.filter((g) => g.seen && !g.gone).map((g) => ({ ...g, min: Math.max(0, g.hour * 60 - this.t) })).sort((a, b) => a.min - b.min)[0] || null; }
  hour() {
    if (this.calls) return []; const from = this.log.length, g = this.sign(), dt = g ? clamp((g.hour * 60 - g.warn - this.t) / 60, 0, 1) : 1; this.t += dt * 60; const { w, me } = this;
    for (const job of Object.keys(JOBS)) { const l = this.team(job), h = l.length * dt; if (!h || this.over(job)) continue;
      if (job === 'search') { this.done.search += h; this.find(h, dt); if (this.over(job)) this.say('done', 'The wreck is searched to its last room.'); }
      if (job === 'tow') { this.done.tow += h; if (this.over(job)) { this.tow = true; this.say('done', 'The cables hold. You can tow the wreck.'); } }
      if (job === 'salvage') { this.lift += h; for (let m = this.next(); m && this.lift >= this.hours(m); m = this.next()) { this.lift -= this.hours(m); w.mods.splice(w.mods.indexOf(m), 1); w.out += m.kg; me.items.push({ ...m, from: w.id, fleet: w.fleet }); if (this.pick === m.i) this.pick = null; this.say('module', `${m.name} is out${m.hurt > .15 ? ', damaged' : ', whole'}.`, { i: m.i }); } if (!this.next()) this.lift = 0; }
      if (job === 'strip') { const kg = Math.min(w.hull, this.hull0 / this.need('strip') * h, this.free() / BACK.plate), out = { plate: kg * BACK.plate }; w.hull -= kg; let got = 0; for (const q in out) { add(me.goods, q, out[q]); got += out[q]; } w.out += got; w.slag += kg - got; this.done.strip += h; if (kg > 0) this.say('goods', `${Math.round(got / 1000)} t of plate.`); if (w.hull < 1) this.say('done', 'Nothing is left of the hull.'); else if (this.free() < 1) this.say('full', 'The hold is full.'); } }
    for (const m of this.crew) if (m.job && !m.left) { if (this.over(m.job)) { m.job = null; m.out = false; m.home = 0; } /* the work is done: they come home by themselves */ else m.home = this.way(m); } if (g) { g.seen = true; this.say('sign', g.sign || 'A point shows on the sensors. It comes here.', { guest: g.id }); } return this.log.slice(from);
  }
  // each hour of searching brings something small. When a rare thing comes is chance, and what it is depends on whose ship it was
  find(h, dt) {
    const { w, me, r } = this, n = this.done.search / this.need('search'), kg = Math.min(this.free(), h * (15 + r() * 30)), what = ['supplies', 'food', 'electronics'][Math.floor(r() * 3)], own = Math.min(kg, w.goods[what] || 0); if (own > 0) { w.goods[what] -= own; if (w.goods[what] < 1e-6) delete w.goods[what]; w.out += own; add(me.goods, what, own); }
    if (this.live.length && n > .5) { const l = this.live; this.live = []; this.got.push(...l); this.say('people', `${l.length} people live behind the last door. They come with you.`, { who: l }); } else if (r() < .5 * dt) { const l = PAPER.filter((p) => !this.papers?.includes(p)); if (l.length) { const p = l[Math.floor(r() * l.length)]; (this.papers ??= []).push(p); this.say('paper', `They found ${p}.`); } else this.say('small', `${Math.round(own)} kg of ${what}.`); } else this.say('small', own > 0 ? `${Math.round(own)} kg of ${what}.` : 'Empty rooms.');
    if (r() < 1 - (1 - WORK.rare) ** (h / WORK.team)) { const l = [...(RARE[w.fleet] || []), ...RARE.any].filter((x) => !this.rares?.includes(x)); if (l.length) { const x = l[Math.floor(r() * l.length)]; (this.rares ??= []).push(x); this.rare++; this.say('rare', `A rare find: ${x}.`); } }
  }
  // what is worth nothing as a module goes to scrap by weight
  scrap(i) { const { w, me } = this, m = w.mods.find((q) => q.i === i); if (!m || m.kg > this.free() * 2) return false; const g = scrap(m.part, m.kg); let got = 0; for (const q in g) { add(me.goods, q, g[q]); got += g[q]; } w.mods.splice(w.mods.indexOf(m), 1); w.out += got; w.slag += m.kg - got; return true; }

  // ---- the way back
  call() { this.calls = true; const l = this.crew.filter((m) => m.job && !m.left); this.say('call', l.length ? `All come back. The last one needs ${Math.max(...l.map((m) => m.home))} minutes.` : 'All are on board.'); return { min: Math.max(0, ...l.map((m) => m.home)) }; }
  back(min) { this.t += min; for (const m of this.crew) if (this.calls && m.job && !m.left) { m.home = Math.max(0, m.home - min); if (!m.home) { m.job = null; m.out = false; this.say('home', `${m.name} is on board.`); } } if (this.calls && !this.outside().length) this.calls = false; return this.outside(); }
  outside() { return this.crew.filter((m) => m.job && !m.left).map((m) => ({ id: m.id, name: m.name, kind: m.kind, min: m.home })); }
  leave() { const l = this.outside(), out = { left: [], hidden: [], waits: [] }; for (const q of l) { const m = this.crew.find((x) => x.id === q.id); m.left = true; out[q.kind === 'machine' ? 'hidden' : q.kind === 'cyborg' ? 'waits' : 'left'].push(q.name); } this.calls = false; if (out.left.length) this.say('left', `You leave ${out.left.join(', ')} behind. Everybody on board will remember it.`); if (out.hidden.length) this.say('left', `${out.hidden.join(', ')} hides in the wreck and waits for you.`); if (out.waits.length) { this.until = this.t + WORK.cyborg; this.say('left', `${out.waits.join(', ')} can live outside for 6 hours.`); } return out; }
  // back at the wreck later: who is still there
  fetch() { const l = []; for (const m of this.crew) if (m.left) { const ok = m.kind === 'machine' || m.kind === 'cyborg' && this.t <= this.until; if (ok) { m.left = false; m.job = null; m.out = false; l.push(m.name); } } return l; }
}
