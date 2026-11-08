/* W5: final weapon ("?" slot, UNK). Two brainstorm options. All numbers PROVISIONAL placeholders. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, ease = PB.ease;
const PH = [['RANK 1', 1, 0, 0], ['RANK 10', 10, 1, 0], ['LEGENDARY', 10, 2, 0], ['MYTHIC', 10, 2, 1]]; // label, rank, tier (0 base, 1 ten, 2 legendary), mythic
const phase = (t, o) => PH[PB.tierOf(o, Math.min(3, Math.floor(t / 2.5)))]; // o.tierIndex >= 0 locks one tier (REPEAT box)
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
  const p = phase(t, o), rank = p[1], tier = p[2], myth = p[3], cam = camFor(o, R), sw = st.sw;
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
  const p = phase(t, o), rank = p[1], tier = p[2], myth = p[3], cam = camFor(o, R), sw = st.sw;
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

/* ============ ROUND 2 ============
   Both new options cost NVN per cast, counter no enemy family, and act on the whole swarm. NVN meter is display only. */
function nvnMeter(ctx, o, st, cost) { PB.meter(ctx, 12, o.h - 14, 110, st.nvn / 100, T.nvn, 'NVN ' + Math.round(st.nvn) + ' · COST ' + cost) }
function cycle(t) { const idx = Math.floor(t / 2.5); return [idx, t - idx * 2.5] } // idx counts 2.5 s casts; the tier comes from phase(t, o)

/* OPTION 3: EVENT FRONT (wavefront + expand). A charged pulse at the player sends a gravity-wave front across the field. */
function s3(t, dt, ctx, o) {
  const R = 250, st = o.state;
  if (!st.sw) { Object.assign(st, mkState(R, 38)); st.nvn = 100; st.fired = -1 }
  const p = phase(t, o), rank = p[1], tier = p[2], myth = p[3], cam = camFor(o, R), sw = st.sw, [idx, lt] = cycle(t);
  const harm = myth ? 4 : tier ? 3 : rank > 5 ? 3 : 1, gap = .22, rmax = 230 + rank * 3, spd = rmax / 1.25, w = 10 + rank;
  sw.update(dt, 0, 0, 38); refill(st, R, 20); ageTicks(st, dt); st.nvn = Math.min(100, st.nvn + 18 * dt);
  if (lt >= .6 && st.fired !== idx) { st.fired = idx; st.nvn = Math.max(0, st.nvn - 60) }
  const fl = lt - .6; // seconds since the front left the player
  if (fl > 0) for (let h = 0; h < harm; h++) {
    const r = (fl - h * gap) * spd; if (r < 0 || r > rmax) continue;
    for (let i = 0; i < sw.n; i++) { if (!sw.alive[i]) continue; const d = Math.hypot(sw.x[i], sw.y[i]); if (d < r && d > r - w) killAt(st, i) }
  }
  ctx.globalCompositeOperation = 'source-over';
  sw.draw(ctx, cam, { cap: 700 }); player(ctx, cam, 0, 0);
  const pl = PB.iso(cam, 0, 0, 5);
  if (lt < .6) { const u = lt / .6, r = (1 - u) * 60 + 6; PB.stamp(ctx, T.nvn, pl[0], pl[1], 10 + u * 22, .5 + u * .4); ctx.strokeStyle = T.nvn; ctx.lineWidth = 1.2; ctx.beginPath(); for (let q = 0; q < 3; q++) { const rr = r * (1 + q * .5); ctx.moveTo(pl[0] + rr * 1.2247 * cam.k, pl[1]); ctx.ellipse(pl[0], pl[1], rr * 1.2247 * cam.k, rr * .7071 * cam.k, 0, 0, TAU) } ctx.globalAlpha = .3 + u * .5; ctx.stroke(); ctx.globalAlpha = 1 }
  for (let pass = 0; pass < 2; pass++) { // passes 2 and 3: front body (with trailing echoes and spokes), front core
    ctx.beginPath(); let any = false;
    for (let h = 0; h < harm; h++) {
      const r = (fl - h * gap) * spd; if (fl < 0 || r < 0 || r > rmax) continue; any = true;
      const trail = pass === 0 ? 3 : 1;
      for (let e = 0; e < trail; e++) { const re = r - e * 9; if (re < 2) break; ctx.moveTo(pl[0] + re * 1.2247 * cam.k, pl[1]); ctx.ellipse(pl[0], pl[1], re * 1.2247 * cam.k, re * .7071 * cam.k, 0, 0, TAU) }
      if (tier >= 2 && pass === 0) for (let a = 0; a < 24; a++) { const an = a / 24 * TAU + h * .13, A = PB.iso(cam, Math.cos(an) * (r - 24), Math.sin(an) * (r - 24), 0), B = PB.iso(cam, Math.cos(an) * r, Math.sin(an) * r, 0); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]) }
    }
    if (!any) continue;
    const fade = 1 - Math.max(0, Math.min(1, (fl * spd - rmax * .8) / (rmax * .2 + 1)));
    if (pass === 0) { ctx.strokeStyle = T.sys; ctx.lineWidth = 6; ctx.globalAlpha = .2 * fade } else { ctx.strokeStyle = myth ? T.omni : T.lvl; ctx.lineWidth = 1.6; ctx.globalAlpha = .95 * fade }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  drawTicks(ctx, cam, st, tier ? T.lvl : T.sys);
  hud(ctx, o, p, st, 'EVENT FRONT · ' + harm + ' FRONT' + (harm > 1 ? 'S' : '') + ' · REACH ' + Math.round(rmax) + ' U'); nvnMeter(ctx, o, st, 60);
}

