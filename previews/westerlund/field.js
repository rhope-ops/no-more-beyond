// Bodies in the space of a fight, and what stands behind them. Pure: no drawing, no library. SI units.
//
// A place is [x, y, z] in m. Ships move on the plane y = 0; a rock can lie up to 200 m above or below it.
// Body: { id, name, balls: [{ c: [x, y, z], r }], kelvin, dep }. A rock is the space inside its 1 to 4 balls: the rules test the balls, and the picture is made from the same balls.
// dep: the deposit of this rock (deposit.js). When a shot or a miner takes mass away, all balls shrink with it.
// Field: { bodies: [...], at: where the last blocked line stopped, in m from its start }
import { deposit, mine, size } from './deposit.js';
import { WARM, ROUND, STEP } from './field-data.js';

export const rock = (id, name, balls, kelvin = WARM.rock) => ({ id, name, kelvin, balls: balls.map(([x, y, z, r]) => ({ c: [x, y, z], r, r0: r })), dep: deposit(balls.reduce((n, b) => n + 4 / 3 * Math.PI * b[3] ** 3, 0) * 2700, 2700, { stone: 1 }, id) }); // the balls overlap, so the mass is a little too large
export const field = (list = []) => ({ bodies: list.map((q, i) => rock(i, `Rock ${i + 1}`, q.balls, q.kelvin)), at: 0 });
// the energy of a shot that the rock takes. One rule for slugs and light (deposit.js)
export function wear(body, joules) { mine(body.dep, joules); const k = size(body.dep); for (const b of body.balls) b.r = b.r0 * k; }

// ---- the one test for a line. a, b: places. Gives the body that stops the line first, or null. F.at: m from a to the point where it stops
export function block(F, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-9, ux = dx / L, uy = dy / L, uz = dz / L; let best = null, at = Infinity;
  for (const q of F.bodies) for (const { c, r } of q.balls) {
    const ex = c[0] - a[0], ey = c[1] - a[1], ez = c[2] - a[2], s = ex * ux + ey * uy + ez * uz; if (s < -r || s > L + r) continue; // law: distance of a point from a straight line
    const k = s < 0 ? 0 : s > L ? L : s, m2 = (ex - ux * k) ** 2 + (ey - uy * k) ** 2 + (ez - uz * k) ** 2; if (m2 >= r * r) continue;
    const h = Math.sqrt(Math.max(0, r * r - (ex * ex + ey * ey + ez * ez - s * s))), t = Math.max(0, s - h); if (t < at) { at = t; best = q; } }
  F.at = best ? at : L; return best;
}
// how far a place is from the nearest rock, in m (less than 0: inside)
export function gap(F, p) { let d = Infinity; for (const q of F.bodies) for (const { c, r } of q.balls) d = Math.min(d, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r); return d; }

// ---- ships. S.at: [x, z], S.yaw, S.roll. A place in the rest space of the ship -> space. It is the inverse of inShip in battle.js
export function world(S, p, at = S.at, out = [0, 0, 0]) { const a = Math.cos(S.roll), b = Math.sin(S.roll), c = Math.cos(S.yaw), s = Math.sin(S.yaw), y = a * p[1] - b * p[2], z = b * p[1] + a * p[2]; out[0] = at[0] + c * p[0] + s * z; out[1] = y; out[2] = at[1] - s * p[0] + c * z; return out; }
export const centre = (S, at = S.at) => [at[0], 0, at[1]];
const A = [0, 0, 0];
// share of the parts of a ship that a line from `from` reaches, if the ship were at `at`. 0: hidden, 1: open
export function shown(F, S, from, at = S.at) { let n = 0, all = 0; for (const p of S.P) { if (p.kind === 'none') continue; all++; if (!block(F, from, world(S, p.p, at, A))) n++; } return all ? n / all : 0; }
// may the hull stand here? 40 m of free space round each part
export const room = (F, S, at) => { for (const p of S.P) if (p.kind !== 'none' && gap(F, world(S, p.p, at, A)) < 40) return false; return true; };
const way = (F, S, a, b) => { for (let i = 1; i <= 6; i++) if (!room(F, S, [a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6])) return false; return true; };
// the nearest place that the ship can reach on a straight way and where `want(share that shows)` holds, seen from `from`. null: none within `far` m
export function spotFor(F, S, from, want, far = 1100) {
  for (let r = 0; r <= far; r += 60) for (let i = 0, n = r ? Math.max(8, Math.round(r / 14)) : 1; i < n; i++) { const a = i / n * Math.PI * 2, at = [S.at[0] + Math.cos(a) * r, S.at[1] + Math.sin(a) * r]; if (want(shown(F, S, from, at), at) && way(F, S, S.at, at)) return at; } return null;
}
// to hide: also from the places to which the other ship can step in a turn or two, 350 m to each side
export function hide(F, S, from) { const d = [from[0] - S.at[0], from[2] - S.at[1]], l = Math.hypot(...d) || 1, a = [from[0] - d[1] / l * STEP, 0, from[2] + d[0] / l * STEP], b = [from[0] + d[1] / l * STEP, 0, from[2] - d[0] / l * STEP]; return spotFor(F, S, from, (x, at) => x === 0 && shown(F, S, a, at) === 0 && shown(F, S, b, at) === 0); }
// to shoot: the hull is out of the shadow, and so are the guns. A ship can show most of its hull while its best gun still looks at the rock, so 70% of the power of its guns needs a line
export const clear = (F, S, from) => (x, at) => { if (x < .7) return false; let n = 0, all = 0; for (const p of S.P) if (p.arm && p.ok) { all += p.mw; if (!block(F, world(S, p.p, at, A), from)) n += p.mw; } return n >= all * .7; };
export const step = (F, S, from) => spotFor(F, S, from, clear(F, S, from));

// A missile steers to the side while it flies, so it can come round a rock that is far enough in front of its target. Gives the place from which its last straight line starts, or null when no way is free
export function round(F, from, to) {
  if (!block(F, from, to)) return from; const d = [from[0] - to[0], from[1] - to[1], from[2] - to[2]], L = Math.hypot(...d), u = d.map((x) => x / L), v = [-u[2], 0, u[0]], n = Math.hypot(...v) || 1, l = Math.min(L * .6, 9000); // the turn takes the last part of the way
  const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  for (const k of [.5, 1]) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = Math.cos(a) * ROUND * k / n, s = Math.sin(a) * ROUND * k / n, q = u.map((x, j) => to[j] + (x + v[j] * c + w[j] * s) * l); if (!block(F, q, to)) return q; } return null;
}

// ---- cells of the chart, to read the place. A cell is black when a line from every eye to its centre is blocked
export function shadow(F, eyes, cells, out = new Uint8Array(cells.length)) { for (let i = 0; i < cells.length; i++) { out[i] = 1; for (const e of eyes) if (!block(F, e, cells[i])) { out[i] = 0; break; } } return out; }
