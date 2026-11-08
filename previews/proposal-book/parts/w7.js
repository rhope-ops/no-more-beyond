/* W7 terrain proposals: EARTH-LIKE and VENUSIAN. Pure visuals, no collision, no movement effects.
   Each stage id pre-renders 6 stage layers once (PB.cached) and crossfades by o.clock; only small pulses animate. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, R0 = 300, K = 0.8, HS = 20;
const TIMES = [0, 180, 360, 540, 720, 870], DEC = [0, .14, .32, .52, .76, .97];
const hash = (a, b, s) => { let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295 };
const mm = (a, b) => PB.mix(a, b, .5);

/* ---------- landmark plans (world coords, seeded, size independent) ---------- */
function meander(R, x, y, ang, n, step, wob) { const p = [[x, y]]; for (let i = 0; i < n; i++) { ang += (R() - .5) * wob; x += Math.cos(ang) * step; y += Math.sin(ang) * step; p.push([x, y]) } return p }
function planEarth() {
  const R = PB.rng(23), P = { rivers: [], hills: [], rocks: [], foci: [] };
  for (let i = 0; i < 3; i++) { const a = R() * TAU, pts = meander(R, Math.cos(a) * R0, Math.sin(a) * R0, a + Math.PI + (R() - .5) * .6, 34, 16, .5); P.rivers.push({ pts, w: 11 + R() * 6 }); for (let j = 3; j < pts.length; j += 6) P.foci.push(pts[j]); const m = pts[14]; const b = meander(R, m[0], m[1], a + Math.PI + (R() < .5 ? 1 : -1) * .9, 14, 14, .5); P.rivers.push({ pts: b, w: 6 }); P.foci.push(b[8]) }
  for (let i = 0; i < 5; i++) { const a = R() * TAU, d = R() * R0 * .6, ph = [R() * TAU, R() * TAU]; P.hills.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 55 + R() * 55, k: 4, ph }); P.foci.push([Math.cos(a) * d, Math.sin(a) * d]) }
  for (let i = 0; i < 12; i++) { const a = R() * TAU, d = R() * R0 * .85, n = 5 + (R() * 6 | 0), rs = []; for (let j = 0; j < n; j++) rs.push([Math.cos(a) * d + (R() - .5) * 34, Math.sin(a) * d + (R() - .5) * 34, 3 + R() * 7]); P.rocks.push(rs) }
  return P;
}
function planVenus() {
  const R = PB.rng(5), P = { coronae: [], canali: [], ridges: [], domes: [], foci: [] };
  for (let i = 0; i < 2; i++) { const a = R() * TAU, d = 60 + R() * 90, r = 85 + R() * 45; P.coronae.push({ x: Math.cos(a + i * 3) * d, y: Math.sin(a + i * 3) * d, r }); P.foci.push([Math.cos(a + i * 3) * d, Math.sin(a + i * 3) * d]) }
  for (let i = 0; i < 2; i++) { const a = R() * TAU, pts = meander(R, Math.cos(a) * R0, Math.sin(a) * R0, a + Math.PI + (R() - .5) * .5, 36, 15, .3); P.canali.push(pts); for (let j = 4; j < pts.length; j += 8) P.foci.push(pts[j]) }
  for (let i = 0; i < 4; i++) { const a = R() * TAU, d = R() * 200; P.ridges.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, a: R() * TAU, len: 110 + R() * 100, n: 5 }) }
  for (let i = 0; i < 5; i++) { const a = R() * TAU, d = 80 + R() * 160, n = 2 + (R() * 4 | 0), ds = []; for (let j = 0; j < n; j++) { const b = R() * TAU, e = j ? 14 + R() * 26 : 0; ds.push([Math.cos(a) * d + Math.cos(b) * e, Math.sin(a) * d + Math.sin(b) * e, 8 + R() * 14]) } P.domes.push(ds); P.foci.push([Math.cos(a) * d, Math.sin(a) * d]) }
  return P;
}

