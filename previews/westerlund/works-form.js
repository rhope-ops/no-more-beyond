// Parts and surface for yards of many kilometres. 1 unit = 1 metre. Used by works-yard.js.
// The ship kit (kit.js) is made for hulls of 10 to 3000 m. At 16 km its edges, its panels and its shade are too coarse, so this file has its own:
// thin struts and girders that taper, layers along an arc, ships that are cut open to their frames, one baked volume for light and shade, lights as one point cloud.
import { THREE } from './stage.js';
import { Yard } from './yard.js';
export const U = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const sect = (S) => (x) => { let i = 0; while (i < S.length - 2 && x > S[i + 1][0]) i++; const a = S[i], b = S[i + 1], t = clamp((x - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => mix(v, b[j + 1], t)); };

// ---- triangles. All points are in the space of the yard: these parts do not use the matrix of the kit
export const tri = (k, a, b, c, col, mat) => { const n = cross(sub(b, a), sub(c, a)), l = len(n); if (l < 1e-6) return; const x = n[0] / l, y = n[1] / l, z = n[2] / l; k.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); k.nor.push(x, y, z, x, y, z, x, y, z); for (let i = 0; i < 3; i++) { k.col.push(col[0], col[1], col[2]); k.mat.push(mat[0], mat[1], mat[2], mat[3]); } };
export const quad = (k, a, b, c, d, col, mat) => { tri(k, a, b, c, col, mat); tri(k, a, c, d, col, mat); };
// a closed body from rings of points. Each ring has the same number of points; the body turns its faces outward by itself
export function skin(k, rings, col, mat, o = {}) {
  const n = rings[0].length, mid = (r) => r.reduce((s, p) => add(s, p, 1 / n), [0, 0, 0]), M = rings.map(mid), C = typeof col === 'function' ? col : () => col, Q = typeof mat === 'function' ? mat : () => mat;
  const a = rings[0], ax = sub(M[1], M[0]); let s = 0; for (let j = 0; j < n; j++) s += dot(cross(sub(a[j], M[0]), sub(a[(j + 1) % n], M[0])), ax); const flip = s < 0;
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < n; j++) { if (o.skip?.(i, j)) continue; const e = (j + 1) % n, p = [rings[i][j], rings[i][e], rings[i + 1][e], rings[i + 1][j]]; flip ? quad(k, p[3], p[2], p[1], p[0], C(i, j), Q(i, j)) : quad(k, ...p, C(i, j), Q(i, j)); }
  if (!o.open) for (const [r, f] of [[rings[0], !flip], [rings.at(-1), flip]]) for (let j = 1; j + 1 < n; j++) f ? tri(k, r[0], r[j + 1], r[j], C(-1, j), Q(-1, j)) : tri(k, r[0], r[j], r[j + 1], C(-1, j), Q(-1, j));
}
// a thin strut with three sides: 6 triangles, no ends
export const strut = (k, a, b, r0, r1 = r0, col, mat, turn = 0) => { const d = unit(sub(b, a)), s = unit(cross(d, Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), t = cross(d, s), P = [0, 1, 2].map((i) => { const w = turn + i / 3 * U; return add([s[0] * Math.cos(w), s[1] * Math.cos(w), s[2] * Math.cos(w)], t, Math.sin(w)); }); for (let i = 0; i < 3; i++) { const p = P[i], q = P[(i + 1) % 3]; quad(k, add(a, p, r0), add(a, q, r0), add(b, q, r1), add(b, p, r1), col, mat); } };
// a girder with three chords from a to b. h0, h1 = its height at both ends; up = the side where the single chord runs. A triangle is stiff, a square is not
export function girder(k, a, b, up, h0, h1, n, r, col, mat, o = {}) {
  const d = unit(sub(b, a)), s = unit(cross(d, up)), v = cross(s, d), w = o.wide ?? .5, bow = o.bow || 0, at = (t, j) => { const h = mix(h0, h1, t), p = add(lerp(a, b, t), v, 4 * t * (1 - t) * bow); return j ? add(p, s, (j === 1 ? 1 : -1) * h * w) : add(p, v, h); };
  for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, q = r * mix(1, h1 / h0 * .6 + .4, t); for (let j = 0; j < 3; j++) { strut(k, at(t, j), at(u, j), q, q, col, mat); const e = (j + 1) % 3; strut(k, at(t, i % 2 ? j : e), at(u, i % 2 ? e : j), q * .6, q * .6, col, mat); } }
}
// a small body with sloped sides on a surface: p = foot, x = long way, y = outward. 10 triangles
export const chip = (k, p, x, y, l, h, w, col, mat, slope = .3) => { const z = cross(x, y), P = (i, e, s, u) => add(add(add(p, x, i * l * .5 * u), y, e), z, s * w * .5 * u); const A = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, s]) => P(i, 0, s, 1)), B = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, s]) => P(i - (i > 0 ? slope : 0), h, s, 1 - slope * .5)); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(k, A[i], B[i], B[j], A[j], col, mat); } quad(k, B[0], B[3], B[2], B[1], col, mat); };
export const ball = (k, c, r, col, mat, n = 12, m = 7) => { const P = (i, j) => { const a = Math.PI * i / m, b = U * j / n; return add(c, [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)], r); }; for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) quad(k, P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), col, mat); for (let i = k.pos.length - n * m * 18; i < k.pos.length; i += 3) { const v = unit([k.pos[i] - c[0], k.pos[i + 1] - c[1], k.pos[i + 2] - c[2]]); for (let e = 0; e < 3; e++) k.nor[i + e] = v[e]; } };
// a body that turns round the vertical line through c. S = [height, radius] from the bottom up, n sides
export const lathe = (k, c, S, n, col, mat, o = {}) => skin(k, S.map(([y, r]) => Array.from({ length: n }, (_, j) => { const a = (j + (o.turn || 0)) / n * U; return [c[0] + Math.cos(a) * r, c[1] + y, c[2] + Math.sin(a) * r]; })), col, mat, o);

