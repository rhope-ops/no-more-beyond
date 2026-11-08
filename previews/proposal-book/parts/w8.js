/* W8: BREAKER + CROWN boss art and Consumption stages (proposal book). Moves and kits are data in w8.json. */
(function () {
'use strict';
const T = PB.TOK, TAU = Math.PI * 2, clamp = PB.clamp;

/* ---- helpers: everything is drawn in iso from world offsets; a hull is a top polygon, a ground polygon and vertical edges ---- */
function poly(ctx, cam, x, y, pts, z, sc) {
  sc = sc || 1;
  for (let i = 0; i < pts.length; i++) { const s = PB.iso(cam, x + pts[i][0] * sc, y + pts[i][1] * sc, z); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); }
  ctx.closePath();
}
function ticks(ctx, cam, x, y, z, R, n, ph, len) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + ph, c = Math.cos(a), s = Math.sin(a), p = PB.iso(cam, x + c * R, y + s * R, z), q = PB.iso(cam, x + c * (R + len), y + s * (R + len), z);
    ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
  }
  ctx.stroke();
}
function eyes(ctx, cam, x, y, z, pts) {      // 3 sensor eyes: small red diamonds only
  const h = Math.max(2.2, 3.4 * cam.k), w = h * .55;
  ctx.fillStyle = T.danger; ctx.beginPath();
  for (const p of pts) { const s = PB.iso(cam, x + p[0], y + p[1], z); ctx.moveTo(s[0], s[1] - h); ctx.lineTo(s[0] + w, s[1]); ctx.lineTo(s[0], s[1] + h); ctx.lineTo(s[0] - w, s[1]); ctx.closePath(); }
  ctx.fill();
}
function veins(ctx, cam, x, y, z, segs, charge) {  // drained NVN power: purple lines on the hull, brighter with charge
  if (charge <= 0.01) return;
  ctx.strokeStyle = PB.rgba(T.nvn, .25 + .6 * charge); ctx.lineWidth = 1.2; ctx.beginPath();
  for (const g of segs) { const p = PB.iso(cam, x + g[0], y + g[1], z), q = PB.iso(cam, x + g[2], y + g[3], z); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  ctx.stroke();
}
function shadow(ctx, cam, x, y, r) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); PB.isoEllipse(ctx, cam, x, y, r); ctx.fill(); }
function lit(ctx, cam, x, y, z, r, on) {            // weak point lit: omni diamond + cached halo
  const s = PB.iso(cam, x, y, z), h = Math.max(4, r * cam.k * (on ? 1.3 : .9));
  ctx.fillStyle = on ? T.omni : T.obsidian; ctx.strokeStyle = on ? T.omni : PB.rgba(T.bone, .6); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(s[0], s[1] - h); ctx.lineTo(s[0] + h * .6, s[1]); ctx.lineTo(s[0], s[1] + h); ctx.lineTo(s[0] - h * .6, s[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (on) PB.stamp(ctx, T.omni, s[0], s[1], 26 * cam.k * 1.4 + 8, .65);
}

/* ================= BREAKER: low ram hull, twin prow jaws, rear vent ================= */
const HS = 1.3, CS = 1.25, sc2 = a => a.map(p => [p[0] * HS, p[1] * HS]);
const BH = sc2([[0, 38], [9, 27], [18, 14], [24, -2], [18, -20], [8, -28], [0, -23], [-8, -28], [-18, -20], [-24, -2], [-18, 14], [-9, 27]]);
const BJ = [sc2([[-9, 27], [-6, 47], [-1, 30]]), sc2([[9, 27], [6, 47], [1, 30]])];
PB.bossArt.BREAKER = (ctx, cam, x, y, t, o) => {
  o = o || {}; const B = o.version === 'B', k = cam.k, zt = 16;
  shadow(ctx, cam, x, y, 36 * HS);
  // omni outer accent: a flat ground ring (A solid, B broken)
  ctx.strokeStyle = PB.rgba(T.omni, .38); ctx.lineWidth = 1; if (B) ctx.setLineDash([7, 5]);
  ctx.beginPath(); PB.isoEllipse(ctx, cam, x, y, 44 * HS, 1); ctx.stroke(); ctx.setLineDash([]);
  // ground polygon + vertical edges
  ctx.fillStyle = T.obsidian; ctx.beginPath(); poly(ctx, cam, x, y, BH, 2); ctx.fill();
  ctx.strokeStyle = PB.rgba(T.bone, .3); ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i < BH.length; i += 2) { const p = PB.iso(cam, x + BH[i][0], y + BH[i][1], 2), q = PB.iso(cam, x + BH[i][0], y + BH[i][1], zt); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  ctx.stroke();
  // jaws (attached to the prow)
  ctx.fillStyle = T.obsidianLit; ctx.strokeStyle = T.bone; ctx.lineWidth = 1.4;
  for (const j of BJ) { ctx.beginPath(); poly(ctx, cam, x, y, j, zt - 2); ctx.fill(); ctx.stroke(); }
  // top plate
  ctx.fillStyle = T.obsidianLit; ctx.strokeStyle = T.bone; ctx.lineWidth = 1.5; ctx.beginPath(); poly(ctx, cam, x, y, BH, zt); ctx.fill(); ctx.stroke();
  ctx.fillStyle = T.obsidianHi; ctx.beginPath(); poly(ctx, cam, x, y, BH, zt + 1, .55); ctx.fill();
  // marks. A: three forward chevrons. B: centre keel seam + flank notches
  ctx.strokeStyle = PB.rgba(B ? T.violet : T.bone, .75); ctx.lineWidth = 1; ctx.beginPath();
  const L = (lx, ly, z) => PB.iso(cam, x + lx * HS, y + ly * HS, z);
  if (!B) { for (let c = 0; c < 3; c++) { const yy = 18 - c * 9, p = L(-12 + c * 2, yy - 6, zt + 1), m = L(0, yy, zt + 1), q = L(12 - c * 2, yy - 6, zt + 1); ctx.moveTo(p[0], p[1]); ctx.lineTo(m[0], m[1]); ctx.lineTo(q[0], q[1]); } }
  else { const a = L(0, 34, zt + 1), b = L(0, -20, zt + 1); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    for (const sx of [-1, 1]) for (let c = 0; c < 3; c++) { const p = L(sx * 17, 8 - c * 9, zt + 1), q = L(sx * 11, 6 - c * 9, zt + 1); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } }
  ctx.stroke();
  // tick ring: A 12 ticks, B 16 ticks, rotating
  ctx.strokeStyle = PB.rgba(T.bone, .8); ctx.lineWidth = 1.2; ticks(ctx, cam, x, y, 8, 30 * HS, B ? 16 : 12, t * (B ? -.5 : .45), 5);
  // 3 sensor eyes: A in a row, B in a descending arc
  eyes(ctx, cam, x, y, zt + 1.5, sc2(B ? [[-8, 17], [0, 24], [8, 17]] : [[-8, 21], [0, 21], [8, 21]]));
  // rear vent = weak point (shared A/B)
  lit(ctx, cam, x, y - 31, 12, 8, !!o.window);
  // drained NVN charge
  const ch = o.consume ? o.charge || 0 : 0;
  veins(ctx, cam, x, y, zt + 1, [[0, -18, 0, 12], [-14, -10, -6, 6], [14, -10, 6, 6], [-18, 4, -10, 16], [18, 4, 10, 16]].map(g => g.map(v => v * HS)), ch);
  if (ch > .02) { const s = PB.iso(cam, x, y, 24); PB.stamp(ctx, T.nvn, s[0], s[1], 52 * k * 1.4, .15 + .5 * ch); }
};

/* ================= CROWN: ring body, five tall prongs, petal shutters over a central jewel ================= */
PB.bossArt.CROWN = (ctx, cam, x, y, t, o) => {
  o = o || {}; const B = o.version === 'B', k = cam.k, zr = 10;
  shadow(ctx, cam, x, y, 40 * CS);
  ctx.strokeStyle = PB.rgba(T.omni, .38); ctx.lineWidth = 1; if (B) ctx.setLineDash([7, 5]);
  ctx.beginPath(); PB.isoEllipse(ctx, cam, x, y, 52 * CS, 1); ctx.stroke(); ctx.setLineDash([]);
  // ring body: outer wall (vertical band), top annulus
  const o1 = PB.iso(cam, x, y, 2), o2 = PB.iso(cam, x, y, zr), rx = 34 * CS * 1.2247 * k, ry = 34 * CS * .7071 * k;
  ctx.fillStyle = T.obsidian; ctx.beginPath(); ctx.ellipse(o1[0], o1[1], rx, ry, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = T.obsidianLit; ctx.strokeStyle = T.bone; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(o2[0], o2[1], rx, ry, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = T.obsidian; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(o2[0], o2[1], rx * .62, ry * .62, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // five prongs (crown points) rising from the ring; omni caps on A, bone double-line + violet nodes on B
  ctx.fillStyle = T.obsidianLit; ctx.strokeStyle = T.bone; ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i / 5 * TAU, c = Math.cos(a), s = Math.sin(a), perp = [-s, c];
    const b0 = PB.iso(cam, x + c * 27 * CS + perp[0] * 7, y + s * 27 * CS + perp[1] * 7, zr), b1 = PB.iso(cam, x + c * 27 * CS - perp[0] * 7, y + s * 27 * CS - perp[1] * 7, zr), tp = PB.iso(cam, x + c * 40 * CS, y + s * 40 * CS, zr + 34);
    ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(tp[0], tp[1]); ctx.lineTo(b1[0], b1[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (B) { const m = PB.iso(cam, x + c * 31 * CS, y + s * 31 * CS, zr + 12); ctx.strokeStyle = PB.rgba(T.violet, .8); ctx.beginPath(); ctx.arc(m[0], m[1], Math.max(1.6, 2.4 * k), 0, TAU); ctx.stroke(); ctx.strokeStyle = T.bone; }
    else { ctx.fillStyle = T.omni; ctx.beginPath(); ctx.arc(tp[0], tp[1], Math.max(1.4, 2 * k), 0, TAU); ctx.fill(); ctx.fillStyle = T.obsidianLit; }
  }
  // petal shutters over the jewel (weak point): closed = lids; window = retracted outward
  const open = o.window ? 1 : 0, jz = zr + 18, J = PB.iso(cam, x, y, jz);
  ctx.strokeStyle = PB.rgba(T.bone, .85); ctx.lineWidth = 1.1; ctx.fillStyle = T.obsidianHi;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i + .5) / 5 * TAU, a0 = a - .55, a1 = a + .55, r0 = (open ? 13 : 2) * CS, r1 = (open ? 22 : 15) * CS;
    const p0 = PB.iso(cam, x + Math.cos(a0) * r0, y + Math.sin(a0) * r0, jz + (open ? -2 : 1)), p1 = PB.iso(cam, x + Math.cos(a1) * r0, y + Math.sin(a1) * r0, jz + (open ? -2 : 1)), p2 = PB.iso(cam, x + Math.cos(a) * r1, y + Math.sin(a) * r1, jz + (open ? -2 : 1));
    ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p1[0], p1[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  lit(ctx, cam, x, y, jz, 7, !!o.window);
  // tick ring: A 12 ticks, B 18 ticks; the ring floats above the body
  ctx.strokeStyle = PB.rgba(T.bone, .8); ctx.lineWidth = 1.2; ticks(ctx, cam, x, y, 22, 44 * CS, B ? 18 : 12, t * (B ? -.35 : .3), 5);
  // 3 sensor eyes on the ring's front arc: A spaced wide, B clustered
  eyes(ctx, cam, x, y, zr + 1.5, (B ? [[-5, 31], [0, 33], [5, 31]] : [[-13, 29], [0, 33], [13, 29]]).map(p => [p[0] * CS, p[1] * CS]));
  const ch = o.consume ? o.charge || 0 : 0, segs = [];
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i / 5 * TAU; segs.push([Math.cos(a) * 14 * CS, Math.sin(a) * 14 * CS, Math.cos(a) * 29 * CS, Math.sin(a) * 29 * CS]); }
  veins(ctx, cam, x, y, zr + 1, segs, ch);
  if (ch > .02) PB.stamp(ctx, T.nvn, J[0], J[1], 46 * k * 1.4, .15 + .5 * ch);
};

/* ================= Consumption: one stage per title (A/B share it) ================= */
PB.consumeStage('w8-consume-breaker', { style: 'dendrite', branches: 14, accent: T.omni, art: 'BREAKER', n: 2000, cap: 360, seed: 8 });
PB.consumeStage('w8-consume-crown', { style: 'terrace', branches: 20, accent: T.omni, art: 'CROWN', n: 2000, cap: 360, seed: 9 });
})();
