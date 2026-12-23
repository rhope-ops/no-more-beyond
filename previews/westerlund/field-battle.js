// The fight of battle.js in a place with rocks. Pure: no drawing, no library.
//
// Places and speeds of the ships are the only state of the motion: S.at [x, z] in m and S.vel in m/s, on the plane y = 0. `d` and `drift` of battle.js are read from them.
// It joins battle.js only by this subclass. An empty place gives the same fight as Battle (field.test.mjs); if a method changes its name there, that test turns red.
//   const b = new FieldBattle(ships, { at: [[x, z], [x, z]], rocks: [{ balls }], seed, yaw }); b.turn([orders0, orders1]) or, step by step: b.begin(orders); while (b.tock()); b.end();
// More orders than Battle has: go { to: [x, z] }, burn { dir: [x, z], dur }, stop, watch { body }, flee.
import { Battle, TICK, TURN, SHIFT, plan, slugTime, habit } from './battle.js';
import { HABITS } from './doctrine.js';
import { armed } from './shipdata.js';
import { field, block, world, centre, wear, round, gap, hide, step, spotFor, clear } from './field.js';
import { sight, sees, remember, signs } from './sight.js';
import { PLACES, FIT, REACT, SLEW, KEEP, SEEK, CRUISE, PATIENT } from './field-data.js';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = (v) => Math.hypot(v[0], v[1]), LIGHT = new Set(['laser', 'lance', 'beam', 'emp']), turnTo = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export class FieldBattle extends Battle {
  constructor(ships, { at, rocks = [], knows = [], roll, ...o } = {}) {
    super(ships, at ? { ...o, d: len(sub(at[1], at[0])) } : o); this.rocks = field(rocks); const [A, B] = this.sides;
    A.at = at ? [...at[0]] : [0, 0]; B.at = at ? [...at[1]] : [this.d0, 0]; if (roll) this.sides.forEach((S, k) => { S.roll = roll[k]; }); A.vel = [0, 0]; B.vel = [this.drift0, 0]; this.n = 0; this.moved = -1; this.placed = !!at;
    for (const S of this.sides) Object.assign(S, { go: null, dir: null, sees: true, ready: -1, watch: null, track: null, flee: 0, shut: new Map() }); for (const k of knows) remember(this, k); for (const S of this.sides) S.sees = sees(this, S.k); for (const S of this.sides) if (S.sees) remember(this, S.k);
  }
  // Battle writes d and drift. Before the places exist it sets the start, and later it writes once in each tick, after the shots have landed: that is the moment at which the ships move
  get d() { return this.moved == null ? this.d0 : len(sub(this.sides[1].at, this.sides[0].at)); }
  set d(v) { if (this.moved == null) this.d0 = v; else if (this.moved !== this.n) { this.moved = this.n; this.move(TICK); } }
  get drift() { if (this.moved == null) return this.drift0; const [A, B] = this.sides, r = sub(B.at, A.at), v = sub(B.vel, A.vel); return (r[0] * v[0] + r[1] * v[1]) / len(r); }
  set drift(v) { if (this.moved == null) this.drift0 = v; }
  // the direction from ship S to the other one
  to(S) { const F = this.sides[1 - S.k], r = sub(F.at, S.at), l = len(r); return [r[0] / l, r[1] / l]; }

  // ---- motion. engine() of Battle books heat and propellant for each tick in which S.thrust is not 0. The push has the direction of the burn; how the nozzles stand is not in the rules, as in Battle
  move(h) {
    const t = this.t; this.t = t - h; const push = this.sides.map((S) => (S.thrust && S.dv > 0 ? this.push(S) * h : 0)); this.t = t; // the drives as they were in this tick
    const ways = this.sides.map((S) => this.to(S));
    for (const S of this.sides) { const a = push[S.k], u = ways[S.k], v0 = S.vel[0], v1 = S.vel[1]; if (S.go) this.steer(S, a, h); else if (S.dir) { S.vel[0] += S.dir[0] * a; S.vel[1] += S.dir[1] * a; if (t >= S.burnEnd - 1e-9) { S.dir = null; S.thrust = 0; } } else if (a) { S.vel[0] -= S.thrust * u[0] * a; S.vel[1] -= S.thrust * u[1] * a; } S.acc = [(S.vel[0] - v0) / h, (S.vel[1] - v1) / h]; }
    for (const S of this.sides) { const p = [S.at[0] + S.vel[0] * h, S.at[1] + S.vel[1] * h]; if (this.rocks.bodies.length && this.touch(S, p)) { S.vel = [0, 0]; S.go = S.dir = null; S.thrust = 0; this.tell('stop', S.k, {}, 'The ship stops before the rock'); } else S.at = p; }
    const d = this.d; if (d < 3000) { const [A, B] = this.sides, u = this.to(A), m = (3000 - d) / 2 * (1 + 1e-9), c = Math.min(0, this.drift) / 2; for (const [S, q] of [[A, -1], [B, 1]]) for (const j of [0, 1]) { S.at[j] += u[j] * m * q; S.vel[j] -= u[j] * c * q; } } // Battle keeps 3 km between the ships
  }
  // speed up, coast, brake, so that the ship stands still at its goal. Only a tick with thrust can change the speed
  steer(S, a, h) {
    const e = S.go.stop ? [0, 0] : sub(S.go.to, S.at), l = len(e), most = this.push(S), want = Math.min(CRUISE, Math.sqrt(2 * most * .85 * l)), v = l > 1 ? [e[0] / l * want, e[1] / l * want] : [0, 0], c = sub(v, S.vel), n = len(c);
    if (n <= a) { S.vel = v; if (l <= 1 || S.go.stop) { S.go = null; S.thrust = 0; return; } } else if (a) { S.vel[0] += c[0] / n * a; S.vel[1] += c[1] / n * a; }
    const e2 = len(sub(v, S.vel)); S.thrust = e2 > most * h * .5 || l <= 1 ? 1 : 0;
  }
  // the middle and the ends of the hull must stay out of the rock. A ship that is already too near may only go away from it
  touch(S, p) { const x = S.ship.len / 2, near = (at) => Math.min(...[-x, 0, x].map((q) => gap(this.rocks, world(S, [q, 0, 0], at)))), g = near(p); return g < 25 && g < near(S.at); }

  // ---- sight and lines
  canSee(k, m) { return !block(this.rocks, centre(this.sides[k]), this.where(m)); }
  // where a craft or a missile is now: on the straight way, by its own time table
  where(m) { const F = this.sides[1 - m.side], x = Math.min(1, Math.max(0, (this.t - m.t0) / Math.max(.01, m.t1 - m.t0))), o = m.o || centre(this.sides[m.side]); return [o[0] + (F.at[0] - o[0]) * x, o[1] * (1 - x), o[2] + (F.at[1] - o[2]) * x]; }
  mouth(S, i) { return world(S, S.P[i]?.p || S.ship.citadel); }
  // The line from a part of ship k to a part of the other ship (-1: the citadel). { body, at: m to the place where it stops, a, b }. The rules and the sign on the screen use this one. from, to: other places of the ships, for "what if"
  line3(k, gun, i, from, to) { const S = this.sides[k], F = this.sides[1 - k], a = world(S, S.P[gun]?.p || S.ship.citadel, from || S.at), b = world(F, i < 0 ? F.ship.citadel : F.P[i].p, to || F.at), body = block(this.rocks, a, b); return { body, at: this.rocks.at, a, b }; }
  // what this gun may shoot at now: its own list without the parts that it has no line to. null: it waits
  aimed(S, F, p) {
    if (!S.sees || this.t < S.ready) return null; if (!this.rocks.bodies.length) return p.aim; const list = Array.isArray(p.aim), l = list ? p.aim.filter((i) => i < 0 || F.P[i].ok) : [p.aim]; if (!l.length) l.push(this.target(F, p.aim)); let body = null; const open = l.filter((i) => { const q = this.line3(S.k, p.i, i).body; body ??= q; return !q; });
    if (open.length) { this.free(S, p); return list ? open : open[0]; } if (S.shut.get(p.i) !== body.id) { S.shut.set(p.i, body.id); this.tell('blocked', S.k, { gun: p.i, body: body.id }); } return null;
  }
  free(S, p) { if (S.shut.has(p.i)) { S.shut.delete(p.i); this.tell('blocked', S.k, { gun: p.i, body: null }); } }
  look(S) {
    const now = sees(this, S.k); if (now === S.sees) { if (now) remember(this, S.k); return; } S.sees = now; const F = this.sides[1 - S.k]; if (!now) { this.tell('sight', S.k, { on: false }, null); return; }
    const u = this.to(S), dir = Math.atan2(u[1], u[0]), T = S.track, at = S.watch != null ? this.rocks.bodies.find((q) => q.id === S.watch)?.balls[0].c : T && [T.at[0], 0, T.at[1]], off = at ? turnTo(dir, Math.atan2(at[2] - S.at[1], at[0] - S.at[0])) : 1.5; // the guns point to the place where the crew waits for the ship
    S.ready = this.t + REACT * (1.7 - this.wit(S)) + Math.max(0, off - .03) / SLEW; if (S.watch != null) { const l = F.P.filter((p) => p.ok && p.kind !== 'none').sort((x, y) => (y.arm ? y.mw : 0) - (x.arm ? x.mw : 0)).map((p) => p.i); for (const p of S.guns) if (p.aim == null && p.arm !== 'beam') p.aim = l; S.watch = null; }
    remember(this, S.k); this.tell('sight', S.k, { on: true, ready: S.ready }, null);
  }

  // ---- orders
  obey(S, o) {
    const no = (why) => this.tell('order', S.k, { do: o.do, failed: true, blind: true }, why);
    if (o.do === 'go' || o.do === 'stop' || o.do === 'burn') S.flee = 0; // a captain can change the mind
    switch (o.do) {
      case 'fire': if (!S.sees && !S.track) return void no('No target: nobody has seen the other ship'); return super.obey(S, o); // with a last place the guns point there and wait for a line
      case 'missiles': case 'board': if (!S.sees && !(S.track && this.t - S.track.t < KEEP)) return void no('No target for the missiles'); return super.obey(S, o);
      case 'go': S.go = { to: [...o.to] }; S.dir = null; S.thrust = 1; this.tell('order', S.k, { do: 'go', to: S.go.to }); return;
      case 'stop': S.go = { stop: true }; S.dir = null; S.thrust = 1; return;
      case 'watch': S.watch = o.body; S.track = null; for (const p of S.guns) p.aim = null; this.tell('order', S.k, { do: 'watch', body: o.body }); return;
      case 'flee': S.go = S.dir = null; return super.obey(S, o);
      case 'burn': S.go = null; S.dir = null; if (o.dir) { const l = len(o.dir); S.dir = [o.dir[0] / l, o.dir[1] / l]; S.burnEnd = this.t + (o.dur ?? 99); S.thrust = 1; this.tell('order', S.k, { do: 'burn', dir: S.dir }); return; }
    } return super.obey(S, o);
  }
  // a gun without a line keeps its charge and waits, and a beam goes out. The base class then sees a gun with no target
  engine(S, h) { const F = this.sides[1 - S.k], was = []; for (const p of S.guns) if (p.aim != null) { was.push([p, p.aim]); p.aim = this.aimed(S, F, p); } super.engine(S, h); for (const [p, a] of was) p.aim = a; }
  shine(S, F, p, J, h) { const at = this.target(F, p.aim), l = this.line3(S.k, p.i, at); if (!S.sees || l.body) { if (l.body && p.arm !== 'beam' && p.arm !== 'emp') wear(l.body, J); return this.dark(S, p); } return super.shine(S, F, p, J, h); }
  send(S, o) {
    const T = S.track, steers = o.kind !== 'slug'; if (!S.sees && !(steers && T && this.t - T.t < KEEP) || !steers && this.line3(S.k, o.from, o.at).body) return null; const F = this.sides[1 - S.k], m = super.send(S, o); if (!m) return m;
    m.o = this.mouth(S, o.from); m.goal = S.sees ? null : [...T.at]; m.lead = [F.at[0] + F.vel[0] * (m.t1 - m.t0), F.at[1] + F.vel[1] * (m.t1 - m.t0)]; return m;
  }
  los(S) { if (this.way) return this.way; const F = this.sides[1 - S.k], u = this.to(F); return inRest(S, [u[0], 0, u[1]]); }
  // flak shoots only at what it sees, so a rock near the ship takes time from it
  flak(S, h) { if (!this.rocks.bodies.length || !this.fly.length) return super.flak(S, h); const all = this.fly; this.fly = all.filter((m) => m.side === S.k || m.kind === 'slug' || this.canSee(S.k, m)); super.flak(S, h); this.fly = all; }
  land(m) {
    const S = this.sides[1 - m.side], at = m.at < 0 ? S.ship.citadel : S.P[m.at].p, b = world(S, at), stone = (q, J) => { wear(q, J); this.tell('rock', S.k, { id: m.id, what: m.kind, body: q.id, p: [m.o[0] + (b[0] - m.o[0]) * this.rocks.at / len3(m.o, b), 0, m.o[2] + (b[2] - m.o[2]) * this.rocks.at / len3(m.o, b)] }); };
    if (m.kind === 'slug') { const q = block(this.rocks, m.o, b); if (q) return void stone(q, m.J); const e = sub(S.at, m.lead), u = this.to(S), side = Math.abs(e[0] * u[1] - e[1] * u[0]); if (side > SHIFT.divert) return void this.tell('miss', S.k, { id: m.id, what: 'slug', by: 'move', away: side }); return super.land(m); } // law: the slug flies straight to where the ship was going to be
    if (m.kind !== 'missile') return super.land(m); // cutters, rams and pods are slow, and they steer all the way: they go round
    if (m.goal && len(sub(S.at, m.goal)) > SEEK * 3) return void this.tell('miss', S.k, { id: m.id, what: 'missile', by: 'lost' }); const from = round(this.rocks, m.o, b); if (!from) { const q = block(this.rocks, m.o, b); return void stone(q, 1e8); }
    if (from !== m.o) { const d = [b[0] - from[0], b[1] - from[1], b[2] - from[2]], l = Math.hypot(...d); this.way = inRest(S, d.map((x) => x / l)); m.bend = from; } super.land(m); this.way = null;
  }

  // ---- the turn in small steps, for a film that runs at the same time
  begin(orders = [[], []]) { this.t0 = this.t; this.from = this.log.length; this.frames = []; for (const k of [0, 1]) this.take(k, orders[k]); if (this.record) this.frames.push(this.frame()); this.left = Math.round(TURN / TICK); }
  tock() { if (this.left <= 0 || this.over) return false; this.left--; this.tick(); return this.left > 0 && !this.over; }
  end() { this.turns++; this.field(); return { t0: this.t0, t1: this.t, events: this.log.slice(this.from), frames: this.frames, over: this.over, state: this.state() }; }
  tick() { for (const S of this.sides) if (this.n % (S.sees ? 5 : 2) === 0) this.look(S); super.tick(); }
  frame() { const f = super.frame(); f.s.forEach((s, k) => { const S = this.sides[k]; s.at = [...S.at]; s.sees = S.sees; }); return f; }
}
const len3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1;
const inRest = (S, v) => { const c = Math.cos(S.yaw), s = Math.sin(S.yaw), x = c * v[0] - s * v[2], z = s * v[0] + c * v[2], a = Math.cos(S.roll), b = Math.sin(S.roll); return [x, a * v[1] + b * z, -b * v[1] + a * z]; };
export { LIGHT, slugTime };

