// The rules of the ship count test, away from the picture (ship-count-worker.js). Pure. Two kinds of ship:
//   Pairs: full ships. Two and two they fight by the rules of the present fight (duel.js), and a captain (duel-mind.js) plans each turn of each ship
//   Flights: far ships in groups of 12. A group has one place, one order and one target; a ship has a shield, a hull and a gun
// Both make lists of numbers for the page: where everything is, and what happened (EV)
import { Duel, RESOLUTION, CASTING, dice } from './duel.js';
import { captain, usual } from './duel-mind.js';
import { startOf } from './duel-ships.js';
import { SECS } from './duel-law.js';
export const RATE = 4.6, TURN = SECS / RATE; // s of the rules in one second of the picture, as in the film (duel-reel.js) · s of the picture for one turn
export const SHIP = 9, EVENT = 5; // numbers for one full ship: place in km (3), nose (3), shield, heat, hull. For one event: what, from, to, two more
export const EV = { slug: 1, light: 2, missile: 3, beam: 4, shield: 5, hull: 6, lost: 7 };
const WAIT = 1.1 * RATE; // s of the rules that a pair waits for its captains. Then the plain order is good enough, so a slow worker never makes the picture easier
const fork = (b, seed) => Object.assign(Object.create(Duel.prototype), b, { log: [], roll: dice(seed), fly: b.fly.map((m) => ({ ...m })), s: b.s.map((s) => ({ ...s, p: [...s.p], v: [...s.v], n: [...s.n], a: [...s.a], armor: { ...s.armor }, mods: s.mods.map((m) => ({ ...m })) })) });

export class Pairs {
  constructor(now = () => 0) { this.now = now; this.pool = []; this.l = []; this.asks = []; this.fresh(); }
  fresh() { this.plans = []; this.late = 0; this.turns = 0; this.shots = 0; }
  // fights from their middle: each one is played 2 to 6 turns ahead by its captains. One step for each captain, so a worker can answer in between
  *prepare(n = 20) {
    for (let i = 0; this.pool.length < n && i < n * 3; i++) { const b = new Duel([RESOLUTION(), CASTING()], { seed: i + 1, at: startOf(i + 1) }); for (let t = 0; t < 2 + i % 5 && !b.over; t++) { const o = []; for (const k of [0, 1]) { o[k] = captain(b, k, { skill: .8 }); yield this.pool.length / n; } b.turn(o); } if (!b.over && b.sees(b.s[0], b.s[1])) this.pool.push(b); }
  }
  // n pairs. Their turns begin spread over the length of one turn, so the captains do not all think at one moment
  set(n, seed = 1) { this.seed = seed * 1000; this.asks = []; this.l = Array.from({ length: n }, (_, i) => { const q = this.start(i, i); for (let t = Math.floor((i * .618034 % 1) * SECS); t > 0 && q.b.tick(); t--); q.b.log.length = 0; return q; }); }
  start(i, of) { const b = fork(this.pool[of % this.pool.length], ++this.seed); b.begin([usual(b, 0), usual(b, 1)]); return { i, b, wait: -1, o: [] }; }
  // one captain plans. false: nobody asks
  think() { const a = this.asks.shift(); if (!a) return false; if (a.q.wait >= 0 && a.q.b === a.b) { const t = this.now(); a.q.o[a.k] = captain(a.b, a.k, { skill: .8 }); this.plans.push(this.now() - t); } return true; }
  // one second of the rules for all pairs. out: a list that takes the events
  tick(out) {
    for (const q of this.l) {
      const b = q.b, a = q.i * 2; if (q.wait >= 0) { const ready = q.o[0] && q.o[1]; if (!ready && q.wait++ < WAIT) continue; if (!ready) { this.late++; this.asks = this.asks.filter((x) => x.q !== q); } b.begin([q.o[0] || usual(b, 0), q.o[1] || usual(b, 1)]); q.wait = -1; q.o = []; this.turns++; }
      const more = b.tick();
      for (const e of b.log) { const me = a + e.k, it = a + 1 - e.k; if (e.kind === 'launch') { this.shots++; out.push(e.what === 'slug' ? EV.slug : e.what === 'light' ? EV.light : EV.missile, me, it, e.secs / RATE, e.what === 'slug' ? (e.gun === 'slug1' ? 1 : 6) : e.n || 3); } else if (e.kind === 'beam') { this.shots++; out.push(EV.beam, me, it, .5, 1); } else if (e.kind === 'hit' && e.bite > 0) out.push(e.held >= e.bite - .01 ? EV.shield : EV.hull, me, it, e.bite, e.what === 'missile' ? 1 : 0); else if (e.kind === 'over' && e.won != null) out.push(EV.lost, a + e.won ^ 1, a + e.won, 0, 0); }
      b.log.length = 0;
      if (b.over) this.l[q.i] = this.start(q.i, q.i + this.seed); else if (!more) { q.wait = 0; for (const k of [0, 1]) this.asks.push({ q, b, k }); }
    }
  }
  places(f = new Float32Array(this.l.length * 2 * SHIP)) { let o = 0; for (const { b } of this.l) for (const s of b.s) { const top = b.shieldTop(s); f[o] = s.p[0]; f[o + 1] = s.p[1]; f[o + 2] = s.p[2]; f[o + 3] = s.n[0]; f[o + 4] = s.n[1]; f[o + 5] = s.n[2]; f[o + 6] = top > 0 ? s.sh / top : 0; f[o + 7] = s.heat / 100; f[o + 8] = Math.max(0, s.hull / s.spec.hull); o += SHIP; } return f; }
}

