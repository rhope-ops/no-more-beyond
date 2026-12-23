// How a ship moves in three dimensions: the hull against rocks, the free way, the hard burn and what the people on board can bear. Pure: no drawing, no library. SI units.
//
// Height is S.y (m over the hex plane, + is up), the third number of S.at [x, z, y], and S.vy (m/s). A goal is [x, z] on the height that the ship has, or [x, z, y].
import { KINDS, able } from './crew.js';
import { MOVE, COUCH, CRUISE } from './field-data.js';
const G = 9.81;

// ---- the hull as a box in its rest space, from the parts and their size: [x0, x1, y0, y1, z0, z1]. It turns with the ship
export function hullBox(S) {
  if (S.hull) return S.hull; const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  for (const p of S.P) if (p.kind !== 'none') for (let j = 0; j < 3; j++) { b[j * 2] = Math.min(b[j * 2], p.p[j] - p.r * .5); b[j * 2 + 1] = Math.max(b[j * 2 + 1], p.p[j] + p.r * .5); }
  const x = S.ship.len / 2; b[0] = Math.min(b[0], -x); b[1] = Math.max(b[1], x); return S.hull = b;
}
// m between the hull and the nearest rock, if the ship were at x, y, z. Less than 0: they touch. law: distance of a point from a box. It makes nothing new in memory, because it runs in each tick
export function hullGap(F, S, x, y, z) {
  const B = hullBox(S), c = Math.cos(S.yaw), s = Math.sin(S.yaw), a = Math.cos(S.roll), b = Math.sin(S.roll); let d = Infinity;
  for (const q of F.bodies) { if (q.own === S.k) continue; /* a piece of this ship goes with it: it hides the ship, and it is no rock on its way */ for (const o of q.balls) {
    const X = o.c[0] - x, Y = o.c[1] - y, Z = o.c[2] - z, u = c * X - s * Z, w = s * X + c * Z, v = a * Y + b * w, t = -b * Y + a * w; // the same turn as inShip() in battle.js
    const e = u < B[0] ? B[0] - u : u > B[1] ? u - B[1] : 0, f = v < B[2] ? B[2] - v : v > B[3] ? v - B[3] : 0, g = t < B[4] ? B[4] - t : t > B[5] ? t - B[5] : 0, m = Math.sqrt(e * e + f * f + g * g) - o.r; if (m < d) d = m; } }
  return d;
}
const high = (S, at) => at[2] ?? S.y ?? 0;
export const clearAt = (F, S, at, far = MOVE.room) => hullGap(F, S, at[0], high(S, at), at[1]) >= far;
// is the straight way free? It looks each 40 m
export function free(F, S, a, b, far = MOVE.room) {
  const ya = high(S, a), yb = high(S, b), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], yb - ya) / 40)), near = hullGap(F, S, a[0], ya, a[1]);
  for (let i = 1; i <= n; i++) { const k = i / n; if (hullGap(F, S, a[0] + (b[0] - a[0]) * k, ya + (yb - ya) * k, a[1] + (b[1] - a[1]) * k) < Math.min(far, near + 1)) return false; } return true; // a ship that already stands too near may go away
}
// The way to a goal: [goal], or [a place over, under or beside the rock, goal]. null: no way with one turn
export function route(F, S, to, from = S.at) {
  if (free(F, S, from, to)) return [to]; const y0 = high(S, from), y1 = high(S, to), dx = to[0] - from[0], dz = to[1] - from[1], l = Math.hypot(dx, dz) || 1, sx = -dz / l, sz = dx / l; let best = null, most = Infinity;
  for (const k of [.5, .3, .7]) for (let i = 0; i < 8; i++) for (let r = 100; r <= 500; r += 100) { const a = i * Math.PI / 4, h = Math.sin(a) * r, w = Math.cos(a) * r, m = [from[0] + dx * k + sx * w, from[1] + dz * k + sz * w, y0 + (y1 - y0) * k + h]; if (Math.abs(m[2]) > MOVE.high) continue;
    const way = Math.hypot(m[0] - from[0], m[1] - from[1], m[2] - y0) + Math.hypot(to[0] - m[0], to[1] - m[1], y1 - m[2]); if (way < most && free(F, S, from, m) && free(F, S, m, to)) { most = way; best = m; } }
  return best && [best, to];
}
// places in space round a ship, the nearest first: [dx, dz, dy]. Far out the grid is wider
const RINGS = [[0, 0, 0]]; { for (let c = 50; c <= 1800; c += Math.max(50, c / 8)) { const dh = Math.max(50, c / 6); for (let h = 0; h <= Math.min(c, MOVE.high); h += dh) { const r = Math.sqrt(c * c - h * h), n = r < 1 ? 1 : Math.max(8, Math.min(28, Math.round(r / 24))); for (const s of h ? [1, -1] : [1]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; RINGS.push([Math.cos(a) * r, Math.sin(a) * r, h * s]); } } } }
// the nearest place where want(at) holds, and to which a way leads. flat: only on the height that the ship has. up: 1 only higher, -1 only lower
export function seek(F, S, want, { far = 1100, flat = false, up = 0 } = {}) {
  const y = S.y || 0, end = (F.looks || 0) + MOVE.looks; let tries = 12; /* to look for a way is slow */
  for (const [dx, dz, dy] of RINGS) {
    if (dx * dx + dz * dz + dy * dy > far * far || F.looks > end) break; if (flat && dy || up && dy * up <= 0 || Math.abs(y + dy) > MOVE.high) continue; const at = [S.at[0] + dx, S.at[1] + dz, y + dy];
    if (clearAt(F, S, at)) { const w = want(at); if (w === null) break; if (w) { if (route(F, S, at)) return at; if (!--tries) return null; } } // null: nothing better can come
  } return null;
}

