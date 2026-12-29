// The eye of the firing solution: one calm shot over the shoulder of the own ship. Pure, so that the test players see what a person sees.
//   const e = new Eye()   e.step(dt, { me: [m], foes: [{ p, w }] }, L)   e.see(p, W, H) → { x, y, front, z }   e.px(r, p, H): how many px a length r is at the place p
// The own ship stands low, near the middle, with room for its two crescents (lock-hud.js). The enemies stand above it and to the right. The eye turns to the middle of the enemies, never faster than TURN
import { add, cross, dot, len, sub, unit } from './duel-law.js';
export const TURN = 11 /* degrees in a second at most */, FOV = 46, BACK = 3.1, SIDE = .42, UP = .62, ASIDE = [-19, -10.5] /* degrees: the middle of the enemies stands to the right of the middle of the picture, and above it */; export const ROOM = [6, 14]; /* degrees that the enemies may stand to the left and to the right of the middle */ const rad = Math.PI / 180, soft = (dt, k) => 1 - Math.exp(-dt * k);
export class Eye {
  constructor() { this.az = null; this.el = 0; this.va = this.ve = 0; this.lag = [0, 0, 0]; this.fov = FOV; }
  // one angle goes to another one with weight
  swing(x, v, to, dt) { let d = to - x; d -= 360 * Math.round(d / 360); const w = 1.5, a = w * w * d - 2 * w * v; v += Math.max(-60, Math.min(60, a)) * dt; v = Math.max(-TURN, Math.min(TURN, v)); return [x + v * dt, v]; }
  step(dt, { me, foes, push = [0, 0, 0] }, L = 600) {
    let m = [0, 0, 0], all = 0; for (const f of foes) { m = add(m, unit(sub(f.p, me)), f.w); all += f.w; } if (all) { m = unit(m); let az = Math.atan2(m[2], m[0]) / rad; const l = foes.filter((f) => f.w >= 1).map((f) => { const d = sub(f.p, me), x = Math.atan2(d[2], d[0]) / rad - az; return x - 360 * Math.round(x / 360); }); if (l.length > 1) az += Math.max(Math.max(...l) - ROOM[1], Math.min(Math.min(...l) + ROOM[0], 0)); /* no ship stands on the own one, and none leaves the picture on the right */ const el = Math.asin(m[1]) / rad * .95; if (this.az == null) { this.az = az; this.el = el; } [this.az, this.va] = this.swing(this.az, this.va, az, dt); [this.el, this.ve] = this.swing(this.el, this.ve, el, dt); } this.az ??= 0;
    const a = (this.az + ASIDE[0]) * rad, e = (this.el + ASIDE[1]) * rad, f = this.f = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], r = this.r = unit(cross(f, [0, 1, 0])), u = this.u = cross(r, f);
    this.lag = this.lag.map((x, i) => x + (push[i] - x) * soft(dt, 2.6)); // a hard push throws the ship forward in the picture, and the eye follows it a little late
    this.at = sub(add(add(add(me, f, -BACK * L), r, SIDE * L), u, UP * L), this.lag); return this;
  }
  see(p, W, H) { const d = sub(p, this.at), z = dot(d, this.f), k = H / 2 / Math.tan(this.fov * rad / 2), q = Math.max(1, Math.abs(z)); return { x: W / 2 + dot(d, this.r) / q * k * (z < 0 ? -1 : 1), y: H / 2 - dot(d, this.u) / q * k, z, front: z > 1 }; }
  px(r, p, H) { return r * H / 2 / Math.tan(this.fov * rad / 2) / Math.max(1, len(sub(p, this.at))); }
  // the way from the eye through a place on the screen
  ray(x, y, W, H) { const k = Math.tan(this.fov * rad / 2) * 2 / H; return unit(add(add(this.f, this.r, (x - W / 2) * k), this.u, (H / 2 - y) * k)); }
}
