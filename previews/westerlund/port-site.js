// The living port: the survey. Reads the triangles of a station or a ship and finds where ships can dock and where each ship keeps its cargo.
import { SIZES } from './port-data.js';
import { column, rise } from './port.js';

// every triangle seen along one axis: [v1 u,w | v2 u,w | v3 u,w | highest h]. A habitat turns, so there only its radii count
function project(parts, h, u, w, turning) {
  const out = []; for (const p of parts) { if (!p.geo) continue; let q = p, hab = false; while (q) { hab ||= q.kind === 'spin' && !(q.axis && Math.abs(q.axis.x) < .5) /* a ring world lies flat and is round: it stays in its own place while it turns */; q = q.parent; } if (hab !== turning) continue;
    const a = p.geo.attributes.position.array, ix = p.geo.index?.array, n = ix ? ix.length : a.length / 3; for (let i = 0; i < n; i += 3) { let top = -Infinity; for (let k = 0; k < 3; k++) { const j = (ix ? ix[i + k] : i + k) * 3; out.push(a[j + u], a[j + w]); top = Math.max(top, a[j + h]); } out.push(top); } }
  return Float32Array.from(out);
}
const side = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
const line = (px, py, qx, qy, x, y) => { const dx = qx - px, dy = qy - py, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - px) * dx + (y - py) * dy) / l)) : 0, a = px + dx * t - x, b = py + dy * t - y; return a * a + b * b; };
const near = (T, i, x, y) => Math.max(0, Math.min(T[i], T[i + 2], T[i + 4]) - x, x - Math.max(T[i], T[i + 2], T[i + 4]), Math.min(T[i + 1], T[i + 3], T[i + 5]) - y, y - Math.max(T[i + 1], T[i + 3], T[i + 5])); // never more than the true distance
function gap(T, i, x, y) { // distance from a point to a flat triangle
  const ax = T[i], ay = T[i + 1], bx = T[i + 2], by = T[i + 3], cx = T[i + 4], cy = T[i + 5], a = side(ax, ay, bx, by, x, y), b = side(bx, by, cx, cy, x, y), c = side(cx, cy, ax, ay, x, y);
  if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)) if (a || b || c) return 0;
  return Math.sqrt(Math.min(line(ax, ay, bx, by, x, y), line(bx, by, cx, cy, x, y), line(cx, cy, ax, ay, x, y)));
}

