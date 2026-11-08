/* W2: SWP and NAM weapon VFX proposals (proposal book). Mockups only; no game code.
   SWP: w2-swp-1..4  NAM: w2-nam-1..4. Each loops RANK 1 -> RANK 10 -> LEGENDARY -> MYTHIC (6.5 s each).
   Pooled typed arrays, glow only through PB.stamp, 4 batched stroke passes per effect. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, cl = PB.clamp, lerp = PB.lerp, EO = PB.ease.out;
const PHN = ['RANK 1', 'RANK 10', 'LEGENDARY', 'MYTHIC'], PHS = 6.5, DASH = [5, 5], NODASH = [];
const SX = (c, x, y) => c.cx + (x - y) * .8660254 * c.k;
const SY = (c, x, y, z) => c.cy + ((x + y) * .5 - (z || 0)) * c.k;
function ell(ctx, c, x, y, r, z) { const sx = SX(c, x, y), sy = SY(c, x, y, z), rx = Math.max(.3, r * 1.2247449 * c.k), ry = Math.max(.2, r * .7071068 * c.k); ctx.moveTo(sx + rx, sy); ctx.ellipse(sx, sy, rx, ry, 0, 0, TAU); }
function arcG(ctx, c, x, y, r, a0, a1, z) { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / .2)); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; i ? ctx.lineTo(SX(c, px, py), SY(c, px, py, z)) : ctx.moveTo(SX(c, px, py), SY(c, px, py, z)); } }
function seg(ctx, c, x0, y0, z0, x1, y1, z1) { ctx.moveTo(SX(c, x0, y0), SY(c, x0, y0, z0)); ctx.lineTo(SX(c, x1, y1), SY(c, x1, y1, z1)); }
const fract = v => v - Math.floor(v);

/* pooled particles (design.md s15 particle budget 180) */
function Pool(cap, g) { this.c = cap; this.g = g; this.h = 0; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.z = new Float32Array(cap); this.vx = new Float32Array(cap); this.vy = new Float32Array(cap); this.vz = new Float32Array(cap); this.l = new Float32Array(cap); this.m = new Float32Array(cap); }
Pool.prototype.add = function (x, y, z, vx, vy, vz, life) { const i = this.h; this.h = (this.h + 1) % this.c; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.l[i] = this.m[i] = life; };
Pool.prototype.step = function (dt) {
  for (let i = 0; i < this.c; i++) {
    if (this.l[i] <= 0) continue; this.l[i] -= dt; this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt; this.vz[i] -= this.g * dt;
    if (this.z[i] < 0) { this.z[i] = 0; this.vz[i] = 0; this.vx[i] *= .2; this.vy[i] *= .2; }
  }
};
function hud(ctx, o, title, ph, sub) {
  PB.label(ctx, title, 14, 22, T.sys, 12); PB.label(ctx, PHN[ph], 14, 41, ph === 3 ? T.omni : T.nvnText, 17); PB.label(ctx, sub, 14, 57, T.dim, 10);
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i === ph ? T.sys : 'rgba(65,230,255,.2)'; ctx.fillRect(14 + i * 26, 64, 22, 3); }
}

