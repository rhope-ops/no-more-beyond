/* W3: weapon VFX proposals for DRN (Drone Array) and CLR (Concurrent Limit Removal).
   Visual and animation only. Counts, arcs and reach shown per rank are illustrative, not new sheet values.
   Every stage loops 20 s: RANK 1 -> RANK 10 -> LEGENDARY -> MYTHIC, 5 s each. Pooled typed arrays, glow only via PB.stamp. */
(function () {
'use strict';
const PB = window.PB, T = PB.TOK, TAU = Math.PI * 2, rgba = PB.rgba, clamp = PB.clamp;
const PL = 5, LOOP = 20, NODASH = [];
let CX = 0, CY = 0, K = 1;                                       // active camera (module scratch, set per frame)
const SX = (x, y) => CX + (x - y) * .8660254 * K, SY = (x, y, z) => CY + ((x + y) * .5 - (z || 0)) * K;
let rs = 987654; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
const SWC = {};                                                  // swarm cache by stage id (arrays survive restarts)

/* ---------- pooled effect helpers ---------- */
class Flash {                                                    // ring buffer of additive stamps
  constructor(cap) { this.cap = cap; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.z = new Float32Array(cap); this.life = new Float32Array(cap); this.max = new Float32Array(cap); this.sz = new Float32Array(cap); this.w = 0 }
  add(x, y, z, life, sz) { const i = this.w++ % this.cap; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.life[i] = this.max[i] = life; this.sz[i] = sz }
  draw(ctx, dt, col, a) { for (let i = 0; i < this.cap; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; if (this.life[i] <= 0) continue; PB.stamp(ctx, col, SX(this.x[i], this.y[i]), SY(this.x[i], this.y[i], this.z[i]), this.sz[i], a * this.life[i] / this.max[i]) } }
}
class Shards {                                                   // short debris lines with gravity
  constructor(cap) { this.cap = cap; this.n = 0; this.w = 0; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.z = new Float32Array(cap); this.vx = new Float32Array(cap); this.vy = new Float32Array(cap); this.vz = new Float32Array(cap); this.a = new Float32Array(cap); this.life = new Float32Array(cap) }
  add(x, y, z, sp, vz, life) { const i = this.n < this.cap ? this.n++ : (this.w++ % this.cap), a = rnd() * TAU, s = sp * (.4 + rnd() * .8); this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = Math.cos(a) * s; this.vy[i] = Math.sin(a) * s; this.vz[i] = vz * (.5 + rnd()); this.a[i] = a; this.life[i] = life }
  burst(x, y, k, sp, life) { for (let j = 0; j < k; j++) this.add(x, y, 3, sp, 40, life) }
  update(dt) { for (let i = 0; i < this.n; i++) { this.life[i] -= dt; if (this.life[i] <= 0) { const j = --this.n; this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.z[i] = this.z[j]; this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.vz[i] = this.vz[j]; this.a[i] = this.a[j]; this.life[i] = this.life[j]; i--; continue } this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.vz[i] -= 140 * dt; this.z[i] = Math.max(0, this.z[i] + this.vz[i] * dt) } }
  draw(ctx, col, lw, alpha) { if (!this.n) return; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.globalAlpha = alpha; ctx.beginPath(); for (let i = 0; i < this.n; i++) { const c = Math.cos(this.a[i]) * 4, s = Math.sin(this.a[i]) * 4; ctx.moveTo(SX(this.x[i], this.y[i]), SY(this.x[i], this.y[i], this.z[i])); ctx.lineTo(SX(this.x[i] + c, this.y[i] + s), SY(this.x[i] + c, this.y[i] + s, this.z[i])) } ctx.stroke(); ctx.globalAlpha = 1 }
}
class Rings {                                                    // expanding ground ellipses (one stroke batch)
  constructor(cap) { this.cap = cap; this.w = 0; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.r = new Float32Array(cap); this.vr = new Float32Array(cap); this.life = new Float32Array(cap) }
  add(x, y, r, vr, life) { const i = this.w++ % this.cap; this.x[i] = x; this.y[i] = y; this.r[i] = r; this.vr[i] = vr; this.life[i] = life }
  draw(ctx, dt, col, lw, alpha) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.globalAlpha = alpha; ctx.beginPath(); for (let i = 0; i < this.cap; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; if (this.life[i] <= 0) continue; this.r[i] += this.vr[i] * dt; const sx = SX(this.x[i], this.y[i]), sy = SY(this.x[i], this.y[i], 0); ctx.moveTo(sx + this.r[i] * 1.2247 * K, sy); ctx.ellipse(sx, sy, this.r[i] * 1.2247 * K, this.r[i] * .7071 * K, 0, 0, TAU) } ctx.stroke(); ctx.globalAlpha = 1 }
}
class Segs {                                                     // short-lived segments (stitches, columns)
  constructor(cap) { this.cap = cap; this.w = 0; this.a = new Float32Array(cap); this.b = new Float32Array(cap); this.c = new Float32Array(cap); this.d = new Float32Array(cap); this.life = new Float32Array(cap) }
  add(a, b, c, d, life) { const i = this.w++ % this.cap; this.a[i] = a; this.b[i] = b; this.c[i] = c; this.d[i] = d; this.life[i] = life }
}
const HUD = (ctx, o, p, sub, kills, name, col) => {
  PB.label(ctx, ['RANK 1', 'RANK 10', 'LEGENDARY', 'MYTHIC'][p] + (sub ? ' · ' + sub[p] : ''), 12, 18, col, 11);
  PB.label(ctx, 'KILLS ' + kills, o.w - 12, 18, T.dim, 10, 'right');
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i === p ? col : 'rgba(255,255,255,.14)'; ctx.fillRect(12 + i * 22, o.h - 14, 18, 3) }
  PB.label(ctx, name, o.w - 12, o.h - 10, T.dim, 10, 'right');
};
const sprDrone = col => PB.cached('w3drone' + col, 28, 28, g => { g.fillStyle = T.obsidian; g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.moveTo(14, 3); g.lineTo(22, 14); g.lineTo(14, 25); g.lineTo(6, 14); g.closePath(); g.fill(); g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(14, 14, 2.2, 0, TAU); g.fill() });

/* =====================================================================
   DRN: shared engine. Perimeter turns at 1.6 rad/s, 3+ drones on radius 150, link half-width 5, 25% slow while enhanced.
   ===================================================================== */
