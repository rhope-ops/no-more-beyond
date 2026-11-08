/* W4 proposal book part: OVR and DAB weapon VFX. Proposals only; visuals only. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, E = PB.ease;
const PHN = ['RANK 1', 'RANK 10', 'LEGENDARY', 'MYTHIC'];
const PHC = [T.sys, T.sys, T.lvl, T.omni];
const frac = v => v - Math.floor(v);

/* pooled particles: typed arrays, swap-remove, no allocation per frame */
class Pool {
  constructor(c) { this.c = c; this.n = 0; this.x = new Float32Array(c); this.y = new Float32Array(c); this.vx = new Float32Array(c); this.vy = new Float32Array(c); this.l = new Float32Array(c); this.m = new Float32Array(c) }
  add(x, y, vx, vy, l) { if (this.n >= this.c) return; const i = this.n++; this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.l[i] = this.m[i] = l }
  step(dt) {
    for (let i = 0; i < this.n;) {
      this.l[i] -= dt;
      if (this.l[i] <= 0) { const j = --this.n; this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.l[i] = this.l[j]; this.m[i] = this.m[j]; continue }
      this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; i++;
    }
  }
  /* appends short streaks to the current path (caller strokes once) */
  path(ctx, cam, len) {
    for (let i = 0; i < this.n; i++) {
      const s = PB.iso(cam, this.x[i], this.y[i], 3 + 5 * (this.l[i] / this.m[i])), dx = (this.vx[i] - this.vy[i]) * .866 * cam.k * len, dy = (this.vx[i] + this.vy[i]) * .5 * cam.k * len;
      ctx.moveTo(s[0], s[1]); ctx.lineTo(s[0] - dx, s[1] - dy);
    }
  }
}
function hud(ctx, o, title, ph, sub) {
  PB.label(ctx, title, 12, 18, T.dim, 10);
  PB.label(ctx, PHN[ph], o.w - 12, 20, PHC[ph], 14, 'right');
  if (sub) PB.label(ctx, sub, o.w - 12, 34, T.dim, 10, 'right');
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i === ph ? PHC[i] : 'rgba(255,255,255,.14)'; ctx.fillRect(o.w - 12 - (4 - i) * 12, 40, 9, 3) }
}

