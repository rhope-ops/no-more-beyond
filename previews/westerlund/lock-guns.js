// Which barrel of a real ship fires, and that its line is free. Every shot, beam, flash and glow starts at the tip of a barrel that can turn to the target and does not fire through its own hull (the Maintainer, 2026-12-30)
//   const a = armsOf(actor)                one for each ship of the picture (show-weapons-kit.js). null: a ship whose guns are not in its model, such as a star
//   a.pick(['rail'], j, to, was) → { g, m, free, over }   shot number j of a volley to a point of the world, from a gun of the first kind that has a free one. was: the pick of the last picture; it stays while its line is free
//   a.aims(pick, to) → { muzzle, dir }      turns that gun and says where its shot leaves and which way its barrel points, in the world
//   a.roll(sets, to, from) → rad            how far the ship must roll round its long axis until each of these lists of kinds has a gun with a free line. from: the roll to begin with. 0: it is so already. null: no roll helps
//   a.cell(j, to) → { p, d }                the cell or tube that missile j leaves. a.tube(j, to): the same in the metres of the ship
//   new Solid(actor).meets(a, b, skip) → m  the first metal between two places of the ship, or Infinity
// All of it is counted in the metres of the ship itself, so a roll can be tried without moving anything
import { THREE, V } from './duel-fx.js'; import { guns, mouths } from './mouths.js'; import { gunAimDir } from './lock-real.js';
export const ARMS = { low: -.12, high: 1.5 /* rad: so far a barrel lifts */, fixed: .15 /* so far beside its axis a gun without a mount can still hit */, steps: 24 /* tries for half a roll */, cells: 72 /* in the length of the ship */, off: .35 /* m in front of the opening, where its own rim ends */ };
const A = V(), B = V(), C = V(), D = V(), S = V(), X = V(), M = new THREE.Matrix4(), N = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), I = new THREE.Matrix4(), ONE = V(1, 1, 1), solids = new WeakMap(), arms = new WeakMap();
// all metal of a ship in a box of cells, so a line is tested against the few triangles near it. One for each model
export class Solid {
  // mounts: the nodes that turn. A gun never stands in its own way
  constructor(g, mounts, len) {
    const T = [], id = [], inv = N.copy(g.matrixWorld).invert().clone(), p = V(), box = new THREE.Box3(); g.traverse((o) => { if (!o.isMesh || !(o.material?.isMeshStandardMaterial) || o.material.transparent) return; let own = -1; for (let q = o; q && q !== g; q = q.parent) { const i = mounts.indexOf(q); if (i >= 0) own = i; } const at = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : at.count, L = new THREE.Matrix4(), r = (m) => { for (let i = 0; i < n; i++) { p.fromBufferAttribute(at, ix ? ix.getX(i) : i).applyMatrix4(m); box.expandByPoint(p); T.push(p.x, p.y, p.z); if (i % 3 === 0) id.push(own); } }; M.multiplyMatrices(inv, o.matrixWorld); if (!o.isInstancedMesh) r(M); else for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, L); r(L.premultiply(M)); } });
    this.T = new Float32Array(T); this.id = new Int16Array(id); this.c = len / ARMS.cells; this.o = box.isEmpty() ? [0, 0, 0] : box.min.toArray(); this.n = box.isEmpty() ? [0, 0, 0] : box.max.toArray().map((x, i) => Math.floor((x - this.o[i]) / this.c) + 1); const count = new Uint32Array(this.n[0] * this.n[1] * this.n[2] + 1);
    this.each((c) => count[c + 1]++); for (let i = 1; i < count.length; i++) count[i] += count[i - 1]; this.at = count; this.l = new Uint32Array(count.at(-1)); const next = count.slice(); this.each((c, t) => { this.l[next[c]++] = t; }); this.seen = new Uint32Array(this.id.length); this.turn = 0;
  }
  each(fn) { const { T, o, c, n } = this; for (let t = 0; t < this.id.length; t++) { const i = t * 9, a = [0, 1, 2].map((j) => Math.floor((Math.min(T[i + j], T[i + 3 + j], T[i + 6 + j]) - o[j]) / c)), z = [0, 1, 2].map((j) => Math.floor((Math.max(T[i + j], T[i + 3 + j], T[i + 6 + j]) - o[j]) / c)); for (let x = a[0]; x <= z[0]; x++) for (let y = a[1]; y <= z[1]; y++) for (let w = a[2]; w <= z[2]; w++) fn(x + n[0] * (y + n[1] * w), t); } }
  meets(a, b, skip = -1) {
    const { T, o, c, n } = this, p = [a.x, a.y, a.z], d = [b.x - a.x, b.y - a.y, b.z - a.z], L = Math.hypot(...d) || 1; for (let j = 0; j < 3; j++) d[j] /= L; let t0 = 0, t1 = L; for (let j = 0; j < 3; j++) { const lo = o[j], hi = o[j] + n[j] * c; if (Math.abs(d[j]) < 1e-9) { if (p[j] < lo || p[j] > hi) return Infinity; continue; } let x = (lo - p[j]) / d[j], z = (hi - p[j]) / d[j]; if (x > z) [x, z] = [z, x]; t0 = Math.max(t0, x); t1 = Math.min(t1, z); } if (t0 > t1) return Infinity;
    const i = [0, 0, 0], s = [0, 0, 0], T1 = [0, 0, 0], dt = [0, 0, 0]; for (let j = 0; j < 3; j++) { const x = (p[j] + d[j] * (t0 + 1e-6) - o[j]) / c; i[j] = Math.min(n[j] - 1, Math.max(0, Math.floor(x))); s[j] = d[j] > 0 ? 1 : -1; T1[j] = Math.abs(d[j]) < 1e-9 ? Infinity : ((i[j] + (d[j] > 0 ? 1 : 0)) * c + o[j] - p[j]) / d[j]; dt[j] = Math.abs(c / (d[j] || 1e-12)); } const turn = ++this.turn; let best = Infinity;
    for (;;) {
      const q = i[0] + n[0] * (i[1] + n[1] * i[2]), end = Math.min(T1[0], T1[1], T1[2]); for (let k = this.at[q]; k < this.at[q + 1]; k++) { const t = this.l[k]; if (this.seen[t] === turn) continue; this.seen[t] = turn; if (skip >= 0 && this.id[t] === skip) continue; const h = hits(T, t * 9, p, d); if (h > 0 && h < best) best = h; }
      if (best <= end) return best <= L ? best : Infinity; if (end >= t1) return best <= L ? best : Infinity; const j = T1[0] === end ? 0 : T1[1] === end ? 1 : 2; i[j] += s[j]; if (i[j] < 0 || i[j] >= n[j]) return best <= L ? best : Infinity; T1[j] += dt[j];
    }
  }
}
// a line from p along d and one triangle: metres, or -1
function hits(T, i, p, d) { const ax = T[i], ay = T[i + 1], az = T[i + 2], ux = T[i + 3] - ax, uy = T[i + 4] - ay, uz = T[i + 5] - az, vx = T[i + 6] - ax, vy = T[i + 7] - ay, vz = T[i + 8] - az, hx = d[1] * vz - d[2] * vy, hy = d[2] * vx - d[0] * vz, hz = d[0] * vy - d[1] * vx, a = ux * hx + uy * hy + uz * hz; if (a > -1e-9 && a < 1e-9) return -1; const f = 1 / a, sx = p[0] - ax, sy = p[1] - ay, sz = p[2] - az, u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) return -1; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = f * (d[0] * qx + d[1] * qy + d[2] * qz); if (v < 0 || u + v > 1) return -1; return f * (vx * qx + vy * qy + vz * qz); }
export class Arms {
  constructor(x) {
    this.x = x; const { g } = x, rest = []; g.updateMatrixWorld(true); this.nodes = [];
    // all mounts at rest, then every opening is written down in the metres of the ship
    const list = mouths(x), mountOf = (m) => m.mount, node = (t) => x.s.node(t); for (const m of list) { const t = mountOf(m); if (t && !this.nodes.includes(node(t))) { const n = node(t); this.nodes.push(n); rest.push(n.matrix); n.matrix = I.clone(); n.matrixWorldNeedsUpdate = true; } } g.updateMatrixWorld(true); M.copy(g.matrixWorld).invert(); this.guns = {};
    for (const kind of ['rail', 'laser', 'beam', 'spine', 'guard']) this.guns[kind] = guns(x, kind).map((l) => { const t = mountOf(l[0]), n = t && node(t), o = { kind, i: 0, mount: n ? this.nodes.indexOf(n) : -1, node: n, l: l.map((m) => { m.now(); return { p: m.p.clone().applyMatrix4(M), d: m.d.clone().transformDirection(M), r: m.r }; }) }; if (n) { n.parent.updateWorldMatrix(true, false); o.up = M.clone().multiply(n.parent.matrixWorld); o.at = t.at.clone().applyMatrix4(o.up); o.c = t.axis.clone().transformDirection(o.up); o.t = t; o.amp = t.o.amp || 0; } return o; });
    this.cells = [...mouths(x, 'cell'), ...mouths(x, 'tube')].filter((m, i, l) => l.findIndex((q) => q.of === m.of) === i).map((m) => { m.now(); return { p: m.p.clone().applyMatrix4(M), d: m.d.clone().transformDirection(M) }; });
    this.solid = solids.get(x.u); if (!this.solid) solids.set(x.u, this.solid = new Solid(g, this.nodes, x.len)); this.nodes.forEach((n, i) => { n.matrix = rest[i]; /* until it fires, its mount looks round as before */ n.matrixWorldNeedsUpdate = true; }); g.updateMatrixWorld(true);
  }
  get armed() { return Object.values(this.guns).some((l) => l.length); }
  // gun o turns to l, a place of the ship: the turn in Q, the tip of barrel j in B. → { over: rad that it can't reach, wide: rad past the usual turn of its mount }
  turns(o, j, l) {
    const b = o.l[j % o.l.length]; if (!o.node) { B.copy(b.p); Q.identity(); const a = b.d.angleTo(D.copy(l).sub(b.p)); return { over: Math.max(0, a - ARMS.fixed), wide: a * .1 }; } const d = b.d, c = o.c; X.copy(d).addScaledVector(c, -d.dot(c)).normalize(); S.crossVectors(c, X); A.copy(b.p).sub(o.at); A.addScaledVector(d, -A.dot(d)); /* how far the barrel stands beside the foot */ const rest = Math.asin(Math.max(-1, Math.min(1, d.dot(c)))); Q.identity(); let over = 0, yaw = 0;
    for (let i = 0; i < 3; i++) { D.copy(l).sub(o.at).sub(B.copy(A).applyQuaternion(Q)); const h = D.dot(c), x = D.dot(X), z = D.dot(S); yaw = Math.atan2(z, x); const up = Math.atan2(h, Math.hypot(x, z)), at = Math.min(ARMS.high, Math.max(ARMS.low, up)); over = Math.abs(up - at); C.crossVectors(X, c); /* the axis that lifts it, before the turn */ Q.setFromAxisAngle(c, yaw).multiply(Q1.setFromAxisAngle(C, at - rest)); }
    B.copy(b.p).sub(o.at).applyQuaternion(Q).add(o.at); return { over, wide: Math.max(0, Math.abs(yaw) - o.amp) };
  }
  // is there metal of the ship between this barrel and the place? Also the barrel itself must stand clear when it is turned farther than usual
  free(o, j, l) { const q = this.turns(o, j, l); if (q.over > .02) return { ...q, free: false }; const m = D.copy(l).sub(B).normalize(), a = C.copy(B).addScaledVector(m, ARMS.off); if (this.solid.meets(a, l, o.mount) < Infinity) return { ...q, free: false }; if (q.wide > 0 && o.node) { X.copy(o.at).addScaledVector(o.c, S.copy(B).sub(o.at).dot(o.c)); if (this.solid.meets(X, B, o.mount) < Infinity) return { ...q, free: false }; } return { ...q, free: true }; }
  local(to) { return to.clone().applyMatrix4(M.copy(this.x.g.matrixWorld).invert()); }
  pick(kinds, j, to, was = null) {
    const l = this.local(to); if (was?.free && (!was.g.node || was.g.node.visible) && this.free(was.g, was.m, l).free) return was; let worst = null; for (const kind of kinds) { const L = this.guns[kind]; if (!L?.length) continue; const ok = []; for (const g of L) { if (g.node && !g.node.visible) continue; const q = this.free(g, 0, l); if (q.free) ok.push({ g, w: q.wide }); else if (!worst || q.over < worst.over) worst = { g, m: j, free: false, over: q.over }; } if (!ok.length) continue; ok.sort((a, b) => a.w - b.w); /* the shots of a volley leave from different guns, those first that stand best. A second round takes the next barrel */ const near = ok.filter((q) => q.w <= ok[Math.min(ok.length, 4) - 1].w + 1e-6), { g } = near[j % near.length]; for (let i = 0; i < g.l.length; i++) { const m = (Math.floor(j / near.length) + i) % g.l.length; if (this.free(g, m, l).free) return { g, m, free: true, over: 0 }; } } return worst;
  }
  aims(p, to) { const l = this.local(to); this.turns(p.g, p.m, l); const o = p.g, W = this.x.g.matrixWorld, muzzle = B.clone().applyMatrix4(W), dir = o.l[p.m % o.l.length].d.clone().applyQuaternion(Q).transformDirection(W); if (o.node && o.realIdx == null) { /* non-real mounts turn directly; real mounts are driven smoothly by slew() */ Q1.setFromRotationMatrix(o.up); const q = Q1.clone().invert().multiply(Q).multiply(Q1), t = o.t.at; o.node.matrix = N.compose(t, q, ONE).multiply(M.makeTranslation(-t.x, -t.y, -t.z)).clone(); o.node.matrixWorldNeedsUpdate = true; o.node.updateWorldMatrix(true, true); } return { muzzle, dir }; }
  roll(sets, to, from = 0) { const l = this.local(to), y = l.y, z = l.z, test = (r) => { r += from; l.y = y * Math.cos(r) + z * Math.sin(r); l.z = z * Math.cos(r) - y * Math.sin(r); return sets.every((kinds) => kinds.some((k) => this.guns[k]?.some((g) => (!g.node || g.node.visible) && this.free(g, 0, l).free))); }; if (test(0)) return 0; for (let i = 1; i <= ARMS.steps; i++) for (const s of [1, -1]) if (test(s * i * Math.PI / ARMS.steps)) return s * i * Math.PI / ARMS.steps; return null; }
  // bind each 3D turning mount to its matching real gun in real.guns (once) and slew smoothly every frame
  bindReal(real) {
    if (this._bound === real || !real?.guns?.length) return;
    this._bound = real;
    const all = Object.values(this.guns).flat().filter((o) => o.node);
    const used = new Set();
    for (const o of all) {
      let best = -1, bestD = Infinity;
      for (const g of real.guns) {
        if (!g.turn || used.has(g.idx)) continue;
        const d = (o.at.x - g.p[0]) ** 2 + (o.at.y - g.p[1]) ** 2 + (o.at.z - g.p[2]) ** 2;
        if (d < bestD) { bestD = d; best = g.idx; }
      }
      if (best >= 0) { used.add(best); o.realIdx = best; o.curYaw = real.guns[best].yaw; o.curPitch = real.guns[best].pitchNow; }
    }
  }
  slew(real, dt = 0) {
    if (!real?.guns?.length) return;
    this.bindReal(real);
    const all = Object.values(this.guns).flat(), L = V();
    for (const o of all) {
      if (!o.node || o.realIdx == null) continue;
      const g = real.guns[o.realIdx]; if (!g) continue;
      if (g.hurt >= 2) { o.node.visible = false; continue; }
      o.node.visible = true;
      o.curYaw = g.yaw; o.curPitch = g.pitchNow;
      const ad = gunAimDir(g);
      L.set(ad[0], ad[1], ad[2]).multiplyScalar(1000).add(o.at);
      this.turns(o, 0, L);
      Q1.setFromRotationMatrix(o.up);
      const q = Q1.clone().invert().multiply(Q).multiply(Q1), t = o.t.at;
      o.node.matrix = N.compose(t, q, ONE).multiply(M.makeTranslation(-t.x, -t.y, -t.z)).clone();
      o.node.matrixWorldNeedsUpdate = true;
    }
  }
  // Exact world muzzle & barrel direction of a specific real gun using its current smoothly-slewed pose (no snapping)
  muzzleOf(realIdx, real) {
    const g = real?.guns?.[realIdx]; if (!g || g.hurt >= 2) return null;
    const W = this.x.g.matrixWorld, ad = gunAimDir(g);
    const o = Object.values(this.guns).flat().find((x) => x.realIdx === realIdx && (!x.node || x.node.visible));
    const muzzle = (o ? o.at.clone() : V(g.p[0], g.p[1], g.p[2])).applyMatrix4(W);
    const dir = V(ad[0], ad[1], ad[2]).transformDirection(W).normalize();
    return { muzzle, dir };
  }
  pop(localP) {
    const W = this.x.g.matrixWorld, pL = V(localP[0], localP[1], localP[2]);
    let best = null, bestD = Infinity;
    for (const o of Object.values(this.guns).flat()) {
      if (!o.node || !o.node.visible) continue;
      const d = o.at.distanceToSquared(pL);
      if (d < bestD) { bestD = d; best = o; }
    }
    if (best) best.node.visible = false;
    const pos = (best ? best.at.clone() : pL.clone()).applyMatrix4(W);
    const norm = (best ? best.c.clone() : V(0, 1, 0)).transformDirection(W).normalize();
    const scale = best?.l?.[0]?.r ? Math.max(3, best.l[0].r * 6) : Math.max(6, this.x.len * .018);
    return { pos, norm, scale, barrels: best?.l?.length || 2 };
  }
  // cells do not turn. Those that open towards the target come first, and neighbours of a salvo lie far apart
  tube(j, to) { if (!this.cells.length) return null; const l = this.local(to).normalize(), best = Math.max(...this.cells.map((c) => c.d.dot(l))), ok = this.cells.filter((c) => c.d.dot(l) > best - .1), c = ok[Math.floor(((j * .382) % 1) * ok.length)]; return { p: c.p.clone(), d: c.d.clone() }; }
  cell(j, to) { const c = this.tube(j, to), W = this.x.g.matrixWorld; if (c) { c.p.applyMatrix4(W); c.d.transformDirection(W); } return c; }
}
export const armsOf = (x) => { if (!x.s?.node || !mouths(x).length) return null; let a = arms.get(x); if (!a) { a = new Arms(x); arms.set(x, a.armed || a.cells.length ? a : a = { armed: false, cells: [] }); } return a.armed ? a : null; };