/* ---------- biome config ---------- */
const BIOMES = {
  earth: { id: 'w7-earth', seed: 11, low: '#2b3029', high: '#575e4f', tuft: '#7d8a6a', lichA: '#5e6a4a', lichB: '#6d6650', edge: '#4e5548', haze: '#7d8a80', rimW: .035,
    names: ['INERT GROUND', 'PLATE SEAMS', 'RIVERBED CONDUITS', 'TERRACE RINGS', 'OPEN LATTICE', 'FULL ENGINE'], plan: planEarth },
  venus: { id: 'w7-venus', seed: 29, low: '#3a3127', high: '#6b5a43', tuft: '#a78f68', lichA: '#4a3f30', lichB: '#5d4f3a', edge: '#6a5a45', haze: '#a08a5e', rimW: .02,
    names: ['SULFUR PLAINS', 'DOME VENTS', 'CANALI CONDUITS', 'CORONA RINGS', 'RING ENGINE', 'CORONA AWAKE'], plan: planVenus }
};
const SEAM = T.seam, STEEL = '#8f9ba3', FLOOR = '#1b1f23';
const plans = {};
const ringR = (b, a) => R0 * (1 + b.rimW * Math.sin(3 * a + 1) + b.rimW * .55 * Math.sin(7 * a + 2));
function ringPath(g, cam, b, scale = 1) { for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU, r = ringR(b, a) * scale, s = PB.iso(cam, Math.cos(a) * r, Math.sin(a) * r); i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]) } }
function wpath(g, cam, pts) { g.beginPath(); for (let i = 0; i < pts.length; i++) { const s = PB.iso(cam, pts[i][0], pts[i][1]); i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]) } }

/* hex plate field: threshold th in [0,1): plate opens when th < deconstruction d */
function cellOf(x, y) { const q = (Math.sqrt(3) / 3 * x - y / 3) / HS, r = 2 / 3 * y / HS; let rx = Math.round(q), rz = Math.round(r), ry = Math.round(-q - r); const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry + q + r); if (dx > dz && dx > dy) rx = -ry - rz; else if (dz > dy) rz = -rx - ry; return [rx, rz] }
function thOf(b, P, q, r) {
  const x = HS * Math.sqrt(3) * (q + r / 2), y = HS * 1.5 * r; let md = 1e9;
  for (const f of P.foci) { const d = Math.hypot(f[0] - x, f[1] - y); if (d < md) md = d }
  const edge = Math.hypot(x, y) > R0 - 40 ? .85 : 1;
  return (.5 * hash(q, r, b.seed) + .5 * Math.min(1, md / 190)) * edge * .98;
}
const cells = {};
function cellList(b, P) {
  if (cells[b.id]) return cells[b.id]; const L = [], rm = Math.ceil(R0 / (HS * 1.5)) + 2;
  for (let r = -rm; r <= rm; r++) for (let q = -rm * 2; q <= rm * 2; q++) { const x = HS * Math.sqrt(3) * (q + r / 2), y = HS * 1.5 * r; if (Math.hypot(x, y) < R0 - 8) L.push({ q, r, x, y, th: thOf(b, P, q, r) }) }
  return cells[b.id] = L;
}
function hexPath(g, cam, c, s) { for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3, p = PB.iso(cam, c.x + Math.cos(a) * s, c.y + Math.sin(a) * s); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]) } g.closePath() }