/* OPTION 4: HELIX BORE (helix + burrow). A drill head bores a straight tunnel through the swarm; counter-rotating strands wall it for a moment. */
function s4(t, dt, ctx, o) {
  const R = 250, st = o.state;
  if (!st.sw) { Object.assign(st, mkState(R, 38)); st.nvn = 100; st.fired = -1 }
  const p = phase(t, o), rank = p[1], tier = p[2], myth = p[3], cam = camFor(o, R), sw = st.sw, [idx, lt] = cycle(t);
  const nb = tier ? 3 : rank > 5 ? 2 : 1, strands = myth ? 5 : tier ? 4 : rank > 5 ? 3 : 2, L = 300 + rank * 8 + tier * 20, rho = 8 + rank * .8 + tier * 2, tube = rho + 5;
  sw.update(dt, 0, 0, 38); refill(st, R, 20); ageTicks(st, dt); st.nvn = Math.min(100, st.nvn + 18 * dt);
  const key = idx; if (lt >= .5 && st.fired !== key) { st.fired = key; st.nvn = Math.max(0, st.nvn - 50) }
  const fl = lt - .5, head = fl < 0 ? 0 : Math.min(L, fl / .35 * L), live = fl >= 0 && fl < 1.4, fade = fl < 0 ? 1 : Math.max(0, 1 - Math.max(0, fl - .9) / .5);
  const a0 = .7 + (idx) * 1.7, ang = b => a0 + (b === 0 ? 0 : b === 1 ? 2.1 : -2.1);
  if (live) for (let b = 0; b < nb; b++) { // kill: anything inside the tube up to the head
    const ux = Math.cos(ang(b)), uy = Math.sin(ang(b));
    for (let i = 0; i < sw.n; i++) { if (!sw.alive[i]) continue; const al = sw.x[i] * ux + sw.y[i] * uy; if (al < 0 || al > head) continue; const pe = -sw.x[i] * uy + sw.y[i] * ux; if (pe * pe < tube * tube) killAt(st, i) }
  }
  ctx.globalCompositeOperation = 'source-over';
  sw.draw(ctx, cam, { cap: 700 }); player(ctx, cam, 0, 0);
  const pl = PB.iso(cam, 0, 0, 5);
  if (lt < .5) { const u = lt / .5; PB.stamp(ctx, T.nvn, pl[0], pl[1], 8 + u * 18, .4 + u * .5) }
  const N = 20;
  for (let pass = 0; pass < 2; pass++) { // passes 2 and 3: strands body, strands core (+ cage rings and axis at legendary / mythic)
    if (!live || fade <= 0) break; ctx.beginPath();
    for (let b = 0; b < nb; b++) {
      const ux = Math.cos(ang(b)), uy = Math.sin(ang(b)), nx = -uy, ny = ux;
      for (let s = 0; s < strands; s++) {
        const ph0 = s / strands * TAU, dir = (s & 1) && tier ? -1 : 1;
        for (let i = 0; i <= N; i++) {
          const al = i / N * head, ph = ph0 + dir * (al * .09 - t * 9), off = Math.cos(ph) * rho, z = Math.sin(ph) * rho * .8 + 5, sc = PB.iso(cam, ux * al + nx * off, uy * al + ny * off, z);
          i ? ctx.lineTo(sc[0], sc[1]) : ctx.moveTo(sc[0], sc[1]);
        }
      }
      if (tier >= 2 && pass === 0) for (let c = 1; c * 40 < head; c++) { const al = c * 40; for (let q = 0; q <= 10; q++) { const ph = q / 10 * TAU, sc = PB.iso(cam, ux * al - uy * Math.cos(ph) * rho * 1.4, uy * al + ux * Math.cos(ph) * rho * 1.4, Math.sin(ph) * rho * 1.1 + 5); q ? ctx.lineTo(sc[0], sc[1]) : ctx.moveTo(sc[0], sc[1]) } }
      if (myth && pass === 1) { const A = PB.iso(cam, 0, 0, 5), B = PB.iso(cam, ux * head, uy * head, 5); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]) }
    }
    if (pass === 0) { ctx.strokeStyle = T.sys; ctx.lineWidth = 3.5; ctx.globalAlpha = .3 * fade } else { ctx.strokeStyle = myth ? T.omni : T.lvl; ctx.lineWidth = 1.2; ctx.globalAlpha = .95 * fade }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (live && head > 0) for (let b = 0; b < nb; b++) { const sc = PB.iso(cam, Math.cos(ang(b)) * head, Math.sin(ang(b)) * head, 5); PB.stamp(ctx, T.nvn, sc[0], sc[1], 14, .9 * fade); PB.stamp(ctx, myth ? T.omni : T.sys, sc[0], sc[1], 8, .9 * fade) }
  drawTicks(ctx, cam, st, tier ? T.lvl : T.sys);
  hud(ctx, o, p, st, 'HELIX BORE · ' + nb + ' BORE' + (nb > 1 ? 'S' : '') + ' · ' + strands + ' STRANDS · LENGTH ' + Math.round(L) + ' U'); nvnMeter(ctx, o, st, 50);
}

