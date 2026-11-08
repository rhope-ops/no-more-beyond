/* W9: WEAVER A/B and WATCHER A/B (boss art, prefixed primitives, Consumption stages). Proposals only. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, D2R = Math.PI / 180, ISO = PB.iso;

/* ---------- drawing helpers (iso, world units; all strokes batched per colour) ---------- */
const poly = (ctx, cam, x, y, z, pts) => { for (let i = 0; i < pts.length; i++) { const s = ISO(cam, x + pts[i][0], y + pts[i][1], z); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]) } ctx.closePath() };
const ellipseAt = (ctx, cam, x, y, z, r, a0 = 0, a1 = TAU) => { const s = ISO(cam, x, y, z); ctx.moveTo(s[0] + Math.cos(a0) * r * 1.2247 * cam.k, s[1] + Math.sin(a0) * r * .7071 * cam.k); ctx.ellipse(s[0], s[1], r * 1.2247 * cam.k, r * .7071 * cam.k, 0, a0, a1) };
const shadow = (ctx, cam, x, y, r) => { const s = ISO(cam, x, y, 0); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(s[0], s[1], r * 1.22 * cam.k, r * .71 * cam.k, 0, 0, TAU); ctx.fill() };
const ticks = (ctx, cam, x, y, z, r, n, a0, len) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, s = ISO(cam, x + Math.cos(a) * r, y + Math.sin(a) * r, z), e = ISO(cam, x + Math.cos(a) * (r + len), y + Math.sin(a) * (r + len), z); ctx.moveTo(s[0], s[1]); ctx.lineTo(e[0], e[1]) } };
const eyes = (ctx, cam, x, y, z, pts) => { ctx.fillStyle = T.danger; ctx.beginPath(); const h = Math.max(2, 3.2 * cam.k); for (const p of pts) { const s = ISO(cam, x + p[0], y + p[1], z); ctx.moveTo(s[0], s[1] - h); ctx.lineTo(s[0] + h * .5, s[1]); ctx.lineTo(s[0], s[1] + h); ctx.lineTo(s[0] - h * .5, s[1]) } ctx.fill() };
function overlay(ctx, cam, x, y, t, o, wz, wy, wr) {
  const w = ISO(cam, x, y + wy, wz);
  if (o.window) { PB.stamp(ctx, T.omni, w[0], w[1], 22 * cam.k + 6, .55); ctx.fillStyle = T.omni; ctx.beginPath(); ctx.arc(w[0], w[1], Math.max(2, wr * .45 * cam.k), 0, TAU); ctx.fill() }
  if (o.consume) {   // NVN charge: arc band around the hull plus a core glow; drained look = purple, never red
    const c = o.charge || 0, b = ISO(cam, x, y, 30);
    PB.stamp(ctx, T.nvn, b[0], b[1] - 6 * cam.k, (24 + 46 * c) * cam.k * 1.2, .18 + .5 * c);
    ctx.strokeStyle = T.nvn; ctx.lineWidth = 2; ctx.beginPath(); ellipseAt(ctx, cam, x, y, 6, 40, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(.001, c)); ctx.stroke();
  }
}

