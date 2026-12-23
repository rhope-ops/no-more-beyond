// The fight of battle.js in a place with rocks. Pure: no drawing, no library.
//
// Places and speeds of the ships are the only state of the motion: S.at [x, z, y] in m (S.y is its third number), S.vel [x, z] and S.vy in m/s. y is the height over the hex plane. How a ship moves in space: field-move.js. `d` and `drift` of battle.js are read from them.
// It joins battle.js only by this subclass. An empty place gives the same fight as Battle (field.test.mjs); if a method changes its name there, that test turns red.
//   const b = new FieldBattle(ships, { at: [[x, z], [x, z]], rocks: [{ balls }], seed, yaw }); b.turn([orders0, orders1]) or, step by step: b.begin(orders); while (b.tock()); b.end();
// More orders than Battle has: go { to: [x, z] or [x, z, y], hard }, burn { dir: [x, z] or [x, z, y], dur }, stop, watch { body }, flee.
import { Battle, TICK, TURN, SHIFT, STORE, plan, slugTime, habit, power, spot, jet, LIGHT as LAW } from './battle.js';
import { HABITS } from './doctrine.js';
import { armed } from './shipdata.js';
import { field, block, world, centre, wear, round, hide, step, clear, cut, middle, shift } from './field.js';
import { hullGap, route, seek, surge, allday, pace, propellant, warmth, tanks } from './field-move.js';
import { sight, sees, remember, signs } from './sight.js';
import { PLACES, FIT, REACT, SLEW, KEEP, SEEK, PATIENT, MOVE, WRECK, COUCH, MINE, SUNLIT } from './field-data.js';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = (v) => Math.hypot(v[0], v[1]), up = (S) => [S.at[0], S.at[1], S.y || 0] /* the place with its height */, LIGHT = new Set(['laser', 'lance', 'beam', 'emp']), turnTo = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export class FieldBattle extends Battle {
  constructor(ships, { at, rocks = [], sheet = null, clouds = [], mines = [], sun = null, knows = [], roll, ...o } = {}) {
    super(ships, at ? { ...o, d: Math.hypot(...sub(at[1], at[0]), (at[1][2] || 0) - (at[0][2] || 0)) } : o); this.rocks = field(rocks, sheet, clouds); this.mines = mines.map((c) => ({ c: [...c], live: true })); this.sun = sun; const [A, B] = this.sides;
    A.at = at ? at[0].slice(0, 2) : [0, 0]; B.at = at ? at[1].slice(0, 2) : [this.d0, 0]; for (const S of this.sides) { S.at[2] = at?.[S.k][2] || 0; Object.defineProperty(S, 'y', { get: () => S.at[2] || 0, set: (y) => { S.at[2] = y; } }); /* one home: S.at is [x, z, y], so a remembered place keeps its height */ S.vy = 0; S.k1 = 1; S.k2 = 1; S.jet = [Math.cos(S.yaw), -Math.sin(S.yaw), 0]; if (at) S.dv *= tanks(S); } if (roll) this.sides.forEach((S, k) => { S.roll = roll[k]; }); A.vel = [0, 0]; B.vel = [this.drift0, 0]; this.n = 0; this.moved = -1; this.placed = !!at;
    for (const S of this.sides) Object.assign(S, { go: null, dir: null, sees: true, ready: -1, watch: null, track: null, flee: 0, shut: new Map() }); for (const k of knows) remember(this, k); for (const S of this.sides) S.sees = sees(this, S.k); for (const S of this.sides) if (S.sees) remember(this, S.k);
  }
  // Battle writes d and drift. Before the places exist it sets the start, and later it writes once in each tick, after the shots have landed: that is the moment at which the ships move
  get d() { if (this.moved == null) return this.d0; const [A, B] = this.sides; return Math.hypot(B.at[0] - A.at[0], B.at[1] - A.at[1], B.y - A.y); }
  set d(v) { if (this.moved == null) this.d0 = v; else if (this.moved !== this.n) { this.moved = this.n; this.move(TICK); } }
  get drift() { if (this.moved == null) return this.drift0; const [A, B] = this.sides, x = B.at[0] - A.at[0], z = B.at[1] - A.at[1], y = B.y - A.y; return (x * (B.vel[0] - A.vel[0]) + z * (B.vel[1] - A.vel[1]) + y * (B.vy - A.vy)) / Math.hypot(x, z, y); }
  set drift(v) { if (this.moved == null) this.drift0 = v; }
  // the direction from ship S to the other one: [x, z, y]
  to(S) { const F = this.sides[1 - S.k], x = F.at[0] - S.at[0], z = F.at[1] - S.at[1], y = F.y - S.y, l = Math.hypot(x, z, y); return [x / l, z / l, y / l]; }

  // ---- motion. engine() of Battle books heat and propellant for each tick in which S.thrust is not 0, and engine() here adds what a hard burn needs. The push has the direction of the burn; only the extra push of a hard burn waits until the jets have turned (jets())
  move(h) {
    const t = this.t; this.t = t - h; const pa = this.pushed(0) * h, pb = this.pushed(1) * h; this.t = t; const [A, B] = this.sides, u = this.to(A); // the drives as they were in this tick
    for (const S of this.sides) { const a = S.k ? pb : pa, q = S.k ? 1 : -1; if (this.rocks.bodies.length && S.thrust && !S.go && !S.flee && S.dv < Math.hypot(S.vel[0], S.vel[1], S.vy) * 1.1 + 10) { S.dir = null; S.thrust = 0; } /* between rocks a pilot keeps propellant to brake */ if (this.rocks.bodies.length && this.ahead(S)) { if (S.go) S.go.brake = true; else { S.go = { stop: true }; S.dir = null; S.thrust = 1; } }
      if (S.go) this.steer(S, a, h); else if (S.dir) { S.vel[0] += S.dir[0] * a; S.vel[1] += S.dir[1] * a; S.vy += S.dir[2] * a; if (t >= S.burnEnd - 1e-9) { S.dir = null; S.thrust = 0; } } else if (a) { S.vel[0] += S.thrust * u[0] * a * q; S.vel[1] += S.thrust * u[1] * a * q; S.vy += S.thrust * u[2] * a * q; } }
    for (const S of this.sides) { const x = S.at[0] + S.vel[0] * h, z = S.at[1] + S.vel[1] * h, y = S.y + S.vy * h; if (this.touch(S, x, y, z)) { S.vel = [0, 0]; S.vy = 0; const w = S.go?.to && !S.go.again && route(this.rocks, S, S.go.to); if (w) { S.go.way = w; S.go.again = true; continue; } /* one more try from here */ S.go = S.dir = null; S.thrust = 0; this.tell('stop', S.k, {}, 'The ship stops before the rock'); } else S.at = [x, z, y]; }
    const d = this.d; if (d < 3000) { const w = this.to(A), m = (3000 - d) / 2 * (1 + 1e-9), c = Math.min(0, this.drift) / 2; for (const [S, q] of [[A, -1], [B, 1]]) { if (!this.touch(S, S.at[0] + w[0] * m * q, S.y + w[2] * m * q, S.at[1] + w[1] * m * q)) { S.at[0] += w[0] * m * q; S.at[1] += w[1] * m * q; S.y += w[2] * m * q; } S.vel[0] -= w[0] * c * q; S.vel[1] -= w[1] * c * q; S.vy -= w[2] * c * q; } } // Battle keeps 3 km between the ships
  }
  pushed(k) { const S = this.sides[k]; return S.thrust && S.dv > 0 ? this.push(S) * S.k1 : 0; }
  // speed up, coast, brake, so that the ship stands still at its goal. On the way it goes past the places of route(). Only a tick with thrust can change the speed
  steer(S, a, h) {
    const g = S.go, w = g.way, p = g.stop ? null : w[0], ex = p ? p[0] - S.at[0] : 0, ez = p ? p[1] - S.at[1] : 0, ey = p ? (p[2] ?? S.y) - S.y : 0, l = Math.hypot(ex, ez, ey), base = this.push(S); if (p && w.length > 1 && l < 45) { w.shift(); return this.steer(S, a, h); }
    const most = base * S.k2, last = !p || w.length < 2, want = g.brake || !p || l <= 1 ? 0 : pace(l, last, base, S.k2, Math.hypot(S.vel[0], S.vel[1], S.vy), S.dv), q = want / (l || 1), cx = ex * q - S.vel[0], cz = ez * q - S.vel[1], cy = ey * q - S.vy, n = Math.hypot(cx, cz, cy); let left = 0;
    if (n <= a) { S.vel[0] += cx; S.vel[1] += cz; S.vy += cy; if (last && l <= 1 || g.stop) { S.vel = [0, 0]; S.vy = 0; S.go = null; S.thrust = 0; return; } } else { if (a) { S.vel[0] += cx / n * a; S.vel[1] += cz / n * a; S.vy += cy / n * a; } left = n - a; }
    g.brake = false; this.jets(S, cx, cz, cy, n, h); S.k1 = S.k3 > 1 && S.lined && left > base * h ? Math.min(S.k3, left / (base * h)) : 1; S.thrust = left > most * h * .5 || left > base * h * .5 || last && l <= 1 || g.stop ? 1 : 0;
  }
  // the jets turn to the direction in which the ship wants to push. There are bells at both ends of the hull, so forward and back are one line. law: angle / turn rate. Only the extra push waits for it
  jets(S, x, z, y, n, h) {
    const J = S.jet, g = S.go; if (!g.hard || n < 1e-6) { S.k2 = S.k3 = 1; S.lined = false; return; } S.k2 = this.hard(S); S.k3 = S.hot && x * S.vel[0] + z * S.vel[1] + y * S.vy < 0 && S.dv > Math.hypot(S.vel[0], S.vel[1], S.vy) * 3 + 20 ? surge(S, this.push(S)) : S.k2; /* a hot ship plans with its usual push, but it may still brake hard */ const c = (J[0] * x + J[1] * z + J[2] * y) / n, a = Math.acos(Math.min(1, Math.abs(c))), m = S.ship.fit.turn * MOVE.swing * (tanks(S) > 1 ? MOVE.quick : 1) * this.agile(S) * h; { S.left = Math.max(0, Math.min(S.left ?? Infinity, a) - m); if (a > .3 && S.left > 0) { S.lined = false; return; } } // it has not turned far enough
    J[0] = x / n; J[1] = z / n; J[2] = y / n; S.left = Infinity; S.lined = true;
  }
  // what a hard burn needs on top of what engine() of Battle books
  extra(S, h) { if (!(S.k1 > 1 && S.thrust && S.dv > 0)) return; const e = this.jetheat(S) * (warmth(S.k1) - 1) * h; S.ins += e; S.T += e / S.C; S.dv = Math.max(0, S.dv - this.push(S) * h * (propellant(S.k1) - 1)); }
  jetheat(S) { return S.drives.reduce((n, p) => n + (this.runs(S, p) ? p.T.heat * p.share : 0), 0) * 1e6 * (this.used(S) > STORE.drives ? .5 : 1); }
  // what a move costs: { time in s, cost in m/s of propellant }. A shadow of the ship flies it with the same steer(), so the page and the fight agree. couch: all people will lie down first
  trip(S, to, hard = false, couch = false) {
    if (!(this.push(S) > 0)) return { time: Infinity, cost: 0 }; const Q = Object.create(S), h = TICK; Object.defineProperty(Q, 'y', { get: () => Q.at[2], set: (y) => { Q.at[2] = y; } });
    Object.assign(Q, { at: up(S), vel: [...S.vel], vy: S.vy, jet: [...S.jet], dv: S.dv, T: S.T, ins: 0, hot: S.hot, k1: 1, k2: 1, left: Infinity, thrust: 1, couched: S.couched || couch, dir: null, go: { to, way: [...(route(this.rocks, S, to) || [to])], hard } }); Q.at[2] = S.y;
    const shed = S.rads.reduce((n, p) => n + (p.ok ? p.T.shed * p.share * (1 - p.hurt) * 1e6 : 0), 0); const up1 = !Q.couched ? Infinity : (S.couched ? S.couchEnd - this.t : COUCH.secs) + (hard ? COUCH.secs : 0); /* as rise() */ let t = 0; for (; t < 300 && Q.go; t += h) { if (t >= up1) Q.couched = false; const a = Q.thrust && Q.dv > 0 ? this.push(Q) * Q.k1 * h : 0; if (Q.thrust && Q.dv > 0) { Q.dv -= this.push(Q) * h; Q.T += this.jetheat(Q) * h / Q.C; this.extra(Q, h); } Q.T = Math.max(Q.T0, Q.T - (S.cold ? (S.cold.p.ok && S.cold.left > 0 ? Q.C * STORE.flow * (Q.T - Q.T0) : 0) : shed * ((Q.T / Q.K) ** 4 - (Q.T0 / Q.K) ** 4)) * h / Q.C) /* law: Stefan and Boltzmann, and at rest the ship keeps its temperature */; Q.hot = Q.hot ? Q.T > Q.Tmax - Q.K * .05 : Q.T > Q.Tmax; if (this.rocks.bodies.length && this.ahead(Q)) Q.go.brake = true; this.steer(Q, a, h); const n = [Q.at[0] + Q.vel[0] * h, Q.at[1] + Q.vel[1] * h, Q.at[2] + Q.vy * h]; if (this.touch(Q, n[0], n[2], n[1])) { Q.vel = [0, 0]; Q.vy = 0; const w = Q.go && !Q.go.again && route(this.rocks, Q, to); if (!w) return { time: t, cost: S.dv - Q.dv, short: Math.hypot(...sub(to, Q.at), (to[2] ?? Q.at[2]) - Q.at[2]) }; Q.go.way = w; Q.go.again = true; continue; } Q.at = n; if (Q.dv <= 0 && Q.go) break; }
    if (Q.go && hard) return { ...this.trip(S, to, false, couch), soft: true }; // it cannot end this way with a hard burn: the pilot takes the usual push
    return { time: Q.go ? Infinity : t, cost: S.dv - Math.max(0, Q.dv) };
  }
  // how many times its usual push a ship can give now: what its people bear, not when it is too hot, and never the propellant that it needs to brake
  hard(S) { return S.hot || S.dv < Math.hypot(S.vel[0], S.vel[1], S.vy) * 3 + 20 ? 1 : surge(S, this.push(S)); }
  // the pilot looks as far as the ship needs to stop. True: it must brake now
  ahead(S) { const v = Math.hypot(S.vel[0], S.vel[1], S.vy); if (v < 3) return false; const a = this.push(S); if (!(a > 0) || !(S.dv > 0)) return false; const m = v / (2 * a) + .5, now = hullGap(this.rocks, S, S.at[0], S.y, S.at[1]); if (now > v * m + MOVE.guard) return false; for (const k of [.25, .5, .75, 1]) { const g = hullGap(this.rocks, S, S.at[0] + S.vel[0] * m * k, S.y + S.vy * m * k, S.at[1] + S.vel[1] * m * k); if (g < MOVE.guard && g < now) return true; } return false; }
  // the whole hull must stay out of the rock. A ship that is already too near may only go away from it
  touch(S, x, y, z) { if (!this.rocks.bodies.length) return false; const g = hullGap(this.rocks, S, x, y, z); return g < MOVE.guard && g < hullGap(this.rocks, S, S.at[0], S.y, S.at[1]); }

  // ---- sight and lines
  canSee(k, m) { return !block(this.rocks, centre(this.sides[k]), this.where(m)); }
  // where a craft or a missile is now: on the straight way, by its own time table
  where(m) { const F = this.sides[1 - m.side], x = Math.min(1, Math.max(0, (this.t - m.t0) / Math.max(.01, m.t1 - m.t0))), o = m.o || centre(this.sides[m.side]); return [o[0] + (F.at[0] - o[0]) * x, o[1] + (F.y - o[1]) * x, o[2] + (F.at[1] - o[2]) * x]; }
  mouth(S, i) { return world(S, S.P[i]?.p || S.ship.citadel); }
  // The line from a part of ship k to a part of the other ship (-1: the citadel). { body, at: m to the place where it stops, a, b }. The rules and the sign on the screen use this one. from, to: other places of the ships, for "what if"
  line3(k, gun, i, from, to) { const S = this.sides[k], F = this.sides[1 - k], a = world(S, S.P[gun]?.p || S.ship.citadel, from || S.at), b = world(F, i < 0 ? F.ship.citadel : F.P[i].p, to || F.at), body = block(this.rocks, a, b); return { body, at: this.rocks.at, a, b }; }
  // what this gun may shoot at now: its own list without the parts that it has no line to. null: it waits
  aimed(S, F, p) {
    if (!S.sees || this.t < S.ready) return null; if (!this.rocks.bodies.length && !this.rocks.sheet && !this.rocks.clouds.length) return p.aim; const list = Array.isArray(p.aim), l = list ? p.aim.filter((i) => i < 0 || F.P[i].ok) : [p.aim]; if (!l.length) l.push(this.target(F, p.aim)); let body = null; const open = l.filter((i) => { const q = this.line3(S.k, p.i, i).body; body ??= q; return !q; });
    if (open.length) { this.free(S, p); return list ? open : open[0]; } if (S.shut.get(p.i) !== body.id) { S.shut.set(p.i, body.id); this.tell('blocked', S.k, { gun: p.i, body: body.id }); } return null;
  }
  free(S, p) { if (S.shut.has(p.i)) { S.shut.delete(p.i); this.tell('blocked', S.k, { gun: p.i, body: null }); } }
  look(S) {
    const now = sees(this, S.k); if (now === S.sees) { if (now) remember(this, S.k); return; } S.sees = now; const F = this.sides[1 - S.k]; if (!now) { this.tell('sight', S.k, { on: false }, null); return; }
    const u = this.to(S), dir = Math.atan2(u[1], u[0]), T = S.track, at = S.watch != null ? this.rocks.bodies.find((q) => q.id === S.watch)?.balls[0].c : T && [T.at[0], T.at[2] || 0, T.at[1]], off = at ? turnTo(dir, Math.atan2(at[2] - S.at[1], at[0] - S.at[0])) : 1.5; // the guns point to the place where the crew waits for the ship
    S.ready = this.t + REACT * (1.7 - this.wit(S)) + Math.max(0, off - .03) / SLEW; if (S.watch != null) { const l = F.P.filter((p) => p.ok && p.kind !== 'none').sort((x, y) => (y.arm ? y.mw : 0) - (x.arm ? x.mw : 0)).map((p) => p.i); for (const p of S.guns) if (p.aim == null && p.arm !== 'beam') p.aim = l; S.watch = null; }
    remember(this, S.k); this.tell('sight', S.k, { on: true, ready: S.ready }, null);
  }

  // ---- orders
  obey(S, o) {
    const no = (why) => this.tell('order', S.k, { do: o.do, failed: true, blind: true }, why);
    if (o.do === 'go' || o.do === 'stop' || o.do === 'burn') S.flee = 0; // a captain can change the mind
    switch (o.do) {
      case 'fire': if (!S.sees && !S.track) return void no('No target: nobody has seen the other ship'); if (S.sees && (HEAT.has(o.arm) || HEAT.has(S.P[o.gun]?.arm))) S.cut = null; /* a target is worth more than a wreck */ return super.obey(S, o); // with a last place the guns point there and wait for a line
      case 'missiles': case 'board': if (!S.sees && !(S.track && this.t - S.track.t < KEEP)) return void no('No target for the missiles'); if (S.couched && o.do === 'missiles') { const count = (f) => S.P.reduce((n, p) => n + (p.kind === 'missiles' && p.ok && f(p) ? p.stock : 0), 0), now = count((p) => p.run !== 'inter'), later = Math.min(count((p) => p.run === 'inter'), (o.n ?? Infinity) - now); if (later > 0) { (S.held0 ??= []).push({ ...o, ...(o.n != null && { n: later }) }); this.tell('order', S.k, { do: 'missiles', wait: true }, 'The missiles wait until the crew is back at the launchers'); } if (!now) return; return super.obey(S, { ...o, n: Math.min(o.n ?? now, now) }); } return super.obey(S, o);
      case 'go': S.go = { to: [...o.to], way: route(this.rocks, S, o.to) || [o.to], hard: !!o.hard && !this.trip(S, o.to, true).soft }; S.dir = null; S.thrust = 1; S.k1 = 1; S.left = Infinity; this.tell('order', S.k, { do: 'go', to: S.go.to, ...(o.hard && { hard: true }), ...(S.go.way.length > 1 && { by: S.go.way[0] }) }); return;
      case 'stop': S.go = { stop: true }; S.dir = null; S.thrust = 1; return;
      case 'watch': S.watch = o.body; S.track = null; for (const p of S.guns) p.aim = null; this.tell('order', S.k, { do: 'watch', body: o.body }); return;
      case 'cut': S.cut = this.rocks.bodies.some((q) => q.id === o.body && q.thin && !q.piece && q.balls.length > 1) ? o.body : null; this.tell('order', S.k, { do: 'cut', body: o.body, ...(S.cut == null && { failed: true }) }); return;
      case 'couches': if (this.t < (S.couchEnd ?? -99) + (S.couchEnd ? COUCH.rest : 0)) return void this.tell('order', S.k, { do: 'couches', failed: true }, 'The crew must rest first'); S.couched = true; S.couchEnd = this.t + COUCH.secs; this.tell('order', S.k, { do: 'couches' }, 'All people lie down in their couches'); return;
      case 'flee': S.go = S.dir = null; return super.obey(S, o);
      case 'burn': S.go = null; S.dir = null; if (o.dir) { const l = Math.hypot(...o.dir); S.dir = [o.dir[0] / l, o.dir[1] / l, (o.dir[2] || 0) / l]; S.k1 = 1; S.burnEnd = this.t + (o.dur ?? 99); S.thrust = 1; this.tell('order', S.k, { do: 'burn', dir: S.dir }); return; }
    } return super.obey(S, o);
  }
  // a gun without a line keeps its charge and waits, and a beam goes out. The base class then sees a gun with no target
  engine(S, h) { const F = this.sides[1 - S.k], was = []; for (const p of S.guns) if (p.aim != null || S.cut != null && HEAT.has(p.arm)) { was.push([p, p.aim]); p.aim = S.couched && p.run === 'inter' ? null : S.cut != null && HEAT.has(p.arm) ? -1 : this.aimed(S, F, p); } const yaw = S.yaw, roll = S.roll, turns = S.want != null, rocks = this.rocks.bodies.length, near = rocks ? hullGap(this.rocks, S, S.at[0], S.y, S.at[1]) : 0; super.engine(S, h); for (const [p, a] of was) p.aim = a;
    if (rocks && (S.yaw !== yaw || S.roll !== roll)) { const g = hullGap(this.rocks, S, S.at[0], S.y, S.at[1]); if (g < MOVE.guard && g < near) { S.yaw = yaw; S.roll = roll; S.want = null; } } if (rocks && turns && S.want == null && S.go?.to) S.go.way = route(this.rocks, S, S.go.to) || S.go.way; // it does not turn into a rock, and after a turn the hull needs another way
    if (S.couched) S.most = Math.max(S.most || 0, S.thrust ? this.push(S) * S.k1 : 0); if (!S.go) S.k1 = 1; this.extra(S, h); }
  shine(S, F, p, J, h) { if (S.cut != null && HEAT.has(p.arm)) return this.slice(S, p, J); const at = this.target(F, p.aim), l = this.line3(S.k, p.i, at); if (!S.sees || l.body) { if (l.body && p.arm !== 'beam' && p.arm !== 'emp') wear(l.body, J); return this.dark(S, p); } return super.shine(S, F, p, this.rocks.veil ? J * Math.exp(-this.rocks.veil) : J, h); }
  send(S, o) {
    const T = S.track, steers = o.kind !== 'slug'; if (!S.sees && !(steers && T && this.t - T.t < KEEP) || !steers && this.line3(S.k, o.from, o.at).body) return null; const F = this.sides[1 - S.k], m = super.send(S, o); if (!m) return m;
    m.o = this.mouth(S, o.from); m.goal = S.sees ? null : [...T.at]; m.lead = [F.at[0] + F.vel[0] * (m.t1 - m.t0), F.at[1] + F.vel[1] * (m.t1 - m.t0), F.y + F.vy * (m.t1 - m.t0)]; return m;
  }
  los(S) { if (this.way) return this.way; const F = this.sides[1 - S.k], u = this.to(F); return inRest(S, [u[0], u[2], u[1]]); }
  // flak shoots only at what it sees, so a rock near the ship takes time from it
  flak(S, h) { if (!this.rocks.bodies.length || !this.fly.length) return super.flak(S, h); const all = this.fly; this.fly = all.filter((m) => m.side === S.k || m.kind === 'slug' || this.canSee(S.k, m)); super.flak(S, h); this.fly = all; }
  land(m) {
    const S = this.sides[1 - m.side], at = m.at < 0 ? S.ship.citadel : S.P[m.at].p, b = world(S, at), stone = (q, J) => { wear(q, J); this.tell('rock', S.k, { id: m.id, what: m.kind, body: q.id, p: [m.o[0] + (b[0] - m.o[0]) * this.rocks.at / len3(m.o, b), m.o[1] + (b[1] - m.o[1]) * this.rocks.at / len3(m.o, b), m.o[2] + (b[2] - m.o[2]) * this.rocks.at / len3(m.o, b)] }); };
    if (m.kind === 'slug') { const q = block(this.rocks, m.o, b, 'slug'); if (q) return void stone(q, m.J); const x = S.at[0] - m.lead[0], z = S.at[1] - m.lead[1], y = S.y - m.lead[2], u = this.to(S), side = Math.hypot(x * u[1] - z * u[0], x * u[2] - y * u[0], z * u[2] - y * u[1]); if (side > SHIFT.divert) return void this.tell('miss', S.k, { id: m.id, what: 'slug', by: 'move', away: side }); return super.land(m); } // law: the slug flies straight to where the ship was going to be
    if (m.kind !== 'missile') return super.land(m); // cutters, rams and pods are slow, and they steer all the way: they go round
    if (m.goal && Math.hypot(...sub(S.at, m.goal), S.y - (m.goal[2] || 0)) > SEEK * 3) return void this.tell('miss', S.k, { id: m.id, what: 'missile', by: 'lost' }); const from = round(this.rocks, m.o, b); if (!from) { const q = block(this.rocks, m.o, b, 'missile'); return void stone(q, 1e8); }
    if (from !== m.o) { const d = [b[0] - from[0], b[1] - from[1], b[2] - from[2]], l = Math.hypot(...d); this.way = inRest(S, d.map((x) => x / l)); m.bend = from; } super.land(m); this.way = null;
  }

  // ---- the turn in small steps, for a film that runs at the same time
  begin(orders = [[], []]) { this.t0 = this.t; this.from = this.log.length; this.frames = []; for (const k of [0, 1]) this.take(k, orders[k]); if (this.record) this.frames.push(this.frame()); this.left = Math.round(TURN / TICK); }
  tock() { if (this.left <= 0 || this.over) return false; this.left--; this.tick(); return this.left > 0 && !this.over; }
  end() { this.turns++; this.field(); return { t0: this.t0, t1: this.t, events: this.log.slice(this.from), frames: this.frames, over: this.over, state: this.state() }; }
  // light on a wreck: the lines of all guns end at its middle
  slice(S, p, J) {
    const q = this.rocks.bodies.find((x) => x.id === S.cut); this.dark(S, p); if (!q || q.balls.length < 2) { S.cut = null; return; } const a = world(S, p.p), m = middle(q), hit = block(this.rocks, a, m); if (hit && hit !== q) return; p.slice = q.id; p.sliced = this.t;
    if (cut(this.rocks, q, J, spot(len3(a, m)), LAW.boil)) { S.cut = null; this.tell('cut', S.k, { body: q.id }, `${q.name.slice(0, -2)} breaks in two`); }
  }
  // cover that moves: the halves of a wreck, and large pieces that broke off a ship. A piece is where the hull model has it, so the picture and the rule agree
  loose(h) {
    for (const q of this.rocks.bodies) if (q.v && !q.piece) { const [x, y, z] = q.v; shift(q, x * h, y * h, z * h); for (const S of this.sides) if (hullGap(this.rocks, S, S.at[0], S.y, S.at[1]) < MOVE.guard) { shift(q, -x * h, -y * h, -z * h); q.v = null; break; } }
    if (this.n % 5) return; for (const S of this.sides) { const M = S.sim; if (!M || M.bodies.length < 2) continue; for (const b of M.bodies) { if (b === M.main || !b.chunks.size || b.m < M.whole * WRECK.piece) continue; const id = `piece ${S.k} ${b.id}`; let q = this.rocks.bodies.find((x) => x.id === id); const at = world(S, b.p);
      if (!q) { const r = b.R * .6; if (hullGap({ bodies: [{ balls: [{ c: at, r }] }] }, S, S.at[0], S.y, S.at[1]) < MOVE.guard + 5) continue; /* still part of the wreckage at the hull */ q = { id, name: 'A piece of a ship', kelvin: 300, thin: true, piece: true, own: S.k, dep: null, balls: [{ c: at, r, r0: r }], bound: { c: [...at], r } }; this.rocks.bodies.push(q); this.tell('piece', S.k, { body: id }); }
      else { const c = q.balls[0].c; shift(q, at[0] - c[0], at[1] - c[1], at[2] - c[2]); for (const T of this.sides) if (hullGap({ bodies: [{ balls: q.balls }] }, T, T.at[0], T.y, T.at[1]) < 0) { this.rocks.bodies.splice(this.rocks.bodies.indexOf(q), 1); break; } /* it lies at a hull again */ } } }
  }
  // the end of the time in the couches. A burn above the usual limit hurts some people, more when they are tired
  rise(S) { if (!S.couched || this.t < S.couchEnd || S.go?.hard && this.t < S.couchEnd + COUCH.secs) return; /* nobody gets up while the ship still brakes hard */ S.couched = false; S.couchEnd = this.t; if (S.held0?.length) { const l = S.held0; S.held0 = null; S.orders.unshift(...l.map((o) => ({ ...o, t: this.t }))); } const x = (S.most || 0) / 9.81 / allday(S), f = S.most > 0 ? COUCH.hurt.base * 10 * x * x + COUCH.hurt.tired * (S.lain || 0) : 0; S.lain = (S.lain || 0) + 1; S.most = 0; let n = 0; if (f > 0 && x > MOVE.work) for (const m of S.crew) if (m.state === 'fit' && this.r() < f) { m.state = 'hurt'; n++; } this.tell('order', S.k, { do: 'stations', hurt: n }, `Back to the stations${n ? `. The burn hurt ${n} ${n === 1 ? 'person' : 'people'}` : ''}`); }
  runs(S, p) { return !(S.couched && p.kind === 'missiles' && p.run === 'inter') && super.runs(S, p); } // nobody stands at the launchers
  mend(S, dt) { return S.couched ? [] : super.mend(S, dt); }
  // mines hear a burn
  hear() { for (const q of this.mines) { if (!q.live) continue; for (const S of this.sides) { if (!S.thrust || !(S.dv > 0) || this.pushed(S.k) <= 0) continue; const g = hullGap({ bodies: [{ balls: [{ c: q.c, r: 0 }] }] }, S, S.at[0], S.y, S.at[1]); if (g > MINE.wake) continue; q.live = false; const near = S.P.reduce((b, p) => { if (p.kind === 'none' || !p.ok) return b; const d = len3(world(S, p.p), q.c); return d < b[1] ? [p.i, d] : b; }, [-1, Infinity]); this.tell('mine', S.k, { at: [...q.c] }, 'A mine wakes'); for (let i = 0; i < MINE.like; i++) { const m = { id: ++this.ids, side: 1 - S.k, kind: 'missile', mine: true, from: -1, at: near[0], t0: this.t, t1: this.t + g / MINE.speed + 1 + i * .05, c: 0, o: [...q.c], goal: null, lead: null }; this.fly.push(m); this.tell('launch', m.side, { id: m.id, what: 'missile', from: -1, at: m.at, t1: m.t1, o: m.o, mine: true }); } break; } } }
  // law: heat = flux x lit side of the hull x share that it takes up. A rock between the ship and the sun gives shade
  shine0(h) { const D = this.sun.dir; for (const S of this.sides) { const a = centre(S); S.lit = !block(this.rocks, a, [a[0] + D[0] * 3e4, a[1] + D[1] * 3e4, a[2] + D[2] * 3e4], 'missile'); if (!S.lit) continue; const e = this.sun.flux * S.ship.len * S.ship.len / 9 * SUNLIT * h; S.ins += e; S.T += e / S.C; } }
  tick() { this.loose(TICK); if (this.mines.length && this.n % 2 === 0) this.hear(); if (this.sun) this.shine0(TICK); for (const S of this.sides) this.rise(S); for (const S of this.sides) if (this.n % (S.sees ? 5 : 2) === 0) this.look(S); super.tick(); }
  frame() { const f = super.frame(); f.s.forEach((s, k) => { const S = this.sides[k]; s.at = [...S.at]; s.y = S.y; s.sees = S.sees; }); return f; }
}
const HEAT = new Set(['laser', 'lance']);
const len3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1;
const inRest = (S, v) => { const c = Math.cos(S.yaw), s = Math.sin(S.yaw), x = c * v[0] - s * v[2], z = s * v[0] + c * v[2], a = Math.cos(S.roll), b = Math.sin(S.roll); return [x, a * v[1] + b * z, -b * v[1] + a * z]; };
export { LIGHT, slugTime };