/* ---------- surface painters ---------- */
function paintSurface(g, cam, b, P, W, H) {
  const R = PB.rng(b.seed * 7 + 1), isE = b === BIOMES.earth;
  g.fillStyle = T.bg; g.fillRect(0, 0, W, H);
  // outside shelves: jagged, dark, large geological forms past the ring
  for (let i = 0; i < 46; i++) { const a = R() * TAU, r = R0 * (1.06 + R() * .34), w = .09 + R() * .12, h = 1 - R() * .5; g.beginPath(); for (let j = 0; j <= 5; j++) { const aa = a + (j / 5 - .5) * w * 2, rr = r + (j % 2 ? 22 : -4) * h * (R() + .3); const s = PB.iso(cam, Math.cos(aa) * rr, Math.sin(aa) * rr); j ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]) } g.closePath(); g.fillStyle = PB.rgba('#14171a', .9); g.fill(); g.strokeStyle = PB.rgba(b.edge, .22); g.lineWidth = 1; g.stroke() }
  g.save(); g.beginPath(); ringPath(g, cam, b); g.clip();
  const c0 = PB.iso(cam, 0, 0), gr = g.createRadialGradient(c0[0], c0[1], 10, c0[0], c0[1], R0 * 1.3 * cam.k);
  gr.addColorStop(0, PB.mix(b.low, b.high, .42)); gr.addColorStop(1, PB.mix(b.low, b.high, .08)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // fine grit
  for (let i = 0; i < 2600; i++) { const a = R() * TAU, d = Math.sqrt(R()) * R0, s = PB.iso(cam, Math.cos(a) * d, Math.sin(a) * d); g.fillStyle = PB.rgba(i % 3 ? b.low : b.high, .18 + R() * .2); g.fillRect(s[0], s[1], 1 + R() * 2, 1) }
  if (isE) {
    for (let i = 0; i < 16; i++) { const a = R() * TAU, d = Math.sqrt(R()) * R0 * .9, s = PB.iso(cam, Math.cos(a) * d, Math.sin(a) * d), r = 10 + R() * 28, q = g.createRadialGradient(s[0], s[1], 0, s[0], s[1], r); const c = i % 2 ? b.lichA : b.lichB; q.addColorStop(0, PB.rgba(c, .26)); q.addColorStop(1, PB.rgba(c, 0)); g.fillStyle = q; g.fillRect(s[0] - r, s[1] - r, r * 2, r * 2) }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const rv of P.rivers) { wpath(g, cam, rv.pts); g.strokeStyle = PB.rgba('#7d7866', .3); g.lineWidth = rv.w * cam.k; g.stroke(); g.strokeStyle = 'rgba(12,14,10,.22)'; g.lineWidth = rv.w * .3 * cam.k; g.stroke() }
    for (const h of P.hills) for (let j = 0; j < h.k; j++) { const s = 1 - j / h.k * .85; g.beginPath(); for (let q = 0; q <= 60; q++) { const a = q / 60 * TAU, r = h.r * s * (1 + .15 * Math.sin(a * 2 + h.ph[0]) + .08 * Math.sin(a * 3 + h.ph[1])), p = PB.iso(cam, h.x + Math.cos(a) * r, h.y + Math.sin(a) * r); q ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]) } g.fillStyle = PB.rgba(b.high, .09); g.fill(); g.strokeStyle = 'rgba(10,12,9,.4)'; g.lineWidth = 2; g.stroke(); g.translate(-1.5, -1.5); g.strokeStyle = PB.rgba(b.tuft, .26); g.lineWidth = 1; g.stroke(); g.translate(1.5, 1.5) }
    for (const rs of P.rocks) for (const [x, y, r] of rs) { const s = PB.iso(cam, x, y); g.fillStyle = PB.rgba('#6a6a5e', .75); g.beginPath(); g.ellipse(s[0], s[1], r * 1.2 * cam.k, r * .7 * cam.k, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(10,12,9,.45)'; g.lineWidth = 1; g.stroke() }
    g.strokeStyle = PB.rgba(b.tuft, .18); g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < 700; i++) { const a = R() * TAU, d = Math.sqrt(R()) * R0 * .95, s = PB.iso(cam, Math.cos(a) * d, Math.sin(a) * d); g.moveTo(s[0], s[1]); g.lineTo(s[0] + R() * 2 - 1, s[1] - 2 - R() * 3) } g.stroke();
  } else {
    g.lineCap = 'round';
    for (const rg of P.ridges) for (let k = 0; k < rg.n; k++) { const off = (k - rg.n / 2) * 14, cx = rg.x + Math.cos(rg.a + 1.57) * off, cy = rg.y + Math.sin(rg.a + 1.57) * off, ex = Math.cos(rg.a) * rg.len / 2, ey = Math.sin(rg.a) * rg.len / 2; const p = [PB.iso(cam, cx - ex, cy - ey), PB.iso(cam, cx + Math.sin(rg.a) * 20, cy - Math.cos(rg.a) * 20), PB.iso(cam, cx + ex, cy + ey)]; g.strokeStyle = PB.rgba(b.tuft, .26); g.lineWidth = 2; g.beginPath(); g.moveTo(p[0][0], p[0][1]); g.quadraticCurveTo(p[1][0], p[1][1], p[2][0], p[2][1]); g.stroke(); g.strokeStyle = 'rgba(16,12,8,.3)'; g.translate(1.5, 1.5); g.stroke(); g.translate(-1.5, -1.5) }
    for (const cp of P.canali) { wpath(g, cam, cp); g.strokeStyle = PB.rgba(b.high, .2); g.lineWidth = 12 * cam.k; g.stroke(); g.strokeStyle = 'rgba(18,13,9,.6)'; g.lineWidth = 6 * cam.k; g.stroke() }
    for (const c of P.coronae) { const s = PB.iso(cam, c.x, c.y), q = g.createRadialGradient(s[0], s[1], c.r * .5 * cam.k, s[0], s[1], c.r * 1.2 * cam.k * 1.2); q.addColorStop(0, 'rgba(20,15,10,.28)'); q.addColorStop(.8, PB.rgba(b.high, .3)); q.addColorStop(1, 'rgba(20,15,10,0)'); g.fillStyle = q; g.beginPath(); PB.isoEllipse(g, cam, c.x, c.y, c.r * 1.15); g.fill();
      for (let k = 0; k < 18; k++) { const a0 = R() * TAU, sp = .3 + R() * .9, r = c.r * (.85 + R() * .25); g.strokeStyle = k % 2 ? 'rgba(16,12,8,.4)' : PB.rgba(b.tuft, .3); g.lineWidth = 1.2 + R() * 1.4; g.beginPath(); for (let j = 0; j <= 10; j++) { const a = a0 + sp * j / 10, p = PB.iso(cam, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]) } g.stroke() } }
    for (const ds of P.domes) for (const [x, y, r] of ds) { const s = PB.iso(cam, x, y); g.fillStyle = 'rgba(10,8,5,.35)'; g.beginPath(); g.ellipse(s[0] + 2, s[1] + 2, r * 1.2 * cam.k, r * .72 * cam.k, 0, 0, TAU); g.fill(); g.fillStyle = PB.rgba(PB.mix(b.high, b.low, .25), .95); g.beginPath(); g.ellipse(s[0], s[1], r * 1.2 * cam.k, r * .7 * cam.k, 0, 0, TAU); g.fill(); g.strokeStyle = PB.rgba(b.tuft, .4); g.lineWidth = 1.2; g.stroke() }
    g.strokeStyle = PB.rgba(b.tuft, .1); g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < 120; i++) { const a = R() * TAU, d = Math.sqrt(R()) * R0, s = PB.iso(cam, Math.cos(a) * d, Math.sin(a) * d), l = 10 + R() * 26; g.moveTo(s[0], s[1]); g.lineTo(s[0] + l, s[1] + l * .3) } g.stroke();
  }
  // faint always-visible hex seams (quiet; stage 0 shows only these)
  g.restore();
  g.save(); g.beginPath(); ringPath(g, cam, b); g.clip();
  g.strokeStyle = PB.rgba(SEAM, .07); g.lineWidth = 1; g.beginPath(); for (const c of cellList(b, P)) hexPath(g, cam, c, HS); g.stroke(); g.restore();
  // ridge / corona rim (the enclosing ring, semi-organic)
  g.beginPath(); ringPath(g, cam, b); g.strokeStyle = 'rgba(8,9,8,.55)'; g.lineWidth = 6; g.stroke(); g.strokeStyle = PB.rgba(b.edge, .6); g.lineWidth = 3; g.stroke();
  g.beginPath(); ringPath(g, cam, b, .985); g.strokeStyle = PB.rgba(b.tuft, .18); g.lineWidth = 1; g.stroke();
}

