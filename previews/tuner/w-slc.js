/* Tuner module: SLC · Ripple Snap (proposal book w11-slc-4..6, round 3). Ring silhouettes along the aim, snap dash, path damage flashes,
   Ring Ripple arrival. SEL 'formula' switches the silhouette-count formula. Defaults reproduce the book look. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, CY = 2.6, PHD = 5.2, TA = 1.3, BE = 93;
const NRIP = [1, 3, 4, 5], DMG = [.5, 1.3, 1.5, 2.2];
const FSP = [28, 30, 36], FN = [[1, 9], [2, 10], [2, 8]], FNAME = ['CONSTANT SPACING', 'LOADING STACK', 'SPEED COMPRESS'];
const eo = u => { u = u < 0 ? 0 : u > 1 ? 1 : u; return 1 - (1 - u) * (1 - u) * (1 - u) };
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
const hash = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s) };
const rg = PB.rgba, D4 = [4, 5], ND = [];
const hyst = (cur, x) => cur < 0 || x > cur + .7 || x < cur - .7 ? Math.round(x) : cur;
let PX = 0, PY = 0;
function sc(cam, x, y, z) { PX = cam.cx + (x - y) * .8660254 * cam.k; PY = cam.cy + ((x + y) * .5 - (z || 0)) * cam.k }
function seg(ctx, cam, x0, y0, x1, y1) { sc(cam, x0, y0, 0); ctx.moveTo(PX, PY); sc(cam, x1, y1, 0); ctx.lineTo(PX, PY) }
function ell(ctx, cam, x, y, r) { sc(cam, x, y, 0); const rx = r * 1.2247449 * cam.k; ctx.moveTo(PX + rx, PY); ctx.ellipse(PX, PY, rx, Math.max(.1, r * .7071068 * cam.k), 0, 0, TAU) }
function wp(i) { const a = i * 2.399 + .4, r = 95 + 55 * Math.sin(i * 1.7 + 1); return [Math.cos(a) * r, Math.sin(a) * r * .9] }
function figSprite(col) {
  return PB.cached('wslcfig' + col, 90, 90, g => {
    const S = 3; g.scale(S, S); g.translate(15, 22); g.strokeStyle = col; g.lineWidth = 1.1; g.lineJoin = 'miter';
    g.beginPath(); g.ellipse(0, 0, 7.35, 4.24, 0, 0, TAU); g.moveTo(0, 0); g.lineTo(0, -15);
    g.moveTo(0, -19); g.lineTo(3.2, -15); g.lineTo(0, -11); g.lineTo(-3.2, -15); g.closePath();
    g.moveTo(12.2, 0); g.ellipse(0, 0, 12.2, 7.07, 0, 0, TAU); g.stroke();
  });
}
function fig(ctx, cam, x, y, col, a, sz) {
  if (a <= .01) return; sc(cam, x, y, 0); const s = cam.k / 3 * 1.4 * (sz || 1); ctx.globalAlpha = a > 1 ? 1 : a;
  ctx.drawImage(figSprite(col), PX - 45 * s, PY - 66 * s, 90 * s, 90 * s); ctx.globalAlpha = 1;
}
class Pts {
  constructor(cap) { this.cap = cap; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.vx = new Float32Array(cap); this.vy = new Float32Array(cap); this.l = new Float32Array(cap); this.h = 0 }
  clear() { this.l.fill(0) }
  add(x, y, vx, vy, l) { const i = this.h; this.h = (i + 1) % this.cap; this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.l[i] = l }
  draw(ctx, cam, dt, col) {
    const kx = .8660254 * cam.k, ky = .5 * cam.k, d = 1 - 3 * dt; ctx.strokeStyle = rg(col, .9); ctx.lineWidth = 1.3; ctx.beginPath();
    for (let i = 0; i < this.cap; i++) {
      if (this.l[i] <= 0) continue; this.l[i] -= dt; this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.vx[i] *= d; this.vy[i] *= d;
      const sx = cam.cx + (this.x[i] - this.y[i]) * kx, sy = cam.cy + (this.x[i] + this.y[i]) * ky - 6 * cam.k;
      ctx.moveTo(sx, sy); ctx.lineTo(sx - (this.vx[i] - this.vy[i]) * kx * .05, sy - (this.vx[i] + this.vy[i]) * ky * .05);
    }
    ctx.stroke();
  }
}
class Brk {
  constructor(cap) { this.cap = cap; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.age = new Float32Array(cap).fill(9); this.h = 0 }
  clear() { this.age.fill(9) }
  add(x, y) { const i = this.h; this.h = (i + 1) % this.cap; this.x[i] = x; this.y[i] = y; this.age[i] = 0 }
  draw(ctx, cam, dt, col, str) {
    ctx.strokeStyle = rg(col, Math.min(1, .95 * str)); ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < this.cap; i++) {
      if (this.age[i] > .26) continue; this.age[i] += dt; const s = (3 + this.age[i] / .26 * 14) * cam.k * str; sc(cam, this.x[i], this.y[i], 6);
      ctx.moveTo(PX + s * 1.2, PY); ctx.ellipse(PX, PY, s * 1.2, s * .7, 0, 0, TAU);
      ctx.moveTo(PX - s * 1.6, PY); ctx.lineTo(PX - s * 2.2, PY); ctx.moveTo(PX + s * 1.6, PY); ctx.lineTo(PX + s * 2.2, PY); ctx.moveTo(PX, PY - s); ctx.lineTo(PX, PY - s * 1.5); ctx.moveTo(PX, PY + s); ctx.lineTo(PX, PY + s * 1.5);
    }
    ctx.stroke();
  }
}

/* one persistent rig (the module has a single instance) */
const N = 1200, sw = new PB.Swarm(N, { radius: 260, inner: 40, seed: 110, speed: 22 });
const qi = new Int32Array(N + 1), qt = new Float32Array(N + 1); let qh = 0, qn = 0;
const PC = 320, pe = new Int32Array(PC), qx0 = new Float32Array(PC), qy0 = new Float32Array(PC), qx1 = new Float32Array(PC), qy1 = new Float32Array(PC); let pn = 0;
const RC = 128, re = new Int32Array(RC), rtm = new Float32Array(RC); let rn = 0;
const U = new Float32Array(14), UA = new Float32Array(14); let nH = -1;
const pts = new Pts(120), brk = new Brk(96), A = [0, 0], B = [0, 0], Bp = [0, 0];
const colFor = (ph, i) => ph >= 2 && i % 2 === 1 ? T.nvn : ph === 3 && i % 3 === 0 ? T.omni : T.sys;

