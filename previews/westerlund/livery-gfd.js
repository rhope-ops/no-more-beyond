// Golden Federation, hull paint. Machines painted it, with no error: a state that shows its heaven on its ships. The heaven is Saturn: rings, moons, a sun, and the first machines that walk to the bow with gifts.
// Most of the hull stays plain midnight enamel. One scene stands on it, in a thin frame of gold leaf. Far: one pale shape. Middle: rings and figures. Near: engraving. The rank of a ship decides how much of the hull the painters got; its name decides the scene. The parts are in livery-gfd-art.js
import { T, C, hash, rng, hullLine, along, dot, fillRing, pen, world, moon, sun, rings, figure } from './livery-gfd-art.js';
import { DRAFT } from './draft.js'; import { used } from './draft-mid.js';
export const finish = { rough: [.16, .42], metal: .12, wear: .16, leaf: 1 }; // leaf: the warm gold in the picture is real gold leaf
export const sides = 'same';

// ---- what is behind a scene: a field of dark enamel with a round head to the bow and a hollow end to the stern
const shape = (c, f, a, b, inset, k = .5) => { const p = f.half(a) * k, q = f.half(b) * k * 1.5, n = 14, ya = (v) => f.y(a, v, inset), yb = (v) => f.y(b, v, inset); along(c, f, a, b, -1, inset); for (let i = 1; i < n; i++) { const v = -1 + 2 * i / n; c.lineTo(b + q * (1 - v * v), yb(v)); } along(c, f, b, a, 1, inset, false); for (let i = 1; i < n; i++) { const v = 1 - 2 * i / n; c.lineTo(a + p * (1 - v * v), ya(v)); } c.closePath(); };
function field(P, a, b, inset) {
  const { c, f, U, line, d, art } = P; c.fillStyle = C.night; c.beginPath(); shape(c, f, a, b, inset); c.fill();
  c.save(); c.beginPath(); shape(c, f, a, b, inset); c.clip(); const r = art(1), S = [[], [], []]; for (let i = 0; i < 40 + 90 * P.rank; i++) { const x = a + (b + U * .3 - a) * r(), v = r() * 2 - 1, m = r(); S[m > .93 ? 2 : m > .6 ? 1 : 0].push([x, f.y(x, v, inset), m]); }
  [[C.steel, .9], [C.mist, 1.3], [C.ivory, 2.6]].forEach(([col, w], i) => { c.fillStyle = col; c.beginPath(); for (const [x, y] of S[i]) { const q = Math.max(.5, w * U / 400); i === 2 ? (c.moveTo(x - q * 2, y), c.lineTo(x, y - q * .5), c.lineTo(x + q * 2, y), c.lineTo(x, y + q * .5), c.moveTo(x, y - q * 2), c.lineTo(x + q * .5, y), c.lineTo(x, y + q * 2), c.lineTo(x - q * .5, y)) : dot(c, x, y, q); } c.fill(); });
  if (d > .3) line(C.steel, .7, () => { const L = S[2]; for (let i = 1; i < L.length; i++) { const [x, y] = L[i - 1], [X, Y] = L[i]; if (Math.hypot(X - x, Y - y) < U * .8) { c.moveTo(x, y); c.lineTo(X, Y); } } }, .8); // star maps
  c.restore();
}
const close = (P, a, b, inset) => { const { c, f, line, U } = P; line(C.leaf, 3, () => shape(c, f, a, b, inset)); line(C.sable, 5, () => shape(c, f, a, b, inset + U * .012)); line(C.leaf, 1, () => shape(c, f, a, b, inset + U * .022)); };
const within = (P, a, b, inset, fn) => { const { c, f } = P; c.save(); c.beginPath(); shape(c, f, a, b, inset); c.clip(); fn(); c.restore(); };

