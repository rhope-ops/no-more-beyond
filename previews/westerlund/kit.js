// Westerlund ship kit: a parts library for procedural hulls. 1 unit = 1 metre, +x = bow, +y = up, +z = starboard.
// A ship is one merged mesh. Each vertex carries colour and `mat` = (roughness, metalness, emission, detail).
// detail: 0 = plain, 1 = panel lines, 2 = panels + lit windows, 3 = foil/fabric, 4 = grown surface (no panels), 5 = hazard paint, 7 = a window with a lit room behind it.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const M = {
  hull: [0.55, 0.35, 0, 1], box: [.52, .3, 0, 6], win: [0.5, 0.35, 0, 2], bare: [0.38, 0.9, 0, 1], dark: [0.7, 0.5, 0, 1], plain: [0.5, 0.6, 0, 0],
  glass: [0.06, 0.6, 0, 0], foil: [0.28, 0.95, 0, 3], cloth: [0.9, 0, 0, 3], glow: [1, 0, 1, 0], room: [.12, 0, .6, 7], hot: [0.6, 0.7, 0.12, 0],
  grown: [0.32, 0.55, 0, 4], bone: [0.62, 0.05, 0, 4], mirror: [0.05, 1, 0, 0], void: [1, 0, 0, 0], haz: [0.7, 0.2, 0, 5],
};
const pane = (col, mat) => (col === 'window' && mat[2] > .3 && mat[3] === 0 ? M.room : mat); // a window is a room, not a lamp
const hex = (c) => { if (Array.isArray(c)) return c; const k = new THREE.Color(c); return [k.r, k.g, k.b]; };

