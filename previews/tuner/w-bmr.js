/* Visual Tuner module: BMR Needle Rail (ported from proposal-book stage w1-bmr-5 / w1-bmr-6). Defaults reproduce the book look. */
(function () {
'use strict';

const T = PB.TOK, TAU = Math.PI * 2, PH = ['RANK 1', 'RANK 10', 'LEGENDARY', 'MYTHIC'], LOOP = 16, PHL = 4;
const eo = u => { u = u < 0 ? 0 : u > 1 ? 1 : u; return 1 - (1 - u) * (1 - u) * (1 - u) };
const hash = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s) };
const D4 = [4, 5], NODASH = [];
const C_SYS = T.sys, C_NVN = T.nvn, C_OMNI = T.omni;
const rg = PB.rgba;
let PX = 0, PY = 0;
function sc(cam, x, y, z) { PX = cam.cx + (x - y) * .8660254 * cam.k; PY = cam.cy + ((x + y) * .5 - (z || 0)) * cam.k }
function seg(ctx, cam, x0, y0, x1, y1, z) { sc(cam, x0, y0, z); ctx.moveTo(PX, PY); sc(cam, x1, y1, z); ctx.lineTo(PX, PY) }
function ell(ctx, cam, x, y, r, z) { sc(cam, x, y, z); const rx = r * 1.2247449 * cam.k; ctx.moveTo(PX + rx, PY); ctx.ellipse(PX, PY, rx, Math.max(.1, r * .7071068 * cam.k), 0, 0, TAU) }
function fig(ctx, cam, x, y, a, col) {
  ctx.strokeStyle = rg(col || C_SYS, a); ctx.lineWidth = 1.2; ctx.beginPath(); ell(ctx, cam, x, y, 6, 0); seg(ctx, cam, x, y, x, y, 0);
  sc(cam, x, y, 0); ctx.moveTo(PX, PY); sc(cam, x, y, 15); ctx.lineTo(PX, PY);
  ctx.moveTo(PX, PY - 4 * cam.k); ctx.lineTo(PX + 3 * cam.k, PY); ctx.lineTo(PX, PY + 4 * cam.k); ctx.lineTo(PX - 3 * cam.k, PY); ctx.closePath(); ctx.stroke();
}

/* ---------- shared pools ---------- */
class Rig { // swarm + spatial grid + delayed respawn queue
  constructor(n, seed, R, speed, spawn) {
    this.n = n; this.R = R; this.sw = new PB.Swarm(n, { radius: R, inner: 40, seed, speed }); this.spawn = spawn;
    this.q = new Int32Array(n + 1); this.qt = new Float32Array(n + 1); this.qh = 0; this.qn = 0;
    this.cs = 40; this.off = R + 120; this.G = Math.ceil(2 * this.off / this.cs);
    this.cstart = new Int32Array(this.G * this.G + 2); this.cidx = new Int32Array(n); this.cell = new Int32Array(n);
  }
  reset() { this.sw.reset(); this.qh = this.qn = 0; for (let i = 0; i < this.n; i++) this.sw.hp[i] = 1 + this.sw.rank[i] }
  gc(v) { const c = Math.floor((v + this.off) / this.cs); return c < 0 ? 0 : c >= this.G ? this.G - 1 : c }
  build() {
    const s = this.sw, G = this.G, cs = this.cstart; cs.fill(0);
    for (let i = 0; i < this.n; i++) { if (!s.alive[i]) continue; const c = this.gc(s.y[i]) * G + this.gc(s.x[i]); this.cell[i] = c; cs[c + 1]++ }
    for (let c = 0; c < G * G; c++) cs[c + 1] += cs[c];
    const fill = this._f || (this._f = new Int32Array(G * G)); fill.fill(0);
    for (let i = 0; i < this.n; i++) { if (!s.alive[i]) continue; const c = this.cell[i]; this.cidx[cs[c] + fill[c]++] = i }
  }
  kill(i, t) { const s = this.sw; if (!s.alive[i]) return; s.kill(i); this.q[(this.qh + this.qn) % (this.n + 1)] = i; this.qt[(this.qh + this.qn) % (this.n + 1)] = t; this.qn++ }
  revive(t) {
    const s = this.sw;
    while (this.qn && t - this.qt[this.qh] > 1.3) { const i = this.q[this.qh]; this.qh = (this.qh + 1) % (this.n + 1); this.qn--; this.spawn(s, i, this.R); s.alive[i] = 1; s.count++; s.hp[i] = 1 + s.rank[i] }
  }
}
function spawnFar(s, i, R) { const a = (Math.random() - .5) * 2.4, d = R * (.55 + .45 * Math.random()); s.x[i] = Math.cos(a) * d; s.y[i] = Math.sin(a) * d }
function spawnRim(s, i, R) { const a = Math.random() * TAU, d = R * (.8 + .2 * Math.random()); s.x[i] = Math.cos(a) * d; s.y[i] = Math.sin(a) * d }

