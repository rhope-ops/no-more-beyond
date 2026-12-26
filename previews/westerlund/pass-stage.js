// The space of a turn that runs while the player looks: the ships, one long calm shot, and time that can almost stand still. It holds no rules.
//   stage.run2(r, tick)   r: { t0, fly, shots, … } for duel-reel.js   tick(t): the page looks at each picture what is due   stage.slow = true: time runs at an eighth   stage.to = the ship that the eye keeps in the picture, stage.from: another ship that is about to fire
import { Stage } from './duel-stage.js'; import { V, mix, ease } from './duel-fx.js'; import { RATE } from './duel-reel.js'; import { SECS } from './duel-law.js'; import { Pace } from './pace.js';
const KEPT = 'nmb-fight-picture'; export const SLOW = .125, QUIET = 1.6; const D = V(), S = V(), F = V(), A = V(), N = V(), W = V(), UP = V(0, 1, 0);
export class PassStage extends Stage {
  static plain = true; // no shape of light: the orders are words
  // the picture gets cheaper until the fight runs smoothly (pace.js). What it learned is kept in the browser. A computer that draws without a graphics chip has its own small picture (soft)
  tune(ms) {
    if (this.soft || globalThis.document?.hidden) return; if (!this.pace) { let saved = null; try { saved = JSON.parse(localStorage.getItem(KEPT)); } catch { /* nothing kept */ } this.pace = new Pace({ most: Math.min(1.6, globalThis.devicePixelRatio || 1), saved }); if (this.pace.plain) this.plainly(); return; }
    const q = this.pace.frame(ms, { still: !this.live, slow: this.slow || !!this.live && this.k < .6 }); if (!q) return; if (q.plain) this.plainly(); try { localStorage.setItem(KEPT, JSON.stringify(this.pace.save)); } catch { /* not kept */ }
  }
  // without glow and without shadows, and with half of the samples at the edges
  plainly() { const sun = this.view.scene.userData.lamps?.sun ?? this.api.scene.userData.lamps?.sun; if (sun) sun.castShadow = false; for (const p of this.C.passes) if (p.materialHighPassFilter) p.enabled = false; for (const t of [this.C.renderTarget1, this.C.renderTarget2]) { const n = this.pace.ratio < .85 ? 0 : 2; if (t.samples > n) { t.samples = n; t.dispose(); } } }
  run2(r, tick) { this.reel.turn(r); this.t = 0; this.plan = null; this.live = tick; this.slow = this.quiet = false; this.k = .02; this.run = r; }
  // the turn is over: the ships hang in the picture while the player gives orders
  rest2() { this.live = this.run = null; this.slow = false; this.from = null; }
  // the way from the own ship to where the eye looks. It turns softly, never faster than `most` radians in a second
  way(a, dt) {
    const l = this.reel.ships, to = D.copy(l[this.to || 1].g.position).sub(a).normalize(); this.side = mix(this.side ?? 0, this.from && !this.calm ? .5 : 0, 1 - Math.exp(-dt * 1.3)); if (this.from) this.was2 = this.from; if (this.side > .01 && l[this.was2]) to.lerp(W.copy(l[this.was2].g.position).sub(a).normalize(), this.side).normalize(); if (!this.dir || this.jump) { this.dir = to.clone(); this.v2 = 0; return this.dir; }
    const w = this.dir.angleTo(to), most = this.live ? .62 : .95; this.v2 = mix(this.v2, Math.min(most, w * 2.2), 1 - Math.exp(-dt * 3)); if (w > 1e-4) { const k = Math.min(1, this.v2 * dt / w); if (w > 3) this.dir.applyAxisAngle(UP, .02); this.dir.lerp(to, k).normalize(); } return this.dir;
  }
  // the eye: behind and beside the own ship, over its back to the enemy. One shot for the whole fight. near: 0 far, 1 while the window is open. It never cuts, it only follows softly
  look(from, at) {
    const l = this.reel.ships, P = l[0], Q = l[this.to || 1], a = P.g.position, L = P.len, dt = this.dt || .016, far = a.distanceTo(Q.g.position), d = N.copy(this.way(a, dt)), z = W.copy(a).addScaledVector(d, far); d.y *= .55; d.normalize(); if (!this.calm) d.applyAxisAngle(UP, .07 * Math.sin((this.was || 0) / 5200)); /* it breathes a little, also while the orders are given */ const s = S.crossVectors(d, UP).normalize(), many = Math.min(1, Math.max(0, l.filter((q, k) => k && q.g.visible).length - 1));
    this.near = mix(this.near ?? 0, this.slow && !this.calm ? 1 : 0, 1 - Math.exp(-dt * 1.6)); const n = ease(this.near), back = mix(1.75, 1.25, n), high = mix(.62, .46, n), off = mix(.62, .5, n), flat = 1 - Math.abs(F.set(1, 0, 0).applyQuaternion(P.g.quaternion).dot(d)) /* 1: it shows the enemy a side, so it lies across the picture and the eye goes higher to see over it */;
    F.copy(a).addScaledVector(d, -L * back).addScaledVector(s, L * off).addScaledVector(UP, L * (high + .5 * flat * flat)); A.copy(a).lerp(z, mix(.5, .93, n));
    // two soft followers, one behind the other: no push at the start and none at the end
    const g = this.gl2, lens = 42 + 9 * many; if (!g || this.jump) { this.gl2 = { f: F.clone(), a: A.clone(), vf: V(), va: V(), v: lens }; this.jump = false; } else { const w = 2.4, step = (x, v, to) => { for (let i = 0; i < 3; i++) for (const q of ['x', 'y', 'z']) { const h = dt / 3; v[q] += (w * w * (to[q] - x[q]) - 2 * w * v[q]) * h; x[q] += v[q] * h; } }; step(g.f, g.vf, F); step(g.a, g.va, A); g.v = mix(g.v, mix(lens, 34 + 9 * many, n), 1 - Math.exp(-dt * 2)); }
    from.copy(this.gl2.f); at.copy(this.gl2.a); this.api.cam.fov = this.gl2.v;
  }
  step(now) {
    if (this.hold) return false; if (this.was) this.tune(now - this.was); const dt = this.dt = Math.min(.1, Math.max(0, (now - (this.was || now)) / 1000)); this.was = now;
    if (this.live) { const to = this.slow ? SLOW : this.b.over ? 1 : Math.max(.2, Math.min(this.quiet ? QUIET : 1, (SECS - this.t) / 5)); /* a turn ends softly, and runs faster while no shot is near */ this.k = mix(this.k, to, 1 - Math.exp(-dt / (this.slow ? .1 : this.k < 1 ? .13 : .5))); this.t = Math.min(this.b.over ? SECS + 12 : SECS, this.t + dt * RATE * this.k); this.live(this.t); } this.dirty = false; this.draw(); return true;
  }
  order() {}
}
