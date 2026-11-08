/* W5: final weapon ("?" slot, UNK). Two brainstorm options. All numbers PROVISIONAL placeholders. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, ease = PB.ease;
const PH = [['RANK 1', 1, 0, 0], ['RANK 10', 10, 1, 0], ['LEGENDARY', 10, 2, 0], ['MYTHIC', 10, 2, 1]]; // label, rank, tier (0 base, 1 ten, 2 legendary), mythic
const phase = t => PH[Math.min(3, Math.floor(t / 2.5))];
const camFor = (o, R) => PB.cam(o, Math.min(o.w * .44 / (1.2247 * R), (o.h - 36) * .5 / (.7071 * R)), 0, 8);

/* shared: swarm refill (killed dummies re-enter at the field edge) and kill ticks (pool, cap 180 = engine particle budget) */
function mkState(R, speed) {
  return {
    sw: new PB.Swarm(1400, { radius: R, inner: 30, speed, seed: 11 }), cur: 0, kills: 0, rng: PB.rng(5),
    tk: new Float32Array(180 * 3), tn: 0, // x, y, life
  };
}
function refill(st, R, per) {
  const sw = st.sw; if (sw.count > sw.n * .86) return;
  for (let s = 0, c = 0; s < sw.n && c < per; s++) {
    const i = st.cur = (st.cur + 1) % sw.n; if (sw.alive[i]) continue;
    const a = st.rng() * TAU; sw.x[i] = Math.cos(a) * R; sw.y[i] = Math.sin(a) * R; sw.alive[i] = 1; sw.count++; c++;
  }
}
function tick(st, x, y) { if (st.tn < 180) { const j = st.tn++ * 3; st.tk[j] = x; st.tk[j + 1] = y; st.tk[j + 2] = .32 } }
function killAt(st, i) { st.sw.kill(i); st.kills++; tick(st, st.sw.x[i], st.sw.y[i]) }
function ageTicks(st, dt) { for (let j = 0; j < st.tn;) { const b = j * 3; st.tk[b + 2] -= dt; if (st.tk[b + 2] <= 0) { const l = --st.tn * 3; st.tk[b] = st.tk[l]; st.tk[b + 1] = st.tk[l + 1]; st.tk[b + 2] = st.tk[l + 2] } else j++ } }
function drawTicks(ctx, cam, st, color) { // draw pass 4: kill ticks, one batched stroke
  if (!st.tn) return; ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.beginPath();
  for (let j = 0; j < st.tn; j++) { const b = j * 3, f = st.tk[b + 2] / .32, s = PB.iso(cam, st.tk[b], st.tk[b + 1], 4 + (1 - f) * 12), L = 3 + (1 - f) * 6; ctx.moveTo(s[0] - L, s[1]); ctx.lineTo(s[0] + L, s[1]); ctx.moveTo(s[0], s[1] - L * .6); ctx.lineTo(s[0], s[1] + L * .6) }
  ctx.globalAlpha = .85; ctx.stroke(); ctx.globalAlpha = 1;
}
function hud(ctx, o, p, st, sub) {
  PB.label(ctx, p[0], 12, 20, p[3] ? T.omni : p[2] === 2 ? T.lvl : T.sys, 13);
  PB.label(ctx, sub, 12, 36, T.dim, 10);
  PB.label(ctx, 'KILLS ' + st.kills + ' · LIVE ' + st.sw.count, o.w - 12, 20, T.dim, 10, 'right');
  PB.label(ctx, 'PROVISIONAL NUMBERS', o.w - 12, 36, T.dim, 9, 'right');
}
function player(ctx, cam, x, y) {
  const s = PB.iso(cam, x, y, 5); PB.stamp(ctx, T.sys, s[0], s[1], 16, .5);
  ctx.strokeStyle = T.sys; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(s[0], s[1] - 7); ctx.lineTo(s[0] + 6, s[1]); ctx.lineTo(s[0], s[1] + 6); ctx.lineTo(s[0] - 6, s[1]); ctx.closePath(); ctx.stroke();
}

/* ============ OPTION 1: STITCH (tether + stitch) ============
   Pins land in a zigzag chain at mid range, a filament arms between them, then the chain zips shut and cuts
   everything it sweeps. A body that crosses the armed filament (a Stalker dash) triggers the zip early. */
