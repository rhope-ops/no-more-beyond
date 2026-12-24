// A battle of several ships, each with its own place, shield, heat, damage, crew, target and end. Pure: no drawing, no library.
// Plan: docs/tasks/westerlund-group.md. Only FieldBattle / Melee runs >2 ships; base Battle stays 1v1.
import { Battle, TICK, TURN, SHIFT, STORE, power, plan, slugTime, habit } from './battle.js';
import { FieldBattle, captain, shelter, toll } from './field-battle.js';
import { block, world, centre, wear, crush, cut, middle, shift, spread, hide } from './field.js';
import { hullGap, route, tanks } from './field-move.js';
import { sight, sees, remember, contacts } from './sight.js';
import { able, count } from './crew.js';
import { answer as loyalAnswer } from './loyal.js';
import { MINE, MOVE, DUST, COUCH, WRECK, CROWD, KEEP, REACT, SLEW, SEEK } from './field-data.js';
import { TETHERS, mineWakes } from './weapons.js';

const SEP = 3000;
const MJ = 1e6;
const HEAT = new Set(['laser', 'lance']);
const len3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1;
const inRest = (S, v) => { const c = Math.cos(S.yaw), s = Math.sin(S.yaw), x = c * v[0] - s * v[2], z = s * v[0] + c * v[2], a = Math.cos(S.roll), b = Math.sin(S.roll); return [x, a * v[1] + b * z, -b * v[1] + a * z]; };
const turnTo = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const sum = (l, f) => { let n = 0; for (let i = 0; i < l.length; i++) n += f(l[i]); return n; };

// Team hostility rule: same team never hostile; rel may be a function (A, B) => bool or map { teamA: { teamB: bool | 'war' | number } }.
export function teamHostile(rel, A, B) {
  if (!A || !B || A.k === B.k || A.team === B.team) return false;
  if (typeof rel === 'function') return !!rel(A, B);
  if (rel) {
    const v = rel[A.team]?.[B.team] ?? rel[B.team]?.[A.team];
    if (v != null) return v === true || v === 'war' || (typeof v === 'number' && v < 0);
  }
  return true;
}

// Per-ship result extractor used by crew, salvage, rescue, damage, and supply systems.
export function part(b, k, setup = null) {
  const S = b.sides[k];
  if (!S) return null;
  const meta = setup?.meta?.[k] || setup?.sides?.flat()?.[k] || null;
  const parts = S.P.map((p, i) => [i, p.kind === 'none' ? 0 : p.ok ? Math.round(p.hurt * 1000) / 1000 : 1]).filter(([, h]) => h > .005);
  const missiles = S.P.reduce((n, p) => n + (p.kind === 'missiles' && p.ok ? p.stock : 0), 0);
  const railguns = S.P.filter((p) => p.arm === 'rail');
  const slugs = railguns.length ? S.slugs : null;
  const won = b.over?.winner != null && (b.many ? b.over.winner === S.team : b.over.winner === S.k);
  const overboard = b.out ? b.out.filter((p) => p.side === k) : [];
  const end = S.end || (!b.many && b.over ? { how: b.over.how, by: b.over.winner === S.k ? null : b.over.winner, gone: b.over.gone === S.k, t: b.over.t, turn: b.over.turn } : null);
  return {
    k,
    id: S.ship.id ?? meta?.ship?.id ?? null,
    side: meta?.side ?? S.team,
    team: S.team,
    ship: S.ship,
    end,
    won,
    parts,
    P: S.P,
    crew: S.crew,
    ammo: { missiles, slugs },
    loot: [...S.loot],
    overboard,
    aboard: S.aboard ? [...S.aboard] : [],
    wear: S.P.filter((p) => p.kind !== 'none').length ? Math.min(1, S.P.filter((p) => p.kind !== 'none' && !p.ok).length / S.P.filter((p) => p.kind !== 'none').length * 1.6) : 0,
  };
}

// Compute perceived fight danger (0..1) for a captain's loyalty check.
export function fightDanger(b, S) {
  const all = S.P.filter((p) => p.kind !== 'none');
  const lost = all.length ? all.filter((p) => !p.ok).length / all.length : 0;
  const foes = b.foes(S).length, allies = b.allies(S).length + 1;
  const shieldDown = S.shields.length > 0 && !S.on ? .2 : 0;
  return Math.min(1, Math.max(0, lost + (foes > allies ? .3 : 0) + (S.low ? .15 : 0) + shieldDown + (S.hot ? .1 : 0)));
}

