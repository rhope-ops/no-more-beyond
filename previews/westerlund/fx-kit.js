// The effects of one scene (fx-*.js), ready to use. Make it once, call the verbs, call step(second) once for each picture.
//   const fx = new FX(scene, cam, { sun });   sun: the directional light of the scene. Then show fx.pane.scene with fx.pane.cam in place of scene and cam
//   fx.blast(p, r, { v, n })                an explosion: flash, core, fingers, sparks, torn plates, lamp. r: radius of the damage in metres
//   fx.leak(p, d, { r, v, dur })            air that leaves a hole. Returns a handle: handle.p and handle.d can move
//   fx.flame(p, d, { r, dur }), fx.sparks(p, d, { n, v })
//   fx.follow(ship)                         a ship with a damage simulation: its hits, fires, vents and broken metal use these effects, and the old ones are hidden
//   fx.step(w), fx.clear(), fx.free()
import { THREE, V, rn, ball, seedFx, Motes, Scrap, Lamps, EASE, flashOf } from './fx-core.js';
import { Gas } from './fx-gas.js';
import { Blasts } from './fx-blast.js';
import { hotHull } from './fx-fire.js';
import { Pane } from './fx-pane.js';
import { finer } from './fx-fine.js';
import { skin } from './fx-shield.js';
import { rod } from './fx-beam.js';
import { Folds } from './fx-space.js';
import { solidShip, solidMesh } from './fx-bounce.js';
import { body as rigid } from './collide.js';

