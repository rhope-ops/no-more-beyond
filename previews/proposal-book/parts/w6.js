/* W6: terrain packages for VOLCANIC and LUNAR (proposal only; pure visuals, no collision, no movement effects).
   Method: per stage one pre-rendered layer (cached canvas, baked one layer per frame), crossfaded by o.clock.
   Per frame: 2 layer blits + <=24 pulse stamps + swarm sprites + HUD text. */
(function () {
'use strict';
const PB = window.PB, TAU = Math.PI * 2, K = 0.8, R = 300;
const clamp = PB.clamp;
const T = [0, 180, 360, 540, 720, 870];                 // stage start times, seconds (00:00 ... 14:30)
const M = [0, .12, .3, .52, .78, 1];                    // machinery reveal strength per stage
const D = [0, .08, .26, .5, .78, .95];                  // surface deconstruction (share of plates removed)
const NAMES = {
  v: ['INERT CALDERA', 'HAIRLINE SEAMS', 'CRUST SPLITS', 'PLATES SURFACE', 'RING SEGMENTS WAKE', 'LATTICE REVEALED'],
  l: ['INERT BASIN', 'FAINT PLATE GRID', 'REGOLITH SLIPS', 'CHANNELS OPEN', 'CRATER RINGS TURN', 'BASIN MACHINE REVEALED']
};
const hash = (x, y, s = 0) => { let h = Math.imul(Math.round(x * 10) | 0, 374761393) ^ Math.imul(Math.round(y * 10) | 0, 668265263) ^ Math.imul(s | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
const wob = a => 1 + .04 * Math.sin(3 * a + 1) + .025 * Math.sin(7 * a + 2) + .015 * Math.sin(13 * a + 4);

const BIO = {
  v: { key: 'v', low: '#312e2b', high: '#4f4a45', sub: '#2f3338', rimLo: '#3a3632', rimHi: '#5a544e', shelf: ['#1d1b1a', '#161514', '#0f0e0e'],
       ember: PB.mix('#8a5f47', '#3a3632', .5), mach: '#58646e', machHi: '#7e8d99', hexS: 24, jit: 5 },
  l: { key: 'l', low: '#3a3c40', high: '#4e5155', sub: '#2e3237', rimLo: '#45484c', rimHi: '#62666a', shelf: ['#1b1c1e', '#141517', '#0e0f10'],
       ember: null, mach: '#5b6773', machHi: '#8695a2', hexS: 30, jit: 3 }
};

/* ---------- static geometry, built once per biome ---------- */
const GEO = {};
function geo(b) {
  if (GEO[b.key]) return GEO[b.key];
  const s = b.hexS, plates = [], dx = s * Math.sqrt(3), dy = s * 1.5, N = Math.ceil(R * 1.1 / dy) + 1;
  const vtx = (x, y) => [x + (hash(x, y, 1) - .5) * 2 * b.jit, y + (hash(x, y, 2) - .5) * 2 * b.jit];
  for (let r = -N; r <= N; r++) for (let c = -N - 1; c <= N + 1; c++) {
    const cx = c * dx + (r & 1 ? dx / 2 : 0), cy = r * dy, dist = Math.hypot(cx, cy);
    if (dist > R * 1.02) continue;
    const pts = []; for (let k = 0; k < 6; k++) { const a = TAU / 12 + k * TAU / 6; pts.push(vtx(cx + Math.cos(a) * s, cy + Math.sin(a) * s)) }
    const band = Math.abs(dist / R - .58) / .58;
    const th = clamp(.5 * hash(cx, cy, 3) + .5 * band * (.7 + .3 * hash(cx, cy, 4)), 0, 1);
    plates.push({ cx, cy, pts, th: th * .97, sh: hash(cx, cy, 5) });
  }
  const lm = b.key === 'v'
    ? [{ x: -150, y: 70, r: 46, th: .62 }, { x: 120, y: -110, r: 38, th: .74 }, { x: 90, y: 150, r: 30, th: .84 }, { x: -60, y: -170, r: 26, th: .9 }]
    : [{ x: 110, y: 60, r: 70, th: .6 }, { x: -140, y: -60, r: 52, th: .72 }, { x: -20, y: 170, r: 40, th: .84 }, { x: 40, y: -150, r: 30, th: .92 }];
  const sm = []; for (let i = 0; i < 70; i++) { const a = hash(i, 1, 9) * TAU, d = Math.sqrt(hash(i, 2, 9)) * R * .95; sm.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 4 + hash(i, 3, 9) * 9, th: hash(i, 4, 9) * .9 }) }
  return GEO[b.key] = { plates, lm, sm };
}

/* ---------- drawing helpers (world -> screen via PB.iso) ---------- */
function cam(o) { return { cx: o.w / 2, cy: o.h / 2 + 6, k: K } }
function P(c, x, y) { return PB.iso(c, x, y, 0) }
function pathPoly(g, c, pts, close, dy = 0) { for (let i = 0; i < pts.length; i++) { const s = P(c, pts[i][0], pts[i][1]); i ? g.lineTo(s[0], s[1] + dy) : g.moveTo(s[0], s[1] + dy) } if (close) g.closePath() }
function arcPts(r, a0, a1, n = 40, w = null) { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, rr = w ? r * w(a) : r; o.push([Math.cos(a) * rr, Math.sin(a) * rr]) } return o }
function circPath(g, c, x, y, r, w) { const o = []; for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, rr = r * (w ? w(a) : 1); o.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]) } pathPoly(g, c, o, true) }
const vis = (m, rv) => clamp((m - rv) / .22, 0, 1);