// ---- a real ship of the fleet, made light for a view from a kilometre or more, and cut open to a stage of the work.
// o: small = parts below this size in metres go; stage 0 = keel and frames, 1 = finished; torn = share of the plates that is still missing on the finished part; frame = distance of the frames; primer = share of plates without the last paint
export function hull(pal, make, o = {}) {
  const k = new Yard(pal, 5); make(k); const P = [], C = [], Mt = []; for (const p of k.all) for (let i = 0; i < p.pos.length; i += 9) { P.push(p.pos.slice(i, i + 9)); C.push(p.col.slice(i, i + 3)); Mt.push(p.mat.slice(i * 4 / 3, i * 4 / 3 + 4)); }
  // pieces that hang together: each armour tile of the fleet is one piece
  const id = new Map(), up = [], root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, of = P.map((t) => { const v = [0, 3, 6].map((e) => { const key = `${Math.round(t[e] * 20)},${Math.round(t[e + 1] * 20)},${Math.round(t[e + 2] * 20)}`; let i = id.get(key); if (i === undefined) { i = up.length; id.set(key, i); up.push(i); } return i; }); up[root(v[0])] = root(v[1]); up[root(v[1])] = root(v[2]); return v[0]; });
  const parts = new Map(); P.forEach((t, i) => { const r = root(of[i]); let c = parts.get(r); if (!c) parts.set(r, c = { list: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }); c.list.push(i); for (let e = 0; e < 9; e++) { c.lo[e % 3] = Math.min(c.lo[e % 3], t[e]); c.hi[e % 3] = Math.max(c.hi[e % 3], t[e]); } });
  let lo = 1e9, hi = -1e9, ylo = 1e9, yhi = -1e9, wide = 0; for (const c of parts.values()) { lo = Math.min(lo, c.lo[0]); hi = Math.max(hi, c.hi[0]); ylo = Math.min(ylo, c.lo[1]); yhi = Math.max(yhi, c.hi[1]); wide = Math.max(wide, c.hi[2], -c.lo[2]); }
  const L = hi - lo, stage = o.stage ?? 1, X = lo + L * stage, step = o.frame || 24, out = { pos: [], nor: [], col: [], mat: [] }, r = k.r, small = o.small ?? L * .008, steel = [.115, .095, .082], prime = [[.15, .108, .09], [.175, .135, .112], [.13, .14, .132]];
  // the outline at a cut: the farthest point in each direction. Only broad pieces count, so radiators and guns do not make a frame
  const N = o.n || 32, shell = [...parts.values()].filter((c) => c.hi[1] - c.lo[1] > small * .5 && c.hi[0] - c.lo[0] > small && c.hi[1] - c.lo[1] < L * .3), mid = (ylo + yhi) / 2 * .2, squash = 2.4;
  const ring = (x) => { const R = new Float32Array(N); for (const c of shell) { if (c.lo[0] > x || c.hi[0] < x) continue; for (const i of c.list) { const t = P[i], q = []; for (let e = 0; e < 3; e++) { const a = e * 3, b = (e + 1) % 3 * 3; if ((t[a] - x) * (t[b] - x) < 0) { const u = (x - t[a]) / (t[b] - t[a]); q.push([mix(t[a + 1], t[b + 1], u), mix(t[a + 2], t[b + 2], u)]); } }
      if (q.length === 2) for (let s = 0; s <= 8; s++) { const y = (mix(q[0][0], q[1][0], s / 8) - mid) * squash, z = mix(q[0][1], q[1][1], s / 8), w = Math.round(Math.atan2(y, z) / U * N + N) % N; R[w] = Math.max(R[w], Math.hypot(y, z)); } } }
    if (Math.max(...R) < 2) return null; for (let i = 0; i < N; i++) if (!R[i]) R[i] = (R[(i + 1) % N] + R[(i + N - 1) % N]) / 2; const S = R.map((v, i) => Math.max(v * .6, Math.min(v, Math.max(R[(i + 1) % N], R[(i + N - 1) % N])))); return Array.from(S, (v, i) => { const a = i / N * U; return (q) => [x, mid + Math.sin(a) * v * q / squash, Math.cos(a) * v * q]; }); };
  const put = (t, c, m) => { tri(out, t.slice(0, 3), t.slice(3, 6), t.slice(6, 9), c, m); }, cut = (t) => { const p = [0, 3, 6].map((e) => t.slice(e, e + 3)), f = []; for (let i = 0; i < 3; i++) { const a = p[i], b = p[(i + 1) % 3]; if (a[0] <= X) f.push(a); if ((a[0] <= X) !== (b[0] <= X)) f.push(lerp(a, b, (X - a[0]) / (b[0] - a[0]))); } return f; };
  for (const c of parts.values()) { const size = Math.hypot(...c.hi.map((v, e) => v - c.lo[e])); if (size < small) continue; const tile = size < L * .2, x = (c.lo[0] + c.hi[0]) / 2, y = (c.lo[1] + c.hi[1]) / 2, z = (c.lo[2] + c.hi[2]) / 2, near = clamp((X + L * .03 - x) / (L * .5)), bare = stage < 1 || o.torn;
    // plates go on from the stern, and low before high; machines inside stand on the frames before the plates close over them
    const inside = Math.max(Math.abs(c.hi[2]), Math.abs(c.lo[2])) < wide * .5 && Math.max(Math.abs(c.hi[1]), Math.abs(c.lo[1])) < (yhi - ylo) * .3, gone = tile && (x > X + (r() - .5) * L * .1 || (o.torn && r() < o.torn * (1.5 - near) + (Math.sin(x / L * 23 + z / wide * 4) * Math.sin(y / L * 61 + x / L * 11) > .55 ? .5 : 0)));
    if (gone && !(inside && x < X + L * .28 && size > small * 2)) continue; const pr = bare && tile && r() < (o.primer ?? .6) ? prime[(r() * 3) | 0] : null;
    for (const i of c.list) { const m = Mt[i].slice(); if (bare || o.cold) m[2] *= m[2] > .3 ? .02 : 1; const col = pr || (bare && !tile ? steel : C[i]); if (tile || stage >= 1) put(P[i], col, m); else { const f = cut(P[i]); for (let e = 1; e + 1 < f.length; e++) put([...f[0], ...f[e], ...f[e + 1]], col, m); } } }
  // frames, stringers and decks where there is no plate yet. Each frame has a web and two flanges, as in a real hull
  if (stage < 1) { let last = null; const iron = [.62, .55, 0, 1], bright = [.19, .15, .125]; for (let x = Math.max(lo + 6, X - step * 2); x < hi - 5; x += step) { const R = ring(x); if (!R) { last = null; continue; } const t = step * .09, c = r() < .3 ? prime[2] : r() < .5 ? bright : prime[1];
      for (let j = 0; j < N; j++) { const a = R[j], b = R[(j + 1) % N], F = (g, q, d) => { const p = g(q); return [p[0] + d, p[1], p[2]]; }, i0 = .985, i1 = .88; quad(out, F(a, i0, -t), F(b, i0, -t), F(b, i0, t), F(a, i0, t), c, iron); quad(out, F(a, i1, t), F(b, i1, t), F(b, i1, -t), F(a, i1, -t), c, iron); quad(out, F(a, i1, -t * .4), F(b, i1, -t * .4), F(b, i0, -t * .4), F(a, i0, -t * .4), c, iron); quad(out, F(a, i0, t * .4), F(b, i0, t * .4), F(b, i1, t * .4), F(a, i1, t * .4), c, iron); if (last && j % 3 === 0) strut(out, last[j](.95), a(.95), t * .45, t * .45, c, iron); }
      if (last) for (const y of [-.5, 0, .5]) { if (r() < .25) continue; const w = (g) => { let q = null; for (let j = 0; j < N; j++) { const p = g[j](.86), d = Math.abs(p[1] - mid - y * 30); if (p[2] > 0 && (!q || d < q[0])) q = [d, p]; } return q[1]; }, a = w(last), b = w(R), A = [a, b, [b[0], b[1], -b[2]], [a[0], a[1], -a[2]]]; quad(out, ...A, steel, iron); quad(out, A[3], A[2], A[1], A[0], steel, iron); }
      last = R; } strut(out, [Math.max(lo + 6, X - step), mid - 4, 0], [hi - 14, mid - 2, 0], step * .28, step * .12, prime[0], iron); }
  return { ...out, lo, hi, L, wide, ylo, yhi };
}
// cuts a piece out of a ship between x0 and x1: a hull block, as shops build it. Its open ends show the frames
export function block(h, x0, x1) {
  const o = { pos: [], nor: [], col: [], mat: [] }, clip = (f, x, s) => { const g = []; for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length], p = (a[0] - x) * s, q = (b[0] - x) * s; if (p >= 0) g.push(a); if ((p >= 0) !== (q >= 0)) g.push(lerp(a, b, p / (p - q))); } return g; }, mid = (x0 + x1) / 2;
  for (let i = 0; i < h.pos.length; i += 9) { let f = [0, 3, 6].map((e) => h.pos.slice(i + e, i + e + 3)); if (Math.max(f[0][0], f[1][0], f[2][0]) < x0 || Math.min(f[0][0], f[1][0], f[2][0]) > x1) continue; f = clip(clip(f, x0, 1), x1, -1); for (let e = 1; e + 1 < f.length; e++) tri(o, ...[f[0], f[e], f[e + 1]].map((p) => [p[0] - mid, p[1], p[2]]), h.col.slice(i, i + 3), h.mat.slice(i * 4 / 3, i * 4 / 3 + 4)); }
  return o;
}
// puts a ship or a block into the yard: p = where its zero point goes, x = the way of the bow, y = up
export const place = (k, h, p, x, y = [0, 1, 0]) => { const z = cross(x, y), P = h.pos, N = h.nor, go = (a, i, b) => { const u = a[i], v = a[i + 1], w = a[i + 2]; for (let e = 0; e < 3; e++) b.push(x[e] * u + y[e] * v + z[e] * w); }; for (let i = 0; i < P.length; i += 3) { const n = k.pos.length; go(P, i, k.pos); for (let e = 0; e < 3; e++) k.pos[n + e] += p[e]; go(N, i, k.nor); } for (const v of h.col) k.col.push(v); for (const v of h.mat) k.mat.push(v); };

