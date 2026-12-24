// What makes a hull read as a real one: plates with depth, bevelled edges, and light, heat and soot from its own machines. stage.js puts it in the hull shader.
// ONE picture of plating is made at load and read by the position on the ship in true metres. Its small sizes (mipmaps) fade the detail with distance, so nothing flickers and a far ship costs the same.
import * as THREE from 'three';

// ---------- the picture: r, g slope of the surface, b open (1) or deep in a gap (0), a tone of the plate
const N = 1024, pictures = [];
// big: the same without small parts, for the armour blocks of a large ship
export function platePicture(big = 0) {
  if (pictures[big]) return pictures[big]; let s = big ? 7919 : 40961; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647), H = new Float32Array(N * N), D = new Float32Array(N * N).fill(1), T = new Float32Array(N * N).fill(.5), W = N - 1;
  const cell = (x, y) => (y & W) * N + (x & W), box = (x0, y0, x1, y1, fn) => { for (let y = Math.ceil(y0); y < y1; y++) for (let x = Math.ceil(x0); x < x1; x++) fn(cell(x, y), Math.min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y), x, y); };
  const dot = (x, y, R, h) => { for (let j = -Math.ceil(R); j <= R; j++) for (let i = -Math.ceil(R); i <= R; i++) { const d = Math.hypot(i, j) / R; if (d < 1) H[cell(Math.round(x) + i, Math.round(y) + j)] += h * (1 - d * d); } };
  const lim = (v, half, a, b) => Math.max(a + half + 6, Math.min(b - half - 6, v)); const groove = (x0, y0, x1, y1, w, h) => box(x0, y0, x1, y1, (i, e) => { if (e < w) { H[i] -= h; D[i] *= .35; } });
  const plate = (x0, y0, x1, y1) => { const w = x1 - x0, h = y1 - y0, low = Math.min(w, h), tone = .5 + (r() - .5) * (r() < .16 ? .95 : .42), up = r() * 1.5, soft = big ? .9 : 1.1 + r() * 1.3, k = r();
    box(x0, y0, x1, y1, (i, e) => { const t = Math.min(1, Math.max(0, (e - .6) / soft)); H[i] += up * t - (1 - t) * 1.5; D[i] = e < 1 ? .2 : .74 + .26 * Math.min(1, (e - 1) / 5); T[i] = tone; });
    if (big) return;
    if (low > 46 && r() < .62) { const p = 9 + Math.floor(r() * 3) * 4, q = 5; for (let x = x0 + q; x <= x1 - q; x += p) { dot(x, y0 + q, 1.7, .9); dot(x, y1 - q - 1, 1.7, .9); } for (let y = y0 + q + p; y < y1 - q - p * .5; y += p) { dot(x0 + q, y, 1.7, .9); dot(x1 - q - 1, y, 1.7, .9); } } // fasteners
    if (low < 44 || k > .50) return; let cx = x0 + w * (.2 + .6 * r()), cy = y0 + h * (.2 + .6 * r()); const fit = (a, b) => { if (w < a * 2 + 12 || h < b * 2 + 12) return false; cx = lim(cx, a, x0, x1); cy = lim(cy, b, y0, y1); return true; };
    if (k < .12) { const a = 9 + r() * 7, b = 13 + r() * 9; if (!fit(a + 3, b)) return; groove(cx - a, cy - b, cx + a, cy + b, 1.7, 1.8); for (const e of [-.55, .55]) box(cx - a - 3, cy + e * b - 3, cx - a + 3, cy + e * b + 3, (i) => { H[i] += 1.4; }); dot(cx + a * .55, cy, 2.6, 1.5); } // a hatch with two hinges and a handle
    else if (k < .19) { const R = 10 + r() * 6; if (!fit(R, R)) return; box(cx - R - 3, cy - R - 3, cx + R + 3, cy + R + 3, (i, e, x, y) => { const d = Math.hypot(x - cx, y - cy); if (Math.abs(d - R) < 1.1) { H[i] -= 1.8; D[i] *= .35; } else if (d < R) H[i] += .7; }); for (let a = 0; a < 8; a++) dot(cx + Math.cos(a * .785) * R * .76, cy + Math.sin(a * .785) * R * .76, 1.6, 1); }
    else if (k < .29) { const a = 12 + r() * 16, b = 10 + r() * 12; if (!fit(a, b)) return; box(cx - a, cy - b, cx + a, cy + b, (i, e, x, y) => { const f = ((y - Math.ceil(cy - b)) % 5) / 5; H[i] -= 1 + f * 2; D[i] *= .30 + .5 * f; T[i] = .3; }); } // louvres
    else if (k < .37) { const a = 14 + r() * w * .2, b = 8 + r() * h * .14; if (!fit(a, b)) return; box(cx - a, cy - b, cx + a, cy + b, (i, e) => { const t = Math.min(1, e / 2.5); H[i] -= 5 * t; D[i] *= 1 - .72 * t; T[i] = .3; }); for (let j = 0; j < 3; j++) { const v = cy - b + 4 + (b * 2 - 8) * (j + .5) / 3; box(cx - a + 2, v - 1.7, cx + a - 2, v + 1.7, (i, e, x, y) => { H[i] += 2.6 * (1 - ((y - v) / 1.9) ** 2); D[i] = Math.max(D[i], .5); T[i] = .62; }); } for (let j = 0; j < 3; j++) { const u = cx - a + 6 + r() * (a * 2 - 14); box(u, cy - b + 3, u + 4 + r() * 6, cy + b - 3, (i) => { H[i] += 2.2; D[i] = .7; T[i] = .4; }); } } // an open bay with pipes and boxes
    else if (k < .47) { const a = 7 + r() * 13, b = 6 + r() * 9, z = 1.2 + r() * 1.8; if (!fit(a + 3, b + 3)) return; box(cx - a, cy - b, cx + a, cy + b, (i, e) => { H[i] += z * Math.min(1, (e + .5) / 2.2); T[i] += .10; }); box(cx - a - 3, cy - b - 3, cx + a + 3, cy + b + 3, (i, e) => { if (e < 3) D[i] *= .74; }); } // a raised cover
    else if (k < .54) { const v = r() < .5, l = low * .34; for (const o of [-3, 3]) for (let q = -l; q < l; q++) { const i = v ? cell(Math.round(cx + o), Math.round(cy + q)) : cell(Math.round(cx + q), Math.round(cy + o)); H[i] += 1.9; } } }; // two pipes
  const split = (x0, y0, x1, y1) => { const w = x1 - x0, h = y1 - y0, m = Math.max(w, h); if (m < 74 || (m < 340 && Math.min(w, h) < 230 && r() < .36)) return plate(x0, y0, x1, y1); const v = w > h * (.8 + r() * .45), q = .28 + r() * .44, c = Math.round(v ? x0 + w * q : y0 + h * q); if (v) { split(x0, y0, c, y1); split(c, y0, x1, y1); } else { split(x0, y0, x1, c); split(x0, c, x1, y1); } }; split(0, 0, N, N);
  const d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, a = (H[cell(x + 1, y)] - H[cell(x - 1, y)]) * .5, b = (H[cell(x, y + 1)] - H[cell(x, y - 1)]) * .5, g = (r() - .5) * .05; d[i * 4] = Math.max(0, Math.min(255, (a * .5 + g) * 127.5 + 127.5)); d[i * 4 + 1] = Math.max(0, Math.min(255, (b * .5 - g) * 127.5 + 127.5)); d[i * 4 + 2] = Math.min(255, D[i] * 255); d[i * 4 + 3] = Math.max(0, Math.min(255, T[i] * 255)); }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return (pictures[big] = t);
}

