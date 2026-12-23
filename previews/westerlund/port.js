// The living port: the rules. Ships come, dock, trade and go; workers move the cargo. No drawing and no page code here.
// Everything that moves is counted in one book: see books(). Units: metres, seconds. +x is the direction in which every berth points.
import { GOODS, SIZES, WORKERS, CLASSES, WORK, HABIT, NAMES, SHUTTLE, MINES, MINER_NAMES } from './port-data.js';
import { ball, demand, work } from './deposit.js';

export const TICK = 1 / 20;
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
  constructor(p) { this.p = this.was = [...p]; this.way = []; this.v = 0; }
  go(...points) { this.way = points.map((q) => [...q]); this.v = 0; return this; }
  get still() { return !this.way.length; }
  // turn: speed at a corner of the line. was: the place one tick ago, so that the page can draw between two ticks
  step(dt, top, push, turn = Infinity) {
    this.was = this.p; if (this.still) return;
    let left = len(sub(this.way[0], this.p)); for (let i = 1; i < this.way.length; i++) left += len(sub(this.way[i], this.way[i - 1]));
    this.v = Math.min(top, this.v + push * dt, Math.sqrt(2 * push * left) + .15, this.way.length > 1 ? Math.sqrt(2 * push * len(sub(this.way[0], this.p))) + turn : Infinity);
    for (let d = this.v * dt; d > 0 && this.way.length;) { const gap = len(sub(this.way[0], this.p)); if (gap <= d) { this.p = this.way.shift(); d -= gap; } else { this.p = mix(this.p, this.way[0], d / gap); d = 0; } }
    if (this.still) this.v = 0;
  }
}

// the middle of a column of the deck, measured from the start of the deck. The deck slides along the ship until its columns lie beside the cargo (Berth.slide)
export const column = (S, c) => S.tube + S.box.l * (.75 + c * 1.2);

// Room between a ship and the deck above it: the frame of the deck, and space to turn a container of this ship (s: its height)
export const rise = (S, s) => S.box.s * 1.4 + s * 1.6;
// ---------- where the ore comes from, and who eats. All samples
export const LOAD = { ore: 120e3, food: 100e3, water: 1.5e6 };                   // kg in one load: a container of broken rock, a container of food, a tank of water
const LASER = 40e6, FIELD = [[3, 8, 14], [4, 12, 20], [5, 18, 30]], ROCKS = [2700, { ore: 1 }]; // W of light on the rock for one mining ship. Places in the field, smallest and largest radius, m
export const TOWN = [[8e4, 60], [3e5, 900], [1e6, 9000]], FAST = 450;               // people in the colony that this port feeds, people on the station. FAST: stores and trade run this many times faster than a real town eats

// How a ship lies: only at its berth it stands and rolls with the berth, so that its cargo faces the deck (lie() in port-site.js). As soon as it has backed out it rolls back and leaves upright
export const pose = (s) => (s.berth && s.state !== 'turn' && s.state !== 'burn' ? { up: s.berth.up, turn: s.model.turn || 0 } : { up: [0, 1, 0], turn: 0 });
export const LID = 1.5;                                                              // seconds that a cargo door needs to open or to close

