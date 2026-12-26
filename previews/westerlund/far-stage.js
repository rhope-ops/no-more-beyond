// The long fight in real space: the stage of the short fights (show-field-kit.js: ships, shields, fire, damage) with the laws of far-battle.js. One unit is one metre, and nothing stands nearer than it is.
//   const s = await Space.make(canvas, { b, models, place, small, soft })   b: FarBattle or FarMelee, models: for each side { design } or { model: [f, l, k] }
//   await s.play(orders, { rate, heard })  one turn as a film; s.skip = true ends the film. heard(events)
//   s.focus(k), s.drag(x, y), s.zoom(k), s.fit()  the eye of the player. s.spot([x, y, z]) -> [px, py, in front]
//   s.lens = element  a small window with the enemy as the telescope shows it. s.over(ctx, s)  draws marks over the picture
// Two things differ from the short fights:
// - The picture moves with what it looks at (frame()). Ships fly km each second, so fire and gas would stay behind, and numbers a million metres from the middle are too rough for the card.
// - The hull models show the damage and have no part in the rules (as in free-live.js), so the measured balance is the balance of this page.
import { Film, Stage, V } from './show-field-kit.js'; import { THREE, makeSky } from './stage.js'; import { LEVEL } from './fx-core.js'; import { TICK, SUB } from './battle.js'; import { skyFor } from './show-sky-of.js'; import { fleet } from './game-models.js'; import { raise } from './yard-ship.js'; import { loadKit } from './show-panels-build.js'; import { onScreen } from './start-view.js'; import { shipFrom } from './shipdata.js';
const P = V(), Q = V(), D = V(), lerp = (a, b, x) => a + (b - a) * x, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, x) => [lerp(a[0], b[0], x), lerp(a[1], b[1], x), lerp(a[2], b[2], x)], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]);
export const RATE = 5; // seconds of the rules in one second of the film

// ---------- which piece of the model stands for a part of the rules: the same place and kind, else the nearest module of its kind
export function pieces(parts, u) {
  let seen; try { seen = shipFrom({ id: 'seen', name: '', fleet: u.spec.fleet, len: u.len, mods: u.spec.units.flatMap((q, i) => q.mods.map((m, k) => ({ name: m.m.name, p: [m.m.p.x, m.m.p.y, m.m.p.z], r: m.m.r, sim: [i, k] }))), folder: u.marks.folder, spec: u.spec }).parts; } catch { seen = u.spec.units.flatMap((q, i) => q.mods.map((m, k) => ({ kind: m.m.kind, p: [m.m.p.x, m.m.p.y, m.m.p.z], sim: [i, k] }))); }
  const L = Math.max(1, ...parts.map((p) => Math.abs(p.p?.[0] || 0))), M = Math.max(1, ...seen.map((p) => Math.abs(p.p[0]))), far = (a, b) => Math.hypot(a[0] / L - b[0] / M, (a[1] - b[1]) / M, (a[2] - b[2]) / M), free = [...seen];
  return parts.map((p) => { if (!p.p) return null; const same = seen.find((q) => q.part === p.part && len(sub(q.p, p.p)) < 1), l = free.filter((q) => q.kind === p.kind && (!p.arm || !q.arm || q.arm === p.arm)), q = same || (l.length ? l : seen.filter((x) => x.kind === p.kind)).sort((a, b) => far(p.p, a.p) - far(p.p, b.p))[0]; if (!q) return null; const i = free.indexOf(q); if (i >= 0 && !same) free.splice(i, 1); return { p: same ? p.p : q.p, sim: q.sim }; });
}