// Plan orders for ship k against target ship on (defaults to nearest living hostile ship).
// Hired/escort captains (k > 0 with ship.captain.captain != null) run through loyal.js answer(); the player's own ship never does.
export function shipOrders(b, k, { style = 'full', on = null, cover = null, flat = false, see = (v) => v, order = null, danger = null } = {}, leaks = null) {
  const S = b.sides[k];
  if (!S || S.end || !b.arrived(S)) return { v: null, orders: [], did: null };
  const F = on != null && b.sides[on] && !b.sides[on].end && b.hostile(S, b.sides[on]) ? b.sides[on] : b.mark(S);
  if (!F) return { v: sight(b, k, null, null), orders: [], did: null };
  S.mark = F.k;
  let did = null;
  let useStyle = style, extraLate = 0, holdFire = false, runAway = false;
  if (k > 0 && !S.ship.isPlayer && S.ship.captain?.captain != null) {
    const d = danger != null ? danger : fightDanger(b, S);
    did = loyalAnswer(S.ship.captain, order || { style, on: F.k }, { danger: d, foe: F.ship.fleet, seed: b.seed, turn: b.turns, missed: !!S.missed });
    S.missed = did.does !== 'order';
    if (did.does === 'safer') useStyle = did.style || 'outlast';
    else if (did.does === 'holds') holdFire = true;
    else if (did.does === 'flees') runAway = true;
    else if (did.does === 'late') extraLate = did.late || 0;
    b.tell('captain', k, { does: did.does, danger: Math.round(d * 100) / 100, late: extraLate }, null);
  }
  if (runAway) return { v: sight(b, k, null, F.k), orders: [{ t: 0, do: 'flee' }], did };
  const v = see(sight(b, k, leaks, F.k), b);
  let l = plan(v, useStyle, b.mind[k]);
  if (holdFire) l = l.filter((o) => o.do !== 'fire' && o.do !== 'missiles' && o.do !== 'board');
  if (extraLate > 0) l = l.map((o) => ({ ...o, t: Math.min(9.9, (o.t || 0) + extraLate) }));
  // Aim every fire, missiles, board, last strike, gravity, mine, tether, fighters, plasma, and rock order at the chosen ship F.k
  l = l.map((o) => (o.do === 'fire' || o.do === 'missiles' || o.do === 'board' || o.do === 'last' || o.do === 'gravity' || o.do === 'mine' || o.do === 'tether' || o.do === 'fighters' || o.do === 'plasma' || o.do === 'rock' ? { ...o, on: F.k } : o));
  // Align turn yaw toward F from S's actual position
  if (b.placed) {
    const u = b.toPair(S, F), baseYaw = Math.atan2(-u[1], u[0]);
    l = l.map((o) => (o.do === 'turn' ? { ...o, yaw: baseYaw + o.yaw } : o));
  }
  if (v.seen !== 'now') {
    l = l.filter((o) => (o.do !== 'missiles' || (cover !== 'ambush' && v.seen === 'memory' && v.age + (o.t || 0) < KEEP)) && o.do !== 'board' && (o.do !== 'fire' || v.seen === 'memory'));
  }
  l = l.filter((o) => !Array.isArray(o.at) || o.at.length);
  if (S.flee) return { v, orders: l.filter((o) => o.do !== 'burn'), did };
  if (cover && b.rocks.bodies.length) {
    const oldMark = S.mark;
    S.mark = F.k;
    l = shelter(b, k, v, l, { cover, flat });
    S.mark = oldMark;
  }
  return { v, orders: l.sort((x, y) => (x.t || 0) - (y.t || 0)), did };
}

export class Melee extends FieldBattle {
  constructor(ships, { at, teams, rel = null, come = null, rocks = [], sheet = null, clouds = [], mines = [], sun = null, knows = [], roll, yaw, skill, ...o } = {}) {
    if (ships.length < 2) throw new Error('Melee needs at least 2 ships');
    const normAt = ships.map((s, k) => {
      const p = at?.[k] ?? s.at;
      if (p) return [p[0], p[1], p[2] || 0];
      const t = teams?.[k] ?? s.team ?? (k === 0 ? 0 : 1);
      const row = k === 0 ? 0 : k;
      return [t === 0 ? 0 : 12000 + (row % 5) * 1800, (row - 1) * 1800, 0];
    });
    const normSkill = ships.map((_, k) => skill?.[k] ?? (k === 0 ? .5 : .5));
    const normYaw = yaw ?? ships.map((_, k) => {
      const t = teams?.[k] ?? ships[k].team ?? (k === 0 ? 0 : 1);
      return t === 0 ? Math.PI / 2 : -Math.PI / 2;
    });
    super(ships, { ...o, at: normAt, rocks, sheet, clouds, mines, sun, knows: [], roll, yaw: normYaw, skill: normSkill });
    this.many = true;
    this.rel = rel;
    this._here = null;
    this._hereDirty = true;
    this.lastBy = null;
    this.sides.forEach((S, k) => {
      const p = normAt[k];
      S.at = [p[0], p[1], p[2] || 0];
      if (!Object.getOwnPropertyDescriptor(S, 'y')) {
        Object.defineProperty(S, 'y', { get: () => S.at[2] || 0, set: (y) => { S.at[2] = y; } });
      }
      S.vel = S.vel || [0, 0];
      S.vy = 0;
      S.k1 = 1;
      S.k2 = 1;
      S.jet = [Math.cos(S.yaw), -Math.sin(S.yaw), 0];
      if (k >= 2 && at) S.dv *= tanks(S);
      if (roll && roll[k] != null) S.roll = roll[k];
      S.team = teams?.[k] ?? ships[k].team ?? (k === 0 ? 0 : 1);
      S.come = come?.[k] ?? ships[k].come ?? null;
      if (S.come && S.come.turn <= 0) {
        S.arrived = true;
        if (S.come.at) S.at = [S.come.at[0], S.come.at[1], S.come.at[2] || 0];
      }
      S.end = null;
      S.mark = null;
      S.go = S.go ?? null;
      S.dir = S.dir ?? null;
      S.ready = S.ready ?? -1;
      S.watch = S.watch ?? null;
      S.track = S.track ?? null;
      S.tracks = new Map();
      S.guesses = new Map();
      S.shuts = new Map();
      S.seesSet = new Set();
      S.flee = 0;
      S.shut = S.shut || new Map();
      S.sees = true;
    });
    if (this.sides[1] && !o.drift) this.sides[1].vel = [this.drift0 || 0, 0];
    this._dirtyHere();
    this.refreshSight(true);
    for (const k of knows) {
      const S = this.sides[k];
      if (!S) continue;
      for (const F of this.here()) if (F.k !== k && this.hostile(S, F)) remember(this, k, F.k);
    }
  }

