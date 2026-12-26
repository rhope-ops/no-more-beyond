// Who plans in a fight: six plain plans of play for the test fights, three that only avoid it, and the captain, who tries several orders on a copy of the fight and takes the best. Pure.
//   PLANS.charge(b, k) -> order for side k (see duel.js)   captain(b, k, { skill }) -> order   fire(b, k, o) fills in the weapons of an order
import { between, clear, SECS, G, HEAT, ARMS, MOUNT, FOLD, SEEN, add, sub, mul, len, unit, dot, cross, axis, clamp, angle, reach, burnTo, flight, foldRange, foldHeat } from './duel-law.js';
export const far = (s) => { const w = SECS; return add(s.p, s.v, w); };
// where the enemy will be if it goes on as now
// does this gun point at the enemy in a turn that ends with the enemy so many degrees to the right of the nose?
export const points = (b, k, m, off, hard) => { const s = b.s[k], w = Math.abs(((off - m.yaw + 540) % 360) - 180), h = MOUNT[m.mount].half + .5; return w <= h || !hard && angle(axis(s.n, m.yaw), unit(sub(b.foe(k).p, s.p))) <= h; };
// the side that the ship can show soonest, for a ship with guns along its sides: 90 the right one, -90 the left one, 0 no such guns
export function flank(b, k, u) { const s = b.s[k]; if (!s.mods.some((m) => m.mount === 'side' && m.hp > 0)) return 0; const n = u || s.n, r = cross(n, [0, 1, 0]), w = dot(r, unit(sub(far(b.foe(k)), far(s)))) >= 0 ? 90 : -90, has = (y) => s.mods.some((m) => m.mount === 'side' && m.hp > 0 && m.yaw === y); return has(w) ? w : -w; }
export const drift = (s, secs = SECS) => add(add(s.p, s.v, secs), s.a, 0);
// the weapons of an order, as far as the heat allows it. want: which kinds, best first. room: how hot it may get
export function fire(b, k, o, { want = ['slug', 'light', 'missile', 'beam'], room = 96, when = {} } = {}) {
  const s = b.s[k], F = b.foe(k), d = len(sub(far(F), far(s))), plan = burnTo(s, o.fold ? null : o.go, { share: b.drive(s) }), z = s.spec.sink, c = s.spec.cool, cool = c * (HEAT.closed + (plan.hard || o.rads === 'closed' ? 0 : (HEAT.open - HEAT.closed) * b.share(s, 'rad'))); let heat = Math.max(0, s.heat + ((o.fold ? foldHeat(len(sub(o.fold, s.p))) : 0) + (plan.hard ? HEAT.start + HEAT.burn * (plan.t2 - plan.t1) / SECS : 0)) / z - cool); o.fire = {};
  if (want.at(-1) === 'hot' && !s.mods.some((m) => m.gun && m.kind !== 'light' && m.hp > 0 && m.hp < m.max * .8)) room = 118; // only while its guns can still stand it
  for (const kind of want) {
    if (kind === 'hot') continue;
    if (kind === 'pulse' || kind === 'many') { const n = s[kind === 'pulse' ? 'pulse' : 'missiles']; if (n > 0 && b.mod(s, 'tubes')?.load >= .4 && d < 330) { o.missiles = { n: Math.min(4, n), t: 1, ...(kind === 'pulse' && { pulse: true }) }; heat += o.missiles.n * ARMS.missile.heat / z; } continue; }
    if (kind === 'missile') { if (s.pulse > 0 && F.spec.shocked && d < 140 && F.sh < 18 && b.mod(s, 'tubes')?.load >= .4) { o.missiles = { n: Math.min(4, s.pulse), t: 1, pulse: true }; heat += 4 / z; } else if (s.missiles > 0 && b.mod(s, 'tubes')?.load >= .4 && d < 330 && heat + 8 / z < room && (F.heat > 40 || s.missiles > 8 || d < 90)) { o.missiles = { n: Math.min(4, s.missiles), t: 1 }; heat += 8 / z; } continue; }
    for (const m of s.mods) if (m.gun && m.kind === kind && m.hp > 0) { if (o.fold && kind !== 'light') continue; const cost = (kind === 'light' ? 3 : 1) * ARMS[kind].heat * m.size * (MOUNT[m.mount].heat ?? 1) / z; if (heat + cost > room || kind === 'light' && d > 110 || kind === 'slug' && d > 200 || kind === 'beam' && d > 200 || (kind === 'slug' || m.mount === 'side') && !points(b, k, m, o.off || 0, plan.hard)) continue; o.fire[m.id] = when[kind] ?? (kind === 'slug' ? 'steady' : 'best'); heat += cost; }
  }
  o.heat = heat; return o;
}
// a point at the distance d from where the enemy will be, on the side where the ship is, turned by so many degrees round it
export function near(b, k, d, turn = 0, up = 0) { const s = b.s[k], E = far(b.foe(k)), r = unit(sub(far(s), E)), w = turn * Math.PI / 180, q = unit(cross(r, [0, 1, 0]), [0, 0, 1]); return add(E, unit(add(add(mul(r, Math.cos(w)), q, Math.sin(w)), [0, 1, 0], up)), d); }
// a way to a place beside the enemy that the ship can still brake for. It thinks beside the enemy: `to` moves on with it. The speed at the end of the turn is the highest from which half of a full burn stops the ship in time
export function travel(b, k, to, room = 88) {
  const s = b.s[k], F = b.foe(k), A = s.hard * G * b.drive(s) * .5, v0 = sub(s.v, F.v), gap = sub(sub(to, mul(F.v, SECS)), s.p), rest = sub(gap, mul(v0, SECS / 2)), d = len(rest), u = unit(rest), h = SECS / 2, v = d < 1 ? 0 : A * (Math.sqrt(h * h + 2 * d / A) - h), go = add(far(s), sub(mul(u, v), v0), SECS / 2), q = burnTo(s, go, { share: b.drive(s) }); if (!q.hard) return go;
  const most = Math.max(0, (((room - s.heat) + HEAT.closed * s.spec.cool) * s.spec.sink - HEAT.start) / HEAT.burn) * SECS, t = q.t2 - q.t1; if (t <= most) return go; const T = Math.max(0, SECS - q.t1); return most < 18 ? null : add(far(s), q.u, q.a * (most * most / 2 + most * (T - most))); // too hot for the whole burn: a shorter one
}
// where a jump behind the enemy lands: it happens late in the turn, FOLD.at
export const behind = (F, r) => add(add(F.p, F.v, FOLD.at + 1), F.n, -r);
export const foeD = (b, k) => len(sub(b.foe(k).p, b.s[k].p));
const ALL = ['slug', 'light', 'missile', 'beam'], BEAM = ['beam', 'light', 'missile', 'slug'], SHOTS = [ALL, BEAM, ['light', 'missile'], [...ALL, 'hot'], ['pulse', 'slug', 'light', 'beam'], ['many', 'slug', 'light', 'beam']] /* hot: all of them, also over the limit */;
// Six plans of play. Each looks ahead like the captain, but only among the orders of its own way: the distances (at) and sides (by, degrees round the enemy) that it flies to, and the weapons it likes
const WAYS = {
  charge: { at: [30, 50], by: [0, 20, -20], band: [0, 60] }, // head on, close, all guns
  circle: { at: [70, 100], by: [45, -45, 75, -75], band: [60, 120] }, // round the enemy
  fold: { at: [110], by: [0, 40, -40], band: [0, 140], fold: true }, // cool down, jump behind the enemy
  kite: { at: [115, 140], by: [0, 30, -30], band: [100, 150], shots: [['missile', 'slug', 'beam', 'light'], ['missile', 'slug']] }, // away from the enemy, missiles at hot ships
  still: { at: [120], by: [0], band: [60, 160], soft: true }, // nearly still, nose on the enemy
  dodge: { at: [100, 130], by: [35, -35, 70, -70], band: [80, 160], burn: 62 }, // far away, where a slug takes long: a burn whenever the ship is cool enough
};
function ordersOf(b, k, w) {
  const s = b.s[k], F = b.foe(k), d = foeD(b, k), l = []; if (w.fold && s.spool > FOLD.spool) for (const r of [35, 60]) { const at = behind(F, r); if (len(sub(at, s.p)) < foldRange(1, s.spec.folder)) for (const last of [undefined, 90, -90]) l.push({ face: 'foe', go: null, fold: at, stay: true, ...(last && flank(b, k) && { off: last }) }); } const spool = w.fold && !s.spool && b.mod(s, 'folder') && s.heat < 65;
  const soft = !(w.burn && s.heat < w.burn && b.turns % 2); if (soft) l.push({ face: 'foe', go: null }, { face: 'foe', go: slow(b, k) }); if (!w.soft || d > 170) for (const r of w.at) for (const y of w.by) { const go = travel(b, k, near(b, k, r, y, y / 200)); if (go) l.push({ face: 'foe', go }); } if (!l.length) l.push({ face: 'foe', go: null }); if (spool) for (const o of l) o.spool = true; if (w.fold && s.spool === FOLD.spool) l.push(...l.map((o) => ({ ...o, last: 180 }))); return l;
}
// brakes beside the enemy as well as gentle thrust can
export const slow = (b, k) => { const s = b.s[k], v = sub(b.foe(k).v, s.v), n = len(v); return n < .01 ? null : add(far(s), v, Math.min(1, .145 / n) * SECS / 2); };
export const PLANS = Object.fromEntries(Object.entries(WAYS).map(([id, w]) => [id, (b, k) => think(b, k, { orders: ordersOf(b, k, w), shots: w.shots || SHOTS, band: w.band })]));
export const COWARDS = {
  run(b, k) { const s = b.s[k]; return { face: 'foe', go: s.heat < 70 ? add(far(s), unit(sub(s.p, b.foe(k).p)), 50) : null }; }, hide(b, k) { const s = b.s[k]; return { face: 'foe', go: b.turns < 1 ? add(far(s), unit(sub(s.p, b.foe(k).p)), 50) : null, rads: s.heat < 40 ? 'closed' : 'open' }; },
  hop(b, k) { const s = b.s[k], o = { face: 'foe', go: null }; if (s.spool > FOLD.spool) o.fold = add(far(b.foe(k)), b.foe(k).n, -60); else if (!s.spool) o.spool = true; return fire(b, k, o, { want: ['light'] }); },
};
// ---------- the captain: tries orders on a copy of the fight, two turns deep, against an enemy that does the usual, and takes the best
export const W = { from: 45, heat: .3, his: .15, armor: .3, sh: .3, fast: .06, far: .12, pass: 0, burn: 5, flank: 0, near: 0, most: 120, dark: 5, deep: 2 }; // what a captain thinks a thing is worth, in points of hull. A ship may have its own: spec.mind
export function worth(b, k, band) {
  const s = b.s[k], F = b.foe(k), w = s.spec.mind ? { ...W, ...s.spec.mind } : W, life = (q) => q.hull / q.spec.hull * 100 + b.share(q, 'slug') * 14 + b.share(q, 'beam') * 9 + b.share(q, 'light') * 5 + b.share(q, 'engines') * 14 + b.share(q, 'bridge') * 12 + b.share(q, 'rad') * 8 + b.share(q, 'shield') * 6 + q.sh / q.spec.bites * w.sh + (q.armor.nose + (q.armor.left + q.armor.right) / 2 + q.armor.stern) * w.armor, d = foeD(b, k), [low, high] = band || [w.near, w.most];
  let v = life(s) - life(F) + s.missiles * .3 + s.chaff * 1.2 - Math.max(0, s.heat - w.from) * w.heat + Math.max(0, F.heat - w.from) * w.his - Math.max(0, d - high, low - d) * w.far - (b.quiet > 1 ? Math.max(0, d - 100) * .3 : 0); if (F.end || F.hull <= 0) v += 200; if (s.end || s.hull <= 0) v -= 220;
  const g = sub(F.p, s.p), r = sub(F.v, s.v), t = clamp(-dot(g, r) / Math.max(1e-6, dot(r, r)), 0, SECS); v -= Math.max(0, 60 - len(add(g, r, t))) * w.pass * Math.min(1, t / 10); // the two ships are about to pass close by
  return v - Math.max(0, len(r) * SECS - 60) * w.fast - (b.sees(s, F) ? 0 : w.dark);
}
export function usual(b, k, jump = false) { const d = foeD(b, k), s = b.s[k], F = b.foe(k); if (jump && s.spool > FOLD.spool && s.heat < 70) { const at = behind(F, 45); if (len(sub(at, s.p)) < foldRange(1, s.spec.folder)) return fire(b, k, { face: 'foe', go: null, fold: at, stay: true }); } return fire(b, k, { face: 'foe', go: d > 160 ? travel(b, k, near(b, k, 100)) : len(s.v) > .6 && s.heat < 70 ? slow(b, k) : null }); }
// the place behind the nearest rock, seen from the enemy: there the ship cools and mends its shield unseen
export function cover(b, k) { const s = b.s[k], F = far(b.foe(k)); let best = null, top = 140; for (const r of b.rocks) { const p = add(r.p, unit(sub(r.p, F)), r.r + 9), d = len(sub(p, far(s))); if (d < top && len(sub(p, F)) > 25) { top = d; best = p; } } return best; }
export function choices(b, k) {
  const s = b.s[k], l = [], seen = new Set(); for (const w of [WAYS.charge, WAYS.circle, { ...WAYS.kite, at: [140] }, WAYS.still]) for (const o of ordersOf(b, k, w)) { const id = o.go ? o.go.map((x) => Math.round(x / 4)).join() : 'rest'; if (!seen.has(id)) { seen.add(id); l.push(o); } }
  l.push({ face: 'foe', go: null, off: 180 }); if (s.spool > FOLD.spool) l.push(...ordersOf(b, k, WAYS.fold).filter((o) => o.fold)); else if (!s.spool && b.mod(s, 'folder') && s.heat < 65) l.push({ face: 'foe', go: null, spool: true }, { face: 'foe', go: slow(b, k), spool: true }); if (b.rocks.length && (s.heat > 55 || s.sh < 15)) { const c = cover(b, k); if (c) l.push({ face: 'foe', go: travel(b, k, c) }); } return l;
}
export function captain(b, k, { skill = 1, foe = usual } = {}) { const l = choices(b, k); return think(b, k, { orders: skill >= 1 ? l : l.filter((_, i) => (i * 7 + b.seed + b.turns) % 10 < skill * 10), foe }); }
// the enemy is out of sight: go to where it was, and look
export const search = (b, k) => { const s = b.s[k], e = s.eye, at = add(e.p, e.v, b.t - e.t + SECS), w = sub(at, s.p), d = len(w), dv = sub(add(e.v, unit(w), Math.min(80, d / 1.5) / SECS), s.v); return { face: unit(w, s.n), go: s.heat < 70 ? add(far(s), unit(dv), Math.min(40, len(dv) * SECS / 2)) : null, fire: {} }; }; // as fast as it can still stop there
// where a jump away from the enemy lands: straight away, or to a side when a rock stands in the way. null: rocks everywhere
export function leap(b, k) { const s = b.s[k], F = b.foe(k), out = unit(sub(far(s), far(F)), [1, 0, 0]), q = unit(cross(out, [0, 1, 0]), [0, 0, 1]), d = foldRange(1, s.spec.folder) * .97, from = add(s.p, s.v, 2); for (const w of [0, 25, -25, 50, -50, 75, -75]) { const t = w * Math.PI / 180, to = add(far(s), unit(add(mul(out, Math.cos(t)), q, Math.sin(t))), d); if (!between(from, to, b.rocks.map((r) => ({ ...r, r: r.r + 3 })))) return to; } return null; }
// away from the enemy: a jump when the folder is ready, else a burn, and far off cold and silent
export function flee(b, k) {
  const s = b.s[k], F = b.foe(k), d = foeD(b, k), out = unit(sub(far(s), far(F)), [1, 0, 0]), next = len(sub(far(s), far(F))), o = { face: 'foe', go: null, fire: {}, rads: 'closed' }, folder = b.mod(s, 'folder'); const to = s.spool > FOLD.spool && next < (s.unseen >= 1 ? SEEN.cold + 5 : 200) && s.heat < 80 && leap(b, k); if (to) return { ...o, rads: 'open', fold: to };
  if (folder && !s.spool) o.spool = true; // nose and shield at the enemy while the folder charges. Without a folder: run
  if (next < 260 && !folder && s.heat < 65) return { ...o, go: add(far(s), out, 45), off: 180, rads: 'open' }; if (next < 140) o.go = add(far(s), out, 8.8); if (next < 140 || s.heat > 42) o.rads = 'open'; return o;
}
function think(b, k, { orders, shots = SHOTS, foe = usual, band }) {
  if (!b.sees(b.s[k], b.foe(k))) return search(b, k);
  // a ship with guns along its sides also thinks of each way with a side to the enemy, and so does every ship whose nose got thin: it shows its fresher side
  const A = b.s[k].armor, thin = A.nose < Math.max(A.left, A.right) - 3, fresher = A.left > A.right ? -90 : 90;
  if (flank(b, k) || thin) orders = orders.flatMap((o) => { if (o.fold || o.off || o.last != null) return [o]; const q = burnTo(b.s[k], o.go, { share: b.drive(b.s[k]) }), l = new Set([flank(b, k, q.hard ? q.u : null) || fresher, ...(thin ? [fresher] : [])]); return [o, ...[...l].map((off) => ({ ...o, off }))]; });
  // one turn for every order, then the later turns for the best few
  const l = [], ways = [[foe(b, 1 - k), 1]], w = b.s[k].spec.mind?.burn ?? (b.s[k].spec.tough < 1 ? W.burn : 0), cost = (c) => (c.s[k].plan.hard ? w : 0) + (c.s[k].o.off ? (b.s[k].spec.mind?.flank ?? W.flank) : 0); // an enemy with a charged folder may jump behind this ship, or only threaten to
  if (foe === usual && b.foe(k).spool > FOLD.spool) { const o = usual(b, 1 - k, true); if (o.fold) { ways[0][1] = .65; ways.push([o, .35]); } }
  shots = shots.filter((w) => (w[0] !== 'pulse' || b.s[k].pulse > 0) && (w[0] !== 'many' || b.s[k].missiles > 0)); for (const o of orders) for (const want of shots) { const q = fire(b, k, { ...o }, { want }), all = ways.map(([his, part]) => { const c = b.copy(), two = []; two[k] = q; two[1 - k] = { ...his }; c.turn(two); return { c, part }; }), x = cost(all[0].c); l.push({ q, all, x, v: all.reduce((n, { c, part }) => n + part * worth(c, k, band), -x) }); } l.sort((a, z) => z.v - a.v);
  let best = null, top = -Infinity; for (const { q, all, x } of l.slice(0, Math.max(5, Math.ceil(l.length / 3)))) { let v = -x; for (const { c, part } of all) { const two = []; for (let i = 1; i < (b.s[k].spec.mind?.deep ?? W.deep) && !c.over; i++) { two[k] = usual(c, k); two[1 - k] = foe(c, 1 - k); c.turn(two); } v += part * worth(c, k, band); } if (v > top) { top = v; best = q; } } return best;
}
export const tune = (o) => Object.assign(W, o);
