/* OVR · Time Echo Dome (proposal book W4 pick). Perimeter: Loom (default) or Ribbon. Visuals only. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, E = PB.ease, frac = v => v - Math.floor(v);
const OVR_PH = 6.5, HOLD = [1.8, 3, 3.5, 4.2], PHN = ['RANK 1', 'RANK 10', 'LEGENDARY', 'MYTHIC'], PHC = [T.sys, T.sys, T.lvl, T.omni];
class Pool {
  constructor(c) { this.c = c; this.n = 0; this.x = new Float32Array(c); this.y = new Float32Array(c); this.vx = new Float32Array(c); this.vy = new Float32Array(c); this.l = new Float32Array(c); this.m = new Float32Array(c) }
  add(x, y, vx, vy, l) { if (this.n >= this.c) return; const i = this.n++; this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.l[i] = this.m[i] = l }
  step(dt) { for (let i = 0; i < this.n;) { this.l[i] -= dt; if (this.l[i] <= 0) { const j = --this.n; this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.l[i] = this.l[j]; this.m[i] = this.m[j]; continue } this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; i++ } }
  path(ctx, cam, len) { for (let i = 0; i < this.n; i++) { const s = PB.iso(cam, this.x[i], this.y[i], 3 + 5 * (this.l[i] / this.m[i])), dx = (this.vx[i] - this.vy[i]) * .866 * cam.k * len, dy = (this.vx[i] + this.vy[i]) * .5 * cam.k * len; ctx.moveTo(s[0], s[1]); ctx.lineTo(s[0] - dx, s[1] - dy) } }
}
registerModule({
  key: 'wfx-ovr', group: 'Weapon effects · picks', name: 'OVR · Time Echo Dome',
  role: 'The OVR bubble grows from the player, pushes enemies out, then collapses with a damage front. Pick a Loom or Ribbon perimeter; sliders change dome size, perimeter layering, echoes and the collapse front.',
  params: () => [
    H('Dome'), SEL('perimeter', 'Perimeter', [['loom', 'Loom'], ['ribbon', 'Ribbon']], 'loom'),
    R('grow', 'Growth time (s)', .1, 1, .01, .35), R('rb', 'Dome radius', 60, 160, 1, 100),
    H('Loom perimeter'), R('strandAdd', 'Strands (+/- per tier)', -2, 4, 1, 0), R('nodes', 'Pinch nodes', 8, 32, 1, 18), R('pinch', 'Pinch depth', 0, 1, .01, .8),
    R('amp', 'Wave amplitude', .2, 2.5, .05, 1), R('spacing', 'Strand spacing', .8, 3, .05, 1.7), R('flicker', 'Flicker speed', 2, 20, .5, 9),
    H('Ribbon perimeter'), R('panels', 'Panels', 8, 48, 1, 24), R('height', 'Curtain height', .4, 2, .05, 1), R('wave', 'Top-edge wave', 0, 3, .05, 1),
    H('Echo and glow'), R('ghost', 'Interior echo strength', 0, .6, .01, .28), R('grade', 'World grade', 0, 2, .05, 1), R('glow', 'Ice-blue glow', 0, 2, .05, 1),
    H('Collapse'), R('frontW', 'Front width', .8, 5, .1, 1.8), R('frontSpeed', 'Front speed', 250, 1000, 10, 560)
  ],
  draw(t, dt, ctx, o) {
    const S = o.state, P = o.p, style = P.perimeter || 'loom', loom = style !== 'ribbon', rib = !loom;
    if (!S.sw) { S.sw = new PB.Swarm(1200, { radius: 250, inner: 34, seed: 11, speed: 28 }); S.ph = -1; S.P = new Pool(180); S.wc = 0; S.px = 0; S.py = 0 }
    const sw = S.sw, cyc = (t / OVR_PH) | 0, ph = PB.tierOf(o, cyc & 3), lt = t % OVR_PH;
    if (cyc !== S.ph) { S.ph = cyc; sw.reset(); S.P.n = 0; S.wc = 0 }
    const RB = P.rb, k = Math.min(o.w / 930, (o.h - 24) / 360), cam = PB.cam(o, k, 0, 6);
    const tOn = .5, ex = P.grow, end = tOn + HOLD[ph];
    let Rb = 0, ws = 1;
    if (lt >= tOn && lt < tOn + ex) Rb = RB * E.out((lt - tOn) / ex);
    else if (lt >= tOn + ex && lt < end) Rb = RB * (1 + .025 * Math.sin(lt * 9));
    else if (lt >= end) Rb = RB * (1 - E.inOut((lt - end) / .85));
    if (lt >= tOn && lt < end - .5) ws = .01; else if (lt >= end - .5 && lt < end) ws = .01 + .99 * E.inOut((lt - (end - .5)) / .5);
    S.wc += dt * ws; S.px = 16 * Math.cos(lt * 1.6); S.py = 16 * Math.sin(lt * 1.6);
    sw.update(dt * ws, S.px, S.py);
    const sx = sw.x, sy = sw.y, al = sw.alive;
    if (Rb > 1 && lt < end) { const rr = Rb + 5; for (let i = 0; i < sw.n; i++) { if (!al[i]) continue; let dx = sx[i] - S.px, dy = sy[i] - S.py; const d2 = dx * dx + dy * dy; if (d2 < rr * rr) { let d = Math.sqrt(d2); if (d < .01) { dx = 1; dy = 0; d = 1 } sx[i] = S.px + dx / d * rr; sy[i] = S.py + dy / d * rr } } }
    const Rd = RB * (1.3 + .03 * ph), fr = lt >= end ? (lt - end) * P.frontSpeed : 0, fMax = Math.min(fr, Rd), tail = Math.max(.6, Rd / P.frontSpeed + .1);
    if (lt >= end && lt < end + tail) { for (let i = 0; i < sw.n; i++) { if (!al[i]) continue; const dx = sx[i] - S.px, dy = sy[i] - S.py; if (dx * dx + dy * dy <= fMax * fMax) { if ((i & 3) === 0) { const d = Math.hypot(dx, dy) || 1; S.P.add(sx[i], sy[i], dx / d * 90, dy / d * 90, .5) } sw.kill(i) } } }
    S.P.step(dt);
    sw.draw(ctx, cam, { cap: 1200 });
    const pc = PB.iso(cam, S.px, S.py, 0), rx = Rb * 1.2247 * k, ry = Rb * .7071 * k, lv = [.4, 1, 1.15, 1.3][ph], gl = P.glow;
    if (Rb > 20 && P.ghost > 0) {
      let g = 0; ctx.globalAlpha = P.ghost;
      for (let i = 0; i < sw.n && g < 60; i += 6) { if (!al[i]) continue; const dx = sx[i] - S.px, dy = sy[i] - S.py, d = Math.hypot(dx, dy); if (d > Rb * 1.5) continue; const q = PB.iso(cam, S.px + dx * .82, S.py + dy * .82, 3), px = Math.max(5, Math.round(10 * k)), sp = PB.probe(PB.FAMILIES[sw.fam[i]], sw.rank[i], 14); ctx.drawImage(sp, q[0] - px - 3, q[1] - px * 1.2, px * 2, px * 2); g++ }
      ctx.globalAlpha = 1;
    }
    const gA = (1 - ws) * .12 * lv * P.grade;
    if (gA > .003) { ctx.fillStyle = PB.rgba(T.ovr, Math.min(1, gA)); ctx.beginPath(); ctx.rect(0, 0, o.w, o.h); if (Rb > 1) { ctx.moveTo(pc[0] + rx, pc[1]); ctx.ellipse(pc[0], pc[1], rx, ry, 0, 0, TAU, true) } ctx.fill('evenodd') }
    if (lt >= end && lt < end + .7) { ctx.fillStyle = PB.rgba(T.ovr, .26 * gl * (1 - (lt - end) / .7)); ctx.beginPath(); PB.isoEllipse(ctx, cam, S.px, S.py, Rd); ctx.fill() }
    ctx.lineJoin = 'round';
    const hS = [8, 14, 18, 22][ph] * P.height * Math.max(Rb, 1) / RB, aS = [.8, 1.8, 2.6, 3.2][ph] * P.wave * Math.max(Rb, 1) / RB;
    if (rib && Rb > 1) {
      const ns = P.panels | 0, off = lt * .3;
      ctx.fillStyle = PB.rgba(T.ovr, Math.min(1, (.1 + .03 * ph) * gl)); ctx.beginPath();
      for (let e = 0; e < ns; e++) { const a0 = off + e / ns * TAU, a1 = a0 + TAU / ns, A = PB.iso(cam, S.px + Math.cos(a0) * Rb, S.py + Math.sin(a0) * Rb, 0), B = PB.iso(cam, S.px + Math.cos(a1) * Rb, S.py + Math.sin(a1) * Rb, 0), C = PB.iso(cam, S.px + Math.cos(a1) * Rb, S.py + Math.sin(a1) * Rb, hS), D = PB.iso(cam, S.px + Math.cos(a0) * Rb, S.py + Math.sin(a0) * Rb, hS); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.closePath() }
      ctx.fill();
    }
    if (Rb > 1) {
      const n = P.nodes | 0, ns = P.panels | 0, off = lt * .3, sN = Math.max(1, Math.min(12, [3, 5, 6, 8][ph] + (P.strandAdd | 0))), amp = [1.2, 2.2, 2.8, 3.4][ph] * P.amp, pin = P.pinch;
      ctx.strokeStyle = PB.rgba(T.ovr, Math.min(1, .95 * (.5 + .5 * gl))); ctx.lineWidth = rib ? 1.5 : 1.4; ctx.beginPath();
      if (loom) {
        for (let e = 0; e < n; e++) for (let q = 0; q < sN; q++) {
          const so = (q - (sN - 1) / 2) * P.spacing, a0 = off + e / n * TAU, da = TAU / n;
          for (let j = 0; j <= 8; j++) { const u = j / 8, sn = Math.sin(u * Math.PI), w = so * (1 - pin * (1 - sn)) + amp * sn * Math.sin(u * 14 - lt * P.flicker + q * 1.7 + e), a = a0 + u * da, p = PB.iso(cam, S.px + Math.cos(a) * (Rb + w), S.py + Math.sin(a) * (Rb + w), 4); j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) }
        }
      } else {
        for (let e = 0; e < ns; e++) for (let j = 0; j <= 6; j++) { const u = j / 6, a = off + (e + u) / ns * TAU, z = hS + aS * Math.sin(u * 9 - lt * 4 + e) * Math.sin(u * Math.PI), p = PB.iso(cam, S.px + Math.cos(a) * Rb, S.py + Math.sin(a) * Rb, z); j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) }
      }
      ctx.stroke();
      ctx.strokeStyle = PB.rgba(T.sys, .7); ctx.lineWidth = 1; ctx.beginPath();
      if (loom) {
        if (ph >= 1) { const sC = sN >> 1; for (let e = 0; e < n; e++) for (let q = 0; q < sC; q++) { const a0 = off + e / n * TAU, da = TAU / n; for (let j = 0; j <= 8; j++) { const u = j / 8, sn = Math.sin(u * Math.PI), w = amp * sn * Math.sin(u * 14 + lt * P.flicker + q * 2.3 + e), a = a0 + u * da, p = PB.iso(cam, S.px + Math.cos(a) * (Rb + w), S.py + Math.sin(a) * (Rb + w), 4); j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) } } }
      } else {
        for (let e = 0; e < ns; e++) { const a0 = off + e / ns * TAU, A = PB.iso(cam, S.px + Math.cos(a0) * Rb, S.py + Math.sin(a0) * Rb, 0), B = PB.iso(cam, S.px + Math.cos(a0) * Rb, S.py + Math.sin(a0) * Rb, hS); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]) }
        for (let j = 0; j <= 72; j++) { const a = off + j / 72 * TAU, p = PB.iso(cam, S.px + Math.cos(a) * Rb, S.py + Math.sin(a) * Rb, 0); j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) }
      }
      if (ph >= 2) { const nf = ph === 3 ? 24 : 12; for (let i = 0; i <= nf; i++) { const a = i / nf * TAU, p = PB.iso(cam, S.px + Math.cos(a) * Rb * .93, S.py + Math.sin(a) * Rb * .93, 0); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]) } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .26, p = PB.iso(cam, S.px + Math.cos(a) * Rb * .93, S.py + Math.sin(a) * Rb * .93, 0); ctx.moveTo(pc[0], pc[1]); ctx.lineTo(p[0], p[1]) } }
      ctx.stroke();
    }
    if (lt >= end && lt < end + .7 && fr < Rd + 40) { ctx.strokeStyle = PB.rgba(T.sys, Math.min(1, .9 * gl)); ctx.lineWidth = P.frontW; ctx.beginPath(); PB.isoEllipse(ctx, cam, S.px, S.py, Math.min(fr, Rd + 10)); ctx.stroke() }
    ctx.strokeStyle = PB.rgba(T.omni, .9); ctx.lineWidth = 1.3; ctx.beginPath();
    S.P.path(ctx, cam, .04);
    if (ph === 3 && Rb > 1) { ctx.moveTo(pc[0] + rx * .985, pc[1]); ctx.ellipse(pc[0], pc[1], rx * .985, ry * .985, 0, 0, TAU); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + lt, p = PB.iso(cam, S.px + Math.cos(a) * Rb * 1.12, S.py + Math.sin(a) * Rb * 1.12, 0); ctx.moveTo(pc[0], pc[1]); ctx.lineTo(p[0], p[1]) } }
    ctx.stroke();
    if (Rb > 1 || lt < end + .5) PB.stamp(ctx, ph === 3 ? T.omni : T.ovr, pc[0], pc[1], 18 + Rb * .18 * k, Math.min(1, .35 * gl));
    ctx.fillStyle = T.sys; ctx.beginPath(); ctx.arc(pc[0], pc[1] - 3 * k, 2.4, 0, TAU); ctx.fill();
    PB.meter(ctx, 12, o.h - 14, 120, 1 - (lt >= tOn && lt < end ? (lt - tOn) / HOLD[ph] : 0), T.ovr, 'COUNTDOWN (REAL TIME) ' + HOLD[ph] + ' S');
    PB.label(ctx, 'OVR · TIME ECHO DOME · ' + (loom ? 'LOOM' : 'RIBBON'), 12, 18, T.dim, 10);
    PB.label(ctx, PHN[ph], o.w - 12, 20, PHC[ph], 14, 'right');
  }
});
})();