class Pts { // sparks/shards, cap 180 = engine particle budget (design.md 15)
  constructor(cap) { this.cap = cap; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.vx = new Float32Array(cap); this.vy = new Float32Array(cap); this.l = new Float32Array(cap); this.h = 0 }
  clear() { this.l.fill(0) }
  add(x, y, vx, vy, l) { const i = this.h; this.h = (i + 1) % this.cap; this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.l[i] = l }
  draw(ctx, cam, dt, col, alpha) {
    const kx = .8660254 * cam.k, ky = .5 * cam.k, d = 1 - 3 * dt;
    ctx.strokeStyle = rg(col, alpha); ctx.lineWidth = 1.4; ctx.beginPath();
    for (let i = 0; i < this.cap; i++) {
      if (this.l[i] <= 0) continue; this.l[i] -= dt; this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.vx[i] *= d; this.vy[i] *= d;
      const sx = cam.cx + (this.x[i] - this.y[i]) * kx, sy = cam.cy + (this.x[i] + this.y[i]) * ky - 8 * cam.k;
      ctx.moveTo(sx, sy); ctx.lineTo(sx - (this.vx[i] - this.vy[i]) * kx * .05, sy - (this.vx[i] + this.vy[i]) * ky * .05);
    }
    ctx.stroke();
  }
}
class Marks { // short impact glyphs; kinds 0 ellipse 1 diamond 2 chevron 3 cross 4 break
  constructor(cap) { this.cap = cap; this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.a = new Float32Array(cap); this.age = new Float32Array(cap).fill(9); this.kind = new Uint8Array(cap); this.h = 0 }
  clear() { this.age.fill(9) }
  add(x, y, kind, a) { const i = this.h; this.h = (i + 1) % this.cap; this.x[i] = x; this.y[i] = y; this.kind[i] = kind; this.a[i] = a || 0; this.age[i] = 0 }
  draw(ctx, cam, dt, col, alpha, sz, life) {
    const k = cam.k * sz; ctx.strokeStyle = rg(col, alpha); ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < this.cap; i++) {
      if (this.age[i] > life) continue; this.age[i] += dt; const u = this.age[i] / life, kd = this.kind[i], s = (3 + u * (kd === 4 ? 14 : 8)) * k;
      sc(cam, this.x[i], this.y[i], 8); const x = PX, y = PY;
      if (kd === 0) { ctx.moveTo(x + s * 1.2, y); ctx.ellipse(x, y, s * 1.2, s * .7, 0, 0, TAU) }
      else if (kd === 1) { ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath() }
      else if (kd === 2) { const c = Math.cos(this.a[i]), sn = Math.sin(this.a[i]), tx = x + (c - sn) * .866 * s * 1.2, ty = y + (c + sn) * .5 * s * 1.2, bx = -(c - sn) * .866 * s, by = -(c + sn) * .5 * s, px = -(-sn - c) * .866 * s * .8, py = -(-sn + c) * .5 * s * .8; ctx.moveTo(tx + bx + px, ty + by + py); ctx.lineTo(tx, ty); ctx.lineTo(tx + bx - px, ty + by - py) }
      else if (kd === 3) { ctx.moveTo(x - s, y - s * .6); ctx.lineTo(x + s, y + s * .6); ctx.moveTo(x + s, y - s * .6); ctx.lineTo(x - s, y + s * .6) }
      else { ctx.moveTo(x + s * 1.2, y); ctx.ellipse(x, y, s * 1.2, s * .7, 0, 0, TAU); ctx.moveTo(x - s * 1.6, y); ctx.lineTo(x - s * 2.2, y); ctx.moveTo(x + s * 1.6, y); ctx.lineTo(x + s * 2.2, y); ctx.moveTo(x, y - s * 1.0); ctx.lineTo(x, y - s * 1.5); ctx.moveTo(x, y + s * 1.0); ctx.lineTo(x, y + s * 1.5) }
    }
    ctx.stroke();
  }
}
const SPEED = 1250, RANGE = 560, BR = 280, PLX = -330, PLY = 0, CAP = 420, LC = 110, GL = .8;
const BP = { fan: [1, 5, 7, 9], pierce: [1, 6, 8, 10], rate: [11.8, 18, 18, 22], dmg: [.34, .5, .55, .7] };
const BODY = [16, 40, 90, 130], TRAIL = [70, 160, 300, 420], WID = [2.4, 1.8, 1.6, 1.6], ETCH = [.01, .1, .18, .28];
function hud(ctx, o, ph, detail, n) {
  PB.label(ctx, PH[ph], 12, 22, ph === 3 ? C_OMNI : C_SYS, 14); PB.label(ctx, detail, 12, 38, T.dim, 10);
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i === ph ? (ph === 3 ? C_OMNI : C_SYS) : 'rgba(255,255,255,.12)'; ctx.fillRect(o.w - 12 - (4 - i) * 22, 14, 18, 3) }
  PB.label(ctx, 'DUMMIES ' + n, o.w - 12, 34, T.dim, 10, 'right');
}
const M = { N: 0 }; // pools (rebuilt when the dummy count slider moves)
function pools(N) {
  M.N = N; M.rig = new Rig(N, 24, BR, 6, spawnFar);
  M.rx = new Float32Array(CAP); M.ry = new Float32Array(CAP); M.ux = new Float32Array(CAP); M.uy = new Float32Array(CAP); M.ox = new Float32Array(CAP); M.oy = new Float32Array(CAP); M.age = new Float32Array(CAP);
  M.eflag = new Uint8Array(CAP); M.pcT = new Float32Array(48); M.pcA = new Float32Array(48); M.pl = new Int8Array(CAP); M.rid = new Int32Array(CAP); M.hitBy = new Int32Array(N);
  M.lx0 = new Float32Array(LC); M.ly0 = new Float32Array(LC); M.lx1 = new Float32Array(LC); M.ly1 = new Float32Array(LC); M.lage = new Float32Array(LC).fill(9); M.lflag = new Uint8Array(LC);
  M.pt = new Pts(180); M.mk = new Marks(96);
}
function killFx(pt, mk, x, y, n, lifeS) { for (let j = 0; j < n; j++) { const a = Math.random() * TAU, v = 40 + Math.random() * 70; pt.add(x, y, Math.cos(a) * v, Math.sin(a) * v, (.35 + Math.random() * .2) * lifeS) } mk.add(x, y, 4, 0) }

