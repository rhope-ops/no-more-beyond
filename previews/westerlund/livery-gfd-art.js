// Golden Federation, hull paint: the workshop. The outline of the hull, the enamels, and the parts of a painting: disks, rings, borders, figures. livery-gfd.js composes them.
// Midnight enamel is the ground, and most of the hull stays plain. Ivory is only for the figures of the scene, gold leaf only for fine lines and for one place that the eye must find first.
// Everything is measured in U, the largest height (side) or width (top) of the hull in sheet pixels, so that a small sheet shows the same picture as a large one
export const T = Math.PI * 2;
export const C = { leaf: '#f2c25a', leaf2: '#b98a3c', night: '#050914', ink: '#0a1124', lapis: '#0f1d40', cobalt: '#1b3260', steel: '#33476a', mist: '#7288a8', ivory: '#e9e0ca', bone: '#bfb59c', sable: '#07080d', smoke: '#283046', verd: '#3d6a72' };
export const hash = (t) => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ h >>> 15) >>> 0; };
export const rng = (q) => { let s = q >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const canvas = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// the outline as two edges, read from 256 columns of the mask. v: -1 = upper edge of the sheet, 1 = lower edge
const N = 256, R = 192;
export function hullLine({ mask, W, H }, mast = 6) {
  const d = mask.data; let A = new Float32Array(N).fill(-1), B = new Float32Array(N).fill(-1);
  let i0 = N, i1 = 0; for (let i = 0; i < N; i++) { const x = Math.min(W - 1, (i + .5) * W / N | 0); for (let j = 0; j < R; j++) if (d[(Math.min(H - 1, (j + .5) * H / R | 0) * W + x) * 4 + 3] > 110) { if (A[i] < 0) A[i] = j; B[i] = j + 1; } if (A[i] >= 0) { i0 = Math.min(i0, i); i1 = i; } }
  if (i0 > i1) { i0 = 0; i1 = N - 1; A.fill(0); B.fill(R); } let a = i0; for (let i = i0; i <= i1; i++) if (A[i] >= 0) a = i; else { A[i] = A[a]; B[i] = B[a]; }
  // slits between two hulls are closed; guns, masts and cooling blades on the edge are left out (mast: how wide they can be, in columns)
  const pass = (Q, w, m) => Q.map((_, i) => { let q = Q[i]; for (let j = Math.max(i0, i - w); j <= Math.min(i1, i + w); j++) q = m(q, Q[j]); return i < i0 || i > i1 ? Q[i] : q; }), { min, max } = Math; A = pass(pass(pass(pass(A, 8, min), 8, max), mast, max), mast, min); B = pass(pass(pass(pass(B, 8, max), 8, min), mast, min), mast, max);
  const soft = (Q) => Float32Array.from(Q, (_, i) => { let s = 0, n = 0; for (let k = -3; k <= 3; k++) { const j = Math.min(i1, Math.max(i0, i + k)); s += Q[j]; n++; } return s / n * H / R; }), S = soft(A), E = soft(B), at = (Q, x) => { const t = Math.min(i1, Math.max(i0, x * N / W - .5)), i = t | 0, f = t - i; return Q[i] + (Q[Math.min(i1, i + 1)] - Q[i]) * f; };
  let U = 0; for (let i = i0; i <= i1; i++) U = Math.max(U, E[i] - S[i]); const x0 = i0 * W / N, x1 = (i1 + 1) * W / N;
  return { x0, x1, U, X: (t) => x0 + (x1 - x0) * t, half: (x) => (at(E, x) - at(S, x)) / 2, mid: (x) => (at(E, x) + at(S, x)) / 2, y: (x, v, inset = 0) => { const a = at(S, x), b = at(E, x), h = Math.max(0, (b - a) / 2 - inset); return (a + b) / 2 + v * h; } };
}
// a line along the hull at the part v of its height
export const along = (c, f, a, b, v, inset = 0, move = true, n = 48) => { for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n, y = f.y(x, typeof v === 'function' ? v(i / n) : v, inset); i || !move ? c.lineTo(x, y) : c.moveTo(x, y); } };
export const dot = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, T); };
export const fillRing = (c, x, y, r0, r1, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r1, 0, T); if (r0 > 0) c.arc(x, y, r0, T, 0, true); c.fill(); };
// a tool for lines: all lines of one colour in one stroke. w is in units of U / 400. A line that is thinner than half a pixel gets lighter instead
export const pen = (c, U) => (col, w, fn, a = 1) => { const p = w * U / 400; c.strokeStyle = col; c.globalAlpha = a * Math.min(1, .35 + p); c.lineWidth = Math.max(.6, p); c.beginPath(); fn(c); c.stroke(); c.globalAlpha = 1; };