  _dirtyHere() { this._hereDirty = true; this._here = null; }
  arrived(S) { return !S.come || S.come.turn <= this.turns; }
  here() {
    if (this._hereDirty || !this._here) {
      this._here = this.sides.filter((S) => !S.end && this.arrived(S));
      this._hereDirty = false;
    }
    return this._here;
  }
  hostile(A, B) { return teamHostile(this.rel, A, B); }
  foes(S) { return this.here().filter((F) => this.hostile(S, F)); }
  allies(S) { return this.here().filter((F) => F.k !== S.k && F.team === S.team); }
  against(S, m) { return this.hostile(S, this.sides[m.side]); }

  mark(S) {
    if (!S) return null;
    if (S.mark != null) {
      const F = this.sides[S.mark];
      if (F && !F.end && this.arrived(F) && this.hostile(S, F)) return F;
    }
    let best = null, bestD = Infinity, bestSeen = false;
    for (const F of this.here()) {
      if (!this.hostile(S, F)) continue;
      const seenNow = S.seesSet?.has(F.k) || false;
      const d = this.away(S, F);
      if ((seenNow && !bestSeen) || (seenNow === bestSeen && d < bestD)) {
        best = F; bestD = d; bestSeen = seenNow;
      }
    }
    S.mark = best ? best.k : null;
    return best;
  }
  foe(S, o) {
    if (o?.on != null && this.sides[o.on]) return this.sides[o.on];
    return this.mark(S);
  }

  get d() {
    if (this.moved == null) return this.d0;
    const A = this.sides[0];
    if (!A) return this.d0 || 15000;
    const F = this.mark(A) || this.sides[1];
    if (!F) return this.d0 || 15000;
    return Math.hypot(F.at[0] - A.at[0], F.at[1] - A.at[1], F.y - A.y);
  }
  set d(v) {
    if (this.moved == null) this.d0 = v;
    else if (this.moved !== this.n) { this.moved = this.n; this.move(TICK); }
  }
  get drift() {
    if (this.moved == null) return this.drift0;
    const A = this.sides[0], F = A && (this.mark(A) || this.sides[1]);
    if (!A || !F) return 0;
    return -this.closing(A, F);
  }
  set drift(v) { if (this.moved == null) this.drift0 = v; }

  away(S, F) {
    if (!S || !F) return 15000;
    return Math.hypot(F.at[0] - S.at[0], F.at[1] - S.at[1], F.y - S.y);
  }
  closing(S, F) {
    if (!S || !F) return 0;
    const x = F.at[0] - S.at[0], z = F.at[1] - S.at[1], y = F.y - S.y;
    const l = Math.hypot(x, z, y) || 1;
    return -(x * (F.vel[0] - S.vel[0]) + z * (F.vel[1] - S.vel[1]) + y * (F.vy - S.vy)) / l;
  }
  toPair(S, F) {
    const x = F.at[0] - S.at[0], z = F.at[1] - S.at[1], y = F.y - S.y;
    const l = Math.hypot(x, z, y) || 1;
    return [x / l, z / l, y / l];
  }
  to(S) {
    const F = this.mark(S);
    return F ? this.toPair(S, F) : [1, 0, 0];
  }
  los(S, from) {
    if (this.way) return this.way;
    const F = from || this.mark(S);
    if (!F) return inRest(S, [1, 0, 0]);
    const u = this.toPair(F, S);
    return inRest(S, [u[0], u[2], u[1]]);
  }

  seesPair(k, j) { return !!this.sides[k]?.seesSet?.has(j); }
  teamSees(k, j) {
    const S = this.sides[k];
    if (!S) return false;
    for (const A of this.here()) if (A.team === S.team && A.k !== k && A.seesSet?.has(j)) return true;
    return false;
  }

  refreshSight(force = false) {
    const alive = this.here();
    const hasRocks = this.rocks.bodies.length || this.rocks.sheet || this.rocks.clouds.length;
    const many = alive.length > 10;
    for (let i = 0; i < alive.length; i++) {
      const S = alive[i];
      if (!hasRocks) {
        S.seesSet.clear();
        for (let j = 0; j < alive.length; j++) if (j !== i) S.seesSet.add(alive[j].k);
        S.sees = this.foes(S).length > 0;
        continue;
      }
      for (let j = 0; j < alive.length; j++) {
        if (i === j) continue;
        const F = alive[j];
        const far = many || this.away(S, F) > 40000;
        if (!force && far && this.n % 5 !== 0) continue;
        if (!force && !far && this.n % (S.seesSet.has(F.k) ? 5 : 2) !== 0) continue;
        const now = sees(this, S.k, F.k);
        const was = S.seesSet.has(F.k);
        if (now) {
          S.seesSet.add(F.k);
          remember(this, S.k, F.k);
          if (!was && this.hostile(S, F)) {
            S.ready = Math.max(S.ready, this.t + REACT * (1.7 - this.wit(S)));
            this.tell('sight', S.k, { on: true, ship: F.k, ready: S.ready }, null);
          }
        } else {
          S.seesSet.delete(F.k);
          if (was && this.hostile(S, F)) this.tell('sight', S.k, { on: false, ship: F.k }, null);
        }
      }
      const M = this.mark(S);
      S.sees = M ? S.seesSet.has(M.k) : false;
    }
  }

  // Override look(S) from FieldBattle so super.tick() calls our pairwise refresh cleanly
  look() { /* handled in tick() via refreshSight() */ }

