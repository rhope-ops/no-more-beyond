// The living port: the survey. Reads the triangles of a station or a ship and finds where ships can dock and where each ship keeps its cargo.
import { SIZES } from './port-data.js';
import { column } from './port.js';

// every triangle seen along one axis: [v1 u,w | v2 u,w | v3 u,w | highest h]. A habitat turns, so there only its radii count
function project(parts, h, u, w, turning) {
  const out = []; for (const p of parts) { if (!p.geo) continue; let q = p, hab = false; while (q) { hab ||= q.kind === 'spin'; q = q.parent; } if (hab !== turning) continue;
    const a = p.geo.attributes.position.array, ix = p.geo.index?.array, n = ix ? ix.length : a.length / 3; for (let i = 0; i < n; i += 3) { let top = -Infinity; for (let k = 0; k < 3; k++) { const j = (ix ? ix[i + k] : i + k) * 3; out.push(a[j + u], a[j + w]); top = Math.max(top, a[j + h]); } out.push(top); } }
  return Float32Array.from(out);
}
const side = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
function gap(T, i, x, y) { // distance from a point to a flat triangle
  const [ax, ay, bx, by, cx, cy] = [T[i], T[i + 1], T[i + 2], T[i + 3], T[i + 4], T[i + 5]], a = side(ax, ay, bx, by, x, y), b = side(bx, by, cx, cy, x, y), c = side(cx, cy, ax, ay, x, y);
  if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)) if (a || b || c) return 0;
  let m = Infinity; for (const [px, py, qx, qy] of [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]]) { const dx = qx - px, dy = qy - py, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - px) * dx + (y - py) * dy) / l)) : 0; m = Math.min(m, Math.hypot(px + dx * t - x, py + dy * t - y)); } return m;
}

// Berths: the dock rings of the model first, then free places on the front of the hull. All of them point along +x
export function berths(u, size, S = SIZES[size]) {
  const still = project(u.parts, 0, 1, 2, false), wheel = project(u.parts, 0, 1, 2, true), ring = [6, 14, 30][size - 1], margin = S.box.s * 5;
  const free = (y, z, x) => { let m = Infinity; for (let i = 0; i < still.length; i += 7) if (still[i + 6] > x + 1) m = Math.min(m, gap(still, i, y, z)); const r = Math.hypot(y, z); for (let i = 0; i < wheel.length; i += 7) if (wheel[i + 6] > x + 1) { let lo = Infinity, hi = 0; for (let k = 0; k < 6; k += 2) { const q = Math.hypot(wheel[i + k], wheel[i + k + 1]); lo = Math.min(lo, q); hi = Math.max(hi, q); } m = Math.min(m, r < lo ? lo - r : r > hi ? r - hi : 0); } return m; };
  const all = (u.info.docks || []).filter((d) => d.d.x > .95).map((d) => ({ p: [d.p.x + d.s * .56, d.p.y, d.p.z], r: d.s, own: true }));
  let R = 0; for (let i = 0; i < still.length; i += 7) R = Math.max(R, Math.hypot(still[i], still[i + 1]));
  for (const f of [0, .18, .32, .48, .64, .8, .93]) for (let a = 0; a < (f ? 8 : 1); a++) { const y = Math.cos(a * Math.PI / 4) * f * R, z = Math.sin(a * Math.PI / 4) * f * R; let x = -Infinity; for (let i = 0; i < still.length; i += 7) if (still[i + 6] > x && gap(still, i, y, z) < ring * .5) x = still[i + 6]; if (x > -Infinity) all.push({ p: [x, y, z], r: ring, own: false }); }
  for (const b of all) b.free = free(b.p[1], b.p[2], b.p[0]);
  const good = all.filter((b) => b.free - margin >= 40).sort((a, b) => b.own - a.own || Math.min(b.free, S.gap * 2) - Math.min(a.free, S.gap * 2) || b.p[0] - a.p[0]); let best = [];
  const far = (a, b) => Math.hypot(a.p[1] - b.p[1], a.p[2] - b.p[2]);
  for (const k of [2.2, 1.6, 1.2, 1]) { const l = []; for (const b of good) if (l.length < S.berths && l.every((q) => far(q, b) >= S.gap * k)) l.push(b); if (l.length > best.length) best = l; if (best.length >= S.berths * .6) break; }
  // too few places for this size, or none for the widest ships: the station gets a pier, a boom on the axis with docking arms, past everything else
  let pier = null; if (best.length < S.pier.least || Math.max(...best.map((b) => Math.min(b.free, ...best.map((q) => (q === b ? Infinity : far(q, b) / 2))))) - margin < S.fit) { const { arms } = S.pier, reach = Math.max(S.pier.reach, (S.fit + margin) * 1.02 / Math.sin(Math.PI / arms)), x = u.box.max.x + reach * .25, axis = all.find((b) => !b.own && b.p[1] === 0 && b.p[2] === 0); pier = { from: axis ? axis.p[0] : 0, x, arms, reach }; best = Array.from({ length: arms }, (_, i) => { const t = (i + (arms > 2 ? .5 : 0)) / arms * Math.PI * 2; return { p: [x, Math.cos(t) * reach, Math.sin(t) * reach], r: ring, own: false, free: 900 }; }); }
  const list = best.map((b, i) => { const near = Math.min(...best.map((q) => (q === b ? Infinity : far(q, b) / 2))), r = Math.hypot(b.p[1], b.p[2]), up = r > 5 ? [0, b.p[1] / r, b.p[2] / r] : [0, 1, 0]; return { p: b.p, r: b.r, own: b.own, up, clear: Math.min(b.free, near, S.fit * 1.1 + margin) - margin, id: i }; });
  return { list, pier, front: Math.max(u.box.max.x, pier ? pier.x : 0) };
}