class FarStage extends Stage {
  constructor(film, ships) { super(film, ships); Object.assign(this, { raw: ships.map(() => [[0, 0, 0], [0, 0, 0]]), shots: new Map(), at: { k: 0 }, O: [0, 0, 0], way: [0, 0, 0], x: 1, made: [], maps: [] }); }
  begin(b) { this.shots.clear(); this.raw = b.sides.map(() => [[0, 0, 0], [0, 0, 0]]); this.maps = b.sides.map((S, k) => pieces(S.P, this.ships[k].u)); super.begin(b); this.sims = b.sides.map((S) => S.sim); this.homes = this.rocks.map((m) => m.position.toArray()); this.vfx.solids.drop(this.stones); this.stones = new Set(); /* they stand where the world is, not where the picture is */ }
  // where a ship or a shot is now, in the world: [x, y, z]
  here(k) { const [a, z] = this.raw[k]; return mix(a, z, this.x); }
  flies(id, t) { const s = this.shots.get(id); if (!s) return null; const v = s.dt ? sub(s.b, s.a).map((q) => q / s.dt) : [0, 0, 0], d = clamp(t - s.t, -1, 90); return { p: s.b.map((q, i) => q + v[i] * d), v, m: s.m }; }
  // the picture moves with this: a ship { k }, a shot { id } or a place { p }
  origin(t) { const f = this.at.id != null && this.flies(this.at.id, t); if (f) { this.O = f.p; this.way = f.v; } else if (this.at.p) { this.O = this.at.p; this.way = [0, 0, 0]; } else { const k = this.at.k ?? 0, S = this.b.sides[k]; this.O = this.here(k); this.way = [S.vel[0], S.vy, S.vel[1]]; } }
  rel(k) { return sub(this.here(k), this.O); }
  // inside: every ship stands where the picture has it, and its parts where the model has them
  frame(fn) {
    const R = this.b.rocks.bodies, stood = R.map((q) => q.balls.map(({ c }) => c)), l = this.b.sides, was = l.map((S) => [S.at, S.vel, S.vy, S.P.map((p) => p.p)]), O = this.O, w = this.way; for (const q of R) for (const o of q.balls) o.c = sub(o.c, O); l.forEach((S, k) => { const p = sub(this.here(k), O); S.at = [p[0], p[2], p[1]]; S.vel = [S.vel[0] - w[0], S.vel[1] - w[2]]; S.vy -= w[1]; S.P.forEach((q, i) => { const m = this.maps[k]?.[i]; if (m) q.p = m.p; }); });
    try { return fn(); } finally { R.forEach((q, i) => q.balls.forEach((o, j) => { o.c = stood[i][j]; })); l.forEach((S, k) => { [S.at, S.vel, S.vy] = was[k]; S.P.forEach((q, i) => { q.p = was[k][3][i]; }); }); }
  }
  mark() {
    const b = this.b; b.sides.forEach((S, k) => { const r = this.raw[k]; r[0] = r[1]; r[1] = [S.at[0], S.y, S.at[1]]; }); super.mark();
    for (const m of b.fly) if (m.p) { const p = b.where(m), s = this.shots.get(m.id); if (!s) this.shots.set(m.id, { a: p, b: p, t: b.t, dt: 0, m }); else if (len(sub(p, s.b)) > 1e-6) { s.a = s.b; s.b = p; s.dt = Math.max(TICK, b.t - s.t); s.t = b.t; } } if (this.shots.size > 600) for (const [id, s] of this.shots) if (b.t - s.t > 120) this.shots.delete(id);
  }
  pose(x) { this.x = x; this.homes?.forEach((p, i) => { this.rocks[i].position.set(...sub(p, this.O)); this.rocks[i].updateMatrixWorld(true); }); const keep = [this.prev, this.cur], put = (l) => l.map((q, k) => { const p = this.rel(k); return [p[0], p[2], q[2], q[3], p[1]]; }); this.prev = put(keep[0]); this.cur = put(keep[1]); super.pose(x); [this.prev, this.cur] = keep; }
  item(kind, t0) { const q = super.item(kind, t0); q.by = null; this.made.push(q); return q; }
  read(fresh) { this.frame(() => super.read(fresh)); }
  event(e) {
    this.made.length = 0; super.event(e); if (!(e.side >= 0)) return; const r = this.rel(e.side);
    for (const q of this.made) { if (q.kind === 'slug' || q.kind === 'missile') { q.way = q.bend = null; q.from = [q.o.x - r[0], q.o.y - r[1], q.o.z - r[2]]; continue; } q.by = e.side; q.oL = [q.o.x - r[0], q.o.y - r[1], q.o.z - r[2]]; q.pL = [q.p.x - r[0], q.p.y - r[1], q.p.z - r[2]]; }
  }
  guard(k, q, t) { this.part(k, q.at, q.p); super.guard(k, q, t); }
  // a shot is where the rules have it. It leaves the mouth of its gun, and in the last second it goes to the part that it hits
  where(q, t, out) {
    const f = this.flies(q.id, t); if (!f) return super.where(q, t, out); const p = sub(f.p, this.O), age = t - f.m.t0, k = Math.max(0, 1 - age / (q.kind === 'slug' ? 1 : 6)), v = len(f.v); if (v > 1) q.d.set(f.v[0] / v, f.v[1] / v, f.v[2] / v); out.set(p[0] + q.from[0] * k, p[1] + q.from[1] * k, p[2] + q.from[2] * k);
    if (q.kind === 'missile') { const w = Math.min(1, age / 8) * Math.min(1, Math.max(0, f.m.t1 - t) / 4), a = q.seed * 2.4, r = (60 + q.id % 7 * 40) * w; out.y += Math.sin(a) * r; out.z += Math.cos(a) * r; } // side by side, not one behind the other
    const end = f.m.t1 - t; if (end < 1 && end > -.3 && !(q.end < f.m.t1 - .3)) { this.part(q.to, q.at, Q); out.lerp(Q, clamp(1 - end, 0, 1)); } return out;
  }
  draw(t, rate, hidden, still) {
    this.frame(() => { for (const q of this.items) { if (!q.on) continue; if (q.by != null) { const r = this.rel(q.by); q.o.set(q.oL[0] + r[0], q.oL[1] + r[1], q.oL[2] + r[2]); q.p.set(q.pL[0] + r[0], q.pL[1] + r[1], q.pL[2] + r[2]); } else { const s = this.shots.get(q.id); if (s) { q.t0 = s.m.t0; q.t1 = Math.min(s.m.t1, 1e9); } } } super.draw(t, rate, hidden, still); });
  }
}

