// The living port: the rules. Ships come, dock, trade and go; workers move the cargo. No drawing and no page code here.
// Everything that moves is counted in one book: see books(). Units: metres, seconds. +x is the direction in which every berth points.
import { GOODS, SIZES, WORKERS, CLASSES, WORK, HABIT, NAMES, SHUTTLE, MINES, MINER_NAMES } from './port-data.js';

export const TICK = 1 / 20;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const mix = (a, b, t) => add(a, sub(b, a), t);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const near = (x, to, step) => (x < to ? Math.min(to, x + step) : Math.max(to, x - step));
const split = (i, n, cols) => { const l = []; for (let c = 0; c < cols; c++) if (Math.min(n - 1, Math.floor(c * n / cols)) === i % n) l.push(c); return l.length ? l : [i % cols]; };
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
    const S = port.size, { l, s } = S.box; Object.assign(this, spec, { port, id, ship: null, line: 0, pads: 0, jobs: [] });
    this.side = [0, -spec.up[2], spec.up[1]];                       // side = x axis cross up
    this.slots = []; for (let r = 0; r < S.deck.rows; r++) for (let c = 0; c < S.deck.cols; c++) this.slots.push({ at: [l * .9 + c * l * 1.2, 0, l * .8 + r * s * 1.7], load: null, kept: false, col: c });
    this.long = l * (S.deck.cols * 1.2 + .6); this.wide = [l * .55, l * .8 + (S.deck.rows - .4) * s * 1.7]; this.top = spec.clear + s * 4; this.deck = this.top; this.lift = 0;
    this.workers = S.workers.flatMap(([kind, n]) => Array.from({ length: n }, (_, i) => ({ kind, ...WORKERS[kind], home: [l * (.5 + i * 1.5), s * (kind === 'crane' ? 3 : 2), this.wide[1] + s * (kind === 'crane' ? -2 : 1 + i)], load: null, job: null, wait: 0, cols: split(i, n, S.deck.cols) })));
    for (const w of this.workers) w.move = new Mover(w.home);        // worker positions are relative to the deck height
  }
  world([a, u, s]) { return [this.p[0] + a, this.p[1] + this.up[1] * u + this.side[1] * s, this.p[2] + this.up[2] * u + this.side[2] * s]; }
  // the hull under a worker, relative to the deck. Each worker has its own columns, so two cranes never pass each other
  hatch(w) { const h = this.ship.model.hatches[w.cols[0]]; return [this.port.size.tube + h.a, h.u - this.deck, 0]; }
  free(test, w) { return this.slots.find((q) => !q.kept && (!w || w.cols.includes(q.col)) && test(q)); }
  get idle() { return this.workers.every((w) => !w.job); }
}

const AT_BERTH = new Set(['dock', 'connect', 'work', 'release']);

