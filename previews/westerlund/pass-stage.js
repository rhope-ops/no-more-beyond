// The space of a turn that runs while the player looks: the ships, one long calm shot, and time that can almost stand still. It holds no rules.
//   await stage.warm(): every effect is drawn once before the fight, so that none is made in the middle of it   stage.win: 'strike' or 'save' while a window is open
//   stage.run2(r, tick)   r: { t0, fly, shots, … } for duel-reel.js   tick(t): the page looks at each picture what is due   stage.slow = true: time runs at a tenth   stage.to = the ship that the eye keeps in the picture, stage.from: another ship that is about to fire
import { Stage } from './duel-stage.js'; import { V, mix } from './duel-fx.js'; import { RATE, WARMS } from './duel-reel.js'; import { SECS } from './duel-law.js'; import { Pace } from './pace.js';
const KEPT = 'nmb-fight-picture'; export const SLOW = .1, QUIET = 1;
// where the eye stands in each scene. [degrees to the side of the line from the enemy through the own ship, degrees above, distance in lengths of the own ship, where it looks: 0 own ship … 1 enemy, angle of the lens, how quick it gets there]
const VIEW = { fly: [36, 14, 2.7, .42, 44, 1.1], wait: [31, 15, 2.7, .42, 44, 1.2], strike: [31, 10, 2.3, .50, 44, 1.9], save: [35, 11, 2.2, .42, 47, 1.9], far: [30, 10, 2.4, .60, 36, 2], me: [35, 12, 2.2, .40, 48, 2], calm: [28, 14, 2.7, .45, 44, 1] }; const D = V(), S = V(), F = V(), A = V(), N = V(), W = V(), UP = V(0, 1, 0);
export class PassStage extends Stage {
  static plain = true; // no shape of light: the orders are words
  // the picture gets cheaper until the fight runs smoothly (pace.js). What it learned is kept in the browser. A computer that draws without a graphics chip has its own small picture (soft)
  tune(ms) {
    if (this.soft || globalThis.document?.hidden) return; if (!this.pace) { let saved = null; try { saved = JSON.parse(localStorage.getItem(KEPT)); } catch { /* nothing kept */ } this.pace = new Pace({ most: Math.min(1.6, globalThis.devicePixelRatio || 1), saved }); this.edges(); if (this.pace.plain) this.plainly(); return; }
    const q = this.pace.frame(ms, { still: !this.live, slow: this.slow || !!this.live && this.k < .6 }); if (!q) return; this.edges(); if (q.plain) this.plainly(); try { localStorage.setItem(KEPT, JSON.stringify(this.pace.save)); } catch { /* not kept */ }
  }
  // edges smoothed after the picture (fx-pane.js)
  edges() { this.view.scene.userData.pane.samples = this.pace.soft ? 0 : this.small ? 2 : 4; }
  // without glow and without shadows
  plainly() { const sun = this.view.scene.userData.lamps?.sun ?? this.api.scene.userData.lamps?.sun; if (sun) sun.castShadow = false; for (const p of this.C.passes) if (p.materialHighPassFilter) p.enabled = false; }
  async warm(say = () => {}) { const n = WARMS, keep = this.eye2; for (let i = 0; i < n; i++) { if (this.dead) return; say(i / n); this.warming = i; this.was = performance.now(); this.draw(); await new Promise((r) => setTimeout(r)); } this.warming = null; this.eye2 = keep; this.jump = true; }
  run2(r, tick) { this.reel.turn(r); this.t = 0; this.plan = null; this.live = tick; this.slow = this.quiet = false; this.k = .02; this.run = r; }
  // the turn is over: the ships hang in the picture while the player gives orders
  rest2() { this.live = this.run = null; this.slow = this.aimed = false; this.from = this.win = null; }
  // the way from the own ship to where the eye looks. It turns softly, never faster than `most` radians in a second
  way(a, dt) {
    const l = this.reel.ships, to = D.copy(l[this.to || 1].g.position).sub(a).normalize(); const near = this.reel.ships.findIndex((_, i) => i && i !== (this.to || 1) && !this.b.s[i]?.end); this.side = mix(this.side ?? 0, this.calm || this.aimed || this.win === 'strike' ? 0 : this.from ? .8 : near > 0 ? .2 + .4 * Math.max(0, Math.min(1, (3600 - l[near].g.position.distanceTo(a)) / 1800)) /* a small ship that darts in draws the eye */ : 0, 1 - Math.exp(-dt * 1.8)); if (this.from) this.was2 = this.from; else if (near > 0 && this.side < .25) this.was2 = near; if (this.side > .01 && l[this.was2]) to.lerp(W.copy(l[this.was2].g.position).sub(a).normalize(), this.side).normalize(); if (!this.dir || this.jump) { this.dir = to.clone(); this.v2 = 0; return this.dir; }
    const w = this.dir.angleTo(to), most = this.live ? .74 : .85; this.v2 += Math.max(-1.3 * dt, Math.min(1.3 * dt, Math.min(most, w * 2.2, Math.sqrt(1.3 * w)) - this.v2)); /* it starts and stops softly */ if (w > 1e-4) { const k = Math.min(1, this.v2 * dt / w); if (w > 3) this.dir.applyAxisAngle(UP, .02); this.dir.lerp(to, k).normalize(); } return this.dir;
  }
  // what counts now: the own strike, the strike that comes, the hit on the enemy, the hit on the own ship, or the flight itself
  scene() {
    if (this.calm) return 'calm'; if (this.win) return this.win; const r = this.reel.r, film = (x) => (this.t - x) / RATE; if (this.b.over) return this.b.over.k ? 'far' : this.b.over.how === 'away' ? 'fly' : 'me'; if (!this.live) return 'wait';
    let me = false, far = false; for (const s of r.shots) { if (s.what === 'light') continue; const z = film(s.t1), a = film(s.t0); if (!s.k && a > .25 && z < 1.5) far = true; else if (s.k && z > -.7 && z < 1.5) me = true; } return far ? 'far' : me ? 'me' : 'fly';
  }
  // the eye goes round the own ship and never leaves it for long. It turns to the enemy when a strike lands there, and comes back. One shot for the whole fight: it never cuts, all its numbers only flow
  look(from, at) {
    const l = this.reel.ships, P = l[0], Q = l[this.to || 1], a = P.g.position, L = Math.max(P.len, (P.box.max.z - P.box.min.z) * 1.1), dt = this.dt ?? .016 /* a second picture of the same moment does not move the eye */, d = N.copy(this.way(a, dt)), T = (this.was || 0) / 1000, how = this.scene(), [yaw, up, back, aim, lens, quick] = VIEW[how];
    d.y *= .85; d.normalize(); const hand = this.b.turns % 2 ? 1 : -1, side = this.hand2 = mix(this.hand2 ?? hand, hand, 1 - Math.exp(-dt * 1.6)) /* it goes over to the other shoulder softly */, roam = how === 'fly' || how === 'wait' ? 1 : how === 'calm' ? 0 : .35, want = [side * (yaw + 15 * roam * Math.sin(T / 5.2)), up + 6 * roam * Math.sin(T / 7.1 + 1), back * (this.cam.aspect < 1.4 ? 1.25 : 1), aim, lens];
    const E = this.eye2; if (!E || this.jump) { this.eye2 = { x: [...want], v: [0, 0, 0, 0, 0], off: V() }; } else for (let i = 0; i < 5; i++) { const w = quick * (i === 4 ? 1.2 : 1), n = 3, h = dt / n; for (let j = 0; j < n; j++) { E.v[i] += (w * w * (want[i] - E.x[i]) - 2 * w * E.v[i]) * h; E.x[i] += E.v[i] * h; } } this.jump = false;
    const [y, p, b, m, f] = this.eye2.x, rad = Math.PI / 180, off = this.eye2.off; // a hard burn throws the ship forward in the picture, and the eye follows it a little late
    const burn = this.live && this.reel.r.burn && !this.calm ? this.reel.r.burn(0, this.t).a : [0, 0, 0]; F.set(...burn).multiplyScalar(-L * .11); if (F.length() > L * .3) F.setLength(L * .3); off.lerp((this.eye2.push ??= V()).lerp(F, 1 - Math.exp(-dt * 2.4)), 1 - Math.exp(-dt * 2.4)); /* twice, so that an engine that stops at once does not pull the eye */
    F.copy(d).negate().applyAxisAngle(UP, y * rad); S.crossVectors(F, UP).normalize(); F.applyAxisAngle(S, p * rad); from.copy(a).addScaledVector(F, L * b).add(off); A.copy(a).sub(from).normalize(); { const g = a.distanceTo(Q.g.position), k = 1 - Math.exp(-dt * 2.6); this.goal = mix(this.goal ?? g, g, k); this.reach = mix(this.reach ?? g, this.goal, k); } /* twice, so that a new enemy does not start the turn at once */ /* softly: the player can turn to another ship that is much nearer */ W.copy(a).addScaledVector(this.dir, this.reach).sub(from).normalize(); const w = A.angleTo(W); if (w > 1e-3) { S.copy(A).multiplyScalar(Math.sin((1 - m) * w)).addScaledVector(W, Math.sin(m * w)).divideScalar(Math.sin(w)); } else S.copy(A); const free = this.b.s.length > 2 ? (this.live ? .07 : .035) : 0; this.room = mix(this.room ?? free, free, 1 - Math.exp(-dt * .7)); if (this.room > 1e-4) S.applyAxisAngle(UP, -this.room); /* two enemies: their bars take the right side, so the picture moves a little to the left */ at.copy(from).addScaledVector(S.normalize(), 1000); this.api.cam.fov = f;
  }
  step(now) {
    if (this.hold) return false; if (this.was) this.tune(now - this.was); const dt = this.dt = Math.min(.1, Math.max(0, (now - (this.was || now)) / 1000)); this.was = now;
    if (this.live) { const to = this.slow ? SLOW : this.b.over ? 1 : Math.max(.2, Math.min(this.quiet ? QUIET : 1, (SECS - this.t) / 5)); /* a turn ends softly, and runs faster while no shot is near */ this.k = mix(this.k, to, 1 - Math.exp(-dt / (this.slow ? .1 : this.k < 1 ? .13 : .5))); this.t = Math.min(this.b.over ? SECS + 12 : SECS, this.t + dt * RATE * this.k); this.live(this.t); } this.dirty = false; this.draw(); return true;
  }
  order() {}
}