registerModule({
  key: 'wfx-slc', group: 'Weapon effects · picks', name: 'SLC · Ripple Snap', loop: 20.8,
  role: 'Slice: ring silhouettes load along the aim, the figure snaps through them and explodes through each, the whole path damages, and a Ring Ripple blast pushes enemies to the edge. Pick a silhouette-count formula and tune it. Silhouettes are visual only.',
  params: () => [
    H('Silhouette count formula'),
    SEL('formula', 'Formula', [['0', 'Constant spacing'], ['1', 'Loading stack'], ['2', 'Speed compress']], '0'),
    R('spacing', 'Spacing, units (0 = formula default 28 / 30 / 36)', 0, 60, 1, 0),
    R('minN', 'Min silhouettes (0 = formula default)', 0, 8, 1, 0),
    R('maxN', 'Max silhouettes (0 = formula default 9 / 10 / 8)', 0, 12, 1, 0),
    R('sweep', 'Aim sweep time, s', .5, 1.2, .05, 1),
    H('Silhouettes'),
    R('silSize', 'Size', .5, 2, .05, 1), R('silAlpha', 'Alpha', .1, 1, .02, .62), R('fade', 'Fade and ease speed', .3, 3, .05, 1),
    H('Snap'),
    R('dash', 'Dash time, s', .08, .4, .01, .16), R('snapW', 'Snap line width', .4, 5, .1, 2.6),
    H('Arrival'),
    R('ripBonus', 'Ripple count offset', -2, 4, 1, 0), R('leadW', 'Lead ring width', .5, 5, .1, 2), R('reach', 'Ring and push time, s', .1, .6, .01, .25),
    H('Reads'),
    R('pushRead', 'Push trails (0 = book look)', 0, 1, .05, 0), R('pathFlash', 'Path hit flash strength', 0, 2, .05, 1), R('glow', 'Glow strength', 0, 2, .05, 1)
  ],
  draw(t, dt, ctx, o) {
    const S = o.state, p = o.p, F = +p.formula | 0, TR = +p.dash, reach = +p.reach, glow = +p.glow, pf = +p.pathFlash;
    const sp0 = +p.spacing || FSP[F], mn = Math.max(1, +p.minN || FN[F][0]), mx = Math.max(mn, Math.min(12, +p.maxN || FN[F][1]));
    const tPass = u => TR * (1 - Math.pow(1 - u, 1 / 3));
    if (!S.init) { S.init = 1; sw.reset(); for (let i = 0; i < N; i++) sw.hp[i] = 1 + sw.rank[i]; qh = qn = 0; pn = 0; rn = 0; pts.clear(); brk.clear(); S.rel = -1; S.rt0 = 0; S.done = -1; S.jc = -1; S.nF = 0; S.f = F; nH = -1; U.fill(0); UA.fill(0) }
    if (S.f !== F) { S.f = F; nH = -1; U.fill(0); UA.fill(0) }
    const ph = PB.tierOf(o, Math.min(3, (t / PHD) | 0)), j = Math.floor(t / CY), ct = t - j * CY, a = wp(j), b = wp(j + 1);
    if (S.jc !== j) { // aim sweeps short -> long on even slices, long -> short on odd ones
      S.jc = j; if (j === 0 || S.bx === undefined) { S.cx = a[0]; S.cy = a[1] } else { S.cx = S.bx; S.cy = S.by }
      let ux = b[0] - S.cx, uy = b[1] - S.cy, ul = Math.hypot(ux, uy); if (ul < 20) { ux = 1; uy = 0; ul = 1 } ux /= ul; uy /= ul;
      const d1 = j % 2 === 0 ? 250 : 70; let bx = S.cx + ux * d1, by = S.cy + uy * d1, bl = Math.hypot(bx, by);
      if (bl > 230) { const m = Math.hypot(S.cx, S.cy); ux = m < 30 ? 1 : -S.cx / m; uy = m < 30 ? 0 : -S.cy / m; bx = S.cx + ux * d1; by = S.cy + uy * d1; bl = Math.hypot(bx, by); if (bl > 230) { bx *= 230 / bl; by *= 230 / bl } }
      S.dx = ux; S.dy = uy; S.bx = bx; S.by = by; S.d1 = Math.hypot(bx - S.cx, by - S.cy); S.d0 = j % 2 === 0 ? 40 : Math.min(250, S.d1 + 150);
    }
    A[0] = S.cx; A[1] = S.cy; B[0] = S.bx; B[1] = S.by;
    const k = Math.min(1.15, o.h / 390, o.w / 700), cam = PB.cam(o, k, 0, 20), aim = ct < TA;
    const dnow = S.d0 + (S.d1 - S.d0) * cl(ct / +p.sweep, 0, 1);
    Bp[0] = A[0] + S.dx * dnow; Bp[1] = A[1] + S.dy * dnow;
    const rt = aim ? -1 : ct - TA, ff = aim ? 0 : rt >= TR ? 1 : 1 - Math.pow(1 - rt / TR, 3);
    const px = A[0] + (Bp[0] - A[0]) * ff, py = A[1] + (Bp[1] - A[1]) * ff;
    sw.update(dt, px, py, aim ? .11 : 22);
    while (qn && t - qt[qh] > 1.3) { const e = qi[qh]; qh = (qh + 1) % (N + 1); qn--; const aa = Math.random() * TAU, d = 210 + 50 * Math.random(); sw.x[e] = Math.cos(aa) * d; sw.y[e] = Math.sin(aa) * d; sw.alive[e] = 1; sw.count++; sw.hp[e] = 1 + sw.rank[e] }
    const kill = e => { if (!sw.alive[e]) return; sw.kill(e); const q = (qh + qn) % (N + 1); qi[q] = e; qt[q] = t; qn++; brk.add(sw.x[e], sw.y[e]); const n5 = Math.round(5 * pf); for (let m = 0; m < n5; m++) { const aa = Math.random() * TAU, s = 40 + Math.random() * 60; pts.add(sw.x[e], sw.y[e], Math.cos(aa) * s, Math.sin(aa) * s, .3 + Math.random() * .2) } };
    const ex = aim ? Bp[0] : B[0], ey = aim ? Bp[1] : B[1], dx = ex - A[0], dy = ey - A[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;

    if (!aim && S.rel !== j) { // release: path damage list, push list
      S.rel = j; S.rt0 = t; pn = 0; rn = 0; const L2 = L * L, dm = DMG[ph];
      for (let e = 0; e < N; e++) {
        if (!sw.alive[e]) continue; const x = sw.x[e], y = sw.y[e];
        let u = ((x - A[0]) * dx + (y - A[1]) * dy) / L2; u = u < 0 ? 0 : u > 1 ? 1 : u; const cx = A[0] + dx * u - x, cy = A[1] + dy * u - y;
        if (cx * cx + cy * cy < 144 && rn < RC) { re[rn] = e; rtm[rn++] = tPass(u) }
        const bx = x - ex, by = y - ey, d2 = bx * bx + by * by;
        if (d2 < 7225 && pn < PC) { const d = Math.sqrt(d2) || 1, i = pn++; sw.hp[e] -= dm; pe[i] = e; qx0[i] = x; qy0[i] = y; qx1[i] = ex + bx / d * BE; qy1[i] = ey + by / d * BE }
      }
    }
    for (let i = 0; i < rn; i++) if (rtm[i] >= 0 && rt >= rtm[i]) { const e = re[i]; rtm[i] = -1; if (sw.alive[e]) { sw.hp[e] -= .9; if (sw.hp[e] <= 0) kill(e); else brk.add(sw.x[e], sw.y[e]) } }
    const ar = rt - TR;
    if (ar >= 0 && ar < reach) { const f = eo(ar / reach); for (let i = 0; i < pn; i++) { const e = pe[i]; if (sw.alive[e]) { sw.x[e] = qx0[i] + (qx1[i] - qx0[i]) * f; sw.y[e] = qy0[i] + (qy1[i] - qy0[i]) * f } } }
    else if (ar >= reach && S.done !== j) { S.done = j; for (let i = 0; i < pn; i++) { const e = pe[i]; if (sw.alive[e] && sw.hp[e] <= 0) kill(e) } }

    sw.draw(ctx, cam, { cap: N });
    if (aim) { ctx.fillStyle = 'rgba(0,8,14,.2)'; ctx.fillRect(0, 0, o.w, o.h) }
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.lineWidth = 1;
    let n = 0; const nr = cl(NRIP[ph] + (+p.ripBonus | 0), 0, 8), omni = ph === 3, sa = +p.silAlpha, ss = +p.silSize, lc = omni ? T.omni : T.sys;

    if (aim) { // silhouette count formula (visual only; never scales damage)
      nH = cl(hyst(nH, dnow / sp0), mn, mx);
      const ld = F === 1 ? cl(Math.floor((ct - .1) / .085), 0, nH) : nH, ei = Math.min(1, dt * 12 * +p.fade), ea = Math.min(1, dt * 10 * +p.fade);
      for (let i = 1; i <= 12; i++) {
        const on = i <= ld, tu = F === 0 ? Math.min(.94, i * sp0 / Math.max(1, dnow)) : F === 1 ? i / (nH + 1) : 1 - Math.pow(1 - i / (nH + 1), 1.6);
        if (UA[i] < .03) U[i] = tu; else U[i] += (tu - U[i]) * ei; UA[i] += ((on ? 1 : 0) - UA[i]) * ea;
      }
      n = ld; S.nF = ld;
    } else n = S.nF;

    if (aim) {
      const al = Math.min(1, ct / .15);
      ctx.setLineDash(D4); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = rg(T.sys, .5 * al); ctx.beginPath();
      seg(ctx, cam, A[0] + nx * 12, A[1] + ny * 12, ex + nx * 12, ey + ny * 12); seg(ctx, cam, A[0] - nx * 12, A[1] - ny * 12, ex - nx * 12, ey - ny * 12);
      ell(ctx, cam, ex, ey, 85); ctx.stroke();
      ctx.strokeStyle = rg(T.sys, .7 * al); ctx.beginPath(); ell(ctx, cam, ex, ey, 85 * (.55 + .1 * Math.sin(t * 5))); ctx.stroke(); ctx.setLineDash(ND);
      if (F === 0) { ctx.strokeStyle = rg(T.sys, .4 * al); ctx.beginPath(); for (let d = sp0; d < dnow; d += sp0) { const x = A[0] + S.dx * d, y = A[1] + S.dy * d; seg(ctx, cam, x + nx * 4, y + ny * 4, x - nx * 4, y - ny * 4) } ctx.stroke() }
      if (F === 2) { ctx.strokeStyle = rg(T.sys, .45 * al); ctx.beginPath(); for (let i = 1; i <= 12; i++) { if (UA[i] < .05) continue; const u = U[i], l = (.012 + .05 * u) * dnow, x = A[0] + dx * u, y = A[1] + dy * u; seg(ctx, cam, x, y, x + dx / L * l, y + dy / L * l) } ctx.stroke() }
      if (F === 1) { ctx.strokeStyle = rg(T.sys, .9); ctx.beginPath(); for (let i = 1; i <= n; i++) { const m = ct - (.1 + (i - 1) * .085 + .085); if (m > 0 && m < .15) ell(ctx, cam, A[0] + dx * U[i], A[1] + dy * U[i], 8 + 24 * m / .15) } ctx.stroke() }
      for (let i = 1; i <= 12; i++) {
        const ap = UA[i]; if (ap < .02) continue; const pul = .8 + .2 * Math.sin(t * 6 + i);
        fig(ctx, cam, A[0] + dx * U[i], A[1] + dy * U[i], colFor(ph, i), sa * ap * pul / .62 * .62, ss * (.7 + .3 * ap));
      }
      fig(ctx, cam, ex, ey, T.sys, .55 * al, 1.05); sc(cam, ex, ey, 0); PB.stamp(ctx, T.sys, PX, PY - 6 * k, 38 * k, .22 * al * glow);
      fig(ctx, cam, A[0], A[1], T.sys, 1, 1);
    } else {
      const sn = TR * .6;
      if (rt < sn) { const u = 1 - rt / sn; ctx.strokeStyle = rg(lc, u); ctx.lineWidth = +p.snapW * u + .8; ctx.beginPath(); seg(ctx, cam, A[0], A[1], ex, ey); ctx.stroke(); ctx.lineWidth = 1 }
      if (rt < .18) { ctx.strokeStyle = rg(T.sys, 1 - rt / .18); ctx.lineWidth = 1.6; ctx.beginPath(); ell(ctx, cam, A[0], A[1], 40 * (1 - eo(rt / .18)) + 2); ctx.stroke(); ctx.lineWidth = 1 }
      for (let i = 1; i <= n; i++) {
        const u = U[i], X = A[0] + dx * u, Y = A[1] + dy * u, age = rt - tPass(u), col = colFor(ph, i);
        if (age < 0) { fig(ctx, cam, X, Y, col, sa, ss); continue }
        const m = age / .5; if (m >= 1) continue; const e1 = eo(m), fd = 1 - m;
        fig(ctx, cam, X, Y, col, sa * 1.13 * (1 - m * 1.6), ss * (1 + e1 * .5));
        ctx.strokeStyle = rg(col, .95 * fd); ctx.lineWidth = 1.6; ctx.beginPath(); ell(ctx, cam, X, Y, 12 + 22 * e1); ctx.stroke(); ctx.lineWidth = 1;
        if (nr > 1) { ctx.strokeStyle = rg(col, .6 * fd); ctx.beginPath(); for (let r = 1; r < Math.min(nr, 4); r++) { const w = eo(m - r * .08); if (w > 0) ell(ctx, cam, X, Y, (12 + 22 * w) * (1 - r * .15)) } ctx.stroke() }
        if (omni) { ctx.strokeStyle = rg(T.omni, .9 * fd); ctx.beginPath(); ell(ctx, cam, X, Y, 6 + 14 * e1); ctx.stroke() }
      }
      if (ar >= 0) {
        const fade = 1 - cl((ar - reach) / .5, 0, 1), ef = eo(ar / reach), rs = reach / .25;
        ctx.lineWidth = +p.leadW; ctx.strokeStyle = rg(lc, .95 * fade); ctx.beginPath(); ell(ctx, cam, B[0], B[1], BE * ef); ctx.stroke(); ctx.lineWidth = 1;
        ctx.strokeStyle = rg(T.sys, .6 * fade); ctx.beginPath(); for (let i = 1; i <= nr; i++) { const u = eo((ar - i * .045 * rs) / reach); if (u > 0) ell(ctx, cam, B[0], B[1], BE * u * (1 - i * .09)) } ctx.stroke();
        if (ph >= 2) { ctx.strokeStyle = rg(T.sys, .4 * fade); ctx.setLineDash(D4); ctx.beginPath(); for (let i = 0; i <= nr; i++) { const u = eo((ar - (i * .045 + .03) * rs) / reach); if (u > 0) ell(ctx, cam, B[0], B[1], BE * u * (1.05 - i * .09)) } ctx.stroke(); ctx.setLineDash(ND) }
        if (+p.pushRead > 0) { const fl = 1 - cl((ar - reach - .05) / .6, 0, 1), st = Math.max(1, Math.ceil(pn / 70)); ctx.strokeStyle = rg(T.sys, .75 * fl * +p.pushRead); ctx.beginPath(); for (let i = 0; i < pn; i += st) { const e = pe[i]; if (sw.alive[e]) seg(ctx, cam, qx0[i], qy0[i], sw.x[e], sw.y[e]) } ctx.stroke() }
        if (ph >= 2 && ar < .6) { const u = ar / .6; ctx.strokeStyle = rg(T.nvn, .9 * (1 - u)); ctx.lineWidth = 1.2; ctx.beginPath(); ell(ctx, cam, B[0], B[1], BE * (.35 + .5 * eo(u * 2))); ctx.stroke(); ctx.lineWidth = 1 }
        if (ar < .35) { const u = ar / .35; sc(cam, B[0], B[1], 6); PB.stamp(ctx, lc, PX, PY, (80 * (1 - u * .5)) * k + 20, .7 * (1 - u) * glow) }
        if (ar > .1) { ctx.strokeStyle = rg(T.sys, .35 * (1 - cl((ar - .1) / .7, 0, 1))); ctx.beginPath(); ell(ctx, cam, B[0], B[1], BE); ctx.stroke() }
      }
      if (rt < TR + .05) {
        ctx.strokeStyle = rg(T.sys, .8); ctx.lineWidth = 2; ctx.beginPath(); const q = 1 - Math.pow(1 - cl((rt - .035) / TR, 0, 1), 3); seg(ctx, cam, A[0] + (ex - A[0]) * q, A[1] + (ey - A[1]) * q, px, py); ctx.stroke(); ctx.lineWidth = 1;
        sc(cam, px, py, 0); PB.stamp(ctx, T.sys, PX, PY - 8 * k, 30 * k, .6 * glow);
      }
      fig(ctx, cam, px, py, T.sys, 1, 1);
    }
    if (pf > 0) brk.draw(ctx, cam, dt, omni ? T.omni : T.sys, pf); pts.draw(ctx, cam, dt, ph >= 2 ? T.nvn : T.sys);
    PB.label(ctx, PB.TIERS[ph], 12, 22, omni ? T.omni : T.sys, 14);
    PB.label(ctx, FNAME[F] + (aim ? ' - AIM' : ar < 0 ? ' - RELEASE' : ' - ARRIVAL'), 12, 38, T.dim, 10);
    PB.label(ctx, 'SILHOUETTES ' + n + (F === 1 && aim ? '/' + nH : '') + ' - D = ' + Math.round(aim ? dnow : S.d1) + ' U', 12, 56, aim ? T.sys : T.text, 13);
  }
});
})();