const DN = [3, 5, 6, 6], DRATE = [1.7, 2.2, 2.8, 3.4], DSUB = ['CONVENTIONAL', 'NVN ENHANCED', 'NVN ENHANCED', 'NVN ENHANCED'];
function drnNew(id) {
  const sw = SWC[id] || (SWC[id] = new PB.Swarm(1500, { radius: 310, inner: 70, seed: 11 }));
  return { sw, p: -1, kills: 0, sn: .9, shot: 0, ht: new Float32Array(1500), dx: new Float32Array(12), dy: new Float32Array(12), sx: new Float32Array(12), sy: new Float32Array(12), ix: new Float32Array(12), iy: new Float32Array(12), tx: 0, ty: 0, bk: 0, bl: 0, bmax: .22, cam: { cx: 0, cy: 0, k: .78 },
    fl: new Flash(56), sh: new Shards(150), pg: new Rings(16), sti: new Segs(40) };
}
function drnKill(S, i) { const sw = S.sw; S.kills++; S.sh.burst(sw.x[i], sw.y[i], 3, 55, .55); S.pg.add(sw.x[i], sw.y[i], 2, 40, .25); const a = rnd() * TAU; sw.x[i] = Math.cos(a) * 302; sw.y[i] = Math.sin(a) * 302; sw.hp[i] = 1; S.ht[i] = 0 }
function drnStep(S, dt, n, rad, dep, enh, rate) {
  const sw = S.sw, N = sw.n, x = sw.x, y = sw.y, hp = sw.hp, ht = S.ht, lo = rad * Math.cos(Math.PI / n) - 9, hi = rad + 9;
  for (let i = 0; i < N; i++) {
    const px = x[i], py = y[i], r = Math.sqrt(px * px + py * py) || 1; let sp = 24;
    if (dep > .98 && r > lo && r < hi) {
      for (let k = 0; k < n; k++) {
        const k2 = k + 1 === n ? 0 : k + 1, ax = S.dx[k], ay = S.dy[k], bx = S.dx[k2] - ax, by = S.dy[k2] - ay;
        let u = ((px - ax) * bx + (py - ay) * by) / (bx * bx + by * by); u = u < 0 ? 0 : u > 1 ? 1 : u;
        const qx = ax + bx * u - px, qy = ay + by * u - py;
        if (qx * qx + qy * qy < 81) {                               // touching: half-width 5 plus enemy radius 4
          if (enh) sp *= .75; ht[i] -= dt;
          if (ht[i] <= 0) { ht[i] = .1; hp[i] -= rate * .1; S.fl.add(px, py, 5, .2, 13); S.sti.add(px, py, ax + bx * u, ay + by * u, .5); if (hp[i] <= 0) { drnKill(S, i); sp = 0 } }
          break;
        }
      }
    }
    if (r < 24) { drnKill(S, i); continue }
    x[i] = px - px / r * sp * dt; y[i] = py - py / r * sp * dt;
  }
}
function drnStage(id, name, linkFn, opt) {
  return (t, dt, ctx, o) => {
    const st = o.state; if (!st.s) st.s = drnNew(id); const S = st.s, sw = S.sw;
    const lk = o.tierIndex >= 0, p = PB.tierOf(o, Math.min(3, (t / PL) | 0)), lt = lk ? t % PL : t - p * PL, n = DN[p], enh = p > 0, col = enh ? T.nvn : T.sys;
    CX = o.w / 2; CY = o.h / 2 + 6; K = .78; S.cam.cx = CX; S.cam.cy = CY;
    if (S.lt > lt) S.p = -1; S.lt = lt;
    if (S.p !== p) { S.p = p; sw.reset(); S.ht.fill(0); S.kills = 0; S.sn = .9 }
    const dep = PB.ease.out(lt / .8), rad = 150 * dep, a0 = 1.6 * t;
    for (let k = 0; k < n; k++) { const a = a0 + k * TAU / n; S.dx[k] = Math.cos(a) * rad; S.dy[k] = Math.sin(a) * rad; S.sx[k] = SX(S.dx[k], S.dy[k]); S.sy[k] = SY(S.dx[k], S.dy[k], 11) }
    drnStep(S, dt, n, rad, dep, enh, DRATE[p]); S.sh.update(dt);
    S.sn -= dt;
    if (S.sn <= 0 && dep > .9) {                                    // passive sniper, 2.52 s pace, always cyan (free, not NVN)
      S.sn = 2.52;
      for (let tries = 0; tries < 6; tries++) { const a = rnd() * TAU, d = 190 + rnd() * 80, j = sw.nearest(Math.cos(a) * d, Math.sin(a) * d, 45); if (j >= 0) { S.tx = sw.x[j]; S.ty = sw.y[j]; S.bk = S.shot++ % n; S.bmax = S.bl = p === 3 ? .5 : .24; sw.hp[j] = 0; drnKill(S, j); S.pg.add(S.tx, S.ty, 3, 150, .35); S.fl.add(S.tx, S.ty, 4, .3, 34); break } }
    }
    sw.draw(ctx, S.cam, { cap: 1100 });
    S.sh.draw(ctx, T.bone, 1, .8);
    ctx.globalCompositeOperation = 'lighter';
    linkFn(ctx, S, p, lt, t, n, rad, col, dep, opt);
    S.pg.draw(ctx, dt, T.sys, 1, .6);
    S.fl.draw(ctx, dt, col, .4);
    // drones: hover shadow, halo, body
    ctx.globalCompositeOperation = 'source-over'; const spr = sprDrone(col);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); for (let k = 0; k < n; k++) { const gx = SX(S.dx[k], S.dy[k]), gy = SY(S.dx[k], S.dy[k], 0); ctx.moveTo(gx + 6, gy); ctx.ellipse(gx, gy, 6, 3, 0, 0, TAU) } ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < n; k++) { PB.stamp(ctx, col, S.sx[k], S.sy[k], 14, .3 + (S.sn < .3 && k === S.shot % n ? .5 : 0)); }
    ctx.globalCompositeOperation = 'source-over';
    for (let k = 0; k < n; k++) ctx.drawImage(spr, S.sx[k] - 8, S.sy[k] - 8, 16, 16);
    if (p === 3) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = T.omni; ctx.lineWidth = 1; ctx.beginPath(); for (let k = 0; k < n; k++) { ctx.moveTo(S.sx[k] + 7, S.sy[k]); ctx.arc(S.sx[k], S.sy[k], 7, 0, TAU) } ctx.stroke(); ctx.globalCompositeOperation = 'source-over' }
    // sniper beam (always cyan; escalation = rails and omni core)
    if (S.bl > 0) {
      S.bl -= dt; const f = S.bl / S.bmax, bx = S.sx[S.bk % n], by = S.sy[S.bk % n], ex = SX(S.tx, S.ty), ey = SY(S.tx, S.ty, 4);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(T.sys, .22 * f); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = rgba(T.sys, .95 * f); ctx.lineWidth = 1.3; ctx.beginPath();
      if (p >= 2) { const nx = (ey - by), ny = -(ex - bx), L = Math.hypot(nx, ny) || 1, ox = nx / L * 2, oy = ny / L * 2; ctx.moveTo(bx + ox, by + oy); ctx.lineTo(ex + ox, ey + oy); ctx.moveTo(bx - ox, by - oy); ctx.lineTo(ex - ox, ey - oy) } else { ctx.moveTo(bx, by); ctx.lineTo(ex, ey) }
      ctx.stroke();
      if (p === 3) { ctx.strokeStyle = rgba(T.omni, .9 * f); ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex + (ex - bx) * .35, ey + (ey - by) * .35); ctx.stroke() }
      ctx.lineCap = 'butt'; ctx.globalCompositeOperation = 'source-over';
    }
    HUD(ctx, o, p, DSUB, S.kills, name, col);
  };
}
/* polygon path through the drone screen points, optionally scaled about the player */
function poly(ctx, S, n, sc, rot) {
  const px = SX(0, 0), py = SY(0, 0, 11);
  for (let k = 0; k < n; k++) {
    let x = S.sx[k], y = S.sy[k]; x = px + (x - px) * sc; y = py + (y - py) * sc;
    k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
}
function innerPts(S, n, rad, sc, ang) {                          // nested polygon points (world) -> S.ix/iy screen
  for (let k = 0; k < n; k++) { const a = ang + k * TAU / n, x = Math.cos(a) * rad * sc, y = Math.sin(a) * rad * sc; S.ix[k] = SX(x, y); S.iy[k] = SY(x, y, 11) }
}

/* ---- DRN 1: rotating dashed perimeter, escalating line layers (approved look as baseline) ---- */
function links1(ctx, S, p, lt, t, n, rad, col, dep) {
  const a = clamp(dep * 1.2 - .2, 0, 1); if (a <= 0) return;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba(col, (.09 + .03 * p) * a); ctx.lineWidth = 10 * K * 1.1; ctx.beginPath(); poly(ctx, S, n, 1); ctx.stroke();                 // half-width 5 band
  ctx.setLineDash([9, 6]); ctx.lineDashOffset = -t * 45; ctx.strokeStyle = rgba(col, .95 * a); ctx.lineWidth = 1.5 + .25 * p; ctx.beginPath(); poly(ctx, S, n, 1); ctx.stroke();
  if (p >= 1) { for (let e = 0; e < n; e++) for (let q = 0; q < 2; q++) { const u = (t * .55 + q * .5 + e * .13) % 1, e2 = (e + 1) % n; PB.stamp(ctx, col, S.sx[e] + (S.sx[e2] - S.sx[e]) * u, S.sy[e] + (S.sy[e2] - S.sy[e]) * u, 9, .5) } }
  ctx.setLineDash(NODASH);
  if (p >= 2) {                                                    // second line layer: counter-rotating inner polygon + spokes
    innerPts(S, n, rad, .58, -1.6 * t * .7); ctx.strokeStyle = rgba(col, .6 * a); ctx.lineWidth = 1; ctx.beginPath();
    for (let k = 0; k < n; k++) k ? ctx.lineTo(S.ix[k], S.iy[k]) : ctx.moveTo(S.ix[k], S.iy[k]); ctx.closePath();
    ctx.stroke(); ctx.strokeStyle = rgba(col, .22 * a); ctx.beginPath(); for (let k = 0; k < n; k++) { ctx.moveTo(S.sx[k], S.sy[k]); ctx.lineTo(S.ix[k], S.iy[k]) } ctx.stroke();
  }
  if (p === 3) { ctx.setLineDash([3, 11]); ctx.lineDashOffset = t * 60; ctx.strokeStyle = rgba(T.omni, .85 * a); ctx.lineWidth = .9; ctx.beginPath(); poly(ctx, S, n, 1); ctx.stroke(); ctx.setLineDash(NODASH) }
}

/* ---- DRN 2: Loom Threads, round 2 = Ribbon Veil curtain (interlink) + Dashed Perimeter interior (counter-rotating inner polygon and spokes) ---- */
function links2(ctx, S, p, lt, t, n, rad, col, dep) {
  links4(ctx, S, p, lt, t, n, rad, col, dep);
  const a = clamp(dep * 1.2 - .2, 0, 1); if (a <= 0) return; const q = [.45, .7, .85, 1][p];
  innerPts(S, n, rad, .58, -1.6 * t * .7); ctx.strokeStyle = rgba(col, .6 * a * q); ctx.lineWidth = 1; ctx.beginPath();
  for (let k = 0; k < n; k++) k ? ctx.lineTo(S.ix[k], S.iy[k]) : ctx.moveTo(S.ix[k], S.iy[k]); ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = rgba(col, .22 * a * q); ctx.beginPath(); for (let k = 0; k < n; k++) { ctx.moveTo(S.sx[k], S.sy[k]); ctx.lineTo(S.ix[k], S.iy[k]) } ctx.stroke();
  if (p >= 2) { innerPts(S, n, rad, .3, 1.6 * t * 1.3); ctx.strokeStyle = rgba(col, .5 * a); ctx.beginPath(); for (let k = 0; k < n; k++) k ? ctx.lineTo(S.ix[k], S.iy[k]) : ctx.moveTo(S.ix[k], S.iy[k]); ctx.closePath(); ctx.stroke() }
}

/* ---- DRN 3: prism fold (faces and creases) ---- */
function links3(ctx, S, p, lt, t, n, rad, col, dep) {
  const a = clamp(dep * 1.2 - .2, 0, 1); if (a <= 0) return; const px = SX(0, 0), py = SY(0, 0, 11);
  ctx.fillStyle = col;                                              // pass 1: fold faces, one lit face sweeps round
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, ph = (((t * 2.2 - k) % n) + n) % n, b = ph < 1.4 ? 1 - ph / 1.4 : 0; ctx.globalAlpha = (.035 + .13 * b) * a; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(S.sx[k], S.sy[k]); ctx.lineTo(S.sx[k2], S.sy[k2]); ctx.closePath(); ctx.fill() }
  ctx.globalAlpha = 1;
  ctx.setLineDash([9, 6]); ctx.lineDashOffset = -t * 45; ctx.strokeStyle = rgba(col, .95 * a); ctx.lineWidth = 1.5; ctx.beginPath(); poly(ctx, S, n, 1); ctx.stroke(); ctx.setLineDash(NODASH);
  ctx.strokeStyle = rgba(col, .3 * a); ctx.lineWidth = 1; ctx.beginPath(); for (let k = 0; k < n; k++) { ctx.moveTo(px, py); ctx.lineTo(S.sx[k], S.sy[k]) } ctx.stroke();   // creases
  const ns = p === 0 ? 0 : p === 1 ? 1 : p === 2 ? 2 : 3, sc = [.6, .7, .75];
  if (ns) {                                                          // nested folded polygons: rotated half a facet each
    ctx.strokeStyle = rgba(col, .55 * a); ctx.beginPath();
    for (let q = 0; q < ns; q++) { const s = ns === 1 ? .6 : ns === 2 ? [.7, .42][q] : [.75, .5, .28][q]; innerPts(S, n, rad, s, 1.6 * t + (q + 1) * Math.PI / n); for (let k = 0; k < n; k++) k ? ctx.lineTo(S.ix[k], S.iy[k]) : ctx.moveTo(S.ix[k], S.iy[k]); ctx.closePath() }
    ctx.stroke();
  }
  if (p === 3) { const k = Math.floor((((t * 2.2) % n) + n) % n); ctx.strokeStyle = rgba(T.omni, .9 * a); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(S.sx[k], S.sy[k]); ctx.stroke(); PB.stamp(ctx, T.omni, S.sx[k], S.sy[k], 12, .6) }
}

