// A massive fleet battle that is always the same: the benchmark of the speed work (docs/tasks/westerlund-speed.md). One seed gives one battle: who stands where, who fires when, who breaks when.
// It uses the ships, the damage simulation, the collisions and the effects of the page as they are. It has no rules of the game: it only makes the load of a large fight.
//   const b = new FleetBattle({ scene, cam, sun, ships: 60, seed: 1 }); await b.build((n, of) => ...); each picture: b.step(seconds); then draw b.pane.scene with b.pane.cam
// Each WAVE seconds a sixth of the ships (10 of 60) take torpedoes in the same second and break. All others fire guns, beams and missiles all the time.
import { THREE } from './stage.js';
import { mould } from './fleet-class.js';
import { Yard, assemble } from './yard.js';
import { FX } from './fx-kit.js';
import { Fx, HOT, ARC, WHITE } from './show-weapons-kit.js';
import { fitSun, SUN } from './stage.js';
import { Fleet } from './fleet-draw.js';
import { STEP } from './fleet-host.js';
import { LEVEL } from './fx-core.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const WAVE = 10;
const AGE = 25; // seconds after which a broken ship leaves and a new one of its class takes its place, so that a long battle has as much to do at its end as at its start
// [fleet, set, key]. P comes from new-<fleet>.js. The two sides; in each size the list goes round. All eight fleets, all four sizes
const SIDES = [
  { sov: [['exu', 'P', 'role10'], ['gfd', 'A', 'ship4']], cap: [['gfd', 'A', 'ship3'], ['nmb', 'P', 'ship3'], ['exu', 'P', 'role8'], ['spc', 'P', 'ship3']], large: [['exu', 'P', 'role5'], ['gfd', 'A', 'ship2'], ['nmb', 'P', 'ship2'], ['spc', 'P', 'role5']], small: [['exu', 'P', 'role1'], ['gfd', 'A', 'ship1'], ['nmb', 'P', 'role1'], ['spc', 'P', 'role3']] },
  { sov: [['mma', 'P', 'ship4'], ['jsn', 'P', 'ship4']], cap: [['mma', 'P', 'ship3'], ['cng', 'A', 'ship3'], ['jsn', 'P', 'ship3'], ['xft', 'A', 'ship3']], large: [['jsn', 'P', 'ship2'], ['mma', 'P', 'role5'], ['cng', 'A', 'ship2'], ['xft', 'B', 'ship2']], small: [['jsn', 'P', 'ship1'], ['mma', 'P', 'role1'], ['cng', 'A', 'ship1'], ['xft', 'A', 'ship1']] },
];
const SHARE = [['sov', .034], ['cap', .13], ['large', .33], ['small', 1]];
const dice = (from) => { const S = new Int32Array([from]); return Object.assign(() => { const s = S[0] = S[0] + 0x6D2B79F5 | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, { now: () => S[0], back: (x) => { S[0] = x; } }); };
const mods = {}; async function model([f, set, key]) { const m = mods[f + set] ??= await import(set === 'P' ? `./new-${f}.js` : `./fleet-${f}.js`), base = mods[f] ??= await import(`./fleet-${f}.js`); return { fn: m.models[set][key][2], pal: m.pal || base.pal, look: m.look || base.look, dress: m.dress || base.dress }; }
// makes one ship that can break. The one place that the speed work replaces
export const makers = {
  page: async (id) => { const { fn, pal, look, dress } = await model(id), k = new Yard(pal, 7); fn(k); const G = assemble(k, look, 3, id[0], false); G.userData.arm(); dress?.(THREE, G); return G; },
};

const UP = V(0, 1, 0), A = V(), B = V(), C = V(), D = V(), T = V(), M = new THREE.Matrix4();
export class FleetBattle {
  constructor({ scene, cam, sun, renderer, ships = 60, seed = 1, make = 'fleet', threads }) {
    Object.assign(this, { scene, cam, sun, n: ships, seed, make: makers[make] }); this.r = dice(seed * 7717 + 5); this.t = 0; this.ships = []; this.shots = []; this.free = []; this.tick = 0; this.wave = 0; this.broken = 0;
    this.fx = new Fx(scene, { streaks: 6000, puffs: 3000, bits: 8 }); this.vfx = new FX(scene, cam, { sun, motes: 12000, scrap: 900 }); if (make === 'fleet') this.fleet = new Fleet({ scene, cam, renderer, vfx: this.vfx, threads });
  }
  get pane() { return this.vfx.pane; }
  rand(a, b) { return a + (b - a) * this.r(); }
  async build(told) {
    const list = []; for (let side = 0; side < 2; side++) { const n = side ? this.n >> 1 : this.n - (this.n >> 1); let left = n; for (const [size, part] of SHARE) { const l = SIDES[side][size], m = size === 'small' ? left : Math.min(left, Math.max(size === 'large' ? 2 : 1, Math.round(n * part))); left -= m; for (let i = 0; i < m; i++) list.push({ side, size, id: l[i % l.length] }); } }
    for (const s of list) { if (this.fleet) s.len = (await mould(s.id)).len; else { s.G = await this.make(s.id); s.u = s.G.userData; s.len = s.u.len; } this.ships.push(s); told?.(this.ships.length, this.n); await new Promise((r) => setTimeout(r)); }
    // two walls of ships that look at each other. The large ones take their places first
    const wide = 900 + 330 * Math.sqrt(this.n), at = [[], []]; for (const s of [...this.ships].sort((a, b) => b.len - a.len)) { for (let k = 0; ; k++) { const w = wide * (1 + k * .01), a = this.r() * 6.2832, d = Math.sqrt(this.r()) * w, p = V((s.side ? 1 : -1) * (2300 + s.len * .5 + this.rand(0, 900)), Math.sin(a) * d * .42, Math.cos(a) * d); if (at[s.side].some((q) => q.p.distanceTo(p) < (q.len + s.len) * .52)) continue; s.p = p; at[s.side].push(s); break; } }
    for (const s of this.ships) { s.v = s.size === 'small' ? V(this.rand(-5, 5), this.rand(-6, 6), this.rand(-40, 40)) : V(); s.gun = this.rand(0, 2); s.tube = this.rand(0, 4); if (this.fleet) { await this.fresh(s); continue; } s.at = s.G.position; s.G.position.copy(s.p); s.G.rotation.y = s.side ? Math.PI : 0; s.G.updateMatrixWorld(true); this.scene.add(s.G); this.vfx.follow({ G: s.G, u: s.u, get sim() { return s.u.sim; }, cell: (x, y, z) => cellAt(s.u.sim, x, y, z), now: (c) => { const o = c && c.u.own[c.i]; return !c || o == null || o < 0 ? null : s.u.sim.place(s.u.sim.chunks[o], c.u.cells[c.i]); }, world: (p, out = V()) => s.G.localToWorld(out.set(p[0], p[1], p[2])) }); }
    this.wide = wide; const o = [...this.ships].filter((s) => s.size !== 'sov'); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } this.doom = o; this.first = { dice: this.r.now(), of: this.ships.map((s) => [s.gun, s.tube]) }; if (this.n) this.look(0); return this;
  }
  // the same fight from its first moment, with new ships in the same places. Then skip(seconds): on to a later moment, as fast as this computer can and without a picture. So two tests can start from the same moment
  async restart() {
    await this.idle();
    for (const s of this.ships) { this.fleet.remove(s.f); s.f = null; s.hurtAt = 0; } this.free.push(...this.shots.splice(0)); this.hits = []; this.fleet.people.clear(); this.vfx.clear(); this.r.back(this.first.dice); this.t = this.tick = this.wave = this.broken = this.made = 0; this.hero = undefined; for (const T of this.fleet.threads) this.fleet.tell(T, { k: 'clear' }); this.fleet.t = .37 * STEP; /* the clock too, because a turning habitat stands where the clock says; and between two steps, so rounding cannot move a hit to the next one */
    for (let i = 0; i < this.ships.length; i++) { const s = this.ships[i]; [s.gun, s.tube] = this.first.of[i]; await this.fresh(s); } this.replaced = 0;
  }
  async idle() { while (!this.fleet.failed && this.fleet.threads.some((T) => T.busy)) await new Promise((r) => setTimeout(r)); }
  async skip(seconds, told) { const end = this.t + seconds; for (let i = 0; this.t < end - 1e-6; i++) { await this.idle(); this.step(Math.min(1 / 30, end - this.t)); if (i % 15 === 0) { told?.(1 - (end - this.t) / seconds); await new Promise((r) => setTimeout(r)); } } await this.idle(); }
  // what the governor (fleet-govern.js) decided. Gives back the resolution, which the page sets
  obey(o) { const F = this.fleet; F.bias = o.bias; this.every = o.shadow; if (!!F.light !== !!o.lite) { this.part('hull', !o.lite); this.part('shadow', !o.lite); } LEVEL.value = o.level; LEVEL.samples = o.samples ?? 4; return o.scale; }
  async fresh(s) { s.at = s.p; const old = s.f; s.f = null; s.f = await this.fleet.add(s.id, { p: s.p, turn: new THREE.Quaternion().setFromAxisAngle(UP, s.side ? Math.PI : 0), v: s.v, seed: 100 + (this.made = (this.made || 0) + 1), phase: (this.made - 1) * .618034 % 1 }); s.at = s.f.p; if (old) this.replaced = (this.replaced || 0) + 1; }
  // every program and every buffer before the first shot. draw(): one picture. parts: also the programs without shadows, for part()
  async warm(draw, parts) { const v = this.vfx, p = this.ships[0].at.clone(), d = V(0, 1, 0); v.clock.value = 1; v.reactor(p, 100); v.blast(p, 20); v.leak(p, d); v.flame(p, d); v.scrap.put(p.x, p.y, p.z, 1, 1, 1, 3); v.step(1.1); this.fx.begin(); this.fx.glow(p, 1, HOT); this.fx.ray(p, p, 1, HOT); this.fx.end(); this.shadows = true; if (this.fleet) this.fleet.send(-1); if (this.fleet) { await this.fleet.warm(() => { this.shadows = true; draw(); }); await this.fleet.warm(() => draw(), true); if (parts) { this.sun.castShadow = false; await this.fleet.warm(() => draw()); await this.fleet.warm(() => draw(), true); this.sun.castShadow = true; } } else draw(); v.clear(); v.clock.value = 0; }
  // switches one part off, to find what costs the time: 'hull' (light hulls), 'shadow', 'spark'. on: the part is there
  part(name, on) { const l = (x) => x.layers.set(on ? 0 : 5), v = this.vfx, F = this.fleet; if (name === 'hull') F.light = !on; else if (name === 'shadow') { this.sun.castShadow = on; this.dark = !on; } else if (name === 'spark') { for (const x of [this.fx.s, this.fx.p, this.fx.b, v.motes.m, ...v.scrap.k.flatMap((k) => k.ms), F.flame.m, ...F.rib.ms, F.pod]) l(x); v.pane.off = !on; this.quiet = !on; } }
  // what the camera sees: the whole battle, then the line from its side, then one ship that breaks, from near
  look(t) { if (this.eyeAt != null) t = this.eyeAt; const c = this.cam, W = this.wide, k = t % 30, hero = this.hero ?? this.ships[0]; if (k < 10) { const a = .5 + k * .02; c.position.set(Math.sin(a) * W * 1.5, W * .7, Math.cos(a) * (W * 1.9 + 2500)); T.set(0, 0, 0); } else if (k < 20) { c.position.set(-5200, 420, -W * .8 + (k - 10) * 60); T.set(-1200, 0, W * .1); } else { const a = .6 + (k - 20) * .03; c.position.set(Math.sin(a), .35, Math.cos(a)).multiplyScalar(hero.len * 1.25).add(hero.at); T.copy(hero.at); }
    c.fov = 40; c.near = 12; c.far = 4e5; c.up.set(0, 1, 0); c.lookAt(T); c.updateProjectionMatrix(); c.updateMatrixWorld(); const R = k < 20 ? W * 1.3 + 2600 : hero.len; fitSun(this.sun, R); this.sun.position.copy(SUN).multiplyScalar(R * 3).add(T); this.sun.target.position.copy(T); this.sun.target.updateMatrixWorld(); }
  shot(kind, from, to, t1) { const q = this.free.pop() || { o: V(), p: V(), d: V(), b: V() }; q.kind = kind; q.from = from; q.to = to; q.t0 = this.t; q.t1 = t1; q.seed = this.r(); q.o.copy(from.at); q.o.x += from.len * (from.side ? -.3 : .3); q.p.copy(to.at).add(A.set(this.rand(-.3, .3), this.rand(-.03, .03), this.rand(-.05, .05)).multiplyScalar(to.len)); q.d.subVectors(q.p, q.o).normalize(); q.b.set(0, this.rand(-1, 1), this.rand(-1, 1)).multiplyScalar(500); this.shots.push(q); return q; }
  enemy(s) { for (let i = 0; i < 9; i++) { const q = this.ships[Math.floor(this.r() * this.n)]; if (q.side !== s.side) return q; } return this.ships.find((q) => q.side !== s.side); }
  // a hit on a hull that a shield did not stop. The place is in the space of the simulation, at the hull cell that is there now
  hurt(s, w, d) { if (this.fleet && !s.f) return; if (s.f) { this.fleet.hit(s.f, w, d, this.r()); return; } const S = s.u.sim; if (!S) return; const l = S.chunks.filter((c) => !c.bit && c.cells.length); if (!l.length) return; const c = l.reduce((a, b) => (b.cells.length > a.cells.length ? b : a)), i = c.cells[Math.floor(this.r() * c.cells.length)]; C.copy(d).transformDirection(M.copy(s.G.matrixWorld).invert()); s.u.shoot(w, S.place(c, c.u.cells[i]), [C.x, C.y, C.z]); }
  step(dt) {
    const t0 = this.t; this.t += dt; const t = this.t; this.tick++;
    // a wave: a sixth of all ships take torpedoes in one second
    if (t > 1 + this.wave * WAVE) { this.wave++; const m = Math.max(1, Math.round(this.n / 6)); this.hits = []; for (let i = 0; i < m; i++) { const s = this.doom[(this.broken++) % this.doom.length]; if (i === 0) this.hero = s; s.hurtAt = t; for (let k = 0; k < 3; k++) this.hits.push({ s, t: t + (i / m) * .6 + k * .35, w: s.size === 'small' || k ? 'torpedo' : 'siege' }); } this.hits.sort((a, b) => a.t - b.t); }
    while (this.hits?.length && this.hits[0].t <= t) { const h = this.hits.shift(); this.hurt(h.s, h.w, D.set(h.s.side ? 1 : -1, .1, .2).normalize()); }
    for (const s of this.ships) { if (s.G) { s.G.position.addScaledVector(s.v, dt); if (s.v.z) s.G.updateMatrixWorld(true); } const heavy = s.size === 'small' ? 1 : s.size === 'large' ? .5 : .25; if (t > s.gun) { s.gun = t + this.rand(.6, 1.6) * heavy; this.shot(this.r() < .75 ? 'slug' : 'beam', s, this.enemy(s), t + .7); } if (t > s.tube) { s.tube = t + this.rand(3, 6) * heavy; for (let i = 0; i < 4; i++) this.shot('missile', s, this.enemy(s), t + this.rand(3, 5)); } }
    if (this.fleet && this.tick % 7 === 0) for (const s of this.ships) if (s.hurtAt && t - s.hurtAt > AGE && s !== this.hero) { s.hurtAt = 0; this.fleet.remove(s.f); this.fresh(s).catch((e) => { console.error(e); this.fleet.failed = true; }); break; }
    const fx = this.fx; fx.begin(); for (let i = this.shots.length - 1; i >= 0; i--) { const q = this.shots[i], x = (t - q.t0) / (q.t1 - q.t0); if (x >= 1) { if (q.kind !== 'beam' && this.r() < (q.kind === 'missile' ? .1 : .03)) this.hurt(q.to, q.kind === 'missile' ? 'missile' : 'rail', q.d); if (x > 1.3 || q.kind === 'beam') { this.free.push(q); this.shots[i] = this.shots[this.shots.length - 1]; this.shots.pop(); continue; } }
      if (x >= 1) { const f = Math.exp(-(x - 1) * 14); fx.glow(q.p, 60, HOT, 4 * f); fx.glow(q.p, 22, WHITE, 6 * f, 3); } else if (q.kind === 'slug') { A.lerpVectors(q.o, q.p, x); B.copy(A).addScaledVector(q.d, -260); fx.ray(B, A, 1.6, HOT, 2, 0, 1); if (x < .12) fx.glow(q.o, 40, ARC, 5 * (1 - x * 8)); } else if (q.kind === 'beam') { fx.ray(q.o, q.p, 1.4, ARC, 1.6); fx.glow(q.p, 46, HOT, 2 + Math.sin(t * 40) * .4); }
      else { const way = (y, out) => out.lerpVectors(q.o, q.p, y * y * (1.6 - .6 * y)).addScaledVector(q.b, Math.sin(Math.PI * y)); way(x, A); for (let k = 1; k < 5; k++) { way(Math.max(0, x - k * .012), B); fx.ray(B, A, 2.4, HOT, .9 / k); A.copy(B); } way(x, A); fx.glow(A, 16, HOT, 2.6); } } fx.end();
    const v = this.vfx; if (this.fleet) { this.look(t); this.fleet.step(dt); v.tick(dt); v.step(v.w); } else { v.clock.value += dt; v.tick(dt); for (const s of this.ships) s.u.step(dt, true); v.step(v.w); this.look(t); } if (!this.dark && this.tick % (this.every || 3) === 0) this.shadows = true; return t0;
  }
  // bytes that the last picture gave to the card, without what three.js sends for itself
  uploaded() { const f = this.fx; return (this.fleet?.bytes || 0) + f.ns * 52 + f.np * 40 + (this.fleet?.flame.g.instanceCount || 0) * 64; }
  counts() { if (this.fleet) return { ...this.fleet.counts(), shots: this.shots.length }; let bodies = 0, bits = 0, hot = 0, cells = 0; for (const s of this.ships) { const S = s.u.sim; if (!S) continue; for (const b of S.bodies) if (b.chunks.size) bodies++; for (const c of S.chunks) if (c.bit) bits++; if (S.busy) hot++; for (const u of S.units) cells += u.n; } return { bodies, bits, hot, cells, shots: this.shots.length }; }
}
export function cellAt(S, x, y, z) { let b = Infinity, bu = null, bi = 0; for (const u of S.units) for (let i = 0; i < u.n; i++) { if (u.own[i] < 0 || S.chunks[u.own[i]].bit) continue; const c = u.cells[i], d = (c[0] - x) ** 2 + (c[1] - y) ** 2 + (c[2] - z) ** 2; if (d < b) { b = d; bu = u; bi = i; } } return bu && { u: bu, i: bi }; }
