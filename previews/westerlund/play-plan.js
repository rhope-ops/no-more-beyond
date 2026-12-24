// What a player knows and what a player orders in a fight. Pure: no drawing, no library. The rules of the fight stay in battle.js; this file only reads its public functions.
//
//   const eyes = new Eyes(); const v = eyes.see(sight(b, 0), b);   the view of battle.js without what this ship cannot see
//   const P = [strike, ...]; const l = orders(b.sides[0], P);      what goes to b.begin(). l.length is the price: a pilot has budget(b) orders in a turn
//   const g = guess(b, v, strike);                                 { lo, hi, never }: hits until the part breaks, from the spread of the guns and the plate that is known
// strike: { arm: 'rail' | 'laser' | 'lance' | 'beam' | 'emp' | 'missiles', guns: [part, ...], n, on, t, at: [part of the other ship, ...] }
import { depth, burnTime, jet, SPOIL, LIGHT, SKIN, BOARD, BOARD_LIMIT, POD, RAM, FLAK, MISSILE, LOCK, YIELD, podTime, ramTime } from './battle.js';
import { brawl, able, pace } from './crew.js';
const INSIDE = new Set(['reactor', 'bridge', 'battery', 'folder', 'belt', 'cold', 'sink', 'crew']); // no window shows these. A scan does
export const ARMS = ['rail', 'laser', 'lance', 'beam', 'emp'];

// is part p of ship F on the skin that ship S looks at? dir: the way a shot flies, in the rest space of F
const faces = (p, dir) => { if (INSIDE.has(p.kind)) return false; const [, y, z] = p.p; return y * dir[1] + z * dir[2] <= Math.max(3, .3 * Math.hypot(y, z)); };
export const scans = (b, k = 0) => { const S = b.sides[k]; return S.scan >= b.turns && S.sensors.some((p) => b.runs(S, p)); };
// what this side has seen. A part that is out of sight keeps the last look
export class Eyes {
  constructor(k = 0) { this.k = k; this.parts = new Map(); this.shield = null; this.by = new Map(); }
  slot(j) { if (j == null || j === 1 - this.k) return { parts: this.parts, shield: this.shield }; let s = this.by.get(j); if (!s) this.by.set(j, s = { parts: new Map(), shield: null }); return s; }
  sees(b, i, j = 1 - this.k) { const S = b.sides[this.k], F = b.sides[j]; if (!F) return false; const ok = b.many && b.seesPair ? b.seesPair(this.k, j) : S.sees !== false; return ok && (scans(b, this.k) || faces(F.P[i], b.los(F, S))); }
  see(v, b) {
    if (v.seen === 'never' || v.seen === 'contact') return { ...v, foe: { ...v.foe, parts: [], joints: [] } };
    const j = v.on ?? 1 - this.k, mem = j === 1 - this.k ? this : this.slot(j), all = scans(b, this.k), s = v.foe.shield, now = v.seen === 'now';
    if (now) { for (const p of v.foe.parts) if (this.sees(b, p.i, j)) mem.parts.set(p.i, { ...p, people: all ? p.people : null, old: false, t: v.t }); else { const q = mem.parts.get(p.i); if (q) mem.parts.set(p.i, { ...q, line: p.line, open: q.open && p.line, old: true }); } if (s.has && (!mem.shield || all)) mem.shield = { cap: s.cap, cool: s.cool }; }
    const parts = v.foe.parts.filter((p) => mem.parts.has(p.i)).map((p) => mem.parts.get(p.i)), S = mem.shield, cores = v.foe.parts.filter((p) => p.kind === 'shield'), gone = !S || cores.length > 0 && cores.every((p) => mem.parts.get(p.i)?.ok === false); // only who has seen each emitter dead knows that the shield never comes back
    return { ...v, scan: all, unseen: now ? v.foe.parts.length - parts.length > 0 : true, foe: { ...v.foe, bridge: all ? v.foe.bridge : true, only: all && v.foe.only, notable: all && v.foe.notable, /* only a scan shows who is alive inside */ parts, joints: now ? (v.foe.joints || []) : [], citadel: all ? v.foe.citadel : null, shield: gone ? { ...s, has: false, on: false, stun: 0 } : { has: true, on: s.on, broke: s.broke || !s.has, cap: S.cap, cool: S.cool, Q: s.cap ? Math.min(1, s.Q / s.cap) * S.cap : S.cap, stun: all ? s.stun : 0 } } };
  }
}

