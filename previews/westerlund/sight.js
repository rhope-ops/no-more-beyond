// What one side knows. Everything that a planner or the screen may read about the other ship goes through sight(). Pure.
//
// seen: 'now' (a free line), 'memory' (the last place and the last look) or 'never'. The result is an allow-list: each field is written down here by name, so a new field in look() cannot leak.
import { look, windows, slugTime, flightTime, jet, lanceShare, GUN, SHIELD, WORK } from './battle.js';
import { block, world, centre } from './field.js';
import { WARM, MOVE } from './field-data.js'; import { warmth } from './field-move.js';
const SIGMA = 5.67e-8, dot = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// where a ship looks from: each sensor and each gun sight that works, else the middle of the ship
export const eyes = (b, S) => { const l = S.P.filter((p) => (p.kind === 'sensor' || p.kind === 'gun') && b.runs(S, p)); return l.length ? l.map((p) => world(S, p.p)) : [world(S, S.ship.citadel)]; };
export function sees(b, k, j = b.many ? b.mark(b.sides[k])?.k : 1 - k) { const F = j != null ? b.sides[j] : null; if (!F || F.end || (b.many && !b.here().includes(F))) return false; if (b.many && !b.rocks.bodies.length && !b.rocks.sheet && !b.rocks.clouds.length) return true; const q = [0, 0, 0]; for (const e of eyes(b, b.sides[k])) for (const p of F.P) if (p.kind !== 'none' && !block(b.rocks, e, world(F, p.p, F.at, q))) return true; return false; }
const part = (p, free) => ({ i: p.i, kind: p.kind, arm: p.arm, name: p.name, p: p.p, seats: p.seats, run: p.run, open: p.open && free, line: free, plate: p.plate, mw: p.mw, kg: p.kg, ok: p.ok, hurt: p.hurt, alien: p.alien, special: p.special, people: p.people });
const shield = (s) => ({ has: s.has, on: s.on, cap: s.cap, Q: s.Q, cool: s.cool, broke: s.broke, stun: s.stun || 0 }), flak = (f) => ({ barrage: f?.barrage || 0, silent: f?.silent || 0 });
const NOBODY = { fleet: null, name: null, tonnes: 0, lastStrike: null, gravity: 0, mines: 0, tethers: 0, anchored: false, sits: false, jammer: 0, jamming: false, fighters: 0, plasma: 0, rocks: 0, only: false, notable: false, bridge: true, parts: [], joints: [], citadel: null, shield: { has: false, on: false, cap: 0, Q: 0, cool: 0, broke: false, stun: 0 }, hot: false, flak: { barrage: 0, silent: 0 } };
// somebody outside: a suit and a sign of life show from far away, who it is and how much air is left do not
const drifter = (p) => ({ who: p.who, side: p.side, fleet: p.fleet, kind: p.kind, alive: p.alive, suit: p.suit, part: p.part, p: [...p.p], v: [...p.v], t: p.t });
export function sight(b, k, plan = null, on = null) {
  const S = b.sides[k], F = on != null ? b.sides[on] : (b.many ? b.mark(S) : b.sides[1 - k]);
  if (!F) { const E0 = { k, on: null, push: b.push(S), t: b.t, turn: b.turns, q: 0, own: S, wells: b.wells ? b.wells.filter((W) => W.t1 > b.t).length : 0, pulled: !!b.wells?.some((W) => W.t1 > b.t && b.pulls(W, S) != null), mines: b.mines ? b.mines.filter((m) => m.live && !b.safe(m, S)).length : 0, anchored: !!S.anchored, jamming: S.jamEnd > b.t, fighters: S.fighters || 0, fightersOut: 0, fightersIn: 0, fightersNear: false, missiles: b.fly.filter((m) => m.to === k && m.kind !== 'slug' && b.canSee(k, m)).map((m) => ({ kind: m.kind, eta: m.t1 - b.t, from: m.side })).sort((x, y) => x.eta - y.eta), mine: b.fly.filter((m) => m.side === k).map((m) => ({ kind: m.kind, eta: m.t1 - b.t, J: m.J || 0 })), signs: [], out: null }; return { ...E0, seen: 'never', age: null, place: null, d: 15000, drift: 0, c: 0, leaks: [], foe: NOBODY }; }
  const isNow = b.many && b.seesPair ? b.seesPair(k, F.k) : S.sees, T = b.many && S.tracks ? S.tracks.get(F.k) : S.track, teamHit = b.many && !isNow && b.teamSees ? b.teamSees(k, F.k) : false;
  const L = look(b, k, isNow ? plan : null, F), E = eyes(b, S), missiles = b.fly.filter((m) => (b.many ? m.to === k : m.side !== k) && m.kind !== 'slug' && b.canSee(k, m)).map((m) => ({ kind: m.kind, eta: m.t1 - b.t, from: m.side })).sort((x, y) => x.eta - y.eta);
  const own = { k, on: F.k, bare: !!L.bare, push: L.push, t: b.t, turn: b.turns, q: L.q, own: S, wells: L.wells || 0, pulled: !!L.pulled, mines: L.mines || 0, mineNear: !!L.mineNear, anchored: !!S.anchored, jamming: S.jamEnd > b.t, fighters: L.fighters || 0, fightersOut: L.fightersOut || 0, fightersIn: L.fightersIn || 0, fightersNear: !!L.fightersNear, missiles, mine: b.fly.filter((m) => m.side === k).map((m) => ({ kind: m.kind, eta: m.t1 - b.t, J: m.J || 0 })), signs: signs(b, k, F.k), out: L.out && { boats: L.out.boats, room: L.out.room, own: L.out.own.map((p) => ({ ...drifter(p), name: p.name, value: p.value, end: p.end })), foe: isNow ? L.out.foe.map(drifter) : [] } };
  if (isNow) return { ...own, seen: 'now', age: 0, place: [...F.at], d: L.d, drift: L.drift, c: L.c, leaks: L.leaks, foe: { fleet: L.foe.fleet, name: L.foe.name, tonnes: L.foe.tonnes, lastStrike: L.foe.lastStrike, gravity: L.foe.gravity || 0, mines: L.foe.mines || 0, tethers: L.foe.tethers || 0, anchored: !!L.foe.anchored, sits: !!L.foe.sits, jammer: L.foe.jammer || 0, jamming: !!L.foe.jamming, fighters: L.foe.fighters || 0, plasma: L.foe.plasma || 0, rocks: L.foe.rocks || 0, only: L.foe.only, notable: L.foe.notable, bridge: L.foe.bridge, flees: L.foe.flees, parts: L.foe.parts.map((p) => part(p, E.some((e) => !block(b.rocks, e, world(F, F.P[p.i].p))))), joints: L.foe.joints || [], citadel: L.foe.citadel, shield: shield(L.foe.shield), hot: L.foe.hot, wide: L.foe.wide, soft: L.foe.soft, trips: L.foe.trips, flak: flak(L.foe.flak) } };
  if (teamHit) return { ...own, seen: 'contact', age: 0, place: [...F.at], d: b.away(S, F), drift: -b.closing(S, F), c: b.closing(S, F), leaks: [], foe: { ...NOBODY, fleet: F.ship.fleet, name: F.ship.name, jamming: F.jamEnd > b.t, parts: [] } }; // team shares places, not parts
  if (F.jamEnd > b.t) return { ...own, seen: 'contact', age: 0, place: [...F.at], d: b.away(S, F), drift: -b.closing(S, F), c: b.closing(S, F), leaks: [], foe: { ...NOBODY, fleet: F.ship.fleet, name: F.ship.name, jamming: true, parts: [] } }; // loud radio shows the place of its sender even behind cover
  if (T) return { ...own, seen: 'memory', age: b.t - T.t, place: [...T.at], d: Math.max(3000, dot(S.at, T.at)), drift: 0, c: 0, leaks: [], foe: { ...T.foe, parts: T.foe.parts.map((p) => ({ ...p, line: false })), shield: { ...T.foe.shield }, flak: { ...T.foe.flak } } };
  return { ...own, seen: 'never', age: null, place: null, d: 15000, drift: 0, c: 0, leaks: [], foe: NOBODY }; // 15 km: a word for "near", so that plan() has a number
}
// what stays in the memory when the line is lost
export function remember(b, k, j = null) { const S = b.sides[k]; if (b.many && j != null) { const v = sight(b, k, null, j); if (v.seen === 'now') (S.tracks ??= new Map()).set(j, { t: b.t, at: v.place, foe: v.foe }); return; } const v = sight(b, k); if (v.seen === 'now') S.track = { t: b.t, at: v.place, foe: v.foe }; }
// all ships in the battle as seen by side k: unseen/contact ships never carry parts
export function contacts(b, k, eye = null) {
  const S = b.sides[k], list = [];
  for (const F of b.here()) {
    if (F.k === k) continue;
    const isNow = b.many && b.seesPair ? b.seesPair(k, F.k) : sees(b, k, F.k), teamHit = !isNow && b.many && b.teamSees ? b.teamSees(k, F.k) : false, jamHit = !isNow && F.jamEnd > b.t;
    const T = b.many && S.tracks ? S.tracks.get(F.k) : (F.k === 1 - k ? S.track : null);
    const seen = isNow ? 'now' : (teamHit || jamHit) ? 'contact' : T ? 'memory' : 'never';
    if (seen === 'never') continue;
    const aimedAtMe = isNow ? (F.guns.some((p) => p.ok && p.aim != null && (p.on ?? b.mark(F)?.k) === k) || b.fly.some((m) => m.side === F.k && m.to === k && !m.dead && b.canSee(k, m))) : false;
    const row = { k: F.k, name: F.ship.name, fleet: F.ship.fleet, team: F.team, hostile: b.hostile(S, F), seen, age: isNow || teamHit || jamHit ? 0 : b.t - T.t, d: Math.round(isNow || teamHit || jamHit ? b.away(S, F) : Math.max(3000, dot(S.at, T.at))), place: isNow || teamHit || jamHit ? [...F.at] : [...T.at], aimedAtMe, incoming: b.fly.filter((m) => m.side === F.k && m.to === k && m.kind !== 'slug' && !m.dead && b.canSee(k, m)).length };
    if (isNow) {
      const raw = sight(b, k, null, F.k);
      const v = eye ? eye.see(raw, b) : raw;
      const parts = v.foe.parts;
      const hurt = parts.length ? 1 - parts.filter((p) => p.ok).length / parts.length : null;
      row.shield = v.foe.shield;
      row.hurt = hurt != null ? Math.round(hurt * 100) : null;
      row.parts = parts;
      row.hot = v.foe.hot;
    } else if (seen === 'memory') {
      const v = eye ? eye.see({ seen: 'memory', on: F.k, t: b.t, foe: T.foe }, b) : { foe: T.foe };
      const parts = v.foe.parts.map((p) => ({ ...p, line: false }));
      const hurt = parts.length ? 1 - parts.filter((p) => p.ok).length / parts.length : null;
      row.shield = v.foe.shield;
      row.hurt = hurt != null ? Math.round(hurt * 100) : null;
      row.parts = parts;
    } else { row.shield = null; row.hurt = null; row.parts = []; } // contact: no parts!
    list.push(row);
  }
  return list.sort((a, c) => (c.hostile ? 1 : 0) - (a.hostile ? 1 : 0) || a.d - c.d);
}

