// The living port: the rules. Ships come, dock, trade and go; workers move the cargo. No drawing and no page code here.
// Everything that moves is counted in one book: see books(). Units: metres, seconds. +x is the direction in which every berth points.
import { GOODS, SIZES, WORKERS, CLASSES, WORK, HABIT, NAMES } from './port-data.js';

export const TICK = 1 / 20;
const TUBE = 8;                                                    // docking tube between the ring and the nose
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const mix = (a, b, t) => add(a, sub(b, a), t);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const near = (x, to, step) => (x < to ? Math.min(to, x + step) : Math.max(to, x - step));
const zero = () => Object.fromEntries(Object.keys(GOODS).map((g) => [g, 0]));
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- movement along a line of points, with a soft start and stop. One mover serves ships and workers
export class Mover {
  constructor(p) { this.p = [...p]; this.way = []; this.v = 0; }
  go(...points) { this.way = points.map((q) => [...q]); this.v = 0; return this; }
  get still() { return !this.way.length; }
  step(dt, top, push) {
    if (this.still) return;
    let left = len(sub(this.way[0], this.p)); for (let i = 1; i < this.way.length; i++) left += len(sub(this.way[i], this.way[i - 1]));
    this.v = Math.min(top, this.v + push * dt, Math.sqrt(2 * push * left) + .15);
    for (let d = this.v * dt; d > 0 && this.way.length;) { const gap = len(sub(this.way[0], this.p)); if (gap <= d) { this.p = this.way.shift(); d -= gap; } else { this.p = mix(this.p, this.way[0], d / gap); d = 0; } }
    if (this.still) this.v = 0;
  }
}

// ---------- a berth: dock ring, cargo deck on a mast, workers and lines. Its own frame: a = out from the station, u = up, s = to the side
class Berth {
  constructor(port, spec, id) {
    const S = port.size, { l, s } = S.box; Object.assign(this, spec, { port, id, ship: null, line: 0, jobs: [] });
    this.side = [0, -spec.up[2], spec.up[1]];                       // side = x axis cross up
    this.slots = []; for (let r = 0; r < S.deck.rows; r++) for (let c = 0; c < S.deck.cols; c++) this.slots.push({ at: [l * .9 + c * l * 1.2, 0, l * .8 + r * s * 1.7], load: null, kept: false });
    this.long = l * (S.deck.cols * 1.2 + .6); this.wide = [l * .55, l * .8 + (S.deck.rows - .4) * s * 1.7]; this.top = spec.clear + s * 4; this.deck = this.top; this.lift = 0;
    this.workers = S.workers.flatMap(([kind, n]) => Array.from({ length: n }, (_, i) => ({ kind, ...WORKERS[kind], home: [l * (.5 + i * 1.5), s * (kind === 'crane' ? 3 : 2), this.wide[1] + s * (kind === 'crane' ? -2 : 1 + i)], load: null, job: null, wait: 0 })));
    for (const w of this.workers) w.move = new Mover(w.home);        // worker positions are relative to the deck height
  }
  world([a, u, s]) { return [this.p[0] + a, this.p[1] + this.up[1] * u + this.side[1] * s, this.p[2] + this.up[2] * u + this.side[2] * s]; }
  hatch() { const h = this.ship.model.hatch; return [TUBE + h.a, h.u - this.deck, 0]; }        // relative to the deck
  free(test) { return this.slots.find((q) => !q.kept && test(q)); }
  get idle() { return this.workers.every((w) => !w.job); }
}

// ---------- the port
export class Port {
  constructor(spec, seed = 1) {
    this.r = dice(seed); this.spec = spec; this.size = SIZES[spec.size]; this.t = 0; this.log = []; this.fx = []; this.cash = 5000 * spec.size ** 2;
    this.berths = spec.berths.map((b, i) => new Berth(this, b, i));
    const cap = this.size.cap; this.cap = cap; this.stock = zero(); for (const g in GOODS) this.stock[g] = Math.round(cap * this.rand(.25, .75));
    this.open = { ...this.stock }; this.book = { arrived: zero(), left: zero(), made: zero(), used: zero() };
    this.roster = this.crews();
    this.reach = Math.max(100, ...this.roster.map((q) => q.model.len)); this.here = []; this.next = 2;
  }
  rand(a = 0, b = 1) { return a + (b - a) * this.r(); }
  pick(l) { return l[Math.floor(this.r() * l.length)]; }
  say(kind, text) { this.log.push({ t: this.t, kind, text }); if (this.log.length > 60) this.log.shift(); }