// ---- orders
export const budget = (b, k = 0) => 3 + Math.round(8 * b.wit(b.sides[k])); // the same count as take() in battle.js
export const late = (b, k = 0) => (1 - b.wit(b.sides[k])) * 1.5;            // s: the longest delay of this pilot
const same = (a, b) => a != null && JSON.stringify(a) === JSON.stringify(b), full = (S, arm) => S.guns.filter((p) => p.arm === arm && p.ok).map((p) => p.i);
// salvo() shares the missiles out over its list and drops dead parts. Seven of eight go to the chosen part, and the salvo has another target when that part is lost before the launch
export const SHARE = 7;
const aimed = (at) => (at.length > 1 ? [...Array(SHARE).fill(at[0]), at[1]] : at);
export const onTarget = (n, at) => (at.length > 1 ? n - Math.floor(n / (SHARE + 1)) : n);
// a gun keeps its aim from turn to turn, so an order that changes nothing is not sent and costs nothing. All guns of one kind are one order, else each gun is one
// slow: late(b). The hold and the shot each start late by chance, so the shot must come after the latest hold
export function strikeOrders(S, s, slow = 0) {
  const on = s.onShip != null ? { on: s.onShip } : {}, jt = s.joint != null ? { joint: s.joint } : {}, aimAt = s.at.length ? s.at : [-1];
  if (s.arm === 'missiles') return s.on && (s.at.length || s.joint != null) ? [{ t: s.t, do: 'missiles', ...on, ...jt, at: s.at.length ? aimed(s.at) : [-1], ...(s.n && { n: s.n }) }] : [];
  const guns = s.guns.filter((i) => S.P[i].ok), all = full(S, s.arm), one = guns.length === all.length, fire = s.on && (s.at.length || s.joint != null), moot = (i) => (fire ? s.t === 0 && same(S.P[i].aim, aimAt) && S.P[i].on === s.onShip && (S.P[i].joint ?? null) === (s.joint ?? null) : S.P[i].aim == null && S.P[i].joint == null); if (!guns.length || guns.every(moot)) return [];
  const early = fire && s.t > 0 && guns.some((i) => S.P[i].aim != null); // it waits for its second, and does not shoot until then
  const o = (w) => (fire ? { t: early ? Math.max(s.t, slow + .1) : s.t, do: 'fire', ...w, ...on, ...jt, at: aimAt } : { t: 0, do: 'hold', ...w });
  const l = (w) => [...(early ? [{ t: 0, do: 'hold', ...w }] : []), o(w)]; return one ? l({ arm: s.arm }) : guns.filter((i) => !moot(i)).flatMap((i) => l({ gun: i }));
}
// when all guns of a kind that shoot must stop first, one order stops them
export function orders(S, P, slow) { let l = P.flatMap((s) => strikeOrders(S, s, slow)); for (const arm of ARMS) { const live = S.guns.filter((p) => p.arm === arm && p.ok && p.aim != null).map((p) => p.i), stop = l.filter((o) => o.do === 'hold' && o.gun != null && live.includes(o.gun)); if (stop.length > 1 && stop.length === live.length) l = [{ t: 0, do: 'hold', arm }, ...l.filter((o) => !stop.includes(o))]; } return l; }
// the strikes of a new turn. was: those of the last turn. A kind of weapon that the player changed (own) keeps its groups and targets; the crew plans the others
export function keep(S, was = []) { return strikes(S).flatMap((s) => { const l = was.filter((q) => q.arm === s.arm); if (!l.some((q) => q.own)) return [s]; return l.map((q) => ({ ...q, t: 0, own: true, guns: q.guns.filter((i) => S.P[i].ok) })).filter((q) => q.guns.length); }); }
export const strikes = (S) => ARMS.map((arm) => ({ arm, guns: full(S, arm), on: false, t: 0, at: [] })).filter((s) => s.guns.length);
// one strike into two halves, or all strikes of this kind back into one
export const split = (P, k) => { const s = P[k]; if (s.arm === 'missiles' ? P.filter((q) => q.arm === 'missiles').length > 2 : s.guns.length < 2) return P; const h = Math.ceil((s.guns?.length || 0) / 2), a = s.guns ? { ...s, guns: s.guns.slice(0, h) } : s, b = { ...s, at: [...s.at], ...(s.guns ? { guns: s.guns.slice(h) } : { on: false }) }; return [...P.slice(0, k), a, b, ...P.slice(k + 1)]; };
export const join = (P, k) => { const { arm } = P[k], l = P.filter((q) => q.arm === arm), at = P.indexOf(l[0]); return P.filter((q) => q.arm !== arm || q === l[0]).map((q, i) => (i === at && q.guns ? { ...q, guns: l.flatMap((x) => x.guns).sort((a, b) => a - b) } : q)); };