/* machinery floor: cool desaturated steel seams on a mid-dark floor, no red, no violet, no bone */
function paintMachine(g, cam, b, P, W, H) {
  const R = PB.rng(b.seed * 3 + 5), L = cellList(b, P);
  g.fillStyle = FLOOR; g.fillRect(0, 0, W, H);
  for (const c of L) { const v = hash(c.q, c.r, b.seed + 9); g.beginPath(); hexPath(g, cam, c, HS - 1); g.fillStyle = PB.mix('#23282d', '#3a4249', v * .8); g.fill(); g.strokeStyle = PB.rgba(SEAM, .55); g.lineWidth = 1; g.stroke();
    if (v > .45) { g.beginPath(); hexPath(g, cam, c, HS * (.35 + .3 * v)); g.strokeStyle = PB.rgba(STEEL, .22 + .2 * v); g.stroke() } }
  g.setLineDash([9, 5]);
  for (const r of [60, 120, 180, 240, 285]) { g.beginPath(); PB.isoEllipse(g, cam, 0, 0, r); g.strokeStyle = PB.rgba(STEEL, r === 285 ? .8 : .55); g.lineWidth = r === 285 ? 2.4 : 1.6; g.stroke() }
  g.setLineDash([]);
  g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, p = PB.iso(cam, Math.cos(a) * 70, Math.sin(a) * 70), q = PB.iso(cam, Math.cos(a) * 280, Math.sin(a) * 280); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]) } g.strokeStyle = PB.rgba(SEAM, .8); g.lineWidth = 1.2; g.stroke();
  // conduits follow the landmark lines (rivers or canali)
  const lines = b === BIOMES.earth ? P.rivers.map(r => r.pts) : P.canali;
  for (const pts of lines) { wpath(g, cam, pts); g.strokeStyle = 'rgba(8,10,12,.9)'; g.lineWidth = 5; g.stroke(); g.strokeStyle = PB.rgba(STEEL, .6); g.lineWidth = 1.4; g.stroke() }
  g.beginPath(); PB.isoEllipse(g, cam, 0, 0, 22); g.fillStyle = '#0d1114'; g.fill(); g.strokeStyle = PB.rgba(STEEL, .9); g.lineWidth = 1.5; g.stroke();
}