// ---- light and shade in one volume. Lamps: { p, c: color, i: strength, r: how far }. A lamp behind a wall gives no light: each ray adds up what stands in its way.
// Answer: two 3D textures. A = light (rgb) and how full the place is (a). B = the way to the light
export function bake(geos, lamps, cell = 58) {
  const box = new THREE.Box3(); for (const g of geos) box.union(g.boundingBox); box.expandByScalar(cell * 2); const s = box.getSize(new THREE.Vector3()), N = [s.x, s.y, s.z].map((v) => Math.ceil(v / cell)), n = N[0] * N[1] * N[2], lo = box.min.toArray(), at = (x, y, z) => x + N[0] * (y + N[1] * z); let full = new Float32Array(n);
  for (const g of geos) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) { const a = [p[i], p[i + 1], p[i + 2]], b = [p[i + 3] - a[0], p[i + 4] - a[1], p[i + 5] - a[2]], c = [p[i + 6] - a[0], p[i + 7] - a[1], p[i + 8] - a[2]], area = len(cross(b, c)) / 2, m = Math.min(40, Math.ceil(Math.max(len(b), len(c)) / cell * 1.3)), w = area / (m * m) / (cell * cell);
    for (let u = 0; u < m; u++) for (let v = 0; v < m - u; v++) for (let e = 0; e < (v < m - u - 1 ? 2 : 1); e++) { const f = (u + (e ? .67 : .33)) / m, h = (v + (e ? .67 : .33)) / m; full[at(...[0, 1, 2].map((q) => clamp(((a[q] + b[q] * f + c[q] * h - lo[q]) / cell) | 0, 0, N[q] - 1)))] += w; } } }
  for (let i = 0; i < n; i++) full[i] = 1 - Math.exp(-full[i] * .55); const hard = full; for (const st of [1, N[0], N[0] * N[1]]) { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = ((full[i - st] || 0) + 2 * full[i] + (full[i + st] || 0)) / 4; full = o; }
  const A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  for (const l of lamps) { const c = l.p.map((v, q) => (v - lo[q]) / cell), R = l.r / cell, a = c.map((v) => Math.max(0, Math.floor(v - R))), b = c.map((v, q) => Math.min(N[q] - 1, Math.ceil(v + R)));
    for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) { const d = [c[0] - x - .5, c[1] - y - .5, c[2] - z - .5], q = len(d); if (q > R) continue; let shade = 0; const m = Math.floor(q); for (let i = 1; i < m; i++) shade += hard[at((x + .5 + d[0] * i / m) | 0, (y + .5 + d[1] * i / m) | 0, (z + .5 + d[2] * i / m) | 0)]; const f = (1 - (q / R) ** 2) ** 2 * l.i / (1 + q * q * .9) * Math.exp(-shade * 2.2), o = at(x, y, z) * 4, g = f / Math.max(q, .7); for (let e = 0; e < 3; e++) { A[o + e] += l.c[e] * f; B[o + e] += d[e] * g; } B[o + 3] += f; } }
  const half = THREE.DataUtils.toHalfFloat, a = new Uint16Array(n * 4), b = new Uint16Array(n * 4), zero = half(0); a.fill(zero); b.fill(zero); for (let i = 0; i < n; i++) { const o = i * 4; if (B[o + 3]) for (let e = 0; e < 3; e++) { a[o + e] = half(Math.min(60, A[o + e])); b[o + e] = half(B[o + e] / B[o + 3]); } a[o + 3] = half(full[i]); }
  const tex = (d) => { const t = new THREE.Data3DTexture(d, ...N); t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }; return { a: tex(a), b: tex(b), lo: box.min.clone(), size: new THREE.Vector3(...N).multiplyScalar(cell), cell };
}

