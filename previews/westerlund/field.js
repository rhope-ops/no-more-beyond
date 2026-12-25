// Bodies in the space of a fight, and what stands behind them. Pure: no drawing, no library. SI units.
//
// A place is [x, y, z] in m. y is the height over the hex plane. The place of a ship is [x, z], with its height as a third number or in S.y (field-move.js).
// Body: { id, name, balls: [{ c: [x, y, z], r }], kelvin, dep }. A rock is the space inside its 1 to 4 balls: the rules test the balls, and the picture is made from the same balls.
// dep: the deposit of this rock (deposit.js). When a shot or a miner takes mass away, all balls shrink with it.
// thin: a wreck. It hides a ship, and a slug goes through it. sheet: a ring, { y, half (m), tau: optical depth straight through }. It hides too, and what flies goes through it.
// Field: { bodies: [...], sheet, veil: optical depth of the ring on the last line, at: where the last blocked line stopped, in m from its start }
import { deposit, mine, size } from './deposit.js';
import { WARM, ROUND, STEP, MOVE, WRECK, DUST } from './field-data.js';
import { seek, route } from './field-move.js';

// one ball round all balls of a rock: most lines miss it, so the test of a line is short. A rock only gets smaller, so it stays true
const round1 = (l) => { const c = [0, 1, 2].map((j) => l.reduce((n, b) => n + b[j] / l.length, 0)); return { c, r: Math.max(...l.map((b) => Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]) + b[3])) }; };
export const rock = (id, name, balls, kelvin = WARM.rock) => ({ id, name, kelvin, bound: round1(balls), balls: balls.map(([x, y, z, r]) => ({ c: [x, y, z], r, r0: r })), dep: deposit(balls.reduce((n, b) => n + 4 / 3 * Math.PI * b[3] ** 3, 0) * 2700, 2700, { stone: 1 }, id) }); // the balls overlap, so the mass is a little too large
export const field = (list = [], sheet = null, clouds = []) => { let n = 0, w = 0; return { bodies: list.map((q, i) => Object.assign(rock(i, q.thin ? `Wreck ${++w}` : `Rock ${++n}`, q.balls, q.kelvin), q.thin && { thin: true })), clouds: clouds.map((q, i) => ({ ...q, body: { id: `gas ${i}`, name: 'The gas cloud', balls: [] } })), sheet: sheet && { ...sheet, body: { id: 'ring', name: 'The ring', balls: [] } }, veil: 0, at: 0 }; };
// the energy of a shot that the rock takes. One rule for slugs and light (deposit.js)
export function wear(body, joules) { if (body.thin || !body.dep) return; mine(body.dep, joules); const k = size(body.dep); for (const b of body.balls) b.r = b.r0 * k; }

// the energy of guns breaks rock or ice, and what breaks off hangs round it as a ball of dust. law: mine() in deposit.js, and DUST in field-data.js. Gives the ball
export function crush(F, q, joules) {
  if (q.thin || !q.dep) return null; const kg = mine(q.dep, joules).kg, k = size(q.dep), was = q.balls.reduce((n, b) => Math.max(n, b.r), 0); for (const b of q.balls) b.r = b.r0 * k; let d = F.clouds.find((c) => c.rock === q.id); if (!d) { const m = middle0(q), id = `dust ${q.id}`; F.clouds.push(d = { c: m, r: was * 1.2, per: 0, kg: 0, dust: true, rock: q.id, body: { id, name: 'The dust', balls: [] } }); } d.kg += kg; d.idle = 0; thin(d); return d;
}
const middle0 = (q) => [0, 1, 2].map((j) => q.balls.reduce((n, b) => n + b.c[j], 0) / q.balls.length), thin = (d) => { d.per = 1.5 * d.kg * DUST.area / (Math.PI * d.r * d.r) / (2 * d.r); };
// the dust goes out into space and gets thin
export function spread(F, h) { for (let i = F.clouds.length - 1; i >= 0; i--) { const d = F.clouds[i]; if (!d.dust) continue; d.r += DUST.grow * h; d.idle += h; thin(d); if (d.idle > 3 && d.per * 2 * d.r < DUST.less) F.clouds.splice(i, 1); } /* a weak laser needs its time: while guns still work on the rock the ball stays */ }