// ---- borders. They run on a dark band between two lines, along an edge of the hull
export const BORDERS = 5;
export function border(c, f, a, b, v, inset, w, kind, col = C.mist, rim = C.leaf) {
  const n = 60, P = []; let l = 0; for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n, y = f.y(x, v, inset + w / 2), q = P[i - 1]; if (q) l += Math.hypot(x - q[0], y - q[1]); P.push([x, y, l]); }
  const line = (o) => { P.forEach(([x, y], i) => i ? c.lineTo(x, y + o) : c.moveTo(x, y + o)); }; c.lineJoin = 'round'; c.lineCap = 'butt'; for (const [q, g] of [[rim, 1.16], [C.sable, 1]]) { c.strokeStyle = q; c.lineWidth = w * g; c.beginPath(); line(0); c.stroke(); }
  if (w < 2.4) return; const step = w * [1.5, 2.1, 1.35, 1.7, 1.25][kind], m = Math.max(2, Math.round(l / step)), at = (d) => { let i = 1; while (i < n && P[i][2] < d) i++; const p = P[i - 1], q = P[i], t = (d - p[2]) / ((q[2] - p[2]) || 1); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
  c.strokeStyle = c.fillStyle = col; c.lineWidth = Math.max(.6, w * .09); c.beginPath(); const s = v > 0 ? -1 : 1;
  for (let i = 0; i < m; i++) { const [x, y] = at((i + .5) * l / m), r = w * .3, e = l / m / 2;
    if (kind === 0) { if (i % 3) dot(c, x, y, r * .5); else { c.moveTo(x - r * 1.5, y); c.lineTo(x, y - r); c.lineTo(x + r * 1.5, y); c.lineTo(x, y + r); c.closePath(); } }
    else if (kind === 1) { c.moveTo(x - e, y + r * s); c.bezierCurveTo(x - e * .2, y + r * s, x + e * .1, y - r * 1.3 * s, x + e * .55, y - r * .6 * s); c.bezierCurveTo(x + e * .75, y, x + e * .2, y + r * .4 * s, x + e * .2, y - r * .1 * s); c.moveTo(x, y + r * s); c.lineTo(x + e, y + r * s); }
    else if (kind === 2) { for (const [u, h] of [[-.7, 1], [-.35, .7], [0, .4], [.35, .7]]) { c.moveTo(x + e * u, y - r * h); c.lineTo(x + e * u, y + r * h); } }
    else if (kind === 3) { c.moveTo(x + e * 1.5, y); c.ellipse(x, y, e * 1.5, r, 0, 0, T); }
    else { c.moveTo(x - e, y + r); c.quadraticCurveTo(x - e * .2, y - r * 1.4, x + e * 1.2, y - r); c.quadraticCurveTo(x + e * .6, y + r * .6, x - e, y + r); } }
  kind === 0 || kind === 4 ? c.fill() : c.stroke();
}

