// The space of a turn that runs while the player looks: the same two ships, one long calm shot, and time that can almost stand still. It holds no rules.
//   stage.run2(r, tick)   r: { t0, fly, shots, … } for duel-reel.js   tick(t): the page looks at each picture what is due   stage.slow = true: time runs at an eighth
import { Stage } from './duel-stage.js'; import { V, mix, ease } from './duel-fx.js'; import { RATE } from './duel-reel.js'; import { SECS } from './duel-law.js';
export const SLOW = .125, QUIET = 1.6; const D = V(), S = V(), F = V(), A = V(), N = V(), UP = V(0, 1, 0);
export class PassStage extends Stage {
  run2(r, tick) { this.reel.turn(r); this.t = 0; this.plan = null; this.live = tick; this.slow = this.quiet = false; this.k = .02; this.run = r; }
  // the turn is over: the ships hang in the picture while the player gives orders
  rest2() { this.live = this.run = null; this.slow = false; }
  // the eye: behind and beside the own ship, over its back to the enemy. One shot for the whole fight. near: 0 far, 1 while the window is open. It never cuts, it only follows softly
  look(from, at) {
    const [P, Q] = this.reel.ships, a = P.g.position, z = Q.g.position, L = P.len, wide = this.cam.aspect, tall = wide < 1 ? 1.75 : 1, d = D.copy(z).sub(a); d.y *= .55; d.normalize(); if (!this.calm) d.applyAxisAngle(UP, .07 * Math.sin((this.was || 0) / 5200)); /* it breathes a little, also while the orders are given */ const s = S.crossVectors(d, UP).normalize(), dt = this.dt || .016;
    this.near = mix(this.near ?? 0, this.slow && !this.calm ? 1 : 0, 1 - Math.exp(-dt * 1.6)); const n = ease(this.near), back = mix(1.75, 1.25, n) * tall, high = mix(.62, .46, n) * tall, off = mix(.62, .5, n) * (wide < 1 ? .5 : 1), flat = 1 - Math.abs(N.set(1, 0, 0).applyQuaternion(P.g.quaternion).dot(d)) /* 1: it shows the enemy a side, so it lies across the picture and the eye goes higher to see over it */;
    F.copy(a).addScaledVector(d, -L * back).addScaledVector(s, L * off).addScaledVector(UP, L * (high + .5 * tall * flat * flat)); A.copy(a).lerp(z, mix(.5, .93, n)); A.addScaledVector(UP, (wide < 1 ? -.05 : 0) * L);
    // two soft followers, one behind the other: no push at the start and none at the end
    const g = this.gl2; if (!g || this.jump) { this.gl2 = { f: F.clone(), a: A.clone(), vf: V(), va: V(), v: 42 }; this.jump = false; } else { const w = 2.4, step = (x, v, to) => { for (let i = 0; i < 3; i++) for (const q of ['x', 'y', 'z']) { const h = dt / 3; v[q] += (w * w * (to[q] - x[q]) - 2 * w * v[q]) * h; x[q] += v[q] * h; } }; step(g.f, g.vf, F); step(g.a, g.va, A); g.v = mix(g.v, mix(wide < 1 ? 56 : 42, wide < 1 ? 46 : 34, n), 1 - Math.exp(-dt * 2)); }
    from.copy(this.gl2.f); at.copy(this.gl2.a); this.api.cam.fov = this.gl2.v;
  }
  step(now) {
    if (this.hold) return false; const dt = this.dt = Math.min(.1, Math.max(0, (now - (this.was || now)) / 1000)); this.was = now;
    if (this.live) { const to = this.slow ? SLOW : this.b.over ? 1 : Math.max(.2, Math.min(this.quiet ? QUIET : 1, (SECS - this.t) / 5)); /* a turn ends softly, and runs faster while no shot is near */ this.k = mix(this.k, to, 1 - Math.exp(-dt / (this.slow ? .1 : this.k < 1 ? .13 : .5))); this.t = Math.min(this.b.over ? SECS + 12 : SECS, this.t + dt * RATE * this.k); this.live(this.t); } this.dirty = false; this.draw(); return true;
  }
  order() { this.show3(0); }
}