  line3Pair(k, j, gun, i, from, to) {
    const S = this.sides[k], F = this.sides[j];
    if (!S || !F) return { body: null, at: 0, a: [0, 0, 0], b: [0, 0, 0] };
    const a = world(S, S.P[gun]?.p || S.ship.citadel, from || S.at);
    const b = world(F, i < 0 ? F.ship.citadel : F.P[i].p, to || F.at);
    const body = block(this.rocks, a, b);
    return { body, at: this.rocks.at, a, b };
  }
  line3(k, gun, i, from, to) {
    const F = this.mark(this.sides[k]);
    if (!F) return { body: null, at: 0, a: [0, 0, 0], b: [0, 0, 0] };
    return this.line3Pair(k, F.k, gun, i, from, to);
  }
  canSee(k, m) {
    if (!this.rocks.bodies.length && !this.rocks.sheet && !this.rocks.clouds.length) return true;
    return !block(this.rocks, centre(this.sides[k]), this.where(m));
  }
  where(m) {
    const F = this.sides[m.to] || this.sides[m.side];
    const x = Math.min(1, Math.max(0, (this.t - m.t0) / Math.max(.01, m.t1 - m.t0)));
    const o = m.o || centre(this.sides[m.side]);
    return [o[0] + (F.at[0] - o[0]) * x, o[1] + (F.y - o[1]) * x, o[2] + (F.at[1] - o[2]) * x];
  }

  aimed(S, F, p) {
    if (!F || F.end || !this.arrived(F) || !this.hostile(S, F)) return null;
    if (!this.seesPair(S.k, F.k) || this.t < S.ready) return null;
    if (!this.rocks.bodies.length && !this.rocks.sheet && !this.rocks.clouds.length) return p.aim;
    const list = Array.isArray(p.aim), l = list ? p.aim.filter((i) => i < 0 || F.P[i]?.ok) : [p.aim];
    if (!l.length) l.push(this.target(F, p.aim));
    let body = null;
    const open = l.filter((i) => { const q = this.line3Pair(S.k, F.k, p.i, i).body; body ??= q; return !q; });
    const key = `${p.i}:${F.k}`;
    if (open.length) {
      if (S.shuts.has(key)) { S.shuts.delete(key); this.tell('blocked', S.k, { gun: p.i, ship: F.k, body: null }); }
      return list ? open : open[0];
    }
    if (S.shuts.get(key) !== body?.id) {
      S.shuts.set(key, body?.id);
      this.tell('blocked', S.k, { gun: p.i, ship: F.k, body: body?.id });
    }
    return null;
  }

  obey(S, o) {
    const no = (why) => this.tell('order', S.k, { do: o.do, failed: true, blind: true }, why);
    if (o.do === 'go' || o.do === 'stop' || o.do === 'burn') S.flee = 0;
    if (o.do === 'mark') {
      const F = this.sides[o.on];
      if (F && !F.end && this.arrived(F) && this.hostile(S, F)) { S.mark = F.k; this.tell('order', S.k, { do: 'mark', on: F.k }); }
      else no('Invalid target ship');
      return;
    }
    if (o.do === 'fire' || o.do === 'missiles' || o.do === 'board') {
      const F = o.on != null ? this.sides[o.on] : this.mark(S);
      if (!F || F.end || !this.arrived(F)) return void no('Target ship is not in the fight');
      if (!this.hostile(S, F)) return void no('Cannot attack a friendly ship');
      const seenNow = this.seesPair(S.k, F.k), T = S.tracks.get(F.k);
      if (o.do === 'fire') {
        if (!seenNow && !T) return void no('No target: nobody has seen that ship');
        if (seenNow && (HEAT.has(o.arm) || HEAT.has(S.P[o.gun]?.arm))) S.cut = null;
        return Battle.prototype.obey.call(this, S, { ...o, on: F.k });
      }
      if (o.do === 'board') {
        if (!seenNow) return void no('Target is not in sight for boarding');
        return Battle.prototype.obey.call(this, S, { ...o, on: F.k });
      }
      if (!seenNow && !(T && this.t - T.t < KEEP)) return void no('No target for the missiles');
      return Battle.prototype.obey.call(this, S, { ...o, on: F.k });
    }
    if (o.do === 'last' || o.do === 'gravity' || o.do === 'mine' || o.do === 'tether' || o.do === 'fighters' || o.do === 'plasma' || o.do === 'rock') {
      const F = o.on != null ? this.sides[o.on] : this.mark(S);
      if (o.do !== 'mine') {
        if (!F || F.end || !this.arrived(F)) return void no('Target ship is not in the fight');
        if (!this.hostile(S, F)) return void no('Cannot attack a friendly ship');
        if (o.do === 'fighters' || o.do === 'tether' || o.do === 'plasma' || o.do === 'rock') {
          const seenNow = this.seesPair(S.k, F.k), T = S.tracks.get(F.k);
          if (!seenNow && !(T && this.t - T.t < KEEP)) return void no('Target is not in sight');
        }
      }
      return Battle.prototype.obey.call(this, S, { ...o, ...(F && { on: F.k }) });
    }
    if (o.do === 'pick' || o.do === 'shoot') return Battle.prototype.obey.call(this, S, o);
    return super.obey(S, o);
  }