/* machinery plan (world coords): returns pulse paths too */
function machinery(g, c, b, geom, m, alphaMul, leak) {
  const mc = PB.mix(b.mach, b.machHi, .45), hi = b.machHi;
  g.lineCap = 'round'; g.lineJoin = 'round';
  // hex plate seam grid under the surface (every stage; faint)
  if (!leak) {
    const a = vis(m, 0) * .0 + clamp(m * 1.4, 0, .5) * alphaMul;
    if (a > .01) { g.strokeStyle = PB.rgba(mc, a * .75); g.lineWidth = 1; g.beginPath(); for (const p of geom.plates) pathPoly(g, c, p.pts, true); g.stroke() }
  }
  // concentric ring machines (segmented arcs, double lines)
  const rings = [[.3, .22, 7, 3], [.55, .34, 10, 3], [.8, .5, 14, 4], [.965, .62, 20, 5]];
  for (const [rf, rv, segs, wd] of rings) {
    const v = vis(m, rv) * alphaMul * (leak ? .3 : 1); if (v <= .01) continue;
    for (let i = 0; i < segs; i++) {
      const a0 = i / segs * TAU + .03, a1 = (i + .82) / segs * TAU;
      g.strokeStyle = PB.rgba(mc, v * .95); g.lineWidth = 1.4;
      for (const dr of [-wd / 2, wd / 2]) { g.beginPath(); pathPoly(g, c, arcPts(R * rf + dr, a0, a1, 14), false); g.stroke() }
      if (!leak && i % 3 === 0) { g.fillStyle = PB.rgba('#3b434b', v); g.strokeStyle = PB.rgba(hi, v * .7); const am = (a0 + a1) / 2, hw = .05 / rf; g.beginPath(); pathPoly(g, c, arcPts(R * rf - wd, am - hw, am + hw, 4).concat(arcPts(R * rf + wd, am + hw, am - hw, 4)), true); g.fill(); g.stroke() }
    }
  }
  if (leak) return;
  // spokes: snapped conduits between rings
  const sv = vis(m, .4) * alphaMul;
  if (sv > .01) {
    g.strokeStyle = PB.rgba(mc, sv * .9); g.lineWidth = 1; g.setLineDash([9, 5]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .13, r0 = R * (i % 2 ? .3 : .55), r1 = R * (i % 2 ? .8 : .965); g.beginPath(); pathPoly(g, c, [[Math.cos(a) * r0, Math.sin(a) * r0], [Math.cos(a) * r1, Math.sin(a) * r1]], false); g.stroke() }
    g.setLineDash([]);
  }
  // landmarks: vents / crater ring machines
  for (const L of geom.lm) {
    const v = vis(m, .5 + L.th * .25) * alphaMul; if (v <= .01) continue;
    for (let j = 1; j <= 3; j++) { g.strokeStyle = PB.rgba(j === 3 ? hi : mc, v * (j === 3 ? .8 : .9)); g.lineWidth = j === 3 ? 1.4 : 1; g.beginPath(); circPath(g, c, L.x, L.y, L.r * j / 3.4); g.stroke() }
    g.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, p0 = [L.x + Math.cos(a) * L.r * .3, L.y + Math.sin(a) * L.r * .3], p1 = [L.x + Math.cos(a) * L.r * .95, L.y + Math.sin(a) * L.r * .95]; pathPoly(g, c, [p0, p1], false) }
    g.strokeStyle = PB.rgba(mc, v * .6); g.stroke();
  }
  // central hub (iris of hex rings), last to wake
  const hv = vis(m, .8) * alphaMul;
  if (hv > .01) {
    for (let j = 1; j <= 4; j++) { g.strokeStyle = PB.rgba(j % 2 ? mc : hi, hv * (.5 + j * .1)); g.lineWidth = 1.2; g.beginPath(); const o = []; for (let k = 0; k <= 6; k++) { const a = k / 6 * TAU + TAU / 12; o.push([Math.cos(a) * 22 * j, Math.sin(a) * 22 * j]) } pathPoly(g, c, o, true); g.stroke() }
  }
}