// Berths: the dock rings of the model first, then free places on the front of the hull. All of them point along +x
const all = (run) => { let q; do q = run.next(); while (!q.done); return q.value; }; // a job in steps, done at once
export const berths = (...a) => all(berthing(...a));
export function* berthing(u, size, S = SIZES[size]) {
  const still = project(u.parts, 0, 1, 2, false), wheel = project(u.parts, 0, 1, 2, true), ring = [6, 14, 30][size - 1], margin = S.box.s * 5;
  const free = (y, z, x) => { let m = Infinity; for (let i = 0; i < still.length; i += 7) if (still[i + 6] > x + 1 && near(still, i, y, z) < m) m = Math.min(m, gap(still, i, y, z)); const r = Math.hypot(y, z); for (let i = 0; i < wheel.length; i += 7) if (wheel[i + 6] > x + 1) { let lo = Infinity, hi = 0; for (let k = 0; k < 6; k += 2) { const q = Math.hypot(wheel[i + k], wheel[i + k + 1]); lo = Math.min(lo, q); hi = Math.max(hi, q); } m = Math.min(m, r < lo ? lo - r : r > hi ? r - hi : 0); } return m; };
  const all = (u.info.docks || []).filter((d) => d.d.x > .95).map((d) => ({ p: [d.p.x + d.s * .56, d.p.y, d.p.z], r: d.s, own: true }));
  let R = 0; for (let i = 0; i < still.length; i += 7) R = Math.max(R, Math.hypot(still[i], still[i + 1]));
  for (const f of [0, .18, .32, .48, .64, .8, .93]) for (let a = 0; a < (f ? 8 : 1); a++) { const y = Math.cos(a * Math.PI / 4) * f * R, z = Math.sin(a * Math.PI / 4) * f * R; yield; let x = -Infinity; for (let i = 0; i < still.length; i += 7) if (still[i + 6] > x && near(still, i, y, z) < ring * .5 && gap(still, i, y, z) < ring * .5) x = still[i + 6]; if (x > -Infinity) all.push({ p: [x, y, z], r: ring, own: false }); }
  for (const b of all) { yield; b.free = free(b.p[1], b.p[2], b.p[0]); }
  const good = all.filter((b) => b.free - margin >= 40).sort((a, b) => b.own - a.own || Math.min(b.free, S.gap * 2) - Math.min(a.free, S.gap * 2) || b.p[0] - a.p[0]); let best = [];
  const far = (a, b) => Math.hypot(a.p[1] - b.p[1], a.p[2] - b.p[2]);
  for (const k of [2.2, 1.6, 1.2, 1]) { const l = []; for (const b of good) if (l.length < S.berths && l.every((q) => far(q, b) >= S.gap * k)) l.push(b); if (l.length > best.length) best = l; if (best.length >= S.berths * .6) break; }
  // too few places for this size, or none for the widest ships: the station gets a pier, a boom on the axis with docking arms, past everything else
  let pier = null; if (best.length < S.pier.least || Math.max(...best.map((b) => Math.min(b.free, ...best.map((q) => (q === b ? Infinity : far(q, b) / 2))))) - margin < S.fit) { const { arms } = S.pier, reach = Math.max(S.pier.reach, (S.fit + margin) * 1.02 / Math.sin(Math.PI / arms)), x = u.box.max.x + reach * .25, axis = all.find((b) => !b.own && b.p[1] === 0 && b.p[2] === 0); pier = { from: axis ? axis.p[0] : 0, x, arms, reach }; best = Array.from({ length: arms }, (_, i) => { const t = (i + (arms > 2 ? .5 : 0)) / arms * Math.PI * 2; return { p: [x, Math.cos(t) * reach, Math.sin(t) * reach], r: ring, own: false, free: 900 }; }); }
  const list = best.map((b, i) => { const near = Math.min(...best.map((q) => (q === b ? Infinity : far(q, b) / 2))), r = Math.hypot(b.p[1], b.p[2]), up = r > 5 ? [0, b.p[1] / r, b.p[2] / r] : [0, 1, 0]; return { p: b.p, r: b.r, own: b.own, up, clear: Math.min(b.free, near, S.fit * 1.1 + margin) - margin, id: i }; });
  return { list, pier, front: Math.max(u.box.max.x, pier ? pier.x : 0) };
}

// The port for its guests: the deck takes the largest container that comes, and a berth has room for the widest ship. fit, box: at least the numbers of the size
// style: the fleet of the station, for the shape of its arms and hoses (WAYS)
export function fitted(size, ships, style) {
  const S = SIZES[size], box = { ...S.box }; for (const { u } of ships) for (const q of u.info.units || []) if (Math.abs(q.way[0]) > .95) { box.l = Math.max(box.l, q.l * 1.02); box.s = Math.max(box.s, q.s * 1.02); } return { ...S, box, style };
}

// The frame of a berth, for a ship that lies in it with its nose to the station and rolled by `turn` round its long axis: [x of the model, u up, s to the side]. The ship looks at the station, so s runs against z of the model.
// The survey, the rules and the drawing all use this one: port-view.js turns the model by the same angle
export const lie = (turn) => { const c = Math.cos(turn), n = Math.sin(turn); return ([x, y, z]) => [x, y * c - z * n, -(y * n + z * c)]; };

