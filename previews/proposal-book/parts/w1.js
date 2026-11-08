/* W1: BMR and SLC weapon VFX proposals. Stages w1-bmr-1..4, w1-slc-1..4. Contract: docs/proposals/style-contract.md.
   Loop 16 s = RANK 1 -> RANK 10 -> LEGENDARY -> MYTHIC (4 s each). Pooled typed arrays, glow only via PB.stamp. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, PH = ['RANK 1', 'RANK 10', 'LEGENDARY', 'MYTHIC'], LOOP = 16, PHL = 4;
const eo = u => { u = u < 0 ? 0 : u > 1 ? 1 : u; return 1 - (1 - u) * (1 - u) * (1 - u) };
const hash = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s) };
const D4 = [4, 5], NODASH = [];
const C_SYS = T.sys, C_NVN = T.nvn, C_OMNI = T.omni;
const rg = PB.rgba;
let PX = 0, PY = 0;
function sc(cam, x, y, z) { PX = cam.cx + (x - y) * .8660254 * cam.k; PY = cam.cy + ((x + y) * .5 - (z || 0)) * cam.k }
function seg(ctx, cam, x0, y0, x1, y1, z) { sc(cam, x0, y0, z); ctx.moveTo(PX, PY); sc(cam, x1, y1, z); ctx.lineTo(PX, PY) }
function ell(ctx, cam, x, y, r, z) { sc(cam, x, y, z); const rx = r * 1.2247449 * cam.k; ctx.moveTo(PX + rx, PY); ctx.ellipse(PX, PY, rx, Math.max(.1, r * .7071068 * cam.k), 0, 0, TAU) }
function fig(ctx, cam, x, y, a, col) {
  ctx.strokeStyle = rg(col || C_SYS, a); ctx.lineWidth = 1.2; ctx.beginPath(); ell(ctx, cam, x, y, 6, 0); seg(ctx, cam, x, y, x, y, 0);
  sc(cam, x, y, 0); ctx.moveTo(PX, PY); sc(cam, x, y, 15); ctx.lineTo(PX, PY);
  ctx.moveTo(PX, PY - 4 * cam.k); ctx.lineTo(PX + 3 * cam.k, PY); ctx.lineTo(PX, PY + 4 * cam.k); ctx.lineTo(PX - 3 * cam.k, PY); ctx.closePath(); ctx.stroke();
}

/* ---------- shared pools ---------- */
class Rig { // swarm + spatial grid + delayed respawn queue
  constructor(n, seed, R, speed, spawn) {
    this.n = n; this.R = R; this.sw = new PB.Swarm(n, { radius: R, inner: 40, seed, speed }); this.spawn = spawn;
    this.q = new Int32Array(n + 1); this.qt = new Float32Array(n + 1); this.qh = 0; this.qn = 0;
    this.cs = 40; this.off = R + 120; this.G = Math.ceil(2 * this.off / this.cs);
    this.cstart = new Int32Array(this.G * this.G + 2); this.cidx = new Int32Array(n); this.cell = new Int32Array(n);
  }
  reset() { this.sw.reset(); this.qh = this.qn = 0; for (let i = 0; i < this.n; i++) this.sw.hp[i] = 1 + this.sw.rank[i] }
  gc(v) { const c = Math.floor((v + this.off) / this.cs); return c < 0 ? 0 : c >= this.G ? this.G - 1 : c }
  build() {
    const s = this.sw, G = this.G, cs = this.cstart; cs.fill(0);
    for (let i = 0; i < this.n; i++) { if (!s.alive[i]) continue; const c = this.gc(s.y[i]) * G + this.gc(s.x[i]); this.cell[i] = c; cs[c + 1]++ }
    for (let c = 0; c < G * G; c++) cs[c + 1] += cs[c];
    const fill = this._f || (this._f = new Int32Array(G * G)); fill.fill(0);
    for (let i = 0; i < this.n; i++) { if (!s.alive[i]) continue; const c = this.cell[i]; this.cidx[cs[c] + fill[c]++] = i }
  }
  kill(i, t) { const s = this.sw; if (!s.alive[i]) return; s.kill(i); this.q[(this.qh + this.qn) % (this.n + 1)] = i; this.qt[(this.qh + this.qn) % (this.n + 1)] = t; this.qn++ }
  revive(t) {
    const s = this.sw;
    while (this.qn && t - this.qt[this.qh] > 1.3) { const i = this.q[this.qh]; this.qh = (this.qh + 1) % (this.n + 1); this.qn--; this.spawn(s, i, this.R); s.alive[i] = 1; s.count++; s.hp[i] = 1 + s.rank[i] }
  }
}
function spawnFar(s, i, R) { const a = (Math.random() - .5) * 2.4, d = R * (.55 + .45 * Math.random()); s.x[i] = Math.cos(a) * d; s.y[i] = Math.sin(a) * d }
function spawnRim(s, i, R) { const a = Math.random() * TAU, d = R * (.8 + .2 * Math.random()); s.x[i] = Math.cos(a) * d; s.y[i] = Math.sin(a) * d }