const A = V(), B = V(), C = V(), D = V(), N0 = V(), M = new THREE.Matrix4(), NONE = {}, OPEN = () => 1, SH = V(), EYE = V(), AIR = [.8, .88, 1], ROT = new THREE.Quaternion();
export class FX {
  constructor(scene, cam, { sun, lamps = 3, motes = 3200, scrap = 90, color, clock = { value: 0 } } = {}) { this.scene = scene; this.cam = cam; this.tall = 0; /* points of the picture from top to bottom. A page that draws a smaller picture for a time gives the full number here */ this.clock = clock; /* one second hand for all parts: { value } */ this.motes = new Motes(scene, motes); this.pane = new Pane(scene, cam); this.gas = new Gas(this.pane, sun); this.blasts = new Blasts(this.pane, sun); this.folds = new Folds(this.pane, clock); this.scrap = new Scrap(scene, scrap, color); this.lamps = new Lamps(scene, lamps); this.ships = []; this.last = 0; this.out = []; this.wish = []; this.nw = 0; for (const k of [this.motes, this.scrap]) k.u.uW = k.m ? (k.m.material.uniforms.uW = clock) : clock; this.gas.clock = this.blasts.clock = clock; }
  get w() { return this.clock.value; }
  sparks(p, d, { n = 60, v = 90, wide = .6, size = .16, life = 2.2, T = 2.5, gain = 2.2, late = 0, vel } = NONE) { this.motes.fan(p, d, n, v, wide, size, life, T, gain, late, vel); }
  ice(p, d, { n = 6, v = 40, wide = .3, size = .12, life = 7, gain = 1.1, late = .05 } = NONE) { for (let i = 0; i < n; i++) { ball(A).multiplyScalar(wide * rn()).add(d).normalize(); const s = v * (.25 + .7 * rn()); this.motes.ice(p.x, p.y, p.z, A.x * s, A.y * s, A.z * s, life * (.4 + .6 * rn()), size * (.5 + rn()), gain, late * rn()); } }
  leak(p, d, { r = .8, v = 60, angle = .34, amount = 3, dur = 6, life = 3, color = AIR, ice = 90, size } = NONE) { const o = this.gas.spawn(p, d, { r, v, angle, amount, dur, life, color }); o.ice = ice; o.iceSize = size ?? Math.max(.05, r * .09); o.kind = 'air'; return o; }
  // burning gas in a vacuum: short, thin, bright at the hole
  flame(p, d, { r = .8, v = 30, dur = 3, angle = .38, T = 2.5, amount = 4 } = NONE) { const o = this.gas.spawn(p, d, { r, v, angle, amount, dur, life: .5, heat: T, reach: r * 13, reachMax: r * 34, blue: .07, color: [.5, .42, .36] }); o.kind = 'fire'; o.ice = 0; o.T = T; return o; }
  puff(p, { r = 3, v = 40, amount = 6, life = 3, color = AIR } = NONE) { return Object.assign(this.gas.spawn(p, null, { r, v, angle: 3.2, amount, dur: 1e9, life, color }), { dur: 0, kind: 'puff', ice: 0 }); }
  blast(p, r, { v, n, heat = 2.9, scrap = Math.min(40, 10 + r * .7), sparks = Math.min(420, 90 + r * 3.4), dust = 1, grow = 4.2, life, shell = 1, glare = 1, tint, gain = 1, pace, cool } = NONE) {
    // a film often calls for the blast that the simulation makes too: one of the two is enough
    const w = this.w; for (const o of this.blasts.l) if (o.on && w - o.at < .15 && o.p.distanceToSquared(p) < Math.max(r, o.r) ** 2) { if (r > o.r * 1.4) o.r = r; return; }
    this.scrap.push(p, r, 2, this.shade || OPEN); this.load = (this.load || 0) * Math.exp(-Math.max(0, w - (this.lit ?? w)) * 3) + 1; this.lit = w; const g = glare / (.55 + .45 * this.load);
    if (n) D.copy(n).multiplyScalar(1); else ball(D).multiplyScalar(.6); life ??= 2.2 + Math.min(4, r * .035); this.blasts.spawn(p, r, { v, d: D, heat, grow, life, dust, shell, tint, pace, cool, gas: gain }); this.motes.glare(p, r * 6 * Math.sqrt(g), 12 * g, 10 * g, 7.6 * g, 32, .5); this.motes.glare(p, r * 2.4, 2.4 * g, 1.5 * g, .7 * g, 3.4, 1.8);
    this.sparks(p, n || null, { n: sparks | 0, v: r * 11, wide: n ? .9 : 1, size: Math.min(.42, Math.max(.09, r * .008)), life: life * .9, T: 2.9, gain: 2.4, vel: v }); for (let i = 0; i < scrap; i++) { ball(C); if (n) C.addScaledVector(n, .5).normalize(); const s = r * (.12 + rn() ** 2.4 * 1.7), q = r * .35 * rn(); this.scrap.put(p.x + C.x * q, p.y + C.y * q, p.z + C.z * q, C.x * s + (v?.x || 0), C.y * s + (v?.y || 0), C.z * s + (v?.z || 0), r * (.04 + .2 * rn() ** 2.6), 2); } }
  // a reactor: a hard white-blue heart, a fast uneven shell, then a red cloud that stays for a long time. r: about half of the width of the ship's hull, 80 to 200
  reactor(p, r, o = NONE) { this.blast(p, r, { grow: 6.5, life: 9, heat: 2.8, shell: 1.7, dust: 1.7, gain: .9, pace: 3, cool: 2.6, glare: 1.1, tint: [1, .95, .9], sparks: 420, scrap: 40, ...o }); this.blasts.spawn(p, r * .62, { heat: 3.6, grow: 3.4, life: 2, dust: 0, gas: .8, shell: .4, cool: 2.6, tint: [.5, .7, 1.25] }); }
  // ---------- a ship of show-damage-kit.js (Actor: u, G, sim, now, cell, world)
  follow(a, dressed) { const L = a.G.userData; L.dressed = !!dressed; if (L.shard) this.scrap.shards(L.shard()); this.ships.push({ a, sim: null, ev: [], jets: [], t: 0 }); this.solids.add(solidShip(a.G, a.u, true)); hotHull(a.G); return this; }
  // what flying pieces bounce off. A ship that only plays a part: solids.add(solidShip(group, userData of the model))
  get solids() { return this.scrap.solids; }
  // a new round of the simulation: listen to it from its first shot on
  hook() { for (const s of this.ships) { const S = s.a.sim; if (!S || s.sim === S) continue; s.sim = S; s.jets.length = s.ev.length = 0; s.t = 0; hotHull(s.a.G); const push = S.fx.push, note = (q) => { if (s.ev.length < 40) s.ev.push({ kind: q.kind, p: [...q.p], r: q.r, line: q.line, v: q.v ? [...q.v] : null }); }; S.fx.forEach(note); /* a shot that came before the first look */ S.fx.push = function (...e) { e.forEach(note); return push.apply(this, e); }; this.meet(s, S); } }
  // Each ship has a space of its own for its wreck pieces (collide.js). The other ships stand in it as fixed balls, so a piece bounces off them too. Only as long as both ships stay where they are: a ship that a film moves goes out of it
  meet(s, S) { s.walls = []; if (!S.world?.solo || this.solids.list.length < 2) return; s.a.G.updateMatrixWorld(true); const m = s.a.G.matrixWorld.elements, b = s.a.u.box; if (!b) return; for (const { of, balls } of this.solids.others(m, { lo: b.min.toArray(), hi: b.max.toArray() })) { const wall = rigid({ balls, m: 1e9, p: [0, 1, 2].map((k) => { let v = 0, c = 0; for (const q of balls) { v += q.r ** 3; c += q.p[k] * q.r ** 3; } return c / v; }), fixed: true }); S.world.add(wall); s.walls.push({ wall, of, m: [...m], n: [...of.matrix()] }); } }
  apart(s) { const m = s.a.G.matrixWorld.elements, off = (a, b) => a.some((x, i) => Math.abs(x - b[i]) > (i > 11 ? .5 : .002)); s.walls = s.walls.filter((w) => { if (!off(w.m, m) && !off(w.n, w.of.matrix())) return true; s.sim.world?.remove(w.wall); return false; }); }
  // before a fight that has no fixed film: each ship gets its breakable hull, and one of each effect is drawn before the camera, so no program is made at the first hit. draw(): one picture, in any size
  warm(draw) { const w = this.w, p = V(), d = V(0, 1, 0), off = [], all = []; for (const { a } of this.ships) { a.u.arm?.(); hotHull(a.G); } for (const q of [this.scene, this.pane.gas, this.pane.warp]) q.traverse((x) => { if (!x.visible) { x.visible = true; off.push(x); } if (x.isMesh && x.frustumCulled) { x.frustumCulled = false; all.push(x); } }); const eye = this.pane.eye; eye.updateMatrixWorld(); eye.getWorldDirection(p).multiplyScalar(300).add(eye.position);
    this.clock.value = w + 1; this.reactor(p, 90); this.leak(p, d); this.flame(p, d); this.scrap.both(p.x, p.y, p.z); this.step(this.w + .3); draw(); for (const x of off) x.visible = false; for (const x of all) x.frustumCulled = true; draw(); this.wipe(); this.clock.value = w; }
  // for each step of the simulation
  tick(dw) { this.hook(); for (const s of this.ships) if (s.a.sim) { if (s.walls?.length) this.apart(s); this.ship(s, dw); } if (dw <= 0) return; const w = this.w; for (const o of this.gas.l) { if (!o.on || !o.ice || w - o.at > o.dur) continue; const n = Math.min(12, o.ice * dw * o.gain + rn()); for (let i = 1; i <= n; i++) { ball(A).multiplyScalar(o.angle * .9 * rn()).add(o.d).normalize(); const q = o.v * (.25 + .7 * rn()); this.motes.ice(o.p.x, o.p.y, o.p.z, A.x * q, A.y * q, A.z * q, 3 + rn() * 6, o.iceSize * (.5 + rn()), 1, -rn() * dw); } } }
  // for films that are a pure function of time (fx-fine.js): fresh() before each picture, then gas.now(), blasts.now() and lamp()
  fresh() { this.gas.fresh(); this.blasts.fresh(); this.folds.fresh(); this.nw = 0; }
  lamp(p, k, r = 1, g = .75, b = .5) { if (this.nw > 11 || !(k > 0)) return; const o = this.wish[this.nw++] ??= { p: V(), k: 0, c: V() }; o.p.copy(p); o.k = k; o.c.set(r, g, b); }
  // for each picture
  step(w) { EASE.step(performance.now(), this.blasts.l.some((o) => o.on) || this.gas.l.some((o) => o.on)); this.clock.value = w; this.lamps.begin(); for (let i = 0; i < this.nw; i++) { const o = this.wish[i]; this.lamps.want(o.p, o.k, o.c.x, o.c.y, o.c.z); }
    for (const { a } of this.ships) for (const x of a.G.children) if (x.isPoints || (x.isInstancedMesh && x.instanceMatrix.count === 260)) x.visible = false; // the old sparks and boxes of yard.js
    for (const o of this.gas.l) if (o.on && o.kind === 'fire' && w - o.at < o.dur) this.lamps.want(A.copy(o.p).addScaledVector(o.d, o.r * 5), o.r * o.r * 900 * (.75 + .25 * Math.sin(w * 31 + o.seed * 40) * Math.sin(w * 19.7 + o.seed * 9)), 1, .5, .2);
    this.blasts.step(w, this.lamps); this.gas.step(w); this.lamps.end(); this.motes.r.send(); const e = this.cam.matrixWorld.elements; this.scrap.send(EYE.set(e[12], e[13], e[14]), this.cam.isPerspectiveCamera ? (this.tall || (this.pane.rt.height > 16 ? this.pane.rt.height : 1080)) / (2 * Math.tan(this.cam.fov * Math.PI / 360)) : 0); }
  ship(s, dw) { const { a } = s, S = a.sim, w = this.w;
    this.shade = S.front && ((q) => S.front.lit(a.G.worldToLocal(SH.fromArray(q)).toArray()));
    this.scrap.glass = a.G.userData.shard; for (const e of s.ev) { a.world(e.p, B); if (e.kind === 'blast') { const r = flashOf(e.r, a.G.userData.len); D.set(e.p[0] - S.main.p[0], (e.p[1] - S.main.p[1]) * 2, (e.p[2] - S.main.p[2]) * 2); D.x *= .3; if (D.lengthSq() < 1) D.set(0, 1, 0); D.normalize(); N0.copy(D).applyQuaternion(a.G.getWorldQuaternion(ROT)); if (e.line) { this.sparks(B, N0, { n: 80, v: 120, size: .12 }); this.blast(B, r * .55, { n: N0, scrap: 4, sparks: 30 }); } else if (r >= 90) this.reactor(B, r * .8); else this.blast(B, r, { n: N0, v: e.v ? C.set(...e.v) : null });
        for (let i = 0; i < (e.line ? 1 : 3); i++) { ball(A); const c = a.cell(e.p[0] + A.x * e.r * 1.05, e.p[1] + A.y * e.r * 1.05, e.p[2] + A.z * e.r * 1.05); if (!c || s.jets.length > 9) continue; const q = V(A.x, A.y, A.z).addScaledVector(N0, .8).normalize(), o = i === 0 ? this.flame(B, q, { r: Math.max(.35, e.r * .05), dur: 1.5 + rn() * 3 }) : this.leak(B, q, { r: Math.max(.3, e.r * .035), v: 30 + e.r * 1.6, dur: 2.5 + rn() * 4 }); s.jets.push({ o, c, at: o.at }); } }
      else { const n = Math.min(10, e.kind === 'debris' ? 3 : 8); for (let i = 0; i < n; i++) { ball(C); const q = e.r * (.08 + rn() ** 2 * .9); this.scrap.put(B.x + C.x * e.r * .3, B.y + C.y * e.r * .3, B.z + C.z * e.r * .3, C.x * q + (e.v?.[0] || 0), C.y * q + (e.v?.[1] || 0), C.z * q + (e.v?.[2] || 0), Math.max(.5, e.r * (.03 + .1 * rn() ** 3)), 1.35); } } }
    s.ev.length = 0; this.shade = this.scrap.glass = null;
    // the cells that burn: the simulation says which. A few get a flame and a lamp
    if (dw > 0 && S.fires.size && w - s.t > .22) { s.t = w; const L = this.out; L.length = 0; for (const f of S.fires.values()) L.push(f); const f = L[(rn() * L.length) | 0]; let n = 0; for (const j of s.jets) if (j.o.kind === 'fire') n++; const c = S.chunks[f.u.own[f.i]]; if (n < 9 && c) { const p = S.place(c, f.u.cells[f.i]); ball(A); const q = V((p[0] - c.body.p[0]) * .3, p[1] - c.body.p[1], p[2] - c.body.p[2]).normalize().addScaledVector(A, .8).normalize().applyQuaternion(a.G.getWorldQuaternion(ROT)), o = this.flame(a.world(p, B), q, { r: f.u.s * (.1 + rn() * .12), dur: 1 + rn() * 2.4, T: 2.1 + rn() * .6 }); s.jets.push({ o, c: { u: f.u, i: f.i }, at: o.at }); this.sparks(B, q, { n: 7, v: 26, size: .1, T: 2.2 }); } }
    for (let i = s.jets.length - 1; i >= 0; i--) { const j = s.jets[i], o = j.o, p = o.on && o.at === j.at && w - o.at < o.dur && a.now(j.c); if (p) { a.world(p, o.p); continue; } if (o.on && o.at === j.at) this.gas.shut(o); s.jets[i] = s.jets[s.jets.length - 1]; s.jets.pop(); } }
  wipe() { seedFx(77); this.load = 0; this.lit = undefined; this.motes.r.clear(); this.scrap.clear(); this.gas.clear(); this.blasts.clear(); }
  clear() { this.wipe(); for (const s of this.ships) { s.sim = null; s.jets.length = s.ev.length = 0; } }
  free() { for (const { a } of this.ships) a.G.userData.dressed = false; for (const k of [this.motes, this.gas, this.blasts, this.folds, this.scrap, this.lamps, this.pane]) k.free(); }
}

