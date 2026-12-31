// The Congress, the colonies: cities of minds. Nobody of flesh lives in them, and no person goes inside; machine bodies come and go through slits. So there is no wheel, no street, no garden and no window.
// The forms are severe and the same on all four sides: the capital is a closed ball with narrow, hard cuts, and the other two are inverted pyramids with a flat top that hangs far over. One unit is 10 m.
// Each colony has separate sections (k.sec), so that the page can show it half built, damaged or dead.
import * as THREE from 'three';
import { traffic, sparks } from './colony.js';
import { M } from './kit.js';
import { dia, shard } from './hull-cng.js';
import { facet, plane, slitOn, FRONT, BACK, WALL } from './station-cng.js';
const { sin, cos, PI, abs, max } = Math, LINE = '#ffe9c4', EMBER = '#ff8a3a', EDGE = [.34, .6, 0, 13], V = (x, y, z) => new THREE.Vector3(x, y, z), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), RAD = PI / 180;
// groups of ships in open space, the same on both sides
const groups = (k, L, s) => { for (const [x, y, z] of L) for (const e of [1, -1]) for (const [a, b] of [[0, 1], [-1, 0], [1, 0]]) k.at(x * e + a * s * .7, y + b * s * .5, z * e, (q) => shard(q, dia(-s * .5, 0, s * .5, s * .12, s * .13, s * .13), 0)); };
const marks = (k, low, a, b) => { k.mod('bridge', 'First mind store', 0, a, 0, 60); k.marks.bridge = [0, a, 0]; k.mod('reactor', 'Reactor', 0, b, 0, 50); k.marks.reactor = [0, b, 0]; k.marks.anchor = [0, low, 0]; };