/* ---- DRN 4: ribbon veil (curtain between the drones) ---- */
const RH = [7, 14, 20, 24], RA = [.8, 1.8, 2.6, 3.2];
function links4(ctx, S, p, lt, t, n, rad, col, dep) {
  const a = clamp(dep * 1.2 - .2, 0, 1); if (a <= 0) return; const H = RH[p] * dep, am = RA[p];
  ctx.fillStyle = col; ctx.globalAlpha = (.1 + .03 * p) * a; ctx.beginPath();           // pass 1: curtain faces
  for (let e = 0; e < n; e++) { const e2 = (e + 1) % n, ax = S.dx[e], ay = S.dy[e], bx = S.dx[e2], by = S.dy[e2]; ctx.moveTo(SX(ax, ay), SY(ax, ay, 0)); ctx.lineTo(SX(bx, by), SY(bx, by, 0)); ctx.lineTo(SX(bx, by), SY(bx, by, H)); ctx.lineTo(SX(ax, ay), SY(ax, ay, H)); ctx.closePath() }
  ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = rgba(col, .45 * a); ctx.lineWidth = 1; ctx.beginPath();                // pass 2: ground line, posts, sliding streaks
  poly0(ctx, S, n, 0); for (let e = 0; e < n; e++) { ctx.moveTo(SX(S.dx[e], S.dy[e]), SY(S.dx[e], S.dy[e], 0)); ctx.lineTo(S.sx[e], S.sy[e]) }
  if (p >= 1) for (let e = 0; e < n; e++) { const e2 = (e + 1) % n; for (let j = 0; j < 6; j++) { const u = ((j / 6) + t * .25) % 1, x = S.dx[e] + (S.dx[e2] - S.dx[e]) * u, y = S.dy[e] + (S.dy[e2] - S.dy[e]) * u; ctx.moveTo(SX(x, y), SY(x, y, 0)); ctx.lineTo(SX(x, y), SY(x, y, H * (.5 + .5 * Math.sin(u * 20 + t * 3)))) } }
  ctx.stroke();
  ctx.strokeStyle = rgba(col, .95 * a); ctx.lineWidth = 1.5; ctx.beginPath();              // pass 3: waving top edge (+ mid dashed line from Legendary)
  for (let e = 0; e < n; e++) { const e2 = (e + 1) % n; for (let j = 0; j <= 10; j++) { const u = j / 10, x = S.dx[e] + (S.dx[e2] - S.dx[e]) * u, y = S.dy[e] + (S.dy[e2] - S.dy[e]) * u, z = H + am * Math.sin(u * 9 - t * 4 + e) * Math.sin(u * Math.PI); j ? ctx.lineTo(SX(x, y), SY(x, y, z)) : ctx.moveTo(SX(x, y), SY(x, y, z)) } }
  ctx.stroke();
  if (p >= 2) { ctx.setLineDash([4, 5]); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = rgba(col, .5 * a); ctx.lineWidth = 1; ctx.beginPath(); poly0(ctx, S, n, H * .5); ctx.stroke(); ctx.setLineDash(NODASH) }
  if (p === 3) { ctx.strokeStyle = rgba(T.omni, .85 * a); ctx.lineWidth = .9; ctx.beginPath(); poly0(ctx, S, n, H + am + 1); ctx.stroke(); for (let e = 0; e < n; e++) PB.stamp(ctx, T.omni, S.sx[e], SY(S.dx[e], S.dy[e], H), 9, .55) }
}
function poly0(ctx, S, n, z) { for (let k = 0; k < n; k++) { const x = SX(S.dx[k], S.dy[k]), y = SY(S.dx[k], S.dy[k], z); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y) } ctx.closePath() }