function layerFor(o, b, P, idx) {
  const W = Math.round(o.w * o.dpr), H = Math.round(o.h * o.dpr), key = `w7${b.id}${W}x${H}`;
  const cam = { cx: o.w / 2, cy: o.h / 2 + 6, k: K };
  const S = PB.cached(key + 's', W, H, g => { g.scale(o.dpr, o.dpr); paintSurface(g, cam, b, P, o.w, o.h) });
  const M = PB.cached(key + 'm', W, H, g => { g.scale(o.dpr, o.dpr); paintMachine(g, cam, b, P, o.w, o.h) });
  return PB.cached(key + 'L' + idx, W, H, g => {
    g.scale(o.dpr, o.dpr); const d = DEC[idx];
    g.drawImage(S, 0, 0, o.w, o.h);
    if (d > 0) {
      const L = cellList(b, P);
      g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); let n = 0; for (const c of L) if (c.th < d) { hexPath(g, cam, c, HS - 1.5); n++ } g.fillStyle = '#000'; g.fill(); g.restore();
      g.save(); g.beginPath(); for (const c of L) if (c.th < d) hexPath(g, cam, c, HS - 1.5); g.strokeStyle = 'rgba(4,5,7,.8)'; g.lineWidth = 2; g.stroke(); g.strokeStyle = PB.rgba(SEAM, .3); g.lineWidth = 1; g.translate(0, 1.5); g.stroke(); g.restore();
      g.save(); g.globalCompositeOperation = 'destination-over'; g.globalAlpha = .55 + .45 * d; g.drawImage(M, 0, 0, o.w, o.h); g.restore();
      g.save(); g.globalCompositeOperation = 'destination-over'; g.fillStyle = T.bg; g.fillRect(0, 0, o.w, o.h); g.restore();
      // lit ring edge
      g.save(); g.setLineDash([8, 6]); g.beginPath(); ringPath(g, cam, b, 1.012); g.strokeStyle = PB.rgba(STEEL, .5 * d); g.lineWidth = 1.5; g.stroke(); g.restore();
    }
  });
}

