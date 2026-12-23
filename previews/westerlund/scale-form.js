// No More Beyond: arrow hulls with three corners, closed by ceramic scales that overlap to the rear.
// Three corners: a small crew turns one edge to the enemy, and then two steep faces take the fire. A hit slides off and takes one scale.
// The scales are the scale shield, parked on the hull. White from ahead; from behind, violet light shows in the joints. The rear scales lift: their back side is the radiator, and it looks away from the enemy.
import { M } from './kit.js';
const sect = (S) => (x) => { let i = 0; while (i < S.length - 2 && x > S[i + 1][0]) i++; const a = S[i], b = S[i + 1], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return [1, 2, 3, 4].map((q) => (a[q] || 0) + ((b[q] || 0) - (a[q] || 0)) * t); };
const C = 1.75, T = (2 - C) * Math.tan(Math.PI / 6), S3 = Math.sqrt(3) / 2;
const UX = S3 * C + T / 2, UY = S3 * T - C / 2, LX = S3 * C - T / 2;
// sections for an inner radius of 1, [z, y]. TRI faces: 0 top edge, 1 port, 2 port edge, 3 belly, 4 starboard edge, 5 starboard. HALF (starboard side of a split bow): 0 top edge, 1 inner wall, 2 belly, 3 edge, 4 starboard
export const TRI = [[T, C], [-T, C], [-UX, UY], [-LX, -1], [LX, -1], [UX, UY]], HALF = [[T, C], [0, C], [0, -1], [LX, -1], [UX, UY]];
export const CER = [.36, .06, 0, 1], NEV = [.7, 0, .55, 0], GRN = [.24, .7, 0, 4];
const WHITE = ['hull', 'hull', 'hull', '#d2d2cc', '#bdbeb9', '#b2b3af', '#a4a6a3'];
// S: list of [x, r, zOffset, h, y]. h: another size for the height, for a flat or a deep hull. y: how far the middle lies above the axis
export const secs = (S) => S.map(([x, r, z = 0, h = r, y = 0]) => [x, r, h, y, z]);
export const surf = (S, P) => { const s = sect(secs(S)); return (k, j, x, v, off = 0) => { const [w, h, y, z] = s(x), a = P[j], b = P[(j + 1) % P.length], dz = (b[0] - a[0]) * w, dy = (b[1] - a[1]) * h, l = Math.hypot(dz, dy) || 1; return new k.V(x, y + (a[1] + (b[1] - a[1]) * v) * h - dz / l * off, z + (a[0] + (b[0] - a[0]) * v) * w + dy / l * off); }; };
export const wide = (S, P, j, x) => { const [w, h] = sect(secs(S))(x), a = P[j], b = P[(j + 1) % P.length]; return Math.hypot((b[0] - a[0]) * w, (b[1] - a[1]) * h); };
// a triangle whose front looks along n
const face = (k, a, b, c, n, col, mat) => { const m = b.clone().sub(a).cross(c.clone().sub(a)); m.dot(n) < 0 ? k.tri(a, c, b, col, mat) : k.tri(a, b, c, col, mat); };
// One scale: front edge under the row ahead, a low ridge, two cut rear edges that meet in a point. 8 triangles. lift: how far the point stands off (radiator)
// A blade is a long scale. len: its length in rows, cut: where the rear edges start, tip: the place of the point across the face, keel: height of the ridge
const scale = (k, f, j, xf, d, v0, v1, vm, t, o) => {
  const L = d * (o.len || 1.62), xs = xf - d * (o.cut || 1.02), vt = o.tip ?? vm, xt = xf - L, up = o.lift || 0, h = (x) => t * (.25 + .95 * (xf - x) / L) + up * (xf - x) / L, th = t * .8, col = k.c(o.col), rim = k.c('nev'), p = (x, v, q = 0) => f(k, j, x, v, h(x) + q);
  const A = p(xf, v0), B = p(xf, v1), Mf = p(xf, vm, t * (o.keel || .45)), R0 = p(xs, v0), R1 = p(xs, v1), Z = p(xt, vt, t * .15), n = f(k, j, xf, vm, 1).sub(f(k, j, xf, vm, 0)), back = new k.V(-1, 0, 0);
  face(k, A, Mf, R0, n, col, o.mat); face(k, Mf, Z, R0, n, col, o.mat); face(k, Mf, B, R1, n, col, o.mat); face(k, Mf, R1, Z, n, col, o.mat);
  const dn = n.clone().multiplyScalar(-th), r0 = R0.clone().add(dn), r1 = R1.clone().add(dn), z = Z.clone().add(dn), g = [1, 0, (o.glow || 0) * .7, 0];
  if (!up) { const c = o.glow ? rim : k.c('dark'), m = o.glow ? g : M.dark; face(k, R0, Z, z, back, c, m); face(k, R0, z, r0, back, c, m); face(k, Z, R1, r1, back, c, m); face(k, Z, r1, z, back, c, m); return; }
  // lifted: the back side is a black sheet, dull amber at the root as on all fleets (panels.js). It is a real plate, so it closes the edge too
  const q = (a, b, u) => a.clone().lerp(b, u), a = f(k, j, xf - d * .12, v0, 0), b = f(k, j, xf - d * .12, v1, 0), nn = n.clone().negate().add(back), rad = k.c('#17121f'), e0 = q(a, r0, .3), e1 = q(b, r1, .3);
  face(k, a, b, e1, nn, k.c('#7a5526'), [.85, 0, .16, 0]); face(k, a, e1, e0, nn, k.c('#7a5526'), [.85, 0, .16, 0]); face(k, e0, e1, r1, nn, rad, M.plain); face(k, e0, r1, r0, nn, rad, M.plain); face(k, r0, r1, z, nn, rad, M.plain);
  for (const [p, q, u] of [[R0, Z, z], [R0, z, r0], [Z, R1, r1], [Z, r1, z]]) face(k, p, q, u, back, col, o.mat); };