PB.stage('w3-drn-1', drnStage('w3-drn-1', 'DASHED PERIMETER · POLYGON ROTATE', links1), { loop: LOOP, h: 380 });
PB.stage('w3-drn-2', drnStage('w3-drn-2', 'LOOM THREADS · FILAMENT STITCH', links2), { loop: LOOP, h: 380 });
PB.stage('w3-drn-3', drnStage('w3-drn-3', 'PRISM FOLD · PRISM FOLD', links3), { loop: LOOP, h: 380 });
PB.stage('w3-drn-4', drnStage('w3-drn-4', 'RIBBON VEIL · RIBBON UNFURL', links4), { loop: LOOP, h: 380 });

/* =====================================================================
   CLR: shared engine. Charged sector; instant flash through the whole sector; energy carries 85% through each
   obstructing enemy; 1/2 and 3/4 marks on the climbing edge; shields break first. Arc, reach and energy per
   rank are illustrative only.
   ===================================================================== */
const NB = 16, BC = 72, CHA = [.35, .62, .8, .98], CRE = [360, 390, 420, 450], CE0 = [1, 1.5, 2.1, 2.8], CAIM = [-2.356, -1.75, -2.95, -2.356], FT = 1.9;
const CSUB = ['FULL CHARGE', 'FULL CHARGE', 'FULL CHARGE', 'FULL CHARGE'];
function clrNew(id, styleInit) {
  const sw = SWC[id] || (SWC[id] = new PB.Swarm(1700, { radius: 400, inner: 30, seed: 5 })), N = sw.n;
  const S = { sw, p: -1, kills: 0, fired: false, c: 0, aim: 0, ha: 0, R: 0, E0: 1, binD: new Float32Array(NB * BC), binE: new Float32Array(NB * BC), binI: new Int16Array(NB * BC), binN: new Uint8Array(NB), en: new Float32Array(N),
    sh: new Uint8Array(N), qi: new Int16Array(800), qt: new Float32Array(800), qn: 0, cam: { cx: 0, cy: 0, k: .62 }, fl: new Flash(64), shd: new Shards(170), pg: new Rings(24), col: new Segs(48), cr: new Float32Array(26 * 20), cl: new Float32Array(1400), ce: new Float32Array(700), cn: 0 };
  for (let i = 0; i < N; i++) S.sh[i] = sw.fam[i] === 6 && i % 2 === 0 ? 1 : 0;
  return S;
}
function clrFire(S, lt) {
  const sw = S.sw, N = sw.n, x = sw.x, y = sw.y, ha = S.ha, R = S.R, aim = S.aim; S.binN.fill(0); S.qn = 0; S.en.fill(0);
  for (let i = 0; i < N; i++) {
    if (!sw.alive[i]) continue; const dx = x[i], dy = y[i], d = Math.sqrt(dx * dx + dy * dy); if (d > R || d < 8) continue;
    let da = Math.atan2(dy, dx) - aim; da = Math.atan2(Math.sin(da), Math.cos(da)); if (da < -ha || da > ha) continue;
    const b = Math.min(NB - 1, ((da + ha) / (2 * ha) * NB) | 0), base = b * BC; let m = S.binN[b]; if (m >= BC) continue;
    let j = m; while (j > 0 && S.binD[base + j - 1] > d) { S.binD[base + j] = S.binD[base + j - 1]; S.binI[base + j] = S.binI[base + j - 1]; j-- }
    S.binD[base + j] = d; S.binI[base + j] = i; S.binN[b] = m + 1;
  }
  for (let b = 0; b < NB; b++) {
    let e = S.E0; const base = b * BC;
    for (let j = 0; j < S.binN[b]; j++) {
      const i = S.binI[base + j]; S.binE[base + j] = e; S.en[i] = e;
      if (S.sh[i]) { S.pg.add(x[i], y[i], 4, 90, .35); e *= .6 }  // shield eats energy, ring breaks
      if (e >= .16 && S.qn < 800) { S.qi[S.qn] = i; S.qt[S.qn++] = lt + S.binD[base + j] / R * .12 }
      e *= .85;
    }
  }
}
function clrKills(S, lt) {
  const sw = S.sw; for (let q = 0; q < S.qn; q++) {
    if (S.qt[q] > lt) continue; const i = S.qi[q]; S.qi[q] = S.qi[S.qn - 1]; S.qt[q] = S.qt[S.qn - 1]; S.qn--; q--;
    if (!sw.alive[i]) continue; S.kills++; S.fl.add(sw.x[i], sw.y[i], 4, .35, 16 + S.en[i] * 8); S.shd.burst(sw.x[i], sw.y[i], 2, 70, .6); sw.kill(i);
  }
}
/* sector outline paths, world -> iso */
function sectorPath(ctx, aim, ha, R, fill) {
  ctx.moveTo(SX(0, 0), SY(0, 0, 0));
  for (let j = 0; j <= 14; j++) { const a = aim - ha + j / 14 * 2 * ha, x = Math.cos(a) * R, y = Math.sin(a) * R; ctx.lineTo(SX(x, y), SY(x, y, 0)) }
  ctx.closePath();
}
function arcAt(ctx, aim, ha, r) { for (let j = 0; j <= 14; j++) { const a = aim - ha + j / 14 * 2 * ha, x = Math.cos(a) * r, y = Math.sin(a) * r; j ? ctx.lineTo(SX(x, y), SY(x, y, 0)) : ctx.moveTo(SX(x, y), SY(x, y, 0)) } }
/* climbing edge: ticks every 30 u, 1/2 mark = two bars, 3/4 mark = bar + pointer; returns nothing */
function climb(ctx, S, c, lt, col) {
  const ea = S.aim - S.ha, ca = Math.cos(ea), sa = Math.sin(ea), ia = ea + Math.PI / 2, ci = Math.cos(ia), si = Math.sin(ia), R = S.R, len = c * R;
  const P = (r, w, z) => { const x = ca * r + ci * w, y = sa * r + si * w; return [x, y] };
  ctx.strokeStyle = rgba(col, .85); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(SX(0, 0), SY(0, 0, 0)); ctx.lineTo(SX(ca * len, sa * len), SY(ca * len, sa * len, 0)); ctx.stroke();
  ctx.strokeStyle = rgba(col, .55); ctx.lineWidth = 1; ctx.beginPath();
  for (let r = 30; r <= R; r += 30) { const lit = r <= len, L = lit ? 7 : 4; if (!lit) continue; const x = ca * r, y = sa * r; ctx.moveTo(SX(x, y), SY(x, y, 0)); ctx.lineTo(SX(x + ci * L, y + si * L), SY(x + ci * L, y + si * L, 0)) }
  ctx.stroke();
  // marks (always drawn dim, bright once passed)
  for (let m = 0; m < 2; m++) {
    const f = m ? .75 : .5, r = R * f, on = c >= f, al = on ? 1 : .3;
    ctx.strokeStyle = rgba(on ? T.omni : col, al); ctx.lineWidth = on ? 1.6 : 1; ctx.beginPath();
    if (!m) { for (let s = -1; s <= 1; s += 2) { const x = ca * (r + s * 3), y = sa * (r + s * 3); ctx.moveTo(SX(x, y), SY(x, y, 0)); ctx.lineTo(SX(x + ci * 15, y + si * 15), SY(x + ci * 15, y + si * 15, 0)) } }
    else { const x = ca * r, y = sa * r, a = [x + ci * 3, y + si * 3], b = [x + ci * 22, y + si * 22], c1 = [x + ci * 12 + ca * 9, y + si * 12 + sa * 9], c2 = [x + ci * 12 - ca * 9, y + si * 12 - sa * 9]; ctx.moveTo(SX(a[0], a[1]), SY(a[0], a[1], 0)); ctx.lineTo(SX(b[0], b[1]), SY(b[0], b[1], 0)); ctx.moveTo(SX(c2[0], c2[1]), SY(c2[0], c2[1], 0)); ctx.lineTo(SX(b[0], b[1], 0), SY(b[0], b[1], 0)); ctx.lineTo(SX(c1[0], c1[1]), SY(c1[0], c1[1], 0)) }
    ctx.stroke();
    if (on) { const age = lt - (.3 + f * 1.5); if (age < .5) PB.stamp(ctx, T.omni, SX(ca * r + ci * 8, sa * r + si * 8), SY(ca * r + ci * 8, sa * r + si * 8, 0), 18 + age * 40, .7 * (1 - age / .5)) }
  }
  PB.stamp(ctx, col, SX(ca * len, sa * len), SY(ca * len, sa * len, 0), 14, .6);
}
/* clean double-edge climber (Fracture Chain): both side edges, sleek ticks, 1/2 = two bars, 3/4 = three bars, no arrow */
function climb2(ctx, S, c, lt, col) {
  const R = S.R, len = c * R;
  for (let side = -1; side <= 1; side += 2) {
    const ea = S.aim + side * S.ha, ca = Math.cos(ea), sa = Math.sin(ea), ia = ea - side * Math.PI / 2, ci = Math.cos(ia), si = Math.sin(ia);
    ctx.strokeStyle = rgba(col, .9); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(SX(0, 0), SY(0, 0, 0)); ctx.lineTo(SX(ca * len, sa * len), SY(ca * len, sa * len, 0)); ctx.stroke();
    ctx.strokeStyle = rgba(col, .6); ctx.lineWidth = 1; ctx.beginPath();
    for (let r = 30, i = 0; r <= R; r += 30, i++) { if (r > len) break; const L = i % 3 === 2 ? 8 : 4.5, x = ca * r, y = sa * r; ctx.moveTo(SX(x, y), SY(x, y, 0)); ctx.lineTo(SX(x + ci * L, y + si * L), SY(x + ci * L, y + si * L, 0)) }
    ctx.stroke();
    for (let m = 0; m < 2; m++) {
      const f = m ? .75 : .5, r = R * f, on = c >= f; ctx.strokeStyle = rgba(on ? T.omni : col, on ? 1 : .3); ctx.lineWidth = on ? 1.4 : 1; ctx.beginPath();
      for (let b = 0; b < m + 2; b++) { const rr = r + (b - (m + 1) / 2) * 4, x = ca * rr, y = sa * rr; ctx.moveTo(SX(x, y), SY(x, y, 0)); ctx.lineTo(SX(x + ci * 13, y + si * 13), SY(x + ci * 13, y + si * 13, 0)) }
      ctx.stroke();
      if (on) { const age = lt - (.3 + f * 1.5); if (age < .4) PB.stamp(ctx, T.omni, SX(ca * r + ci * 6, sa * r + si * 6), SY(ca * r + ci * 6, sa * r + si * 6, 0), 14 + age * 30, .6 * (1 - age / .4)) }
    }
    PB.stamp(ctx, col, SX(ca * len, sa * len), SY(ca * len, sa * len, 0), 11, .5);
  }
  if (c > .85) {                                                    // near full charge: tighter inner outline and brighter edges (more damage), no flash
    const k = (c - .85) / .15; ctx.strokeStyle = rgba(T.omni, .5 * k); ctx.lineWidth = 1; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha * .93, S.R * .96); ctx.stroke();
    ctx.strokeStyle = rgba(col, .55 * k); ctx.lineWidth = 2; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke();
  }
}
/* sorted-bin ray segments, energy tiered into 3 stroke passes */
function rays(ctx, S, f, jag, t) {
  for (let tier = 0; tier < 3; tier++) {
    ctx.beginPath(); let any = false;
    for (let b = 0; b < NB; b++) {
      const base = b * BC, n = S.binN[b], ang = S.aim - S.ha + (b + .5) / NB * 2 * S.ha, ca = Math.cos(ang), sa = Math.sin(ang); let r0 = 0, e = S.E0;
      for (let j = 0; j <= n; j++) {
        const r1 = j < n ? S.binD[base + j] : S.R, ee = e, tt = ee >= .55 * S.E0 ? 0 : ee >= .22 * S.E0 ? 1 : 2;
        if (tt === tier) {
          if (jag && j < n) { const i = S.binI[base + j], x0 = ca * r0, y0 = sa * r0, x1 = S.sw.x[i], y1 = S.sw.y[i], h1 = Math.sin(i * 12.9898 + b * 78.233) * 43758.5453, h2 = Math.sin(i * 39.346 + b * 11.135) * 24634.6345, mx = (x0 + x1) / 2 + ((h1 - Math.floor(h1)) - .5) * 12 * jag, my = (y0 + y1) / 2 + ((h2 - Math.floor(h2)) - .5) * 12 * jag; ctx.moveTo(SX(x0, y0), SY(x0, y0, 2)); ctx.lineTo(SX(mx, my), SY(mx, my, 2)); ctx.lineTo(SX(x1, y1), SY(x1, y1, 2)) }
          else { ctx.moveTo(SX(ca * r0, sa * r0), SY(ca * r0, sa * r0, 2)); ctx.lineTo(SX(ca * r1, sa * r1), SY(ca * r1, sa * r1, 2)) }
          any = true;
        }
        if (j < n) { e *= S.sh[S.binI[base + j]] ? .6 : 1; e *= .85 } r0 = r1;
      }
    }
    if (any) { ctx.lineWidth = [2.6, 1.6, .9][tier]; ctx.globalAlpha = [.95, .7, .4][tier] * f; ctx.strokeStyle = tier === 0 && S.p === 3 ? T.omni : T.sys; ctx.stroke() }
  }
  ctx.globalAlpha = 1;
}
function shieldRings(ctx, S) {
  const sw = S.sw, N = sw.n; ctx.strokeStyle = rgba(T.sys, .55); ctx.lineWidth = 1; ctx.beginPath(); let c = 0;
  for (let i = 0; i < N && c < 70; i++) { if (!S.sh[i] || !sw.alive[i]) continue; const sx = SX(sw.x[i], sw.y[i]), sy = SY(sw.x[i], sw.y[i], 3); ctx.moveTo(sx + 9, sy); ctx.ellipse(sx, sy, 9, 6, 0, 0, TAU); c++ }
  ctx.stroke();
}
function clrStage(id, name, style) {
  return (t, dt, ctx, o) => {
    const st = o.state; if (!st.s) st.s = clrNew(id); const S = st.s, sw = S.sw;
    const lk = o.tierIndex >= 0, p = PB.tierOf(o, Math.min(3, (t / PL) | 0)), lt = lk ? t % PL : t - p * PL;
    if (S.lt > lt) S.lastP = -1; S.lt = lt;
    CX = o.w / 2; CY = o.h / 2 + 70; K = .62; S.cam.cx = CX; S.cam.cy = CY; S.p = S.p === -1 ? -2 : S.p;
    if (S.lastP !== p) { S.lastP = p; sw.reset(); S.kills = 0; S.fired = false; S.aim = CAIM[p]; S.ha = CHA[p]; S.R = CRE[p]; S.E0 = CE0[p]; S.qn = 0; S.shd.n = 0; if (style.init) style.init(S, p) }
    const c = lt < .3 ? 0 : lt < FT ? clamp((lt - .3) / 1.5, 0, 1) : 0;
    if (lt < FT) sw.update(dt, 0, 0, 10);
    if (!S.fired && lt >= FT) { S.fired = true; clrFire(S, lt); style.onFire && style.onFire(S, p) }
    if (S.fired) clrKills(S, lt); S.shd.update(dt);
    sw.draw(ctx, S.cam, { cap: 1300 });
    ctx.globalCompositeOperation = 'lighter';
    shieldRings(ctx, S);
    const fa = lt - FT;
    if (lt < FT) { style.charge(ctx, S, p, lt, c, t) } else if (fa < 1.7) { style.fire(ctx, S, p, fa, lt, t) } else { ctx.strokeStyle = rgba(T.sys, .12); ctx.lineWidth = 1; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke() }
    S.pg.draw(ctx, dt, T.sys, 1.3, .7); S.fl.draw(ctx, dt, p === 3 ? T.omni : T.sys, .7);
    ctx.globalCompositeOperation = 'source-over';
    S.shd.draw(ctx, T.bone, 1, .8);
    PB.player(ctx, S.cam, 0, 0, t);
    // charge meter + state
    PB.meter(ctx, o.w / 2 - 60, o.h - 22, 120, lt < FT ? c : 0, T.sys, lt < FT ? 'CHARGE' : 'RELEASED');
    HUD(ctx, o, p, CSUB, S.kills, name, T.sys);
  };
}