/* ============================ SWP ============================ */
const SWP_T = ['', 'TRACER RAIN', 'PLUMB COLUMNS', 'ARC LATTICE', 'SHARD BLOOM'];
const SWP_SUB = ['CONVENTIONAL · BLAST 12 · FOOTPRINT 60', 'NVN PAYLOAD · BLAST 18 · FOOTPRINT 115', 'NVN PAYLOAD · FOOTPRINT 150', 'NVN PAYLOAD · FOOTPRINT 180 (MAX)'];
const CEN = 10, PLX = -190;
const Z0 = [0, 560, 700, 320, 560], TL = [0, .08, .45, .13, .07], LIFE = [0, .7, 1.5, 1.2, 1.1];
function swpDraw(V) {
  return (t, dt, ctx, o) => {
    let S = o.state;
    if (!S.sw) {
      S.sw = new PB.Swarm(1300, { radius: 210, inner: 30, speed: 5, seed: 11 + V }); S.pl = new Pool(180, V === 2 ? 0 : 240); S.ph = -1;
      S.tx = new Float32Array(16); S.ty = new Float32Array(16); S.L = new Float32Array(16); S.T = new Float32Array(16); S.dn = new Uint8Array(16); S.ord = new Uint8Array(16);
      S.hx = new Float32Array(16); S.hy = new Float32Array(16); S.ax = new Float32Array(16); S.ay = new Float32Array(16); S.vis = new Uint8Array(16);
    }
    const nat = Math.min(3, (t / PHS) | 0), ph = PB.tierOf(o, nat), cyc = o.tierIndex >= 0 ? Math.floor(t / PHS) : nat, u = t - cyc * PHS, R = [60, 115, 150, 180][ph], b = ph ? 18 : 12;
    if (cyc !== S.cyc) { S.cyc = cyc;
      S.ph = ph; S.sw.reset(); S.dn.fill(0);
      for (let i = 0; i < 16; i++) { const a = i * 2.39996 + ph * .9, r = R * Math.sqrt((i + .5) / 16); S.tx[i] = CEN + Math.cos(a) * r; S.ty[i] = CEN + Math.sin(a) * r; S.L[i] = .9 + ((i * 7) % 16) * .03; S.T[i] = S.L[i] + 1.4; S.ord[i] = i; }
      S.ord.sort((a, c) => S.T[a] - S.T[c]);
    }
    const cam = PB.cam(o, o.h / 500, 0, 6), k = cam.k, sw = S.sw, P = S.pl;
    sw.update(dt, 0, 0); P.step(dt);
    for (let i = 0; i < 16; i++) if (!S.dn[i] && u >= S.T[i]) {
      S.dn[i] = 1; const bx = S.tx[i], by = S.ty[i], b2 = b * b;
      for (let j = 0; j < sw.n; j++) {
        if (!sw.alive[j]) continue; const dx = sw.x[j] - bx, dy = sw.y[j] - by; if (dx * dx + dy * dy >= b2) continue; sw.kill(j);
        const a = j * 2.4, ca = Math.cos(a), sa = Math.sin(a);
        if (V === 1) { P.add(sw.x[j], sw.y[j], 5, ca * 55, sa * 55, 70, .45); P.add(sw.x[j], sw.y[j], 5, -sa * 40, ca * 40, 95, .4); }
        else if (V === 2) P.add(sw.x[j], sw.y[j], 0, 0, 0, 110, .7);
        else if (V === 3) { P.add(sw.x[j], sw.y[j], 4, ca * 30, sa * 30, 50, .55); }
        else { P.add(sw.x[j], sw.y[j], 6, ca * 40, sa * 40, 100, 1.6); P.add(sw.x[j], sw.y[j], 6, -ca * 30, -sa * 30, 80, 1.4); }
      }
    }
    sw.draw(ctx, cam, { cap: 700 });
    /* 1 overlay: min/max outlines, fixed centre, drag ring, sites */
    ctx.lineWidth = 1; ctx.strokeStyle = T.sys; ctx.lineCap = 'round';
    const fade = u < 1 ? 1 : Math.max(0, 1 - (u - 1) / .5);
    if (fade > 0) { ctx.globalAlpha = .3 * fade; ctx.setLineDash(DASH); ctx.beginPath(); ell(ctx, cam, CEN, CEN, 45); ell(ctx, cam, CEN, CEN, 180); if (u < .9) seg(ctx, cam, PLX, PLX, 0, CEN, CEN, 0); ctx.stroke(); ctx.setLineDash(NODASH); }
    const ra = u < .9 ? lerp(45, R, EO(u / .8)) : R;
    ctx.globalAlpha = u < 1 ? .9 : cl(.65 - (u - 1) * .2, .12, .65); ctx.beginPath(); ell(ctx, cam, CEN, CEN, ra);
    seg(ctx, cam, CEN - 6, CEN, 0, CEN + 6, CEN, 0); seg(ctx, cam, CEN, CEN - 6, 0, CEN, CEN + 6, 0);
    if (u >= .9) for (let i = 0; i < 16; i++) if (u < S.T[i]) { seg(ctx, cam, S.tx[i] - 2.5, S.ty[i], 0, S.tx[i] + 2.5, S.ty[i], 0); seg(ctx, cam, S.tx[i], S.ty[i] - 2.5, 0, S.tx[i], S.ty[i] + 2.5, 0); }
    ctx.stroke(); ctx.globalAlpha = 1;
    /* 2 ground fx: launch ripple + impacts (per-impact alpha, <=16 tiny strokes) */
    const colG = ph ? T.nvn : T.sys, colC = ph === 3 ? T.omni : ph ? T.nvnText : '#d8fbff';
    ctx.strokeStyle = colG;
    if (u >= .9 && u < 1.35) { const p = (u - .9) / .45; ctx.globalAlpha = 1 - p; ctx.beginPath(); ell(ctx, cam, PLX, PLX, 8 + 26 * EO(p)); if (V !== 2) ell(ctx, cam, PLX, PLX, 4 + 14 * EO(p)); ctx.stroke(); }
    const lf = LIFE[V];
    for (let i = 0; i < 16; i++) {
      const ti = u - S.T[i]; if (ti < 0 || ti > lf) continue; const x = S.tx[i], y = S.ty[i], f = 1 - ti / lf, p = cl(ti / .26, 0, 1), e = EO(p);
      ctx.globalAlpha = f; ctx.strokeStyle = colG; ctx.lineWidth = 1.2; ctx.beginPath();
      if (V === 1) {
        ell(ctx, cam, x, y, b * (.35 + .65 * e) * (1 + ti * .6));
        if (ph >= 2) ell(ctx, cam, x, y, b * 1.7 * cl((ti - .08) / .3, 0, 1) + .2);
        if (ph === 3) ell(ctx, cam, x, y, b * 2.6 * cl((ti - .16) / .4, 0, 1) + .2);
        if (ph >= 2) { const s = b * .9; seg(ctx, cam, x - s, y, 0, x, y - s, 0); seg(ctx, cam, x, y - s, 0, x + s, y, 0); seg(ctx, cam, x + s, y, 0, x, y + s, 0); seg(ctx, cam, x, y + s, 0, x - s, y, 0); }
      } else if (V === 2) {
        const rg = b * 1.4; ell(ctx, cam, x, y, rg * (.5 + .5 * e));
        for (let q = 0; q < 4; q++) { const a = q * 1.5708 + .785; seg(ctx, cam, x + Math.cos(a) * rg, y + Math.sin(a) * rg, 0, x + Math.cos(a) * rg * 1.5, y + Math.sin(a) * rg * 1.5, 0); }
        if (ph >= 2) ell(ctx, cam, x, y, rg * .55); if (ph === 3) ell(ctx, cam, x, y, rg * 1.9 * e);
      } else if (V === 3) {
        ell(ctx, cam, x, y, b * (.4 + .6 * e));
        for (let q = 0; q < 4; q++) { const a = q * 1.5708; seg(ctx, cam, x + Math.cos(a) * b * .6, y + Math.sin(a) * b * .6, 0, x + Math.cos(a) * b * (.9 + e * .8), y + Math.sin(a) * b * (.9 + e * .8), 0); }
      } else {
        const np = [4, 6, 8, 8][ph], len = b * (.5 + 1.5 * e), a0 = i * .7;
        for (let q = 0; q < np; q++) {
          const a = a0 + q / np * TAU, ca = Math.cos(a), sa = Math.sin(a), mx = x + ca * len * .5, my = y + sa * len * .5, w = len * .2;
          seg(ctx, cam, x, y, 0, mx - sa * w, my + ca * w, 0); seg(ctx, cam, mx - sa * w, my + ca * w, 0, x + ca * len, y + sa * len, 0); seg(ctx, cam, x + ca * len, y + sa * len, 0, mx + sa * w, my - ca * w, 0); seg(ctx, cam, mx + sa * w, my - ca * w, 0, x, y, 0);
        }
        if (ph >= 2) ell(ctx, cam, x, y, b * .8 * e);
      }
      ctx.stroke();
      /* impact core (pale / omni) + stamp */
      ctx.strokeStyle = colC; ctx.lineWidth = V === 2 ? 2 : 1.5; ctx.beginPath();
      if (V === 2) { const pc = cl(ti / .4, 0, 1); seg(ctx, cam, x, y, 0, x, y, 170 * (1 - pc * pc) * (ti < .4 ? 1 : 0)); }
      else { const s = b * .8 * (1 - p); seg(ctx, cam, x - s, y, 3, x + s, y, 3); seg(ctx, cam, x, y - s, 3, x, y + s, 3); }
      ctx.stroke();
      const hp = SX(cam, x, y), hq = SY(cam, x, y, 2); PB.stamp(ctx, colG, hp, hq, (b * 2.4 + 6) * k * (1 - ti / lf * .5), .55 * f);
    }
    if (V === 3) { /* stitch: lattice lines between consecutive impacts; Legendary adds skip links; Mythic closes + star to centre */
      ctx.strokeStyle = T.sys; ctx.lineWidth = 1;
      for (let q = 1; q < 16; q++) {
        const a = S.ord[q - 1], c2 = S.ord[q], ti = u - S.T[c2]; if (ti < 0 || ti > lf) continue; ctx.globalAlpha = (1 - ti / lf) * .8; ctx.beginPath(); seg(ctx, cam, S.tx[a], S.ty[a], 0, S.tx[c2], S.ty[c2], 0);
        if (ph >= 2 && q >= 2) { const d2 = S.ord[q - 2]; seg(ctx, cam, S.tx[d2], S.ty[d2], 0, S.tx[c2], S.ty[c2], 0); }
        if (ph === 3) seg(ctx, cam, S.tx[c2], S.ty[c2], 0, CEN, CEN, 0);
        ctx.stroke();
      }
    }
    /* 3 missiles: trails + particles (cyan) */
    for (let i = 0; i < 16; i++) {
      const lt = u - S.L[i]; S.vis[i] = 0; if (lt < 0) continue;
      if (lt < .4) { const s = lt / .4, z = 8 + s * s * 540; S.hx[i] = SX(cam, PLX, PLX); S.hy[i] = SY(cam, PLX, PLX, z); S.ax[i] = S.hx[i]; S.ay[i] = SY(cam, PLX, PLX, Math.max(8, z - 40 - 160 * s)); S.vis[i] = 1; }
      else if (lt < 1.4) {
        const s = lt - .4, s2 = Math.max(0, s - TL[V]), h = ((i * 37) % 11) / 11; let ox, oy;
        if (V === 1 || V === 4) { ox = -26 + h * 10; oy = 26 - h * 10; } else if (V === 2) { ox = oy = 0; } else { const a = 2.36 + (i / 15 - .5) * .5; ox = Math.cos(a) * 260; oy = Math.sin(a) * 260; }
        let wob = V === 4 ? Math.sin(s * 14 + i) * 5 * (1 - s) : 0, wob2 = V === 4 ? Math.sin(s2 * 14 + i) * 5 * (1 - s2) : 0;
        const xw = S.tx[i] + ox * (1 - s) + wob, yw = S.ty[i] + oy * (1 - s) - wob, x2 = S.tx[i] + ox * (1 - s2) + wob2, y2 = S.ty[i] + oy * (1 - s2) - wob2;
        S.hx[i] = SX(cam, xw, yw); S.hy[i] = SY(cam, xw, yw, Z0[V] * Math.pow(1 - s, 1.5)); S.ax[i] = SX(cam, x2, y2); S.ay[i] = SY(cam, x2, y2, Z0[V] * Math.pow(1 - s2, 1.5)); S.vis[i] = 1;
      }
    }
    const nl = ph === 0 ? 1 : ph === 1 ? 2 : 3; ctx.strokeStyle = T.sys;
    for (let l = 0; l < nl; l++) {
      ctx.globalAlpha = l ? .5 : .9; ctx.lineWidth = l ? 1 : (ph ? 1.6 : 1.2); ctx.beginPath(); const off = (l - (nl - 1) / 2) * 2.4;
      for (let i = 0; i < 16; i++) if (S.vis[i]) { ctx.moveTo(S.hx[i] + off, S.hy[i]); ctx.lineTo(S.ax[i] + off, S.ay[i]); }
      ctx.stroke();
    }
    ctx.globalAlpha = .9; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < P.c; i++) {
      if (P.l[i] <= 0) continue; const f = P.l[i] / P.m[i], sx = SX(cam, P.x[i], P.y[i]), sy = SY(cam, P.x[i], P.y[i], P.z[i]);
      if (V === 2) { ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 16 * k * f); } else { const a = i * 1.3, L = (2.5 + 4.5 * f) * k * 1.2; ctx.moveTo(sx - Math.cos(a) * L, sy - Math.sin(a) * L * .5); ctx.lineTo(sx + Math.cos(a) * L, sy + Math.sin(a) * L * .5); }
    }
    ctx.stroke();
    /* 4 heads */
    ctx.fillStyle = colC;
    for (let i = 0; i < 16; i++) if (S.vis[i]) {
      PB.stamp(ctx, ph ? T.nvn : T.sys, S.hx[i], S.hy[i], 8 + ph * 1.5, .6);
      if (V === 3 || ph >= 2) { ctx.beginPath(); ctx.moveTo(S.hx[i], S.hy[i] - 2.8); ctx.lineTo(S.hx[i] + 1.8, S.hy[i]); ctx.lineTo(S.hx[i], S.hy[i] + 2.8); ctx.lineTo(S.hx[i] - 1.8, S.hy[i]); ctx.fill(); } else ctx.fillRect(S.hx[i] - 1, S.hy[i] - 1, 2, 2);
    }
    ctx.globalAlpha = 1;
    PB.player(ctx, cam, PLX, PLX, t);
    hud(ctx, o, 'SWP · ' + SWP_T[V], ph, SWP_SUB[ph]);
  };
}
const OPT = { h: 420, loop: PHS * 4 };
PB.stage('w2-swp-1', swpDraw(1), OPT);
PB.stage('w2-swp-2', swpDraw(2), OPT);
PB.stage('w2-swp-3', swpDraw(3), OPT);
PB.stage('w2-swp-4', swpDraw(4), OPT);