/* ---------- WEAVER: wide loom hull, two comb arms with tines, hanging spindle at the front ---------- */
const HEX = []; for (let i = 0; i < 6; i++) HEX.push([Math.cos(i / 6 * TAU) * 20, Math.sin(i / 6 * TAU) * 20]);
const HEX2 = HEX.map(p => [p[0] * .6, p[1] * .6]);
PB.bossArt.WEAVER = (ctx, cam, x, y, t, o = {}) => {
  const B = o.version === 'B', k = cam.k;
  shadow(ctx, cam, x, y, 46);
  ctx.lineJoin = 'miter'; ctx.lineWidth = 1.3; ctx.strokeStyle = PB.rgba(T.bone, .35);
  ctx.beginPath(); for (let i = 0; i < 6; i += 1) { const a = ISO(cam, x + HEX[i][0], y + HEX[i][1], 16), b = ISO(cam, x + HEX[i][0], y + HEX[i][1], 0); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]) } ctx.stroke();
  // comb arms (bars) and tines
  ctx.fillStyle = T.obsidianLit; ctx.strokeStyle = T.bone; ctx.lineWidth = 1.4;
  for (const sg of [-1, 1]) { ctx.beginPath(); poly(ctx, cam, x, y, 16, [[sg * 18, -3.5], [sg * 56, -2], [sg * 56, 3], [sg * 18, 3.5]]); ctx.fill(); ctx.stroke() }
  const n = B ? 7 : 5; ctx.beginPath();
  for (const sg of [-1, 1]) for (let i = 0; i < n; i++) { const px = sg * (26 + i * (28 / (n - 1))), a = ISO(cam, x + px, y + 3, 16), b = ISO(cam, x + px, y + (B ? 17 : 14), 16); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]) }
  ctx.stroke();
  // hull
  ctx.fillStyle = T.obsidian; ctx.strokeStyle = T.bone; ctx.lineWidth = 1.6; ctx.beginPath(); poly(ctx, cam, x, y, 16, HEX); ctx.fill(); ctx.stroke();
  ctx.fillStyle = T.obsidianLit; ctx.strokeStyle = PB.rgba(T.omni, .75); ctx.lineWidth = 1.1; ctx.beginPath(); poly(ctx, cam, x, y, 22, HEX2); ctx.fill(); ctx.stroke();
  // spindle (weak point housing: shuttle bay) with its thread
  ctx.fillStyle = T.obsidianHi; ctx.strokeStyle = T.bone; ctx.lineWidth = 1.3; ctx.beginPath(); poly(ctx, cam, x, y, 12, [[0, 27], [6, 18], [0, 9], [-6, 18]]); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = B ? T.nvn : PB.rgba(T.omni, .8); ctx.lineWidth = 1; ctx.beginPath(); const a = ISO(cam, x, y + 18, 16), b = ISO(cam, x, y + 18, 2); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  // tick ring (rotates; B counter-rotates and has more ticks) and omni outer accent
  ctx.strokeStyle = PB.rgba(T.violet, .85); ctx.lineWidth = 1; ctx.beginPath(); ticks(ctx, cam, x, y, 16, 27, B ? 16 : 12, (B ? -.45 : .45) * t, 3.2); ctx.stroke();
  ctx.strokeStyle = PB.rgba(T.omni, .5); ctx.lineWidth = 1.2; ctx.beginPath();
  if (B) { for (let i = 0; i < 2; i++) ellipseAt(ctx, cam, x, y, 16, 62, t * .25 + i * Math.PI, t * .25 + i * Math.PI + 2.4) } else ellipseAt(ctx, cam, x, y, 16, 62);
  ctx.stroke();
  eyes(ctx, cam, x, y, 22, B ? [[0, 8], [-6, 13], [6, 13]] : [[-7, 11], [0, 13], [7, 11]]);
  overlay(ctx, cam, x, y, t, o, 12, 18, 10);
};

