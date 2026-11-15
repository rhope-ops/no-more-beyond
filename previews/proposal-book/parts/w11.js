/* W11: SLC round-2 hybrids. Stages w11-slc-1..3. Contract: docs/proposals/style-contract.md.
   The Administrator's brief (Nov 8): Ring Ripple base + Fold Shear snap/travel + Prism Shatter displacement (no projectiles).
   Loop 20.8 s = RANK 1 -> RANK 10 -> LEGENDARY -> MYTHIC (5.2 s each = 2 slices). One slice 2.6 s: AIM 1.3 s (Chrono 0.5%), RELEASE, ARRIVAL.
   Pooled typed arrays, glow only via PB.stamp, sprites cached. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, PH = ['RANK 1', 'RANK 10', 'LEGENDARY', 'MYTHIC'], CY = 2.6, PHD = 5.2, LOOP = 20.8, TA = 1.3, BE = 93;
const TRV = [.16, .14, .16], NSIL = [3, 6, 8, 10], NRIP = [1, 3, 4, 5], SPOK = [6, 12, 16, 24], DMG = [.5, 1.3, 1.5, 2.2];
const eo = u => { u = u < 0 ? 0 : u > 1 ? 1 : u; return 1 - (1 - u) * (1 - u) * (1 - u) };
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
const hash = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s) };
const rg = PB.rgba, D4 = [4, 5], ND = [];
let PX = 0, PY = 0;
function sc(cam, x, y, z) { PX = cam.cx + (x - y) * .8660254 * cam.k; PY = cam.cy + ((x + y) * .5 - (z || 0)) * cam.k }
function seg(ctx, cam, x0, y0, x1, y1) { sc(cam, x0, y0, 0); ctx.moveTo(PX, PY); sc(cam, x1, y1, 0); ctx.lineTo(PX, PY) }
function ell(ctx, cam, x, y, r) { sc(cam, x, y, 0); const rx = r * 1.2247449 * cam.k; ctx.moveTo(PX + rx, PY); ctx.ellipse(PX, PY, rx, Math.max(.1, r * .7071068 * cam.k), 0, 0, TAU) }
function wp(i) { const a = i * 2.399 + .4, r = 95 + 55 * Math.sin(i * 1.7 + 1); return [Math.cos(a) * r, Math.sin(a) * r * .9] }

/* character silhouette sprite: style 0 ring silhouette, 1 creased, 2 faceted. Baked once per colour. */
function figSprite(style, col) {
  return PB.cached('w11fig' + style + col, 90, 90, g => {
    const S = 3, cx = 45, cy = 66; g.scale(S, S); g.translate(cx / S, cy / S); g.strokeStyle = col; g.lineWidth = 1.1; g.lineJoin = 'miter';
    g.beginPath(); g.ellipse(0, 0, 7.35, 4.24, 0, 0, TAU); g.moveTo(0, 0); g.lineTo(0, -15);
    g.moveTo(0, -19); g.lineTo(3.2, -15); g.lineTo(0, -11); g.lineTo(-3.2, -15); g.closePath();
    if (style === 0) { g.moveTo(12.2, 0); g.ellipse(0, 0, 12.2, 7.07, 0, 0, TAU) }
    else if (style === 1) { g.moveTo(-4.5, -9); g.lineTo(0, -6); g.lineTo(4.5, -9); g.moveTo(-4.5, -4); g.lineTo(0, -1); g.lineTo(4.5, -4); g.moveTo(-3.2, -15); g.lineTo(3.2, -15) }
    else { for (let i = 0; i < 6; i++) { const a = i * TAU / 6, b = (i + 1) * TAU / 6; g.moveTo(Math.cos(a) * 11.5, Math.sin(a) * 6.6); g.lineTo(Math.cos(b) * 11.5, Math.sin(b) * 6.6) } g.moveTo(-3.2, -15); g.lineTo(3.2, -15); g.moveTo(0, -19); g.lineTo(0, -11) }
    g.stroke();
  });
}
function fig(ctx, cam, x, y, style, col, a, sz) {
  if (a <= .01) return; sc(cam, x, y, 0); const s = cam.k / 3 * 1.4 * (sz || 1); ctx.globalAlpha = a > 1 ? 1 : a;
  ctx.drawImage(figSprite(style, col), PX - 45 * s, PY - 66 * s, 90 * s, 90 * s); ctx.globalAlpha = 1;
}