// Unit cross-sections, counter-clockwise seen from the bow; y up, z right.
const ngon = (n, rot = 0) => Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
export const P = {
  round: ngon(28), oct: ngon(8, Math.PI / 8).map(([a, b]) => [a * 1.082, b * 1.082]), hex: ngon(6), hexv: ngon(6, Math.PI / 6), tri: ngon(3, Math.PI / 2), dia: ngon(4),
  box: [[1, .82], [.86, 1], [-.86, 1], [-1, .82], [-1, -.82], [-.86, -1], [.86, -1], [1, -.82]],
  slab: [[1, .5], [.93, 1], [-.93, 1], [-1, .5], [-1, -.5], [-.93, -1], [.93, -1], [1, -.5]],
  keel: [[1, .35], [.72, 1], [-.72, 1], [-1, .35], [-.62, -.55], [-.12, -1], [.12, -1], [.62, -.55]],
  tent: [[1, -.6], [.9, -.3], [.18, 1], [-.18, 1], [-.9, -.3], [-1, -.6], [-.8, -1], [.8, -1]],
  dome: [[1, -1], [1, -.3], [.87, .3], [.6, .72], [.22, .97], [-.22, .97], [-.6, .72], [-.87, .3], [-1, -.3], [-1, -1]],
  lens: ngon(24).map(([a, b]) => [a, Math.sign(b) * Math.pow(Math.abs(b), 1.8)]),
  soft: ngon(28).map(([a, b]) => [Math.sign(a) * Math.pow(Math.abs(a), .55), Math.sign(b) * Math.pow(Math.abs(b), .55)]),
};
const SMOOTH = new Set(['round', 'lens', 'soft']);

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Kit {
  constructor(pal, seed = 1) { this.pal = pal; this.r = rng(seed); this.pos = []; this.nor = []; this.col = []; this.mat = []; this.m = new THREE.Matrix4(); this.st = []; this.engines = []; this.marks = {}; this.V = THREE.Vector3; }
  c(k) { return hex(this.pal[k] ?? { void: '#000000', glassy: '#1a2130' }[k] ?? k); }
  rand(a, b) { return a + (b - a) * this.r(); }
  // ---- transforms
  at(x, y, z, fn, rx = 0, ry = 0, rz = 0, s = 1) {
    this.st.push(this.m.clone());
    const sc = Array.isArray(s) ? V(...s) : V(s, s, s);
    this.m.multiply(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), sc));
    fn(this); this.m = this.st.pop(); return this;
  }
  mir(fn) { fn(this, 1); this.at(0, 0, 0, () => fn(this, -1), 0, 0, 0, [1, 1, -1]); return this; }          // port + starboard
  mirY(fn) { fn(this, 1); this.at(0, 0, 0, () => fn(this, -1), 0, 0, 0, [1, -1, 1]); return this; }         // dorsal + ventral
  radial(n, fn, a0 = 0) { for (let i = 0; i < n; i++) this.at(0, 0, 0, () => fn(this, i), a0 + (i / n) * Math.PI * 2); return this; } // about x
  row(n, x0, x1, fn) { for (let i = 0; i < n; i++) fn(n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1), i); return this; }
  // ---- mouths: the places where shots, missiles, beams and mines leave (read them with mouths.js). kind: rail, spine, laser, beam, cut, guard, cell, tube, bay, mine, tether, gravity
  // r: radius of the opening. o.d: the way out, +x if not given. o.lid: the number that lid() gave. o.in: how deep the round lies before it goes. o.bore: draws the black hole of the barrel. o.name: the module it belongs to, if that is not the last one that mod() made
  mouth(kind, x, y, z, r, o = {}) {
    if (o.bore) this.cyl(x, x + r * .06, r, r, y, z, 'void', M.void, 'oct');
    const n = this.count = (this.count ?? -1) + 1; if (this.shut?.has(n)) return this; // no free way out: see gun-fit.js
    (this.mouths ??= []).push({ n, kind, p: V(x, y, z).applyMatrix4(this.m), d: V(...(o.d || [1, 0, 0])).transformDirection(this.m), r: r * Math.cbrt(Math.abs(this.m.determinant())), lid: o.lid ?? null, part: this.cur || null, mod: this.mods?.length ? this.mods.length - 1 : -1, name: o.name, depth: (o.in ?? r * 2) * Math.cbrt(Math.abs(this.m.determinant())) }); return this; }
  berth(type, out, fn) { fn(this); return this; } // a parked fighter that can fly away. A ship (yard.js) remembers its place
  lid(o, fn) { fn(this); return null; } // a door over a mouth. A ship (yard.js) can open it, a loose machine only shows it
  // ---- raw triangles
  tri(a, b, c, col, mat, na, nb, nc) {
    const p = [a, b, c].map((q) => q.clone().applyMatrix4(this.m));
    const flip = this.m.determinant() < 0;
    const fn = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));
    if (fn.lengthSq() < 1e-12) return; fn.normalize(); if (flip) fn.negate();
    const nm = na && new THREE.Matrix3().getNormalMatrix(this.m);
    const ns = na ? [na, nb, nc].map((q) => q.clone().applyMatrix3(nm).normalize()) : [fn, fn, fn];
    for (const i of flip ? [0, 2, 1] : [0, 1, 2]) { this.pos.push(p[i].x, p[i].y, p[i].z); this.nor.push(ns[i].x, ns[i].y, ns[i].z); this.col.push(...col); this.mat.push(...mat); }
  }
  quad(a, b, c, d, col, mat, n) { this.tri(a, b, c, col, mat, n?.[0], n?.[1], n?.[2]); this.tri(a, c, d, col, mat, n?.[0], n?.[2], n?.[3]); }
  // ---- solids
  // loft: sections [x, halfWidth, halfHeight, yCentre, zCentre, twist]; the profile is a key of P or a point list
  loft(secs, prof = 'box', col = 'hull', mat = M.hull, o = {}) {
    mat = pane(col, mat);
    const pts = typeof prof === 'string' ? P[prof] : prof, n = pts.length, sm = o.smooth ?? SMOOTH.has(prof); col = this.c(col);
    const R = secs.map(([x, w, h, y = 0, z = 0, t = 0]) => pts.map(([a, b]) => { const p = a * w, q = b * h, c = Math.cos(t), s = Math.sin(t); return V(x, y + p * s + q * c, z + p * c - q * s); }));
    const N = sm && R.map((ring, i) => ring.map((p, j) => {
      const t = ring[(j + 1) % n].clone().sub(ring[(j + n - 1) % n]), u = R[Math.min(i + 1, R.length - 1)][j].clone().sub(R[Math.max(i - 1, 0)][j]);
      const q = u.cross(t); if (q.lengthSq() < 1e-9) q.set(i ? 1 : -1, 0, 0); return q.normalize(); }));
    const up = secs[0][0] < secs[secs.length - 1][0];
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) {
      const k = (j + 1) % n, a = R[i][j], b = R[i + 1][j], c = R[i + 1][k], d = R[i][k];
      const nn = N && [N[i][j], N[i + 1][j], N[i + 1][k], N[i][k]].map((q) => up ? q : q.clone().negate());
      up ? this.quad(a, b, c, d, col, mat, nn) : this.quad(d, c, b, a, col, mat, nn && [nn[3], nn[2], nn[1], nn[0]]);
    }
    if (!o.open) for (const [ring, sec, front] of [[R[0], secs[0], !up], [R[R.length - 1], secs[secs.length - 1], up]]) {
      const c = V(sec[0], sec[3] || 0, sec[4] || 0);
      for (let j = 0; j < n; j++) { const a = ring[j], b = ring[(j + 1) % n]; front ? this.tri(c, b, a, col, mat) : this.tri(c, a, b, col, mat); }
    }
    return this;
  }
  // chamfered box; taper [w, h] scales the bow end, back [w, h] scales the stern end
  box(x, y, z, l, h, w, col = 'hull', mat = M.hull, o = {}) {
    const b0 = o.bevel ?? Math.min(l, h, w) * 0.09, b = b0 < .05 ? 0 : b0, [tw, th] = o.taper || [1, 1], [bw, bh] = o.back || [1, 1], q = (s, i) => Math.max(0.01, s - i);
    const c = Math.min(.45, b / Math.max(.01, Math.min(h, w)) * 2), pr = [[1, 1 - c], [1 - c, 1], [c - 1, 1], [-1, 1 - c], [-1, c - 1], [c - 1, -1], [1 - c, -1], [1, c - 1]];
    const W = w / 2, H = h / 2, L = l / 2, dy = o.rise || 0;
    return this.loft([[x - L, q(W * bw, b), q(H * bh, b), y, z], [x - L + b, W * bw, H * bh, y, z], [x + L - b, W * tw, H * th, y + dy, z], [x + L, q(W * tw, b), q(H * th, b), y + dy, z]], pr, col, mat);
  }
  cyl(x0, x1, r0, r1 = r0, y = 0, z = 0, col = 'hull', mat = M.hull, prof = 'round', o) { return this.loft([[x0, r0, r0, y, z], [x1, r1, r1, y, z]], prof, col, mat, o); }
  ball(x, y, z, r, col = 'hull', mat = M.hull, sx = 1, n = 12) {
    return this.loft(Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [x - Math.cos(a) * r * sx, Math.max(.001, Math.sin(a) * r), Math.max(.001, Math.sin(a) * r), y, z]; }), 'round', col, mat, { open: true });
  }
  // ring about the x axis with a chamfered section (dr = radial, dx = axial half size); arc in turns
  ring(x, R, dr, dx, col = 'hull', mat = M.hull, o = {}) {
    const n = o.n || 72, a0 = (o.a0 || 0) * Math.PI * 2, arc = (o.arc ?? 1) * Math.PI * 2, y = o.y || 0, z = o.z || 0, ex = o.ex || 1, c = this.c(col);
    const pr = o.round ? ngon(10) : [[1, .6], [.6, 1], [-.6, 1], [-1, .6], [-1, -.6], [-.6, -1], [.6, -1], [1, -.6]];
    const pt = (i, j) => { const a = a0 + arc * i / n, [p, q] = pr[j % pr.length], rr = R + p * dr * (o.wave ? 1 + o.wave(i / n) : 1); return V(x + q * dx + (o.warp ? o.warp(i / n) : 0), y + Math.cos(a) * rr, z + Math.sin(a) * rr * ex); };
    for (let i = 0; i < n; i++) for (let j = 0; j < pr.length; j++) this.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), c, mat);
    if (arc < 6.28) for (const [i, f] of [[0, 1], [n, 0]]) for (let j = 1; j < pr.length - 1; j++) f ? this.tri(pt(i, 0), pt(i, j), pt(i, j + 1), c, mat) : this.tri(pt(i, 0), pt(i, j + 1), pt(i, j), c, mat);
    return this;
  }
  // tube through points; r = number or fn(t)
  tube(pts, r, col = 'dark', mat = M.dark, o = {}) {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal'), n = o.n || Math.max(4, pts.length * 6), k = o.k || 8, c = this.c(col), sm = k > 5;
    const fr = cv.computeFrenetFrames(n), R = [], N = [];
    for (let i = 0; i <= n; i++) { const t = i / n, p = cv.getPointAt(t), rr = typeof r === 'function' ? r(t) : r, a = [], b = [];
      for (let j = 0; j < k; j++) { const u = j / k * Math.PI * 2 + (o.rot || 0), d = fr.normals[i].clone().multiplyScalar(Math.cos(u) * (o.flat || 1)).add(fr.binormals[i].clone().multiplyScalar(Math.sin(u))); a.push(p.clone().addScaledVector(d, rr)); b.push(d.normalize()); } R.push(a); N.push(b); }
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const q = (j + 1) % k; this.quad(R[i][j], R[i][q], R[i + 1][q], R[i + 1][j], c, mat, sm && [N[i][j], N[i][q], N[i + 1][q], N[i + 1][j]]); }
    for (const [ring, f] of [[R[0], 1], [R[n], 0]]) for (let j = 1; j < k - 1; j++) f ? this.tri(ring[0], ring[j + 1], ring[j], c, mat) : this.tri(ring[0], ring[j], ring[j + 1], c, mat);
    return this;
  }
  // plate: polygon [x, z] extruded in y (lies flat); turn it with at()
  plate(poly, th, col = 'hull', mat = M.hull, y = 0) { mat = pane(col, mat);
    let A = 0; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; A += p[0] * q[1] - q[0] * p[1]; });
    const pg = A > 0 ? poly : [...poly].reverse(), c = this.c(col), h = th / 2, sh = new THREE.Shape(pg.map((p) => new THREE.Vector2(...p)));
    for (const f of THREE.ShapeUtils.triangulateShape(sh.getPoints(), [])) { const [a, b, d] = f.map((i) => pg[i]);
      this.tri(V(a[0], y + h, a[1]), V(d[0], y + h, d[1]), V(b[0], y + h, b[1]), c, mat); this.tri(V(a[0], y - h, a[1]), V(b[0], y - h, b[1]), V(d[0], y - h, d[1]), c, mat); }
    pg.forEach((p, i) => { const q = pg[(i + 1) % pg.length]; this.quad(V(p[0], y - h, p[1]), V(p[0], y + h, p[1]), V(q[0], y + h, q[1]), V(q[0], y - h, q[1]), c, mat); });
    return this;
  }
  fin(poly, th, col, mat, z = 0) { return this.at(0, 0, z, (k) => k.plate(poly, th, col, mat), -Math.PI / 2); }  // polygon [x, y], standing plate
  strut(a, b, r, col = 'dark', mat = M.dark, k = 5) { const d = V(...b).sub(V(...a)), l = d.length(); this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(V(...a), new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d.normalize()), V(1, 1, 1))); this.loft([[0, r, r], [l, r, r]], ngon(k), col, mat); this.m = this.st.pop(); return this; }
  // ---- engineering parts
  truss(x0, x1, s, y = 0, z = 0, col = 'truss', r = s * .055, bay = s * 1.5) {
    const n = Math.max(1, Math.round(Math.abs(x1 - x0) / bay)), h = s / 2, C = [[h, h], [h, -h], [-h, -h], [-h, h]], c = this.pal.truss ? col : 'dark';
    for (const [a, b] of C) this.strut([x0, y + a, z + b], [x1, y + a, z + b], r, c, M.bare, 4);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, X = x0 + (x1 - x0) * (i + 1) / n;
      for (let j = 0; j < 4; j++) { const [a, b] = C[j], [d, e] = C[(j + 1) % 4]; this.strut([x, y + a, z + b], [x, y + d, z + e], r * .7, c, M.bare, 3); if (i < n) this.strut(i % 2 ? [x, y + a, z + b] : [x, y + d, z + e], i % 2 ? [X, y + d, z + e] : [X, y + a, z + b], r * .6, c, M.bare, 3); } }
    return this;
  }
  bell(x, y, z, r, o = {}) { // engine: throat, bell, hot core; exhaust along -x
    const l = o.len || r * 1.5, pr = o.prof || 'round', w = o.wide || 1, S = (a) => a.map(([q, k]) => [x - q * l, r * k * w, r * k, y, z]);
    this.loft(S([[-.5, .5], [-.2, .62], [0, .42], [.25, .62], [.6, .85], [1, 1]]), pr, o.col || 'dark', M.bare, { open: true });
    this.loft(S([[1, .93], [.6, .78], [.25, .55], [.1, .4]]), pr, 'dark', M.hot, { open: true });
    this.loft([[x - l * .16, r * .5 * w, r * .5, y, z], [x - l * .2, r * .5 * w, r * .5, y, z]], pr, 'engine', M.glow);
    const p = V(x - l, y, z).applyMatrix4(this.m), s = V(1, 0, 0).transformDirection(this.m); this.engines.push({ p, r: r * (o.wide || 1) * this.m.getMaxScaleOnAxis(), h: r, d: s.negate() }); return this;
  }
  bells(n, x, R, r, o) { return this.radial(n, (k) => k.bell(x, R, 0, r, o), o?.a0 || 0); }
  turret(x, y, z, s, o = {}) { // twin/triple gun house on a barbette
    const b = o.b || 2, L = o.len || 2.6, el = o.el || .06, up = o.up ?? 1;
    return this.at(x, y, z, (k) => { k.at(0, 0, 0, (q) => q.loft([[0, s * .62, s * .62], [s * .3, s * .58, s * .58]], 'round', 'dark', M.dark), 0, 0, Math.PI / 2);
      k.box(-s * .1, s * .58, 0, s * 1.7, s * .6, s * 1.35, o.col || 'hull', M.hull, { taper: [.8, .55], bevel: s * .09, rise: -s * .08 }); k.box(-s * .55, s * .95, 0, s * .4, s * .16, s * .5, 'dark', M.dark);
      for (let i = 0; i < b; i++) { const q = (i - (b - 1) / 2) * s * .42; k.at(s * .65, s * .56, q, (g) => { g.cyl(0, s * L, s * .1, s * .075, 0, 0, 'dark', M.bare); g.cyl(0, s * L * .4, s * .15, s * .13, 0, 0, 'hull2', M.plain); g.cyl(s * L * .94, s * L, s * .11, s * .11, 0, 0, 'dark', M.bare); }, 0, 0, el); } }, up < 0 ? Math.PI : 0, o.ry || 0);
  }
  pd(x, y, z, s, up = 1) { return this.at(x, y, z, (k) => { k.ball(0, s * .3, 0, s * .55, 'hull2', M.plain, 1, 6); for (const q of [-.2, .2]) k.strut([0, s * .4, q * s], [s * 1.5, s * .75, q * s], s * .07, 'dark', M.bare, 5); }, up < 0 ? Math.PI : 0); }
  vls(x, y, z, nx, nz, s, col = 'hull2', o = {}) { // missile cell deck
    this.box(x, y, z, nx * s + s * .5, s * .7, nz * s + s * .5, col, M.plain);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const X = x + (i - (nx - 1) / 2) * s, Z = z + (j - (nz - 1) / 2) * s; this.box(X, y + s * .38, Z, s * .78, s * .16, s * .78, (i * 7 + j * 3) % (o.accent || 11) === 0 ? 'trim' : 'dark', M.plain, { bevel: s * .06 }); }
    return this;
  }
  bridge(x, y, z, s, o = {}) { // stepped command block with a glass band
    this.marks.bridge ??= V(x, y, z).applyMatrix4(this.m).toArray();
    this.box(x, y, z, s * 2.2, s * .8, s * 1.8, o.col || 'hull', M.win, { taper: [.86, .8] }); this.box(x - s * .15, y + s * .62, z, s * 1.5, s * .5, s * 1.3, 'hull2', M.hull, { taper: [.85, .75] });
    this.box(x + s * .42, y + s * .64, z, s * .62, s * .2, s * 1.18, 'window', [.2, 0, .8, 0], { taper: [.8, .9] }); this.box(x - s * .4, y + s * 1, z, s * .5, s * .35, s * .8, 'dark', M.dark);
    if (o.mast !== 0) { this.strut([x - s * .4, y + s, z], [x - s * .5, y + s * 2.4, z], s * .05); this.strut([x - s * .45, y + s * 1.7, z - s * .5], [x - s * .45, y + s * 1.7, z + s * .5], s * .035); } return this;
  }
  dish(x, y, z, r, rx = 0, ry = 0, rz = 0) { return this.at(x, y, z, (k) => { k.loft([[0, r * .1, r * .1], [r * .12, r * .55, r * .55], [r * .34, r, r]], 'round', 'hull', M.plain, { open: true }); k.loft([[r * .33, r * .98, r * .98], [r * .15, r * .54, r * .54], [r * .06, .01, .01]], 'round', 'hull2', M.plain, { open: true }); k.strut([0, 0, 0], [r * .7, 0, 0], r * .03); k.cyl(r * .65, r * .75, r * .08); }, rx, ry, rz); }
  hangar(x, y, z, l, h, w) { // recessed lit bay, opening to +z
    this.box(x, y, z, l * 1.12, h * 1.4, w * .5, 'dark', M.dark); this.box(x, y, z + w * .27, l, h, w * .06, 'bay', [.8, 0, .55, 0], { bevel: .01 });
    this.row(Math.max(3, Math.round(l / h / .9)), x - l / 2, x + l / 2, (q) => this.box(q, y, z + w * .32, h * .1, h * 1.1, w * .12, 'dark', M.dark)); this.box(x, y + h * .6, z + w * .34, l * 1.05, h * .14, w * .2, 'trim', M.haz); return this.box(x, y - h * .6, z + w * .42, l * 1.05, h * .1, w * .5, 'hull2', M.hull); }
  rad(x, y, z, l, w, o = {}) { // radiator panel with ribs, root at z, extends to +z
    this.plate([[x - l / 2, z], [x + l / 2, z], [x + l / 2 * (o.tip ?? 1), z + w], [x - l / 2 * (o.back ?? 1), z + w]], Math.min(l, w) * .012 + .2, o.col || 'rad', o.mat || M.plain, y);
    const n = o.n || Math.max(3, Math.round(w / l * 3)); for (let i = 1; i < n; i++) this.box(x, y, z + w * i / n, l * (1 + ((o.tip ?? 1) - 1) * i / n), Math.min(l, w) * .03 + .3, w * .012 + .15, 'dark', M.bare); for (const e of [-.5, 0, .5]) this.strut([x + l * e, y, z], [x + l * e * (o.tip ?? 1), y, z + w], Math.min(l, w) * .012 + .12, 'dark', M.bare, 4); return this; }
  tank(x, y, z, r, l, col = 'tank', mat = M.hull) { this.loft([0, .25, .5, .72, .88, 1].map((t) => [x - l / 2 - r * .5 + t * r * .5, Math.max(.01, r * Math.sin(Math.acos(1 - t))), Math.max(.01, r * Math.sin(Math.acos(1 - t))), y, z]).concat([1, .88, .72, .5, .25, 0].map((t) => [x + l / 2 + r * .5 - t * r * .5, Math.max(.01, r * Math.sin(Math.acos(1 - t))), Math.max(.01, r * Math.sin(Math.acos(1 - t))), y, z])), 'round', col, mat, { open: true });
    for (const e of [-.3, .3]) this.cyl(x + l * e - r * .04, x + l * e + r * .04, r * 1.03, r * 1.03, y, z, 'dark', M.bare); return this; }
  reactor(x, y, z, r) { this.marks.reactor ??= V(x, y, z).applyMatrix4(this.m).toArray(); this.cyl(x - r * .9, x + r * .9, r, r, y, z, 'hull2', M.bare, 'oct'); for (const e of [-.6, 0, .6]) this.ring(x + r * e, r * 1.04, r * .1, r * .13, 'dark', M.bare, { y, z, n: 24 }); for (const e of [-.3, .3]) this.ring(x + r * e, r * 1.0, r * .05, r * .05, 'engine', M.glow, { y, z, n: 24 }); return this; }
  folder(x, y, z, r, o = {}) { // Folder engine: a still, dark hoop round a sliver of wrong light
    this.marks.folder ??= V(x, y, z).applyMatrix4(this.m).toArray();
    this.ring(x, r, r * .16, r * .2, o.col || 'dark', M.bare, { y, z, n: 40 }); this.ring(x, r * .8, r * .03, r * .05, 'fold', M.glow, { y, z, n: 40 }); this.ball(x, y, z, r * .24, 'fold', [.1, 0, .7, 0], 1, 8); for (let i = 0; i < 3; i++) this.at(x, y, z, (k) => k.strut([0, r * .24, 0], [0, r * .9, 0], r * .05), i * Math.PI * 2 / 3); return this; }
  cont(x, y, z, s, col) { this.box(x, y, z, s * 2.4, s, s, col, M.hull, { bevel: s * .04 }); for (const e of [-1.2, 1.2]) this.box(x + s * e, y, z, s * .08, s * 1.05, s * 1.05, 'dark', M.dark, { bevel: .01 }); return this; }
  greeb(x, y, z, l, w, n, s, up = 1) { for (let i = 0; i < n; i++) { const a = this.rand(.4, 1.6) * s, b = this.rand(.3, 1) * s, c = this.rand(.4, 1.4) * s; this.box(x + this.rand(-.5, .5) * l, y + up * b * .4, z + this.rand(-.5, .5) * w, a, b, c, this.r() < .5 ? 'hull2' : 'dark', M.plain, { bevel: s * .06 }); } return this; }
  mast(x, y, z, h, r = h * .012, up = 1) { this.strut([x, y, z], [x, y + h * up, z], r); for (const t of [.45, .7, .88]) this.strut([x, y + h * up * t, z - h * .1 * (1.2 - t)], [x, y + h * up * t, z + h * .1 * (1.2 - t)], r * .7); this.ball(x, y + h * up, z, r * 2, 'beacon', M.glow, 1, 5); return this; }
  light(x, y, z, r, col = 'beacon') { return this.ball(x, y, z, r, col, M.glow, 1, 5); }
  // ---- finish
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3)); g.setAttribute('mat', new THREE.BufferAttribute(new Float32Array(this.mat), 4));
    g.computeBoundingBox(); g.computeBoundingSphere(); g.userData = { engines: this.engines, marks: this.marks, tris: this.pos.length / 9 }; return g;
  }
}
