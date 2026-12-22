// The Congress, stations. Same family as the ships (fleet-cng.js): seamless mineral, flat faces, upright. But a station is never a closed crystal: each one is made round the places where ships stand.
// Nobody lives here. A station stores minds, bodies and sealed blocks, and it gives a ship what it needs through its faces. So there is no window, no ring and no door for people.
// 1 unit = 1 metre, +x = the side that ships come from, +y = up. info.seats: the places for ships. p: middle of the ship, ry: turn about the upright axis, ship: the model that fits, gap: metres between the faces
import { M } from './kit.js';
import { pal as shipPal, look as shipLook, dress as shipDress } from './fleet-cng.js';
export const pal = { ...shipPal, hull: '#535f64', hull3: '#3f494d', line: '#ffe9c4' };
export const look = { ...shipLook, panel: 16 };
export const langs = { P: ['Standing Places', 'The station is not complete until the ships stand in it.'] };
const FRONT = [.46, .55, 0, 11], BACK = [.5, .5, 0, 12], WALL = [.5, .5, 0, 11], DK = [.6, .6, 0, 0], EDGE = [.34, .6, 0, 0], BODY = [.36, .55, 0, 0];
const { min, max, abs, hypot, sin, cos } = Math, V = (k, p) => new k.V(...p);
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---- closed solids as a list of flat faces { p: points, n: normal, tag }. A point list turns so that the normal looks out
const facet = (p, mid, tag) => { let n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))); if (dot(n, sub(p[0], mid)) < 0) { p = [...p].reverse(); n = n.map((v) => -v); } return { p, n, tag }; };
// a standing diamond: y0 lower tip, ym corners, y1 upper tip, w half width, f and b depth to the front and to the back
const diamond = (y0, ym, y1, w, f, b, z = 0) => { const R = [[f, ym, z], [0, ym, z + w], [-b, ym, z], [0, ym, z - w]], out = []; for (let i = 0; i < 4; i++) for (const y of [y1, y0]) out.push(facet([R[i], R[(i + 1) % 4], [0, y, z]], [0, ym, z], i === 0 || i === 3 ? 'front' : 'back')); return out; };
// cuts the solid with a plane and closes it: what lies at n·p > d goes away. The new face gets the tag
function cut(S, n, d, tag) { const rim = [], out = []; for (const f of S) { const q = []; f.p.forEach((a, i) => { const b = f.p[(i + 1) % f.p.length], u = dot(n, a) - d, v = dot(n, b) - d; if (u <= 0) q.push(a); if ((u < 0 && v > 0) || (u > 0 && v < 0)) { const c = mix(a, b, u / (u - v)); q.push(c); rim.push(c); } }); if (q.length > 2) out.push({ ...f, p: q }); }
  if (rim.length > 2) { const c = rim.reduce((s, p) => s.map((v, i) => v + p[i] / rim.length), [0, 0, 0]), a = unit(sub(rim[0], c)), b = cross(n, a), ring = rim.map((p) => [Math.atan2(dot(sub(p, c), b), dot(sub(p, c), a)), p]).sort((x, y) => x[0] - y[0]).map((x) => x[1]).filter((p, i, L) => hypot(...sub(p, L[(i + 1) % L.length])) > .5); out.push({ p: ring, n, tag }); } return out; }