  // named ships that come back again and again
  crews() {
    const names = Object.fromEntries(Object.entries(NAMES).map(([f, l]) => [f, [...l]])), out = [];
    const chances = this.size.classes.flatMap((n, c) => Array(n).fill(c));
    for (let i = 0; i < this.size.ships; i++) {
      const c = this.pick(chances), fits = this.spec.models.filter((m) => m.cls === c && this.berths.some((b) => m.wide <= b.clear)); if (!fits.length) continue;
      const own = fits.filter((m) => m.fleet === this.spec.fleet), model = this.r() < .5 && own.length ? this.pick(own) : this.pick(fits), l = names[model.fleet]; if (!l.length) continue;
      out.push({ name: l.splice(Math.floor(this.r() * l.length), 1)[0], model, cls: c, ...CLASSES[c], room: CLASSES[c].tank, trips: 0, cash: 900 * (c + 1) ** 2, state: 'away', back: this.rand(0, 240) });
    }
    return out;
  }

  // ---- prices: a full store pays little, an empty one pays much
  price(g) { return GOODS[g].base * (1.9 - 1.5 * clamp(this.stock[g] / this.cap, 0, 1)); }
  deal(ship, g, way) { // way 'in': the ship sells one load; 'out': it buys one. true when both sides agree
    const p = this.price(g), base = GOODS[g].base;
    if (way === 'in') { if (ship.hold[g] < 1 || p < base * ship.least || this.cash < p || this.stock[g] + this.coming(g) >= this.cap) return false; ship.cash += p; this.cash -= p; }
    else { if (this.stock[g] < 1 || p > base * ship.most || ship.cash < p || this.room(ship) < 1) return false; ship.cash -= p; this.cash += p; }
    return true;
  }
  coming(g) { let n = 0; for (const b of this.berths) { for (const q of b.slots) if (q.load?.good === g) n++; for (const w of b.workers) if (w.job?.good === g && w.job.way === 'in') n++; } return n; }
  room(ship) { let n = ship.hold0; for (const g in GOODS) if (GOODS[g].way !== 'line') n -= ship.hold[g]; return n - ship.due; }

  // ---- traffic
  arrive() {
    const ship = this.roster.find((s) => s.state === 'away' && s.back <= this.t); if (!ship) return; const taken = new Set(this.here.map((s) => s.wait0)), slot = Array.from({ length: this.size.hold }, (_, i) => i).find((i) => !taken.has(i)); if (slot == null) return;
    ship.hold0 = CLASSES[ship.cls].hold; ship.hold = zero(); ship.due = 0; ship.tank = ship.room * this.rand(.2, .8); ship.least = this.rand(.55, 1); ship.most = this.rand(.95, 1.4); ship.trips++;
    const main = this.bring(ship), side = this.bring(ship), n = Math.ceil(ship.hold0 * this.rand(.4, .9));
    for (let i = 0; i < n; i++) { const g = this.r() < .7 ? main : side; ship.hold[g]++; this.book.arrived[g]++; }
    ship.buys = Object.keys(GOODS).filter((g) => GOODS[g].way !== 'line' && ship.hold[g] === 0); ship.wait0 = slot; ship.yaw = 0; ship.state = 'hold'; ship.berth = null; ship.since = this.t; ship.told = false;
    const c = this.holdAt(slot); ship.move = new Mover(add(c, [this.reach * .8, 0, 0])).go(c); this.here.push(ship); this.fx.push({ kind: 'fold', p: ship.move.p, r: ship.model.len, way: 'in' });
    this.say('traffic', `${ship.name} arrives with ${this.list(ship.hold)}`);
  }
  // a captain brings what is usual for the fleet, and what paid well here on the last visit
  bring(ship) { const l = Object.keys(GOODS).map((g) => [g, (HABIT[ship.model.fleet].includes(g) ? 2 : 1) * ((ship.saw?.[g] ?? this.price(g) / GOODS[g].base) ** 3)]); let x = this.r() * l.reduce((a, q) => a + q[1], 0); return (l.find((q) => (x -= q[1]) <= 0) || l[0])[0]; }
  list(h) { const l = Object.keys(GOODS).filter((g) => h[g] >= 1).map((g) => `${this.count(h[g], g)} ${GOODS[g].name.toLowerCase()}`); return l.length ? l.join(', ') : 'an empty hold'; }
  count(n, g) { const k = Math.round(n * (GOODS[g].way === 'box' ? this.size.box.cans : 1)); return GOODS[g].way === 'box' ? `${k} container${k === 1 ? '' : 's'} of` : GOODS[g].way === 'crate' ? `${k} crate${k === 1 ? '' : 's'} of` : `${k} tanks of`; }