// ---------- the capital: a ball, 80 km. Four tall blades are cut into it, with straight, hard edges, and four needles between them. All other metal is closed
const R = 4000;
// a cut: half its width at the height f (radians). [height of its points, half width in the middle], in degrees
const BLADE = [80, 7], NEEDLE = [52, 1.5], BALL = [.62, .5, 0, 11], width = ([tip, w]) => (f) => RAD * w * max(0, 1 - abs(f) / RAD / tip);
const ball = (k) => {
  const on = (r, f, l) => V(r * cos(f) * cos(l), r * sin(f), r * cos(f) * sin(l)), marksAt = [-90, -80, -52, 0, 52, 80, 90], F = []; marksAt.slice(1).forEach((b, i) => { const a = marksAt[i], n = Math.ceil((b - a) / 3.4); for (let q = 0; q < n; q++) F.push((a + (b - a) * q / n) * RAD); }); F.push(PI / 2);
  const put = (P, col, m, n) => { const c = P.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(.25), N = n ? P.map(() => n) : P.map((p) => p.clone().normalize()), g = P[2].clone().sub(P[0]).cross(P[3].clone().sub(P[1])); g.dot(n || c) > 0 ? k.quad(...P, k.c(col), m, N) : k.quad(...[...P].reverse(), k.c(col), m, [...N].reverse()); };
  const cutOut = (c, w, deep, t, r) => { const [f, g] = [F[t], F[t + 1]]; if (w(f) + w(g) < 1e-6) return; const low = R - deep; // hard walls down to a dark floor, and one line of light along the foot of each wall
    for (const e of [1, -1]) { const A = on(R, f, c + e * w(f)), B = on(R, g, c + e * w(g)), C = on(low, g, c + e * w(g)), D = on(low, f, c + e * w(f)), n = B.clone().sub(A).cross(D.clone().sub(A)).normalize(), mid = on(R - deep / 2, (f + g) / 2, c); if (n.dot(mid.sub(A)) < 0) n.negate(); put([A, B, C, D], 'hull3', WALL, n); k.strut(A.toArray(), B.toArray(), r, 'edge', EDGE, 4); k.strut(on(low + 5, f, c + e * w(f) * .97).toArray(), on(low + 5, g, c + e * w(g) * .97).toArray(), r * 1.4, LINE, M.glow, 4); for (let j = 0; j < 3; j++) put([on(low, f, c + e * w(f) * j / 3), on(low, f, c + e * w(f) * (j + 1) / 3), on(low, g, c + e * w(g) * (j + 1) / 3), on(low, g, c + e * w(g) * j / 3)], 'hull3', WALL); } };
  const wide = width(BLADE), thin = width(NEEDLE), H = PI / 4;
  for (let q = 0; q < 4; q++) { const c = q * PI / 2; k.sec(`Side ${q + 1}`, [R * .7 * cos(c), 0, R * .7 * sin(c)], [cos(c), 0, sin(c)], () => { for (let t = 0; t + 1 < F.length; t++) { const [f, g] = [F[t], F[t + 1]]; for (const e of [1, -1]) { const L = (h, j) => c + e * (wide(h) + (H - thin(h) - wide(h)) * j / 12); for (let j = 0; j < 12; j++) put([on(R, f, L(f, j)), on(R, f, L(f, j + 1)), on(R, g, L(g, j + 1)), on(R, g, L(g, j))], 'hull', BALL); } cutOut(c, wide, 1100, t, 3); cutOut(c + H, thin, 500, t, 2.2); }
    // ships wait in the cut, one over the other
    for (const y of [-1500, -900, 900, 1500]) { const r = Math.sqrt(R * R - y * y) - 260; k.at(r * cos(c), y, r * sin(c), (p) => shard(p, dia(-95, 0, 95, 26, 34, 34), 0), 0, -c); } }); }
  k.info.ball = R; k.info.lamps = []; for (let q = 0; q < 4; q++) k.info.lamps.push([3350 * cos(q * PI / 2), 0, 3350 * sin(q * PI / 2), '#ffdcae', 700]); marks(k, -R, 900, -900);
  for (let q = 0; q < 4; q++) { const a = [cos(q * PI / 2), sin(q * PI / 2)]; traffic(k, [[a[0] * 5200, 300, a[1] * 5200], [a[0] * 3300, 0, a[1] * 3300], [160, 900, 160]], 60, { s: 3, time: 150 }); } groups(k, [[3000, 1000, 3000], [3000, -1300, -3000]], 130); };

