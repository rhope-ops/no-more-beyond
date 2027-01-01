// What makes the ships of the fight move with force: engines and thrusters that burn as hard as the ship really accelerates, trails behind the tips, and the shields. It draws what flight.js says and holds no rules.
//   const K = new Kin(api, cast, ships, size)   K.ship(k, { fly, t, live, … }) for each ship in each picture, then K.end()   K.hull[k].find(a, b): where a shot from a meets the hull, without a search through all triangles
import { THREE, V, rnd, sat } from './duel-fx.js'; import { Trails, strength } from './fx-trail.js'; import { OF, Veil } from './fx-veil.js'; import { SHIELD } from './duel-law.js';
const JET = { exu: [.62, .82, 1.25], cng: [1.35, 1.12, .82], xft: [.8, .5, 1.5] }, SMOKE = { exu: [.72, .86, 1.05], cng: [1.05, .98, .88], xft: [.7, .55, 1.05] }, A = V(), B = V(), C = V(), D = V(), F = V(), W = V(), Q = new THREE.Quaternion();
// some thousand places on the hull with the way out there. They stand for the hull where a shot lands: a search through all triangles took so long that the picture stopped at each strike
export class Hull {
  constructor(ship, most = 5000) {
    const P = [], N = [], inv = new THREE.Matrix4(), m = new THREE.Matrix4(), nm = new THREE.Matrix3(), p = V(), n = V(), l = []; ship.g.updateMatrixWorld(true); inv.copy(ship.g.matrixWorld).invert(); ship.g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.material?.isMeshStandardMaterial && o.geometry.attributes.normal) l.push(o); });
    const all = l.reduce((s, o) => s + o.geometry.attributes.position.count, 0), step = Math.max(1, Math.floor(all / most)); this.ends = {}; let i0 = 0; const end = (k, v) => { const e = this.ends[k]; if (!e || v > e.v) this.ends[k] = { v, p: p.clone() }; };
    for (const o of l) { m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m); const a = o.geometry.attributes.position, b = o.geometry.attributes.normal; for (let i = i0; i < a.count; i += step) { p.fromBufferAttribute(a, i).applyMatrix4(m); n.fromBufferAttribute(b, i).applyMatrix3(nm).normalize(); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); end('up', p.y); end('down', -p.y); end('right', p.z); end('left', -p.z); end('bow', p.x); end('stern', -p.x); } i0 = 0; }
    this.P = new Float32Array(P); this.N = new Float32Array(N); this.g = ship.g; this.inv = new THREE.Matrix4();
  }
  // the outermost place near x that lies in this direction (local)
  edge(x, wide, dy, dz) { let best = null, v = -1e9; for (let i = 0; i < this.P.length; i += 3) { if (Math.abs(this.P[i] - x) > wide) continue; const q = this.P[i + 1] * dy + this.P[i + 2] * dz - .25 * Math.abs(this.P[i + 1] * dz - this.P[i + 2] * dy); if (q > v) { v = q; best = i; } } return best == null ? V(x, 0, 0) : V(this.P[best], this.P[best + 1], this.P[best + 2]); }
  find(a, b) {
    this.g.updateMatrixWorld(true); this.inv.copy(this.g.matrixWorld).invert(); const o = A.copy(a).applyMatrix4(this.inv), d = B.copy(b).applyMatrix4(this.inv).sub(o), l = d.length(); d.divideScalar(l || 1); let best = -1, v = Infinity; const { P, N } = this;
    for (let i = 0; i < P.length; i += 3) { if (N[i] * d.x + N[i + 1] * d.y + N[i + 2] * d.z > -.12) continue; const x = P[i] - o.x, y = P[i + 1] - o.y, z = P[i + 2] - o.z, s = x * d.x + y * d.y + z * d.z, q = (x * x + y * y + z * z - s * s) + .02 * (s - l) * Math.abs(s - l) * (s > l ? 1 : .25); if (q < v) { v = q; best = i; } }
    if (best < 0) return { p: b.clone(), n: a.clone().sub(b).normalize(), miss: true }; return { p: V(P[best], P[best + 1], P[best + 2]).applyMatrix4(this.g.matrixWorld), n: V(N[best], N[best + 1], N[best + 2]).transformDirection(this.g.matrixWorld) };
  }
}
export class Kin {
  constructor(api, cast, ships, size) {
    this.api = api; this.fx = api.fx; this.ships = ships; this.size = size; this.cast = cast; this.hull = ships.map((s) => new Hull(s)); this.now = 0; this.film = null;
    const rows = []; this.s = ships.map((s, k) => {
      const f = cast[k].f, star = f === 'cng', H = this.hull[k], e = H.ends, L = s.len, tall = Math.max(L, s.box.max.y - s.box.min.y, s.box.max.z - s.box.min.z), jets = [], jet = (p, d, w = 1) => jets.push({ p: p.clone(), d: V(...d), r: p.clone().divideScalar(tall / 2), on: 0, w });
      if (star) for (const [n, y, z] of [['up', 1, 0], ['down', -1, 0], ['right', 0, 1], ['left', 0, -1]]) { const p = e[n].p.clone().multiplyScalar(.93); jet(p, [1, 0, 0]); jet(p, [-1, 0, 0], 1.3); jet(p, [0, z, y], .9); jet(p, [0, -z, -y], .9); jet(p, [0, y, z], .9); /* the edges of each point */ const q = p.clone().multiplyScalar(.55); jet(q, [0, z, y], .7); jet(q, [0, -z, -y], .7); } else { for (const x of [e.bow.p.x - L * .13, e.stern.p.x + L * .16]) for (const [y, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) jet(H.edge(x, L * .06, y, z), [0, y, z]); for (const z of [1, -1]) jet(H.edge(e.bow.p.x - L * .06, L * .05, 0, z), [1, 0, z * .25], .9); for (const j of jets) j.d.normalize(); }
      const plumes = []; s.g.traverse((o) => { if (o.isMesh && o.material?.uniforms?.uG) plumes.push({ m: o, y: o.scale.y }); }); const tips = (star ? ['up', 'down', 'right', 'left'] : ['right', 'left', 'stern']).map((n) => ({ p: e[n].p.clone().multiplyScalar(n === 'stern' ? 1 : .985), drive: n === 'stern', row: rows.push(n === 'stern' ? [1.15, .85, .62] : cast[k].smoke || SMOKE[f] || SMOKE.exu) - 1 }));
      const arc = cast[k].arc ? Math.cos(SHIELD.arc.half * Math.PI / 180) : -2, veil = api.keep(new Veil(s, { kind: OF[f] || 'store', pad: 15 * size[k], arc, sides: !!cast[k].four, sky: api.scene.background }));
      const veil2 = cast[k].layers === 2 ? api.keep(new Veil(s, { kind: OF[f] || 'store', pad: 29 * size[k], arc, sides: !!cast[k].four, sky: api.scene.background })) : null;
      if (veil2) { veil2.u.uC.value.set(veil2.u.uC.value.x * .86, veil2.u.uC.value.y * 1.04, Math.min(1.6, veil2.u.uC.value.z * 1.24)); veil2.u.uD.value.multiplyScalar(.96); veil2.c0 = [veil2.u.uC.value.clone(), veil2.u.uD.value.clone()]; }
      return { star, tall, jets, plumes, tips, veil, veil2, go: .2, was: null, at: null, wind: V(), tau: V(), hits: [], hits2: [] };
    }); this.trails = api.keep(new Trails(api.scene, { n: rows.length, tint: rows }));
  }
  // a new picture. film: seconds of the film, real: seconds of the player since the last one, still: the ships wait for orders
  begin(film, real, still) { const go = this.film == null || film < this.film - 1e-6 || film - this.film > 1 ? 0 : film - this.film; this.jump = this.film == null || film < this.film - 1e-6 || film - this.film > 1; this.film = film; this.dt = still ? 0 : go; this.idle = still; this.now += still ? real * .6 : go + (go < real ? (real - go) * .22 : 0) /* also while time hardly moves, shields shimmer and smoke spreads a little */; this.real = real; if (this.jump) this.trails.clear(); const P = this.fx.vfx?.pane; if (P && !this.bent) { this.bent = true; for (const s of this.s) { s.veil.bend(P); s.veil2?.bend(P); } } }
  // q: what the ship shows (duel-reel.js). burn: { a, w } of flight.js. gone: it is not in the picture
  ship(k, { q, burn, dead, gone }) {
    const S = this.s[k], ship = this.ships[k], fx = this.fx, T = this.now, inv = Q.copy(ship.g.quaternion).invert(), f = F.set(...burn.a).applyQuaternion(inv), hard = Math.hypot(...burn.a), spin = Math.hypot(...burn.w), J = this.cast[k].jet || JET[this.cast[k].f] || JET.exu; W.set(...burn.w).applyQuaternion(inv);
    if (S.was && this.dt > 1e-4) { D.copy(W).sub(S.was).divideScalar(Math.max(.02, this.dt * 4.6)); S.tau.lerp(D, 1 - Math.exp(-this.dt * 9)); } S.was = S.was ? S.was.copy(W) : W.clone(); const kA = S.star ? .42 : 1.15, kB = S.star ? 1.5 : 5.5, soft = 1 - Math.exp(-Math.max(this.dt, this.real * .1) * 13), cut = dead ? 0 : this.idle ? .25 : 1;
    // the thrusters: each one that pushes the way the ship is pushed, or turns it the way it turns
    if (!gone) for (const [i, j] of S.jets.entries()) { const push = -j.d.dot(f) * kA, turn = -(C.copy(j.r).cross(j.d).dot(S.tau)) * kB; const want = sat((Math.max(0, push) * .9 + Math.max(0, turn) - .10) * 1.25) * cut; j.on += (want - j.on) * soft; if (j.on < .03) continue; const on = j.on * (.86 + .14 * Math.sin(T * 61 + i * 5)), p = A.copy(j.p).applyMatrix4(ship.g.matrixWorld), d = B.copy(j.d).transformDirection(ship.g.matrixWorld), l = S.tall * (S.star ? .20 : .24) * j.w * (.35 + .65 * on), w = l * .13;
      fx.line(p.x + d.x * l, p.y + d.y * l, p.z + d.z * l, p.x, p.y, p.z, w, w * .22, J[0] * .5 * on, J[1] * .5 * on, J[2] * .5 * on, 0, 1); fx.line(p.x + d.x * l * .55, p.y + d.y * l * .55, p.z + d.z * l * .55, p.x, p.y, p.z, w * .22, w * .18, J[0] * 3.4 * on, J[1] * 3.4 * on, J[2] * 3.4 * on, 0, 1); fx.puff(p.x + d.x * l * .06, p.y + d.y * l * .06, p.z + d.z * l * .06, w * 1.5, J[0] * 1.5 * on, J[1] * 1.5 * on, J[2] * 1.5 * on);
      if (on > .4 && i % 2 === 0) fx.puff(p.x + d.x * l * .8, p.y + d.y * l * .8, p.z + d.z * l * .8, w * 1.9, .10 * on, .11 * on, .13 * on, .05 * on, 1, rnd(i + Math.floor(T * 9))); }
    // the drives: as long as the ship pushes forward, and never quite cold while it fights
    const go = dead || gone ? 0 : this.idle ? .16 : sat(.24 + Math.max(0, f.x) * kA * 1.1 + hard * kA * .28) * (1 - .8 * (S.dim || 0)); S.go += (go - S.go) * soft; for (const [i, p] of S.plumes.entries()) { p.m.scale.y = p.y * (.45 + 1.9 * S.go + .05 * Math.sin(T * 47 + i)) * (1 - .85 * (S.dim || 0)) /* dim: the own ship steps aside for a target behind it */; if (S.go > .12 && i < 6) { p.m.getWorldPosition(A); fx.puff(A.x, A.y, A.z, S.tall * .05 * (.5 + S.go), J[0] * 1.1 * S.go, J[1] * 1.1 * S.go, J[2] * 1.1 * S.go); } }
    // the trails: the harder it pulls, the thicker
    const v = this.dt > 1e-4 && S.at ? D.copy(ship.g.position).sub(S.at).divideScalar(this.dt) : null; (S.at ??= V()).copy(ship.g.position); const nose = B.set(-1, 0, 0).transformDirection(ship.g.matrixWorld); if (v) { const l = v.length(); if (l > 1) S.wind.lerp(v.multiplyScalar(-Math.max(.35, 1.3 - l / S.tall) * S.tall / l), 1 - Math.exp(-this.dt * 5)); } if (S.wind.lengthSq() < 1) S.wind.copy(nose).multiplyScalar(S.tall);
    // a ship of machines has no stern: each of its points is a drive, and the flame leans away from the way it goes
    if (S.star && !gone && S.go > .1) for (const t of S.tips) { const p = A.copy(t.p).applyMatrix4(ship.g.matrixWorld), d = F.copy(S.wind).normalize(), g = S.go * (.88 + .12 * Math.sin(T * 53 + t.row)), l = S.tall * .26 * g, w = S.tall * .030 * (.5 + g); fx.line(p.x + d.x * l, p.y + d.y * l, p.z + d.z * l, p.x, p.y, p.z, w * .3, w, J[0] * .7 * g, J[1] * .6 * g, J[2] * .5 * g, 0, 1); fx.line(p.x + d.x * l * .5, p.y + d.y * l * .5, p.z + d.z * l * .5, p.x, p.y, p.z, w * .1, w * .4, J[0] * 3 * g, J[1] * 2.7 * g, J[2] * 2.2 * g, 0, 1); fx.puff(p.x, p.y, p.z, w * 1.8, J[0] * 1.2 * g, J[1] * g, J[2] * .8 * g); }
    const st = strength(hard, spin * (S.star ? 1 : 2.2)) * (dead ? .4 : 1); if (gone) for (const t of S.tips) this.trails.wipe(t.row); else for (const t of S.tips) this.trails.add(t.row, A.copy(t.p).applyMatrix4(ship.g.matrixWorld), t.drive ? .12 + .6 * S.go : st, this.now, S.tall * (t.drive ? .02 : S.star ? .0135 : .013), t.drive ? C.copy(nose).multiplyScalar(S.tall * .8) : S.wind);
    // the shield (inner layer + optional concentric outer layer on 2-layer largest ships)
    const stepDt = this.dt + this.real * (this.idle ? 1 : .15);
    const full = q.four ? 1 - Math.min(...q.four.load) : q.sh / Math.max(1, q.top ?? 45), up = !dead && !gone && (q.four ? q.four.up.some((x) => x) : !q.down && q.sh > (S.veil.on ? .5 : 2 + .04 * (q.top ?? 45))); S.hits = S.hits.filter((h) => this.now - h.at < 3.6); S.veil.step(this.now, stepDt, { up, load: 1 - sat(full), quick: this.jump, four: q.four, hits: S.hits.slice(-10).map((h) => [h.e, this.now - h.at, h.s]) }); if (gone) S.veil.m.visible = false;
    if (S.veil2) {
      const o = q.outer, oFull = o ? (o.four ? 1 - Math.min(...o.four.load) : o.sh / Math.max(1, o.top ?? 45)) : 0, oUp = !dead && !gone && !!o && (o.four ? o.four.up.some((x) => x) : !o.down && o.sh > (S.veil2.on ? .5 : 2 + .04 * (o.top ?? 45)));
      S.hits2 = S.hits2.filter((h) => this.now - h.at < 3.6);
      S.veil2.step(this.now, stepDt, { up: oUp, load: 1 - sat(oFull), quick: this.jump, four: o?.four || null, hits: S.hits2.slice(-10).map((h) => [h.e, this.now - h.at, h.s]) });
      if (gone) S.veil2.m.visible = false;
    }
    return S.go;
  }
  // a shot has reached the shield of ship k at the place e (routes to outer shell while outer layer is up)
  struck(k, e, s, long = false, outer = null) { const S = this.s[k], list = (outer ?? !!S.veil2?.on) && S.veil2 ? S.hits2 : S.hits; list.push({ e, s: Math.min(1.5, s), at: this.now }); if (long) for (const x of [.35, .7, 1.05]) list.push({ e, s: s * .6, at: this.now + x }); }
  end() { this.trails.send(this.now); }
  forget() { this.trails.clear(); this.film = null; for (const s of this.s) { s.hits = []; s.hits2 = []; s.was = null; s.at = null; s.tau.set(0, 0, 0); } }
}