// ---- the scenes. Each fills a..b. x, y: its heart
const dress = (r) => { const B = [[1.62, 2.2, C.ivory], [2.3, 2.38, C.mist]]; let q = 2.5; const last = [C.ivory, C.mist, C.cobalt, C.lapis, C.bone, C.steel]; let k = r() * 6 | 0; B.unshift([1.36, 1.5, C.cobalt]); while (q < 6) { const w = (.05 + .3 * r() ** 1.6) * q * .5; k = (k + 1 + (r() * 4 | 0)) % 6; B.push([q, q + w, last[k]]); q += w + (r() < .28 ? .16 : .025) * q * .6; } return B; };
const parade = (P, n, foot, high, a, b, k0) => { const { c, f, art, d, U } = P, r = art(7); for (let i = 0; i < n; i++) { const x = a + (b - a) * (i + .5) / n, h = high(x); if (h > U * .1) figure(c, x, foot(x), h * (.94 + .1 * r()), k0 + i * 2 + (r() * 2 | 0), r, d); } };
const SCENES = {
  // the planet and its rings, almost from the edge, as long as the ship
  rings(P, a, b, x, y) {
    const { c, f, U, art, line, side, d, rank } = P, r = art(2), R = Math.min(f.half(x) * (side ? .4 : .38), (b - a) * .16), far = Math.max(b - x, x - a) * 1.02 / R, flat = .3 + .1 * r(), tilt = (side ? .12 : .2) * (r() < .5 ? -1 : 1) * (.5 + r()), B = dress(r).filter(([q]) => q < far).map(([q, w, k]) => [q * R, Math.min(w, far) * R, k]);
    const fine = (front) => { if (d > .15) for (const [col, q0] of [[C.night, 0], [C.leaf2, .5]]) line(col, .7, () => { const m = 10 + rank * 9; for (let i = 0; i < m; i++) { const q = R * (1.36 + (far - 1.36) * (i + q0) / m), e = [front ? 0 : Math.PI, front ? Math.PI : T]; c.moveTo(x + Math.cos(e[0]) * q * Math.cos(tilt), y + Math.cos(e[0]) * q * Math.sin(tilt)); c.ellipse(x, y, q, q * flat, tilt, ...e); } }, q0 ? .4 : .9); };
    rings(c, x, y, B, flat, tilt, false); fine(false); world(c, x, y, R, art(3), d, tilt * .7, r() * 2 | 0); rings(c, x, y, B, flat, tilt, true); fine(true);
    const m = art(4); for (let i = 0; i < 2 + rank; i++) { const g = m() * T, q = R * (1.7 + (far - 1.9) * m()), X = x + Math.cos(g) * q, Y = y + Math.sin(g) * q * flat; moon(c, X, Y, R * (.05 + .07 * m()), m() * .8); }
    if (rank > 1) { const h = (X) => f.half(X) * (side ? .62 : .34), wide = (b - a) * .3; for (const e of side ? [1] : [1, -1]) { c.save(); if (e < 0) { c.translate(0, 2 * y); c.scale(1, -1); } parade(P, 1 + rank, (X) => side ? f.y(X, .96) : f.y(X, .93), h, x + R * 1.25, Math.min(b, x + R * 1.25 + wide), 1); parade(P, 1 + rank, (X) => side ? f.y(X, .96) : f.y(X, .93), h, Math.max(a, x - R * 1.4 - wide), x - R * 1.4, 0); c.restore(); } }
  },
  // the sun over a procession: needles of light to both ends of the ship
  sun(P, a, b, x, y) {
    const { c, f, U, art, side, d, rank, line } = P, r = art(2), R = f.half(x) * (side ? .5 : .48), n = 2 * (14 + (r() * 8 | 0)), l = Math.max(b - x, x - a) / R;
    line(C.steel, 1, () => { for (let i = 1; i < 9 + rank * 5; i++) { const q = R * (1.9 + i * (d > .5 ? .22 : .4)); dot(c, x, y, q); } }, .7);
    sun(c, x, y, R, n * 2, (t) => { const k = Math.abs(Math.cos(t)); return .75 + (l * .56) * k ** 9 + .5 * k; }, d);
    const m = 2 + rank; for (const e of [1, -1]) for (let i = 0; i < m; i++) { const X = x + e * (R * 3 + ((e > 0 ? b - x : x - a) - R * 3) * (i + .4) / m), q = f.half(X) * (.16 - .015 * i); if (e > 0 ? X < b : X > a + f.half(a) * .5 + q * 2 && i < 2) { fillRing(c, X, f.mid(X), 0, q * 1.9, C.night); line(C.mist, 1, () => { dot(c, X, f.mid(X), q * 1.9); dot(c, X, f.mid(X), q * 1.5); }); moon(c, X, f.mid(X), q, -1 + 2 * (i + 1) / (m + 1)); } }
    if (rank > 0) for (const e of side ? [1] : [1, -1]) { c.save(); if (e < 0) { c.translate(0, 2 * y); c.scale(1, -1); } const h = (X) => f.half(X) * (side ? .78 : .36); parade(P, 1 + rank, (X) => f.y(X, .95), h, a + U * .2, x - R * 1.9, 0); parade(P, 1 + rank, (X) => f.y(X, .95), h, x + R * 1.7, b - U * .1, 2); c.restore(); }
  },
  // the walk of the first machines, on a road of rings, below a row of moons
  march(P, a, b, x, y) {
    const { c, f, U, art, side, d, rank, line } = P, r = art(2), n = 3 + rank;
    for (const e of side ? [1] : [1, -1]) { c.save(); if (e < 0) { c.translate(0, 2 * y); c.scale(1, -1); } const foot = (X) => f.y(X, side ? .8 : .86), h = (X) => f.half(X) * (side ? 1.42 : .58);
      const X0 = x + U * .2; line(C.cobalt, 7, () => { for (let i = 1; i < 7; i++) dot(c, X0, y, U * (.16 + i * .13) * (side ? 1 : 1.3)); }, .8); line(C.mist, 1, () => { for (let i = 1; i < 20; i++) dot(c, X0, y, U * (.16 + i * .043) * (side ? 1 : 1.3)); }, .8); if (e > 0) sun(c, X0, y, U * .13, 32, null, d);
      c.fillStyle = C.ivory; c.beginPath(); along(c, f, a, b + U * .3, side ? .8 : .86); along(c, f, b + U * .3, a, side ? .9 : .92, 0, false); c.fill(); line(C.lapis, 1.6, () => { along(c, f, a, b + U * .3, side ? .83 : .88); along(c, f, a, b + U * .3, side ? .87 : .9); });
      parade(P, n, foot, h, a + U * .12, b + U * .1, r() * 5 | 0); c.restore(); }
  },
  // the dance of the moons: circles that touch each other from end to end
  moons(P, a, b, x, y) {
    const { c, f, U, art, d, line, side } = P, r = art(2), L = []; let X = a + U * .06, i = 0; while (X < b + U * .1) { const q = f.half(X + f.half(X) * .7) * .84; if (q < U * .06) break; L.push([X + q, q, i++]); X += q * 2 * (side ? .93 : .8); } const turn = r() * .4;
    for (const [m, q, k] of L) { const Y = f.mid(m); fillRing(c, m, Y, 0, q, C.ink); fillRing(c, m, Y, q * .95, q, C.leaf); fillRing(c, m, Y, q * .8, q * .86, C.steel); line(k % 2 ? C.steel : C.mist, .8, () => { const w = d > .4 ? 60 : 30; for (let j = 0; j < w; j++) { const g = j / w * T, e = j % 5 ? .7 : .62; c.moveTo(m + Math.cos(g) * q * .78, Y + Math.sin(g) * q * .78); c.lineTo(m + Math.cos(g) * q * e, Y + Math.sin(g) * q * e); } }); }
    L.forEach(([m, q, k], j) => { const Y = f.mid(m), R = q * .52, p = L.length < 2 ? .5 : (j / (L.length - 1)), w = Math.cos(p * Math.PI + turn); // the same moon, from new to full, on its way to the bow
      fillRing(c, m, Y, 0, R, C.sable); c.save(); c.fillStyle = C.ivory; c.beginPath(); c.arc(m, Y, R, -T / 4, T / 4); c.ellipse(m, Y, R * Math.abs(w), R, 0, T / 4, -T / 4, w > 0); c.fill(); c.clip(); const z = art(40); for (let h = 0; h < 5; h++) { const g = z() * T, e = R * .75 * z(); c.fillStyle = C.bone; c.beginPath(); c.ellipse(m + Math.cos(g) * e, Y + Math.sin(g) * e, R * (.16 + .26 * z()), R * (.1 + .2 * z()), z() * 3, 0, T); c.fill(); } for (let h = 0; h < 26; h++) { const g = z() * T, e = R * .95 * Math.sqrt(z()), o = R * (.02 + .09 * z() ** 3); fillRing(c, m + Math.cos(g) * e, Y + Math.sin(g) * e, 0, o * 1.35, C.bone); fillRing(c, m + Math.cos(g) * e + o * .2, Y + Math.sin(g) * e, 0, o, C.mist); } c.restore(); line(C.cobalt, .7, () => { for (let h = 1; h < 12; h++) { const v = -1 + h / 6, e = Math.sqrt(1 - v * v) * R; c.moveTo(m - e, Y + v * R); c.lineTo(m + e, Y + v * R); } }, .7); if (j === L.length - 1 || j === (L.length >> 1)) line(C.leaf, 2, () => dot(c, m, Y, R * 1.12)); });
  },
  // the machine that turns the heaven: wheels in wheels, with every moon on its wheel
  wheels(P, a, b, x, y) {
    const { c, f, U, art, d, line, side, rank } = P, r = art(2), l = Math.max(b - x, x - a), n = 3 + rank, e0 = (r() - .5) * .3, S = [C.lapis, C.ink, C.cobalt, C.ink], pale = 1 + (r() * 3 | 0); const W = Array.from({ length: n }, (_, i) => { const q = l * ((i + 1.2) / (n + .2)) ** 1.15; return [x + e0 * q * .4, q, i === pale ? C.ivory : S[i % 4]]; });
    for (const [X, q, k] of W.slice().reverse()) { const w = Math.min(U * .075, q * .13); fillRing(c, X, y, q - w, q, k); fillRing(c, X, y, q - w * 1.5, q - w * 1.25, C.steel); if (d > .2) line(k === C.ivory || k === C.mist ? C.lapis : C.mist, .8, () => { const m = Math.min(260, q / U * 90 | 0); for (let j = 0; j < m; j++) { const g = j / m * T, h = j % 6 ? .3 : .85; c.moveTo(X + Math.cos(g) * (q - w * .06), y + Math.sin(g) * (q - w * .06)); c.lineTo(X + Math.cos(g) * (q - w * h), y + Math.sin(g) * (q - w * h)); } }); }
    line(C.mist, 1.2, () => { for (let i = 0; i < 12; i++) { const g = i / 12 * T + e0; c.moveTo(x + Math.cos(g) * U * .2, y + Math.sin(g) * U * .2); c.lineTo(x + Math.cos(g) * l, y + Math.sin(g) * l); } }, .7);
    sun(c, x, y, f.half(x) * (side ? .34 : .34), 40, null, d);
    W.forEach(([X, q], i) => { if (i < 1) return; for (const side2 of [1, -1]) { let g = (.1 + .3 * r()) * (r() < .5 ? -1 : 1), Xx = X + side2 * Math.cos(g) * q, h = f.half(Xx); if (Xx < a || Xx > b) continue; let Y = y + Math.sin(g) * q; if (Math.abs(Y - f.mid(Xx)) > h * .66) { g = Math.asin(Math.max(-1, Math.min(1, h * .5 * Math.sign(g) / q))); Xx = X + side2 * Math.cos(g) * q; Y = y + Math.sin(g) * q; } const R = Math.min(h * .05, U * .022) * (.7 + .6 * r()); fillRing(c, Xx, Y, 0, R * 1.7, C.night); fillRing(c, Xx, Y, 0, R, C.ivory); } });
  },
};
const KEYS = Object.keys(SCENES);
export const sceneOf = (name) => KEYS[hash('scene ' + name) % KEYS.length];