// light cuts a wreck in two at its middle. law: energy to heat, melt and boil the steel of the cut (LIGHT.boil in battle.js): length x width of the spot x walls. wide: m of the spot. True: the wreck is in two parts now
export const slit = (q, wide, boil) => Math.max(...q.balls.map((b) => b.r)) * WRECK.across * WRECK.steel * wide * 7850 * boil;
export const middle = (q) => { const l = q.balls, i = l.length >> 1; return [0, 1, 2].map((j) => (l[i - 1].c[j] + l[i].c[j]) / 2); };
export function cut(F, q, joules, wide, boil) {
  if (!q.thin || q.balls.length < 2) return false; q.slit = (q.slit || 0) + joules / slit(q, wide, boil); if (q.slit < 1) return false;
  const i = q.balls.length >> 1, a = q.balls[0].c, z = q.balls.at(-1).c, l = Math.hypot(z[0] - a[0], z[1] - a[1], z[2] - a[2]) || 1, u = [0, 1, 2].map((j) => (z[j] - a[j]) / l * WRECK.apart), rest = q.balls.splice(i), fit = (b) => { b.bound = round1(b.balls.map(({ c, r }) => [...c, r])); return b; };
  q.slit = 0; q.v = u.map((x) => -x); fit(q); F.bodies.push(fit({ ...q, id: Math.max(...F.bodies.map((b) => (typeof b.id === 'number' ? b.id : 0))) + 1, name: `${q.name} B`, balls: rest, v: u })); q.name = `${q.name} A`; return true;
}
// a body that moves takes its balls with it
export function shift(q, x, y, z) { for (const { c } of q.balls) { c[0] += x; c[1] += y; c[2] += z; } if (q.bound) { const c = q.bound.c; c[0] += x; c[1] += y; c[2] += z; } }

// ---- the one test for a line. a, b: places. Gives the body that stops the line first, or null. F.at: m from a to the point where it stops
// own: pieces of this ship do not count, because they move with it. what: 'slug' goes through wrecks and the ring, 'missile' through the ring. Nothing: sight and light
export function block(F, a, b, what, own) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-9, ux = dx / L, uy = dy / L, uz = dz / L; let best = null, at = Infinity; F.veil = 0; F.looks = (F.looks || 0) + 1;
  for (const q of F.bodies) { if (q.thin && what === 'slug' || own != null && q.own === own) continue; if (q.bound) { const { c, r } = q.bound, ex = c[0] - a[0], ey = c[1] - a[1], ez = c[2] - a[2], s = ex * ux + ey * uy + ez * uz; if (s < -r || s > L + r || ex * ex + ey * ey + ez * ez - s * s >= r * r) continue; } for (const { c, r } of q.balls) {
    const ex = c[0] - a[0], ey = c[1] - a[1], ez = c[2] - a[2], s = ex * ux + ey * uy + ez * uz; if (s < -r || s > L + r) continue; // law: distance of a point from a straight line
    const k = s < 0 ? 0 : s > L ? L : s, m2 = (ex - ux * k) ** 2 + (ey - uy * k) ** 2 + (ez - uz * k) ** 2; if (m2 >= r * r) continue;
    const h = Math.sqrt(Math.max(0, r * r - (ex * ex + ey * ey + ez * ez - s * s))), t = Math.max(0, s - h); if (t < at) { at = t; best = q; } } }
  const R = what ? null : F.sheet; if (R) { // law: light left = e^-(tau / sin of the angle), so a flat look through a thin ring sees nothing
    const lo = R.y - R.half, hi = R.y + R.half; let s = 0, e = L; if (Math.abs(uy) < 1e-9) { if (a[1] < lo || a[1] > hi) e = -1; } else { const p = (lo - a[1]) / uy, q = (hi - a[1]) / uy; s = Math.max(0, Math.min(p, q)); e = Math.min(L, Math.max(p, q)); }
    if (e > s) { const deep = R.tau / (2 * R.half); F.veil = (e - s) * deep; const t = s + MOVE.veil / deep; if (F.veil > MOVE.veil && t < at) { at = t; best = R.body; } } }
  if (!what && F.clouds?.length) for (const q of F.clouds) { // law: light left = e^-(way in the gas x depth for each m)
    const ex = q.c[0] - a[0], ey = q.c[1] - a[1], ez = q.c[2] - a[2], m = ex * ux + ey * uy + ez * uz, h2 = q.r * q.r - (ex * ex + ey * ey + ez * ez - m * m); if (h2 <= 0) continue; const h = Math.sqrt(h2), s = Math.max(0, m - h), e = Math.min(L, m + h); if (e <= s) continue;
    const was = F.veil; F.veil += (e - s) * q.per; if (F.veil > MOVE.veil) { const t = s + Math.max(0, MOVE.veil - was) / q.per; if (t < at) { at = t; best = q.body; } } }
  F.at = best ? at : L; return best;
}
// how far a place is from the nearest rock, in m (less than 0: inside)
export function gap(F, p) { let d = Infinity; for (const q of F.bodies) for (const { c, r } of q.balls) d = Math.min(d, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r); return d; }