class Pts { // kill sparks, cap 120 inside the 180-particle budget (design.md 15)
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
class Brk { // break rings (kill read), cap 96
  constructor(cap) { this.cap = cap; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.age = new Float32Array(cap).fill(9); this.h = 0 }
  clear() { this.age.fill(9) }
  add(x, y) { const i = this.h; this.h = (i + 1) % this.cap; this.x[i] = x; this.y[i] = y; this.age[i] = 0 }
  draw(ctx, cam, dt, col) {
    ctx.strokeStyle = rg(col, .95); ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < this.cap; i++) {
      if (this.age[i] > .26) continue; this.age[i] += dt; const s = (3 + this.age[i] / .26 * 14) * cam.k; sc(cam, this.x[i], this.y[i], 6);
      ctx.moveTo(PX + s * 1.2, PY); ctx.ellipse(PX, PY, s * 1.2, s * .7, 0, 0, TAU);
      ctx.moveTo(PX - s * 1.6, PY); ctx.lineTo(PX - s * 2.2, PY); ctx.moveTo(PX + s * 1.6, PY); ctx.lineTo(PX + s * 2.2, PY); ctx.moveTo(PX, PY - s); ctx.lineTo(PX, PY - s * 1.5); ctx.moveTo(PX, PY + s); ctx.lineTo(PX, PY + s * 1.5);
    }
    ctx.stroke();
  }
}

const FNAME = ['CONSTANT SPACING', 'LOADING STACK', 'SPEED COMPRESS'];
const FNOTE = ['N = ROUND(D / 28)', 'LOADS ONE BY ONE, CAP ROUND(D / 30)', 'N = ROUND(D / 36), GAPS SHRINK TO B'];
const VNAME = ['RIPPLE SNAP', 'WAKE BURST', 'FRACTURE RIPPLE'];
const VNOTE = ['RING SILHOUETTES POP AS RINGS', 'WAKE EXPLOSIONS CHASE THE DASH', 'FACET SILHOUETTES SHATTER, PUSH TRAILS SHOW'];

