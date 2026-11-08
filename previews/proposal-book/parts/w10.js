/* W10: THE INDIVISIBLE (versions I MONAD, II DYAD, III LATTICE). Proposal only: no game code.
   Registers PB.bossArt.INDIVISIBLE, two move primitives (ind-arcsweep, ind-split) and the three Consumption stages.
   Move and kit stages are auto-registered by app.js from parts/w10.json. */
(function () {
'use strict';
const TAU = Math.PI * 2, D2R = Math.PI / 180, T = PB.TOK, clamp = PB.clamp, lerp = PB.lerp;

/* ---------- primitives (data fields: see each header) ---------- */
// ind-arcsweep: {t, a0, a1, sweep s, tele s, steps, w, len, from|ox,oy}: a beam stepped through a0..a1 as short lane slivers (one telegraph sector comes from sim.tele)
PB.prim('ind-arcsweep', (e, c) => {
  const o = Array.isArray(e.from) ? e.from : [c.boss.x + (e.ox || 0), c.boss.y + (e.oy || 0)], N = e.steps || 18, a0 = (e.a0 || 0) * D2R, a1 = (e.a1 || 90) * D2R, Tm = e.sweep || 2, t0 = e.t + (e.tele || 0), dt = Tm / N;
  for (let i = 0; i < N; i++) { const a = a0 + (i + .5) / N * (a1 - a0), s = t0 + i * dt; c.H.push({ shape: 'lane', x: o[0], y: o[1], a, w: e.w || 26, len: e.len || 300, t0: s - dt * .15, t1: s + dt * 1.15, tt: s - dt * .15 - .001 }) }
});
// ind-split: {t, n, ang, speed, gens:[{after s, k, spread deg, speed}], tail s}: n parent rounds; each bursts into k children after `after`, children burst again; positions are closed-form
PB.prim('ind-split', (e, c) => {
  const o = Array.isArray(e.from) ? e.from : [c.boss.x + (e.ox || 0), c.boss.y + (e.oy || 0)], n = e.n || 5, a0 = (e.ang || 0) * D2R, g = e.gens || [], sp = e.speed || 100;
  const spawn = (x, y, a, gi, t) => {
    const G = g[gi], life = G ? G.after : (e.tail || 3), s = gi === 0 ? sp : (g[gi - 1].speed || 110);
    c.B.add(x, y, Math.cos(a) * s, Math.sin(a) * s, life, e.r || 4);
    if (!G) return; const bx = x + Math.cos(a) * s * life, by = y + Math.sin(a) * s * life;
    c.later(t + life, () => { const k = G.k || 3, spr = (G.spread || 36) * D2R; for (let j = 0; j < k; j++) spawn(bx, by, a + (k > 1 ? (j / (k - 1) - .5) * spr : 0), gi + 1, t + life) });
  };
  for (let i = 0; i < n; i++) spawn(o[0], o[1], a0 + i / n * TAU, 0, e.t);
});

/* ---------- boss art ---------- */
const SEV = { I: .22, II: .36, III: .5 };             // proposal: final wall radius shrinks by this fraction of the start radius at the deadline (intelligence sets it)
const poly = (ctx, c, k, pts) => { ctx.beginPath(); for (let i = 0; i < pts.length; i++) { const x = c[0] + pts[i][0] * k, y = c[1] + pts[i][1] * k; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y) } ctx.closePath() };
function tickRing(ctx, cam, x, y, z, R, n, rot, len) { // ticks on an iso ellipse, one path
  ctx.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i / n * TAU, c = Math.cos(a), s = Math.sin(a), p = PB.iso(cam, x + c * R, y + s * R, z), q = PB.iso(cam, x + c * (R + len), y + s * (R + len), z); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]) } ctx.stroke();
}
function ringArc(ctx, cam, x, y, z, R, a0, a1) { const s = PB.iso(cam, x, y, z); ctx.beginPath(); ctx.ellipse(s[0], s[1], R * 1.2247 * cam.k, R * .7071 * cam.k, 0, a0, a1); ctx.stroke() }
function sensor(ctx, px, py, k) { ctx.fillStyle = T.danger; ctx.beginPath(); ctx.moveTo(px, py - 3 * k); ctx.lineTo(px + 1.6 * k, py); ctx.lineTo(px, py + 3 * k); ctx.lineTo(px - 1.6 * k, py); ctx.fill() }