/* ============================== OVR ============================== */
const OVR_PH = 6.5, OVR_HOLD = [1.8, 3, 3.5, 4.2], OVR_RB = 100;
function ovr(style, title) {
  return (t, dt, ctx, o) => {
    const S = o.state;
    if (!S.sw) { S.sw = new PB.Swarm(1200, { radius: 250, inner: 34, seed: 11, speed: 28 }); S.ph = -1; S.P = new Pool(180); S.wc = 0; S.px = 0; S.py = 0 }
    const sw = S.sw, cyc = (t / OVR_PH) | 0, ph = PB.tierOf(o, cyc & 3), lt = t % OVR_PH;
    if (cyc !== S.ph) { S.ph = cyc; sw.reset(); S.P.n = 0; S.wc = 0 }
    const k = Math.min(o.w / 930, (o.h - 24) / 360), cam = PB.cam(o, k, 0, 6);
    const tOn = .5, ex = .35, end = tOn + OVR_HOLD[ph];
    let Rb = 0, ws = 1;
    if (lt >= tOn && lt < tOn + ex) Rb = OVR_RB * E.out((lt - tOn) / ex);
    else if (lt >= tOn + ex && lt < end) Rb = OVR_RB * (1 + .025 * Math.sin(lt * 9));
    else if (lt >= end) Rb = OVR_RB * (1 - E.inOut((lt - end) / .85));
    if (lt >= tOn && lt < end - .5) ws = .01; else if (lt >= end - .5 && lt < end) ws = .01 + .99 * E.inOut((lt - (end - .5)) / .5);
    S.wc += dt * ws;
    S.px = 16 * Math.cos(lt * 1.6); S.py = 16 * Math.sin(lt * 1.6);
    sw.update(dt * ws, S.px, S.py);
    const sx = sw.x, sy = sw.y, al = sw.alive;
    if (Rb > 1 && lt < end) {
      const rr = Rb + 5;
      for (let i = 0; i < sw.n; i++) {
        if (!al[i]) continue;
        let dx = sx[i] - S.px, dy = sy[i] - S.py; const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr) { let d = Math.sqrt(d2); if (d < .01) { dx = 1; dy = 0; d = 1 } sx[i] = S.px + dx / d * rr; sy[i] = S.py + dy / d * rr }
      }
    }
    const Rd = OVR_RB * (1.3 + .03 * ph), fr = lt >= end ? (lt - end) * 560 : 0, fMax = Math.min(fr, Rd);
    if (lt >= end && lt < end + .6) {
      for (let i = 0; i < sw.n; i++) {
        if (!al[i]) continue;
        const dx = sx[i] - S.px, dy = sy[i] - S.py;
        if (dx * dx + dy * dy <= fMax * fMax) { if ((i & 3) === 0) { const d = Math.hypot(dx, dy) || 1; S.P.add(sx[i], sy[i], dx / d * 90, dy / d * 90, .5) } sw.kill(i) }
      }
    }
    S.P.step(dt);

    sw.draw(ctx, cam, { cap: 1200 });
    const pc = PB.iso(cam, S.px, S.py, 0), rx = Rb * 1.2247 * k, ry = Rb * .7071 * k, lv = [.4, 1, 1.15, 1.3][ph];
    /* ghost echoes of the dilated world (echo style): sprite blits, capped */
    if ((style === 'echo' || style === 'loom' || style === 'ribbon') && Rb > 20) {
      let g = 0; ctx.globalAlpha = .28;
      for (let i = 0; i < sw.n && g < 60; i += 6) {
        if (!al[i]) continue; const dx = sx[i] - S.px, dy = sy[i] - S.py, d = Math.hypot(dx, dy);
        if (d > Rb * 1.5) continue; const q = PB.iso(cam, S.px + dx * .82, S.py + dy * .82, 3), px = Math.max(5, Math.round(10 * k)), sp = PB.probe(PB.FAMILIES[sw.fam[i]], sw.rank[i], 14);
        ctx.drawImage(sp, q[0] - px - 3, q[1] - px * 1.2, px * 2, px * 2); g++;
      }
      ctx.globalAlpha = 1;
    }
    /* pass 1: world grade outside the bubble + collapse disk */
    const gA = (1 - ws) * .12 * lv;
    if (gA > .003) { ctx.fillStyle = PB.rgba(T.ovr, gA); ctx.beginPath(); ctx.rect(0, 0, o.w, o.h); if (Rb > 1) { ctx.moveTo(pc[0] + rx, pc[1]); ctx.ellipse(pc[0], pc[1], rx, ry, 0, 0, TAU, true) } ctx.fill('evenodd') }
    if (lt >= end && lt < end + .7) { ctx.fillStyle = PB.rgba(T.ovr, .26 * (1 - (lt - end) / .7)); ctx.beginPath(); PB.isoEllipse(ctx, cam, S.px, S.py, Rd); ctx.fill() }
    ctx.lineJoin = 'round';
    const rib = style === 'ribbon', loom = style === 'loom';
    if (rib && Rb > 1) {
      const H = [8, 14, 18, 22][ph] * Rb / OVR_RB, ns = 24, off = lt * .3;
      ctx.fillStyle = PB.rgba(T.ovr, .1 + .03 * ph); ctx.beginPath();
      for (let e = 0; e < ns; e++) { const a0 = off + e / ns * TAU, a1 = a0 + TAU / ns, c0 = Math.cos(a0) * Rb, s0 = Math.sin(a0) * Rb, c1 = Math.cos(a1) * Rb, s1 = Math.sin(a1) * Rb, A = PB.iso(cam, S.px + c0, S.py + s0, 0), B = PB.iso(cam, S.px + c1, S.py + s1, 0), C = PB.iso(cam, S.px + c1, S.py + s1, H), D = PB.iso(cam, S.px + c0, S.py + s0, H); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.closePath() }
      ctx.fill();
    }
    if (Rb > 1) {
      const nE = [2, 4, 5, 6][ph];
      /* pass 2: ovr edge */
      ctx.strokeStyle = PB.rgba(T.ovr, .95); ctx.lineWidth = 1.4; ctx.beginPath();
      if (loom || rib) {
        const n = 18, ns = 24, off = lt * .3;
        if (loom) {
          const sN = [3, 5, 6, 8][ph], amp = [1.2, 2.2, 2.8, 3.4][ph];
          for (let e = 0; e < n; e++) for (let q = 0; q < sN; q++) {
            const so = (q - (sN - 1) / 2) * 1.7, a0 = off + e / n * TAU, da = TAU / n;
            for (let j = 0; j <= 8; j++) { const u = j / 8, sn = Math.sin(u * Math.PI), w = so * (.2 + .8 * sn) + amp * sn * Math.sin(u * 14 - lt * 9 + q * 1.7 + e), a = a0 + u * da, p = PB.iso(cam, S.px + Math.cos(a) * (Rb + w), S.py + Math.sin(a) * (Rb + w), 4); j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) }
          }
        } else {
          const H = [8, 14, 18, 22][ph] * Rb / OVR_RB, am = [.8, 1.8, 2.6, 3.2][ph] * Rb / OVR_RB;
          for (let e = 0; e < ns; e++) for (let j = 0; j <= 6; j++) { const u = j / 6, a = off + (e + u) / ns * TAU, z = H + am * Math.sin(u * 9 - lt * 4 + e) * Math.sin(u * Math.PI), p = PB.iso(cam, S.px + Math.cos(a) * Rb, S.py + Math.sin(a) * Rb, z); j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) }
        }
      } else if (style === 'echo') {
        ctx.ellipse(pc[0], pc[1], rx, ry, 0, 0, TAU);
        for (let j = 1; j <= nE; j += 2) { const q = 1 + .045 * j; ctx.moveTo(pc[0] + j * 1.8 + rx * q, pc[1]); ctx.ellipse(pc[0] + j * 1.8, pc[1], rx * q, ry * q, 0, 0, TAU) }
        const nt = [24, 36, 48, 60][ph], off = lt * .8;
        for (let i = 0; i < nt; i++) { const a = off + i / nt * TAU, c = Math.cos(a), s = Math.sin(a), a0 = PB.iso(cam, S.px + c * Rb * .95, S.py + s * Rb * .95, 0), a1 = PB.iso(cam, S.px + c * Rb * (i % 6 ? 1.03 : 1.09), S.py + s * Rb * (i % 6 ? 1.03 : 1.09), 0); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]) }
      } else if (style === 'lattice') {
        ctx.ellipse(pc[0], pc[1], rx, ry, 0, 0, TAU);
        const nl = [3, 5, 6, 8][ph];
        for (let q = 1; q <= nl; q++) { const a = q / (nl + 1) * 1.5708, r = Rb * Math.cos(a), z = Rb * Math.sin(a) * .9, c = PB.iso(cam, S.px, S.py, z); ctx.moveTo(c[0] + r * 1.2247 * k, c[1]); ctx.ellipse(c[0], c[1], r * 1.2247 * k, r * .7071 * k, 0, 0, TAU) }
        const nm = [4, 6, 8, 10][ph];
        for (let m = 0; m < nm; m++) { const phi = m / nm * TAU + lt * .15; for (let q = 0; q <= 8; q++) { const a = q / 8 * 1.5708, p = PB.iso(cam, S.px + Math.cos(phi) * Rb * Math.cos(a), S.py + Math.sin(phi) * Rb * Math.cos(a), Rb * Math.sin(a) * .9); q ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) } }
      } else {
        ctx.ellipse(pc[0], pc[1], rx, ry, 0, 0, TAU);
        const nR = [3, 5, 6, 8][ph];
        for (let j = 0; j < nR; j += 2) { const f = frac(lt * .45 + j / nR), r = Rb + 150 * Math.sqrt(f), a = 1; ctx.moveTo(pc[0] + r * 1.2247 * k, pc[1]); ctx.ellipse(pc[0], pc[1], r * 1.2247 * k, r * .7071 * k, 0, 0, TAU) }
        /* real-time clock hand and dilated world-clock hand */
        const ha = lt * 4, ca = Math.cos(ha), sa = Math.sin(ha), h0 = PB.iso(cam, S.px, S.py, 1), h1 = PB.iso(cam, S.px + ca * Rb, S.py + sa * Rb, 1);
        ctx.moveTo(h0[0], h0[1]); ctx.lineTo(h1[0], h1[1]);
      }
      ctx.stroke();
      /* pass 3: sys accents (hue split, inward pulses, facets, collapse front) */
      ctx.strokeStyle = PB.rgba(T.sys, .7); ctx.lineWidth = 1; ctx.beginPath();
      if (loom) {
        if (ph >= 1) { const n = 18, off = lt * .3, sN = [3, 5, 6, 8][ph] >> 1, amp = [1.2, 2.2, 2.8, 3.4][ph];
        for (let e = 0; e < n; e++) for (let q = 0; q < sN; q++) { const a0 = off + e / n * TAU, da = TAU / n; for (let j = 0; j <= 8; j++) { const u = j / 8, sn = Math.sin(u * Math.PI), w = amp * sn * Math.sin(u * 14 + lt * 9 + q * 2.3 + e), a = a0 + u * da, p = PB.iso(cam, S.px + Math.cos(a) * (Rb + w), S.py + Math.sin(a) * (Rb + w), 4); j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) } } }
      } else if (rib) {
        const ns = 24, off = lt * .3, H = [8, 14, 18, 22][ph] * Rb / OVR_RB;
        for (let e = 0; e < ns; e++) { const a0 = off + e / ns * TAU, a1 = a0 + TAU / ns, A = PB.iso(cam, S.px + Math.cos(a0) * Rb, S.py + Math.sin(a0) * Rb, 0); ctx.moveTo(A[0], A[1]); const B = PB.iso(cam, S.px + Math.cos(a0) * Rb, S.py + Math.sin(a0) * Rb, H); ctx.lineTo(B[0], B[1]) }
        for (let j = 0; j <= 72; j++) { const a = off + j / 72 * TAU, p = PB.iso(cam, S.px + Math.cos(a) * Rb, S.py + Math.sin(a) * Rb, 0); j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) }
      } else if (style === 'echo') {
        for (let j = 2; j <= nE; j += 2) { const q = 1 + .045 * j; ctx.moveTo(pc[0] - j * 1.8 + rx * q, pc[1]); ctx.ellipse(pc[0] - j * 1.8, pc[1], rx * q, ry * q, 0, 0, TAU) }
        for (let m = 0; m < 3; m++) { const q = 1.7 - .7 * frac(lt * .7 + m / 3); ctx.moveTo(pc[0] + rx * q, pc[1]); ctx.ellipse(pc[0], pc[1], rx * q, ry * q, 0, 0, TAU) }
      } else if (style === 'lattice') {
        /* frost crosses on dilated enemies outside */
        let g = 0;
        for (let i = 0; i < sw.n && g < 200; i += 5) { if (!al[i]) continue; const q = PB.iso(cam, sx[i], sy[i], 12); ctx.moveTo(q[0] - 2.5, q[1]); ctx.lineTo(q[0] + 2.5, q[1]); ctx.moveTo(q[0], q[1] - 2.5); ctx.lineTo(q[0], q[1] + 2.5); g++ }
      } else {
        for (let j = 1; j < nR(ph); j += 2) { const f = frac(lt * .45 + j / nR(ph)), r = Rb + 150 * Math.sqrt(f); ctx.moveTo(pc[0] + r * 1.2247 * k, pc[1]); ctx.ellipse(pc[0], pc[1], r * 1.2247 * k, r * .7071 * k, 0, 0, TAU) }
        const ha = S.wc * 4, h0 = PB.iso(cam, S.px + Math.cos(ha) * Rb * 1.05, S.py + Math.sin(ha) * Rb * 1.05, 1), h1 = PB.iso(cam, S.px + Math.cos(ha) * Rb * 1.7, S.py + Math.sin(ha) * Rb * 1.7, 1);
        ctx.moveTo(h0[0], h0[1]); ctx.lineTo(h1[0], h1[1]);
      }
      if (ph >= 2) { const nf = ph === 3 ? 24 : 12; for (let i = 0; i <= nf; i++) { const a = i / nf * TAU, p = PB.iso(cam, S.px + Math.cos(a) * Rb * .93, S.py + Math.sin(a) * Rb * .93, 0); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .26, p = PB.iso(cam, S.px + Math.cos(a) * Rb * .93, S.py + Math.sin(a) * Rb * .93, 0); ctx.moveTo(pc[0], pc[1]); ctx.lineTo(p[0], p[1]) } }
      ctx.stroke();
    }
    if (lt >= end && lt < end + .7 && fr < Rd + 40) { /* pass 3b: damage front */
      ctx.strokeStyle = PB.rgba(T.sys, .9); ctx.lineWidth = 1.8; ctx.beginPath(); PB.isoEllipse(ctx, cam, S.px, S.py, Math.min(fr, Rd + 10)); ctx.stroke();
    }
    /* pass 4: omni (mythic rim, kill motes) */
    ctx.strokeStyle = PB.rgba(T.omni, .9); ctx.lineWidth = 1.3; ctx.beginPath();
    S.P.path(ctx, cam, .04);
    if (ph === 3 && Rb > 1) { ctx.moveTo(pc[0] + rx * .985, pc[1]); ctx.ellipse(pc[0], pc[1], rx * .985, ry * .985, 0, 0, TAU); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + lt, p = PB.iso(cam, S.px + Math.cos(a) * Rb * 1.12, S.py + Math.sin(a) * Rb * 1.12, 0); ctx.moveTo(pc[0], pc[1]); ctx.lineTo(p[0], p[1]) } }
    ctx.stroke();
    if (Rb > 1 || lt < end + .5) PB.stamp(ctx, ph === 3 ? T.omni : T.ovr, pc[0], pc[1], 18 + Rb * .18 * k, .35);
    ctx.fillStyle = T.sys; ctx.beginPath(); ctx.arc(pc[0], pc[1] - 3 * k, 2.4, 0, TAU); ctx.fill();
    const cdw = lt >= tOn && lt < end ? (lt - tOn) / OVR_HOLD[ph] : 0;
    PB.meter(ctx, 12, o.h - 14, 120, 1 - cdw, T.ovr, 'COUNTDOWN (REAL TIME) ' + OVR_HOLD[ph] + ' S');
    hud(ctx, o, title, ph, ws < .5 ? 'WORLD 1%' : 'WORLD 100%');
  };
}
function nR(ph) { return [3, 5, 6, 8][ph] }
PB.stage('w4-ovr-1', ovr('echo', 'OVR · TIME ECHO DOME'), { h: 380 });
PB.stage('w4-ovr-2', ovr('lattice', 'OVR · STASIS LATTICE'), { h: 380 });
PB.stage('w4-ovr-4', ovr('loom', 'OVR · ECHO DOME · LOOM PERIMETER'), { h: 380 });
PB.stage('w4-ovr-5', ovr('ribbon', 'OVR · ECHO DOME · RIBBON PERIMETER'), { h: 380 });
PB.stage('w4-ovr-3', ovr('ripple', 'OVR · DILATION RIPPLE'), { h: 380 });