// the ships of one version with their arms. hulls: id -> plain ship data (shipdata.js)
// a place: the name of one in field-data.js, or a place itself (field-make.js)
export const placeOf = (id) => (typeof id === 'string' ? PLACES[id] : id);
export const outfit = (id, hulls) => placeOf(id).ready /* a fight of the world: its ships are finished (play-world.js) */ ?? placeOf(id).ships.map((s, k) => { const P = placeOf(id), q = hulls[s], H = HABITS[q.fleet]; if (s === 'own') return q; if (k) return armed(q, P.mass ? { ...H, mass: P.mass } : H); const { mass, ...fit } = { ...FIT, ...P.fit }; return armed(q, { ...H, mass, fit: { ...H.fit, ...fit } }); });
// where both ships start. The first game (the seed of the place) has the distance of the place; later ones vary it (vary in field-data.js). Who counts trials for one fight on the screen gives match() the `at` of that fight
export const start = (id, seed) => { const L = placeOf(id); if (!L.vary || seed == null || seed === L.seed) return L.at; let x = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); const far = 1 + L.vary * (((x ^ (x >>> 15)) >>> 0) / 2 ** 31 - 1); return [L.at[0], L.at[1].map((q, i) => (L.at[0][i] || 0) + (q - (L.at[0][i] || 0)) * far)]; };
// style: a plan for the player's crew. Without it the crew plays the good plan of the place (plan in field-data.js). null: a person plays
// The fight of one version: the place, two ships, and for each turn first the plan of the other captain, then the plan of the player's own crew. The page and the hand trials use this one
export function match(id, ships, { seed, style, see, flat = false, still = false, ...o } = {}) { // flat, still: for tests. flat: nobody uses height, 0 or 1: that side does not. still: the own ship uses no cover
  const L = placeOf(id), at = o.at ?? start(id, seed), dx = at[1][0] - L.at[1][0], dz = at[1][1] - L.at[1][1], rocks = L.made && (dx || dz) ? L.rocks.map((q) => (q.balls[0][0] > L.at[1][0] / 2 ? { ...q, balls: q.balls.map(([x, y, z, r]) => [x + dx, y, z + dz, r]) } : q)) : L.rocks /* in a made field the cover of the enemy goes with it when the distance changes */, b = new FieldBattle(ships, { seed: seed ?? L.seed, yaw: L.yaw, roll: [.12, -.1], rocks, sheet: L.sheet, clouds: L.clouds, mines: L.mines, sun: L.sun, knows: L.enemy.knows ? [1] : [], ...(L.jump && { leave: L.jump[0], bare: L.jump[1] }), skill: [.7, .6], ...o, at }), D = ships.map((s) => habit(HABITS[s.fleet], b.r)); b.lay = { L, dx, dz };
  return { id, place: L, b, D, enemy: null, next() { this.enemy = captain(b, 1, { ...L.enemy, flat: flat === true || flat === 1, style: L.enemy.style === 'habit' ? D[1] : L.enemy.style }).orders; const own = style === null ? { v: (see || ((x) => x))(sight(b, 0, this.enemy), b), orders: [] } /* a player: nobody plans for this side */ : captain(b, 0, { ...(style ? { style, cover: L.rocks.length && !still ? 'peek' : null } : { style: 'full', ...L.plan }), ...(still && { cover: null }), flat: flat === true || flat === 0, see }, this.enemy); this.view = own.v; this.own = own.orders; return this; } };
}