// the ships of one version with their arms. hulls: id -> plain ship data (shipdata.js)
export const outfit = (id, hulls) => PLACES[id].ships.map((s, k) => { const q = hulls[s], H = HABITS[q.fleet]; if (s === 'own') return q; if (k) return armed(q, PLACES[id].mass ? { ...H, mass: PLACES[id].mass } : H); const { mass, ...fit } = { ...FIT, ...PLACES[id].fit }; return armed(q, { ...H, mass, fit: { ...H.fit, ...fit } }); });
// where both ships start. The first game (the seed of the place) has the distance of the place; later ones vary it (vary in field-data.js). Who counts trials for one fight on the screen gives match() the `at` of that fight
export const start = (id, seed) => { const L = PLACES[id]; if (!L.vary || seed == null || seed === L.seed) return L.at; let x = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); const far = 1 + L.vary * (((x ^ (x >>> 15)) >>> 0) / 2 ** 31 - 1); return [L.at[0], L.at[1].map((q, i) => L.at[0][i] + (q - L.at[0][i]) * far)]; };
// style: a plan for the player's crew. Without it the crew plays the good plan of the place (plan in field-data.js). null: a person plays
// The fight of one version: the place, two ships, and for each turn first the plan of the other captain, then the plan of the player's own crew. The page and the hand trials use this one
export function match(id, ships, { seed, style, see, ...o } = {}) {
  const L = PLACES[id], b = new FieldBattle(ships, { seed: seed ?? L.seed, yaw: L.yaw, roll: [.12, -.1], rocks: L.rocks, knows: L.enemy.knows ? [1] : [], ...(L.jump && { leave: L.jump[0], bare: L.jump[1] }), skill: [.7, .6], ...o, at: o.at ?? start(id, seed) }), D = ships.map((s) => habit(HABITS[s.fleet], b.r));
  return { id, place: L, b, D, enemy: null, next() { this.enemy = captain(b, 1, { ...L.enemy, style: L.enemy.style === 'habit' ? D[1] : L.enemy.style }).orders; const own = style === null ? { v: (see || ((x) => x))(sight(b, 0, this.enemy), b), orders: [] } /* a player: nobody plans for this side */ : captain(b, 0, { ...(style ? { style, cover: L.rocks.length ? 'peek' : null } : { style: 'full', ...L.plan }), see }, this.enemy); this.view = own.v; this.own = own.orders; return this; } };
}

