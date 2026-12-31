// Tools for the damage films (show-damage.js): ships that really break, a film clock, gas and light, and a glass that can bend the picture.
import { THREE, addLights, fitSun, SUN } from './stage.js';
import { Yard, assemble } from './yard.js';
import { STEP } from './sim.js';
import { better } from './fx-kit.js';
import { Slim } from './show-lean.js';
import { Gore, alive } from './gore.js'; import { LEVEL } from './fx-core.js'; import { Spill } from './spill.js'; import { SpillDraw } from './spill-draw.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random;
export const ease = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, k) => a + (b - a) * k;

// ---------- ships that can break. A copy from the page has no damage simulation, so these films build their own and keep the last few
const hulls = new Map(), KEEP = 4;
// own: a form of this ship that only one film shows. { id, build(make): calls make() and changes what it makes }
async function hull(f, l, k, own) {
  let i = 0, id; while (hulls.get(id = `${f}${l}${k}${own?.id || ''}#${i}`)?.used) i++; let h = hulls.get(id);
  if (!h) { h = { used: true }; hulls.set(id, h); try { const m = await import(l === 'P' || l === 'W' ? `./new-${f}.js` : `./fleet-${f}.js`), y = new Yard(m.pal, 'AB'.indexOf(l) * 31 + k.length * 7 + (+k.slice(-1) || 0) + 3); const make = () => m.models[l][k][2](y); if (own) own.build(make); else make(); h.G = assemble(y, m.look, 'AB'.indexOf(l) * 3 + (+k.slice(-1) || 0) + 1, f); h.u = h.G.userData; h.u.arm(); } catch (e) { hulls.delete(id); throw e; } }
  h.used = true; hulls.delete(id); hulls.set(id, h); return h;
}
function giveBack(h) { if (h.own) { h.G.removeFromParent(); h.u.mend?.(); h.G.traverse((x) => { x.geometry?.dispose(); x.material?.userData?.u?.uAO?.value.dispose(); x.material?.userData?.first?.dispose(); x.material?.dispose?.(); }); return; } h.u.reset(); h.G.removeFromParent(); h.G.position.set(0, 0, 0); h.G.quaternion.identity(); h.used = false; trim(KEEP); }
function trim(keep) { for (const [k, o] of [...hulls]) { if (hulls.size <= keep) break; if (o.used || !o.u) continue; hulls.delete(k); o.u.mend(); o.G.traverse((x) => { x.geometry?.dispose(); const u = x.material?.userData?.u; u?.uAO?.value.dispose(); x.material?.userData?.first?.dispose(); x.material?.dispose?.(); }); } }
const purge = () => trim(0); // the show room calls this when it closes