// ---------- the inverted pyramids. Flat faces on a square, the same on all four sides
const skin = (n) => (n[0] >= -1e-6 ? FRONT : BACK), edge = (k, a, b, r = 2) => k.strut(a, b, r, 'edge', EDGE, 4), glow = (k, a, b, r, c = LINE) => k.strut(a, b, r, c, M.glow, 4), SIDES = ['Right', 'Back', 'Left', 'Front'];
// a point of side j: s along the side, y up, r out from the middle
const onSide = (j, s, y, r) => [[s, y, r], [-r, y, s], [-s, y, -r], [r, y, -s]][j];
// a flat face that looks away from the point c, with openings
const flat = (k, p, c, holes = [], dark) => { const f = facet(p, c); plane(k, THREE, f, dark ? WALL : skin(f.n), holes.map((h) => (typeof h === 'function' ? h(f) : h)), dark ? 'hull3' : 'hull'); return f; };
// places on two sides, and the same places on the other two
const around = (L) => L.flatMap(([x, y, z]) => [[x, y, z], [z, y, -x]]);
// small ships. tall: from tip to tip, turn: about the upright axis
const ship = (k, p, tall, turn, wide = .3) => k.at(...p, (q) => shard(q, dia(-tall / 2, 0, tall / 2, tall * wide, tall * .2, tall * .2), 0), 0, turn);
// ships go along a lane. lanes: for dock-cng-fit.mjs, which looks if a lane goes through metal
const lane = (k, a, b, s, n, time) => { (k.info.lanes ??= []).push([a, b, s]); traffic(k, [a, b, s], n, { s: 1.6, time }); };
// a shaft in a face that hangs over: a hole with four corners, straight up into the metal, and a ship that hangs in it. full: a ship is there
const shaft = (k, j, s, r, yAt, top, tall, full) => { const w = tall * .3 + 3, d = tall * .2 + 3; if (full) ship(k, onSide(j, s, yAt(r) + tall * .06, r), tall, j % 2 ? 0 : PI / 2); return { p: [[s + w, r], [s, r + d], [s - w, r], [s, r - d]].map(([a, b]) => onSide(j, a, yAt(b), b)), ceil: top, room: 1, d: 1 }; };
// a mouth in a wall: tall, with a point at each end. One capital ship stands in it, and a line of light runs round the foot of the hall
const mouth = (k, j, y0, y1, w, rAt, deep) => { const m = (y0 + y1) / 2, P = [[0, y0], [w, y0 + w], [w, y1 - w], [0, y1], [-w, y1 - w], [-w, y0 + w]].map(([s, y]) => onSide(j, s, y, rAt(y))), n = onSide(j, 0, 0, 1), back = (p, d) => p.map((v, i) => v - n[i] * d); ship(k, onSide(j, 0, m, rAt(m) - deep * .5), 190, j % 2 ? 0 : PI / 2, .24); P.forEach((p, i) => { const q = P[(i + 1) % 6], o = onSide(j, 0, m, rAt(m)); edge(k, p, q, 1.6); glow(k, mix(back(p, deep * .86), back(o, deep * .86), .03), mix(back(q, deep * .86), back(o, deep * .86), .03), 1.5); }); return { p: P, d: deep, taper: 0, room: 1 }; };