/* ---- CLR 1: sector flash (approved language, escalated) ---- */
PB.stage('w3-clr-1', clrStage('w3-clr-1', 'SECTOR FLASH · SECTOR FLASH', {
  charge(ctx, S, p, lt, c, t) {
    ctx.strokeStyle = rgba(T.sys, .35 + .15 * c); ctx.lineWidth = 1; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke();
    ctx.fillStyle = T.sys; ctx.globalAlpha = .03 + .03 * c; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.fill(); ctx.globalAlpha = 1;
    climb(ctx, S, c, lt, T.sys);
    if (p >= 2) { ctx.strokeStyle = rgba(T.sys, .3); ctx.beginPath(); arcAt(ctx, S.aim, S.ha, S.R * .5); arcAt(ctx, S.aim, S.ha, S.R * .75); ctx.stroke() }
  },
  fire(ctx, S, p, fa, lt, t) {
    const f = Math.exp(-fa * 5), g = clamp(1 - fa / 1.6, 0, 1);
    ctx.fillStyle = p === 3 ? T.omni : T.sys; ctx.globalAlpha = (.5 * f + .06 * g); ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.fill(); ctx.globalAlpha = 1;
    rays(ctx, S, g, 0, t);
    ctx.strokeStyle = rgba(p === 3 ? T.omni : T.sys, .5 + .5 * f); ctx.lineWidth = 1.5 + 1.5 * f; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke();
    if (p >= 1) { ctx.strokeStyle = rgba(T.sys, .6 * g); ctx.lineWidth = 1; ctx.beginPath(); arcAt(ctx, S.aim, S.ha, S.R * (.5 + fa * .5 > 1 ? 1 : .5 + fa * .5)); if (p >= 2) arcAt(ctx, S.aim, S.ha, S.R * .75); ctx.stroke() }
  }
}), { loop: LOOP, h: 380 });