// ---- ships. S.at: [x, z], S.y: height, S.yaw, S.roll. at: another place, [x, z] or [x, z, y]. A place in the rest space of the ship -> space. It is the inverse of inShip in battle.js
export function world(S, p, at = S.at, out = [0, 0, 0], yaw = S.yaw) { const a = Math.cos(S.roll), b = Math.sin(S.roll), c = Math.cos(yaw), s = Math.sin(yaw), y = a * p[1] - b * p[2], z = b * p[1] + a * p[2]; out[0] = at[0] + c * p[0] + s * z; out[1] = y + (at[2] ?? S.y ?? 0); out[2] = at[1] - s * p[0] + c * z; return out; }
// the same place on the ship as a person sees it in fight b: a ship with fixed light guns shows its bow to its target (bearing() in battle.js). For pictures only, the rules use world()
export const facing = (b, S) => (S.bow && b.bearing ? b.bearing(S) : S.yaw), drawn = (b, S, p, at = S.at, out = [0, 0, 0]) => world(S, p, at, out, facing(b, S));
export const centre = (S, at = S.at) => [at[0], at[2] ?? S.y ?? 0, at[1]];
const A = [0, 0, 0];
// share of the parts of a ship that a line from `from` reaches, if the ship were at `at`. 0: hidden, 1: open
export function shown(F, S, from, at = S.at) { let n = 0, all = 0; for (const p of S.P) { if (p.kind === 'none') continue; all++; if (!block(F, from, world(S, p.p, at, A))) n++; } return all ? n / all : 0; }
// to hide: also from the places to which the other ship can step in a turn or two, 350 m to each side, up and down. The nearest place in space, so a long flat ship often goes over or under. o: see seek() in field-move.js
export function hide(F, S, from, o) { const d = [from[0] - S.at[0], from[2] - S.at[1]], l = Math.hypot(...d) || 1, x = d[1] / l * STEP, z = d[0] / l * STEP, E = [from, [from[0] - x, from[1], from[2] + z], [from[0] + x, from[1], from[2] - z], [from[0], from[1] + STEP, from[2]], [from[0], from[1] - STEP, from[2]]]; const out = (at) => E.every((e, i) => !i || dark(F, S, e, at)); 
  // one search: it keeps the first good place, and looks a little farther for one that is also close to the rock (o.close: so close that no missile comes round it). The other ship can dive through a ring too, or look over the horizon of a moon, so there it is enough to be out of sight now
  const wide = F.bodies.some((q) => q.balls[0].r > 1000); let any = null, now = null, far = Infinity; const way = (at) => Math.hypot(at[0] - S.at[0], at[1] - S.at[1], at[2] - (S.y || 0)), hit = seek(F, S, (at) => {
    if (way(at) > far) return null; if (!dark(F, S, from, at)) return false; if ((F.sheet || F.clouds?.length || wide) && !now && route(F, S, at)) { now = at; far = way(at) * 1.5 + 200; } if (!out(at)) return false; if (!o?.close || !round(F, from, centre(S, at))) return true; if (!any && route(F, S, at)) { any = at; far = way(at) * 1.5 + 150; } return false; }, o);
  return hit || any || now; }
const dark = (F, S, from, at) => { for (const p of S.P) if (p.kind !== 'none' && !block(F, from, world(S, p.p, at, A), undefined, S.k)) return false; return true; }; // it stops at the first part that shows
// to shoot: the hull is out of the shadow, and so are the guns. A ship can show most of its hull while its best gun still looks at the rock, so 70% of the power of its guns needs a line
export const clear = (F, S, from) => (at) => { if (block(F, from, centre(S, at))) return false; let hid = 0, all = 0, n = 0, gun = 0; for (const p of S.P) if (p.kind !== 'none') all++; for (const p of S.P) if (p.kind !== 'none' && block(F, from, world(S, p.p, at, A)) && ++hid > all * .3) return false; for (const p of S.P) if (p.arm && p.ok) { gun += p.mw; if (!block(F, world(S, p.p, at, A), from)) n += p.mw; } return n >= gun * .7; };
export const step = (F, S, from, o) => seek(F, S, clear(F, S, from), o);

// A missile steers to the side while it flies, so it can come round a rock that is far enough in front of its target. Gives the place from which its last straight line starts, or null when no way is free
export function round(F, from, to) {
  if (!block(F, from, to, 'missile')) return from; const d = [from[0] - to[0], from[1] - to[1], from[2] - to[2]], L = Math.hypot(...d), u = d.map((x) => x / L), v = [-u[2], 0, u[0]], n = Math.hypot(...v) || 1, l = Math.min(L * .6, 9000); // the turn takes the last part of the way
  const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  for (const k of [.5, 1]) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = Math.cos(a) * ROUND * k / n, s = Math.sin(a) * ROUND * k / n, q = u.map((x, j) => to[j] + (x + v[j] * c + w[j] * s) * l); if (!block(F, q, to, 'missile')) return q; } return null;
}

// ---- cells of the chart, to read the place. A cell is black when a line from every eye to its centre is blocked
export function shadow(F, eyes, cells, out = new Uint8Array(cells.length)) { for (let i = 0; i < cells.length; i++) { out[i] = 1; for (const e of eyes) if (!block(F, e, cells[i])) { out[i] = 0; break; } } return out; }