// ---------- edges: for each corner, the distance to up to 4 sharp edges of its flat face (below 0: an inner corner), and the rounded normal. No new triangles
export const EDGE_DATA = { edg: 4, rnd: 3 };
export const edgeData = (parts) => (parts.every((p) => p.geo.attributes.edg) ? EDGE_DATA : {}); // for code that joins the parts of a ship in one mesh
export function edges(P, Q, end = P.length / 9) { // P: positions, Q: normals, three corners for each triangle. end: triangles from here on (doors) get none
  const n = P.length / 9, E = new Float32Array(n * 12).fill(1e3), S = new Float32Array(n * 9), V = new Int32Array(n * 3); if (!n) return { edg: E, rnd: S };
  let size = 1; while (size < n * 6) size *= 2; const tab = new Int32Array(size).fill(-1), at = [], ax = new Float64Array(3); let m = 0; const grid = 256; // points nearer than 4 mm are one point
  for (let i = 0; i < n * 3; i++) { for (let k = 0; k < 3; k++) ax[k] = Math.round(P[i * 3 + k] * grid); let h = (Math.imul(ax[0] | 0, 73856093) ^ Math.imul(ax[1] | 0, 19349663) ^ Math.imul(ax[2] | 0, 83492791)); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) & (size - 1); for (;;) { const v = tab[h]; if (v < 0) { tab[h] = m; at.push(i); V[i] = m++; break; } const j = at[v] * 3; if (Math.abs(P[j] - P[i * 3]) < .006 && Math.abs(P[j + 1] - P[i * 3 + 1]) < .006 && Math.abs(P[j + 2] - P[i * 3 + 2]) < .006) { V[i] = v; break; } h = (h + 1) & (size - 1); } }
  // the rounded normal of a point: the sum of its different normals
  const sum = new Float32Array(m * 3), last = new Int32Array(n * 3).fill(-1), head = new Int32Array(m).fill(-1); for (let i = 0; i < n * 3; i++) { const v = V[i]; let same = false; for (let j = head[v]; j >= 0; j = last[j]) if (Q[j * 3] * Q[i * 3] + Q[j * 3 + 1] * Q[i * 3 + 1] + Q[j * 3 + 2] * Q[i * 3 + 2] > .985) { same = true; break; } if (same) continue; last[i] = head[v]; head[v] = i; for (let k = 0; k < 3; k++) sum[v * 3 + k] += Q[i * 3 + k]; }
  for (let i = 0; i < Math.min(n, end) * 3; i++) { const v = V[i] * 3, l = Math.hypot(sum[v], sum[v + 1], sum[v + 2]); if (l > .2) for (let k = 0; k < 3; k++) S[i * 3 + k] = sum[v + k] / l; else for (let k = 0; k < 3; k++) S[i * 3 + k] = Q[i * 3 + k]; }
  // which triangles share an edge
  let es = 1; while (es < n * 6) es *= 2; const et = new Int32Array(es).fill(-1), mate = new Int32Array(n * 3).fill(-1); for (let e = 0; e < n * 3; e++) { const t = e / 3 | 0, a = V[e], b = V[t * 3 + (e + 1) % 3], lo = Math.min(a, b), hi = Math.max(a, b); let h = (Math.imul(lo, 73856093) ^ Math.imul(hi, 19349663)); h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) & (es - 1); for (;;) { const q = et[h]; if (q < 0) { et[h] = e; break; } const u = q / 3 | 0, c = V[q], d = V[u * 3 + (q + 1) % 3]; if (Math.min(c, d) === lo && Math.max(c, d) === hi) { if (mate[q] < 0) { mate[q] = e; mate[e] = q; } break; } h = (h + 1) & (es - 1); } }
  const dotN = (i, j) => Q[i * 3] * Q[j * 3] + Q[i * 3 + 1] * Q[j * 3 + 1] + Q[i * 3 + 2] * Q[j * 3 + 2], kind = new Int8Array(n * 3), A = [0, 0, 0], B = [0, 0, 0]; // 1 outer edge, -1 inner corner, 0 flat or round, 2 flat: the face goes on
  for (let e = 0; e < n * 3; e++) { const q = mate[e]; if (q < 0) { kind[e] = 1; continue; } const t = e / 3 | 0, u = q / 3 | 0, e2 = t * 3 + (e + 1) % 3, q2 = u * 3 + (q + 1) % 3, same = V[e] === V[q], c = Math.min(dotN(e, same ? q : q2), dotN(e2, same ? q2 : q)); if (c > .93) { kind[e] = c > .9995 ? 2 : 0; continue; } const o = u * 3 + (q + 2) % 3; let d = 0; for (let k = 0; k < 3; k++) d += (P[o * 3 + k] - P[e * 3 + k]) * (Q[e * 3 + k] + Q[e2 * 3 + k]); kind[e] = d > 1e-4 ? -1 : 1; }
  const add = (t, e, k, slot) => { // distance of the three corners of t to the line of edge e; false: the line runs through the triangle
    const a = e * 3, b = ((e / 3 | 0) * 3 + (e + 1) % 3) * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = Math.hypot(x, y, z); if (l < 1e-6) return false; const nx = (y * Q[a + 2] - z * Q[a + 1]) / l, ny = (z * Q[a] - x * Q[a + 2]) / l, nz = (x * Q[a + 1] - y * Q[a]) / l; let lo = 1e9, hi = -1e9; const v = [0, 0, 0]; for (let i = 0; i < 3; i++) { const p = (t * 3 + i) * 3; v[i] = (P[p] - P[a]) * nx + (P[p + 1] - P[a + 1]) * ny + (P[p + 2] - P[a + 2]) * nz; lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); } if (Math.min(-lo, hi) > .01 * l + 1e-3) return false; const sg = hi > -lo ? 1 : -1; for (let i = 0; i < 3; i++) E[(t * 3 + i) * 4 + slot] = Math.max(0, v[i] * sg) * k; return true; };
  for (let t = 0; t < Math.min(n, end); t++) { let s = 0; for (let i = 0; i < 3; i++) { const e = t * 3 + i; if (kind[e] === 1 || kind[e] === -1) { if (add(t, e, kind[e], s)) s++; } } for (let i = 0; i < 3 && s < 4; i++) { const e = t * 3 + i; if (kind[e] !== 2) continue; const u = mate[e] / 3 | 0; for (let j = 0; j < 3 && s < 4; j++) { const q = u * 3 + j; if (q !== mate[e] && (kind[q] === 1 || kind[q] === -1) && add(t, q, kind[q], s)) s++; } } }
  return { edg: E, rnd: S };
}