// makes a film of show-damage-kit.js (Film) use these effects. Call it last, before f.view(). The names boom, leak and air.put keep their form
export function better(f, o = {}) { if (f.vfx) return f.vfx; const air = f.air, fx = f.vfx = new FX(f.scene, f.cam, { sun: f.lights.sun, clock: air.m.uniforms.uW, ...o }), leaks = []; for (const a of f.ships) fx.follow(a, true); /* true: a film hides the sparks and boxes of yard.js in each picture, so yard.js does not make them. On the Ships tab its sparks show */ for (const c of f.extras || []) if (c.u?.parts) fx.solids.add(solidShip(c.g, c.u)); for (const m of f.loose) if (m.userData.rock) fx.solids.add(solidMesh(m)); // a loose rock too
  f.boom = (p, r, q = NONE) => r >= 80 ? fx.reactor(p, r, { v: q.v }) : fx.blast(p, r, { v: q.v, sparks: Math.min(420, 40 + (q.embers ?? 60) * 1.3) });
  // the old call comes once for each step, so a call near the same place is the same jet
  f.leak = (p, d, n, { v = 40, s = 1.2, wide = .09, k = .11 } = NONE) => { let b = null, m = 36; for (const l of leaks) { if (!l.o.on || l.o.at !== l.at) continue; const q = l.o.p.distanceToSquared(p); if (q < m) { m = q; b = l.o; } } if (!b) { b = fx.leak(p, d, { r: s * .55, v: v * 1.6, angle: .16 + wide * 1.6, life: 2.4, amount: 34 * k * Math.min(2, .6 + n * .2) }); leaks.push({ o: b, at: b.at }); if (leaks.length > 26) leaks.shift(); } b.p.copy(p); b.d.copy(d).normalize(); b.dur = fx.w - b.at + .15; };
  for (const m of f.loose) if (m.show && m.geometry.type === 'SphereGeometry') m.show = () => { m.visible = false; }; // the old bubbles of show-damage-blasts.js
  const put = air.put.bind(air), send = air.send.bind(air), clear = air.clear.bind(air), start = f.start, tick = f.tick, free = f.free.bind(f);
  air.put = (x, y, z, vx, vy, vz, life, size, grow, r, g, b, k, q = NONE) => { if (q.soft === false && size < 30) fx.motes.spark(x, y, z, vx, vy, vz, life, size * .55, 1.7 + Math.min(1.2, g / (r + .01)), Math.min(3, r * .4), 0); else put(x, y, z, vx, vy, vz, life, size, grow, r, g, b, k, q); };
  air.clear = () => { fx.clear(); leaks.length = 0; clear(); }; f.start = () => { fx.hook(); start?.(); }; f.tick = (dw, h) => { tick?.(dw, h); fx.tick(dw); }; air.send = (w) => { fx.folds.fresh(); fx.step(w); send(w); }; f.free = () => { fx.free(); free(); };
  for (const x of f.trash) if (x.pm && x.sa) finer(x, { vfx: fx }); // effects of show-weapons-kit.js in the same film
  for (const m of f.rods || []) { rod(m, fx.clock); f.trash.push(m.beam); }
  for (const x of f.trash) if (x.u?.uHit && x.mat && x.geo) skin(x, fx);
  // a film with its own glass looks at the pane; a film without one gets the pane as its glass
  if (f.glass) { const m = f.glass.scene.children[0], old = m.onBeforeRender, { scene, cam } = f; m.onBeforeRender = (...q) => { f.scene = fx.pane.scene; f.cam = fx.pane.cam; try { old(...q); } finally { f.scene = scene; f.cam = cam; } }; } else f.glass = { scene: fx.pane.scene, cam: fx.pane.cam, free: () => {} };
  return fx; }