class Pts { // sparks/shards, cap 180 = engine particle budget (design.md 15)
  constructor(cap) { this.cap = cap; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.vx = new Float32Array(cap); this.vy = new Float32Array(cap); this.l = new Float32Array(cap); this.h = 0 }
  clear() { this.l.fill(0) }
  add(x, y, vx, vy, l) { const i = this.h; this.h = (i + 1) % this.cap; this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.l[i] = l }
  draw(ctx, cam, dt, col, alpha) {
    const kx = .8660254 * cam.k, ky = .5 * cam.k, d = 1 - 3 * dt;
    ctx.strokeStyle = rg(col, alpha); ctx.lineWidth = 1.4; ctx.beginPath();
    for (let i = 0; i < this.cap; i++) {
      if (this.l[i] <= 0) continue; this.l[i] -= dt; this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.vx[i] *= d; this.vy[i] *= d;
      const sx = cam.cx + (this.x[i] - this.y[i]) * kx, sy = cam.cy + (this.x[i] + this.y[i]) * ky - 8 * cam.k;
      ctx.moveTo(sx, sy); ctx.lineTo(sx - (this.vx[i] - this.vy[i]) * kx * .05, sy - (this.vx[i] + this.vy[i]) * ky * .05);
    }
    ctx.stroke();
  }
}
class Marks { // short impact glyphs; kinds 0 ellipse 1 diamond 2 chevron 3 cross 4 break
  constructor(cap) { this.cap = cap; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.a = new Float32Array(cap); this.age = new Float32Array(cap).fill(9); this.kind = new Uint8Array(cap); this.h = 0 }
  clear() { this.age.fill(9) }
  add(x, y, kind, a) { const i = this.h; this.h = (i + 1) % this.cap; this.x[i] = x; this.y[i] = y; this.kind[i] = kind; this.a[i] = a || 0; this.age[i] = 0 }
  draw(ctx, cam, dt, col, alpha) {
    const k = cam.k; ctx.strokeStyle = rg(col, alpha); ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < this.cap; i++) {
      if (this.age[i] > .26) continue; this.age[i] += dt; const u = this.age[i] / .26, kd = this.kind[i], s = (3 + u * (kd === 4 ? 14 : 8)) * k;
      sc(cam, this.x[i], this.y[i], 8); const x = PX, y = PY;
      if (kd === 0) { ctx.moveTo(x + s * 1.2, y); ctx.ellipse(x, y, s * 1.2, s * .7, 0, 0, TAU) }
      else if (kd === 1) { ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath() }
      else if (kd === 2) { const c = Math.cos(this.a[i]), sn = Math.sin(this.a[i]), tx = x + (c - sn) * .866 * s * 1.2, ty = y + (c + sn) * .5 * s * 1.2, bx = -(c - sn) * .866 * s, by = -(c + sn) * .5 * s, px = -(-sn - c) * .866 * s * .8, py = -(-sn + c) * .5 * s * .8; ctx.moveTo(tx + bx + px, ty + by + py); ctx.lineTo(tx, ty); ctx.lineTo(tx + bx - px, ty + by - py) }
      else if (kd === 3) { ctx.moveTo(x - s, y - s * .6); ctx.lineTo(x + s, y + s * .6); ctx.moveTo(x + s, y - s * .6); ctx.lineTo(x - s, y + s * .6) }
      else { ctx.moveTo(x + s * 1.2, y); ctx.ellipse(x, y, s * 1.2, s * .7, 0, 0, TAU); ctx.moveTo(x - s * 1.6, y); ctx.lineTo(x - s * 2.2, y); ctx.moveTo(x + s * 1.6, y); ctx.lineTo(x + s * 2.2, y); ctx.moveTo(x, y - s * 1.0); ctx.lineTo(x, y - s * 1.5); ctx.moveTo(x, y + s * 1.0); ctx.lineTo(x, y + s * 1.5) }
    }
    ctx.stroke();
  }
}
function hud(ctx, o, ph, detail, st) {
  PB.label(ctx, PH[ph], 12, 22, ph === 3 ? C_OMNI : C_SYS, 14);
  PB.label(ctx, detail, 12, 38, T.dim, 10);
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i === ph ? (ph === 3 ? C_OMNI : C_SYS) : 'rgba(255,255,255,.12)'; ctx.fillRect(o.w - 12 - (4 - i) * 22, 14, 18, 3) }
  PB.label(ctx, 'DUMMIES ' + st.sw.count, o.w - 12, 34, T.dim, 10, 'right');
}
function killFx(pt, mk, x, y, n) { for (let j = 0; j < n; j++) { const a = Math.random() * TAU, v = 40 + Math.random() * 70; pt.add(x, y, Math.cos(a) * v, Math.sin(a) * v, .35 + Math.random() * .2) } mk.add(x, y, 4, 0) }