// ---------- the volume of a ship: what is solid (r), how near a drive (g), light of its own lamps (b), soot of its guns (a). The hull shader reads it three times for shade, so the other three cost nothing
// info: { jets: [{ p, r }], lamps: [x, y, z, power, ...], muzzles: [{ p, r }], grid: the most steps along one side, else from the size of the shape }, in the space of the ship
// volumeBy makes it in three parts, for a page that must not wait long in one picture; volumeOf makes all at once
export const volumeOf = (geo, info) => { const g = volumeBy(geo, info); let q; do q = g.next(); while (!q.done); return q.value; };
export function* volumeBy(geo, info = {}) {
  const b = geo.boundingBox, s = b.getSize(new THREE.Vector3()), L = Math.max(s.x, s.y, s.z), most = info.grid || (geo.attributes.position.count > 9000 ? 144 : 96), G = [s.x, s.y, s.z].map((v) => Math.max(24, Math.min(most, Math.ceil(v / L * most / 8 + 2) * 8))), fit = Math.min(1, Math.cbrt(7e5 / (G[0] * G[1] * G[2]))); if (fit < 1) for (let i = 0; i < 3; i++) G[i] = Math.max(24, Math.round(G[i] * fit / 4) * 4); const pad = Math.max(s.x / G[0], s.y / G[1], s.z / G[2]) * 3, lo = b.min.clone().subScalar(pad), sz = s.clone().addScalar(pad * 2), [X, Y, Z] = G, c = [sz.x / X, sz.y / Y, sz.z / Z], step = Math.min(...c) * .8, p = geo.attributes.position.array, o = lo.toArray();
  let v = new Float32Array(X * Y * Z); for (let i = 0; i < p.length; i += 9) { const ax = (p[i] - o[0]) / c[0], ay = (p[i + 1] - o[1]) / c[1], az = (p[i + 2] - o[2]) / c[2], bx = (p[i + 3] - p[i]) / c[0], by = (p[i + 4] - p[i + 1]) / c[1], bz = (p[i + 5] - p[i + 2]) / c[2], cx = (p[i + 6] - p[i]) / c[0], cy = (p[i + 7] - p[i + 1]) / c[1], cz = (p[i + 8] - p[i + 2]) / c[2], n = Math.min(90, Math.ceil(Math.max(Math.hypot(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]), Math.hypot(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2])) / step)) || 1;
    for (let a = 0; a <= n; a++) for (let d = 0; d <= n - a; d++) { const u = a / n, w = d / n, x = Math.min(X - 1, Math.max(0, (ax + bx * u + cx * w) | 0)), y = Math.min(Y - 1, Math.max(0, (ay + by * u + cy * w) | 0)), z = Math.min(Z - 1, Math.max(0, (az + bz * u + cz * w) | 0)); v[x + X * (y + Y * z)] = 1; } }
  yield; let w = new Float32Array(v.length); for (let pass = 0; pass < 2; pass++) for (const st of [1, X, X * Y]) { for (let i = 0; i < v.length; i++) w[i] = ((v[i - st] || 0) + 2 * v[i] + (v[i + st] || 0)) / 4; [v, w] = [w, v]; }
  yield; const d = new Uint8Array(v.length * 4), glow = new Float32Array(v.length); for (let i = 0; i < v.length; i++) d[i * 4] = Math.min(255, v[i] * 255);
  const near = (q, R, fn) => { const a = [0, 1, 2].map((k) => Math.max(0, Math.floor((q[k] - R - o[k]) / c[k]))), e = [0, 1, 2].map((k) => Math.min(G[k] - 1, Math.ceil((q[k] + R - o[k]) / c[k]))); for (let z = a[2]; z <= e[2]; z++) for (let y = a[1]; y <= e[1]; y++) for (let x = a[0]; x <= e[0]; x++) fn(x + X * (y + Y * z), (x + .5) * c[0] + o[0] - q[0], (y + .5) * c[1] + o[1] - q[1], (z + .5) * c[2] + o[2] - q[2]); };
  for (const j of info.jets || []) { const R = Math.max(j.r * 6, c[0] * 2); near(j.p.toArray(), R, (i, x, y, z) => { const t = Math.hypot(x, y, z) / R; if (t < 1) d[i * 4 + 1] = Math.max(d[i * 4 + 1], 255 * (1 - t) ** 1.6); }); }
  for (const j of info.muzzles || []) { const R = Math.max(j.r * 9, Math.max(...c) * 1.2); near(j.p.toArray(), R, (i, x, y, z) => { const t = Math.hypot(x, y, z) / R; if (t < 1) d[i * 4 + 3] = Math.max(d[i * 4 + 3], 220 * (1 - t)); }); }
  const lamp = new Map(), K = info.lamps || [], far = Math.max(...c); for (let i = 0; i < K.length; i += 4) { const key = [0, 1, 2].map((k) => Math.max(0, Math.min(G[k] - 1, Math.floor((K[i + k] - o[k]) / c[k])))).join(); const q = lamp.get(key) || lamp.set(key, [0, 0, 0, 0]).get(key); for (let k = 0; k < 3; k++) q[k] += K[i + k] * K[i + 3]; q[3] += K[i + 3]; }
  for (const q of lamp.values()) { const A = q[3], R = Math.min(L * .2, Math.max(far * 2, Math.sqrt(A) * 4.5)); near([q[0] / A, q[1] / A, q[2] / A], R, (i, x, y, z) => { const r2 = x * x + y * y + z * z; if (r2 < R * R) glow[i] += A / (12.6 * (r2 + A * .3 + far * far * .2)) * (1 - r2 / (R * R)); }); }
  for (let i = 0; i < glow.length; i++) d[i * 4 + 2] = Math.min(255, Math.sqrt(glow[i]) * 255); // square root: small lights keep their steps
  const t = new THREE.Data3DTexture(d, X, Y, Z); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { t, lo, sz };
}