// ---- the captain: plan() of battle.js with what this side knows, then what the place asks for. Call it once for each side and turn: plan() writes into the memory of its own ship
// o: { style: a plan of battle.js, cover: 'peek' | 'ambush' | nothing, wait: turns that an ambush stays still, gives: it leaves when it can only wait, see: what this side does not know leaves the view (Eyes in play-plan.js). A player decides that alone }
export function captain(b, k, { style, cover, wait = 0, gives = false, flat = false, see = (v) => v } = {}, leaks = null) {
  const S = b.sides[k], v = see(sight(b, k, leaks), b); let l = plan(v, style, b.mind[k]); if (k && b.placed) l = l.map((o) => (o.do === 'turn' ? { ...o, yaw: Math.PI - o.yaw } : o)); /* plan() counts the angle from +x, and for side 1 the enemy is at -x */
  if (v.seen !== 'now') l = l.filter((o) => (o.do !== 'missiles' || cover !== 'ambush' && v.seen === 'memory' && v.age + (o.t || 0) < KEEP) && o.do !== 'board' && (o.do !== 'fire' || v.seen === 'memory')); l = l.filter((o) => !Array.isArray(o.at) || o.at.length);
  if (k && S.flee) return { v, orders: l.filter((o) => o.do !== 'burn') }; // it runs, and it does not change its mind
  if (cover) l = shelter(b, k, v, l, { cover, wait, gives, flat }); return { v, orders: l.sort((x, y) => (x.t || 0) - (y.t || 0)) };
}
// where the other ship is, as far as this side knows: [x, z, y], or null. A rock that is too warm says more than an old place
export function where(b, k, v) { const S = b.sides[k], w = v.seen === 'now' ? null : signs(b, k)[0]; if (v.seen === 'now') S.guess = null; else if (w) { const o = b.rocks.bodies.find((q) => q.id === w.body).balls[0]; S.guess = o.r > 1000 ? { c: w.p, r: 1 } /* a moon: the warm place on it says more than its middle */ : o; } const g = S.guess, R = b.rocks.sheet, p = v.place; if (g && R && p && (g.c[1] - R.y) * ((p[2] || 0) - R.y) < 0) { S.guess = null; return p; } /* the last look says on which side of the ring it is */ return g ? [g.c[0], g.c[2], g.c[1]] : v.place; }
// what the rocks, the wrecks and the ring do for one ship: it adds the moves to a list of orders. The captains of both sides and the crew without a captain (play-choice.js) use it. calm: this crew only hides when it is in need, and never burns hard
// does it help to come out now? The estimate of the captain, from what this side knows: the seconds until each shield is full if both ships shoot. A ship that would lose this race stays behind the rock until its shield, its guns and its heat are ready; then it does not get better by waiting (sample: 1.2, and 3 turns at most)
export function worth(b, S, v) {
  const e = v.foe.shield, cap = b.cap(S), mine = power(S) * 1e6, theirs = v.foe.parts.reduce((n, p) => n + (p.ok && p.arm && p.arm !== 'beam' && p.arm !== 'emp' ? p.mw * (1 - p.hurt) : 0), 0) * 1e6, race = (store, w, cool) => (w > cool ? store / (w - cool) : Infinity), a = race(e.has ? Math.max(0, e.cap - e.Q) : 0, mine, e.cool || 0), z = race(Math.max(0, cap - S.Q), theirs, b.cool(S));
  const rails = S.guns.filter((p) => p.ok && p.need), ready = S.Q < cap * .1 && !S.hot && S.T < S.T0 + (S.Tmax - S.T0) * .3 && rails.every((p) => p.cap >= p.need * .9); S.held = ready || a <= z * 1.2 ? 0 : (S.held || 0) + 1; return !S.held || S.held > 3;
}
export function shelter(b, k, v, l, { cover = 'peek', wait = 0, gives = false, flat = false, calm = false } = {}) {
  const S = b.sides[k], R = b.rocks, place = where(b, k, v); if (!place || !R.bodies.length && !R.sheet && !R.clouds.length) return l;
  const g = S.guess, near = g ? g.r * 1.6 : 0, f = [S.at[0] - place[0], S.y - (place[2] || 0), S.at[1] - place[1]], n = Math.hypot(...f) || 1, from = [place[0] + f[0] / n * near, (place[2] || 0) + f[1] / n * near, place[1] + f[2] / n * near], alive = v.foe.parts.some((p) => p.ok && p.arm), hidden = v.seen !== 'now', weak = S.shields.length > 0 && !S.on && S.why !== 'order' || S.hot, e = v.foe.shield, even = !hidden && e.has && (!e.on || e.Q > e.cap * .3) && !S.hot /* their shield is off or fills too: who hides now lets it cool */, o = { flat, close: v.foe.parts.some((p) => p.ok && p.kind === 'missiles') };
  const rest = () => { l = l.filter((q) => q.do !== 'burn'); }, go = (to, hard) => { if (to && Math.hypot(to[0] - S.at[0], to[1] - S.at[1], (to[2] ?? S.y) - S.y) > 30) { rest(); l.unshift({ t: 0, do: 'go', to, ...(hard && !calm && b.trip(S, to, true).cost < S.dv * .4 && { hard: true }) }); } };
  if (cover === 'ambush' && b.turns < wait) { rest(); return l.filter((q) => q.do !== 'missiles'); } // silent and cold
  S.waits = weak && hidden ? (S.waits || 0) + 1 : 0; if (gives && S.waits > PATIENT && !S.party.n && !b.stuck(S)) return [{ t: 0, do: 'flee' }, ...l.filter((q) => q.do !== 'burn')]; // it does not get cold any more: a longer wait helps only the other ship
  const fly = v.missiles.filter((m) => m.kind === 'missile' && m.eta < 14); if (fly.length > 5) S.under = Math.max(S.under || 0, b.t + fly.at(-1).eta); // a salvo: a missile comes round a rock that is far from the ship, but not round one that is close
  if (b.t < (S.under || 0) && !calm) { if (!hidden && !S.go) go(hide(R, S, from, o), true); else if (hidden) rest(); if (hidden || S.go) return l; }
  if (weak && alive && !even) { if (!hidden && !S.go) go(hide(R, S, from, o), true); else rest(); return l; } if (calm && !hidden) return l;
  { const q = hidden && S.cut == null && S.guns.some((p) => p.ok && HEAT.has(p.arm)) && !calm ? block(R, centre(S), [place[0], place[2] || 0, place[1]]) : null; if (q?.thin && !q.piece && q.balls.length > 1) l.unshift({ t: 0, do: 'cut', body: q.id }); } // light opens the wreck that hides the other ship
  if (hidden) { S.lost = (S.lost || 0) + 1; if (S.go) { /* it moves already */ } else if (!calm && !worth(b, S, v)) { rest(); if (S.thrust || Math.hypot(S.vel[0], S.vel[1], S.vy) > 1) l.unshift({ t: 0, do: 'stop' }); } /* it waits, and it does not drift */ else if (S.lost > 2) { S.lost = 0; S.guess = null; /* nobody was there */ const r = [-f[2] / n * 700, f[0] / n * 700], q = b.turns % 2 ? 1 : -1, eye = [place[0] + r[0] * q, place[2] || 0, place[1] + r[1] * q]; go(seek(R, S, clear(R, S, eye), { far: 1800, flat })); } else go(step(R, S, from, o), !S.hot); } else S.lost = S.held = 0; return l;
}