// The height of a ship seen from the deck, once for each model and turn: a grid of the highest point (top), the same without containers (hull), and the reach of everything that turns, for each step along x (wheel)
function* relief(u, turn) {
  const place = lie(turn), c = Math.cos(turn), n = Math.sin(turn), b = { x0: u.box.min.x, x1: u.box.max.x, z0: Infinity, z1: -Infinity }, all = [];
  for (const p of u.parts) { if (!p.geo) continue; let q = p, hab = false, box = false; while (q) { hab ||= q.kind === 'spin'; box ||= q.kind === 'loose'; q = q.parent; } const a = p.geo.attributes.position.array, o = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { o[i] = a[i]; o[i + 1] = a[i + 1] * c - a[i + 2] * n; const z = o[i + 2] = -(a[i + 1] * n + a[i + 2] * c); if (z < b.z0) b.z0 = z; if (z > b.z1) b.z1 = z; } all.push({ a: o, ix: p.geo.index?.array, hab, box, gate: p.kind === 'door', fixed: !hab && !box && ['root', 'section', 'open'].includes(p.kind) }); }
  const e = Math.max(.6, (b.x1 - b.x0) / 900), nx = Math.ceil((b.x1 - b.x0) / e) + 1, nz = Math.ceil((b.z1 - b.z0) / e) + 1, top = new Float32Array(nx * nz).fill(-1e9), hull = new Float32Array(nx * nz).fill(-1e9), gate = new Float32Array(nx * nz).fill(-1e9), wheel = new Float32Array(nx);
  const X = (x) => Math.round((x - b.x0) / e), Z = (z) => Math.round((z - b.z0) / e); let wide = 0;
  // plain loops: this runs over every triangle of a ship, for each turn
  for (const { a, ix, hab, box, gate: shut } of all) {
    yield;
    const set = (i, y) => { if (shut) { if (y > gate[i]) gate[i] = y; return; } if (y > top[i]) top[i] = y; if (!box && y > hull[i]) hull[i] = y; }, edge = (x0, y0, z0, x1, y1, z1) => { const m = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0))); for (let t = 1; t < m; t++) { const f = t / m; set(Math.round(x0 + (x1 - x0) * f) + Math.round(z0 + (z1 - z0) * f) * nx, y0 + (y1 - y0) * f); } };
    let w2 = 0; for (let i = 0; i < a.length; i += 3) { const r = Math.max(a[i + 1] * a[i + 1], a[i + 2] * a[i + 2]); if (r > w2) w2 = r; } wide = Math.max(wide, Math.sqrt(w2));
    const m3 = ix ? ix.length : a.length / 3; for (let i = 0; i < m3; i += 3) { const A = (ix ? ix[i] : i) * 3, B = (ix ? ix[i + 1] : i + 1) * 3, C = (ix ? ix[i + 2] : i + 2) * 3, xa = (a[A] - b.x0) / e, xb = (a[B] - b.x0) / e, xc = (a[C] - b.x0) / e, za = (a[A + 2] - b.z0) / e, zb = (a[B + 2] - b.z0) / e, zc = (a[C + 2] - b.z0) / e, ya = a[A + 1], yb = a[B + 1], yc = a[C + 1];
      const x0 = Math.min(xa, xb, xc), x1 = Math.max(xa, xb, xc), z0 = Math.min(za, zb, zc), z1 = Math.max(za, zb, zc);
      if (hab) { const r = Math.sqrt(Math.max(ya * ya + a[A + 2] * a[A + 2], yb * yb + a[B + 2] * a[B + 2], yc * yc + a[C + 2] * a[C + 2])); for (let x = Math.max(0, Math.round(x0)); x <= x1 + .5 && x < nx; x++) if (r > wheel[x]) wheel[x] = r; continue; }
      set(Math.round(xa) + Math.round(za) * nx, ya); set(Math.round(xb) + Math.round(zb) * nx, yb); set(Math.round(xc) + Math.round(zc) * nx, yc); if (x1 - x0 < 1 && z1 - z0 < 1) continue; edge(xa, ya, za, xb, yb, zb); edge(xb, yb, zb, xc, yc, zc); edge(xc, yc, zc, xa, ya, za);
      const d = (zb - zc) * (xa - xc) + (xc - xb) * (za - zc); if (Math.abs(d) < 1e-7 || x1 - x0 < 1 || z1 - z0 < 1) continue; const gx = ((zb - zc) * (ya - yc) + (zc - za) * (yb - yc)) / d, gz = ((xc - xb) * (ya - yc) + (xa - xc) * (yb - yc)) / d;
      for (let zi = Math.ceil(z0); zi <= z1; zi++) { let l = Infinity, r = -Infinity; for (let s = 0; s < 3; s++) { const p = s === 0 ? za : s === 1 ? zb : zc, q = s === 0 ? zb : s === 1 ? zc : za; if (p === q || (zi - p) * (zi - q) > 0) continue; const f = s === 0 ? xa : s === 1 ? xb : xc, g = s === 0 ? xb : s === 1 ? xc : xa, x = f + (g - f) * (zi - p) / (q - p); if (x < l) l = x; if (x > r) r = x; } for (let xi = Math.ceil(l); xi <= r; xi++) set(xi + zi * nx, yc + gx * (xi - xc) + gz * (zi - zc)); } } }
  const over = (fn) => (x0, x1, z0 = 0, z1 = 0) => { let m = -1e9; for (let i = Math.max(0, X(x0)); i <= Math.min(nx - 1, X(x1)); i++) m = fn(m, i, z0, z1); return m; }, high = (g) => over((m, i, z0, z1) => { for (let k = Math.max(0, Z(z0)); k <= Math.min(nz - 1, Z(z1)); k++) m = Math.max(m, g[i + k * nx]); return m; });
  // the true height of the fixed hull at some places [x, z], from the triangles: the grid is too coarse for a grip. -1e9 where there is no hull
  const exact = (P) => { const h = P.map(() => -1e9); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (const { a, ix, fixed } of all) { if (!fixed) continue; const m = ix ? ix.length : a.length / 3; for (let i = 0; i < m; i += 3) { const A = (ix ? ix[i] : i) * 3, B = (ix ? ix[i + 1] : i + 1) * 3, C = (ix ? ix[i + 2] : i + 2) * 3, xa = a[A], xb = a[B], xc = a[C]; if ((xa < x0 && xb < x0 && xc < x0) || (xa > x1 && xb > x1 && xc > x1)) continue; const za = a[A + 2], zb = a[B + 2], zc = a[C + 2]; if ((za < z0 && zb < z0 && zc < z0) || (za > z1 && zb > z1 && zc > z1)) continue;
      const d = (zb - zc) * (xa - xc) + (xc - xb) * (za - zc); if (Math.abs(d) < 1e-9) continue; for (let k = 0; k < P.length; k++) { const [x, z] = P[k], s = ((zb - zc) * (x - xc) + (xc - xb) * (z - zc)) / d, r = ((zc - za) * (x - xc) + (xa - xc) * (z - zc)) / d; if (s >= -1e-6 && r >= -1e-6 && s + r <= 1.000001) h[k] = Math.max(h[k], s * a[A + 1] + r * a[B + 1] + (1 - s - r) * a[C + 1]); } } } return h; };
  return { place, wide, z1: b.z1, exact, roof: high(top), gates: high(gate), hull: high(hull), turns: over((m, i) => Math.max(m, wheel[i])) };
}
export const racks = (u) => u.parts.some((p) => p.kind === 'loose');
const seen = new WeakMap(), kept = (u, turn) => { const m = seen.get(u) || seen.set(u, new Map()).get(u); return [m, Math.round(turn * 1e4)]; };
// view() makes the relief of a ship in steps, look() reads it
function* view(u, turn) { const [m, k] = kept(u, turn); if (!m.has(k)) m.set(k, yield* relief(u, turn)); return m.get(k); }
const look = (u, turn) => { const [m, k] = kept(u, turn); return m.get(k); };
const right = Math.PI / 2;
// the turns that put containers square to the deck: as the ship flies first, then the others, those of the most containers first
function rolls(units) {
  const n = new Map(); for (const q of units) { const d = Math.atan2(q.up[2], q.up[1]) * 180 / Math.PI, k = Math.round(((d % 90) + 90) % 90 * 2) / 2 % 90; n.set(k, (n.get(k) || 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, 3).flatMap(([d]) => [0, 1, 2, 3].map((k) => { const t = -(d + k * 90) * Math.PI / 180; return Math.atan2(Math.sin(t), Math.cos(t)); })).sort((a, b) => (Math.abs(b) < .01) - (Math.abs(a) < .01));
}
// The containers that a crane can lift from the ship in one turn: columns for the deck, or null. To the side of the deck its edge is the limit; to the other side the beam of the crane can be twice as long (hang() in port-view.js)
function lifts(u, S, most, turn) {
  const { place, roof, hull, turns } = look(u, turn), X = u.box.max.x, long = X - u.box.min.x, n = S.deck.cols, edge = S.box.l * .62 + S.off - S.box.s * 1.6, span = column(S, n - 1) - S.tube - S.box.l * .1, squint = (q) => { const [, y, z] = place([0, q.up[1], q.up[2]]); return Math.min(Math.abs(y), Math.abs(z)); };
  const all = (u.info.units || []).map((q, id) => ({ q, id, p: place(q.p) })).filter(({ q }) => Math.abs(q.way[0]) > .95 && squint(q) < .03), sizes = new Map(); for (const o of all) { const k = `${o.q.l.toFixed(1)}:${o.q.s.toFixed(1)}`; (sizes.get(k) || sizes.set(k, []).get(k)).push(o); }
  let out = null; for (const same of sizes.values()) { // one size for each visit
    const { l, s } = same[0].q, cells = new Map(), bays = new Map(); for (const o of same) { const k = `${Math.round(o.p[0] * 2)}:${Math.round(o.p[2] * 2)}`; (cells.get(k) || cells.set(k, []).get(k)).push(o); }
    for (const [k, c] of cells) { c.sort((a, b) => b.p[1] - a.p[1]); const [x, y, z] = c[0].p; if (z + s / 2 > edge || s / 2 - z > S.box.l * 1.24 + S.off * 2 || roof(x - l * .46, x + l * .46, z - s * .42, z + s * .42) > y + s * .57 || hull(x - l * .46, x + l * .46, z - s * .42, z + s * .42) > y + s * .5 + .05 || turns(x - l / 2 - 1, x + l / 2 + 1) >= Math.hypot(y + s / 2, z) - .5) continue; const stack = [c[0]]; for (const o of c.slice(1)) if (Math.abs(stack.at(-1).p[1] - o.p[1] - s) < s * .12) stack.push(o); else break; const a = k.split(':')[0]; (bays.get(a) || bays.set(a, []).get(a)).push(stack); }
    if (!bays.size) continue; const list = [...bays.values()].map((c) => ({ x: c[0][0].p[0], c, n: c.reduce((m, q) => m + q.length, 0) })).sort((a, b) => b.x - a.x); let best = null;
    for (let i = 0; i < list.length; i++) { const set = [list[i]]; for (let j = i + 1; j < list.length && set.length < n && set[0].x - list[j].x <= span; j++) if (set.at(-1).x - list[j].x > Math.max(l * 1.2, S.box.l * .75)) set.push(list[j]); const mark = Math.min(most, set.reduce((m, q) => m + q.n, 0)) + set.length * 2 - (set[0].x - set.at(-1).x) / long - Math.abs(set[0].x + set.at(-1).x - X - u.box.min.x) / long * .3; if (!best || mark > best.mark) best = { set, mark }; }
    const each = Math.ceil(most / best.set.length), cols = best.set.map((q) => { const spots = [], layers = Math.max(...q.c.map((c) => c.length)); for (let y = 0; y < layers; y++) for (const c of [...q.c].sort((a, d) => d[0].p[2] - a[0].p[2])) if (c[y] && spots.length < each) spots.push({ a: X - c[y].p[0], z: c[y].p[2], u: c[y].p[1] - s / 2, l, s, tint: c[y].q.tint, id: c[y].id, cell: q.c.indexOf(c) }); return { a: X - q.x, spots }; });
    const got = { cols, dim: [l, s], turn, loads: cols.reduce((m, c) => m + c.spots.length, 0) }; if (!out || got.loads * l * s * s > out.loads * out.dim[0] * out.dim[1] ** 2) out = got;
  }
  return out;
}
// ---------- the lines of the gear. One place for them: the survey tests these lines, port-fit.mjs tests them against the triangles, and port-view.js draws them
// arm: straight from the deck, 'over' (level to a point over the grip, then down) or 'knee' (up to a joint and down again). bow: how far a hose swings to the side
export const WAYS = { spc: { bow: .3 }, exu: { bow: .12 }, nmb: { bow: .2, arm: 'over' }, uic: { bow: .2, arm: 'knee' }, gfd: { bow: .25, arm: 'over' }, jsn: { bow: .08, arm: 'over' }, mma: { bow: .34, arm: 'knee' } };
const hold = (x, a, b) => Math.min(b, Math.max(a, x));
// points of one line in the frame of the berth, with the deck down at its ship. m: { shift, wide, dim }, t: the place on the hull, how: hose, arm or walk
export function way(S, m, t, how) {
  const { l, s } = S.box, W = WAYS[S.style] || WAYS.exu, long = column(S, S.deck.cols - 1) + l * .65, w0 = l * .62 + S.off, up = m.wide + rise(S, m.dim[1]), a = S.tube + t.a, d = hold(a, m.shift + l * .1, m.shift + long - l * .1), to = [a, t.u, t.z];
  if (how === 'hose') { const f = [d, up - s * .5, w0 - s * .4], far = Math.hypot(to[0] - f[0], to[1] - f[1], to[2] - f[2]), c = f.map((x, i) => (x + to[i]) / 2 - (i === 2 ? far * W.bow : 0)); return Array.from({ length: 19 }, (_, k) => { const q = k / 18, e = 1 - q; return f.map((x, i) => x * e * e + c[i] * 2 * e * q + to[i] * q * q); }); }
  const f = [d, up - s * .4, w0]; if (how === 'walk' || !W.arm) return [f, to]; if (W.arm === 'over') return [f, [a, f[1], t.z], to];
  const far = Math.hypot(to[0] - f[0], to[1] - f[1], to[2] - f[2]); return [f, [(f[0] + a) / 2, Math.max(f[1], to[1]) + far * .16, f[2] * .55 + t.z * .45], to];
}
export const thick = (S, how) => (how === 'walk' ? 1.6 : how === 'hose' ? S.box.s * .22 : S.box.s * .3); // half width of the gear on its line
// is a line clear: nothing of the ship reaches up to it, and no wheel turns through it. The last metres touch the hull
function free({ roof: above, gates, turns }, S, X, path, how) {
  const roof = (...q) => Math.max(above(...q), gates(...q)); // a line stays off the closed cargo doors too
  const r = thick(S, how); let rest = 0; for (let i = 1; i < path.length; i++) rest += Math.hypot(...path[i].map((x, k) => x - path[i - 1][k]));
  for (let i = 1; i < path.length; i++) { const p = path[i - 1], q = path[i], far = Math.hypot(...q.map((x, k) => x - p[k])), n = Math.max(1, Math.ceil(far / 1.5)); for (let k = 0; k < n; k++) { const f = k / n, left = rest - far * f; if (left < 2) return true; const w = Math.min(r, left * .3), [a, u, z] = p.map((x, j) => x + (q[j] - x) * f), x = X + S.tube - a; if (roof(x - w, x + w, z - w, z + w) > u - w * .7 || turns(x - w - 1, x + w + 1) > Math.hypot(u, z) - w - .5) return false; } rest -= far; }
  return true;
}

// Where a ship keeps its cargo, for the port. a counts from the nose to the back; u (up from the middle line) and z (to the side) are in the frame of the berth, see lie(). turn: how far the ship rolls to show its cargo to the deck. Two kinds of ships:
// rack: containers hang outside. cols: one place along the ship for each column of the deck, each with spots, the first to go comes first: { a, z, u (bottom), l, s, tint, id (number in info.units), cell }
// door: containers are inside, or armour covers them from every side. cols: one door for each column, with one spot that never fills: { a, z, u (floor of the room), lip (height of the door), hold (number in info.holds) }. room: false when the hull has only a closed hatch
// A spot is used only when nothing is above it: a worker comes straight down. dim: size of one container. ties: places on the fixed hull for hoses, arms and the gangway, each with its line (path). crew: a free place for people, on a ship that waits (no roll). No place at all: null, and the ship does not trade
// measuring() rests between its parts, so that the page can draw while it runs; measure() does all of it at once
export const measure = (...a) => all(measuring(...a));
export function* measuring(u, size, most = 30, S = SIZES[size]) {
  // the ship rolls the other way when that side has the same cargo and more places for hoses, arms and the gangway
  let m = yield* survey(u, size, most, S); const need = S.lines + 3, loads = (q) => q.cols.reduce((n, c) => n + c.spots.length, 0); if (m?.kind !== 'rack' || m.ties.length >= need) return m;
  for (const t of rolls(u.info.units)) { if (Math.abs(t - m.turn) < .01) continue; const q = yield* survey(u, size, most, S, t); if (q?.kind === 'rack' && loads(q) >= loads(m) && q.ties.length > m.ties.length) m = q; if (m.ties.length >= need) break; } return m;
}
function* survey(u, size, most, S, only) { // only: this one turn // most: loads that this class of ship trades at one visit
  const b = u.box, X = b.max.x, len = X - b.min.x, n = S.deck.cols; let best = null, kind = 'rack';
  for (const t of only === undefined ? rolls(u.info.units || []) : [only]) { yield* view(u, t); const g = lifts(u, S, most, t); yield; if (g && (!best || g.loads > best.loads * 1.25)) best = g; if (best?.loads >= most * .8) break; }
  // cargo inside: real rooms first. Also for a ship that shows containers but keeps them in a cage: a crane gets only a few of them out
  const low = S.box.l * .62 + S.off - S.box.s * 1.6, door = () => {
    const { place, roof, turns } = look(u, 0), all = (u.info.holds || []).map((h, id) => ({ ...h, id, p: place(h.p) })).filter((h) => { const [x, y, z] = h.p, s = h.s * .92; return (!h.up || h.up[1] > .99) && roof(x - h.l * .46, x + h.l * .46, z - s * .42, z + s * .42) <= y + s * .24 && turns(x - h.l / 2 - 1, x + h.l / 2 + 1) < Math.hypot(y, z) - .5 && Math.abs(z) + s / 2 <= low && h.l <= S.box.l && s <= S.box.s; }).sort((x, y) => y.p[0] - x.p[0]), rooms = all.filter((h) => h.room), d = rooms.length ? rooms : all, from = Math.max(0, Math.floor((d.length - n) / 2));
    return d.length ? { turn: 0, room: rooms.length > 0, dim: [d[0].l, d[0].s * .92], cols: d.slice(from, from + n).map((h) => ({ a: X - h.p[0], spots: [{ a: X - h.p[0], z: h.p[2], u: h.room ? place(h.floor)[1] : h.p[1], lip: h.p[1], s: h.s, hold: h.id }] })) } : null; };
  if (!best || best.loads < most * .3) { yield* view(u, 0); const d = door(); if (d && (!best || d.room)) { kind = 'door'; best = d; } } if (!best) return null;
  yield* view(u, best.turn); yield* view(u, 0); const { cols, dim, turn } = best, seen1 = look(u, turn), { roof, gates, hull, turns, wide, z1 } = seen1, busy = (a) => cols.some((c) => Math.abs(c.a - a) < dim[0] / 2 + dim[1] * .6), lo = cols[0].a, hi = cols.at(-1).a, out = dim[0] / 2 + dim[1] * .8, step = Math.min(S.box.s * .7, len / 28);
  const middle = cols.reduce((m, c, i) => m + c.a + S.tube - column(S, i), 0) / cols.length, last = column(S, n - 1) + S.box.l * .3, shift = Math.max(0, S.tube + hi - last, Math.min(middle, S.tube + lo - S.box.l * .3)), size0 = { wide: Math.max(wide, look(u, 0).wide), shift, dim };
  // Hoses, arms and the gangway: each needs a free place on the fixed hull beside the cargo, and its whole line must be clear of the ship and of everything that turns. First past the last column, then before the first one, then between them
  const want = [...Array(S.lines).fill('hose'), 'arm', 'walk', 'arm'], got = [], ties = [];
  let apart = len * .16; const grip = (a, how) => { if (a < len * .03 || a > len * .97 || busy(a)) return; const x = X - a, e = .8; for (let z = Math.min(z1, low) * .9; z > -low * .5; z -= Math.max(1, S.box.s * .2)) { const y = hull(x - e, x + e, z - e, z + e); if (y < -1e8 || Math.max(roof(x - e * 2, x + e * 2, z - e * 2, z + e * 2), gates(x - e * 2, x + e * 2, z - e * 2, z + e * 2)) > y + .4 || Math.hypot(y, z) < wide * .12 || turns(x - 2, x + 2) >= Math.hypot(y, z)) continue; const t = { a, z, u: y }, path = way(S, size0, t, how); if (free(seen1, S, X, path, how) && !path.some((p, i) => i && cols.some((c) => { const q = c.a + S.tube, w = dim[0] / 2 + dim[1] * .3; return Math.min(p[0], path[i - 1][0]) < q + w && Math.max(p[0], path[i - 1][0]) > q - w; }))) {
      // the head of the gear needs hull under it, all round when the ship has such a place (first round), else at least in the middle
      const r = Math.min(3, thick(S, how) * .8), P = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) P.push([x + i * r / 2, z + j * r / 2]); const H = seen1.exact(P), all = P.map(([px, pz], k) => ({ x: px, z: pz, u: H[k], d: Math.hypot(px - x, pz - z) })).filter((q) => Math.abs(q.u - y) < 1).sort((p, q) => p.d - q.d);
      if (apart) { if (!all.length || all[0].d > 0 || [2, 10, 14, 22].some((k) => Math.abs(H[k] - all[0].u) > .5 + r * .5)) continue; all.length = 1; }
      for (const q of all.slice(0, 3)) { const t = { a: X - q.x, z: q.z, u: q.u }, path = way(S, size0, t, how); if (free(seen1, S, X, path, how)) return { ...t, path }; } } } };
  const seek = (a) => { if (got.length >= want.length || !ties.every((q) => Math.abs(q.a - a) >= step * 1.9)) return; for (const how of new Set(want.filter((_, i) => !got.includes(i)))) { if (how === 'arm' && ties.some((q) => q.how === how && Math.abs(q.a - a) < apart)) continue; const t = grip(a, how); if (!t) continue; const i = want.findIndex((w, k) => w === how && !got.includes(k)); got.push(i); ties.push({ ...t, how, i }); return; } };
  for (let k = 0; k < 2; k++, apart = 0) { const fine = k ? step / 3 : step; for (let i = 0; i < len / fine && got.length < want.length; i++) for (const a of [hi + out + i * fine, lo - out - i * fine]) { seek(a); yield; } for (let a = lo; a < hi; a += fine) { seek(a); yield; } } // the two arms far from each other when the hull lets them
  ties.sort((a, b) => a.i - b.i);
  const flat = look(u, 0); let crew = null; for (const f of [.2, .3, .12, .4, .5, .6, .75]) { const x = X - len * f, y = flat.roof(x - 5, x + 5, -4, 4); if (y > 0 && flat.turns(x - 8, x + 8) < y) { crew = { a: len * f, u: y }; break; } }
  return { len, wide: size0.wide, kind, room: !!best.room, turn, dim, cols, ties, crew: crew || { a: len * .3, u: flat.wide }, mid: (b.max.x + b.min.x) / 2, shift, reach: Math.max(...cols.flatMap((c) => c.spots.map((q) => q.z))) };
}