// ---------- Lower House: three levels, each hangs over the next. 26 km wide
const TOP = 620, RIM = 1300, W1 = [440, 800, 130, 760], W2 = [40, 480, -300, 450], FOOT = -1180;
const lower = (k) => { const ring = (j, y, r) => [onSide(j, -r, y, r), onSide(j, r, y, r)], line = ([a, r, b, q]) => (y) => q + (r - q) * (y - b) / (a - b);
  for (let j = 0; j < 4; j++) { const o = onSide(j, 0, 0, 1), turn = (r, y) => onSide(j, 0, y, r), four = (y, r, y2, r2) => { const [a, b] = ring(j, y, r), [c, d] = ring(j, y2, r2); return [a, b, d, c]; }, frame = (P) => { edge(k, P[0], P[1]); edge(k, P[0], P[3]); };
    // the overhang of a level: shafts in two rows, and long slits between them. S: the places along the side
    const over = (y, r, y2, r2, rows, S, L, top, tall) => { const P = four(y, r, y2, r2), at = (q) => y2 + (y - y2) * (q - r2) / (r - r2); frame(P); flat(k, P, turn(r2, y + 400), [...rows.flatMap((q, n) => S.flatMap((s, i) => [s, -s].map((v) => shaft(k, j, v, q, at, top, tall, (i + n) % 3 !== 1)))), ...L.flatMap((s) => (s ? [s, -s] : [0])).map((s) => (f) => slitOn(f, onSide(j, s, at(r2 + (r - r2) * .08), r2 + (r - r2) * .08), onSide(j, s, at(r2 + (r - r2) * .9), r2 + (r - r2) * .9), 3, 10))]); };
    // a wall: one mouth in the middle, and slits in ordered groups to its sides
    const wall = (W, step) => { const [y, r, y2, r2] = W, R = line(W), P = four(...W), h = y - y2, H = [mouth(k, j, y2 + h * .08, y - h * .08, 60, R, 250)]; frame(P); for (let s = 96, i = 0; s < r2 - 24; s += step, i++) for (const e of [1, -1]) { const a = y2 + h * [.1, .22, .34][i % 3], b = y - h * [.08, .2][i % 2]; H.push((f) => slitOn(f, onSide(j, e * s, a, R(a)), onSide(j, e * s, b, R(b)), i % 4 === 3 ? 4.5 : 2.4, i % 4 === 3 ? 30 : 9)); } flat(k, P, [0, (y + y2) / 2, 0], H); };
    k.sec(`${SIDES[j]} roof`, turn(900, 540), o, () => { const [a, b] = ring(j, TOP, RIM); flat(k, [a, b, [0, TOP, 0]], [0, 0, 0], [(f) => slitOn(f, turn(210, TOP), turn(1180, TOP), 5, 16), ...[-1, 1].map((e) => (f) => slitOn(f, onSide(j, e * 240, TOP, 420), onSide(j, e * 240, TOP, 1180), 2.4, 8))]); const P = four(TOP, RIM, 560, RIM); frame(P); flat(k, P, [0, 590, 0], [-3, -2, -1, 0, 1, 2, 3].map((n) => (f) => slitOn(f, onSide(j, n * 350 - 120, 590, RIM), onSide(j, n * 350 + 120, 590, RIM), 4, 14))); over(560, RIM, W1[0], W1[1], [925, 1100], [90, 180, 360, 450, 630, 720], [0, 270, 540], 606, 60); });
    k.sec(`${SIDES[j]} upper level`, turn(700, 285), o, () => { wall(W1, 28); over(W1[2], W1[3], W2[0], W2[1], [585, 690], [70, 140, 280, 350, 490], [0, 210, 420], 170, 60); });
    k.sec(`${SIDES[j]} second level`, turn(400, -130), o, () => { wall(W2, 24); const P = four(W2[2], W2[3], -370, 250); frame(P); flat(k, P, turn(250, 0), [-150, -75, 0, 75, 150].map((s) => (f) => slitOn(f, onSide(j, s, -365, 264), onSide(j, s, -307, 430), 2.4, 8))); }); }
  k.sec('Foot', [0, -700, 0], [0, -1, 0], () => { for (let j = 0; j < 4; j++) { const [a, b] = ring(j, -370, 250); edge(k, a, b); edge(k, a, [0, FOOT, 0]); const at = (t, s) => mix(mix(a, b, s), [0, FOOT, 0], t); flat(k, [a, b, [0, FOOT, 0]], [0, -400, 0], [(f) => slitOn(f, at(.04, .5), at(.74, .5), 6, 30), ...[.2, .35, .65, .8].map((s) => (f) => slitOn(f, at(.05, s), at(abs(s - .5) > .2 ? .4 : .56, s), 2, 8))]); } });
  marks(k, FOOT, 340, -420); k.info.lamps = [0, 1, 2, 3].flatMap((j) => [[...onSide(j, 0, 285, 700), '#ffdcae', 300], [...onSide(j, 0, -130, 385), '#ffdcae', 260], [...onSide(j, 0, 360, 1080), '#e4e9f0', 420]]);
  for (let j = 0; j < 4; j++) { const s = (a, b, c) => (j % 2 ? [c, b, a] : [a, b, c]); lane(k, onSide(j, 0, 210, 1750), onSide(j, 0, 285, 745), s(26, 60, 10), 26, 80); lane(k, onSide(j, 0, -260, 1300), onSide(j, 0, -130, 470), s(26, 60, 10), 22, 70); lane(k, onSide(j, 0, -380, 1120), onSide(j, 0, 440, 1010), s(640, 24, 60), 34, 60); }
  groups(k, around([[1000, -150, 760], [900, -470, -800]]), 44); };