const T0 = V(), T1 = V(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion();
class Actor {
  constructor(h) { this.h = h; this.G = h.G; this.u = h.u; this.acc = 0; this.len = h.u.len; this.box = h.u.box.clone(); this.P = new Float64Array(7 * 900); }
  get sim() { return this.u.sim; }
  reset() { this.u.reset(); if (this.sim.t > .1) { this.u.fight = true; this.u.reset(); } this.acc = 0; this.set?.(this.sim, this); }
  run(dw) { this.acc += dw; const n = Math.floor(this.acc / STEP + 1e-6); if (n > 0) { this.acc -= n * STEP; this.u.step(n * STEP + 1e-7, true); this.tick?.(n * STEP); } }
  // the simulation has 30 steps a second. Between two steps the pieces go on, so slow motion stays smooth
  pose() { const B = this.sim.bodies, P = this.P, a = this.acc, n = Math.min(B.length, 900); for (let i = 0; i < n; i++) { const b = B[i], o = i * 7; for (let j = 0; j < 3; j++) { P[o + j] = b.p[j]; b.p[j] += b.v[j] * a; } for (let j = 0; j < 4; j++) P[o + 3 + j] = b.q[j]; const w = Math.hypot(b.o[0], b.o[1], b.o[2]); if (w > 1e-6 && a > 0) { Q0.setFromAxisAngle(T0.set(b.o[0] / w, b.o[1] / w, b.o[2] / w), w * a).multiply(Q1.set(b.q[0], b.q[1], b.q[2], b.q[3])); b.q[0] = Q0.x; b.q[1] = Q0.y; b.q[2] = Q0.z; b.q[3] = Q0.w; } }
    this.u.step(0, false); for (let i = 0; i < n; i++) { const b = B[i], o = i * 7; for (let j = 0; j < 3; j++) b.p[j] = P[o + j]; for (let j = 0; j < 4; j++) b.q[j] = P[o + 3 + j]; } }
  // the hull cell nearest to a rest point: { u, i }
  cell(x, y, z, kind) { let b = Infinity, r = null; for (const u of this.sim.units) { if (kind && u.kind !== kind) continue; for (let i = 0; i < u.n; i++) { if (u.own[i] < 0 || this.sim.chunks[u.own[i]].bit) continue; const c = u.cells[i], d = (c[0] - x) ** 2 + (c[1] - y) ** 2 + (c[2] - z) ** 2; if (d < b) { b = d; r = { u, i }; } } } return r; }
  now(c) { const o = c && c.u.own[c.i]; return !c || o < 0 ? null : this.sim.place(this.sim.chunks[o], c.u.cells[c.i]); }
  world(p, out = V()) { return this.G.localToWorld(out.set(p[0], p[1], p[2])); }
  hit(x, y, z, w, dir = [0, 0, -1]) { const p = this.now(this.cell(x, y, z)) || [x, y, z]; this.strike(p, w, dir); return p; }
  strike(p, w, dir) { this.u.fight = true; if (typeof w === 'string') this.u.shoot(w, p, dir); else this.sim.hit(p, w, dir); }
  mod(name, n = 0) { for (const u of this.sim.units) for (const m of u.mods) if (m.name === name && n-- === 0) return { u, i: m.cell, m }; return null; }
  // the frame of one structure gives way at a place along it
  snap(at, unit = 0, push = { e: 1.4, r: 40 }) { const S = this.sim, u = S.units[unit]; let b = Infinity, k = 0; for (let i = 0; i < u.n; i++) { const d = Math.abs(u.cells[i][0] - at); if (d < b && u.own[i] >= 0) { b = d; k = i; } } const c = S.chunks[u.own[k]]; if (!c) return; const p = S.place(c, u.cells[k]); this.u.fight = true; u.cuts.add(u.bin[k]); S.changed.add(c); S.hits ||= 1; S.split(p, push); return p; }
  // the ship comes apart here for certain: first the frame, then the nearest couplings
  part(at, push = { e: 1.4, r: 50 }) { const S = this.sim, two = () => S.bodies.filter((b) => b.chunks.size && b.m > S.whole * .1).length > 1, p = this.snap(at, 0, push) || S.main.p; for (const j of S.joints.filter((q) => q.ok && q.u.kind !== 'hab').sort((a, b) => Math.abs(a.u.at[0] - at) - Math.abs(b.u.at[0] - at))) { if (two()) break; j.ok = false; S.split(p, push); } return p; }
  // takes all cells in a ball away, without a flash and without debris
  bite(p, r) { const S = this.sim, near = new Set(); this.u.fight = true; S.hits ||= 1; for (const c of S.chunks) { if (!c.cells.length) continue; const x = S.toRest(c, p); let n = 0; for (const i of c.cells) { const q = c.u.cells[i]; if ((q[0] - x[0]) ** 2 + (q[1] - x[1]) ** 2 + (q[2] - x[2]) ** 2 < r * r) { c.u.own[i] = -1; n++; } } if (n) { c.cells = c.cells.filter((i) => c.u.own[i] === c.id); S.changed.add(c); near.add(c); } } for (const c of near) S.snap(c); S.split(p, { e: .2, r: 12 }); }
  dark(at = 0) { for (const p of this.u.parts) if (p.plume) for (const x of p.plume.children) x.visible = at > 0; }
}

// ---------- gas, embers, dust: one draw call. The graphics card moves them, so the page writes only new ones
const MANY = 2600;
class Air {
  constructor() {
    const g = this.g = new THREE.BufferGeometry(), a = (n) => new THREE.BufferAttribute(new Float32Array(MANY * n), n).setUsage(THREE.DynamicDrawUsage); this.A = { position: a(3), vel: a(3), tint: a(4), life: a(4), more: a(2) }; for (const [k, v] of Object.entries(this.A)) g.setAttribute(k, v); this.n = 0; this.new = 0;
    const m = this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uW: { value: 0 }, uH: { value: 800 } },
      vertexShader: 'attribute vec3 vel;attribute vec4 tint,life;attribute vec2 more;uniform float uW,uH;varying vec4 vT;void main(){float a=uW-life.x,t=a/life.y;if(life.y<=0.||a<0.||t>1.){gl_Position=vec4(0.,0.,9.,1.);gl_PointSize=0.;vT=vec4(0.);return;}vec3 p=position+vel*(more.x>0.?(1.-exp(-more.x*a))/more.x:a);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;float s=life.z+life.w*sqrt(t),px=s*projectionMatrix[1][1]*uH*.5/max(.1,-q.z);float f=more.y>.5?smoothstep(0.,.06,t)*pow(1.-t,1.5):exp(-t*4.)*(1.-t);f*=min(1.,px*px/2.25+.05)*smoothstep(1.,3.,-q.z/max(s,.01)*1.6);vT=tint*f;gl_PointSize=clamp(px,1.5,uH*.8);}',
      fragmentShader: 'varying vec4 vT;void main(){float d=length(gl_PointCoord-.5)*2.,a=pow(max(0.,1.-d),1.6);gl_FragColor=vec4(vT.rgb*a,vT.a*a);}' });
    this.o = new THREE.Points(g, m); this.o.frustumCulled = false; this.o.renderOrder = 6; const z = new THREE.Vector2(); this.o.onBeforeRender = (r) => { const t = r.getRenderTarget(); m.uniforms.uH.value = t ? t.height : r.getDrawingBufferSize(z).y; };
  }
  // soft: gas that thins out slowly. Else: an ember that cools fast
  put(x, y, z, vx, vy, vz, life, size, grow, r, g, b, k, { drag = 0, soft = true, late = 0 } = NONE) { const i = this.n++ % MANY, A = this.A; A.position.setXYZ(i, x, y, z); A.vel.setXYZ(i, vx, vy, vz); A.tint.setXYZW(i, r, g, b, k); A.life.setXYZW(i, this.m.uniforms.uW.value + late, life, size, grow); A.more.setXY(i, drag, soft ? 1 : 0); this.new++; }
  send(w) { this.m.uniforms.uW.value = w; if (this.new) { for (const k in this.A) this.A[k].needsUpdate = true; this.new = 0; } }
  clear() { this.A.life.array.fill(0); this.new = 1; }
  free() { this.g.dispose(); this.m.dispose(); }
}
const NONE = {}, EMBER = { soft: false }, LATE = { late: 0 }, SHELL = { drag: .15 }, D = V();
const ball = (o) => { const a = R() * 6.2832, z = R() * 2 - 1, s = Math.sqrt(1 - z * z); return o.set(Math.cos(a) * s, z, Math.sin(a) * s); };

