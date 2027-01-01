// How the ships of the firing solution move (lock.js). Pure. Metres of the picture, seconds of the fight.
//   const w = new Way(slot, len)   w.rel(t) → where the ship is, seen from the place of the own ship   w.go(slot, t, secs, bump): it flies to another place   w.slide(dir, far, t, secs): a hard push to the side, and slowly back
//   const h = new Helm(n, up)   h.step(dt, n, up)   h.n, h.up, h.w: a ship turns its nose with weight: it starts and stops softly
// A slot: { az, el, R: place in degrees and metres, wide, tall: how far it swings, beat: seconds of one swing, near: how near it comes, in: seconds until it is there, ph }
import { add, cross, dot, len, mul, sub, unit } from './duel-law.js';
export const rad = Math.PI / 180, ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
// v turned by the angle w about the unit way u
export const about = (v, u, w) => { const c = Math.cos(w), s = Math.sin(w), x = cross(u, v), q = dot(u, v) * (1 - c); return [0, 1, 2].map((i) => v[i] * c + x[i] * s + u[i] * q); };
export const square = (v, u) => unit(sub(v, mul(u, dot(v, u))), Math.abs(u[1]) < .9 ? [0, 1, 0] : [1, 0, 0]);
// how a heavy ship is pushed: all its thrust at once, and then it glides out
const shove = (x) => { x = Math.max(0, Math.min(1, x)); return 1 - (1 + 4 * x) * (1 - x) ** 4; };
// a ship of 400 m and more does not roll out of the way. It heaves: a short wait, a push for its size, a little lean. late: s after the click when the shot of the other one comes past
export const HEAVY = 400, heave = (len) => ({ far: 110 + .1 * len, secs: .6 + .0012 * len, wait: .05 + .00012 * len, late: .2 + .0006 * len, lean: .07 });
const place = (az, el, R) => [R * Math.cos(el * rad) * Math.cos(az * rad), R * Math.sin(el * rad), R * Math.cos(el * rad) * Math.sin(az * rad)];
export class Way {
  constructor(slot, t = 0) { this.slots = [{ s: slot, t0: t, secs: 0, bump: 0 }]; this.pushes = []; }
  go(slot, t, secs, bump = 0) { this.slots = this.slots.filter((q, i, l) => i === l.length - 1 || t < l[i + 1].t0 + l[i + 1].secs); this.slots.push({ s: slot, t0: t, secs, bump }); }
  // the way flows from one slot into the next one. bump: degrees that it climbs over on the way
  polar(t) {
    let q = null; for (const { s, t0, secs, bump } of this.slots) {
      const a = t - t0, w = 2 * Math.PI / s.beat, me = [s.az + s.wide * Math.sin(w * t + s.ph), s.el + s.tall * Math.sin(w * .73 * t + s.ph * 2), s.R + (s.near - s.R) * (s.dart ? Math.max(0, Math.sin(2 * Math.PI * a / s.dart - 1.2)) ** 2 : ease(a / s.in))] /* dart: every so many seconds it comes close for a moment, and goes out again */;
      if (!q) { q = me; continue; } const x = secs ? a / secs : 1, k = ease(x); q = q.map((v, i) => v + (me[i] - v) * k); q[1] += bump * Math.sin(Math.PI * Math.max(0, Math.min(1, x))) ** 2;
    } return q;
  }
  // a wreck stays where it died: what is left of its speed is gone in a moment (the Maintainer, 2026-12-28: "explosions move when they shouldnt when a ship dies")
  rest(t, soft = .35) { const h = .03, p = this.rel(t), v = mul(sub(p, this.rel(t - h)), 1 / h), l = len(v); this.stop = { t, p, v: l > 160 ? mul(v, 160 / l) : v, soft }; }
  slide(dir, far, t, secs, back = 5, wait = 0) { this.pushes = this.pushes.filter((p) => t - 3 < p.t + p.secs + p.back); /* t may lie ahead: a weave is ordered in one go */ this.pushes.push({ dir, far, t: t + wait, secs, back, heavy: wait > 0 }); }
  off(t) { let o = [0, 0, 0]; for (const p of this.pushes) o = add(o, p.dir, p.far * ((p.heavy ? shove : ease)((t - p.t) / p.secs) - ease((t - p.t - p.secs) / p.back))); return o; }
  rel(t) { const q = this.stop; return q ? add(q.p, q.v, q.soft * (1 - Math.exp(-Math.max(0, t - q.t) / q.soft))) : add(place(...this.polar(t)), this.off(t)); }
}
const MOST = 1.7, STIFF = 11, SOFT = 6.2; // rad/s at most · how hard it turns · how softly it stops
export class Helm {
  constructor(n, up, k = 1) { this.n = n; this.up = square(up, n); this.w = [0, 0, 0]; this.k = k; this.rolls = []; }
  step(dt, n, up) {
    up = square(up, n); const r0 = cross(this.n, this.up), r1 = cross(n, up); let e = mul(add(add(cross(this.n, n), cross(this.up, up)), cross(r0, r1)), .5); const c = (dot(this.n, n) + dot(this.up, up) + dot(r0, r1) - 1) / 2, s = len(e);
    if (s < 1e-6) e = c < 0 ? mul(this.up, Math.PI) : [0, 0, 0]; else e = mul(e, Math.atan2(s, c) / s);
    const k = this.k; this.w = [0, 1, 2].map((i) => this.w[i] + (STIFF * k * k * e[i] - SOFT * k * this.w[i]) * dt); const v = len(this.w), most = MOST * k; if (v > most) this.w = mul(this.w, most / v); const a = len(this.w) * dt; if (a > 1e-9) { const u = unit(this.w); this.n = unit(about(this.n, u, a)); this.up = square(about(this.up, u, a), this.n); }
  }
  // a roll about the nose, on top of the turn
  roll(t, by, secs) { if (this.rolls.every((r) => t >= r.t + r.secs + 4)) this.rolls = []; /* two halves of a lean go together */ this.rolls.push({ t, by, secs }); }
  // how fast it rolls now, rad/s
  spin(t) { let a = 0; for (const r of this.rolls) a += r.by * (ease((t + .02 - r.t) / r.secs) - ease((t - .02 - r.t) / r.secs)) / .04; return a; }
  lie(t) { let a = 0; for (const r of this.rolls) a += r.by * ease((t - r.t) / r.secs); return { n: this.n, up: about(this.up, this.n, a) }; }
}
// the nose and the up of a ship that shows this side to the way u
export const shows = (face, u) => { const U = square([0, 1, 0], u); return face === 'bow' ? { n: u, up: U } : { n: face === 'port' ? cross(u, U) : cross(U, u), up: U }; };