// The heat of a ship behind a rock falls on the other rocks near it. The warmest point of each rock that this side can see: { body, name, kelvin (how much too warm), p }.
// law: flux = power / (4 pi r2), and eps sigma T^4 on both sides. The hull has the temperature of the rocks and gives off the heat of an idle reactor, 3% of its power (sample). A ship with a cold store keeps that heat in it, until it opens its doors
const SKINS = [0, .6, -.6, .95, -.95].flatMap((y) => Array.from({ length: y ? Math.abs(y) > .9 ? 6 : 16 : 24 }, (_, i, r = Math.sqrt(1 - y * y)) => [Math.cos(i / (y ? Math.abs(y) > .9 ? 6 : 16 : 24) * Math.PI * 2) * r, y, Math.sin(i / (y ? Math.abs(y) > .9 ? 6 : 16 : 24) * Math.PI * 2) * r])); // directions from the middle of a rock: a ship can hide above or below it too
export function signs(b, k, j = b.many ? b.mark(b.sides[k])?.k : 1 - k) {
  const S = b.sides[k], F = j != null ? b.sides[j] : null, l = []; if (!F || F.end || (b.many && b.seesPair ? b.seesPair(k, F.k) : S.sees) || !b.rocks.bodies.length) return l; const from = centre(F), P = WARM.skin * WARM.eps * SIGMA * WARM.rock ** 4 + (F.cold ? (F.wide ? F.cold.glow : 0) : F.reactors.reduce((n, p) => n + (p.ok ? p.T.out * p.share * .03 * 1e6 : 0), 0)) + (F.thrust && F.dv > 0 ? MOVE.glow * warmth(F.k1 || 1) : 0), E = eyes(b, S), far = [0, 0, 0], p = [0, 0, 0];
  for (const q of b.rocks.bodies) { const { c, r } = q.balls[0]; let best = 0, at = null;
    for (const [x, y, z] of SKINS) { far[0] = c[0] + x * r * 3; far[1] = c[1] + y * r * 3; far[2] = c[2] + z * r * 3; if (block(b.rocks, far, c) !== q) continue; const out = 3 * r - b.rocks.at + 2; p[0] = c[0] + x * out; p[1] = c[1] + y * out; p[2] = c[2] + z * out; // the skin of the rock on this side
      const d = Math.hypot(from[0] - p[0], from[1] - p[1], from[2] - p[2]), cos = (x * (from[0] - p[0]) + y * (from[1] - p[1]) + z * (from[2] - p[2])) / d; if (cos <= .05 || block(b.rocks, from, p) || E.every((e) => block(b.rocks, e, p))) continue; const T = (q.kelvin ** 4 + P * cos / (4 * Math.PI * d * d) / (WARM.eps * SIGMA)) ** .25 - q.kelvin; if (T > best) { best = T; at = [...p]; } }
    if (best > WARM.see) l.push({ body: q.id, name: q.name, kelvin: best, p: at }); } return l.sort((x, y) => y.kelvin - x.kelvin);
}

