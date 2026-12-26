// The battle of the ship count test: full ships on the fast fleet path (fleet-draw.js), far ships (count-far.js), all moved by the rules in a worker (ship-count-worker.js).
//   const S = await Battle.open(canvas, { w, h, told })   S.look('simple' | 'middle' | 'full'): middle has full hulls and shadows, and its edges are smoothed after the picture, S.size(share of the resolution)
//   await S.set({ ships, far })                           whole ships, nobody shot yet. Then S.step(seconds) and S.draw() for each picture, from t = -LEAD to SPAN
// One Fleet holds about 220 ships (its table of hull cells ends there), so there are up to four, each with one thread for the damage. S.fit(): how many ships they hold together
import { THREE, makeSky, addLights, fitSun, SUN } from './stage.js';
import { mould } from './fleet-class.js';
import { Fleet } from './fleet-draw.js';
import { FX } from './fx-kit.js';
import { Fx, HOT, ARC, WHITE } from './show-weapons-kit.js';
import { LEVEL, EASE } from './fx-core.js';
import { STEPS, LIGHT } from './fleet-govern.js';
import { Far, Shields } from './count-far.js';
import { SHIP, EVENT, EV, RATE, CREW } from './count-rules.js';
import { SPAN, WAVE, LATE } from './count-search.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
export const LEAD = 4; // s before the measured time: the older wrecks break, and every new shape and program is drawn once
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), A = V(), B = V(), D = V(), T = V(), M = new THREE.Matrix4(), Z = V(), Y = V();
// the ships of the fleet battle (fleet-battle.js), all eight fleets. ORDER: the sizes one behind the other, the same for each count: the first is the flagship; one very large ship comes after 13 and then after each 30
const SIDES = [
  { sov: [['exu', 'P', 'role10'], ['gfd', 'A', 'ship4']], cap: [['gfd', 'A', 'ship3'], ['nmb', 'P', 'ship3'], ['exu', 'P', 'role8'], ['spc', 'P', 'ship3']], large: [['exu', 'P', 'role5'], ['gfd', 'A', 'ship2'], ['nmb', 'P', 'ship2'], ['spc', 'P', 'role5']], small: [['exu', 'P', 'role1'], ['gfd', 'A', 'ship1'], ['nmb', 'P', 'role1'], ['spc', 'P', 'role3']] },
  { sov: [['mma', 'P', 'ship4'], ['jsn', 'P', 'ship4']], cap: [['mma', 'P', 'ship3'], ['cng', 'A', 'ship3'], ['jsn', 'P', 'ship3'], ['xft', 'A', 'ship3']], large: [['jsn', 'P', 'ship2'], ['mma', 'P', 'role5'], ['cng', 'A', 'ship2'], ['xft', 'B', 'ship2']], small: [['jsn', 'P', 'ship1'], ['mma', 'P', 'role1'], ['cng', 'A', 'ship1'], ['xft', 'A', 'ship1']] },
];
const ORDER = ['cap', 'small', 'large', 'small', 'large', 'small', 'small', 'cap', 'small', 'large', 'small', 'large', 'small'], GLOW = { exu: [.45, .85, 1.35], cng: [1.2, 1.1, .95], xft: [.75, .4, 1.3], nmb: [1.2, .8, .4], mma: [1.1, .5, .6], jsn: [.9, .95, 1.2], gfd: [.6, 1.1, .8], spc: [1.2, .9, .5] };
const sizeOf = (k) => (k >= 13 && (k - 13) % 30 === 0 ? 'sov' : ORDER[k % 13]), DOOM = [1, 2, 4]; // which sixth of the ships breaks in which wave: two old ones and the one that is measured. The flagships never do
const WAVES = [-LEAD + .05, -2.5, WAVE[0]];
const TABLE = 128 * 1024 * 4 * .92; // places for hull cells in one Fleet (fleet-draw.js), with some room: its table of loose pieces is nearly full too when a third of so many ships has broken
const dice = (s) => () => { s = (s * 48271) % 2147483647; return s / 2147483647; };