// ---- heavenly bodies. d: 0 plain ... 1 all the engraving
export function world(c, x, y, r, r1, d, tilt = -.12, look = 0) {
  const G = [[C.lapis, C.cobalt, C.mist, C.ivory], [C.ivory, C.bone, C.mist, C.steel], [C.steel, C.lapis, C.bone, C.night]][look]; c.save(); c.beginPath(); c.arc(x, y, r, 0, T); c.fillStyle = G[0]; c.fill(); c.clip(); c.translate(x, y); c.rotate(tilt);
  // bands of weather: wide at the equator, narrow at the poles
  const L = []; for (let v = -.93; v < .93;) { const w = (.03 + .1 * r1()) * (1.15 - Math.abs(v)); L.push([v, w, 1 + (r1() * 3 | 0), r1()]); v += w + .02; } const bow = (v, back) => { v = Math.max(-.98, Math.min(.98, v)); const e = Math.sqrt(1 - v * v) * r; c.ellipse(0, v * r, e, r * .1, 0, back ? 0 : Math.PI, back ? Math.PI : 0, !back); };
  for (const [v, w, q, a] of L) { if (a < .3) continue; c.fillStyle = G[q]; c.globalAlpha = .55 + .4 * a; c.beginPath(); bow(v); bow(v + w, 1); c.fill(); } c.globalAlpha = 1;
  if (r > 14 && d > .2) { c.strokeStyle = C.night; c.lineWidth = Math.max(.5, r * .006); c.beginPath(); const n = Math.min(44, r / 4 | 0); for (let i = 1; i < n; i++) { const v = -1 + 2 * i / n; c.moveTo(-Math.sqrt(1 - v * v) * r, v * r); bow(v); } c.globalAlpha = .45; c.stroke(); c.globalAlpha = 1; }
  // the night side: arc by arc, as an engraver does it. No soft shadow
  c.rotate(-tilt); c.fillStyle = C.night; const m = r > 30 ? 9 : 4; c.globalAlpha = 1 - .1 ** (1 / m); for (let i = 0; i < m; i++) { const e = -.55 + 1.35 * i / (m - 1); c.beginPath(); c.arc(0, 0, r * 1.02, T / 4, -T / 4); c.ellipse(0, 0, r * Math.abs(e), r * 1.02, 0, -T / 4, T / 4, e > 0); c.fill(); } c.globalAlpha = 1; c.restore();
  c.strokeStyle = C.ivory; c.lineWidth = Math.max(.7, r * .022); c.beginPath(); dot(c, x, y, r); c.stroke(); if (r > 24) { c.strokeStyle = C.leaf; c.lineWidth = Math.max(.6, r * .012); c.beginPath(); dot(c, x, y, r * 1.055); c.stroke(); }
}
// a sun: a pale disk with a heart of leaf, and a crown of needles, long and short in turn
export function sun(c, x, y, r, n, reach, d) {
  for (const odd of [1, 0]) { c.fillStyle = odd ? C.steel : C.ivory; c.beginPath(); for (let i = odd; i < n; i += 2) { const a = i / n * T, l = r * (odd ? 1.5 : 1.95) * (reach ? reach(a, i) : 1), w = T / n * .34; c.moveTo(x + Math.cos(a - w) * r * 1.12, y + Math.sin(a - w) * r * 1.12); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.lineTo(x + Math.cos(a + w) * r * 1.12, y + Math.sin(a + w) * r * 1.12); } c.fill(); }
  fillRing(c, x, y, 0, r * 1.07, C.sable); fillRing(c, x, y, 0, r, C.ivory); if (r < 7) return; fillRing(c, x, y, r * .82, r * .92, C.lapis); fillRing(c, x, y, 0, r * .5, C.night); fillRing(c, x, y, 0, r * .42, C.leaf);
  c.strokeStyle = C.lapis; c.lineWidth = Math.max(.5, r * .014); c.beginPath(); const m = d > .5 ? 72 : 36; for (let i = 0; i < m; i++) { const a = i / m * T, e = i % 3 ? .72 : .79; c.moveTo(x + Math.cos(a) * r * .54, y + Math.sin(a) * r * .54); c.lineTo(x + Math.cos(a) * r * e, y + Math.sin(a) * r * e); } for (let i = 2; i < 6; i++) dot(c, x, y, r * .42 * i / 6); c.stroke();
}
// rings of a planet seen at a low angle. front: the half in front of the planet. B: [radius, radius, colour]
export function rings(c, x, y, B, flat, tilt, front) { for (const [a, b, col] of B) { c.fillStyle = col; c.beginPath(); const s = front ? [0, Math.PI] : [Math.PI, T]; c.ellipse(x, y, b, b * flat, tilt, s[0], s[1]); c.ellipse(x, y, a, a * flat, tilt, s[1], s[0], true); c.fill(); } }

// a moon, seen from the side: a thin sickle of light on a dark disk. w: -1 new ... 1 full
export function moon(c, x, y, r, w, col = C.ivory) { fillRing(c, x, y, 0, r, C.sable); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, -T / 4, T / 4); c.ellipse(x, y, r * Math.abs(w), r, 0, T / 4, -T / 4, w < 0); c.fill(); }

