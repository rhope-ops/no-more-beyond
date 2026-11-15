/* DAB · Collapsing Jaws (proposal book W4, the Administrator pick). Visuals only: band 900 x 120, shields pass, Needles cut. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, E = PB.ease, frac = v => v - Math.floor(v);
const DAB_PH = 5.2, PHN = ['RANK 1', 'RANK 10', 'LEGENDARY', 'MYTHIC'], PHC = [T.sys, T.sys, T.lvl, T.omni], SUB = ['SHIELDS PASS', 'SHIELDS PASS', 'SHIELD RUPTURE', 'SWEEPING ANNIHILATION'];
class Pool {
  constructor(c) { this.c = c; this.n = 0; this.x = new Float32Array(c); this.y = new Float32Array(c); this.vx = new Float32Array(c); this.vy = new Float32Array(c); this.l = new Float32Array(c); this.m = new Float32Array(c) }
  add(x, y, vx, vy, l) { if (this.n >= this.c) return; const i = this.n++; this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.l[i] = this.m[i] = l }
  step(dt) { for (let i = 0; i < this.n;) { this.l[i] -= dt; if (this.l[i] <= 0) { const j = --this.n; this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.l[i] = this.l[j]; this.m[i] = this.m[j]; continue } this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; i++ } }
  path(ctx, cam, len) { for (let i = 0; i < this.n; i++) { const s = PB.iso(cam, this.x[i], this.y[i], 3 + 5 * (this.l[i] / this.m[i])), dx = (this.vx[i] - this.vy[i]) * .866 * cam.k * len, dy = (this.vx[i] + this.vy[i]) * .5 * cam.k * len; ctx.moveTo(s[0], s[1]); ctx.lineTo(s[0] - dx, s[1] - dy) } }
}
registerModule({
  key: 'wfx-dab', group: 'Weapon effects · picks', name: 'DAB · Collapsing Jaws',
  role: 'DAB fires an instant dark band with a bright rim; the rims close onto the centre line as unshielded enemies annihilate. Sliders change band size, jaw timing, rim, core, kill flash and glow.',
  params: () => [
    H('Band'), R('len', 'Band length', 400, 1200, 10, 900), R('hw', 'Half width', 30, 90, 1, 60), R('crest', 'Crest time (s)', .03, .4, .01, .1), R('life', 'Total life (s)', .6, 3, .05, 1.3),
    H('Jaws'), R('jaw', 'Jaw close time (s)', .1, 1.2, .01, .5), R('hold', 'Full-strength hold (s)', .1, 1.2, .01, .5),
    H('Rim and core'), R('rimW', 'Rim width', .6, 4, .05, 1.5), R('rimA', 'Rim brightness', .3, 1, .01, .95), R('core', 'Dark core opacity', 0, 1, .01, .9), R('fil', 'Filaments (x)', 0, 2, .05, 1),
    H('Kill and glow'), R('flash', 'Kill flash streaks', 0, 2, .05, 1), R('halo', 'Rim and muzzle glow', 0, 2, .05, 1), R('sweep', 'Mythic sweep (rad)', 0, 1, .02, .5)
  ],
  draw(t, dt, ctx, o) {
    const S = o.state, P = o.p, N = 1200, HW = P.hw;
    if (!S.sw) { S.sw = new PB.Swarm(N, { radius: 300, inner: 20, seed: 5, speed: 8 }); S.sh = new Uint8Array(N); S.sf = new Float32Array(N); S.P = new Pool(180); S.ph = -1 }
    const sw = S.sw, cyc = (t / DAB_PH) | 0, ph = PB.tierOf(o, cyc & 3), lt = t % DAB_PH, tF = .8;
    if (cyc !== S.ph) { S.ph = cyc; sw.reset(); for (let i = 0; i < N; i++) { sw.x[i] += 300; sw.y[i] -= 300; S.sf[i] = -9; S.sh[i] = ((i * 2654435761) >>> 0) % 100 < 14 ? 1 : 0 } S.P.n = 0; S.a0 = -.85 + [.12, -.16, .2, 0][ph]; S.needle = (ph === 1 || ph === 2) ? 640 * P.len / 900 : 0 }
    const k = Math.min(.5, o.w * .62 / 1100, o.h / 780), cam = { cx: o.w * .16, cy: o.h * .5 + 6, k };
    const sweep = ph === 3, u = lt - tF, dur = sweep ? P.life + .3 : P.life, cT = P.crest;
    const a = sweep ? S.a0 - P.sweep + 2 * P.sweep * E.inOut(Math.min(1, Math.max(0, u / 1.5))) : S.a0;
    const aim = u < 0 ? S.a0 + .25 * Math.sin(lt * 3) : a;
    const len = S.needle ? S.needle : P.len, crest = u < 0 ? 0 : len * Math.min(1, u / cT);
    const dx = Math.cos(aim), dy = Math.sin(aim), nx = -dy, ny = dx;
    sw.update(dt, 0, 0);
    const X = sw.x, Y = sw.y, al = sw.alive;
    if (u >= 0 && u < (sweep ? 1.6 : cT + .04)) {
      for (let i = 0; i < sw.n; i++) {
        if (!al[i]) continue; const s = X[i] * dx + Y[i] * dy, p = X[i] * nx + Y[i] * ny;
        if (s < 0 || s > crest || Math.abs(p) > HW) continue;
        if (S.sh[i]) { if (ph === 2) { S.sh[i] = 0; S.sf[i] = lt; for (let q = 0; q < 3; q++) S.P.add(X[i], Y[i], (Math.random() - .5) * 120, (Math.random() - .5) * 120, .45) } else S.sf[i] = lt; continue }
        if (P.flash > 0 && (i & 1) === 0) S.P.add(X[i], Y[i], -nx * p * 3 + dx * 20, -ny * p * 3 + dy * 20, .5);
        sw.kill(i);
      }
    }
    S.P.step(dt);
    sw.draw(ctx, cam, { cap: N });
    const hold = P.hold, fade = u < 0 ? 0 : u < hold ? 1 : Math.max(0, 1 - E.in((u - hold) / Math.max(.05, dur - hold)));
    const hwv = u > cT ? HW * Math.max(.04, 1 - E.in((u - cT) / P.jaw)) : HW, e = [1, 3, 4, 5][ph], gl = P.halo;
    if (fade > .01) {
      const L = crest;
      ctx.fillStyle = `rgba(1,2,5,${(P.core * fade).toFixed(3)})`; ctx.beginPath();
      PB.isoPoly(ctx, cam, [[nx * hwv, ny * hwv], [dx * L + nx * hwv, dy * L + ny * hwv], [dx * L - nx * hwv, dy * L - ny * hwv], [-nx * hwv, -ny * hwv]], 2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = PB.rgba(T.omni, P.rimA * fade); ctx.lineWidth = P.rimW + (ph === 3 ? .6 : 0); ctx.beginPath();
      for (let sd = -1; sd <= 1; sd += 2) { const q0 = PB.iso(cam, nx * hwv * sd, ny * hwv * sd, 2), q1 = PB.iso(cam, dx * L + nx * hwv * sd, dy * L + ny * hwv * sd, 2); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]) }
      { const q = PB.iso(cam, dx * L + nx * hwv, dy * L + ny * hwv, 2), r = PB.iso(cam, dx * L - nx * hwv, dy * L - ny * hwv, 2); ctx.moveTo(q[0], q[1]); ctx.lineTo(r[0], r[1]) }
      if (ph >= 1) for (let m = 1; m < e; m++) { const o2 = hwv * (1 - m * .16); for (let sd = -1; sd <= 1; sd += 2) { const q0 = PB.iso(cam, nx * o2 * sd, ny * o2 * sd, 2), q1 = PB.iso(cam, dx * L * (1 - m * .03) + nx * o2 * sd, dy * L * (1 - m * .03) + ny * o2 * sd, 2); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]) } }
      if (ph === 3) { const q0 = PB.iso(cam, 0, 0, 2), q1 = PB.iso(cam, dx * L, dy * L, 2); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]) }
      S.P.path(ctx, cam, .05 * P.flash);
      if (S.needle) { const q0 = PB.iso(cam, dx * S.needle, dy * S.needle, 0), q1 = PB.iso(cam, dx * S.needle, dy * S.needle, 34); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]) }
      ctx.stroke();
      ctx.strokeStyle = PB.rgba(T.sys, .75 * fade); ctx.lineWidth = 1; ctx.beginPath();
      const nf = Math.round([2, 4, 6, 8][ph] * P.fil);
      for (let m = 0; m < nf; m++) { const w = (m / (nf - 1 || 1) * 1.4 - .7) * hwv * .9, ph0 = frac(u * 2 + m * .21); for (let s2 = 0; s2 < 6; s2++) { const s = (s2 / 6 + ph0 / 6) * L; if (s > L) continue; const q0 = PB.iso(cam, dx * s + nx * w, dy * s + ny * w, 2), q1 = PB.iso(cam, dx * (s + 40) + nx * w, dy * (s + 40) + ny * w, 2); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]) } }
      if (ph >= 2) { const nch = ph === 3 ? 14 : 9; for (let c = 1; c <= nch; c++) { const s = c / (nch + 1) * L, w = hwv; const q0 = PB.iso(cam, dx * s + nx * w, dy * s + ny * w, 2), q1 = PB.iso(cam, dx * (s + 26) + nx * w * .5, dy * (s + 26) + ny * w * .5, 2); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); const r0 = PB.iso(cam, dx * s - nx * w, dy * s - ny * w, 2), r1 = PB.iso(cam, dx * (s + 26) - nx * w * .5, dy * (s + 26) - ny * w * .5, 2); ctx.moveTo(r0[0], r0[1]); ctx.lineTo(r1[0], r1[1]) } }
      ctx.stroke();
      const hc = PB.iso(cam, dx * crest, dy * crest, 2), hm = PB.iso(cam, 0, 0, 2);
      PB.stamp(ctx, T.omni, hc[0], hc[1], 22 + 8 * ph, Math.min(1, .55 * fade * gl)); PB.stamp(ctx, T.sys, hm[0], hm[1], 34, Math.min(1, .5 * fade * gl));
      if (ph >= 2) { const hs = PB.iso(cam, dx * crest * .5, dy * crest * .5, 2); PB.stamp(ctx, T.omni, hs[0], hs[1], 40, Math.min(1, .18 * fade * gl)) }
    }
    ctx.strokeStyle = PB.rgba(T.nvn, .85); ctx.lineWidth = 1; ctx.beginPath();
    let gs = 0;
    for (let i = 0; i < sw.n && gs < 160; i++) {
      if (!al[i] || !S.sh[i]) { if (al[i] && S.sf[i] > 0 && lt - S.sf[i] < .5 && ph === 2) { const q = PB.iso(cam, X[i], Y[i], 3), r = 5 + (lt - S.sf[i]) * 40; ctx.moveTo(q[0] + r, q[1]); ctx.ellipse(q[0], q[1], r, r * .58, 0, 0, TAU); gs++ } continue }
      const q = PB.iso(cam, X[i], Y[i], 3), r = 6 + (lt - S.sf[i] < .5 && lt >= S.sf[i] ? 3 * Math.sin((lt - S.sf[i]) * 20) : 0); ctx.moveTo(q[0] + r, q[1]); ctx.ellipse(q[0], q[1], r, r * .58, 0, 0, TAU); gs++;
    }
    ctx.stroke();
    const pp = PB.iso(cam, 0, 0, 3); PB.stamp(ctx, T.sys, pp[0], pp[1], 14, .6); ctx.fillStyle = T.sys; ctx.beginPath(); ctx.arc(pp[0], pp[1], 2.8, 0, TAU); ctx.fill();
    if (u < .25) { const cp = PB.iso(cam, dx * 330, dy * 330, 0); ctx.strokeStyle = PB.rgba(T.lvl, .6); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cp[0] - 6, cp[1]); ctx.lineTo(cp[0] + 6, cp[1]); ctx.moveTo(cp[0], cp[1] - 6); ctx.lineTo(cp[0], cp[1] + 6); ctx.stroke(); PB.label(ctx, 'CURSOR', cp[0] + 9, cp[1] - 6, T.dim, 9) }
    PB.label(ctx, 'DAB · COLLAPSING JAWS', 12, 18, T.dim, 10);
    PB.label(ctx, PHN[ph], o.w - 12, 20, PHC[ph], 14, 'right');
    PB.label(ctx, SUB[ph] + (S.needle ? ' · NEEDLE CUT' : ''), o.w - 12, 34, T.dim, 10, 'right');
  }
});
})();