// the axes in a face: h to the side, v up along the face
const axes = (n) => { const h = unit(cross([0, 1, 0], n)); return [h, cross(n, h)]; };
// the fold lines of a solid: thin edges that catch the light
const folds = (k, S, r, skip = []) => { const seen = new Set(), key = (p) => p.map((v) => Math.round(v)).join(); for (const f of S) f.p.forEach((a, i) => { const b = f.p[(i + 1) % f.p.length], id = [key(a), key(b)].sort().join('|'); if (seen.has(id) || hypot(...sub(a, b)) < 1 || skip.some((y) => abs(a[1] - y) < 1 && abs(b[1] - y) < 1)) return; seen.add(id); k.strut(a, b, r, 'edge', EDGE, 4); }); };
// one flat face with openings. An opening is a list of points on the face, with a depth: walls go down, and light lies on the floor
function plane(k, THREE, f, mat, holes = [], col = 'hull') { const [h, v] = axes(f.n), o = f.p[0], flat = (p) => new THREE.Vector2(dot(sub(p, o), h), dot(sub(p, o), v)), P = f.p.map(flat), Q = holes.map((q) => q.p.map(flat)), all = [...f.p, ...holes.flatMap((q) => q.p)], c = k.c(col), n = V(k, f.n);
  if (THREE.ShapeUtils.area(P) < 0) { P.reverse(); all.splice(0, f.p.length, ...[...f.p].reverse()); } let at = P.length; holes.forEach((q, i) => { if (THREE.ShapeUtils.area(Q[i]) > 0) { Q[i].reverse(); all.splice(at, q.p.length, ...[...q.p].reverse()); } at += q.p.length; });
  const put = (a, b, d, cc, m, nn) => { const g = b.clone().sub(a).cross(d.clone().sub(a)); g.dot(nn) > 0 ? k.tri(a, b, d, cc, m, nn, nn, nn) : k.tri(a, d, b, cc, m, nn, nn, nn); };
  for (const t of THREE.ShapeUtils.triangulateShape(P, Q)) put(...t.map((i) => V(k, all[i])), c, mat, n);
  for (const q of holes) { if (q.open) continue; const mid = q.p.reduce((s, p) => s.map((w, i) => w + p[i] / q.p.length), [0, 0, 0]), down = q.p.map((p) => sub(mix(p, mid, q.taper ?? .5), f.n.map((w) => w * q.d))); q.p.forEach((a, i) => { const j = (i + 1) % q.p.length, b = q.p[j], nn = V(k, unit(sub(mid, mix(a, b, .5)))); put(V(k, a), V(k, b), V(k, down[j]), k.c('cer2'), DK, nn); put(V(k, a), V(k, down[j]), V(k, down[i]), k.c('cer2'), DK, nn); });
    for (let i = 1; i + 1 < down.length; i++) put(V(k, down[0]), V(k, down[i]), V(k, down[i + 1]), k.c('line'), M.glow, n); } }
// a slit: a long, thin opening from a to b on a face, w half width
const slitOn = (f, a, b, w, d = w * 3) => { const u = unit(sub(b, a)), s = cross(f.n, u), l = hypot(...sub(b, a)), t = min(w * 6, l * .2), at = (e, q) => a.map((v, i) => v + u[i] * e + s[i] * q); return { p: [at(0, 0), at(t, w), at(l - t, w), at(l, 0), at(l - t, -w), at(t, -w)], d }; };
// a place on a face: y, and t from one border (0) to the other (1) at that height
const across = (f, y, t) => { const c = []; f.p.forEach((a, i) => { const b = f.p[(i + 1) % f.p.length]; if ((a[1] - y) * (b[1] - y) < 0) c.push(mix(a, b, (y - a[1]) / (b[1] - a[1]))); }); if (c.length < 2) return null; c.sort((a, b) => a[2] - b[2] || a[0] - b[0]); return mix(c[0], c[1], t); };
const column = (f, y0, y1, t0, t1, w, d) => { const a = across(f, y0, t0), b = across(f, y1, t1); return a && b ? slitOn(f, a, b, w, d) : null; };
const place = (k, p, ry, ship, gap, more = {}) => { const q = V(k, p).applyMatrix4(k.m), x = new k.V(1, 0, 0).transformDirection(k.m), a = Math.atan2(-x.z, x.x) + ry; (k.info.seats ??= []).push({ p: q.toArray(), ry: a, ship, gap, ...more }); };
// machine bodies that hold on to a face in ordered rows, 3.4 m each, all turned the same way. a: first place on the face, n: normal of the face, u: direction of the row
const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const rowOf = (k, THREE, a, n, u, count, step, s = 1) => { u = unit(u); const w = cross(u, n); for (let i = 0; i < count; i++) { k.st.push(k.m.clone()); k.m.multiply(new THREE.Matrix4().makeBasis(V(k, u), V(k, n), V(k, w)).setPosition(...a.map((v, j) => v + u[j] * step * i + n[j] * 1.1 * s))).multiply(new THREE.Matrix4().makeScale(s, s, s));
  k.loft([[-1, .45, .28], [1, .4, .22]], SQ, 'body', BODY); for (const e of [-1, 1]) for (const g of [-.8, .8]) { k.strut([g, 0, e * .4], [g * 1.4, .35, e * 1.1], .13, 'body2', BODY, 3); k.strut([g * 1.4, .35, e * 1.1], [g * 1.6, -1.15, e * 1.3], .1, 'body2', BODY, 3); } k.m = k.st.pop(); } };