export class Battle {
  static async open(canvas, { w, h, threads = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)), told = () => {}, fights = 20 }) {
    const s = new this(), R = s.R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.info.autoReset = false; R.setPixelRatio(1);
    Object.assign(s, { W: w, H: h, canvas, ships: [], shots: [], free: [], t: 0, tick: 0, ev: [], r: dice(5), threads });
    s.rules = new Worker(new URL('./ship-count-worker.js', import.meta.url), { type: 'module' }); s.asks = {}; const fights0 = new Promise((ok, no) => { s.asks.ready = { ok, no }; s.rules.onerror = (e) => { s.failed = `The thread of the rules stopped: ${e.message || 'not allowed here'}`; for (const q of Object.values(s.asks)) q.no(Error(s.failed)); s.asks = {}; }; }); canvas.addEventListener('webglcontextlost', () => { s.failed = 'The graphics card stopped the page'; }); /* three.js would then draw nothing, very fast */ fights0.catch(() => {}); s.rules.onmessage = ({ data: m }) => s.hear(m); s.rules.postMessage({ k: 'prep', n: fights });
    const scene = s.scene = new THREE.Scene(); s.sky = makeSky(R, scene); s.sun = addLights(scene, 2048).sun; const cam = s.cam = new THREE.PerspectiveCamera(40, w / h, 12, 4e5); s.fx = new Fx(scene, { streaks: 16000, puffs: 8000, bits: 8 }); s.vfx = new FX(scene, cam, { sun: s.sun, motes: 12000, scrap: 900 });
    const c = s.C = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })); c.addPass(new RenderPass(s.vfx.pane.scene, s.vfx.pane.cam)); c.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82)); c.addPass(new OutputPass()); c.setPixelRatio(1); s.size(1); EASE.step = () => {}; EASE.value = 1;
    s.fleets = Array.from({ length: threads }, () => new Fleet({ scene, cam, renderer: R, vfx: s.vfx, threads: 1 })); s.size(1); s.shields = new Shields(scene);
    // every class once, in every form that a fight can show, before the first picture that counts
    const all = SIDES.flatMap((q) => Object.values(q).flat()); let n = 0; for (const id of all) { const C = await mould(id); s.models ??= new Map(); s.models.set(id, C); told(++n / all.length * .8); await new Promise((r) => setTimeout(r)); } const extra = []; for (const [i, id] of all.entries()) { const G = s.fleets[i % threads]; extra.push([G, await G.add(id, { p: V(i * 900, 0, 0), seed: 900 + i })]); }
    const pick = [SIDES[0].cap[0], SIDES[0].large[0], SIDES[0].small[0], SIDES[0].large[3], SIDES[1].cap[0], SIDES[1].large[1], SIDES[1].small[0], SIDES[1].large[3]]; s.far = new Far(scene, pick.map((id) => s.models.get(id)));
    cam.position.set(0, 300, 4000); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); fitSun(s.sun, 4000); const p = V(0, 0, 0), v = s.vfx, up = V(0, 1, 0), dot = { at: p, nose: V(1, 0, 0), half: V(100, 50, 50), hits: [{ x: 1, y: 0, z: 0, t: .1 }], glow: GLOW.exu };
    for (const k of ['full', 'simple']) { s.look(k); v.clock.value = 1; v.reactor(p, 100); v.blast(p, 20); v.leak(p, up); v.flame(p, up); v.scrap.put(0, 0, 0, 1, 1, 1, 3); v.step(1.1); s.fx.begin(); s.fx.glow(p, 1, HOT); s.fx.ray(p, up, 1, HOT); s.fx.end(); s.shields.begin(); s.shields.add(dot, .2, 1); s.shields.end(); s.far.set(CREW * 8); R.setViewport(0, 0, 8, 8); for (const G of s.fleets) { G.send(-1); await G.warm(() => { s.dirty = !s.dark; s.draw(); }, k === 'simple'); } R.setViewport(0, 0, s.W, s.H); v.clear(); v.clock.value = 0; } s.far.set(0);
    // a program stays when its last ship leaves, so no later count has to make it again
    for (const [G, x] of extra) G.remove(x); s.pin(); told(.9); s.fights = await fights0; told(1); return s;
  }
  // a short battle that nobody measures, in both pictures: the last programs are made here
  async rehearse(ships = 26, pictures = 40) { for (const k of ['full', 'simple']) { this.look(k); await this.set({ ships, far: CREW * 8 }); for (let i = 0; i < pictures; i++) { this.step(10 / pictures); this.dirty = !this.dark; this.draw(); await new Promise((r) => setTimeout(r, 30)); } this.pin(); } }
  pin() { for (const x of this.R.info.programs) if (!x.stays) { x.stays = true; x.usedTimes++; } this.made = this.R.info.programs.length; }
  hear(m) { if (m.k === 's') { this.busy = false; if (m.at < this.since) return; this.was = this.now; this.now = m; this.fresh = true; for (let i = 0; i < m.ev.length; i += EVENT) this.event(m.ev, i); return; } const f = this.asks[m.k]; if (f) { delete this.asks[m.k]; f.ok(m.k === 'ready' ? m.fights : m); } }
  ask(k, m = {}) { return this.failed ? Promise.reject(Error(this.failed)) : new Promise((ok, no) => { this.asks[k] = { ok, no }; this.rules.postMessage({ k, ...m }); }); }
  stats() { return this.ask('stats'); }

  // ---------- how good the picture is
  look(name) { const o = STEPS[name === 'simple' ? LIGHT : name === 'middle' ? LIGHT - 1 : 0]; this.mode = name; this.dark = !!o.lite; this.every = o.shadow; LEVEL.value = o.level; LEVEL.lite = this.dark; LEVEL.samples = o.samples ?? 4; for (const F of this.fleets) { F.bias = o.bias; F.light = this.dark; } this.sun.castShadow = !this.dark; if (this.w) this.glow(); this.shields.m.material = this.dark ? this.shields.plain : this.shields.fine; }
  // the simple picture takes its glow from a quarter of the points, as the light films do (show.js)
  glow() { const k = this.dark ? 2 : 1; for (const p of this.C.passes) if (p.materialHighPassFilter) p.setSize(this.w / k, this.h / k); }
  size(k) { this.w = Math.round(this.W * k); this.h = Math.round(this.H * k); this.R.setSize(this.w, this.h, false); this.C.setSize(this.w, this.h); this.glow(); this.cam.aspect = this.w / this.h; this.cam.updateProjectionMatrix(); for (const F of [this.vfx, ...this.fleets || []]) if (F) F.tall = this.H; /* a smaller picture must not make the work of the processor smaller */ }

  // ---------- a count. The first ships keep their places when more come, so what stands near the eye is the same for each count
  plan(n) { this.spots ??= [[], []]; const r = this.r2 ??= dice(77); while (this.spots[1].length * 2 < n) { const k = this.spots[1].length; for (let side = 0; side < 2; side++) { const l = SIDES[side][sizeOf(k)], q = this.spots[side], id = l[(sizeOf(k) === 'sov' ? Math.floor((k - 13) / 30) : k) % l.length], C = this.models.get(id), len = C.len; for (let e = 0; ; e++) { const w = (260 + 300 * Math.sqrt(k)) * (1 + e * .03), a = k * 2.39996 + side + e * .7, p = V((side ? 1 : -1) * (1500 + len * .5 + r() * 700), Math.sin(a) * w * .5, Math.cos(a) * w); if (q.some((o) => o.p.distanceTo(p) < (o.len + len) * .5)) continue; q.push({ p, id, len, side, k }); break; } } } return Array.from({ length: n }, (_, i) => this.spots[i % 2][i >> 1]); }
  // the Fleet of each ship: the one with the most room, so the first ships keep theirs when more come. It ends where the tables of hull cells end (the same sum as in Fleet.add)
  fit(most = 800) { if (this.home) return this.home.length; this.home = []; const T = this.fleets.map((F) => ({ top: F.cellTop, holes: F.holes.map((h) => h.n) })); for (const o of this.plan(most)) { const C = this.models.get(o.id), need = (C.cells + C.parts.length + 5) & ~3, i = T.reduce((b, q, j) => (q.top < T[b].top ? j : b), 0), q = T[i], h = q.holes.indexOf(need); if (h >= 0) q.holes.splice(h, 1); else if ((q.top += need) > TABLE) break; this.home.push(i); } this.home.length -= this.home.length % 2; return this.home.length; }
  async set({ ships, far = 0, seed = 1 }) {
    for (const F of this.fleets) while (F.threads.some((T) => T.busy) && !F.failed) await new Promise((r) => setTimeout(r)); this.shots.length = this.ev.length = 0; this.vfx.clear(); if (ships > this.fit()) throw Error(`The page holds ${this.fit()} ships at most`); const spots = this.plan(ships); let from = performance.now(); const rest = async () => { if (performance.now() - from > 12) { await new Promise((r) => setTimeout(r)); from = performance.now(); } };
    // a ship that was hit goes, also when it still looks whole
    for (let i = 0; i < this.ships.length; i++) { const s = this.ships[i]; if (i >= ships || s.f.sim) { s.F.remove(s.f); s.f = null; await rest(); } } this.ships.length = Math.min(this.ships.length, ships); for (const F of this.fleets) { F.people.clear(); for (const T of F.threads) F.tell(T, { k: 'clear' }); }
    for (let i = 0; i < ships; i++) { const o = spots[i], s = this.ships[i] ??= { i, side: o.side, k: o.k, len: o.len, C: this.models.get(o.id), home: o.p, F: this.fleets[this.home[i]], at: V(), nose: V(), half: V(), glow: GLOW[o.id[0]] || GLOW.exu, id: o.id }; s.wreck = false; s.sent = 0; s.hits = [{ t: -1 }, { t: -1 }]; s.at.copy(s.home); s.nose.set(s.side ? -1 : 1, 0, 0); s.C.box.getSize(s.half).multiplyScalar(.62).addScalar(s.len * .05); s.back = V().copy(s.home); if (!s.f) { s.f = await s.F.add(s.id, { p: s.home, turn: new THREE.Quaternion().setFromAxisAngle(UP, s.side ? Math.PI : 0), seed: 100 + i }); await rest(); } }
    this.far.set(far); this.since = 0; this.was = null; this.sent = 0; this.busy = false; const m = await this.ask('set', { pairs: ships / 2, far, seed }); this.first = m.f; this.now = { f: m.f, at: 0 }; if (far) this.far.tick({ G: m.G, live: m.live, fs: [] }, 0, 0); this.t = 0; this.tick = 0; this.lag = this.late = 0; this.clock = -LEAD; this.seen = [];
    // the threads get ready: what a first hit needs would else be made in the fight
    for (const F of this.fleets) for (const T of F.threads) T.ready = false; for (const a = performance.now(); performance.now() - a < 3e4 && this.fleets.some((F) => F.threads.some((T) => !(T.w ? T.ready : true)));) { for (const F of this.fleets) F.send(F.t); await new Promise((r) => setTimeout(r)); if (this.fleets.some((F) => F.failed)) throw Error('a thread of the damage stopped'); }
    this.live = this.fleets.reduce((n, F) => n + F.threads.filter((T) => T.w).length, 0); this.waves = WAVES.map((t, i) => ({ t, of: this.ships.filter((s) => (s.k + 3 * s.side) % 6 === DOOM[i]) })); this.todo = [];
  }

  // ---------- one picture. dt: s. The clock runs from -LEAD to SPAN
  step(dt) {
    this.clock += dt; this.t += dt; this.tick++; const t = this.t, c = this.clock; if (!this.busy && Math.floor(t * RATE) > this.sent) { this.sent = Math.floor(t * RATE); this.busy = true; this.rules.postMessage({ k: 't', t }); }
    if (this.fresh) { this.fresh = false; if (this.far.n) this.far.tick(this.now, this.now.at, t); }
    while (this.waves.length && c >= this.waves[0].t) { const { of } = this.waves.shift(); of.forEach((s, i) => { for (let k = 0; k < 3; k++) this.todo.push({ s, t: c + i / of.length * .6 + k * .35, w: s.len < 250 || k ? 'torpedo' : 'siege' }); }); this.todo.sort((a, b) => a.t - b.t); } while (this.todo.length && this.todo[0].t <= c) { const { s, w } = this.todo.shift(); this.break(s, w); }
    // where the ships are: between the last two seconds of the rules. 1 km of the rules is 20 m here, as in the film, and a line of ships keeps its order
    const f = this.now.f, g = this.was?.f || f, x = Math.min(1, Math.max(0, (t - this.now.at) * RATE)), z = this.first; this.shields.begin();
    for (const s of this.ships) { const o = s.i * SHIP; if (!s.wreck) { for (const [k, a] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const w = (g[o + k] + (f[o + k] - g[o + k]) * x - z[o + k]) * 20; s.at[a] = s.home[a] + (Math.abs(w) < 6000 ? 260 * Math.tanh(w / 900) : 0); s.nose[a] = g[o + 3 + k] + (f[o + 3 + k] - g[o + 3 + k]) * x; } s.nose.normalize(); this.put(s); s.up = f[o + 6]; this.shields.add(s, t, s.up); } }
    this.shields.end(); while (this.ev.length) this.fire(this.ev.pop()); this.draws(t); this.eye(c); let lag = 0; for (const F of this.fleets) { F.step(dt); for (const T of F.threads) if (T.w && T.done != null) lag = Math.max(lag, F.t - T.done); } this.lag = Math.max(this.lag, lag); if (c > 0 && lag > LATE) this.late += dt; const v = this.vfx; v.tick(dt); v.step(v.w); if (!this.dark && this.tick % this.every === 0) this.dirty = true;
  }
  // the hull goes where the rules have the ship. The fleet path moves ships only along a line, so the page writes its place anew in each picture
  put(s) { const q = s.f, m = q.m; Z.crossVectors(s.nose, UP).normalize(); Y.crossVectors(Z, s.nose); M.makeBasis(s.nose, Y, Z); q.q.setFromRotationMatrix(M); const e = M.elements; for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) m[k] = e[k]; q.p0.copy(s.at); q.v.set(0, 0, 0); q.moved = true; }
  draw() { if (this.dirty) { this.R.shadowMap.needsUpdate = true; this.dirty = false; } this.C.render(0); }
  break(s, w) { if (!s.f) return; s.wreck = true; s.F.hit(s.f, w, D.set(s.side ? 1 : -1, .1, .2).normalize(), this.r()); }

  // ---------- what the rules tell
  event(e, i) { this.ev.push([e[i], e[i + 1], e[i + 2], e[i + 3], e[i + 4]]); }
  fire([k, a, b, x, n]) {
    const s = this.ships[a], q = this.ships[b]; if (!s || !q) return; const t = this.t;
    if (k === EV.shield) { A.copy(q.at).sub(s.at).normalize(); const h = s.hits.pop(); Z.crossVectors(s.nose, UP).normalize(); Y.crossVectors(Z, s.nose); h.x = A.dot(s.nose) * s.half.x + (this.r() - .5) * s.half.x * .6; h.y = A.dot(Y) * s.half.y; h.z = A.dot(Z) * s.half.z; h.t = t; s.hits.unshift(h); return; }
    if (k === EV.hull) { if (!s.wreck) s.F.hit(s.f, n ? 'missile' : 'rail', D.copy(s.at).sub(q.at).normalize(), this.r()); return; } if (k === EV.lost) { if (s.k) { this.break(s, s.len < 250 ? 'torpedo' : 'siege'); this.break(s, 'torpedo'); } return; } if (s.wreck) return;
    const many = k === EV.slug ? n : k === EV.beam ? 1 : k === EV.light ? 5 : Math.round(n); for (let j = 0; j < many; j++) { const l = this.free.pop() || { o: V(), p: V(), d: V(), b: V() }; l.k = k; l.big = k === EV.slug && n === 1 || k === EV.beam; l.t0 = t + j * (k === EV.light ? .09 : .05); l.secs = Math.max(.35, x); l.o.copy(s.at).addScaledVector(s.nose, s.len * (many > 1 ? .3 - j * .1 : .5)); l.p.copy(q.at).add(A.set(this.r() - .5, (this.r() - .5) * .15, (this.r() - .5) * .15).multiplyScalar(q.len * .7)); l.d.subVectors(l.p, l.o).normalize(); l.b.set(0, this.r() - .5, this.r() - .5).multiplyScalar(900); this.shots.push(l); this.fired = (this.fired || 0) + 1; }
  }
  draws(t) {
    const fx = this.fx, way = (q, y, out) => out.lerpVectors(q.o, q.p, y * y * (1.6 - .6 * y)).addScaledVector(q.b, Math.sin(Math.PI * y)); fx.begin();
    for (let i = this.shots.length - 1; i >= 0; i--) { const q = this.shots[i], x = (t - q.t0) / q.secs; if (x < 0) continue; if (x >= 1.3 || x >= 1 && q.k === EV.beam) { this.free.push(q); this.shots[i] = this.shots[this.shots.length - 1]; this.shots.pop(); continue; } const w = q.big ? 1.8 : 1;
      if (x >= 1) { const f = Math.exp(-(x - 1) * 14); fx.glow(q.p, 60 * w, HOT, 4 * f); fx.glow(q.p, 22 * w, WHITE, 6 * f, 3); } else if (q.k === EV.beam) { fx.ray(q.o, q.p, 2.2, ARC, 1.8 * (1 - x * x)); fx.glow(q.p, 60, HOT, 2.4 + Math.sin(t * 40) * .4); }
      else if (q.k === EV.missile) { way(q, x, A); for (let k = 1; k < 5; k++) { way(q, Math.max(0, x - k * .012), B); fx.ray(B, A, 2.4, HOT, .9 / k); A.copy(B); } way(q, x, A); fx.glow(A, 16, HOT, 2.6); } else { A.lerpVectors(q.o, q.p, x); B.copy(A).addScaledVector(q.d, -260 * w); fx.ray(B, A, 1.6 * w, q.k === EV.light ? ARC : HOT, 2, 0, 1); if (x < .12) fx.glow(q.o, 40 * w, ARC, 5 * (1 - x * 8)); } } fx.end();
  }
  // one slow move, the same in metres for each count: beside the flagship, with ships that break near it; then farther back, until the lines of a large battle fill the picture
  eye(c) { const F = this.ships[0]?.home || A.set(-2200, 0, 0), k = Math.max(0, Math.min(1, (c - 5.5) / 3)), e = k * k * (3 - 2 * k), w = Math.max(-LEAD, c), a = this.a0 ??= V(), b = this.b0 ??= V(); a.set(F.x - 950 + w * 14, F.y + 330 - w * 5, F.z + 1150 - w * 22); b.set(-6400 + w * 30, 1900, 5600 - w * 40); const C = this.cam; C.position.lerpVectors(a, b, e); T.set(F.x + 900, F.y - 60, F.z - 500).lerp(A.set(0, -100, -200), e); C.lookAt(T); C.updateMatrixWorld(); const R = 1500 + 2900 * e; if (!this.dark) { fitSun(this.sun, R); this.sun.position.copy(SUN).multiplyScalar(R * 3).add(T); this.sun.target.position.copy(T); this.sun.target.updateMatrixWorld(); } this.far.step(this.t, this.H); }
  // full ships in the picture now
  shown() { let n = 0; const S = this.s1 ??= new THREE.Sphere(), F = this.fr ??= new THREE.Frustum(); F.setFromProjectionMatrix(M.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse)); for (const s of this.ships) { S.center.copy(s.at); S.radius = s.len * .5; if (F.intersectsSphere(S)) n++; } return n; }
  get broken() { return this.failed || (this.fleets.some((F) => F.failed) ? 'a thread of the damage stopped' : ''); }
  free() { this.rules.terminate(); for (const F of this.fleets) F.free(); this.R.dispose(); }
}
export { SPAN };
