// The living port: the survey. Reads the triangles of a station or a ship and finds where ships can dock and where cargo comes out.
import { SIZES } from './port-data.js';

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
  const list = best.map((b, i) => { const near = Math.min(...best.map((q) => (q === b ? Infinity : far(q, b) / 2))), r = Math.hypot(b.p[1], b.p[2]), up = r > 5 ? [0, b.p[1] / r, b.p[2] / r] : [0, 1, 0]; return { p: b.p, r: b.r, own: b.own, up, clear: Math.min(b.free, near, 900) - margin, id: i }; });
  return { list, pier, front: Math.max(u.box.max.x, pier ? pier.x : 0) };
}

export const racks = (u) => u.parts.some((p) => p.kind === 'loose');
// A ship for the port: length, half width and the height of its hull under the cranes. a counts from the nose to the back
export function measure(u, size) {
  const S = SIZES[size], b = u.box, T = project(u.parts, 1, 0, 2, false), wide = Math.max(b.max.y, -b.min.y, b.max.z, -b.min.z), len = b.max.x - b.min.x, hatches = [];
  for (let c = 0; c < S.deck.cols; c++) { const a = Math.min(S.box.l * (.9 + c * 1.2) - S.tube, len * .8), x = b.max.x - Math.max(len * .06, a); let top = 0; for (let i = 0; i < T.length; i += 7) if (T[i + 6] > top && gap(T, i, x, 0) === 0) top = T[i + 6]; hatches.push({ a: b.max.x - x, u: top }); }
  return { len, wide, hatches, mid: (b.max.x + b.min.x) / 2, open: racks(u) }; // open: the cargo hangs outside. Other ships need doors

}