/* ============================ NAM ============================ */
const NAM_T = ['', 'SPIRAL WELL', 'LENS COLLAPSE', 'ORBIT BEADS', 'GLYPH SEAL'];
const NAM_SUB = ['ENHANCED · PULL RADIUS 70 · ONE CORE', 'PULL RADIUS 110 · BLAST GROWS WITH FUEL', 'PULL RADIUS 130 · LINEAR, UNCAPPED BLAST', 'MYTHIC · TWO CORES · DOUBLE EXTRACTION'];
function core3(ctx, cam, x, y, z, r, t, col) { /* octahedral prism, wire */
  const k = cam.k, top = z + r * 1.3, bot = z - r * 1.3, a0 = t * 1.2; ctx.strokeStyle = col; ctx.beginPath();
  for (let q = 0; q < 4; q++) { const a = a0 + q * 1.5708, b = a + 1.5708, ex = x + Math.cos(a) * r * .8, ey = y + Math.sin(a) * r * .8, fx = x + Math.cos(b) * r * .8, fy = y + Math.sin(b) * r * .8; seg(ctx, cam, x, y, top, ex, ey, z); seg(ctx, cam, x, y, bot, ex, ey, z); seg(ctx, cam, ex, ey, z, fx, fy, z); }
  ctx.stroke();
}
function sphere(ctx, cam, x, y, z, r, ph, col) {
  const k = cam.k, sx = SX(cam, x, y), sy = SY(cam, x, y, z), R = r * k; ctx.strokeStyle = col; ctx.beginPath();
  ctx.moveTo(sx + R, sy); ctx.arc(sx, sy, R, 0, TAU); ctx.moveTo(sx + R, sy); ctx.ellipse(sx, sy, R, R * .4, 0, 0, TAU); ctx.moveTo(sx + R * .4, sy); ctx.ellipse(sx, sy, R * .4, R, 0, 0, TAU);
  if (ph >= 2) { ctx.moveTo(sx + R * .87, sy - R * .5); ctx.ellipse(sx, sy - R * .5, R * .87, R * .35, 0, 0, TAU); ctx.moveTo(sx + R * .87, sy + R * .5); ctx.ellipse(sx, sy + R * .5, R * .87, R * .35, 0, 0, TAU); ctx.moveTo(sx + R * .4, sy); ctx.ellipse(sx, sy, R * .4, R, .9, 0, TAU); ctx.moveTo(sx + R * .4, sy); ctx.ellipse(sx, sy, R * .4, R, -.9, 0, TAU); }
  ctx.stroke();
  if (ph === 3) { ctx.fillStyle = T.omni; ctx.beginPath(); ctx.arc(sx, sy, R * .42, 0, TAU); ctx.fill(); }
}
function namDraw(V) {
  return (t, dt, ctx, o) => {
    let S = o.state;
    if (!S.sw) {
      S.sw = new PB.Swarm(1400, { radius: 215, inner: 20, speed: 3, seed: 21 + V }); S.pl = new Pool(180, 120); S.ph = -1;
      S.cx = new Float32Array(2); S.cy = new Float32Array(2); S.ts = new Float32Array(2); S.lt = new Float32Array(2); S.dtm = new Float32Array(2); S.F = new Float32Array(2); S.dn = new Uint8Array(2); S.Bl = new Float32Array(2); S.sx0 = new Float32Array(2); S.sy0 = new Float32Array(2); S.kc = 0;
    }
    const nat = Math.min(3, (t / PHS) | 0), ph = PB.tierOf(o, nat), cyc = o.tierIndex >= 0 ? Math.floor(t / PHS) : nat, u = t - cyc * PHS, PR = [70, 110, 130, 130][ph], nC = ph === 3 ? 2 : 1, arms = [3, 5, 5, 7][ph], rate = ph === 3 ? .7 : .35;
    if (cyc !== S.cyc) { S.cyc = cyc;
      S.ph = ph; S.sw.reset(); S.F.fill(0); S.dn.fill(0); S.kc = 0;
      S.cx[0] = 8; S.cy[0] = 8; S.sx0[0] = S.sy0[0] = -190; S.ts[0] = .6; S.lt[0] = 1.4; S.dtm[0] = 3.6;
      S.cx[1] = 58; S.cy[1] = -32; S.sx0[1] = 8; S.sy0[1] = 8; S.ts[1] = 1.05; S.lt[1] = 1.85; S.dtm[1] = 4.05;
    }
    const cam = PB.cam(o, o.h / 500, 0, 6), k = cam.k, sw = S.sw, P = S.pl;
    sw.update(dt, 0, 0); P.step(dt);
    /* pull + siphon (visual stand-in: smallest bodies reach centre, elites resist) */
    for (let j = 0; j < sw.n; j++) {
      if (!sw.alive[j]) continue; let bc = -1, bd = PR;
      for (let c = 0; c < nC; c++) { if (u < S.lt[c] || S.dn[c]) continue; const d = Math.hypot(sw.x[j] - S.cx[c], sw.y[j] - S.cy[c]); if (d < bd) { bd = d; bc = c; } }
      if (bc < 0) continue; S.F[bc] += rate * dt;
      const res = sw.rank[j] === 0 ? 1 : sw.rank[j] === 1 ? .35 : .04;
      if (bd > 5) { const st = 62 * res * dt; sw.x[j] += (S.cx[bc] - sw.x[j]) / bd * st; sw.y[j] += (S.cy[bc] - sw.y[j]) / bd * st; }
    }
    for (let c = 0; c < nC; c++) if (!S.dn[c] && u >= S.dtm[c]) {
      S.dn[c] = 1; const Bl = 30 * (1 + .012 * S.F[c]); S.Bl[c] = Bl; const B2 = Bl * Bl;
      for (let j = 0; j < sw.n; j++) {
        if (!sw.alive[j]) continue; const dx = sw.x[j] - S.cx[c], dy = sw.y[j] - S.cy[c], d2 = dx * dx + dy * dy; if (d2 >= B2) continue; sw.kill(j);
        if ((S.kc++ & 3) === 0) { const d = Math.sqrt(d2) + 1; P.add(sw.x[j], sw.y[j], 4, dx / d * 50, dy / d * 50, 60 + (j % 5) * 12, .8); }
      }
    }
    sw.draw(ctx, cam, { cap: 700 });
    /* ground aim preview */
    ctx.lineCap = 'round'; ctx.lineWidth = 1;
    if (u < S.ts[0]) { ctx.globalAlpha = .35; ctx.strokeStyle = T.sys; ctx.setLineDash(DASH); ctx.beginPath(); ell(ctx, cam, S.cx[0], S.cy[0], PR); ctx.stroke(); ctx.setLineDash(NODASH); }
    for (let c = 0; c < nC; c++) {
      const x = S.cx[c], y = S.cy[c], F = S.F[c], rc = 4 + Math.sqrt(F) * .55, lt = S.lt[c], det = S.dtm[c], fz = cl((u - lt) / (det - lt), 0, 1);
      if (u >= S.ts[c] && u < lt) { /* throw arc */
        const s = (u - S.ts[c]) / (lt - S.ts[c]), px = lerp(S.sx0[c], x, s), py = lerp(S.sy0[c], y, s), z = 6 + 70 * 4 * s * (1 - s);
        ctx.strokeStyle = T.nvn; ctx.globalAlpha = .5; ctx.beginPath(); for (let q = 1; q <= 7; q++) { const s2 = Math.max(0, s - q * .05); seg(ctx, cam, lerp(S.sx0[c], x, s2), lerp(S.sy0[c], y, s2), 6 + 280 * s2 * (1 - s2), lerp(S.sx0[c], x, s2), lerp(S.sy0[c], y, s2), 6 + 280 * s2 * (1 - s2) + .01); } ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
        ctx.globalAlpha = 1; PB.stamp(ctx, T.nvn, SX(cam, px, py), SY(cam, px, py, z), 14, .6);
        if (V === 1) sphere(ctx, cam, px, py, z, 4, 0, T.nvnText); else core3(ctx, cam, px, py, z, 3.5, t, T.nvnText);
      } else if (u >= lt && u < det) {
        const ap = cl((u - lt) / .3, 0, 1), sxc = SX(cam, x, y), syc = SY(cam, x, y, rc);
        if (V === 1) { /* spiral arms */
          ctx.strokeStyle = T.nvn; ctx.globalAlpha = .6 * ap; ctx.beginPath(); ell(ctx, cam, x, y, PR);
          for (let q = 0; q < 12; q++) { const a = q * .5236; seg(ctx, cam, x + Math.cos(a) * PR, y + Math.sin(a) * PR, 0, x + Math.cos(a) * PR * 1.08, y + Math.sin(a) * PR * 1.08, 0); }
          for (let a = 0; a < arms; a++) for (let q = 0; q <= 18; q++) { const p = q / 18, r = PR * Math.pow(1 - p, 1.25) + rc, th = a * TAU / arms - t * 1.5 + p * 2.4, X = x + Math.cos(th) * r, Y = y + Math.sin(th) * r; q ? ctx.lineTo(SX(cam, X, Y), SY(cam, X, Y, 0)) : ctx.moveTo(SX(cam, X, Y), SY(cam, X, Y, 0)); }
          if (ph >= 2) for (let a = 0; a < arms; a++) for (let q = 0; q <= 14; q++) { const p = q / 14, r = PR * .8 * Math.pow(1 - p, 1.1) + rc, th = a * TAU / arms + t * 1.1 - p * 2.0, X = x + Math.cos(th) * r, Y = y + Math.sin(th) * r; q ? ctx.lineTo(SX(cam, X, Y), SY(cam, X, Y, 0)) : ctx.moveTo(SX(cam, X, Y), SY(cam, X, Y, 0)); }
          ctx.stroke();
          ctx.strokeStyle = T.nvnText; ctx.globalAlpha = .9 * ap; ctx.lineWidth = 2.2; ctx.beginPath();
          for (let a = 0; a < arms; a++) for (let m = 0; m < 4; m++) { const p = fract(t * .4 + m / 4 + a * .13), r = PR * Math.pow(1 - p, 1.25) + rc, th = a * TAU / arms - t * 1.5 + p * 2.4, X = x + Math.cos(th) * r, Y = y + Math.sin(th) * r, qx = SX(cam, X, Y), qy = SY(cam, X, Y, 1); ctx.moveTo(qx, qy); ctx.lineTo(qx + .1, qy); }
          ctx.globalAlpha = .5 * ap; ctx.lineWidth = 1;
          for (let j = 0; j < sw.n; j += 7) { if (!sw.alive[j]) continue; const dx = sw.x[j] - x, dy = sw.y[j] - y, d = Math.hypot(dx, dy); if (d > PR || d < 8) continue; seg(ctx, cam, sw.x[j], sw.y[j], 1, sw.x[j] + dx / d * 8, sw.y[j] + dy / d * 8, 1); }
          ctx.stroke(); ctx.globalAlpha = 1;
          PB.stamp(ctx, T.nvn, sxc, syc, rc * k * 5 + 8, .5); sphere(ctx, cam, x, y, rc, rc, ph, ph === 3 ? T.omni : T.nvnText);
        } else if (V === 2) { /* contracting lens rings */
          const m = [4, 7, 9, 12][ph]; ctx.strokeStyle = T.nvn; ctx.globalAlpha = .65 * ap; ctx.beginPath();
          for (let q = 0; q < m; q++) { const f = fract(q / m - t * [.95, .6, .4, .4][ph]), r = PR * Math.pow(f, 1.6) + rc * .5; ell(ctx, cam, x, y, r); if (ph >= 2) { ell(ctx, cam, x, y, r * .94); if (q % 2 === 0) for (let w = 0; w < 4; w++) { const a = w * 1.5708 + t * .3; seg(ctx, cam, x + Math.cos(a) * r, y + Math.sin(a) * r, 0, x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.1, 0); } } }
          ctx.stroke();
          if (ph === 3) { ctx.strokeStyle = T.omni; ctx.globalAlpha = .9; ctx.beginPath(); ell(ctx, cam, x, y, rc * 2.2); ctx.stroke(); }
          ctx.strokeStyle = T.nvnText; ctx.globalAlpha = .55 * ap; ctx.beginPath();
          for (let j = 0; j < sw.n; j += 6) { if (!sw.alive[j]) continue; const dx = sw.x[j] - x, dy = sw.y[j] - y, d = Math.hypot(dx, dy); if (d > PR || d < 8) continue; const L = Math.min(14, d * .5); seg(ctx, cam, sw.x[j], sw.y[j], 1, sw.x[j] - dx / d * L * -1, sw.y[j] - dy / d * L * -1, 1); }
          ctx.stroke(); ctx.globalAlpha = 1;
          PB.stamp(ctx, ph === 3 ? T.omni : T.nvn, sxc, syc, rc * k * 4 + 8, .7);
          ctx.strokeStyle = T.nvnText; ctx.beginPath(); ctx.ellipse(sxc, syc, rc * k * 1.8, rc * k * .6, 0, 0, TAU); ctx.moveTo(sxc + rc * k * 1.2, syc); ctx.ellipse(sxc, syc, rc * k * 1.2, rc * k * .35, 0, 0, TAU); ctx.stroke();
        } else if (V === 3) { /* orbit beads on shrinking orbits */
          const no = ph === 0 ? 2 : 3; ctx.strokeStyle = T.nvn; ctx.globalAlpha = .45 * ap; ctx.beginPath(); ell(ctx, cam, x, y, PR);
          for (let q = 0; q < 12; q++) { const a = q * .5236; seg(ctx, cam, x + Math.cos(a) * PR, y + Math.sin(a) * PR, 0, x + Math.cos(a) * PR * 1.07, y + Math.sin(a) * PR * 1.07, 0); }
          for (let q = 1; q <= no; q++) ell(ctx, cam, x, y, PR * (q / (no + 1)) * (1 - .4 * fz) + rc);
          ctx.stroke();
          ctx.strokeStyle = ph === 3 ? T.omni : T.nvnText; ctx.globalAlpha = .95 * ap; ctx.lineWidth = 2.6; ctx.beginPath();
          for (let q = 0; q <= no; q++) {
            const r = (q === 0 ? PR : PR * (q / (no + 1)) * (1 - .4 * fz) + rc), nb = [6, 9, 12, 16][ph] + q * 2, dir = q % 2 ? 1 : -1, w = 90 / (r + 30);
            for (let b2 = 0; b2 < nb; b2++) { const a = b2 / nb * TAU + dir * t * w, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r, qx = SX(cam, X, Y), qy = SY(cam, X, Y, 1); ctx.moveTo(qx, qy); ctx.lineTo(qx + .1, qy); }
          }
          ctx.stroke(); ctx.lineWidth = 1; ctx.globalAlpha = 1;
          PB.stamp(ctx, T.nvn, sxc, syc, rc * k * 4 + 8, .5); core3(ctx, cam, x, y, rc + 2, rc * .9, t, ph === 3 ? T.omni : T.nvnText);
        } else { /* glyph seal */
          const ns = 24, lit = Math.floor(ns * fz); ctx.lineWidth = 1.4; ctx.strokeStyle = T.nvn; ctx.globalAlpha = .28 * ap; ctx.beginPath();
          for (let q = lit; q < ns; q++) arcG(ctx, cam, x, y, PR, q / ns * TAU + .02, (q + .8) / ns * TAU, 0); ctx.stroke();
          ctx.globalAlpha = .95 * ap; ctx.strokeStyle = ph === 3 ? T.omni : T.nvnText; ctx.beginPath();
          for (let q = 0; q < lit; q++) arcG(ctx, cam, x, y, PR, q / ns * TAU + .02, (q + .8) / ns * TAU, 0); ctx.stroke();
          ctx.lineWidth = 1; ctx.strokeStyle = T.nvn; ctx.globalAlpha = .6 * ap; ctx.beginPath();
          const nr = ph === 0 ? 1 : ph === 1 ? 2 : 3;
          for (let q = 0; q < nr; q++) { const rr = PR * (.62 - q * .17) , dir = q % 2 ? 1 : -1, na = 8 + q * 4; for (let w = 0; w < na; w++) { const a = w / na * TAU + dir * t * .5; arcG(ctx, cam, x, y, rr, a, a + TAU / na * .6, 0); } }
          for (let w = 0; w < 12; w++) { const a = w * .5236, p = fract(t * .5 + w * .17), r1 = PR * (.95 - p * .55), r2 = r1 - PR * .1; seg(ctx, cam, x + Math.cos(a) * r1, y + Math.sin(a) * r1, 0, x + Math.cos(a) * r2, y + Math.sin(a) * r2, 0); }
          ctx.stroke(); ctx.globalAlpha = 1;
          PB.stamp(ctx, T.nvn, sxc, syc, rc * k * 4 + 8, .5); core3(ctx, cam, x, y, rc + 2, rc * .8, t, ph === 3 ? T.omni : T.nvnText);
        }
        if (V !== 1) { ctx.strokeStyle = T.nvnText; ctx.globalAlpha = .9; ctx.beginPath(); ctx.arc(sxc, syc, rc * k + 6, -1.5708, -1.5708 + TAU * fz); ctx.stroke(); ctx.globalAlpha = 1; } else { ctx.strokeStyle = T.nvnText; ctx.beginPath(); ctx.arc(sxc, syc, rc * k + 6, -1.5708, -1.5708 + TAU * fz); ctx.stroke(); }
      }
      /* detonation: growth set by fuel (S.Bl) */
      const td = u - det;
      if (td >= 0 && td < .9) {
        const Bl = S.Bl[c], p = cl(td / .45, 0, 1), e = EO(p), f = 1 - td / .9, sxc = SX(cam, x, y), syc = SY(cam, x, y, 2);
        ctx.strokeStyle = T.nvn; ctx.lineWidth = 1.6; ctx.globalAlpha = f; ctx.beginPath();
        if (V === 4) { for (let q = 0; q < 24; q++) arcG(ctx, cam, x, y, Bl * e, q / 24 * TAU + td * 2, (q + .8) / 24 * TAU + td * 2, 0); }
        else if (V === 3) { ell(ctx, cam, x, y, Bl * e * .6); }
        else ell(ctx, cam, x, y, Bl * e);
        if (V === 2) { ell(ctx, cam, x, y, Bl * cl((td - .1) / .45, 0, 1)); }
        if (ph >= 2) ell(ctx, cam, x, y, Bl * .6 * cl((td - .1) / .4, 0, 1) + .2); if (ph === 1 && V === 1) ell(ctx, cam, x, y, Bl * .6 * cl((td - .1) / .4, 0, 1) + .2);
        ctx.stroke();
        ctx.strokeStyle = ph === 3 ? T.omni : T.nvnText; ctx.lineWidth = V === 3 ? 2.6 : 1.4; ctx.globalAlpha = f; ctx.beginPath();
        if (V === 3) { const nb = 18 + ph * 6; for (let q = 0; q < nb; q++) { const a = q / nb * TAU + td, X = x + Math.cos(a) * Bl * e, Y = y + Math.sin(a) * Bl * e, qx = SX(cam, X, Y), qy = SY(cam, X, Y, 1); ctx.moveTo(qx, qy); ctx.lineTo(qx + .1, qy); } }
        else ell(ctx, cam, x, y, Bl * e * .45);
        ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 1;
        PB.stamp(ctx, ph === 3 ? T.omni : T.nvn, sxc, syc, Bl * k * 2.2 * (.4 + e), .6 * f);
      }
    }
    ctx.globalAlpha = .9; ctx.strokeStyle = T.nvnText; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < P.c; i++) { if (P.l[i] <= 0) continue; const f = P.l[i] / P.m[i], sx = SX(cam, P.x[i], P.y[i]), sy = SY(cam, P.x[i], P.y[i], P.z[i]), a = i * 1.3, L = (2 + 4 * f) * k * 1.2; ctx.moveTo(sx - Math.cos(a) * L, sy - Math.sin(a) * L * .5); ctx.lineTo(sx + Math.cos(a) * L, sy + Math.sin(a) * L * .5); }
    ctx.stroke(); ctx.globalAlpha = 1;
    PB.player(ctx, cam, -190, -190, t);
    hud(ctx, o, 'NAM · ' + NAM_T[V], ph, NAM_SUB[ph]);
    const Fm = S.F[0] + S.F[1]; PB.meter(ctx, 14, o.h - 22, 130, Fm / 420, T.nvn, 'FUEL ' + Math.round(Fm) + ' · BLAST X' + (1 + .012 * Fm / nC).toFixed(1));
  };
}
PB.stage('w2-nam-1', namDraw(1), OPT);
PB.stage('w2-nam-2', namDraw(2), OPT);
PB.stage('w2-nam-3', namDraw(3), OPT);
PB.stage('w2-nam-4', namDraw(4), OPT);