// ---- the surface. detail (mat.w): 0 plain, 1 plates, 2 plates with windows, as in the hull shader. o.arc = [z of the middle of the arc, radius]: the plates then follow the arc
const FINE = `
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec3 gA,gE,gN;float gR,gM,gO;
void fine(){
 vec3 n=normalize(vN0),an=abs(n);vec2 uv=an.y>an.x&&an.y>an.z?vQ.xz:(an.z>an.x?vQ.xy:vQ.zy);uv+=an.y>an.x&&an.y>an.z?0.:371.;
 float px=length(fwidth(uv)),det=vMat.w;gA=vColor.rgb;gR=vMat.x;gM=vMat.y;gE=vec3(0.);vec2 g=vec2(0.);
 if(det>.5){float S=uFine;for(int k=0;k<4;k++){float fk=float(k),vis=clamp(1.3-px/S*4.,0.,1.);if(vis>0.){
   vec2 p=uv/S;float row=floor(p.y);float asp=.35+.9*h1(vec2(row,3.+fk*7.));p.x=p.x*asp+h1(vec2(row,fk+9.))*7.;vec2 c=vec2(floor(p.x),row),f=fract(p);float r=h1(c+fk*5.3),z=h1(floor(c/3.)+fk*17.);
   vec2 q=vec2(S/asp,S),e=min(f,1.-f)*q,sg=sign(f-.5);float b=S*.022,on=min(1.,b*2./px);float deep=(k>0&&r>.91&&z>.35)?1.:0.;
   float lx=1.-smoothstep(b*.5,b*.5+px+b*.4,e.x),ly=1.-smoothstep(b*.5,b*.5+px+b*.4,e.y);
   float w=(k==0?.55:.8)*vis*on*(deep>.5?-1.6:.55+.5*r);g+=vec2(lx*sg.x,ly*sg.y)*w;
   gA*=1.-max(lx,ly)*.42*vis*on;gA*=1.+(r-.5)*(k==0?.12:.2)*vis;gA*=mix(1.,.5,deep*vis);gR=clamp(gR+(z-.5)*.3*vis,.3,1.);}
   S*=.31;}
  float d=n1(uv/uFine*1.7+3.)*.6+n1(uv/uFine*7.)*.4;gA*=.72+.56*d;gR=clamp(gR+(d-.5)*.25,.16,1.);}
 if(det>1.5&&det<2.5&&an.y<.8){vec2 W=vec2(7.,11.)*uWin,p=uv/W,c=floor(p),f=fract(p);float zone=smoothstep(.45,.62,n1(vec2(uv.x/uWin/90.,c.y*.37)))*step(.35,h1(vec2(c.y,floor(uv.x/uWin/210.)))),on=step(.45,h1(c));
  float b=smoothstep(.2,.3,f.x)*smoothstep(.8,.7,f.x)*smoothstep(.34,.42,f.y)*smoothstep(.66,.58,f.y),near=clamp(1.5-px/W.x*2.,0.,1.);vec3 l=mix(vec3(1.,.74,.44),vec3(.7,.86,1.),step(.6,h1(floor(c/vec2(9.,1.))+5.)));gE+=l*zone*mix(.055*(.4+1.2*h1(floor(c/vec2(6.,1.)))),b*on*1.3,near);gA*=1.-.8*b*zone*near;}
 if(vMat.z>0.){gE+=vColor.rgb*vMat.z*1.6;if(vMat.x>.95)gA=vec3(0.);}
 vec3 dp1=dFdx(vViewPosition),dp2=dFdy(vViewPosition);vec2 d1=dFdx(uv),d2=dFdy(uv);vec3 N=normalize(vNormal),r1=cross(dp2,N),r2=cross(N,dp1);float D=dot(dp1,r1);vec3 T=(r1*d1.x+r2*d2.x),B=(r1*d1.y+r2*d2.y);float m=max(dot(T,T),dot(B,B));gN=D==0.||m<1e-20?vec3(0.):-(T*g.x+B*g.y)*inversesqrt(m)*sign(D);
 vec3 nw=normalize(vNW),t=(vW-uLo)/uSz;float cell=uCell,o1=texture(uVA,t+nw*cell*.9/uSz).a,o2=texture(uVA,t+nw*cell*2.6/uSz).a,o3=texture(uVA,t+nw*cell*5.5/uSz).a;gO=clamp(1.08-(o1*.55+o2*.5+o3*.42),.1,1.);
 vec4 li=texture(uVA,t+nw*cell*.6/uSz);vec3 way=texture(uVB,t+nw*cell*.6/uSz).xyz;float face=dot(way,normalize(nw));gE+=(gA*(1.-gM*.45)+.012)*li.rgb*(max(0.,face)*1.15+.2*(1.-.5*length(way)))*uLamp;
}`;
export function surface(vol, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 2.4 }), u = { uVA: { value: vol.a }, uVB: { value: vol.b }, uLo: { value: vol.lo }, uSz: { value: vol.size }, uCell: { value: vol.cell }, uFine: { value: o.fine || 150 }, uWin: { value: o.win || 1 }, uLamp: { value: o.lamp ?? 2 }, uArc: { value: new THREE.Vector2(...(o.arc || [0, 0])) }, uYard: { value: o.at || new THREE.Matrix4() } };
  m.userData.u = u; m.customProgramCacheKey = () => 'yard-fine';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', 'invariant gl_Position;\n#include <common>\nattribute vec4 mat;varying vec4 vMat;varying vec3 vQ,vN0,vW,vNW;uniform vec2 uArc;uniform mat4 uYard;').replace('#include <begin_vertex>', `#include <begin_vertex>
 vMat=mat;vW=(uYard*vec4(position,1.)).xyz;vNW=mat3(uYard)*normal;vQ=position;vN0=normal;if(uArc.y>0.){vec2 d=vec2(position.x,uArc.x-position.z);float r=length(d);vec2 e=d/max(r,1.);vQ=vec3(atan(d.x,d.y)*uArc.y,position.y,r);vN0=vec3(normal.x*e.y+normal.z*e.x,normal.y,normal.x*e.x-normal.z*e.y);}`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `precision highp sampler3D;uniform sampler3D uVA,uVB;uniform vec3 uLo,uSz;uniform float uCell,uFine,uWin,uLamp;varying vec4 vMat;varying vec3 vQ,vN0,vW,vNW;${FINE}\nvoid main() {`)
      .replace('#include <color_fragment>', 'fine();diffuseColor.rgb=gA;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+gN*.6);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=gE;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gO;reflectedLight.indirectSpecular*=gO*gO;reflectedLight.directDiffuse*=mix(.45,1.,gO);reflectedLight.directSpecular*=mix(.3,1.,gO);').replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(!(dot(gl_FragColor.rgb,vec3(1.))<1e4))gl_FragColor=vec4(0.,0.,0.,1.);gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(60.));'); };
  return m;
}
// ---- all small lights in one draw. L: { p, c, s: size in metres, w: 0 steady, 1 slow blink, 2 welding arc }. A light never gets smaller than about one pixel, it gets weaker
export function lights(L, still) {
  const g = new THREE.BufferGeometry(), f = (n, fn) => new THREE.Float32BufferAttribute(L.flatMap(fn), n); g.setAttribute('position', f(3, (l) => l.p)); g.setAttribute('tint', f(3, (l) => l.c)); g.setAttribute('how', f(3, (l, i) => [l.s, l.w || 0, (i * .618) % 1])); g.computeBoundingSphere();
  const u = { uT: { value: 3 }, uH: { value: 1080 } }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: `attribute vec3 tint,how;uniform float uT,uH;varying vec3 vC;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_Position.z-=.00002*gl_Position.w;float px=how.x*projectionMatrix[1][1]*uH*.5/max(1.,-p.z),k=1.;
if(how.y>1.5){float a=sin(uT*31.+how.z*90.)*sin(uT*47.+how.z*50.);k=step(.15,sin(uT*(.7+how.z)+how.z*40.))*(.55+.45*a);}else if(how.y>.5)k=smoothstep(.93,.99,sin(uT*1.7+how.z*6.3));
float s=clamp(px*3.,1.9,20.);vC=tint*k*min(1.,pow(px*3./1.9,.9))*1.25;gl_PointSize=s;}`, fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);gl_FragColor=vec4(vC*(a*a*.5+smoothstep(.42,.2,d)*1.2),1.);}' });
  const P = new THREE.Points(g, m), size = new THREE.Vector2(); P.renderOrder = 2; P.onBeforeRender = (r) => { const t = r.getRenderTarget(); u.uH.value = t ? t.height : r.getDrawingBufferSize(size).y; if (!still) u.uT.value = performance.now() / 1000; }; return P;
}
export { THREE };
