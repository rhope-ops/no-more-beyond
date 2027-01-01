// A battle across a system: one world, one space, one clock. It owns each ship: where it is, where its nose points, what is left of it. Pure: no drawing. Plan: docs/tasks/westerlund-big-battle.md
//   const w = new War({ battle: 'squadron', seed, hand: true })   w.run(t): on to the second t, always in steps of 1/30 s   w.take() → what happened
//   w.send(id, { hex, edge }, by)   an order for a group: go to that hex and come in by that edge (0 … 5, WAYS; null: straight)   w.join(id, 'me')   stay with that group
// Captains fight by the law of big-law.js. A ship with s.eye is in the fight that the player flies by hand (big-melee.js): that one moves it, and tells the war what it took
import { add, angle, cross, dot, len, mul, sub, unit } from './duel-law.js'; import { Helm } from './lock-fly.js'; import { LEARN } from './lock.js';
import { BATTLES, BRAKE, CAPTAIN, LOST, MEND, CONTACT, FLARE, HEX, KINDS, REACH, ROUND, RUN, STEP, WAYS, factors, farHex, grows, hexAt, hexes, initShipDefenses, match, placeOf, sameHex, sideHit, sideOf, takes, wreck } from './big-law.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), UP = [0, 1, 0], flat = (v) => unit([v[0], 0, v[2]]), wayOf = (e) => unit(placeOf(WAYS[e])), dice = (seed) => { let z = (Math.imul(Math.floor(seed) + 1, 2654435761) ^ 0x51ed270b) >>> 0; return () => { z = (z + 0x6d2b79f5) >>> 0; let t = z; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const NAMES = [['Resolution', 'Common Watch', 'Long Shift', 'Leading Hand', 'Meridian Line', 'Picket 14', 'Quiet Sun', 'First Light', 'Tharsis', 'Ratings', 'Bread and Iron', 'Standing Order', 'Lunar Mail', 'Both Hands', 'Home Fleet', 'Under One Sun', 'What We Hold', 'Caloris', 'Olympus Mons', 'Surveyor 40', 'The Old Claim', 'Elysium', 'Mare Imbrium', 'Pattern 8'], ['Casting Vote', 'Point of Order', 'Roll Call', 'Show of Hands', 'Second Reading', 'Right of Reply', 'Order Paper', 'Matters Arising', 'Filibuster', 'Open Letter', 'Last Word', 'Previous Question', 'Loyal Opposition', 'Terms of Reference', 'Leave to Speak', 'With All Respect', 'Will of the House', 'Joint Session', 'Any Other Business', 'Good Offices', 'Those in Favour', 'Delegation', 'Maiden Speech', 'We the Undersigned']];
// the places of a group beside its leader: back, up, aside, in shares of the room it needs
const PLACES = [[0, 0, 0], [-.7, .10, .9], [-.8, -.08, -.95], [-1.55, .16, .12], [-1.7, -.1, 1.7], [-1.8, .1, -1.8]], ROOM = 1050;
export class War {
  constructor({ battle = 'squadron', seed = 1, hand = false, late = 0 /* s that our side stands still at first: for the test */, eyes = 3, plan = null, theirs = null /* how good their crews are, all of them */ } = {}) {
    const B = this.set = plan || BATTLES[battle]; this.seed = seed; this.r = dice(seed * 7919 + 13); this.t = 0; this.known = 0; this.log = []; this.later = []; this.over = null; this.hand = hand; this.eyes = B.eyes || eyes; this.late = late; this.size = B.size; this.hexes = hexes(B.size); this.yard = { hex: B.yard, p: placeOf(B.yard), lost: 0 }; this.dust = B.dust.map((h) => h); this.ships = []; this.groups = []; const used = [0, 0], n = [0, 0];
    for (const side of [0, 1]) for (const g of side ? B.theirs : B.ours) {
      const pending = !!(g.reinforce && g.at > 0);
      const face = wayOf(g.look), at = placeOf(g.hex), p = g.from != null ? add(at, wayOf(g.from), 7200) : g.look != null && !side && B.theirs.some((q) => sameHex(q.hex, g.hex)) ? add(at, face, -1200) : at, G = { id: g.id, name: g.name, side, p, v: [0, 0, 0], n: face, hex: g.hex, goal: null, home: g.hex, state: pending ? 'away' : 'still', reinforce: !!g.reinforce, nerve: { green: .75, steady: 1, veteran: 1.3 }[g.crew], met: {}, seen: {} /* when it last met whom */, left: new Set() /* whom it runs from by order */, nth: 0, at: g.at || 0, hidden: pending || !!g.dust, sly: !!g.sly, flag: !!g.flag, free: !!g.free, still: 9, ships: [], think: 1 + this.r() * 2 }; this.groups.push(G);
      g.ships.forEach((k, i) => { const K = KINDS[k], has = { ...K.has, crew: side && theirs || g.crew }, s = { ...K, kind: k, id: this.ships.length, side, g: G, i, name: NAMES[side][used[side]++ % NAMES[side].length], full: K.hull, top: K.shield, sh: K.shield, has, hurt: [], since: {}, x: factors(has), down: 0, away: pending, p: add([0, 0, 0], this.spot(G, i, K)), v: [0, 0, 0], n: face, helm: new Helm(face, UP, K.nimble), tg: null, T: 0, flare: null, rest: 1 + 2 * this.r(), wake: 0, off: 0, look: this.r() * 1.2, spin: this.r() < .5 ? -1 : 1, high: (this.r() - .4) * .5, eye: false, r: dice(seed * 977 + this.ships.length * 131 + 5) /* chance of its own, so that what one ship does changes no other fight */ }; delete s.guns; initShipDefenses(s); this.ships.push(s); G.ships.push(s); n[side]++; });
    }
    this.start = n; this.me = this.ships[0]; this.mine = this.me.g; this.mine.led = hand; this.squad = new Set(hand ? B.ours.filter((g) => !g.free).map((g) => g.id) : []); this.near(); for (const g of this.groups) if (g.state !== 'away' && !g.hidden && g.near.some((q) => !q.hidden)) g.state = 'fight'; // the line is in the fight from the first picture
  }
  say(kind, more = {}) { this.log.push({ kind, t: this.t, ...more }); } take() { const l = this.log; this.log = []; return l; }
  gauss(r = this.r) { return Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283 * r()); }
  get wise() { return 1 - Math.exp(-this.known / LEARN); }
  group(id) { return this.groups.find((g) => g.id === id); }
  live(side) { return this.ships.filter((s) => s.side === side && !s.gone); }
  spot(g, i, K) { const [a, b, c] = PLACES[i % PLACES.length], n = flat(g.n), r = cross(n, UP), wide = ROOM * (g.ships[0]?.len > 1000 || K?.len > 1000 ? 1.7 : 1); return add(add(add(g.p, n, a * wide), UP, b * wide), r, c * wide); }
  // ---------- orders
  // the way to a hex: straight, or round it to the edge by which the group is to come in
  path(g, hex, edge = null) {
    const c = placeOf(hex); if (edge == null || edge === undefined) return [c]; const e = Math.atan2(wayOf(edge)[2], wayOf(edge)[0]), d = sub(g.p, c), l = []; let a = Math.atan2(d[2], d[0]), x = e - a; x -= 2 * Math.PI * Math.round(x / (2 * Math.PI)); const R = ROUND, far = Math.hypot(d[0], d[2]);
    // it leaves the straight way where that way would touch the circle round the hex
    const skip = far > R ? Math.acos(clamp(R / far)) : 0, turn = Math.sign(x) || 1; if (Math.abs(x) > skip + .15) { a += turn * skip; const m = Math.max(1, Math.ceil((Math.abs(x) - skip) / .35)); for (let i = 0; i <= m; i++) { const w = a + turn * (Math.abs(x) - skip) * i / m; l.push([c[0] + R * Math.cos(w), 0, c[2] + R * Math.sin(w)]); } } l.push(c); return l;
  }
  // who was sent at somebody follows them when they drift, but not across the system
  trail(g) { const G = g.goal, q = G?.foe; if (!q || q.state === 'out' || q.hidden) return; if (q.state === 'flee' || len(sub(q.p, placeOf(G.hex))) > HEX * 1.3) { G.foe = null; return; } const w = G.way.length - 1; G.way[w] = [q.p[0], 0, q.p[2]]; }
  // seconds that such a way takes
  secs(g, hex, edge) { let p = g.p, n = 0; for (const q of this.path(g, hex, edge)) { n += len(sub(q, p)); p = q; } return n / RUN + 3; }
  send(id, { hex, edge = null, foes = [] }, by = 'you') { const g = this.group(id); if (!g || g.state === 'out' || g.state === 'flee' || this.over) return false; const nth = ++g.nth, late = by === 'you' && g !== this.mine ? 2 + 2.5 * this.r() : 0; if (by === 'you' && g !== this.mine) this.say('told', { g: id, hex }); g.told = by === 'you'; g.due = true; this.later.push({ t: this.t + late, do: () => { if (nth !== g.nth) return; g.due = false; if (g.state === 'out' || g.state === 'flee' || edge == null && g.state === 'fight' && g.near.includes(foes[0])) return; /* it fights them already */ this.go(g, hex, edge, foes[0]); } }); return true; }
  join(id, to = 'me') { const g = this.group(id); if (!g || g === this.mine || g.state === 'out' || g.state === 'flee' || this.over) return false; const nth = ++g.nth; g.due = false; this.say('told', { g: id, with: to }); this.later.push({ t: this.t + 2 + 2 * this.r(), do: () => { if (nth === g.nth) { g.told = true; g.with = to; } } }); return true; }
  go(g, hex, edge = null, foe = null) { g.with = null; g.goal = { hex, edge, way: this.path(g, hex, edge), foe }; if (g.state === 'fight') { this.breaks(g, 'ordered'); g.left = new Set(g.near.map((q) => q.id)); } g.state = 'run'; g.hidden = false; g.still = 0; this.say('goes', { g: g.id, hex, edge, first: !g.went }); g.went = true; }
  // a group leaves its fight: its ships turn away, and those who aim at them see their backs
  breaks(g, why) { for (const s of g.ships) { s.tg = null; s.T = 0; s.flare = null; s.eye = false; } if (why !== 'ordered') { g.state = 'flee'; g.with = null; g.told = false; const home = this.home(g); g.goal = { hex: home, edge: null, way: [placeOf(home)] }; this.say('breaks', { g: g.id, side: g.side, why }); for (const q of this.groups) if (q.side === g.side && q !== g && q.state === 'fight' && len(sub(q.p, g.p)) < CONTACT * 1.4) this.shake(q, .12); for (const q of g.near || []) q.nerve = Math.min(1.3, q.nerve + .2); } }
  home(g) { const free = this.hexes.filter((h) => !this.groups.some((q) => q.side !== g.side && q.state !== 'out' && farHex(hexAt(q.p), h) < 1.1)); const k = (h) => len(sub(placeOf(h), g.p)) + (g.side ? -1 : 1) * placeOf(h)[0] * .7; return free.sort((a, b) => k(a) - k(b))[0] || [g.side ? this.size : -this.size, 0]; }
  // metres until an enemy stands in the way: it brakes for those before it, never for those behind it
  ahead(g, p, to) { let n = 1e9; const u = unit(to); for (const q of g.near) { if (q.hidden || g.left.has(q.id)) continue; const d = sub(q.p, p), far = len(d); if (dot(u, d) > far * .35) n = Math.min(n, Math.max(0, far - 4200)); } return g.state === 'flee' ? 1e9 : n; }
  inside(h) { return farHex(h, [0, 0]) <= this.size ? h : [...this.hexes].sort((a, b) => farHex(a, h) - farHex(b, h) || farHex(a, [0, 0]) - farHex(b, [0, 0]))[0]; }
  shake(g, by) { g.nerve -= by; }
  // ---------- what a ship takes. from: the place of the shooter
  wound(s, bite, from, { by = null, what = 'beam', part = null, carry = false } = {}) {
    if (s.gone || s.away || this.over) return { held: 0, bite: 0, wall: 'bow' }; const h = sideHit(s, bite, unit(sub(from, s.p)), this.t, s.r, { what, carry }); s.hit = s.g.shot = this.t; if (h.wall === 'stern') this.shake(s.g, .035); for (const p of [h.part, part && h.bite > h.held ? part : null]) if (p && !s.hurt.includes(p)) { wreck(s, p, this.t); this.say('part', { s: s.id, part: p }); }
    if (h.brokeLayer) this.say('layerbreak', { s: s.id, side: s.side, wall: h.sector });
    if (h.boneEvent) this.say(h.boneEvent, { s: s.id, side: s.side, wall: h.sector, bone: h.bone });
    this.say('hit', { s: s.id, by: by?.id ?? null, what, ...h, from }); if (s.hull <= 0) this.dies(s, by); return h;
  }
  dies(s, by) {
    s.hull = 0; s.gone = true; s.T = 0; s.flare = null; s.tg = null; const g = s.g, left = g.ships.filter((q) => !q.gone).length, first = g.ships[0] === s; this.say('lost', { s: s.id, side: s.side, by: by?.id ?? null, g: g.id }); if (by) { by.g.nerve = Math.min(1.3, by.g.nerve + .08); by.kills = (by.kills || 0) + 1; } if (s === this.me && this.hand) return this.ends(false, 'flag'); if (!left) { g.state = 'out'; this.say('gone', { g: g.id, side: g.side }); if (g.flag) this.runs(g.side); return; }
    if (first) { g.ships.push(g.ships.shift()); g.ships.sort((a, b) => !!a.gone - !!b.gone); if (g.flag) { this.say('speaker', {}); this.runs(1); } } this.shake(g, (first ? .5 : .3) * { green: 1.2, steady: 1, veteran: .8 }[s.has.crew]);
  }
  // one side has had enough
  runs(side, why = side ? 'speaker' : 'line') { if (this.ran) return; this.ran = true; for (const g of this.groups) if (g.side === side && g.state !== 'out' && g.state !== 'away') this.breaks(g, 'all'); this.ends(!!side, why); }
  ends(won, why) { if (!this.over) { this.over = { won, why, t: this.t }; this.say('over', { won, why }); } }
  // ---------- time
  run(t) { while (this.t + STEP <= t + 1e-9) this.tick(STEP); return this; }
  tick(dt) {
    this.t += dt; this.known += dt; const t = this.t; if (this.later.length) { for (const e of this.later.filter((q) => q.t <= t)) e.do(); this.later = this.later.filter((q) => q.t > t); }
    this.near(); for (const g of this.groups) if (g.state !== 'out') this.lead(g, dt); for (const s of this.ships) if (!s.gone && !s.away) this.captain(s, dt); for (const s of this.ships) if (!s.gone && !s.away) this.fly(s, dt); if (!this.over) this.judge(dt);
  }
  // who is near whom, and the first moment of each fight: who sees whose back?
  near() {
    const l = this.groups.filter((g) => g.state !== 'out' && g.state !== 'away'); for (const g of this.groups) g.near = [];
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (a.side === b.side) continue; const d = len(sub(a.p, b.p)), old = a.met[b.id]; if (d > (old ? (a.state === 'flee' || b.state === 'flee' || a.left.has(b.id) || b.left.has(a.id) || a.state === 'run' && b.state !== 'fight' ? CONTACT * 1.2 : LOST) : CONTACT)) { if (old) { delete a.met[b.id]; delete b.met[a.id]; a.left.delete(b.id); b.left.delete(a.id); } continue; } if (a.state === 'flee' && b.state === 'flee') continue; a.near.push(b); b.near.push(a); if (!old) this.meet(a, b); }
  }
  meet(a, b) {
    const t = this.t; a.went = b.went = true; a.met[b.id] = { t }; b.met[a.id] = { t }; const mid = mul(add(a.p, b.p), .5); for (const g of [a, b]) if (g.state !== 'fight' || !g.spot0) g.spot0 = [mid[0], 0, mid[2]]; const again = t - (a.seen[b.id] ?? -99) < 25; a.seen[b.id] = b.seen[a.id] = t; if (t === 0 || again) { a.hidden = b.hidden = false; return; } /* nobody is surprised twice by the same people */ for (const [x, y] of [[a, b], [b, a]]) { const off = []; for (const s of y.ships) { if (s.gone || s.eye) continue; const w = angle(s.n, unit(sub(x.p, s.p))), slow = 1 + (s.len > 1000 ? .8 : 0); off.push(w); const wait = (w > 118 ? 4.2 : w > 58 ? 3 : 0) * slow + (x.hidden ? 2.5 : 0); if (wait) s.wake = Math.max(s.wake, t + wait); } const w = off.length ? off.reduce((p, q) => p + q, 0) / off.length : 0, from = w > 118 ? 'behind' : w > 58 ? 'side' : 'ahead'; x.met[y.id].from = from; x.met[y.id].till = t + 7; if ((from !== 'ahead' || x.hidden) && y.state !== 'flee' && x.state !== 'flee') { this.say('surprise', { by: x.id, at: y.id, side: x.side, from, hidden: x.hidden }); if (from === 'behind') this.shake(y, .1); } }
    a.hidden = b.hidden = false;
  }
  // ---------- a group: it arrives, it runs, it waits, it fights
  lead(g, dt) {
    const t = this.t, ships = g.ships.filter((s) => !s.gone);
    if (g.state === 'away') {
      if (this.over || t < g.at) return;
      g.state = 'still'; g.hidden = false; g.reinforceArrived = t; g.still = 0;
      for (const s of ships) { s.away = false; s.p = add([0, 0, 0], this.spot(g, g.ships.indexOf(s), s)); }
      this.say('reinforce', { g: g.id, side: g.side, hex: g.hex, p: [...g.p] });
      // friendly reinforcements head straight to support an active fight or the player's group
      if (!g.side) {
        const target = this.groups.filter((q) => q.side && q.state === 'fight' && !q.hidden).sort((a, b) => len(sub(a.p, this.mine.p)) - len(sub(b.p, this.mine.p)))[0]
          || (this.mine.state === 'fight' && this.mine.near[0]) || null;
        if (target) this.go(g, this.inside(hexAt(target.p)), null, target);
        else if (len(sub(this.mine.p, g.p)) > 7000) this.go(g, this.inside(hexAt(this.mine.p)), null, null);
      }
      return;
    }
    const foes = g.near.filter((q) => !q.hidden && !(g.state === 'run' && g.left.has(q.id))); if (g.nerve <= 0 && g.state !== 'flee' && !(g === this.mine && this.hand) && ships.length) this.breaks(g, 'nerve');
    if (g.with && g.state !== 'fight' && g.state !== 'flee') { const m = g.with === 'me' ? this.mine : this.group(g.with); if (!m || m.state === 'out' || m.state === 'away') g.with = null; else { const to = m.goal ? placeOf(m.goal.hex) : m.p, far = len(sub(m.p, g.p)); if (far > 5200 || m.state === 'run') { const back = add(add(m.p, flat(m.n), -2600), cross(flat(m.n), UP), (this.groups.indexOf(g) % 2 ? 1 : -1) * 2600); g.goal = { hex: hexAt(to), edge: null, way: [back], soft: true }; g.state = 'run'; g.hidden = false; } } }
    if (g.state !== 'flee' && foes.length && !(g.state === 'run' && g.goal && g.goal.way.length > 1 && !foes.some((q) => len(sub(q.p, g.p)) < REACH * .8))) { if (g.state !== 'fight') { const q = foes[0]; g.spot0 = q.state === 'fight' && q.spot0 ? q.spot0 : g.spot0 || [g.p[0], 0, g.p[2]]; const cut = g.state === 'run' && g.left.size > 0 && g.goal?.foe !== foes[0]; g.state = 'fight'; this.say('fight', { g: g.id, with: foes.map((q) => q.id), cut }); } } else if (g.state === 'fight' && !foes.length) { g.state = 'still'; g.still = 0; g.goal = null; g.spot0 = null; g.nerve = Math.min(1, g.nerve + .15); this.say('clear', { g: g.id, side: g.side }); }
    if (!foes.length && t - (g.shot ?? -9) > 4) for (const s of ships) { if (s.hull < s.full * MEND.most) s.hull += s.full * MEND.rate * dt; if (s.hurt.length && t - Math.max(...s.hurt.map((p) => s.since[p] ?? 0)) > MEND.part) { const p = s.hurt.shift(); delete s.since[p]; s.x = factors({ ...s.has, hurt: s.hurt }); this.say('mended', { s: s.id, part: p }); } } /* out of the fight the crews patch her up, not to new */
    if (g.state === 'fight') { // its middle is where its ships are
      let m = [0, 0, 0]; for (const s of ships) m = add(m, s.p, 1 / ships.length); const k = 1 - Math.exp(-dt * 1.6), v = mul(sub(m, g.p), k / dt); g.v = add(mul(g.v, .8), v, .2); g.p = add(g.p, sub(m, g.p), k); g.p = [g.p[0], g.p[1] * .98, g.p[2]]; let n = [0, 0, 0]; for (const s of ships) n = add(n, s.n); g.n = flat(add(mul(g.n, .95), unit(n), .05)); this.drifts(g, foes, dt); return;
    }
    if (g.state === 'run' || g.state === 'flee') {
      if (g === this.mine && this.pulled) return; /* the own hand flies */ this.trail(g); const w = g.goal.way; let left = 0, p = g.p; for (const q of w) { left += len(sub(q, p)); p = q; } let to = sub(w[0], g.p), d = len(to); if (w.length > 1 && d < 2600) { w.shift(); to = sub(w[0], g.p); d = len(to); } const foe = this.ahead(g, g.p, to), most = Math.min(RUN, Math.sqrt(2 * BRAKE * Math.max(0, Math.min(left, foe))) + 60), want = mul(unit(to), most), dv = sub(want, g.v), a = len(dv), cap = BRAKE * 1.5 * dt; g.v = a > cap ? add(g.v, dv, cap / a) : want; g.p = add(g.p, g.v, dt); if (len(g.v) > 200) g.n = this.turned(g.n, flat(g.v), 1.4 * dt);
      if (left < 500) { g.left.clear(); const fled = g.state === 'flee'; g.v = [0, 0, 0]; g.state = 'still'; g.still = 0; const there = g.goal; g.goal = null; this.say('arrives', { g: g.id, hex: there.hex, side: g.side }); if (fled) { g.nerve = Math.max(g.nerve, .35); g.shy = t + 30; for (const s of g.ships) if (!s.gone && s.eye) s.eye = false; } } return;
    }
    g.v = mul(g.v, Math.exp(-dt * 2)); g.p = add(g.p, g.v, dt); g.still += dt; if (!g.hidden && !this.over && t > 8 && g.still > 7 && this.dust.some((h) => sameHex(h, hexAt(g.p)) && len(sub(g.p, placeOf(h))) < 9000)) { g.hidden = true; if (!g.side) this.say('hides', { g: g.id }); }
    // a group at rest turns to whoever comes, when it sees it before its bow; a large leader takes longer
    let best = null; for (const q of this.groups) { if (q.side === g.side || q.state === 'out' || q.state === 'away' || q.hidden) continue; const d = sub(q.p, g.p), far = len(d), w = angle(flat(g.n), flat(d)); if (far > HEX * 1.35 || w > 80 && far > 9000) continue; if (!best || far < best.far) best = { far, u: flat(d) }; } if (best && !g.hidden) g.n = this.turned(g.n, best.u, (ships[0]?.len > 1000 ? .07 : .16) * dt);
    if (this.over || t < g.at || g.led || g.hidden && t < g.at) return; g.think -= dt; if (g.think <= 0) { g.think = 2 + 2 * this.r(); if (t > (g.shy || 0)) this.mind(g, ships); }
  }
  // the place that a fight turns round goes with it: with the ship that the player flies, or visibly maneuvering along the line in distant fights
  drifts(g, foes, dt) {
    if (!g.spot0) return;
    const hand = this.pulled && (g === this.mine || g.near.some((q) => q.near.includes(this.mine)));
    if (!hand && !foes.length) return;
    let to = this.me.p;
    if (!hand) {
      to = [0, 0, 0]; for (const q of foes) to = add(to, q.p, 1 / foes.length);
      // continuous tactical drift so distant fights visibly advance, circle, and shift across the system
      const idx = this.groups.indexOf(g), ph = this.t * .09 + idx * 1.37;
      const push = (g.side ? -1 : 1) * (g.nerve - .85) * 42;
      const driftX = (Math.cos(ph) * 62 + push) * dt, driftZ = Math.sin(ph * .83 + .7) * 62 * dt;
      const lim = HEX * Math.max(1.2, this.size * .92);
      const nx = g.spot0[0] + driftX, nz = g.spot0[2] + driftZ;
      if (Math.hypot(nx, nz) < lim) g.spot0 = [nx, 0, nz];
      else g.spot0 = [g.spot0[0] * .995, 0, g.spot0[2] * .995];
    }
    const d = [to[0] - g.spot0[0], 0, to[2] - g.spot0[2]], far = len(d);
    if (far > (hand ? 3000 : 2200)) g.spot0 = add(g.spot0, unit(d), Math.min(far - (hand ? 3000 : 2200), (hand ? 900 : 450) * dt));
  }
  turned(n, to, most) { const a = Math.atan2(n[2], n[0]); let d = Math.atan2(to[2], to[0]) - a; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); const w = a + clamp(d, -most, most); return [Math.cos(w), 0, Math.sin(w)]; }
  // what the captain of a group does when nobody told it
  mind(g, ships) {
    const here = hexAt(g.p), foes = this.groups.filter((q) => q.side !== g.side && q.state !== 'out' && q.state !== 'away' && !q.hidden), power = (q) => q.ships.reduce((n, s) => n + (s.gone ? 0 : Math.sqrt((s.hull + s.sh) * s.harm * s.speed)), 0), mine = ships.length ? power(g) : 0; if (g.told && !g.side && g.still < 25) return; if (!g.side && this.t < this.late) return;
    const l = []; for (const q of foes) { const h = hexAt(q.p), far = farHex(here, h); if (far > (g.side ? 9 : g.told ? 1 : 2)) continue; const pals = this.groups.filter((x) => x.side === g.side && x !== g && x.state === 'fight' && len(sub(x.p, q.p)) < CONTACT * 1.5), busy = q.state === 'fight', w = (busy ? 1.6 : g.side ? .9 : .35) + clamp((mine + pals.reduce((n, x) => n + power(x), 0)) / Math.max(1, power(q)) - 1, -.8, .8) - .45 * far + (g.side && q === this.mine && this.hand ? .35 : 0) + (sameHex(h, this.yard.hex) ? .8 : 0) + .3 * this.r(); l.push({ w, hex: h, q, busy }); }
    if (g.side) l.push({ w: 1.25 + Math.min(1.5, this.t / 240) - .3 * farHex(here, this.yard.hex) + (sameHex(here, this.yard.hex) ? -9 : 0) + .2 * this.r(), hex: this.yard.hex }); else if (!sameHex(here, this.yard.hex)) { const bad = foes.some((q) => sameHex(hexAt(q.p), this.yard.hex) || q.goal && sameHex(q.goal.hex, this.yard.hex)); if (bad) l.push({ w: 2.2 - .3 * farHex(here, this.yard.hex), hex: this.yard.hex }); }
    l.sort((a, b) => b.w - a.w); const c = l[0]; if (!c || c.w < (g.side ? .1 : .9)) return; let edge = null; if (c.q && (g.sly || c.busy && this.r() < .4)) { const back = mul(flat(c.q.n), -1); edge = [0, 1, 2, 3, 4, 5].sort((a, b) => dot(wayOf(b), back) - dot(wayOf(a), back))[0]; } const to = this.inside(c.hex); if (sameHex(to, here) && len(sub(g.p, placeOf(to))) < 4000 && g.state === 'still') return; this.go(g, to, edge, c.q); g.told = false;
  }
  // ---------- a captain
  captain(s, dt) {
    const t = this.t, g = s.g; if (s.eye || s === this.me && this.pulled) return; if (t > s.down && t - (s.hit ?? -99) > 5) s.sh = Math.min(s.top, s.sh + 1.6 * dt); if (s.flare) { if (t >= s.flare.hit) this.shoots(s); return; } if (t < s.wake) return;
    if (s.tg && (s.tg.gone || len(sub(s.tg.p, s.p)) > LOST || s.tg.g.state === 'flee' && len(sub(s.tg.p, s.p)) > REACH * 1.3 || !s.g.near.includes(s.tg.g))) { s.tg = null; s.T = 0; } if (g.state === 'flee' || g.state === 'run' && !g.near.length) { s.tg = null; s.T = 0; return; }
    s.look -= dt; if (!s.tg || s.look <= 0) { s.look = 1.4 + s.r(); this.picks(s); } if (!s.tg || t < s.off) return; s.rest = Math.max(0, s.rest - dt); if (s.rest || len(sub(s.tg.p, s.p)) > REACH) return;
    if (angle(s.n, unit(sub(s.tg.p, s.p))) > CAPTAIN.bears) { s.T = Math.max(0, s.T - .1 * dt); return; } s.T += grows(s, s.tg, this.wise) * dt; if (s.T >= 1) { s.T = 1; s.flare = { from: t, hit: t + FLARE, to: s.tg }; this.say('flare', { s: s.id, to: s.tg.id }); }
  }
  picks(s) {
    let best = null; for (const q of s.g.near) { if (q.hidden || q.state === 'away') continue; for (const e of q.ships) { if (e.gone || e.away || e === this.me && this.pulled && s.side) continue; const d = sub(e.p, s.p), far = len(d); if (far > (q.state === 'flee' ? REACH : LOST)) continue; let on = 0; for (const p of s.g.ships) if (p !== s && !p.gone && p.tg === e) on++; const w = -far / 2200 - angle(s.n, unit(d)) / 60 - .9 * Math.max(0, on - 1) + (e === s.tg ? .9 : 0) + (e.tg === s ? .4 : 0) + (1 - e.hull / e.full) * .7; if (!best || w > best.w) best = { w, e }; } }
    const e = best?.e || null; if (e && e !== s.tg) { const m = s.g.met[e.g.id], u = unit(sub(s.p, e.p)), seen = sideOf(e.n, u), first = m && this.t < m.till && (m.from !== 'ahead') && !(s.firsts ??= {})[e.g.id]; s.tg = e; s.T = Math.min(s.T, .15); if (first && seen !== 'bow') { s.firsts[e.g.id] = true; s.T = seen === 'stern' ? .95 : .7; s.rest = 0; } }
  }
  shoots(s) {
    const it = s.flare.to, t = this.t; s.flare = null; s.T = .12; s.rest = 1.2; if (it.gone || len(sub(it.p, s.p)) > REACH * 1.6) return; const how = takes(it, s, t, this.wise, it.r, () => this.gauss(it.r)), harm = s.harm * (s.hurt.includes('guns') ? .55 : 1); this.say('shot', { s: s.id, to: it.id, how });
    if (how === 'perfect') { // a capital ship cannot jump aside. It rolls, and takes a part
      if (it.rolls) this.wound(it, harm * .45, s.p, { by: s }); else it.jump = { t, dir: this.aside(it, s) }; const secs = (3.4 + 1.6 * s.r()) * it.x.again * (1 - .35 * this.wise) / (.55 + .45 * s.quick); s.off = t + secs; s.T = 0; s.curve = { t, secs, dir: this.aside(s, it) }; this.say('dodged', { s: it.id, by: s.id }); return; }
    this.wound(it, harm * (how === 'graze' ? .3 : 1), s.p, { by: s }); if (how === 'graze') { it.jump = { t, dir: this.aside(it, s) }; return; } if (s.r() < .45) { const secs = (2.4 + 1.6 * s.r()) / (.55 + .45 * s.quick); s.off = t + secs; s.T = 0; s.curve = { t, secs, dir: this.aside(s, it) }; }
  }
  aside(s, it) { const u = unit(sub(it.p, s.p)), r = unit(cross(u, UP)), a = 6.283 * s.r(); return unit(add(mul(r, Math.cos(a)), UP, .6 * Math.sin(a))); }
  // ---------- how it flies: it keeps its place in the group, or it circles its target. One soft spring, so no way has a corner
  fly(s, dt) {
    const g = s.g, t = this.t; if (s.eye || s === this.me && this.pulled) return; let to, v, w, cap, nose, up = UP; const K = s;
    if (s.tg && g.state !== 'run') {
      const T = s.tg, rel = sub(s.p, T.p), a = unit(rel), tan = unit(cross(UP, a), [0, 0, 1]), d = unit([a[0] + tan[0] * .62 * s.spin, s.high * .8 + .16 * Math.sin(t * .42 + s.id), a[2] + tan[2] * .62 * s.spin]), c = s.curve && t < s.curve.t + s.curve.secs ? s.curve : null; to = add(T.p, d, K.R * (1 + .18 * Math.sin(t * .31 + s.id * 2))); if (c) to = add(to, c.dir, K.fly * 4.5); v = mul(T.v, .4); const at = g.spot0 || g.p, off = sub(at, to), away = len(off); if (away > 3400) to = add(to, off, Math.min(.85, (away - 3400) / away)); w = .46; cap = len(s.v) > 900 ? 1200 : 185; nose = c && t < c.t + c.secs * .6 ? unit(add(mul(a, -.35), unit(s.v))) : mul(a, -1); if (s.jump && t < s.jump.t + .5) { to = add(to, s.jump.dir, 2600); cap = 700; }
    } else { to = this.spot(g, g.ships.indexOf(s), K); v = g.v; w = 1.1; cap = 2600; nose = g.n; if (g.state === 'fight' && g.near[0]) nose = unit(sub(g.near[0].p, s.p)); }
    let acc = add(mul(sub(to, s.p), w * w), sub(v, s.v), 2 * w); const l = len(acc); if (l > cap) acc = mul(acc, cap / l);
    for (const q of [g, ...g.near]) for (const e of q.ships) { if (e === s || e.gone || e.away) continue; const d = sub(s.p, e.p), far = len(d), room = (s.len + e.len) * .62 + 90; if (far < room) acc = add(acc, unit(d, [0, 1, 0]), 420 * (1 - far / room)); }
    s.v = add(s.v, acc, dt); s.p = add(s.p, s.v, dt); if (t < s.wake) nose = s.n; s.helm.step(dt, nose, up); s.n = s.helm.n;
  }
  // ---------- is it lost?
  judge(dt) {
    const Y = this.yard, foes = this.groups.some((g) => g.side && !g.near.length && g.state !== 'out' && g.state !== 'away' && g.state !== 'flee' && len(sub(g.p, Y.p)) < HEX * .42), ours = this.groups.some((g) => !g.side && g.state !== 'out' && g.state !== 'away' && g.state !== 'flee' && len(sub(g.p, Y.p)) < HEX * .5); if (foes && !ours) { if (!Y.lost) this.say('yard', { on: true }); Y.lost += dt / 28; } else if (Y.lost) { Y.lost = Math.max(0, Y.lost - dt / 40); if (!Y.lost) this.say('yard', { on: false }); }
    if (Y.lost >= 1) return this.ends(false, 'yard'); const n = [0, 1].map((side) => this.live(side).length / this.start[side]); if (n[1] <= .25) this.runs(1, 'theirs'); else if (n[0] <= .25 && !(this.hand && !this.me.gone)) this.ends(false, 'line');
  }
}
export { match };