/* saved effect: Shard Bloom motion recoloured as enemy artillery (Torrent), no petals */
const HEXR = 19, HX = new Float32Array(37), HY = new Float32Array(37);
(function () { let n = 0; for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) { if (Math.abs(q + r) > 3) continue; HX[n] = HEXR * 1.5 * q * 1.04; HY[n] = HEXR * 1.7320508 * (r + q / 2) * 1.04; n++; } })();
function hexP(ctx, c, x, y, R, sc) { for (let q = 0; q < 6; q++) { const a = q * 1.0472, px = x + Math.cos(a) * R * sc, py = y + Math.sin(a) * R * sc; q ? ctx.lineTo(SX(c, px, py), SY(c, px, py, 0)) : ctx.moveTo(SX(c, px, py), SY(c, px, py, 0)); } ctx.closePath(); }
function torrentDraw(t, dt, ctx, o) {
  const cam = PB.cam(o, o.h / 330, 0, 14), k = cam.k, vol = Math.floor(t / 4.6), u = t - vol * 4.6;
  ctx.lineCap = 'round'; ctx.lineWidth = 1.4;
  /* pass 1 + 2: hex outlines and progress fills */
  ctx.strokeStyle = T.danger; ctx.fillStyle = T.danger;
  for (let pass = 0; pass < 2; pass++) {
    if (!pass) ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const idx = (vol * 11 + i * 5) % 37, x = HX[idx], y = HY[idx], p = cl((u - .2) / 1.5, 0, 1), post = u - 1.7;
      if (u < .2 || post > .4) continue;
      if (pass) { ctx.globalAlpha = .4 * (post > 0 ? 1 - post / .4 : p); ctx.beginPath(); hexP(ctx, cam, x, y, HEXR, .96 * (post > 0 ? 1 : EO(p))); ctx.fill(); ctx.beginPath(); const dr = HEXR * .55 * (post > 0 ? 1 : p); ell(ctx, cam, x, y, dr); ctx.globalAlpha = .9 * (post > 0 ? 1 - post / .4 : 1); ctx.fillStyle = T.danger; ctx.fill(); }
      else hexP(ctx, cam, x, y, HEXR, .96);
    }
    if (!pass) { ctx.globalAlpha = .9; ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  /* pass 3: projectiles, wiggle + rotation, vermilion body + white-hot core */
  ctx.strokeStyle = T.danger; ctx.lineWidth = 3; ctx.beginPath();
  for (let pass = 0; pass < 2; pass++) {
    if (pass) { ctx.stroke(); ctx.strokeStyle = T.dangerCore; ctx.lineWidth = 1.2; ctx.beginPath(); }
    for (let i = 0; i < 9; i++) {
      const s = u - .7 - (i % 3) * .03; if (s < 0 || s > 1) continue; const idx = (vol * 11 + i * 5) % 37, s2 = Math.max(0, s - .07), wob = Math.sin(s * 14 + i) * 5 * (1 - s), wob2 = Math.sin(s2 * 14 + i) * 5 * (1 - s2);
      const xw = HX[idx] - 26 * (1 - s) + wob, yw = HY[idx] + 26 * (1 - s) - wob, x2 = HX[idx] - 26 * (1 - s2) + wob2, y2 = HY[idx] + 26 * (1 - s2) - wob2, hx = SX(cam, xw, yw), hy = SY(cam, xw, yw, 560 * Math.pow(1 - s, 1.5));
      ctx.moveTo(hx, hy); ctx.lineTo(SX(cam, x2, y2), SY(cam, x2, y2, 560 * Math.pow(1 - s2, 1.5)));
      const a = s * 22 + i, L = 3.5; ctx.moveTo(hx - Math.cos(a) * L, hy - Math.sin(a) * L); ctx.lineTo(hx + Math.cos(a) * L, hy + Math.sin(a) * L); ctx.moveTo(hx - Math.sin(a) * L, hy + Math.cos(a) * L); ctx.lineTo(hx + Math.sin(a) * L, hy - Math.cos(a) * L);
    }
  }
  ctx.stroke();
  /* pass 4: explosion rings (white-hot run, then vermilion ring) */
  for (let i = 0; i < 9; i++) {
    const ti = u - 1.7 - (i % 3) * .03; if (ti < 0 || ti > .6) continue; const idx = (vol * 11 + i * 5) % 37, e = EO(ti / .3), f = 1 - ti / .6;
    ctx.globalAlpha = f; ctx.lineWidth = 1.6; ctx.strokeStyle = T.danger; ctx.beginPath(); ell(ctx, cam, HX[idx], HY[idx], 6 + 12 * e); ctx.stroke();
    ctx.strokeStyle = T.dangerCore; ctx.lineWidth = 1.2; ctx.beginPath(); ell(ctx, cam, HX[idx], HY[idx], 3 + 6 * e); ctx.stroke();
    PB.stamp(ctx, T.danger, SX(cam, HX[idx], HY[idx]), SY(cam, HX[idx], HY[idx], 2), 20 * k, .5 * f);
  }
  ctx.globalAlpha = 1;
  PB.player(ctx, cam, 0, 0, t);
  PB.label(ctx, 'TORRENT PROJECTILE · ENEMY ARTILLERY', 14, 22, T.danger, 12);
  PB.label(ctx, 'VOLLEY ' + (vol + 1) + ' · RED HEX · WIGGLE AND SPIN', 14, 40, T.dim, 10);
}
PB.stage('w2-saved-torrent', torrentDraw, { h: 340, loop: 13.8 });
})();