/* ======================= BMR ======================= */
const SO = { loop: LOOP, h: 440, slow: true };
const BP = { fan: [1, 5, 7, 9], pierce: [1, 6, 8, 10], rate: [11.8, 18, 18, 22], dmg: [.34, .5, .55, .7], tl: [1, 1.3, 1.5, 1.7] };
const SPEED = 1250, RANGE = 560, BR = 280, PLX = -330, PLY = 0;
function bmr(style, title, pc) {
  const rig = new Rig(1500, 20 + style, BR, 6, spawnFar), N = 1500, CAP = 420;
  const rx = new Float32Array(CAP), ry = new Float32Array(CAP), ux = new Float32Array(CAP), uy = new Float32Array(CAP), ox = new Float32Array(CAP), oy = new Float32Array(CAP), age = new Float32Array(CAP);
  const eflag = new Uint8Array(CAP), pcT = new Float32Array(48), pcA = new Float32Array(48); let pch = 0, pcn = 0;
  const pl = new Int8Array(CAP), rid = new Int32Array(CAP), hitBy = new Int32Array(N);
  const LC = 110, lx0 = new Float32Array(LC), ly0 = new Float32Array(LC), lx1 = new Float32Array(LC), ly1 = new Float32Array(LC), lage = new Float32Array(LC).fill(9), lflag = new Uint8Array(LC); let lh = 0;
  const pt = new Pts(180), mk = new Marks(96); let rn = 0, ser = 1;
  const GL = .8;
  function addLine(a, b, c, d, f) { const i = lh; lflag[i] = f || 0; lh = (lh + 1) % LC; lx0[i] = a; ly0[i] = b; lx1[i] = c; ly1[i] = d; lage[i] = 0 }
  return (t, dt, ctx, o) => {
    const S = o.state;
    if (!S.init) { S.init = 1; rig.reset(); rn = 0; ser = 1; pch = pcn = 0; S.side = 1; lflag.fill(0); hitBy.fill(0); lage.fill(9); pt.clear(); mk.clear(); S.cd = 0; S.shots = 0; S.mz = 0 }
    const ph = PB.tierOf(o, Math.min(PHL - 1, (t / 4) | 0)), fanN = BP.fan[ph], rate = BP.rate[ph], dmg = BP.dmg[ph], tls = BP.tl[ph];
    const lineLife = style === 3 ? .8 : style === 4 ? [.01, .1, .18, .28][ph] : .25;
    const k = Math.min(.92, o.h / 470, o.w / 960), cam = PB.cam(o, k, 40, 30), sw = rig.sw, G = rig.G;
    sw.update(dt, PLX, PLY); rig.revive(t); rig.build();
    const aim = .3 * Math.sin(t * .9), ca = Math.cos(aim), sa = Math.sin(aim), mxp = PLX + ca * 12, myp = PLY + sa * 12;
    S.cd -= dt; S.mz = Math.max(0, S.mz - dt * 9);
    let guard = 0;
    while (S.cd <= 0 && guard++ < 4) {
      S.cd += 1 / rate; S.shots++; S.mz = 1;
      for (let j = 0; j < fanN && rn < CAP; j++) {
        const an = aim + (fanN > 1 ? (j / (fanN - 1) - .5) * .3 : 0), i = rn++;
        rx[i] = ox[i] = mxp; ry[i] = oy[i] = myp; ux[i] = Math.cos(an); uy[i] = Math.sin(an); age[i] = 0; pl[i] = BP.pierce[ph]; rid[i] = ++ser; eflag[i] = 0;
      }
      if (pc && ph >= 2 && pcn < 48) { const q = (pch + pcn++) % 48; pcT[q] = t + .33; pcA[q] = aim }
    }
    while (pcn && t >= pcT[pch]) { /* Postcognition: replay the recorded aim 0.33 s later, from beside the pilot */
      const a0 = pcA[pch]; pch = (pch + 1) % 48; pcn--; S.side = -S.side;
      for (let j = 0; j < fanN && rn < CAP; j++) { const an = a0 + (fanN > 1 ? (j / (fanN - 1) - .5) * .3 : 0), i = rn++, bx = PLX + Math.cos(a0) * 12, by = PLY + Math.sin(a0) * 12; rx[i] = ox[i] = bx; ry[i] = oy[i] = by; ux[i] = Math.cos(an); uy[i] = Math.sin(an); age[i] = 0; pl[i] = BP.pierce[ph]; rid[i] = ++ser; eflag[i] = 1 }
    }
    /* step rounds and hit-test through the grid */
    const cstart = rig.cstart, cidx = rig.cidx, sp = SPEED * dt;
    for (let i = 0; i < rn; i++) {
      const x0 = rx[i], y0 = ry[i], x1 = x0 + ux[i] * sp, y1 = y0 + uy[i] * sp, gx = rig.gc((x0 + x1) / 2), gy = rig.gc((y0 + y1) / 2);
      let dead = false;
      scan: for (let cy = gy - 1; cy <= gy + 1; cy++) {
        if (cy < 0 || cy >= G) continue;
        for (let cx = gx - 1; cx <= gx + 1; cx++) {
          if (cx < 0 || cx >= G) continue; const c = cy * G + cx;
          for (let p = cstart[c]; p < cstart[c + 1]; p++) {
            const e = cidx[p]; if (!sw.alive[e] || hitBy[e] === rid[i]) continue;
            const ex = sw.x[e] - x0, ey = sw.y[e] - y0, pj = ex * ux[i] + ey * uy[i];
            if (pj < -6 || pj > sp + 6 || Math.abs(ex * uy[i] - ey * ux[i]) > 10) continue;
            hitBy[e] = rid[i]; sw.hp[e] -= eflag[i] ? dmg * .6 : dmg; const ang = Math.atan2(uy[i], ux[i]);
            mk.add(sw.x[e], sw.y[e], eflag[i] ? 3 : style === 0 ? 2 : style === 1 ? 1 : style === 2 ? 2 : style === 4 ? (ph >= 2 ? 3 : 1) : 3, ang);
            pt.add(sw.x[e], sw.y[e], ux[i] * 160 + (Math.random() - .5) * 90, uy[i] * 160 + (Math.random() - .5) * 90, .25);
            if (sw.hp[e] <= 0) { killFx(pt, mk, sw.x[e], sw.y[e], 3); rig.kill(e, t) }
            if (--pl[i] <= 0) { dead = true; rx[i] = sw.x[e]; ry[i] = sw.y[e]; break scan }
          }
        }
      }
      if (!dead) { rx[i] = x1; ry[i] = y1; age[i] += dt; if (age[i] * SPEED > RANGE) dead = true }
      if (dead) { if (eflag[i]) addLine(ox[i], oy[i], rx[i], ry[i], 1); else if (style === 1 || style === 3 || (style === 4 && ph >= 1)) addLine(ox[i], oy[i], rx[i], ry[i], 0); const j = --rn; if (i !== j) { eflag[i] = eflag[j]; rx[i] = rx[j]; ry[i] = ry[j]; ux[i] = ux[j]; uy[i] = uy[j]; ox[i] = ox[j]; oy[i] = oy[j]; age[i] = age[j]; pl[i] = pl[j]; rid[i] = rid[j] } i-- }
    }
    /* ---- draw ---- */
    sw.draw(ctx, cam, { cap: 1500 });
    const kx = .8660254 * k, ky = .5 * k, cx0 = cam.cx, cy0 = cam.cy, Z = 7 * k;
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    /* pass 1: dim trails, ground afterlines, legendary twin layer, echo chevrons */
    ctx.strokeStyle = rg(C_SYS, style === 3 ? .5 : .4); ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < LC; i++) { const LL = lflag[i] ? GL : lineLife; if (lage[i] > LL) continue; lage[i] += dt; if (lflag[i]) continue; if (lage[i] > LL * .5 && (i & 1)) continue; seg(ctx, cam, lx0[i], ly0[i], lx1[i], ly1[i], style === 3 ? 0 : 7) }
    for (let i = 0; i < rn; i++) {
      if (eflag[i]) continue;
      const trav = Math.hypot(rx[i] - ox[i], ry[i] - oy[i]);
      const L = Math.min(trav, style === 0 ? 70 * tls : style === 1 ? 120 * tls : style === 2 ? 20 : style === 4 ? [70, 160, 300, 420][ph] : 420) * 1;
      if (style === 2) { for (let e = 1; e <= 2; e++) { const d = e * 12; chev(ctx, cam, rx[i] - ux[i] * d, ry[i] - uy[i] * d, ux[i], uy[i], 6 - e) } }
      else { const sx = cx0 + (rx[i] - ry[i]) * kx, sy = cy0 + (rx[i] + ry[i]) * ky - Z, dx = (ux[i] - uy[i]) * kx * L, dy = (ux[i] + uy[i]) * ky * L; ctx.moveTo(sx - dx, sy - dy); ctx.lineTo(sx, sy) }
      if (ph >= 2) { const nx = -uy[i] * 3.5, ny = ux[i] * 3.5, L2 = L * .6; seg(ctx, cam, rx[i] + nx - ux[i] * L2, ry[i] + ny - uy[i] * L2, rx[i] + nx, ry[i] + ny, 7); seg(ctx, cam, rx[i] - nx - ux[i] * L2, ry[i] - ny - uy[i] * L2, rx[i] - nx, ry[i] - ny, 7) }
    }
    ctx.stroke();
    /* pass 2: bright bodies */
    ctx.strokeStyle = rg(C_SYS, 1); ctx.beginPath();
    if (style === 0 || (style === 4 && ph === 0)) { ctx.lineWidth = style === 4 ? 2.4 : 3; ctx.lineCap = 'round' } else if (style === 4) ctx.lineWidth = ph === 1 ? 1.8 : 1.6; else if (style === 1) ctx.lineWidth = 1.4; else if (style === 2) ctx.lineWidth = 1.6; else ctx.lineWidth = 1.6;
    for (let i = 0; i < rn; i++) {
      if (eflag[i]) continue;
      if (style === 2) { chev(ctx, cam, rx[i], ry[i], ux[i], uy[i], 6); continue }
      const L0 = style === 0 || (style === 4 && ph === 0) ? 16 : style === 4 ? [16, 40, 90, 130][ph] : style === 1 ? 36 * tls : Math.min(130 * tls, Math.hypot(rx[i] - ox[i], ry[i] - oy[i]));
      const L = Math.min(L0, Math.hypot(rx[i] - ox[i], ry[i] - oy[i]) + 1);
      seg(ctx, cam, rx[i] - ux[i] * L, ry[i] - uy[i] * L, rx[i], ry[i], 7);
    }
    ctx.stroke(); ctx.lineCap = 'butt';
    /* pass 3: accent, NVN thread (Legendary, Mythic = NVN-enhanced) then omni core (Mythic) */
    if (ph >= 2) {
      ctx.lineWidth = 1; ctx.strokeStyle = rg(C_NVN, .95); ctx.beginPath();
      for (let i = 0; i < rn; i++) { if (eflag[i]) continue; const L = Math.min(style === 0 ? 14 : style === 2 ? 10 : 30, Math.hypot(rx[i] - ox[i], ry[i] - oy[i]) + 1); seg(ctx, cam, rx[i] - ux[i] * L, ry[i] - uy[i] * L, rx[i], ry[i], 7.5) }
      ctx.stroke();
      if (ph === 3) { ctx.lineWidth = 1.6; ctx.strokeStyle = C_OMNI; ctx.beginPath(); for (let i = 0; i < rn; i++) if (!eflag[i]) { const L = Math.min(6, Math.hypot(rx[i] - ox[i], ry[i] - oy[i]) + 1); seg(ctx, cam, rx[i] - ux[i] * L, ry[i] - uy[i] * L, rx[i], ry[i], 7.5) } ctx.stroke() }
    }
    /* ghost pass (Postcognition echoes): Lance Etch afterimage look, dim filament plus a ground etch that lingers 0.8 s */
    if (pc) {
      ctx.strokeStyle = rg(C_SYS, .5); ctx.lineWidth = 1.2; ctx.beginPath();
      for (let i = 0; i < LC; i++) if (lflag[i] && lage[i] < GL) seg(ctx, cam, lx0[i], ly0[i], lx1[i], ly1[i], 0);
      for (let i = 0; i < rn; i++) if (eflag[i]) { const L = Math.min(Math.hypot(rx[i] - ox[i], ry[i] - oy[i]), 260); seg(ctx, cam, rx[i] - ux[i] * L, ry[i] - uy[i] * L, rx[i], ry[i], 7) }
      ctx.stroke(); ctx.strokeStyle = rg(C_NVN, .8); ctx.beginPath();
      for (let i = 0; i < rn; i++) if (eflag[i]) { const L = Math.min(20, Math.hypot(rx[i] - ox[i], ry[i] - oy[i]) + 1); seg(ctx, cam, rx[i] - ux[i] * L, ry[i] - uy[i] * L, rx[i], ry[i], 7.5) }
      ctx.stroke();
    }
    /* pass 4: impact marks and shards */
    mk.draw(ctx, cam, dt, ph === 3 ? C_OMNI : C_SYS, .95); pt.draw(ctx, cam, dt, ph >= 2 ? C_NVN : C_SYS, .9);
    /* player + muzzle */
    fig(ctx, cam, PLX, PLY, .95, C_SYS); if (pc && ph >= 2) fig(ctx, cam, PLX, PLY, .6, C_NVN); /* the one shadow BMR, same source */
    sc(cam, mxp, myp, 8); if (S.mz > 0) PB.stamp(ctx, ph === 3 ? C_OMNI : C_SYS, PX, PY, 10 + 12 * S.mz, .6 * S.mz);
    if (style === 2) { ctx.strokeStyle = rg(C_SYS, .8); ctx.lineWidth = 1; ctx.beginPath(); sc(cam, PLX, PLY, 8); for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + S.shots * TAU / 12, r0 = i === 0 ? 11 : 13; ctx.moveTo(PX + Math.cos(a) * 14 * k * 1.2, PY + Math.sin(a) * 14 * k * .7); ctx.lineTo(PX + Math.cos(a) * (r0 + 3) * k * 1.2, PY + Math.sin(a) * (r0 + 3) * k * .7) } ctx.stroke() }
    hud(ctx, o, ph, title + ' \u00b7 ' + fanN + ' ROUND' + (fanN > 1 ? 'S' : '') + ' IN 0.3 RAD FAN \u00b7 PIERCE ' + BP.pierce[ph] + (pc && ph >= 2 ? ' \u00b7 + POSTCOGNITION ECHO 0.33 S' : ''), rig);
  };
}
function chev(ctx, cam, x, y, ux, uy, s) { // chevron arrowhead in world space
  const nx = -uy, ny = ux; seg(ctx, cam, x - ux * s * 1.4 + nx * s * .9, y - uy * s * 1.4 + ny * s * .9, x + ux * s * .6, y + uy * s * .6, 7);
  sc(cam, x + ux * s * .6, y + uy * s * .6, 7); ctx.moveTo(PX, PY); sc(cam, x - ux * s * 1.4 - nx * s * .9, y - uy * s * 1.4 - ny * s * .9, 7); ctx.lineTo(PX, PY);
}
PB.stage('w1-bmr-1', bmr(0, 'SLUG STREAM'), SO);
PB.stage('w1-bmr-2', bmr(1, 'NEEDLE RAIL'), SO);
PB.stage('w1-bmr-5', bmr(4, 'NEEDLE RAIL REFINED'), SO);
PB.stage('w1-bmr-6', bmr(4, 'NEEDLE RAIL + POSTCOGNITION', true), SO);
PB.stage('w1-bmr-7', bmr(0, 'SLUG STREAM + POSTCOGNITION', true), SO);
/* saved effect: the Chevron Ratchet tick ring, alone around the player (candidate boss cooldown or duration indicator) */
PB.stage('w1-bmr-tick', (t, dt, ctx, o) => {
  const k = Math.min(2.2, o.h / 200), cam = PB.cam(o, k, 0, 20), u = t % 12, fill = u < 6 ? u / 6 : 1 - (u - 6) / 6, lit = Math.round(fill * 12);
  fig(ctx, cam, 0, 0, .95, C_SYS); sc(cam, 0, 0, 8);
  const cx = PX, cy = PY; ctx.lineWidth = 1.4;
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + i * TAU / 12, on = i < lit; ctx.strokeStyle = on ? rg(i === lit - 1 ? C_OMNI : C_SYS, 1) : rg(C_SYS, .22);
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 20 * k * 1.2, cy + Math.sin(a) * 20 * k * .7); ctx.lineTo(cx + Math.cos(a) * (on ? 27 : 24) * k * 1.2, cy + Math.sin(a) * (on ? 27 : 24) * k * .7); ctx.stroke();
  }
  PB.label(ctx, u < 6 ? 'COOLDOWN FILLS' : 'DURATION DRAINS', o.w / 2, o.h - 22, T.dim, 11, 'center');
  PB.label(ctx, 'TICK RING \u00b7 ' + lit + ' / 12', 12, 22, C_SYS, 13);
}, { loop: 12, h: 260, slow: true });
PB.stage('w1-bmr-4', bmr(3, 'LANCE ETCH'), SO);