function paintLayer(g, o, b, idx) {
  const c = cam(o), geom = geo(b), d = D[idx], m = M[idx];
  g.fillStyle = PB.TOK.bg; g.fillRect(0, 0, o.w, o.h);
  // outside the ring: stepped bedrock shelves (jagged, darker than the ground)
  [R + 150, R + 95, R + 48].forEach((rr, i) => { g.fillStyle = b.shelf[i]; g.beginPath(); circPath(g, c, 0, 0, rr, a => wob(a * (1.3 + i * .4) + i) * (1 + .03 * Math.sin(a * 19 + i * 3))); g.fill(); g.strokeStyle = PB.rgba('#4a4d52', .28); g.lineWidth = 1; g.stroke() });
  // substrate disc
  g.fillStyle = b.sub; g.beginPath(); circPath(g, c, 0, 0, R * 1.02); g.fill();
  machinery(g, c, b, geom, m, 1, false);
  // remaining surface plates: raised, side face, top, specks
  const lo = b.low, hi = b.high;
  for (const p of geom.plates) {
    if (p.th <= d) continue;
    g.fillStyle = '#17181a'; g.beginPath(); pathPoly(g, c, p.pts, true, 2.2); g.fill();
    g.fillStyle = PB.mix(lo, hi, .15 + p.sh * .7); g.beginPath(); pathPoly(g, c, p.pts, true); g.fill();
    g.strokeStyle = 'rgba(14,16,19,.85)'; g.lineWidth = 1; g.stroke();
  }
  if (b.ember) {   // dim desaturated ember deep in cracks between neighbouring plates, only while crust still covers
    const e = clamp(1 - d * 1.05, 0, 1) * clamp(d * 9 + .35, 0, 1);
    if (e > .02) {
      g.strokeStyle = PB.rgba(b.ember, .35 * e); g.lineWidth = 1.2; g.beginPath();
      for (const p of geom.plates) if (p.th > d) for (let k = 0; k < 6; k++) { const a = p.pts[k], z = p.pts[(k + 1) % 6]; if (hash(a[0] + z[0], a[1] + z[1], 8) < .035) pathPoly(g, c, [a, z], false) }
      g.stroke();
    }
  }
  // small craters / rocks / ash mounds ride on surviving plates
  for (const s of geom.sm) {
    if (s.th <= d) continue; const q = P(c, s.x, s.y), rx = s.r * 1.2247 * K * .6, ry = s.r * .7071 * K * .6;
    g.fillStyle = PB.rgba('#1c1d1f', .5); g.beginPath(); g.ellipse(q[0], q[1], rx, ry, 0, 0, TAU); g.fill();
    g.strokeStyle = PB.rgba(b.rimHi, .35); g.lineWidth = 1; g.beginPath(); g.ellipse(q[0], q[1] - 1, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  }
  // landmarks (cones / craters) stay until peeled
  for (const L of geom.lm) {
    if (L.th <= d) continue;
    g.fillStyle = PB.mix(b.low, b.high, .55); g.beginPath(); circPath(g, c, L.x, L.y, L.r, a => wob(a * 2)); g.fill();
    g.fillStyle = '#1b1c1e'; g.beginPath(); circPath(g, c, L.x, L.y, L.r * .55, a => wob(a)); g.fill();
    g.strokeStyle = PB.rgba(b.rimHi, .6); g.lineWidth = 1.3; g.beginPath(); circPath(g, c, L.x, L.y, L.r, a => wob(a * 2)); g.stroke();
  }
  machinery(g, c, b, geom, m, 1, true);        // hairline leak of the lattice through the crust
  // enclosing ring, realised as caldera wall / crater rim ridge (always present; stepped band, evenodd)
  for (let j = 0; j < 3; j++) {
    g.fillStyle = PB.mix(b.rimLo, b.rimHi, j * .3); g.beginPath();
    circPath(g, c, 0, 0, R * 1.02 + 22 - j * 6, a => wob(a * 1.7)); circPath(g, c, 0, 0, R * 1.02 + 16 - j * 6 - 4, a => wob(a * 1.7));
    g.fill('evenodd');
  }
  g.strokeStyle = PB.rgba(b.rimHi, .7); g.lineWidth = 1.2; g.beginPath(); circPath(g, c, 0, 0, R * 1.02 + 22, a => wob(a * 1.7)); g.stroke();
  const wv = vis(m, .6);   // machinery seam inside the wall
  if (wv > .01) { g.strokeStyle = PB.rgba(b.mach, wv * .8); g.lineWidth = 1; g.beginPath(); circPath(g, c, 0, 0, R * 1.02 + 12, a => wob(a * 1.7)); g.stroke() }
}

/* ---------- pulses: small light packets that run along ring arcs and spokes ---------- */
function pulsePaths(c) {
  const out = [];
  for (const rf of [.3, .55, .8, .965]) for (let q = 0; q < 2; q++) out.push({ pts: arcPts(R * rf, q * Math.PI, q * Math.PI + Math.PI * .9, 24).map(p => P(c, p[0], p[1])), rv: rf < .5 ? .3 : rf < .7 ? .4 : .55 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU * 2 + .13, r0 = R * (i % 2 ? .3 : .55), r1 = R * (i % 2 ? .8 : .965); out.push({ pts: [P(c, Math.cos(a) * r0, Math.sin(a) * r0), P(c, Math.cos(a) * r1, Math.sin(a) * r1)], rv: .5 }) }
  return out.map(p => { let L = 0; const cum = [0]; for (let i = 1; i < p.pts.length; i++) { L += Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]); cum.push(L) } return { pts: p.pts, cum, L, rv: p.rv } });
}
function at(p, u) { const d = u * p.L; let i = 1; while (i < p.cum.length - 1 && p.cum[i] < d) i++; const f = (d - p.cum[i - 1]) / ((p.cum[i] - p.cum[i - 1]) || 1); return [p.pts[i - 1][0] + (p.pts[i][0] - p.pts[i - 1][0]) * f, p.pts[i - 1][1] + (p.pts[i][1] - p.pts[i - 1][1]) * f] }