// ---------- a crew shuttle: takes people between landing pads and the ships that wait outside
class Shuttle {
  constructor(port, id, pad) { Object.assign(this, { port, id, name: `Shuttle ${id + 1}`, pad, from: pad, state: 'rest', wait: port.rand(...SHUTTLE.rest), aboard: 0, to: null, move: new Mover(port.pad(pad)), face: [1, 0, 0], stuck: 0, held: 0, side: 1 }); pad.pads++; }
  get close() { return ['meet', 'board', 'part'].includes(this.state); }  // the ship keeps still until its shuttle is clear
  // out along the lane of the pad, past every docked ship, then across
  lane(p) { return [Math.max(p[0], this.port.gate()), p[1], p[2]]; }
  step(dt) {
    const { port, move } = this, z = port.spec.size - 1; if (this.state !== 'rest' && this.state !== 'board') { if (!move.still && this.blocked()) { move.v = 0; this.stuck += dt; if ((this.held += dt) > 4) this.aside(); return; } this.held = 0; const was = move.p; move.step(dt, ['meet', 'land', 'part'].includes(this.state) ? SHUTTLE.top[z] * .4 : SHUTTLE.top[z], SHUTTLE.push[z]); const d = sub(move.p, was), n = len(d); if (n > 1e-4) this.face = d.map((x) => x / n); }
    switch (this.state) {
      case 'rest': if ((this.wait -= dt) <= 0) this.choose(); return;
      case 'out': if (this.to?.ship && this.to.ship.state !== 'hold') { port.say('crew', `${this.name} turns back: ${this.to.ship.name} is moving`); return this.back(); } if (move.still) { if (this.to.ship) { this.state = 'meet'; move.go(port.hatchOf(this.to.ship)); } else { this.state = 'land'; move.go(port.pad(this.to.pad)); } } return;
      case 'meet': if (move.still) { this.state = 'board'; this.wait = port.rand(...SHUTTLE.board); } return;
      case 'board': if ((this.wait -= dt) > 0) return; { const s = this.to.ship, on = Math.min(this.aboard, s.crew0 - s.crew + this.relief), off = Math.min(this.relief, s.crew); s.crew += on - off; this.aboard += off - on; port.say('crew', `${this.name} brings ${on} crew to ${s.name} and takes ${off} off`); this.state = 'part'; move.go(port.above(s)); } return;
      case 'part': if (move.still) this.back(); return;
      case 'aside': if (move.still) { if (this.to.ship) { if (this.to.ship.state !== 'hold') return this.back(); move.go(this.lane(move.p), port.above(this.to.ship)); } else move.go(this.lane(move.p), this.lane(port.pad(this.to.pad))); this.state = 'out'; } return;
      case 'land': if (move.still) { const n = this.aboard; port.ashore += n; this.aboard = 0; this.state = 'rest'; this.wait = port.rand(...SHUTTLE.rest); if (n) port.say('crew', `${this.name} lands ${n} people at berth ${this.pad.id + 1}`); } return;
    }
  }
  choose() {
    const { port } = this, ships = port.here.filter((s) => s.state === 'hold' && s.move.still && !s.guest && port.t - s.since < 200), pads = port.berths.filter((b) => b !== this.pad && b.pads < 2 && b.ship?.state === 'work'); this.relief = 0;
    this.from = this.pad; if (ships.length && port.ashore > 0) { const ship = port.pick(ships); this.to = { ship }; ship.guest = this; this.relief = Math.min(Math.ceil(port.rand(.4, 1) * SHUTTLE.seats), port.ashore, ship.crew); this.load(this.relief); this.move.go(this.lane(this.move.p), port.above(ship)); }
    else if (pads.length && port.ashore > 0) { const pad = port.pick(pads); this.take(pad); this.load(Math.ceil(port.rand(.3, 1) * SHUTTLE.seats)); this.to = { pad }; this.move.go(this.lane(this.move.p), this.lane(port.pad(pad))); }
    else { this.wait = port.rand(...SHUTTLE.rest); return; } this.held = 0; this.state = 'out';
  }
  load(n) { n = Math.min(n, this.port.ashore); this.port.ashore -= n; this.aboard += n; }
  take(pad) { this.pad.pads--; this.pad = pad; pad.pads++; }
  back() { const s = this.to?.ship; if (s) s.guest = null; this.to = { pad: this.pad }; this.state = 'out'; this.move.go(this.lane(this.port.pad(this.pad))); }
  // it stands in the way of a ship that waits: back to the pad from its own lane, else sideways out of the path, the other way when this way is closed
  aside() {
    const { port, move } = this, p = move.p, s = port.here.find((q) => q !== this.to?.ship && (q.want || !AT_BERTH.has(q.state)) && port.gap(q, q.want || q.move.way, p) < 1.02); this.held = 0; if (!s || this.close) return;
    const home = port.pad(this.from); if (p[0] < port.gate() - 1 && Math.hypot(p[1] - home[1], p[2] - home[2]) < 1) { if (this.to.ship) this.to.ship.guest = null; if (this.pad !== this.from) this.take(this.from); this.to = { pad: this.pad }; this.state = 'land'; move.go(home); return; }
    const c = s.move.p, d = [0, p[1] - c[1], p[2] - c[2]], n = len(d), w = port.space(s) * 1.15; this.side = this.state === 'aside' ? -this.side : 1; const u = n > 1 ? d.map((x) => x / n) : [0, 1, 0], away = this.side > 0 ? u : [0, -u[2], u[1]];
    this.state = 'aside'; move.go(add(p, away, Math.max(20, w - (this.side > 0 ? n : 0))));
  }
  // it never enters the path that a moving ship still has to fly. A ship starts only when its path is empty (see Port.empty)
  blocked() {
    const { port, move } = this, p = move.p, d = sub(move.way[0], p), n = len(d) || 1, far = Math.min(n, 30 + move.v ** 2 / SHUTTLE.push[port.spec.size - 1]);
    for (const s of port.here) { if (s === this.to?.ship || (s.move.still && AT_BERTH.has(s.state))) continue; const now = port.gap(s, s.move.way, p); for (const k of [.33, .66, 1]) { const g = port.gap(s, s.move.way, add(p, d, far * k / n)); if (g < 1 && g < now - 1e-9) return true; } } return false;
  }
}

