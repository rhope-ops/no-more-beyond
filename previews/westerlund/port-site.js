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
export function berths(u, size) {
  const S = SIZES[size], still = project(u.parts, 0, 1, 2, false), wheel = project(u.parts, 0, 1, 2, true), ring = [6, 14, 30][size - 1], margin = S.box.s * 5;
  const free = (y, z, x) => { let m = Infinity; for (let i = 0; i < still.length; i += 7) if (still[i + 6] > x + 1) m = Math.min(m, gap(still, i, y, z)); const r = Math.hypot(y, z); for (let i = 0; i < wheel.length; i += 7) if (wheel[i + 6] > x + 1) { let lo = Infinity, hi = 0; for (let k = 0; k < 6; k += 2) { const q = Math.hypot(wheel[i + k], wheel[i + k + 1]); lo = Math.min(lo, q); hi = Math.max(hi, q); } m = Math.min(m, r < lo ? lo - r : r > hi ? r - hi : 0); } return m; };
  const all = (u.info.docks || []).filter((d) => d.d.x > .95).map((d) => ({ p: [d.p.x + d.s * .56, d.p.y, d.p.z], r: d.s, own: true }));
  let R = 0; for (let i = 0; i < still.length; i += 7) R = Math.max(R, Math.hypot(still[i], still[i + 1]));
  for (const f of [0, .18, .32, .48, .64, .8, .93]) for (let a = 0; a < (f ? 8 : 1); a++) { const y = Math.cos(a * Math.PI / 4) * f * R, z = Math.sin(a * Math.PI / 4) * f * R; let x = -Infinity; for (let i = 0; i < still.length; i += 7) if (still[i + 6] > x && gap(still, i, y, z) < ring * .5) x = still[i + 6]; if (x > -Infinity) all.push({ p: [x, y, z], r: ring, own: false }); }
  for (const b of all) b.free = free(b.p[1], b.p[2], b.p[0]);
  const good = all.filter((b) => b.free - margin >= 40).sort((a, b) => b.own - a.own || Math.min(b.free, S.gap * 2) - Math.min(a.free, S.gap * 2) || b.p[0] - a.p[0]); let best = [];
  const far = (a, b) => Math.hypot(a.p[1] - b.p[1], a.p[2] - b.p[2]);
  for (const k of [2.2, 1.6, 1.2, 1]) { const l = []; for (const b of good) if (l.length < S.berths && l.every((q) => far(q, b) >= S.gap * k)) l.push(b); if (l.length > best.length) best = l; if (best.length >= S.berths * .6) break; }
  // too few places for this size, or none for the widest ships: the station gets a pier, a boom on the axis with docking arms, past everything else
  let pier = null; if (best.length < S.pier.least || Math.max(...best.map((b) => Math.min(b.free, ...best.map((q) => (q === b ? Infinity : far(q, b) / 2))))) - margin < S.fit) { const { arms, reach } = S.pier, x = u.box.max.x + reach * .25, axis = all.find((b) => !b.own && b.p[1] === 0 && b.p[2] === 0); pier = { from: axis ? axis.p[0] : 0, x, arms, reach }; best = Array.from({ length: arms }, (_, i) => { const t = (i + (arms > 2 ? .5 : 0)) / arms * Math.PI * 2; return { p: [x, Math.cos(t) * reach, Math.sin(t) * reach], r: ring, own: false, free: 900 }; }); }
  const list = best.map((b, i) => { const near = Math.min(...best.map((q) => (q === b ? Infinity : far(q, b) / 2))), r = Math.hypot(b.p[1], b.p[2]), up = r > 5 ? [0, b.p[1] / r, b.p[2] / r] : [0, 1, 0]; return { p: b.p, r: b.r, own: b.own, up, clear: Math.min(b.free, near, S.fit * 1.1 + margin) - margin, id: i }; });
  return { list, pier, front: Math.max(u.box.max.x, pier ? pier.x : 0) };
}