// sweep: how far the points of a row lean to the corners of the face. cols: the borders of the scales in each row, when they are not equal.
// Rows of scales on face j from x1 back to x0. o.d row length, o.w width, o.t thickness, o.mask [[xa, xb, va, vb]] places to leave free, o.tone(x, v) => { col, mat } or null, o.glow
export const scales = (k, S, P, j, x0, x1, o) => { const f = surf(S, P), mix = o.white || WHITE; let i = 0; for (let xf = x1; xf - o.d * .8 > x0; xf -= o.d * (o.step || 1), i++) { const W = wide(S, P, j, xf - o.d * .5), n = o.cols ? o.cols.length - 1 : Math.max(1, Math.round(W / o.w)), odd = i % 2 && n > 1 && !o.cols, g = Math.min(.08, o.t * .35 / W);
  if (o.rib) { const a = f(k, j, xf - o.d * .1, 0, -o.t * .6), b = f(k, j, xf - o.d * .1, 1, -o.t * .6); k.strut(a.toArray(), b.toArray(), o.t * .9, 'hull2', M.bare, 4); }
  for (let c = odd ? -1 : 0; c < n; c++) { const m = c + (odd ? .5 : 0), at = (u) => (o.cols ? o.cols[u] : u / n), v0 = Math.max(0, at(m)) + g, v1 = Math.min(1, at(m + 1)) - g, vm = o.cols ? (v0 + v1) / 2 : Math.min(1 - g, Math.max(g, (m + .5) / n)); if (v1 - v0 < g) continue;
    const xm = xf - o.d * .6; if (o.mask?.some(([a, b, u, w]) => xf < b && xf - o.d * 1.62 > a && v0 > u && v1 < w)) continue;
    const s = o.tone?.(xm, vm, k.r()) || {}; scale(k, f, j, xf, o.d, v0, v1, vm, o.t, { col: s.col || mix[Math.floor(k.r() * mix.length)], mat: s.mat || o.mat || CER, glow: s.glow ?? o.glow, lift: o.lift, len: o.len, cut: o.cut, keel: o.keel, tip: o.sweep && vm + (vm - .5) * o.sweep }); } } };