/* ======================= SLC ======================= */
const SPAR = { rings: [1, 2, 4, 5], spokes: [6, 12, 16, 24], shards: [8, 16, 28, 40], dmg: [.5, 1.3, 1.5, 2.2] };
const SR = 260, C = 1.3, TA = .55, BE = 93;
function wp(i) { const a = i * 2.399 + .4, r = 95 + 55 * Math.sin(i * 1.7 + 1); return [Math.cos(a) * r, Math.sin(a) * r * .9] }
function blastRing(ctx, cam, B, rt, ph, hexAt) { // shared edge ring (lingering) used by every style
  if (rt < 0 || rt > .8) return; ctx.lineWidth = 1; ctx.strokeStyle = rg(C_SYS, .5 * (1 - rt / .8)); ctx.beginPath(); ell(ctx, cam, B[0], B[1], BE, 0); ctx.stroke();
}
function slc(style, title, render) {
  const rig = new Rig(1500, 40 + style, SR, 40, spawnRim), PC = 320;
  const pe = new Int32Array(PC), qx0 = new Float32Array(PC), qy0 = new Float32Array(PC), qx1 = new Float32Array(PC), qy1 = new Float32Array(PC); let pn = 0;
  const pt = new Pts(180), mk = new Marks(96), A = [0, 0], B = [0, 0];
  return (t, dt, ctx, o) => {
    const S = o.state;
    if (!S.init) { S.init = 1; rig.reset(); pn = 0; pt.clear(); mk.clear(); S.rel = -1; S.rt0 = 0; S.done = -1 }
    const ph = PB.tierOf(o, Math.min(PHL - 1, (t / 4) | 0)), j = Math.floor(t / C), ct = t - j * C, a = wp(j), b = wp(j + 1);
    A[0] = a[0]; A[1] = a[1]; B[0] = b[0]; B[1] = b[1];
    const k = Math.min(1.15, o.h / 390, o.w / 700), cam = PB.cam(o, k, 0, 20), sw = rig.sw, px = ct < TA ? A[0] : B[0], py = ct < TA ? A[1] : B[1];
    sw.update(dt, px, py); rig.revive(t);
    if (ct >= TA && S.rel !== j) { // release: route cut, arrival blast, push to the edge over 0.25 s
      S.rel = j; S.rt0 = t; pn = 0; const dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy, dmg = SPAR.dmg[ph];
      for (let e = 0; e < sw.n; e++) {
        if (!sw.alive[e]) continue; const ex = sw.x[e], ey = sw.y[e];
        let u = ((ex - A[0]) * dx + (ey - A[1]) * dy) / L2; u = u < 0 ? 0 : u > 1 ? 1 : u; const cx = A[0] + dx * u - ex, cy = A[1] + dy * u - ey;
        if (cx * cx + cy * cy < 144) { sw.hp[e] -= .4; mk.add(ex, ey, 3, 0); if (sw.hp[e] <= 0) { killFx(pt, mk, ex, ey, 3); rig.kill(e, t); continue } }
        const bx = ex - B[0], by = ey - B[1], d2 = bx * bx + by * by;
        if (d2 < 7225 && pn < PC) { const d = Math.sqrt(d2) || 1, i = pn++; sw.hp[e] -= dmg; pe[i] = e; qx0[i] = ex; qy0[i] = ey; qx1[i] = B[0] + bx / d * BE; qy1[i] = B[1] + by / d * BE }
      }
    }
    const rt = S.rel === j ? t - S.rt0 : -1;
    if (rt >= 0 && rt < .25) { const f = eo(rt / .25); for (let i = 0; i < pn; i++) { const e = pe[i]; if (sw.alive[e]) { sw.x[e] = qx0[i] + (qx1[i] - qx0[i]) * f; sw.y[e] = qy0[i] + (qy1[i] - qy0[i]) * f } } }
    else if (rt >= .25 && S.done !== j) { S.done = j; for (let i = 0; i < pn; i++) { const e = pe[i]; if (sw.alive[e] && sw.hp[e] <= 0) { killFx(pt, mk, sw.x[e], sw.y[e], 3); rig.kill(e, t) } } }
    sw.draw(ctx, cam, { cap: 1500 });
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    render(ctx, cam, A, B, ct, rt, ph, t, pt, S);
    mk.draw(ctx, cam, dt, ph === 3 ? C_OMNI : C_SYS, .95); pt.draw(ctx, cam, dt, ph >= 2 ? C_NVN : C_SYS, .9);
    if (ct < TA || rt > .02) fig(ctx, cam, px, py, .95, C_SYS);
    hud(ctx, o, ph, title + ' \u00b7 ARRIVAL BLAST R 85 \u00b7 PUSH TO EDGE IN 0.25 S', rig);
  };
}
function flashes(ctx, cam, B, rt, ph) { // omni core (Mythic) and cyan arrival stamp
  if (rt < 0 || rt > .35) return; const u = rt / .35; sc(cam, B[0], B[1], 6);
  PB.stamp(ctx, ph === 3 ? C_OMNI : C_SYS, PX, PY, 80 * (1 - u * .5) * cam.k + 20, .7 * (1 - u));
}
function nvnRing(ctx, cam, B, rt, ph) { // NVN-enhanced intake ring (Legendary, Mythic)
  if (ph < 2 || rt < 0 || rt > .6) return; const u = rt / .6; ctx.strokeStyle = rg(C_NVN, .9 * (1 - u)); ctx.lineWidth = 1.2; ctx.beginPath(); ell(ctx, cam, B[0], B[1], BE * (.35 + .5 * eo(u * 2)), 0); ctx.stroke();
}