  engine(S, h) {
    const was = [];
    if (S.smash) { this.pound(S); if (this.t >= S.smash.end) S.smash = null; }
    if (S.smash) {
      for (const p of S.guns) { was.push([p, p.aim]); p.aim = HEAT.has(p.arm) && this.t >= S.smash.from && !(S.couched && p.run === 'inter') ? -1 : null; }
    } else {
      for (const p of S.guns) {
        if (p.aim != null || (S.cut != null && HEAT.has(p.arm))) {
          was.push([p, p.aim]);
          const F = this.foe(S, p);
          p.aim = S.couched && p.run === 'inter' ? null : (S.cut != null && HEAT.has(p.arm) ? -1 : this.aimed(S, F, p));
        }
      }
    }
    const yaw = S.yaw, roll = S.roll, turns = S.want != null, rocks = this.rocks.bodies.length;
    const near = rocks ? hullGap(this.rocks, S, S.at[0], S.y, S.at[1]) : 0;
    Battle.prototype.engine.call(this, S, h);
    for (const [p, a] of was) p.aim = a;
    if (rocks && (S.yaw !== yaw || S.roll !== roll)) {
      const g = hullGap(this.rocks, S, S.at[0], S.y, S.at[1]);
      if (g < MOVE.guard && g < near) { S.yaw = yaw; S.roll = roll; S.want = null; }
    }
    if (rocks && turns && S.want == null && S.go?.to) S.go.way = route(this.rocks, S, S.go.to) || S.go.way;
    if (S.couched) S.most = Math.max(S.most || 0, S.thrust ? this.push(S) * S.k1 : 0);
    if (!S.go) S.k1 = 1;
    this.extra(S, h);
  }

  shine(S, F, p, J, h) {
    if (!F || F.end || !this.arrived(F) || !this.hostile(S, F)) return this.dark(S, p);
    if (S.smash) { const q = this.stone(S, p); this.dark(S, p); if (q) { crush(this.rocks, q, J); p.pound = this.t; } return; }
    if (S.cut != null && HEAT.has(p.arm)) return this.slice(S, p, J);
    const at = this.target(F, p.aim), l = this.line3Pair(S.k, F.k, p.i, at);
    if (!this.seesPair(S.k, F.k) || l.body) {
      if (l.body && p.arm !== 'beam' && p.arm !== 'emp') wear(l.body, J);
      return this.dark(S, p);
    }
    return Battle.prototype.shine.call(this, S, F, p, this.rocks.veil ? J * Math.exp(-this.rocks.veil) : J, h);
  }

  send(S, o) {
    const F = o.to != null ? this.sides[o.to] : this.mark(S);
    if (!F || F.end || !this.arrived(F)) return null;
    const T = S.tracks.get(F.k), steers = o.kind !== 'slug', seenNow = this.seesPair(S.k, F.k);
    if (!seenNow && !(steers && T && this.t - T.t < KEEP)) return null;
    if (!steers && this.line3Pair(S.k, F.k, o.from, o.at).body) return null;
    const m = Battle.prototype.send.call(this, S, { ...o, to: F.k });
    if (!m) return m;
    m.o = this.mouth(S, o.from);
    m.goal = seenNow ? null : [...T.at];
    m.lead = [F.at[0] + F.vel[0] * (m.t1 - m.t0), F.at[1] + F.vel[1] * (m.t1 - m.t0), F.y + F.vy * (m.t1 - m.t0)];
    return m;
  }

  flak(S, h) {
    if (!this.fly.length) return;
    const hasRocks = this.rocks.bodies.length > 0;
    const all = this.fly;
    this.fly = all.filter((m) => this.against(S, m) && m.to === S.k && m.kind !== 'slug' && (!hasRocks || this.canSee(S.k, m)));
    if (this.fly.length) Battle.prototype.flak.call(this, S, h);
    this.fly = all;
  }

  land(m) {
    const S = this.sides[m.to], A = this.sides[m.side];
    if (!S || S.end || !this.arrived(S)) {
      this.tell('miss', m.to, { id: m.id, what: m.kind, by: 'gone' });
      return;
    }
    const at = m.at < 0 ? S.ship.citadel : S.P[m.at].p, b = world(S, at);
    const stone = (q, J) => { wear(q, J); this.tell('rock', S.k, { id: m.id, what: m.kind, body: q.id, p: [m.o[0] + (b[0] - m.o[0]) * this.rocks.at / len3(m.o, b), m.o[1] + (b[1] - m.o[1]) * this.rocks.at / len3(m.o, b), m.o[2] + (b[2] - m.o[2]) * this.rocks.at / len3(m.o, b)] }); };
    if (m.kind === 'slug') {
      if (this.rocks.bodies.length || this.rocks.sheet || this.rocks.clouds.length) {
        const q = block(this.rocks, m.o, b, 'slug');
        if (q) return void stone(q, m.J);
      }
      if (m.lead) {
        const x = S.at[0] - m.lead[0], z = S.at[1] - m.lead[1], y = S.y - m.lead[2], u = this.toPair(S, A);
        const side = Math.hypot(x * u[1] - z * u[0], x * u[2] - y * u[0], z * u[2] - y * u[1]);
        if (side > SHIFT.divert) return void this.tell('miss', S.k, { id: m.id, what: 'slug', by: 'move', away: side });
      }
      return Battle.prototype.land.call(this, m);
    }
    if (m.kind !== 'missile') return Battle.prototype.land.call(this, m);
    if (m.goal && Math.hypot(S.at[0] - m.goal[0], S.at[1] - m.goal[1], S.y - (m.goal[2] || 0)) > SEEK * 3) {
      return void this.tell('miss', S.k, { id: m.id, what: 'missile', by: 'lost' });
    }
    if (this.rocks.bodies.length) {
      const q = block(this.rocks, m.o, b, 'missile');
      if (q) return void stone(q, 1e8);
    }
    return Battle.prototype.land.call(this, m);
  }

