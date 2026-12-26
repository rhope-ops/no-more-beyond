// The fight: two ships, turns of 60 s, both plans at once, in 3D. Pure: no drawing, no clock, every chance from the seed. The laws: duel-law.js. Who plans: duel-mind.js or the player.
//   const b = new Duel([shipA, shipB], { seed, at })   ship: see sheet(); at: [{ p, v, n }, …]
//   b.turn([orderA, orderB]) or b.begin(orders), b.tick() until it gives false. b.log: what happened, { t, k, kind, … }
//   order: { go: [x, y, z] | null, face: 'foe' | [x, y, z], off: degrees to the right of the enemy, last: the final angle, a way or degrees to the right of the enemy (it turns there at the end of the turn), fire: { gun id: second | 'best' | 'steady' | null }, missiles: { n, t }, chaff: true, rads: 'open' | 'closed', crew: 'stations', spool: true, fold: [x, y, z] }
import { SECS, G, GENTLE, UP_AGAIN, BASE, HEAT, ARMS, MOUNT, SHIELD, ARMOR, FOLD, SEEN, PULSE, WEAR, add, sub, mul, len, unit, dot, angle, toward, axis, clamp, burnTo, poseAt, between, clear, aimAt, broad, dodged, beamAt, seek, flight, section, through, foldRange, foldHeat } from './duel-law.js';
const GIVES_UP = .15, QUIET = 8; // share of the hull · turns without a shot after which both go their way
export function dice(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// the sheet of a ship. guns: [kind, mount, yaw, k] k: how large it is. tough: the share of the crew that works in a hard burn. cool: how well its radiators work. shocked: how much a pulse does to it. The size of a ship is its hull; larger ships also hit harder
export function sheet({ name = 'Ship', guns = [['slug', 'fixed'], ['beam', 'narrow'], ['light', 'wide']], shield = 'arc', yaw = 0, holds = 1, missiles = 12, pulse = 0, chaff = 2, people = 20, tough = 0, folder = 1.5, cool = 1, sink = 1, shocked = 0, ...own } = {}) {
  const Z = { ...BASE, ...own }, k = Z.hull / BASE.hull, m = (id, kind, at, hp, more) => ({ id, kind, at, hp: hp * k, max: hp * k, ...more }), n = {}; return { name, ...Z, bites: Math.sqrt(k), people, tough, missiles, pulse, chaff, folder, cool, sink, shocked, shield: { kind: shield, yaw, holds }, mods: [
    ...guns.map(([kind, mount = 'fixed', w = 0, size = 1]) => { n[kind] = (n[kind] || 0) + 1; return m(`${kind}${n[kind]}`, kind, mount === 'fixed' ? 'nose' : 'side', 20 * MOUNT[mount].hard * Math.sqrt(size), { mount, yaw: w, size, gun: true }); }),
    ...(missiles || pulse ? [m('tubes', 'tubes', 'side', 14)] : []), m('bridge', 'bridge', 'nose', 36), m('shield', 'shield', 'side', 16), ...(folder ? [m('folder', 'folder', 'stern', 16)] : []), m('engines', 'engines', 'stern', 40), m('rad1', 'rad', 'side', 6), m('rad2', 'rad', 'side', 6), m('rad3', 'rad', 'stern', 6)] };
}
// The two ships of the test fights. Resolution, a line cruiser of the Extrasolar Union: a spine gun, a battery on each side, missiles, a few pulse heads, people in cradles. Casting Vote, a cruiser of The Congress: beams, no people, so it works in any burn; it stores much heat and cools badly, so a long fight is bad for it, and a pulse hurts it
// dock: { shield: 'arc' | 'bubble', main: 'fixed' | 'narrow' } what the player had set there
export const RESOLUTION = ({ shield = 'arc', main = 'fixed' } = {}) => sheet({ name: 'Resolution', turn: 2.5, guns: [['slug', main, 0, 1.2], ['slug', 'side', -90, 2.8], ['slug', 'side', 90, 2.8], ['light', 'wide']], shield, missiles: 8, pulse: 4, people: 54 });
export const CASTING = () => sheet({ name: 'Casting Vote', hard: 3.5, turn: 4, long: .3, wide: .36, guns: [['beam', 'narrow', 0, .9], ['slug', 'side', -90, .8], ['slug', 'side', 90, .8], ['light', 'wide']], shield: 'bubble', holds: .65, missiles: 6, people: 44, tough: 1, hull: 62, cool: .95, sink: 1.6, shocked: 1 });
const START = [{ p: [-150, 0, 0], v: [0, 0, 0], n: [1, 0, 0] }, { p: [150, 0, 0], v: [0, 0, 0], n: [-1, 0, 0] }];
export class Duel {
  constructor(ships, { seed = 1, at = START, rocks = [] } = {}) {
    this.rocks = rocks;    this.t = 0; this.turns = 0; this.seed = seed; this.roll = dice(seed); this.fly = []; this.log = []; this.over = null; this.quiet = 0; this.id = 0; this.mean = false;
    this.s = ships.map((spec, k) => ({ k, spec, name: spec.name, turn: spec.turn, hard: spec.hard, p: [...at[k].p], v: [...(at[k].v || [0, 0, 0])], n: unit(at[k].n), a: [0, 0, 0], since: -99, heat: spec.heat ?? 10, hull: spec.hull, armor: { nose: ARMOR.nose, left: ARMOR.side, right: ARMOR.side, stern: ARMOR.stern }, mods: spec.mods.map((m) => ({ ...m, load: m.gun || m.kind === 'tubes' ? 1 : 0 })), sh: SHIELD[spec.shield.kind].holds * spec.bites * spec.shield.holds, down: -1, stun: -1, people: spec.people, missiles: spec.missiles, pulse: spec.pulse, chaff: spec.chaff, spool: 0, unseen: 0, loud: 0, open: !spec.quiet, end: null })); for (const s of this.s) { const F = this.foe(s.k); s.eye = { p: [...F.p], v: [...F.v], t: 0 }; } // eye: where a ship last saw its enemy
  }
  // a copy that can be played on, for a captain who looks ahead. Chances become their mean
  copy() { const b = Object.create(Duel.prototype); Object.assign(b, this, { log: [], mean: true, fly: this.fly.map((m) => ({ ...m })), s: this.s.map((s) => ({ ...s, p: [...s.p], v: [...s.v], n: [...s.n], a: [...s.a], armor: { ...s.armor }, mods: s.mods.map((m) => ({ ...m })) })) }); return b; }
  foe(k) { return this.s[1 - k]; }
  get d() { return len(sub(this.s[0].p, this.s[1].p)); }
  mod(s, id) { return s.mods.find((m) => m.id === id && m.hp > 0); }
  share(s, kind) { let a = 0, z = 0; for (const m of s.mods) if (m.kind === kind) { a += Math.max(0, m.hp); z += m.max; } return z ? a / z : 0; }
  drive(s) { const e = this.share(s, 'engines'); return e <= 0 ? 0 : .4 + .6 * e; }
  say(k, kind, more) { if (!this.mean) this.log.push({ t: this.t, k, kind, ...more }); }
  // chance p: a yes or no in a true fight, a share in a look ahead
  luck(p) { return this.mean ? p : this.roll() < p ? 1 : 0; }
  // ---------- a turn
  begin(orders) {
    this.turns++; this.t0 = this.t; this.sec = 0; this.s.forEach((s, k) => {
      const o = s.o = orders[k] || {}; s.loud = 0; s.shot = false; s.books = { guns: 0, shield: 0, engines: 0, cooled: 0 }; /* where the heat of this turn came from, for the words of the page */ s.main = true; s.once = {}; s.hot = {}; if (o.spool && this.mod(s, 'folder') && !s.spool) { s.spool = 1; this.say(k, 'spool'); } else if (s.spool && o.spool === false) s.spool = 0;
      s.jump = o.fold && s.spool > FOLD.spool && this.mod(s, 'folder') ? o.fold : null; if (s.jump) s.main = false; s.plan = s.jump && o.stay ? this.beside(s, 0) : burnTo(s, s.jump ? null : o.go, { share: this.drive(s) }); if (this.drive(s) <= 0) s.plan = { hard: false, u: s.n, a: 0, t1: 0, t2: SECS, end: add(s.p, s.v, SECS) }; if (s.plan.hard) this.warm(s, HEAT.start, 'engines');
      s.open = !s.plan.hard && o.rads !== 'closed'; s.ride = s.plan.hard && o.crew !== 'stations' && s.spec.tough < 1; s.aims = {}; for (const m of s.mods) if (m.gun && o.fire?.[m.id] != null) s.aims[m.id] = o.fire[m.id]; if (s.plan.hard && !s.ride && s.spec.tough < 1) this.hurt(s, s.plan); s.at = {}; for (const m of s.mods) if (m.gun && m.kind !== 'light' && m.hp > 0 && (s.aims[m.id] === 'best' || s.aims[m.id] === 'steady')) s.at[m.id] = this.moment(s, m).t; s.wave = o.missiles?.n > 0 ? { ...o.missiles } : null;
    });
  }
  // the best second for a gun, as far as its crew can know it: the enemy goes on as now, this ship flies its plan. -> { t, d, k } k: what the shot is worth then. t 0 and k 0: the gun never points at it
  moment(s, m, plan = s.plan, o = s.o) {
    const F = this.foe(s.k), A = ARMS[m.kind], M = MOUNT[m.mount], full = A.load * (plan.hard && s.spec.tough < 1 ? 9 : 1), want = (p, t) => (Array.isArray(o.face) ? unit(o.face, s.n) : axis(unit(sub(add(F.p, F.v, t), p), s.n), -(o.off || 0))); let best = { t: 0, d: this.d, k: 0 };
    for (let t = 1; t < SECS - 4; t += 4) { if (m.load + t / full < 1) continue; const q = poseAt(s, plan, t, want), f = add(F.p, F.v, t), w = sub(f, q.p), d = len(w), u = unit(w); if (angle(axis(q.n, m.yaw), u) > M.half || this.rocks.length && between(q.p, f, this.rocks)) continue; const k = (m.kind === 'beam' ? beamAt(1, d, A.far * M.far) : aimAt(m.kind, d, A.far * M.far) * (.4 + .6 * dodged(0, F.hard * G, d / A.speed, broad(F.spec, F.n, u)))) * (1 - t * .003); if (k > best.k * 1.03) best = { t, d, k }; } return best;
  }
  hurt(s, plan) { const n = Math.round(s.people * (1 - s.spec.tough) * .08 * (plan.t2 - plan.t1) / 30 * s.hard); s.people -= n; if (n) this.say(s.k, 'hurt', { n }); }
  end() {
    // a captain who cannot win any more gives up: little hull left, and the other has more than twice as much. brave: this one fights on (the player decides)
    if (!this.over) for (const s of this.s) { const a = s.hull / s.spec.hull, z = this.foe(s.k).hull / this.foe(s.k).spec.hull; const vote = a < (s.spec.yields || 0); /* a ship may give up sooner */ if (!s.spec.brave && (vote || a < GIVES_UP && z > 2 * a)) { s.end = vote ? 'vote' : 'hopeless'; this.say(s.k, 'yields', { why: s.end }); this.finish(1 - s.k, s.end, s.k); break; } }
    if (!this.over && this.s.some((s) => s.shot)) this.quiet = 0; else if (!this.over && ++this.quiet >= QUIET) this.finish(null, 'apart', 0);
    for (const s of this.s) { if (s.spool) s.spool++; const F = this.foe(s.k); if (this.sees(F, s)) s.unseen = Math.max(0, s.unseen - .5); else s.unseen++; if (s.unseen >= SEEN.away && !this.over) this.finish(null, 'away', s.k); } }
  turn(orders) { this.begin(orders); while (this.tick()); return this; }
  cold(s) { return !s.open && !s.loud && s.heat < HEAT.cold; }
  sees(a, b) { return (!this.cold(b) || len(sub(a.p, b.p)) < SEEN.cold) && !(this.rocks.length && between(a.p, b.p, this.rocks)); }
  tick() {
    if (this.over) return false; const [A, B] = this.s; for (const s of this.s) this.move(s); for (const s of this.s) if (s.jump && this.sec === (s.o.stay ? FOLD.at : 2)) this.fold(s); for (const s of this.s) this.cool(s);
    this.sec++; this.t++; for (const s of this.s) { const F = this.foe(s.k); if (this.sees(s, F)) s.eye = { p: [...F.p], v: [...F.v], t: this.t }; } for (const s of [A, B]) if (!s.end) this.guns(s); this.lands(); for (const s of this.s) this.broken(s); if (this.over) return false; if (this.sec >= SECS) { this.end(); return false; } return true;
  }
  // heat is a share of what the ship can store. sink: how much more that is than usual
  warm(s, x, by = 'guns') { s.heat += x / s.spec.sink; if (s.books) s.books[by] += x / s.spec.sink; }
  move(s) {
    const q = s.plan, t = this.sec, F = this.foe(s.k), on = q.a > 0 && t + 1 > q.t1 && t < q.t2, part = on ? Math.min(1, q.t2 - t, t + 1 - q.t1) : 0, a = mul(q.u, q.a * part); if (len(sub(a, s.a)) > q.a * .3 + 1e-9) { s.jolt = len(sub(a, s.a)); s.since = this.t; } s.a = a; s.p = add(add(s.p, s.v), a, .5); s.v = add(s.v, a); if (this.rocks.length) { const c = clear(s.p, this.rocks); if (c !== s.p) { const u = unit(sub(c, s.p)), w = dot(s.v, u); s.p = c; if (w < 0) s.v = add(s.v, u, -w); } } // the helm slides round a rock
    const want = q.hard && t < q.t2 ? q.u : this.want(s, F); s.n = toward(s.n, want, s.turn * (.5 + .5 * Math.min(1, this.drive(s) + .3))); if (on) s.loud = Math.max(s.loud, q.hard ? 2 : 1); s.up = !s.ride || t < q.t1 - 3 || t >= q.t2 + UP_AGAIN;
    if (on) this.warm(s, (q.hard ? HEAT.burn : HEAT.gentle * q.a / (GENTLE * G)) * part / SECS, 'engines');
  }
  want(s, F) {
    // the helm lets a loaded gun that points at the enemy fire first, then it turns
    if (!s.plan.hard && this.sec < 14 && !F.end) for (const m of s.mods) if (m.gun && m.hp > 0 && m.load >= 1 && s.aims[m.id] != null && !s.once[m.id] && !(s.at[m.id] > 14) && s.main && (m.mount === 'fixed' || m.mount === 'side') && this.bears(s, m, F, 4)) return axis(unit(sub(F.p, s.p), s.n), -m.yaw);
    const z = s.o.last != null && (Array.isArray(s.o.last) ? unit(s.o.last, s.n) : axis(unit(sub(F.p, s.p), s.n), -s.o.last)); if (z && this.sec >= SECS - 2 - angle(s.n, z) / s.turn) return z; const f = s.o.face; if (Array.isArray(f)) return unit(f, s.n); return axis(unit(sub(F.p, s.p), s.n), -(s.o.off || 0)); }
  // what the shield holds when nothing has hit it
  shieldTop(s) { return SHIELD[s.spec.shield.kind].holds * s.spec.bites * s.spec.shield.holds * this.share(s, 'shield'); }
  cool(s) {
    const r = this.share(s, 'rad'), c = (HEAT.closed + (s.open ? (HEAT.open - HEAT.closed) * r : 0)) * s.spec.cool - (s.spec.shield.kind === 'bubble' && this.mod(s, 'shield') ? HEAT.bubble : 0); if (s.books) s.books.cooled += Math.min(s.heat, c / SECS); s.heat = Math.max(0, s.heat - c / SECS + (s.spool ? HEAT.spool / SECS / s.spec.sink : 0));
    const S = SHIELD[s.spec.shield.kind], top = this.shieldTop(s); if (this.t > s.down) s.sh = Math.min(top, s.sh + S.back * (s.spec.mends ?? 1) * s.spec.bites / SECS); if (s.up) for (const m of s.mods) if (m.gun) m.load = Math.min(1, m.load + (s.heat > HEAT.glow ? HEAT.slow : 1) * (.4 + .6 * s.people / s.spec.people) / ARMS[m.kind].load); else if (m.kind === 'tubes') m.load = Math.min(1, m.load + 1 / ARMS.missile.load);
    if (this.sec === SECS - 1 && s.heat > HEAT.limit) this.scorch(s);
  }
  // over the limit the parts that made the heat burn out
  scorch(s) { let n = Math.ceil((s.heat - HEAT.limit) / 10); const l = s.mods.filter((m) => m.hp > 0 && (s.hot?.[m.id] || m.kind === 'engines' && s.plan.hard || m.kind === 'folder' && s.jump)); for (const m of l) if (n-- > 0) { m.hp = Math.max(m.kind === 'engines' ? m.max * .15 : 0, m.hp - m.max * (this.mean ? .4 : .25 + this.roll() * .5)); this.say(s.k, 'burnt', { id: m.id, dead: m.hp <= 0 }); } }
  fold(s) { const d = len(sub(s.jump, s.p)), far = Math.min(d, foldRange(1, s.spec.folder)), off = far * FOLD.off, u = unit(sub(s.jump, s.p)), miss = this.mean ? [0, 0, 0] : mul(unit([this.roll() - .5, this.roll() - .5, this.roll() - .5]), off * this.roll()), was = s.p, wall = this.rocks.length && between(was, add(was, u, far), this.rocks); if (wall) { const bad = this.luck(.5); this.say(s.k, 'blind', { bad }); if (bad) { s.hull -= s.spec.hull * 1.2 * bad; if (s.hull <= 0 && !this.mean) { s.end = 'fold'; this.say(s.k, 'yields', { why: 'fold' }); return this.finish(1 - s.k, 'fold', s.k); } } } s.p = clear(add(add(s.p, u, far), miss), this.rocks); this.warm(s, foldHeat(far), 'engines'); s.down = this.t + FOLD.bare; s.main = false; s.spool = 0; s.loud = 2; s.since = this.t; s.jolt = 1; s.leapt = this.t; this.say(s.k, 'fold', { from: was, to: s.p }); if (s.o.stay) { s.plan = this.beside(s, this.sec + 1); s.n = this.want(s, this.foe(s.k)); } } // the folder sets the ship down with its nose where the order wants it
  // gentle thrust that makes the ship as fast as its enemy, for a jump beside it
  beside(s, t1) { const v = sub(this.foe(s.k).v, s.v), a = Math.min(GENTLE * G * this.drive(s), len(v) / 15); return { hard: false, u: unit(v, s.n), a, t1, t2: Math.min(SECS, t1 + (a > 0 ? len(v) / a : 0)), end: s.p }; }
  // ---------- guns
  bears(s, m, F, slack = 0) { const M = MOUNT[m.mount]; return angle(axis(s.n, m.yaw), unit(sub(F.p, s.p))) <= M.half + slack; }
  guns(s) {
    const F = this.foe(s.k), d = this.d, sees = this.sees(s, F); for (const m of s.mods) {
      const when = s.aims[m.id]; if (when == null || !m.gun || m.hp <= 0 || m.load < 1 || F.end || this.t < s.stun) continue; if (m.kind !== 'light' && !s.main) continue; /* a jump empties the large guns for the turn */ if (!sees || !this.bears(s, m, F)) continue;
      if (m.kind !== 'light' && (s.once[m.id] || this.sec < s.at[m.id])) continue; if (typeof when === 'number' ? this.sec < when : when === 'steady' ? this.t - F.since < 2 && this.sec < SECS - 4 || F.plan.hard && F.a[0] === 0 && F.a[1] === 0 && F.a[2] === 0 && this.sec < F.plan.t2 : false) continue; this.shoot(s, m, F, d);
    }
    if (s.wave && this.t > s.stun && this.sec >= (s.wave.t || 1) && s[s.wave.pulse ? 'pulse' : 'missiles'] > 0 && this.mod(s, 'tubes')?.load >= 1 && sees && !F.end) { const pulse = !!s.wave.pulse, n = Math.min(s.wave.n, s[pulse ? 'pulse' : 'missiles'], 4); s[pulse ? 'pulse' : 'missiles'] -= n; this.mod(s, 'tubes').load = 0; this.warm(s, n * ARMS.missile.heat); s.wave = null; s.loud = Math.max(s.loud, 1); s.shot = true; const secs = flight(d); this.fly.push({ id: ++this.id, k: s.k, to: F.k, kind: 'missile', pulse, n, t0: this.t, t1: this.t + secs, from: [...s.p] }); this.say(s.k, 'launch', { what: pulse ? 'pulse' : 'missile', n, id: this.id, secs }); }
  }
  shoot(s, m, F, d) {
    const A = ARMS[m.kind], M = MOUNT[m.mount]; m.load = 0; this.warm(s, A.heat * m.size * (M.heat ?? 1)); s.hot[m.id] = s.once[m.id] = true; s.loud = 2; s.shot = true; const dim = this.cold(F) && d > SEEN.dim ? .5 : 1, crew = s.up ? 1 : .8;
    if (m.kind === 'beam') { this.say(s.k, 'beam', { id: m.id, d }); this.strike(F, s.p, beamAt(A.bite * m.size * s.spec.bites, d, A.far * M.far) * dim * crew, 'beam', s.k, undefined, m.id); return; }
    const secs = d / A.speed, chance = aimAt(m.kind, d, A.far * M.far) * dim * crew * this.gunner(s), steady = this.t - F.since >= 2; this.fly.push({ id: ++this.id, k: s.k, to: F.k, kind: m.kind, gun: m.id, bite: A.bite * m.size * s.spec.bites, chance, t0: this.t, t1: this.t + secs, from: [...s.p], aim: { p: [...F.p], v: [...F.v], a: steady ? [...F.a] : [0, 0, 0] }, d }); this.say(s.k, 'launch', { what: m.kind, gun: m.id, id: this.id, secs });
  }
  gunner(s) { return s.spec.gunnery ?? 1; }
  lands() {
    for (const m of this.fly) {
      if (m.t1 > this.t || m.done) continue; m.done = true; const F = this.s[m.to], S = this.s[m.k]; if (F.end) continue; const T = this.t - m.t0;
      if (m.kind === 'missile') { this.wave(m, F, S); continue; }
      if (this.rocks.length && between(m.from, F.p, this.rocks)) { this.say(m.to, 'miss', { what: m.kind, id: m.id, rock: true }); continue; } const want = add(add(m.aim.p, m.aim.v, T), m.aim.a, T * T / 2), miss = Math.max(0, len(sub(F.p, want)) - .05), fold = F.leapt > m.t0, p = fold ? 0 : m.chance * dodged(miss, F.plan.hard ? len(F.a) : 0, T, broad(F.spec, F.n, unit(sub(m.from, F.p)))), hit = this.luck(p); if (!hit) { this.say(m.to, 'miss', { what: m.kind, id: m.id, miss: F.plan.hard && len(F.a) > 0 ? Math.max(miss, 1) : miss }); continue; } this.strike(F, m.from, m.bite * hit, m.kind, m.k, m.id, m.gun);
    }
    if (this.fly.length > 30) this.fly = this.fly.filter((m) => !m.done);
  }
  wave(m, F, S) {
    let n = m.n; if (F.leapt > m.t0) { this.say(F.k, 'miss', { what: 'missile', id: m.id, n }); return; } const flak = this.share(F, 'light') > 0 || F.spec.flak ? 1 : 0, shot = this.mean ? flak * 1.2 : flak * (1 + (this.roll() < .4 ? 1 : 0)); n = Math.max(0, n - shot); if (shot) this.say(F.k, 'flak', { n: Math.min(m.n, shot), id: m.id }); let p = seek(F.heat);
    if (n > 0 && F.chaff > 0 && F.o?.chaff !== false && F.heat > 15) { F.chaff--; p *= F.heat > HEAT.glow ? .75 : .4; this.say(F.k, 'chaff', { id: m.id, hot: F.heat > HEAT.glow }); }
    if (m.pulse) return this.shock(F, this.mean ? n * p : Array.from({ length: n }, () => (this.roll() < p ? 1 : 0)).reduce((a, c) => a + c, 0), m);
    const to = unit(sub(m.from, F.p)); if (this.mean) { if (n * p > .01) this.strike(F, m.from, ARMS.missile.bite * n * p, 'missile', m.k, m.id); return; } for (let i = 0; i < n; i++) if (this.roll() < p) { const from = unit(add(to, unit([this.roll() - .5, this.roll() - .5, this.roll() - .5]), 1.1)); this.strike(F, add(F.p, from, 50), ARMS.missile.bite * (S.spec.warhead || 1), 'missile', m.k, m.id); } else this.say(F.k, 'miss', { what: 'missile', id: m.id });
  }
  // a pulse stops the guns of machines and heats their minds. People feel nothing. A shield that stands lets a fifth of it through
  shock(F, n, m) { const up = F.sh > 4 && this.t > F.down, k = n * F.spec.shocked * (up ? .4 : 1); if (k <= 0) return this.say(F.k, 'miss', { what: 'pulse', id: m.id, n }); F.stun = Math.max(F.stun, this.t) + k * PULSE.secs; F.heat += k * PULSE.heat; F.sh = Math.max(0, F.sh - n * 3); this.say(F.k, 'hit', { what: 'pulse', sec: 'all', bite: 0, held: 0, secs: k * PULSE.secs, id: m.id, d: 0 }); }
  strike(F, from, bite, kind, by, id, gun) {
    const u = unit(sub(from, F.p)), sec = section(F.n, u), wall = sec === 'side' ? (dot(u, axis(F.n, 90)) > 0 ? 'right' : 'left') : sec, Z = F.spec.shield, on = this.share(F, 'shield') > 0 && this.t > F.down && angle(axis(F.n, Z.yaw), u) <= SHIELD[Z.kind].half; let held = 0; if (on) { held = Math.min(F.sh, bite); F.sh -= held; if (Z.kind === 'arc') this.warm(F, held * HEAT.arc / F.spec.bites, 'shield'); } const left = bite - held; F.took = (F.took || 0) + bite; this.say(F.k, 'hit', { what: kind, sec, wall, bite, held, id, gun, d: len(sub(from, F.p)) }); if (left <= .01) return;
    const hurt = through(left, F.armor[wall]), l = F.mods.filter((m) => m.hp > 0 && m.at === sec && (m.mount !== 'side' || m.yaw === (wall === 'left' ? -90 : 90))); /* a hit on one side cannot reach the battery on the other */ F.armor[wall] = Math.max(0, F.armor[wall] - left * WEAR / F.spec.bites); F.hull -= hurt; if (F.open && sec !== 'nose' && this.share(F, 'rad') > 0) { const r = F.mods.find((m) => m.kind === 'rad' && m.hp > 0); r.hp -= r.max * (this.mean ? .6 : this.roll() < .6 ? 1 : 0); if (r.hp <= 0) this.say(F.k, 'lost', { id: r.id }); }
    const men = F.people * hurt / F.spec.hull * .45; F.people = Math.max(0, F.people - (this.mean ? men : Math.floor(men + this.roll())));
    if (!l.length) return; if (this.mean) { for (const m of l) m.hp -= hurt * .8 / l.length; return; } const m = l[Math.floor(this.roll() * l.length)]; m.hp -= hurt * .8; this.say(F.k, m.hp <= 0 ? 'lost' : 'dent', { id: m.id }); if (m.hp <= 0 && m.kind === 'folder' && F.spool) F.spool = 0; else if (m.kind === 'folder' && F.spool) { F.spool = 0; this.say(F.k, 'nofold'); }
  }
  broken(s) { if (s.end || this.over || this.mean && s.hull > 0) return; const big = (m) => m.gun && m.kind !== 'light', armed = !s.spec.mods.some(big) && !s.spec.missiles || s.mods.some((m) => big(m) && m.hp > 0) || (s.missiles > 0) && this.mod(s, 'tubes'), why = s.hull <= 0 ? 'hull' : !this.mod(s, 'bridge') ? 'bridge' : !this.mod(s, 'engines') ? 'engines' : !armed ? 'guns' : s.people <= s.spec.people * .5 ? 'crew' : null; if (!why) return; s.end = why; this.say(s.k, 'yields', { why }); this.finish(1 - s.k, why, s.k); }
  finish(won, how, k) { this.over = { won, how, k, t: this.t, turns: this.turns }; this.say(k, 'over', this.over); }
}
