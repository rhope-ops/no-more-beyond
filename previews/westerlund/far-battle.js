// The long fight: from 1,000 km, in turns of 60 s. Pure: no drawing, no library. The numbers: far-law.js. The captains: far-plan.js.
//
// far(Base) puts these laws on a fight that exists: FarBattle for two ships, FarMelee for groups. Damage, crew, heat, shield, flak, sight and rocks are those of the base class; nothing of them is written again here.
//   const b = new FarBattle([shipA, shipB], { seed, captain: [2, 2] }); b.turn([orders0, orders1]) or, step by step: b.begin(orders); while (b.tock()); b.end();
// What is new: something in flight has a place (m.p) and stays there between the turns. A shell hits by chance() and not by the place where the ship was going to be. A dodge beats it only in its window. The jump loads for 12 turns.
//
// Orders. t: seconds from the start of this turn, also more than 60: the order waits. No order is dropped.
//   fire { gun | arm, at, on, t, keep }  the railgun shoots one time at second t (keep: each time that it is loaded). Light shines from second t
//   missiles { n, at, on, t }, hold { gun | arm }, clear: forgets every order that waits
//   together { guns: [...], missiles: n, at, on, t, apart }  everything lands in the same second, as early as it can or at second t; apart: s between one and the next, in the order of the list, the missiles last
//   dodge { t } at a second, or dodge { of, lead }: so many s before the shell with this id lands. Until then the crew does not dodge by itself
//   guard { dodge, flak, decoy }: the crew does it at the right moment, as well as the captain can. dodge: true (the first shell) or 'through' (the first one that would find the shield down). flak, decoy: true, or the number of missiles that is worth it
//   go { move, on, near, to, hard }  move: close, open, circle, bow, cover, point, match, beside (on: an own ship, to: [x, z, y] in m from it), coast
//   flee: the jump loads (and the ship goes away when it has no other move), stay: no jump
// captain: 0 to 4 for each side. 0 flies the line, 2 also turns the side to the enemy that a shell hurts least, 4 also keeps the dodge for the shell that would go through.
import { FieldBattle } from './field-battle.js'; import { Melee } from './melee.js'; import { TICK, SHIELD, SPOIL, jet, power, depth } from './battle.js'; import { FAR, large, thrust, meet, way, shellTime, missileTime, eye, chance, aimed, cone, window, beats, approach } from './far-law.js';
const G = 10, MJ = 1e6, STEEL = 7850 /* law: kg/m3 */, NONE = [-9, -9, 0, 0], VITAL = new Set(['missiles', 'reactor', 'bridge', 'shield', 'drive']), KINDS = new Set(['slug', 'missile']), STEP = 5, H = TICK * STEP; // H: s between two looks of the pilot and of what is in flight
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), key = (o) => (o.do === 'hold' ? 'fire' : o.do) + (o.gun ?? o.arm ?? '');
const MIND = new Set(['fire', 'hold', 'missiles', 'dodge', 'guard', 'go']); // a new order of this kind takes the place of the one that waits
const velocity = (S) => [S.vel[0], S.vel[1], S.vy], from = (S, F) => [F.at[0] - S.at[0], F.at[1] - S.at[1], F.y - S.y], less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const far = (Base) => class extends Base {
  constructor(ships, { captain = [], ambush = null, start = FAR.start, laws = {}, ...o } = {}) {
    const turned = o.yaw || ships.map((_, k) => ((o.teams?.[k] ?? ships[k].team ?? Math.min(k, 1)) ? -1 : 1) * Math.PI / 2 + (o.seed ?? 1) * 7 % 9 / 10 - .4); /* both show the same side at the same angle, a little to the bow or the stern: .2 rad more for one ship moves its share of wins by 10 points */
    super(ships, { at: ships.map((_, k) => { const team = o.teams?.[k] ?? ships[k].team ?? Math.min(k, 1); return [team ? start : 0, ships.slice(0, k).filter((_, j) => (o.teams?.[j] ?? ships[j].team ?? Math.min(j, 1)) === team).length * 5000]; }), long: FAR.long, leave: FAR.jump.turns * FAR.secs, ...o, yaw: turned, laws: { ...laws, far: FAR } });
    for (const S of this.sides) { S.armed = S.guns.some((p) => p.arm === 'rail') || S.P.some((p) => p.stock > 0); /* a ship that never had a weapon for far away does not lose by having none */ S.captain = clamp(captain[S.k] ?? Math.round(S.skill * 4), 0, 4); S.dv = S.tank = FAR.dv * (S.ship.fit.dv > 0 ? 1 : 0); S.burnt = 0; S.hardEnd = -99; S.acc = null; S.guard = {}; S.dodge = NONE; S.go = null; for (const p of S.guns) if (p.need) p.cap = ambush?.on === S.k ? 0 : p.need; }
    this.first = this.sides.map((S) => this.energy(S)); if (ambush) this.trap(ambush);
  }
  get secs() { return FAR.secs; }
  // a hidden ship has already fired when the fight begins: { by, on }. Its shells land after FAR.ambush s
  trap({ by, on }) { const S = this.sides[by], F = this.sides[on], v = velocity(S); for (const p of S.guns) if (p.arm === 'rail' && this.runs(S, p)) { p.aim = p.i < 0 ? -1 : F.guns[0]?.i ?? -1; const m = this.send(S, { kind: 'slug', to: on, from: p.i, at: p.aim, t1: this.t, J: p.shot.J, long: p.shot.long * (p.T.punch ?? 1), wide: this.spread(S, p) }); p.aim = null; if (!m) continue; m.laid = true; /* he had the time to aim at a part of a ship that knew nothing */ p.cap = 0; const r = from(S, F), d = len(r), gone = Math.max(0, m.t1 - this.t - FAR.ambush), s = way(gone, m.v); m.p = m.p.map((x, k) => x + r[k] / d * s); m.t0 -= gone; m.t1 -= gone; } this.first = this.sides.map((q) => this.energy(q)); }

  // ---- orders
  take(k, list) {
    const S = this.sides[k], l = (list || []).flatMap((o) => (o.do === 'together' ? this.together(S, o) : [o])), late = this.exact ? 0 : (1 - this.wit(S)) * 1.5, fresh = new Set(l.filter((o) => MIND.has(o.do)).map(key)), all = l.some((o) => o.do === 'clear');
    const old = all ? [] : S.orders.filter((o) => !fresh.has(key(o))); if (all) for (const p of S.guns) { p.aim = null; p.once = false; }
    for (const o of l) { if (o.do === 'clear') continue; const t = this.t + Math.max(0, o.t || 0) + (o.t > 0 || o.do === 'fire' ? late * this.r() : 0); old.push(o.do === 'fire' ? { ...o, t: this.t, when: t } /* the gunner lays the gun now and shoots then */ : { ...o, t }); } S.orders = old.sort((a, b) => a.t - b.t); if (S.go) this.plates(S);
  }
  // the seconds at which each weapon has to leave, so that they land together or one after the other
  together(S, o) {
    const F = this.foe(S, o); if (!F) return []; const c = this.closing(S, F), d = this.away(S, F), guns = (o.guns || S.guns.filter((p) => p.arm === 'rail').map((p) => p.i)).map((i) => S.P[i]).filter((p) => p.need && p.ok), l = guns.map((p) => ({ o: { do: 'fire', gun: p.i, at: o.at, on: o.on }, ready: this.loads0(S, p) + 1.5, fly: shellTime })); if (o.missiles) l.push({ o: { do: 'missiles', n: o.missiles, at: o.at, on: o.on }, ready: 0, fly: missileTime });
    const T = Math.max(o.t || 0, ...l.map((q, i) => q.ready + q.fly(d - c * q.ready, c) - i * (o.apart || 0))); return l.map((q, i) => { const land = T + i * (o.apart || 0); let t = q.ready; for (let n = 0; n < 6; n++) t = Math.max(q.ready, land - q.fly(Math.max(0, d - c * t), c)); return { ...q.o, t }; });
  }
  loads0(S, p) { return p.need ? Math.max(0, p.need - p.cap) / (p.mw * MJ * Math.max(.05, 1 - p.hurt) * (p.run === 'inter' ? Math.max(.05, this.team(S, 'gunnery')) : 1)) / Math.max(.1, S.power) : 0; } // s until the gun is loaded, as engine() in battle.js loads it
  // what the screen and a captain ask before a shot: s until it can leave, s of flight, chance to hit a target that uses its thrust and does not dodge, and m of its cone
  ask(S, F, p) { const c = this.closing(S, F), d = this.away(S, F), g = Math.max(this.push(F), this.pushed(F.k)) * FAR.duty / G; if (p === 'missiles') return { ready: 0, secs: missileTime(d, c), chance: 1, cone: 0 }; const secs = p.arm === 'rail' ? shellTime(d, c) : 0, e = this.eyes(S); return { ready: this.loads0(S, p), secs, chance: secs ? chance(secs, g, e) : 1, cone: cone(secs, g * G, e) }; }
  eyes(S) { return eye({ level: S.level, skill: this.wit(S), blind: S.sensors.length > 0 && !S.sensors.some((p) => this.runs(S, p)) }); }
  comes(S) { return this.fly.filter((m) => m.to === S.k && KINDS.has(m.kind) && !m.dead && this.against(S, m)).sort((a, b) => a.t1 - b.t1); } // shells too: the flash of a railgun is plain to see
  obey(S, o) {
    const t = this.t, say = (x, y) => this.tell('order', S.k, { do: o.do, ...y }, x), no = (x) => say(x, { failed: true });
    switch (o.do) {
      case 'fire': { const own = S.guns.filter((p) => (o.gun != null ? p.i === o.gun : p.arm === o.arm)); for (const p of own) p.lock = p.laying ?? t; super.obey(S, o); /* laying: until when the gunner lays the gun on a new target. The second of the order comes on top, and a new order moves it */ for (const p of own) if (p.aim != null) { p.laying = p.lock; p.lock = Math.max(p.lock, o.when ?? t); p.once = p.arm === 'rail' && !o.keep; } return; }
      case 'guard': S.guard = { dodge: o.dodge || false, flak: +(o.flak || 0), decoy: +(o.decoy || 0) }; return void say(null);
      case 'dodge': if (o.of == null) return this.jink(S, no); S.plan = { of: o.of, lead: o.lead ?? 14 }; return void say(null, { of: o.of });
      case 'go': S.go = { move: o.move || (o.to ? 'point' : 'coast'), on: o.on, near: o.near, to: o.to && [...o.to], hard: !!o.hard }; S.dir = null; if (S.go.move === 'cover' && !this.shade(S)) { S.go.move = 'coast'; no('There is nothing to hide behind'); } this.helm(S); this.plates(S); return void say(null, { move: S.go.move, ...(o.hard && { hard: true }) });
      case 'stop': return this.obey(S, { ...o, do: 'go', move: 'match' });
      case 'burn': return this.obey(S, { ...o, do: 'go', move: o.way < 0 ? 'close' : o.way > 0 ? 'open' : 'coast' });
      case 'flee': { const why = this.stuck(S); if (why) return void no(`The ship cannot jump: ${why}`); if (!S.flee) { S.flee = 1; S.ran = S.early || 0; /* s that it loaded before the fight */ S.early = 0; say(`The Folder engine loads: ${FAR.jump.turns} turns until the jump, and everybody sees it`); } if (!S.go) { S.go = { move: 'open' }; this.helm(S); } return; }
      case 'stay': if (S.flee) { S.flee = 0; say('The jump is stopped'); } return;
    } return super.obey(S, o);
  }

  // ---- the sudden dodge
  ready(S) { return !large(S.ship.tonnes) && !S.anchored && this.t >= S.jets && this.t >= S.hardEnd + FAR.dodge.settle && S.dv > S.tank * FAR.dodge.cost && this.agile(S) > .5; }
  jink(S, no) {
    const t = this.t, D = FAR.dodge; if (!this.ready(S)) return void no(large(S.ship.tonnes) ? 'The ship is too large for a sudden dodge' : S.anchored ? 'The ship cannot dodge: anchored by cables' : t < S.jets ? 'The drive must rest first' : t < S.hardEnd + D.settle ? 'Not so soon after hard thrust' : 'The ship cannot dodge: no drive or no propellant');
    S.dodge = [t, t + D.secs, S.tank * D.cost / D.secs, this.exact ? 0 : this.r() * 6.28]; S.dodgeG = this.pushed(S.k) / G; S.jets = t + D.secs + D.rest; this.back(S); this.tell('order', S.k, { do: 'dodge' }, 'The ship dodges');
    if (!this.exact && this.r() < D.hurt) { const l = S.crew.filter((m) => m.state === 'fit' && !m.out), m = l[Math.floor(this.r() * l.length)]; if (m) { m.state = 'hurt'; m.cause = { id: null, by: -1, text: 'thrown against a wall' }; this.crewSay(S)('hurt', m, m.cause); } }
  }
  // the crew at the right moment. A better captain comes nearer to the middle of the window, and the best one keeps the dodge for the shell that finds the shield down
  watch(S) {
    if (S.plan) { const m = this.fly.find((q) => q.id === S.plan.of && !q.dead); if (!m) S.plan = null; else if (m.t1 - this.t <= S.plan.lead && (this.ready(S) || m.t1 - this.t < FAR.dodge.from + 1)) { /* it waits for the drive as long as it is of use */ S.plan = null; this.jink(S, (x) => this.tell('order', S.k, { do: 'dodge', failed: true }, x)); } }
    const g = S.guard; if (!(g.dodge || g.flak || g.decoy)) return; const l = this.comes(S); if (!l.length) return; const t = this.t, wild = FAR.dodge.wild[Math.round(S.captain)], near = (s) => l.reduce((n, m) => n + (m.kind === 'missile' && m.t1 - t < s ? 1 : 0), 0);
    if (g.flak && near(5.5) >= g.flak && (S.captain < 1.5 || near(5.5) * 2 >= near(26)) /* a few in front of many are bait: the usual flak takes them. A captain under 2 does not see it */ && t >= S.reload && t >= S.barrage) super.obey(S, { do: 'barrage' }); if (g.decoy && near(5) >= g.decoy && t >= S.decoy && S.decoys >= 3) super.obey(S, { do: 'decoy' });
    if (!g.dodge || S.plan || S.orders.some((o) => o.do === 'dodge') || !this.ready(S)) return; const G1 = this.pushed(S.k) / G, [a, z] = window(G1), m = S.captain >= 3.5 || g.dodge === 'through' ? this.worst(S, l) : l.find((q) => q.kind === 'slug' && q.t1 - t >= a); if (!m) return; m.nerve ??= (a + z) / 2 + this.gauss() * wild; if (m.t1 - t <= m.nerve) this.jink(S, () => {});
  }
  // the first shell that would find the shield down
  worst(S, l) { let Q = S.Q, on = S.on, t = this.t; const cap = this.cap(S), cool = this.cool(S); for (const m of l) { Q = Math.max(0, Q - cool * (m.t1 - t)); t = m.t1; if (!on && S.why !== 'dead' && Q <= SHIELD.back * cap && t >= S.held) on = true; if (!on) { if (m.kind === 'slug') return m; continue; } const j = jet(m.c); Q += m.kind === 'slug' ? m.J : j.J + j.dust; if (Q >= cap) on = false; } return null; }
  cool(S) { return super.cool(S) * FAR.cool; }
  back(S) { if (S.flee) { S.ran = Math.max(0, S.ran - FAR.jump.back * FAR.secs); this.tell('jump', S.k, { ran: S.ran }, null); } }

  // ---- motion
  push(S) { return super.push(S) > 0 ? thrust(S.ship.tonnes) * this.agile(S) : 0; }
  shade(S) { const F = this.foe(S, { on: S.go?.on }); if (!F) return null; let to = null, best = Infinity; for (const q of this.rocks.bodies) { const { c, r } = q.balls[0]; if (r < S.ship.len) continue; const w = [c[0] - F.at[0], c[2] - F.at[1], c[1] - F.y], n = len(w) || 1, m = (r + S.ship.len) / n, p = [c[0] + w[0] * m, c[2] + w[1] * m, c[1] + w[2] * m], d = Math.hypot(p[0] - S.at[0], p[1] - S.at[1], p[2] - S.y); if (d < best) { best = d; to = p; } } return to; }
  // a dodge that is planned: the hard thrust stops in time for it
  calm(S) { const m = S.plan && this.fly.find((q) => q.id === S.plan.of && !q.dead); return !!m && m.t1 - this.t - S.plan.lead < FAR.dodge.settle + H * 2; }
  // the pilot: the speed that he wants, and the push that brings it. law: he can always stop where he wants to
  helm(S) {
    const g = S.go, F = g && this.foe(S, { on: g.on }), hard = !!(g?.hard || g?.move === 'beside' && F?.k1 > 1) && !S.hot && !this.calm(S); S.k1 = hard ? FAR.g.hard : 1; S.acc = null; S.thrust = 0; if (!g || g.move === 'coast' || g.move === 'bow' || !(S.dv > 0)) return; const a = this.push(S) * S.k1; if (!(a > 0)) return; let want, v = velocity(S), slack = a * H * .6;
    if (g.move === 'point' || g.move === 'cover') { const to = g.move === 'cover' ? this.shade(S) : g.to; if (!to) return; const r = [to[0] - S.at[0], to[1] - S.at[1], (to[2] ?? S.y) - S.y], d = len(r) || 1, w = d < 50 ? 0 : Math.min(approach(d, a), (S.dv / Math.sqrt(S.k1) + len(v)) * .48); want = r.map((x) => x / d * w); }
    else { if (!F) return; const r = from(S, F), d = len(r) || 1, u = r.map((x) => x / d); v = less(v, velocity(F)); if (g.move === 'match') want = [0, 0, 0]; else if (g.move === 'beside') { const q = r.map((x, k) => x + (g.to?.[k] || 0)), n = len(q); want = q.map((x) => (n > 500 ? x / n * approach(n, a) : 0)); } else if (g.move === 'open') { if (S.dv < S.tank * (S.flee ? .03 : .1)) return; /* a jump needs propellant too */ want = u.map((x) => -x * 1e6); }
      else if (g.move === 'circle' && Math.abs(d - (g.near ??= d)) <= g.near * .15) { /* first it goes there, then it stays there */ const e = [-u[1], u[0], 0], n = len(e) || 1, side = Math.floor(this.t / FAR.secs) % 2 ? 1 : -1, w = side * a * FAR.secs / 2, in0 = clamp((d - g.near) / FAR.secs, -1, 1) * Math.min(a * FAR.secs / 4, approach(Math.abs(d - g.near), a)); want = u.map((x, k) => x * in0 + e[k] / n * w * 1.2); }
      else { const R = g.near ?? FAR.near, w = d > R ? Math.min(approach(d - R, a), (S.dv / Math.sqrt(S.k1) + Math.max(0, dot(v, u))) * .48) : -approach(R - d, a) * .5; want = u.map((x) => x * w); } }
    const e = less(want, v), n = len(e); if (n < slack) return; S.acc = e.map((x) => x / n); S.thrust = 1; if (hard) { S.hardEnd = this.t + H; if (S.flee && S.hardTurn !== this.turns) { S.hardTurn = this.turns; this.back(S); } }
  }
  // the ship turns to the enemy the side at which his heaviest shell does the least harm: thick plate in front, and not many machines in one line behind it. A captain under 2 does not think of it, unless the order says bow
  plates(S) {
    if (S.go?.move !== 'bow' && S.captain < 1.5) return; const F = this.foe(S, { on: S.go?.move === 'beside' ? null : S.go?.on }); if (!F || !(this.agile(S) > 0)) return; const gun = F.guns.filter((p) => p.shot && p.ok).sort((a, b) => b.shot.J - a.shot.J)[0]; if (!gun) return; const yaw = S.yaw, deep = depth(gun.shot.long), l = S.P.filter((p) => p.ok && (p.arm || VITAL.has(p.kind))); let best = Infinity, to = yaw, now = 0;
    for (let i = 0; i < 12; i++) { S.yaw = yaw + i * Math.PI / 6; const dir = this.los(S, F); let n = 0; for (const p of l) { let left = deep; for (const { q, box, ball } of this.line(S, p.p, dir)) { if (box) left -= box.t * this.tile(q, box.key); if (left <= 0) break; if (!ball) continue; const x = Math.min(left, q.kg / (q.area * STEEL)); if (q.ok) n += Math.min(1, gun.shot.J * x / deep / (q.kg * SPOIL)); left -= x; if (left <= 1e-6) break; } } /* as pierce() in battle.js */ if (!i) now = n; if (n < best) { best = n; to = S.yaw; } } S.yaw = yaw; if (best < now * .9) super.obey(S, { do: 'turn', yaw: yaw + wrap(to - yaw) });
  }
  move(h) {
    for (const S of this.here()) { const a = S.acc && S.thrust && S.dv > 0 ? this.pushed(S.k) : 0; if (a) { S.vel[0] += S.acc[0] * a * h; S.vel[1] += S.acc[1] * a * h; S.vy += S.acc[2] * a * h; S.burnt += a / G * h; }
      if (this.t <= S.dodge[1]) { const F = this.foe(S, {}), r = F ? from(S, F) : [1, 0, 0], d = Math.hypot(r[0], r[1]) || 1, b = FAR.dodge.g * G * h, c = Math.cos(S.dodge[3]), s = Math.sin(S.dodge[3]); S.vel[0] -= r[1] / d * c * b; S.vel[1] += r[0] / d * c * b; S.vy += s * b; }
      const x = S.at[0] + S.vel[0] * h, z = S.at[1] + S.vel[1] * h, y = S.y + S.vy * h; if (this.touch(S, x, y, z)) { S.vel = [0, 0]; S.vy = 0; S.go = null; S.acc = null; S.thrust = 0; this.tell('stop', S.k, {}, 'The ship stops before the rock'); } else { S.at[0] = x; S.at[1] = z; S.at[2] = y; } }
  }

  // ---- what is in flight
  send(S, o) {
    const m = super.send(S, o); if (!m || !KINDS.has(m.kind)) return m; const F = this.sides[m.to], slug = m.kind === 'slug', r = from(S, F), d = len(r) || 1, v = Math.max(0, dot(velocity(S), r) / d);
    m.p = [...S.at]; m.v = slug ? FAR.shell.speed + v : v; m.a = slug ? 0 : FAR.missile.push; m.burn = slug ? 0 : FAR.missile.burn; m.J0 = o.J ?? 0; m.burnt = F.burnt; m.eyes = this.eyes(S); m.t1 = this.t + Math.max(TICK, this.reach(m, F)) + m.id % 8 * .02; const e = this.log.at(-1); if (e?.id === m.id) e.t1 = m.t1; if (slug && S.P[m.from]) { S.P[m.from].flash = this.t; /* everybody sees it */ if (S.P[m.from].once) S.P[m.from].spent = true; } return m;
  }
  reach(m, F) { const age = this.t - m.t0, r = [F.at[0] - m.p[0], F.at[1] - m.p[1], F.y - m.p[2]], w = velocity(F), v = m.v + m.a * Math.min(age, m.burn), T = meet(r, w, v, m.a, Math.max(0, m.burn - age)), d = len(r) || 1, u = r.map((x) => x / d), hits = v + m.a * Math.min(T, Math.max(0, m.burn - age)) - dot(w, u); m.w = [r, w, v, T]; /* law: the energy at the end comes from the speed between the two */ if (T < Infinity) { m.J = m.J0 * (hits / FAR.shell.speed) ** 2; m.c = m.kind === 'slug' ? hits - FAR.shell.speed : hits / FAR.missile.like - 2000; } return T; }
  flight(h) { // every half second: a new course to the place where both will be
    for (const m of this.fly) { if (!m.p || m.dead || m.t1 - this.t <= h) continue; const F = this.sides[m.to], late = m.id % 8 * .02, T = this.reach(m, F), [r, w, v] = m.w, t = this.t; if (T === Infinity) { m.t1 = Infinity; if (t - m.t0 > FAR.secs * 10) { m.dead = true; this.tell('miss', m.to, { id: m.id, what: m.kind, by: 'lost' }); } }
      else m.t1 = t + Math.max(T, .01) + late; const q = Math.min(T, 600), e = [r[0] + w[0] * q, r[1] + w[1] * q, r[2] + w[2] * q], n = len(e) || 1, s = Math.min(n, way(h, v, m.a, Math.max(0, m.burn - (t - m.t0)))); for (let k = 0; k < 3; k++) m.p[k] += e[k] / n * s; }
  }
  look(S) { if (S.sees && this.n % 50 && !this.rocks.bodies.length && !this.rocks.clouds.length) return; super.look(S); } // in an empty place nobody gets lost: every 5 s is enough for the memory
  where(m) { return m.p ? [m.p[0], m.p[2], m.p[1]] : super.where(m); }
  land(m) {
    const S = this.sides[m.to]; if (!m.p || !S || S.end) return super.land(m); const t = this.t, D = S.dodge; this.landed = false;
    if (m.kind === 'slug') { const T = Math.max(.1, t - m.t0), p = chance(T, (S.burnt - m.burnt) / T, m.eyes), x = this.exact ? .5 : this.r(); if (x >= p) return void this.tell('miss', S.k, { id: m.id, what: 'slug', by: 'move', chance: p }); if (D[0] >= m.t0 && beats(t - D[0], S.dodgeG)) return void this.tell('miss', S.k, { id: m.id, what: 'slug', by: 'dodge', chance: p }); if (m.at >= 0 && !m.laid && !this.exact && this.r() >= aimed(T, m.eyes)) m.at = this.anywhere(S); m.lead = [...S.at]; m.lead[2] = S.y; S.dodge = NONE; super.land(m); S.dodge = D; } else super.land(m);
    if (this.landed) this.back(S);
  }
  // a shell from far away hits the ship, not the part that the gunner wanted: any part, the large ones more often
  anywhere(S) { const l = S.P.filter((p) => p.kind !== 'none'), n = l.reduce((s, p) => s + p.area, 0); let x = this.r() * n; for (const p of l) if ((x -= p.area) <= 0) return p.i; return l.at(-1).i; }
  tell(kind, k, o, say) { if (kind === 'impact' || kind === 'stopped' && o.by === 'shield') this.landed = true; return super.tell(kind, k, o, say); }
  // law: light and particles open with the distance, so the same place gets less by the square of it. Up to FAR.beam the base class counts the spot alone
  shine(S, F, p, J, h) { const d = this.away(S, F); S.shone = (S.shone || 0) + (d > FAR.beam ? J * (FAR.beam / d) ** 2 : J); return super.shine(S, F, p, d > FAR.beam ? J * (FAR.beam / d) ** 2 : J, h); }

  // ---- the clock
  engine(S, h) { super.engine(S, h); for (const p of S.guns) if (p.spent) { p.spent = p.once = false; p.aim = null; } }
  tick() { if (this.n % STEP === 0) { this.flight(H); for (const S of this.here()) { this.watch(S); this.helm(S); } } super.tick(); }
  field() {
    if (this.over) return; for (const S of this.here()) { const runs = S.flee || S.go?.move === 'open' || S.go?.move === 'cover', l = this.foes(S); S.unseen = runs && l.length && l.every((F) => !(this.many ? this.seesPair(F.k, S.k) : F.sees)) ? (S.unseen || 0) + 1 : 0; }
    const gone = this.here().filter((S) => { const l = this.foes(S); return l.length && (S.unseen >= FAR.hidden || l.every((F) => this.away(S, F) > FAR.away) && (S.flee || S.go?.move === 'open')); }); if (gone.length > 1 && gone.length === this.here().length) return void this.finish(null, 'apart', 'Both sides are away'); /* nobody is the first */ for (const S of gone) { if (this.over) return; this.escape(S, S.unseen >= FAR.hidden ? `${S.ship.name} is away: nobody sees it any more` : `${S.ship.name} is away: more than ${FAR.away / 1e6} million meters from the enemy`); }
    // a gun that nobody can serve is no weapon. After FAR.vain such turns the ship is beaten, when an enemy still has one that reaches it. A ship that runs has a chance
    const force = (S) => power({ P: S.guns.filter((p) => (p.arm === 'rail' || this.foes(S).some((F) => this.away(S, F) < FAR.beam * 2)) && this.runs(S, p)) }); for (const S of this.here()) { if (this.over) return; const tries = ['open', 'cover'].includes(S.go?.move) || S.go?.move === 'close' && S.guns.some((p) => this.runs(S, p)) /* it still has light, and comes nearer */, idle = S.armed && !S.flee && !tries && !force(S) && !S.P.some((p) => p.ok && p.stock > 0) && !(S.party.n > 0); S.vain = idle && this.foes(S).some(force) ? (S.vain || 0) + 1 : 0; if (S.vain >= FAR.vain) this.beat(S, 'arms', `${S.ship.name} is out of the fight: nobody can serve its weapons`); }
    if (this.over || this.turns < this.long || this.here().some((S) => S.party.n > 0)) return; const l = [...new Set(this.here().map((S) => S.team))].map((team) => ({ team, w: this.here().reduce((n, S) => n + (S.team === team ? force(S) : 0), 0) })).sort((a, b) => b.w - a.w), best = l[0] && l[0].w > (l[1]?.w || 0) * 1.5 ? l[0].team : null; this.finish(best, 'breaks off', best == null ? 'The ships break off' : 'The weaker side breaks off');
  }
};
export const FarBattle = far(FieldBattle), FarMelee = far(Melee);