// ---------- a berth: dock ring, cargo deck on a mast, workers and lines. Its own frame: a = out from the station, u = up, s = to the side
class Berth {
  constructor(port, spec, id) {
    const S = port.size, { l, s } = S.box; Object.assign(this, spec, { port, id, ship: null, line: 0, guest: null, door: 0, hauls: [], old: null, last: 'out' });
    this.side = [0, -spec.up[2], spec.up[1]];                       // side = x axis cross up
    this.slots = []; for (let r = 0; r < S.deck.rows; r++) for (let c = 0; c < S.deck.cols; c++) this.slots.push({ at: [column(S, c), 0, l * .87 + S.off + r * s * 1.7], load: null, kept: false, col: c, row: r });
    this.long = column(S, S.deck.cols - 1) + l * .65; this.wide = [l * .62 + S.off, l * .87 + S.off + (S.deck.rows - .4) * s * 1.7]; this.slide = new Mover([0, 0, 0]); this.aim = 0; this.top = spec.clear + s * 4; this.deck = this.top; this.lift = 0; this.unit = s; this.lids = [];
    // One worker for each column. Over the deck it stays in the plane of its column, over the ship in the plane of its own cargo place. Between them neighbours fly at two heights (high), so workers and their loads never meet
    this.workers = []; for (let k = 0, go = true; go; k++) { go = false; for (const [kind, n] of S.workers) if (k < n) { go = true; const col = this.workers.length, crane = kind === 'crane'; this.workers.push({ kind, trade: kind, ...WORKERS[kind], grab: WORKERS[kind].grab * S.slow, col, home: [column(S, col), crane ? s * (col % 2 ? 3 : 5) : s * .6, this.wide[1] + s * (crane ? -1.1 : 1.6)], load: null, job: null, wait: 0, low: null, asks: null }); } }
    for (const w of this.workers) w.move = new Mover(w.home);        // worker positions are relative to the deck height
  }
  world([a, u, s]) { a += this.shift; return [this.p[0] + a, this.p[1] + this.up[1] * u + this.side[1] * s, this.p[2] + this.up[2] * u + this.side[2] * s]; }
  get shift() { return this.slide.p[0]; }
  // the deck stands still beside the cargo of its ship
  get placed() { return this.slide.still && Math.abs(this.shift - this.aim) < .01; }
  // the height for the ship at the berth, and whether the deck is down there
  get rest() { return this.ship.model.wide + rise(this.port.size, this.ship.model.dim[1]); }
  get low() { return !!this.ship && this.deck <= this.rest + .01; }
  // Workers fly over every load that is here now, and no higher: small containers need short ways. unit: the largest of them, set once for each visit
  high(w) { const u = this.unit; return Math.max(u * 3, this.port.size.box.s * 1.2 + u * 1.3) + (w.col % 2 ? 0 : u * 2); } // above every load that passes over the deck, see path()
  measure() { this.unit = Math.max(this.ship.model.dim[1], ...this.slots.map((q) => q.load?.dim[1] || 0), ...this.hauls.map((h) => h.load.dim[1])); }
  // it moves only at the top, when nobody works and nothing is on the way
  move(dt) { const S = this.port.size; if (this.slide.still && !this.placed && this.deck >= this.top - .01 && !this.hauls.length && this.workers.every((w) => !w.job && w.move.still)) this.slide.go([this.aim, 0, 0]); this.slide.step(dt, S.haul * 2.5, S.haul * .6); }
  // the place of a spot of the ship, relative to the deck
  spot(q) { return [this.port.size.tube + q.a - this.shift, q.u - this.deck, q.z]; }
  cargo(col) { return this.ship.rack[col]; }
  // ---- cargo doors in the hull, one for each column. A door opens for one job: when its worker is on the way from the edge of the deck, and it closes when worker and load are clear of the leaves. on: 0 shut, 1 open
  lip(col) { const q = this.ship?.model.kind === 'door' && this.ship.model.cols[col]?.spots[0]; return q ? (q.lip ?? q.u) - this.deck : null; }
  // is the worker, with its load, down among the leaves of its door
  inside(w) { const y = this.lip(w.col); return y != null && w.move.p[2] < this.wide[0] - this.port.size.box.s && w.move.p[1] < y + this.ship.model.dim[1] * .8; }
  doors(dt) {
    for (const w of this.workers) { const y = this.lip(w.col), l = this.lids[w.col] ??= { on: 0, on0: 0, job: null, shut: false }; l.on0 = l.on; if (y == null) { l.on = l.on0 = 0; l.job = null; l.shut = false; continue; }
      const j = w.job, goes = j && w.move.p[2] < this.wide[0] && (j.way === 'in' ? w.phase === 'fetch' || w.phase === 'grab' : w.phase === 'carry' || w.phase === 'set'); if (l.on === 0) { l.shut = false; l.job = goes ? j : null; }
      const open = this.inside(w) || (goes && l.job === j && !l.shut); if (!open && l.on > 0) l.shut = true; l.on = near(l.on, open ? 1 : 0, dt / LID); }
  }
  // the way of a worker to a place: up, over the edge of the deck to the line of its cargo (or back), then down. zones: before the ship, and past the deck
  route(w, z) {
    const p = w.move.p, h = this.high(w), m = this.ship.model, S = this.port.size, c = column(S, w.col), q = m.cols[w.col], a = q ? S.tube + q.a - this.shift : c, deck = this.wide[0] - S.box.s * .5, sea = Math.min(deck - 1, m.reach + m.dim[1] * 1.2), out = [];
    if (p[1] < h) out.push([p[0], h, p[2]]); if (z[2] < sea + .01) { if (p[2] > deck) out.push([c, h, deck]); if (p[2] > sea) out.push([a, h, sea]); } else { if (p[2] < sea) out.push([a, h, sea]); if (p[2] < deck) out.push([c, h, deck]); } out.push([z[0], h, z[2]]); return out;
  }
  // everybody back over the deck before the ship goes
  recall() { for (const w of this.workers) if (!w.job && w.move.p[2] < this.wide[0]) { w.low = null; w.over = null; w.move.go(...this.route(w, w.home), w.home); } }
  get home() { return this.workers.every((w) => w.move.still || w.move.p[2] >= this.wide[0] - this.port.size.box.s); }
  serves(ship, col, g) { return !!ship.model.cols[col] && this.crew(ship, col).includes(this.port.form(ship, g)) && this.space(ship, col) > 0; }
  // free spots of a column, less the loads that are already on their way to it. A hold behind a door has room as long as the ship has
  space(ship, col) { if (ship.model.kind === 'door') return Infinity; const mine = (x) => x?.way === 'out' && x.ship === ship; return ship.rack[col].filter((q) => !q.good && !q.busy).length - this.slots.filter((q) => q.col === col && mine(q.load)).length - this.hauls.filter((h) => h.slot.col === col && mine(h.load)).length; }
  free(test, w) { return this.slots.find((q) => !q.kept && (!w || w.col === q.col) && test(q)); }
  // the way of a load between its slot and the stores, relative to the deck. Closed stations: straight back through a gate behind the deck.
  // The stores are at the mast: from the deck a load goes along a boom, much faster. Open stations: across to the frame in front of the mast and down the outside to the intake beside the dock
  path(q) { const { l, s } = this.port.size.box, up = s * 1.2, [a, , c] = q.at, e = s * .75 - this.shift; return this.port.spec.open ? [q.at, [a, up, c], ...(e < 0 ? [[0, up, c]] : []), [e, up, c], [e, up, 0], [e, this.r * 1.05 - s * .75 - this.deck, 0]] : [q.at, [a, up, c], [0, up, c], [-l * .3 - this.shift, up, c]]; }
  // speed on a part of that way: slow over the deck, fast along the boom
  pace(p, q) { const v = this.port.size.haul; return Math.min(p[0], q[0]) < -.01 && p[1] === q[1] ? v + this.shift / 12 : v; }
  time(q) { const P = this.path(q); return P.slice(1).reduce((n, p, i) => n + len(sub(p, P[i])) / this.pace(P[i], p), 0) + SOFT; }
  // place of a load on that way, t seconds after its start: steady speed, soft start and end, round corners (the mean of the last SOFT seconds). turn: 0 along the deck, 1 across it
  haulAt(h, t = h.t) {
    if (h.deck !== this.deck) { h.deck = this.deck; h.P = this.path(h.slot); h.legs = h.P.slice(1).map((p, i) => len(sub(p, h.P[i])) / this.pace(h.P[i], p)); } const P = h.P, T = h.legs, x = h.way === 'in' ? t : h.T - t, o = [0, 0, 0], n = 12;
    for (let k = 0; k < n; k++) { let d = Math.max(0, x - SOFT * k / (n - 1)), i = 0; while (i < P.length - 2 && d > T[i]) d -= T[i++]; const f = Math.min(1, d / (T[i] || 1e-9)); for (let e = 0; e < 3; e++) o[e] += (P[i][e] + (P[i + 1][e] - P[i][e]) * f) / n; }
    const { tube, box: { s } } = this.port.size; return { p: o, turn: this.port.spec.open ? clamp((tube - o[0] - this.shift) / (tube - s * .75), 0, 1) : 0 };
  }
  // does the way of slot h lead over slot q? On open stations a load turns beside the first column, so there it also sweeps the next rows
  beside(q, h) { return q.row === h.row || (this.port.spec.open && !q.col && Math.abs(q.row - h.row) < 2); }
  // half sizes of a load along a and s
  half(h, turn) { const [l, s] = h.load.dim, k = h.load.form === 'crate' ? [s * .37, s * .3] : [l / 2, s / 2], c = Math.cos(turn * Math.PI / 2), z = Math.sin(turn * Math.PI / 2); return [k[0] * c + k[1] * z, k[0] * z + k[1] * c]; }
  // may a load start on its way? Never through a worker that is down in the same row, never into another load that is under way
  may(h) {
    if (this.workers.some((w) => { const q = w.low || (h.load !== this.old && w.asks); return q && this.beside(q, h.slot) && q.col <= h.slot.col; })) return false; const s = this.port.size.box.s;
    for (const o of this.hauls) for (let t = 0; t < Math.min(h.T, o.T - o.t); t += .4) { const x = this.haulAt(h, t), y = this.haulAt(o, o.t + t), a = this.half(h, x.turn), b = this.half(o, y.turn); if (Math.abs(x.p[1] - y.p[1]) < s * 1.15 && Math.abs(x.p[0] - y.p[0]) < (a[0] + b[0]) * 1.08 && Math.abs(x.p[2] - y.p[2]) < (a[1] + b[1]) * 1.08) return false; } return true;
  }
  // may a worker go down to a slot? Not while a load still has to pass there
  quiet(q) { const l = this.port.size.box.l * 1.15; return !this.hauls.some((h) => { if (!this.beside(q, h.slot) || h.slot.col < q.col) return false; const a = this.haulAt(h).p[0]; return h.way === 'in' ? a > q.at[0] - l : a < q.at[0] + l || h.slot === q; }); }
  // A ship can have its cargo beside workers who do not move a kind of goods. Then the crew there moves it too: a single worker gets a second one for a container. Containers that hang outside always need two
  crew(ship, col) {
    const w = this.workers[col]; if (w.trade !== 'pair' && w.trade !== 'hand') return w.does; const can = (way) => this.workers.some((v) => ship.model.cols[v.col] && WORKERS[v.trade].does.includes(way)); if (ship.model.kind === 'rack') return ['box'];
    return can('box') && can('crate') ? WORKERS[w.trade].does : ['box', 'crate'];
  }
  suit(ship, w) { if (w.trade !== 'pair' && w.trade !== 'hand') return; const does = this.crew(ship, w.col), kind = does.includes('box') ? 'pair' : 'hand'; if (w.kind !== kind) Object.assign(w, WORKERS[kind], { kind, grab: WORKERS[kind].grab * this.port.size.slow }); w.does = does; }
  get idle() { return this.workers.every((w) => !w.job); }
}