/* SLC-1 SEAM BLINK: a hairline seam cuts the ground, the ground lips open and close, rings radiate */
PB.stage('w1-slc-1', slc(0, 'SEAM BLINK', (ctx, cam, A, B, ct, rt, ph, t) => {
  const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, par = SPAR;
  if (ct < TA) {
    const a = Math.min(1, ct / .15); ctx.strokeStyle = rg(C_SYS, .9 * a); ctx.lineWidth = 1.3; ctx.setLineDash(D4); ctx.lineDashOffset = -t * 30; ctx.beginPath();
    seg(ctx, cam, A[0], A[1], B[0], B[1], 0); seg(ctx, cam, A[0] + nx * 9, A[1] + ny * 9, B[0] + nx * 9, B[1] + ny * 9, 0); seg(ctx, cam, A[0] - nx * 9, A[1] - ny * 9, B[0] - nx * 9, B[1] - ny * 9, 0); ell(ctx, cam, B[0], B[1], 85, 0); ctx.stroke(); ctx.setLineDash(NODASH);
    fig(ctx, cam, B[0], B[1], .4 * a, C_SYS); return;
  }
  if (rt < 0) return;
  if (rt < .22) { const f = rt / .22, lip = 12 * Math.sin(Math.PI * f); ctx.strokeStyle = rg(ph === 3 ? C_OMNI : C_SYS, 1); ctx.lineWidth = 1 + 3 * (1 - f); ctx.beginPath(); seg(ctx, cam, A[0], A[1], B[0], B[1], 0); ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = rg(C_SYS, .7); ctx.beginPath(); seg(ctx, cam, A[0] + nx * lip, A[1] + ny * lip, B[0] + nx * lip, B[1] + ny * lip, 0); seg(ctx, cam, A[0] - nx * lip, A[1] - ny * lip, B[0] - nx * lip, B[1] - ny * lip, 0); ctx.stroke() }
  if (rt < .4) fig(ctx, cam, A[0], A[1], .5 * (1 - rt / .4), C_SYS);
  const n = par.rings[ph], ef = eo(rt / .25);
  ctx.beginPath(); ctx.strokeStyle = rg(C_SYS, .85 * (1 - Math.min(1, Math.max(0, (rt - .25) / .5)))); ctx.lineWidth = 2;
  ell(ctx, cam, B[0], B[1], BE * ef, 0); ctx.stroke();
  if (n > 1) { ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i < n; i++) { const u = eo((rt - i * .05) / .25); if (u > 0) ell(ctx, cam, B[0], B[1], BE * u * (1 - i * .12), 0) } ctx.stroke() }
  const sp = par.spokes[ph]; ctx.strokeStyle = rg(C_SYS, .7 * (1 - Math.min(1, Math.max(0, (rt - .2) / .45)))); ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i < sp; i++) { const a = i * TAU / sp + .2, l = BE * ef; seg(ctx, cam, B[0] + Math.cos(a) * l * .3, B[1] + Math.sin(a) * l * .3, B[0] + Math.cos(a) * l, B[1] + Math.sin(a) * l, 0) }
  ctx.stroke();
  if (ph >= 2) { ctx.beginPath(); ctx.strokeStyle = rg(C_SYS, .8 * (1 - rt)); for (let i = 0; i < 6; i++) { const a = i * TAU / 6, a2 = (i + 1) * TAU / 6; seg(ctx, cam, B[0] + Math.cos(a) * BE * ef, B[1] + Math.sin(a) * BE * ef, B[0] + Math.cos(a2) * BE * ef, B[1] + Math.sin(a2) * BE * ef, 0); seg(ctx, cam, B[0] + Math.cos(a) * BE * ef * .8, B[1] + Math.sin(a) * BE * ef * .8, B[0] + Math.cos(a2) * BE * ef * .8, B[1] + Math.sin(a2) * BE * ef * .8, 0) } ctx.stroke() }
  if (ph === 3 && rt < .5) { ctx.strokeStyle = rg(C_OMNI, 1 - rt / .5); ctx.lineWidth = 1.4; ctx.beginPath(); ell(ctx, cam, B[0], B[1], BE * ef * 1.04, 0); ctx.stroke() }
  nvnRing(ctx, cam, B, rt, ph); flashes(ctx, cam, B, rt, ph); blastRing(ctx, cam, B, rt, ph);
}), SO);

