// The living port: the survey. Reads the triangles of a station or a ship and finds where ships can dock and where cargo comes out.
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

// the height of the hull over a line along x, at the side z. A habitat turns, so there it is the radius of its rim
function roof(parts, z, turning) {
  const T = []; for (const p of parts) { if (!p.geo) continue; let q = p, hab = false; while (q) { hab ||= q.kind === 'spin'; q = q.parent; } if (hab !== turning) continue; const a = p.geo.attributes.position.array, ix = p.geo.index?.array, n = ix ? ix.length : a.length / 3; for (let i = 0; i < n; i += 3) { const v = [0, 1, 2].map((k) => (ix ? ix[i + k] : i + k) * 3), w = v.map((j) => a[j + 2]);
    if (turning) T.push([Math.min(...v.map((j) => a[j])), Math.max(...v.map((j) => a[j])), Math.max(...v.map((j) => Math.hypot(a[j + 1], a[j + 2])))]); else if (Math.min(...w) <= z && Math.max(...w) >= z) T.push(v.flatMap((j) => [a[j], a[j + 1], a[j + 2] - z])); } }
  if (turning) return (x, e) => T.reduce((m, t) => (t[0] < x + e && t[1] > x - e ? Math.max(m, t[2]) : m), 0);
  return (x) => { let top = 0; for (const t of T) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = t, d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (!d) continue; const u = ((bz - cz) * (x - cx) - (cx - bx) * cz) / d, v = ((cz - az) * (x - cx) - (ax - cx) * cz) / d, w = 1 - u - v; if (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) top = Math.max(top, u * ay + v * by + w * cy); } return top; };
}
export const racks = (u) => u.parts.some((p) => p.kind === 'loose');
// A ship for the port: length, half width and one hatch under each column of the deck. a counts from the nose to the back. Over a hatch stands a lift shaft with a flat top:
// u is that top, foot the lowest hull under it. ok: a worker can use it (hull under all of it, not too steep, no habitat that turns through it). side: hull height beside the shaft, for a line
export function measure(u, size) {
  const S = SIZES[size], { l, s } = S.box, b = u.box, lines = [-.62, 0, .62].map((k) => roof(u.parts, k * s, false)), wheel = roof(u.parts, 0, true), wide = Math.max(b.max.y, -b.min.y, b.max.z, -b.min.z), len = b.max.x - b.min.x, hatches = [];
  for (let c = 0; c < S.deck.cols; c++) { const a = column(S, c) - S.tube, x = b.max.x - a, h = []; for (let i = -4; i <= 4; i++) for (const at of lines) h.push(at(x + i / 4 * l * .57)); const hi = Math.max(...h), lo = Math.min(...h), turns = wheel(x, l * .62) > lo * .8; hatches.push({ a, u: hi + s * 1.2, foot: lo, side: lines[1](x - l * .6), ok: a < len - l * .7 && lo > s * .3 && hi - lo < s * 3 && !turns, bad: (a > len - l * .7 ? 1e6 : 0) + (turns ? 1e4 : 0) + (lo < s * .3 ? 1e3 : 0) + hi - lo }); }
  if (!hatches.some((h) => h.ok)) hatches.reduce((m, h) => (h.bad < m.bad ? h : m)).ok = true; return { len, wide, hatches, mid: (b.max.x + b.min.x) / 2, open: racks(u) }; // open: the cargo hangs outside
}
