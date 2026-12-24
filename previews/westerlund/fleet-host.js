// The damage simulation of a whole fleet, away from the picture. No three.js and no page: it runs in a Worker (fleet-worker.js), or on the page when no Worker is allowed. sim.js and collide.js do the work, unchanged.
// In (take):   { k: 'class', key, spec, bases, hull, box }        what all ships of a class share
//              { k: 'ship', id, key, seed, m, v, t0, phase, own } m: 16 numbers, where the ship is at time t0. v: its speed. phase: 0 to 1, so that the ships do not all step at one moment. own: false when another thread has the damage of this ship
//              { k: 'hit', id, w, r, d, step }                    a weapon goes in at this step. r: 0 to 1 picks the hull cell. The cell is picked here, so a late message never changes the fight: pieces, cells, blasts and fires. Only the way of a flying plate can differ, because a plate sees the broken ships of its own thread and the others as whole
//              { k: 'drop', id }                                  the ship leaves the battle
//              { k: 'clear' }                                     no plate flies any more: a new fight begins
// Out (run):   one packet { f, n, ev } for all steps up to time t. f and n are flat lists, so they move between threads without a copy; give() takes them back. The page reads them with read()
// A ship that nobody has hit has no simulation at all: the page turns its wheels and guns by itself.
import { Sim, STEP, WEAPONS, cleanSpec } from './sim.js';
import { body as rigid, LIMIT } from './collide.js';
import { Solids, LIMITS, leg } from './fx-bounce.js';
import { FRONT, load } from './blast.js';
import { Spill } from './spill.js';
export { STEP };
export const PIECE = 10, POD = 7, RIB = 13, HEAD = 10, SPHERES = 4; // numbers for the ball round all pieces: middle, radius. For one piece: id, turn (4), place (3), power, speed of its fastest corner (m/s). For one pod: place, direction, burn. For one torn frame: cell, matrix (3 x 4)
const HOT = 8, CALM = 3;              // steps after the last break in which each step looks for collisions, and how many steps one look covers after that
LIMITS.reach = 1500; LIMIT.work = 2500;                   // half of what one ship alone may look at in a step: here many ships break together
const RIBS = 40;                    // cells that get torn frames in one step of one ship. The flash hides the wait
const PLATES = 24;                  // flying plates born in one step of one ship
const { min, max, sqrt, floor, sin, PI } = Math; const hypot = (x, y, z) => sqrt(x * x + y * y + z * z);
const dice = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const unit = (a) => { const l = sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const turnBy = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const stepAt = (t, phase) => Math.ceil(t / STEP - phase); // the first step of a ship at or after time t

export class Host {
  constructor() { this.kinds = new Map(); this.ships = new Map(); this.solids = new Solids(); this.pool = []; this.t = 0; this.late = 0; this.from = 0; }
  take(o) {
    if (o.k === 'class') { this.kinds.set(o.key, { ...o, lists: [o.hull] }); return; }
    if (o.k === 'ship') { const K = this.kinds.get(o.key), s = { ...o, K, m0: o.m, m: Float64Array.from(o.m), sim: null, n: 0, at: 0, hits: [], held: null, r: dice(o.seed * 31 + 7), r2: dice(o.seed * 17 + 3), /* for things that depend on which plates fly now: they must not move the numbers of the fires */ walls: [] }; this.ships.set(o.id, s); s.solid = { key: K, lists: () => K.lists, matrix: () => s.m, sim: () => (s.live ? s.sim : null) }; this.solids.add(s.solid); this.move(s, this.t); return; }
    if (o.k === 'clear') { this.solids.clear(); return; }
    const s = this.ships.get(o.id); if (!s) return; if (o.k === 'hit') { s.hits.push(o); if (s.hits.length > 1) s.hits.sort((a, b) => a.step - b.step); } else if (o.k === 'drop') { this.ships.delete(o.id); this.solids.list = this.solids.list.filter((q) => q.matrix !== s.solid.matrix); }
  }
  move(s, t) { for (let k = 0; k < 3; k++) s.m[12 + k] = s.m0[12 + k] + s.v[k] * (t - (s.t0 || 0)); }
  at(t) { for (const s of this.ships.values()) this.move(s, t); this.solids.picture(); } // all ships at the moment of one step, so nothing depends on when the messages come
  give(p) { if (this.pool.length < 6) this.pool.push(p); }
  // the steps up to time t, for at most `limit` ms. Null: nothing happened. more: call it again, there is work left. The limit only splits the work into packets; it never changes what happens
  run(t, limit = Infinity) {
    const end = performance.now() + limit; this.t = t; this.more = false; let p = null; const L = [...this.ships.values()], n = L.length;
    for (let i = 0; i < n; i++) { const s = L[(i + this.from) % n]; if (!s.live) { const h = s.hits[0]; if (!h || (h.step + s.phase) * STEP > t) continue; this.at((h.step + s.phase) * STEP); this.begin(s, h.step); }
      for (let k = 0; (s.n + s.phase) * STEP <= t; k++) { if (performance.now() > end) { this.more = true; this.from = (i + this.from) % n; return p; } if (k > 5) this.late++; p ??= this.packet(); this.at((s.n + s.phase) * STEP); this.step(s, p); } }
    if (!p) this.ready = !this.prepare(L);
    return p;
  }
  // nothing to do: get ONE thing ready that a first hit needs. The balls of a hull near by (one time for each class, up to 130 ms), the simulation of a ship, the code itself. False: all is ready
  prepare(L) { for (const s of L) if (this.solids.ready(s.solid)) return true; for (const s of L) if (!s.sim && s.own !== false) { s.sim = this.fresh(s); return true; } if (this.drilled || !L.length || !this.thread) return false; /* on the page itself it would stop the page for most of a second */ this.drilled = true; this.drill(L[0]); return true; }
  // one time, before the fight: some hits on a ship that nobody sees, so that the browser has compiled this code when the first real hit comes
  drill({ K }) { for (let k = 0; k < 2; k++) { const S = this.fresh({ K, seed: k + 1 }); S.world.solo = false; for (let i = 0; i < 24; i++) { if (i % 8 === 0) { const c = S.main.chunks.values().next().value; if (c?.cells.length) S.hit(S.place(c, c.u.cells[c.cells[c.cells.length >> 1]]), i ? 'torpedo' : 'siege', [0, 0, 1]); } S.step(); S.world?.step(STEP); } } }
  packet() { const b = this.pool.pop(); return { f: b?.f || new Float32Array(1 << 16), n: b?.n || new Int32Array(1 << 15), nf: 0, nn: 0, ev: [] }; }
  room(p, f, n) { if (p.nf + f > p.f.length) { const a = new Float32Array(max(p.f.length * 2, p.nf + f)); a.set(p.f); p.f = a; } if (p.nn + n > p.n.length) { const a = new Int32Array(max(p.n.length * 2, p.nn + n)); a.set(p.n); p.n = a; } }
  fresh(s) { const S = new Sim(cleanSpec(s.K.spec), s.seed); for (const u of S.units) { u.rib = new Uint8Array(u.n); u.mid = null; } return S; }
  begin(s, step) {
    const K = s.K, S = s.sim ??= this.fresh(s); s.live = true; s.n = step; for (const u of S.units) { if (u.w) u.ang = u.w * (step + s.phase) * STEP; } s.held = S.units.map((u) => new Int32Array(u.n).fill(u.id)); s.world = S.world; S.world.solo = false; s.next = step; s.hot = step; s.todo = new Set(); s.out = new Set(); s.fire = 0;
    // the ships near by stand in the space of this one as balls that do not move
    for (const { of, balls } of this.solids.others(s.m, K.box)) { let V = 0; const c = [0, 0, 0]; for (const q of balls) { const v = q.r ** 3; V += v; for (let k = 0; k < 3; k++) c[k] += q.p[k] * v; } const wall = rigid({ balls, m: 1e9, p: c.map((x) => x / V), fixed: true }); S.world.add(wall); s.walls.push({ wall, of, m: [...s.m], n: [...of.matrix()] }); }
  }
  step(s, p) {
    const S = s.sim, K = s.K; if (s.walls.length) s.walls = s.walls.filter((w) => { const a = w.of.matrix(); let off = false; for (let k = 12; k < 15; k++) if (Math.abs(a[k] - w.n[k] - s.m[k] + w.m[k]) > .5) off = true; if (off) S.world?.remove(w.wall); return !off; });
    while (s.hits.length && s.hits[0].step <= s.n) { const h = s.hits.shift(); let c = null; for (const q of S.chunks) if (!q.bit && q.cells.length && (!c || q.cells.length > c.cells.length)) c = q; if (c) S.hit(S.place(c, c.u.cells[c.cells[floor(h.r * c.cells.length)]]), h.w, h.d); }
    S.step(); if (S.fx.length || S.changed.size) s.hot = s.n;
    // Collisions. While things break: in each step. When only pieces drift: one long step in place of CALM short ones, made at its start, so the page knows the way ahead and shows it smoothly
    const move = s.n >= s.next; if (move) { s.span = s.n - s.hot < HOT ? 1 : CALM; s.world.step(s.span * STEP); s.next = s.n + s.span; if (S.changed.size) s.hot = s.n; } s.n++;
    if (move || S.changed.size || S.fx.length) this.write(s, p, S, K, move);
  }
  // step: the moment (the start of this step). span: the places of the pieces are those `span` steps later; 0: no piece has moved since the last message
  write(s, p, S, K, move) {
    let np = 0; for (const c of S.chunks) if (c.cells.length) np++; let pods = 0; for (const q of S.pods) if (q.ok) pods++; this.room(p, SPHERES + np * PIECE + pods * POD + RIBS * 3 * RIB, HEAD); const f = p.f, at = p.nn, nf0 = p.nf; p.nn += HEAD; let o = p.nf + SPHERES;
    // where the pieces are. The place is that of the rest space of the ship, turned by the piece
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (const c of S.chunks) { if (!c.cells.length) continue; const b = c.body; let q = b.q, v; if (c.pre) { q = qmul(b.q, c.pre.q); v = [c.pre.p[0] - b.com[0], c.pre.p[1] - b.com[1], c.pre.p[2] - b.com[2]]; } else if (c.live) { const a = c.u.ang / 2, w = sin(a), h = [c.u.axis[0] * w, c.u.axis[1] * w, c.u.axis[2] * w, Math.cos(a)], g = turnBy(h, c.u.at); q = qmul(b.q, h); v = [c.u.at[0] - g[0] - b.com[0], c.u.at[1] - g[1] - b.com[1], c.u.at[2] - g[2] - b.com[2]]; } else v = [-b.com[0], -b.com[1], -b.com[2]]; v = turnBy(b.q, v); const d = c.on === 0 ? S.t - c.off : -1;
      f[o] = c.id; f[o + 1] = q[0]; f[o + 2] = q[1]; f[o + 3] = q[2]; f[o + 4] = q[3]; f[o + 5] = v[0] + b.p[0]; f[o + 6] = v[1] + b.p[1]; f[o + 7] = v[2] + b.p[2]; f[o + 8] = c.bit ? 0 : d < 0 ? 1 : d < 1.6 ? (1 - d / 1.6) * (sin(d * 41) > -.2 ? 1 : .15) : 0; 
      const m = c.mid || [0, 0, 0], e = turnBy(q, m), R = c.R || K.spec.len, x = e[0] + f[o + 5], y = e[1] + f[o + 6], z = e[2] + f[o + 7]; x0 = min(x0, x - R); y0 = min(y0, y - R); z0 = min(z0, z - R); x1 = max(x1, x + R); y1 = max(y1, y + R); z1 = max(z1, z + R); const g = c.live && !c.pre ? c.u.at : null; /* the wheel turns round its hub */ f[o + 9] = hypot(b.v[0], b.v[1], b.v[2]) + hypot(b.o[0], b.o[1], b.o[2]) * (hypot(x - b.p[0], y - b.p[1], z - b.p[2]) + R) + (g ? Math.abs(c.u.w || 0) * (hypot(m[0] - g[0], m[1] - g[1], m[2] - g[2]) + R) : 0); o += PIECE; }
    f[nf0] = (x0 + x1) / 2; f[nf0 + 1] = (y0 + y1) / 2; f[nf0 + 2] = (z0 + z1) / 2; f[nf0 + 3] = sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2 + (z1 - z0) ** 2) / 2;
    for (const q of S.pods) if (q.ok) { f[o] = q.p[0]; f[o + 1] = q.p[1]; f[o + 2] = q.p[2]; f[o + 3] = q.d[0]; f[o + 4] = q.d[1]; f[o + 5] = q.d[2]; f[o + 6] = q.burn; o += POD; }
    // who holds each cell now: only what changed
    const ev0 = p.ev.length; let cells = 0; if (S.changed.size) { const seen = new Set(); for (const c of S.changed) { seen.add(c.u); s.todo.add(c); } for (const u of seen) { const was = s.held[u.id], own = u.own; for (let i = 0; i < own.length; i++) if (own[i] !== was[i]) { if (p.nn + 2 > p.n.length) this.room(p, 0, 4096); p.n[p.nn++] = K.bases[u.id] + i; p.n[p.nn++] = own[i]; was[i] = own[i]; cells++; } } this.forms(S, S.changed, p.ev, s.id, (s.n - 1 + s.phase) * STEP); this.people(s, S, p.ev, (s.n - 1 + s.phase) * STEP); S.changed.clear(); }
    const before = o; o = this.ribs(s, S, p.f, o); const ribs = (o - before) / RIB, t = (s.n - 1 + s.phase) * STEP;
    p.n[at] = s.id; p.n[at + 1] = s.n - 1; p.n[at + 2] = np; p.n[at + 3] = pods; p.n[at + 4] = cells; p.n[at + 5] = ribs; p.n[at + 6] = ev0; this.events(s, S, K, p.ev, t); p.n[at + 7] = p.ev.length; p.n[at + 8] = move ? s.span : 0; p.n[at + 9] = 0; p.nf = o;
  }
  // who goes out of the ship with this step (spill.js), in the space of the scene. The dice are its own, so the fight stays as it was
  people(s, S, ev, t) {
    s.spill ??= new Spill(S, { seed: s.seed }); const rows = s.spill.scan(S.changed); if (!rows.length) return;
    for (const q of rows) { q.p = this.world(s, q.p); q.v = this.way(s, q.v).map((x, k) => x + s.v[k]); q.spin = this.way(s, q.spin); q.w = this.way(s, q.w).map((x, k) => x + s.v[k]); if (q.hole) q.hole = this.world(s, q.hole); q.t = t + q.t - S.t; q.id = `${s.id}-${q.id}`; q.ship = s.id; }
    ev.push({ k: 'spill', id: s.id, t, rows });
  }
  // the box round each large piece that has changed, in its rest space: how near the camera is to the ship picks its level of detail (fleet-draw.js). An id alone: this is no large piece, or it is gone
  forms(S, list, ev, id, t) { const of = []; for (const c of list) { if (c.bit || !c.cells.length) { of.push([c.id]); continue; } const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], h = c.u.s; for (const i of c.cells) { const e = c.u.cells[i]; for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], e[k] - h); hi[k] = max(hi[k], e[k] + h); } } of.push([c.id, ...lo, ...hi]); } ev.push({ k: 'form', id, t, of }); }
  // torn frames and decks at the open edge (the same law as ribs() in yard.js)
  ribs(s, S, f, o) {
    let left = RIBS; const f1 = (i, z) => { const t = sin(i * 12.9 + z * 78.2) * 43758.5; return t - floor(t); };
    for (const c of s.todo) { const u = c.u; if (!c.bit && u.kind !== 'loose' && u.kind !== 'hab') for (const i of c.cells) { if (u.rib[i]) continue; let x = 0, y = 0, z = 0, open = 0; const e = u.cells[i]; for (const n of u.near[i]) if (u.own[n] !== c.id) { const q = u.cells[n]; x += q[0] - e[0]; y += q[1] - e[1]; z += q[2] - e[2]; open++; } if (!open || x * x + y * y + z * z < 1e-4) continue; if (!left) return o; left--; u.rib[i] = 1;
        if (!u.mid) { u.mid = new Map(); for (let j = 0; j < u.n; j++) { const w = u.mid.get(u.bin[j]) || [0, 0, 0, 0]; for (let k = 0; k < 3; k++) w[k] += u.cells[j][k]; w[3]++; u.mid.set(u.bin[j], w); } }
        const w = u.mid.get(u.bin[i]); let ey = w[1] / w[3] - e[1], ez = w[2] / w[3] - e[2]; const deep = sqrt(ey * ey + ez * ez); if (deep > .01) { ey /= deep; ez /= deep; } let d = unit([x, y, z]); const into = d[1] * ey + d[2] * ez; if (into < 0) d = unit([d[0], d[1] - ey * into, d[2] - ez * into]);
        for (let j = 0; j < 3; j++) { const deck = j === 2, l = u.s * (deck ? .5 : .3 + .45 * f1(i, j)), h = u.s * (deck ? .022 : .04), k = .25 + .5 * f1(i, j + 3), a = unit([d[0], d[1] + ey * k, d[2] + ez * k]), g = min(deep * .5, u.s * (.3 + .3 * f1(i, j + 5))), wz = deck ? u.s * .3 : h;
          // the shortest turn that takes the x axis to a
          const [ax, ay, az] = a, q = 1 / (1 + max(ax, -.9999)), by = [-ay, 1 - ay * ay * q, -ay * az * q], bz = [-az, -ay * az * q, 1 - az * az * q]; f[o] = this.cell(s, u, i); f[o + 1] = ax * l; f[o + 2] = by[0] * h; f[o + 3] = bz[0] * wz; f[o + 4] = e[0] + ax * l * .5; f[o + 5] = ay * l; f[o + 6] = by[1] * h; f[o + 7] = bz[1] * wz; f[o + 8] = e[1] + ey * g + ay * l * .5; f[o + 9] = az * l; f[o + 10] = by[2] * h; f[o + 11] = bz[2] * wz; f[o + 12] = e[2] + ez * g + az * l * .5; o += RIB; } }
      s.todo.delete(c); } return o; }
  cell(s, u, i) { return s.K.bases[u.id] + i; }
  near(S, s, x, y, z) { let b = Infinity, k = -1; for (const u of S.units) for (let i = 0; i < u.n; i++) { const c = u.cells[i], d = (c[0] - x) ** 2 + (c[1] - y) ** 2 + (c[2] - z) ** 2; if (d < b && u.own[i] >= 0 && !S.chunks[u.own[i]].bit) { b = d; k = this.cell(s, u, i); } } return k; }
  world(s, a) { const m = s.m; return [m[0] * a[0] + m[4] * a[1] + m[8] * a[2] + m[12], m[1] * a[0] + m[5] * a[1] + m[9] * a[2] + m[13], m[2] * a[0] + m[6] * a[1] + m[10] * a[2] + m[14]]; }
  way(s, a) { const m = s.m; return [m[0] * a[0] + m[4] * a[1] + m[8] * a[2], m[1] * a[0] + m[5] * a[1] + m[9] * a[2], m[2] * a[0] + m[6] * a[1] + m[10] * a[2]]; }
  ball(r) { const a = r() * 6.2832, z = r() * 2 - 1, s = sqrt(1 - z * z); return [Math.cos(a) * s, z, sin(a) * s]; }
  // what the effects need, in the space of the scene. It is the work of FX.ship (fx-kit.js), without a link to the simulation
  events(s, S, K, ev, t) {
    const r = s.r; let plates = 0;
    for (const e of S.fx) { const P = this.world(s, e.p), v = e.v ? this.way(s, e.v) : null;
      if (e.kind === 'blast') { const M = S.main.p; let d = [(e.p[0] - M[0]) * .3, (e.p[1] - M[1]) * 2, (e.p[2] - M[2]) * 2]; if (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 < 1) d = [0, 1, 0]; d = unit(d); const n = this.way(s, d), jets = []; for (let i = 0; i < (e.line ? 1 : 3); i++) { const a = this.ball(r), c = this.near(S, s, e.p[0] + a[0] * e.r * 1.05, e.p[1] + a[1] * e.r * 1.05, e.p[2] + a[2] * e.r * 1.05); if (c >= 0) jets.push([c, this.way(s, unit([a[0] + d[0] * .8, a[1] + d[1] * .8, a[2] + d[2] * .8]))]); }
        ev.push({ k: 'blast', id: s.id, t, p: P, r: e.r, line: !!e.line, n, jets, rest: e.rest || null }); if (!e.line) this.push(ev, s, S, P, e.r >= 90 ? e.r * .8 : e.r, t); const N = e.line ? 4 : e.r >= 90 ? 40 : min(40, 10 + e.r * .7), R = e.line ? e.r * .55 : e.r >= 90 ? e.r * .8 : e.r; for (let i = 0; i < N && plates < PLATES; i++, plates++) { let c = this.ball(r); if (e.r < 90) c = unit([c[0] + n[0] * .5, c[1] + n[1] * .5, c[2] + n[2] * .5]); const q = R * .35 * r(), w = R * (.12 + r() ** 2.4 * 1.7); this.plate(ev, t, [P[0] + c[0] * q, P[1] + c[1] * q, P[2] + c[2] * q], [c[0] * w, c[1] * w, c[2] * w], R * (.04 + .2 * r() ** 2.6), 2, r); } }
      else { const n = min(10, e.kind === 'debris' ? 3 : 8); for (let i = 0; i < n && plates < PLATES; i++, plates++) { const c = this.ball(r), q = e.r * (.08 + r() ** 2 * .9); this.plate(ev, t, [P[0] + c[0] * e.r * .3, P[1] + c[1] * e.r * .3, P[2] + c[2] * e.r * .3], [c[0] * q + (v?.[0] || 0), c[1] * q + (v?.[1] || 0), c[2] * q + (v?.[2] || 0)], max(.5, e.r * (.03 + .1 * r() ** 3)), 1.35, r); } } }
    S.fx.length = 0;
    if (S.fires.size && S.t - s.fire > .22) { s.fire = S.t; let i = floor(r() * S.fires.size), f = null; for (const q of S.fires.values()) if (!i--) { f = q; break; } const c = f && S.chunks[f.u.own[f.i]]; if (c) { const q = S.place(c, f.u.cells[f.i]), a = this.ball(r), b = unit([(q[0] - c.body.p[0]) * .3, q[1] - c.body.p[1], q[2] - c.body.p[2]]); ev.push({ k: 'fire', id: s.id, t, p: this.world(s, q), n: this.way(s, unit([b[0] + a[0] * .8, b[1] + a[1] * .8, b[2] + a[2] * .8])), s: f.u.s, cell: this.cell(s, f.u, f.i) }); } }
    for (const u of S.units) u.mods.forEach((m, j) => { if (m.out && !s.out.has(m)) { s.out.add(m); ev.push({ k: 'out', id: s.id, t, unit: u.id, mod: j }); } });
    if (S.log.length !== s.said) { s.said = S.log.length; }
  }
  // an explosion takes the plates with it that fly already: the law of Scrap.push (fx-core.js), which cannot be used here because it also draws. cut: from this leg on the way is new
  push(ev, s, S, P, r, t) { const m = s.m, k = m[0] * m[0] + m[1] * m[1] + m[2] * m[2], lit = (q) => { const x = q[0] - m[12], y = q[1] - m[13], z = q[2] - m[14]; return S.front ? S.front.lit([(m[0] * x + m[1] * y + m[2] * z) / k, (m[4] * x + m[5] * y + m[6] * z) / k, (m[8] * x + m[9] * y + m[10] * z) / k]) : 1; }, top = FRONT.gas * 1.4;
    for (const o of this.solids.live) { if (o.legs[0].t > t) continue; /* born later: the ships do not step in the order of time */ const l = leg(o.legs, t), at = (g, u) => g.p.map((x, i) => x + g.v[i] * (u - g.t)), q = at(l, t), n = [q[0] - P[0], q[1] - P[1], q[2] - P[2]], d = sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) + .01, u = t + d / FRONT.speed; if (d > r * FRONT.reach || u >= o.end) continue; const v = top * (1 - Math.exp(-load(d, r, 2) / (.22 * max(.6, o.r)) / top)) * lit(q) * (.6 + s.r2() * .8); if (v < .3) continue;
      const g = leg(o.legs, u), i = o.legs.indexOf(g), p = at(g, u), w = g.v.map((x, j) => x + n[j] / d * v), more = this.solids.fresh++ < LIMITS.picture ? this.solids.path(p, w, o.r, o.end - u) : [{ t: 0, p, v: w }]; o.legs.length = i + 1; for (const x of more) o.legs.push({ ...x, t: x.t + u }); o.legs[i + 1].w = min(14, 1.7 + v * .25 / max(.6, o.r)); ev.push({ k: 'plate', id: o.tag, t, legs: o.legs.map((x) => ({ ...x })), cut: i + 1 }); } }
  // the whole way of a flying plate is known at its birth (fx-bounce.js)
  plate(ev, t, p, v, size, T, r) { const id = this.plates = (this.plates || 0) + 1, q = this.solids.piece(p, v, size * .5, 40, t, id, (o) => ev.push({ k: 'plate', id: o.tag, t, legs: o.legs.map((x) => ({ ...x })) })); ev.push({ k: 'plate', id, t, size, T, look: [r(), r(), r(), r(), r(), r(), r()], legs: q.legs.map((x) => ({ ...x })) }); }
}
export { WEAPONS };
