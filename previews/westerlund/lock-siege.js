// Draws what only a battle of several types has (lock-mix.js): the great gun of a siege ship that charges, its shot, missiles on their way and the decoys that draw them off
//   const s = new Siege(stage)   s.start(f)   s.hear(e): true: the stage draws nothing of its own for this   s.draw(t) once for each picture, between pack.begin() and pack.end()
// Red is what comes at the player, whoever fires it. The charge looks like that of his own great gun (lock-great.js): light runs together at the mouth. A line goes from there to his ship: thin while it charges, bright and restless when the aim stands
import { V, WHITE, bang, rnd, sat } from './duel-fx.js'; import { flame, way } from './show-weapons-kit.js'; import { MIX, SHOT as FLY, wayOf, strayed, strays } from './lock-mix.js'; import { isNeven } from './lock-neven.js';
const RED = [2.1, .5, .28], HOT = [2.4, 1.15, .5], FLARE = [2.2, 1.6, .9], NEV = [.32, 1.48, 2.75], NEV_HOT = [1.55, 2.1, 3.1], NEV_VIO = [.92, .26, 2.65], P = V(), Q = V(), D = V(), A = V(), B = V(), U = V(), S3 = (x) => ((x = sat(x)), x * x * (3 - 2 * x)), TAU = Math.PI * 2;
export const SHOT = { ...FLY, beside: 90 /* m before it is level with him when time stops */, trail: .9, wide: 0 /* m between a shot that misses and his hull */ };
export class Siege {
  constructor(stage) { this.st = stage; this.f = null; this.g = 0; this.l = []; this.shots = []; this.pops = []; }
  start(f) { this.f = f; this.g = 0; this.l = []; this.shots = []; this.pops = []; }
  mouth(k, weapon = 'railgun') {
    if (weapon === 'nevenium_lance') {
      const c = this.st.reel.ships[k], p = V(0, c.box.max.y * .94, 0).applyMatrix4(c.g.matrixWorld);
      const y = (this.f?.s[k]?.mount?.yaw || 0) * Math.PI / 180;
      const dir = V(Math.cos(y), 0, Math.sin(y)).transformDirection(c.g.matrixWorld).normalize();
      return { muzzle: p, dir };
    }
    return this.st.mouth({ k, to: 0, gun: 'lance' });
  }
  // four tubes that lie far from each other
  tubes(k) { const a = this.st.arms?.[k]; if (a?.cells.length) return [0, 1, 2, 3].map((j) => a.tube(j, this.st.reel.ships[0].g.position)); const c = this.st.reel.ships[k], l = (c.u.mouths || []).filter((m) => m.kind === 'cell'); return [0, 1, 2, 3].map((j) => { const m = l[Math.floor((j + .5) / 4 * l.length)]; return m ? { p: m.p.clone(), d: m.d.clone() } : { p: V(0, c.box.max.y, 0), d: V(0, 1, 0) }; }); }
  hear(e) {
    const { f, st } = this; if (!f?.mix) return false; if (e.kind === 'salvo') this.l.push({ A: f.mix.air, k: e.k, m: this.tubes(e.k), was: [], end: null }); if (e.kind === 'strays') { const q = this.l.findLast((x) => x.end == null); if (q) { q.free = { t: e.t, l: Object.fromEntries(e.l.map((o) => [o.j, { ...o }])) }; q.end = Math.max(e.t, ...e.l.map((o) => o.at + MIX.stray.past)); } } if (e.kind === 'stray') { if (e.hit) st.quake = .012; return true; }
    if (e.kind === 'salvoends') { const q = this.l.findLast((x) => x.end == null); if (q) q.end = e.t; if (e.left) st.quake = .02; }
    if (e.kind === 'mountoff') { this.pops.push({ k: e.k, at: e.t }); st.quake = Math.max(st.quake || 0, .018); return false; }
    if (e.kind === 'passes') { const q = this.shots.at(-1); if (q) q.level = e.t; } if (e.kind !== 'shot') return false; if (e.by4 === 'salvo' || e.by4 === 'torpedo') return true;
    const weapon = isNeven(e.gun) ? e.gun : isNeven(e.by4) ? e.by4 : (e.gun === 'siege' || e.by4 === 'siege') ? 'railgun' : null;
    if (!weapon) return false;
    this.shots.push({ k: e.k, weapon, go: e.go, miss: !!e.miss, was: e.was, lost: e.lost || 0, bone: e.bone, level: null, holed: false }); if (!e.miss) st.quake = .03; return !!e.miss || isNeven(weapon);
  }
  draw(t) {
    const { f, st } = this; if (!f?.mix) return; const { fx, cam } = { fx: st.api.fx, cam: st.cam.position }, me = st.reel.ships[0].g.position, thick = (p) => p.distanceTo(cam) * .0011; const C = f.mix.siege, k = C?.k ?? this.k, weapon = C?.weapon ?? this.weapon ?? 'railgun', want = C ? (C.hit == null ? .7 * sat(f.s[C.k].T) : .7 + .3 * sat(1 - (C.hit - f.t) / MIX.siege.aim)) : 0, dt = Math.min(.1, st.dt || 0); if (C) { this.k = C.k; this.weapon = C.weapon; } this.g += (want - this.g) * (1 - Math.exp(-dt * (want < this.g ? 9 : 5)));
    if (k && this.g > .01 && !st.wrecks[k]) {
      const nev = isNeven(weapon), { muzzle: p, dir } = this.mouth(k, weapon), L = st.reel.ships[k].len, g = this.g, s = st.sec, aimed = C?.hit != null, beat = aimed ? .78 + .22 * Math.sin(s * 34) : 1, w = Math.max(1, p.distanceTo(cam) / 2600), col = nev ? NEV_VIO : RED, hot = nev ? NEV_HOT : HOT; P.copy(p);
      for (let i = 0; i < 30; i++) { const u = (s * (.9 + 1.6 * g) + i / 30 + rnd(i) * .2) % 1, q = (1 - u) ** 1.6, a = rnd(i * 3 + 1) * TAU, h = rnd(i * 3 + 2) * 2 - 1, r = L * (.1 + .16 * rnd(i * 3)) * q, z = Math.sqrt(1 - h * h); D.set(Math.cos(a) * z, h, Math.sin(a) * z); A.copy(P).addScaledVector(D, r); B.copy(P).addScaledVector(D, r + L * .035 * (.3 + q)); const n = 1.4 * g * u; fx.line(B.x, B.y, B.z, A.x, A.y, A.z, .8 * w, 2.4 * w, hot[0] * n, hot[1] * n, hot[2] * n, 0, 0); }
      fx.glow(P, (38 + 105 * g) * w, col, .7 * g * beat); fx.glow(P, (12 + 32 * g) * w, nev ? NEV : HOT, 1.9 * g * beat); fx.glow(P, (3 + 7 * g) * w, WHITE, 4 * g * g * beat, 3);
      // for a Nevenium Lance turret, show the slewing beam direction until locked; when aimed or spinal, lock onto the player
      const end = weapon === 'nevenium_lance' && !aimed ? Q.copy(P).addScaledVector(dir, P.distanceTo(me)) : Q.copy(me);
      const n = aimed ? 1.15 * beat : .18 + .32 * g, m = aimed ? 2.2 : 1.15, a = thick(P) * m, b = thick(end) * m;
      fx.line(P.x, P.y, P.z, end.x, end.y, end.z, a * 1.5, b * 1.5, col[0] * n * .8, col[1] * n * .8, col[2] * n * .8, .08 * n, 0);
      if (nev) {
        fx.line(P.x, P.y, P.z, end.x, end.y, end.z, a * .55, b * .55, NEV[0] * n, NEV[1] * n, NEV[2] * n, 0, 0);
        // directional hostile pulses travelling from the enemy turret toward the player
        for (let i = 0; i < 4; i++) { const u = (s * 1.4 + i / 4) % 1; A.copy(P).lerp(end, u); fx.glow(A, 18 * w, NEV_VIO, 1.4 * g); fx.glow(A, 8 * w, NEV_HOT, 2.2 * g); }
      }
      if (aimed) fx.line(P.x, P.y, P.z, end.x, end.y, end.z, a * .38, b * .38, (nev ? 1.6 : 1.6) * n, (nev ? 1.9 : 1.2) * n, (nev ? 2.6 : 1) * n, 0, 0);
    }
    // shot-off Lance turret capacitor bursts
    for (const q of this.pops) { const a = t - q.at; if (a < 0 || a > 2.2) continue; const { muzzle: p } = this.mouth(q.k, 'nevenium_lance'); bang(fx, p, D.set(0, 1, 0), a, 1.9, 131 + q.k); fx.glow(p, 110 * Math.exp(-a * 2.5), NEV_VIO, 2.6 * Math.exp(-a * 3)); }
    this.pops = this.pops.filter((q) => t - q.at < 2.4);
    for (const s of this.shots) this.shot(s, t, fx, thick); this.shots = this.shots.filter((s) => t < s.go + SHOT.fly + SHOT.trail + 1.4); for (const q of this.l) this.salvo(q, t, fx, me); this.l = this.l.filter((q) => q.end == null || t < q.end + 3);
  }
  // a shot that misses goes clear of the hull, on the side where he was: the box of the ship says how far out that is
  clears(s) { const c = this.st.reel.ships[0], me = c.g.position, d = D.copy(s.d).normalize(), e = V().copy(s.b).sub(me); e.addScaledVector(d, -e.dot(d)); if (e.lengthSq() < 1) e.set(0, 1, 0).addScaledVector(d, -d.y); e.normalize(); const h = c.box.getSize(A), m = c.box.getCenter(B).applyMatrix4(c.g.matrixWorld).sub(me).dot(e); let out = m; ['x', 'y', 'z'].forEach((k, i) => { out += .5 * h[k] * Math.abs(U.setFromMatrixColumn(c.g.matrixWorld, i).dot(e)); }); s.b.copy(me).addScaledVector(e, Math.max(out + SHOT.wide, 60)); }
  // the shot: railgun fires a super-heated kinetic slug; Nevenium Lance/Cannon fires a sustained cyan-violet focused beam with smooth compressed-light rings
  shot(s, t, fx, thick) {
    const a = t - s.go, { st } = this; if (a < 0) return;
    if (!s.a) { s.a = this.mouth(s.k, s.weapon).muzzle.clone(); s.b = s.miss ? st.base(V()).add(V(...s.was)) : st.reel.ships[0].g.position.clone(); s.d = s.b.clone().sub(s.a); if (s.miss) { this.clears(s); s.d.copy(s.b).sub(s.a); } s.far = s.d.length(); s.d.divideScalar(s.far || 1); }
    if (isNeven(s.weapon)) {
      if (!s.miss && !s.holed && a >= SHOT.fly) {
        s.holed = true;
        const F0 = st.reel.ships[0], q = st.reel.kin.hull[0].find(s.a, s.b), localP = F0.g.worldToLocal(q.p.clone());
        st.hole(F0, localP, st.wide(0, s.lost || .45), t + st.late, false, q.n, s.bone != null ? (s.bone >= 2 ? 1 : .5) : null);
      }
      const life = s.weapon === 'nevenium_cannon' ? 1.15 : .95, fade = sat(a * 16) * (1 - sat((a - life * .65) / (life * .45)));
      if (fade <= .01) return;
      const reach = s.miss ? s.far + 9000 : s.far, H = P.copy(s.a).addScaledVector(s.d, reach), scale = s.weapon === 'nevenium_cannon' ? 1.25 : 1.0, beat = .88 + .12 * Math.sin(st.sec * 48);
      // controlled cyan-violet muzzle flare so the firing ship and its 2-layer shield stay readable
      fx.glow(s.a, 185 * scale, NEV_VIO, 2.2 * fade * beat); fx.glow(s.a, 62 * scale, WHITE, 4.2 * fade, 3);
      // distinct violet plasma outer fringe, luminous cyan inner sheath, incandescent white-cyan core
      fx.line(s.a.x, s.a.y, s.a.z, H.x, H.y, H.z, thick(s.a) * 6.2 * scale, thick(H) * 6.8 * scale, NEV_VIO[0] * .62 * fade, NEV_VIO[1] * .45 * fade, NEV_VIO[2] * .65 * fade, 0, 0);
      fx.line(s.a.x, s.a.y, s.a.z, H.x, H.y, H.z, thick(s.a) * 2.1 * scale, thick(H) * 2.3 * scale, NEV[0] * 1.45 * fade * beat, NEV[1] * 1.45 * fade * beat, NEV[2] * 1.45 * fade * beat, 0, 0);
      fx.line(s.a.x, s.a.y, s.a.z, H.x, H.y, H.z, thick(s.a) * .68 * scale, thick(H) * .72 * scale, 2.7 * fade, 3.0 * fade, 3.4 * fade, 0, 0);
      // smooth 28-segment travelling rings of compressed cyan-violet light walking down the beam
      A.set(s.d.y, -s.d.x, .3).cross(s.d).normalize(); B.crossVectors(s.d, A);
      const SEGS = 28;
      for (let i = 0; i < 8; i++) {
        const u = ((a * 1.8 + i / 8) % 1), dist = u * Math.min(reach, s.far + 1400), rad = (20 + 22 * Math.sin(u * Math.PI)) * scale, pulse = (.65 + .35 * Math.sin(u * Math.PI)) * fade;
        Q.copy(s.a).addScaledVector(s.d, dist);
        let prev = null;
        for (let j = 0; j <= SEGS; j++) {
          const ang = j / SEGS * TAU, px = Q.x + (A.x * Math.cos(ang) + B.x * Math.sin(ang)) * rad, py = Q.y + (A.y * Math.cos(ang) + B.y * Math.sin(ang)) * rad, pz = Q.z + (A.z * Math.cos(ang) + B.z * Math.sin(ang)) * rad;
          if (prev) {
            fx.line(prev[0], prev[1], prev[2], px, py, pz, 4.2 * scale, 4.2 * scale, NEV_VIO[0] * pulse * .45, NEV_VIO[1] * pulse * .35, NEV_VIO[2] * pulse * .55, 0, 0);
            fx.line(prev[0], prev[1], prev[2], px, py, pz, 1.5 * scale, 1.5 * scale, NEV_HOT[0] * pulse * .95, NEV_HOT[1] * pulse * .95, NEV_HOT[2] * pulse * .95, 0, 0);
          }
          prev = [px, py, pz];
        }
      }
      if (!s.miss && a < 1.3) { fx.glow(s.b, 140 * scale, NEV_VIO, 2.4 * fade); bang(fx, s.b, A.copy(s.d).negate(), a, 2.4 * scale, 89); }
      return;
    }
    const v = s.far / SHOT.fly, x = s.level != null ? s.far - SHOT.beside + v * (t - s.level) : Math.min(a * v, s.miss ? s.far - SHOT.beside : s.far), go = s.miss ? Math.min(x, s.far + 9000) : Math.min(x, s.far), old = Math.exp(-Math.max(0, a - .1) * 4.5), H = P.copy(s.a).addScaledVector(s.d, go);
    fx.glow(s.a, 420, HOT, 2.6 * Math.exp(-a * 6)); fx.glow(s.a, 130, WHITE, 5 * Math.exp(-a * 9), 3); if (old > .01) { fx.line(s.a.x, s.a.y, s.a.z, H.x, H.y, H.z, thick(s.a) * 3, thick(H) * 3.4, HOT[0] * .55 * old, HOT[1] * .5 * old, HOT[2] * .5 * old, 0, 0); fx.line(s.a.x, s.a.y, s.a.z, H.x, H.y, H.z, thick(s.a), thick(H) * 1.1, 2.4 * old, 2 * old, 1.6 * old, 0, 0); }
    if (s.miss && go < s.far + 8900) { /* the slug itself: white at the tip, red hot behind it, with the light that it tears out of its way */ const T = Q.copy(H).addScaledVector(s.d, -210); fx.line(T.x, T.y, T.z, H.x, H.y, H.z, 2, 13, 2.6, 1.3, .6, 0, 0); fx.line(T.x, T.y, T.z, H.x, H.y, H.z, .6, 5, 3.4, 3, 2.7, 0, 0); fx.glow(H, 52, HOT, 1.5); fx.glow(H, 15, WHITE, 5, 3); A.set(s.d.y, -s.d.x, .3).cross(s.d).normalize(); B.crossVectors(s.d, A); for (let i = 0; i < 9; i++) { const w = i / 9 * TAU + .3 * rnd(i), r = 10 + 34 * rnd(i + 5); U.copy(A).multiplyScalar(Math.cos(w)).addScaledVector(B, Math.sin(w)); D.copy(H).addScaledVector(s.d, -30 - 150 * rnd(i + 9)).addScaledVector(U, r); fx.line(D.x - s.d.x * 70, D.y - s.d.y * 70, D.z - s.d.z * 70, D.x, D.y, D.z, .4, 1.5, 1.2, .8, .5, 0, 0); } }
    if (!s.miss && a > SHOT.fly && a < 1.6) bang(fx, s.b, A.copy(s.d).negate(), a - SHOT.fly, 3.4, 77);
  }
  // where missile j is when x of the way is done. They wind round their way, so they never stand still, also when they have to come round once more
  at(q, j, x, t, me, o) { const c = this.st.reel.ships[q.k], m = q.m[j], a = A.copy(m.p).applyMatrix4(c.g.matrixWorld), d = B.copy(m.d).transformDirection(c.g.matrixWorld), n = U.copy(me).sub(a), far = n.length(), s = j - 1.5; n.divideScalar(far || 1); const r = V(n.z, 0, -n.x).normalize(), u = V().crossVectors(r, n), w = [a.clone(), a.clone().addScaledVector(d, far * .16).addScaledVector(n, far * .1), me.clone().addScaledVector(n, -far * .42).addScaledVector(r, s * far * .13).addScaledVector(u, far * (.1 + .05 * (j % 2))), me.clone()]; way(w, S3(x) * .35 + x * .65, o, D); const y = 42 * sat(x * 5) * sat((1 - x) * 4 + .25), z = t * 4.2 + j * 1.7; return o.addScaledVector(r, y * Math.cos(z)).addScaledVector(u, y * Math.sin(z)); }
  salvo(q, t, fx, me) {
    const { A: S } = q, x = (s) => sat(wayOf(S, s)), late = q.end == null ? 0 : t - q.end;
    for (let j = 0; j < (S.n ?? MIX.salvo.n); j++) { const off = S.lost[j], z = off == null ? 0 : t - off, d = off == null ? null : (q.was[j] ??= { from: this.at(q, j, x(off), off, me, V()), me: me.clone(), to: V(rnd(j + 3) - .5, -.5 - .4 * rnd(j + 4), rnd(j + 5) - .5).normalize() });
      if (off == null && q.free) { this.stray(q, j, t, fx, me); continue; }
      if (off == null) { if (q.end != null) { if (late < 1.6) bang(fx, this.at(q, j, .999, q.end, me, P), D.set(0, 1, 0), late - j * .07, S.id === 'torpedo' ? 2.2 : S.id ? 1.5 : 1.1, 31 + j); continue; } const p = this.at(q, j, x(t), t, me, V()), p2 = this.at(q, j, sat(x(t) + .004), t + .02, me, V()), v = p2.sub(p).normalize(); this.fly(p, v, j, fx); for (let i = 0; i < 9; i++) { const b = t - i * .05, e = this.at(q, j, sat(x(t) - i * .05 / MIX.salvo.fly), b, me, P), g = this.at(q, j, sat(x(t) - (i + 1) * .05 / MIX.salvo.fly), b - .05, me, Q), n = (1 - i / 9) ** 2 * .5; fx.line(g.x, g.y, g.z, e.x, e.y, e.z, 3 + i * .8, 3 + (i - 1) * .8, RED[0] * n, RED[1] * n, RED[2] * n, .3 * n); } continue; }
      // the decoy: three hot flares that fall behind. The missile turns to them, and they go up together
      const y = V().copy(d.me).addScaledVector(d.to, 90 + 330 * (1 - Math.exp(-z * 1.9))); if (z < 2.2) for (let i = 0; i < 3; i++) { P.copy(y).add(D.set(rnd(j * 9 + i) - .5, rnd(j * 9 + i + 3) - .5, rnd(j * 9 + i + 6) - .5).multiplyScalar(120 * sat(z * 1.4))); const n = (1 - z / 2.2) * (.75 + .25 * Math.sin(t * 60 + i * 2)); fx.glow(P, 34, FLARE, 1.5 * n); fx.glow(P, 9, WHITE, 5 * n, 3); Q.copy(P).addScaledVector(d.to, -60 * sat(z * 3)); fx.line(Q.x, Q.y, Q.z, P.x, P.y, P.z, 1, 5, FLARE[0] * .5 * n, FLARE[1] * .4 * n, FLARE[2] * .3 * n, .3 * n); }
      const go = sat(z / .75); if (go < 1) { P.copy(d.from).lerp(y, S3(go)); D.copy(y).sub(d.from).normalize(); this.fly(P.clone(), D.clone(), j, fx); } else if (z < 2.4) bang(fx, y, D.set(0, 1, 0), z - .75, .8, 51 + j);
    }
  }
  // a missile that nobody guides any more (strayed in lock-mix.js says where it is). All places are measured from the ship, which drifts on. The piece of the wreck that it flies to moves too
  stray(q, j, t, fx, me) {
    const F = q.free, o = F.l[j]; if (!o) return; const st = this.st, O = st.base(V()), T = o.at - F.t; if (!o.way) { const p = (s) => this.at(q, j, sat(wayOf(q.A, s)), s, me, V()).sub(O).toArray(); o.way = strays(p(F.t), p(F.t + .02), .02, { T, j, hit: o.hit, L: st.reel.ships[0].len }); } if (o.hit && t < o.at) { const l = st.ruins?.[0]?.l, R = l?.length && l[j % l.length].ruin; if (R) o.way.b = [...R.p]; }
    const at = (s, p) => p.set(...strayed(o.way, Math.max(0, s - F.t))).add(O), end = o.at + (o.hit ? 0 : MIX.stray.past); if (t >= end) { if (t - end < 1.6) bang(fx, at(end, P), D.set(...o.way.vb).normalize().multiplyScalar(o.hit ? -1 : 1), t - end, o.hit ? 1.7 : 1.4, 91 + j); return; }
    const p = at(t, V()), v = at(t + .02, V()).sub(p).normalize(); this.fly(p, v, j, fx); for (let i = 0; i < 9; i++) { const s0 = t - i * .05, e = at(s0, P), g = at(s0 - .05, Q), n = (1 - i / 9) ** 2 * .5; fx.line(g.x, g.y, g.z, e.x, e.y, e.z, 3 + i * .8, 3 + (i - 1) * .8, RED[0] * n, RED[1] * n, RED[2] * n, .3 * n); }
  }
  fly(p, d, j, fx) { const k = this.f?.few ? 8 : 5; /* one strong missile is larger than one of four */ this.st.pack.put(p, d, j, k); flame(fx, p, d, k, .95, RED); fx.glow(p, 5.2 * k, RED, .9); }
}