// the outlines of the ships from the front, right half: [side, height] from the upper tip to the lower tip. dock-cng.js uses them too, and dock-cng-fit.mjs compares them with the real ships
export const OUT = { ship1: [[0, 160], [28.1, 0], [0, -160]], ship2: [[0, 300], [182.2, 0], [0, -300]], ship3: [[0, 957], [409, 328], [434, 284], [439, 250], [429, 225], [397, 175], [332, 75], [306, 25], [293, -25], [296, -75], [314, -125], [345, -175], [402, -250], [438, -300], [452, -337], [444, -375], [427, -400], [0, -958]],
  ship4: [[0, 1912], [38, 1767], [81, 1494], [128, 1220], [210, 946], [265, 809], [329, 672], [406, 535], [489, 398], [506, 285], [502, 250], [443, 125], [398, 70], [372, 20], [368, -40], [398, -149], [500, -286], [527, -390], [527, -423], [514, -560], [0, -3308]], heavy: [[0, 553], [118, 262], [137, 220], [139.5, 203], [136, 174], [0, -554]] };
export const half = (ship, y) => { const P = OUT[ship]; for (let i = 1; i < P.length; i++) if (y >= P[i][1]) { const [a, b] = [P[i - 1], P[i]]; return Math.max(0, a[0] + (b[0] - a[0]) * (a[1] - y) / (a[1] - b[1])); } return 0; };
export const make = (THREE) => {
  // ---- 1. a curtain of blades. All blades are fused at the waist, and each tall blade is a knife to the front. Where a blade is short, the place above it is for a ship: then the row is complete
  const curtain = (k) => { // [middle, half width, lower tip, waist, upper tip, depth]
    const B = [[-2330, 180, -2100, 300, 4000, 280], [-2070, 195, -3900, -1500, 4300, 330], [-1735, 225, -2300, 500, 3300, 380], [-1370, 265, -5200, -900, 6700, 470], [-1000, 215, -4100, -2100, -300, 400], [-640, 275, -6100, -300, 8300, 520], [-250, 230, -3300, 700, 5200, 430], [120, 260, -5000, -1700, 7000, 480], [560, 300, -4300, -2500, -900, 430], [1015, 300, -3300, -1700, -350, 430], [1470, 280, -6500, -700, 7600, 510], [1850, 220, -2500, 600, 4100, 400], [2170, 195, -4300, -1300, 5000, 340], [2440, 240, -4700, -700, 6300, 430],
      [-2800, 200, -4300, -900, 4400, 350], [-2565, 170, -3000, -1300, 300, 300], [2770, 260, -5200, -2300, -900, 400], [3110, 260, -6200, -2900, -1500, 420], [3450, 250, -5000, -2200, -800, 400], [3790, 290, -5600, -900, 7300, 520]].map(([x, ...q]) => [x - 500, ...q]), R = 6500;
    const W = (b, y) => b[1] * max(0, y > b[3] ? (b[4] - y) / (b[4] - b[3]) : (y - b[2]) / (b[3] - b[2]));
    for (const [i, b] of B.entries()) { const a = b[0] / R; k.at(R - R * cos(a), 0, R * sin(a), (q) => { const S = diamond(b[2], b[3], b[4], b[1], b[5], b[5] * .8); folds(q, S, 2.6); for (const f of S) { const hs = [], up = f.p.some((p) => p[1] === b[4]), H = b[4] - b[3];
        if (f.tag === 'front' && up && H > 3000) hs.push(column(f, b[3] + H * .06, b[3] + H * (.62 + .05 * (i % 3)), f.n[2] > 0 ? .06 : .94, f.n[2] > 0 ? .1 : .9, 4, 16)); if (f.tag === 'back' && up && H > 3000) hs.push(column(f, b[3] + H * .05, b[3] + H * .7, .5, .5, 9, 34)); if (f.tag === 'back' && !up && b[2] < -3400) hs.push(column(f, b[3] - 1500, b[3] - 200, .5, .5, 9, 34)); if (f.tag === 'front' && up && [3, 5, 7, 10].includes(i)) { const y = i > 5 ? 900 : 1900, c = across(f, y, f.n[2] > 0 ? .9 : .1), e = across(f, y + 400, f.n[2] > 0 ? .9 : .1); rowOf(q, THREE, c, f.n, sub(e, c), 26, 15, 1.4); } plane(q, THREE, f, f.tag === 'front' ? FRONT : BACK, hs.filter(Boolean)); } }, 0, a); }
    // a seat is where the free width between two tall blades is the width of the ship and a few metres
    const seat = (l, r, ship, w, gap) => { const low = { ship3: 337, ship4: 423, heavy: -203 }[ship] || 0; // the widest corner of the ship is lower than its middle
      const L = B[l], Q = B[r]; let lo = max(L[3], Q[3]), hi = min(L[4], Q[4]); for (let i = 0; i < 40; i++) { const y = (lo + hi) / 2, free = 2 * R * sin((Q[0] - L[0]) / R / 2) - (W(L, y) + W(Q, y)) * cos((Q[0] - L[0]) / R / 2); free < w + gap * 2 ? lo = y : hi = y; } const m = (L[0] + W(L, lo) + Q[0] - W(Q, lo)) / 2 / R; place(k, [R - R * cos(m), lo + low, R * sin(m)], m, ship, gap); return lo; };
    for (const q of [[3, 5, 'ship2', 366, 9], [7, 10, 'ship3', 904, 12], [6, 7, 'ship1', 57, 6], [11, 12, 'ship1', 57, 6], [1, 2, 'ship1', 57, 6], [14, 0, 'heavy', 276, 9], [13, 19, 'ship4', 1052, 14]]) seat(...q);
    k.mod('bridge', 'First mind store', 60, -1000, -1140, 200); k.marks.bridge = [60, -1000, -1140]; k.mod('reactor', 'Reactor', 200, -1200, 970, 200); k.marks.reactor = [200, -1200, 970]; };

  // ---- 2. one kite, split from the top. The two halves do not have the same height: the side that wins stands higher. The split is wide for cruisers above and narrow for escorts below
  const split = (k) => { const Y0 = -6200, YM = 900, w = 1120, G = 192, g = 35, YS = -600, YE = -4100;
    for (const e of [1, -1]) { const top = e > 0 ? 6300 : 5250; let S = diamond(Y0, YM, top, w, 1240, 1000); S = cut(S, [0, 0, -e], 0, 'mid');
      // upper part, lower part and foot: each is cut back from the middle by its own width
      const bits = [[cut(cut(S, [0, -1, 0], -YS, 'step'), [0, 0, -e], -G, 'wall'), G, YS, top], [cut(cut(cut(S, [0, 1, 0], YS, 'no'), [0, -1, 0], -YE, 'no'), [0, 0, -e], -g, 'wall'), g, YE, YS], [cut(S, [0, 1, 0], YE, 'foot'), 0, Y0, YE]];
      for (const [T, half, y0, y1] of bits) { if (half) folds(k, T.filter((f) => f.tag !== 'no' && f.tag !== 'mid'), 2.8, [YS, YE]); for (const f of T) { if (f.tag === 'no' || f.tag === 'mid') continue; const hs = [];
          if (f.tag === 'wall') { const xs = half === G ? [-330, -110, 110, 330] : [-160, 0, 160]; for (const x of xs) { const h = y1 - y0, a = y0 + h * .05, b = y0 + h * (half === G ? .6 : .93); hs.push(slitOn(f, [x, a, e * half], [x * .7, b, e * half], abs(x) > 200 ? 5 : 8, 30)); } }
          if (half === G && f.tag === 'wall') for (const y of [2350, 900]) for (const x of [-170, 220]) rowOf(k, THREE, [x, y - 190, e * half], [0, 0, -e], [0, 1, 0], 26, 15, 1.4); if (f.tag === 'back' && half) hs.push(column(f, max(y0, -3800) + 250, y0 + (y1 - y0) * .72, .5, .5, 11, 40)); plane(k, THREE, f, f.tag === 'front' ? FRONT : f.tag === 'back' ? BACK : WALL, hs.filter(Boolean), f.tag === 'wall' || f.tag === 'step' || f.tag === 'foot' ? 'hull3' : 'hull'); } } }
    for (const y of [2350, 900]) place(k, [0, y, 0], 0, 'ship2', 9); for (const [x, y] of [[60, -1500], [60, -2300], [60, -3100]]) place(k, [x, y, 0], 0, 'ship1', 6);
    k.mod('bridge', 'Mind store', 300, 900, 900, 300); k.marks.bridge = [300, 900, 900]; k.mod('reactor', 'Reactor', 0, -4700, 0, 260); k.marks.reactor = [0, -4700, 0]; };

  // ---- 3. one blade, 14 km tall and thin like a sheet. Each opening has the outline of one ship and a few metres of air. An empty seat shows the stars, a full seat closes the wall
  const outline = (ship, gap) => { const P = OUT[ship], full = [...P, ...P.slice(1, -1).reverse().map(([z, y]) => [-z, y])], n = full.length; return full.map((p, i) => { const a = full[(i + n - 1) % n], b = full[(i + 1) % n], N = (u, v) => { const d = [v[0] - u[0], v[1] - u[1]], l = hypot(...d); return [-d[1] / l, d[0] / l]; }, n1 = N(a, p), n2 = N(p, b), s = 1 / (1 + n1[0] * n2[0] + n1[1] * n2[1]); return [p[0] + (n1[0] + n2[0]) * s * gap, p[1] + (n1[1] + n2[1]) * s * gap]; }); };
  const sheet = (k) => { const Y0 = -9000, YM = 1500, Y1 = 5000, w = 1150, T = 280, S = diamond(Y0, YM, Y1, w, T, T), GAP = { ship1: 6, ship2: 9, ship3: 12, heavy: 9 }, end = (y) => (y > YM ? (y - YM) / (Y1 - YM) : (YM - y) / (YM - Y0)), D = (y, z) => T * (1 - end(y) - abs(z) / w);
    // the seats stand on the middle line, from the largest to the smallest. So each face of the blade has its half of each outline in its inner border
    const seats = [['ship2', 1900], ['ship1', 2440], ['ship1', 2820], ['ship3', 330], ['ship2', -1010], ['heavy', -1920], ['ship2', -2840], ['ship1', -3360], ['ship1', -3740], ['ship1', -4120], ['ship1', -4500], ['ship1', -4880]].map(([ship, y]) => ({ ship, z: 0, y, p: outline(ship, GAP[ship]).map(([a, b]) => [y + b, a]) }));
    folds(k, S.map((f) => ({ p: [f.p.find((p) => p[2]), f.p.find((p) => !p[0] && !p[2])] })), 3.4); // the outer border only
    for (const f of S) { const s = f.tag === 'front' ? 1 : -1, side = f.n[2] > 0 ? 1 : -1, up = f.n[1] > 0, own = seats.filter((q) => q.y > YM === up).sort((a, b) => (up ? a.y - b.y : b.y - a.y)), P = [[0, YM, side * w], [s * T, YM, 0]];
      for (const q of own) { const half = q.p.filter(([, z]) => z * side > -1e-6).sort((a, b) => (up ? a[0] - b[0] : b[0] - a[0])); P.push(...half.map(([y, z]) => [s * D(y, z), y, z])); } P.push([0, up ? Y1 : Y0, 0]);
      for (let i = 1; i + 1 < P.length; i++) if (abs(P[i][2]) < 1 && abs(P[i + 1][2]) < 1) k.strut(P[i], P[i + 1], 2.6, 'edge', EDGE, 4);
      plane(k, THREE, { ...f, p: P }, s > 0 ? FRONT : BACK, s < 0 ? [up ? column(f, YM + 300, YM + 1500, side > 0 ? .7 : .3, side > 0 ? .7 : .3, 9, 26) : column(f, -6800, 900, side > 0 ? .72 : .28, side > 0 ? .72 : .28, 9, 26)].filter(Boolean) : []); }
    // the walls of a seat: dark, with one line of light all the way round in the middle of the depth
    for (const q of seats) { const n = q.p.length, mid = [q.y, q.z]; q.p.forEach((a, i) => { const b = q.p[(i + 1) % n], nn = V(k, unit([0, mid[0] - (a[0] + b[0]) / 2, mid[1] - (a[1] + b[1]) / 2])); for (const [u, v, col, m] of [[1, .05, 'hull3', WALL], [.05, -.05, 'line', M.glow], [-.05, -1, 'hull3', WALL]]) { const P = [[a, u], [b, u], [b, v], [a, v]].map(([p, t]) => new k.V(t * D(...p), p[0], p[1])), g = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).dot(nn) > 0; k.tri(P[0], P[g ? 1 : 2], P[g ? 2 : 1], k.c(col), m); k.tri(P[0], P[g ? 2 : 3], P[g ? 3 : 2], k.c(col), m); } const l = hypot(b[0] - a[0], b[1] - a[1]), at = mix(a, b, .12), c = min(18, Math.floor(l * .76 / 14)); if (l > 200) rowOf(k, THREE, [D(...a) * .5, at[0], at[1]], [0, nn.y, nn.z], [(D(...b) - D(...a)) * .5, b[0] - a[0], b[1] - a[1]], c, 14, 1.4); }); place(k, [0, q.y, 0], 0, q.ship, GAP[q.ship]); }
    k.mod('bridge', 'Mind store', 0, 1500, 0, 200); k.marks.bridge = [0, 1500, 0]; k.mod('reactor', 'Reactor', 0, -4200, 0, 160); k.marks.reactor = [0, -4200, 0]; };
  // ---- 4. the outpost: a needle that is broken in the middle. The two ends hold the ship like the setting of a stone, and the ship completes the line. A bow behind it joins the halves and carries the messages past an empty place
  const relay = (k) => { const Y1 = 1500, Y0 = -2100, w = 150, T = 160, O = outline('ship2', 9), top = O[0][1], side = Math.max(...O.map((p) => p[0]));
    for (const e of [1, -1]) { const Y = e > 0 ? Y1 : -Y0, y = (side - w) / (side / top - w / Y), z = w * (1 - y / Y), D = (v) => T * (1 - v / Y), tip = [0, e * Y, 0], S = [];
      for (const s of [1, -1]) for (const q of [1, -1]) { const f = facet([[s * D(top), e * top, 0], [0, e * y, q * z], tip], [0, e * (Y + top) / 2, 0], s > 0 ? 'front' : 'back'); S.push(f); plane(k, THREE, f, s > 0 ? FRONT : BACK, [s > 0 ? column(f, e * (top + 60), e * Y * .72, q > 0 ? .3 : .7, q > 0 ? .3 : .7, 1.6, 7) : null].filter(Boolean)); }
      folds(k, S, 1.6); for (const q of [1, -1]) for (const [u, v, col, m] of [[1, .1, 'hull3', WALL], [.1, -.1, 'line', M.glow], [-.1, -1, 'hull3', WALL]]) { const P = [new k.V(u * D(top), e * top, 0), new k.V(v * D(top), e * top, 0), new k.V(0, e * y, q * z)], g = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).y * e < 0; k.tri(P[0], P[g ? 1 : 2], P[g ? 2 : 1], k.c(col), m); }
    }
    const R = [[-440, 0, 0], [-530, 0, 44], [-640, 0, 0], [-530, 0, -44]], bow = []; for (const t of [[-8, 1050, 0], [-8, -1350, 0]]) for (let i = 0; i < 4; i++) bow.push(facet([R[i], R[(i + 1) % 4], t], [-530, 0, 0], 'back')); folds(k, bow, 1.6); for (const f of bow) plane(k, THREE, f, BACK, [f.n[0] < 0 ? column(f, Math.sign(f.p.at(-1)[1] + f.p[0][1] + f.p[1][1]) * 90, Math.sign(f.p.at(-1)[1] + f.p[0][1] + f.p[1][1]) * 700, .5, .5, 2.4, 9) : null].filter(Boolean));
    place(k, [0, 0, 0], 0, 'ship2', 9, { slit: { y: [165, 245], z: .9, w: 2.4 } }); k.mod('bridge', 'Mind store', 0, 700, 0, 60); k.marks.bridge = [0, 700, 0]; k.mod('reactor', 'Reactor', 0, -900, 0, 60); k.marks.reactor = [0, -900, 0]; };
  return { curtain, split, sheet, relay };
};
import * as THREE from 'three';
const S = make(THREE);
export const models = { P: {
  station1: ['Standing Committee', 'Station: twenty fused blades. A ship takes the place of a missing one. 14,800 m tall', S.curtain],
  station2: ['Ayes and Noes', 'Station: one kite, split from the top. Ships stand between the halves. 11,600 m tall', S.split],
  station3: ['Vacant Seat', 'Station: one thin blade. Each opening has the outline of one ship. 14,000 m tall', S.sheet],
  station4: ['Point of Information', 'Outpost: a relay for minds and messages. A needle, broken in the middle; a ship completes it. 3,600 m tall', S.relay],
} };