// ---------- First Reading: four equal quarters grow round one thin column, until they meet. 24 km wide. The melt is orange
const GAP = 95, PROFILE = [[560, 1080], [500, 1080], [250, 560], [-100, 330], [-900, 0]], out = (y) => { for (let i = 1; i < PROFILE.length; i++) if (y >= PROFILE[i][0]) { const [a, r] = PROFILE[i - 1], [b, q] = PROFILE[i]; return q + (r - q) * (y - b) / (a - b); } return 0; };
const first = (k) => { const PIN = 34, quarter = (a, b) => { const at = (x, y, z) => [a * (GAP + x), y, b * (GAP + z)], c = [a * (GAP + 200), 0, b * (GAP + 200)], name = `${b > 0 ? 'Right' : 'Left'} ${a > 0 ? 'front' : 'back'}`;
  // the two outer faces of a level: across: the side that runs along x, or the side that runs along z. u along the side, y up
  const outer = (i, holes) => { const [y, r] = PROFILE[i], [y2, q] = PROFILE[i + 1]; for (const along of [0, 1]) { const p = (u, h) => { const w = q + (r - q) * (h - y2) / (y - y2); return along ? at(u, h, w) : at(w, h, u); }, P = q ? [p(0, y), p(r, y), p(q, y2), p(0, y2)] : [p(0, y), p(r, y), p(0, y2)]; flat(k, P, i ? [a * GAP, y + 300, b * GAP] : [c[0], (y + y2) / 2, c[2]], holes(p, along, y, y2)); edge(k, p(0, y), p(r, y)); if (!along) edge(k, p(r, y), p(q, y2)); } };
  const slits = (n, w, lo) => (p, along, y, y2) => Array.from({ length: n }, (_, i) => { const u = (i + 1) / (n + 1) * out(y2 + (y - y2) * (lo + .06)), h = y - y2, b = y2 + h * (lo + [.06, .16, .26][i % 3]), o = Math.min(u, out(b) - 14); return (f) => slitOn(f, p(o, b), p(o, y - h * [.07, .14][i % 2]), i % 4 === 1 ? w * 1.9 : w, i % 4 === 1 ? 22 : 8); });
  // the inner faces: raw, with a line of melt all along the border and thin lines where each layer ended
  const inner = (i) => { const [y, r] = PROFILE[i], [y2, q] = PROFILE[i + 1]; for (const along of [0, 1]) { const p = (u, h) => (along ? at(u, h, 0) : at(0, h, u)), P = q ? [p(0, y), p(r, y), p(q, y2), p(0, y2)] : [p(0, y), p(r, y), p(0, y2)]; flat(k, P, c, [], 1); glow(k, p(r, y), p(q, y2), 3, EMBER); if (!i) glow(k, p(0, y), p(r, y), 3, EMBER); for (let h = Math.ceil(y2 / 50) * 50; h < y; h += 50) if (out(h) > 1) glow(k, p(out(h) * .1, h), p(out(h) * .94, h), .9, EMBER); } glow(k, at(0, y, 0), at(0, y2, 0), 2.4, EMBER); };
  k.sec(`${name} roof`, at(560, 460, 560), [a, .4, b], () => { const f = { p: [at(0, 560, 0), at(1080, 560, 0), at(1080, 560, 1080), at(0, 560, 1080)], n: [0, 1, 0] }; plane(k, THREE, f, FRONT, [[300, 860], [540, 980], [780, 980]].flatMap(([u, e], i) => [slitOn(f, at(u + 60, 560, u), at(e + 60, 560, u), i ? 2.4 : 4.5, 10), slitOn(f, at(u, 560, u + 60), at(u, 560, e + 60), i ? 2.4 : 4.5, 10)]));
    outer(0, (p) => [180, 460, 740].map((u) => (f) => slitOn(f, p(u, 530), p(u + 170, 530), 4, 14)));
    // the overhang: the shafts are ready, and few ships are there
    outer(1, (p, along, y, y2) => { const T = 60, w = T * .3 + 3, d = T * .2 + 3, up = (y - y2) / (1080 - 560), hole = (u, r, full) => { const h = (q) => y2 + (q - 560) * up; if (full) ship(k, along ? at(u, h(r) + 4, r) : at(r, h(r) + 4, u), T, along ? PI / 2 : 0); return { p: [[u + w, r], [u, r + d], [u - w, r], [u, r - d]].map(([v, q]) => p(v, h(q))), ceil: 548, room: 1, d: 1 }; }; return [[110, 800, 1], [250, 800, 0], [390, 800, 1], [530, 800, 0], [180, 930, 0], [320, 930, 1], [460, 930, 0], [600, 930, 1], [740, 930, 0]].map((q) => hole(...q)); }); inner(0); inner(1); });
  k.sec(`${name} body`, at(150, -100, 150), [a, -.4, b], () => { outer(2, slits(9, 2.2, 0)); outer(3, slits(7, 2, .3)); inner(2); inner(3); }); };
  for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) quarter(a, b);
  k.sec('Column', [0, 0, 0], [0, -1, 0], () => { const P = (y, r) => [[r, y, r], [-r, y, r], [-r, y, -r], [r, y, -r]], a = P(540, PIN), b = P(-780, PIN); flat(k, a, [0, 0, 0]); for (let j = 0; j < 4; j++) { const n = (j + 1) % 4; flat(k, [a[j], a[n], b[n], b[j]], [0, 0, 0], [], 1); flat(k, [b[j], b[n], [0, -960, 0]], [0, -500, 0]); edge(k, a[j], b[j]); edge(k, b[j], [0, -960, 0]); edge(k, a[j], a[n]); }
    // metal runs from the column to the four quarters, and rings of melt climb on the column
    for (let y = 490; y > -780; y -= 90) { P(y, PIN).forEach((p, j) => { const q = P(y, GAP + 6)[j]; k.strut(p, q, 7, 'hull3', WALL, 4); glow(k, mix(p, q, .35), mix(p, q, .7), 7.6, EMBER); }); const R = P(y, PIN + 2); R.forEach((p, j) => glow(k, p, R[(j + 1) % 4], 1.6, EMBER)); } });
  // bars grow from both sides of a gap and meet in the middle, where they are hot
  const hot = []; k.sec('New bars', [0, 480, 0], [0, 1, 0], () => { for (const [r, y] of [[330, 520], [560, 520], [790, 520], [1020, 526], [330, 440], [560, 440], [250, 40], [220, -90], [170, -260]]) for (let j = 0; j < 4; j++) { const p = (s) => onSide(j, s, y, r); for (const e of [1, -1]) k.strut(p(e * (GAP + 4)), p(e * 26), 6, 'hull3', WALL, 4); glow(k, p(-28), p(28), 5, EMBER); hot.push(p(0)); } });
  sparks(k, hot, 7); marks(k, -960, 0, -420); k.info.lamps = [...[0, 1, 2, 3].map((j) => [...onSide(j, 0, 330, 640), EMBER, 420]), [0, -100, 0, EMBER, 420]];
  for (let j = 0; j < 4; j++) { const s = (a, b, c) => (j % 2 ? [c, b, a] : [a, b, c]); lane(k, onSide(j, 0, 160, 1700), onSide(j, 0, 260, 260), s(48, 40, 30), 30, 80); for (const e of [1, -1]) lane(k, onSide(j, e * 480, -420, 1150), onSide(j, e * 480, 300, 960), s(280, 24, 60), 14, 60); }
  groups(k, around([[900, -190, 680], [820, -480, -700]]), 38); };

export const colonies = {
  colony1: ['General Assembly', 'Capital: one closed ball with four tall cuts. Nine million minds sit in it, and each of them has a voice', ball],
  colony2: ['Lower House', 'An inverted pyramid in steps, with a flat top. A million minds live in it, and each level hangs over the next', lower],
  colony3: ['Constituent Assembly', 'Four quarters of an inverted pyramid grow round one column. 300,000 minds pull them out of the melt until they meet', first],
};
