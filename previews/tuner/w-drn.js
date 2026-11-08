/* Tuner module: DRN · Loom Threads (proposal book pick). Ribbon Veil curtain links + Dashed Perimeter rotating interior. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, rgba = PB.rgba, clamp = PB.clamp;
const PL = 5, NODASH = [];
let CX = 0, CY = 0, K = 1, Q = null;
const SX = (x, y) => CX + (x - y) * .8660254 * K, SY = (x, y, z) => CY + ((x + y) * .5 - (z || 0)) * K;
let rs = 987654; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
const SWC = {};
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


const DN = [3, 5, 6, 6], DRATE = [1.7, 2.2, 2.8, 3.4], DSUB = ['CONVENTIONAL', 'NVN ENHANCED', 'NVN ENHANCED', 'NVN ENHANCED'];
const RH = [7, 14, 20, 24], RA = [.8, 1.8, 2.6, 3.2];
function drnNew() {
  const sw = SWC.s || (SWC.s = new PB.Swarm(1500, { radius: 310, inner: 70, seed: 11 }));
  return { sw, p: -1, lt: 0, kills: 0, sn: .9, shot: 0, ht: new Float32Array(1500), dx: new Float32Array(12), dy: new Float32Array(12), sx: new Float32Array(12), sy: new Float32Array(12), ix: new Float32Array(12), iy: new Float32Array(12), tx: 0, ty: 0, bk: 0, bl: 0, bmax: .22, cam: { cx: 0, cy: 0, k: .78 },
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
        if (qx * qx + qy * qy < 81) {
          if (enh) sp *= .75; ht[i] -= dt;
          if (ht[i] <= 0) { ht[i] = .1; hp[i] -= rate * .1; S.fl.add(px, py, 5, .2, 13); if (hp[i] <= 0) { drnKill(S, i); sp = 0 } }
          break;
        }
      }
    }
    if (r < 24) { drnKill(S, i); continue }
    x[i] = px - px / r * sp * dt; y[i] = py - py / r * sp * dt;
  }
}
function innerPts(S, n, rad, sc, ang) { for (let k = 0; k < n; k++) { const a = ang + k * TAU / n, x = Math.cos(a) * rad * sc, y = Math.sin(a) * rad * sc; S.ix[k] = SX(x, y); S.iy[k] = SY(x, y, 11) } }
function poly0(ctx, S, n, z) { for (let k = 0; k < n; k++) { const x = SX(S.dx[k], S.dy[k]), y = SY(S.dx[k], S.dy[k], z); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y) } ctx.closePath() }
/* Ribbon Veil curtain */
function curtain(ctx, S, p, t, n, col, dep) {
  const a = clamp(dep * 1.2 - .2, 0, 1); if (a <= 0) return; const H = RH[p] * Q.curH * dep, am = RA[p] * Q.wave, ns = Q.streaks | 0;
  ctx.fillStyle = col; ctx.globalAlpha = (.1 + .03 * p) * Q.curA * a; ctx.beginPath();
  for (let e = 0; e < n; e++) { const e2 = (e + 1) % n, ax = S.dx[e], ay = S.dy[e], bx = S.dx[e2], by = S.dy[e2]; ctx.moveTo(SX(ax, ay), SY(ax, ay, 0)); ctx.lineTo(SX(bx, by), SY(bx, by, 0)); ctx.lineTo(SX(bx, by), SY(bx, by, H)); ctx.lineTo(SX(ax, ay), SY(ax, ay, H)); ctx.closePath() }
  ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = rgba(col, .45 * a); ctx.lineWidth = 1; ctx.beginPath();
  poly0(ctx, S, n, 0); for (let e = 0; e < n; e++) { ctx.moveTo(SX(S.dx[e], S.dy[e]), SY(S.dx[e], S.dy[e], 0)); ctx.lineTo(S.sx[e], S.sy[e]) }
  if (p >= 1) for (let e = 0; e < n; e++) { const e2 = (e + 1) % n; for (let j = 0; j < ns; j++) { const u = ((j / ns) + t * .25) % 1, x = S.dx[e] + (S.dx[e2] - S.dx[e]) * u, y = S.dy[e] + (S.dy[e2] - S.dy[e]) * u; ctx.moveTo(SX(x, y), SY(x, y, 0)); ctx.lineTo(SX(x, y), SY(x, y, H * (.5 + .5 * Math.sin(u * 20 + t * 3)))) } }
  ctx.stroke();
  ctx.strokeStyle = rgba(col, .95 * a); ctx.lineWidth = 1.5; ctx.beginPath();
  for (let e = 0; e < n; e++) { const e2 = (e + 1) % n; for (let j = 0; j <= 10; j++) { const u = j / 10, x = S.dx[e] + (S.dx[e2] - S.dx[e]) * u, y = S.dy[e] + (S.dy[e2] - S.dy[e]) * u, z = H + am * Math.sin(u * 9 - t * 4 + e) * Math.sin(u * Math.PI); j ? ctx.lineTo(SX(x, y), SY(x, y, z)) : ctx.moveTo(SX(x, y), SY(x, y, z)) } }
  ctx.stroke();
  if (p >= 2) { ctx.setLineDash([4, 5]); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = rgba(col, .5 * Q.midLine * a); ctx.lineWidth = 1; ctx.beginPath(); poly0(ctx, S, n, H * .5); ctx.stroke(); ctx.setLineDash(NODASH) }
  if (p === 3) { ctx.strokeStyle = rgba(T.omni, .85 * a); ctx.lineWidth = .9; ctx.beginPath(); poly0(ctx, S, n, H + am + 1); ctx.stroke(); for (let e = 0; e < n; e++) PB.stamp(ctx, T.omni, S.sx[e], SY(S.dx[e], S.dy[e], H), 9, .55 * Q.glow) }
}
/* Dashed Perimeter interior */
function interior(ctx, S, p, t, n, rad, col, dep) {
  const a = clamp(dep * 1.2 - .2, 0, 1); if (a <= 0) return; const q = [.45, .7, .85, 1][p] * Q.inAlpha, spin = Q.spin;
  innerPts(S, n, rad, Q.inScale, -spin * t * Q.inSpin); ctx.strokeStyle = rgba(col, Math.min(1, .6 * a * q)); ctx.lineWidth = 1; ctx.beginPath();
  for (let k = 0; k < n; k++) k ? ctx.lineTo(S.ix[k], S.iy[k]) : ctx.moveTo(S.ix[k], S.iy[k]); ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = rgba(col, Math.min(1, .22 * a * q)); ctx.beginPath(); for (let k = 0; k < n; k++) { ctx.moveTo(S.sx[k], S.sy[k]); ctx.lineTo(S.ix[k], S.iy[k]) } ctx.stroke();
  if (p >= 2) { innerPts(S, n, rad, Q.inScale * .52, spin * t * 1.3); ctx.strokeStyle = rgba(col, Math.min(1, .5 * a * Q.inAlpha)); ctx.beginPath(); for (let k = 0; k < n; k++) k ? ctx.lineTo(S.ix[k], S.iy[k]) : ctx.moveTo(S.ix[k], S.iy[k]); ctx.closePath(); ctx.stroke() }
}
registerModule({
  key: 'wfx-drn', group: 'Weapon effects · picks', name: 'DRN · Loom Threads', loop: 20,
  role: 'Drones turn at a fixed spin and link with a rising veil curtain; a counter-rotating inner polygon turns inside. Sliders change size, spin, curtain, interior and sniper look. Use Repeat tier to hold Rank 1, Rank 10, Legendary or Mythic.',
  params: () => [
    H('Perimeter'), R('radius', 'Radius', 100, 220, 1, 150), R('spin', 'Spin (rad/s)', .2, 3.2, .05, 1.6), R('extra', 'Extra drones', 0, 4, 1, 0), R('drone', 'Drone size', 10, 28, 1, 16),
    H('Link curtain'), R('curH', 'Curtain height', .3, 2, .05, 1), R('curA', 'Curtain alpha', .2, 2.5, .05, 1), R('streaks', 'Streaks per link', 0, 10, 1, 6), R('wave', 'Top-edge wave', 0, 2, .05, 1), R('midLine', 'Mid line (Leg+)', 0, 1.5, .05, 1),
    H('Interior'), R('inScale', 'Inner polygon size', .25, .9, .01, .58), R('inSpin', 'Inner counter-spin', 0, 2, .05, .7), R('inAlpha', 'Inner alpha', 0, 1.6, .05, 1),
    H('Colour and sniper'), R('nvn', 'NVN tint strength', 0, 1, .02, 1), R('snW', 'Sniper tracer width', .5, 4, .1, 1.3), R('snT', 'Sniper interval (s)', 1, 6, .05, 2.52), R('glow', 'Glow strength', 0, 2, .05, 1)
  ],
  draw(t, dt, ctx, o) {
    Q = o.p; const st = o.state; if (!st.s) st.s = drnNew(); const S = st.s, sw = S.sw;
    const lk = o.tierIndex >= 0, p = PB.tierOf(o, Math.min(3, (t / PL) | 0)), lt = lk ? t % PL : t - p * PL, n = Math.min(10, DN[p] + (Q.extra | 0)), enh = p > 0;
    const col = enh ? PB.mix(T.sys, T.nvn, Q.nvn) : T.sys, glow = Q.glow, RAD0 = Q.radius;
    CX = o.w / 2; CY = o.h / 2 + 6; K = .78 * Math.min(1, 150 / RAD0 * 1.3); S.cam.cx = CX; S.cam.cy = CY; S.cam.k = K;
    if (S.lt > lt) S.p = -1; S.lt = lt;
    if (S.p !== p) { S.p = p; sw.reset(); S.ht.fill(0); S.kills = 0; S.sn = .9 }
    const dep = PB.ease.out(lt / .8), rad = RAD0 * dep;
    for (let k = 0; k < n; k++) { const a = Q.spin * t + k * TAU / n; S.dx[k] = Math.cos(a) * rad; S.dy[k] = Math.sin(a) * rad; S.sx[k] = SX(S.dx[k], S.dy[k]); S.sy[k] = SY(S.dx[k], S.dy[k], 11) }
    drnStep(S, dt, n, rad, dep, enh, DRATE[p]); S.sh.update(dt);
    S.sn -= dt;
    if (S.sn <= 0 && dep > .9) {
      S.sn = Q.snT;
      for (let tries = 0; tries < 6; tries++) { const a = rnd() * TAU, d = 190 + rnd() * 80, j = sw.nearest(Math.cos(a) * d, Math.sin(a) * d, 45); if (j >= 0) { S.tx = sw.x[j]; S.ty = sw.y[j]; S.bk = S.shot++ % n; S.bmax = S.bl = p === 3 ? .5 : .24; sw.hp[j] = 0; drnKill(S, j); S.pg.add(S.tx, S.ty, 3, 150, .35); S.fl.add(S.tx, S.ty, 4, .3, 34); break } }
    }
    sw.draw(ctx, S.cam, { cap: 1100 });
    S.sh.draw(ctx, T.bone, 1, .8);
    ctx.globalCompositeOperation = 'lighter';
    curtain(ctx, S, p, t, n, col, dep); interior(ctx, S, p, t, n, rad, col, dep);
    S.pg.draw(ctx, dt, T.sys, 1, .6 * Math.min(1, glow));
    S.fl.draw(ctx, dt, col, .4 * glow);
    ctx.globalCompositeOperation = 'source-over'; const spr = sprDrone(col), ds = Q.drone;
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); for (let k = 0; k < n; k++) { const gx = SX(S.dx[k], S.dy[k]), gy = SY(S.dx[k], S.dy[k], 0); ctx.moveTo(gx + 6, gy); ctx.ellipse(gx, gy, 6, 3, 0, 0, TAU) } ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < n; k++) PB.stamp(ctx, col, S.sx[k], S.sy[k], ds * .875, (.3 + (S.sn < .3 && k === S.shot % n ? .5 : 0)) * glow);
    ctx.globalCompositeOperation = 'source-over';
    for (let k = 0; k < n; k++) ctx.drawImage(spr, S.sx[k] - ds / 2, S.sy[k] - ds / 2, ds, ds);
    if (p === 3) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = T.omni; ctx.lineWidth = 1; ctx.beginPath(); for (let k = 0; k < n; k++) { ctx.moveTo(S.sx[k] + ds * .44, S.sy[k]); ctx.arc(S.sx[k], S.sy[k], ds * .44, 0, TAU) } ctx.stroke(); ctx.globalCompositeOperation = 'source-over' }
    if (S.bl > 0) {
      S.bl -= dt; const f = S.bl / S.bmax, bx = S.sx[S.bk % n], by = S.sy[S.bk % n], ex = SX(S.tx, S.ty), ey = SY(S.tx, S.ty, 4), w = Q.snW;
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(T.sys, .22 * f * glow); ctx.lineWidth = 4 * w; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = rgba(T.sys, .95 * f); ctx.lineWidth = w; ctx.beginPath();
      if (p >= 2) { const nx = (ey - by), ny = -(ex - bx), L = Math.hypot(nx, ny) || 1, ox = nx / L * 2, oy = ny / L * 2; ctx.moveTo(bx + ox, by + oy); ctx.lineTo(ex + ox, ey + oy); ctx.moveTo(bx - ox, by - oy); ctx.lineTo(ex - ox, ey - oy) } else { ctx.moveTo(bx, by); ctx.lineTo(ex, ey) }
      ctx.stroke();
      if (p === 3) { ctx.strokeStyle = rgba(T.omni, .9 * f); ctx.lineWidth = .6 * w; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex + (ex - bx) * .35, ey + (ey - by) * .35); ctx.stroke() }
      ctx.lineCap = 'butt'; ctx.globalCompositeOperation = 'source-over';
    }
    HUD(ctx, o, p, DSUB, S.kills, 'LOOM THREADS', col);
  }
});
})();