// ---- a figure of the state: the first colonists of Saturn were machines, so the head is one smooth helm with no face, and the arms are long and jointed. It looks to the bow (+x). x, y: its foot, h: height
// The light round the head is a ring at the angle of the rings of Saturn
export function figure(c, x, y, h, k, r1, d) {
  const q = (v) => v * h, robe = [C.ivory, C.bone, C.ivory, C.ivory, C.bone][k % 5], cloak = [C.steel, C.cobalt, C.ivory, C.steel, C.ivory][k % 5], fold = C.lapis, gift = r1() * 4 | 0, bend = .03 + .05 * r1(), tail = .14 + .12 * r1(), rise = r1(); c.save(); c.translate(x, y); c.transform(1, 0, -bend, 1, 0, 0); c.lineCap = 'round';
  const P = (col, fn) => { c.fillStyle = col; c.beginPath(); fn(); c.fill(); }, S = (col, w, fn, a = 1) => { const p = h * w; c.strokeStyle = col; c.globalAlpha = a * Math.min(1, .3 + p); c.lineWidth = Math.max(.6, p); c.beginPath(); fn(); c.stroke(); c.globalAlpha = 1; }, X = q(.012);
  S(C.leaf, .007, () => { c.ellipse(X, q(-.935), q(.105), q(.03), -.42, 0, T); c.moveTo(X + q(.13), q(-.935)); c.ellipse(X, q(-.935), q(.13), q(.039), -.42, 0, T); });
  P(cloak, () => { c.moveTo(q(-.012), q(-.845)); c.bezierCurveTo(q(-.1), q(-.8), q(-.075), q(-.4), q(-.1 - tail), 0); c.lineTo(q(.09), 0); c.lineTo(q(.035), q(-.83)); });
  P(robe, () => { c.moveTo(q(-.006), q(-.84)); c.bezierCurveTo(q(-.03), q(-.62), q(-.02), q(-.32), q(-.075), 0); c.lineTo(q(.115), 0); c.bezierCurveTo(q(.07), q(-.3), q(.075), q(-.66), q(.034), q(-.84)); });
  if (d > .15 && h > 24) {
    S(fold, .0055, () => { const n = h > 90 ? 8 : 4; for (let i = 1; i < n; i++) { const t = i / n; c.moveTo(q(-.005 + .036 * t), q(-.8)); c.bezierCurveTo(q(-.025 + .085 * t), q(-.62), q(-.015 + .08 * t), q(-.32), q(-.07 + .18 * t), q(-.05)); } }); S(C.night, .0055, () => { const n = h > 90 ? 7 : 4; for (let i = 1; i < n; i++) { const t = i / n; c.moveTo(q(-.016 - .034 * t), q(-.8 + .04 * t)); c.bezierCurveTo(q(-.03 - .045 * t), q(-.62), q(-.02 - .035 * t), q(-.32), q(-.075 - tail * t), q(-.006)); } });
    P(C.night, () => { c.moveTo(q(-.083), 0); c.lineTo(q(.115), 0); c.lineTo(q(.104), q(-.052)); c.lineTo(q(-.064), q(-.052)); }); if (h > 70) P(C.ivory, () => { for (let i = 0; i < 9; i++) { const u = q(-.066 + i * .0195); c.moveTo(u, q(-.026)); c.lineTo(u + q(.006), q(-.042)); c.lineTo(u + q(.012), q(-.026)); c.lineTo(u + q(.006), q(-.01)); } }); P(C.leaf, () => c.rect(q(-.072), q(-.06), q(.178), q(.006))); }
  // the arms: thin, with a joint of steel. What they carry
  const up = gift === 3 ? .16 : .03 + .06 * rise, A = [q(.012), q(-.79)], E = [q(.1), q(-.69 - up * .3)], F = [q(.175), q(-.75 - up)], [a, b] = F; for (const [e, col] of [[.03, C.steel], [0, robe === C.ivory ? C.bone : C.ivory]]) S(col, .017, () => { c.moveTo(...A); c.lineTo(E[0] - q(e), E[1] + q(e * .6)); c.lineTo(a - q(e * .4), b + q(e)); }); P(C.night, () => { dot(c, ...E, q(.009)); dot(c, ...A, q(.012)); });
  P(cloak, () => { c.moveTo(q(-.03), q(-.835)); c.quadraticCurveTo(q(.012), q(-.87), q(.05), q(-.825)); c.quadraticCurveTo(q(.068), q(-.76), q(.05), q(-.72)); c.quadraticCurveTo(q(0), q(-.7), q(-.045), q(-.74)); });
  if (gift === 0) { P(C.night, () => dot(c, a + q(.012), b - q(.04), q(.03))); S(C.ivory, .007, () => { dot(c, a + q(.012), b - q(.04), q(.03)); c.moveTo(a + q(.075), b - q(.06)); c.ellipse(a + q(.012), b - q(.04), q(.066), q(.017), -.42, 0, T); }); }
  else if (gift === 1) { S(C.ivory, .008, () => { c.moveTo(a, 0); c.lineTo(a, q(-1.1)); }); S(C.leaf, .008, () => { c.moveTo(a + q(.034), q(-1.134)); c.arc(a, q(-1.134), q(.034), 0, T); }); }
  else if (gift === 2) P(C.ivory, () => { c.moveTo(a - q(.05), b - q(.012)); c.lineTo(a + q(.15), b - q(.026)); c.lineTo(a - q(.03), b - q(.05)); });
  // the helm: long, smooth, no face. One line where the eyes would be
  P(C.bone, () => c.rect(X - q(.011), q(-.88), q(.022), q(.045))); P(C.ivory, () => { c.moveTo(X + q(.016), q(-.872)); c.bezierCurveTo(X + q(.042), q(-.9), X + q(.036), q(-.965), X - q(.004), q(-.978)); c.bezierCurveTo(X - q(.05), q(-.985), X - q(.055), q(-.93), X - q(.014), q(-.885)); c.closePath(); }); if (h > 50) S(C.night, .008, () => { c.moveTo(X + q(.031), q(-.925)); c.lineTo(X + q(.002), q(-.932)); });
  c.restore();
}