export const CREW = 12, GROUP = 9; // ships of a group · numbers for one group: place (3), speed (3), nose (3), all in metres of the picture
const NEAR = 15000, BACK = 6, HOLD = 70; // m to the farthest target · s until a lost ship comes back, so the count stays the same · m between two ships of a group
export const EYES = [[-6200, 1700, 5300], [-3100, 330, 1000]]; // where the camera of the test flies (count-scene.js): no group has its place near it
export const slot = (i) => { const r = Math.ceil(i / 2), side = i % 2 ? 1 : -1; return [-r * HOLD * 1.1, (i % 3 - 1) * HOLD * .5, side * r * HOLD]; }; // a wedge behind its first ship
export class Flights {
  set(n, seed = 1) {
    const r = this.r = dice(seed * 77 + 3), G = this.g = Math.floor(n / CREW); this.n = G * CREW; this.t = 0; this.home = new Float32Array(G * 3); this.G = new Float32Array(G * GROUP); this.foe = new Int32Array(G).fill(-1); this.order = new Uint8Array(G); this.next = new Float32Array(G); this.sh = new Float32Array(this.n).fill(20); this.hull = new Float32Array(this.n).fill(30); this.load = new Float32Array(this.n); this.back = new Float32Array(this.n); this.live = new Uint8Array(this.n).fill(1); this.shots = 0;
    // the first groups stand nearest, and more groups never move them: so two counts show the same near ships
    for (let g = 0, k = [0, 0]; g < G; g++) { const side = g % 2 ? 1 : -1; let p; do { const j = k[g % 2]++, a = j * 2.39996 + (side > 0 ? 1 : 0), d = 2400 + 640 * Math.sqrt(j); p = [side * (3300 + (j % 5) * 850 + r() * 400), Math.sin(a) * d * .5, Math.cos(a) * d]; } while (EYES.some((e) => Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) < 3400)); this.home.set(p, g * 3); this.G.set([...this.home.subarray(g * 3, g * 3 + 3), 0, 0, 0, -side, 0, 0], g * GROUP); this.next[g] = r() * 6; } for (let i = 0; i < this.n; i++) this.load[i] = r() * 2.4;
  }
  at(i, o) { const g = Math.floor(i / CREW), q = g * GROUP, G = this.G, [x, y, z] = SLOTS[i % CREW], nx = G[q + 6], ny = G[q + 7], nz = G[q + 8], l = Math.hypot(nx, nz) || 1, rx = -nz / l, rz = nx / l; o[0] = G[q] + nx * x + rx * z; o[1] = G[q + 1] + ny * x + y; o[2] = G[q + 2] + nz * x + rz * z; return o; }
  // dt: s of the picture. out: a list that takes the shots: from, to, 0 miss, 1 shield, 2 hull, 3 lost
  tick(dt, out) {
    this.t += dt; const { G, r, home } = this, N = this.g;
    for (let g = 0; g < N; g++) {
      const q = g * GROUP, side = g % 2; if (this.t > this.next[g]) { this.next[g] = this.t + 4 + r() * 5; let up = 0; for (let i = g * CREW; i < (g + 1) * CREW; i++) up += this.live[i]; this.order[g] = up < 5 ? 3 : Math.floor(r() * 3); /* press, hold, screen, or break off when many are lost */ let best = -1, near = NEAR; for (let k = 0; k < 10; k++) { const f = Math.floor(r() * N); if (f % 2 === side) continue; const d = Math.hypot(G[f * GROUP] - G[q], G[f * GROUP + 1] - G[q + 1], G[f * GROUP + 2] - G[q + 2]); if (d < near) { near = d; best = f; } } this.foe[g] = best; }
      const f = this.foe[g] * GROUP, k = this.order[g]; let x = home[g * 3], y = home[g * 3 + 1], z = home[g * 3 + 2]; const away = side ? 1 : -1; if (k === 0) x -= away * 700; else if (k === 2) z += 500 * (g % 4 < 2 ? 1 : -1); else if (k === 3) x += away * 900;
      for (const [j, w] of [[0, x], [1, y], [2, z]]) { const v = (w - G[q + j]) * .25; G[q + 3 + j] += (Math.max(-160, Math.min(160, v)) - G[q + 3 + j]) * Math.min(1, dt * .8); G[q + j] += G[q + 3 + j] * dt; }
      let nx = -away, ny = 0, nz = 0; if (f >= 0) { nx = G[f] - G[q]; ny = G[f + 1] - G[q + 1]; nz = G[f + 2] - G[q + 2]; } const l = Math.hypot(nx, ny, nz) || 1, e = Math.min(1, dt * .9); G[q + 6] += (nx / l - G[q + 6]) * e; G[q + 7] += (ny / l - G[q + 7]) * e; G[q + 8] += (nz / l - G[q + 8]) * e; const m = Math.hypot(G[q + 6], G[q + 7], G[q + 8]) || 1; G[q + 6] /= m; G[q + 7] /= m; G[q + 8] /= m;
    }
    for (let i = 0; i < this.n; i++) {
      if (!this.live[i]) { if (this.t > this.back[i]) { this.live[i] = 1; this.hull[i] = 30; this.sh[i] = 20; } continue; } this.sh[i] = Math.min(20, this.sh[i] + 1.5 * dt); if ((this.load[i] -= dt) > 0) continue; this.load[i] = 1.6 + r() * 1.6; const g = this.foe[Math.floor(i / CREW)]; if (g < 0) continue; const to = g * CREW + Math.floor(r() * CREW); if (!this.live[to]) continue; this.shots++;
      const a = Math.floor(i / CREW) * GROUP, d = Math.hypot(G[g * GROUP] - G[a], G[g * GROUP + 2] - G[a + 2]); if (r() > .85 * Math.exp(-d / 9000)) { out.push(i, to, 0); continue; } const bite = 8 + r() * 8, held = Math.min(this.sh[to], bite); this.sh[to] -= held; if (held === bite) { out.push(i, to, 1); continue; } this.hull[to] -= bite - held; if (this.hull[to] > 0) { out.push(i, to, 2); continue; } this.live[to] = 0; this.back[to] = this.t + BACK; out.push(i, to, 3);
    }
  }
}
export const SLOTS = Array.from({ length: CREW }, (_, i) => slot(i));