// ---------- the port
export class Port {
  constructor(spec, seed = 1) {
    this.r = dice(seed); this.spec = spec; this.size = SIZES[spec.size]; this.t = 0; this.log = []; this.fx = []; this.shuttles = []; this.pace = 1; this.cash = 5000 * spec.size ** 2;
    this.berths = spec.berths.map((b, i) => new Berth(this, b, i));
    const cap = this.size.cap; this.cap = cap; this.stock = zero(); for (const g in GOODS) this.stock[g] = Math.round(cap * this.rand(.25, .75));
    this.open = { ...this.stock }; this.book = { arrived: zero(), left: zero(), made: zero(), used: zero() };
    this.roster = this.crews();
    this.reach = Math.max(100, ...this.roster.map((q) => q.model.len)); this.here = []; this.next = 2;
    this.ashore = 40 * spec.size ** 2; this.people = { open: this.ashore, came: 0, went: 0 }; this.shuttles = Array.from({ length: Math.min(this.size.shuttles, this.berths.length) }, (_, i) => new Shuttle(this, i, this.berths[i]));
  }
  rand(a = 0, b = 1) { return a + (b - a) * this.r(); }
  pick(l) { return l[Math.floor(this.r() * l.length)]; }
  mark(f) { this.fx.push(f); if (this.fx.length > 40) this.fx.shift(); }
  say(kind, text) { this.log.push({ t: this.t, kind, text }); if (this.log.length > 60) this.log.shift(); }