function mAt(clock) { let i = 0; while (i < T.length - 1 && clock >= T[i + 1]) i++; if (i >= T.length - 1) return M[i]; const f = (clock - T[i]) / (T[i + 1] - T[i]); return M[i] + (M[i + 1] - M[i]) * f }
const mmss = s => { s = Math.floor(s); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') };

function mkDraw(b) {
  const nm = NAMES[b.key];
  return (t, dt, ctx, o) => {
    const st = o.state, key = b.key + o.w + 'x' + o.h + '@' + o.dpr;
    if (!st.init) { st.init = 1; st.sw = new PB.Swarm(220, { radius: R - 25, inner: 40, seed: b.key === 'v' ? 21 : 33, speed: 12 }); st.pp = pulsePaths(cam(o)); st.ph = st.pp.map((_, i) => hash(i, 7, 7)); st.tx = 0; st.ty = 0 }
    const layer = i => PB.cached('w6' + key + i, o.w * o.dpr, o.h * o.dpr, g => { g.scale(o.dpr, o.dpr); paintLayer(g, o, b, i) });
    // bake at most one missing layer per frame, nearest to the current clock first
    let ci = 0; while (ci < T.length - 1 && o.clock >= T[ci + 1]) ci++;
    for (const i of [ci, ci + 1, 0, 1, 2, 3, 4, 5]) if (i < T.length && !st['b' + i]) { layer(i); st['b' + i] = 1; break }
    const f = ci < T.length - 1 ? (o.clock - T[ci]) / (T[ci + 1] - T[ci]) : 0, bl = clamp((f - .3) / .7, 0, 1), sm = bl * bl * (3 - 2 * bl);
    ctx.drawImage(layer(st['b' + ci] ? ci : 0), 0, 0, o.w, o.h);
    if (sm > 0 && st['b' + (ci + 1)]) { ctx.globalAlpha = sm; ctx.drawImage(layer(ci + 1), 0, 0, o.w, o.h); ctx.globalAlpha = 1 }
    const c = cam(o), m = mAt(o.clock);
    // pulses (the only animation in the terrain)
    const np = Math.floor(clamp((m - .35) / .65, 0, 1) * st.pp.length), halo = PB.halo('#a9bccb', 16);
    for (let i = 0; i < np; i++) { const p = st.pp[i % st.pp.length]; if (m < p.rv) continue; const u = (t * .12 + st.ph[i]) % 1, q = at(p, u); ctx.globalAlpha = .55; ctx.drawImage(halo, q[0] - 6, q[1] - 6, 12, 12); ctx.globalAlpha = 1 }
    // enemies on top: hull + pale rim must separate at every stage
    st.tx = Math.cos(t * .15) * 110; st.ty = Math.sin(t * .11) * 110;
    st.sw.update(Math.min(dt, .05), st.tx, st.ty, 3); st.sw.draw(ctx, c, { cap: 220 });
    // HUD
    ctx.fillStyle = 'rgba(5,7,10,.72)'; ctx.fillRect(8, 6, 250, 38);
    PB.label(ctx, nm[Math.min(ci + (sm > .5 ? 1 : 0), nm.length - 1)], 14, 22, PB.TOK.text, 12);
    PB.label(ctx, mmss(o.clock) + ' / 15:00 · ' + (b.key === 'v' ? 'VOLCANIC' : 'LUNAR'), 14, 37, PB.TOK.dim, 10);
    PB.label(ctx, 'VISUAL ONLY · NO COLLISION · NO MOVEMENT EFFECT', o.w - 10, o.h - 8, PB.TOK.dim, 9, 'right');
  };
}
const OPTS = { scrub: { max: 900, rate: 60 }, h: 380, bg: false };
PB.stage('w6-volcanic', mkDraw(BIO.v), OPTS);
PB.stage('w6-lunar', mkDraw(BIO.l), OPTS);
})();