const NN = 4, NP = 8;
function s1(t, dt, ctx, o) {
  const R = 250, st = o.state;
  if (!st.sw) { Object.assign(st, mkState(R, 38)); st.nx = new Float32Array(NN * NP); st.ny = new Float32Array(NN * NP); st.fx = new Float32Array(NN * NP); st.fy = new Float32Array(NN * NP);
    st.cx = new Float32Array(NN * NP); st.cy = new Float32Array(NN * NP); st.np = new Uint8Array(NN); st.ph = new Uint8Array(NN); st.pt = new Float32Array(NN); st.nxt = 0.3; st.ang = 0; st.tr = new Float32Array(1) }
  const p = phase(t), rank = p[1], tier = p[2], myth = p[3], cam = camFor(o, R), sw = st.sw;
  const npins = Math.min(NP, 3 + Math.ceil(rank / 2)), cadence = 1.15 - rank * .06;
  sw.update(dt, 0, 0, 38); refill(st, R, 20); ageTicks(st, dt);
  if (t >= st.nxt) { // spawn a net
    let k = -1; for (let q = 0; q < NN; q++) if (!st.np[q]) { k = q; break } 
    st.nxt = t + cadence; if (k >= 0) {
      const a = st.ang += 2.4, d = 105, ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux, L = 36 + 20 * npins;
      st.np[k] = npins; st.ph[k] = 1; st.pt[k] = t;
      for (let i = 0; i < npins; i++) { const f = i / (npins - 1) - .5, z = (i & 1 ? 1 : -1) * 20, b = k * NP + i;
        st.nx[b] = ux * (d + z) + vx * f * L; st.ny[b] = uy * (d + z) + vy * f * L;
        st.fx[b] = ux * d + vx * f * L * .55; st.fy[b] = uy * d + vy * f * L * .55 }
    }
  }
  // update nets
  for (let k = 0; k < NN; k++) {
    if (!st.np[k]) continue; const n = st.np[k], age = t - st.pt[k], b0 = k * NP;
    let u = 0;
    if (st.ph[k] === 1) { u = ease.out(age / .3); for (let i = 0; i < n; i++) { st.cx[b0 + i] = st.nx[b0 + i] * u; st.cy[b0 + i] = st.ny[b0 + i] * u } if (age > .3) { st.ph[k] = 2; st.pt[k] = t } }
    else if (st.ph[k] === 2) for (let i = 0; i < n; i++) { st.cx[b0 + i] = st.nx[b0 + i]; st.cy[b0 + i] = st.ny[b0 + i] }
    else if (st.ph[k] === 3) { u = ease.inOut(age / .36); for (let i = 0; i < n; i++) { st.cx[b0 + i] = st.nx[b0 + i] + (st.fx[b0 + i] - st.nx[b0 + i]) * u; st.cy[b0 + i] = st.ny[b0 + i] + (st.fy[b0 + i] - st.ny[b0 + i]) * u } if (age > .36) { st.ph[k] = 0; st.np[k] = 0; continue } }
    if (st.ph[k] === 2 && age > .5) { st.ph[k] = 3; st.pt[k] = t }
    if (st.ph[k] >= 2) { // sweep test: armed filament trips on touch, zipping filament kills
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const x = st.cx[b0 + i], y = st.cy[b0 + i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
      const w = st.ph[k] === 3 ? 8 + rank * .5 : 4, w2 = w * w; x0 -= w; x1 += w; y0 -= w; y1 += w;
      for (let i = 0; i < sw.n; i++) {
        if (!sw.alive[i]) continue; const ex = sw.x[i], ey = sw.y[i]; if (ex < x0 || ex > x1 || ey < y0 || ey > y1) continue;
        let hit = false;
        for (let a = 0; a < n - 1 && !hit; a++) for (let step = 1; step <= (myth ? 3 : tier === 2 ? 2 : 1); step++) { const c = a + step; if (c >= n) break; if (step === 3 && (a & 1)) continue;
          const ax = st.cx[b0 + a], ay = st.cy[b0 + a], bx = st.cx[b0 + c] - ax, by = st.cy[b0 + c] - ay, l2 = bx * bx + by * by || 1;
          let q = ((ex - ax) * bx + (ey - ay) * by) / l2; q = q < 0 ? 0 : q > 1 ? 1 : q; const dx = ex - ax - bx * q, dy = ey - ay - by * q; if (dx * dx + dy * dy < w2) { hit = true; break } }
        if (!hit) continue;
        if (st.ph[k] === 2) { st.ph[k] = 3; st.pt[k] = t } else killAt(st, i);
      }
    }
  }
  // ----- draw -----
  ctx.globalCompositeOperation = 'source-over';
  sw.draw(ctx, cam, { cap: 700 }); // swarm blits
  player(ctx, cam, 0, 0);
  const body = myth ? PB.mix(T.sys, T.omni, .5) : T.sys;
  for (let pass = 0; pass < 2; pass++) { // draw passes 2 and 3: filament body, filament core
    ctx.lineCap = 'round';
    for (let k = 0; k < NN; k++) {
      if (!st.np[k]) continue; const n = st.np[k], b0 = k * NP, zip = st.ph[k] === 3, armed = st.ph[k] === 2;
      ctx.beginPath();
      for (let a = 0; a < n - 1; a++) for (let step = 1; step <= (myth ? 3 : tier === 2 ? 2 : 1); step++) { const c = a + step; if (c >= n) break; if (step === 3 && (a & 1)) continue;
        const A = PB.iso(cam, st.cx[b0 + a], st.cy[b0 + a], 4), B = PB.iso(cam, st.cx[b0 + c], st.cy[b0 + c], 4); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]) }
      if (pass === 0) { ctx.strokeStyle = T.sys; ctx.lineWidth = zip ? 5 : 2.5; ctx.globalAlpha = zip ? .35 : armed ? .22 : .12 }
      else { ctx.strokeStyle = zip ? (myth ? T.omni : T.lvl) : body; ctx.lineWidth = zip ? 1.8 : 1; ctx.globalAlpha = zip ? 1 : .7 }
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  for (let k = 0; k < NN; k++) { // pins: glints (blits only)
    if (!st.np[k]) continue; const b0 = k * NP;
    for (let i = 0; i < st.np[k]; i++) { const s = PB.iso(cam, st.cx[b0 + i], st.cy[b0 + i], 4); PB.stamp(ctx, T.nvn, s[0], s[1], 9, .8); PB.stamp(ctx, myth ? T.omni : T.sys, s[0], s[1], 5, .8) }
  }
  drawTicks(ctx, cam, st, tier ? T.lvl : T.sys); // draw pass 4
  hud(ctx, o, p, st, 'STITCH · ' + npins + ' PINS · CADENCE ' + cadence.toFixed(2) + ' S');
}

/* ============ OPTION 2: WAKE GLYPHS (glyph + ripple) ============
   Moving drops dormant glyphs behind the player. An enemy stepping on an armed glyph sets it off; the pulse
   ripples to every dormant glyph in chain range, each firing a short delayed cutting ring. */
const NG = 24, NR = 40;
function s2(t, dt, ctx, o) {
  const R = 250, st = o.state;
  if (!st.sw) { Object.assign(st, mkState(R, 46)); st.gx = new Float32Array(NG); st.gy = new Float32Array(NG); st.gt = new Float32Array(NG); st.gs = new Uint8Array(NG); st.gd = new Float32Array(NG); st.gn = 0; st.gi = 0;
    st.rx = new Float32Array(NR); st.ry = new Float32Array(NR); st.rt = new Float32Array(NR); st.rR = new Float32Array(NR); st.rs = new Uint8Array(NR); st.lx = 80; st.ly = 0; st.px = 80; st.py = 0 }
  const p = phase(t), rank = p[1], tier = p[2], myth = p[3], cam = camFor(o, R), sw = st.sw;
  const cap = myth ? 22 : tier === 2 ? 18 : 6 + rank, life = 5 + rank * .3, chainR = (myth ? 120 : 40 + rank * 5), cutR = 28 + rank * 1.6 + tier * 4 + myth * 6;
  const a = t * .75; st.px = Math.cos(a) * 80; st.py = Math.sin(a) * 80;
  sw.update(dt, st.px, st.py, 46); refill(st, R, 20); ageTicks(st, dt);
  if ((st.px - st.lx) ** 2 + (st.py - st.ly) ** 2 > 24 * 24) { // drop a glyph (ring buffer)
    const i = st.gi = (st.gi + 1) % cap; st.gx[i] = st.lx = st.px; st.gy[i] = st.ly = st.py; st.gt[i] = t; st.gs[i] = 1; st.gn = Math.max(st.gn, i + 1);
  }
  const addRipple = (x, y, delay, rr) => { for (let j = 0; j < NR; j++) if (!st.rs[j]) { st.rs[j] = 1; st.rx[j] = x; st.ry[j] = y; st.rt[j] = t + delay; st.rR[j] = rr; return } };
  for (let i = 0; i < NG; i++) {
    const s = st.gs[i]; if (!s) continue;
    if (s === 1) { // dormant: expires, arms after .4 s, trips on contact
      if (t - st.gt[i] > life) { st.gs[i] = 0; continue }
      if (t - st.gt[i] > .4) { const e = sw.nearest(st.gx[i], st.gy[i], 14); if (e >= 0) { st.gs[i] = 2; st.gd[i] = t + .05 } }
    } else if (s === 2 && t >= st.gd[i]) { // detonate: ripple out, chain to dormant neighbours
      st.gs[i] = 0; addRipple(st.gx[i], st.gy[i], 0, cutR); if (rank >= 6 || tier) addRipple(st.gx[i], st.gy[i], .2, cutR * .7);
      for (let q = 0; q < NG; q++) if (st.gs[q] === 1) { const d = Math.hypot(st.gx[q] - st.gx[i], st.gy[q] - st.gy[i]); if (d < chainR) { st.gs[q] = 2; st.gd[q] = t + .09 + d / 420 } }
    }
  }
  for (let j = 0; j < NR; j++) { // ripple fronts cut everything they pass
    if (!st.rs[j]) continue; const age = t - st.rt[j]; if (age < 0) continue; if (age > .38) { st.rs[j] = 0; continue }
    const r = st.rR[j] * ease.out(age / .34), r2 = r * r;
    for (let i = 0; i < sw.n; i++) { if (!sw.alive[i]) continue; const dx = sw.x[i] - st.rx[j], dy = sw.y[i] - st.ry[j]; if (dx * dx + dy * dy < r2) killAt(st, i) }
  }
  // ----- draw -----
  ctx.globalCompositeOperation = 'source-over';
  sw.draw(ctx, cam, { cap: 700 }); // swarm blits
  player(ctx, cam, st.px, st.py);
  // draw pass 2: glyph outlines (dormant dim, armed bright); legendary adds a nested second layer and a thread
  ctx.lineWidth = 1.2; ctx.strokeStyle = myth ? T.omni : T.sys; ctx.beginPath();
  let prev = -1;
  for (let i = 0; i < NG; i++) {
    if (!st.gs[i]) continue; const arm = Math.min(1, (t - st.gt[i]) / .4), r = 5 + (st.gs[i] === 2 ? 3 : 0), s = PB.iso(cam, st.gx[i], st.gy[i], 1);
    const rx = r * 1.22 * cam.k * 1.6, ry = r * .71 * cam.k * 1.6;
    ctx.moveTo(s[0], s[1] - ry); ctx.lineTo(s[0] + rx, s[1]); ctx.lineTo(s[0], s[1] + ry); ctx.lineTo(s[0] - rx, s[1]); ctx.closePath();
    ctx.moveTo(s[0] - rx * .5, s[1]); ctx.lineTo(s[0] + rx * .5, s[1]);
    if (tier === 2) { ctx.moveTo(s[0], s[1] - ry * 1.9); ctx.lineTo(s[0] + rx * 1.9, s[1]); ctx.lineTo(s[0], s[1] + ry * 1.9); ctx.lineTo(s[0] - rx * 1.9, s[1]); ctx.closePath() }
    if (tier === 2 && prev >= 0 && st.gs[prev] === 1) { const q = PB.iso(cam, st.gx[prev], st.gy[prev], 1); ctx.moveTo(q[0], q[1]); ctx.lineTo(s[0], s[1]) }
    prev = i; if (arm < 1 && st.gs[i] === 1) { /* dormant glyphs fade in while arming; alpha is batched */ }
  }
  ctx.globalAlpha = .75; ctx.stroke(); ctx.globalAlpha = 1;
  for (let i = 0; i < NG; i++) if (st.gs[i] === 2) { const s = PB.iso(cam, st.gx[i], st.gy[i], 1); PB.stamp(ctx, T.nvn, s[0], s[1], 12, .9); PB.stamp(ctx, myth ? T.omni : T.sys, s[0], s[1], 7, .9) }
  for (let pass = 0; pass < 2; pass++) { // draw passes 3 and 4: ripple body and ripple core
    ctx.beginPath(); let any = false;
    for (let j = 0; j < NR; j++) { if (!st.rs[j]) continue; const age = t - st.rt[j]; if (age < 0) continue; any = true; const r = st.rR[j] * ease.out(age / .34); const s = PB.iso(cam, st.rx[j], st.ry[j], 1); ctx.moveTo(s[0] + r * 1.2247 * cam.k, s[1]); ctx.ellipse(s[0], s[1], Math.max(.1, r * 1.2247 * cam.k), Math.max(.1, r * .7071 * cam.k), 0, 0, TAU) }
    if (!any) continue;
    if (pass === 0) { ctx.strokeStyle = T.sys; ctx.lineWidth = 4; ctx.globalAlpha = .28 } else { ctx.strokeStyle = myth ? T.omni : T.lvl; ctx.lineWidth = 1.3; ctx.globalAlpha = .95 }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  drawTicks(ctx, cam, st, tier ? T.lvl : T.sys);
  hud(ctx, o, p, st, 'WAKE GLYPHS · CAP ' + cap + ' · CHAIN ' + chainR + ' U');
}

PB.stage('w5-fw-1', s1, { loop: 10, h: 380 });
PB.stage('w5-fw-2', s2, { loop: 10, h: 380 });
})();