// ---------- the shader part. stage.js puts it in every hull
// uPs: x tile of the picture in metres, y size of an armour block, z width of a bevel, w how strong the plating shows (look.plate, 0: smooth). vRn is zero where a mesh has no edge data: then no edge shows
const NEAR = (L) => Math.min(52, Math.max(3, L * .13));
export const plateUniforms = (L, o) => { const T = o.tile || NEAR(L); return { uPl: { value: platePicture() }, uPb: { value: platePicture(1) }, uPs: { value: new THREE.Vector4(T, T * .55, Math.min(.22, Math.max(.008, L * .00022)), o.plate ?? 1) }, uLampC: { value: new THREE.Color(o.lamp || '#ffd6a0') }, uJetC: { value: new THREE.Color(o.plume || '#ffd9b0') } }; };
export const PLATE = {
  vertHead: '\n#ifndef FAR\nattribute vec4 edg;attribute vec3 rnd;varying vec4 vEd;varying vec3 vRn,vEye;\n#endif\n',
  vert: (burn) => `\n#ifndef FAR\nvEd=edg;{vec3 rn=rnd;${burn ? 'rn=skinN(rn);' : ''}\n#ifdef USE_INSTANCING\nrn=mat3(instanceMatrix)*rn;\n#endif\nvRn=normalMatrix*rn;mat4 mv=modelViewMatrix;\n#ifdef USE_INSTANCING\nmv=mv*instanceMatrix;\n#endif\nvEye=-(mv[3].xyz*mat3(mv))/dot(mv[0].xyz,mv[0].xyz);}\n#endif\n`,
  head: `
uniform sampler2D uPl,uPb;uniform vec4 uPs;uniform vec3 uLampC,uJetC;
#ifndef FAR
varying vec4 vEd;varying vec3 vRn,vEye; // vEye: the camera, in the space of the ship
#endif
vec2 gS=vec2(0.),gU0,gU1;vec3 gV0,gV1;float gV=0.,gEd=0.;
#ifdef FAR
// a ship that is small in the picture: the large blocks give the tone, the rest is under one pixel
void plates(vec3 an,vec2 uv,float px,float k,vec4 wide){k*=clamp(2.-px/(uPs.x*.085),0.,1.);if(k<=0.)return;float T=uPs.x*4.7;vec4 b=textureLod(uPb,uv/T+uSeed*.31,log2(px*560./T));float kb=k*mix(.4,1.,smoothstep(.1,1.,px*900./T)),k1=k*mix(.22,1.,smoothstep(.40,.60,wide.b)),cv=(1.-.12*k1)*mix(1.,b.b,kb*.7);gA*=(1.+(b.a-.5)*.62*k)*(.45+.55*cv);gOcc*=.3+.7*cv;gR=clamp(gR+(b.a-.5)*.26*k+(1.-cv)*.25,.09,1.);gM*=cv;}
vec3 room(vec2 q,vec2 c,float px,vec3 tint){return tint*.22;}
#else
void plates(vec3 an,vec2 uv,float px,float k,vec4 wide){
 k*=clamp(2.-px/(uPs.x*.085),0.,1.);if(k<=0.)return; // the large plates are under 2 pixels
 float T=uPs.x,B=uPs.y,sd=an.y>an.x&&an.y>an.z?1.:an.z>an.x?2.:3.,row=floor(uv.y/B+sd*.37);vec2 q=vec2(uv.x/(B*(.9+1.3*h12(vec2(row,uSeed+sd))))+row*.618,row);vec3 h=h33(vec3(floor(q.x),row+uSeed*3.,sd));bool turn=h.z>.5;
 vec2 z=turn?uv.yx:uv;vec4 a=vec4(.502,.502,.88,.5);float lv=log2(px*560./T);if(px<T*.036)a=textureLod(uPl,z/T+h.xy,lv);vec4 b=textureLod(uPb,uv/(T*4.7)+uSeed*.31,lv-2.23);
 vec2 s=(a.xy-.502)*4.,t=(b.xy-.502)*4.;if(turn)s=s.yx;float far=clamp(1.5-px/B*6.,0.,1.);
 float kb=k*mix(.4,1.,smoothstep(.1,1.,px*900./(T*4.7)));float k1=k*mix(.22,1.,smoothstep(.40,.60,wide.b)); // calm areas and busy ones
 // every plate leans a little, so one large face is never one mirror
 gS=(s*.8*k1/max(k,.01)+t*.34*kb/max(k,.01)+(h.xy-.5)*.030*far+(vec2(a.a,1.-a.a)-.5)*.055+(vec2(b.a,1.-b.a)-.5)*.022)*k;gV=(abs(a.a-.5)+.3)*k;
 float cv=mix(1.,a.b,k1)*mix(1.,b.b,kb*.7);gA*=(1.+((a.a-.5)*.30*k1+(b.a-.5)*.62*k+(h.z-.5)*.10*far*k))*(.45+.55*cv);gOcc*=.3+.7*cv;gR=clamp(gR+(a.a-.5)*.36*k1+(b.a-.5)*.26*k+(1.-cv)*.25,.09,1.);gM*=cv;}
// a room behind a window: the ray from the eye goes on through the pane to a wall, the floor or the lamp under the ceiling. q: place on the pane in metres, c: size of one room
vec3 room(vec2 q,vec2 c,float px,vec3 tint){vec2 id=floor(q/c),f=(q/c-id)*c;float h=h12(id+uSeed*1.3),h2=h12(id*1.7+9.);vec3 lc=tint*mix(vec3(1.,.93,.84),vec3(.72,.90,1.15),step(.8,h2)),mean=lc*(h<.22?.03:.26);float near=clamp(1.6-px*14.,0.,1.);if(near<=0.)return mean;
 vec3 r=normalize(vO-vEye),an=abs(vON),d=an.y>an.x&&an.y>an.z?vec3(r.xz,-r.y*sign(vON.y)):an.z>an.x?vec3(r.xy,-r.z*sign(vON.z)):vec3(r.zy,-r.x*sign(vON.x));d.z=max(.08,d.z);float D=c.y*1.25;
 vec3 e=vec3(((d.x>0.?c.x:0.)-f.x)/(abs(d.x)<1e-4?1e-4:d.x),((d.y>0.?c.y:0.)-f.y)/(abs(d.y)<1e-4?1e-4:d.y),D/d.z);float t=min(e.x,min(e.y,e.z));vec3 p=vec3(f,0.)+d*t;float dep=p.z/D,s;
 vec2 g=t==e.z?p.xy:t==e.y?p.xz:p.zy;vec2 z=g*vec2(1.7,2.6);vec2 zf=min(fract(z),1.-fract(z));float k=h12(floor(z)+id*7.),seam=smoothstep(0.,.05,min(zf.x,zf.y)); // lockers, shelves and screens of about half a metre
 float lamp=exp(-2.2*length(vec2((p.x-c.x*.5)*.6,c.y-p.y)))*1.5;
 if(t==e.y&&d.y>0.)s=abs(p.x/c.x-.5)<.10?4.5:.05+.05*seam;else if(t==e.y)s=.015+.03*seam;else{float u=p.y/c.y,hi=step(.42,u);s=mix(.028,.062,hi)*(.85+.3*k)*(.45+.55*seam)*(.35+lamp*1.6)+step(.88,k)*hi*step(u,.8)*seam*.2;} // dark benches below, a light wall above, some screens
 s*=1.-.35*dep;float rim=smoothstep(0.,.05,min(min(f.x,c.x-f.x),min(f.y,c.y-f.y)));return mix(mean,lc*(.022+s*2.6)*(h<.22?.12:1.)*(.3+.7*rim),near);}
// outer edges lose their paint, inner corners keep the dirt. vEd: metres to each sharp edge
void rim(float w,float px,float wear){if(dot(vRn,vRn)<.1)return;vec4 o=mix(vec4(1e3),vEd,step(0.,vEd)),i=mix(-vEd,vec4(1e3),step(0.,vEd));float d=min(min(o.x,o.y),min(o.z,o.w)),e=min(min(i.x,i.y),min(i.z,i.w)),bw=max(uPs.z,px*.85);gEd=(1.-smoothstep(0.,bw,min(d,e)))*min(1.,uPs.z*uPs.z*5./(px*px));
 if(vMat.z>0.)return;float r=uPs.z*(1.+5.*smoothstep(.42,.72,w)),c=(1.-smoothstep(r*.55,r+px,d))*min(1.,r*r*2./(px*px))*min(1.,.05+wear*1.6)*smoothstep(.36,.56,w);gA=mix(gA,vec3(.30,.29,.275)*(.5+.6*w)+gA*.2,c*.75);gM=mix(gM,.9,c);gR=mix(gR,.46,c);
 float g=(1.-smoothstep(0.,uPs.z*7.+px,e))*.55;gA*=1.-g*.6;gOcc*=1.-g*.5;}
#endif
`,
  // what the ship does to its own hull: v = drive heat, lamp light, soot (0 to 1), v.y is stored as a square root
  own: `
 {float ht=v1.g,so=v1.a*smoothstep(.25,.7,w+v1.a*.35),lm=v1.b*v1.b;if(vMat.z<=0.){float f=ht*(.6+.8*w);gA=mix(gA,gA*mix(vec3(1.25,.95,.62),vec3(.55,.60,.95),smoothstep(.35,.6,f)),smoothstep(.12,.4,f)*.75);float sk=max(smoothstep(.38,.95,f)*.8,so*.75);gA*=1.-sk*.82;gR=mix(gR,.88,sk);gM*=1.-sk*.6;gE+=gA*(uLampC*lm*3.2+uJetC*ht*ht*ht*1.5)*(.3+.7*gOcc);}}`,
  normal: `
#ifndef FAR
if(gEd>0.)normal=normalize(mix(normal,normalize(vRn)*faceDirection,gEd*.9));
if(dot(gS,gS)>0.){vec3 t0=cross(gV1,normal),t1=cross(normal,gV0),T=t0*gU0.x+t1*gU1.x,B=t0*gU0.y+t1*gU1.y;float m=max(dot(T,T),dot(B,B));if(m>0.)normal=normalize(normal-(T*gS.x+B*gS.y)*inversesqrt(m)*faceDirection);}
#endif
`,
};
