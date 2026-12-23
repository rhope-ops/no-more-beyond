// The stage of a fight with cover (show-field.js): the rules draw the picture. Rocks have the shape that the rules test, ships stand where field-battle.js has them, and each shot is one entry of its log.
// Scale 1: one unit is one metre. The effects are three draw calls (Fx), each shield is one.
import { solidMesh } from './fx-bounce.js';
import { Film, THREE, V } from './show-damage-kit.js';
import { Fx, Shield, HOT, WHITE, rnd } from './show-weapons-kit.js';
import { stone, fb } from './show-sky-kit.js';
import { fitSun } from './stage.js';
import { arena } from './fx-live.js';
import { Sim, STEP } from './sim.js';
import { world, gap, round, middle } from './field.js';
import { ringMesh } from './field-ring.js';
import { near, path, point } from './mouths.js';
export { V, Film };

// ---------- a rock: from the middle of its first ball out to the last ball on the way, with 4% of rough skin
export function rockMesh(body, mat, det = 26) {
  const [q] = body.balls, g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, s = body.id * 5.7; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let far = 0; for (const { c, r } of body.balls) { const a = c[0] - q.c[0], b = c[1] - q.c[1], d = c[2] - q.c[2], m = a * x + b * y + d * z, h = r * r - (a * a + b * b + d * d - m * m); if (h > 0) far = Math.max(far, m + Math.sqrt(h)); } far *= 1 + (fb(x * 3.1 + s, y * 3.1, z * 3.1, 4) - .47) * .16; p.setXYZ(i, x * far, y * far, z * far); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); const n = new Float32Array(p.count * 3), sum = new Map(), key = (i) => `${Math.round(p.getX(i) * 8)},${Math.round(p.getY(i) * 8)},${Math.round(p.getZ(i) * 8)}`, A = V(), B = V(), C = V(), keys = Array.from({ length: p.count }, (_, i) => key(i)); // one normal for all corners at one place
  for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); B.cross(C); for (let j = 0; j < 3; j++) { const k = keys[i + j], v = sum.get(k); if (v) v.add(B); else sum.set(k, B.clone()); } } keys.forEach((k, i) => { A.copy(sum.get(k)).normalize(); n[i * 3] = A.x; n[i * 3 + 1] = A.y; n[i * 3 + 2] = A.z; }); g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  const m = new THREE.Mesh(g, mat); m.position.set(...q.c); m.castShadow = m.receiveShadow = true; m.updateMatrixWorld(true); return m;
}