function drawFor(b) {
  return (t, dt, ctx, o) => {
    const P = plans[b.id] || (plans[b.id] = b.plan()), clock = o.clock;
    // crossfade window: the 30 s before each stage time
    let ia = 0; for (let j = 0; j < 6; j++) if (clock >= TIMES[j]) ia = j;
    const ib = Math.min(ia + 1, 5), fade = ia < 5 ? PB.clamp((clock - (TIMES[ib] - 30)) / 30, 0, 1) : 0;
    ctx.drawImage(layerFor(o, b, P, ia), 0, 0, o.w, o.h);
    if (fade > 0) { ctx.globalAlpha = fade; ctx.drawImage(layerFor(o, b, P, ib), 0, 0, o.w, o.h); ctx.globalAlpha = 1 }
    const dNow = PB.lerp(DEC[ia], DEC[ib], PB.ease.inOut(fade)), cam = { cx: o.w / 2, cy: o.h / 2 + 6, k: K };
    // swarm: proves separation at every stage
    const st = o.state; if (!st.sw) st.sw = new PB.Swarm(220, { radius: 250, inner: 60, seed: 5 });
    st.sw.update(dt, 40 * Math.cos(t * .25), 40 * Math.sin(t * .25), 9);
    st.sw.draw(ctx, cam, { cap: 300 });
    const pc = PB.iso(cam, 0, 0, 4); ctx.beginPath(); ctx.arc(pc[0], pc[1], 4, 0, TAU); ctx.fillStyle = T.sys; ctx.fill();
    // pulses: pale steel dots circling ring seams, only where the plate above is open
    if (dNow > .05) {
      ctx.fillStyle = PB.rgba(STEEL, .9);
      for (let p = 0; p < 20; p++) {
        const r = [60, 120, 180, 240, 285][p % 5], ang = p * 1.7 + t * (.35 / (1 + (p % 5) * .35)) * (p % 2 ? 1 : -1), x = Math.cos(ang) * r, y = Math.sin(ang) * r, cc = cellOf(x, y);
        if (thOf(b, P, cc[0], cc[1]) >= dNow - .02) continue;
        const s = PB.iso(cam, x, y); ctx.globalAlpha = .55 + .35 * Math.sin(t * 3 + p); ctx.fillRect(s[0] - 1.5, s[1] - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
    }
    // label
    const m = Math.floor(clock / 60), s = Math.floor(clock % 60), nm = b.names[ia + (fade > .5 && ia < 5 ? 1 : 0)];
    ctx.fillStyle = 'rgba(5,7,10,.72)'; ctx.fillRect(10, 8, 250, 24);
    PB.label(ctx, `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} · ${nm}`, 18, 25, T.text, 12);
    PB.label(ctx, 'DECONSTRUCTION ' + Math.round(dNow * 100) + '%', o.w - 12, 20, T.dim, 10, 'right');
  };
}
const OPT = { scrub: { max: 900, rate: 60 }, h: 380, bg: false };
PB.stage('w7-earth', drawFor(BIOMES.earth), OPT);
PB.stage('w7-venus', drawFor(BIOMES.venus), OPT);
})();