/* ---- CLR 2: fracture lance (ground cracks, jagged energy chain between obstructing enemies) ---- */
const CRN = [9, 13, 18, 24];
PB.stage('w3-clr-2', clrStage('w3-clr-2', 'FRACTURE CHAIN · FRACTURE SHATTER', {
  init(S, p) {
    const n = CRN[p]; for (let j = 0; j < n; j++) {
      const a = S.aim + ((j + .5) / n * 2 - 1) * S.ha * .97; let da = 0;
      for (let v = 0; v < 9; v++) { da += (rnd() - .5) * .05; const r = S.R * v / 8; S.cr[(j * 9 + v) * 2] = Math.cos(a + da) * r; S.cr[(j * 9 + v) * 2 + 1] = Math.sin(a + da) * r }
    }
  },
  onFire(S, p) { const n = CRN[p]; for (let j = 0; j < n * 2; j++) { const v = 1 + ((rnd() * 8) | 0), jj = (rnd() * n) | 0; S.shd.add(S.cr[(jj * 9 + v) * 2], S.cr[(jj * 9 + v) * 2 + 1], 2, 30, 90, .8) } },
  charge(ctx, S, p, lt, c, t) {
    const n = CRN[p], reach = c * 8; ctx.strokeStyle = rgba(T.sys, .55); ctx.lineWidth = 1; ctx.beginPath();
    for (let j = 0; j < n; j++) for (let v = 0; v < 9; v++) { if (v > reach + 1) break; const w = v <= reach ? 1 : reach - (v - 1), x = S.cr[(j * 9 + v) * 2], y = S.cr[(j * 9 + v) * 2 + 1], px = S.cr[(j * 9 + Math.max(0, v - 1)) * 2], py = S.cr[(j * 9 + Math.max(0, v - 1)) * 2 + 1], ex = px + (x - px) * Math.min(1, w), ey = py + (y - py) * Math.min(1, w); v ? ctx.lineTo(SX(ex, ey), SY(ex, ey, 0)) : ctx.moveTo(SX(0, 0), SY(0, 0, 0)) }
    ctx.stroke();
    ctx.strokeStyle = rgba(T.sys, .3); ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke();
    climb2(ctx, S, c, lt, T.sys);
  },
  fire(ctx, S, p, fa, lt, t) {
    const f = Math.exp(-fa * 4), g = clamp(1 - fa / 1.6, 0, 1), n = CRN[p];
    ctx.strokeStyle = rgba(p === 3 ? T.omni : T.sys, .35 + .6 * f); ctx.lineWidth = 1.2 + f * 1.4; ctx.beginPath();
    for (let j = 0; j < n; j++) for (let v = 0; v < 9; v++) v ? ctx.lineTo(SX(S.cr[(j * 9 + v) * 2], S.cr[(j * 9 + v) * 2 + 1]), SY(S.cr[(j * 9 + v) * 2], S.cr[(j * 9 + v) * 2 + 1], 0)) : ctx.moveTo(SX(0, 0), SY(0, 0, 0));
    ctx.stroke();
    rays(ctx, S, g, 1, t);
    if (p >= 2) { ctx.strokeStyle = rgba(T.sys, .4 * g); ctx.lineWidth = 1; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke() }
  }
}), { loop: LOOP, h: 380 });