  // Paths never cross: all lanes run along +x and then open out from the station axis by the same factor
  fan() { let gap = Infinity; for (const a of this.berths) for (const b of this.berths) if (a.id < b.id) gap = Math.min(gap, Math.hypot(a.p[1] - b.p[1], a.p[2] - b.p[2])); return gap < Infinity ? Math.max(1, this.reach * 1.35 / gap) : 1; }
  docked(b, s) { return add(b.p, [TUBE + s.model.len / 2, 0, 0]); }
  mouth(b, s) { return add(this.docked(b, s), [this.reach * .7 + 40, 0, 0]); }
  far(b) { this.f ??= this.fan(); return [this.edge(), b.p[1] * this.f, b.p[2] * this.f]; }
  edge() { return this.spec.front + this.reach * 2.6 + 120; }
  holdAt(i) { const n = this.size.hold, a = (i + .5) / n * Math.PI * 2, R = Math.max(this.reach * 1.5, ...this.berths.map((b) => Math.hypot(b.p[1], b.p[2]) * (this.f ??= this.fan()) + this.reach * 1.3)); return [this.edge() + this.reach * 1.6, Math.cos(a) * R * (n < 3 ? .8 : 1), Math.sin(a) * R]; }

  fly(ship, dt) {
    const m = ship.move, b = ship.berth; m.step(dt, ship.top, ship.push);
    switch (ship.state) {
      case 'hold': {
        if (!m.still) return; const free = this.berths.filter((q) => !q.ship && q.deck >= q.top - .01 && ship.model.wide <= q.clear).sort((x, y) => x.clear - y.clear)[0];
        if (free && !this.here.some((s) => ['cross', 'turn', 'burn'].includes(s.state))) { ship.berth = free; free.ship = ship; ship.state = 'cross'; const f = this.far(free); m.go([m.p[0], f[1], f[2]], f); this.say('traffic', `${ship.name} is cleared for berth ${free.id + 1}`); }
        else if (this.t - ship.since > 240) { this.say('traffic', `${ship.name} gives up waiting and leaves`); this.leave(ship); }
        else if (!ship.told) { ship.told = true; this.say('traffic', `${ship.name} waits for a berth`); } return; }
      case 'cross': if (m.still) { ship.state = 'approach'; ship.wait0 = -1; m.go(this.mouth(b, ship)); } return;
      case 'approach': if (m.still) { ship.state = 'dock'; m.go(this.docked(b, ship)); } return;
      case 'dock': if (m.still) { ship.state = 'connect'; this.fx.push({ kind: 'clamp', p: b.p, r: b.r }); this.say('dock', `${ship.name} docks at berth ${b.id + 1}`); } return;
      case 'connect': b.deck = near(b.deck, ship.model.wide + this.size.box.s * 3, dt * (2 + this.spec.size * 3)); b.line = near(b.line, 1, dt / 9); if (b.line === 1 && b.deck <= ship.model.wide + this.size.box.s * 3 + .01) { ship.state = 'work'; ship.until = this.t + this.rand(...ship.wait); ship.calm = 0; } return;
      case 'work': this.trade(ship, b, dt); return;
      case 'release': b.line = near(b.line, 0, dt / 7); b.deck = near(b.deck, b.top, dt * (2 + this.spec.size * 3)); if (b.line === 0 && b.deck === b.top) { ship.state = 'back'; m.go(this.mouth(b, ship), this.far(b)); this.say('dock', `${ship.name} casts off with ${this.list(ship.hold)}`); } return;
      case 'back': if (m.still && !this.here.some((s) => s.state === 'cross')) ship.state = 'turn'; return; // one ship at a time in the outer zone
      case 'turn': ship.yaw = near(ship.yaw, Math.PI, dt * Math.PI / ship.turn); if (ship.yaw === Math.PI) { ship.state = 'burn'; m.go(add(m.p, [this.reach * .5, 0, 0])); } return;
      case 'burn': if (m.still || len(sub(m.way[0], m.p)) < this.reach * .1) { b.ship = null; this.leave(ship); }
    }
  }
  leave(ship) { ship.saw = Object.fromEntries(Object.keys(GOODS).map((g) => [g, this.price(g) / GOODS[g].base])); for (const g in GOODS) this.book.left[g] += ship.hold[g]; this.fx.push({ kind: 'fold', p: [...ship.move.p], r: ship.model.len, way: 'out' }); ship.state = 'away'; ship.berth = null; ship.back = this.t + this.rand(60, 300); this.here = this.here.filter((s) => s !== ship); }