// The port for its guests: the deck takes the largest container that comes, and a berth has room for the widest ship. fit, box: at least the numbers of the size
export function fitted(size, ships) {
  const S = SIZES[size], box = { ...S.box }; for (const { u } of ships) for (const q of u.info.units || []) if (Math.abs(q.way[0]) > .95) { box.l = Math.max(box.l, q.l * 1.02); box.s = Math.max(box.s, q.s * 1.02); } return { ...S, box };
}

// The frame of a berth, for a ship that lies in it with its nose to the station and rolled by `turn` round its long axis: [x of the model, u up, s to the side]. The ship looks at the station, so s runs against z of the model.
// The survey, the rules and the drawing all use this one: port-view.js turns the model by the same angle
export const lie = (turn) => { const c = Math.cos(turn), n = Math.sin(turn); return ([x, y, z]) => [x, y * c - z * n, -(y * n + z * c)]; };

// The height of a ship seen from the deck, once for each model and turn: a grid of the highest point (top), the same without containers (hull), and the reach of everything that turns, for each step along x (wheel)
function relief(u, turn) {
  const place = lie(turn), c = Math.cos(turn), n = Math.sin(turn), b = { x0: u.box.min.x, x1: u.box.max.x, z0: Infinity, z1: -Infinity }, all = [];
  for (const p of u.parts) { if (!p.geo) continue; let q = p, hab = false, box = false; while (q) { hab ||= q.kind === 'spin'; box ||= q.kind === 'loose'; q = q.parent; } const a = p.geo.attributes.position.array, o = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { o[i] = a[i]; o[i + 1] = a[i + 1] * c - a[i + 2] * n; const z = o[i + 2] = -(a[i + 1] * n + a[i + 2] * c); if (z < b.z0) b.z0 = z; if (z > b.z1) b.z1 = z; } all.push({ a: o, ix: p.geo.index?.array, hab, box }); }
  const e = Math.max(.6, (b.x1 - b.x0) / 900), nx = Math.ceil((b.x1 - b.x0) / e) + 1, nz = Math.ceil((b.z1 - b.z0) / e) + 1, top = new Float32Array(nx * nz).fill(-1e9), hull = new Float32Array(nx * nz).fill(-1e9), wheel = new Float32Array(nx);
  const X = (x) => Math.round((x - b.x0) / e), Z = (z) => Math.round((z - b.z0) / e); let wide = 0;
  for (const { a, ix, hab, box } of all) {
    const set = (i, y) => { if (y > top[i]) top[i] = y; if (!box && y > hull[i]) hull[i] = y; }, put = (x, y, z) => set(X(x) + Z(z) * nx, y); for (let i = 0; i < a.length; i += 3) wide = Math.max(wide, Math.abs(a[i + 1]), Math.abs(a[i + 2]));
    const m3 = ix ? ix.length : a.length / 3; for (let i = 0; i < m3; i += 3) { const A = (ix ? ix[i] : i) * 3, B = (ix ? ix[i + 1] : i + 1) * 3, C = (ix ? ix[i + 2] : i + 2) * 3, lo = Math.max(0, X(Math.min(a[A], a[B], a[C]))), hi = Math.min(nx - 1, X(Math.max(a[A], a[B], a[C])));
      if (hab) { const r = Math.max(Math.hypot(a[A + 1], a[A + 2]), Math.hypot(a[B + 1], a[B + 2]), Math.hypot(a[C + 1], a[C + 2])); for (let x = lo; x <= hi; x++) wheel[x] = Math.max(wheel[x], r); continue; }
      for (const j of [A, B, C]) put(a[j], a[j + 1], a[j + 2]); for (const [j, k] of [[A, B], [B, C], [C, A]]) { const m = Math.ceil(Math.hypot(a[k] - a[j], a[k + 2] - a[j + 2]) / e); for (let t = 1; t < m; t++) put(a[j] + (a[k] - a[j]) * t / m, a[j + 1] + (a[k + 1] - a[j + 1]) * t / m, a[j + 2] + (a[k + 2] - a[j + 2]) * t / m); }
      const d = (a[B + 2] - a[C + 2]) * (a[A] - a[C]) + (a[C] - a[B]) * (a[A + 2] - a[C + 2]); if (Math.abs(d) < 1e-9) continue; const z0 = Math.max(0, Z(Math.min(a[A + 2], a[B + 2], a[C + 2]))), z1 = Math.min(nz - 1, Z(Math.max(a[A + 2], a[B + 2], a[C + 2])));
      for (let zi = z0; zi <= z1; zi++) for (let xi = lo; xi <= hi; xi++) { const x = b.x0 + xi * e - a[C], z = b.z0 + zi * e - a[C + 2], v = ((a[B + 2] - a[C + 2]) * x + (a[C] - a[B]) * z) / d, w = ((a[C + 2] - a[A + 2]) * x + (a[A] - a[C]) * z) / d; if (v < 0 || w < 0 || v + w > 1) continue; set(xi + zi * nx, v * a[A + 1] + w * a[B + 1] + (1 - v - w) * a[C + 1]); } } }
  const over = (fn) => (x0, x1, z0 = 0, z1 = 0) => { let m = -1e9; for (let i = Math.max(0, X(x0)); i <= Math.min(nx - 1, X(x1)); i++) m = fn(m, i, z0, z1); return m; }, high = (g) => over((m, i, z0, z1) => { for (let k = Math.max(0, Z(z0)); k <= Math.min(nz - 1, Z(z1)); k++) m = Math.max(m, g[i + k * nx]); return m; });
  return { place, wide, z1: b.z1, roof: high(top), hull: high(hull), turns: over((m, i) => Math.max(m, wheel[i])) };
}
export const racks = (u) => u.parts.some((p) => p.kind === 'loose');
const seen = new WeakMap(), look = (u, turn) => { const m = seen.get(u) || seen.set(u, new Map()).get(u), k = Math.round(turn * 1e4); return m.get(k) || m.set(k, relief(u, turn)).get(k); };
const right = Math.PI / 2;
// the turns that put containers square to the deck: as the ship flies first, then the others, those of the most containers first
function rolls(units) {
  const n = new Map(); for (const q of units) { const d = Math.atan2(q.up[2], q.up[1]) * 180 / Math.PI, k = Math.round(((d % 90) + 90) % 90 * 2) / 2 % 90; n.set(k, (n.get(k) || 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, 3).flatMap(([d]) => [0, 1, 2, 3].map((k) => { const t = -(d + k * 90) * Math.PI / 180; return Math.atan2(Math.sin(t), Math.cos(t)); })).sort((a, b) => (Math.abs(b) < .01) - (Math.abs(a) < .01));
}
// The containers that a crane can lift from the ship in one turn: columns for the deck, or null. To the side of the deck its edge is the limit; to the other side the beam of the crane can be twice as long (hang() in port-view.js)
function lifts(u, S, most, turn) {
  const { place, roof, turns } = look(u, turn), X = u.box.max.x, long = X - u.box.min.x, n = S.deck.cols, edge = S.box.l * .62 + S.off - S.box.s * 1.6, span = column(S, n - 1) - S.tube - S.box.l * .1, squint = (q) => { const [, y, z] = place([0, q.up[1], q.up[2]]); return Math.min(Math.abs(y), Math.abs(z)); };
  const all = (u.info.units || []).map((q, id) => ({ q, id, p: place(q.p) })).filter(({ q }) => Math.abs(q.way[0]) > .95 && squint(q) < .03), sizes = new Map(); for (const o of all) { const k = `${o.q.l.toFixed(1)}:${o.q.s.toFixed(1)}`; (sizes.get(k) || sizes.set(k, []).get(k)).push(o); }
  let out = null; for (const same of sizes.values()) { // one size for each visit
    const { l, s } = same[0].q, cells = new Map(), bays = new Map(); for (const o of same) { const k = `${Math.round(o.p[0] * 2)}:${Math.round(o.p[2] * 2)}`; (cells.get(k) || cells.set(k, []).get(k)).push(o); }
    for (const [k, c] of cells) { c.sort((a, b) => b.p[1] - a.p[1]); const [x, y, z] = c[0].p; if (z + s / 2 > edge || s / 2 - z > S.box.l * 1.24 + S.off * 2 || roof(x - l * .46, x + l * .46, z - s * .42, z + s * .42) > y + s * .74 || turns(x - l / 2 - 1, x + l / 2 + 1) >= Math.hypot(y + s / 2, z) - .5) continue; const stack = [c[0]]; for (const o of c.slice(1)) if (Math.abs(stack.at(-1).p[1] - o.p[1] - s) < s * .12) stack.push(o); else break; const a = k.split(':')[0]; (bays.get(a) || bays.set(a, []).get(a)).push(stack); }
    if (!bays.size) continue; const list = [...bays.values()].map((c) => ({ x: c[0][0].p[0], c, n: c.reduce((m, q) => m + q.length, 0) })).sort((a, b) => b.x - a.x); let best = null;
    for (let i = 0; i < list.length; i++) { const set = [list[i]]; for (let j = i + 1; j < list.length && set.length < n && set[0].x - list[j].x <= span; j++) if (set.at(-1).x - list[j].x > S.box.l * 1.06) set.push(list[j]); const mark = Math.min(most, set.reduce((m, q) => m + q.n, 0)) + set.length * 2 - (set[0].x - set.at(-1).x) / long - Math.abs(set[0].x + set.at(-1).x - X - u.box.min.x) / long * .3; if (!best || mark > best.mark) best = { set, mark }; }
    const each = Math.ceil(most / best.set.length), cols = best.set.map((q) => { const spots = [], layers = Math.max(...q.c.map((c) => c.length)); for (let y = 0; y < layers; y++) for (const c of [...q.c].sort((a, d) => d[0].p[2] - a[0].p[2])) if (c[y] && spots.length < each) spots.push({ a: X - c[y].p[0], z: c[y].p[2], u: c[y].p[1] - s / 2, l, s, tint: c[y].q.tint, id: c[y].id, cell: q.c.indexOf(c) }); return { a: X - q.x, spots }; });
    const got = { cols, dim: [l, s], turn, loads: cols.reduce((m, c) => m + c.spots.length, 0) }; if (!out || got.loads * l * s * s > out.loads * out.dim[0] * out.dim[1] ** 2) out = got;
  }
  return out;
}
// Where a ship keeps its cargo, for the port. a counts from the nose to the back; u (up from the middle line) and z (to the side) are in the frame of the berth, see lie(). turn: how far the ship rolls to show its cargo to the deck. Two kinds of ships:
// rack: containers hang outside. cols: one place along the ship for each column of the deck, each with spots, the first to go comes first: { a, z, u (bottom), l, s, tint, id (number in info.units), cell }
// door: containers are inside, or armour covers them from every side. cols: one door for each column, with one spot that never fills: { a, z, u }
// A spot is used only when nothing is above it: a worker comes straight down. dim: size of one container. ties: places on the fixed hull for lines and arms. crew: a free place for people, on a ship that waits (no roll). No place at all: null, and the ship does not trade
export function measure(u, size, most = 30, S = SIZES[size]) { // most: loads that this class of ship trades at one visit
  const b = u.box, X = b.max.x, len = X - b.min.x, n = S.deck.cols; let best = null, kind = 'rack';
  for (const t of rolls(u.info.units || [])) { const g = lifts(u, S, most, t); if (g && (!best || g.loads > best.loads * 1.25)) best = g; if (best?.loads >= most * .8) break; }
  if (!best) {
    kind = 'door'; const { place, roof, turns } = look(u, 0), edge = S.box.l * .62 + S.off - S.box.s * 1.6, d = (u.info.holds || []).map((h) => ({ ...h, p: place(h.p) })).filter((h) => { const [x, y, z] = h.p, s = h.s * .92; return roof(x - h.l * .46, x + h.l * .46, z - s * .42, z + s * .42) <= y + s * .24 && turns(x - h.l / 2 - 1, x + h.l / 2 + 1) < Math.hypot(y, z) - .5 && Math.abs(z) + s / 2 <= edge && h.l <= S.box.l && s <= S.box.s; }).sort((x, y) => y.p[0] - x.p[0]), from = Math.max(0, Math.floor((d.length - n) / 2));
    if (!d.length) return null; best = { turn: 0, dim: [d[0].l, d[0].s * .92], cols: d.slice(from, from + n).map((h) => ({ a: X - h.p[0], spots: [{ a: X - h.p[0], z: h.p[2], u: h.p[1], s: h.s }] })) };
  }
  // free places on the fixed hull beside the cargo, near the deck: first past the last column, then before the first one, then between them. Nothing hangs over them, and no wheel turns there
  const { cols, dim, turn } = best, { roof, hull, turns, wide, z1 } = look(u, turn), edge = S.box.l * .62 + S.off - S.box.s * 1.6, ties = [], busy = (a) => cols.some((c) => Math.abs(c.a - a) < dim[0] / 2 + dim[1] * .6), lo = cols[0].a, hi = cols.at(-1).a, out = dim[0] / 2 + dim[1] * .8, step = Math.min(S.box.s * .7, len / 28), want = S.lines + 3;
  const grip = (a) => { if (a < len * .03 || a > len * .97 || busy(a)) return; const x = X - a, e = .8; for (let z = Math.min(z1, edge) * .9; z > -edge * .5; z -= Math.max(1, S.box.s * .2)) { const y = hull(x - e, x + e, z - e, z + e); if (y < -1e8 || roof(x - e * 2, x + e * 2, z - e * 2, z + e * 2) > y + .4 || Math.hypot(y, z) < wide * .12 || turns(x - 2, x + 2) >= Math.hypot(y, z)) continue; return { a, z, u: y }; } };
  for (let i = 0; i < 160 && ties.length < want; i++) for (const a of [hi + out + i * step, lo - out - i * step]) { const t = ties.length < want && ties.every((q) => Math.abs(q.a - a) >= step * 1.9) && grip(a); if (t) ties.push(t); }
  for (let a = lo; a < hi && ties.length < want; a += step) { const t = ties.every((q) => Math.abs(q.a - a) >= step * 1.9) && grip(a); if (t) ties.push(t); }
  const flat = look(u, 0); let crew = null; for (const f of [.2, .3, .12, .4, .5, .6, .75]) { const x = X - len * f, y = flat.roof(x - 5, x + 5, -4, 4); if (y > 0 && flat.turns(x - 8, x + 8) < y) { crew = { a: len * f, u: y }; break; } }
  const middle = cols.reduce((m, c, i) => m + c.a + S.tube - column(S, i), 0) / cols.length, last = column(S, n - 1) + S.box.l * .3, shift = Math.max(0, S.tube + hi - last, Math.min(middle, S.tube + lo - S.box.l * .3));
  return { len, wide: Math.max(wide, flat.wide), kind, turn, dim, cols, ties, crew: crew || { a: len * .3, u: flat.wide }, mid: (b.max.x + b.min.x) / 2, shift, reach: Math.max(...cols.flatMap((c) => c.spots.map((q) => q.z))) };
}