// ---- the entrance for the world (game-*.js): one fight in a field of makeField() or a place by name. By hand: f.next(), then f.b.turn([orders, f.enemy]). auto: autoOrders(f.b) of play-choice.js gives the orders. One seed gives one fight
export const fightIn = (field, ships, { seed, skill, see } = {}) => match(field, ships, { seed, style: null, sims: false, ...(skill && { skill }), ...(see && { see }) });
// what lies in this place after the fight, as plain data for content.left of the next makeField(). It is the whole list, old things too: wrecks, pieces, wrecks that light cut, and rocks that lost mass. A ship that was taken or got away is no wreck
const GONE = new Set(['leaves', 'breaks off', 'capture']);
export function after(b) {
  const left = [], r = Math.round, { L = null, dx = 0, dz = 0 } = b.lay || {}, half = L?.made ? L.at[1][0] / 2 : Infinity, home = ([x, y, z]) => (x - dx > half ? [x - dx, y, z - dz] : [x, y, z]).map(r), balls = (q) => q.balls.map((o) => [...home(o.c), r(o.r)]); // home: as in the layout. A fight at another distance moves the side of the enemy, and the next one moves it again
  for (const S of b.sides) { const l = S.P.filter((p) => p.kind !== 'none'); if (b.over && b.over.winner !== S.k && !GONE.has(b.over.how) && l.filter((p) => p.ok).length < l.length * .5) left.push({ kind: 'wreck', side: S.k, hull: S.ship.id, pos: home([S.at[0], S.y, S.at[1]]), yaw: +S.yaw.toFixed(3), len: S.ship.len }); }
  for (const q of b.rocks.bodies) { const o = q.balls[0], i = typeof q.id === 'number' ? q.id : -1, was = L?.rocks[i], n = was?.balls.length, cut = was && q.balls.length < n; if (q.piece) left.push({ kind: 'debris', hull: b.sides[+q.id.split(' ')[1]].ship.id, pos: home(o.c), yaw: 0, len: r(o.r * 2) }); else if (was?.left) left.push(cut ? { kind: was.left.kind || 'wreck', ...(was.left.id != null && { id: was.left.id }), ...(was.left.hull && { hull: was.left.hull }), balls: balls(q) } : was.left); else if (was) { const share = (was.worn || 1) * o.r / o.r0; if (cut) left.push({ kind: 'cut', rock: i, balls: balls(q) }); else if (was.parted) left.push(was.parted); else if (!q.thin && share < .97) left.push({ kind: 'scar', rock: i, share: +share.toFixed(3) }); } else if (q.thin) left.push({ kind: 'debris', balls: balls(q) }); /* the other half of a wreck */ else if (o.r < o.r0 * .97) left.push({ kind: 'scar', rock: i, share: +(o.r / o.r0).toFixed(3) }); }
  return { won: b.over?.winner ?? null, how: b.over?.how ?? null, left };
}