// Plates that fold over a corner, one behind the other. e: the narrow edge face, a and b: the faces before and after it, u: how far each plate reaches over them
export const ridge = (k, S, P, e, x0, x1, o) => { const f = surf(S, P), N = P.length, a = (e + N - 1) % N, b = (e + 1) % N, col0 = k.c('hull'), col1 = k.c('#d6d6d0'), dark = k.c('dark'), t = o.t; let i = 0;
  for (let xf = x1; xf - o.d * .6 > x0; xf -= o.d, i++) { const L = o.d * 1.45, xs = xf - o.d * .95, xt = Math.max(xf - L, x0 - o.d * .8), h = (x) => t * (.8 + 1.1 * (xf - x) / L), c = i % 2 ? col1 : col0, ra = o.half === 1 ? 0 : Math.min(.3, o.w / wide(S, P, a, xf)), rb = Math.min(.3, o.w / wide(S, P, b, xf)), A = (x, q = 0) => (o.half ? f(k, e, x, 1, q ? 0 : 0) : f(k, a, x, 1 - ra, h(x) - q)), B = (x, q = 0) => f(k, b, x, rb, h(x) - q), Bh = (x, q = 0) => f(k, a, x, 1 - Math.min(.3, o.w / wide(S, P, a, xf)), h(x) - q), Q = (x, q = 0) => f(k, e, x, .5, h(x) * 1.1 - q);
    const [l0, l1, m0, r0, r1] = o.half ? [f(k, e, xf, 1, h(xf)), f(k, e, xs, 1, h(xs)), Q(xf), Bh(xf), Bh(xs)] : [A(xf), A(xs), Q(xf), B(xf), B(xs)], z = Q(xt), n = f(k, e, xf, .5, 1).sub(f(k, e, xf, .5, 0)), out = (p) => p.clone().sub(f(k, e, p.x, .5, -o.w * 2)), dn = n.clone().multiplyScalar(-t * 1.2), bk = new k.V(-1, 0, 0);
    face(k, l0, m0, l1, out(l0), c, CER); face(k, m0, z, l1, out(m0), c, CER); face(k, m0, r0, r1, out(r0), c, CER); face(k, m0, r1, z, out(m0), c, CER);
    for (const [p, q] of [[l1, z], [z, r1]]) { const u = p.clone().add(dn), v = q.clone().add(dn); face(k, p, q, v, bk, dark, M.dark); face(k, p, v, u, bk, dark, M.dark); } } };
// something that sits flush on face j and leans with it in both directions
export const seat = (k, S, P, j, x, v, fn, off = 0) => { const f = surf(S, P), p = f(k, j, x, v, off), a = P[j], b = P[(j + 1) % P.length], s = sect(secs(S)), e = 1e-2 * Math.abs(S.at(-1)[0] - S[0][0]), even = !S.some((q) => q[3] !== undefined); if (even) { const sl = (s(x + e)[0] - s(x - e)[0]) / (2 * e); return k.at(p.x, p.y, p.z, fn, Math.atan2(b[1] - a[1], -(b[0] - a[0])), 0, Math.atan(sl)); }
  const [w, h] = s(x), dy = (b[1] - a[1]) * h, dz = (b[0] - a[0]) * w, l = Math.hypot(dy, dz), t = f(k, j, x + e, v).sub(f(k, j, x - e, v)); return k.at(p.x, p.y, p.z, fn, Math.atan2(dy, -dz), 0, Math.atan((t.y * -dz + t.z * dy) / l / t.x)); };