/* SLC-2 FOLD SHEAR: the route is a creased ribbon that folds shut onto B, then unfolds as a zigzag star */
PB.stage('w1-slc-2', slc(1, 'FOLD SHEAR', (ctx, cam, A, B, ct, rt, ph, t) => {
  const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, nc = 12;
  const ribbon = (w, a, f) => { ctx.strokeStyle = rg(C_SYS, a); ctx.lineWidth = 1; ctx.beginPath(); const s0 = f, ex = A[0] + dx * s0, ey = A[1] + dy * s0; seg(ctx, cam, ex + nx * w, ey + ny * w, B[0] + nx * w * (1 - f), B[1] + ny * w * (1 - f), 0); seg(ctx, cam, ex - nx * w, ey - ny * w, B[0] - nx * w * (1 - f), B[1] - ny * w * (1 - f), 0); for (let i = 0; i <= nc; i++) { const u = i / nc, s = s0 + (1 - s0) * u, cw = w * (1 - f * u * .6); seg(ctx, cam, A[0] + dx * s + nx * cw, A[1] + dy * s + ny * cw, A[0] + dx * s - nx * cw, A[1] + dy * s - ny * cw, 0) } ctx.stroke() };
  if (ct < TA) { ribbon(9, .55 * Math.min(1, ct / .15), 0); ctx.setLineDash(D4); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = rg(C_SYS, .5); ctx.beginPath(); ell(ctx, cam, B[0], B[1], 85, 0); ctx.stroke(); ctx.setLineDash(NODASH); fig(ctx, cam, B[0], B[1], .35, C_SYS); return }
  if (rt < 0) return;
  if (rt < .2) { const f = eo(rt / .2); ribbon(9 * (1 - f * .4), 1 - f * .3, f); if (rt < .2) { ctx.strokeStyle = rg(ph === 3 ? C_OMNI : C_SYS, 1 - f); ctx.lineWidth = 2.5; ctx.beginPath(); seg(ctx, cam, A[0], A[1], B[0], B[1], 0); ctx.stroke() } }
  const ef = eo((rt - .08) / .25), sp = SPAR.spokes[ph], fade = 1 - Math.min(1, Math.max(0, (rt - .25) / .5));
  if (ef > 0) {
    const zig = (R0, R1, rot, col, al, w) => { ctx.strokeStyle = rg(col, al); ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i <= sp * 2; i++) { const a = rot + i * Math.PI / sp, r = (i & 1 ? R1 : R0) * ef; sc(cam, B[0] + Math.cos(a) * r, B[1] + Math.sin(a) * r, 0); i ? ctx.lineTo(PX, PY) : ctx.moveTo(PX, PY) } ctx.stroke() };
    zig(BE, BE * .72, .1, C_SYS, .95 * fade, 1.6);
    ctx.strokeStyle = rg(C_SYS, .5 * fade); ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < sp; i++) { const a = .1 + i * TAU / sp; seg(ctx, cam, B[0], B[1], B[0] + Math.cos(a) * BE * ef, B[1] + Math.sin(a) * BE * ef, 0) } ctx.stroke();
    if (ph >= 1) zig(BE * .6, BE * .38, .1 + Math.PI / sp, C_SYS, .7 * fade, 1);
    if (ph >= 2) zig(BE * 1.04, BE * .86, .1 + Math.PI / sp * .5, C_SYS, .6 * fade, 1);
    if (ph === 3) zig(BE * .96, BE * .8, .1, C_OMNI, .9 * fade, 1.2);
  }
  nvnRing(ctx, cam, B, rt, ph); flashes(ctx, cam, B, rt, ph); blastRing(ctx, cam, B, rt, ph);
}), SO);