/* F: -1 hybrid (round 2); 0 distance spacing, 1 charge loading, 2 speed compression (round 3, silhouette-count formulas) */
const FSP = [28, 30, 36], FN = [[1, 9], [2, 10], [2, 8]];
function hyst(cur, x) { return cur < 0 || x > cur + .7 || x < cur - .7 ? Math.round(x) : cur }
function make(v, F) {
  F = F === undefined ? -1 : F;
  const N = 1200, sw = new PB.Swarm(N, { radius: 260, inner: 40, seed: 110 + v, speed: 22 }), TR = TRV[v];
  const qi = new Int32Array(N + 1), qt = new Float32Array(N + 1); let qh = 0, qn = 0;
  const PC = 320, pe = new Int32Array(PC), qx0 = new Float32Array(PC), qy0 = new Float32Array(PC), qx1 = new Float32Array(PC), qy1 = new Float32Array(PC); let pn = 0;
  const RC = 128, re = new Int32Array(RC), rtm = new Float32Array(RC); let rn = 0;
  const U = new Float32Array(14), UA = new Float32Array(14); let nH = -1;
  const pts = new Pts(120), brk = new Brk(96), A = [0, 0], B = [0, 0], Bp = [0, 0];
  const kill = (e, t) => { if (!sw.alive[e]) return; sw.kill(e); const k = (qh + qn) % (N + 1); qi[k] = e; qt[k] = t; qn++; brk.add(sw.x[e], sw.y[e]); const n = v === 2 ? 3 : 5; for (let j = 0; j < n; j++) { const a = Math.random() * TAU, s = (v === 2 ? 22 : 40) + Math.random() * 60; pts.add(sw.x[e], sw.y[e], Math.cos(a) * s, Math.sin(a) * s, .3 + Math.random() * .2) } };
  const revive = t => { while (qn && t - qt[qh] > 1.3) { const e = qi[qh]; qh = (qh + 1) % (N + 1); qn--; const a = Math.random() * TAU, d = 210 + 50 * Math.random(); sw.x[e] = Math.cos(a) * d; sw.y[e] = Math.sin(a) * d; sw.alive[e] = 1; sw.count++; sw.hp[e] = 1 + sw.rank[e] } };
  const colFor = (ph, i) => ph >= 2 && i % 2 === 1 ? T.nvn : ph === 3 && i % 3 === 0 ? T.omni : T.sys;
  /* time the dash reaches route fraction u (ease-out cubic: front loaded snap) */
  const tPass = u => TR * (1 - Math.pow(1 - u, 1 / 3));
  const lag = u => v === 1 ? .1 + .04 * u : 0;

  return (t, dt, ctx, o) => {
    const S = o.state;
    if (!S.init) { S.init = 1; sw.reset(); for (let i = 0; i < N; i++) sw.hp[i] = 1 + sw.rank[i]; qh = qn = 0; pn = 0; rn = 0; pts.clear(); brk.clear(); S.rel = -1; S.rt0 = 0; S.done = -1; S.jc = -1; S.nF = 0; nH = -1; U.fill(0); UA.fill(0) }
    const ph = PB.tierOf(o, Math.min(3, (t / PHD) | 0)), j = Math.floor(t / CY), ct = t - j * CY, a = wp(j), b = wp(j + 1);
    A[0] = a[0]; A[1] = a[1]; B[0] = b[0]; B[1] = b[1];
    if (F >= 0) { // aim sweeps short -> long on even slices, long -> short on odd ones
      if (S.jc !== j) {
        S.jc = j; if (j === 0 || S.bx === undefined) { S.cx = a[0]; S.cy = a[1] } else { S.cx = S.bx; S.cy = S.by }
        let ux = b[0] - S.cx, uy = b[1] - S.cy, ul = Math.hypot(ux, uy); if (ul < 20) { ux = 1; uy = 0; ul = 1 } ux /= ul; uy /= ul;
        let d1 = j % 2 === 0 ? 250 : 70, bx = S.cx + ux * d1, by = S.cy + uy * d1, bl = Math.hypot(bx, by);
        if (bl > 230) { const m = Math.hypot(S.cx, S.cy); ux = m < 30 ? 1 : -S.cx / m; uy = m < 30 ? 0 : -S.cy / m; bx = S.cx + ux * d1; by = S.cy + uy * d1; bl = Math.hypot(bx, by); if (bl > 230) { bx *= 230 / bl; by *= 230 / bl } }
        S.dx = ux; S.dy = uy; S.bx = bx; S.by = by; S.d1 = Math.hypot(bx - S.cx, by - S.cy); S.d0 = j % 2 === 0 ? 40 : Math.min(250, S.d1 + 150);
      }
      A[0] = S.cx; A[1] = S.cy; B[0] = S.bx; B[1] = S.by;
    }
    const k = Math.min(1.15, o.h / 390, o.w / 700), cam = PB.cam(o, k, 0, 20), aim = ct < TA;
    const g = aim ? eo(ct / .45) : 1, fa = .45 + .55 * g; // aim point glides out so the silhouettes spread
    Bp[0] = A[0] + (B[0] - A[0]) * fa; Bp[1] = A[1] + (B[1] - A[1]) * fa;
    const dnow = F >= 0 ? S.d0 + (S.d1 - S.d0) * cl(ct, 0, 1) : 0;
    if (F >= 0) { Bp[0] = A[0] + S.dx * dnow; Bp[1] = A[1] + S.dy * dnow }
    const rt = aim ? -1 : ct - TA, ff = aim ? 0 : rt >= TR ? 1 : 1 - Math.pow(1 - rt / TR, 3);
    const px = A[0] + (Bp[0] - A[0]) * ff, py = A[1] + (Bp[1] - A[1]) * ff;
    sw.update(dt, px, py, aim ? .11 : 22); revive(t);
    const ex = aim ? Bp[0] : B[0], ey = aim ? Bp[1] : B[1], dx = ex - A[0], dy = ey - A[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;

    if (!aim && S.rel !== j) { // release: route hits, push list
      S.rel = j; S.rt0 = t; pn = 0; rn = 0; const L2 = L * L, dm = DMG[ph];
      for (let e = 0; e < N; e++) {
        if (!sw.alive[e]) continue; const x = sw.x[e], y = sw.y[e];
        let u = ((x - A[0]) * dx + (y - A[1]) * dy) / L2; u = u < 0 ? 0 : u > 1 ? 1 : u; const cx = A[0] + dx * u - x, cy = A[1] + dy * u - y;
        if (cx * cx + cy * cy < 144 && rn < RC) { re[rn] = e; rtm[rn++] = tPass(u) + lag(u) }
        const bx = x - ex, by = y - ey, d2 = bx * bx + by * by;
        if (d2 < 7225 && pn < PC) { const d = Math.sqrt(d2) || 1, i = pn++; sw.hp[e] -= dm; pe[i] = e; qx0[i] = x; qy0[i] = y; qx1[i] = ex + bx / d * BE; qy1[i] = ey + by / d * BE }
      }
    }
    for (let i = 0; i < rn; i++) if (rtm[i] >= 0 && rt >= rtm[i]) { const e = re[i]; rtm[i] = -1; if (sw.alive[e]) { sw.hp[e] -= F >= 0 ? .9 : .6; if (sw.hp[e] <= 0) kill(e, t); else brk.add(sw.x[e], sw.y[e]) } }
    const ar = rt - TR; // arrival time
    if (ar >= 0 && ar < .25) { const f = eo(ar / .25); for (let i = 0; i < pn; i++) { const e = pe[i]; if (sw.alive[e]) { sw.x[e] = qx0[i] + (qx1[i] - qx0[i]) * f; sw.y[e] = qy0[i] + (qy1[i] - qy0[i]) * f } } }
    else if (ar >= .25 && S.done !== j) { S.done = j; for (let i = 0; i < pn; i++) { const e = pe[i]; if (sw.alive[e] && sw.hp[e] <= 0) kill(e, t) } }

    sw.draw(ctx, cam, { cap: N });
    if (aim) { ctx.fillStyle = 'rgba(0,8,14,.2)'; ctx.fillRect(0, 0, o.w, o.h) } // Chrono 0.5%: world nearly frozen, dimmed
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.lineWidth = 1;
    let n = NSIL[ph];
    if (F >= 0) { // silhouette count formula: visual only, never scales damage
      if (aim) {
        const sp0 = FSP[F], mn = FN[F][0], mx = FN[F][1]; nH = cl(hyst(nH, dnow / sp0), mn, mx);
        const ld = F === 1 ? cl(Math.floor((ct - .1) / .085), 0, nH) : nH, ei = Math.min(1, dt * 12), ea = Math.min(1, dt * 10);
        for (let i = 1; i <= 12; i++) {
          const on = i <= ld, tu = F === 0 ? Math.min(.94, i * sp0 / Math.max(1, dnow)) : F === 1 ? i / (nH + 1) : 1 - Math.pow(1 - i / (nH + 1), 1.6);
          if (UA[i] < .03) U[i] = tu; else U[i] += (tu - U[i]) * ei; UA[i] += ((on ? 1 : 0) - UA[i]) * ea;
        }
        n = ld; S.nF = ld;
      } else n = S.nF;
    } else for (let i = 1; i <= n; i++) U[i] = i / (n + 1);
    const nr = NRIP[ph], sp = SPOK[ph], omni = ph === 3;

    /* ---------------- AIM ---------------- */
    if (aim) {
      const al = Math.min(1, ct / .15);
      ctx.setLineDash(D4); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = rg(T.sys, .5 * al); ctx.beginPath();
      seg(ctx, cam, A[0] + nx * 12, A[1] + ny * 12, ex + nx * 12, ey + ny * 12); seg(ctx, cam, A[0] - nx * 12, A[1] - ny * 12, ex - nx * 12, ey - ny * 12);
      ell(ctx, cam, ex, ey, 85); ctx.stroke();
      ctx.strokeStyle = rg(T.sys, .7 * al); ctx.beginPath(); ell(ctx, cam, ex, ey, 85 * (.55 + .1 * Math.sin(t * 5))); ctx.stroke(); ctx.setLineDash(ND);
      if (v === 1) { ctx.strokeStyle = rg(T.sys, .3 * al); ctx.beginPath(); for (let i = 0; i <= 12; i++) { const s = i / 12; seg(ctx, cam, A[0] + dx * s + nx * 8, A[1] + dy * s + ny * 8, A[0] + dx * s - nx * 8, A[1] + dy * s - ny * 8) } ctx.stroke() }
      if (v === 2) { ctx.strokeStyle = rg(T.sys, .35 * al); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a0 = i * TAU / 6, a1 = (i + 1) * TAU / 6; seg(ctx, cam, ex + Math.cos(a0) * 52, ey + Math.sin(a0) * 52, ex + Math.cos(a1) * 52, ey + Math.sin(a1) * 52) } ctx.stroke() }
      if (F === 0) { ctx.strokeStyle = rg(T.sys, .4 * al); ctx.beginPath(); for (let d = FSP[0]; d < dnow; d += FSP[0]) { const x = A[0] + S.dx * d, y = A[1] + S.dy * d; seg(ctx, cam, x + nx * 4, y + ny * 4, x - nx * 4, y - ny * 4) } ctx.stroke() }
      if (F === 2) { ctx.strokeStyle = rg(T.sys, .45 * al); ctx.beginPath(); for (let i = 1; i <= n; i++) { const u = U[i], l = (.012 + .05 * u) * dnow, x = A[0] + dx * u, y = A[1] + dy * u; seg(ctx, cam, x, y, x + dx / L * l, y + dy / L * l) } ctx.stroke() }
      if (F === 1) { ctx.strokeStyle = rg(T.sys, .9); ctx.beginPath(); for (let i = 1; i <= n; i++) { const m = ct - (.1 + (i - 1) * .085 + .085); if (m > 0 && m < .15) ell(ctx, cam, A[0] + dx * U[i], A[1] + dy * U[i], 8 + 24 * m / .15) } ctx.stroke() }
      for (let i = 1; i <= (F >= 0 ? 12 : n); i++) {
        const u = U[i], ap = F >= 0 ? UA[i] : cl((ct - (.05 + .035 * i)) / .12, 0, 1), pul = .8 + .2 * Math.sin(t * 6 + i); if (ap < .02) continue;
        fig(ctx, cam, A[0] + dx * u, A[1] + dy * u, v, colFor(ph, i), .62 * ap * pul, .7 + .3 * ap);
      }
      fig(ctx, cam, ex, ey, v, T.sys, .55 * al, 1.05); sc(cam, ex, ey, 0); PB.stamp(ctx, T.sys, PX, PY - 6 * k, 38 * k, .22 * al);
      fig(ctx, cam, A[0], A[1], v, T.sys, 1, 1);
    } else {
      /* ---------------- RELEASE and ARRIVAL ---------------- */
      const sn = TR * .6; // snap line along the whole route (Fold Shear snap)
      if (rt < sn) { const u = 1 - rt / sn; ctx.strokeStyle = rg(omni ? T.omni : T.sys, u); ctx.lineWidth = (v === 1 ? 4 : 2.6) * u + .8; ctx.beginPath(); seg(ctx, cam, A[0], A[1], ex, ey); ctx.stroke(); ctx.lineWidth = 1 }
      if (v === 1) { // creased wake ribbon: edges and creases between the dash head and the explosion wave behind it
        const wf = cl(1 - Math.pow(1 - cl((rt - .1) / TR, 0, 1), 3), 0, 1), wa = 1 - cl((rt - TR - .1) / .2, 0, 1);
        if (wa > 0 && rt < TR + .3) {
          const w0 = A[0] + dx * wf, w1 = A[1] + dy * wf, wid = 10 * (1 - wf * .4);
          ctx.strokeStyle = rg(T.sys, .85 * wa); ctx.beginPath(); seg(ctx, cam, w0 + nx * wid, w1 + ny * wid, px + nx * 2, py + ny * 2); seg(ctx, cam, w0 - nx * wid, w1 - ny * wid, px - nx * 2, py - ny * 2);
          const nc = 9; for (let i = 0; i <= nc; i++) { const s = i / nc, cx = w0 + (px - w0) * s, cy = w1 + (py - w1) * s, cw = wid * (1 - s); seg(ctx, cam, cx + nx * cw, cy + ny * cw, cx - nx * cw, cy - ny * cw) } ctx.stroke();
          sc(cam, w0, w1, 0); PB.stamp(ctx, T.sys, PX, PY - 4 * k, 26 * k, .5 * wa);
        }
      }
      if (rt < .18 && v !== 1) { ctx.strokeStyle = rg(T.sys, 1 - rt / .18); ctx.lineWidth = 1.6; ctx.beginPath(); ell(ctx, cam, A[0], A[1], 40 * (1 - eo(rt / .18)) + 2); ctx.stroke(); ctx.lineWidth = 1 }
      if (v === 1 && rt < .2) { ctx.strokeStyle = rg(T.sys, 1 - rt / .2); ctx.lineWidth = 1.6; ctx.beginPath(); ell(ctx, cam, A[0], A[1], 30 * (1 - eo(rt / .2)) + 2); seg(ctx, cam, A[0] - nx * 16, A[1] - ny * 16, A[0] + nx * 16, A[1] + ny * 16); ctx.stroke(); ctx.lineWidth = 1 }
      for (let i = 1; i <= n; i++) { // silhouettes: wait, then explode as the dash passes (B: the explosion catches up behind)
        const u = U[i], X = A[0] + dx * u, Y = A[1] + dy * u, age = rt - tPass(u) - lag(u), col = colFor(ph, i);
        if (age < 0) { fig(ctx, cam, X, Y, v, col, .62, 1); continue }
        const m = age / (v === 0 ? .5 : v === 1 ? .38 : .55); if (m >= 1) continue; const e1 = eo(m), fd = 1 - m;
        if (v === 0) { // ring silhouette explodes outward as concentric rings and fades
          fig(ctx, cam, X, Y, 0, col, .7 * (1 - m * 1.6), 1 + e1 * .5);
          ctx.strokeStyle = rg(col, .95 * fd); ctx.lineWidth = 1.6; ctx.beginPath(); ell(ctx, cam, X, Y, 12 + 22 * e1); ctx.stroke(); ctx.lineWidth = 1;
          if (nr > 1) { ctx.strokeStyle = rg(col, .6 * fd); ctx.beginPath(); for (let r = 1; r < Math.min(nr, 4); r++) { const w = eo(m - r * .08); if (w > 0) ell(ctx, cam, X, Y, (12 + 22 * w) * (1 - r * .15)) } ctx.stroke() }
          if (omni) { ctx.strokeStyle = rg(T.omni, .9 * fd); ctx.beginPath(); ell(ctx, cam, X, Y, 6 + 14 * e1); ctx.stroke() }
        } else if (v === 1) { // crease burst, flat star plus pressure ring
          fig(ctx, cam, X, Y, 1, col, .6 * (1 - m * 2), 1 + e1 * .3);
          ctx.strokeStyle = rg(col, .95 * fd); ctx.lineWidth = 1.5; ctx.beginPath(); ell(ctx, cam, X, Y, 8 + 22 * e1);
          const ns = 6 + (ph > 1 ? 4 : 0); for (let s = 0; s < ns; s++) { const aa = s * TAU / ns + u, r0 = 5 + 8 * e1, r1 = 10 + 30 * e1; seg(ctx, cam, X + Math.cos(aa) * r0, Y + Math.sin(aa) * r0, X + Math.cos(aa) * r1, Y + Math.sin(aa) * r1) }
          ctx.stroke(); ctx.lineWidth = 1; if (m < .3) { sc(cam, X, Y, 0); PB.stamp(ctx, omni ? T.omni : T.sys, PX, PY - 6 * k, 30 * k, .6 * (1 - m / .3)) }
        } else { // facet silhouette shatters into flat facets that drift a few units and fade (no projectiles)
          fig(ctx, cam, X, Y, 2, col, .6 * (1 - m * 2.2), 1);
          ctx.strokeStyle = rg(col, .95 * fd); ctx.lineWidth = 1.2; ctx.beginPath();
          for (let s = 0; s < 6; s++) { const aa = s * TAU / 6 + .3, r0 = 6 + 9 * e1, r1 = r0 + 7, w = .35; seg(ctx, cam, X + Math.cos(aa) * r0, Y + Math.sin(aa) * r0, X + Math.cos(aa + w) * r1, Y + Math.sin(aa + w) * r1); seg(ctx, cam, X + Math.cos(aa + w) * r1, Y + Math.sin(aa + w) * r1, X + Math.cos(aa - w) * r1, Y + Math.sin(aa - w) * r1); seg(ctx, cam, X + Math.cos(aa - w) * r1, Y + Math.sin(aa - w) * r1, X + Math.cos(aa) * r0, Y + Math.sin(aa) * r0) }
          ctx.stroke(); ctx.lineWidth = 1;
        }
      }
      if (ar >= 0) {
        const fade = 1 - cl((ar - .25) / .5, 0, 1), ef = eo(ar / .25), lc = omni ? T.omni : T.sys;
        ctx.lineWidth = 2; ctx.strokeStyle = rg(lc, .95 * fade); ctx.beginPath(); ell(ctx, cam, B[0], B[1], BE * ef); ctx.stroke(); ctx.lineWidth = 1;
        if (v === 0) { // Ring Ripple destination: ripples behind the lead ring, dashed second set from Legendary
          ctx.strokeStyle = rg(T.sys, .6 * fade); ctx.beginPath(); for (let i = 1; i <= nr; i++) { const u = eo((ar - i * .045) / .25); if (u > 0) ell(ctx, cam, B[0], B[1], BE * u * (1 - i * .09)) } ctx.stroke();
          if (ph >= 2) { ctx.strokeStyle = rg(T.sys, .4 * fade); ctx.setLineDash(D4); ctx.beginPath(); for (let i = 0; i <= nr; i++) { const u = eo((ar - i * .045 - .03) / .25); if (u > 0) ell(ctx, cam, B[0], B[1], BE * u * (1.05 - i * .09)) } ctx.stroke(); ctx.setLineDash(ND) }
        } else if (v === 1) { // fold unfolds: zigzag edge plus spokes, wake ring converges at B
          const zig = (R0, R1, rot, col, al, w) => { ctx.strokeStyle = rg(col, al); ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i <= sp * 2; i++) { const aa = rot + i * Math.PI / sp, r = (i & 1 ? R1 : R0) * ef; sc(cam, B[0] + Math.cos(aa) * r, B[1] + Math.sin(aa) * r, 0); i ? ctx.lineTo(PX, PY) : ctx.moveTo(PX, PY) } ctx.stroke(); ctx.lineWidth = 1 };
          zig(BE, BE * .74, .1, T.sys, .8 * fade, 1.3); if (ph >= 1) zig(BE * .6, BE * .38, .1 + Math.PI / sp, T.sys, .6 * fade, 1); if (omni) zig(BE * .96, BE * .8, .1, T.omni, .9 * fade, 1.1);
          ctx.strokeStyle = rg(T.sys, .55 * fade); ctx.beginPath(); for (let i = 0; i < nr; i++) { const u = eo((ar - i * .05) / .25); if (u > 0) ell(ctx, cam, B[0], B[1], BE * u * (1 - i * .1)) } ctx.stroke();
        } else { // Prism displacement read: trails old -> new for pushed enemies, ground fractures, facet crown at the edge
          const fl = 1 - cl((ar - .3) / .6, 0, 1), nf = [10, 14, 20, 28][ph];
          ctx.strokeStyle = rg(T.sys, .75 * fl); ctx.beginPath(); const st = Math.max(1, Math.ceil(pn / 70));
          for (let i = 0; i < pn; i += st) { const e = pe[i]; if (!sw.alive[e]) continue; seg(ctx, cam, qx0[i], qy0[i], sw.x[e], sw.y[e]) }
          for (let i = 0; i < nf; i++) { const aa = i * TAU / nf + hash(i) * .3, r1 = BE * ef * (.7 + .3 * hash(i + 5)); seg(ctx, cam, B[0] + Math.cos(aa) * 22, B[1] + Math.sin(aa) * 22, B[0] + Math.cos(aa) * r1, B[1] + Math.sin(aa) * r1) }
          ctx.stroke();
          const nc = [6, 8, 12, 16][ph]; ctx.strokeStyle = rg(omni ? T.omni : T.sys, .9 * fl); ctx.beginPath();
          for (let i = 0; i < nc; i++) { const a0 = i * TAU / nc, a1 = (i + 1) * TAU / nc, am = (a0 + a1) / 2, ro = BE * ef; seg(ctx, cam, B[0] + Math.cos(a0) * ro, B[1] + Math.sin(a0) * ro, B[0] + Math.cos(am) * ro * .86, B[1] + Math.sin(am) * ro * .86); seg(ctx, cam, B[0] + Math.cos(am) * ro * .86, B[1] + Math.sin(am) * ro * .86, B[0] + Math.cos(a1) * ro, B[1] + Math.sin(a1) * ro) }
          ctx.stroke();
          if (ph >= 1) { ctx.strokeStyle = rg(T.sys, .45 * fl); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a0 = i * TAU / 6, a1 = (i + 1) * TAU / 6; seg(ctx, cam, B[0] + Math.cos(a0) * 60 * ef, B[1] + Math.sin(a0) * 60 * ef, B[0] + Math.cos(a1) * 60 * ef, B[1] + Math.sin(a1) * 60 * ef) } ctx.stroke() }
        }
        if (ph >= 2 && ar < .6) { const u = ar / .6; ctx.strokeStyle = rg(T.nvn, .9 * (1 - u)); ctx.lineWidth = 1.2; ctx.beginPath(); ell(ctx, cam, B[0], B[1], BE * (.35 + .5 * eo(u * 2))); ctx.stroke(); ctx.lineWidth = 1 }
        if (ar < .35) { const u = ar / .35; sc(cam, B[0], B[1], 6); PB.stamp(ctx, omni ? T.omni : T.sys, PX, PY, (80 * (1 - u * .5)) * k + 20, .7 * (1 - u)) }
        if (ar > .1) { ctx.strokeStyle = rg(T.sys, .35 * (1 - cl((ar - .1) / .7, 0, 1))); ctx.beginPath(); ell(ctx, cam, B[0], B[1], BE); ctx.stroke() }
      }
      if (rt < TR + .05) { // dash afterimage streak
        ctx.strokeStyle = rg(T.sys, .8); ctx.lineWidth = 2; ctx.beginPath(); const pf = 1 - Math.pow(1 - cl((rt - .035) / TR, 0, 1), 3); seg(ctx, cam, A[0] + (ex - A[0]) * pf, A[1] + (ey - A[1]) * pf, px, py); ctx.stroke(); ctx.lineWidth = 1;
        sc(cam, px, py, 0); PB.stamp(ctx, T.sys, PX, PY - 8 * k, 30 * k, .6);
      }
      fig(ctx, cam, px, py, v, T.sys, 1, 1);
    }
    brk.draw(ctx, cam, dt, ph === 3 ? T.omni : T.sys); pts.draw(ctx, cam, dt, ph >= 2 ? T.nvn : T.sys);

    /* HUD */
    PB.label(ctx, PH[ph], 12, 22, omni ? T.omni : T.sys, 14);
    PB.label(ctx, F >= 0 ? FNAME[F] + ' - ' + FNOTE[F] : VNAME[v] + ' - ' + VNOTE[v], 12, 38, T.dim, 10);
    if (F >= 0) { const dd = aim ? dnow : S.d1; PB.label(ctx, 'SILHOUETTES ' + n + (F === 1 && aim ? '/' + nH : '') + ' - D = ' + Math.round(dd) + ' U', 12, 70, aim ? T.sys : T.text, 13); PB.meter(ctx, 12, 88, 140, dd / 260, T.sys, 'RANGE 260'); PB.label(ctx, 'PATH DAMAGE: ALL ENEMIES ON THE LINE. SILHOUETTES: NONE', 12, 112, T.dim, 10) }
    PB.label(ctx, aim ? 'AIM - CHRONO 0.5% - ' + n + ' SILHOUETTES' : ar < 0 ? (F >= 0 ? 'RELEASE - SLICE HITS EVERYTHING ON THE PATH' : 'RELEASE - DASH THROUGH SILHOUETTES') : 'ARRIVAL - R 85 - PUSH TO EDGE IN 0.25 S', 12, 52, aim ? T.sys : T.text, 10);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i === ph ? (ph === 3 ? T.omni : T.sys) : 'rgba(255,255,255,.12)'; ctx.fillRect(o.w - 12 - (4 - i) * 22, 14, 18, 3) }
    PB.label(ctx, 'DUMMIES ' + sw.count, o.w - 12, 34, T.dim, 10, 'right');
  };
}
const SO = { loop: LOOP, h: 440, slow: true };
PB.stage('w11-slc-1', make(0), SO);
PB.stage('w11-slc-2', make(1), SO);
PB.stage('w11-slc-3', make(2), SO);
PB.stage('w11-slc-4', make(0, 0), SO);
PB.stage('w11-slc-5', make(0, 1), SO);
PB.stage('w11-slc-6', make(0, 2), SO);
})();