// ---- what my orders will do to the shield of the other ship, with the same laws as the fight: charge of the guns, flight time, cooling. It knows only what sight() gave. Flak is not in it, so the missiles are counted as sent
// Every beam fills a live shield, also the particle beam and the pulse.
// gives { fill: share of the store for each half second, warm: heat of my own ship for each half second, 1: its guns stop, off: [[from, to], ...], slugs: [second of landing], shots: [[second of landing, gun], ...], lance: gun -> mean watts of light of a heat lance, salvo: { from, to, n } or null, watts }
export function forecast(v, orders, { secs = 26, line = () => true } = {}) {
  const S = v.own, H = .1, s = v.foe.shield, l = [...orders].sort((a, b) => a.t - b.t), aim = new Map(S.guns.map((p) => [p.i, p.aim != null])), cap = new Map(S.guns.map((p) => [p.i, p.cap])), fly = slugTime(v.d, v.c), fall = flightTime(v.d, v.c), J = jet(v.c), land = v.mine.filter((m) => m.kind === 'slug' || m.kind === 'missile').map((m) => [m.eta, m.kind === 'slug' ? m.J : J.J + J.dust]), slugs = v.mine.filter((m) => m.kind === 'slug').map((m) => m.eta), shots = [], fill = [], warm = [], off = [], lance = new Map(), lit = new Map(), lock = new Map(S.guns.map((p) => [p.i, (p.lock || 0) - v.t]));
  let salvo = null, i = 0, Q = s.Q, on = s.on && s.has, from = on ? null : 0, T = S.T, hot = S.hot, mine = S.Q; // the heat of my own ship, as engine() in battle.js counts it: guns that get too hot stop
  const sum = (a, f) => a.reduce((n, p) => n + (p.ok ? f(p) : 0), 0), MJ = 1e6, base = (sum(S.reactors, (p) => p.T.out * p.share * .03) + (S.on ? sum(S.shields, (p) => p.mw) : 0) + sum(S.flaks, (p) => p.mw) + sum(S.belts, (p) => p.mw)) * MJ, waste = S.reactors[0] ? S.reactors[0].T.heat / S.reactors[0].T.out : 0, most = sum(S.reactors, (p) => p.T.out * p.share * (1 - p.hurt)) * MJ, cool = sum(S.shields, (p) => p.T.cool * p.share * (1 - p.hurt)) * MJ, shed = sum(S.rads, (p) => p.T.shed * p.share * (1 - p.hurt)) * MJ;
  for (let n = 0; n < secs / H; n++) { const t = n * H; for (; i < l.length && l[i].t <= t; i++) { const o = l[i]; if (o.do === 'fire' || o.do === 'hold') for (const p of S.guns) if (o.gun != null ? p.i === o.gun : p.arm === o.arm) { if (o.do === 'fire' && String(p.aim) !== String(o.at)) lock.set(p.i, t + WORK.lock); /* a gun needs time to follow a new target */ aim.set(p.i, o.do === 'fire'); } if (o.do === 'missiles') { const have = S.P.reduce((a, p) => a + (p.ok ? p.stock : 0), 0) - (salvo?.sent || 0), m = Math.min(o.n ?? 999, have); if (m > 0) { salvo = { from: t, to: t + fall, n: m, sent: (salvo?.sent || 0) + m }; for (let q = 0; q < m; q++) land.push([t + fall + q * .02, J.J + J.dust]); } } }
    let W = 0, load = base, heat = base; for (const p of S.guns) { if (!p.ok) continue; const free = aim.get(p.i) && line(p);
      if (p.arm === 'rail') { let c = cap.get(p.i); if (!hot && c < p.need) { const e = Math.min(p.need - c, p.mw * MJ * H * (1 - p.hurt) * S.power); c += e; load += e / H; } if (c >= p.need - 1 && free && t >= lock.get(p.i)) { c = 0; land.push([t + fly, p.shot.J]); slugs.push(t + fly); shots.push([t + fly, p.i]); T += (p.need - p.shot.J) / S.C; } cap.set(p.i, c); }
      else if (p.arm === 'lance') { if (free) { const L = p.T, odd = !!L.breaks, k = odd ? .5 : lanceShare(T, 700 + 400 * p.store / (L.cold * p.share * MJ)), q = Math.min(L.draw * p.share * MJ * H, S.C * Math.max(0, T - S.T0)); T -= q / S.C; W += q * k / H; lance.set(p.i, (lance.get(p.i) || 0) + q * k); lit.set(p.i, (lit.get(p.i) || 0) + H); } }
      else if (free && !hot && t >= lock.get(p.i)) { const e = p.mw * MJ * (1 - p.hurt), x = p.light * MJ * (1 - p.hurt); load += e; heat += (e - x) * S.power; W += x * S.power; } }
    if (mine > 0) { const e = Math.min(mine, cool * H); mine -= e; heat += e / H; } T += (heat + Math.min(most, load) * waste) * H / S.C; const more = S.C * Math.max(0, T - S.T0); T -= Math.min(more, S.cold ? (S.cold.left > 0 && S.cold.p.ok ? more * .15 * H : 0) : shed * (T / S.K) ** 4 * H) / S.C; hot = hot ? T > S.Tmax - S.K * .05 : T > S.Tmax;
    if (s.has) { let e = W * H; for (const q of land) if (q[0] > (n - 1) * H && q[0] <= t) e += q[1]; Q = Math.max(0, Q + (on ? e : 0) - s.cool * H); if (on && Q >= s.cap) { on = false; from = t; } else if (!on && (s.on || s.broke || from > 0) && Q <= SHIELD.back * s.cap && t >= (s.stun || 0)) { on = true; if (from != null) off.push([from, t]); from = null; } } if (n % 5 === 0) { fill.push(on ? Q / Math.max(1, s.cap) : -1); warm.push((T - S.T0) / (S.Tmax - S.T0)); } }
  for (const [i, J] of lance) lance.set(i, J / lit.get(i)); if (from != null) off.push([from, secs]); return { lance, fill, warm, off, slugs: slugs.filter((t) => t > 0).sort((a, b) => a - b), shots, salvo, fly, fall };
}
export { windows, GUN };