  // ---- work at a berth
  trade(ship, b, dt) {
    const over = this.t > ship.until, flow = this.size.flow * dt;            // lines: the ship takes fuel and sells water or fuel that it carries
    const fuel = Math.min(flow, ship.room - ship.tank, Math.max(0, this.stock.fuel - this.cap * .1), Math.max(0, ship.cash) / this.price('fuel')); let busy = false;
    if (!over && fuel > 1e-9) { const p = this.price('fuel') * fuel; ship.tank += fuel; ship.cash -= p; this.cash += p; this.stock.fuel -= fuel; this.book.used.fuel += fuel; busy = true; }
    for (const g in GOODS) if (GOODS[g].way === 'line' && ship.hold[g] > 0 && !over) { const n = Math.min(flow, ship.hold[g], this.cap - this.stock[g], this.cash / this.price(g)); if (n > 1e-9 && this.price(g) > GOODS[g].base * ship.least * .8) { const p = this.price(g) * n; ship.hold[g] -= n; if (ship.hold[g] < 1e-6) { this.stock[g] += ship.hold[g]; ship.hold[g] = 0; } this.stock[g] += n; ship.cash += p; this.cash -= p; busy = true; } }
    b.flow = busy;
    for (const w of b.workers) if (!w.job && !over && this.find(ship, b, w)) busy = true;
    busy ||= !b.idle; ship.calm = busy ? 0 : ship.calm + dt;
    if (b.idle && (over || ship.calm > 12)) { ship.state = 'release'; b.flow = false; if (over) this.say('trade', `${ship.name} has waited long enough`); }
  }
  // the next job for a worker: bring a sold load off the ship, or put a bought load on it
  find(ship, b, w) {
    for (const g of [...w.does.flatMap((k) => Object.keys(GOODS).filter((x) => GOODS[x].way === k))].sort((x, y) => (ship.hold[y] - ship.hold[x]) || 0)) {
      if (ship.hold[g] >= 1 && !ship.buys.includes(g)) { const q = b.free((x) => !x.load); if (q && this.deal(ship, g, 'in')) { ship.hold[g]--; q.kept = true; w.out = { good: g, way: 'in' }; return this.send(w, { way: 'in', good: g, slot: q, from: b.hatch(), to: q.at }, b); } }
      const q = b.free((x) => x.load?.good === g && x.load.way === 'out' && x.load.ship === ship); if (q) { q.kept = true; return this.send(w, { way: 'out', good: g, slot: q, from: q.at, to: b.hatch() }, b); }
    }
    return false;
  }
  send(w, job, b) { w.job = job; w.phase = 'fetch'; w.move.go(...this.route(w, w.move.p, job.from)); if (job.way === 'in') { job.load = w.out; w.out = null; } w.wait = 0; w.b = b; return true; }
  // cranes lift, cross and lower; others fly past the deck edge
  route(w, a, z) { const h = this.size.box.s * (w.kind === 'crane' ? 3 : w.kind === 'drone' ? 2.6 : 1.5); return [[a[0], Math.max(a[1], h), a[2]], [z[0], Math.max(z[1], h), z[2]], z]; }
  toil(b, w, dt) {
    const j = w.job; w.move.step(dt, w.speed, w.push); if (!w.move.still) return; if (w.wait > 0) { w.wait = Math.max(0, w.wait - dt); return; } if (!j) return;
    switch (w.phase) {
      case 'fetch': w.phase = 'grab'; w.wait = w.grab; if (this.r() < w.stuck) { w.wait += this.rand(6, 16); this.say('trouble', `Berth ${b.id + 1}: a clamp sticks`); } return;
      case 'grab': if (j.way === 'out') { j.load = j.slot.load; j.slot.load = null; j.slot.kept = false; } w.load = j.load; w.phase = 'carry'; w.move.go(...this.route(w, w.move.p, j.to)); return;
      case 'carry': w.phase = 'set'; w.wait = w.grab; return;
      case 'set': if (j.way === 'in') { j.slot.load = w.load; j.slot.kept = false; } else { b.ship.hold[j.good]++; b.ship.due--; } w.load = null; w.job = null; if (!b.ship || b.ship.state !== 'work' || this.t > b.ship.until) w.move.go(w.home); return;
    }
  }
  // the lift between the deck and the stores behind it
  store(b, dt) {
    if ((b.lift -= dt) > 0) return; b.lift = this.size.lift * this.rand(.8, 1.3); const s = b.ship;
    const q = b.free((x) => x.load && (x.load.way === 'in' || x.load.ship !== s || s.state !== 'work')); if (q) { this.stock[q.load.good]++; if (q.load.way === 'out') { q.load.ship.cash += q.load.paid; this.cash -= q.load.paid; q.load.ship.due--; } q.load = null; return; }
    if (s?.state !== 'work' || this.t > s.until - 25 || b.slots.filter((x) => x.load).length > b.slots.length * .6) return;
    const g = s.buys.filter((x) => this.stock[x] >= 1).sort((x, y) => this.price(x) / GOODS[x].base - this.price(y) / GOODS[y].base)[0], e = g && b.free((x) => !x.load), paid = g && this.price(g);
    if (e && this.deal(s, g, 'out')) { this.stock[g]--; s.due++; e.load = { good: g, way: 'out', ship: s, paid }; }
  }
  live(dt) { const w = WORK[this.spec.fleet], k = this.size.pace * dt / 60; for (const g in w.makes) { const n = Math.min(w.makes[g] * k, Math.max(0, this.cap - this.stock[g] - this.coming(g))); this.stock[g] += n; this.book.made[g] += n; } for (const g in w.uses) { const n = Math.min(w.uses[g] * k, this.stock[g]); this.stock[g] -= n; this.book.used[g] += n; this.cash += n * GOODS[g].base * 1.1; } }

  step(dt = TICK) {
    this.t += dt; this.live(dt); if ((this.next -= dt) <= 0) { this.next = this.rand(...this.size.next); this.arrive(); }
    for (const s of [...this.here]) this.fly(s, dt);
    for (const b of this.berths) { for (const w of b.workers) this.toil(b, w, dt); this.store(b, dt); }
  }

  // where every load of a good is now. opening + arrived + made = stored + deck + carried + aboard + left + used
  books() {
    const out = {}; for (const g in GOODS) { let deck = 0, carried = 0, aboard = 0; for (const b of this.berths) { for (const q of b.slots) if (q.load?.good === g) deck++; for (const w of b.workers) if (w.load?.good === g || (w.job?.good === g && w.job.way === 'in' && !w.load)) carried++; } for (const s of this.here) aboard += s.hold[g];
      out[g] = { in: this.open[g] + this.book.arrived[g] + this.book.made[g], out: this.stock[g] + deck + carried + aboard + this.book.left[g] + this.book.used[g], stored: this.stock[g], deck, carried, aboard }; }
    return out;
  }
}