// The height of a ship seen from above, once for each model: a grid of the highest hull (top), and the reach of everything that turns, for each step along x (wheel)
function relief(u) {
  const b = u.box, e = Math.max(.6, (b.max.x - b.min.x) / 900), nx = Math.ceil((b.max.x - b.min.x) / e) + 1, nz = Math.ceil((b.max.z - b.min.z) / e) + 1, top = new Float32Array(nx * nz).fill(-1e9), wheel = new Float32Array(nx);
  const X = (x) => Math.round((x - b.min.x) / e), Z = (z) => Math.round((z - b.min.z) / e), put = (x, y, z) => { const i = X(x) + Z(z) * nx; if (y > top[i]) top[i] = y; };
  for (const p of u.parts) { if (!p.geo) continue; let q = p, hab = false; while (q) { hab ||= q.kind === 'spin'; q = q.parent; }
    const a = p.geo.attributes.position.array, ix = p.geo.index?.array, n = ix ? ix.length : a.length / 3; for (let i = 0; i < n; i += 3) { const [A, B, C] = [0, 1, 2].map((k) => (ix ? ix[i + k] : i + k) * 3), xs = [a[A], a[B], a[C]], lo = Math.max(0, X(Math.min(...xs))), hi = Math.min(nx - 1, X(Math.max(...xs)));
      if (hab) { const r = Math.max(...[A, B, C].map((j) => Math.hypot(a[j + 1], a[j + 2]))); for (let x = lo; x <= hi; x++) wheel[x] = Math.max(wheel[x], r); continue; }
      for (const j of [A, B, C]) put(a[j], a[j + 1], a[j + 2]); for (const [j, k] of [[A, B], [B, C], [C, A]]) { const m = Math.ceil(Math.hypot(a[k] - a[j], a[k + 2] - a[j + 2]) / e); for (let t = 1; t < m; t++) put(a[j] + (a[k] - a[j]) * t / m, a[j + 1] + (a[k + 1] - a[j + 1]) * t / m, a[j + 2] + (a[k + 2] - a[j + 2]) * t / m); }
      const d = (a[B + 2] - a[C + 2]) * (a[A] - a[C]) + (a[C] - a[B]) * (a[A + 2] - a[C + 2]); if (Math.abs(d) < 1e-9) continue; const z0 = Math.max(0, Z(Math.min(a[A + 2], a[B + 2], a[C + 2]))), z1 = Math.min(nz - 1, Z(Math.max(a[A + 2], a[B + 2], a[C + 2])));
      for (let zi = z0; zi <= z1; zi++) for (let xi = lo; xi <= hi; xi++) { const x = b.min.x + xi * e - a[C], z = b.min.z + zi * e - a[C + 2], v = ((a[B + 2] - a[C + 2]) * x + (a[C] - a[B]) * z) / d, w = ((a[C + 2] - a[A + 2]) * x + (a[A] - a[C]) * z) / d; if (v < 0 || w < 0 || v + w > 1) continue; const y = v * a[A + 1] + w * a[B + 1] + (1 - v - w) * a[C + 1], c = xi + zi * nx; if (y > top[c]) top[c] = y; } } }
  const over = (fn) => (x0, x1, z0 = 0, z1 = 0) => { let m = -1e9; for (let i = Math.max(0, X(x0)); i <= Math.min(nx - 1, X(x1)); i++) m = fn(m, i, z0, z1); return m; };
  return { roof: over((m, i, z0, z1) => { for (let k = Math.max(0, Z(z0)); k <= Math.min(nz - 1, Z(z1)); k++) m = Math.max(m, top[i + k * nx]); return m; }), turns: over((m, i) => Math.max(m, wheel[i])) };
}
export const racks = (u) => u.parts.some((p) => p.kind === 'loose');
const seen = new WeakMap();
// Where a ship keeps its cargo, for the port. a counts from the nose to the back, u up from the middle line, z to the side. Two kinds of ships:
// rack: containers hang outside. cols: one place along the ship for each column of the deck, each with spots, the first to go comes first: { a, z, u (bottom), l, s, tint, id (number in info.units), cell }
// door: containers are inside. cols: one door for each column, with one spot that never fills: { a, z, u }
// A spot is used only when nothing is above it: a worker comes straight down. dim: size of one container. ties: places on the hull for lines and arms. crew: a free place for people. No place at all: null, and the ship does not trade
export function measure(u, size, most = 30) { // most: loads that this class of ship trades at one visit
  const S = SIZES[size], b = u.box, X = b.max.x, { roof, turns } = seen.get(u) || seen.set(u, relief(u)).get(u), wide = Math.max(b.max.y, -b.min.y, b.max.z, -b.min.z), n = S.deck.cols, edge = S.box.l * .62 + S.off - S.box.s * 1.6;
  const clear = (x, y, z, l, s) => roof(x - l * .46, x + l * .46, z - s * .42, z + s * .42) <= y + s * .24 && turns(x - l / 2 - 1, x + l / 2 + 1) < Math.hypot(y, z) - .5 && z + s / 2 <= edge && l <= S.box.l && s <= S.box.s;
  let cols = [], kind = 'rack', dim = null; const up = (u.info.units || []).map((q, id) => ({ ...q, id })).filter((q) => q.up[1] > .95 && Math.abs(q.way[0]) > .95);
  // stacks of containers: those of one place, from the top down
  const cells = new Map(); for (const q of up) { const k = `${Math.round(q.p[0] * 2)}:${Math.round(q.p[2] * 2)}`; (cells.get(k) || cells.set(k, []).get(k)).push(q); }
  const bays = new Map(); for (const [k, l] of cells) { l.sort((x, y) => y.p[1] - x.p[1]); const [x, y, z] = l[0].p; if (!clear(x, y + l[0].s / 2, z, l[0].l, l[0].s)) continue; const c = [l[0]]; for (const q of l.slice(1)) if (Math.abs(c.at(-1).p[1] - q.p[1] - q.s) < q.s * .12) c.push(q); else break; const a = k.split(':')[0]; (bays.get(a) || bays.set(a, []).get(a)).push(c); }
  if (bays.size) {
    const list = [...bays.values()].map((c) => ({ x: c[0][0].p[0], c, l: c[0][0].l, n: c.reduce((m, q) => m + q.length, 0) })).sort((x, y) => y.x - x.x); let best = null, want = most;
    for (let i = 0; i < list.length; i++) { const set = [list[i]]; for (let j = i + 1; j < list.length && set.length < n; j++) if (set.at(-1).x - list[j].x > S.box.l * 1.06) set.push(list[j]); const have = Math.min(want, set.reduce((m, q) => m + q.n, 0)), mark = have + set.length * 2 - (set[0].x - set.at(-1).x) / (X - b.min.x) - Math.abs(set[0].x + set.at(-1).x - X - b.min.x) / (X - b.min.x) * .3; if (!best || mark > best.mark) best = { set, mark }; }
    const each = Math.ceil(want / best.set.length); cols = best.set.map((q) => { const spots = [], layers = Math.max(...q.c.map((c) => c.length)); for (let y = 0; y < layers; y++) for (const c of [...q.c].sort((a, d) => d[0].p[2] - a[0].p[2])) if (c[y] && spots.length < each) spots.push({ a: X - c[y].p[0], z: c[y].p[2], u: c[y].p[1] - c[y].s / 2, l: c[y].l, s: c[y].s, tint: c[y].tint, id: c[y].id, cell: q.c.indexOf(c) }); return { a: X - q.x, spots }; });
    dim = [list[0].l, list[0].c[0][0].s];
  } else {
    kind = 'door'; const d = (u.info.holds || []).filter((h) => clear(h.p[0], h.p[1], h.p[2], h.l, h.s * .92)).sort((x, y) => y.p[0] - x.p[0]), from = Math.max(0, Math.floor((d.length - n) / 2)); cols = d.slice(from, from + n).map((h) => ({ a: X - h.p[0], spots: [{ a: X - h.p[0], z: h.p[2], u: h.p[1], s: h.s }] })); if (d.length) dim = [d[0].l, d[0].s * .92];
  }
  if (!cols.length) return null;
  // free places on the hull beside the cargo, near the deck: first past the last column, then before the first one, then between them
  const len = X - b.min.x, ties = [], busy = (a) => cols.some((c) => Math.abs(c.a - a) < dim[0] / 2 + S.box.s * .6), lo = cols[0].a, hi = cols.at(-1).a, out = dim[0] / 2 + S.box.s * .8;
  for (let i = 0; i < 40 && ties.length < 6; i++) for (const a of [hi + out + i * S.box.s * 1.4, lo - out - i * S.box.s * 1.4]) { if (a < len * .04 || a > len * .94 || busy(a)) continue; let z = 0; for (let k = Math.min(b.max.z, edge); k > 0; k -= 1) if (roof(X - a - .5, X - a + .5, k - .5, k + .5) > -1e8) { z = k * .8; break; } const y = roof(X - a - 1, X - a + 1, z - .7, z + .7); if (y > -1e8 && turns(X - a - 2, X - a + 2) < Math.hypot(y, z)) ties.push({ a, z, u: y }); }
  let crew = null; for (const f of [.2, .3, .12, .4, .5, .6, .75]) { const x = X - len * f, y = roof(x - 5, x + 5, -4, 4); if (y > 0 && turns(x - 8, x + 8) < y) { crew = { a: len * f, u: y }; break; } }
  const middle = cols.reduce((m, c, i) => m + c.a + S.tube - column(S, i), 0) / cols.length;
  return { len, wide, kind, dim, cols, ties, crew: crew || { a: len * .3, u: wide }, mid: (b.max.x + b.min.x) / 2, shift: Math.max(0, middle), reach: Math.max(...cols.flatMap((c) => c.spots.map((q) => q.z))) };
}