/* ---- CLR 3: petal bloom (closed buds open to petals through the sector in one frame) ---- */
const PN = [5, 7, 9, 11];
function petals(ctx, S, p, grow, wid) {
  const n = PN[p], hw = S.ha / n * .96 * wid;
  for (let j = 0; j < n; j++) {
    const ca = S.aim + ((j + .5) / n * 2 - 1) * S.ha, tip = S.R * grow;
    for (let side = -1; side <= 1; side += 2) for (let v = 0; v <= 10; v++) {
      const u = v / 10, a = ca + side * hw * Math.sin(Math.PI * Math.pow(u, .7)), r = tip * u, x = Math.cos(a) * r, y = Math.sin(a) * r, X = SX(x, y), Y = SY(x, y, 0);
      (v || side > 0) ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
      if (v === 10 && side < 0) ctx.moveTo(SX(0, 0), SY(0, 0, 0));
    }
    ctx.moveTo(SX(0, 0), SY(0, 0, 0));
  }
}
PB.stage('w3-clr-3', clrStage('w3-clr-3', 'PETAL BLOOM · PETAL BLOOM', {
  charge(ctx, S, p, lt, c, t) {
    ctx.strokeStyle = rgba(T.sys, .55); ctx.lineWidth = 1; ctx.beginPath(); petals(ctx, S, p, .2 + .3 * c, .25 + .35 * c); ctx.stroke();
    ctx.strokeStyle = rgba(T.sys, .25); ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke();
    climb(ctx, S, c, lt, T.sys);
  },
  fire(ctx, S, p, fa, lt, t) {
    const f = Math.exp(-fa * 5), g = clamp(1 - fa / 1.6, 0, 1), ov = 1 + .12 * Math.sin(clamp(fa / .3, 0, 1) * Math.PI) * (1 - clamp(fa / .3, 0, 1));
    ctx.fillStyle = p === 3 ? T.omni : T.sys; ctx.globalAlpha = .12 + .45 * f; ctx.beginPath(); petals(ctx, S, p, 1, 1 * ov); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = rgba(p === 3 ? T.omni : T.sys, .5 + .5 * f); ctx.lineWidth = 1.4; ctx.beginPath(); petals(ctx, S, p, 1, ov); ctx.stroke();
    rays(ctx, S, g, 0, t);
    if (p >= 2) { ctx.strokeStyle = rgba(T.sys, .45 * g); ctx.lineWidth = 1; ctx.beginPath(); petals(ctx, S, p, .6, .7); ctx.stroke() }
  }
}), { loop: LOOP, h: 380 });

