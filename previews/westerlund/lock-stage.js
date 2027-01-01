// The picture of the firing solution: real ships, engines, shields and shots in the space of the fight (duel-stage.js, pass-kin.js). It draws what lock.js says and holds no rules.
//   const s = await LockStage.open(canvas, { b: {}, cast, small, soft, say })   s.start(f)   s.frame(f, dt, now)   s.hear(e): an event of lock.js   s.see(p) → { x, y, front }   s.px(m, p)
//   s.brush(x, y) → the place on the hull of the target under the cursor while a shot is painted, or null   s.paint: { k, way: [places], on, how }
import { THREE, V, quat, rnd, sat, mix, WHITE, bang } from './duel-fx.js'; import { RATE, KM } from './duel-reel.js'; import { PassStage } from './pass-stage.js'; import { burst, flame, Swarm } from './show-weapons-kit.js'; import { endOf } from './lock-ends.js'; import { Eye, looks, sways, tailed, threatens } from './lock-eye.js'; import { Near } from './lock-swarm.js'; import { torque } from './lock-line.js'; import { round } from './lock-hud.js'; import { HEAVY, ease, heave } from './lock-fly.js'; import { Sharp } from './lock-pace.js'; import { LEVEL } from './fx-core.js'; import { Siege } from './lock-siege.js'; import { armsOf } from './lock-guns.js'; import { Take, TAKE, flown, sitesOf, partOf } from './lock-shot.js'; import { SIDES } from './lock-walls.js'; import { model, ship } from './game-models.js'; import { paintShip } from './livery.js'; import { Rain } from './lock-rain.js'; import { FLEETS, fleetOf } from './lock-fleets.js'; import { clear } from './lock-clear.js'; import { Wear } from './lock-wear.js'; import { Smoke } from './lock-smoke.js'; import { gather } from './fx-gather.js'; import { CHAIN } from './lock.js'; import { Loose, thrown } from './lock-throw.js'; import { Flesh, living } from './lock-flesh.js'; import { Great, KICK } from './lock-great.js'; import { RUIN, Ruin, middle, planes, split as breaksAt } from './lock-ruin.js';
// a missile of each type: how large it is drawn, and the light of its flame
const KINDS = { breaker: [5, [.9, 1.2, 1.9]], salvo: [2.4, [1.5, 1.15, .8]], torpedo: [6.2, [1.7, .95, .5]], pulse: [3, [.7, 1.1, 1.9]], disruptor: [3.6, [1.05, .8, 2.3]] };
const GUN = { lance: 'slug1', bow: 'slug2', port: 'slug2', star: 'slug3', beam: 'light1', light: 'light2' }, WIDE = { lance: 1.7, bow: 1, port: 1, star: 1 }, THEIRS = [1.9, .75, .5] /* what comes at the player is red, as its line on the screen, whoever fires */;
// from which guns of a model our weapons fire: the first kind that it has
const FROM = { slug1: ['spine', 'beam', 'rail', 'laser'], slug2: ['rail', 'laser', 'beam', 'spine'], slug3: ['rail', 'laser', 'beam', 'spine'], light1: ['laser', 'beam', 'rail', 'spine'], light2: ['rail', 'guard', 'laser', 'beam', 'spine'] };
// which barrels one of our weapons may leave from, the best first (lock-guns.js). A volley never waits for a barrel: when none of the first kinds has a free line, the ship rolls until one has, and until then a lighter gun speaks
const BARREL = { slug1: ['spine', 'beam', 'rail', 'laser', 'guard'], slug2: ['rail', 'spine', 'guard', 'laser', 'beam'], light1: ['laser', 'beam', 'guard', 'rail', 'spine'], light2: ['rail', 'guard', 'laser', 'beam', 'spine'] }, MAIN = { slug1: 0, slug2: ['rail', 'laser', 'beam'], light1: ['laser', 'beam'], light2: 0 }; BARREL.slug3 = BARREL.slug2; MAIN.slug3 = MAIN.slug2;
// the roll that brings a gun to bear: s between two looks, rad/s of a small and of a large ship, s that the ship stays so when it could lie level again, and the most that a ship with four shields turns, for its sides must stay where the rules have them
export const ROLL = { looks: .2, fast: 1.9, slow: 1.1, stays: 2, most: .45 };
// clean: the shield of a ship that nothing hits is a thin skin and no fog, and the trails are thin threads
const CLEAN = { veil: .12, foe: .03 /* the shield of an enemy at rest: so faint that the eye sees the hull. It lights up where it is hit, and all over when it is nearly gone (run 35: "the gold shield is larger and brighter than the hull inside it") */, wide: .55, thick: .7 }, KEPT = 'nmb-lock-picture'; export const SKY = { dust: .16 }, FINER = { ...SKY, size: 1024 };
const CORED = { heat: 5.2, grow: 4.2, life: 2.8, dust: 1.1, shell: 1.8, gas: 3, pace: 3, cool: .45, tint: null, form: null, most: Infinity /* the blast before it may be of another maker or of the other look */ }, POPPED = { heat: 4.2, grow: 3.8, life: 1.5, dust: 1.1, shell: 1.2, gas: 2, cool: .7, tint: null, form: null }, ONE = [[0, 0, 0, 1]], CORE = { d: V(), seed: 1, ...CORED }, POP = { d: V(), seed: 1, ...POPPED };
const BLOOD = [.115, .0055, .0045], X = V(), Y = V(), Z = V(), D = V(), RED = V(2.3, .17, .06), DEEP = V(1.25, .08, .04), TIPS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // the four points of a star ship: y, z
// how a ship dies, in seconds of its own time: small blasts run over it, it breaks in two, both halves break once more, and the pieces stay until the fight ends (lock-ruin.js)
export const OWN_END = { from: .3, secs: 3 /* so long the eye is on its way */, x: .66 /* of the width: here the middle of the ruins stands */, high: .76 /* of half the height: so much room they take */, most: 2.4 /* lengths of the ship: what flies out farther may leave the picture */, waits: 8 /* s from its end to the words: the fire is out after 4 */, hand: 1.5 /* from here on a click or a key ends it: he fights again and again */ };
// the push of the main drive (lock-wings.js) in the picture: lengths of the ship that the eye falls behind, or that the ship comes nearer when it brakes, and degrees that the picture opens or shuts. flame: how much longer the flames are. dust: how much longer the streaks of the dust, only while it burns
export const THRUST = { falls: .5, comes: .34, opens: 8, shuts: 3, flame: 1.5, dust: 1.1 };
export const DIES = { breaks: .62, split: .05 /* the great gun: cut through at once along its line, and the core goes up only `later` */, later: .5, fires: 5.5 /* so long its wounds burn */ }, WORN = { from: .85, to: .15 /* of the hull: here the soot begins, here it covers all */ };
// how near a ship is to its end, seen on the ship and nowhere else, in steps, so that he can tell them apart from far away (the Maintainer, 2026-12-31). at: of the hull, the last one is where both windows open (law.weak). bad: how much soot and fire that is. 1: it burns. 2: it burns in several places and vents, and its lights flicker. 3: engines and lights fail again and again, it rolls out of its course, and it vents all the time
export const STEPS = { at: [.7, .5], bad: [0, .34, .62, 1], fires: [0, 2, 3, 5], size: [0, .03, .045, .07] /* of the length of the ship */, plume: [0, .4, .9, 1.7], from: 5 /* lengths away: from here on the fires grow with the distance, up to so many times */, most: 2.6, roll: .5 /* rad */, dark: .55 /* so dark its lights go */ };
export const stepOf = (f, s) => { const h = s.hull / s.full; return h <= f.law.weak + 1e-6 ? 3 : h <= STEPS.at[1] ? 2 : h <= STEPS.at[0] ? 1 : 0; };
// true in the moments when its power fails
const fails = (t, k) => Math.sin(t * 5.3 + k * 1.7) * Math.sin(t * 2.1 + k) > .12;
const quat2 = new THREE.Quaternion();
// a slow turn round an axis that belongs to the seed
const quat1 = (seed, a) => new THREE.Quaternion().setFromAxisAngle(V(rnd(seed) - .5, rnd(seed + 1) - .5, rnd(seed + 2) - .5).normalize(), a);
export const castOf = (f) => f.s.map((s) => { const fleet = FLEETS[fleetOf(s.model)] ? fleetOf(s.model) : 'exu', { light, hides } = FLEETS[fleet]; return { f: fleet, model: s.model, arc: !s.walls && !s.round, four: !!s.walls, layers: s.layers || 1, jet: light.jet, smoke: light.smoke, hides: hides && s.k && !s.mate }; });
// the ships wear the paint of the shipyard: without it a Navy ship is three plain slabs. A fault in the paint never stops a fight. big: two ships at most get the large picture, the own one and the first of theirs
const PAINTED = ['exu', 'gfd', 'jsn', 'nmb', 'spc', 'uic'], DIM = { jsn: .35 } /* the edge light of a black hull lies on whole faces that are seen flat, and they turned blue */;
async function painted(f, l, k) { try { const g = await model(f, l, k), { u } = g.userData.parts?.find((p) => p.mat)?.mat?.userData || {}; if (DIM[f] && u?.uRim && !g.userData.dim) { g.userData.dim = true; u.uRim.value.multiplyScalar(DIM[f]); } if (PAINTED.includes(f)) await paintShip(g, { fleet: f, set: l, key: k, seed: 1, big: k !== 'ship1' }); } catch (e) { console.warn('No paint for', f, l, k, e.message); } return ship(f, l, k); }
export class LockStage extends PassStage {
  static ship = painted;
  // the picture stays sharp, and what is around it gets cheaper (lock-pace.js). A computer that draws without a graphics chip has its small picture (soft)
  tune(ms) {
    if (this.soft || globalThis.document?.hidden) return; const f = this.f; if (!this.pace) { let q = null; try { q = JSON.parse(localStorage.getItem(KEPT)); } catch { /* nothing kept */ } const full = Math.min(2, globalThis.devicePixelRatio || 1), at = `${Math.round((this.canvas.clientWidth || 0) * full / 100)}`; this.keptAt = at; this.pace = new Sharp({ full, saved: q?.at === at ? q : null, smooth: !!q?.smooth }); this.apply(); return; }
    if (this.pace.frame(ms, { slow: !!f && !f.paused && f.rate < .97 || !!f?.painting, still: !f || f.paused || !!f.over })) { this.apply(); this.keep(); }
  }
  keep() { try { localStorage.setItem(KEPT, JSON.stringify({ ...this.pace.save, at: this.keptAt, smooth: this.pace.smooth })); } catch { /* not kept */ } }
  smoother(yes) { if (!this.pace) return; this.pace.choose(yes); this.apply(); this.keep(); }
  apply() {
    const q = this.pace.now, sun = this.view.scene.userData.lamps?.sun ?? this.api.scene.userData.lamps?.sun, glow = this.C.passes.find((p) => p.materialHighPassFilter); this.view.scene.userData.pane.samples = q.samples; LEVEL.value = q.gas; if (sun) { sun.castShadow = true; sun.shadow.camera.layers.set(q.shade ? 0 : 7 /* no thing stands on it, so the picture of the shadows stays empty. With the light itself switched, the card builds the programs of all ships anew: one stop of seconds in the middle of a battle */); if (sun.shadow.mapSize.width !== q.map) { sun.shadow.mapSize.set(q.map, q.map); sun.shadow.map?.dispose(); sun.shadow.map = null; } }
    if (glow && !glow.whole) { glow.whole = glow.setSize.bind(glow); glow.setSize = (w, h) => glow.whole(w * this.pace.now.glow, h * this.pace.now.glow); } for (const w of this.wear || []) w.deep = q.deep; this.fine = null; /* the next picture takes the new sizes */
  }
  rest() { this.dirty = true; } // no turn of duel.js runs here
  start(f) { this.clearTurretBits(false); this.f = f; for (const c of this.cast) endOf(c.f); /* the fires of these makers are asked for in each fight, not at the first death */ (this.siege ??= new Siege(this)).start(f); if (!this.wear) { /* once for each stage. The models live on when a stage goes */ for (const A of this.reel.ships) this.noise = clear(A.g, this.noise); this.wear = this.reel.ships.map((A, k) => this.api.keep(new Wear(A, this.api.scene, living(this.cast[k].f)))); this.wear.forEach((w, k) => { const X = endOf(this.cast[k].f); w.burns(X.ember, X.fire); w.u.uPlain.value = this.cast[k].f === 'cng' ? 1 : 0; }); this.flesh = new Flesh(this); this.smoke = this.api.keep(new Smoke(this.api.scene, this.noise)); for (const w of this.wear) w.deep = this.pace ? this.pace.now.deep : !this.soft; this.view.scene.userData.pane.both = true; } this.eye1 = new Eye(); this.great = new Great(this); if (this.R) this.R.toneMappingExposure = this.lit0 ??= this.R.toneMappingExposure; this.shots = []; this.kicks = {}; this.sec = 0; this.heavy = 0; this.whole(); f.s.forEach((s, k) => { if (s.absent) this.wrecks[k] = -1e3; }); /* it is not in this fight: gone long ago */ this.film = 0; this.extra = 0; this.zoom = 0; this.late = 0; this.take = this.bare = this.run1 = null; this.paint = null; this.scars = []; this.live = null; /* the picture may take the last step to a cheaper one at any time */ this.ft = 0; this.k = 1; this.jump1 = true; this.pack ??= this.api.keep(new Swarm(this.api.scene, 32, 'slim', { hull: '#c9c2b0', hull2: '#7a2f22', trim: '#a2402c' }, { panel: 1 })); this.sun ??= this.api.scene.userData.lamps?.sun; this.sun0 ??= this.sun?.position.clone(); const T = this.reel.kin.trails; if (!T.thin) { T.thin = T.add.bind(T); T.add = (k, p, s, now, w, wind) => T.thin(k, p, s * CLEAN.thick, now, w * CLEAN.wide, wind); } this.reel.kin.forget(); this.reel.ships.forEach((A) => { A.hits = []; A.g.visible = true; }); this.fit(f); }
  free() { this.clearTurretBits(true); super.free(); }
  // what depends on the hull: its true length (the rules go by the size only), its parts, and the guns that our weapons fire from
  fit(f) { this.doors = {}; this.reel.ships.forEach((A, k) => { f.s[k].long = A.len; const c = this.cast[k], has = new Set((A.u.mouths || []).map((m) => m.kind)); if (c.f !== 'cng' && has.size) c.guns ??= Object.fromEntries(Object.entries(FROM).map(([id, l]) => [id, [l.find((x) => has.has(x)) || 'rail', 0]])); A.sites ??= sitesOf(A, this.reel.kin.s[k].star); }); this.arms = this.reel.ships.map((A, k) => (this.reel.kin.s[k].star ? null : armsOf(A))); this.held = this.arms.map(() => ({})); this.rolls = this.arms.map(() => ({ r: 0, to: 0, look: 0, level: 0 })); }
  // ship k rolls until its guns have a free line to the ship that they shoot at. Only the picture: the rules know nothing of it
  leans(k, t, dt) {
    const a = this.arms?.[k], R = this.rolls?.[k], { f } = this, s = f.s[k]; if (!a) return 0; if (Math.abs(t - R.look) > ROLL.looks) { R.look = t - .02 * k; const to = s.k ? (s.mate ? s.on : 0) : f.cur, T = f.s[to]; if (T && to !== k && !T.gone && !s.gone && !(s.stun > f.t)) { const l = Y.set(...f.at(to, t)).clone(), sets = (k ? [this.slot(k)] : f.guns.map((g) => GUN[g.id] || 'light2')).map((g) => MAIN[g]).filter((l1) => l1 && l1.some((x) => a.guns[x]?.length)); if (sets.length) { const by = a.roll(sets, l), four = !!s.walls; if (by) { R.to = Math.max(-Math.PI, Math.min(Math.PI, R.r + by)); if (four) R.to = Math.max(-ROLL.most, Math.min(ROLL.most, R.to)); R.level = t; } else if (by === 0 && R.to && a.roll(sets, l, -R.r) !== 0) R.level = t; else if (R.to && t - R.level > ROLL.stays) R.to = 0; } } }
    const most = (s.len < 400 ? ROLL.fast : ROLL.slow) * dt, d = R.to - R.r; return R.r += Math.max(-most, Math.min(most, d * (1 - Math.exp(-dt * 5))));
  }
  // ---------- one picture. dt: seconds of the player
  // every ship as new
  whole() { this.flesh?.clear(); this.fresh = 3; /* pictures in which the shields stand or are gone at once, without the flash of a shield that breaks */ this.wrecks = {}; this.ruins = {}; this.adrift = {}; this.pops = {}; this.broken = {}; this.planes = {}; this.cells = {}; this.lost = {}; this.bits = []; this.last = {}; this.bad = {}; this.burns = {}; this.blows = []; this.volleys = []; this.rain = null; this.shots = []; this.modWounds = {}; this.breaches = []; this.reactorFlashes = []; this.wear.forEach((w, k) => { w.mend(); this.plain(k, false); }); this.reel.kin.s.forEach((S) => { S.tips0 ??= S.tips; S.jets0 ??= S.jets; S.tips = S.tips0; S.jets = S.jets0; S.veil.c0 ??= [S.veil.u.uC.value.clone(), S.veil.u.uD.value.clone()]; for (const p of S.plumes) p.m.visible = true; }); this.reel.ships.forEach((A) => { A.hits = []; A.g.visible = true; }); }
  frame(f, dt, now) { this.dt = Math.min(.1, dt); if (this.was) this.tune(now - this.was); this.was = now; this.f = f; this.now = now / 1000; const K = this.take; if (!f.paused) { this.sec += this.dt; this.heavy *= Math.exp(-this.dt * 3.2); } if (f.paused) { /* the scene waits too */ } else if (K) { this.extra += this.dt * .03; this.zoom = K.zoom; if (['shot', 'hit', 'home', 'chain', 'go', 'watch'].includes(K.phase) && f.painting && !f.painting.speed /* then the fight's own clock runs, and it moves the wreck too */) this.late += this.dt * (K.phase === 'chain' ? TAKE.chain.slow : K.grand ? TAKE.slow : 1); /* fire and wrecks go on while the fight stands still. This clock moves no ship */ } else if (this.paint) { this.extra += this.dt * .03; this.zoom = Math.min(1, this.zoom + this.dt / .5); } else { this.extra = Math.max(0, this.extra - Math.min(this.extra * (1 - Math.exp(-this.dt * 5)), .8 * Math.max(0, f.t - this.ft))); /* the clock of the picture never runs back */ this.zoom = Math.max(0, this.zoom - this.dt / .45); } this.ft = f.t; this.draw(); }
  look(from, at) {
    const f = this.f; if (!f) { from.set(0, 200, 900); at.set(0, 0, 0); return; } const dt = this.dt || .016, me = f.at(0), foes = f.foes.map((s) => ({ p: f.at(s.k), w: s.k === f.cur ? 2.4 : s.phase === 'off' ? .5 : 1 })), a = f.push(0).a; this.scene2(f); this.quake = (this.quake || 0) * Math.exp(-dt * 6); this.api.shake = this.quake * Math.sin((this.now || 0) * 53); const F1 = this.fire1 = f.wings && !f.over && !f.painting ? f.wings.fire : (this.fire1 || 0) * Math.exp(-dt * 5);
    const aims = threatens(f) || tailed(f), E = this.eye1.step(dt * Math.max(aims?.tail ? .8 /* the slow moment of his window does not hold the eye up */ : .25, Math.min(1, f.rate + (f.painting ? .02 : 0))), { me, foes, focus: looks(f), threat: aims, wide: Math.atan(Math.tan(23 * Math.PI / 180) * (this.api.cam.aspect || 1.78)) * 180 / Math.PI, sway: this.calm2 || f.painting ? null : sways(f), push: a.map((x) => Math.max(-.25, Math.min(.25, x * .00012)) * (f.me.long || f.me.len)) }, f.me.long || f.me.len); from.set(...E.at); at.copy(from).add(X.set(...E.f).multiplyScalar(1000)); this.api.cam.fov = E.fov; this.from1 = null; if (this.ruins[0] && this.wrecks[0] != null && !this.take) this.mourns(from, at, E);
    if (this.take && this.zoom > 0) this.ride(from, at, me, E.fov); else if (this.zoom > 0 && this.spot1 && !this.took) { const S = this.reel.ships[this.spot1], k = ease(this.zoom), P = S.g.position, L = Math.max(S.len, S.box.max.y - S.box.min.y), d = Y.set(...me).sub(P).normalize(), r = Z.crossVectors(d, V(0, 1, 0)).normalize(), near = D.copy(P).addScaledVector(d, L * 1.25).addScaledVector(r, L * .42).add(V(0, L * .3, 0)); X.copy(at).sub(from).normalize(); from.lerp(near, k); const to = V().copy(P).sub(from).normalize(); at.copy(from).addScaledVector(X.lerp(to, ease(Math.min(1, this.zoom * 1.6))).normalize(), 1000); this.api.cam.fov = mix(E.fov, 44, k); } this.great.eye(from, this.api.cam, this.calm2); if (Math.abs(F1) > .01) { /* W: the ship leaps ahead of the eye, and the picture opens. S: it comes back at the eye */ const L1 = f.me.long || f.me.len, z = this.calm2 ? .4 : 1, w = 1 - this.zoom; from.addScaledVector(X.set(...E.f), z * w * L1 * (F1 > 0 ? -THRUST.falls * F1 : -THRUST.comes * F1)); this.api.cam.fov += z * w * (F1 > 0 ? THRUST.opens * F1 : THRUST.shuts * F1); if (F1 > .5 && !this.calm2) this.api.shake += .0011 * F1 * Math.sin((this.now || 0) * 71); } if (this.heavy > .01 && !this.calm2) this.api.cam.fov *= 1 - .07 * this.heavy; /* a heavy hit pulls the eye in */ const pix = 2 * Math.tan(this.api.cam.fov * Math.PI / 360) / Math.max(1, this.H || 810); for (const w of this.wear) w.eye(from, pix); /* what is seen through a hole hangs on the place of the eye */
  }
  // his own ship is gone: the eye draws back and to the side until all of its ruins stand free, to the right of the words that come later
  mourns(from, at, E) {
    const w = OWN_END, l = this.ruins[0].l, o = this.base(X).clone(), L = this.f.me.long || this.f.me.len, ax = [E.r, E.u, E.f].map((q) => V(...q)), at3 = l.map((r) => { const p = Y.set(...r.ruin.p).add(o); return ax.map((q) => q.dot(p)); }), mid = ax.map((_, i) => { const m = at3.map((q, j) => [q[i] - l[j].ruin.r, q[i] + l[j].ruin.r]); return (Math.min(...m.map((q) => q[0])) + Math.max(...m.map((q) => q[1]))) / 2; }), c = V().addScaledVector(ax[0], mid[0]).addScaledVector(ax[1], mid[1]).addScaledVector(ax[2], mid[2]), size = Math.min(w.most * L, Math.max(...at3.map((q, j) => Math.hypot(q[0] - mid[0], q[1] - mid[1]) + l[j].ruin.r))) /* as wide as it is on the screen */, tan = Math.tan(E.fov * Math.PI / 360), wide = (this.W || 16) / Math.max(1, this.H || 9), room = Math.min(w.high, wide * (1 - w.x) * 2 * .94), far = size / (tan * room), k = ease(sat(((this.now2 || 0) - this.wrecks[0] - w.from) / w.secs));
    const to = c.clone().addScaledVector(Y.set(...E.f), -far).addScaledVector(Z.set(...E.r), -(w.x * 2 - 1) * wide * tan * far); from.lerp(to, k); at.copy(from).addScaledVector(Y.set(...E.f), 1000); this.from1 = from.toArray();
  }
  // the outline of the own ship on the screen: the points of its hull, and round them. The hull itself steps aside while a target is behind it (ghost: 0 … 1)
  outline() { const A = this.reel?.ships[0], H = this.reel?.kin.hull[0]; if (!A || !H?.P || !this.W) return null; const P = H.P, n = P.length / 3, step = Math.max(1, Math.floor(n / 220)), l = []; for (let i = 0; i < n; i += step) { const q = this.see(Y.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(A.g.matrixWorld).toArray()); if (q.front) l.push([q.x, q.y]); } return l.length > 5 ? round(l) : null; }
  ghosts(to, dt) { if (this.wrecks?.[0] != null) to = 0; /* what is left of it stays whole */ this.ghost = (this.ghost || 0) + (to - (this.ghost || 0)) * (1 - Math.exp(-dt * 11)); if (this.wear?.[0]) this.wear[0].ghost = this.zoom > .05 ? 0 : this.ghost * .9; const S = this.reel?.kin.s[0]; if (S) S.dim = this.zoom > .05 ? 0 : this.ghost; return this.ghost; }
  // places on the screen through the camera that drew the picture
  see(p) { const c = this.cam, q = X.set(...p).applyMatrix4(c.matrixWorldInverse), front = q.z < -1, z = -q.z; if (!front) q.z = -Math.max(1, Math.abs(q.z)); q.applyMatrix4(c.projectionMatrix); return { x: (q.x * .5 + .5) * this.W, y: (.5 - q.y * .5) * this.H, front, z }; }
  px(m, p) { const c = this.cam; return m / Math.max(1, X.set(...p).distanceTo(c.position)) / Math.tan(c.fov * Math.PI / 360) * this.H / 2; }
  // ---------- the ships
  scene2(f) {
    const { reel } = this, { ships, kin, size } = reel, { fx } = this.api, t = f.t + this.extra, tl = this.now2 = t + this.late, dl = Math.max(0, Math.min(.1, tl - (this.tl0 ?? tl))); this.tl0 = tl; kin.begin(tl, this.dt || .016, false); this.smoke.begin(); if (this.warming != null) this.smoke.put(D.set(0, -4e4, 0), X.set(1, 0, 0), 1, { hot: 0, k: .005 /* less is left out */, seed: 1 }); /* its program is built while the ships load, not at the first wound */ for (let k = 0; k < ships.length; k++) {
      const A = ships[k], s = f.s[k], p = f.at(k, t), L = s.helm.lie(t); A.g.position.set(...p); if (!k) this.great.back(A.g.position); A.g.quaternion.copy(quat(V(...L.n), V(...L.up))); const step = this.steps4(k, s, dl), ill = this.ill[k] || 0, lean = this.leans(k, t, dl) + (ill > .01 && !this.wrecks[k] ? ill * STEPS.roll * Math.sin(tl * .55 + k * 2) : 0); if (lean) A.g.quaternion.multiply(quat2.setFromAxisAngle(Z.set(1, 0, 0), lean)); if (!k) this.great.lines(A); const W = this.wrecks[k], age = W == null ? -1 : tl - W, dead = W != null, lost = this.adrift[k] != null /* dark, and in one piece */, out = dead || lost; A.g.visible = !(dead && f.s[k].absent); if (dead && A.g.visible) this.dies(k, age, dl); A.g.updateMatrixWorld(true);
      if (this.fresh > 0) kin.jump = true; const numb = !out && s.stun > f.t, bad = this.bad[k] = (this.bad[k] || 0) + ((step != null && !dead ? STEPS.bad[step] : sat((WORN.from - (dead ? 0 : s.hull / s.full)) / (WORN.from - WORN.to))) - (this.bad[k] || 0)) * (1 - Math.exp(-Math.max(dl, (this.dt || 0) * .2) * 3)); this.wear[k].soot = bad < .02 ? 0 : bad; this.wear[k].age(dl); this.wear[k].dead += ((out ? 1 : numb ? .9 : step === 3 ? (fails(tl, k) ? STEPS.dark : 0) : step === 2 ? (fails(tl * .6, k) ? .4 * STEPS.dark : 0) : 0) - this.wear[k].dead) * (1 - Math.exp(-dl * (lost ? 1.6 : numb || step > 1 ? 14 : 5))); const drunk = k ? 0 : this.great.drink; if (drunk) this.wear[0].dead = Math.max(this.wear[0].dead, .92 * drunk); else if (!k && this.drunk && !out && !numb) this.wear[0].dead = 0; if (!k) this.drunk = drunk; if (numb && A.g.visible) this.numb(k, s, tl); const lame = s.hurt.includes('engines');
      const b = f.push(k), flick = lost || numb ? 0 : dead || lame ? (Math.sin(tl * 47 + k) * Math.sin(tl * 19) > .4 ? .3 : 0) : step === 3 ? (fails(tl, k) ? .12 : .8) : bad > .7 ? .6 + .4 * Math.sign(Math.sin(tl * 31 + k) + .5) : 1, innerSh = s.walls ? s.walls[s.facing] : s.layers === 2 ? s.inner : s.sh, innerTop = s.walls ? s.each : s.layers === 2 ? s.innerTop : s.top, outerQ = s.layers === 2 && !out ? { sh: s.outer, top: s.outerTop, down: (s.outerDown || 0) > f.t, four: s.outerWalls ? { load: SIDES.map((x) => sat(1 - s.outerWalls[x] / Math.max(1, s.outerEach))), up: SIDES.map((x) => +(s.outerWalls[x] > .5 && !(s.outerDowns[x] > f.t))) } : null } : null, go = kin.ship(k, { q: { sh: out ? 0 : innerSh, top: innerTop, four: s.walls && !out ? { load: SIDES.map((x) => sat(1 - s.walls[x] / Math.max(1, s.each))), up: SIDES.map((x) => +(s.walls[x] > .5 && !(s.downs[x] > f.t))) } : null, outer: outerQ, down: out || (s.down || 0) > f.t }, burn: { a: b.a.map((x) => x / KM / RATE / RATE), w: b.w.map((x) => x / RATE) }, dead: out, gone: !A.g.visible || !!this.broken[k] || lost }); if (!k && f.wings && !out) this.thrusts(tl); this.shield(k, s, tl); A.open = this.door(k, s, tl, dl); if (!out && this.arms?.[k]) this.arms[k].slew(s.real, dl); A.step(tl, flick * (.35 + 1.5 * go) * (1 - drunk)); if (A.g.visible && !(age > DIES.fires) && !(dead && endOf(s.burns || fleetOf(s.model)).quiet)) this.fires(k, bad, tl, step); this.vents(k, tl); if (step > 1 && !out && A.g.visible) this.leaks(k, step, tl); if (s.flare && !out) this.loads(k, s, t);
    } this.stepModuleWounds(tl); this.smoke.end(tl, this.sun ? D.copy(this.sun.position).sub(this.sun.target.position) : null);
    if (this.ghost > .01 && this.zoom < .05) for (const V1 of [kin.s[0].veil, kin.s[0].veil2].filter(Boolean)) { V1.u.uK.value *= 1 - this.ghost; if (V1.w && this.ghost > .5) V1.w.visible = false; } /* its shield steps aside with its hull */
    if (this.fresh > 0) this.fresh--; for (const b of this.bits) this.drifts(b, tl, dl); this.stepTurretBits(tl, dl); this.flesh.step(tl, dl); for (const q of Object.values(this.kicks)) this.kick(q.k, q, t); if (this.great.burn) this.swings(0, this.great.burn);
    const K = this.take; if (K && this.spot1) { const fade = K.great ? +['gather', 'hush'].includes(K.phase) : K.phase === 'hit' ? sat(1 - K.t / .16) : ['home', 'chain', 'go', 'watch'].includes(K.phase) ? 0 : 1; for (const W1 of [kin.s[this.spot1].veil, kin.s[this.spot1].veil2].filter(Boolean)) { W1.u.uK.value *= mix(1, .09 + .07 * K.q, this.zoom) * fade; if (W1.w) W1.w.visible = false; } /* thin, so that the hull can be picked, and gone with the hit: nothing hides the wound */ if (!fade) this.bare = this.spot1; }
    else if (this.bare) { const vs = [kin.s[this.bare].veil, kin.s[this.bare].veil2].filter(Boolean); let any = false; for (const W1 of vs) if (W1.torn > 0) { W1.u.uK.value = 0; any = true; } if (!any) this.bare = null; } if (!K && this.zoom > .2 && this.spot1 && !this.took) for (const W1 of [kin.s[this.spot1].veil, kin.s[this.spot1].veil2].filter(Boolean)) { W1.m.visible = false; if (W1.w) W1.w.visible = false; } /* its shield is torn or burns away: from so near it would hide the hull that is painted */ kin.end(); if (this.sun) { const c = this.zoom > .5 && this.spot1 ? ships[this.spot1].g.position : ships[0].g.position; this.sun.position.copy(this.sun0).add(c); this.sun.target.position.copy(c); this.sun.target.updateMatrixWorld(); }
    this.wakes(t); this.pack.begin(); if (!(K && this.zoom > .12)) this.siege?.draw(t); for (const s of this.shots) { if (K && this.zoom > .12 || this.zoom > .2 && s.to === this.spot1 && t > s.land) continue; /* so close by, the fire of the last strike would stand still before the eye */ this.shot(s, t); } this.pack.end(); this.shots = this.shots.filter((s) => t < s.land + 4.5); if (this.paint) this.painting(); this.aimed(tl); this.great.draw(); if (this.R && this.lit0) this.R.toneMappingExposure = this.lit0 * (this.calm2 ? 1 : this.great.light); this.motes(f);
  }
  // the Navy keeps its guns inside, and they come out when it fires
  door(k, s, t, dt) { if (!this.cast[k].hides) return 1; const D0 = this.doors[k] ??= { x: 0, till: -9 }; if (s.flare) D0.till = t + 1.6; D0.x = Math.max(0, Math.min(1, D0.x + (t < D0.till ? dt / .7 : -dt / 1.4))); return D0.x; }
  // the gun along the spine wakes up in three steps: light gathers at its mouth, more with each mark
  wakes(t) { const Q = this.f.spine; if (!Q) return; const to = this.f.painting?.great ? 0 : this.f.spun ? 1 : this.f.primed ? .72 : .5 * Q.n / this.f.needs; this.woke = (this.woke || 0) + (to - (this.woke || 0)) * .06; if (this.woke < .02 || this.zoom > .3) return; const { fx } = this.api, S = this.reel.size[0], g = this.mouth({ k: 0, to: Q.k || 1, gun: Q.g.id }), w = this.woke, beat = .85 + .15 * Math.sin(t * (7 + 14 * w)); fx.glow(g.muzzle, (10 + 26 * w) * S, [1.5, 1.05, .5], w * .9 * beat); fx.glow(g.muzzle, (3 + 6 * w) * S, WHITE, 2.4 * w * w * beat); }
  // ---------- no bars: the ship itself shows how it is
  // the shield: thin and cool when it is fresh. With each hit it gets redder, brighter and more restless, until it tears
  shield(k, s, t) {
    const KS = this.reel.kin.s[k], now = this.reel.kin.now, foe = k > 0 && !s.mate, two = !!KS.veil2;
    const empty = s.walls ? Object.values(s.walls).every((v) => v <= .5) && !(s.outerWalls && Object.values(s.outerWalls).some((v) => v > .5)) : (s.layers === 2 ? (s.inner <= .5 && s.outer <= .5) : s.sh <= .5);
    for (const [V1, hits, boost, isOuter] of [[KS.veil, KS.hits, two ? .75 : 1, false], ...(KS.veil2 ? [[KS.veil2, KS.hits2, .95, true]] : [])]) {
      const { u } = V1, [c, d] = V1.c0, load = V1.load, r = sat(load) ** 1.25, fresh = Math.max(0, ...hits.map((h) => (h.at > now ? 0 : Math.exp(-(now - h.at) * 1.3))));
      const up = V1.torn > 0 || V1.rise < 1.3 ? 1 : 0;
      if (empty) { u.uK.value = 0; if (V1.m) V1.m.visible = false; if (V1.w) V1.w.visible = false; continue; }
      if (V1.m) V1.m.visible = true;
      if (V1.sides) { u.uThin.value = foe ? Math.max(CLEAN.foe * (two ? (isOuter ? .42 : .28) : 1), Math.max(.45 * fresh, up * .55)) : CLEAN.veil + (1 - CLEAN.veil) * Math.max(.65 * fresh, up); continue; }
      u.uC.value.copy(c).lerp(RED, r * .65); u.uD.value.copy(d).lerp(DEEP, r * .65);
      const angry = r * (.72 + .28 * Math.sin(t * (4 + 11 * load) + k) * Math.sin(t * 7.3 + k)), all = Math.max(up, .65 * angry), most = CLEAN.veil + (1 - CLEAN.veil) * Math.max(fresh, all);
      u.uK.value *= most * boost * .45; u.uRest.value = foe ? Math.max(CLEAN.foe * boost, all) / most : 1;
    }
  }
  // a disruptor hit: its lights and its engines are out, and discharges crawl over the hull, a new set about eleven times a second. They get fewer as the ship comes back
  numb(k, s, t) {
    const A = this.reel.ships[k], { P } = this.reel.kin.hull[k], { fx } = this.api, L = Math.max(A.len, A.box.max.y - A.box.min.y), m = A.g.matrixWorld, count = P.length / 3, left = sat((s.stun - this.f.t) / (s.stun1 || 5)), n = 2 + Math.round(6 * left), beat = Math.floor(t * 11), at = (i, o) => o.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), c = [1.05, .85, 2.4];
    for (let j = 0; j < n; j++) { const seed = beat * 17 + j * 31 + k * 7, a = at(Math.floor(rnd(seed) * count), V()); if (this.cutOff(k, a)) continue; let b = null, best = 1e9; for (let i = 0; i < 10; i++) { const q = at(Math.floor(rnd(seed + 3 + i) * count), D), d = Math.abs(q.distanceTo(a) - L * .16); if (d < best) { best = d; b = q.clone(); } } a.applyMatrix4(m); b.applyMatrix4(m); let p = a; const w = L * .0035 * (.6 + .8 * rnd(seed + 40)), k1 = (.5 + .5 * rnd(seed + 41)) * (1 - (t * 11 - beat) * .7); for (let i = 1; i <= 5; i++) { const q = V().copy(a).lerp(b, i / 5); if (i < 5) q.add(X.set(rnd(seed + i * 3) - .5, rnd(seed + i * 3 + 1) - .5, rnd(seed + i * 3 + 2) - .5).multiplyScalar(L * .05)); fx.ray(p, q, w * 3.4, c, .3 * k1); fx.ray(p, q, w, WHITE, 1.5 * k1); p = q; } fx.glow(a, L * .035, c, 1.1 * k1); fx.glow(b, L * .025, c, .9 * k1); }
  }
  // the hull: fires at its wounds, with smoke that the ship drags along. bad: 0 whole … 1 almost lost
  fires(k, bad, t, step = null) {
    const own = step != null, n = own ? STEPS.fires[step] : bad < .22 ? 0 : 1 + Math.floor(bad * 5.2), burns = this.burns[k] = []; if (!n) return; const A = this.reel.ships[k], S = this.reel.kin.s[k], H = this.reel.kin.hull[k], { fx } = this.api, L = Math.max(A.len, A.box.max.y - A.box.min.y), w = Y.copy(S.wind); if (w.lengthSq() < 1e-6) w.set(-1, 0, 0); w.normalize(); const m = A.g.matrixWorld, count = H.P.length / 3, near = own ? Math.max(1, Math.min(STEPS.most, D.setFromMatrixPosition(m).distanceTo(this.cam.position) / L / STEPS.from)) : 1;
    for (let j = 0; j < n; j++) { const h = A.hits.at(-1 - j), i = Math.floor(rnd(j * 13 + k * 7 + 2) * count) * 3, p = X.set(...(h ? [h[0].x, h[0].y, h[0].z] : [H.P[i], H.P[i + 1], H.P[i + 2]])); if (this.cutOff(k, p)) continue; burns.push([p.x, p.y, p.z, L * .028]); p.applyMatrix4(m); const f = (.62 + .25 * Math.sin(t * 23 + j * 5) + .13 * Math.sin(t * 41 + j * 9)) * (.55 + .45 * bad), r = L * (own ? STEPS.size[step] * near : .011 + .011 * bad) * (.7 + .6 * rnd(j + k * 3)), side = Z.set(rnd(j * 3 + 1) - .5, rnd(j * 3 + 2) - .5, rnd(j * 3 + 4) - .5);
      fx.glow(p, r * 2, [2.4, .85, .22], .8 * f); fx.glow(p, r * .7, [3, 2, 1], 1.5 * f); this.smoke.put(p, D.copy(w).multiplyScalar(L * (own ? STEPS.plume[step] : .10 + .42 * bad) * (.75 + .5 * rnd(j * 5 + k))).addScaledVector(side, L * .05), r * .8, { hot: f * .8 + .2, k: .55 + .45 * bad, seed: j + k * 7 }); }
  }
  // s of the picture since the last ship was beaten
  gone(f) { const l = [...Object.values(this.wrecks), ...Object.values(this.adrift)]; return l.length ? (this.now2 || 0) - Math.max(...l) : f.t - f.over.t; }
  // the place p (local) is on a piece that is gone
  cutOff(k, p) { return this.wear[k].u.uCut.value.some((c) => c.w < 1e8 && p.x * c.x + p.y * c.y + p.z * c.z > c.w); }
  // who is about to fire: light runs together at its points, and they fire from there
  loads(k, s, t) { const A = this.reel.ships[k], T = Math.max(.2, s.flare.hit - s.flare.from), a = t - s.flare.from; if (a < 0 || a > T || s.flare.fake /* no light gathers at its guns */) return; const r = Math.max(A.box.max.y, A.box.max.z) * .034, L1 = A.len; for (const [i, o] of this.fires1(k).entries()) { const m = this.mouth({ k, to: 0, gun: 'all', ...o }); gather(this.api.fx, { p: m.muzzle, d: m.dir, r: this.reel.kin.s[k].star ? r : L1 * .009 }, a, { kind: 'beam', T: T + .02, c: THEIRS, k: .8, reach: (this.reel.kin.s[k].star ? r : L1 * .009) * 7, len: (this.reel.kin.s[k].star ? r : L1 * .009) * 6, seed: i * 5 + k }); } }
  // the mouths of ship k that speak in one shot: the points of a star, or up to four guns of a hull. Broken guns: half of them
  fires1(k) { if (this.reel.kin.s[k].star) return [0, 1, 2, 3].filter((tip) => !this.lost[k]?.includes(tip)).map((tip) => ({ tip })); const n = Math.min(4, Math.max(1, (this.reel.ships[k].u.mouths || []).filter((m) => m.kind === this.cast[k].guns?.[this.slot(k)]?.[0]).length || 1)); return Array.from({ length: this.f.s[k].hurt.includes('guns') ? Math.ceil(n / 2) : n }, (_, j) => ({ j })); }
  // a part that breaks: a star ship loses one of its points, with the guns or the engine on it. The middle only burns
  // to: 1 or -1, the great gun: that point snaps off a ship that is beaten already
  lose(k, part, to = 0) {
    const S = this.reel.kin.s[k], A = this.reel.ships[k], W = this.wear[k], tl = this.now2 || 0; if (this.wrecks[k] != null && !to) return; const at = !to && this.run1?.k === k && this.take && this.run1.spot?.part === part ? this.run1.spot.p : null; if (!k || !S.star) return this.breaks0(k, part, at); const y = part === 'guns'; if (!S.star || !y && part !== 'engines') { const b = A.box, p = at?.clone() || (part === 'radiators' ? V(b.max.x * .5, 0, 0) /* the core */ : V(0, b.max.y * .33, b.max.z * .1)); this.hole(A, p, 17 * this.reel.size[k], tl - .3); return; }
    const sign = to || (at ? Math.sign(y ? at.y : at.z) || 1 : rnd(k * 5 + (y ? 1 : 2)) < .5 ? -1 : 1), tip = TIPS.findIndex(([a, b]) => (y ? a : b) === sign), n = V(0, y ? sign : .04, y ? .04 : sign).normalize() /* nearly straight: a slanted cut came so close to the next point that its heat lay all over it */, i = y ? 0 : 1, most = (y ? sign > 0 ? A.box.max.y : -A.box.min.y : sign > 0 ? A.box.max.z : -A.box.min.z); if (W.has(i)) return; W.cut(i, n, most * .56, 2.5); (this.lost[k] ??= []).push(tip); const off = (p) => (y ? p.y : p.z) * sign > most * .56;
    S.tips = S.tips.filter((q) => { if (!off(q.p)) return true; this.reel.kin.trails.wipe(q.row); return false; }); S.jets = S.jets.filter((j) => !off(j.p)); for (const q of S.plumes) if (off(A.g.worldToLocal(q.m.getWorldPosition(V())))) q.m.visible = false;
    this.bits.push({ k, i, piece: W.piece(i), t: tl, n, at: n.clone().multiplyScalar(most * .56), q0: A.g.quaternion.clone(), c: A.g.position.clone().sub(this.base(Z)), v: this.speed(k), T: this.throws(k, n.clone().applyQuaternion(A.g.quaternion), n.clone().multiplyScalar(most * .78).applyMatrix4(A.g.matrixWorld), Math.max(A.len, A.box.max.y * 2)), mid: n.clone().multiplyScalar(most * .78), L: Math.max(A.len, A.box.max.y * 2), seed: k * 9 + i }); W.trim();
  }
  // a point that was shot off: it keeps the speed of its ship, the hit throws it, and it spins from where it was hit (lock-throw.js). After some seconds it gets slower and drifts, so that it stays there for him (lock-ruin.js)
  drifts(b, t, dt) {
    const a = t - b.t, G = b.piece.G; if (b.ruin) return this.stands(b, dt); const { T } = b, A = this.reel.ships[b.k], dir = V(...T.v), me = A.g.position.clone().sub(this.base(Z)); if (!b.way) { b.way = new Loose(T, X.copy(b.mid).applyQuaternion(b.q0).add(b.c).sub(me).toArray(), b.v.toArray()); b.me = me; b.f1 = this.f.t; } const mid = X.set(...b.way.step(dt, this.f.t - b.f1, D.copy(me).sub(b.me).toArray())).add(A.g.position); b.me = me; b.f1 = this.f.t; G.quaternion.setFromAxisAngle(Y.set(...T.axis), T.spin * a).multiply(b.q0); G.position.copy(mid).sub(D.copy(b.mid).applyQuaternion(G.quaternion)); G.updateMatrixWorld(true); { const p = X.copy(b.mid).applyQuaternion(G.quaternion).add(G.position).sub(this.base(Z)).toArray(); if (a > 3 && b.p1 && dt > 1e-4) { const v = p.map((x, j) => (x - b.p1[j]) / dt), l = Math.hypot(...v); b.g = G; b.ruin = new Ruin({ p, q: G.quaternion.toArray(), mid: b.mid.toArray(), r: b.L * .22, v: [[0, 0, 0], v.map((x) => x * Math.min(1, 240 / (l || 1)))], w: T.axis.map((x) => x * T.spin), seed: b.seed }); } b.p1 = p; }
    const p = D.copy(b.at).applyMatrix4(G.matrixWorld), { fx } = this.api, E = b.L / 260; fx.glow(p, b.L * .035, [2.4, .8, .2], .8 * Math.max(0, 1 - a / 3)); dir.normalize(); if (a < 1.6) { fx.sparks(p, dir, a, { n: 34, v: T.speed * 1.7, w: .3 * E, life: 1.4, wide: .5, seed: b.seed + 3, gain: 1.2 }); fx.plates(p, dir, a, { n: 9, v: T.speed * 1.25, s: 2.6 * E, wide: .45, seed: b.seed + 8, hot: true }); }
    if (a < 2.2 && A.g.visible) this.wound(V().copy(b.at).applyMatrix4(A.g.matrixWorld), V().copy(b.n).applyQuaternion(A.g.quaternion), a, E, b.seed);
  }
  // the hit that ship k just took: its way through space, what it was, and where it struck
  blow(k, t = this.f.t) {
    const A = this.reel.ships[k], R = this.run1; if (R?.k === k && R.guns.length && (this.take || this.f.painting)) return { dir: R.d.clone().negate(), what: R.great ? 'great' : R.chained ? 'chain' : R.guns.some((g) => g.what !== 'beam') ? 'lance' : 'beam', hit: R.spot?.p?.clone().applyMatrix4(A.g.matrixWorld) || null };
    const s = this.shots.findLast((q) => q.to === k && !q.miss && q.p && Math.abs(q.land - t) < .35) || (this.last?.[k] ? null : this.shots.findLast((q) => q.to === k && !q.miss && q.p)); if (!s) return this.last?.[k] || { dir: A.g.position.clone().sub(this.reel.ships[k ? 0 : 1].g.position), what: 'slug', hit: null }; const hit = s.p.clone().applyMatrix4(A.g.matrixWorld);
    return { dir: hit.clone().sub(s.a), what: s.what === 'missile' ? (s.type === 'torpedo' ? 'torpedo' : 'salvo') : s.gun === 'lance' && s.what !== 'beam' ? 'lance' : s.what, hit };
  }
  // how that hit throws a piece. n: out of the ship, mid: the middle of the piece, both in space
  throws(k, n, mid, L, share, was = null) { const { dir, what, hit } = was || this.blow(k); return thrown({ dir: dir.toArray(), n: n.toArray(), what, hit: hit?.toArray() || null, mid: mid.toArray(), L, share }); }
  // the fight flies through space as one. What does not fly any more keeps its place in the fight: from this place
  base(o) { const p = this.f.me.p; return o.set(p[0], p[1], p[2]); }
  speed(k) { const f = this.f, a = f.rel(k, f.t + .05), b = f.rel(k, f.t - .05), v = V((a[0] - b[0]) * 10, (a[1] - b[1]) * 10, (a[2] - b[2]) * 10); return v.length() > 1200 ? v.setLength(1200) : v; }
  // which step of STEPS a ship of theirs shows, or null: his own ships and every other test look as before. ill: 0 … 1, how far it has lost its course
  steps4(k, s, dt) { this.ill ??= []; const on = k > 0 && !s.mate && !s.gone && this.f.law?.lines && !this.f.practice, n = on ? stepOf(this.f, s) : null; this.ill[k] = (this.ill[k] || 0) + ((n === 3 ? 1 : 0) - (this.ill[k] || 0)) * (1 - Math.exp(-dt * 1.2)); return n; }
  // it vents: one jet in step 2, two in step 3, always from the same places, long enough to see from far away
  leaks(k, step, t) { const A = this.reel.ships[k], H = this.reel.kin.hull[k], { fx } = this.api, m = A.g.matrixWorld, L = Math.max(A.len, A.box.max.y - A.box.min.y), count = H.P.length / 3; for (let j = 0; j < step - 1; j++) { const i = Math.floor(rnd(j * 29 + k * 11 + 5) * count) * 3, p = X.set(H.P[i], H.P[i + 1], H.P[i + 2]); if (this.cutOff(k, p)) continue; const d = Y.set(p.x * .15, p.y, p.z); if (d.lengthSq() < 1e-6) d.set(0, 1, 0); d.normalize().transformDirection(m); p.applyMatrix4(m); const a = (t + j * .7 + k) % 1.6; fx.gas(p, d, a, { n: 5, v: L * .32, s: L * .012, grow: L * .06, life: 1.5, seed: j * 7 + k + Math.floor((t + j * .7 + k) / 1.6), gain: .34 }); } }
  // air and pieces come out of a fresh hole for some seconds
  vents(k, t) { const A = this.reel.ships[k]; if (!A.g.visible || this.flesh.is(k) /* it bleeds */) return; const { fx } = this.api, m = A.g.matrixWorld, L = Math.max(A.len, A.box.max.y - A.box.min.y); let n = 0; for (let i = A.hits.length - 1; i >= 0 && n < 3; i--) { const h = A.hits[i], a = t - h[2]; if (!h.n || a < .15 || a > 3.4) continue; n++; const p = X.copy(h[0]).applyMatrix4(m), d = Y.copy(h.n).transformDirection(m), u = h[1] * (1 - a / 3.4); fx.gas(p, d, a % 1.15, { n: 5, v: L * .10, s: u * .16, grow: L * .035, life: 1.1, seed: i * 7 + Math.floor(a / 1.15), gain: .28 * (1 - a / 3.4) }); if (a < 2) fx.plates(p, d, a, { n: 7, v: L * .055, s: L * .006, wide: .8, seed: i * 5 + 3, hot: a < 1 }); } }
  // yes: the ship under the rain shows its holes the cheaper way: with all its fire nobody sees the difference, and each picture takes half the time
  plain(k, yes) { const w = this.wear[k]; if (w) w.deep = !yes && (this.pace ? this.pace.now.deep : !this.soft); }
  // how wide a hole is: as much of the hull as the hit took. lost: share of the whole hull
  wide(k, lost) { return this.reel.size[k] * Math.max(5.5, Math.min(25, 36 * Math.sqrt(Math.max(0, lost || 0)))); }
  // a hit leaves a hole. A second one in the same place makes the first one wider, and a hole of a module never closes: so the hull keeps every wound of the fight, with 15 places for them
  hole(A, p, r, t, keep = false, n = null, crack = null) {
    const l = A.hits, out = n ? n.clone().applyQuaternion(A.g.quaternion.clone().invert()) : null, q = keep ? null : l.find((h) => h[0].distanceTo(p) < (h[1] + r) * .85 && !(out && h.n && h.n.dot(out) <= 0) /* the other side of a thin ship is another wound */);
    const k = this.reel.ships.indexOf(A), alive = this.flesh?.is(k), what = alive ? this.blow(k).what : null, s = this.f?.s[k];
    const zone = Math.abs(p.x) >= Math.abs(p.z) ? (p.x >= 0 ? 'bow' : 'stern') : (p.z >= 0 ? 'star' : 'port');
    const wantCrack = crack ?? (alive && s?.bone ? ((s.bone[zone] ?? 0) >= 2 ? 1 : .5) : 1);
    if (q) {
      q[1] = Math.max(q[1], Math.min(q[1] * 1.45, r * 2.0));
      if (alive) { q.bone = Math.max(q.bone ?? 0, what === 'beam' ? .1 : .95); q.crack = Math.max(q.crack ?? 1, wantCrack); if (q.crack >= .75) this.flesh.opens(k, q, what, undefined, true); }
      return;
    }
    const h = [p.clone(), r, t, 0]; h.keep = keep; h.n = out; h.bone = what === 'beam' ? .1 : .95; h.crack = wantCrack;
    if (alive && h.crack >= .75) this.flesh.opens(k, h, what);
    if (l.length > 14) l.splice(Math.max(0, l.findIndex((o) => !o.keep)), 1);
    l.push(h);
  }
  // what breaks on a hull with a bow: the real module of that kind that is nearest to the last hit. The hull burns there
  breaks0(k, part, spot = null) {
    const A = this.reel.ships[k], S = this.reel.kin.s[k], at = spot || this.shots.findLast((s) => s.to === k && !s.miss && s.p)?.p || A.hits.at(-1)?.[0] || V() /* the shot that did it: its hole comes with the next picture */, mods = Object.values(A.u.mods || {}).filter((m) => m?.p), kind = { guns: /rail|laser|beam|gun/i, sensors: /sensor/i, radiators: /radiator/i }[part], E = this.reel.size[k], sites = A.sites.filter((q) => q.n === part).map((q) => ({ p: q.p.clone(), r: 16 * E })); let l;
    if (part === 'engines') { const p = S.plumes.map((q) => A.g.worldToLocal(q.m.getWorldPosition(V()))); l = p.length ? [{ p: p.reduce((a, b) => a.add(b), V()).divideScalar(p.length).add(V(A.len * .03, 0, 0)), r: A.box.max.z * .55 }] : []; } else if (part === 'crew') l = A.u.marks?.bridge ? [{ p: V(...A.u.marks.bridge), r: 22 * E }] : []; else l = mods.filter((m) => kind?.test(m.name)).map((m) => ({ p: V().copy(m.p), r: Math.min(m.r * 1.8, A.box.max.z * .42) })).sort((a, b) => a.p.distanceTo(at) - b.p.distanceTo(at)).slice(0, part === 'guns' ? 2 : 1);
    if (!l.length) l = sites.slice(0, 1); const t = (this.now2 || 0) - .3; for (const q of l) { const r = Math.max(7 * E, Math.min(q.r * .7, 14 * E)); this.hole(A, this.skin(k, q.p, r * .5), r, t, true); }
  }
  // a module lies inside. The wound is seen on the skin: the nearest place of the hull, when p is deeper than `deep`
  skin(k, p, deep) { const P = this.reel.kin.hull[k].P; let v = Infinity, b = 0; for (let i = 0; i < P.length; i += 3) { const d = (P[i] - p.x) ** 2 + (P[i + 1] - p.y) ** 2 + (P[i + 2] - p.z) ** 2; if (d < v) { v = d; b = i; } } return v > deep * deep ? V(P[b], P[b + 1], P[b + 2]) : p; }
  // the plane along which ship k breaks: its normal and distance, in the ship's own axes. W0: the shot of the great gun, then along its line
  breaks(k, W0, L, seed) { const A = this.reel.ships[k], S = this.reel.kin.s[k], a = .5 + .6 * rnd(seed), n = S.star ? V(.12, Math.cos(a), Math.sin(a) * (rnd(seed + 1) < .5 ? -1 : 1)).normalize() : V(1, .3 * (rnd(seed) - .5), .3 * (rnd(seed + 1) - .5)).normalize(), at = W0?.hit ? A.g.worldToLocal(W0.hit.clone()) : null; if (W0) { const d = W0.dir.clone().normalize().applyQuaternion(A.g.quaternion.clone().invert()); if (Math.abs(n.dot(d)) > .85) n.set(0, d.z, -d.y).lengthSq() < .01 ? n.set(0, 1, 0) : 0; n.addScaledVector(d, -n.dot(d)).normalize(); } return { n, d: at ? n.dot(at) : L * .05 * (rnd(seed + 2) - .5) }; }
  // the death of a ship. age: seconds since it was beaten. What it looks like belongs to its maker (lock-ends.js)
  dies(k, age, dt) {
    const X = endOf(this.f.s[k].burns /* the maker whose fire it gets in the comparison of lock-compare.js */ || fleetOf(this.f.s[k].model)), A = this.reel.ships[k], S = this.reel.kin.s[k], { fx } = this.api, L = Math.max(A.len, A.box.max.y - A.box.min.y), E = L / 260, H = this.reel.kin.hull[k], count = H.P.length / 3, seed = k * 31 + 5, W = this.wear[k], spot = (j, o) => { const i = Math.floor(rnd(seed + j * 17) * count) * 3; return o.set(H.P[i], H.P[i + 1], H.P[i + 2]); }, split = this.last?.[k]?.what === 'great' && !this.flesh.is(k), z = age - (split ? DIES.split : DIES.breaks); let B = this.broken[k];
    const Q = (this.planes ??= {})[k] ??= this.breaks(k, split && this.last[k], L, seed); if (split) { /* steel, whoever built it: white hot, and it cools slowly. The glow reaches far in */ const q = sat(Math.max(0, z) / 3.4); W.u.uEdge.value.set(7.5 - 5 * q, 4.4 - 3.8 * q, 2 - 1.9 * q); W.wide(2.3); } else W.u.uEdge.value.set(...X.edge); { const y = Math.max(0, z), reach = this.flesh.is(k); W.ruin = z >= 0; W.u.uEmber.value.set(...X.ember).multiplyScalar(reach ? 1 : Math.exp(-y * 1.8)); W.u.uFire.value.set(...(split ? [1, .42, .12] : X.fire)).multiplyScalar(reach ? 1 : .1 + .9 * Math.exp(-y * .45)); } /* what glows on a wreck goes cold in some seconds, and dark metal stays */ if (X.seams && !split) W.seams([[Q.n, Q.d], ...[1.15, -1.3].map((a, i) => [V(Q.n.x, Q.n.y * Math.cos(a) - Q.n.z * Math.sin(a), Q.n.y * Math.sin(a) + Q.n.z * Math.cos(a)), (i ? -.10 : .13) * L])].filter((q, i) => age >= X.seams[i]), sat(age * 5) * (z < 0 ? .75 : .5 * Math.exp(-z / .6) + 2.5 * Math.exp(-z * 7)));
    if (z >= 0 && !B) { const { n } = Q; if (split && S.star) { /* the shot bends the frame of a star, and the point that takes it snaps. One on the side of the ship that keeps its place, never one that the break itself goes through */ const y = Math.abs(n.y) > Math.abs(n.z); this.lose(k, y ? 'guns' : 'engines', (y ? n.y : n.z) > 0 ? -1 : 1); } W.cut(3, n, Q.d, W.jag(split ? .55 : X.jag) /* ragged, and still flat enough that its decks are straight lines */); B = this.broken[k] = { n, piece: this.wear[k].piece(3), was: this.last?.[k] || this.blow(k), v: this.speed(k), f0: this.f.t }; this.flesh.halves(k, B); if (!this.calm2) this.quake = Math.max(this.quake || 0, k ? .012 : .02); for (const p of S.plumes) p.m.visible = false; }
    if (B) {
      B.c ??= A.g.position.clone().sub(this.base(Z)); /* the place of the blast: it does not move any more. The pieces do: the blast drives them apart, and the last hit throws them, the one that it struck more than the other */ B.q0 ??= A.g.quaternion.clone(); const n = V().copy(B.n).applyQuaternion(B.q0), c = V().copy(B.c).add(this.base(Z)), R = this.ruins[k] ??= this.halves(k, B, X, L, split);
      for (const [i, t] of R.at.entries()) if (z >= t && !R.later[i]) this.breaks2(k, R, i, L); /* one at a time, some pictures after its break: each takes a moment */ { const q = R.l.find((r) => (r.old = (r.old || 0) + 1) > 3 && !r.whole); if (q) { q.whole = true; W.join(q.piece); } } for (const r of R.l) this.stands(r, dt); A.g.updateMatrixWorld(true); for (const q of R.later) if (q && z - q.t < Math.max(2, X.pop?.life || 0)) this.pop(V().copy(q.p).add(this.base(Z)), q.n, z - q.t, E * 2.9, q.seed, true, X.pop);
      // the core: a flash, a shell of sparks, plates in all directions, and fire that stays between the two halves. Some makers have more than one
      const s1 = 1 /* also after the great gun: every ship dies in the full explosion */, d2 = V(n.y, -n.x, .4).normalize(), d1 = D.copy(n).negate().clone(); X.cores.forEach((C, i) => { const y = z - C.at - (split ? DIES.later : 0); if (y < 0 || y > (X.stays ?? 2.6) /* s that its fire burns */) return; const f = Math.exp(-y * 7) * s1 * C.flash, { sparks: q, plates: b, gas: g } = C; fx.glow(c, L * .5, C.glow, .5 * f); fx.glow(c, L * .1, WHITE, 6 * Math.exp(-y * 16) * C.flash); if (C.blast) { Object.assign(CORE, CORED, C.blast); CORE.d.copy(n).multiplyScalar(1.4); for (const [j, [al, ac, wait, big]] of (C.spots || ONE).entries()) { if (y < wait) continue; CORE.seed = seed + i * 3 + j * 5; const p = V(al * L, ac * L, 0).transformDirection(A.g.matrixWorld).multiplyScalar(Math.hypot(al, ac) * L).add(c); fx.vfx?.blasts?.now(p, L * .17 * C.size * big * s1, y - wait, CORE); if (C.spots) { const q = y - wait; fx.glow(p, L * .11 * big, C.glow, 1.6 * Math.exp(-q * 9)); fx.glow(p, L * .03 * big, WHITE, 8 * Math.exp(-q * 14), 3); } } } fx.vfx?.lamp?.(c, L * L * 9 * C.flash * Math.exp(-y * 4), ...C.lamp);
        for (const [j, d] of [[0, n], [1, d1], [2, d2]]) { const s2 = seed + i * 40; fx.sparks(c, d, y, { n: q.n, v: L * q.v, w: q.w * E, life: q.life, wide: 1.15, seed: s2 + j, gain: q.gain, c: q.c, tail: q.tail }); if (y < 6) fx.plates(c, d, y, { n: b.n, v: L * b.v, s: b.s * E, wide: 1.1, seed: s2 + 5 + j, hot: b.hot && j === 0 }); if (g) fx.gas(c, d, y, { n: 9, v: L * .2, s: L * .03, grow: L * .075, life: 2.4, seed: s2 + 9 + j, gain: g.gain, c: g.c }); } }); }
    // small blasts: first they run over the ship, faster and faster, and later they still come out of both halves
    // where vertex s of its hull is now, on whichever piece
    const at = (s) => { const p = spot(s, V()), h = this.holds(k, p); return h && { d: V(p.x, p.y, p.z).normalize().transformDirection(h.g.matrixWorld), p: p.applyMatrix4(h.g.matrixWorld), half: h.i }; };
    for (let j = 0; j < 14; j++) { const q = X.row(j, seed), a = q ? age - q[0] : -1; if (a < 0 || a > (X.pop?.life ?? 1.7)) continue; if (!B && j >= 6) continue; const o = (this.pops[k] ??= {})[j] ??= (() => { const w = at(j); return w ? { d: w.d, p: w.p.sub(this.base(Z)).clone() } : {}; })(); if (o.p) /* a blast stays where it began, and the ship breaks up around it */ this.pop(V().copy(o.p).add(this.base(Z)), o.d, a, E * q[1], seed + j, j % 3 === 0, X.pop); }
    X.more?.({ fx, st: this, k, age, z, L, E, seed, at, n: B ? V().copy(B.n).applyQuaternion(B.q0 || A.g.quaternion) : V().copy(Q.n).applyQuaternion(A.g.quaternion), c: B?.c ? V().copy(B.c).add(this.base(Z)) : A.g.position.clone(), cells: (j) => { const l = (this.cells ??= {})[k] ??= []; const e = l[j] ??= H.edge?.(A.box.max.x * (-.62 + 1.3 * j / 12), A.len * .02, .9, j % 2 ? .3 : -.3); if (!e) return null; const p = V(e.x, e.y, e.z), h = this.holds(k, p), m = h?.g.matrixWorld; if (!h) return null; return { d: V(0, .95, j % 2 ? .3 : -.3).transformDirection(m), p: p.applyMatrix4(m) }; } });
  }
  // the ship breaks in two: both halves with their own way. at: when each breaks once more. The Reach does not: its torn halves are as he wants them
  halves(k, B, X, L, split) {
    const A = this.reel.ships[k], S = this.reel.kin.s[k], W = this.wear[k], c = V().copy(B.c).add(this.base(Z)), q0 = B.q0, n = V().copy(B.n).applyQuaternion(q0), w = B.was.hit ? B.was.hit.clone().sub(c).dot(n) : 0, seed = k * 31 + 5, l = [[A.g, W.u, null, -1], [B.piece.G, B.piece.u, B.piece, 1]].map(([g, u, piece, x], i) => {
      const o = this.part(k, u, V().copy(B.n).multiplyScalar(x * L * .25)), T = this.throws(k, V().copy(n).multiplyScalar(x), V().copy(n).multiplyScalar(x * L * .25).add(c), L, .5, B.was), y = B.was.hit && w * x < 0 ? .35 : .8, mid = V(...o.c).applyQuaternion(q0);
      return { g, u, piece, i, ruin: new Ruin({ p: mid.clone().add(B.c).toArray(), q: q0.toArray(), mid: o.c, r: o.r, v: split ? [[0, 0, 0], V(...T.v).multiplyScalar(y * .6).add(B.v).addScaledVector(n, x * L * .12).toArray()] /* cut through: the halves glide apart, and the steel hangs between them */ : [V().copy(n).multiplyScalar(x * L * .26 * X.apart).toArray(), V(...T.v).multiplyScalar(y * .6).add(B.v).toArray()], w: T.axis.map((a) => a * Math.min(.55, T.spin * y)), seed: seed + i }) };
    }); W.trim(); return { l, later: [], at: this.flesh.is(k) ? [] : breaksAt(split, seed), planes: planes({ n: B.n.toArray(), d: W.u.uCut.value[3].w, star: S.star, L, box: A.box, seed }) };
  }
  // the middle and the size of what lies inside the cuts u
  part(k, u, or) { const o = middle(this.reel.kin.hull[k].P, u.uCut.value.filter((c) => c.w < 1e8).map((c) => [c.x, c.y, c.z, c.w])); return o.n > 8 ? o : { c: or.toArray(), r: this.reel.ships[k].len * .2, n: o.n }; }
  // half i breaks once more, with a blast of its own
  breaks2(k, R, i, L) {
    const W = this.wear[k], r = R.l[i], P1 = R.planes[i], n = V(...P1.n), q = r.g.quaternion, J = r.u.uJag.value[3], jag = Math.abs(J) || 4, seed = k * 31 + 90 + i * 7, was = r.ruin.mid; r.u.uCut.value[2].set(n.x, n.y, n.z, P1.d); r.u.uJag.value[2] = jag; r.u.uCold.value[2] = 0; r.u.uCuts.value = 1; const piece = W.piece(2, r.piece), a = this.part(k, r.u, V(...was)), b = this.part(k, piece.u, V(...was)), way = V().copy(n).applyQuaternion(q), at = V(...a.c).lerp(V(...b.c), .5).sub(V(...was)).applyQuaternion(q).add(V(...r.ruin.p)); W.trim(r.piece);
    const push = L * (.12 + .06 * rnd(seed)), side = (x, s) => V().copy(way).multiplyScalar(x * push).add(V(rnd(s) - .5, rnd(s + 1) - .5, rnd(s + 2) - .5).multiplyScalar(push * .7)); const p2 = V(...b.c).sub(V(...was)).applyQuaternion(q).add(V(...r.ruin.p)), turn = V().copy(way).cross(V(rnd(seed + 3) - .5, rnd(seed + 4) - .5, rnd(seed + 5) - .5)).normalize().multiplyScalar(.12 + .22 * rnd(seed + 6));
    R.l.push({ g: piece.G, u: piece.u, piece, i: r.i, ruin: new Ruin({ p: p2.toArray(), q: q.toArray(), mid: b.c, r: b.r, v: [V(...r.ruin.a).add(side(1, seed + 10)).toArray(), r.ruin.b], w: V(...r.ruin.w).add(turn).toArray(), seed: seed + 20 }) }); r.ruin.cut(a.c, a.r, side(-1, seed + 14).toArray()); r.ruin.w = V(...r.ruin.w).sub(turn).toArray(); R.later[i] = { t: R.at[i], p: at, n: way.clone(), seed };
  }
  // one piece in the picture. Ships that still fly, and the eye, have the way free
  stands({ g = null, piece = null, ruin }, dt) {
    const G = g || piece.G, { ships } = this.reel, o = this.base(X).clone(), l = []; ships.forEach((s, j) => { if (this.wrecks[j] == null && s.g.visible) l.push({ p: Y.copy(s.g.position).sub(o).toArray(), r: s.len * .55 }); }); if (this.eye1?.at) l.push({ p: Y.set(...(this.from1 || this.eye1.at)).sub(o).toArray(), r: RUIN.eye }); ruin.step(dt, l); G.quaternion.set(...ruin.q); G.position.set(...ruin.at()).add(o); G.updateMatrixWorld(true);
  }
  // the piece on which the place p of ship k lies now: { g, i }, or null when nothing is there. i: on this half, and p may lie right on the break
  holds(k, p, i = null) { const R = this.ruins[k], on = (u) => !u.uCut.value.some((c, j) => c.w < 1e8 && !(i != null && j === 3) && p.x * c.x + p.y * c.y + p.z * c.z > c.w); if (!R) return on(this.wear[k].u) ? { g: this.reel.ships[k].g, i: 0 } : null; return R.l.find((r) => (i == null || r.i === i) && on(r.u)) || null; }
  // a small blast on a hull that dies: a hard flash, torn fire with dark gas in it, sparks. No round puff
  pop(p, n, a, s, seed, bits, look = null) { const { fx } = this.api; if (a < .5) { const f = Math.exp(-a * 13); fx.glow(p, s * 22, look?.glow || [2.4, 1.2, .45], 3 * f); fx.glow(p, s * 8, WHITE, 11 * f, 3); } fx.sparks(p, n, a, { n: 40, v: 230 * s, w: .3 * s, life: 1.5, wide: .8, seed, ...(look?.spark ? { c: look.spark } : {}) }); Object.assign(POP, POPPED, look); POP.d.copy(n); POP.seed = seed; fx.vfx?.blasts?.now(p, 9 * s, a, POP); if (bits) fx.plates(p, n, a, { n: 12, v: 62 * s, s: 6 * s, wide: .7, seed: seed + 2, hot: !look?.spark /* only fire makes steel glow orange */ }); }
  // a hard push: the engines at the side that pushes burn long and bright, so that the hand sees what it did
  // a heavy ship: the push, and later a softer one from the other side that catches it
  push2(k, dir, t, k1 = 1) { const H = heave(this.f.s[k].len); this.kicks[k] = { k, dir: V(...dir), t: t + H.wait * .4, secs: H.secs * .75, hard: 1.15 * k1 }; this.kicks[`${k}b`] = { k, dir: V(...dir).negate(), t: t + H.wait + H.secs * 1.05, secs: H.secs * 1.5, hard: .42 * k1 }; }
  kick(k, { dir, t: t0, secs, hard }, t) {
    const a = t - t0; if (a < 0 || a > secs) return; const S = this.reel.kin.s[k], g = this.reel.ships[k].g, on = hard * sat(a * 16) * (1 - sat((a - secs * .55) / (secs * .45))) * (.88 + .12 * Math.sin(t * 71)); if (on < .02) return; const q = V(), d = V();
    for (const j of S.jets) { d.copy(j.d).transformDirection(g.matrixWorld); const w0 = -d.dot(dir); if (w0 >= .45) this.jet(k, q.copy(j.p).applyMatrix4(g.matrixWorld), d, on * w0, on); }
  }
  // the flame of one thruster: q its place, d where it blows
  jet(k, q, d, long, on) { const { fx } = this.api, S = this.reel.kin.s[k], c = this.cast[k].jet, l = S.tall * .6 * long, w = S.tall * .045; fx.line(q.x + d.x * l, q.y + d.y * l, q.z + d.z * l, q.x, q.y, q.z, w * 1.6, w * .5, c[0] * .8 * on, c[1] * .8 * on, c[2] * .8 * on, 0, 1); fx.line(q.x + d.x * l * .5, q.y + d.y * l * .5, q.z + d.z * l * .5, q.x, q.y, q.z, w * .35, w * .3, c[0] * 4 * on, c[1] * 4 * on, c[2] * 4 * on, 0, 1); fx.glow(q, S.tall * .07, c, 1.6 * on); }
  // W: the main drive burns with long, hot flames. S: the thrusters that blow ahead
  thrusts(t) {
    const F1 = this.fire1 || 0, S = this.reel.kin.s[0], A = this.reel.ships[0], m = A.g.matrixWorld, q = V(), d = V(), n = V(1, 0, 0).transformDirection(m), { fx } = this.api, c = this.cast[0].jet || [1.2, .9, .6], on = (1 - .85 * (S.dim || 0)) * (.9 + .1 * Math.sin(t * 61)); if (F1 > .03) for (const [i, p] of S.plumes.entries()) { p.m.scale.y *= 1 + THRUST.flame * F1; if (i > 7) continue; p.m.getWorldPosition(q); const k = F1 * on, l = S.tall * 1.15 * F1 * (.93 + .07 * Math.sin(t * 83 + i * 2)), w = S.tall * .06; fx.line(q.x - n.x * l, q.y - n.y * l, q.z - n.z * l, q.x, q.y, q.z, w * .5, w * 1.7, c[0] * .55 * k, c[1] * .55 * k, c[2] * .55 * k, 0, 1); fx.line(q.x - n.x * l * .55, q.y - n.y * l * .55, q.z - n.z * l * .55, q.x, q.y, q.z, w * .15, w * .55, c[0] * 2.6 * k, c[1] * 2.6 * k, c[2] * 2.6 * k, 0, 1); fx.glow(q, S.tall * .16 * F1, c, 1.1 * k); }
    if (F1 < -.05) { const k = -F1 * on, l = S.jets.filter((j) => j.d.x > .35); for (const p of S.plumes) p.m.scale.y *= 1 + .8 * F1; for (const j of l) this.jet(0, q.copy(j.p).applyMatrix4(m), d.copy(j.d).transformDirection(m), 1.5 * k, k); if (!l.length) for (const z of [-1, 1]) this.jet(0, q.set(A.box.max.x * .72, 0, z * A.box.max.z * .45).applyMatrix4(m), d.set(.9, 0, .42 * z).normalize().transformDirection(m), 1.5 * k, k); }
  }
  // the ship swings round the axis ax: at both ends those thrusters burn that push it that way (lock-line.js)
  swings(k, { ax, on }) { const S = this.reel.kin.s[k], A = this.reel.ships[k], q = V(), d = V(), o = A.g.position; for (const j of S.jets) { d.copy(j.d).transformDirection(A.g.matrixWorld); q.copy(j.p).applyMatrix4(A.g.matrixWorld); const w = torque([q.x - o.x, q.y - o.y, q.z - o.z], [d.x, d.y, d.z], [ax.x, ax.y, ax.z], A.len / 2); if (w > .3) this.jet(k, q, d, on * Math.min(1.2, w * 1.4), on); } }
  // dust and rocks that stand still in space, so that the way of the ship is seen (lock-near.js, lock-swarm.js)
  motes(f) { this.near1 ??= this.api.keep(new Near(this.api.scene, { few: this.soft })); const t = f.s[f.cur]; this.near1.draw(this.api.fx, { c: this.reel.ships[0].g.position.toArray(), L: f.me.long || f.me.len, v: f.me.v || [0, 0, 0], t: f.t, rate: f.rate, burn: this.calm2 ? 0 : Math.max(0, this.fire1 || 0) * THRUST.dust, eye: this.eye1?.at, aim: t && !t.gone ? f.at(f.cur) : null }); }
  // ---------- the shots
  hear(e) {
    if (this.siege?.hear(e)) return; /* missiles, and the shot of a siege ship */
    if (e.kind === 'shot') { const s = { ...e, id: this.nth = (this.nth || 0) + 1 }; if (e.k && !this.f.s[e.k].mate) { if (this.cast[e.k].hides) this.doors[e.k] = { x: 1, till: e.go + 1.6 }; const slow = e.what === 'slug' ? .14 : 0 /* s that a slug is seen on its way */; this.fires1(e.k).slice(0, e.small ? 2 : 9).forEach((o, i) => this.ready({ ...s, ...o, go: e.go + i * .05, land: e.land + slow + i * .05, loud: !i })); } else this.ready(s); }
    if (e.kind === 'realshot') { const what = e.gunKind === 'beam' || e.gunKind === 'laser' ? 'beam' : 'slug'; this.ready({ k: e.k, to: e.to, gun: e.tier >= 2 ? 'port' : 'light', what, j: e.idx || 0, realIdx: e.idx, go: e.go, land: e.land, off: [0, 0], id: this.nth = (this.nth || 0) + 1 }); }
    if (e.kind === 'turretoff') this.popTurret(e.k, e.p || [0, 0, 0], e.idx || 0);
    if (e.kind === 'armorbreach') this.popArmorBreach(e.k, e.p || [0, 0, 0], e.dir || [1, 0, 0], e.side);
    if (e.kind === 'modhurt') this.markModuleWound(e.k, e.p || [0, 0, 0], e.role, false);
    if (e.kind === 'modoff') this.popModuleDebris(e.k, e.p || [0, 0, 0], e.dir || [1, 0, 0], e.role, e.modId || 0);
    if (e.kind === 'reactorkill') this.flashReactorKill(e.k, e.p || [0, 0, 0]);
    if (e.kind === 'hit') { const s = !e.by && this.shots.find((q) => !q.k && q.to === e.k && !q.miss && !q.res && Math.abs(q.land - e.t) < .06); if (s) s.res = e; } if (e.kind === 'beaten' || e.kind === 'mate') ((this.last ??= {})[e.k] = this.blow(e.k, e.t), e.adrift ? this.adrift : this.wrecks)[e.k] = Math.max(e.t + this.late, this.f.frozen ? this.now2 || 0 : 0); if (e.kind === 'part') this.lose(e.k, e.part); if (e.kind === 'heavy') { this.heavy = 1; this.quake = e.k ? .008 : .022; } if (e.kind === 'chain') { if (this.run1) this.run1.chained = true; this.volley({ i: -1, ...e }); this.rain = new Rain(this, e); } if (e.kind === 'strike') { this.rain?.hit(e, this.sec); if (e.hits > 3) this.plain(e.k, true); } if (e.kind === 'slip') this.rain?.slip(this.sec); if (e.kind === 'dying') this.fall(e); if (['perfect', 'good', 'early', 'burn', 'jink', 'leaves', 'weaves', 'evades'].includes(e.kind) && e.dir) { const k = ['jink', 'leaves', 'weaves', 'evades'].includes(e.kind) ? e.k : 0; if (this.f.s[k].len >= HEAVY && e.kind !== 'burn' && e.kind !== 'weaves') this.push2(k, e.dir, e.t, { good: .7, early: .5 }[e.kind] || 1); else this.kicks[k] = { k, dir: V(...e.dir), t: e.t, secs: k ? .5 : e.kind === 'burn' ? 1 : .6, hard: k ? .7 : e.kind === 'early' ? .6 : 1 }; }
    if (e.kind === 'close') { this.took = false; this.spot1 = e.k; const A = this.reel.ships[e.k]; A.hits = A.hits.map((h) => Object.assign([h[0], h[1], h[2] - 5, h[3]], { n: h.n, keep: h.keep, bone: h.bone, crack: h.crack })); /* what glows there is cold by now */ } if (e.kind === 'lost') { this.wrecks[0] = e.t + this.late; this.quake = .02; } if (e.kind === 'aim') this.aim(e);
  }
  // Shot-off turret breaks apart into hull-matched tumbling barrels, armor plates, broken base ring, and a scorched well crater (shared geometries/materials, 8s lifetime)
  popTurret(k, localP, idx = 0) {
    const A = this.reel?.ships?.[k]; if (!A) return;
    const hit = this.blow(k), info = this.arms?.[k]?.pop(localP) || { pos: V(...localP).applyMatrix4(A.g.matrixWorld), norm: V(0, 1, 0).transformDirection(A.g.matrixWorld).normalize(), scale: Math.max(8, A.len * .014), barrels: 2 };
    const { pos, norm, barrels } = info, S = Math.max(8, Math.min(info.scale * 1.4, A.len * .0145)), seed = idx * 37 + k * 11 + 19;
    const pushDir = hit?.dir ? hit.dir.clone().normalize().multiplyScalar(.45).addScaledVector(norm, .88).normalize() : norm.clone();
    const tang1 = V(1, 0, 0).cross(norm); if (tang1.lengthSq() < 1e-4) tang1.set(0, 0, 1).cross(norm); tang1.normalize();
    const tang2 = V().crossVectors(norm, tang1).normalize();
    const sh = this._turShared ??= (() => {
      const mkShard = (pts, depth) => {
        const s = new THREE.Shape();
        pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
        s.closePath();
        return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .025, bevelSize: .02, bevelSegments: 1 });
      };
      return {
        bGeo: new THREE.CylinderGeometry(.065, .085, 1.85, 8),
        collarGeo: new THREE.BoxGeometry(.22, .36, .22),
        pGeo: mkShard([[-.42, -.28], [.12, -.34], [.44, -.06], [.26, .31], [-.18, .24], [-.46, .04]], .09),
        hGeo: mkShard([[-.48, -.32], [.34, -.26], [.50, .14], [.06, .38], [-.38, .22]], .22),
        rGeo: new THREE.TorusGeometry(.56, .095, 8, 18, Math.PI * 1.35),
        cGeo: new THREE.CylinderGeometry(.52, .62, .08, 10),
        bMat: new THREE.MeshStandardMaterial({ color: 0x262b33, metalness: .82, roughness: .36 }),
        pMat: new THREE.MeshStandardMaterial({ color: 0x7b838f, metalness: .52, roughness: .54, emissive: 0x2a0c03, emissiveIntensity: .26 }),
        rMat: new THREE.MeshStandardMaterial({ color: 0x454d58, metalness: .84, roughness: .34, emissive: 0x240902, emissiveIntensity: .22 }),
        cMat: new THREE.MeshStandardMaterial({ color: 0x151618, metalness: .4, roughness: .92, emissive: 0x521804, emissiveIntensity: .48 }),
      };
    })();
    const list = this.turretDebris ??= [];
    const crater = new THREE.Mesh(sh.cGeo, sh.cMat);
    crater.scale.setScalar(S * .82);
    crater.position.copy(pos).addScaledVector(norm, S * .05);
    crater.quaternion.setFromUnitVectors(V(0, 1, 0), norm);
    this.api.scene.add(crater);
    list.push({ mesh: crater, kind: 'crater', v: V(0, 0, 0), w: V(0, 0, 0), t0: this.now2 || 0, pos0: pos.clone(), norm: norm.clone(), S, seed });
    const spawn = (obj, kind, velScale, spinScale, ang, rad, lift, sOff) => {
      obj.scale.setScalar(S);
      const radial = tang1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(tang2, Math.sin(ang));
      obj.position.copy(pos).addScaledVector(norm, S * lift).addScaledVector(radial, S * rad);
      obj.rotation.set(rnd(seed + sOff) * 6, rnd(seed + sOff + 1) * 6, rnd(seed + sOff + 2) * 6);
      this.api.scene.add(obj);
      const v = pushDir.clone().multiplyScalar(.72).addScaledVector(radial, .68).normalize().multiplyScalar(S * velScale);
      const w = V(rnd(seed + sOff + 6) - .5, rnd(seed + sOff + 7) - .5, rnd(seed + sOff + 8) - .5).normalize().multiplyScalar(spinScale);
      list.push({ mesh: obj, kind, v, w, t0: this.now2 || 0, pos0: pos.clone(), norm: norm.clone(), S, seed: seed + sOff });
    };
    const nb = Math.min(3, Math.max(2, barrels));
    for (let i = 0; i < nb; i++) {
      const grp = new THREE.Group();
      grp.add(new THREE.Mesh(sh.bGeo, sh.bMat));
      const c1 = new THREE.Mesh(sh.collarGeo, sh.rMat); c1.position.y = -.45; grp.add(c1);
      const c2 = new THREE.Mesh(sh.collarGeo, sh.rMat); c2.position.y = .35; grp.add(c2);
      spawn(grp, 'barrel', 4.8 + i * .9, 3.0 + i, .3 + i * 2.4, .55, .45 + i * .15, i * 10);
    }
    spawn(new THREE.Mesh(sh.hGeo, sh.pMat), 'plate', 3.4, 2.6, 1.5, .45, .55, 35);
    for (let i = 0; i < 3; i++) spawn(new THREE.Mesh(sh.pGeo, sh.pMat), 'plate', 4.0 + i * .7, 3.8 + i, 2.6 + i * 1.9, .62, .35 + i * .12, 45 + i * 10);
    spawn(new THREE.Mesh(sh.rGeo, sh.rMat), 'ring', 2.4, 2.2, 4.9, .38, .32, 85);
  }
  clearTurretBits(disposeShared = false) {
    if (this.turretDebris) { for (const b of this.turretDebris) this.api?.scene?.remove(b.mesh); this.turretDebris = []; }
    if (disposeShared && this._turShared) {
      for (const x of Object.values(this._turShared)) x.dispose?.();
      this._turShared = null;
    }
  }
  stepTurretBits(t, dt) {
    const list = this.turretDebris; if (!list?.length) return;
    const { fx } = this.api;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i], a = t - b.t0;
      if (a > 8 || list.length > 48 && i < list.length - 48) { this.api.scene.remove(b.mesh); list.splice(i, 1); continue; }
      b.mesh.position.addScaledVector(b.v, dt);
      b.mesh.rotation.x += b.w.x * dt; b.mesh.rotation.y += b.w.y * dt; b.mesh.rotation.z += b.w.z * dt;
      if (b.kind === 'ring' && a < 1.8) {
        fx.glow(b.pos0, b.S * 2.4 * Math.exp(-a * 3), [2.5, 1.1, .35], 2.2 * Math.exp(-a * 3.5));
        fx.sparks(b.pos0, b.norm, a, { n: 28, v: b.S * 12, w: b.S * .06, life: 1.4, wide: .85, seed: b.seed });
      }
      if (a < 2.4 && b.kind !== 'barrel') fx.gas(b.mesh.position, b.norm, a % .9, { n: 2, v: b.S * 1.6, s: b.S * .35, grow: b.S * .8, life: 1.1, seed: b.seed, gain: .25 * (1 - a / 2.4) });
    }
  }
  // Side-armor breach: cuts a permanent glowing scar on that hull face and animates hot armor shards along the hit force
  popArmorBreach(k, localP, localDir, side) {
    const A = this.reel?.ships?.[k]; if (!A || !A.g.visible) return;
    const E = this.reel.size[k] || 1, tl = this.now2 || 0;
    const pLoc = this.skin(k, V(...localP), 8 * E);
    const outLoc = V(-localDir[0], -localDir[1], -localDir[2]); if (outLoc.lengthSq() < 1e-4) outLoc.set(0, 1, 0); outLoc.normalize();
    const r = Math.max(9 * E, Math.min(20 * E, A.len * .045));
    this.hole(A, pLoc, r, tl - .15, true, outLoc.clone().applyQuaternion(A.g.quaternion).normalize());
    (this.breaches ??= []).push({ k, pLoc, outLoc, r, E, t0: tl, seed: (k + 1) * 41 + (side?.charCodeAt(0) || 7) });
    if (this.breaches.length > 12) this.breaches.shift();
  }
  // Damaged or destroyed real module leaves a persistent sparking/smoking wound right at its hull position
  markModuleWound(k, localP, role, dead) {
    const A = this.reel?.ships?.[k]; if (!A || !A.g.visible) return;
    const E = this.reel.size[k] || 1, tl = this.now2 || 0;
    const pLoc = this.skin(k, V(...localP), 6 * E);
    const r = Math.max(7 * E, Math.min((dead ? 17 : 12) * E, A.len * (dead ? .042 : .030)));
    this.hole(A, pLoc, r, tl - .2, true);
    const list = (this.modWounds ??= {})[k] ??= [];
    const existing = list.find((w) => w.p.distanceTo(pLoc) < r * .8);
    if (existing) { existing.dead = existing.dead || dead; existing.t0 = tl; }
    else list.push({ p: pLoc.clone(), r, role, dead, t0: tl, seed: k * 29 + list.length * 17 + 7 });
    if (list.length > 8) list.shift();
  }
  // Destroyed real module ejects hull-matched tumbling debris pieces with the hit impulse + permanent dark sparking wound
  popModuleDebris(k, localP, localDir, role, modId = 0) {
    this.markModuleWound(k, localP, role, true);
    const A = this.reel?.ships?.[k]; if (!A || !A.g.visible) return;
    const E = this.reel.size[k] || 1, S = Math.max(7, Math.min(18 * E, A.len * .022));
    const pLoc = this.skin(k, V(...localP), 6 * E);
    const pos = pLoc.clone().applyMatrix4(A.g.matrixWorld);
    const norm = V(-localDir[0], -localDir[1], -localDir[2]); if (norm.lengthSq() < 1e-4) norm.set(0, 1, 0);
    norm.applyQuaternion(A.g.quaternion).normalize();
    const hit = this.blow(k);
    const pushDir = hit?.dir ? hit.dir.clone().normalize().multiplyScalar(.55).addScaledVector(norm, .82).normalize() : norm.clone();
    const tang1 = V(1, 0, 0).cross(norm); if (tang1.lengthSq() < 1e-4) tang1.set(0, 0, 1).cross(norm); tang1.normalize();
    const tang2 = V().crossVectors(norm, tang1).normalize();
    const sh = this._turShared ??= (() => {
      const mkShard = (pts, depth) => {
        const s = new THREE.Shape();
        pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
        s.closePath();
        return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .025, bevelSize: .02, bevelSegments: 1 });
      };
      return {
        bGeo: new THREE.CylinderGeometry(.065, .085, 1.85, 8),
        collarGeo: new THREE.BoxGeometry(.22, .36, .22),
        pGeo: mkShard([[-.42, -.28], [.12, -.34], [.44, -.06], [.26, .31], [-.18, .24], [-.46, .04]], .09),
        hGeo: mkShard([[-.48, -.32], [.34, -.26], [.50, .14], [.06, .38], [-.38, .22]], .22),
        rGeo: new THREE.TorusGeometry(.56, .095, 8, 18, Math.PI * 1.35),
        cGeo: new THREE.CylinderGeometry(.52, .62, .08, 10),
        bMat: new THREE.MeshStandardMaterial({ color: 0x262b33, metalness: .82, roughness: .36 }),
        pMat: new THREE.MeshStandardMaterial({ color: 0x7b838f, metalness: .52, roughness: .54, emissive: 0x2a0c03, emissiveIntensity: .26 }),
        rMat: new THREE.MeshStandardMaterial({ color: 0x454d58, metalness: .84, roughness: .34, emissive: 0x240902, emissiveIntensity: .22 }),
        cMat: new THREE.MeshStandardMaterial({ color: 0x151618, metalness: .4, roughness: .92, emissive: 0x521804, emissiveIntensity: .48 }),
      };
    })();
    const list = this.turretDebris ??= [];
    const seed = (modId + 1) * 43 + k * 19 + 11;
    const spawn = (obj, kind, velScale, spinScale, ang, rad, lift, sOff) => {
      obj.scale.setScalar(S);
      const radial = tang1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(tang2, Math.sin(ang));
      obj.position.copy(pos).addScaledVector(norm, S * lift).addScaledVector(radial, S * rad);
      obj.rotation.set(rnd(seed + sOff) * 6, rnd(seed + sOff + 1) * 6, rnd(seed + sOff + 2) * 6);
      this.api.scene.add(obj);
      const v = pushDir.clone().multiplyScalar(.76).addScaledVector(radial, .64).normalize().multiplyScalar(S * velScale);
      const w = V(rnd(seed + sOff + 6) - .5, rnd(seed + sOff + 7) - .5, rnd(seed + sOff + 8) - .5).normalize().multiplyScalar(spinScale);
      list.push({ mesh: obj, kind, v, w, t0: this.now2 || 0, pos0: pos.clone(), norm: norm.clone(), S, seed: seed + sOff });
    };
    spawn(new THREE.Mesh(sh.hGeo, sh.pMat), 'plate', 4.2, 3.1, .6, .4, .45, 5);
    spawn(new THREE.Mesh(sh.pGeo, sh.pMat), 'plate', 4.9, 3.8, 2.3, .55, .38, 15);
    spawn(new THREE.Mesh(sh.rGeo, sh.rMat), 'ring', 3.1, 2.5, 4.1, .35, .35, 25);
    if (role === 'guns' || role === 'radiators' || role === 'engines') {
      spawn(new THREE.Mesh(sh.bGeo, sh.bMat), 'barrel', 5.2, 3.4, 5.4, .5, .42, 35);
    }
  }
  flashReactorKill(k, localP) {
    const A = this.reel?.ships?.[k]; if (!A) return;
    (this.reactorFlashes ??= []).push({ k, p: V(...localP), t0: this.now2 || 0, L: A.len || 400 });
  }
  stepModuleWounds(t) {
    const { fx } = this.api; if (!fx) return;
    if (this.breaches?.length) {
      for (let i = this.breaches.length - 1; i >= 0; i--) {
        const b = this.breaches[i], a = t - b.t0;
        if (a > 1.6) { this.breaches.splice(i, 1); continue; }
        const A = this.reel?.ships?.[b.k]; if (!A || !A.g.visible) continue;
        const pw = X.copy(b.pLoc).applyMatrix4(A.g.matrixWorld);
        const ow = D.copy(b.outLoc).applyQuaternion(A.g.quaternion).normalize();
        const k1 = Math.exp(-a * 2.4);
        fx.glow(pw, b.r * (1.8 + .5 * a), [2.6, 1.15, .3], 1.6 * k1);
        fx.plates(pw, ow, a, { n: 14, v: Math.max(60, A.len * .22), s: 3.2 * b.E, wide: .75, seed: b.seed, hot: true });
        fx.sparks(pw, ow, a, { n: 28, v: Math.max(90, A.len * .30), w: .24 * b.E, life: 1.2, wide: .85, seed: b.seed + 12 });
      }
    }
    if (this.modWounds) {
      for (const [ks, list] of Object.entries(this.modWounds)) {
        const k = +ks, A = this.reel?.ships?.[k];
        if (!A || !A.g.visible || this.wrecks[k] != null) continue;
        const m = A.g.matrixWorld, S = this.reel.kin.s[k], wDir = Y.copy(S.wind || V(-1, 0, 0));
        if (wDir.lengthSq() < 1e-6) wDir.set(-1, 0, 0); wDir.normalize();
        for (const w of list) {
          if (this.cutOff(k, w.p)) continue;
          const pw = X.copy(w.p).applyMatrix4(m);
          const cyc = (t * (w.dead ? 2.4 : 1.3) + w.seed * .13) % 1;
          if (w.dead) {
            if (cyc < .26) {
              const a = cyc / .26;
              fx.glow(pw, w.r * 1.4, [1.4, 1.8, 2.8], (1 - a) * .9);
              fx.sparks(pw, wDir, a * .45, { n: 10, v: w.r * 5, w: w.r * .045, life: .45, wide: .95, seed: w.seed + Math.floor(t * 2.4) });
            }
            this.smoke.put(pw, D.copy(wDir).multiplyScalar(w.r * 3.4), w.r * .45, { hot: .18, k: .85, seed: w.seed });
          } else {
            if (cyc < .18) fx.glow(pw, w.r * 1.1, [2.6, 1.1, .28], (1 - cyc / .18) * .65);
            this.smoke.put(pw, D.copy(wDir).multiplyScalar(w.r * 2.2), w.r * .32, { hot: .45, k: .48, seed: w.seed });
          }
        }
      }
    }
    // Show glowing blue-white reactor cavity on any ship whose shield is down and side armor is breached
    if (this.f?.s) {
      for (let k = 0; k < this.f.s.length; k++) {
        const s = this.f.s[k], A = this.reel?.ships?.[k];
        if (!s || s.gone || !A || !A.g.visible || !s.modSys || this.wrecks[k] != null) continue;
        const breached = Object.values(s.modSys.armor || {}).some((a) => a.breached);
        const shDown = s.walls ? Object.values(s.walls).some((v) => v <= .5) : (s.layers === 2 ? (s.inner <= .5 && s.outer <= .5) : s.sh <= .5);
        if (breached && shDown) {
          const rct = s.modSys.mods.find((m) => m.role === 'reactor');
          if (rct) {
            const pLoc = this.skin(k, V(...rct.p), 8 * (this.reel.size[k] || 1));
            const pw = X.copy(pLoc).applyMatrix4(A.g.matrixWorld);
            const pulse = .65 + .35 * Math.sin(t * 9 + k);
            fx.glow(pw, Math.max(12, A.len * .045), [.75, 1.55, 2.8], .95 * pulse);
          }
        }
      }
    }
    if (this.reactorFlashes?.length) {
      for (let i = this.reactorFlashes.length - 1; i >= 0; i--) {
        const f = this.reactorFlashes[i], a = t - f.t0;
        if (a > 1.4) { this.reactorFlashes.splice(i, 1); continue; }
        const A = this.reel?.ships?.[f.k]; if (!A) continue;
        const pw = X.copy(f.p).applyMatrix4(A.g.matrixWorld);
        const k1 = Math.exp(-a * 3.5);
        fx.glow(pw, f.L * (.14 + .28 * a), [.7, 1.4, 2.8], 3.2 * k1);
        fx.glow(pw, f.L * .07, WHITE, 7.5 * Math.exp(-a * 8));
      }
    }
  }
  // 'all': what an enemy fires with. A star that is ours fires from its points too, a broadside from the one at that side
  mouth(s) {
    const a = this.arms?.[s.k], F = this.reel.ships[s.to];
    if (s.realIdx != null && a) { const rm = a.muzzleOf(s.realIdx, this.f?.s?.[s.k]?.real); if (rm) return rm; }
    if (a && F && s.tip == null) { const g = s.gun === 'all' ? this.slot(s.k) : GUN[s.gun] || 'light1', key = `${g}${s.j || 0}`, H = this.held[s.k], to = s.p ? this.goal(s, V()) : F.g.position, p = s.pick = s.a && s.what === 'slug' && s.pick || a.pick(BARREL[g], s.j || 0, to, s.pick || H[key]); /* the flash stays at the barrel that fired */ if (p) { H[key] = p; return { ...a.aims(p, to), pick: p }; } }
    const star = this.reel.kin.s[s.k].star, j = s.j || 0, tip = s.tip ?? (star && s.gun !== 'lance' && s.gun !== 'all' ? { port: 3, star: 1, beam: j % 2 * 2 }[s.gun] ?? j % 4 : undefined); return this.reel.mouth(s.k, { k: s.k, to: s.to, gun: s.gun === 'all' ? this.slot(s.k) : GUN[s.gun] || 'light1', tip }, j); }
  slot(k) { return FLEETS[this.cast[k].f].arms === 'slug' ? 'slug2' : 'light1'; }
  // from where a shot leaves, and where it goes in: a place on the hull that the shooter sees
  ready(s) {
    const { ships, size, kin, shell } = this.reel, A = ships[s.k], F = ships[s.to]; if (!F) return; s.seed = s.id * 13 + (s.tip || 0) * 5; const m = s.what === 'missile' ? null : this.mouth(s); const c = m ? null : this.arms?.[s.k]?.cell(this.cells4 = (this.cells4 || 0) + 1, F.g.position); s.a = m ? m.muzzle.clone() : c ? c.p : A.g.position.clone(); s.dir = m ? m.dir.clone() : c ? c.d : V(0, 1, 0).applyQuaternion(A.g.quaternion); const d = X.copy(F.g.position).sub(s.a).normalize(), r = Y.crossVectors(d, V(0, 1, 0)).normalize(), u = Z.crossVectors(r, d), [ox, oy] = s.off || [rnd(s.seed) - .5, rnd(s.seed + 1) - .5], w = Math.max(F.len, F.box.max.y - F.box.min.y) * (s.miss ? .62 : .26), p = F.g.position.clone().addScaledVector(r, ox * w).addScaledVector(u, oy * w);
    if (s.was) s.p = V(...s.was).addScaledVector(r, (rnd(s.seed) - .5) * F.len * .04).addScaledVector(u, (rnd(s.seed + 1) - .5) * F.len * .03); /* it goes where the ship was when it broke away */ else if (s.miss) s.p = p.sub(F.g.position); else { const q = kin.hull[s.to].find(s.a, p); s.n = q.n.clone(); s.p = F.g.worldToLocal(q.p.clone()); s.meet = shell[s.to].meet(s.a, q.p); s.meet.p = F.g.worldToLocal(s.meet.p.clone()); } if (m?.pick) { /* where it goes in is known now: from close by that is not the middle of the ship, and the barrel must be free for it too */ s.a = null; const m1 = this.mouth(s); s.a = m1.muzzle.clone(); s.dir = m1.dir.clone(); } s.S = size[s.k]; s.E = size[s.to]; this.shots.push(s);
  }
  // where shot s goes now. held: the shield took it
  goal(s, o) { const F = this.reel.ships[s.to]; if (s.was) return this.base(o).add(s.p); if (s.miss) return o.copy(F.g.position).add(s.p); return o.copy(s.kept ? s.meet.p : s.p).applyMatrix4(F.g.matrixWorld); }
  shade(k) { return FLEETS[this.cast[k].f].light.shade; } beamColor(k, to = 0) { return k && !to && !this.f.s[k].mate ? THEIRS /* only what comes at the player is red */ : FLEETS[this.cast[k].f].light.beam; } // what lights up when a shield takes a shot, and the colour of a beam
  shot(s, t) {
    const { fx } = this.api, a = t - s.go, z = t - s.land, { ships, kin } = this.reel, F = ships[s.to], f = this.f, { S, E } = s; if (a < 0) return; if (!s.felt && z >= 0) { s.felt = true; s.kept = !s.miss && (s.k && s.held != null ? !!s.held : (s.res ? (s.res.kept != null ? !!s.res.kept : s.res.held > s.res.bite * .4) : f.s[s.to].sh > 1)); if (s.kept) kin.struck(s.to, s.meet.e, s.k ? .9 : s.gun === 'lance' ? 1.2 : .7, s.what === 'beam'); else if (!s.miss && s.what !== 'light') { const bn = s.bone ?? s.res?.bone; this.hole(F, s.p, this.wide(s.to, s.k ? s.lost : s.res?.lost), t + this.late, false, s.n, bn != null ? (bn >= 2 ? 1 : .5) : null); } if (s.k && s.loud && !s.to) this.quake = s.miss ? .004 : .011; }
    if (s.what === 'beam') return this.beam(s, a); this.goal(s, X); D.copy(X).sub(s.a); const far = D.length(), run = Math.max(.05, s.land - s.go), c = this.shade(s.to); D.divideScalar(far || 1); if (s.what === 'missile') return this.missile(s, t, a, z);
    if (s.what === 'light') { if (a < .8) { const g = this.mouth(s); burst(fx, g, X, a, sat(a * 8) * (1 - sat((a - .6) * 5)), { n: 40, rate: 40, v: far / run, wide: .01, w: .5 * S, f: 7 * S }); } if (z > 0 && z < .7 && !s.miss) for (let j = 0; j < 4; j++) { const b = z - j * .09; if (b < 0) continue; Y.set((rnd(s.seed + j) - .5) * 26, (rnd(s.seed + j + 3) - .5) * 12, (rnd(s.seed + j + 5) - .5) * 26).multiplyScalar(E).add(X); if (s.kept) fx.glow(Y, 24 * E, c, 2 * Math.exp(-b * 8)); else fx.strike(Y, s.n, b, 5 * E, s.seed + j); } return; }
    if (a < 1.6) { const g = this.mouth(s); fx.muzzle(g.muzzle, g.dir, a, (s.gun === 'lance' ? 8 : 4) * S); } const v = far / run; if (s.k && !s.to && !f.s[s.k].mate && a < .4) { const x = Math.min(far, a * v), k = Math.exp(-a * 9); fx.line(s.a.x, s.a.y, s.a.z, s.a.x + D.x * x, s.a.y + D.y * x, s.a.z + D.z * x, .5 * S, 2.6 * S, THEIRS[0] * k, THEIRS[1] * .7 * k, THEIRS[2] * .7 * k, 0, 0); } /* its way glows red for a moment: it came at you */ if (a < run) fx.slug(s.a, D, a, v, far, 1.7 * (WIDE[s.gun] || 1) * S, 2.4); else if (s.miss) fx.slug(s.a, D, a, v, far + 7000, 1.5 * S, 1.4);
    if (z > 0 && !s.miss) { const n = Y.copy(D).negate(), big = s.gun === 'lance' ? 1.35 : .9; if (s.kept) { fx.glow(X, 40 * E * big, c, 2.4 * Math.exp(-z * 6)); fx.sparks(X, n, z, { n: 40, v: 130 * E, w: .35 * E, life: .9, wide: .9, seed: s.seed, c: [1.2, 1.2, 1.5] }); } else { fx.strike(X, n, z, 15 * E * big, s.seed); bang(fx, X, n, z - .05, .85 * E * big, s.seed + 4); } }
  }
  beam(s, a) {
    const { fx } = this.api, LIFE = s.k ? .5 : .55; if (a > LIFE + .5) return; const on = sat(a * 14) * (1 - sat((a - LIFE) * 6)), g = this.mouth(s), c = this.beamColor(s.k, s.to), { S, E } = s; this.goal(s, X); D.copy(X).sub(g.muzzle).normalize(); if (s.miss) X.addScaledVector(D, 5000); if (on > 0) { const w = (s.k ? 1.1 : 1.3) * S; fx.ray(g.muzzle, X, w * 3, c, .2 * on); fx.ray(g.muzzle, X, w, c, 1.6 * on); fx.ray(g.muzzle, X, w * .4, WHITE, 1.9 * on); fx.glow(g.muzzle, 24 * S, c, .8 * on); } if (s.miss) return; if (s.kept) fx.glow(X, 15 * E, this.shade(s.to), .7 * on); else fx.boil(X, Y.copy(D).negate(), a, a, 13 * E * (s.k ? .7 : 1), .8 * on, s.seed);
  }
  missile(s, t, a, z) {
    const { fx } = this.api, { S, E } = s, at = (x, o) => { const q = sat(x), c = q * q * .75 + q * .25; o.copy(s.a).lerp(this.goal(s, Z), c); const b = Math.sin(Math.PI * Math.min(1, q * 1.02)); return o.addScaledVector(s.dir, b * 240 * S * (.4 + .4 * rnd(s.seed))).add(D.set(rnd(s.seed + 1) - .5, 0, rnd(s.seed + 2) - .5).multiplyScalar(b * 420 * S)); }, run = s.land - s.go; if (z > 0) { if (s.miss) return; this.goal(s, X); if (s.type === 'pulse' || s.type === 'disruptor' || s.type === 'breaker') { if (z < 1.1) { const k = s.type !== 'disruptor' ? [.7, 1.1, 2.2] : [1.15, .8, 2.5], r = s.type !== 'disruptor' ? (.3 + z * 2.2) * (s.type === 'breaker' ? 1.5 : 1) : .4 + z * 1.1; fx.glow(X, 90 * E * r, k, 1.1 * Math.exp(-z * 3.2)); fx.glow(X, 16 * E, WHITE, 2.4 * Math.exp(-z * 9)); } return; } if (z < 1.6) bang(fx, X, Y.copy(D.copy(s.a).sub(X)).normalize(), z, (s.type === 'torpedo' ? 2.1 : .7) * E, s.seed); return; } const P = V(), Q = V(); at(a / run, P); at(a / run + .01, Q); D.copy(Q).sub(P).normalize(); const d = D.clone(); const [big, hue] = KINDS[s.type] || KINDS.salvo; this.pack.put(P, d, s.n || s.j, big * S); flame(fx, P, d, big * S, .95, hue); for (let m = 0; m < 7; m++) { at(a / run - m * .012, P); at(a / run - (m + 1) * .012, Q); const f = (1 - m / 7) ** 2 * .25; if (a / run > (m + 1) * .012) fx.line(Q.x, Q.y, Q.z, P.x, P.y, P.z, (1.6 + m * .5) * S, (1.6 + m * .4) * S, f * 1.2, f * .85, f * .6, f * .35); }
  }
  // ---------- the perfect shot (lock-shot.js): the player picks the place, the eye rides in with the shots. The page moves its clock
  aim(e) {
    const { ships, size } = this.reel, F = ships[e.k], me = ships[0], a = V(); e.guns.forEach((g) => a.add(this.mouth({ k: 0, to: e.k, gun: g.id }).muzzle)); a.divideScalar(Math.max(1, e.guns.length)); this.spot1 = e.k; this.took = true; F.hits = F.hits.map((h) => Object.assign([h[0], h[1], h[2] - 5, h[3]], { n: h.n, keep: h.keep, bone: h.bone }));
    const L = Math.max(F.len, F.box.max.y - F.box.min.y), d = V().copy(a).sub(F.g.position), R = d.length(); d.normalize(); const r = V().crossVectors(d, V(0, 1, 0)).normalize(), u = V().crossVectors(r, d); this.take = new Take({ brief: e.brief, chain: e.chain, great: !!e.great, R, L, own: me.len / 2, still: this.calm2 }); this.run1 = { k: e.k, great: !!e.great, spares: !!e.spares, guns: e.guns, a, d, r, u, L, R, E: size[e.k], S: size[0], spot: null, l: [], sr: 1, su: 1 };
    this.sides(e.k); if (e.brief || e.chain || e.great) this.run1.spot = this.site(e.part); if (e.great) { this.great.start(e); this.take.turns(e.wait = this.great.turns(me)); }
  }
  // the side of the line on which no other ship stands in the way
  sides(k0) {
    const { ships } = this.reel, F = ships[k0], free = (sr, su) => { let near = 1e9; for (let i = 0; i <= 8; i++) { const x = this.stand(X, mix(this.take.near, this.take.far, i / 8), F.g.position, sr, su); ships.forEach((s, k) => { if (k && k !== k0 && s.g.visible) near = Math.min(near, x.distanceTo(s.g.position) - .6 * Math.max(s.len, s.box.max.y * 2) - 40); }); } return near; }; let best = -1e9; for (const [sr, su] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const n = Math.min(60, free(sr, su)) - (sr < 0 ? 8 : 0) - (su < 0 ? 16 : 0); if (n > best) { best = n; this.run1.sr = sr; this.run1.su = su; } }
  }
  // the eye goes to a ship that dies. The page moves its clock
  fall(e) { const { ships, size } = this.reel, F = ships[e.k], me = ships[0], a = me.g.position.clone(), L = Math.max(F.len, F.box.max.y - F.box.min.y), d = a.clone().sub(F.g.position), R = d.length(); d.normalize(); const r = V().crossVectors(d, V(0, 1, 0)).normalize(), u = V().crossVectors(r, d); this.spot1 = e.k; this.took = true; this.take = new Take({ death: true, R, L, own: me.len / 2 }); this.run1 = { k: e.k, guns: [], a, d, r, u, L, R, E: size[e.k], S: size[0], spot: null, l: [], sr: 1, su: 1 }; this.sides(e.k); }
  stand(o, far, at, sr = this.run1.sr, su = this.run1.su) { const q = this.run1; return o.copy(at).addScaledVector(q.d, far).addScaledVector(q.r, q.L * TAKE.side * sr * (q.great ? 2.3 : 1) /* more from the side: the line goes through the ship before the eye */).addScaledVector(q.u, q.L * TAKE.up * su); }
  // the eye of the shot, mixed with the eye of the fight
  ride(from, at, me, fov) { const q = this.run1, K = this.take, F = this.reel.ships[q.k], z = this.zoom, k = K.picks ? 0 : K.still ? 1 : K.phase === 'ride' ? ease(K.q / .35) : 1, c = Y.copy(F.g.position); if (q.spot && !K.death) c.lerp(Z.copy(q.spot.p).applyMatrix4(F.g.matrixWorld), k * (K.linked ? K.phase === 'chain' ? mix(1, .55, ease(K.t / .7)) : mix(.55, .1, ease((K.age - K.linked) / .8)) : K.grand ? mix(1, .3, ease(K.t / .8)) : 1)); const eye = this.stand(D, K.reach, c); X.copy(at).sub(from).normalize(); from.lerp(eye, z); const to = V().copy(c).sub(from).normalize(); at.copy(from).addScaledVector(X.lerp(to, Math.min(1, z * 1.35)).normalize(), 1000); this.api.cam.fov = mix(fov, 44, z); void me; }
  // a place on the hull that the guns see, near the point p of the space
  seen(p) { const q = this.run1, F = this.reel.ships[q.k], h = this.reel.kin.hull[q.k].find(q.a.clone(), p.clone()); if (h.miss) return null; const o = F.g.worldToLocal(h.p.clone()); return { p: o, n: h.n.clone(), part: partOf(F, o, this.reel.kin.s[q.k].star) }; }
  site(part, only = null) { const q = this.run1, F = this.reel.ships[q.k]; let best = null; for (const [i, o] of F.sites.entries()) if (o.n === part && (!only || only.i === i)) { const s = this.seen(F.g.localToWorld(o.p.clone())); if (s && (!best || s.part === part && best.part !== part)) best = s; } best ??= this.seen(F.g.position) || { p: V(), n: q.d.clone() }; return { ...best, part }; }
  // what the cursor is on. Beside the ship: the first place on the way to its middle
  pick(x, y) { const q = this.run1; if (!q) return null; const n = this.names().filter((o) => o.front).map((o) => ({ ...o, d: Math.hypot(o.x - x, o.y - y) })).sort((a, z) => a.d - z.d)[0]; if (n?.d < 16 * this.H / 810) return this.site(n.n, n); /* on a name: that part */ const c = this.cam, F = this.reel.ships[q.k], m = this.see(F.g.position.toArray()), far = c.position.distanceTo(F.g.position), hull = this.reel.kin.hull[q.k]; for (let i = 0; i < 16; i++) { const k = i / 15, d = V(mix(x, m.x, k) / this.W * 2 - 1, 1 - mix(y, m.y, k) / this.H * 2, .5).unproject(c).sub(c.position).normalize(), h = hull.find(c.position.clone(), c.position.clone().addScaledVector(d, far)); if (h.miss) continue; const w = h.p.clone().sub(c.position); if (w.addScaledVector(d, -w.dot(d)).length() > q.L * .04) continue; const s = this.seen(h.p); if (s) return s; } return this.site('sensors'); }
  // the names of the parts, where they are on the screen
  names(k = this.run1.k) { const F = this.reel.ships[k]; return F.sites.map((o, i) => ({ n: o.n, i, ...this.see(F.g.localToWorld(o.p.clone()).toArray()) })); }
  // the shots leave: from the true mouths of the guns, all to one place
  launch(spot) { const q = this.run1; q.spot = spot || q.spot || this.site('sensors'); q.l = []; for (const g of q.guns) for (let j = 0; j < g.n; j++) { const m = this.mouth({ k: 0, to: q.k, gun: g.id, j }), i = q.l.length; q.l.push({ what: g.what, id: g.id, a: m.muzzle.clone(), dir: m.dir.clone(), j, p: this.beside(q.spot, i), wing: V().copy(q.r).multiplyScalar(Math.cos(i * 2.4)).addScaledVector(q.u, Math.sin(i * 2.4)) }); } }
  // each shot has its own hole, close to the place that was picked
  beside(spot, i) { if (!i) return spot.p.clone(); const q = this.run1, F = this.reel.ships[q.k], a = i * 2.4, r = q.L * (.03 + .008 * i), star = this.reel.kin.s[q.k].star, s = this.seen(star ? F.g.localToWorld(V(spot.p.x, spot.p.y + Math.cos(a) * r, spot.p.z + Math.sin(a) * r)) : F.g.localToWorld(spot.p.clone()).addScaledVector(q.r, Math.cos(a) * r).addScaledVector(q.u, Math.sin(a) * r * .5)); return s && s.p.distanceTo(spot.p) < q.L * .1 ? s.p : spot.p.clone(); }
  // they are in: fire and torn plates at that place, and a scar that stays
  lands(lost = .1) { const q = this.run1; if (!q?.spot) return; if (q.great) this.great.fired(); const F = this.reel.ships[q.k], t = this.now2 - .7 /* no longer white */, r = this.wide(q.k, lost) * (q.great ? 1.6 : 1); for (const s of q.l.slice(1, 5)) this.hole(F, s.p, r * .55, t, false, q.spot.n); this.hole(F, q.spot.p, r, t, false, q.spot.n); this.blows.push({ ...q, E: q.E * (q.great ? 2.2 : 1), t: this.now2 }); if (!this.calm2) this.quake = q.great ? KICK.shake : .012; }
  // the shot that starts a chain: all its guns, at the place that lies in front. What each click then throws: lock-rain.js
  volley(e) { const q = this.run1; if (!q?.spot || !q.guns.length) return; const l = []; for (const g of q.guns) for (let j = 0; j < g.n; j++) { const m = this.mouth({ k: 0, to: q.k, gun: g.id, j }); l.push({ what: g.what, id: g.id, a: m.muzzle.clone(), p: this.beside(q.spot, l.length) }); } this.volleys.push({ ...q, spot: q.spot, l, lost: e.lost, t: this.sec }); }
  pushed(x) { if (!this.calm2) this.quake = Math.max(this.quake || 0, x); }
  volleyed() {
    const { fx } = this.api, F = this.reel.ships[this.run1.k], m = F.g.matrixWorld, eye = this.cam.position; for (const v of this.volleys) {
      const x = (this.sec - v.t) / CHAIN.lands; if (x < 1) { for (const [i, s] of v.l.entries()) { const end = V().copy(s.p).applyMatrix4(m), p = V().copy(s.a).lerp(end, sat(x)), b = V().copy(s.a).lerp(end, Math.max(0, x - .35)), w = Math.min(1.6 * v.S, p.distanceTo(eye) * .0035); if (s.what === 'beam') { fx.ray(s.a, p, 1.2 * Math.min(v.S, 1.3), this.beamColor(0), 1.4); fx.ray(s.a, p, .45 * Math.min(v.S, 1.3), WHITE, 1.8); } else fx.line(b.x, b.y, b.z, p.x, p.y, p.z, w * .2, w, 3.2, 2.4, 1.5, 0, 0); void i; } continue; }
      v.over = true; const t = this.now2; this.hole(F, v.spot.p, this.wide(v.k, v.lost) * .95, t - .4, false, v.spot.n); this.blows.push({ ...v, t }); if (!this.calm2) this.quake = .007; } this.volleys = this.volleys.filter((v) => !v.over);
  }
  aimed(t) {
    const { fx } = this.api, K = this.take, q = this.run1; if (!q) return; const F = this.reel.ships[q.k], spot = q.spot && X.copy(q.spot.p).applyMatrix4(F.g.matrixWorld).clone();
    // all of them are on the way for the same time, the head of the beam too. They fly a little apart, so that each one is seen
    if (K?.phase === 'ride' && spot) { const x = K.q, now = flown(x), eye = this.cam.position; for (const s of q.l) {
      const end = V().copy(s.p).applyMatrix4(F.g.matrixWorld), at = (k, o) => o.copy(s.a).lerp(end, k).addScaledVector(s.wing, q.L * .11 * Math.sin(Math.PI * Math.min(1, k)) ** .8), p = at(now, V()), far = p.distanceTo(eye), near = sat(far / 420);
      if (s.what === 'beam') { const w = Math.min(q.S, 1.3); fx.ray(s.a, p, 1.1 * w, this.beamColor(0), 1.1 * near + .25); fx.ray(s.a, p, .4 * w, WHITE, 1.5 * near + .3); fx.glow(p, 5 * w, this.beamColor(0), .8 * near); continue; }
      if (K.t < .5) fx.muzzle(s.a, s.dir, K.t + s.j * .02, (s.id === 'lance' ? 8 : 4) * (q.great ? 2.4 : 1) * Math.min(q.S, 1.3)); const slim = (o) => Math.min(Math.max(1.1 * (WIDE[s.id] || 1) * q.S, far * .0017 * (s.id === 'lance' ? 1.6 : 1)) * (q.great ? 2.6 : 1), o.distanceTo(eye) * (q.great ? .009 : .0032)), pale = 1 / (1 + q.l.length * .12); /* never broader than some points of the screen, and many together shine less each: so each one stays visible */ let b = p; for (let i = 1; i < 6; i++) { const a = at(Math.max(0, now - i * (.006 + .03 * (1 - x))), V()), f = (1 - i / 6) ** 1.5 * pale * (.25 + .75 * sat(a.distanceTo(eye) / 500)); fx.line(a.x, a.y, a.z, b.x, b.y, b.z, slim(a) * (1 - i / 6), slim(b) * (1 - (i - 1) / 6), 3.4 * f, 2.6 * f, 1.7 * f, 0, 0); b = a; } fx.glow(p, slim(p) * 1.7, [1.3, .95, .6], .7 * near * pale); } }
    if (this.volleys.length) this.volleyed(); if (this.rain) { const c = this.f.painting?.chain; this.rain.draw(this.sec, !!c && c.done == null); if (!c && this.rain.over) { this.rain = null; this.wear.forEach((w, k) => this.plain(k, false)); } } this.blows = this.blows.filter((B) => t - B.t < 3).slice(-5); for (const B of this.blows) { const z = t - B.t, m = this.reel.ships[B.k].g.matrixWorld; for (const [i, s] of B.l.entries()) { const p = V(); if (this.wrecks[B.k] != null) { (B.fix ??= {})[i] ??= V().copy(s.p).applyMatrix4(m).sub(this.base(Z)); p.copy(B.fix[i]).add(this.base(Z)); } else p.copy(s.p).applyMatrix4(m); const big = B.E * (i ? 1 : 1.5); if (B.spares && !i && z < .45) { /* the engines go out: one short teal flash, like the window that he hit */ const on = 1 - z / .45; fx.glow(p, (24 + 16 * z) * big /* wide like the light of a hit: at 1.6 nobody saw it in the browser check of 27i */, [.2, 1.5, 1.35], 2.2 * on * on); } if (s.what === 'beam' && z < .4) { const on = (1 - z / .4) ** .7; const w = Math.min(B.S, 1.3); fx.ray(s.a, p, 1.1 * w, this.beamColor(0), 1.2 * on); fx.ray(s.a, p, .4 * w, WHITE, 1.6 * on); } this.wound(p, B.d, z, big, 5 + i * 3, B.k); } }
  }
  // one hit seen from close by: a spark of light that is gone at once, then what flies off the hull
  wound(p, n, z, s, seed, k = -1) { const { fx } = this.api, f = Math.exp(-z * 26), meat = this.flesh.is(k); /* flesh does not spark like steel, and no plate flies off it */ if (z < .3) { fx.glow(p, 7 * s, [2.4, 1.2, .45], 1.5 * f); fx.glow(p, 2.2 * s, WHITE, 4 * f); } fx.sparks(p, n, z, { n: meat ? 14 : 46, v: 125 * s, w: .13 * s, life: meat ? .5 : 1, wide: .8, seed, gain: 1.2 }); if (meat) { fx.gas(p, n, z, { n: 10, v: 42 * s, s: 1.6 * s, grow: 9 * s, life: 1.3, seed: seed + 9, gain: .85, k: .8, c: BLOOD }); return; } fx.plates(p, n, z, { n: 16, v: 34 * s, s: 3.4 * s, wide: .7, seed: seed + 5, hot: false }); fx.gas(p, n, z, { n: 7, v: 26 * s, s: 1.4 * s, grow: 6 * s, life: 1.1, seed: seed + 9, gain: .3 }); }
  // a smaller one: a flash and a few sparks
  nick(p, n, z, s, seed, k = -1) { const { fx } = this.api; if (z > .8) return; if (this.flesh.is(k)) { fx.gas(p, n, z, { n: 6, v: 40 * s, s: 1.2 * s, grow: 8 * s, life: .8, seed: seed + 9, gain: .8, k: .8, c: BLOOD }); if (z > .1) return; } const f = Math.exp(-z * 18); if (z < .3) { fx.glow(p, 6 * s, [2.4, 1.2, .45], 1.4 * f); fx.glow(p, 2 * s, WHITE, 3.4 * f); } fx.sparks(p, n, z, { n: 12, v: 110 * s, w: .12 * s, life: .8, wide: .8, seed, gain: 1.1 }); }
  // ---------- the painted shot
  // the place on the hull under the cursor, from some thousand points of the hull. null: beside the ship
  brush(x, y) { const k = this.f.painting?.k; if (!k) return null; const c = this.cam, S = this.reel.ships[k], d = X.set(x / this.W * 2 - 1, 1 - y / this.H * 2, .5).unproject(c).sub(c.position).normalize().clone(), far = c.position.distanceTo(S.g.position), q = this.reel.kin.hull[k].find(c.position.clone(), c.position.clone().addScaledVector(d, far)); if (q.miss) return null; const w = q.p.clone().sub(c.position), off = w.addScaledVector(d, -w.dot(d)).length(), wide = Math.max(S.len, S.box.max.y - S.box.min.y); return off > wide * .045 ? null : { p: S.g.worldToLocal(q.p.clone()), n: q.n.clone(), far: S.g.worldToLocal(q.p.clone()).length() / (wide / 2) }; }
  painting() {
    const q = this.paint, { fx } = this.api, S = this.reel.ships[q.k], E = this.reel.size[q.k] * (S.len < 300 ? 1.6 : 1), T = this.now, c = this.beamColor(0); if (!S) return; q.way.forEach((w, i) => { const p = X.copy(w.p).applyMatrix4(S.g.matrixWorld), age = T - w.at, hot = Math.exp(-age * .7); fx.glow(p, 3 * E, [2.4, .9, .25], .35 * hot); if (i) { Y.copy(q.way[i - 1].p).applyMatrix4(S.g.matrixWorld); fx.line(Y.x, Y.y, Y.z, p.x, p.y, p.z, 1.1 * E, 1.1 * E, 2.4 * hot + .3, .9 * hot + .06, .22 * hot, 0, 0); } });
    if (q.on && q.tip) { const p = X.copy(q.tip.p).applyMatrix4(S.g.matrixWorld), cam = this.cam, from = Y.copy(cam.position).add(Z.set(-.9, -.55, 0).applyQuaternion(cam.quaternion).multiplyScalar(S.len * .5)); fx.ray(from, p, 1.4 * E, c, .16); fx.ray(from, p, .6 * E, c, 1.4); fx.ray(from, p, .22 * E, WHITE, 1.8); fx.boil(p, q.tip.n, T, T - q.from, 3 * E, .6, 9); } if (q.slugs) { const z = T - q.slugs.at; for (const [i, w] of q.slugs.l.entries()) { const p = X.copy(w.p).applyMatrix4(S.g.matrixWorld), b = z - i * .13; fx.strike(p, w.n, b, 9 * E, 5 + i); bang(fx, p, w.n, b - .03, .6 * E, 9 + i); } }
  }
}