/* OPTION 5: CONSTELLATION (star + lock). The weapon marks bodies across the swarm, links them into a chart, then closes it: every marked body dies in the same instant. */
function s5(t, dt, ctx, o) {
  const R = 250, st = o.state;
  if (!st.sw) { Object.assign(st, mkState(R, 38)); st.nvn = 100; st.key = -1; st.mk = new Int16Array(32); st.mn = 0; st.flag = new Uint8Array(1400); st.mx = new Float32Array(32); st.my = new Float32Array(32); st.closed = false; st.ct = 0 }
  const p = phase(t, o), rank = p[1], tier = p[2], myth = p[3], cam = camFor(o, R), sw = st.sw, [idx, lt] = cycle(t);
  const N = myth ? 30 : tier ? 22 : Math.round(6 + (rank - 1) * .9), nei = myth ? 18 : tier ? 10 : 0;
  sw.update(dt, 0, 0, 38); refill(st, R, 20); ageTicks(st, dt); st.nvn = Math.min(100, st.nvn + 18 * dt);
  const key = idx;
  if (st.key !== key) { st.key = key; st.flag.fill(0); st.mn = 0; st.closed = false; st.nvn = Math.max(0, st.nvn - 45) }
  if (!st.closed) {
    const want = Math.min(N, Math.floor(Math.max(0, lt - .15) / .8 * N));
    for (let tries = 0; st.mn < want && tries < 24; tries++) { const i = Math.floor(st.rng() * sw.n); if (sw.alive[i] && !st.flag[i] && Math.hypot(sw.x[i], sw.y[i]) < 230) { st.flag[i] = 1; st.mk[st.mn++] = i } }
    for (let q = 0; q < st.mn; q++) { const i = st.mk[q]; if (!sw.alive[i]) continue; st.mx[q] = sw.x[i]; st.my[q] = sw.y[i] }
    if (lt >= 1.1 && st.mn) {
      st.closed = true; st.ct = t;
      for (let q = 0; q < st.mn; q++) { const i = st.mk[q], x = st.mx[q], y = st.my[q]; if (sw.alive[i]) killAt(st, i);
        if (nei) for (let j = 0; j < sw.n; j++) if (sw.alive[j] && (sw.x[j] - x) ** 2 + (sw.y[j] - y) ** 2 < nei * nei) killAt(st, j) }
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  sw.draw(ctx, cam, { cap: 700 }); player(ctx, cam, 0, 0);
  const fl = st.closed ? Math.max(0, 1 - (t - st.ct) / .45) : 1, pl = PB.iso(cam, 0, 0, 5);
  for (let pass = 0; pass < 2 && st.mn > 0 && fl > 0; pass++) { // passes 2 and 3: chart links, then core links and stars
    ctx.beginPath();
    for (let q = 0; q < st.mn; q++) {
      const A = PB.iso(cam, st.mx[q], st.my[q], 6);
      if (q === 0) { if (!st.closed) { ctx.moveTo(pl[0], pl[1]); ctx.lineTo(A[0], A[1]) } }
      else { let b1 = -1, b2 = -1, d1 = 1e9, d2 = 1e9;
        for (let r = 0; r < q; r++) { const d = (st.mx[r] - st.mx[q]) ** 2 + (st.my[r] - st.my[q]) ** 2; if (d < d1) { d2 = d1; b2 = b1; d1 = d; b1 = r } else if (d < d2) { d2 = d; b2 = r } }
        const B = PB.iso(cam, st.mx[b1], st.my[b1], 6); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]);
        if (tier >= 2 && b2 >= 0) { const C = PB.iso(cam, st.mx[b2], st.my[b2], 6); ctx.moveTo(A[0], A[1]); ctx.lineTo(C[0], C[1]) } }
      if (pass === 1) { const L = 6; ctx.moveTo(A[0], A[1] - L); ctx.lineTo(A[0] + L * .3, A[1] - L * .3); ctx.lineTo(A[0] + L, A[1]); ctx.lineTo(A[0] + L * .3, A[1] + L * .3); ctx.lineTo(A[0], A[1] + L); ctx.lineTo(A[0] - L * .3, A[1] + L * .3); ctx.lineTo(A[0] - L, A[1]); ctx.lineTo(A[0] - L * .3, A[1] - L * .3); ctx.closePath() }
    }
    if (pass === 0) { ctx.strokeStyle = T.sys; ctx.lineWidth = st.closed ? 5 : 2.5; ctx.globalAlpha = (st.closed ? .35 : .22) * fl } else { ctx.strokeStyle = st.closed || myth ? (myth ? T.omni : T.lvl) : T.sys; ctx.lineWidth = st.closed ? 1.8 : 1; ctx.globalAlpha = .9 * fl }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (!st.closed) for (let q = 0; q < st.mn; q++) { const s2 = PB.iso(cam, st.mx[q], st.my[q], 6); PB.stamp(ctx, T.nvn, s2[0], s2[1], 8, .7) }
  drawTicks(ctx, cam, st, tier ? T.lvl : T.sys);
  hud(ctx, o, p, st, 'CONSTELLATION · ' + N + ' MARKS · CLOSE AT 1.1 S'); nvnMeter(ctx, o, st, 45);
}

PB.stage('w5-fw-1', s1, { loop: 10, h: 380 });
PB.stage('w5-fw-2', s2, { loop: 10, h: 380 });
PB.stage('w5-fw-3', s3, { loop: 10, h: 380 });
PB.stage('w5-fw-4', s4, { loop: 10, h: 380 });
PB.stage('w5-fw-5', s5, { loop: 10, h: 380 });
})();
