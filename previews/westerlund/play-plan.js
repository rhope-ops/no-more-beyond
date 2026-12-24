// What a player knows and what a player orders in a fight. Pure: no drawing, no library. The rules of the fight stay in battle.js; this file only reads its public functions.
//
//   const eyes = new Eyes(); const v = eyes.see(sight(b, 0), b);   the view of battle.js without what this ship cannot see
//   const P = [strike, ...]; const l = orders(b.sides[0], P);      what goes to b.begin(). l.length is the price: a pilot has budget(b) orders in a turn
//   const g = guess(b, v, strike);                                 { lo, hi, never }: hits until the part breaks, from the spread of the guns and the plate that is known
// strike: { arm: 'rail' | 'laser' | 'lance' | 'beam' | 'emp' | 'missiles', guns: [part, ...], n, on, t, at: [part of the other ship, ...] }
import { depth, burnTime, jet, SPOIL, LIGHT, SKIN } from './battle.js';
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
    if (v.seen === 'never' || v.seen === 'contact') return { ...v, foe: { ...v.foe, parts: [] } };
    const j = v.on ?? 1 - this.k, mem = j === 1 - this.k ? this : this.slot(j), all = scans(b, this.k), s = v.foe.shield, now = v.seen === 'now';
    if (now) { for (const p of v.foe.parts) if (this.sees(b, p.i, j)) mem.parts.set(p.i, { ...p, people: all ? p.people : null, old: false, t: v.t }); else { const q = mem.parts.get(p.i); if (q) mem.parts.set(p.i, { ...q, line: p.line, open: q.open && p.line, old: true }); } if (s.has && (!mem.shield || all)) mem.shield = { cap: s.cap, cool: s.cool }; }
    const parts = v.foe.parts.filter((p) => mem.parts.has(p.i)).map((p) => mem.parts.get(p.i)), S = mem.shield, cores = v.foe.parts.filter((p) => p.kind === 'shield'), gone = !S || cores.length > 0 && cores.every((p) => mem.parts.get(p.i)?.ok === false); // only who has seen each emitter dead knows that the shield never comes back
    return { ...v, scan: all, unseen: now ? v.foe.parts.length - parts.length > 0 : true, foe: { ...v.foe, bridge: all ? v.foe.bridge : true, only: all && v.foe.only, notable: all && v.foe.notable, /* only a scan shows who is alive inside */ parts, citadel: all ? v.foe.citadel : null, shield: gone ? { ...s, has: false, on: false, stun: 0 } : { has: true, on: s.on, broke: s.broke || !s.has, cap: S.cap, cool: S.cool, Q: s.cap ? Math.min(1, s.Q / s.cap) * S.cap : S.cap, stun: all ? s.stun : 0 } } };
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
  const on = s.onShip != null ? { on: s.onShip } : {};
  if (s.arm === 'missiles') return s.on && s.at.length ? [{ t: s.t, do: 'missiles', ...on, at: aimed(s.at), ...(s.n && { n: s.n }) }] : [];
  const guns = s.guns.filter((i) => S.P[i].ok), all = full(S, s.arm), one = guns.length === all.length, fire = s.on && s.at.length, moot = (i) => (fire ? s.t === 0 && same(S.P[i].aim, s.at) && S.P[i].on === s.onShip : S.P[i].aim == null); if (!guns.length || guns.every(moot)) return [];
  const early = fire && s.t > 0 && guns.some((i) => S.P[i].aim != null); // it waits for its second, and does not shoot until then
  const o = (w) => (fire ? { t: early ? Math.max(s.t, slow + .1) : s.t, do: 'fire', ...w, ...on, at: s.at } : { t: 0, do: 'hold', ...w });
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
