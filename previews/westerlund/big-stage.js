// The picture of a battle across a system: one space with every ship in it. The ships that are largest on the screen are true hulls that break into pieces (fleet-draw.js), all others are the same ships in one draw for each kind (big-far.js). It draws what big.js and big-melee.js say and holds no rules.
//   const s = await BigStage.open(canvas, { war, soft, told })   s.start(war, melee)   s.hear(e, 'war' | 'own')   s.frame(dt, now, { map: 0 … 1 })   s.see(p) → { x, y, front }   s.px(m, p)
//   s.stats(): what the page shows and copies: pictures a second, ships, what gave way
import { THREE, makeSky, addLights, fitSun, SUN } from './stage.js'; import { mould } from './fleet-class.js'; import { Fleet } from './fleet-draw.js'; import { FX } from './fx-kit.js'; import { Fx, HOT, ARC, WHITE, rnd } from './show-weapons-kit.js'; import { LEVEL, EASE } from './fx-core.js'; import { STEPS, LIGHT } from './fleet-govern.js'; import { Far, Shields } from './big-far.js'; import { giant } from './fx-planet.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'; import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'; import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'; import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { KINDS, placeOf } from './big-law.js'; import { Eye } from './lock-eye.js'; import { ease } from './lock-fly.js';
import { endOf, LOOK } from './lock-ends.js'; import { STRANDS, LIFE as STRAND_LIFE } from './lock-strands.js'; import { FLEETS, fleetOf, shieldOf } from './lock-fleets.js'; import { NEVEN, isNeven } from './lock-neven.js'; import { FORMS, wants } from './fx-nova.js'; import { round } from './lock-hud.js';
const now0 = () => performance.now(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V(), B = V(), C = V(), D = V(), E1 = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), sat = (x) => Math.max(0, Math.min(1, x)), smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, RED = [2.3, .62, .34], BLUE = [.62, 1.05, 1.9], GLOW = [[.45, .85, 1.35], [1.3, 1.1, .85]];
// screen-pixel limits: below markerFull (10 px) a ship is too small to read and gets a quiet marker that fades out by markerGone (22 px); true hull loads early at hullOn (24 px) with hysteresis down to hullOff (18 px), and cross-fades across fadeLo..fadeHi (28..46 px) at <= fadeRate/s (10 %/frame at 60 fps)
export const DIST = { markerFull: 10, markerGone: 22, hullOn: 24, hullOff: 18, fadeLo: 28, fadeHi: 46, fadeRate: 6 };
export const idOf = (model) => { const [, f, s, k] = /^([a-z]+)([A-Z])(\w+)$/.exec(model); return [f, s, k]; };
// the steps of the picture: how many true hulls, and how each of them looks. Sharpness gives first (the Maintainer's 19 A), then edges, shadows and glow, then the number of true hulls
export const GIVES = [{ name: 'full picture', look: 0, hulls: 40, scale: 1 }, { name: 'sharpness 85 %', look: 1, hulls: 40, scale: .85 }, { name: 'sharpness 72 %, edges smoothed afterwards', look: 2, hulls: 34, scale: .72 }, { name: 'sharpness 72 %, simple light', look: LIGHT, hulls: 28, scale: .72 }, { name: 'sharpness 62 %, simple light, 20 true hulls', look: LIGHT, hulls: 20, scale: .62 }, { name: 'sharpness 55 %, simple light, 12 true hulls', look: LIGHT, hulls: 12, scale: .55 }, { name: 'sharpness 48 %, simple light, 8 true hulls', look: LIGHT, hulls: 8, scale: .48 }];
// the eye of a battle: in a fight it is the calm eye of the firing solution, between fights it comes round faster
class BigEye extends Eye { swing(x, v, to, dt) { const k = this.quick || 1; let d = to - x; d -= 360 * Math.round(d / 360); const w = 1.5 * Math.sqrt(k); v += Math.max(-60 * k, Math.min(60 * k, w * w * d - 2 * w * v)) * dt; const most = 11 * k; v = Math.max(-most, Math.min(most, v)); return [x + v * dt, v]; } }
export class BigStage {
  static async open(canvas, { war, soft = false, told = () => {}, at = 0, threads = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)) }) {
    const s = new this(), R = s.R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.info.autoReset = false; R.setPixelRatio(1); Object.assign(s, { canvas, t: 0, ships: [], shots: [], marks: [], flashes: [], kicks: new Map(), soft, tick: 0, ms: [], gives: 0 }); canvas.addEventListener('webglcontextlost', () => { s.failed = 'The graphics card stopped the page'; });
    const scene = s.scene = new THREE.Scene(); s.sky = makeSky(R, scene, { size: soft ? 512 : 1024 }); s.sun = addLights(scene, soft ? 1024 : 2048).sun; const cam = s.cam = new THREE.PerspectiveCamera(46, 16 / 9, 14, 6e5); s.fx = new Fx(scene, { streaks: 9000, puffs: 4000, bits: 260 }); s.vfx = new FX(scene, cam, { sun: s.sun, motes: soft ? 5000 : 12000, scrap: soft ? 400 : 900 });
    s.world = giant(scene, [0, 0, 0], 1.3e5, '#5b3d2c', '#c9a27a', { bands: 1.1, size: soft ? 384 : 768, lum: 1.5, air: '#7c8fb0', tilt: .3 }); s.moon = giant(scene, [0, 0, 0], 9e3, '#4a4d52', '#8c8f92', { bands: .3, size: 256, lum: 1.5, order: -4 });
    const c = s.C = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })); c.addPass(new RenderPass(s.vfx.pane.scene, s.vfx.pane.cam)); c.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82)); c.addPass(new OutputPass()); c.setPixelRatio(1); EASE.step = () => {}; EASE.value = 1; s.fleets = Array.from({ length: threads }, () => new Fleet({ scene, cam, renderer: R, vfx: s.vfx, threads: 1 })); s.shields = new Shields(scene, 64); for (const F of s.fleets) for (const o of [F.people.far, F.people.lamps, F.people.frost]) { const M = o.material; M.vertexShader = M.vertexShader.replace(/\}\s*$/, 'if(gl_Position.w>5200.)gl_Position=vec4(2.,2.,2.,1.);}'); } /* people in the void are points of two pixels at least: far off they would be a snow */
    const ids = Object.values(KINDS).map((k) => k.model); void war; s.yardIds = ['exuProle9', 'exuProle6']; s.models = new Map(); const all = [...new Set([...ids, ...s.yardIds])]; let n = 0; for (const id of all) { s.models.set(id, await mould(idOf(id))); told('ships', ++n / all.length); await new Promise((r) => setTimeout(r)); } s.far = new Far(scene, s.models, 260); s.most = GIVES[at].hulls; s.step(at, true); s.fit(); await s.warm(told); return s;
  }
  // build every program that a battle can need (full set, light set, and faction explosion Nova forms) at 8 x 8 before the battle opens, then leave nothing behind
  pin() { for (const x of this.R.info.programs || []) if (!x.stays) { x.stays = true; x.usedTimes++; } }
  async warm(told = () => {}) {
    const at = this.gives, F0 = this.fleets[0], cam = this.cam, v = this.vfx, p0 = [0, 0, 0], x1 = [1, 0, 0], y1 = [0, 1, 0];
    const wasVis = this.canvas?.style?.visibility, liteAt = GIVES.findIndex((g) => STEPS[g.look].lite), temp = [];
    this.kept ??= [];
    if (this.canvas?.style) this.canvas.style.visibility = 'hidden';
    try {
      this.R.setSize(8, 8, false); this.C.setSize(8, 8); for (const p of this.C.passes) if (p.materialHighPassFilter) p.setSize(8, 8);
      cam.aspect = 1; cam.fov = 46; cam.position.set(0, 0, 600); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      fitSun(this.sun, 1100); this.sun.position.copy(SUN).multiplyScalar(3300); this.sun.target.position.set(0, 0, 0); this.sun.target.updateMatrixWorld();
      this.world.frustumCulled = this.moon.frustumCulled = false; this.world.position.set(0, 0, -2e5); this.moon.position.set(0, 0, -2e4);
      // pre-warm faction explosion Nova shaders for every faction in this battle so 0 programs compile mid-fight
      for (const id of this.models.keys()) { const f = fleetOf(id); if (FORMS[f]) wants(f); }
      // one ship of every model in one Fleet: all Fleets share this WebGLRenderer and its program cache
      for (const id of this.models.keys()) temp.push(await F0.add(idOf(id), { p: V(0, 0, 0), seed: 1 }));
      const stageOn = () => {
        this.fx.begin(); this.fx.line(0, 0, 0, 10, 0, 0, 1, 1, 1, 1, 1); this.fx.puff(0, 0, 0, 10, 1, 1, 1, 0, 0); this.fx.bit(0, 0, 0, 5, 1, 0); this.fx.end();
        this.far.begin(); for (const id of this.far.kinds.keys()) this.far.ship(id, p0, x1, y1, 1, 1); this.far.mark(p0, 0, 1); this.far.jet(p0, 10, 1); this.far.end(8);
        this.shields.begin(); this.shields.add(p0, x1, y1, [50, 20, 20], [[[50, 0, 0], 0]], [1, 1, 1], .1, 0, 0); this.shields.add(p0, x1, y1, [50, 20, 20], [[[50, 0, 0], 0]], [1, 1, 1], .1, 1, 1); this.shields.end();
        for (const s of temp) if (s.sheet) { s.sheet.visible = true; s.sheet.frustumCulled = false; }
        const q = F0.people; q.fig.geometry.instanceCount = q.things.geometry.instanceCount = 1; q.far.geometry.setDrawRange(0, 1); q.frost.geometry.setDrawRange(0, 1); q.lines.geometry.setDrawRange(0, 2); for (const o of q.all) o.visible = true;
      };
      this.step(0, true); stageOn(); this.R.shadowMap.needsUpdate = false; this.C.render(0); this.C.render(0); // populate nested renderCallDepth=1 renderState lights before first shadow pass
      let shadowDone = false;
      const drawFull = () => { if (!shadowDone) { shadowDone = true; this.R.shadowMap.needsUpdate = true; } const up = v.blasts?.nova?.up; if (up) up.visible = true; this.C.render(0); if (up) up.visible = false; };
      v.warm(drawFull); told('warm', .3);
      shadowDone = false; stageOn(); await F0.warm(drawFull, false); told('warm', .65);
      if (liteAt >= 0) {
        for (const s of temp) for (const m of [s.E.material, s.sheet?.material]) if (m) m.needsUpdate = true;
        for (const m of [F0.flame.m.material, ...F0.people.all.map((o) => o.material)]) if (m) m.needsUpdate = true;
        this.step(liteAt, true); stageOn(); const drawLite = () => { const up = v.blasts?.nova?.up; if (up) up.visible = true; this.C.render(0); if (up) up.visible = false; }; v.warm(drawLite); told('warm', .8); stageOn(); await F0.warm(drawLite, true);
      }
      // keep warm-up materials registered in three.js shader + program caches across F.remove() and second battles; free() disposes them
      for (const s of temp) for (const m of [...s.mats, ...s.mats2 || [], s.E.material, s.M.customDepthMaterial, s.sheet?.material]) if (m) { const d = m.dispose.bind(m); m.dispose = () => {}; this.kept.push(d); }
      this.pin();
      const gl = this.R.getContext(); gl?.readPixels?.(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      told('warm', .95);
    } finally {
      for (const s of temp) F0.remove(s);
      for (const T of F0.threads) F0.tell(T, { k: 'clear' });
      for (const from = now0(); now0() - from < 2000 && F0.threads.some((T) => T.w && (T.busy || T.list.length));) { F0.send(0); await new Promise((r) => setTimeout(r)); }
      if (!F0.threads[0]?.w) F0.send(0);
      F0.people.clear(); F0.t = F0.now = F0.tick = F0.ids = F0.cellTop = 0; F0.holes.length = 0; F0.stats = { ms: 0, late: 0, wait: 0, packets: 0 };
      if (v.blasts?.nova?.up) v.blasts.nova.up.visible = false;
      v.clear(); v.clock.value = 0; v.step(0); this.fx.begin(); this.fx.end(); this.far.begin(); this.far.end(this.H || innerHeight); this.shields.begin(); this.shields.end();
      this.world.frustumCulled = this.moon.frustumCulled = true; this.world.position.set(0, 0, 0); this.moon.position.set(0, 0, 0);
      if (this.sun.shadow?.map) { const c0 = new THREE.Color(), a0 = this.R.getClearAlpha(); this.R.getClearColor(c0); this.R.setClearColor(0xffffff, 1); this.R.setRenderTarget(this.sun.shadow.map); this.R.clear(); this.R.setClearColor(c0, a0); }
      this.step(at, true); this.fit(true); this.R.shadowMap.needsUpdate = false; this.R.setRenderTarget(null); this.R.clear(); this.R.info.reset();
      if (this.canvas?.style) this.canvas.style.visibility = wasVis;
      told('warm', 1);
    }
  }
  // ---------- how good the picture is
  step(i, quiet) { const wasDark = this.dark; this.gives = i; const G = GIVES[i], o = STEPS[G.look]; this.most = this.soft ? Math.min(G.hulls, 10) : G.hulls; this.dark = !!o.lite; this.every = o.shadow; LEVEL.value = o.level; LEVEL.lite = this.dark; LEVEL.samples = o.samples ?? 4; for (const F of this.fleets) { F.bias = o.bias; F.light = this.dark; } this.sun.castShadow = !this.dark; if (wasDark && !this.dark) { this.shadowWait = 2; if (this.sun.shadow) this.sun.shadow.intensity = 0; } else if (this.dark) { this.shadowWait = 0; if (this.sun.shadow) this.sun.shadow.intensity = 1; } this.scale = G.scale; if (!quiet) this.fit(true); this.ms.length = 0; this.wait = 40; }
  fit(force) { const W = innerWidth, H = innerHeight, ratio = Math.min(1.5, devicePixelRatio || 1) * this.scale; if (!force && this.W === W && this.H === H && this.ratio === ratio) return; this.W = W; this.H = H; this.ratio = ratio; const w = this.w = Math.max(320, Math.round(W * ratio)), h = this.h = Math.max(200, Math.round(H * ratio)); this.R.setSize(w, h, false); this.C.setSize(w, h); const k = this.dark ? 2 : 1; for (const p of this.C.passes) if (p.materialHighPassFilter) p.setSize(w / k, h / k); this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); for (const F of [this.vfx, ...this.fleets]) F.tall = H; }
  // pictures come too slowly: something gives. In a fight (m.free is false), at most one step down and never a step up; other steps wait until the ship flies free or the battle is over
  govern(ms) {
    if (this.held) return;
    const fight = !!this.m && !this.m.roam && !this.war?.over;
    if (fight !== !!this.inFight) { this.inFight = fight; this.fightDown = false; if (!fight && this.want != null) { const to = this.want; this.want = null; if (to !== this.gives) { this.step(to); return; } } }
    if (ms > 400 || this.wait-- > 0) return; this.ms.push(ms); if (this.ms.length < 45) return; const l = [...this.ms].sort((a, b) => a - b), m = l[27]; this.mid = m; this.ms.length = 0; if (now0() - (this.slowAt || 0) > 60000) this.slow = null; if (this.cap && m < this.cap * 1.1) return; this.cap = 0;
    const move = (to) => { if (to === this.gives) return; if (!fight) { this.want = null; this.step(to); return; } if (to < this.gives) { this.want = to; return; } if (!this.fightDown) { this.fightDown = true; const one = this.gives + 1; this.want = to > one ? to : null; this.step(one); } else this.want = Math.max(this.want ?? 0, to); };
    if (this.fell && (this.fell.at !== this.gives || (!fight && this.gives === GIVES.length - 1))) { this.fell.at = this.gives; if (m > this.fell.ms * .94) { if (++this.fell.n >= 2 && m < 36) { this.cap = m; const to = this.fell.from; this.fell = null; move(to); return; } } else this.fell = null; } else if (this.fell && m <= this.fell.ms * .94) this.fell = null;
    if (m > 18.4) { this.good = 0; if (this.want != null && this.want < this.gives) this.want = null; if (this.gives < GIVES.length - 1) { this.fell ??= { ms: m, from: this.gives, n: 0, at: this.gives }; this.slow = this.gives; this.slowAt = now0(); move(Math.min(GIVES.length - 1, this.gives + (m > 34 ? 2 : 1))); } }
    else if (m < 17.2) { if (this.want != null && this.want > this.gives) this.want = null; this.good = (this.good || 0) + 1; if (this.good > 14 && this.gives > 0 && this.gives - 1 !== this.slow) { this.good = 0; move(this.gives - 1); } }
  }
  stats() { const g = this.R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return { pictures: this.mid ? Math.round(1000 / this.mid) : null, step: GIVES[this.gives].name, size: `${this.w} × ${this.h}`, hulls: this.ships.filter((q) => q.f).length, far: this.ships.filter((q) => !q.f && !q.hid).length, triangles: this.R.info.render.triangles, draws: this.R.info.render.calls, script: +(this.script || 0).toFixed(1), card: x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?' }; }
  // silhouette outline of own ship for lock-hud.js
  outline() {
    const q = this.ships?.[0], P = q?.C?.hull2;
    if (!q || !P || !this.W) return null;
    const n = P.length / 3, step = Math.max(1, Math.floor(n / 220)), l = [];
    for (let i = 0; i < n; i += step) {
      this.world1(q, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A);
      const p = this.see(A.toArray());
      if (p.front) l.push([p.x, p.y]);
    }
    return l.length > 5 ? round(l) : null;
  }
  // ---------- a battle
  async start(war, m) {
    for (const F of this.fleets) { const p = F.people; p.rows.length = p.ends.length = p.shot.length = p.order.length = 0; p.n = p.nThing = p.nFrost = p.tick = 0; p.far.geometry.setDrawRange(0, 0); p.frost.geometry.setDrawRange(0, 0); p.lines.geometry.setDrawRange(0, 0); p.things.geometry.instanceCount = p.fig.geometry.instanceCount = 0; } // nobody of the last battle floats in the next one
    for (const q of this.ships) if (q.f) q.F.remove(q.f); for (const q of this.yard || []) q.F.remove(q.f); this.vfx.clear(); this.war = war; this.m = m; this.shots = []; this.marks = []; this.flashes = []; this.kicks.clear(); this.eye = new BigEye(); this.mapped = 0; this.last = null; this.inFight = false; this.fightDown = false; this.want = null; this.fell = null; this.good = 0; this.ms.length = 0; this.wait = 40; this.ships = war.ships.map((s) => { const C1 = this.models.get(s.model), b = C1.box, half = [(b.max.x - b.min.x) / 2, (b.max.y - b.min.y) / 2, (b.max.z - b.min.z) / 2]; return { s, id: s.model, C: C1, half, mid: [(b.max.x + b.min.x) / 2, (b.max.y + b.min.y) / 2, (b.max.z + b.min.z) / 2], len: C1.len, p: [...s.p], n: [...s.n], up: [0, 1, 0], hits: [], outerHits: [], boneMarks: [], px: 0, blend: 0, k: s.id % this.fleets.length, burn: 0 }; });
    this.yard = []; const y = war.yard.p; for (const [i, [id, o, a]] of [[this.yardIds[0], [0, 0, 0], .4], [this.yardIds[1], [500, -260, -1100], 1.2], [this.yardIds[1], [-900, 180, 900], 2.4], [this.yardIds[1], [900, 320, 900], 3.7]].entries()) { const F = this.fleets[i % this.fleets.length], n = V(Math.cos(a), 0, Math.sin(a)); this.yard.push({ F, f: await F.add(idOf(id), { p: V(y[0] + o[0], o[1], y[2] + o[2]), turn: new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), n), seed: 800 + i }) }); }
    this.look(0); this.poses(0); this.cam.updateMatrixWorld(); this.rank(); for (const q of this.ships) if (q.want) await this.full(q); for (const q of this.ships) { q.blend = q.f ? (q.s === war.me || q.px >= DIST.fadeHi ? 1 : smooth(DIST.fadeLo, DIST.fadeHi, q.px)) : 0; if (q.f) { q.f.fade = q.blend; if (q.blend <= 0) q.f.M.visible = q.f.E.visible = false; } } this.was = null; this.t = m.t;
  }
  async full(q) { if (q.f || q.busy) return; q.busy = true; const F = this.fleets[q.k], f = await F.add(idOf(q.id), { p: V(...q.p), seed: 100 + q.s.id }); q.f = f; q.F = F; q.busy = false; f.fade = q.blend; if (q.blend <= 0) f.M.visible = f.E.visible = false; this.put(q); const lost = 1 - Math.max(0, q.s.hull) / q.s.full; for (let i = 0; i < Math.round(lost * 5); i++) F.hit(f, 'rail', A.set(rnd(i * 7 + q.s.id) - .5, rnd(i * 5) - .5, rnd(i * 3 + 1) - .5).normalize(), rnd(i + q.s.id)); if (q.s.gone) this.burst(q); if (!this.ships.includes(q) || q.hid) this.simple(q); /* a new battle began or ship hid meanwhile */ }
  simple(q) { if (q.f) { q.F.remove(q.f); q.f = null; } }
  // the ships that are largest on the screen get true hulls (by screen size px, with hysteresis hullOn..hullOff so none switch back and forth)
  rank() { for (const q of this.ships) if (q.hid) q.want = false; const l = this.ships.filter((q) => !q.hid).map((q) => { q.px = this.px(q.len, q.p); q.far = this.cam.position.distanceTo(A.set(...q.p)); return [q.px * (q.f ? 1.35 : 1) * (q.s === this.war.me ? 1e6 : 1) * (q.f && q.s.gone ? 1.4 : 1), q]; }).sort((a, b) => b[0] - a[0]); l.forEach(([, q], i) => { q.want = q.s === this.war.me || (i < this.most && q.px >= (q.f || q.busy ? DIST.hullOff : DIST.hullOn)); }); }
  swap() { let added = 0; for (const q of this.ships) { if (q.hid) { q.want = false; q.blend = 0; if (q.f) this.simple(q); } else if (q.f && !q.want && q.blend <= 0) this.simple(q); } for (const q of this.ships) if (!q.hid && q.want && !q.f && !q.busy && added < 2) { added++; this.full(q); } }
  // ---------- one picture
  frame(dt, now, { map = 0, cur = null } = {}) {
    const t0 = performance.now(); if (this.last != null) this.govern(now - this.last); this.last = now; this.fit(); this.R.info.reset(); const m = this.m, w = this.war, t = m.t, step = Math.max(0, Math.min(.12, t - this.t)); this.t = t; this.dt = dt; this.now = now / 1000; this.tick++; void w; void cur; if (map) this.shut = false; else if (!this.shut && this.mapped > .5) { this.shut = true; this.eye = new BigEye(); } /* back from the map the eye stands where it belongs at once */ this.poses(step); this.mapped += ((map ? 1 : 0) - this.mapped) * (1 - Math.exp(-dt * 7)); this.look(dt); this.rank(); this.swap();
    this.fx.begin(); this.vfx.blasts?.fresh?.(); this.draws(t, step); this.fx.end(); this.shieldsOf(t); this.far.end(this.H); for (const F of this.fleets) F.step(step); const v = this.vfx; v.tick(step); v.step(v.w); const me = this.ships[0].p, Rr = 1100; if (!this.dark) { fitSun(this.sun, Rr); this.sun.position.copy(SUN).multiplyScalar(Rr * 3).add(A.set(...me)); this.sun.target.position.set(...me); this.sun.target.updateMatrixWorld(); if (this.shadowWait) { if (--this.shadowWait === 0) { if (this.sun.shadow) this.sun.shadow.intensity = 1; this.R.shadowMap.needsUpdate = true; } } else if (this.tick % this.every === 0) this.R.shadowMap.needsUpdate = true; } if (this.fleets.some((F) => F.failed)) this.failed ??= 'A part of the page that breaks the ships has stopped'; this.script = (this.script || 5) * .95 + (performance.now() - t0) * .05; this.C.render(0);
  }
  // where every ship is now: the ones of the own fight by its clock, the others a little ahead of the last step of the war
  poses(dt) {
    const m = this.m, w = this.war, t = m.t, ahead = Math.max(0, Math.min(.05, t - m.lagged() - w.t)); this.eyes ??= new Map(); this.eyes.clear(); this.eyes.set(w.me, 0); for (const e of m.foes) this.eyes.set(e.of, e.k);
    for (const q of this.ships) { const s = q.s, k = this.eyes.get(s); q.hid = !!s.away || s.g.state === 'away' || (s.g.hidden && s.side === 1); if (q.hid) continue; if (q.dead) { const d = q.dead; d.v = d.v.map((x) => x * Math.exp(-dt * .25)); q.p = q.p.map((x, i) => x + d.v[i] * dt); Q.setFromAxisAngle(A.set(...d.axis), d.w * dt); q.n = B.set(...q.n).applyQuaternion(Q).toArray(); q.up = B.set(...q.up).applyQuaternion(Q).toArray(); this.put(q); continue; }
      const old = q.p, L = k != null ? (k ? m.s[k] : m.me).helm.lie(t) : { n: s.helm.n, up: s.helm.up }; q.p = k != null ? m.at(k, t) : s.p.map((x, i) => x + s.v[i] * ahead); const f = k != null || !dt ? 1 : 1 - Math.exp(-dt * 16); for (let i = 0; i < 3; i++) { q.n[i] += (L.n[i] - q.n[i]) * f; q.up[i] += (L.up[i] - q.up[i]) * f; } A.set(...q.n).normalize(); B.set(...q.up); B.addScaledVector(A, -B.dot(A)).normalize(); q.n = A.toArray(); q.up = B.toArray(); if (dt > 1e-5) { const v = q.p.map((x, i) => (x - old[i]) / dt); q.v = q.v ? q.v.map((x, i) => x + (v[i] - x) * .3) : v; }
      if (s.gone) { const r = rnd(s.id * 3 + 1); q.dead = { v: (q.v || [0, 0, 0]).map((x) => x * .5), w: .06 + .16 * r, axis: B.set(r - .5, rnd(s.id) - .5, rnd(s.id + 9) - .5).normalize().toArray(), t }; } this.put(q); }
  }
  put(q) { const f = q.f; if (!f) return; A.set(...q.n); B.set(...q.up); D.crossVectors(A, B); M.makeBasis(A, B, D); f.q.setFromRotationMatrix(M); const e = M.elements, m = f.m; for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) m[k] = e[k]; f.p0.set(...q.p); f.v.set(0, 0, 0); f.moved = true; const g = q.dead ? 0 : q.s.hurt.includes('engines') ? .12 : q.fast ? 1.5 : .45; q.burn += (g - q.burn) * .08; for (let i = 0; i < f.jets.length; i++) if (!q.dead) f.jets[i] = q.burn * (.94 + .06 * Math.sin(this.t * 31 + i)); else f.jets[i] = 0; }
  // ---------- the eye
  look(dt) {
    const m = this.m, w = this.war, me = m.at(0), E = this.eye, free = m.roam, c = this.cam; let foes; if (!free) foes = m.foes.map((s) => ({ p: m.at(s.k), w: s.k === m.cur ? 2.4 : s.phase === 'off' ? .5 : 1 })); if (free || !foes.length) { const g = w.mine, v = m.velocity(), fast = Math.hypot(...v); let to; if (fast > 260 && g.goal) { const q = g.goal.way.at(-1), a = [q[0] - me[0], 0, q[2] - me[2]], l = Math.hypot(...a) || 1, k = Math.min(1, l / 9000); to = [v[0] / fast * (1 - k * .35) + a[0] / l * k * .35, 0, v[2] / fast * (1 - k * .35) + a[2] / l * k * .35]; } else { let b = null; for (const q of w.groups) { if (!q.side || q.state === 'out' || q.state === 'away' || q.hidden) continue; const d = Math.hypot(q.p[0] - me[0], q.p[2] - me[2]); if (!b || d < b.d) b = { d, q }; } to = b ? [(b.q.p[0] - me[0]) / b.d, 0, (b.q.p[2] - me[2]) / b.d] : m.me.helm.n; } foes = [{ p: me.map((x, i) => x + to[i] * 40000), w: 2 }]; } E.quick = free ? 3.4 : this.wasFree ? 2.4 : 1; if (free) this.wasFree = true; else if (Math.abs(E.va) < 4) this.wasFree = false;
    const a = free ? [0, 0, 0] : m.push(0).a; E.step(dt * Math.max(.25, Math.min(1, m.rate)), { me, foes, push: a.map((x) => Math.max(-.25, Math.min(.25, x * .00012)) * m.me.len) }, m.me.len); this.quake = (this.quake || 0) * Math.exp(-dt * 6); const k = ease(this.mapped);
    c.position.set(...E.at); C.set(...E.f); D.set(...E.r); let fov = E.fov; if (free && !this.mapped) fov = 46 + Math.min(12, Math.hypot(...m.velocity()) / 260); this.fov = (this.fov || fov) + (fov - (this.fov || fov)) * (1 - Math.exp(-dt * 2.5)); if (k > .001) { const { P, F } = this.above(w); c.position.lerp(P, k); C.lerp(F, ease(Math.min(1, this.mapped * 1.15))).normalize(); } A.copy(c.position).addScaledVector(C, 1000); c.up.set(0, 1, 0); c.lookAt(A); if (this.quake > .0005) c.rotateZ(this.quake * Math.sin(this.now * 53)); c.fov = this.fov + (46 - this.fov) * k; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); this.world.position.copy(c.position).add(A.set(1.1e5, -2.35e5 - this.mapped * 9e4, -2.6e5 + this.mapped * 1.6e5)); this.moon.position.copy(c.position).add(A.set(2.6e5, 3.2e4, -1.5e5));
  }
  see(p) { const c = this.cam, q = A.set(...p).applyMatrix4(c.matrixWorldInverse), front = q.z < -1, z = -q.z; if (!front) q.z = -Math.max(1, Math.abs(q.z)); q.applyMatrix4(c.projectionMatrix); return { x: (q.x * .5 + .5) * this.W, y: (.5 - q.y * .5) * this.H, front, z }; }
  px(m, p) { const c = this.cam; return m / Math.max(1, A.set(...p).distanceTo(c.position)) / Math.tan(c.fov * Math.PI / 360) * this.H / 2; }
  // the place high above from which the whole map fits into this window, below the line of words and above the keys
  above(w) {
    const id = `${w.size} ${this.W} ${this.H}`; if (this.view?.id === id) return this.view; const c = new THREE.PerspectiveCamera(46, this.W / this.H, 100, 1e6), l = w.hexes.flatMap((h) => { const p = placeOf(h); return [[p[0] - 15000, p[2]], [p[0] + 15000, p[2]], [p[0], p[2] - 15500], [p[0], p[2] + 15500]]; }), p = new THREE.Vector3(); let P, F;
    for (let high = 50000; high < 6e5; high *= 1.03) { P = V(0, high, high * .5); c.position.copy(P); let lo = -1e5, hi = 1e5, box = null; for (let i = 0; i < 18; i++) { const z = (lo + hi) / 2; c.lookAt(0, 0, z); c.updateMatrixWorld(); box = [9, -9, 9, -9]; for (const [x, y] of l) { p.set(x, 0, y).project(c); box = [Math.min(box[0], p.x), Math.max(box[1], p.x), Math.min(box[2], p.y), Math.max(box[3], p.y)]; } if (box[2] + box[3] < -.12) lo = z; else hi = z; F = V(0, 0, z).sub(P).normalize(); } if (box[0] > -.97 && box[1] < .97 && box[3] < .78 && box[2] > -.9) break; }
    this.view = { id, P, F }; return this.view;
  }
  ground(x, y) { const c = this.cam; A.set(x / this.W * 2 - 1, 1 - y / this.H * 2, .5).unproject(c).sub(c.position); if (A.y > -1e-6) return null; const k = -c.position.y / A.y; return [c.position.x + A.x * k, 0, c.position.z + A.z * k]; }
  // ---------- what the rules tell. A place on a ship is kept in the space of that ship, so what glows there moves with it
  of(s) { return this.ships[s.id ?? s]; }
  local(q, u) { const n = q.n, y = q.up, z = [n[1] * y[2] - n[2] * y[1], n[2] * y[0] - n[0] * y[2], n[0] * y[1] - n[1] * y[0]]; return [n, y, z].map((a) => a[0] * u[0] + a[1] * u[1] + a[2] * u[2]); }
  world1(q, l, o) { const n = q.n, y = q.up, z = [n[1] * y[2] - n[2] * y[1], n[2] * y[0] - n[0] * y[2], n[0] * y[1] - n[1] * y[0]]; return o.set(q.p[0] + n[0] * l[0] + y[0] * l[1] + z[0] * l[2], q.p[1] + n[1] * l[0] + y[1] * l[1] + z[1] * l[2], q.p[2] + n[2] * l[0] + y[2] * l[1] + z[2] * l[2]); }
  // a place on the hull that somebody at the place `from` sees
  skin(q, from, seed) { const d = [from[0] - q.p[0], from[1] - q.p[1], from[2] - q.p[2]], l = Math.hypot(...d) || 1, u = this.local(q, d.map((x) => x / l)), h = q.half, v = [u[0] / h[0], u[1] / h[1], u[2] / h[2]], k = 1 / (Math.hypot(...v) || 1), j = (rnd(seed) - .5) * 1.1; return [Math.max(-.92, Math.min(.92, u[0] * k / h[0] + j)) * h[0] + q.mid[0], u[1] * k * .8 + (rnd(seed + 1) - .5) * h[1] * .5 + q.mid[1], u[2] * k * .8 + (rnd(seed + 2) - .5) * h[2] * .4 + q.mid[2]]; }
  hear(e, who) {
    const t = this.m.t; this.nth = (this.nth || 0) + 1; if (who === 'war') {
      if (e.kind === 'flare') { const a = this.of(e.s), b = this.of(e.to); if (e.s === 0) return; const slug = a.s.side === 0; for (let j = 0; j < (slug ? 3 : 1); j++) this.shots.push({ a, b, what: slug ? 'slug' : 'beam', go: t + .85 - (slug ? .5 - j * .09 : .04), land: t + .85 + (slug ? j * .05 : 0), seed: this.nth * 7 + j, side: a.s.side, wait: t, big: a.len > 1000 }); return; }
      if (e.kind === 'shot' && e.how === 'perfect') { for (const x of this.shots) if (x.a.s.id === e.s && x.b.s.id === e.to && !x.set && x.land > t - .1) { x.set = true; x.miss = true; } return; }
      if (e.kind === 'dodged') { const q = this.of(e.s), j = this.war.ships[e.s].jump; if (j && !this.war.ships[e.s].eye) this.kicks.set(e.s, { dir: j.dir, t, secs: .55, hard: 1 }); return; }
      if (e.kind === 'reinforce' && e.p) { this.flashes.push({ p: [...e.p], t, side: e.side, size: 2200 }); return; }
      if (e.kind === 'layerbreak') { const q = this.of(e.s); if (q) q.outerHits = [[q.hits[0]?.[0] || [q.half[0], 0, 0], t]]; return; }
      if (e.kind === 'bonecrack' || e.kind === 'boneopen') { const q = this.of(e.s); if (q) q.boneMarks.push({ l: [q.half[0] * .4, (rnd(this.nth) - .5) * q.half[1], (rnd(this.nth + 3) - .5) * q.half[2]], t, open: e.kind === 'boneopen' }); return; }
      if (e.kind === 'hit') { const q = this.of(e.s), kept = e.held > e.bite * .5, seed = this.nth * 11, l = this.skin(q, e.from, seed); if (kept) { const h = q.half.map((x) => x * 1.25); const u = l.map((x, i) => (x - q.mid[i]) / h[i]), k = 1 / (Math.hypot(...u) || 1); const pt = u.map((x, i) => x * k * h[i]); q.hits = [[pt, t], ...q.hits].slice(0, 2); if (q.s.layers === 2 && q.s.outer > 0) q.outerHits = [[pt, t], ...q.outerHits].slice(0, 2); } else { const big = Math.min(1.8, .55 + e.bite / 45); if (e.bite > 6 || !(this.nth % 3)) { this.marks.push({ q, l, n: this.local(q, e.from.map((x, i) => x - q.p[i])), t, s: big * Math.min(24, q.len / 26), seed }); if (q.f && e.bite > 5) q.F.hit(q.f, e.bite > 34 ? 'torpedo' : e.bite > 13 ? 'missile' : 'rail', A.set(q.p[0] - e.from[0], q.p[1] - e.from[1], q.p[2] - e.from[2]).normalize(), rnd(seed + 5)); } } return; }
      if (e.kind === 'lost') { const q = this.of(e.s); q.lost = t; q.lostAt = [...q.p]; this.burst(q); } return;
    }
    if (e.kind === 'shot') { const a = this.ships[this.m.s[e.k].of.id], b = this.ships[this.m.s[e.to].of.id]; const neven = isNeven(e.gun) || isNeven(e.weapon); if (e.k) { for (let j = 0; j < (neven ? 1 : 3); j++) this.shots.push({ a, b, what: neven ? (e.gun || e.weapon) : 'beam', go: e.go + j * .04, land: e.land + j * .04, seed: this.nth * 7 + j, side: 1, tip: j, big: neven }); this.quake = neven ? .018 : .011; } else this.shots.push({ a, b, what: neven ? (e.gun || e.weapon) : e.what, gun: e.gun, go: e.go, land: e.land, miss: e.miss, off: e.off, seed: this.nth * 7, side: 0, own: true, big: e.gun === 'lance' || neven, j: e.j }); return; }
    if (e.kind === 'realshot') { const a = this.ships[this.m.s[e.k]?.of?.id], b = this.ships[this.m.s[e.to]?.of?.id]; if (a && b) this.shots.push({ a, b, what: e.gunKind === 'beam' || e.gunKind === 'laser' ? 'beam' : 'light', go: e.go, land: e.land, seed: this.nth * 7 + (e.idx || 0), side: a.s.side, own: !e.k, big: (e.tier || 0) >= 2 }); return; }
    if (e.kind === 'turretoff') { const q = this.ships[this.m.s[e.k]?.of?.id]; if (q?.f) q.F.hit(q.f, 'rail', A.set(rnd(this.nth) - .5, rnd(this.nth + 1), rnd(this.nth + 2) - .5).normalize(), rnd(this.nth + 3)); return; }
    if (['perfect', 'good', 'early', 'burn'].includes(e.kind) && e.dir) this.kicks.set(this.war.me.id, { dir: e.dir, t, secs: e.kind === 'burn' ? 1 : .6, hard: e.kind === 'early' ? .6 : 1 }); if (['jink', 'leaves', 'weaves'].includes(e.kind) && e.dir) this.kicks.set(this.m.s[e.k].of.id, { dir: e.dir, t, secs: .5, hard: .7 });
  }
  burst(q) { if (!q.f) return; const d = A.set(rnd(q.s.id * 5) - .5, rnd(q.s.id * 5 + 1) - .5, rnd(q.s.id * 5 + 2) - .5).normalize().clone(); q.F.hit(q.f, q.len < 250 ? 'torpedo' : 'siege', d, .5); q.F.hit(q.f, 'torpedo', d.negate(), .3); }
  // from where a gun speaks, in the space of its ship
  mouth(x) { const q = x.a, h = q.half, r = (i) => rnd(x.seed + i) - .5; if (x.gun === 'port' || x.gun === 'star') { const s = x.gun === 'star' ? 1 : -1; return [(-.25 + .22 * (x.j || 0)) * h[0], 0, s * h[2] * .9]; } if (x.gun === 'light') return [r(1) * h[0] * 1.2, h[1] * .8, r(2) * h[2]]; if (x.side) return [h[0] * (.9 - .5 * (x.tip ? 1 : 0)), (x.tip === 1 ? 1 : x.tip === 2 ? -1 : 0) * h[1] * .7, 0]; return [h[0] * .96, 0, r(3) * h[2] * .3]; }
  // draw faction death explosion (all 9 forms from lock-ends.js / fx-nova.js) and break-apart strands (lock-strands.js)
  deathFx(q, t, a, fx) {
    const fleet = fleetOf(q.id) || 'exu', X = endOf(fleet), L = q.len, E = L / 260, seed = q.s.id * 31 + 5;
    const p = q.lostAt || q.p; A.set(...p);
    if (!LOOK.old && FORMS[fleet] && q.px > 6 && a < (X.stays ?? 3.6)) {
      const core = X.cores?.[0];
      if (core?.blast) {
        this.vfx.blasts?.now(A, Math.min(core.blast.most ?? 1e9, L * .17 * (core.size || 1)), a, { ...core.blast, d: D.set(...q.n), seed });
      }
    }
    const f = Math.exp(-a * 2.4), b = Math.max(1, 26 / Math.max(1, q.px)), gCol = X.cores?.[0]?.glow || HOT;
    if (a < 2.6) {
      fx.glow(A, L * (.55 + a * .45) * b, gCol, 3.8 * f);
      fx.glow(A, L * .26 * b, WHITE, 6.2 * Math.exp(-a * 7), 3);
      if (X.pop && !X.quiet) fx.puff(p[0], p[1], p[2], L * (.4 + a * 1.1), gCol[0] * .55 * f, gCol[1] * .45 * f, gCol[2] * .38 * f, 0, 2);
    }
    // break-apart strands matching lock-strands.js (metal for exu/spc/gfd, arc for jsn, sinew for mma, web for nmb; none for cng/asi/uic)
    const S = STRANDS[fleet];
    if (S && a > .04 && a < STRAND_LIFE && q.px >= 28) {
      const m = Math.min(12, Math.max(3, Math.round(S.n * .35 * sat(q.px / 180))));
      for (let i = 0; i < m; i++) {
        const sd = seed + i * 17, dir = E1.set(rnd(sd) - .5, rnd(sd + 1) - .5, rnd(sd + 2) - .5).normalize();
        const span = L * (.12 + .36 * sat(a / 2.2)) * (.6 + .8 * rnd(sd + 3)), k = sat(1 - a / STRAND_LIFE), col = S.hot;
        const w = Math.max(E * S.w[0], .6 * E);
        fx.line(p[0] - dir.x * span, p[1] - dir.y * span, p[2] - dir.z * span, p[0] + dir.x * span, p[1] + dir.y * span, p[2] + dir.z * span, w * .4, w, col[0] * k, col[1] * k, col[2] * k, .85 * k, 1);
      }
    }
    if (!q.f || q.px < 90) { const dim = .85 * Math.exp(-a * .45); this.far.jet(p, L * .12, dim, gCol.map((x) => Math.min(2, x))); }
  }
  draws(t, dt) {
    const { fx } = this, F = this.far; F.begin(); const w = this.war, me = this.ships[0].p, stepMax = Math.min(.12, Math.max(dt, 0) * DIST.fadeRate);
    const ce = this.cam.matrixWorld.elements, cx = ce[12], cy = ce[13], cz = ce[14], fx0 = -ce[8], fy0 = -ce[9], fz0 = -ce[10];
    for (const q of this.ships) {
      if (q.hid) continue;
      const s = q.s, v = q.v || [0, 0, 0], sp = Math.hypot(...v); q.fast = sp > 900;
      const goal = !q.f ? 0 : q.f.lod ? 1 : !q.want ? 0 : s === w.me || q.dead ? 1 : smooth(DIST.fadeLo, DIST.fadeHi, q.px), prev = q.blend ?? 0;
      q.blend = prev < goal ? Math.min(goal, prev + stepMax) : Math.max(goal, prev - stepMax);
      if (q.f) q.f.fade = q.blend;
      const front = (q.p[0] - cx) * fx0 + (q.p[1] - cy) * fy0 + (q.p[2] - cz) * fz0 > -q.len;
      if (front && q.blend < 1) F.ship(q.id, q.p, q.n, q.up, q.dead ? .35 : 1, 1 - q.blend);
      const ma = front && !q.dead && s !== w.me ? (1 - smooth(DIST.markerFull, DIST.markerGone, q.px)) * (1 - this.mapped) : 0;
      if (ma > .005) F.mark(q.p, s.side, ma);
      if (!q.dead) { const back = [q.p[0] - q.n[0] * q.half[0], q.p[1] - q.n[1] * q.half[0], q.p[2] - q.n[2] * q.half[0]], c = s.side ? [1, .82, .6] : [.55, .78, 1.1], jf = Math.max(1 - q.blend, 1 - smooth(DIST.fadeHi, 70, q.px)); if (front && jf > .005) F.jet(back, q.len * .045, (q.fast ? 1.5 : .8) * jf, c); if (q.fast) { const l = sp * .32, k = .5; fx.line(back[0] - v[0] / sp * l, back[1] - v[1] / sp * l, back[2] - v[2] / sp * l, ...back, q.len * .004, q.len * .012, c[0] * k, c[1] * k, c[2] * k, 0, 1); } }
      // Reach bone crack marks stay visible on cracked/open carapace
      if (!q.dead && q.boneMarks?.length && q.px > 18) for (const bm of q.boneMarks) { const age = t - bm.t; if (age > 12) continue; this.world1(q, bm.l, A); fx.glow(A, q.len * (bm.open ? .09 : .045), bm.open ? [2.1, .28, .18] : [.9, .78, .62], Math.exp(-age * .25) * (bm.open ? 1.4 : .7)); }
      const a = q.lost != null ? t - q.lost : -1; if (a >= 0 && a < 9) this.deathFx(q, t, a, fx);
    }
    this.flashes = (this.flashes || []).filter((fl) => { const a = t - fl.t; if (a > 1.8) return false; const k = Math.exp(-a * 2.2), col = fl.side ? RED : BLUE; A.set(...fl.p); fx.glow(A, fl.size * (.4 + a * .9), col, 3.2 * k); fx.glow(A, fl.size * .18, WHITE, 5 * Math.exp(-a * 6), 3); return true; });
    if (dt >= 0) for (const [id, k] of this.kicks) if (!this.kick(this.ships[id], k, t)) this.kicks.delete(id);
    this.shots = this.shots.filter((x) => this.shot(x, t)); this.marks = this.marks.filter((k) => { const a = t - k.t; if (a > 3.2) return false; this.world1(k.q, k.l, A); if (k.q.px < 26) { if (a < .7) fx.glow(A, k.q.len * .3 * Math.max(1, 12 / Math.max(1, k.q.px)), HOT, 3.4 * Math.exp(-a * 6)); return true; } const n = k.n, y = k.q; B.set(0, 0, 0); this.world1({ ...y, p: [0, 0, 0] }, n, B); fx.strike(A, B.normalize(), a, k.s, k.seed); return true; });
    if (this.mapped < .1) this.motes(me); this.clouds(w);
  }
  // a hard push: engines at the side that pushes burn long and bright
  kick(q, { dir, t: t0, secs, hard }, t) { const a = t - t0; if (a > secs || a < 0 || q.dead) return a <= 0; const { fx } = this, on = hard * sat(a * 16) * (1 - sat((a - secs * .55) / (secs * .45))) * (.88 + .12 * Math.sin(t * 71)), d = [-dir[0], -dir[1], -dir[2]], u = this.local(q, d), h = q.half, c = q.s.side ? [1.35, 1, .7] : [.62, .82, 1.25]; for (const x of [-.62, -.3, .34, .66]) { const l = [x * h[0] + q.mid[0], u[1] * h[1] * .85 + q.mid[1], u[2] * h[2] * .85 + q.mid[2]], L = Math.min(q.len * .3, 190) * on; this.world1(q, l, A); fx.line(A.x + d[0] * L, A.y + d[1] * L, A.z + d[2] * L, A.x, A.y, A.z, L * .11, L * .035, c[0] * .8 * on, c[1] * .8 * on, c[2] * .8 * on, 0, 1); fx.line(A.x + d[0] * L * .5, A.y + d[1] * L * .5, A.z + d[2] * L * .5, A.x, A.y, A.z, L * .03, L * .02, c[0] * 4 * on, c[1] * 4 * on, c[2] * 4 * on, 0, 1); fx.glow(A, L * .12, c, 1.4 * on); } return true; }
  shot(x, t) {
    const { fx } = this, a = t - x.go, z = t - x.land, wide = Math.max(1, 14 / Math.max(.5, x.a.px)), S = Math.max(1, x.a.len / 420) * Math.min(9, wide); if (x.a.hid || x.b.hid) return z < .3; if (x.wait != null && a < 0 && !x.a.s.flare) return false; if (x.wait != null && a < 0) { const k = sat((t - x.wait) / .8); this.world1(x.a, this.mouth(x), A); fx.glow(A, x.a.len * .05 * (1 + k), isNeven(x.what) ? NEVEN.lance.color : x.side ? RED : ARC, 1.6 * k); return true; } if (a < 0) return true; x.l ??= x.off ? null : this.skin(x.b, x.a.p, x.seed); if (x.off && !x.l) { x.l = this.skin(x.b, x.a.p, x.seed); if (x.miss) x.l = [x.l[0], x.l[1] + x.off[1] * x.b.len * .7, x.l[2] + x.off[0] * x.b.len * .7]; } const neven = isNeven(x.what), c = neven ? NEVEN.lance.color : x.side ? RED : BLUE;
    if (x.what === 'beam' || neven) { if (z > (neven ? .78 : .55)) return false; const on = sat(a * 14) * (1 - sat((z - (neven ? .45 : .3)) * 5)), w = (neven ? 6.5 : x.big ? 5 : 1.5) * S; if (!x.end && z > .06 && x.miss) { this.world1(x.b, x.l, B); x.end = B.toArray(); } this.world1(x.a, this.mouth(x), A); if (x.end) B.set(...x.end); else this.world1(x.b, x.l, B); C.copy(B).sub(A).normalize(); if (x.miss && z >= 0) B.addScaledVector(C, 5000); fx.ray(A, B, w * (neven ? 3.8 : 3), c, (neven ? .32 : .2) * on); fx.ray(A, B, w, c, (neven ? 2.1 : 1.5) * on); fx.ray(A, B, w * .4, WHITE, (neven ? 2.4 : 1.8) * on); fx.glow(A, (neven ? 42 : 24) * S, c, (neven ? 1.4 : .8) * on); if (!x.miss) fx.glow(B, (neven ? 44 : 26) * S, neven ? c : HOT, (neven ? 2.2 : 1.6) * on); return true; }
    const run = Math.max(.05, x.land - x.go); x.o ??= (this.world1(x.a, this.mouth(x), A), A.toArray()); if (z > (x.miss ? 1.2 : .02)) return false; if (z < 0 || !x.end) { this.world1(x.b, x.l, B); x.end = B.toArray(); } A.set(...x.o); B.set(...x.end); C.copy(B).sub(A); const L = C.length(); C.divideScalar(L || 1); const v = L / run; if (a < .5 && x.a.px > 40) fx.muzzle(A, C, a, (x.big ? 8 : 4) * S);
    if (x.what === 'missile') { const y = sat(a / run), e = y * y * .75 + y * .25, b = Math.sin(Math.PI * y) * 260; A.lerpVectors(A, B, e).add(D.set(rnd(x.seed) - .5, .7 + rnd(x.seed + 1), rnd(x.seed + 2) - .5).multiplyScalar(b)); fx.glow(A, 15, HOT, 2.2); if (x.w0) for (let i = 0; i < x.w0.length - 1; i++) { const p = x.w0[i], q = x.w0[i + 1], f = (i + 1) / x.w0.length; fx.line(...p, ...q, 2, 2, 1.1 * f, .7 * f, .45 * f, 0, 0); } (x.w0 ??= []).push(A.toArray()); if (x.w0.length > 22) x.w0.shift(); return true; }
    fx.slug(A, C, a, v, L + (x.miss ? 7000 : 0), (x.what === 'light' ? .8 : x.big ? 2.8 : 1.7) * S, x.what === 'light' ? .8 : 2.2); return true;
  }
  shieldsOf(t) {
    this.shields.begin();
    for (const q of this.ships) {
      if (q.dead || q.hid || q.px <= 8) continue;
      const fl = fleetOf(q.id), prof = shieldOf(fl, q.s.has?.ship, q.len), shade = FLEETS[fl]?.light?.shade || GLOW[q.s.side];
      const modular = prof.kind === 'modular' ? 1 : 0;
      if (q.hits.length && t - q.hits[0][1] < 2.6) this.shields.add(q.p, q.n, q.up, q.half.map((x) => x * 1.25), q.hits, shade, t, modular, 0);
      if (prof.layers === 2 && q.outerHits?.length && t - q.outerHits[0][1] < 2.6) this.shields.add(q.p, q.n, q.up, q.half.map((x) => x * 1.38), q.outerHits, shade, t, modular, 1);
    }
    this.shields.end();
  }
  // dust that stands still in the space, so that the way of the ship is seen
  motes(c) { const { fx } = this, v = this.m.velocity(), sp = Math.hypot(...v), box = 1800 + Math.min(5200, sp * 1.7), q = .035 * Math.max(.15, this.m.rate), near = (i, x) => { const z = (rnd(i) * box - x) % box; return x + (z < 0 ? z + box : z) - box / 2; }, g = 1 + sp / 1500; for (let i = 0; i < 130; i++) { const x = near(i * 3, c[0]), y = near(i * 3 + 1, c[1]), z = near(i * 3 + 2, c[2]), k = .22 * g * (.5 + rnd(i + 900)); fx.line(x, y, z, x - v[0] * q, y - v[1] * q, z - v[2] * q, .2 * g, .2 * g, .5 * k, .55 * k, .65 * k); } }
  // the dust in which a group can lie
  clouds(w) { const { fx } = this, e = this.cam.position; for (const [j, h] of w.dust.entries()) { const p = placeOf(h); for (let i = 0; i < 26; i++) { const s = j * 97 + i * 5, a = rnd(s) * 6.283, r = Math.sqrt(rnd(s + 1)) * 10500, x = p[0] + Math.cos(a) * r, y = (rnd(s + 2) - .5) * 4200, z = p[2] + Math.sin(a) * r, d = Math.hypot(x - e.x, y - e.y, z - e.z), size = 3200 + 3400 * rnd(s + 3), k = .03 * sat((d - size * .55) / (size * .8)); if (k > .002) fx.puff(x, y, z, size, .40 * k, .30 * k, .25 * k, k, 1, rnd(s + 4)); } } }
  free() { for (const x of [...(this.R.info.programs || [])]) if (x.stays) { x.stays = false; if (--x.usedTimes <= 0) x.destroy?.(); } for (const d of this.kept || []) d(); this.kept = []; for (const F of this.fleets) F.free?.(); this.R.dispose(); this.R.forceContextLoss?.(); }
}