/* ---------- WATCHER: tower with a front iris, a rotating scan blade and three satellite pylons ---------- */
const OCT = []; for (let i = 0; i < 8; i++) OCT.push([Math.cos((i + .5) / 8 * TAU) * 22, Math.sin((i + .5) / 8 * TAU) * 22]);
const OCT2 = OCT.map(p => [p[0] * .7, p[1] * .7]), OCT3 = OCT.map(p => [p[0] * .4, p[1] * .4]);
PB.bossArt.WATCHER = (ctx, cam, x, y, t, o = {}) => {
  const B = o.version === 'B', k = cam.k;
  shadow(ctx, cam, x, y, 44);
  ctx.lineJoin = 'miter';
  ctx.strokeStyle = PB.rgba(T.violet, .4); ctx.lineWidth = 1.2; ctx.beginPath();
  for (let i = 0; i < 8; i += 2) { const a = ISO(cam, x + OCT[i][0], y + OCT[i][1], 8), b = ISO(cam, x + OCT2[i][0], y + OCT2[i][1], 26); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]) } ctx.stroke();
  // satellite pylons (three small sensor diamonds on stalks)
  for (let i = 0; i < 3; i++) { const an = Math.PI * .5 + (i - 1) * 2.1 + .0, px = Math.cos(an) * 42, py = Math.sin(an) * 42; ctx.fillStyle = T.obsidianHi; ctx.strokeStyle = T.violet; ctx.lineWidth = 1.1; ctx.beginPath(); const s0 = ISO(cam, x + px, y + py, 0), s1 = ISO(cam, x + px, y + py, 14); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s1[0], s1[1] - 4 * k); ctx.lineTo(s1[0] + 2.6 * k, s1[1]); ctx.lineTo(s1[0], s1[1] + 4 * k); ctx.lineTo(s1[0] - 2.6 * k, s1[1]); ctx.closePath(); ctx.fill(); ctx.stroke() }
  // plinth, housing, cap
  ctx.fillStyle = T.obsidian; ctx.strokeStyle = T.violet; ctx.lineWidth = 1.6; ctx.beginPath(); poly(ctx, cam, x, y, 8, OCT); ctx.fill(); ctx.stroke();
  ctx.fillStyle = T.obsidianLit; ctx.strokeStyle = PB.rgba(T.violet, .9); ctx.lineWidth = 1.4; ctx.beginPath(); poly(ctx, cam, x, y, 26, OCT2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = T.obsidianHi; ctx.strokeStyle = PB.rgba(T.omni, .7); ctx.lineWidth = 1.1; ctx.beginPath(); poly(ctx, cam, x, y, 34, OCT3); ctx.fill(); ctx.stroke();
  // scan blade(s)
  const ba = t * (B ? -.9 : .9); ctx.fillStyle = T.obsidianHi; ctx.strokeStyle = PB.rgba(T.omni, .8); ctx.lineWidth = 1.1;
  for (let i = 0; i < (B ? 2 : 1); i++) { const a = ba + i * Math.PI; ctx.beginPath(); poly(ctx, cam, x, y, 40, [[Math.cos(a) * 54, Math.sin(a) * 54], [Math.cos(a + 1.6) * 6, Math.sin(a + 1.6) * 6], [Math.cos(a - 1.6) * 6, Math.sin(a - 1.6) * 6]]); ctx.fill(); ctx.stroke() }
  // tick ring and omni outer accent
  ctx.strokeStyle = PB.rgba(T.bone, .85); ctx.lineWidth = 1; ctx.beginPath(); ticks(ctx, cam, x, y, 8, 27, B ? 18 : 12, (B ? -.4 : .4) * t, 3.2); ctx.stroke();
  ctx.strokeStyle = PB.rgba(T.omni, .5); ctx.lineWidth = 1.2; ctx.beginPath();
  if (B) { ellipseAt(ctx, cam, x, y, 8, 52); ellipseAt(ctx, cam, x, y, 8, 58, t * .3, t * .3 + 1.8) } else ellipseAt(ctx, cam, x, y, 8, 55);
  ctx.stroke();
  // iris (screen-facing disc on the front): slit when shut, wide and omni when the window opens
  const ir = ISO(cam, x, y + 17, 22), R = 9 * k, open = o.window ? 1 : o.consume ? .35 : .22;
  ctx.fillStyle = T.obsidian; ctx.strokeStyle = T.violet; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(ir[0], ir[1], R, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = PB.rgba(T.violet, .6); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(ir[0], ir[1], R * .62, 0, TAU); ctx.stroke();
  ctx.fillStyle = o.window ? T.omni : T.obsidianHi; ctx.beginPath(); ctx.ellipse(ir[0], ir[1], R * .5 * open + .6, R * (.12 + .38 * open), 0, 0, TAU); ctx.fill();
  eyes(ctx, cam, x, y, 30, B ? [[0, 7], [-5, 12], [5, 12]] : [[-6, 10], [0, 11], [6, 10]]);
  overlay(ctx, cam, x, y, t, o, 22, 17, 8);
};

/* ---------- prefixed primitives ---------- */
const bossO = (e, c) => [c.boss.x + (e.ox || 0), c.boss.y + (e.oy || 0)];
/** wvr-split: parents fly `d` s, then each replicates into two children (generations in `gens`). Parent life = d, so no bullet bookkeeping. */
PB.prim('wvr-split', (e, c) => {
  const o = e.from || bossO(e, c), n = e.n || 4, base = (e.aim ? Math.atan2(c.player.y - o[1], c.player.x - o[0]) : 0) + (e.ang || 0) * D2R, sp = (e.spread || 120) * D2R, gens = e.gens || [], r = e.r || 4;
  const fire = (x, y, a, v, g, t0) => {
    const G = gens[g]; const vx = Math.cos(a) * v, vy = Math.sin(a) * v;
    if (!G) { c.B.add(x, y, vx, vy, e.life || 3, r); return }
    c.B.add(x, y, vx, vy, G.d, r);
    c.later(t0 + G.d, () => { const nx = x + vx * G.d, ny = y + vy * G.d; for (const s of [-1, 1]) fire(nx, ny, a + s * G.split * D2R, G.speed, g + 1, t0 + G.d) });
  };
  for (let i = 0; i < n; i++) { if (e.skip && e.skip.indexOf(i) >= 0) continue; const a = base + (e.ringN ? i / n * TAU : n > 1 ? (i / (n - 1) - .5) * sp : 0); fire(o[0] + Math.cos(a) * (e.R0 || 0), o[1] + Math.sin(a) * (e.R0 || 0), a, e.speed || 100, 0, e.t) }
});
/** wvr-chase: slow homing probes in a fan; they expire soon after their first pass (one dodge, no endless chase). */
PB.prim('wvr-chase', (e, c) => {
  const o = bossO(e, c), n = e.n || 3, base = Math.atan2(c.player.y - o[1], c.player.x - o[0]) + (e.ang || 0) * D2R, sp = (e.spread || 40) * D2R;
  for (let i = 0; i < n; i++) { const a = base + (n > 1 ? (i / (n - 1) - .5) * sp : 0), k = c.B.add(o[0], o[1], Math.cos(a) * (e.speed || 90), Math.sin(a) * (e.speed || 90), e.life || 2, e.r || 5, 0, 0, 1); if (k >= 0) c.B.ax[k] = e.turn || 60 }
});
/** wtc-lead: fire lines aimed at where the player WILL be (path velocity x lead). The red line is the exact line of fire. */
PB.prim('wtc-lead', (e, c) => {
  const s = c.s.path, t = c.t, p0 = PB.pathAt(s, t, [0, 140]), p1 = PB.pathAt(s, t + .05, [0, 140]), o = bossO(e, c), lead = e.lead || .4, tele = e.tele || .7;
  const lines = [Math.atan2(p0[1] - o[1], p0[0] - o[0])];   // line 0: naive (current position)
  lines.push(Math.atan2(p0[1] + (p1[1] - p0[1]) / .05 * lead - o[1], p0[0] + (p1[0] - p0[0]) / .05 * lead - o[0]));   // line 1: predicted
  for (const a of lines) {
    c.H.push({ shape: 'lane', x: o[0], y: o[1], a, w: e.w || 8, len: e.len || 330, tt: e.t, t0: e.t + tele, t1: e.t + tele + .001 });
    for (let k = 0; k < (e.burst || 3); k++) c.later(e.t + tele + k * (e.gap || .14), () => c.B.add(o[0], o[1], Math.cos(a) * (e.speed || 190), Math.sin(a) * (e.speed || 190), e.life || 2.2, e.r || 4));
  }
});
/** wtc-gaze: lock the player's current spot (circle hazard + sight line), then a converging ring with an open side closes on it. */
PB.prim('wtc-gaze', (e, c) => {
  const o = bossO(e, c), L = [c.player.x, c.player.y], tele = e.tele || 1;
  c.H.push({ shape: 'lane', x: o[0], y: o[1], a: Math.atan2(L[1] - o[1], L[0] - o[0]), w: 3, len: Math.hypot(L[0] - o[0], L[1] - o[1]), tt: e.t, t0: e.t + tele, t1: e.t + tele + .001 });
  c.H.push({ shape: 'circle', x: L[0], y: L[1], r: e.r || 38, tt: e.t, t0: e.t + tele, t1: e.t + tele + (e.active || .35) });
  c.later(e.t + (e.ringAt || .4), () => { const n = e.n || 18, R = e.R || 150, T0 = e.time || 1.5, gap = (e.gap || 0) * D2R, gw = (e.gapW || 80) * D2R;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + (e.rot || 0) * D2R, d = Math.atan2(Math.sin(a - gap), Math.cos(a - gap)); if (Math.abs(d) < gw / 2) continue; const x = L[0] + Math.cos(a) * R, y = L[1] + Math.sin(a) * R; c.B.add(x, y, (L[0] - x) / T0, (L[1] - y) / T0, T0, e.rr || 4) } });
});
/** wtc-echo: replay the player's last `rec` seconds as a sequence of mines at the places the player stood. */
PB.prim('wtc-echo', (e, c) => {
  const s = c.s.path, rec = e.rec || 3, dt = e.step || .2, n = e.n || 14;
  for (let k = 0; k < n; k++) { const tk = e.t + k * dt, p = PB.pathAt(s, e.t - rec + k * dt, [0, 140]);
    c.H.push({ shape: 'circle', x: p[0], y: p[1], r: 6, tt: tk - (e.tele || .5), t0: tk, t1: tk + .001 });
    c.later(tk, () => c.B.add(p[0], p[1], 0, 0, e.life || .9, 5)); }
});

/* ---------- Consumption: one per title (A and B share it) ---------- */
PB.consumeStage('w9-consume-weaver', { style: 'braid', accent: T.omni, branches: 18, n: 2000, cap: 360, art: 'WEAVER', version: 'A' });
PB.consumeStage('w9-consume-watcher', { style: 'scan', accent: T.omni, branches: 18, n: 2000, cap: 360, art: 'WATCHER', version: 'A' });
})();