export const hull = (k, S, P) => k.loft(secs(S), P, 'dark', M.dark, { smooth: false });
// A part of a Xenoform machine: splinters that follow one twist. No edge of it is parallel to the ship. L long, R thick
const FIVE = [[1, .2], [.3, 1], [-.8, .7], [-1, -.5], [.2, -1]];
export const shard = (k, L, R) => { k.loft([[-L * .5, R * .06, R * .1, R * .3, 0, -.5], [-L * .3, R * .46, R * .6, R * .1, 0, -.2], [-L * .02, R * .62, R * .9, 0, 0, .1], [L * .26, R * .4, R * .5, -R * .1, R * .1, .5], [L * .54, R * .03, R * .05, -R * .2, R * .3, .9]], FIVE, '#5f4b85', GRN, { smooth: false });
  for (const [i, [a, b, w]] of [[-.42, .3, .5], [-.2, .46, .44], [-.5, .12, .4], [-.1, .38, .36]].entries()) k.at(0, 0, 0, (q) => q.loft([[L * a, R * .05, R * .04, R * .95, 0], [L * (a * .55 + b * .45), R * w * .5, R * .1, R * .82, 0, .3], [L * b, R * .03, R * .03, R * 1.25, 0, .6]], FIVE, i % 2 ? '#3a8f92' : '#8a72b8', GRN, { smooth: false }), .5 + i * 1.571); };
// the human side of it: a white jaw of three arms with bolts, and hazard paint on each arm. Rin: grip, Rout: where the arm meets the frame
export const jaw = (k, x, Rin, Rout, w, a0 = 0, n = 3) => k.radial(n, (q) => { q.loft([[x - w * .5, w * .5, (Rout - Rin) / 2, (Rout + Rin) / 2], [x + w * .5, w * .5, (Rout - Rin) / 2, (Rout + Rin) / 2]], [[.9, 1], [-.9, 1], [-.5, -1], [.5, -1]], 'hull', CER); q.box(x, Rin + w * .16, 0, w * 1.5, w * .4, w * 1.3, 'hull2', M.bare); q.box(x, Rin + (Rout - Rin) * .62, 0, w * 1.06, w * .3, w * .98, 'trim', M.haz, { bevel: .01 }); for (const e of [-.5, .5]) q.box(x + e * w, Rin + w * .4, 0, w * .2, w * .2, w * .8, 'dark', M.bare, { bevel: .01 }); q.box(x, Rin - w * .06, 0, w * .5, w * .1, w * 1.1, 'nev', [1, 0, .6, 0], { bevel: .001 }); }, a0);
// A trailing point on +y: the corner of the hull goes on behind the shoulder at full depth and runs out to a point. The drives lie between the points, so nothing hot shows from the side.
// Y: the outer edge as [[x, y], [x, y]], a straight line. L: plates one behind the other, [front, rear, depth at the root]. e: half width of the edge, t: thickness of a plate
const CORNER = [[.2, 0], [-.2, 0], [-1, -1], [-.3, -1.3], [.3, -1.3], [1, -1]];
export const point = (k, [[xa, ya], [xb, yb]], L, e, t, mat = [.42, .06, 0, 0]) => { const y = (x) => ya + (yb - ya) * (xa - x) / (xa - xb); for (const [i, [x1, x0, h]] of L.entries()) k.loft([[0, .02, .02], [.42, .6, .62], [.72, .94, .92], [.9, 1, 1], [1, .9, .9]].map(([u, w, d]) => { const x = x0 + (x1 - x0) * u; return [x, (e + h * .577) * w + t * .5, h * d, y(x) + t * (u === 1 ? -1 : 1.1 - u)]; }), CORNER, i % 2 ? '#c6c7c2' : 'hull', mat, { smooth: false }); return y; };
// white point of a half bow
export const beak = (k, S, P, x0, t) => { const s = sect(secs(S)), x1 = S.at(-1)[0], a = s(x0), b = s(x1); k.loft([[x0, a[0] + t, a[1] + t, a[2], a[3]], [x1 + t * 2, b[0] * .5, b[1] * .5, b[2], b[3]]], P, 'hull', CER, { smooth: false }); };
// the one saffron line: along the edge between the upper face and the belly
export const line = (k, S, P, e, x0, x1, off, r) => { const f = surf(S, P), X = [x0, ...S.map((q) => q[0]).filter((x) => x > x0 && x < x1), x1]; for (let i = 0; i + 1 < X.length; i++) k.strut(f(k, e, X[i], .62, off).toArray(), f(k, e, X[i + 1], .62, off).toArray(), r, 'trim', M.plain, 4); };