  move(h) {
    const alive = this.here();
    if (!alive.length) return;
    const t = this.t;
    this.t = t - h;
    const pushes = alive.map((S) => this.pushed(S.k) * h);
    this.t = t;
    const hasRocks = this.rocks.bodies.length > 0;
    for (let i = 0; i < alive.length; i++) {
      const S = alive[i], a = pushes[i], F = this.mark(S);
      const u = F ? this.toPair(S, F) : [1, 0, 0];
      if (hasRocks && S.thrust && !S.go && !S.flee && S.dv < Math.hypot(S.vel[0], S.vel[1], S.vy) * 1.1 + 10) {
        S.dir = null; S.thrust = 0;
      }
      if (hasRocks && this.ahead(S)) {
        if (S.go) S.go.brake = true;
        else { S.go = { stop: true }; S.dir = null; S.thrust = 1; }
      }
      if (S.go) this.steer(S, a, h);
      else if (S.dir) {
        S.vel[0] += S.dir[0] * a; S.vel[1] += S.dir[1] * a; S.vy += S.dir[2] * a;
        if (t >= S.burnEnd - 1e-9) { S.dir = null; S.thrust = 0; }
      } else if (a && S.thrust) {
        // Battle convention: thrust -1 closes toward target, +1 runs away from target
        const sign = -S.thrust;
        S.vel[0] += sign * u[0] * a;
        S.vel[1] += sign * u[1] * a;
        S.vy += sign * u[2] * a;
      }
    }
    for (let i = 0; i < alive.length; i++) {
      const S = alive[i];
      const x = S.at[0] + S.vel[0] * h, z = S.at[1] + S.vel[1] * h, y = S.y + S.vy * h;
      if (hasRocks && this.touch(S, x, y, z)) {
        S.vel = [0, 0]; S.vy = 0;
        const w = S.go?.to && !S.go.again && route(this.rocks, S, S.go.to);
        if (w) { S.go.way = w; S.go.again = true; continue; }
        S.go = S.dir = null; S.thrust = 0;
        this.tell('stop', S.k, {}, 'The ship stops before the rock');
      } else {
        S.at[0] = x; S.at[1] = z; S.at[2] = y;
      }
    }
    // Pairwise 3 km separation (removed for an anchored pair)
    for (let i = 0; i < alive.length; i++) {
      const A = alive[i];
      for (let j = i + 1; j < alive.length; j++) {
        const B = alive[j];
        const anchored = this.anchoredPair(A, B), floor = anchored ? TETHERS.minDist : SEP;
        const dx = B.at[0] - A.at[0], dz = B.at[1] - A.at[1], dy = B.at[2] - A.at[2];
        const d2 = dx * dx + dz * dz + dy * dy;
        if (d2 < floor * floor) {
          const d = Math.sqrt(d2) || 1, ux = dx / d, uz = dz / d, uy = dy / d;
          const m = (floor - d) * .5 * (1 + 1e-9);
          const relV = (B.vel[0] - A.vel[0]) * ux + (B.vel[1] - A.vel[1]) * uz + (B.vy - A.vy) * uy;
          const c = Math.min(0, relV) * .5;
          A.at[0] -= ux * m; A.at[1] -= uz * m; A.at[2] -= uy * m;
          B.at[0] += ux * m; B.at[1] += uz * m; B.at[2] += uy * m;
          A.vel[0] += ux * c; A.vel[1] += uz * c; A.vy += uy * c;
          B.vel[0] -= ux * c; B.vel[1] -= uz * c; B.vy -= uy * c;
        } else if (anchored && d2 > (A.anchored.len || TETHERS.range) ** 2) {
          const maxD = A.anchored.len || TETHERS.range, d = Math.sqrt(d2) || 1, ux = dx / d, uz = dz / d, uy = dy / d;
          const excess = d - maxD, tot = Math.max(1, A.ship.tonnes + B.ship.tonnes), mA = B.ship.tonnes / tot, mB = A.ship.tonnes / tot;
          const relV = (B.vel[0] - A.vel[0]) * ux + (B.vel[1] - A.vel[1]) * uz + (B.vy - A.vy) * uy, outV = Math.max(0, relV);
          A.at[0] += ux * excess * mA; A.at[1] += uz * excess * mA; A.at[2] += uy * excess * mA;
          B.at[0] -= ux * excess * mB; B.at[1] -= uz * excess * mB; B.at[2] -= uy * excess * mB;
          A.vel[0] += ux * outV * mA; A.vel[1] += uz * outV * mA; A.vy += uy * outV * mA;
          B.vel[0] -= ux * outV * mB; B.vel[1] -= uz * outV * mB; B.vy -= uy * outV * mB;
        }
      }
    }
  }

  hear() {
    const alive = this.here();
    for (const q of this.mines) {
      if (!q.live) continue;
      for (const S of alive) {
        const pushing = !!(S.thrust && S.dv > 0 && this.pushed(S.k) > 0);
        const g = hullGap({ bodies: [{ balls: [{ c: q.c, r: 0 }] }] }, S, S.at[0], S.y, S.at[1]);
        if (q.legacy) {
          if (!pushing || g > MINE.wake) continue;
          q.live = false;
          const near = S.P.reduce((b, p) => { if (p.kind === 'none' || !p.ok) return b; const d = len3(world(S, p.p), q.c); return d < b[1] ? [p.i, d] : b; }, [-1, Infinity]);
          const from = this.mark(S)?.k ?? -1; if (from < 0) continue;
          this.tell('mine', S.k, { at: [...q.c] }, 'A mine wakes');
          for (let i = 0; i < MINE.like; i++) {
            const m = { id: ++this.ids, side: from, to: S.k, kind: 'missile', mine: true, from: -1, at: near[0], t0: this.t, t1: this.t + g / MINE.speed + 1 + i * .05, c: 0, o: [...q.c], goal: null, lead: null };
            this.fly.push(m);
            this.tell('launch', m.side, { id: m.id, what: 'missile', from: -1, at: m.at, t1: m.t1, o: m.o, mine: true });
          }
          break;
        }
        if (!mineWakes(q, S, g, pushing, this.day)) continue;
        const near = S.P.reduce((b, p) => { if (p.kind === 'none' || !p.ok) return b; const d = len3(world(S, p.p), q.c); return d < b[1] ? [p.i, d] : b; }, [-1, Infinity]);
        const from = this.mark(S)?.k ?? -1;
        this.wakeMine(q, S, g, from, near[0]);
        break;
      }
    }
  }