registerModule({
  key: 'wfx-bmr', group: 'Weapon effects \u00b7 picks', name: 'BMR \u00b7 Needle Rail', loop: 16,
  role: 'Fast needle rounds in a tight 0.3 rad fan. The filament grows from a slug at Rank 1 into a Lance Etch lance at Mythic. Turn Postcognition on to add one shadow BMR that replays each shot 0.33 s later.',
  params: () => [
    H('Round'), R('len', 'Body length scale', .5, 2, .05, 1), R('trail', 'Streak length scale', .5, 2, .05, 1), R('width', 'Line width scale', .5, 2, .05, 1),
    R('spread', 'Fan spread (rad)', .1, .6, .01, .3), R('rate', 'Fire rate scale', .5, 1.5, .05, 1), R('count', 'Round count scale', .5, 1.5, .05, 1),
    H('Escalation'), R('esc', 'Lance Etch escalation', 0, 1, .01, 1), R('after', 'Afterimage (ground etch) strength', 0, 3, .05, 1), R('glow', 'Muzzle glow', 0, 2, .05, 1),
    H('Impact and kill'), R('imp', 'Impact mark size', .5, 2, .05, 1), R('burst', 'Kill burst size', 0, 2, .1, 1), R('burstT', 'Burst duration', .5, 2, .05, 1),
    H('Postcognition and scene'), SEL('postcog', 'Postcognition', [['0', 'Off'], ['1', 'On']], '0'), R('echo', 'Echo strength', .2, 1.5, .05, 1), R('swarm', 'Dummies', 300, 2000, 100, 1500)
  ],
  draw(t, dt, ctx, o) {
    const P = o.p, pc = +P.postcog === 1, N = Math.max(100, Math.min(2000, Math.round(P.swarm / 100) * 100));
    if (M.N !== N) pools(N);
    const rig = M.rig, rx = M.rx, ry = M.ry, ux = M.ux, uy = M.uy, ox = M.ox, oy = M.oy, age = M.age, eflag = M.eflag, pl = M.pl, rid = M.rid, hitBy = M.hitBy;
    const lx0 = M.lx0, ly0 = M.ly0, lx1 = M.lx1, ly1 = M.ly1, lage = M.lage, lflag = M.lflag, pt = M.pt, mk = M.mk, pcT = M.pcT, pcA = M.pcA;
    const S = o.state;
    if (!S.init) { S.init = 1; rig.reset(); S.rn = 0; S.ser = 1; S.pch = S.pcn = 0; S.lh = 0; lflag.fill(0); hitBy.fill(0); lage.fill(9); pt.clear(); mk.clear(); S.cd = 0; S.shots = 0; S.mz = 0 }
    let rn = S.rn, ser = S.ser, pch = S.pch, pcn = S.pcn;
    const addLine = (a, b, c, d, f) => { const i = S.lh; lflag[i] = f || 0; S.lh = (i + 1) % LC; lx0[i] = a; ly0[i] = b; lx1[i] = c; ly1[i] = d; lage[i] = 0 };
    const ph = PB.tierOf(o, Math.min(PHL - 1, (t / 4) | 0)), esc = P.esc, mix = (a, b) => a + (b - a) * esc;
    const fanN = Math.max(1, Math.min(12, Math.round(BP.fan[ph] * P.count))), rate = BP.rate[ph] * P.rate, dmg = BP.dmg[ph], spread = P.spread, dly = .33;
    const bodyL = mix(BODY[0], BODY[ph]) * P.len, trailL = mix(TRAIL[0], TRAIL[ph]) * P.trail, lw = mix(WID[0], WID[ph]) * P.width, lineLife = ETCH[ph] * P.after * esc;
    const sw = rig.sw, G = rig.G, lifeS = P.burstT;
    const k = Math.min(.92, o.h / 470, o.w / 960), cam = PB.cam(o, k, 40, 30);
    sw.update(dt, PLX, PLY); rig.revive(t); rig.build();
    const aim = .3 * Math.sin(t * .9), ca = Math.cos(aim), sa = Math.sin(aim), mxp = PLX + ca * 12, myp = PLY + sa * 12;
    S.cd -= dt; S.mz = Math.max(0, S.mz - dt * 9);
    let guard = 0;
    while (S.cd <= 0 && guard++ < 4) {
      S.cd += 1 / rate; S.shots++; S.mz = 1;
      for (let j = 0; j < fanN && rn < CAP; j++) {
        const an = aim + (fanN > 1 ? (j / (fanN - 1) - .5) * spread : 0), i = rn++;
        rx[i] = ox[i] = mxp; ry[i] = oy[i] = myp; ux[i] = Math.cos(an); uy[i] = Math.sin(an); age[i] = 0; pl[i] = BP.pierce[ph]; rid[i] = ++ser; eflag[i] = 0;
      }
      if (pc && ph >= 2 && pcn < 48) { const q = (pch + pcn++) % 48; pcT[q] = t + dly; pcA[q] = aim }
    }
    while (pcn && t >= pcT[pch]) { /* Postcognition: one shadow BMR on the same muzzle replays the recorded aim */
      const a0 = pcA[pch]; pch = (pch + 1) % 48; pcn--;
      for (let j = 0; j < fanN && rn < CAP; j++) { const an = a0 + (fanN > 1 ? (j / (fanN - 1) - .5) * spread : 0), i = rn++, bx = PLX + Math.cos(a0) * 12, by = PLY + Math.sin(a0) * 12; rx[i] = ox[i] = bx; ry[i] = oy[i] = by; ux[i] = Math.cos(an); uy[i] = Math.sin(an); age[i] = 0; pl[i] = BP.pierce[ph]; rid[i] = ++ser; eflag[i] = 1 }
    }
    const cstart = rig.cstart, cidx = rig.cidx, sp = SPEED * dt;
    for (let i = 0; i < rn; i++) {
      const x0 = rx[i], y0 = ry[i], x1 = x0 + ux[i] * sp, y1 = y0 + uy[i] * sp, gx = rig.gc((x0 + x1) / 2), gy = rig.gc((y0 + y1) / 2);
      let dead = false;
      scan: for (let cy = gy - 1; cy <= gy + 1; cy++) {
        if (cy < 0 || cy >= G) continue;
        for (let cx = gx - 1; cx <= gx + 1; cx++) {
          if (cx < 0 || cx >= G) continue; const c = cy * G + cx;
          for (let p = cstart[c]; p < cstart[c + 1]; p++) {
            const e = cidx[p]; if (!sw.alive[e] || hitBy[e] === rid[i]) continue;
            const ex = sw.x[e] - x0, ey = sw.y[e] - y0, pj = ex * ux[i] + ey * uy[i];
            if (pj < -6 || pj > sp + 6 || Math.abs(ex * uy[i] - ey * ux[i]) > 10) continue;
            hitBy[e] = rid[i]; sw.hp[e] -= eflag[i] ? dmg * .6 : dmg; const ang = Math.atan2(uy[i], ux[i]);
            mk.add(sw.x[e], sw.y[e], eflag[i] ? 3 : (ph >= 2 ? 3 : 1), ang);
            pt.add(sw.x[e], sw.y[e], ux[i] * 160 + (Math.random() - .5) * 90, uy[i] * 160 + (Math.random() - .5) * 90, .25 * lifeS);
            if (sw.hp[e] <= 0) { killFx(pt, mk, sw.x[e], sw.y[e], Math.round(3 * P.burst), lifeS); rig.kill(e, t) }
            if (--pl[i] <= 0) { dead = true; rx[i] = sw.x[e]; ry[i] = sw.y[e]; break scan }
          }
        }
      }
      if (!dead) { rx[i] = x1; ry[i] = y1; age[i] += dt; if (age[i] * SPEED > RANGE) dead = true }
      if (dead) { if (eflag[i]) addLine(ox[i], oy[i], rx[i], ry[i], 1); else if (ph >= 1 && lineLife > .005) addLine(ox[i], oy[i], rx[i], ry[i], 0); const j = --rn; if (i !== j) { eflag[i] = eflag[j]; rx[i] = rx[j]; ry[i] = ry[j]; ux[i] = ux[j]; uy[i] = uy[j]; ox[i] = ox[j]; oy[i] = oy[j]; age[i] = age[j]; pl[i] = pl[j]; rid[i] = rid[j] } i-- }
    }
    S.rn = rn; S.ser = ser; S.pch = pch; S.pcn = pcn;
    /* ---- draw ---- */
    sw.draw(ctx, cam, { cap: 2000 });
    const kx = .8660254 * k, ky = .5 * k, cx0 = cam.cx, cy0 = cam.cy, Z = 7 * k;
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    /* pass 1: dim streaks, brief ground afterimage, Legendary twin layer */
    ctx.strokeStyle = rg(C_SYS, .4); ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < LC; i++) { const LL = lflag[i] ? GL : lineLife; if (lage[i] > LL) continue; lage[i] += dt; if (lflag[i]) continue; if (lage[i] > LL * .5 && (i & 1)) continue; seg(ctx, cam, lx0[i], ly0[i], lx1[i], ly1[i], 7) }
    for (let i = 0; i < rn; i++) {
      if (eflag[i]) continue;
      const L = Math.min(Math.hypot(rx[i] - ox[i], ry[i] - oy[i]), trailL);
      const sx = cx0 + (rx[i] - ry[i]) * kx, sy = cy0 + (rx[i] + ry[i]) * ky - Z, dx = (ux[i] - uy[i]) * kx * L, dy = (ux[i] + uy[i]) * ky * L; ctx.moveTo(sx - dx, sy - dy); ctx.lineTo(sx, sy);
      if (ph >= 2) { const nx = -uy[i] * 3.5, ny = ux[i] * 3.5, L2 = L * .6; seg(ctx, cam, rx[i] + nx - ux[i] * L2, ry[i] + ny - uy[i] * L2, rx[i] + nx, ry[i] + ny, 7); seg(ctx, cam, rx[i] - nx - ux[i] * L2, ry[i] - ny - uy[i] * L2, rx[i] - nx, ry[i] - ny, 7) }
    }
    ctx.stroke();
    /* pass 2: bright needle bodies */
    ctx.strokeStyle = rg(C_SYS, 1); ctx.beginPath(); ctx.lineWidth = lw; if (ph === 0 || esc < .3) ctx.lineCap = 'round';
    for (let i = 0; i < rn; i++) { if (eflag[i]) continue; const L = Math.min(bodyL, Math.hypot(rx[i] - ox[i], ry[i] - oy[i]) + 1); seg(ctx, cam, rx[i] - ux[i] * L, ry[i] - uy[i] * L, rx[i], ry[i], 7) }
    ctx.stroke(); ctx.lineCap = 'butt';
    /* pass 3: NVN thread (Legendary, Mythic) then omni core (Mythic) */
    if (ph >= 2) {
      ctx.lineWidth = 1; ctx.strokeStyle = rg(C_NVN, .95); ctx.beginPath();
      for (let i = 0; i < rn; i++) { if (eflag[i]) continue; const L = Math.min(30, Math.hypot(rx[i] - ox[i], ry[i] - oy[i]) + 1); seg(ctx, cam, rx[i] - ux[i] * L, ry[i] - uy[i] * L, rx[i], ry[i], 7.5) }
      ctx.stroke();
      if (ph === 3) { ctx.lineWidth = 1.6; ctx.strokeStyle = C_OMNI; ctx.beginPath(); for (let i = 0; i < rn; i++) if (!eflag[i]) { const L = Math.min(6, Math.hypot(rx[i] - ox[i], ry[i] - oy[i]) + 1); seg(ctx, cam, rx[i] - ux[i] * L, ry[i] - uy[i] * L, rx[i], ry[i], 7.5) } ctx.stroke() }
    }
    /* ghost pass (Postcognition echoes): Lance Etch afterimage look */
    if (pc) {
      const ea = Math.min(1, .5 * P.echo); ctx.strokeStyle = rg(C_SYS, ea); ctx.lineWidth = 1.2; ctx.beginPath();
      for (let i = 0; i < LC; i++) if (lflag[i] && lage[i] < GL) seg(ctx, cam, lx0[i], ly0[i], lx1[i], ly1[i], 0);
      for (let i = 0; i < rn; i++) if (eflag[i]) { const L = Math.min(Math.hypot(rx[i] - ox[i], ry[i] - oy[i]), 260); seg(ctx, cam, rx[i] - ux[i] * L, ry[i] - uy[i] * L, rx[i], ry[i], 7) }
      ctx.stroke(); ctx.strokeStyle = rg(C_NVN, Math.min(1, .8 * P.echo)); ctx.beginPath();
      for (let i = 0; i < rn; i++) if (eflag[i]) { const L = Math.min(20, Math.hypot(rx[i] - ox[i], ry[i] - oy[i]) + 1); seg(ctx, cam, rx[i] - ux[i] * L, ry[i] - uy[i] * L, rx[i], ry[i], 7.5) }
      ctx.stroke();
    }
    /* pass 4: impact marks and shards */
    mk.draw(ctx, cam, dt, ph === 3 ? C_OMNI : C_SYS, .95, P.imp, .26 * lifeS); pt.draw(ctx, cam, dt, ph >= 2 ? C_NVN : C_SYS, .9);
    fig(ctx, cam, PLX, PLY, .95, C_SYS); if (pc && ph >= 2) fig(ctx, cam, PLX, PLY, .6, C_NVN);
    sc(cam, mxp, myp, 8); if (S.mz > 0 && P.glow > 0) PB.stamp(ctx, ph === 3 ? C_OMNI : C_SYS, PX, PY, (10 + 12 * S.mz) * P.glow, Math.min(1, .6 * S.mz * P.glow));
    hud(ctx, o, ph, 'NEEDLE RAIL' + (pc ? ' + POSTCOGNITION' : '') + ' \u00b7 ' + fanN + ' ROUND' + (fanN > 1 ? 'S' : '') + ' IN ' + spread.toFixed(2) + ' RAD FAN \u00b7 PIERCE ' + BP.pierce[ph] + (pc && ph >= 2 ? ' \u00b7 ECHO 0.33 S' : ''), sw.count);
  }
});
})();