  // named ships that come back again and again
  crews() {
    const copy = (o) => Object.fromEntries(Object.entries(o).map(([f, l]) => [f, [...l]])), names = copy(NAMES), digs = copy(MINER_NAMES), out = [];
    const chances = this.size.classes.flatMap((n, c) => Array(n).fill(c));
    for (let i = 0; i < this.size.ships; i++) {
      const dig = i < this.size.miners && this.spec.models.some((m) => m.mines && this.berths.some((b) => m.wide <= b.clear)), c = dig ? 0 : this.pick(chances), fits = this.spec.models.filter((m) => m.cls === c && !!m.mines === dig && this.berths.some((b) => m.wide <= b.clear)); if (!fits.length) continue;
      const own = fits.filter((m) => m.fleet === this.spec.fleet), model = this.r() < .5 && own.length ? this.pick(own) : this.pick(fits), l = dig ? digs[model.fleet] : names[model.fleet]; if (!l.length) continue;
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
    ship.hold0 = CLASSES[ship.cls].hold[this.spec.size - 1]; ship.crew = ship.crew0 = CLASSES[ship.cls].crew; ship.guest = null; this.people.came += ship.crew; ship.hold = zero(); ship.due = 0; ship.tank = ship.room * this.rand(.2, .8); ship.least = this.rand(.55, 1); ship.most = this.rand(.95, 1.4); ship.trips++;
    const main = this.bring(ship), side = this.bring(ship), n = Math.ceil(ship.hold0 * (ship.model.mines ? this.rand(.8, 1) : this.rand(.4, .9)));
    for (let i = 0; i < n; i++) { const g = this.r() < .7 ? main : side; ship.hold[g]++; this.book.arrived[g]++; }
    ship.buys = Object.keys(GOODS).filter((g) => GOODS[g].way !== 'line' && ship.hold[g] === 0); ship.wait0 = slot; ship.yaw = 0; ship.want = null; ship.state = 'hold'; ship.berth = null; ship.since = this.t; ship.told = false;
    const c = this.holdAt(slot); ship.move = new Mover(add(c, [this.reach * .8, 0, 0])).go(c); this.here.push(ship); this.mark({ kind: 'fold', p: ship.move.p, r: ship.model.len, way: 'in' });
    this.say('traffic', ship.model.mines ? `${ship.name} is back from mining with ${this.list(ship.hold)}` : `${ship.name} arrives with ${this.list(ship.hold)}`);
  }
  // a captain brings what is usual for the fleet, and what paid well here on the last visit
  bring(ship) { if (ship.model.mines) return MINES[ship.model.fleet]; const l = Object.keys(GOODS).map((g) => [g, (HABIT[ship.model.fleet].includes(g) ? 2 : 1) * ((ship.saw?.[g] ?? this.price(g) / GOODS[g].base) ** 3)]); let x = this.r() * l.reduce((a, q) => a + q[1], 0); return (l.find((q) => (x -= q[1]) <= 0) || l[0])[0]; }
  list(h) { const l = Object.keys(GOODS).filter((g) => h[g] >= 1).map((g) => `${this.count(h[g], g)} ${GOODS[g].name.toLowerCase()}`); return l.length ? l.join(', ') : 'an empty hold'; }
  count(n, g) { const k = Math.round(n * (GOODS[g].way === 'box' ? this.size.box.cans : 1)); return GOODS[g].way === 'box' ? `${k} container${k === 1 ? '' : 's'} of` : GOODS[g].way === 'crate' ? `${k} crate${k === 1 ? '' : 's'} of` : `${k} tanks of`; }

  // Paths never cross: all lanes run along +x and then open out from the station axis by the same factor
  fan() { let gap = Infinity; for (const a of this.berths) for (const b of this.berths) if (a.id < b.id) gap = Math.min(gap, Math.hypot(a.p[1] - b.p[1], a.p[2] - b.p[2])); return gap < Infinity ? Math.max(1, this.reach * 1.35 / gap) : 1; }
  docked(b, s) { return add(b.p, [this.size.tube + s.model.len / 2, 0, 0]); }
  mouth(b, s) { const d = this.docked(b, s); return [Math.max(d[0] + s.model.len * .7, this.spec.front + s.model.len * .6) + 40, d[1], d[2]]; } // past everything that the station holds out in front
  far(b) { this.f ??= this.fan(); return [this.edge(), b.p[1] * this.f, b.p[2] * this.f]; }
  over(p, f) { return [[p[0], f[1], f[2]], f]; }
  edge() { return this.spec.front + this.reach * 2.6 + 120; }
  holdAt(i) { const n = this.size.hold, a = (i + .5) / n * Math.PI * 2, R = Math.max(this.reach * 1.5, ...this.berths.map((b) => Math.hypot(b.p[1], b.p[2]) * (this.f ??= this.fan()) + this.reach * 1.3)); return [this.edge() + this.reach * 1.6, Math.cos(a) * R * (n < 3 ? .8 : 1), Math.sin(a) * R]; }

  fly(ship, dt) {
    const m = ship.move, b = ship.berth; m.step(dt, ship.top, ship.push);
    switch (ship.state) {
      case 'hold': {
        if (!m.still || ship.guest?.close) return; const free = this.berths.filter((q) => !q.ship && q.deck >= q.top - .01 && ship.model.wide <= q.clear).sort((x, y) => x.clear - y.clear)[0];
        if (free && !this.here.some((s) => ['cross', 'turn', 'burn'].includes(s.state)) && this.empty(ship, ...this.over(m.p, this.far(free)))) { ship.berth = free; free.ship = ship; ship.state = 'cross'; m.go(...this.over(m.p, this.far(free))); this.say('traffic', `${ship.name} is cleared for berth ${free.id + 1}`); }
        else if (this.t - ship.since > 240) { this.say('traffic', `${ship.name} gives up waiting and leaves`); this.leave(ship); }
        else if (!ship.told) { ship.told = true; this.say('traffic', `${ship.name} waits for a berth`); } return; }
      case 'cross': if (m.still && this.empty(ship, this.mouth(b, ship))) { ship.state = 'approach'; ship.wait0 = -1; m.go(this.mouth(b, ship)); } return;
      case 'approach': if (m.still && this.empty(ship, this.docked(b, ship))) { ship.state = 'dock'; m.go(this.docked(b, ship)); } return;
      case 'dock': if (m.still) { ship.state = 'connect'; this.mark({ kind: 'clamp', p: b.p, r: b.r }); this.say('dock', `${ship.name} docks at berth ${b.id + 1}`); } return;
      case 'connect': b.deck = near(b.deck, ship.model.wide + this.size.box.s * 3, dt * (2 + this.spec.size * 3)); b.line = near(b.line, 1, dt / 9); if (b.line === 1 && b.deck <= ship.model.wide + this.size.box.s * 3 + .01) { ship.state = 'work'; ship.until = this.t + this.rand(...ship.wait); ship.calm = 0; } return;
      case 'work': this.trade(ship, b, dt); return;
      case 'release': b.line = near(b.line, 0, dt / 7); b.deck = near(b.deck, b.top, dt * (2 + this.spec.size * 3)); if (b.line === 0 && b.deck === b.top && this.empty(ship, this.mouth(b, ship), this.far(b))) { ship.state = 'back'; m.go(this.mouth(b, ship), this.far(b)); this.say('dock', `${ship.name} casts off with ${this.list(ship.hold)}`); } return;
      case 'back': if (m.still && !this.here.some((s) => s.state === 'cross') && this.empty(ship, add(m.p, [this.reach * .5, 0, 0]))) ship.state = 'turn'; return; // one ship at a time in the outer zone
      case 'turn': ship.yaw = near(ship.yaw, Math.PI, dt * Math.PI / ship.turn); if (ship.yaw === Math.PI) { ship.state = 'burn'; m.go(add(m.p, [this.reach * .5, 0, 0])); } return;
      case 'burn': if (m.still || len(sub(m.way[0], m.p)) < this.reach * .1) { b.ship = null; this.leave(ship); }
    }
  }
  leave(ship) { this.people.went += ship.crew; if (ship.guest) ship.guest.back(); ship.saw = Object.fromEntries(Object.keys(GOODS).map((g) => [g, this.price(g) / GOODS[g].base])); for (const g in GOODS) this.book.left[g] += ship.hold[g]; this.mark({ kind: 'fold', p: [...ship.move.p], r: ship.model.len, way: 'out' }); ship.state = 'away'; ship.berth = null; ship.back = this.t + this.rand(60, 300); this.here = this.here.filter((s) => s !== ship); }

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
      if (ship.hold[g] >= 1 && !ship.buys.includes(g)) { const q = b.free((x) => !x.load, w); if (q && this.deal(ship, g, 'in')) { ship.hold[g]--; q.kept = true; w.out = { good: g, way: 'in' }; return this.send(w, { way: 'in', good: g, slot: q, from: b.hatch(w), to: q.at }, b); } }
      const q = b.free((x) => x.load?.good === g && x.load.way === 'out' && x.load.ship === ship, w); if (q) { q.kept = true; return this.send(w, { way: 'out', good: g, slot: q, from: q.at, to: b.hatch(w) }, b); }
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
    for (const s of this.shuttles) s.step(dt);
    for (const b of this.berths) { for (const w of b.workers) this.toil(b, w, dt); this.store(b, dt); }
  }