const SUN = V(-.5, .52, .69).normalize(); // the light comes from behind the player, so the telescope sees a lit ship
const MANY = 220, P = V(), Q = V(), D = V(), A3 = [0, 0, 0], B3 = [0, 0, 0], O3 = [0, 0, 0], PLUME = [1.1, .75, .45], LIGHT = { laser: [.35, .75, 1.3], lance: [1.5, .5, .2], beam: [.6, .5, 1.4], emp: [.4, .9, .9] };
export class Stage {
  constructor(film, ships) {
    Object.assign(this, { film, ships, scene: film.scene, fx: new Fx(film.scene), items: Array.from({ length: MANY }, () => ({ kind: '', on: false, t0: 0, t1: 0, o: V(), p: V(), d: V(), s: 1, side: 0, seed: 0, id: 0, at: -1, end: Infinity, bend: null })), next: 0, rocks: [], prev: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], cur: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], cut: { who: -1, at: -9, n: 0 }, byId: new Map() });
    this.shields = ships.map((a) => { const s = new Shield(film.scene, { g: a.G, box: a.u.box }, 'panes', { d: [26, 0, 0] }); s.hits = Array.from({ length: 12 }, () => ({ e: V(), t: -99 })); s.k = 0; return s; }); film.lights.sun.shadow.autoUpdate = false; film.cam.far = 4e5; this.fx.from = SUN; arena(this); // the shared fire, gas and explosions
  }
  // ---------- a new fight. The hull model of the page is the hull model of the rules: Battle asks it for a step, and the page moves its pieces and its fire at the same time
  begin(b) {
    this.b = b; this.log = 0; this.byId.clear(); this.ways?.clear(); this.guns = []; for (const q of this.items) q.on = false; for (const s of this.shields) for (const h of s.hits) h.t = -99; this.cut.who = -1;
    b.sides.forEach((S, k) => { const a = this.ships[k], u = a.u; u.fight = true; u.reset(); u.fight = true; u.sim.held = true; let inside = false; const sim = u.sim; sim.step = function () { if (inside) return Sim.prototype.step.call(this); inside = true; u.step(STEP + 1e-9, true); inside = false; }; S.sim = sim; if (u.hides) u.st.want = u.st.open = 1; });
    if (!this.mat) { this.mat = stone({ scale: 70, color: '#7a7065', color2: '#37322d', bump: .8 }); } for (const r of this.rocks) { r.removeFromParent(); r.geometry.dispose(); } this.ring?.free(); this.ring = b.rocks.sheet ? ringMesh(this.scene, b.rocks.sheet) : null; this.rocks = b.rocks.bodies.filter((q) => !q.thin /* a wreck is a ship model, show-field.js puts it there */).map((q) => { const m = rockMesh(q, this.mat); this.scene.add(m); m.updateMatrixWorld(true); return m; }); { const L = this.vfx.solids; L.drop(this.stones ?? new Set()); this.stones = new Set(this.rocks.map((m) => m.geometry)); for (const m of this.rocks) L.add(solidMesh(m)); } { let i = 0; this.wrecks = []; for (const q of b.rocks.bodies) if (q.thin) { const n = q.balls.length >> 1; for (const l of [q.balls.slice(0, n), q.balls.slice(n)]) this.wrecks.push([this.film.wrecks[i++], l[0].c, l.at(-1).c]); } } this.mark(); this.mark(); this.pose(1);
  }
  // every program and buffer of a fight, before the first shot
  warm(draw) { const P0 = V(0, 0, 0), f = this.fx; f.begin(); f.glow(P0, 9, HOT, 1); f.line(0, 0, 0, 9, 9, 9, 1, 1, 1, 1, 1); f.strike(P0, V(0, 1, 0), .3, 9, 1); f.end(); this.vfx.warm(draw); f.begin(); f.end(); }
  mark() { this.b.sides.forEach((S, k) => { const p = this.prev[k], c = this.cur[k]; for (let i = 0; i < 5; i++) p[i] = c[i]; c[0] = S.at[0]; c[1] = S.at[1]; c[2] = S.yaw; c[3] = S.roll; c[4] = S.y; }); }
  pose(x) { for (const [g, a, z] of this.wrecks) if (g) { g.position.set((a[0] + z[0]) / 2, (a[1] + z[1]) / 2, (a[2] + z[2]) / 2); g.updateMatrixWorld(true); } /* the balls of a half stay the same objects when the wreck breaks */ for (let k = 0; k < 2; k++) { const p = this.prev[k], c = this.cur[k], G = this.ships[k].G; G.position.set(p[0] + (c[0] - p[0]) * x, p[4] + (c[4] - p[4]) * x, p[1] + (c[1] - p[1]) * x); G.rotation.set(p[3] + (c[3] - p[3]) * x, p[2] + (c[2] - p[2]) * x, 0, 'YXZ'); G.updateMatrixWorld(true); this.ships[k].u.step(0, false); for (const o of this.guns || []) if (o.k === k && this.b.t - o.t < 3) point(o.m, o.to); const S = this.b.sides[k]; this.ships[k].dark(S.thrust && S.dv > 0 ? Math.min(1.6, .75 + .25 * S.k1) : 0); } } // a ship at rest burns nothing

  // ---------- the log makes the picture
  item(kind, t0) { let q = null; for (let i = 0; i < MANY; i++) { const c = this.items[(this.next + i) % MANY]; if (!c.on) { q = c; this.next = (this.next + i + 1) % MANY; break; } } q ??= this.items[this.next = (this.next + 1) % MANY]; q.on = true; q.kind = kind; q.t0 = t0; q.t1 = Infinity; q.end = Infinity; q.bend = null; q.seed = this.next * 13; return q; }
  part(k, i, out) { const S = this.b.sides[k]; world(S, S.P[i]?.p || S.ship.citadel /* boarding craft leave from no weapon */, S.at, A3); return out.set(A3[0], A3[1], A3[2]); }
  // the opening that a part fires from: the next barrel or cell of the weapon at that place. null: this ship has none there
  mouth(k, i, arm) { const S = this.b.sides[k], p = S.P[i]; if (!p) return null; const c = (this.ways ??= new Map()), key = k + ':' + i; let o = c.get(key); if (!o || o.P !== p) { const f = arm === 'missile' ? ['cell', 'tube'] : arm === 'slug' ? ['rail', 'spine'] : ['laser', 'beam', 'cut', 'guard'], l = near(this.ships[k], f, p.p); c.set(key, o = { P: p, l, n: 0 }); } return o.l.length ? o.l[o.n++ % o.l.length].now() : null; }
  read(fresh) { const l = this.b.log; for (; this.log < l.length; this.log++) { const e = l[this.log]; this.event(e); fresh?.(e); } }
  event(e) {
    const b = this.b;
    if (e.kind === 'launch') { const q = this.item(e.what === 'slug' ? 'slug' : 'missile', e.t); q.t1 = e.t1; q.side = e.side; q.id = e.id; q.at = e.at; q.what = e.what; this.part(e.side, e.from, q.o); this.part(1 - e.side, e.at, q.p); this.byId.set(e.id, q); const m0 = this.mouth(e.side, e.from, e.what === 'slug' ? 'slug' : 'missile'); q.way = null; if (m0) { if (e.what === 'slug') { point(m0, q.p); this.turned(e.side, m0, q.p, e.t); } q.o.copy(m0.p); } D.subVectors(q.p, q.o).normalize(); q.d.copy(D); if (e.what === 'slug') { const m = this.item('muzzle', e.t); m.o.copy(q.o); m.d.copy(D); m.s = m0 ? Math.max(4, m0.r * 6) : 9; } else if (b.rocks.bodies.length) { q.o.toArray(O3); q.p.toArray(B3); const v = round(b.rocks, O3, B3); if (v && v !== O3) q.bend = v; } if (m0 && e.what !== 'slug') { const k = 60 + 260 * rnd(q.seed), a = rnd(q.seed + 1) * 6.28; P.set(0, Math.sin(a) * k + 40, Math.cos(a) * k); if (q.bend) P.set((q.bend[0] - (q.o.x + q.p.x) / 2) * 1.33, P.y * .3 + (q.bend[1] - (q.o.y + q.p.y) / 2) * 1.33, P.z * .3 + (q.bend[2] - (q.o.z + q.p.z) / 2) * 1.33); q.way = path(m0, q.p, 0, { time: Math.max(2, e.t1 - e.t), side: P.clone() }); } return; }
    const q = e.id != null ? this.byId.get(e.id) : null; if (!q) return;
    if (e.kind === 'flak' || e.kind === 'decoyed') { this.where(q, e.t, P); const f = this.item('burst', e.t); f.p.copy(P); f.s = 14; q.end = e.t; } else if (e.kind === 'stopped') { q.end = e.t; this.guard(1 - q.side, q, e.t); } else if (e.kind === 'plate' || e.kind === 'impact') { q.end = e.t; const f = this.item('strike', e.t); this.part(1 - q.side, q.at, f.p); f.p.addScaledVector(q.d, -14); f.d.copy(q.d).negate(); f.s = q.what === 'slug' ? 13 : 24; } else if (e.kind === 'rock') { q.end = e.t; const f = this.item('dust', e.t); f.p.set(...e.p); f.d.copy(q.d).negate(); f.s = 30; } else if (e.kind === 'miss') { q.end = e.t + 1.2; }
  }
  guard(k, q, t) { const s = this.shields[k], h = s.hits[s.k = (s.k + 1) % 12]; P.copy(q.p).addScaledVector(q.d, -2000); this.part(k, q.at, Q); const m = s.meet(P, Q); h.e.copy(m.e); h.t = t; const f = this.item('burst', t); f.p.copy(m.p); f.s = q.what === 'slug' ? 16 : 26; }
  // a gun that fires looks at its target for some seconds. pose() puts the mounts back with each step, so it turns them again
  turned(k, m, to, t) { const l = this.guns ??= []; const o = l.find((q) => q.m.mount === m.mount && q.k === k) || (l.push(l.length > 23 ? l.shift() : {}), l[l.length - 1]); o.k = k; o.m = m; (o.to ??= V()).copy(to); o.t = t; }
  // where a missile is: out of its cell along the tube, cold, then it lights and turns (mouths.js)
  where(q, t, out) { if (q.way) { if (q.p.distanceToSquared(q.way.e) > 25) q.way.aim(q.p); return q.way.at(t - q.t0, out); } const x = Math.min(1.05, Math.max(0, (t - q.t0) / Math.max(.01, q.t1 - q.t0))); if (q.kind === 'slug') return out.lerpVectors(q.o, q.p, (t - q.t0) / Math.max(.01, q.t1 - q.t0)); const s = x * x * (1.6 - .6 * x), w = Math.sin(Math.PI * Math.min(1, x)), k = 60 + 260 * rnd(q.seed), a = rnd(q.seed + 1) * 6.28; out.lerpVectors(q.o, q.p, s); if (q.bend) { const f = 4 * s * (1 - s) * .5; out.x += (q.bend[0] - (q.o.x + q.p.x) / 2) * f; out.y += (q.bend[1] - (q.o.y + q.p.y) / 2) * f; out.z += (q.bend[2] - (q.o.z + q.p.z) / 2) * f; } out.y += Math.sin(a) * k * w + 40 * w; out.z += Math.cos(a) * k * w; return out; }

  // ---------- one picture. t: second of the rules, k: seconds of the rules in one second of the film
  draw(t, rate, hidden, still) { // still: the picture of the plan. A gun is the camera there, so a beam or a flash of that gun would fill the picture
    const fx = this.fx, b = this.b; fx.begin(); if (still) { fx.end(); for (const s of this.shields) s.m.visible = false; return; }
    for (const q of this.items) { if (!q.on) continue; const a = (t - q.t0) / rate; if (a < 0) continue; if (hidden && (q.kind === 'slug' || q.kind === 'muzzle') && q.side === 1 && a < .05) { /* a shot from a ship that nobody sees still flies */ }
      if (q.kind === 'slug') { if (t > Math.min(q.end, q.t1 + 1)) { q.on = false; continue; } this.where(q, t, P); const l = 260; fx.line(P.x - q.d.x * l, P.y - q.d.y * l, P.z - q.d.z * l, P.x, P.y, P.z, .3, 1.3, 5, 4.4, 3.6, 0, 1); }
      else if (q.kind === 'missile') { if (t > Math.min(q.end, q.t1)) { q.on = false; continue; } this.part(1 - q.side, q.at, q.p); this.where(q, t, P); this.where(q, t - .5, Q); if (q.way && t < q.t0 + q.way.lit) { q.way.step(t - q.t0); fx.glow(P, 1.4, PLUME, .5); continue; } if (q.way && t < q.t0 + q.way.lit + 3) q.way.step(t - q.t0); const burn = t - q.t0 < 10 || q.t1 - t < 1.5 ? 1 : .22; fx.line(Q.x, Q.y, Q.z, P.x, P.y, P.z, .6, 2.6, 2.4 * burn, 1.7 * burn, 1.1 * burn, 0, 1); fx.glow(P, 7, PLUME, 2.6 * burn); }
      else if (q.kind === 'muzzle') { if (a > 1.6) q.on = false; else fx.muzzle(q.o, q.d, a, q.s); }
      else if (q.kind === 'strike') { if (a > 3.4) q.on = false; else fx.strike(q.p, q.d, a, q.s, q.seed); }
      else if (q.kind === 'dust') { if (a > 3.4) q.on = false; else fx.strike(q.p, q.d, a, q.s, q.seed); }
      else if (a > .8) q.on = false; else { const n = Math.min(1, (q.p.distanceTo(this.film.cam.position) / (q.s * 22)) ** 2), f = Math.exp(-a * 8) * n; fx.glow(q.p, q.s * 2.4, HOT, f * 3); // a flash near the lens must not hide the picture
        fx.glow(q.p, q.s * .8, WHITE, f * 6, 3); fx.puff(q.p.x, q.p.y, q.p.z, q.s * (1 + a * 3), .12 * (1 - a), .12 * (1 - a), .13 * (1 - a), .2 * (1 - a), 1, rnd(q.seed)); } }
    for (const S of b.sides) { const F = b.sides[1 - S.k]; for (const p of S.guns) { if (p.sliced > b.t - .25 && p.ok) { const w = b.rocks.bodies.find((q) => q.id === p.slice); if (w?.balls.length > 1) { const m = middle(w), c = LIGHT[p.arm]; Q.set(m[0], m[1], m[2]); this.part(S.k, p.i, P); fx.line(P.x, P.y, P.z, Q.x, Q.y, Q.z, .25, .25, c[0], c[1], c[2], 0, 0); fx.glow(Q, 22, HOT, 1.5 + .4 * Math.sin(t * 37)); } } if (p.lit == null || !p.ok) continue; this.part(1 - S.k, p.lit, Q); p.bore = p.bore?.x === this.ships[S.k] ? p.bore : this.mouth(S.k, p.i, 'beam'); if (p.bore) { point(p.bore, Q); P.copy(p.bore.p); } else this.part(S.k, p.i, P); D.subVectors(Q, P).normalize(); if (F.on) Q.addScaledVector(D, -this.ships[1 - S.k].len * .12); const c = LIGHT[p.arm] || LIGHT.laser; fx.line(P.x, P.y, P.z, Q.x, Q.y, Q.z, .25, .25, c[0], c[1], c[2], 0, 0); if (F.on) fx.glow(Q, 16, c, 1.6 + .3 * Math.sin(t * 40)); else { D.negate(); fx.boil(Q, D, t / rate, 3, 5, 1, p.i * 31); } } }
    fx.end(); for (let k = 0; k < 2; k++) { const s = this.shields[k], F = b.sides[k]; if (F.on) s.load = Math.min(1, F.Q / Math.max(1, b.cap(F))); /* how full: a shield that fails keeps its last heat */ s.begin(t); let on = false; for (const h of s.hits) { const a = (t - h.t) / rate; if (a >= 0 && a < 3) { s.hit(h.e, a, 190, 1); on = true; } } s.m.visible = on; }
  }

  // ---------- cameras. The telescope stands at one of the player's guns: what a rock hides from it, the gun cannot hit
  scope(gun, at, wide, tall, { x = 0, y = 0, fill = .5 } = {}) { const c = this.film.cam, S = this.b.sides[0]; world(S, S.P[gun]?.p || S.ship.citadel, S.at, A3); P.set(...A3); Q.set(...at); const d = P.distanceTo(Q), half = Math.max(wide / fill / 2 * 9 / 16, tall / .42 / 2) * (this.film.turn[2] || 1), fov = 2 * Math.atan(half / d); c.position.copy(P); c.up.set(0, 1, 0); c.fov = fov * 180 / Math.PI; c.near = 60; c.updateProjectionMatrix(); c.lookAt(Q); c.rotateX(-Math.atan(half * y / d)); c.rotateY(Math.atan(half * 16 / 9 * x / d)); c.updateMatrixWorld(); this.ships[0].G.visible = false; this.light(Q, Math.max(wide, tall) * .7); }
  light(p, r) { const s = this.film.lights.sun; fitSun(s, r); s.position.copy(SUN).multiplyScalar(r * 3).add(p); s.target.position.copy(p); s.target.updateMatrixWorld(); s.shadow.needsUpdate = true; }
  // who: 0 the own ship and what it looks at, 1 the other ship. x: 0 to 1, how long the picture already stands
  shoot(who, x, fresh) {
    const me = this.ships[who], L = me.len, o = this.ships[1 - who].G.position, p = me.G.position, c = this.cut; D.subVectors(o, p).normalize(); const sx = -D.z, sz = D.x; this.ships[0].G.visible = true;
    if (fresh) { c.side = sx * SUN.x + sz * SUN.z > 0 ? 1 : -1; if (who === 0 && c.n % 2) c.side *= -1; c.kind = c.n % 3; c.n++; for (let i = 0; i < 2; i++) { const [f, s, h] = this.shot(who, c.kind); A3[0] = p.x + (D.x * f + sx * s * c.side) * L; A3[1] = p.y + h * L; A3[2] = p.z + (D.z * f + sz * s * c.side) * L; if (gap(this.b.rocks, A3) > 60) break; c.side *= -1; } this.light(p, L * .75); }
    const [f, s, h, a, fov] = this.shot(who, c.kind), k = 1 - x * .06; this.film.look(p.x + (D.x * f + sx * s * c.side) * L * k, p.y + h * L * k, p.z + (D.z * f + sz * s * c.side) * L * k, p.x + D.x * a * L, p.y, p.z + D.z * a * L, fov);
  }
  shot(who, n) { return who ? [[.62, .78, .24, .02, 40], [.95, .42, .3, 0, 38], [.2, 1.02, .2, .02, 38]][n] : [[-.78, .5, .3, .5, 42], [-.5, .82, .2, .12, 42], [-.98, .28, .34, .6, 38]][n]; }
  screen(p, out) { return this.film.screen(p, out); }
  free() { this.ring?.free(); this.vfx?.free(); this.fx.dispose(); for (const s of this.shields) s.dispose(); for (const r of this.rocks) { r.removeFromParent(); r.geometry.dispose(); } this.mat?.dispose(); this.b?.sides.forEach((S) => { delete S.sim?.step; }); for (const a of this.ships) a.G.visible = true; }
}