// ---- the surface: the mineral of the ships, and over it the structure of something much larger. Tall strips in three sizes; the small ones only show near by, so the eye can read the distance. A few joints carry light
const STRIPS = `if(face){vec3 hN=normalize(vON);vec3 hT=normalize(vec3(hN.z,0.,-hN.x)+vec3(1e-5,0.,0.));vec2 g0=vec2(dot(vO,hT),vO.y);float w0=length(fwidth(g0))*.7;
 for(int i=0;i<3;i++){float a=i==0?186.:i==1?46.5:11.6,b=i==0?4300.:i==1?2900.:1300.;vec2 q=g0/vec2(a,b);q.y+=h12(vec2(floor(q.x),float(i)+3.))*7.;vec2 c=floor(q),f=fract(q);float r=h12(c+float(i)*19.),see=clamp(1.3-w0/a*4.,0.,1.);if(see<=0.)continue;
  vec2 e=min(f,1.-f)*vec2(a,b);float lw=i==0?1.1:i==1?.5:.16,ln=max(1.-smoothstep(lw,lw+w0,e.x),1.-smoothstep(lw,lw+w0,e.y))*min(1.,lw*1.6/w0+.12)*see;
  gA*=1.+(r-.5)*(i==0?.08:i==1?.05:.03)*see;gR=clamp(gR+(r-.5)*(i==0?.10:.09)*see,.08,1.);gE*=1.+(r-.5)*(i==0?.14:.07)*see;gA*=1.-ln*(i==0?.42:.3);gE*=1.-ln*(i==0?.42:.3);gR=max(gR,.4);
  if(i<2){float on=step(i==0?.93:.988,h12(vec2(c.x,c.y+31.)+float(i)));float x=min(f.x,1.-f.x)*a,l=(f.x<.5?1.:0.)*(1.-smoothstep(.9,.9+w0,x))*min(1.,1.4/w0+.1)*smoothstep(0.,.06,f.y)*smoothstep(1.,.94,f.y);gE+=vec3(1.,.86,.62)*on*l*2.6;} } }`;
export function dress(T, G) { const r = shipDress(T, G), done = new Set(); G.traverse((o) => { const m = o.material; if (!m?.userData?.u || done.has(m)) return; done.add(m); const was = m.onBeforeCompile; m.onBeforeCompile = (s) => { was(s); s.fragmentShader = s.fragmentShader.replace('\n if(vMat.z>0.){gE+=', STRIPS + '\n if(vMat.z>0.){gE+='); }; m.customProgramCacheKey = () => 'burn-cng-station'; }); return r; }