/* ---- CLR 4: lattice etch (ground cells light with the energy that reached them; kills raise columns) ---- */
const CG = [40, 32, 26, 22];
PB.stage('w3-clr-4', clrStage('w3-clr-4', 'LATTICE ETCH · GRID ETCH', {
  init(S, p) {
    const G = CG[p]; S.cn = 0; S.G = G;
    for (let gx = -S.R; gx <= S.R; gx += G) for (let gy = -S.R; gy <= S.R; gy += G) {
      const d = Math.hypot(gx, gy); if (d > S.R || d < 12) continue; let da = Math.atan2(gy, gx) - S.aim; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > S.ha) continue;
      if (S.cn < 700) { S.cl[S.cn * 2] = gx; S.cl[S.cn * 2 + 1] = gy; S.ce[S.cn] = 0; S.cn++ }
    }
  },
  onFire(S, p) {
    for (let q = 0; q < S.cn; q++) {
      const x = S.cl[q * 2], y = S.cl[q * 2 + 1], d = Math.hypot(x, y); let da = Math.atan2(y, x) - S.aim; da = Math.atan2(Math.sin(da), Math.cos(da)); const b = Math.min(NB - 1, ((da + S.ha) / (2 * S.ha) * NB) | 0), base = b * BC; let e = S.E0;
      for (let j = 0; j < S.binN[b] && S.binD[base + j] < d; j++) e = S.binE[base + j] * .85 * (S.sh[S.binI[base + j]] ? .6 : 1);
      S.ce[q] = e;
    }
    for (let q = 0; q < S.qn; q++) { const i = S.qi[q]; if (q % 3 === 0) S.col.add(S.sw.x[i], S.sw.y[i], S.en[i], 0, .55) }
  },
  charge(ctx, S, p, lt, c, t) {
    const G = S.G, h = G / 2 * .86, lim = c * S.R; ctx.strokeStyle = rgba(T.sys, .4); ctx.lineWidth = 1; ctx.beginPath();
    for (let q = 0; q < S.cn; q++) { const x = S.cl[q * 2], y = S.cl[q * 2 + 1]; if (x * x + y * y > lim * lim) continue; ctx.moveTo(SX(x - h, y - h), SY(x - h, y - h, 0)); ctx.lineTo(SX(x + h, y - h), SY(x + h, y - h, 0)); ctx.lineTo(SX(x + h, y + h), SY(x + h, y + h, 0)); ctx.lineTo(SX(x - h, y + h), SY(x - h, y + h, 0)); ctx.closePath() }
    ctx.stroke();
    ctx.strokeStyle = rgba(T.sys, .25); ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke(); climb(ctx, S, c, lt, T.sys);
  },
  fire(ctx, S, p, fa, lt, t) {
    const f = Math.exp(-fa * 5), g = clamp(1 - fa / 1.6, 0, 1), h = S.G / 2 * .9;
    for (let tier = 0; tier < 3; tier++) {
      ctx.fillStyle = tier === 0 && p === 3 ? T.omni : T.sys; ctx.globalAlpha = [.55, .33, .16][tier] * (.25 + .75 * f + .3 * g); ctx.beginPath();
      for (let q = 0; q < S.cn; q++) { const e = S.ce[q] / S.E0, tt = e >= .55 ? 0 : e >= .22 ? 1 : 2; if (tt !== tier || e < .05) continue; const x = S.cl[q * 2], y = S.cl[q * 2 + 1]; ctx.moveTo(SX(x - h, y - h), SY(x - h, y - h, 0)); ctx.lineTo(SX(x + h, y - h), SY(x + h, y - h, 0)); ctx.lineTo(SX(x + h, y + h), SY(x + h, y + h, 0)); ctx.lineTo(SX(x - h, y + h), SY(x - h, y + h, 0)); ctx.closePath() }
      ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.strokeStyle = rgba(T.sys, .6 * g + .3 * f); ctx.lineWidth = 1; ctx.beginPath();
    for (let q = 0; q < S.cn; q++) { const x = S.cl[q * 2], y = S.cl[q * 2 + 1]; ctx.moveTo(SX(x - h, y - h), SY(x - h, y - h, 0)); ctx.lineTo(SX(x + h, y - h), SY(x + h, y - h, 0)); ctx.lineTo(SX(x + h, y + h), SY(x + h, y + h, 0)); ctx.lineTo(SX(x - h, y + h), SY(x - h, y + h, 0)); ctx.closePath() }
    ctx.stroke();
    ctx.strokeStyle = rgba(p === 3 ? T.omni : T.sys, .9); ctx.lineWidth = 1.2; ctx.beginPath(); const sg = S.col;     // columns over killed enemies
    for (let i = 0; i < sg.cap; i++) { if (sg.life[i] <= 0) continue; const age = fa; if (age > .55) { sg.life[i] = 0; continue } const hgt = 36 * sg.c[i] / S.E0 * (1 - age / .55) + 8; ctx.moveTo(SX(sg.a[i], sg.b[i]), SY(sg.a[i], sg.b[i], 0)); ctx.lineTo(SX(sg.a[i], sg.b[i]), SY(sg.a[i], sg.b[i], hgt)) }
    ctx.stroke();
  }
}), { loop: LOOP, h: 380 });

/* ---- saved effect: LATTICE ETCH CELLS alone (boss visual, colour role undecided; cyan preview) ---- */
(function () {
  const cl = new Float32Array(1400), ce = new Float32Array(700); let cn = 0;
  const G = 26, R = 420, HA = .85, AIM = -2.356;
  for (let gx = -R; gx <= R; gx += G) for (let gy = -R; gy <= R; gy += G) {
    const d = Math.hypot(gx, gy); if (d > R || d < 12) continue; let da = Math.atan2(gy, gx) - AIM; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > HA || cn >= 700) continue;
    cl[cn * 2] = gx; cl[cn * 2 + 1] = gy; ce[cn] = Math.exp(-d / 230) * (.75 + .25 * Math.sin(da * 9)); cn++;
  }
  PB.stage('w3-clr-5', (t, dt, ctx, o) => {
    CX = o.w / 2; CY = o.h / 2 + 90; K = .62; const lt = t % 6, h = G / 2 * .88;
    const lim = lt < 2.2 ? lt / 2.2 * R : R, fa = lt - 2.2, f = fa > 0 ? Math.exp(-fa * 3.5) : 0, g = fa > 0 ? clamp(1 - fa / 3, 0, 1) : 0;
    ctx.globalCompositeOperation = 'lighter';
    for (let tier = 0; tier < 3; tier++) {
      ctx.fillStyle = T.sys; ctx.globalAlpha = [.5, .3, .15][tier] * (.15 + .85 * f + .25 * g); ctx.beginPath();
      if (fa > 0) for (let q = 0; q < cn; q++) { const e = ce[q], tt = e >= .5 ? 0 : e >= .2 ? 1 : 2; if (tt !== tier) continue; const x = cl[q * 2], y = cl[q * 2 + 1]; ctx.moveTo(SX(x - h, y - h), SY(x - h, y - h, 0)); ctx.lineTo(SX(x + h, y - h), SY(x + h, y - h, 0)); ctx.lineTo(SX(x + h, y + h), SY(x + h, y + h, 0)); ctx.lineTo(SX(x - h, y + h), SY(x - h, y + h, 0)); ctx.closePath() }
      ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.strokeStyle = rgba(T.sys, fa > 0 ? .25 + .5 * g : .4); ctx.lineWidth = 1; ctx.beginPath();
    for (let q = 0; q < cn; q++) { const x = cl[q * 2], y = cl[q * 2 + 1]; if (x * x + y * y > lim * lim) continue; ctx.moveTo(SX(x - h, y - h), SY(x - h, y - h, 0)); ctx.lineTo(SX(x + h, y - h), SY(x + h, y - h, 0)); ctx.lineTo(SX(x + h, y + h), SY(x + h, y + h, 0)); ctx.lineTo(SX(x - h, y + h), SY(x - h, y + h, 0)); ctx.closePath() }
    ctx.stroke();
    ctx.strokeStyle = rgba(T.sys, .95 * f); ctx.lineWidth = 1.2; ctx.beginPath();            // columns rise on the brightest cells
    if (fa > 0 && fa < .6) for (let q = 0; q < cn; q += 4) { if (ce[q] < .35) continue; const x = cl[q * 2], y = cl[q * 2 + 1]; ctx.moveTo(SX(x, y), SY(x, y, 0)); ctx.lineTo(SX(x, y), SY(x, y, 30 * ce[q] * (1 - fa / .6))) }
    ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    PB.label(ctx, lt < 2.2 ? 'CELLS FILL OUTWARD' : 'CELLS LIGHT BY ENERGY', 12, 18, T.sys, 11); PB.label(ctx, 'SAVED · BOSS VISUAL (TBD) · COLOUR ROLE UNDECIDED', o.w - 12, o.h - 10, T.dim, 10, 'right');
  }, { loop: 6, h: 380 });
})();
})();