// ---- the hard burn. law: power of a jet = thrust x exhaust speed / 2. So the same drive gives k times the thrust with more propellant, or with more power. Here half of each: propellant x k^1.5 for each second, power and heat x k^.5 (sample)
// how much people can bear at their work: a share of what they bear all day in their couches (KINDS.g in crew.js), by the weakest who can still act. m/s2
export function bears(S) { return allday(S) * MOVE.work * (S.couched ? COUCH.g : 1) * G; }
export function allday(S) { let g = Infinity; for (const m of S.crew) if (able(m)) g = Math.min(g, (KINDS[m.kind] || KINDS.person).g[0]); return g; }
// k: times the usual thrust. push: m/s2 of the usual thrust
export const surge = (S, push) => (push > 0 ? Math.max(1, Math.min(MOVE.most, bears(S) / push)) : 1);
export const propellant = (k) => k ** 1.5, warmth = (k) => Math.sqrt(k);
// nobody on board needs beds, air and food: those places are tanks
export const tanks = (S) => (S.crew.length && S.crew.every((m) => MOVE.dry.has(m.kind)) ? MOVE.tanks : 1);
// what a move to a place costs: { time in s, cost in m/s of propellant, top speed }. law: speed up and brake, v = root of a x way. The pilot never goes so fast that it cannot brake with what is left
export const topSpeed = (S, push, k, l, v = 0) => Math.min(CRUISE * k, Math.sqrt(push * k * l), (S.dv / Math.sqrt(k) + v) / 2 * .95);
// o: { way: the places of route(), couch: all people will lie in their couches }. Each place on the way costs a stop, or nearly one
export function trip(S, push, to, hard, { way = [to], couch = false } = {}) {
  const k = hard ? Math.max(1, Math.min(MOVE.most, surge(S, push) * (couch && !S.couched ? COUCH.g : 1))) : 1; let from = [S.at[0], S.at[1], S.y || 0], left = S.dv, time = 0, cost = 0, top = 0;
  for (const w of way) { const y = w[2] ?? from[2], l = Math.hypot(w[0] - from[0], w[1] - from[1], y - from[2]), v = topSpeed({ dv: left }, push, k, l); if (l < 1) continue; if (!(v > .5)) return { time: Infinity, cost, top }; const c = 2 * v * Math.sqrt(k); time += l / v + v / (push * k); cost += c; left -= c; top = Math.max(top, v); from = [w[0], w[1], y]; } return { time, cost, top };
}