/* ============================== DAB ============================== */
const DAB_PH = 5.2, DAB_LEN = 900, DAB_HW = 60;
function dab(style, title) {
  return (t, dt, ctx, o) => {
    const S = o.state;
    if (!S.sw) {
      S.sw = new PB.Swarm(1200, { radius: 300, inner: 20, seed: 5, speed: 8 }); S.sh = new Uint8Array(1200); S.sf = new Float32Array(1200); S.P = new Pool(180); S.ph = -1; S.zz = new Float32Array(64); S.cr = new Float32Array(24 * 4);
      for (let i = 0; i < 1200; i++) S.sh[i] = ((i * 2654435761) >>> 0) % 100 < 14 ? 1 : 0;
    }
    const sw = S.sw, cyc = (t / DAB_PH) | 0, ph = PB.tierOf(o, cyc & 3), lt = t % DAB_PH, tF = .8;
    if (cyc !== S.ph) {
      S.ph = cyc; sw.reset(); for (let i = 0; i < sw.n; i++) { sw.x[i] += 300; sw.y[i] -= 300; S.sf[i] = -9; S.sh[i] = ((i * 2654435761) >>> 0) % 100 < 14 ? 1 : 0 } S.P.n = 0;
      const R = PB.rng(ph * 17 + 3); S.a0 = -.85 + [.12, -.16, .2, 0][ph]; S.needle = (ph === 1 || ph === 2) ? 640 : 0;
      for (let i = 0; i < 64; i++) S.zz[i] = (R() - .5) * 2;
      for (let i = 0; i < 24; i++) { S.cr[i * 4] = R(); S.cr[i * 4 + 1] = R() < .5 ? -1 : 1; S.cr[i * 4 + 2] = 30 + R() * 90; S.cr[i * 4 + 3] = (R() - .5) * 1.4 }
    }
    const k = Math.min(.5, o.w * .62 / 1100), cam = { cx: o.w * .16, cy: o.h * .5 + 6, k };
    const sweep = ph === 3, u = lt - tF, dur = sweep ? 1.6 : 1.3;
    const a = sweep ? S.a0 - .5 + 1.0 * E.inOut(Math.min(1, Math.max(0, u / 1.5))) : S.a0;
    const aim = u < 0 ? S.a0 + .25 * Math.sin(lt * 3) : a;
    const len = S.needle ? S.needle : DAB_LEN, crest = u < 0 ? 0 : len * Math.min(1, u / .1);
    const dx = Math.cos(aim), dy = Math.sin(aim), nx = -dy, ny = dx;
    const px0 = 0, py0 = 0;
    sw.update(dt, 0, 0);
    const X = sw.x, Y = sw.y, al = sw.alive;
    /* instant annihilation: unshielded in band die as the crest passes; shields pass the blast */
    if (u >= 0 && u < (sweep ? 1.6 : .14)) {
      for (let i = 0; i < sw.n; i++) {
        if (!al[i]) continue; const s = X[i] * dx + Y[i] * dy, p = X[i] * nx + Y[i] * ny;
        if (s < 0 || s > crest || Math.abs(p) > DAB_HW) continue;
        if (S.sh[i]) { if (ph === 2) { S.sh[i] = 0; S.sf[i] = lt; for (let q = 0; q < 3; q++) S.P.add(X[i], Y[i], (Math.random() - .5) * 120, (Math.random() - .5) * 120, .45) } else S.sf[i] = lt; continue }
        if ((i & 1) === 0) S.P.add(X[i], Y[i], -nx * p * 3 + dx * 20, -ny * p * 3 + dy * 20, .5);
        sw.kill(i);
      }
    }
    S.P.step(dt);
    sw.draw(ctx, cam, { cap: 1200 });
    /* intensity: full while crest and hold, then fade */
    const fade = u < 0 ? 0 : u < .5 ? 1 : Math.max(0, 1 - E.in((u - .5) / (dur - .5)));
    const hwv = style === 'jaws' && u > .1 ? DAB_HW * Math.max(.04, 1 - E.in((u - .1) / .5)) : DAB_HW;
    const e = [1, 3, 4, 5][ph];
    if (fade > .01) {
      /* pass 1: inverted dark core (quad or jagged quad) */
      const L = crest;
      ctx.fillStyle = `rgba(1,2,5,${(.9 * fade).toFixed(3)})`; ctx.beginPath();
      if (style === 'fracture') {
        const nseg = 30, st = L / nseg, am = 5 + ph * 1.5;
        for (let i = 0; i <= nseg; i++) { const s = i * st, w = hwv + S.zz[i] * am, q = PB.iso(cam, dx * s + nx * w, dy * s + ny * w, 2); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]) }
        for (let i = nseg; i >= 0; i--) { const s = i * st, w = hwv + S.zz[32 + i] * am, q = PB.iso(cam, dx * s - nx * w, dy * s - ny * w, 2); ctx.lineTo(q[0], q[1]) }
      } else {
        PB.isoPoly(ctx, cam, [[nx * hwv, ny * hwv], [dx * L + nx * hwv, dy * L + ny * hwv], [dx * L - nx * hwv, dy * L - ny * hwv], [-nx * hwv, -ny * hwv]], 2);
      }
      ctx.closePath(); ctx.fill();
      /* pass 2: omni rim */
      ctx.strokeStyle = PB.rgba(T.omni, .95 * fade); ctx.lineWidth = 1.5 + (ph === 3 ? .6 : 0); ctx.beginPath();
      if (style === 'fracture') {
        const nseg = 30, st = L / nseg, am = 5 + ph * 1.5;
        for (let sd = 0; sd < 2; sd++) for (let i = 0; i <= nseg; i++) { const s = i * st, w = (hwv + S.zz[sd * 32 + i] * am) * (sd ? -1 : 1), q = PB.iso(cam, dx * s + nx * w, dy * s + ny * w, 2); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]) }
      } else {
        for (let sd = -1; sd <= 1; sd += 2) { const q0 = PB.iso(cam, nx * hwv * sd, ny * hwv * sd, 2), q1 = PB.iso(cam, dx * L + nx * hwv * sd, dy * L + ny * hwv * sd, 2); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]) }
      }
      { const q = PB.iso(cam, dx * L + nx * hwv, dy * L + ny * hwv, 2), r = PB.iso(cam, dx * L - nx * hwv, dy * L - ny * hwv, 2); ctx.moveTo(q[0], q[1]); ctx.lineTo(r[0], r[1]) }
      if (ph >= 1 && style !== 'fracture') for (let m = 1; m < e; m++) { const o2 = hwv * (1 - m * .16); for (let sd = -1; sd <= 1; sd += 2) { const q0 = PB.iso(cam, nx * o2 * sd, ny * o2 * sd, 2), q1 = PB.iso(cam, dx * L * (1 - m * .03) + nx * o2 * sd, dy * L * (1 - m * .03) + ny * o2 * sd, 2); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]) } }
      if (ph === 3) { const q0 = PB.iso(cam, 0, 0, 2), q1 = PB.iso(cam, dx * L, dy * L, 2); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]) }
      S.P.path(ctx, cam, .05);
      if (S.needle) { const q0 = PB.iso(cam, dx * S.needle, dy * S.needle, 0), q1 = PB.iso(cam, dx * S.needle, dy * S.needle, 34); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]) }
      ctx.stroke();
      /* pass 3: sys filaments, cracks, chevrons */
      ctx.strokeStyle = PB.rgba(T.sys, .75 * fade); ctx.lineWidth = 1; ctx.beginPath();
      if (style === 'fracture') {
        const nc = [4, 10, 16, 22][ph];
        for (let i = 0; i < nc; i++) { const s = S.cr[i * 4] * L, sd = S.cr[i * 4 + 1], w = (hwv + S.zz[(i * 3) % 30] * 6) * sd, l = S.cr[i * 4 + 2] * Math.min(1, Math.max(0, (u - .02) * 6)), b = S.cr[i * 4 + 3], p = PB.iso(cam, dx * s + nx * w, dy * s + ny * w, 2), q = PB.iso(cam, dx * (s + Math.sin(b) * l * .6) + nx * (w + sd * l), dy * (s + Math.sin(b) * l * .6) + ny * (w + sd * l), 2), m2 = PB.iso(cam, dx * (s + Math.sin(b) * l * .3) + nx * (w + sd * l * .55), dy * (s + Math.sin(b) * l * .3) + ny * (w + sd * l * .55), 2); ctx.moveTo(p[0], p[1]); ctx.lineTo(m2[0] + 3, m2[1] - 2); ctx.lineTo(q[0], q[1]) }
      } else {
        const nf = [2, 4, 6, 8][ph];
        for (let m = 0; m < nf; m++) { const w = (m / (nf - 1 || 1) * 1.4 - .7) * hwv * .9, ph0 = frac(u * 2 + m * .21); for (let s2 = 0; s2 < 6; s2++) { const s = (s2 / 6 + ph0 / 6) * L; if (s > L) continue; const q0 = PB.iso(cam, dx * s + nx * w, dy * s + ny * w, 2), q1 = PB.iso(cam, dx * (s + 40) + nx * w, dy * (s + 40) + ny * w, 2); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]) } }
        if (ph >= 2) { const nch = ph === 3 ? 14 : 9; for (let c = 1; c <= nch; c++) { const s = c / (nch + 1) * L, w = hwv; const q0 = PB.iso(cam, dx * s + nx * w, dy * s + ny * w, 2), q1 = PB.iso(cam, dx * (s + 26) + nx * w * .5, dy * (s + 26) + ny * w * .5, 2), q2 = PB.iso(cam, dx * s + nx * 0, dy * s, 2); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); const r0 = PB.iso(cam, dx * s - nx * w, dy * s - ny * w, 2), r1 = PB.iso(cam, dx * (s + 26) - nx * w * .5, dy * (s + 26) - ny * w * .5, 2); ctx.moveTo(r0[0], r0[1]); ctx.lineTo(r1[0], r1[1]) } }
      }
      ctx.stroke();
      /* crest and muzzle halo stamps (sprite blits) */
      const hc = PB.iso(cam, dx * crest, dy * crest, 2), hm = PB.iso(cam, 0, 0, 2);
      PB.stamp(ctx, T.omni, hc[0], hc[1], 22 + 8 * ph, .55 * fade); PB.stamp(ctx, T.sys, hm[0], hm[1], 34, .5 * fade);
      if (ph >= 2) { const hs = PB.iso(cam, dx * crest * .5, dy * crest * .5, 2); PB.stamp(ctx, T.omni, hs[0], hs[1], 40, .18 * fade) }
    }
    /* pass 4: NVN shield rings on shielded enemies (flash when the blast passes through or breaks them) */
    ctx.strokeStyle = PB.rgba(T.nvn, .85); ctx.lineWidth = 1; ctx.beginPath();
    let gs = 0;
    for (let i = 0; i < sw.n && gs < 160; i++) {
      if (!al[i] || !S.sh[i]) { if (al[i] && S.sf[i] > 0 && lt - S.sf[i] < .5 && ph === 2) { const q = PB.iso(cam, X[i], Y[i], 3), r = 5 + (lt - S.sf[i]) * 40; ctx.moveTo(q[0] + r, q[1]); ctx.ellipse(q[0], q[1], r, r * .58, 0, 0, TAU); gs++ } continue }
      const q = PB.iso(cam, X[i], Y[i], 3), r = 6 + (lt - S.sf[i] < .5 && lt >= S.sf[i] ? 3 * Math.sin((lt - S.sf[i]) * 20) : 0); ctx.moveTo(q[0] + r, q[1]); ctx.ellipse(q[0], q[1], r, r * .58, 0, 0, TAU); gs++;
    }
    ctx.stroke();
    /* player and cursor (aim is instant: no aim state, only the cursor) */
    const pp = PB.iso(cam, 0, 0, 3); PB.stamp(ctx, T.sys, pp[0], pp[1], 14, .6); ctx.fillStyle = T.sys; ctx.beginPath(); ctx.arc(pp[0], pp[1], 2.8, 0, TAU); ctx.fill();
    if (u < .25) { const cp = PB.iso(cam, dx * 330, dy * 330, 0); ctx.strokeStyle = PB.rgba(T.lvl, .6); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cp[0] - 6, cp[1]); ctx.lineTo(cp[0] + 6, cp[1]); ctx.moveTo(cp[0], cp[1] - 6); ctx.lineTo(cp[0], cp[1] + 6); ctx.stroke(); PB.label(ctx, 'CURSOR', cp[0] + 9, cp[1] - 6, T.dim, 9) }
    hud(ctx, o, title, ph, ['SHIELDS PASS', 'SHIELDS PASS', 'SHIELD RUPTURE', 'SWEEPING ANNIHILATION'][ph] + (S.needle ? ' · NEEDLE CUT' : ''));
  };
}
PB.stage('w4-dab-1', dab('rift', 'DAB · INVERTED RIFT BAND'), { h: 380 });
PB.stage('w4-dab-2', dab('jaws', 'DAB · COLLAPSING JAWS'), { h: 380 });
PB.stage('w4-dab-3', dab('fracture', 'DAB · SPACETIME FRACTURE'), { h: 380 });
})();