PB.bossArt.INDIVISIBLE = (ctx, cam, x, y, t, o = {}) => {
  const V = o.version || 'I', win = !!o.window, k = cam.k, kb = k * 1.25, z = 34, c = PB.iso(cam, x, y, z), bob = Math.sin(t * 1.3) * 1.5 * k;
  c[1] += bob;
  // ground shadow + omni halo (stamp)
  const g = PB.iso(cam, x, y, 0); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(g[0], g[1], 50 * 1.2247 * k, 50 * .7071 * k, 0, 0, TAU); ctx.fill();
  PB.stamp(ctx, T.omni, c[0], c[1], (win ? 96 : 78) * k, win ? .34 : .14);
  // tick ring(s): the Innumeral language at boss scale
  ctx.lineWidth = 1.2; ctx.strokeStyle = PB.rgba(T.omni, .55);
  if (V === 'I') tickRing(ctx, cam, x, y, z - 10, 58, 12, t * .25, 6);
  else if (V === 'II') { tickRing(ctx, cam, x, y, z - 10, 56, 12, t * .3, 5); ctx.strokeStyle = PB.rgba(T.omni, .35); tickRing(ctx, cam, x, y, z - 10, 66, 12, -t * .3 + .26, 5) }
  else { tickRing(ctx, cam, x, y, z - 10, 74, 24, t * .35, 5); ctx.strokeStyle = PB.rgba(T.omni, .35); tickRing(ctx, cam, x, y, z - 10, 36, 12, -t * .5, 4) }
  ctx.lineJoin = 'miter';
  if (V === 'I') {            // MONAD: one faceted seed with a single shuttered aperture
    const u = 1.25 * k;
    ctx.fillStyle = T.obsidian; ctx.strokeStyle = T.omni; ctx.lineWidth = 1.6;
    poly(ctx, c, u, [[0, -48], [36, -6], [0, 42], [-36, -6]]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = T.obsidianLit; poly(ctx, c, u, [[0, -48], [36, -6], [0, -2]]); ctx.fill();
    ctx.fillStyle = T.obsidianHi; poly(ctx, c, u, [[0, -48], [-36, -6], [0, -2]]); ctx.globalAlpha = .6; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = PB.rgba(T.omni, .4); ctx.lineWidth = 1; poly(ctx, c, u, [[0, -58], [46, -6], [0, 52], [-46, -6]]); ctx.stroke();
    // aperture + shutters
    ctx.fillStyle = win ? T.omni : '#05070a'; ctx.beginPath(); ctx.ellipse(c[0], c[1] - 4 * u, 7 * u, 17 * u, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = T.omni; ctx.lineWidth = 1.2; ctx.stroke();
    const sh = win ? 15 : 6; ctx.fillStyle = T.obsidianHi; ctx.fillRect(c[0] - 9 * u, c[1] - 4 * u - 17 * u - (win ? 4 : 0) * u, 18 * u, (17 - sh) * u + 2 * u); ctx.fillRect(c[0] - 9 * u, c[1] - 4 * u + sh * u + 2 * u, 18 * u, (17 - sh) * u);
    sensor(ctx, c[0] - 14 * u, c[1] - 24 * u, u); sensor(ctx, c[0], c[1] - 30 * u, u); sensor(ctx, c[0] + 14 * u, c[1] - 24 * u, u);
  } else if (V === 'II') {    // DYAD: two mirrored halves around an exposed seam; they part in the window
    const sep = lerp(5, 22, win ? 1 : 0) + Math.sin(t * 1.7) * 1.5;
    for (const sd of [-1, 1]) {
      const px = sd * sep; ctx.fillStyle = T.obsidian; ctx.strokeStyle = T.omni; ctx.lineWidth = 1.6;
      poly(ctx, c, kb, [[px, -46], [px + sd * 26, -30], [px + sd * 36, 2], [px + sd * 20, 36], [px, 46]]); ctx.fill(); ctx.stroke();
      ctx.fillStyle = T.obsidianLit; poly(ctx, c, kb, [[px, -46], [px + sd * 26, -30], [px + sd * 14, -4], [px, -4]]); ctx.fill();
      ctx.strokeStyle = PB.rgba(T.omni, .4); ctx.lineWidth = 1; poly(ctx, c, kb, [[px + sd * 5, -54], [px + sd * 34, -34], [px + sd * 46, 2], [px + sd * 26, 44], [px + sd * 5, 54]]); ctx.stroke();
      sensor(ctx, c[0] + (px + sd * 18) * kb, c[1] - 8 * kb, kb); sensor(ctx, c[0] + (px + sd * 12) * kb, c[1] - 18 * kb, kb * .8);
    }
    ctx.strokeStyle = win ? T.omni : PB.rgba(T.omni, .7); ctx.lineWidth = win ? 2.4 : 1.2; ctx.beginPath(); ctx.moveTo(c[0], c[1] - 34 * kb); ctx.lineTo(c[0], c[1] + 36 * kb); ctx.stroke();
    if (win) PB.stamp(ctx, T.omni, c[0], c[1], 40 * kb, .6);
  } else {                    // LATTICE: hex core inside six replica satellites
    const R = win ? 62 : 46, spin = t * .6;
    const sp = []; for (let i = 0; i < 6; i++) { const a = spin + i / 6 * TAU; sp.push(PB.iso(cam, x + Math.cos(a) * R, y + Math.sin(a) * R, z)) }
    ctx.strokeStyle = PB.rgba(T.omni, win ? .18 : .4); ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const p = sp[i], q = sp[(i + 1) % 6]; ctx.moveTo(p[0], p[1] + bob); ctx.lineTo(q[0], q[1] + bob); if (!win) { ctx.moveTo(p[0], p[1] + bob); ctx.lineTo(c[0], c[1]) } } ctx.stroke();
    const hx = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5236; hx.push([Math.cos(a) * 22, Math.sin(a) * 22]) }
    ctx.fillStyle = win ? T.omni : T.obsidianHi; ctx.strokeStyle = T.omni; ctx.lineWidth = 1.6; poly(ctx, c, kb, hx); ctx.fill(); ctx.stroke();
    if (win) PB.stamp(ctx, T.omni, c[0], c[1], 46 * kb, .7); else { ctx.fillStyle = T.obsidian; poly(ctx, c, kb * .55, hx); ctx.fill() }
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) { const p = sp[i], r = 9 * kb; ctx.fillStyle = T.obsidian; ctx.strokeStyle = T.omni; ctx.beginPath(); ctx.moveTo(p[0], p[1] + bob - r * 1.2); ctx.lineTo(p[0] + r * .7, p[1] + bob); ctx.lineTo(p[0], p[1] + bob + r * 1.2); ctx.lineTo(p[0] - r * .7, p[1] + bob); ctx.closePath(); ctx.fill(); ctx.stroke(); sensor(ctx, p[0], p[1] + bob, kb * .7) }
  }
  if (!o.consume) return;
  // Consumption overlay: NVN charge arc around the body, then the armed deadline wall
  const ch = clamp(o.charge || 0, 0, 1);
  PB.stamp(ctx, T.nvn, c[0], c[1], (50 + 40 * ch) * k, .18 + .5 * ch);
  ctx.strokeStyle = T.nvn; ctx.lineWidth = 2.2; ringArc(ctx, cam, x, y, z - 18, 70, -Math.PI / 2, -Math.PI / 2 + TAU * ch);
  const ph = t % 8;
  if (V === 'III' && ph < 3.2) { // lattice scan lines sweep the field while the roots extend
    ctx.strokeStyle = PB.rgba(T.omni, .22 * (1 - ph / 3.2)); ctx.lineWidth = 1; ctx.beginPath();
    for (let i = -3; i <= 3; i++) { const o1 = i * 90 + (ph * 70) % 90; let a = PB.iso(cam, o1, -300, 0), b = PB.iso(cam, o1, 300, 0); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); a = PB.iso(cam, -300, o1, 0); b = PB.iso(cam, 300, o1, 0); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]) } ctx.stroke();
  }
  if (ch > .98) { // DEADLINE ARMED: wall of 24 plates; radius follows elapsed fraction (demo plays the whole deadline in 3.8 s), severity set by version
    const f = clamp((ph - 4.2) / 3.6, 0, 1), Rw = 330 * (1 - SEV[V] * f);
    ctx.strokeStyle = PB.rgba(T.omni, .7); ctx.lineWidth = 2.4; const s = PB.iso(cam, 0, 0, 0); ctx.beginPath();
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; ctx.moveTo(s[0] + Math.cos(a + .05) * Rw * 1.2247 * k, s[1] + Math.sin(a + .05) * Rw * .7071 * k); ctx.ellipse(s[0], s[1], Rw * 1.2247 * k, Rw * .7071 * k, 0, a + .05, a + TAU / 24 - .05) }
    ctx.stroke(); ctx.strokeStyle = PB.rgba(T.omni, .2); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(s[0], s[1], 330 * 1.2247 * k, 330 * .7071 * k, 0, 0, TAU); ctx.stroke();
    PB.label(ctx, `DEADLINE ARMED · WALL ${Math.round((1 - SEV[V] * f) * 100)}% OF START RADIUS · DEMO PLAYS T IN 3.6 S`, cam.cx * 2 - 12, 18, T.omni, 10, 'right');
  }
};

/* ---------- Consumption stages (reserved row: filament + convey) ---------- */
PB.consumeStage('w10-consume-1', { style: 'terrace', branches: 12, accent: T.omni, art: 'INDIVISIBLE', version: 'I', seed: 11 });
PB.consumeStage('w10-consume-2', { style: 'braid', branches: 16, accent: T.omni, art: 'INDIVISIBLE', version: 'II', seed: 12 });
PB.consumeStage('w10-consume-3', { style: 'dendrite', branches: 24, accent: T.omni, art: 'INDIVISIBLE', version: 'III', seed: 13 });
})();