// ---------- one film
export class Film {
  constructor(ctx, { loop = 14, still = 8, sky = {}, rate = null, sun = 1, fill = 1, fov = 32 } = {}) {
    Object.assign(this, { ctx, loop, still, rate, t: 0, w: 0, ships: [], extras: [], ev: [], next: 0, turn: [0, 0, 1], trash: [], loose: [] }); ctx.purge?.(purge); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(fov, 16 / 9, 1, 4e5); this.stars = ctx.sky(this.scene, sky).stars; this.lights = addLights(this.scene, ctx.small ? 1024 : 2048); this.lights.sun.intensity *= sun; this.lights.fill.intensity *= fill; this.lights.back.intensity *= fill; this.air = new Air(); this.scene.add(this.air.o);
    this.lamp = new THREE.PointLight('#fff0dc', 0, 0, 2); this.scene.add(this.lamp); this.fl = { at: -9, p: 0, l: 1 }; this.rods = []; this.eye = V(); this.aim = V(); this.el = null;
  }
  async ship(f, l, k, { p, yaw = 0, roll = 0, pit = 0, set, own } = {}) { const h = await hull(f, l, k, own); this.ctx.undo?.(() => giveBack(h)); const a = new Actor(h); a.set = set; h.u.onchange = (sim) => this.opened(a, sim); if (p) a.G.position.set(...p); a.G.rotation.set(roll, yaw, pit); a.G.updateMatrixWorld(true); this.scene.add(a.G); this.ships.push(a); a.reset(); return a; }
  // a ship that somebody else made (yard-ship.js). It goes away with the film
  lend(G) { const h = { G, u: G.userData, own: true }, a = new Actor(h); G.userData.onchange = (sim) => this.opened(a, sim); this.scene.add(G); this.ships.push(a); a.reset(); return a; }
  // a ship that only plays a part: a light copy
  async extra(f, l, k, { p, yaw = 0, roll = 0, pit = 0, burn = .8, s = 1 } = {}) { const c = await this.ctx.ship(f, l, k); if (p) c.g.position.set(...p); c.g.rotation.set(roll, yaw, pit); c.g.scale.setScalar(s); c.power = burn; this.scene.add(c.g); this.extras.push(c); return c; }
  // the hull opened: a ship of the Reach bleeds (gore.js), and people go out
  opened(a, sim) { if (alive(sim)) this.blood().open(a, sim, this.w); this.spilled(a, sim); }
  blood() { return this.gore ??= new Gore(this.scene, this.lights.sun, { lite: LEVEL.lite, air: this.air }); }
  // who goes out of a ship that breaks in this film (spill.js): from the true hole, into the scene
  spilled(a, sim) {
    if (a.spill?.sim !== sim) a.spill = new Spill(sim, { seed: this.ships.indexOf(a) + 1 });
    const rows = a.spill.scan(sim.changed); if (!rows.length) return; const G = a.G; G.updateMatrixWorld();
    const at = (p) => G.localToWorld(T0.fromArray(p)).toArray(), way = (v) => T0.fromArray(v).applyQuaternion(G.quaternion).toArray();
    for (const q of rows) { q.p = at(q.p); q.v = way(q.v); q.spin = way(q.spin); q.w = way(q.w); if (q.hole) q.hole = at(q.hole); q.t = this.w + q.t - sim.t; q.ship = this.ships.indexOf(a); q.id = `${q.ship}-${q.id}`; }
    this.crowd().add(rows);
  }
  crowd() { return this.people ??= new SpillDraw(this.scene); }
  light(p, r) { fitSun(this.lights.sun, r); this.lights.sun.position.add(p); this.lights.sun.target.position.copy(p); this.lights.sun.target.updateMatrixWorld(); }
  on(w, fn) { this.ev.push([w, fn]); this.ev.sort((a, b) => a[0] - b[0]); return this; }
  flash(p, power, l = .5, color = '#ffe9cf') { this.fl.at = this.w; this.fl.p = power; this.fl.l = l; this.lamp.color.set(color); this.lamp.position.copy(p); }
  mesh(geo, mat, parent = this.scene) { const m = new THREE.Mesh(geo, mat); this.trash.push(geo, mat); parent.add(m); this.loose.push(m); return m; }
  // a straight thin light: a beam or the path of a slug
  rod(color = '#ffffff', gain = 6) { this.rodGeo ??= (this.trash.push(this.rodGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true)), this.rodGeo); const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(gain), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), m = new THREE.Mesh(this.rodGeo, mat); this.trash.push(mat); m.visible = false; m.frustumCulled = false; m.renderOrder = 7; this.scene.add(m); this.rods.push(m);
    m.show = (a, b, r, k = 1) => { m.visible = k > .003; if (!m.visible) return; const l = T0.subVectors(b, a).length(); m.position.addVectors(a, b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, T0.multiplyScalar(1 / l)); m.scale.set(r, l, r); mat.opacity = k; }; return m; }
  // long light, thrown metal and a thin shell of gas, for a blast of radius r. Adds to what the simulation draws
  boom(p, r, { embers = 60, gas = 26, warm = 1, v } = {}) { for (let i = 0; i < embers; i++) { ball(D); const s = r * (.6 + R() ** 3 * 7); this.air.put(p.x, p.y, p.z, D.x * s + (v?.x || 0), D.y * s + (v?.y || 0), D.z * s + (v?.z || 0), 1.5 + R() * 4, Math.max(.3, r * .022 * (1 + R() * 2)), 0, 5, 2.2 * warm, .8 * warm, 0, EMBER); } for (let i = 0; i < gas; i++) { ball(D); const s = r * (.5 + R() * .7); this.air.put(p.x + D.x * r * .3, p.y + D.y * r * .3, p.z + D.z * r * .3, D.x * s, D.y * s, D.z * s, 3 + R() * 4, r * .5, r * 2.2, .075, .06, .05, .07, SHELL); } }
  // air that leaves a hole, for w seconds of film: call it in tick()
  leak(p, d, n, { v = 40, s = 1.2, g = 14, l = 5, k = .11, wide = .09 } = {}) { for (let i = 0; i < n; i++) { ball(D); const q = v * (.75 + R() * .5); this.air.put(p.x, p.y, p.z, (d.x + D.x * wide) * q, (d.y + D.y * wide) * q, (d.z + D.z * wide) * q, l * (.6 + R() * .6), s * (.7 + R() * .8), g * (.7 + R() * .7), k * .92, k, k * 1.08, k * .35, (LATE.late = R() * .034, LATE)); } }
  // camera at p, looks at q. The mouse adds a turn
  look(px, py, pz, qx, qy, qz, fov, roll = 0) { const [a, b, z] = this.turn; this.aim.set(qx, qy, qz); this.eye.set(px, py, pz); T1.subVectors(this.eye, this.aim); if (a || b || z !== 1) { const l = T1.length() * z, yaw = Math.atan2(T1.x, T1.z) + a, pit = Math.max(-1.45, Math.min(1.45, Math.asin(T1.y / T1.length()) + b)); T1.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)).multiplyScalar(l); this.eye.addVectors(this.aim, T1); } const c = this.cam; c.position.copy(this.eye); c.up.set(0, 1, 0); c.lookAt(this.aim); if (roll) c.rotateZ(roll); const far = T1.length(); c.near = Math.max(.3, Math.min(far * .02, 40)); if (fov) c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); }
  shake(k) { const t = this.t * 9; this.cam.rotateX(k * (Math.sin(t * 2.3) + Math.sin(t * 3.7 + 1)) * .5); this.cam.rotateY(k * (Math.sin(t * 1.9 + 2) + Math.sin(t * 4.1)) * .5); this.cam.updateMatrixWorld(); }
  // where a point is on the 1920 x 1080 screen
  screen(p, out) { T0.copy(p).project(this.cam); out[0] = (T0.x * .5 + .5) * 1920; out[1] = (.5 - T0.y * .5) * 1080; out[2] = T0.z < 1 ? 1 : 0; return out; }
  go(dt) { while (dt > 1e-9) { const h = Math.min(dt, .1), dw = h * (this.rate ? this.rate(this.t) : 1); this.t += h; dt -= h; this.w += dw; this.air.m.uniforms.uW.value = this.w; while (this.next < this.ev.length && this.ev[this.next][0] <= this.w) this.ev[this.next++][1](); if (dw > 0) for (const a of this.ships) a.run(dw); this.tick?.(dw, h); } }
  step(t, dt) {
    if (t < this.t - 1e-4 || t - this.t > .5 || !this.begun) { this.begun = true; this.t = this.w = this.next = 0; this.fl.at = -9; this.air.clear(); this.people?.clear(); this.gore?.clear(); for (const a of this.ships) a.spill = null; for (const r of this.rods) r.visible = false; for (const a of this.ships) a.reset(); this.start?.(); }
    this.go(t - this.t); this.t = t; for (const a of this.ships) a.pose(); for (const c of this.extras) c.burn?.(c.power, this.w); const f = this.w - this.fl.at; this.lamp.intensity = f >= 0 ? this.fl.p * Math.exp(-f / this.fl.l) : 0; this.air.send(this.w); this.shot?.(t, this.w, dt); this.people?.step(this.w, this.cam, this.ctx.R.domElement.height); this.gore?.step(this.w, this.ships); this.slim?.run(this.ships);
  }
  view() { better(this); this.slim = new Slim(this.scene, this.cam, this.lights.sun); const v = { scene: this.glass?.scene || this.scene, cam: this.glass?.cam || this.cam, loop: this.loop, still: this.still, step: (t, dt) => this.step(t, dt), drag: (x, y) => { this.turn[0] -= x * 4; this.turn[1] = Math.max(-1.3, Math.min(1.3, this.turn[1] + y * 2.5)); }, zoom: (k) => { this.turn[2] = Math.max(.3, Math.min(3, this.turn[2] * k)); }, dispose: () => this.free() }; if (this.el) v.el = this.el; return v; }
  free() { this.slim?.free(); for (const m of this.loose) m.removeFromParent(); for (const a of this.ships) { a.u.onchange = null; giveBack(a.h); } this.people?.free(); this.gore?.free(); for (const c of this.extras) c.free(); for (const x of this.trash) x.dispose(); this.air.free(); this.glass?.free(); for (const l of Object.values(this.lights)) l.dispose?.(); this.lamp.dispose(); this.scene.clear(); }
  // ---------- a glass before the camera: the scene is drawn into a picture first, and `body` (GLSL: vec2 uv -> vec3 c) reads it with S(uv)
  lens(body, uniforms = {}, views = null) {
    const R0 = this.ctx.R, rt = new THREE.WebGLRenderTarget(16, 9, { type: THREE.HalfFloatType, samples: 4 }), u = { uT: { value: rt.texture }, uA: { value: 16 / 9 }, uS: { value: 0 }, ...uniforms }, scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), geo = new THREE.PlaneGeometry(2, 2), names = Object.entries(uniforms).map(([k, v]) => `uniform ${v.value.isVector4 ? 'vec4' : v.value.isVector3 || v.value.isColor ? 'vec3' : v.value.isVector2 ? 'vec2' : 'float'} ${k};`).join('');
    const mat = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 vU;uniform sampler2D uT;uniform float uA,uS;${names}float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}vec3 S(vec2 p){p=abs(p);p=1.-abs(1.-p);return min(texture2D(uT,p).rgb,vec3(40.));}void main(){vec2 uv=vU;vec3 c=vec3(0.);${body}gl_FragColor=vec4(c,1.);}` }), m = new THREE.Mesh(geo, mat); m.frustumCulled = false; scene.add(m); const z = new THREE.Vector2();
    m.onBeforeRender = (r) => { const cur = r.getRenderTarget(), w = cur ? cur.width : r.getDrawingBufferSize(z).x, h = cur ? cur.height : z.y; if (rt.width !== w || rt.height !== h) rt.setSize(w, h); u.uS.value = this.t; r.setRenderTarget(rt); if (views) { r.clear(); views(r, rt, w, h); } else { r.clear(); r.render(this.scene, this.cam); } r.setRenderTarget(cur); };
    this.glass = { scene, cam, u, free: () => { rt.dispose(); geo.dispose(); mat.dispose(); } }; void R0; return u;
  }
}
const UP = V(0, 1, 0);

// ---------- writing on the picture, for a 1920 x 1080 screen
export function plate(html, css = '') { const e = document.createElement('div'); e.style.cssText = `pointer-events:none;color:#e9e7e1;font:500 24px/1.35 "Barlow Semi Condensed",Barlow,sans-serif;font-variant-numeric:tabular-nums;${css}`; e.innerHTML = html; return e; }
export { THREE, V, ball, R as rnd, SUN };