// ---- the captain: plan() of battle.js with what this side knows, then what the place asks for. Call it once for each side and turn: plan() writes into the memory of its own ship
// o: { style: a plan of battle.js, cover: 'peek' | 'ambush' | nothing, wait: turns that an ambush stays still, gives: it leaves when it can only wait, see: what this side does not know leaves the view (Eyes in play-plan.js). A player decides that alone }
export function captain(b, k, { style, cover, wait = 0, gives = false, see = (v) => v } = {}, leaks = null) {
  const S = b.sides[k], v = see(sight(b, k, leaks), b); let l = plan(v, style, b.mind[k]); if (k && b.placed) l = l.map((o) => (o.do === 'turn' ? { ...o, yaw: Math.PI - o.yaw } : o)); /* plan() counts the angle from +x, and for side 1 the enemy is at -x */
  if (v.seen !== 'now') l = l.filter((o) => (o.do !== 'missiles' || cover !== 'ambush' && v.seen === 'memory' && v.age + (o.t || 0) < KEEP) && o.do !== 'board' && (o.do !== 'fire' || v.seen === 'memory')); l = l.filter((o) => !Array.isArray(o.at) || o.at.length);
  const warm = v.seen === 'now' ? null : signs(b, k)[0], guess = v.seen === 'now' ? S.guess = null : (S.guess = warm ? b.rocks.bodies.find((q) => q.id === warm.body).balls[0].c : S.guess), place = guess ? [guess[0], guess[2]] : v.place; // a rock that is too warm says more than an old place
  if (k && S.flee) return { v, orders: l.filter((o) => o.do !== 'burn') }; // it runs, and it does not change its mind
  if (cover && place) {
    const near = guess && place[0] === guess[0] ? b.rocks.bodies.find((q) => q.balls[0].c === guess)?.balls[0].r * 1.6 || 0 : 0, face = sub(S.at, place), from = [place[0] + face[0] / len(face) * near, 0, place[1] + face[1] / len(face) * near], alive = v.foe.parts.some((p) => p.ok && p.arm), hidden = v.seen !== 'now', weak = S.shields.length > 0 && !S.on || S.hot, go = (to) => { if (to && len(sub(to, S.at)) > 30) { l = l.filter((o) => o.do !== 'burn'); l.unshift({ t: 0, do: 'go', to }); } };
    if (cover === 'ambush' && b.turns < wait) { l = l.filter((o) => o.do !== 'burn' && o.do !== 'missiles'); return { v, orders: l }; } // silent and cold
    S.waits = weak && hidden ? (S.waits || 0) + 1 : 0; if (gives && S.waits > PATIENT && !S.party.n && !b.stuck(S)) return { v, orders: [{ t: 0, do: 'flee' }, ...l.filter((o) => o.do !== 'burn')] }; // it does not get cold any more: a longer wait helps only the other ship
    if (weak && alive) { if (!hidden && !S.go) go(hide(b.rocks, S, from)); else l = l.filter((o) => o.do !== 'burn'); } else if (hidden) { S.lost = (S.lost || 0) + 1; if (S.lost > 2 && !S.go) { S.lost = 0; const u = sub(place, S.at), n = len(u), r = [-u[1] / n * 700, u[0] / n * 700], at = place, f = (q) => [at[0] + r[0] * q, 0, at[1] + r[1] * q]; const see = f(b.turns % 2 ? 1 : -1); go(spotFor(b.rocks, S, see, clear(b.rocks, S, see), 1800)); } else if (!S.go) go(step(b.rocks, S, from)); } else S.lost = 0; }
  return { v, orders: l.sort((x, y) => (x.t || 0) - (y.t || 0)) };
}