  // ---- places for shuttles
  space(ship) { return ((ship.state === 'turn' || (ship.state === 'back' && ship.move.still) ? ship.model.len * .5 : ship.model.wide) + 24) * 1.42; } // to the sides; a ship that turns needs its length
  // how near a point is to the path of a ship: below 1 is inside the room that the ship needs
  gap(ship, way, p) { const X = (ship.model.len * .5 + 40) * 1.42, W = this.space(ship), k = (v) => [v[0] / X, v[1] / W, v[2] / W], q = k(p); let a = k(ship.move.p), m = len(sub(q, a)); for (const w of way) { const b = k(w), d = sub(b, a), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, e = sub(q, a), t = l ? clamp((e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) / l, 0, 1) : 0; m = Math.min(m, len(sub(e, d.map((x) => x * t)))); a = b; } return m; }
  empty(ship, ...way) { const ok = this.shuttles.every((q) => q.state === 'rest' || this.gap(ship, way, q.move.p) >= 1); ship.want = ok ? null : way; return ok; } // want: the path that a waiting ship asks for
  pad(b) { return b.world([SHUTTLE.bay, -(b.clear + this.size.box.s * 2.5), 0]); }                 // under the berth, clear of the widest ship that fits
  gate() { return this.spec.front + this.size.tube + this.reach + 60; }                            // the plane past every docked ship
  lift(ship) { return ship.berth ? ship.berth.up : [0, 1, 0]; }
  hatchOf(ship) { const h = ship.model.hatches[0], c = ship.move.p; return add([c[0] - ship.model.len / 2 + h.a, c[1], c[2]], this.lift(ship), h.u + 4.5); }
  above(ship) { const h = this.hatchOf(ship); return add(h, this.lift(ship), Math.max(30, ship.model.wide + 40 - ship.model.hatches[0].u)); } // clear of the whole ship
  // every person is somewhere: opening + came - went = ashore + in shuttles + on ships
  crowd() { return { in: this.people.open + this.people.came - this.people.went, out: this.ashore + this.shuttles.reduce((n, s) => n + s.aboard, 0) + this.here.reduce((n, s) => n + s.crew, 0) }; }

  // where every load of a good is now. opening + arrived + made = stored + deck + carried + aboard + left + used
  books() {
    const out = {}; for (const g in GOODS) { let deck = 0, carried = 0, aboard = 0; for (const b of this.berths) { for (const q of b.slots) if (q.load?.good === g) deck++; for (const w of b.workers) if (w.load?.good === g || (w.job?.good === g && w.job.way === 'in' && !w.load)) carried++; } for (const s of this.here) aboard += s.hold[g];
      out[g] = { in: this.open[g] + this.book.arrived[g] + this.book.made[g], out: this.stock[g] + deck + carried + aboard + this.book.left[g] + this.book.used[g], stored: this.stock[g], deck, carried, aboard }; }
    return out;
  }
}