// ---------- the space: light, sky, ships, the eye and the clock
export class Space {
  static async make(canvas, { b, models, place, small = false, soft = false, say = () => {}, closed = () => false }) {
    const s = new Space(); Object.assign(s, { b, canvas, small, soft, bin: [], over: null, lens: null, eye: { yaw: 2.6, pit: .22, d: 2.2, on: { k: 0 }, free: false }, x: 1, acc: 0, dirty: true, hold: 0 }); LEVEL.lite = small || soft; LEVEL.value = soft ? .5 : 1;
    const R = s.R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.shadowMap.enabled = !soft; R.shadowMap.autoUpdate = true; R.info.autoReset = false;
    const ctx = s.ctx = { THREE, R, small: small || soft, calm: false, closed: false, purge() {}, undo() {}, sky(scene, look) { const t = new THREE.Scene(), q = makeSky(R, t, { size: soft ? 128 : 256, ...look }); scene.environment = t.environment; scene.background = null; s.bin.push(() => q.free?.()); return { stars: q.stars }; }, ship: async () => { throw Error('no extras here'); } };
    const F = s.film = new Film(ctx, { sky: { a: '#04070b', b: '#1c2430', c: '#15283a', dust: .4 }, sun: 1.05, fill: 1.15, fov: 38 }); F.stars.visible = false; F.near = place.near; F.kind = ''; F.ice = false; F.wrecks = [];
    for (const [i, m] of models.entries()) { say(`Ship ${i + 1} of ${models.length} gets ready.`); if (m.design) { const { G } = raise(onScreen(m.design), await loadKit()); F.lend(G); } else { await fleet(m.model[0], m.model[1]); await F.ship(...m.model); } await new Promise((r) => setTimeout(r)); if (closed()) { s.free(); return null; } }
    s.stage = new FarStage(F, F.ships); F.cam.far = 6e6; s.pane = s.stage.vfx.pane; const u = s.u = { uC: { value: null } }; s.rt = new THREE.WebGLRenderTarget(16, 9, { type: THREE.HalfFloatType, depthBuffer: false });
    s.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vU;uniform sampler2D uC;void main(){gl_FragColor=vec4(texture2D(uC,vU).rgb,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); s.quad.frustumCulled = false; s.flat = new THREE.Scene(); s.flat.add(s.quad); s.flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); s.tele = new THREE.PerspectiveCamera(30, 1.5, 1, 1e6);
    say('The sky opens.'); await skyFor(F, place, { sharp: !soft }); if (closed()) { s.free(); return null; } if (F.sky) F.sky.changed = () => { s.dirty = true; };
    s.stage.begin(b); s.sims = b.sides.map((S) => S.sim); s.W = canvas.clientWidth; s.H = canvas.clientHeight; F.cam.aspect = s.W / s.H || 1; s.W = 0; s.behind(); s.look(); return s;
  }
  // ---------- the clock
  tock() { const l = this.b.sides; this.stage.mark(); for (const S of l) S.sim = null; const more = this.b.tock(); l.forEach((S, k) => { S.sim = this.sims[k]; }); const from = this.stage.log; this.stage.origin(this.b.t); this.stage.read(); const fresh = this.b.log.slice(from); for (const e of fresh) if (e.kind === 'lost' || e.kind === 'hit' && e.cause !== 'heat') this.hit(e); return [more, fresh]; }
  // what an event does to the model of a hull
  hit(e) { const k = e.side, s = this.sims[k], m = this.stage.maps[k]?.[e.part]; if (!s || !m) return; const S = this.b.sides[k], o = this.b.mark?.(S)?.k ?? (k ? 0 : 1), G = this.film.ships[k].G, r = sub(this.stage.here(o), this.stage.here(k)), n = len(r) || 1, d = D.set(r[0] / n, r[1] / n, r[2] / n).applyQuaternion(G.quaternion.clone().invert()), l = S.ship.len * .05; s.strike({ from: [m.p[0] + d.x * l, m.p[1] + d.y * l, m.p[2] + d.z * l], dir: [-d.x, -d.y, -d.z], depth: S.ship.len * .1 }, e.J || 3e8, e.kind === 'lost' && m.sim ? [m.sim] : []); }
  // the hull models live in the time of the film, else a hull breaks five times too fast. A hit does not push a hull away from its place
  age(dt) { this.old = Math.min(.5, (this.old || 0) + dt); while (this.old >= TICK) { this.old -= TICK; for (const s of this.sims) { if (!s) continue; const m = s.main; m.pin ??= m.p.map((v, j) => v - m.com[j]); if (!s.hits || !s.busy && s.quiet > 3) s.t += TICK; else { for (let k = 0; k < SUB; k++) s.step(); this.dirty = true; } const z = s.main; z.pin ??= m.pin; z.p = z.com.map((v, j) => v + z.pin[j]); z.q = [0, 0, 0, 1]; z.v = [0, 0, 0]; z.o = [0, 0, 0]; } } }
  get t() { return this.b.t - TICK * (1 - this.x); }
  play(orders, { rate = RATE, heard = () => {} } = {}) { const b = this.b; b.begin(orders); this.skip = false; this.acc = 0; this.eye.free = false; return new Promise((done) => { this.run = { rate, heard, done, more: true }; if (globalThis.document?.hidden) this.finish(); }); }
  finish() { const r = this.run; if (!r) return; while (r.more) { const [more, l] = this.tock(); r.more = more; r.heard(l); } this.end(); }
  end() { const r = this.run; this.run = null; this.b.end(); this.x = 1; this.stage.mark(); this.dirty = true; r.done(); }
  // one picture. now: ms
  step(now) {
    const dt = Math.min(.1, Math.max(0, (now - (this.was ?? now)) / 1000)); this.was = now; const r = this.run; this.hold += dt; if (r) { if (this.skip) this.finish(); else { this.acc += dt * r.rate * (this.slow > now ? .3 : 1); while (r.more && this.acc >= TICK) { this.acc -= TICK; const [more, l] = this.tock(); r.more = more; r.heard(l); this.cue(l, now); } this.x = r.more ? this.acc / TICK : 1; if (!r.more) this.end(); } this.dirty = true; }
    this.age(dt); if (this.run && !this.eye.free) this.choose(now); if (!this.dirty) return false; this.dirty = false; this.draw(); return true;
  }
  // ---------- where the picture goes by itself: with a shell that flies, to the ship that is hit, home when something comes
  cue(l, now) { for (const e of l) { if (this.hold < 1.2) continue; if (e.kind === 'launch' && e.what === 'slug' && this.friend(e.side)) this.next = { on: { id: e.id }, at: now + 700 }; else if (e.kind === 'impact' || e.kind === 'stopped') { this.go({ k: e.side }, 1.6); this.slow = now + 900; this.next = null; } } }
  friend(k) { const s = this.b.sides; return (s[k]?.team ?? k) === (s[0].team ?? 0); }
  choose(now) {
    if (this.next && now >= this.next.at) { const n = this.next; this.next = null; if (this.stage.shots.has(n.on.id)) this.go(n.on, 700); } const t = this.b.t, on = this.eye.on, soon = this.b.fly.filter((m) => m.p && !m.dead && m.t1 - t < 4 && m.t1 - t > .3 && (m.kind === 'slug' || m.kind === 'missile')).sort((a, c) => a.t1 - c.t1)[0];
    if (soon && this.hold > 1.2 && on.k !== soon.to && !(on.id === soon.id)) this.go({ k: soon.to }, 1.6); else if (on.id != null) { const m = this.b.fly.find((q) => q.id === on.id); if (!m || m.dead || this.hold > 5) this.go({ k: 0 }, 2.2); } else if (on.k !== 0 && this.hold > 3.4) this.go({ k: 0 }, 2.2);
  }
  // the eye goes to a ship { k } or a shot { id }. d: how far, in lengths of the ship, or metres for a shot
  go(on, d) { const was = this.eye.on; if (was.k === on.k && was.id === on.id) return; this.eye.on = on; if (d) this.eye.d = d; this.stage.at = on; this.stage.vfx.wipe(); this.film.people?.clear(); this.film.gore?.clear(); this.hold = 0; this.lit = null; if (on.id == null) this.behind(); this.dirty = true; }
  // the eye stands behind the ship, so that the other one is in the picture too, a little to the side
  behind(side = null, pit = null) { const k = this.eye.on.k ?? 0, o = this.foeOf(k), r = sub(this.stage.here(o), this.stage.here(k)), wide = Math.atan(Math.tan(19 * Math.PI / 180) * this.film.cam.aspect), up = Math.asin(clamp(r[1] / (len(r) || 1), -1, 1)); if (!this.friend(k)) { this.eye.yaw = Math.atan2(r[0], r[2]) + .5; this.eye.pit = .2 + up; } /* an enemy: the side that you see from your ship */ else { this.eye.yaw = Math.atan2(-r[0], -r[2]) + (side ?? -wide * .5); this.eye.pit = (pit ?? (this.film.cam.aspect < 1 ? .1 : .15)) - up; } /* the enemy to the left: the telescope is on the right */ this.dirty = true; }
  foeOf(k) { const b = this.b, S = b.sides[k]; return b.many ? (b.mark(S)?.k ?? b.sides.find((F) => F.team !== S.team).k) : 1 - k; }
  focus(k, d = 2.2) { this.go({ k }, d); this.eye.d = d; this.behind(); this.eye.free = true; this.dirty = true; }
  drag(x, y) { this.eye.yaw -= x * 4; this.eye.pit = clamp(this.eye.pit + y * 2.6, -1.45, 1.45); this.eye.free = true; this.dirty = true; }
  zoom(k) { const L = this.size(); this.eye.d = clamp(this.eye.d * k, 90 / L, 5e6 / L); this.eye.free = true; this.dirty = true; }
  size() { const on = this.eye.on; return on.id != null ? 1 : this.film.ships[on.k ?? 0].len; }
  look() {
    const s = this.stage, e = this.eye, c = this.film.cam, t = this.t; s.x = this.x; s.origin(t); if (e.on.id != null && !this.eye.free) { const w = s.way, n = len(w) || 1; e.yaw = Math.atan2(-w[0], -w[2]) + .12; e.pit = -Math.asin(clamp(w[1] / n, -1, 1)) + .1; }
    const d = e.d * this.size() * (e.on.id == null && e.d < 30 ? Math.max(1, 1.15 / c.aspect) : 1) /* a ship fits a narrow picture too */, q = Math.cos(e.pit); c.position.set(Math.sin(e.yaw) * q * d, Math.sin(e.pit) * d, Math.cos(e.yaw) * q * d); c.up.set(0, 1, 0); c.lookAt(0, 0, 0); c.fov = 38; c.near = clamp(d * .01, .8, 4000); if (this.W) c.setViewOffset(this.W, this.H, 0, (this.pad || 0) / 2, this.W, this.H); /* pad: px at the lower edge that the page covers */ c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  // the place in the world under a px of the page, at the height y, or null when nothing is there
  ground(x, y, h) { const c = this.film.cam, d = P.set(x / this.W * 2 - 1, 1 - y / this.H * 2, .5).unproject(c).sub(c.position).normalize(), O = this.stage.O, k = (h - O[1] - c.position.y) / d.y; return k > 0 && k < 5e7 ? [O[0] + c.position.x + d.x * k, h, O[2] + c.position.z + d.z * k] : null; }
  // metres for one px at a place of the world
  scale(p) { const r = sub(p, this.stage.O), c = this.film.cam.position; return Math.hypot(r[0] - c.x, r[1] - c.y, r[2] - c.z) * 2 * Math.tan(this.film.cam.fov * Math.PI / 360) / this.H; }
  // where a part of a ship is, in the world
  part(k, i) { const m = this.stage.maps[k]?.[i]; if (!m) return null; const G = this.film.ships[k].G; Q.set(...m.p).applyQuaternion(G.quaternion); const h = this.stage.here(k); return [h[0] + Q.x, h[1] + Q.y, h[2] + Q.z]; }
  // a place of the world on the picture, in px of the page
  spot(p, c = this.film.cam) { const r = sub(p, this.stage.O); P.set(...r).applyMatrix4(c.matrixWorldInverse); const front = P.z < 0; P.applyMatrix4(c.projectionMatrix); return [(P.x * .5 + .5) * this.W, (.5 - P.y * .5) * this.H, front]; }
  draw() {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!W || !H) return; const dpr = this.soft ? .5 : Math.min(this.small ? 1.25 : 1.75, globalThis.devicePixelRatio || 1); if (W !== this.W || H !== this.H) { this.W = W; this.H = H; this.R.setPixelRatio(dpr); this.R.setSize(W, H, false); this.rt.setSize(Math.max(1, Math.round(W * dpr)), Math.max(1, Math.round(H * dpr))); this.film.cam.aspect = W / H; }
    const { R, stage, film } = this; this.look(); film.w = this.t; stage.pose(this.x); this.signs?.place(); const k = this.eye.on.k ?? null; if (this.lit !== k) { this.lit = k; if (k != null) { P.set(0, 0, 0); stage.light(P, film.ships[k].len * .75); } } this.b.sides.forEach((S, i) => { const G = film.ships[i].G; if (!this.b.many) G.visible = !S.end?.gone && (!i || this.sees(i)); else if (i && !this.friend(i)) G.visible = G.visible && this.sees(i); }); stage.draw(this.t, RATE, false, false);
    R.info.reset(); R.toneMapping = THREE.NoToneMapping; R.setScissorTest(false); R.setViewport(0, 0, W, H); R.setRenderTarget(this.rt); R.render(this.pane.scene, this.pane.cam); R.setRenderTarget(null); this.u.uC.value = this.rt.texture; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.25; R.setClearColor(0, 1); R.clear(); R.render(this.flat, this.flatCam); this.window(); this.over?.(this);
  }
  sees(k) { const b = this.b; return b.many ? (b.seesPair ? b.seesPair(0, k) : true) : b.sides[0].sees !== false; }
  // the telescope: the enemy from a few lengths away, on the line from the own ship. It shows no more than the sensors see
  window() {
    const box = this.lens?.getBoundingClientRect(), at = this.canvas.getBoundingClientRect(); if (!box?.width || this.lens.hidden) return; const { R, tele: c, stage, film } = this, k = this.foeOf(0); if (!this.sees(k) || !film.ships[k].G.visible) return; if (this.signs) this.signs.G.visible = false; const e = stage.rel(k), o = stage.rel(0), L = film.ships[k].len, r = sub(o, e), n = len(r) || 1, d = Math.min(n * .9, L * 2.1); c.position.set(e[0] + r[0] / n * d, e[1] + r[1] / n * d + L * .18, e[2] + r[2] / n * d); c.lookAt(e[0], e[1], e[2]); c.aspect = box.width / box.height; c.fov = 34; c.near = L * .3; c.far = L * 60; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const x = box.left - at.left, y = at.bottom - box.bottom, sky = film.sky?.mesh, was = sky?.visible; if (sky) sky.visible = false; R.setScissorTest(true); R.setViewport(x, y, box.width, box.height); R.setScissor(x, y, box.width, box.height); R.setClearColor('#04070b', 1); R.clear(); R.render(film.scene, c); if (sky) sky.visible = was; if (this.signs) this.signs.G.visible = true; R.setScissorTest(false); R.setViewport(0, 0, this.W, this.H);
  }
  free() { this.dead = true; this.ctx.closed = true; this.film?.skyJob?.free(); this.stage?.free(); this.film?.free(); for (const f of this.bin) f(); this.rt?.dispose(); this.quad?.geometry.dispose(); this.quad?.material.dispose(); this.R?.dispose(); this.R?.forceContextLoss(); }
}