// ---- what a hit will do, when the shield is off. The other ship as this player knows it: known parts only, at their places
const ghost = (b, v, k = 0) => ({ P: v.foe.parts.map((p) => { const q = b.sides[v.on ?? 1 - k].P[p.i]; return { i: p.i, kind: p.kind, p: q.p, r: q.r, area: q.area, kg: p.kg, plate: q.plate, ok: p.ok, hurt: p.hurt, was: p.old || !q.tiles ? [] : [...q.tiles] }; }) }); // the place, the size and the plate of a known part do not change. Cracked tiles show only on a part in sight
const chance = (seed) => { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const MOST = 40, TRIES = 41;
export function guess(b, v, s, k = 0, fc = null) { // fc: forecast(), for the light of a heat lance
  const S = b.sides[k], F = b.sides[v.on ?? 1 - k], i = s.at.find((q) => v.foe.parts.find((p) => p.i === q)?.ok); if (i == null) return null; const dir = b.los(F, S), G = ghost(b, v, k), aim = G.P.find((p) => p.i === i), r = chance(b.seed * 31 + b.turns * 7 + i);
  if (s.arm === 'laser' || s.arm === 'lance') { const W = s.guns.reduce((n, g) => n + (S.P[g].arm === 'lance' ? fc?.lance.get(g) || 0 : S.P[g].light * (1 - S.P[g].hurt) * 1e6), 0); let need = 0; for (const { q, box, ball } of b.line({ P: G.P }, aim.p, dir)) { if (box) need += burnTime(W, v.d, box.t); if (ball && q.ok) { const at = q.kg * SPOIL * (1 - q.hurt) / (LIGHT.stay * W); return { sec: need + at, first: q.i, lo: 0, hi: 0 }; } } return { sec: need, first: i, lo: 0, hi: 0 }; }
  if (s.arm === 'beam' || s.arm === 'emp') return { first: i, lo: 0, hi: 0 };
  const jets = s.arm === 'missiles', J = jet(v.c), list = jets ? [null] : s.guns.map((q) => S.P[q].shot), wide = jets ? 1.5 : Math.max(...s.guns.map((q) => b.spread(S, S.P[q]))) * (b.t < F.bright ? .7 : 1), belt = jets && v.foe.parts.some((p) => p.kind === 'belt' && p.ok) ? .2 : 1, deep = list.map((q) => (jets ? J.depth : depth(q.long) * (q.long < SKIN.t * SKIN.breaks ? SKIN.left : 1))), stay = jets ? .6 : 1, n = [], g = () => (r() + r() + r() - 1.5) * 2;
  for (let q = 0; q < TRIES; q++) { for (const p of G.P) { p.tiles = new Map(p.was); p.h = p.hurt; } let hits = 0; const from = Math.floor(r() * list.length); while (hits < MOST && aim.h < 1) { const w = (from + hits) % list.length, full0 = deep[w], E = jets ? J.J : list[w].J; let left = full0 * belt; hits++; for (const { q: p, box, ball } of b.line(G, aim.p.map((x) => x + g() * wide), dir)) { if (box) { const path = box.t * b.tile(p, box.key); if (b.laws.crack) p.tiles.set(box.key, (p.tiles.get(box.key) || 0) + 1); if (path >= left) break; left -= path; } if (!ball) continue; const x = Math.min(left, p.kg / (p.area * 7850)); left -= x; p.h += E * x / full0 * stay / (p.kg * SPOIL); if (left < 1e-6) break; } } n.push(hits); }
  n.sort((a, c) => a - c); return { first: i, lo: n[Math.floor(TRIES * .1)], hi: n[Math.floor(TRIES * .9)], never: n[TRIES >> 1] >= MOST };
}

// the second at which a salvo must leave to land while their shield is off. f: forecast(). null: not in this turn
export function best(f) { for (const [a, z] of f.off) { const t = Math.max(0, a + .7 - f.fall); if (t < 9.6 && t + f.fall < z - .5) return Math.ceil(t * 2) / 2; } return null; }

// Measured boarding estimate using the exact flak, shield, lock, yield and brawl laws of battle.js and crew.js.
// All trials at once stop the page for half a second, so the page takes them in slices: boardWork() below. The dice keep their order, so both ways give the same chance.
export const boardChance = (b, v, k = 0, o = {}) => { const g = boardTrials(b, v, k, o); let q; do q = g.next(); while (!q.done); return q.value; };
// { q: the chance after the trials so far, q.n of q.of trials, done, step(ms): works for about ms and says if it is done }. now: the clock, in ms. It holds for one second of one fight only: b must not move under it
export const SLICE = 5; // ms of one picture that the page may give to this work. The rest of a picture has 11 ms
export function boardWork(b, v, k = 0, o = {}, now = () => performance.now()) {
  const g = boardTrials(b, v, k, o), W = { q: null, done: false, step(ms = SLICE) { const end = now() + ms; do { if (W.done) break; const q = g.next(); W.done = !!q.done; W.q = q.value; } while (now() < end); return W.done; } };
  const first = g.next(); W.q = first.value; W.done = !!first.done; return W;
}
const BITE = 40; // steps of one brawl between two looks at the clock
function* boardTrials(b, v, k = 0, { n = null, t = 0, fc = null, trials = 200 } = {}) {
  const S = b.sides[k], F = b.sides[v?.on ?? 1 - k], B = S?.board || BOARD;
  const menEach = B.men ?? BOARD.men, craft = B.craft || 'pod';
  const pods = Math.min(n ?? S?.pods ?? 0, S?.pods ?? 0), men = pods * menEach;
  const known = v?.scan !== false /* only a scan shows who is alive inside */, foeUp = F && known ? F.crew.filter(able).length : null, machine = known && !!F?.only;
  const no = (why) => ({ ok: false, why, chance: 0, pods, men, fly: 0, ownDie: 0, foeDie: 0, foeUp, machine, craft, t });
  if (!S || !F || F.end) return no('No target');
  if (craft === 'miner' || !(menEach > 0)) return no('This ship has no boarding troops');
  if (S.pods <= 0 || pods <= 0) return no('No boarding craft left');
  if (v?.seen != null && v.seen !== 'now') return no('Target is not in sight');
  const d = v?.d ?? b.away(S, F), c = v?.c ?? b.closing(S, F);
  if (d > BOARD_LIMIT.near) return no(`Too far to board (within ${Math.round(BOARD_LIMIT.near / 1000)} km)`);
  if (Math.abs(c) > BOARD_LIMIT.fast) return no(`Too fast to board (under ${BOARD_LIMIT.fast} m/s)`);
  const fly = craft === 'ram' ? ramTime(d, c) : podTime(d, c), speed = craft === 'ram' ? RAM.speed / 2 : POD.speed;
  const step = craft === 'ram' ? .1 : .3, wait = craft === 'ram' ? 0 : 8, killP = craft === 'ram' ? RAM.flak : FLAK.pod;
  const baseFlak = F.flaks.reduce((sum0, p) => sum0 + (b.runs(F, p) ? p.T.rate * p.share * (1 - p.hurt) : 0), 0) * F.power;
  const shieldOpenAt = (relT) => {
    if (!F.shields.some((p) => p.ok)) return true;
    if (fc?.off) {
      if (relT < 25.9) return fc.off.some(([a, z]) => relT >= a && relT < z);
      const last = fc.off[fc.off.length - 1];
      if (last && last[1] >= 25.9 && relT >= last[0]) return true;
    }
    const cap = b.cap(F);
    if (!F.on) {
      if (F.why === 'order' || F.why === 'jump' || cap <= 0) return true;
      const cool = b.cool(F), Q = Math.max(0, F.Q - cool * relT);
      return b.t + relT < F.held || Q > F.back * cap;
    }
    return false;
  };
  const r = chance(b.seed * 131 + b.turns * 17 + k * 7 + F.k * 31 + pods * 3);
  const fever = b.fever(F), speedFn = b.laws.crew ? (m) => pace(m, fever) : undefined, noop = () => {};
  const bridges = F.bridges.filter((p) => p.ok), yld = YIELD[F.ship.fleet] ?? 2, reachRate = Math.max(1, speed + c);
  let wins = 0, ownLost = 0, foeLost = 0, bite = 0;
  const said = (m) => ({ ok: true, why: '', chance: m ? wins / m : 0, n: m, of: trials, pods, men, fly, ownDie: m ? Math.round(ownLost / m) : 0, foeDie: m && known ? Math.max(0, Math.round(foeLost / m)) : null, foeUp, machine, craft, t });
  yield said(0);
  for (let tr = 0; tr < trials; tr++) {
    if (tr) yield said(tr);
    const fliers = Array.from({ length: pods }, (_, i) => ({ t1: t + fly + i * step, burst: null, dead: false }));
    const tEnd = fliers[fliers.length - 1].t1;
    if (baseFlak > 0) {
      const tStart = Math.max(t, fliers[0].t1 - MISSILE.reach / reachRate);
      for (let st = tStart; st < tEnd; st += .1) {
        const absT = b.t + st, big = absT < F.barrage, guns = big || absT >= F.reload ? baseFlak * (big ? FLAK.barrage : 1) : 0;
        const maxChan = b.laws.channels ? Math.round(guns * FLAK.each) : guns > .1 ? Infinity : 0;
        if (!maxChan) { for (const m of fliers) m.burst = null; continue; }
        const near = fliers.filter((m) => !m.dead && m.t1 > st && (m.t1 - st) * reachRate < MISSILE.reach);
        if (!near.length) continue;
        near.sort((a, q) => (q.burst != null) - (a.burst != null) || a.t1 - q.t1);
        for (let i = 0; i < near.length; i++) {
          const m = near[i];
          if (i >= maxChan) { m.burst = null; continue; }
          if (m.burst == null) m.burst = st + r() * FLAK.each;
          if (st + .1 > m.burst) { m.burst += FLAK.each; if (r() < killP) m.dead = true; }
        }
      }
    }
    const arrTimes = fliers.filter((m) => !m.dead && shieldOpenAt(m.t1)).map((m) => m.t1);
    const landed = arrTimes.length;
    const lostInFlight = (pods - landed) * menEach;
    if (!landed) { ownLost += lostInFlight; continue; }
    const crew = F.crew.map((m) => ({ ...m, p: [...m.p] }));
    const t0 = b.t + arrTimes[0], party = { n: landed * menEach, by: k, at: t0 + wait, x: F.ship.citadel[0], dead: B.dead, robots: B.robots, takes: B.takes, alive: B.alive, caught: 0, lock: t0 + wait + LOCK, far: F.ship.len / 6 };
    let locked = false, taken = false;
    for (let simT = party.at + .1; simT <= party.at + 180; simT += .1) {
      if (++bite % BITE === 0) yield said(tr);
      if (F.only && !party.holds && !locked && party.takes !== 'machine') {
        const led = bridges.some((p) => p.stun <= simT && crew.some((m) => m.at === p.i && !m.go && able(m)));
        const sleeps = crew.some((m) => m.state === 'down' && m.wake !== Infinity && bridges.some((p) => p.i === m.at));
        party.led ??= led || sleeps;
        if (simT > party.lock || !party.led || !bridges.length) locked = true;
        else if (!led && !sleeps && bridges.some((p) => Math.abs(p.p[0] - party.x) < party.far / 2)) party.holds = true;
      }
      const res = brawl(crew, party, simT, .1, F.sealed, r, { id: 'boarding', text: 'boarding' }, noop, speedFn);
      const up = crew.filter(able).length;
      if (res === 'taken') { taken = !F.only || party.takes === 'machine' || (!!party.holds && bridges.length > 0); break; }
      if (res === 'fight' && !F.only && party.dead < 1 && simT > party.at + 3 && party.n > up * yld) { taken = true; break; }
      if (res === 'lost') break;
    }
    if (taken) wins++;
    ownLost += lostInFlight + Math.max(0, landed * menEach - party.n);
    foeLost += crew.filter((m) => m.state === 'dead').length - F.crew.filter((m) => m.state === 'dead').length;
  }
  return said(trials);
}

