/* Tuner module: CLR · Fracture Chain (proposal book pick). Two-edge climber, sleek ticks, near-full cue, cracks and energy chain. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, rgba = PB.rgba, clamp = PB.clamp;
const PL = 5;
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


const NB = 16, BC = 72, CHA = [.35, .62, .8, .98], CRE = [360, 390, 420, 450], CE0 = [1, 1.5, 2.1, 2.8], CAIM = [-2.356, -1.75, -2.95, -2.356], CRN = [9, 13, 18, 24];
function clrNew() {
  const sw = SWC.s || (SWC.s = new PB.Swarm(1700, { radius: 400, inner: 30, seed: 5 })), N = sw.n;
  const S = { sw, lastP: -1, lt: 0, kills: 0, fired: false, c: 0, aim: 0, ha: 0, R: 0, E0: 1, FT: 1.9, p: 0, binD: new Float32Array(NB * BC), binE: new Float32Array(NB * BC), binI: new Int16Array(NB * BC), binN: new Uint8Array(NB), en: new Float32Array(N),
    sh: new Uint8Array(N), qi: new Int16Array(800), qt: new Float32Array(800), qn: 0, cam: { cx: 0, cy: 0, k: .62 }, fl: new Flash(64), shd: new Shards(170), pg: new Rings(24), cr: new Float32Array(28 * 18), nc: 9 };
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

/* two-edge climber: sleek ticks, 1/2 = two bars, 3/4 = three bars, near-full cue */
function climb2(ctx, S, c, lt, col) {
  const R = S.R, len = c * R, gap = Q.tickGap, chg = Q.charge;
  for (let side = -1; side <= 1; side += 2) {
    const ea = S.aim + side * S.ha, ca = Math.cos(ea), sa = Math.sin(ea), ia = ea - side * Math.PI / 2, ci = Math.cos(ia), si = Math.sin(ia);
    ctx.strokeStyle = rgba(col, .9); ctx.lineWidth = Q.climbW; ctx.beginPath(); ctx.moveTo(SX(0, 0), SY(0, 0, 0)); ctx.lineTo(SX(ca * len, sa * len), SY(ca * len, sa * len, 0)); ctx.stroke();
    ctx.strokeStyle = rgba(col, .6); ctx.lineWidth = 1; ctx.beginPath();
    for (let r = gap, i = 0; r <= R; r += gap, i++) { if (r > len) break; const L = i % 3 === 2 ? Q.tickLong : Q.tickLen, x = ca * r, y = sa * r; ctx.moveTo(SX(x, y), SY(x, y, 0)); ctx.lineTo(SX(x + ci * L, y + si * L), SY(x + ci * L, y + si * L, 0)) }
    ctx.stroke();
    for (let m = 0; m < 2; m++) {
      const f = m ? .75 : .5, r = R * f, on = c >= f; ctx.strokeStyle = rgba(on ? T.omni : col, on ? 1 : .3); ctx.lineWidth = on ? 1.4 : 1; ctx.beginPath();
      for (let b = 0; b < m + 2; b++) { const rr = r + (b - (m + 1) / 2) * 4, x = ca * rr, y = sa * rr; ctx.moveTo(SX(x, y), SY(x, y, 0)); ctx.lineTo(SX(x + ci * Q.markLen, y + si * Q.markLen), SY(x + ci * Q.markLen, y + si * Q.markLen, 0)) }
      ctx.stroke();
      if (on) { const age = lt - (.3 + f * chg); if (age < .4) PB.stamp(ctx, T.omni, SX(ca * r + ci * 6, sa * r + si * 6), SY(ca * r + ci * 6, sa * r + si * 6, 0), 14 + age * 30, .6 * (1 - age / .4) * Q.glow) }
    }
    PB.stamp(ctx, col, SX(ca * len, sa * len), SY(ca * len, sa * len, 0), 11, .5 * Q.glow);
  }
  if (c > Q.nearAt) {
    const k = clamp((c - Q.nearAt) / Math.max(.02, 1 - Q.nearAt), 0, 1) * Q.nearAmt; ctx.strokeStyle = rgba(T.omni, Math.min(1, .5 * k)); ctx.lineWidth = 1; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha * .93, S.R * .96); ctx.stroke();
    ctx.strokeStyle = rgba(col, Math.min(1, .55 * k)); ctx.lineWidth = 1 + Q.edgeW * k; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke();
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

function buildCracks(S, p) {
  const n = Math.min(26, Math.round(CRN[p] * Q.cracks)); S.nc = n; S.cl = Q.crackLen; S.ckey = Q.cracks + '|' + Q.crackLen + '|' + p;
  rs = 31337 + p * 17;
  for (let j = 0; j < n; j++) {
    const a = S.aim + ((j + .5) / n * 2 - 1) * S.ha * .97; let da = 0;
    for (let v = 0; v < 9; v++) { da += (rnd() - .5) * .05; const r = S.R * Q.crackLen * v / 8; S.cr[(j * 9 + v) * 2] = Math.cos(a + da) * r; S.cr[(j * 9 + v) * 2 + 1] = Math.sin(a + da) * r }
  }
}
registerModule({
  key: 'wfx-clr', group: 'Weapon effects · picks', name: 'CLR · Fracture Chain', loop: 20,
  role: 'A charged sector with a climber on both edges and clean ticks. Cracks etch as you charge; near full charge a tighter outline shows the extra damage. Release flashes the cracks and an energy chain through the enemies. Use Repeat tier to hold one rank.',
  params: () => [
    H('Sector edges'), R('edgeW', 'Sector edge width', .5, 3, .05, 1), R('climbW', 'Climber width', .8, 3, .05, 1.6),
    H('Ticks and marks'), R('tickLen', 'Tick length', 2, 12, .5, 4.5), R('tickLong', 'Long tick length', 4, 16, .5, 8), R('tickGap', 'Tick spacing', 15, 60, 1, 30), R('markLen', 'Mark length (1/2, 3/4)', 6, 24, .5, 13),
    H('Near-full cue'), R('nearAt', 'Cue starts at charge', .5, .98, .01, .85), R('nearAmt', 'Cue strength', 0, 2, .05, 1),
    H('Release'), R('charge', 'Charge time (s)', .5, 2.5, .05, 1.5), R('flash', 'Flash strength', 0, 1.5, .05, 1), R('dur', 'Flash duration', .5, 1.5, .05, 1),
    H('Fracture chain'), R('cracks', 'Crack count', .5, 2, .05, 1), R('crackLen', 'Crack length', .5, 1.2, .02, 1), R('jag', 'Chain jag', 0, 2, .05, 1), R('glow', 'Glow strength', 0, 2, .05, 1)
  ],
  draw(t, dt, ctx, o) {
    Q = o.p; const st = o.state; if (!st.s) st.s = clrNew(); const S = st.s, sw = S.sw;
    const lk = o.tierIndex >= 0, p = PB.tierOf(o, Math.min(3, (t / PL) | 0)), lt = lk ? t % PL : t - p * PL;
    if (S.lt > lt) S.lastP = -1; S.lt = lt;
    CX = o.w / 2; CY = o.h / 2 + 70; K = .62; S.cam.cx = CX; S.cam.cy = CY; S.p = p;
    const FT = S.FT = .4 + Q.charge;
    if (S.lastP !== p) { S.lastP = p; sw.reset(); S.kills = 0; S.fired = false; S.aim = CAIM[p]; S.ha = CHA[p]; S.R = CRE[p]; S.E0 = CE0[p]; S.qn = 0; S.shd.n = 0; buildCracks(S, p) }
    else if (S.ckey !== Q.cracks + '|' + Q.crackLen + '|' + p) buildCracks(S, p);
    const c = lt < .3 ? 0 : lt < FT ? clamp((lt - .3) / Q.charge, 0, 1) : 0;
    if (lt < FT) sw.update(dt, 0, 0, 10);
    if (!S.fired && lt >= FT) { S.fired = true; clrFire(S, lt); for (let j = 0; j < S.nc * 2; j++) { const v = 1 + ((rnd() * 8) | 0), jj = (rnd() * S.nc) | 0; S.shd.add(S.cr[(jj * 9 + v) * 2], S.cr[(jj * 9 + v) * 2 + 1], 2, 30, 90, .8) } }
    if (S.fired) clrKills(S, lt); S.shd.update(dt);
    sw.draw(ctx, S.cam, { cap: 1300 });
    ctx.globalCompositeOperation = 'lighter';
    shieldRings(ctx, S);
    const fa = lt - FT, dur = Q.dur;
    if (lt < FT) {
      const n = S.nc, reach = c * 8; ctx.strokeStyle = rgba(T.sys, .55); ctx.lineWidth = 1; ctx.beginPath();
      for (let j = 0; j < n; j++) for (let v = 0; v < 9; v++) { if (v > reach + 1) break; const w = v <= reach ? 1 : reach - (v - 1), x = S.cr[(j * 9 + v) * 2], y = S.cr[(j * 9 + v) * 2 + 1], px = S.cr[(j * 9 + Math.max(0, v - 1)) * 2], py = S.cr[(j * 9 + Math.max(0, v - 1)) * 2 + 1], ex = px + (x - px) * Math.min(1, w), ey = py + (y - py) * Math.min(1, w); v ? ctx.lineTo(SX(ex, ey), SY(ex, ey, 0)) : ctx.moveTo(SX(0, 0), SY(0, 0, 0)) }
      ctx.stroke();
      ctx.strokeStyle = rgba(T.sys, .3); ctx.lineWidth = Q.edgeW; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke();
      climb2(ctx, S, c, lt, T.sys);
    } else if (fa < 1.7 * dur) {
      const f = Math.exp(-fa * 4 / dur) * Q.flash, g = clamp(1 - fa / (1.6 * dur), 0, 1), n = S.nc;
      ctx.strokeStyle = rgba(p === 3 ? T.omni : T.sys, clamp(.35 + .6 * f, 0, 1)); ctx.lineWidth = 1.2 + f * 1.4; ctx.beginPath();
      for (let j = 0; j < n; j++) for (let v = 0; v < 9; v++) v ? ctx.lineTo(SX(S.cr[(j * 9 + v) * 2], S.cr[(j * 9 + v) * 2 + 1]), SY(S.cr[(j * 9 + v) * 2], S.cr[(j * 9 + v) * 2 + 1], 0)) : ctx.moveTo(SX(0, 0), SY(0, 0, 0));
      ctx.stroke();
      rays(ctx, S, g, Q.jag, t);
      if (p >= 2) { ctx.strokeStyle = rgba(T.sys, .4 * g); ctx.lineWidth = Q.edgeW; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke() }
    } else { ctx.strokeStyle = rgba(T.sys, .12); ctx.lineWidth = 1; ctx.beginPath(); sectorPath(ctx, S.aim, S.ha, S.R); ctx.stroke() }
    S.pg.draw(ctx, dt, T.sys, 1.3, .7 * Math.min(1, Q.glow)); S.fl.draw(ctx, dt, p === 3 ? T.omni : T.sys, .7 * Q.glow);
    ctx.globalCompositeOperation = 'source-over';
    S.shd.draw(ctx, T.bone, 1, .8);
    PB.player(ctx, S.cam, 0, 0, t);
    PB.meter(ctx, o.w / 2 - 60, o.h - 22, 120, lt < FT ? c : 0, T.sys, lt < FT ? 'CHARGE' : 'RELEASED');
    HUD(ctx, o, p, ['FULL CHARGE', 'FULL CHARGE', 'FULL CHARGE', 'FULL CHARGE'], S.kills, 'FRACTURE CHAIN', T.sys);
  }
});
})();