// ---- outside the scene the hull stays plain: calm enamel. Only thin leaf runs to the bow and to the stern, and the eye follows it to the scene
function rays(P, a, b) {
  const { c, f, line, rank } = P, x0 = f.X(.05), x1 = f.X(.87), n = 1 + rank; line(C.leaf, 1.3, () => { for (let i = 0; i < n; i++) { const v = n > 1 ? -.42 + .84 * i / (n - 1) : 0; along(c, f, b + f.half(b) * .72, x1, v, 0, true, 20); if (Math.abs(v) > .2) along(c, f, x0, a - f.U * .03, v, 0, true, 16); } });
}
// the best place for a scene of length l (part of the ship): where most of its field is real plate, and not too near to an end
function best(s, f, l) { let q = -1, at = [.3, 1]; if (!s.plate) return at; for (let t = .1; t + l < .84; t += .02) { let n = 0, all = 0; for (let i = 0; i < 18; i++) { const x = f.X(t + l * (i + .5) / 18), h = f.half(x); for (let v = -.8; v < .9; v += .2) { all += h; if (s.plate.at(x, f.y(x, v))) n += h; } } const m = n * (1 - .5 * Math.abs(t + l / 2 - .48)); if (m > q) { q = m; at = [t, n / all]; } } return at; }
export function sheet(c, s) {
  const side = s.view === 'side', f = hullLine(s, side ? 22 : 6), { U } = f, L = s.L, rank = L < 260 ? 0 : L < 900 ? 1 : L < 2300 ? 2 : 3, seed = hash('gfd ' + s.name) ^ hash(s.seed || 0), art = (n) => rng(seed + n * 7919), r = art(0), P = { c, f, U, side, rank, art, line: pen(c, U), d: Math.min(1, Math.max(0, (U - 40) / 260)) };
  c.save(); c.lineJoin = 'round'; c.beginPath(); along(c, f, f.x0, f.x1, -1, 0, true, 90); along(c, f, f.x1, f.x0, 1, 0, false, 90); c.clip();
  const l = [.2, .3, .34, .38][rank], [t, share] = best(s, f, l), a = f.X(t), b = f.X(t + l), z = U * .05, x = a + (b - a) * (.42 + .16 * r()), scene = SCENES[sceneOf(s.name)];
  if (!side && /(carrier1|role7)$/.test(s.key || '')) rays(P, a, b); // flight decks stay plain: pilots read them
  else if (!side && rank && share > .56) { rays(P, a, b); field(P, a, b, z); within(P, a, b, z, () => scene(P, a, b, x, f.mid(x))); close(P, a, b, z); }
  else { // a thin side, a small ship, or hulls with a gap between them: the picture goes on the best single plate, and on its twin on the other side of the keel
    const find = (cover, min) => s.place?.(rank ? 2.6 : 1.7, { max: U * .92, min: U * min, x: .45, pull: .2, cover, pad: .05, steps: rank ? .3 : .8 }), q = find(.95, .2) || find(.88, .15) || find(rank ? .88 : .72, .12) || find(.8, .07); if (q) { const y = 2 * f.mid(q.x + q.w / 2) - q.y - q.h, two = !side && Math.abs(y - q.y) > q.h; for (const p of two ? [q, { ...q, y }] : [q]) rank ? panel(P, p, scene) : emblem(P, p, art(11)); } }
  tone(P); frames(P, s, a, b); c.restore(); if (DRAFT.on && s.key === 'R-role12') used(c, s); // draft-mid.js
}
// a large calm plate on the side gets a picture of its own, in a frame
function panel(P, q, scene) { const { c } = P, g = { x0: q.x, x1: q.x + q.w, U: q.h, X: (t) => q.x + q.w * t, half: () => q.h / 2, mid: () => q.y + q.h / 2, y: (x, v, i = 0) => q.y + q.h / 2 + v * (q.h / 2 - i) }, o = { ...P, f: g, U: q.h, line: pen(c, q.h), d: Math.min(1, Math.max(0, (q.h - 40) / 260)) }, a = q.x + q.h * .02, b = q.x + q.w - q.h * .38; field(o, a, b, 0); within(o, a, b, 0, () => scene(o, a, b, a + (b - a) * .5, g.mid())); close(o, a, b, 0); }
// enamel is not flat: it is deep at the edge of a field and lighter in the middle, and each firing gave its own tone
function tone({ c, f, U, art }) {
  const r = art(9), w = f.x1 - f.x0, g = c.createLinearGradient(0, f.mid(f.X(.4)) - U / 2, 0, f.mid(f.X(.4)) + U / 2); for (const [q, a] of [[0, .34], [.3, .04], [.55, 0], [.8, .1], [1, .42]]) g.addColorStop(q, `rgba(4,7,18,${a})`); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(f.x0, 0, w, 9999);
  const h = c.createLinearGradient(f.x0, 0, f.x1, 0); for (let i = 0, q = 0; q < 1; i++) { const a = .16 * r(); h.addColorStop(q, `rgba(4,7,18,${a})`); q = Math.min(1, q + .03 + .05 * r()); h.addColorStop(q, `rgba(4,7,18,${a})`); } c.fillStyle = h; c.fillRect(f.x0, 0, w, 9999); c.globalCompositeOperation = 'source-over';
}
// a small ship: one emblem on its best plate, a planet in its ring
function emblem(P, q, r) {
  const { c, art } = P, x = q.x + q.w / 2, y = q.y + q.h / 2, h = q.h / 2, line = pen(c, q.h * 1.6), R = h * .46, tilt = -.2 - .16 * r(), B = [[1.36, 1.62, C.ivory], [1.68, 1.76, C.steel], [1.82, 2.2, C.ivory], [2.28, 2.36, C.leaf]].map(([a, b, k]) => [a * R, b * R, k]), oval = (e) => c.ellipse(x, y, h * 1.6 * e, h * .98 * e, 0, 0, T);
  c.fillStyle = C.night; c.beginPath(); oval(1); c.fill(); line(C.leaf, 6, () => oval(.985)); line(C.leaf, 2, () => oval(.93)); rings(c, x, y, B, .27, tilt, false); world(c, x, y, R, art(3), Math.min(1, h / 60), tilt, 1); rings(c, x, y, B, .27, tilt, true);
}
// guns, bays and doors keep their own surface. The picture ends at a dark line and a pale line round them
function frames(P, s, x0, x1) {
  const { c, U, line } = P, m = U * .012; for (const b of s.boxes || []) { if (b.x > x1 || b.x + b.w < x0 || b.w < U * .03 || b.h < U * .03 || b.w > U * 2.4 || b.h > U * .7) continue; c.save(); c.globalCompositeOperation = 'destination-out'; c.fillRect(b.x - m, b.y - m, b.w + 2 * m, b.h + 2 * m); c.restore(); line(C.sable, 3.4, () => c.rect(b.x - m, b.y - m, b.w + 2 * m, b.h + 2 * m)); line(C.leaf, 1.2, () => c.rect(b.x - m * 1.8, b.y - m * 1.8, b.w + 3.6 * m, b.h + 3.6 * m)); }
}
