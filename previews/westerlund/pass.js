// A turn of the fight with firing windows: 60 s that run while the player looks, and in it three windows: two strikes of the own ship, one of the enemy. Pure.
//   const b = new Pass([own, foe, …], { seed, at })   b.look() → what each enemy may do   b.engage({ face, range, match, aims }) → the moments of the turn   while (b.tick());
//   b.volley(k, got, t): the weapons of ship k fire, → shots for the film. got: one share for all weapons, or { id: share }   b.hasty(k, t): the shot of an enemy that was quicker   b.shown(k, t): what a ship shows while shots are still on their way
// Hull, armor, shields and parts are those of duel.js. Where the ships are: flight.js. What a weapon can do and when: volley.js. What the enemies want: foes.js
import { Duel } from './duel.js'; import { ARMS, HEAT, SECS, SHIELD, WEAR, add, angle, cross, dot, len, sub, through, unit } from './duel-law.js'; import { beats, fly } from './flight.js'; import { CREW, GUNNERS, SAVES, WEAPON, guard, might, moment, place } from './volley.js'; import { MOVES, choose } from './foes.js'; import { PERFECT, SHAKEN, SNAP, SURE, gate, passOf, sum } from './gate.js';
const RATE = 4.6; // seconds of the rules in one second of film (duel-reel.js)
export const HARM = 34 /* what a volley of 1 does before shield and armor */, FAST = 1.5 * RATE /* no slug flies longer than 1.5 s of film */, GAP = .17 * RATE, MOST = .38 /* of the hull: the most that one volley of an enemy breaks. More for the one huge shot that it winds up */, REST = 15 /* seconds from one window to the next */, LAST = 49 /* no window opens later, so that its shots land in the same turn */, SWIM = 2.4 * RATE /* missiles on their way */;
export const WARM = { fly: 5, shield: .5, cool: 27, rest: 1.7 /* a ship that holds all fire cools so much faster */, hot: 72, limit: 100 };
export const FOLDS = 2; // turns that a folder charges before the ship can get away
export const STRIKES = 2; // windows of the own ship in one turn. Each gives its part of the damage and of the heat
const MENDS = 1; // how fast a shield comes back, against duel.js
export const PARTS = { hull: 'Hull', guns: 'Weapons', engines: 'Engines', rad: 'Radiators', shield: 'Shield generator' };
const NAMES = { slug1: 'Great railgun', slug2: 'Port battery', slug3: 'Starboard battery', beam1: 'Beam', light1: 'Light guns', light2: 'Port guns', light3: 'Starboard guns', tubes: 'Missiles' }, SIZE = { lance: 1.2, battery: 2.8, flank: 3, ray: .65, light: 1, tip: .9 };
const TIPS = ['beam1', 'slug1', 'slug2', 'light1'], kindOf = (m) => (m.mount === 'side' ? (m.kind === 'light' ? 'flank' : 'battery') : m.kind === 'light' ? 'light' : m.kind === 'beam' ? 'ray' : 'lance');
// the weapons of a ship: { id, kind, name, yaw, arc, size, shots }   A star of The Congress has one in each point
export function weapons(s) {
  if (s.spec.tips) return TIPS.map((id, i) => ({ id, kind: 'tip', name: ['Upper point', 'Right point', 'Lower point', 'Left point'][i], yaw: 0, arc: WEAPON.tip.arc, size: 1, tip: i, shots: 1 })).filter((w) => s.mods.some((m) => m.id === w.id));
  const l = s.mods.filter((m) => m.gun).map((m) => { const kind = kindOf(m); return { id: m.id, kind, name: NAMES[m.id] || 'Guns', yaw: m.yaw || 0, arc: m.mount === 'wide' && kind === 'ray' ? 180 : m.mount === 'narrow' && kind === 'lance' ? 40 : WEAPON[kind].arc, far: m.mount === 'narrow' && kind === 'lance' ? .85 : 1, size: Math.min(1.25, m.size / SIZE[kind]), shots: kind === 'battery' || kind === 'light' ? 2 : 1 }; });
  if (s.spec.missiles) l.push({ id: 'tubes', kind: 'missiles', name: NAMES.tubes, yaw: 0, arc: 180, size: 1, shots: 1 }); return l;
}
// the side of a ship that a way points to, also when it is rolled
const wallOf = (n, up, u) => { const w = angle(n, u); return w < 50 ? 'nose' : w > 130 ? 'stern' : dot(u, cross(n, up)) > 0 ? 'right' : 'left'; };
export class Pass extends Duel {
  constructor(ships, o = {}) { super(ships, o); this.match = 1; this.hold = []; this.aims = {}; this.flown = 0; this.s.forEach((s, k) => { s.up3 = o.at?.[k]?.up || [0, 1, 0]; s.heat = s.spec.heat ?? 15; s.gather = 0; s.vent = s.locked = false; s.tale = {}; }); this.look(); }
  copy() { const b = Object.create(Pass.prototype), old = Duel.prototype.copy.call(this); Object.assign(b, old, { hold: [], will: this.will.map((w) => ({ ...w })), aims: { ...this.aims } }); return b; }
  foe(k) { return this.s[k ? 0 : this.match || 1]; }
  get foes() { return this.s.filter((s) => s.k && !s.end); }
  get d() { return len(sub(this.s[0].p, this.foe(0).p)); }
  faceOf(k) { return this.s[k].spec.tips || k ? 'tips' : this.o.face; }
  state(k) { const s = this.s[k]; return { p: s.p, v: s.v, n: s.n, up: s.up3, hard: Math.max(.3, s.hard * this.drive(s)) * (s.vent ? .6 : 1), tips: !!k, darts: s.spec.mind3 === 'escort' && !this.will?.[k]?.screen && !this.will?.[k]?.vent, keeps: s.vent ? 0 : s.spec.keeps }; }
  // ---------- before the orders: what each enemy will do, and what the captain takes it for
  look() { this.will = this.s.map((s, k) => (k && !s.end ? choose(this, k) : null)); return this.will; }
  // the ways of all ships. guess: with what the captain expects, as a player sees it before the turn. Else with what the enemies do
  plan(o, guess = true) { const m = o.match ?? this.match; return fly(this.s.map((_, k) => this.state(k)), this.s.map((_, k) => (k ? (this.will[k] ? (guess ? this.will[k].guess : this.will[k]) : { range: 'off', by: 100 }) : { face: o.face, range: o.range })), { seed: this.seed * 31 + this.flown, pair: m }); }
  // the three windows of a turn. The first strike waits until the ship lies as ordered; when that takes long, the enemy comes first. The enemy that hits hardest has a window of its own
  when(f) { const l = beats(f.turn[0]); return l[0] > 12 ? { mine: [l[0], l[2]], foe: l[1] } : { mine: [l[1], l[2]], foe: l[0] }; }
  mine(f) { return this.when(f).mine[0]; }
  aimOf(id) { const a = this.aims[id] || {}, k = a.ship && !this.s[a.ship]?.end ? a.ship : this.match; return { ship: k, part: a.part || 'hull', hold: !!a.hold }; }
  set(id, a) { this.aims = { ...this.aims, [id]: { ...this.aims[id], ...a } }; }
  // does this weapon point at its target at the second t of the flight f?
  bears(w, f, t, k = this.aimOf(w.id).ship) { if (w.arc >= 180) return true; const a = f.at(0, t), to = unit(sub(f.at(k, t).p, a.p)), r = unit([a.n[1] * a.up[2] - a.n[2] * a.up[1], a.n[2] * a.up[0] - a.n[0] * a.up[2], a.n[0] * a.up[1] - a.n[1] * a.up[0]]), y = w.yaw * Math.PI / 180, n = add([a.n[0] * Math.cos(y), a.n[1] * Math.cos(y), a.n[2] * Math.cos(y)], r, Math.sin(y)); return angle(n, to) <= w.arc; }
  // how good a weapon still is: 0 lost … 1
  able(s, id) { const m = s.mods.find((q) => q.id === id); return !m || m.hp <= 0 ? 0 : .4 + .6 * m.hp / m.max; }
  // what each own weapon will do in this turn: { w, aim, why, harm, heat }. why: a reason that it stays silent
  battery(f, t) {
    const s = this.s[0]; return weapons(s).map((w) => {
      const aim = this.aimOf(w.id), d = f.d(t, aim.ship), left = this.able(s, w.id), F = this.s[aim.ship], rockets = w.kind === 'missiles', why = s.locked ? 'Guns locked: too hot' : !left ? 'Destroyed' : aim.hold ? 'Holds fire' : rockets && !s.missiles ? 'None left' : rockets && (this.mid ? this.turns : this.turns + 1) < (s.ready ?? 0) ? 'Reloads this turn' : !this.bears(w, f, t, aim.ship) ? 'Does not point at it' : null;
      return { w, aim, d, why, harm: why ? 0 : rockets ? Math.min(4, s.missiles) * .16 * (.5 + F.heat / 130) : might(w.kind, d) * w.size * left * (w.far && d > 100 ? w.far : 1), heat: rockets ? 6 : WEAPON[w.kind].heat * w.size };
    });
  }
  // the window of the player: how long the moment is
  half(face, d, k = this.match, open = this.s[k].vent) { const s = this.s[0], F = this.s[k]; return place(face, d, s.spec.skill || 0).half * (s.heat > WARM.hot ? .7 : 1) * (open || this.drive(F) < .6 ? 1.3 : 1); }
  coolOf(s, rest) { return WARM.cool * (.35 + .65 * this.share(s, 'rad')) * s.spec.cool * (rest ? WARM.rest : 1); }
  // ---------- a turn
  engage(o) {
    if (o.match) this.match = o.match; this.o = o; this.mid = true; this.turns++; const same = this.last && this.last.face === o.face && this.last.range === o.range; this.habit = same ? (this.habit || 0) + 1 : 0; this.read = same ? Math.min(3, (this.read || 0) + 1) : 0; /* who flies as before is read better and better. New orders, and the enemy begins again */ this.t0 = this.t; this.sec = 0; this.hold = []; this.guard = this.shaken = null; for (const s of this.s) { s.o = {}; s.books = { guns: 0, shield: 0, engines: 0, cooled: 0 }; s.up = true; s.once = {}; s.hot = {}; s.fired = null; s.shot = false; s.took0 = s.hull; s.vent = !!(this.will[s.k]?.vent || this.will[s.k]?.bare); s.open = true; }
    const f = this.flight = this.plan(o, false), at = this.when(f), M = this.s[0], bears = (t) => (o.fold === 'away' ? [] : this.battery(f, t).filter((x) => !x.why)), fires = bears(at.mine[0]), roll = (i) => (this.seed * 977 + this.turns * 131 + i * 37) >>> 0; this.flown++; M.rests = !fires.length; if (o.fold && this.mod(M, 'folder')) { if (o.fold === 'charge') { M.spool++; this.say(0, 'spool', {}); } else M.jumps = M.spool >= FOLDS; } else M.spool = 0; const win = []; const by = this.foes.filter((q) => this.will[q.k].power && !this.will[q.k].salvo).sort((q, z) => (z.k === this.match) - (q.k === this.match) || this.might(z.k) - this.might(q.k))[0]?.k ?? null; /* who lines up a shot while the player waits */ for (const [i, t] of at.mine.entries()) { const l = bears(t).filter((x) => !i || x.w.kind !== 'missiles' /* they load again */); if (l.length) { const half = this.half(o.face, f.d(t)); win.push({ k: 0, kind: 'strike', t, half, n: l.length, ids: l.map((x) => x.w.id), names: l.map((x) => x.w.name), harm: l.map((x) => x.harm), by, seed: roll(i), gate: gate(l.length, half, { seed: roll(i), foe: by != null, read: this.read }) }); } }
    // each enemy that strikes has its second. The others fire between the windows, and their crew meets the own one
    const l2 = this.foes.filter((s) => this.will[s.k].power).sort((a, z) => this.will[z.k].power * this.might(z.k) - this.will[a.k].power * this.might(a.k)), free = [at.foe, Math.max(at.foe, at.mine[0]) + 8, Math.min(at.foe, at.mine[0]) + 7]; l2.forEach((s, i) => { const w = this.will[s.k]; const t = Math.max(w.salvo ? SWIM + 1 : 5, Math.min(55, free[i] ?? 24 + i * 5)), big = i === 0, half = guard(o.face), ways = this.ways(w); win.push({ k: s.k, kind: w.salvo ? 'salvo' : 'foe', t /* the second at which it arrives */, ...(w.salvo && { from: t - SWIM }), power: w.power, big, half, ...(big && { n: ways.length, ids: ways, gate: gate(ways.length, half, { seed: roll(7), save: true }) }) }); });
    this.win = win.sort((a, z) => a.t - z.t); return this.win;
  }
  // the player strikes at second T of the window w (gate.js), which is second t of the turn. -> { l, n, full, share, pass, shots, broke }
  strike(w, T, t) {
    const q = sum(w.gate, T, w.harm), pass = passOf(w.gate, T), full = q.full && w.n > 1, main = w.ids[w.harm.indexOf(Math.max(...w.harm))]; if (!q.n) return { ...q, full, pass, shots: [], broke: null }; const broke = full ? this.perfect(this.aimOf(main).ship, t, main) : null; this.waits(w, pass); if (w.gate.foe != null && T < w.gate.foe && w.by != null) this.shaken = w.by; /* it had no time to aim */
    return { ...q, full, pass, broke, shots: this.volley(0, Object.fromEntries(w.ids.map((id, i) => [id, q.l[i] * (full ? PERFECT : 1)])), t) };
  }
  // the player let the lines go round: the enemy uses the time and reads the ship better. The windows that are still to come in this turn get narrower
  waits(w, passes) { if (passes <= 0) return; this.read = Math.min(3, (this.read || 0) + passes * .5); for (const q of this.win) if (!q.k && q.t > w.t && q.gate) q.gate = gate(q.n, q.half, { seed: q.seed, foe: q.by != null, read: this.read }); }
  // all weapons at the same moment: the shield breaks and stays down for this turn, or, when it is down already, a part of the ship goes
  perfect(k, t, id) { const F = this.s[k], t0 = this.t; if (!F || F.end) return null; this.t = this.t0 + t; if (F.sh > 4) { F.sh = 0; F.broken = true; this.say(k, 'broke', {}); } else { const part = this.aimOf(id).part, l = F.mods.filter((m) => m.hp > 0 && m.kind !== 'bridge' && (part === 'hull' || (part === 'guns' ? m.gun || m.kind === 'tubes' : m.kind === part))), m = l[Math.floor(this.roll() * l.length)]; if (!m) { this.t = t0; return null; } m.hp = 0; this.say(k, 'lost', { id: m.id }); } this.t = t0; return { ...this.log.at(-1), t }; }
  // what the crew has against a strike: each is a line of the defense. A part that is lost has no line
  ways(w = {}) { const s = this.s[0], l = []; if (this.share(s, 'engines') > 0) l.push('helm'); if (this.share(s, 'shield') > 0) l.push('shield'); if (w.salvo ? s.chaff > 0 : false) l.push('chaff'); if (this.share(s, 'light') > 0) l.push('guns'); return l.length ? l : ['helm']; }
  // the enemy was quicker: a hasty shot of a part of its strength. guard: what the crew keeps out of it
  hasty(k, t, guard = CREW) { const w = this.will[k], was = this.guard; if (!w || this.s[k].end) return []; this.guard = guard; const kept = { ...w }; this.will[k] = { ...w, salvo: 0, power: SNAP }; const l = this.volley(k, 1, t); this.will[k] = kept; this.guard = was; return l; }
  // the part of its weapons that a star still has
  points(s) { const l = weapons(s); return l.length ? l.reduce((n, w) => n + this.able(s, w.id), 0) / l.length : 0; }
  might(k) { return this.s[k].spec.might ?? 1; }
  tick() {
    if (this.over || !this.mid || this.sec >= SECS) return false; this.sec++; this.t++; for (const s of this.s) { if (s.end) continue; const q = this.flight.at(s.k, this.sec); s.p = q.p; s.v = q.v; s.n = q.n; s.up3 = q.up; this.heatUp(s, WARM.fly / SECS, 'engines'); this.cool(s); }
    if (this.s[0].jumps && this.sec === 24) { this.say(0, 'fold', {}); this.finish(null, 'away', 0); return false; }
    this.hold = this.hold.filter((h) => h.t1 > this.sec); if (!this.hold.length) for (const s of this.s) this.broken(s); if (!this.over && this.sec >= SECS) this.end(); return !this.over && this.sec < SECS;
  }
  heatUp(s, x, by = 'guns') { s.heat += x; if (s.books) s.books[by] += x; }
  warm(s, x, by = 'guns') { this.heatUp(s, by === 'shield' ? x * WARM.shield / HEAT.arc : x, by); }
  cool(s) {
    const c = (s.k ? s.spec.sheds * (.3 + .7 * this.share(s, 'rad')) * (this.will[s.k]?.vent ? 3.4 : 1) : this.coolOf(s, s.rests)) / SECS; s.books.cooled += Math.min(s.heat, c); s.heat = Math.max(0, s.heat - c); const top = this.shieldTop(s); if (s.vent) s.sh = Math.max(0, s.sh - 6); else if (s.spool && !s.k) this.heatUp(s, 8 / SECS, 'engines'); /* the folder takes the power of the shield while it charges */ else if (!s.broken) s.sh = Math.min(top, s.sh + SHIELD[s.spec.shield.kind].back * MENDS * (s.spec.mends ?? 1) * s.spec.bites * (this.share(s, 'shield') > 0 ? 1 : 0) / SECS);
  }
  // ---------- shots
  // the weapons of ship k fire, the light ones first against the shield. t: the second of the turn. got: the share that the timing gives
  volley(k, got, t) {
    const s = this.s[k], f = this.flight, was = this.s.map((q) => [q.p, q.n, q.up3]), t0 = this.t, out = [], w = this.will[k]; let l;
    if (!k) l = this.battery(f, t).filter((x) => !x.why).map((x) => ({ ...x.w, to: x.aim.ship, part: x.aim.part, harm: x.harm / STRIKES * (typeof got === 'number' ? got : got[x.w.id] ?? 0), heat: x.kind === 'missiles' ? x.heat : x.heat / STRIKES, silent: typeof got !== 'number' && !got[x.w.id] })).filter((x) => !x.silent);
    else if (w.salvo) { const n = Math.min(w.salvo, s.missiles); s.missiles -= n; return n ? [this.rockets(k, 0, n, 'hull', t, true)] : []; }
    else l = weapons(s).filter((x) => this.able(s, x.id)).map((x) => ({ ...x, to: 0, part: 'hull', harm: might('tip', f.d(t, k)) * this.able(s, x.id) * w.power * this.might(k) * (1 + SURE * (this.read || 0)) * (this.shaken === k ? SHAKEN : 1), heat: WEAPON.tip.heat * w.power }));
    if (!k) for (const x of l.filter((q) => q.kind === 'missiles')) { const n = Math.min(4, s.missiles); s.missiles -= n; s.ready = this.turns + 2; this.heatUp(s, x.heat); out.push(this.rockets(0, x.to, n, x.part, t)); }
    let i = 0; const all = l.reduce((n, q) => n + (q.kind === 'missiles' ? 0 : q.shots), 0); for (const x of l.filter((q) => q.kind !== 'missiles').sort((a, z) => (a.kind === 'light' ? 0 : 1) - (z.kind === 'light' ? 0 : 1))) { this.heatUp(s, x.heat); s.shot = true; for (let j = 0; j < x.shots; j++, i++) out.push(this.shoot(k, x, x.harm * (k ? got : 1) / x.shots, t + i * GAP * (k ? .6 : 1), i, all)); }
    s.fired = { got }; this.s.forEach((q, j) => { [q.p, q.n, q.up3] = was[j]; }); this.t = t0; return out;
  }
  shoot(k, x, harm, a, i, all = 1) {
    const f = this.flight, s = this.s[k], F = this.s[x.to], what = x.kind === 'light' ? 'light' : x.kind === 'tip' || x.kind === 'ray' ? 'beam' : x.kind === 'flank' ? 'light' : 'slug', d = f.d(a, k || x.to), secs = what === 'beam' ? 0 : Math.min(FAST, d / ARMS[what].speed), land = a + secs, q = f.at(x.to, land), gun = x.tip == null ? x.id : 'beam1'; F.p = q.p; F.n = q.n; F.up3 = q.up; s.p = f.at(k, a).p; const old = this.snap(F), n = this.log.length; this.t = this.t0 + land;
    // an escort that flies as a screen takes a part of what is meant for the ship behind it. The moment of the crew takes a part of what comes in
    const block = !k && this.foes.find((e) => e.k !== x.to && this.will[e.k].screen), bite = HARM * harm * (block ? .6 : 1) * (k ? 1 - SAVES * (this.guard ?? 0) : 1); this.land(F, s.p, bite, what, k, `v${this.turns}${k}${i}`, gun, x.part, k ? F.spec.hull * (this.will[k]?.heavy ? MOST * (s.spec.eager ? 2 : 1.4) : MOST) / all : Infinity); const news = this.log.slice(n).map((e) => ({ ...e, t: land })), hit = news.find((e) => e.kind === 'hit'); this.t = this.t0 + a; this.say(k, what === 'beam' ? 'beam' : 'launch', { what, gun, id: hit?.id, secs, d }); const go = { ...this.log.at(-1), t: a };
    const shot = { id: hit?.id, k, to: x.to, what, gun, n: 1, i, tip: x.tip, name: x.name, t0: a, t1: land, res: hit ? [hit] : [], done: what === 'beam', news: [go, ...news], less: this.lost(F, old) }; this.hold.push(shot); return shot;
  }
  snap(F) { return { hull: F.hull, sh: F.sh, heat: F.heat }; }
  lost(F, old) { return { hull: Math.max(0, old.hull) - Math.max(0, F.hull), sh: old.sh - F.sh, heat: F.heat - old.heat }; }
  // a wave of missiles: hot ships draw them, guns shoot some down, chaff draws others away (the moment of the crew). They land a few seconds later, from many sides
  // wait: what they do is not known before they arrive (arrive)
  rockets(k, to, n, part, t, wait = false) {
    const id = `m${this.turns}${k}`, t0 = this.t; this.s[k].shot = true; this.t = this.t0 + t; this.say(k, 'launch', { what: 'missile', n, id, secs: SWIM }); const shot = { id, k, to, what: 'missile', gun: 'tubes', n, part, t0: t, t1: t + SWIM, res: [], done: true, news: [{ ...this.log.at(-1), t }], less: { hull: 0, sh: 0, heat: 0 } }; this.t = t0; this.hold.push(shot); return wait ? shot : this.arrive(shot);
  }
  arrive(shot) {
    const { k, to, n, part, id, t1: land } = shot, f = this.flight, s = this.s[k], F = this.s[to], was = [s.p, F.p, F.n, F.up3], t0 = this.t, q = f.at(to, land); F.p = q.p; F.n = q.n; F.up3 = q.up; s.p = f.at(k, shot.t0).p; const old = this.snap(F), flak = Math.min(n, this.share(F, 'light') > 0 || F.spec.flak ? 1 + this.luck(.4) : 0), n0 = this.log.length; this.t = this.t0 + land; if (flak) this.say(to, 'flak', { n: flak, id }); let left = n - flak; const chaff = !to && F.chaff > 0 && this.guard > .45; if (chaff) { F.chaff--; this.say(to, 'chaff', { id }); } const p = Math.min(.95, .45 + F.heat / 160) * (to ? 1 : 1 - (F.chaff > 0 || chaff ? .8 : .3) * (this.guard ?? 0)), way = unit(sub(s.p, F.p));
    for (; left > 0; left--) { const hits = this.luck(p); if (!hits) { this.say(to, 'miss', { what: 'missile', id }); continue; } const from = this.mean ? way : unit(add(way, unit([this.roll() - .5, this.roll() - .5, this.roll() - .5]), 1.1)); this.land(F, add(F.p, from, 50), 9 * hits * (s.spec.warhead || 1), 'missile', k, id, 'tubes', part); }
    const news = this.log.slice(n0).map((e) => ({ ...e, t: land })); shot.res = news.filter((e) => ['hit', 'miss', 'flak', 'chaff'].includes(e.kind)); shot.news.push(...news); shot.late = news; shot.less = this.lost(F, old); [s.p, F.p, F.n, F.up3] = was; this.t = t0; return shot;
  }
  // a whole turn without a page: mine(w) gives the share of the own volley, save(w) what the moment of the crew keeps out. For a fight that the crew fights alone, for the captain and for the tests
  run(o, { mine = () => GUNNERS, save = () => CREW } = {}) {
    const l = this.engage(o).flatMap((w) => (w.from == null ? [{ t: w.t, w }] : [{ t: w.from, w, go: true }, { t: w.t, w }])).sort((a, z) => a.t - z.t); for (const { t, w, go } of l) { while (this.sec < Math.floor(t) && this.tick()); if (this.over) break; if (this.s[w.k].end && !w.shot) continue; if (go) [w.shot] = this.volley(w.k, 1, t); else if (w.kind === 'salvo') { if (w.shot) { this.guard = save(w); this.arrive(w.shot); } } else if (w.k) { this.guard = save(w); this.volley(w.k, 1, t); } else { const got = mine(w, this); if (got != null) this.volley(0, got, t); } } while (this.tick()); return this;
  }
  // a hit. Aimed at a part it does less to the hull and more to the part, once shield and armor let it through
  land(F, from, bite, kind, by, id, gun, part = 'hull', most = Infinity /* one volley never ends a healthy ship: it breaks this much hull at most */) {
    const u = unit(sub(from, F.p)), w = angle(F.n, u), wall = wallOf(F.n, F.up3, u), sec = wall === 'left' || wall === 'right' ? 'side' : wall, Z = F.spec.shield, on = this.share(F, 'shield') > 0 && !F.vent && w <= SHIELD[Z.kind].half; let held = 0; if (on) { held = Math.min(F.sh, bite); F.sh -= held; if (!F.k) this.heatUp(F, held * WARM.shield, 'shield'); } const left = bite - held; this.say(F.k, 'hit', { what: kind, sec, wall, bite, held, by, id, gun, part, d: len(sub(from, F.p)) }); if (left <= .01) return;
    const hurt = Math.min(most, through(left, F.armor[wall])), aimed = part !== 'hull', l = F.mods.filter((m) => m.hp > 0 && (aimed ? (part === 'guns' ? m.gun || m.kind === 'tubes' : m.kind === part) : m.kind !== 'bridge' && m.at === sec && (m.mount !== 'side' || m.yaw === (wall === 'left' ? -90 : 90)))); F.armor[wall] = Math.max(0, F.armor[wall] - left * WEAR / F.spec.bites); F.hull -= hurt * (aimed && l.length ? .6 : 1); const men = F.people * hurt / F.spec.hull * .45; F.people = Math.max(0, F.people - (this.mean ? men : Math.floor(men + this.roll())));
    if (!l.length) return; const deep = hurt * (aimed ? 1.5 : .5); if (this.mean) { for (const m of l) m.hp -= deep / l.length; return; } const m = l[Math.floor(this.roll() * l.length)]; m.hp -= deep; this.say(F.k, m.hp <= 0 ? 'lost' : 'dent', { id: m.id });
  }
  // what a ship shows while shots at it are still on their way
  shown(k, t) { const s = this.s[k], q = this.snap(s); for (const h of this.hold) if (h.to === k && h.t1 > t) { q.hull += h.less.hull; q.sh += h.less.sh; q.heat -= h.less.heat; } return q; }
  // ---------- the end of a turn, of a ship and of the fight
  end() {
    for (const s of this.s) {
      if (s.end) continue; const w = this.will[s.k]; if (s.k) { const lost = (s.took0 - s.hull) / s.spec.hull; if (w.gather) { s.gather = lost > .11 ? 0 : 1; if (!s.gather) this.say(s.k, 'spoiled', {}); } else if (w.heavy) s.gather = 0; const a = s.hull / s.spec.hull; if (a < (s.spec.yields ?? .15)) { s.end = 'vote'; this.say(s.k, 'yields', { why: 'vote' }); this.next(s); } }
      if (!s.k && s.spool && !this.mod(s, 'folder')) { s.spool = 0; this.say(0, 'nofold', {}); } s.locked = false; if (!s.k && s.heat > WARM.limit) { s.locked = true; this.say(0, 'locked', {}); }
    }
    for (const s of this.s) s.vent = s.broken = false; this.mid = false; this.last = this.o; if (!this.over) this.look();
  }
  broken(s) { if (s.end || this.over || this.mean && s.hull > 0) return; const armed = s.mods.some((m) => (m.gun || m.kind === 'tubes' && s.missiles > 0) && m.hp > 0), why = s.hull <= 0 ? 'hull' : !this.mod(s, 'bridge') ? 'bridge' : !armed ? 'guns' : s.people <= s.spec.people * .4 ? 'crew' : null; if (!why) return; s.end = why; this.say(s.k, 'yields', { why }); this.next(s); }
  // a ship is out of the fight: the own one ends it, the last enemy too
  next(s) { if (!s.k) return this.finish(1, s.end, 0); const l = this.foes; if (!l.length) return this.finish(0, s.end, s.k); if (this.match === s.k) this.match = l.sort((a, z) => len(sub(a.p, this.s[0].p)) - len(sub(z.p, this.s[0].p)))[0].k; }
}
// what the own volley l does when it goes well: { hull: share of a hull, held: the part that shields take, as such a share }, summed over the ships that it hits
export function deals(b, l, f, t) {
  const r = { hull: 0, held: 0, kills: false }, sum = {}; for (const x of l) if (!x.why) sum[x.aim.ship] = (sum[x.aim.ship] || 0) + x.harm; for (const [k, harm] of Object.entries(sum)) { const F = b.s[k], g = b.will[k]?.guess || {}, A = f.at(+k, t), bite = HARM * harm * .9, held = b.share(F, 'shield') > 0 && !g.vent && !g.bare ? Math.min(F.sh, bite) : 0, wall = wallOf(A.n, A.up, unit(sub(f.at(0, t).p, A.p))); const hurt = through(bite - held, F.armor[wall]); if (hurt >= F.hull - F.spec.hull * (F.spec.yields ?? .15)) r.kills = true; r.hull += Math.min(Math.max(0, F.hull), hurt) / F.spec.hull; r.held += held / F.spec.hull; }
  return r;
}
// what the enemies may do costs the ship on the average with these orders: { hull: share of the hull, heat: from hits on the shield, cover: 0 … 1 for the bar "Defense" }
export function expects(b, o, f = b.plan(o)) {
  const s = b.s[0], t = b.when(f).foe, A = f.at(0, t), armor = { ...s.armor }; let sh = s.sh, hull = 0, heat = 0; for (const e of b.foes) { const g = b.will[e.k].guess; const wave = e.missiles > 0 ? b.will[e.k].odds.reduce((n, [id, p]) => n + (MOVES[id].salvo ? p : 0), 0) : 0 /* missiles come from many sides */, each = might('tip', f.d(t, e.k)) * 4 * b.points(e) * b.might(e.k), bite = HARM * b.will[e.k].odds.reduce((n, [id, p]) => { const m = MOVES[id]; return n + p * (m.salvo && e.missiles > 0 ? m.salvo * 9 * .5 / HARM : each * m.power); }, 0) * (1 - SAVES * CREW); if (bite <= 0) continue; const wall = wallOf(A.n, A.up, unit(sub(f.at(e.k, t).p, A.p))), on = b.share(s, 'shield') > 0 && (s.spec.shield.kind === 'bubble' || wall === 'nose'), held = on ? Math.min(sh, bite * (1 - (s.spec.shield.kind === 'bubble' ? 0 : .6 * wave))) : 0; sh -= held; heat += held * WARM.shield; hull += through(bite - held, armor[wall]); armor[wall] = Math.max(0, armor[wall] - (bite - held) * WEAR); }
  return { hull: hull / s.spec.hull, heat, cover: Math.max(0, 1 - hull / s.spec.hull / .4) };
}
export const cover = (b, o, f) => expects(b, o, f).cover;
const noise = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x) - .5; };
// what the captain of the own ship would do: every pair of orders is tried on a copy of the fight against what each enemy probably does. -> { face, range, match, aims, v }
// keep: the targets that the player has set; the plan goes round them. skill: 1 sees it all. A crew with less errs a little, so a player who thinks does better
export function advise(b, { got = GUNNERS, wise = true, skill = 1, keep = null } = {}) {
  let best = null; const s = b.s[0], tries = [{}]; if (wise) { tries.push({ rest: true }); if (s.heat > 45) tries.push({ cool: true }); }
  for (const F of b.foes) for (const face of ['bow', 'port', 'star']) for (const range of ['off', 'gun', 'close']) for (const q of tries) {
    if (q.rest && (face !== 'bow' || s.heat < 60)) continue; const c = b.copy(); c.mean = true; c.will = b.will.map((w) => w && { ...w.guess, guess: w.guess }); c.aims = {}; for (const w of weapons(s)) c.aims[w.id] = { ...(keep?.[w.id] && { ship: keep[w.id].ship, part: keep[w.id].part }), ...(q.rest && { hold: true }), ...(q.cool && (w.kind === 'lance' || w.kind === 'battery') && { hold: true }) };
    const was = b.foes.map((e) => e.hull + e.sh * .4 + e.armor.nose * .25), o = { face, range, match: F.k }; c.run(o, { mine: () => got }); const z = c.s[0], v = b.foes.reduce((n, e, i) => { const x = c.s[e.k]; return n + (was[i] - (Math.max(0, x.hull) + x.sh * .4 + x.armor.nose * .25)) * (x.hull <= 0 ? 1.6 : 1) * (b.might(e.k) < .7 ? 1.25 : 1); }, 0) - ((s.hull - z.hull) * 1.25 + (s.sh - z.sh) * .3 + (len(['nose', 'left', 'right'].map((k) => s.armor[k] - z.armor[k])) * .2)) - (c.over?.won === 0 ? -60 /* the fight is won: heat does not matter any more */ : Math.max(0, z.heat - 55) * .35 + Math.max(0, z.heat - 96) * 2) + (1 - skill) * 22 * noise(b.seed * 7 + b.turns * 31 + F.k * 5 + 'bpsogc'.indexOf(face[0]) * 3 + 'ogc'.indexOf(range[0]) * 11); if (!best || v > best.v) best = { ...o, aims: c.aims, v };
  } return best;
}