const SOFT = 1.4;
const AFAR = 2.5, HASTE = 3;                                      // a miner comes and goes this many ship lengths past the lanes, and flies this much faster there
const AT_BERTH = new Set(['dock', 'connect', 'work', 'release']);

// ---------- a crew shuttle: takes people between landing pads and the ships that wait outside
class Shuttle {
  constructor(port, id, pad) { Object.assign(this, { port, id, name: `Shuttle ${id + 1}`, pad, from: pad, state: 'rest', wait: port.rand(...SHUTTLE.rest), aboard: 0, to: null, move: new Mover(port.pad(pad)), face: [1, 0, 0], stuck: 0, held: 0, side: 1, ready: 0 }); pad.guest = this; }
  get close() { return ['meet', 'board', 'part'].includes(this.state); }  // the ship keeps still until its shuttle is clear
  // out along the lane of the pad, past every docked ship, then across
  lane(p) { return [Math.max(p[0], this.port.gate() + this.id * 20), p[1], p[2]]; }
  step(dt) {
    const { port, move } = this, z = port.spec.size - 1; if (this.ready > 0) { this.ready -= dt; return; } if (this.state !== 'rest' && this.state !== 'board') { if (this.from !== this.pad && move.p[0] >= port.gate() - 1) { this.from.guest = null; this.from = this.pad; } if (!move.still && (this.blocked() || this.yields())) { move.v = 0; this.stuck += dt; if ((this.held += dt) > 4) this.aside(); return; } this.held = 0; const was = move.p; move.step(dt, ['meet', 'land', 'part'].includes(this.state) ? SHUTTLE.top[z] * .4 : SHUTTLE.top[z], SHUTTLE.push[z]); const d = sub(move.p, was), n = len(d); if (n > 1e-4) this.face = d.map((x) => x / n); }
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
    const { port } = this, ships = port.here.filter((s) => s.state === 'hold' && s.move.still && !s.guest && port.t - s.since < 200), pads = port.berths.filter((b) => !b.guest && b.ship?.state === 'work'); this.relief = 0;
    this.from = this.pad; if (ships.length && port.ashore > 0) { const ship = port.pick(ships); this.to = { ship }; ship.guest = this; this.relief = Math.min(Math.ceil(port.rand(.4, 1) * SHUTTLE.seats), port.ashore, ship.crew); this.load(this.relief); this.move.go(this.lane(this.move.p), port.above(ship)); }
    else if (pads.length && port.ashore > 0) { const pad = port.pick(pads); this.take(pad); this.load(Math.ceil(port.rand(.3, 1) * SHUTTLE.seats)); this.to = { pad }; this.move.go(this.lane(this.move.p), this.lane(port.pad(pad))); }
    else { this.wait = port.rand(...SHUTTLE.rest); return; } this.held = 0; this.ready = SHUTTLE.ready; this.state = 'out';
  }
  load(n) { n = Math.min(n, this.port.ashore); this.port.ashore -= n; this.aboard += n; }
  take(pad) { if (this.pad !== this.from) this.pad.guest = null; this.pad = pad; pad.guest = this; } // one shuttle in a hangar. The hangar that it leaves stays its own until it is past the gate
  back() { const s = this.to?.ship; if (s) s.guest = null; this.to = { pad: this.pad }; this.state = 'out'; this.move.go(this.lane(this.port.pad(this.pad))); }
  // it stands in the way of a ship that waits: back to the pad from its own lane, else sideways out of the path, the other way when this way is closed
  aside() {
    const { port, move } = this, p = move.p, s = port.here.find((q) => q !== this.to?.ship && (q.want || !AT_BERTH.has(q.state)) && port.gap(q, q.want || q.move.way, p) < 1.02) || (this.by?.state === 'hold' && this.by.move.still ? this.by : null); this.held = 0; this.by = null; if (!s || this.close) return;
    const home = port.pad(this.from); if (p[0] < port.gate() - 1 && Math.hypot(p[1] - home[1], p[2] - home[2]) < 1) { if (this.to.ship) this.to.ship.guest = null; if (this.pad !== this.from) this.take(this.from); this.to = { pad: this.pad }; this.state = 'land'; move.go(home); return; }
    const c = s.move.p, d = [0, p[1] - c[1], p[2] - c[2]], n = len(d), w = port.space(s) * 1.15; this.side = this.state === 'aside' ? -this.side : 1; const u = n > 1 ? d.map((x) => x / n) : [0, 1, 0], away = this.side > 0 ? u : [0, -u[2], u[1]];
    const go = add(p, away, Math.max(20, w - (this.side > 0 ? n : 0))), asks = port.here.filter((q) => q.want), open = (to) => ((n) => !this.bars(to, n) && !this.bars(to, Math.min(n, 30)))(len(sub(to, p))) && asks.every((q) => port.gap(q, q.want, to) >= 1.02);
    let to = open(go) ? go : null; for (const m of [1, 1.7, 2.6]) for (let i = 0; i < 10 && !to; i++) { const a = i / 8 * Math.PI * 2, q = add(p, i < 8 ? [0, Math.cos(a), Math.sin(a)] : [i === 8 ? 1 : -1, 0, 0], w * m); if (open(q)) to = q; } // the usual way out is closed: the shortest open one of ten
    this.state = 'aside'; move.go(to || go);
  }
  // it never enters the path that a moving ship still has to fly. A ship starts only when its path is empty (see Port.empty)
  blocked() { const to = this.move.way[0], n = len(sub(to, this.move.p)); const s = this.bars(to, Math.min(n, 30 + this.move.v ** 2 / SHUTTLE.push[this.port.spec.size - 1])); if (s) this.by = s; return !!s; }
  // the ship that closes the first `far` metres of the way to a place, or null. The path counts, and the ship itself: a way out of the path must not lead through the hull
  bars(to, far) {
    const { port } = this, p = this.move.p, d = sub(to, p), n = len(d) || 1;
    for (const s of port.here) { if (s === this.to?.ship || (!s.want && s.move.still && AT_BERTH.has(s.state))) continue; for (const way of len(sub(s.move.p, p)) < s.model.len + port.space(s) + far ? [s.want || s.move.way, []] : [s.want || s.move.way]) { const now = port.gap(s, way, p); for (const k of [.33, .66, 1]) { const g = port.gap(s, way, add(p, d, far * k / n)); if (g < 1 && g < now - 1e-9) return s; } } } return null;
  }
  // two shuttles: the one with the higher number stops when they would come too near in the next seconds, but never in the path of the other
  yields() {
    const { port, move } = this, top = SHUTTLE.top[port.spec.size - 1], dir = (q) => { const d = sub(q.move.way[0], q.move.p), n = len(d) || 1; return d.map((x) => x / n); };
    for (const o of port.shuttles) { if (o.id >= this.id || o.state === 'rest' || o.ready > 0) continue; const e = sub(o.move.p, move.p), n = len(e), far = SHUTTLE.room * 2 + top * 5; if (n > far) continue; const w = o.move.still ? [0, 0, 0] : dir(o).map((x) => x * Math.max(o.move.v, top * .4)), v = sub(w, dir(this).map((x) => x * Math.max(move.v, top * .4))), vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2, t = vv ? clamp(-(e[0] * v[0] + e[1] * v[1] + e[2] * v[2]) / vv, 0, 6) : 0; if (len(add(e, v, t)) > SHUTTLE.room || (t === 0 && n > SHUTTLE.room * .6)) continue;
      const ww = w[0] ** 2 + w[1] ** 2 + w[2] ** 2, k = ww ? clamp(-(e[0] * w[0] + e[1] * w[1] + e[2] * w[2]) / ww, 0, 8) : 0; if (len(add(e, w, k)) > SHUTTLE.room * .8) return true; } return false;
  }
}