  tick() {
    this.loose(TICK);
    if (this.rocks.clouds.length) spread(this.rocks, TICK);
    if (this.mines.length && this.n % 2 === 0) this.hear();
    if (this.sun) this.shine0(TICK);
    if (this.terrain && this.rocks.sheet && this.n % 5 === 0) this.grind(TICK * 5);
    for (const S of this.here()) this.rise(S);
    if (this.n % 2 === 0 || this.n % 5 === 0) this.refreshSight(false);
    Battle.prototype.tick.call(this);
  }

  beat(S, how, text, by = null) {
    if (!S || S.end) return;
    const gone = how === 'leaves' || how === 'robbed' || how === 'fed';
    S.end = { how, by: by ?? null, t: this.t, turn: this.turns, gone };
    S.flee = 0; S.thrust = 0; S.orders = [];
    this.lastBy = by;
    this.tell('ship_end', S.k, { how, by: S.end.by, gone }, text);
    this._dirtyHere();
    this.judgeOver();
  }

  escape(S, text) {
    if (S.end) return;
    const rich = this.rich(S), fed = rich && S.board.craft !== 'miner';
    const M = this.mark(S);
    const label = fed ? `${S.ship.name} has enough. It is gone, with people of ${M?.ship.name || 'the enemy'} alive on board` : rich ? `${S.ship.name} is gone, with ${S.loot.length} part${S.loot.length > 1 ? 's' : ''} of ${M?.ship.name || 'the enemy'}` : text;
    this.beat(S, fed ? 'fed' : rich ? 'robbed' : 'leaves', label, rich ? S.k : null);
  }

  more(S) {
    const F = this.mark(S);
    return S.wants === 'kill' ? this.armed(S) : S.wants === 'ship' && S.pods > 0 || !!F?.party?.n || this.fly.some((m) => (m.kind === 'pod' || m.kind === 'ram') && m.side === S.k);
  }

  judge() {
    if (this.over) return;
    const alive = this.here();
    for (const S of alive) {
      if (S.end) continue;
      const foes = alive.filter((F) => this.hostile(S, F));
      if (!foes.length) continue;
      if (S.gone) {
        const by = S.party.n > 0 ? S.party.by : foes.find((F) => F.wants === 'ship' && (F.pods > 0 || this.fly.some((m) => (m.kind === 'pod' || m.kind === 'ram') && m.side === F.k && m.to === S.k)))?.k ?? null;
        const canKeep = S.party.n > 0 ? this.keeps(S) : (!S.only || foes.some((F) => F.board.takes === 'machine'));
        const how = by != null && canKeep ? 'capture' : 'abandoned';
        this.beat(S, how, `${S.ship.name} is out of the fight: ${how === 'capture' ? 'the crew leaves, and the boarders have the ship' : 'the crew leaves'}`, by);
        continue;
      }
      if (!S.crew.some(able) && !(S.party.n > 0 || this.fly.some((m) => (m.kind === 'pod' || m.kind === 'ram') && m.to === S.k && this.against(S, m)))) {
        this.beat(S, 'crew', `${S.ship.name} is out of the fight: nobody on board can act`, S.party.by ?? foes[0].k);
        continue;
      }
      if (!this.armed(S) && !foes.some((F) => this.more(F))) {
        this.beat(S, 'arms', `${S.ship.name} is out of the fight: no weapon works`, foes[0].k);
      }
    }
    this.judgeOver();
  }