/* SLC-3 RING RIPPLE: departure ring collapses, ring echoes light the route, concentric ripples roll out */
PB.stage('w1-slc-3', slc(2, 'RING RIPPLE', (ctx, cam, A, B, ct, rt, ph, t) => {
  const dx = B[0] - A[0], dy = B[1] - A[1], nd = 7;
  if (ct < TA) {
    const a = Math.min(1, ct / .15); ctx.strokeStyle = rg(C_SYS, .55 * a); ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i <= nd; i++) ell(ctx, cam, A[0] + dx * i / nd, A[1] + dy * i / nd, 4, 0);
    ctx.stroke(); ctx.setLineDash(D4); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ell(ctx, cam, B[0], B[1], 85, 0); ell(ctx, cam, B[0], B[1], 85 * (.55 + .1 * Math.sin(t * 5)), 0); ctx.stroke(); ctx.setLineDash(NODASH);
    fig(ctx, cam, B[0], B[1], .35 * a, C_SYS); return;
  }
  if (rt < 0) return;
  if (rt < .18) { ctx.strokeStyle = rg(C_SYS, 1 - rt / .18); ctx.lineWidth = 1.6; ctx.beginPath(); ell(ctx, cam, A[0], A[1], 40 * (1 - eo(rt / .18)) + 2, 0); ctx.stroke() }
  if (rt < .4) { ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 0; i <= nd; i++) { const lit = rt - (i / nd) * .15; if (lit > 0 && lit < .25) ell(ctx, cam, A[0] + dx * i / nd, A[1] + dy * i / nd, 4 + 8 * lit * 4, 0) } ctx.strokeStyle = rg(C_SYS, .9); ctx.stroke() }
  const n = SPAR.rings[ph] + 1, fade = 1 - Math.min(1, Math.max(0, (rt - .25) / .5));
  ctx.lineWidth = 2; ctx.strokeStyle = rg(ph === 3 ? C_OMNI : C_SYS, .95 * fade); ctx.beginPath(); ell(ctx, cam, B[0], B[1], BE * eo(rt / .25), 0); ctx.stroke();
  ctx.lineWidth = 1; ctx.strokeStyle = rg(C_SYS, .6 * fade); ctx.beginPath();
  for (let i = 1; i < n; i++) { const u = eo((rt - i * .045) / .25); if (u > 0) ell(ctx, cam, B[0], B[1], BE * u * (1 - i * .09), 0) }
  ctx.stroke();
  if (ph >= 2) { ctx.strokeStyle = rg(C_SYS, .4 * fade); ctx.setLineDash(D4); ctx.beginPath(); for (let i = 0; i < n; i++) { const u = eo((rt - i * .045 - .03) / .25); if (u > 0) ell(ctx, cam, B[0], B[1], BE * u * (1.05 - i * .09), 0) } ctx.stroke(); ctx.setLineDash(NODASH) }
  nvnRing(ctx, cam, B, rt, ph); flashes(ctx, cam, B, rt, ph); blastRing(ctx, cam, B, rt, ph);
}), SO);