// ---------- the port
export class Port {
  constructor(spec, seed = 1) {
    this.r = dice(seed); this.spec = spec; this.size = spec.fitted || SIZES[spec.size]; this.t = 0; this.count1 = 1; this.log = []; this.fx = []; this.shuttles = []; this.pace = 1; this.cash = 5000 * spec.size ** 2;
    this.berths = spec.berths.map((b, i) => new Berth(this, b, i));
    const cap = this.size.cap; this.cap = cap; this.stock = zero(); for (const g in GOODS) this.stock[g] = Math.round(cap * this.rand(.25, .75));
    this.open = { ...this.stock }; this.book = { arrived: zero(), left: zero(), made: zero(), used: zero(), dug: zero() };
    const [n, lo, hi] = FIELD[spec.size - 1]; this.field = Array.from({ length: n }, (_, id) => ({ id, list: [ball(this.rand(lo, hi), ...ROCKS, `rock ${id + 1}`)] })); this.lost = this.rock();
    this.roster = this.crews(); for (const s of this.roster) if (s.model.mines) this.sail(s);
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

  // ---- mining. A place in the field is a list of bodies (deposit.js): the hold gains the mass that they lose, and an empty place is gone
  rock() { return this.field.reduce((n, q) => n + q.list.reduce((k, b) => k + b.kg, 0), 0); }
  // a miner goes out: to the place with the fewest ships, or nowhere when all rock is used up
  sail(ship) { ship.dig ??= { kg: 0 }; const l = this.field.filter((q) => q.list.length); ship.place = l.length ? l.map((q) => [q, this.roster?.filter((s) => s !== ship && s.place === q).length || 0]).sort((a, b) => a[1] - b[1])[0][0] : null; ship.goal = Math.max(1, Math.ceil(this.capacity(ship) * this.rand(.8, 1))); ship.back = Infinity; }
  capacity(ship) { return Math.min(CLASSES[ship.cls].hold, ship.model.kind === 'rack' ? ship.model.cols.flatMap((c) => c.spots).length : Infinity); }
  dig(dt) {
    for (const s of this.roster) { if (!s.place || s.state !== 'away' || s.back < Infinity) continue; const room = s.goal * LOAD.ore; if (s.dig.kg < room) { work(s.place.list, s.dig, LASER, dt, { room, r: this.r }); if (s.place.list.length || s.dig.kg >= room) continue; this.say('trouble', `${s.name}: rock ${s.place.id + 1} is used up`); const kg = s.dig.kg; this.sail(s); if (s.place || kg < LOAD.ore) continue; }
      s.back = this.t + this.rand(20, 120); }
  }
  // full containers only: what is left of the last one stays on board for the next trip
  unpack(ship) { const n = Math.floor(ship.dig.kg / LOAD.ore + 1e-6); ship.dig.kg = Math.max(0, ship.dig.kg - n * LOAD.ore); ship.dig.goods = {}; return n; }

  // ---- prices: a full store pays little, an empty one pays much
  price(g) { return GOODS[g].base * (1.9 - 1.5 * clamp(this.stock[g] / this.cap, 0, 1)); }
  wants(ship, g) { const p = this.price(g); return this.stock[g] >= 1 && p <= GOODS[g].base * ship.most && ship.cash >= p && this.room(ship) >= 1; } // would the ship buy one load now
  deal(ship, g, way) { // way 'in': the ship sells one load; 'out': it buys one. true when both sides agree
    const p = this.price(g), base = GOODS[g].base;
    if (way === 'in') { if (ship.hold[g] < 1 || p < base * ship.least || this.cash < p || this.stock[g] + this.coming(g) + 1 > this.cap) return false; ship.cash += p; this.cash -= p; }
    else { if (!this.wants(ship, g)) return false; ship.cash -= p; this.cash += p; }
    return true;
  }
  coming(g) { let n = 0; for (const b of this.berths) { for (const q of b.slots) if (q.load?.good === g) n++; for (const w of b.workers) if (w.job?.good === g && w.job.way === 'in') n++; for (const h of b.hauls) if (h.load.good === g) n++; } return n; }
  room(ship) { let n = ship.hold0; for (const g in GOODS) if (GOODS[g].way !== 'line') n -= ship.hold[g]; return n - ship.due; }

  // ---- traffic
  arrive() {
    const ship = this.roster.filter((s) => s.state === 'away' && !s.trail && s.back <= this.t).sort((a, b) => a.back - b.back)[0]; if (!ship) return; const taken = new Set([...this.here, ...this.roster.filter((s) => s.trail)].map((s) => s.wait0)), start = this.reach * (ship.model.mines ? AFAR : .8), free = (i) => { const c = this.holdAt(i), g = { model: ship.model, state: 'hold', move: new Mover(c) }; return this.shuttles.every((q) => q.state === 'rest' || this.gap(g, [add(c, [start, 0, 0])], q.move.p) > 1.5); }, slot = Array.from({ length: this.size.hold }, (_, i) => i).find((i) => !taken.has(i) && free(i)); if (slot == null) return;
    ship.rack = ship.model.cols.map((c) => c.spots.map((q) => ({ ...q, good: null, busy: false }))); ship.hold0 = this.capacity(ship); ship.crew = ship.crew0 = CLASSES[ship.cls].crew; ship.guest = null; this.people.came += ship.crew; ship.hold = zero(); ship.due = 0; ship.tank = ship.room * this.rand(.2, .8); ship.least = ship.model.mines ? .4 : this.rand(.55, 1); ship.most = this.rand(.95, 1.4); ship.trips++;
    const main = this.bring(ship), side = this.bring(ship), n = ship.model.mines ? this.unpack(ship) : Math.ceil(ship.hold0 * this.rand(.2, .6)); // the rest is room for what it buys; liquids no longer take a part of the hold
    if (!ship.model.mines && this.r() < .6) { const g = this.bring(ship, true), k = CLASSES[ship.cls].hold * this.rand(.3, .8); ship.hold[g] += k; this.book.arrived[g] += k; } // water or fuel to sell: a tank of its own, apart from the containers
    for (let i = 0; i < n; i++) { const g = this.r() < .7 ? main : side; ship.hold[g]++; this.book[ship.model.mines ? 'dug' : 'arrived'][g]++; if (ship.model.kind === 'rack') ship.rack.map((l) => this.low(l)).filter(Boolean).sort((x, y) => x.u - y.u)[0].good = g; }
    ship.buys = Object.keys(GOODS).filter((g) => GOODS[g].way !== 'line' && ship.hold[g] === 0); ship.wait0 = slot; ship.yaw = 0; ship.want = null; ship.state = 'hold'; ship.berth = null; ship.since = this.t; ship.told = false;
    const c = this.holdAt(slot); ship.move = new Mover(add(c, [start, 0, 0])).go(c); this.here.push(ship); if (!ship.model.mines) this.mark({ kind: 'fold', p: ship.move.p, r: ship.model.len, way: 'in' });
    this.say('traffic', ship.model.mines ? `${ship.name} is back from mining with ${this.list(ship.hold)}` : `${ship.name} arrives with ${this.list(ship.hold)}`);
  }
  // a load in the hands of the port. form: a container or a stack of crates. dim: length and side of its container, tint: its colour
  load(ship, good, way, more) { const { dim, cols } = ship.model, t = cols.flatMap((c) => c.spots).filter((q) => q.tint), id = this.count1; return { id, good, way, form: this.form(ship, good), dim, tint: t.length ? t[id * 7 % t.length].tint : null, ...more }; }
  form(ship, g) { return ship.model.kind === 'rack' ? 'box' : GOODS[g].way; }
  // in a rack: the lowest free spot of a stack where nobody works, and the top container of a stack
  low(l) { return l.filter((q) => !q.good && !l.some((x) => x.cell === q.cell && (x.busy || (!x.good && x.u < q.u - .01)))).sort((x, y) => x.u - y.u)[0]; }
  top(l, g) { return l.find((q) => q.good === g && !l.some((x) => x.cell === q.cell && (x.busy || (x.good && x.u > q.u + .01)))); }
  // a captain brings what is usual for the fleet, and what paid well here on the last visit
  bring(ship, line = false) { if (ship.model.mines && !line) return MINES[ship.model.fleet]; const l = Object.keys(GOODS).filter((g) => (GOODS[g].way === 'line') === line).map((g) => [g, (HABIT[ship.model.fleet].includes(g) ? 2 : 1) * ((ship.saw?.[g] ?? this.price(g) / GOODS[g].base) ** 3)]); let x = this.r() * l.reduce((a, q) => a + q[1], 0); return (l.find((q) => (x -= q[1]) <= 0) || l[0])[0]; }
  list(h) { const l = Object.keys(GOODS).filter((g) => h[g] >= 1).map((g) => `${this.count(h[g], g)} ${GOODS[g].name.toLowerCase()}`); return l.length ? l.join(', ') : 'an empty hold'; }
  count(n, g) { const k = Math.round(n); return GOODS[g].way === 'box' ? `${k} container${k === 1 ? '' : 's'} of` : GOODS[g].way === 'crate' ? `${k} load${k === 1 ? '' : 's'} of` : `${k} tanks of`; }

  // Paths never cross: all lanes run along +x and then open out from the station axis by the same factor
  fan() { let gap = Infinity; for (const a of this.berths) for (const b of this.berths) if (a.id < b.id) gap = Math.min(gap, Math.hypot(a.p[1] - b.p[1], a.p[2] - b.p[2])); return gap < Infinity ? Math.max(1, this.reach * 1.35 / gap) : 1; }
  docked(b, s) { return add(b.p, [this.size.tube + s.model.len / 2, 0, 0]); }
  mouth(b, s) { const d = this.docked(b, s); return [Math.max(d[0] + s.model.len * .7, this.spec.front + s.model.len * .6) + 40, d[1], d[2]]; } // past everything that the station holds out in front
  far(b) { this.f ??= this.fan(); return [this.edge(), b.p[1] * this.f, b.p[2] * this.f]; }
  over(p, f) { return [[p[0], f[1], f[2]], f]; }
  edge() { return this.spec.front + this.reach * 2.6 + 120; }
  holdAt(i) { const n = this.size.hold, a = (i + .5) / n * Math.PI * 2, R = Math.max(this.reach * 1.5, ...this.berths.map((b) => Math.hypot(b.p[1], b.p[2]) * (this.f ??= this.fan()) + this.reach * 1.3)); return [this.edge() + this.reach * 1.6, Math.cos(a) * R * (n < 3 ? .8 : 1), Math.sin(a) * R]; }

  fly(ship, dt) {
    const m = ship.move, b = ship.berth; if (!ship.heard) ship.want = ship.asked = null; ship.heard = false; const k = ship.model.mines && ship.state === 'hold' ? HASTE : 1; m.step(dt, ship.top * k, ship.push * k); // a path that it no longer asks for is free
    switch (ship.state) {
      case 'hold': {
        if (!m.still || ship.guest?.close) return; const free = this.berths.filter((q) => !q.ship && q.deck >= q.top - .01 && ship.model.wide <= q.clear).sort((x, y) => x.clear - y.clear)[0];
        if (free && !this.here.some((s) => ['cross', 'turn', 'burn'].includes(s.state) || (s.state === 'back' && s.move.still && this.t - s.out > 40)) && this.empty(ship, ...this.over(m.p, this.far(free)))) { ship.berth = free; free.ship = ship; free.aim = ship.model.shift; ship.state = 'cross'; m.go(...this.over(m.p, this.far(free))); this.say('traffic', `${ship.name} is cleared for berth ${free.id + 1}`); }
        else if (this.t - ship.since > 240) { this.say('traffic', `${ship.name} gives up waiting and leaves`); this.leave(ship); }
        else if (!ship.told) { ship.told = true; this.say('traffic', `${ship.name} waits for a berth`); } return; }
      case 'cross': if (m.still && this.empty(ship, this.mouth(b, ship))) { ship.state = 'approach'; ship.wait0 = -1; m.go(this.mouth(b, ship)); } return;
      case 'approach': if (m.still && this.empty(ship, this.docked(b, ship))) { ship.state = 'dock'; m.go(this.docked(b, ship)); } return;
      case 'dock': if (m.still) { ship.state = 'connect'; this.mark({ kind: 'clamp', p: b.p, r: b.r }); this.say('dock', `${ship.name} docks at berth ${b.id + 1}`); } return;
      case 'connect': if (!b.placed || b.hauls.length && !b.low) return; b.deck = near(b.deck, b.rest, dt * (2 + this.spec.size * 3)); if (b.low) b.line = near(b.line, 1, dt / 7); if (b.line === 1 && b.low) { b.measure(); ship.state = 'work'; ship.until = this.t + this.rand(...ship.wait); ship.calm = 0; } return;
      case 'work': this.trade(ship, b, dt); return;
      case 'release': if (!b.home || b.lids.some((l) => l.on > 0)) return; b.line = near(b.line, 0, dt / 5); if (!b.hauls.length && b.line === 0) b.deck = near(b.deck, b.top, dt * (2 + this.spec.size * 3)); if (b.line === 0 && b.deck === b.top && this.empty(ship, this.mouth(b, ship), this.far(b))) { ship.state = 'back'; m.go(this.mouth(b, ship), this.far(b)); this.say('dock', `${ship.name} casts off with ${this.list(ship.hold)}`); } return;
      case 'back': if (!m.still) ship.out = this.t; if (m.still && !this.here.some((s) => s.state === 'cross') && this.empty(ship, add(m.p, [this.reach * .5, 0, 0]))) ship.state = 'turn'; return; // one ship at a time in the outer zone
      case 'turn': ship.yaw = near(ship.yaw, Math.PI, dt * Math.PI / ship.turn); if (ship.yaw === Math.PI) { ship.state = 'burn'; m.go(add(m.p, [this.reach * .5, 0, 0])); } return;
      case 'burn': if (m.still || len(sub(m.way[0], m.p)) < this.reach * .1) { b.ship = null; this.leave(ship); }
    }
  }
  // a miner works near the port and has no Folder engine: it flies out and it flies in. trail: it is on its way out. It is no guest any more, but one can still see it, and its lane stays closed
  depart(ship) { const v = ship.move.v; ship.trail = true; ship.move.go(add(ship.move.p, [this.reach * AFAR * 1.6, 0, 0])).v = v; }
  trail(ship, dt) { if (ship.yaw < Math.PI) { ship.move.was = ship.move.p; ship.yaw = near(ship.yaw, Math.PI, dt * Math.PI / ship.turn); return; } ship.move.step(dt, ship.top * HASTE, ship.push * HASTE); if (ship.move.still || ship.move.way[0][0] - ship.move.p[0] < this.reach * AFAR * .6) ship.trail = false; }
  leave(ship) { this.people.went += ship.crew; if (ship.guest) ship.guest.back(); ship.saw = Object.fromEntries(Object.keys(GOODS).map((g) => [g, this.price(g) / GOODS[g].base])); for (const g in GOODS) this.book.left[g] += ship.hold[g]; if (ship.model.mines) this.depart(ship); else this.mark({ kind: 'fold', p: [...ship.move.p], r: ship.model.len, way: 'out' }); ship.state = 'away'; ship.berth = null; if (ship.model.mines) this.sail(ship); else ship.back = this.t + this.rand(60, 300); this.here = this.here.filter((s) => s !== ship); }

  // ---- work at a berth
  trade(ship, b, dt) {
    const over = this.t > ship.until, flow = this.size.flow * dt;            // lines: the ship takes fuel and sells water or fuel that it carries
    const fuel = Math.min(flow, ship.room - ship.tank, Math.max(0, this.stock.fuel - this.cap * .1), Math.max(0, ship.cash) / this.price('fuel')); let busy = false;
    if (!over && fuel > 1e-9) { const p = this.price('fuel') * fuel; ship.tank += fuel; ship.cash -= p; this.cash += p; this.stock.fuel -= fuel; this.book.used.fuel += fuel; busy = true; }
    for (const g in GOODS) if (GOODS[g].way === 'line' && ship.hold[g] > 0 && !over) { const n = Math.min(flow, ship.hold[g], this.cap - this.stock[g], this.cash / this.price(g)); if (n > 1e-9 && this.price(g) > GOODS[g].base * ship.least * .8) { const p = this.price(g) * n; ship.hold[g] -= n; if (ship.hold[g] < 1e-6) { this.stock[g] += ship.hold[g]; ship.hold[g] = 0; } this.stock[g] += n; ship.cash += p; this.cash -= p; busy = true; } }
    b.flow = busy;
    for (const w of b.workers) if (!w.job && !over && this.find(ship, b, w)) busy = true;
    busy ||= !b.idle || ship.due > 0; /* it waits for what it has bought */ ship.calm = busy ? 0 : ship.calm + dt;
    if (b.idle && (over || ship.calm > 12)) { ship.state = 'release'; b.recall(); b.flow = false; if (over) this.say('trade', `${ship.name} has waited long enough`); }
  }
  // the next job for a worker: bring a sold load off the ship, or put a bought load on it
  find(ship, b, w) {
    if (!ship.model.cols[w.col]) return false; b.suit(ship, w); const R = b.cargo(w.col), rack = ship.model.kind === 'rack';
    for (const g of Object.keys(GOODS).filter((x) => GOODS[x].way !== 'line' && w.does.includes(this.form(ship, x))).sort((x, y) => (ship.hold[y] - ship.hold[x]) || 0)) {
      const c = rack ? this.top(R, g) : R[0]; if (c && ship.hold[g] >= 1 && !ship.buys.includes(g)) { const q = b.free((x) => !x.load, w); if (q && this.deal(ship, g, 'in')) { const load = this.load(ship, g, 'in', c.tint ? { tint: c.tint } : {}); this.count1++; ship.hold[g]--; q.kept = true; c.busy = rack; return this.send(w, { way: 'in', good: g, slot: q, spot: c, from: b.spot(c), to: q.at, load }, b); } }
      const q = b.free((x) => x.load?.good === g && x.load.way === 'out' && x.load.ship === ship, w), e = rack ? this.low(R) : R[0]; if (q && e) { q.kept = true; e.busy = rack; return this.send(w, { way: 'out', good: g, slot: q, spot: e, from: q.at, to: b.spot(e) }, b); }
    }
    return false;
  }
  send(w, job, b) { w.job = job; w.phase = 'fetch'; w.b = b; w.wait = 0; this.hover(w, job.from); return true; }
  // up, across, and wait over the place. Then down, when the way is free (toil)
  hover(w, z) { w.over = z; w.move.go(...w.b.route(w, z)); }
  toil(b, w, dt) {
    const j = w.job; w.move.step(dt, w.speed, w.push, w.push * .12); if (w.low && w.move.p[1] > b.high(w) * .9 && w.move.p[1] > w.move.was[1]) w.low = null; if (!w.move.still) return; w.last = w.wait; if (w.wait > 0) { w.wait = Math.max(0, w.wait - dt); return; } if (!j) return;
    if (w.over) { const slot = w.over === j.slot.at; if (!slot && b.lip(w.col) != null && (b.lids[w.col]?.on !== 1 || b.lids[w.col].job !== j || b.lids[w.col].shut)) return; /* the door first */ if (slot && (!b.quiet(j.slot) || b.old && b.old !== j.slot.load && b.slots.some((q) => q.load === b.old && b.beside(j.slot, q) && j.slot.col <= q.col))) { w.asks = j.slot; return; } w.asks = null; if (slot) w.low = j.slot; w.move.go(w.over); w.over = null; return; }
    switch (w.phase) {
      case 'fetch': w.phase = 'grab'; w.wait = w.last = w.grab; if (this.r() < w.stuck) { w.wait = w.last += this.rand(6, 16); this.say('trouble', `Berth ${b.id + 1}: a clamp sticks`); } return;
      case 'grab': if (j.way === 'out') { j.load = j.slot.load; j.slot.load = null; j.slot.kept = false; } else { j.spot.good = null; j.spot.busy = false; } w.load = j.load; w.phase = 'carry'; this.hover(w, j.to); return;
      case 'carry': w.phase = 'set'; w.wait = w.last = w.grab; return;
      case 'set': if (j.way === 'in') { j.slot.load = w.load; w.load.since = this.t; j.slot.kept = false; } else { b.ship.hold[j.good]++; b.ship.due--; if (b.ship.model.kind === 'rack') Object.assign(j.spot, { good: j.good, tint: w.load.tint, busy: false }); } w.load = null; w.job = null; w.phase = ''; { const p = w.move.p; if (!b.ship || b.ship.state !== 'work' || this.t > b.ship.until) w.move.go(...(b.ship ? b.route(w, w.home) : []), w.home); else w.move.go([p[0], b.high(w), p[2]]); } return; // never stay down where loads pass
    }
  }
  // ---- loads between the deck and the stores. They go one behind the other, and all in one direction at a time, so they never meet
  store(b, dt) {
    for (const h of b.hauls) if ((h.t += dt) >= h.T) { h.over = true; if (h.way === 'in') this.stock[h.load.good]++; else { h.slot.load = h.load; h.slot.kept = false; } } if (b.hauls.some((h) => h.over)) b.hauls = b.hauls.filter((h) => !h.over);
    // the way of a load ends at a fixed place, so no load starts while the deck goes up or down, and the deck waits for those under way
    if (!b.placed || b.ship?.state === 'connect' && !b.low || b.ship?.state === 'release' && b.deck < b.top || (b.lift -= dt) > 0) return; const s = b.ship, busy = b.hauls[0]?.way, make = (q, load, way) => { const h = { load, way, slot: q, t: 0, T: b.time(q) }; return b.may(h) ? h : null; };
    const backs = b.slots.filter((x) => !x.kept && x.load && (x.load.way === 'in' || x.load.ship !== s || s.state !== 'work')).sort((x, y) => x.load.id - y.load.id), use = s && b.slots.filter((x) => s.model.cols[x.col]), sells = s?.state === 'work' && this.t < s.until - 25 - b.time(b.slots[0]) && use.filter((x) => x.load || x.kept).length <= use.length * .6;
    const wish = sells ? s.buys.filter((x) => this.wants(s, x)).sort((x, y) => this.price(x) / GOODS[x].base - this.price(y) / GOODS[y].base) : [], outs = wish.flatMap((g) => b.slots.filter((x) => !x.kept && !x.load && b.serves(s, x.col, g)).map((q) => [q, g])), back = backs.length, out = outs.length;
    b.old = backs[0]?.load.way === 'in' && this.t - backs[0].load.since > 40 ? backs[0].load : null; // a load that has waited long goes before the workers
    const way = b.old ? 'in' : busy || (back && out ? (b.last === 'in' ? 'out' : 'in') : back ? 'in' : 'out'); if (busy && (b.old ? busy === 'out' : busy === 'in' ? b.run >= 5 && out : b.run >= 2 && back)) return;
    let h = null; if (way === 'in') for (const q of b.old ? backs.slice(0, 1) : backs) { if ((h = make(q, q.load, way))) break; } else for (const [q, g] of outs) { if ((h = make(q, this.load(s, g, 'out', { ship: s, paid: this.price(g) }), way))) break; } if (!h) { if (back || out) b.lift = .5; return; } const q = h.slot;
    if (q.load === b.old) b.old = null; if (way === 'in') { if (q.load.way === 'out') { q.load.ship.cash += q.load.paid; this.cash -= q.load.paid; q.load.ship.due--; } q.load = null; } else { if (!this.deal(s, h.load.good, 'out')) return; this.count1++; this.stock[h.load.good]--; s.due++; q.kept = true; }
    b.hauls.push(h);
    b.run = b.last === way ? b.run + 1 : 1; b.last = way; b.lift = this.size.lift * this.rand(.8, 1.3);
  }
  live(dt) { const w = WORK[this.spec.fleet], k = this.size.pace * dt / 60; for (const g in w.makes) { const n = Math.min(w.makes[g] * k, Math.max(0, this.cap - this.stock[g] - this.coming(g))); this.stock[g] += n; this.book.made[g] += n; } const [town, crew] = TOWN[this.spec.size - 1], c = demand('colony', town, FAST * dt / 86400), h = demand('station', crew, FAST * dt / 86400), eat = {}; for (const g in c) eat[g] = (c[g] + h[g]) / LOAD[g]; // people eat and drink on the colony and a little on the station, never on ships
    for (const g of new Set([...Object.keys(w.uses), ...Object.keys(eat)])) { const n = Math.min(eat[g] ?? w.uses[g] * k, this.stock[g]); this.stock[g] -= n; this.book.used[g] += n; this.cash += n * GOODS[g].base * 1.1; } }

  step(dt = TICK) {
    this.t += dt; for (const b of this.berths) { b.deck0 = b.deck; b.shift0 = b.shift; b.line0 = b.line; b.door0 = b.door; } this.live(dt); this.dig(dt); if ((this.next -= dt) <= 0) { this.next = this.rand(...this.size.next); this.arrive(); }
    for (const s of [...this.here]) this.fly(s, dt); for (const s of this.roster) if (s.trail) this.trail(s, dt);
    for (const s of this.shuttles) s.step(dt);
    for (const b of this.berths) { b.move(dt); for (const w of b.workers) this.toil(b, w, dt); b.doors(dt); this.store(b, dt); this.iris(b, dt); }
  }

  // ---- places for shuttles
  get rim() { return this.size.box.s * 2.25; }                                                     // clear space round a ship. The lane of a hangar lies outside it (see pad)
  space(ship) { return (ship.state === 'turn' || (ship.state === 'back' && ship.move.still) ? ship.model.len * .5 : ship.model.wide) + this.rim; } // to the sides; a ship that turns needs its length
  // how near a point is to the path of a ship: below 1 is inside the room that the ship needs, a cylinder along x that moves along the path
  gap(ship, way, p) {
    const X = ship.model.len * .5 + this.rim + 8, W = this.space(ship), c = ship.move.p; let ax = (c[0] - p[0]) / X, ay = (c[1] - p[1]) / W, az = (c[2] - p[2]) / W, m = Math.max(Math.abs(ax), Math.hypot(ay, az));
    for (const w of way) {
      const bx = (w[0] - p[0]) / X, by = (w[1] - p[1]) / W, bz = (w[2] - p[2]) / W, dx = bx - ax, dy = by - ay, dz = bz - az, g = (t) => { if (t >= 0 && t <= 1) m = Math.min(m, Math.max(Math.abs(ax + dx * t), Math.hypot(ay + dy * t, az + dz * t))); };
      const rr = dy * dy + dz * dz, rd = ay * dy + az * dz, A = dx * dx - rr, B = ax * dx - rd, C = ax * ax - ay * ay - az * az; g(1); if (dx) g(-ax / dx); if (rr) g(-rd / rr); if (Math.abs(A) > 1e-12) { const D = B * B - A * C; if (D >= 0) { const q = Math.sqrt(D); g((-B + q) / A); g((-B - q) / A); } } else if (B) g(-C / 2 / B); ax = bx; ay = by; az = bz; // lowest point of a convex curve: an end, the lowest point of one part, or where both parts are equal
    }
    return m;
  }
  // the iris of a hangar follows its shuttle. Nothing waits for it
  iris(b, dt) { const g = b.guest, z = this.spec.size - 1, on = g && g.state !== 'rest' && len(sub(g.move.p, this.pad(b))) < 30 + SHUTTLE.top[z] * .4 * 4; b.door = near(b.door, on ? 1 : 0, dt / 2.5); }
  empty(ship, ...way) { ship.heard = true; const ok = this.shuttles.every((q) => q.state === 'rest' || q.ready > 0 || this.gap(ship, way, q.move.p) >= 1); ship.asked = ok ? null : ship.asked ?? this.t; ship.want = ok || (this.t - ship.asked) % 80 > 40 ? null : way; return ok; } // want: the path that a waiting ship asks for. After 40 s without success it lets the shuttles go first for 40 s, so they cannot hold each other for ever
  pad(b) { return b.world([SHUTTLE.bay - b.shift, -(b.clear + this.size.box.s * 2.5), 0]); }                 // under the berth, clear of the widest ship that fits
  gate() { return this.spec.front + this.size.tube + this.reach + 60; }                            // the plane past every docked ship
  lift(ship) { return pose(ship).up; }
  hatchOf(ship) { const h = ship.model.crew, c = ship.move.p; return add([c[0] - ship.model.len / 2 + h.a, c[1], c[2]], this.lift(ship), h.u + 4.5); }
  above(ship) { const h = this.hatchOf(ship); return add(h, this.lift(ship), Math.max(30, ship.model.wide + 40 - ship.model.crew.u)); } // clear of the whole ship
  // every person is somewhere: opening + came - went = ashore + in shuttles + on ships
  crowd() { return { in: this.people.open + this.people.came - this.people.went, out: this.ashore + this.shuttles.reduce((n, s) => n + s.aboard, 0) + this.here.reduce((n, s) => n + s.crew, 0) }; }

  // where every load of a good is now. opening + arrived + dug + made = stored + deck + carried + aboard + left + used
  books() {
    const out = {}; for (const g in GOODS) { let deck = 0, carried = 0, aboard = 0; for (const b of this.berths) { for (const q of b.slots) if (q.load?.good === g) deck++; for (const w of b.workers) if (w.load?.good === g || (w.job?.good === g && w.job.way === 'in' && !w.load)) carried++; for (const h of b.hauls) if (h.load.good === g) carried++; } for (const s of this.here) aboard += s.hold[g];
      out[g] = { in: this.open[g] + this.book.arrived[g] + this.book.dug[g] + this.book.made[g], out: this.stock[g] + deck + carried + aboard + this.book.left[g] + this.book.used[g], stored: this.stock[g], deck, carried, aboard }; }
    return out;
  }
}