  judgeOver() {
    if (this.over) return;
    const alive = this.here();
    const pending = this.sides.filter((S) => !S.end && !this.arrived(S));
    const pool = pending.length ? [...alive, ...pending] : alive;
    for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        if (this.hostile(pool[i], pool[j])) return;
      }
    }
    if (!alive.length) {
      this.over = { winner: null, how: 'both', t: this.t, turn: this.turns };
      this.tell('over', -1, { how: 'both' }, 'All ships are out of the fight');
      return;
    }
    const teams = new Set(alive.map((S) => S.team));
    const winner = teams.size === 1 ? [...teams][0] : null;
    const how = teams.size > 1 ? 'truce' : (this.sides.some((S) => S.end?.how === 'capture') ? 'capture' : (this.sides.find((S) => S.end)?.end.how || 'won'));
    this.over = { winner, how, t: this.t, turn: this.turns, ...(teams.size > 1 && { surviving: [...teams].sort((a, b) => a - b) }) };
    this.tell('over', winner ?? -1, { how }, winner == null ? `Allied teams ${[...teams].sort((a, b) => a - b).join(', ')} hold the field` : `Team ${winner} holds the field`);
  }

  // Combined firepower of S's team against F's shield cooling
  hopelessShip(S) {
    const alive = this.here(), foes = alive.filter((F) => this.hostile(S, F));
    if (!foes.length) return false;
    const allies = alive.filter((A) => A.team === S.team);
    if (allies.some((A) => (A.wants === 'ship' && A.pods > 0) || A.P.some((p) => p.stock > 0))) return false;
    if (this.fly.some((m) => this.sides[m.side]?.team === S.team && m.kind !== 'slug')) return false;
    const teamPow = sum(allies, (A) => power(A)) * MJ;
    return foes.every((F) => F.shields.some((p) => p.ok) && teamPow < this.cool(F) && !F.party.n);
  }

  field() {
    if (this.over || this.turns < 3) return;
    const alive = this.here();
    for (const S of alive) {
      S.full0 ??= power({ P: S.P.map((p) => ({ ...p, ok: p.kind !== 'none', hurt: 0 })) });
      if (S.leaves && power(S) < S.full0 * S.leaves) this.escape(S, `${S.ship.name} breaks off and leaves`);
    }
    for (const S of this.here()) {
      const foes = this.here().filter((F) => this.hostile(S, F));
      if (!foes.length) continue;
      const myHopeless = this.hopelessShip(S);
      S.vain = myHopeless ? (S.vain || 0) + 1 : 0;
      const held = S.party.n > 0 || this.fly.some((m) => m.to === S.k && this.against(S, m) && (m.kind === 'pod' || m.kind === 'ram'));
      if (S.quits && S.vain >= 3 && !held) this.beat(S, 'breaks off', `${S.ship.name} breaks off: its guns cannot fill the other shield`, foes[0].k);
    }
    if (this.over) return;
    const long = this.turns >= this.long && (!this.here().some((S) => S.party.n > 0) || this.turns >= this.long + 6);
    if (long) {
      const byTeam = new Map();
      for (const S of this.here()) byTeam.set(S.team, (byTeam.get(S.team) || 0) + sum(S.guns, (p) => (this.runs(S, p) ? power({ P: [p] }) : 0)));
      const ranked = [...byTeam.entries()].sort((a, b) => b[1] - a[1]);
      const winner = ranked.length > 1 && ranked[0][1] > ranked[1][1] * 1.5 ? ranked[0][0] : ranked.length === 1 ? ranked[0][0] : null;
      this.over = { winner, how: 'breaks off', t: this.t, turn: this.turns };
      this.tell('over', winner ?? -1, { how: 'breaks off' }, winner == null ? 'All ships break off' : `Team ${winner} keeps the field`);
    }
  }

  _arrive() {
    let any = false;
    for (const S of this.sides) {
      if (S.come && S.come.turn === this.turns && !S.arrived) {
        S.arrived = true;
        if (S.come.at) { S.at = [S.come.at[0], S.come.at[1], S.come.at[2] || 0]; }
        this.tell('arrive', S.k, { team: S.team, at: [...S.at] }, `${S.ship.name} arrives`);
        any = true;
      }
    }
    if (any) { this._dirtyHere(); this.refreshSight(true); }
  }

  take(k, list) {
    const all = list || [];
    super.take(k, all.filter((o) => o.do !== 'mark'));
    const S = this.sides[k];
    if (!S) return;
    const marks = all.filter((o) => o.do === 'mark').map((o) => ({ ...o, t: this.turns * TURN }));
    if (marks.length) S.orders = [...marks, ...S.orders].sort((a, b) => a.t - b.t);
  }
  begin(orders = []) {
    this._arrive();
    this.t0 = this.t; this.from = this.log.length; this.frames = [];
    for (const S of this.here()) this.take(S.k, Array.isArray(orders) ? orders[S.k] : orders?.[S.k]);
    if (this.record) this.frames.push(this.frame());
    this.left = Math.round(TURN / TICK);
  }
  turn(orders = []) {
    this._arrive();
    const from = this.log.length, t0 = this.t; this.frames = [];
    for (const S of this.here()) this.take(S.k, Array.isArray(orders) ? orders[S.k] : orders?.[S.k]);
    if (this.record) this.frames.push(this.frame());
    const n = Math.round(TURN / TICK);
    for (let i = 0; i < n && !this.over; i++) this.tick();
    this.turns++;
    this._arrive();
    this.field();
    return { t0, t1: this.t, events: this.log.slice(from), frames: this.frames, over: this.over, state: this.state() };
  }

  frame() {
    return {
      t: Math.round(this.t * 10) / 10,
      d: Math.round(this.d),
      s: this.sides.map((S) => ({
        team: S.team,
        end: S.end,
        mark: S.mark,
        arrived: this.arrived(S),
        at: [...S.at],
        y: S.y,
        yaw: S.yaw,
        roll: S.roll,
        on: S.on,
        fill: S.Q / Math.max(1, this.cap(S)),
        T: Math.round(S.T),
        hot: S.hot,
        batt: S.batt,
        sees: S.sees,
        parts: S.P.map((p) => (p.ok ? (p.stun > this.t ? -1 : Math.round(p.hurt * 100) / 100) : 1)),
        charge: S.P.filter((p) => p.need).map((p) => Math.round(p.cap / p.need * 100) / 100),
        crew: S.crew.map((m) => m.state[0] + m.state[1]).join(''),
        stock: sum(S.P, (p) => p.stock),
      })),
    };
  }
  state() {
    return {
      t: this.t,
      turn: this.turns,
      d: this.d,
      over: this.over,
      sides: this.sides.map((S) => ({
        k: S.k,
        team: S.team,
        name: S.ship.name,
        end: S.end,
        mark: S.mark,
        arrived: this.arrived(S),
        at: [...S.at],
        parts: S.P.filter((p) => p.kind !== 'none').map((p) => ({ i: p.i, name: p.name, kind: p.kind, ok: p.ok, hurt: p.hurt, runs: this.runs(S, p) })),
        whole: sum(S.P, (p) => (p.ok && p.kind !== 'none' ? 1 : 0)) / Math.max(1, sum(S.P, (p) => (p.kind !== 'none' ? 1 : 0))),
        crew: count(S.crew),
        shield: { on: S.on, fill: S.Q / Math.max(1, this.cap(S)) },
        T: S.T,
        batt: S.batt,
        stock: sum(S.P, (p) => p.stock),
        hull: S.sim ? S.sim.main.m / S.sim.whole : 1,
      })),
    };
  }
}

export const melee = (ships, opts = {}) => new Melee(ships, opts);
export { contacts, sight, sees, remember };