/* SLC-4 PRISM SHATTER: the figure breaks into shards that fly to B, the blast is a crystal shard crown that shatters at the edge */
PB.stage('w1-slc-4', slc(3, 'PRISM SHATTER', (ctx, cam, A, B, ct, rt, ph, t, pt, S) => {
  const tri = (x, y, ang, len, w) => { const c = Math.cos(ang), s = Math.sin(ang); sc(cam, x + c * len, y + s * len, 3); ctx.moveTo(PX, PY); sc(cam, x - s * w, y + c * w, 3); ctx.lineTo(PX, PY); sc(cam, x + s * w, y - c * w, 3); ctx.lineTo(PX, PY); ctx.closePath() };
  if (ct < TA) {
    const a = Math.min(1, ct / .15); ctx.strokeStyle = rg(C_SYS, .55 * a); ctx.lineWidth = 1; ctx.setLineDash(D4); ctx.lineDashOffset = -t * 30; ctx.beginPath(); seg(ctx, cam, A[0], A[1], B[0], B[1], 0);
    for (let i = 0; i < 6; i++) { const a0 = i * TAU / 6, a1 = (i + 1) * TAU / 6; seg(ctx, cam, B[0] + Math.cos(a0) * 85, B[1] + Math.sin(a0) * 85, B[0] + Math.cos(a1) * 85, B[1] + Math.sin(a1) * 85, 0) }
    ctx.stroke(); ctx.setLineDash(NODASH); fig(ctx, cam, B[0], B[1], .35 * a, C_SYS); return;
  }
  if (rt < 0) return;
  const ang0 = Math.atan2(B[1] - A[1], B[0] - A[0]);
  if (rt < .22) { const f = eo(rt / .22); ctx.strokeStyle = rg(C_SYS, 1 - f * .6); ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 10; i++) { const h = hash(i + 3), u = Math.min(1, f * (.7 + .5 * h)); tri(A[0] + (B[0] - A[0]) * u + (h - .5) * 26 * (1 - u), A[1] + (B[1] - A[1]) * u + (hash(i + 9) - .5) * 26 * (1 - u), ang0 + h * 6, 7, 3) } ctx.stroke() }
  if (rt < .35) fig(ctx, cam, A[0], A[1], .45 * (1 - rt / .35), C_SYS);
  const n = SPAR.shards[ph], ef = eo(rt / .25), fade = 1 - Math.min(1, Math.max(0, (rt - .25) / .45));
  if (rt >= .25 && S.shat !== Math.floor(S.rt0 * 100)) { S.shat = Math.floor(S.rt0 * 100); for (let i = 0; i < n; i += 2) { const a = i * TAU / n + hash(i) * .4; pt.add(B[0] + Math.cos(a) * BE, B[1] + Math.sin(a) * BE, Math.cos(a) * 60, Math.sin(a) * 60, .4); pt.add(B[0] + Math.cos(a) * BE, B[1] + Math.sin(a) * BE, -Math.sin(a) * 50, Math.cos(a) * 50, .35) } }
  ctx.strokeStyle = rg(C_SYS, .95 * fade); ctx.lineWidth = 1.3; ctx.beginPath();
  for (let i = 0; i < n; i++) { const a = i * TAU / n + hash(i) * .4, r = BE * ef * (.84 + .16 * hash(i + 50)); if (ph === 3 && i % 3 === 0) continue; if (ph >= 2 && i % 2 === 1) continue; tri(B[0] + Math.cos(a) * r, B[1] + Math.sin(a) * r, a, 8 + 8 * hash(i + 7), 3 + 2 * hash(i + 1)) }
  ctx.stroke();
  if (ph >= 2) { ctx.strokeStyle = rg(C_NVN, .9 * fade); ctx.beginPath(); for (let i = 1; i < n; i += 2) { const a = i * TAU / n + hash(i) * .4, r = BE * ef * (.84 + .16 * hash(i + 50)); if (ph === 3 && i % 3 === 0) continue; tri(B[0] + Math.cos(a) * r, B[1] + Math.sin(a) * r, a, 8 + 8 * hash(i + 7), 3 + 2 * hash(i + 1)) } ctx.stroke() }
  if (ph === 3) { ctx.strokeStyle = rg(C_OMNI, fade); ctx.beginPath(); for (let i = 0; i < n; i += 3) { const a = i * TAU / n + hash(i) * .4, r = BE * ef * (.84 + .16 * hash(i + 50)); tri(B[0] + Math.cos(a) * r, B[1] + Math.sin(a) * r, a, 11 + 8 * hash(i + 7), 3.5) } ctx.stroke() }
  if (ph >= 1) { ctx.strokeStyle = rg(C_SYS, .45 * fade); ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a0 = i * TAU / 6, a1 = (i + 1) * TAU / 6; seg(ctx, cam, B[0] + Math.cos(a0) * BE * ef, B[1] + Math.sin(a0) * BE * ef, B[0] + Math.cos(a1) * BE * ef, B[1] + Math.sin(a1) * BE * ef, 0) } ctx.stroke() }
  nvnRing(ctx, cam, B, rt, ph); flashes(ctx, cam, B, rt, ph);
}), SO);
})();
