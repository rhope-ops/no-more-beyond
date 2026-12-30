// The eye of the firing solution: one calm shot over the shoulder of the own ship. Pure, so that the test players see what a person sees.
//   const e = new Eye()   e.step(dt, { me: [m], foes: [{ p, w }] }, L)   e.see(p, W, H) → { x, y, front, z }   e.px(r, p, H): how many px a length r is at the place p
// The own ship stands low, near the middle, with room for its two crescents (lock-hud.js). The enemies stand above it and to the right. The eye turns to the middle of the enemies, never faster than TURN
import { add, cross, dot, len, sub, unit } from './duel-law.js';
export const TURN = 11 /* degrees in a second at most */, FOV = 46, BACK = 3.1, SIDE = .42, UP = .62, ASIDE = [-19, -10.5] /* degrees: the middle of the enemies stands to the right of the middle of the picture, and above it */; export const ROOM = [6, 14]; /* degrees that the enemies may stand to the left and to the right of the middle */ // "i can't see shit when a ship is flying behind my own ship" (the Maintainer, 2026-12-29). The ship that he holds (Tab), or else the one under his cursor, has to stand free of the own hull and its marks: that high above the own ship, or that far beside it, in degrees. The eye turns until it does. held: it may turn faster for a ship that he holds. pull: how much it wants the middle of them all besides
export const FREE = { up: 18, side: 20, top: 17, wide: 30, held: { turn: 32, w: 2.5, pull: .3 }, eyed: { turn: 18, w: 2.2, pull: .3 }, air: 4 /* so much room more than it needs */, keep: 9 /* the way out that it took last time is so much cheaper: it does not change its mind */ };
// "i have no sense of movement in space without a point of reference" (the Maintainer, 2026-12-29). The eye has weight: when the own ship bursts aside or turns, it looks into that move, so the whole sky travels across the picture. At the same time it slides the other way, so that the target hardly moves on the screen: the picture turns about the target, and the own ship swings. It never rolls and never shakes.
// burst, turn: degrees at most. at: m/s across the picture, rad/s of a turn that give all of it. w: how quickly it answers. holds: so much of the target's own way over the screen is taken back
export const WEIGHT = { burst: 9, turn: 8, at: 330, spin: .7, w: 4.6, fast: 34, holds: .9 };
const rad = Math.PI / 180, soft = (dt, k) => 1 - Math.exp(-dt * k);
// where ship k and its circle stand in a moment: a ship that crosses is met, not followed
export const soon = (f, k, secs = .35) => { const a = f.at(k, f.t + secs), b = f.at(k); return f.mark(k).map((x, i) => x + a[i] - b[i]); };
// what the eye keeps free of the own ship: the one that he holds, or else the one under his cursor
export const looks = (f) => { const k = f.fixed || f.cur, s = f.s[k]; return !f.how.clears || !k || !s || s.gone || f.painting ? null : { p: soon(f, k), held: !!f.fixed }; };
// a battle of several types: the ship whose great shot or missiles he has to answer. From the charge until the shot is past, and for the launch, it stays in the picture whole, and his target too. The eye turns, and when that is not enough it moves back (run 35: at 1366 x 768 only the bright line of the spinal gun came in from the edge)
export const BOTH = { edge: 5 /* degrees left to the edge of the picture */, back: 1.9 /* so many times as far away at most */, turn: 26, w: 2.6, launch: 2.4 /* s of the fight */, soon: .55 /* of its solution: its missiles come next */ };
export const threatens = (f) => { const M = f.mix; if (!M || f.painting) return null; const k = M.siege?.k ?? M.pass?.k ?? (M.air ? f.t - M.air.from < BOTH.launch && M.air.k : f.foes.find((s) => s.type === 'missile' && !(s.loads > 0) && s.T > BOTH.soon)?.k), s = f.s[k]; return s && !s.gone ? { p: f.at(k), r: s.len * .5 } : null; };
// what throws the eye about: how fast the own ship bursts out of its way (m/s), how it turns (rad/s), and where the target is
export const sways = (f) => { const W = f.me.way, h = .05, a = W.off(f.t + h), b = W.off(f.t - h), s = f.s[f.cur]; return { v: a.map((x, i) => (x - b[i]) / (2 * h)), w: f.me.helm.w, aim: s && !s.gone ? f.at(f.cur) : null }; };
export class Eye {
  constructor() { this.az = null; this.el = 0; this.va = this.ve = 0; this.lag = [0, 0, 0]; this.fov = FOV; this.pace = { turn: TURN, w: 1.5 }; this.way = null; this.back = 1; this.wantBack = 1; this.sway = { x: 0, y: 0, vx: 0, vy: 0, far: 4500 }; }
  // one angle goes to another one with weight
  swing(x, v, to, dt) { let d = to - x; d -= 360 * Math.round(d / 360); const { w, turn } = this.pace, a = w * w * d - 2 * w * v, m = 5.5 * turn; v += Math.max(-m, Math.min(m, a)) * dt; v = Math.max(-turn, Math.min(turn, v)); return [x + v * dt, v]; }
  axes(az, el) { const a = (az + ASIDE[0]) * rad, e = (el + ASIDE[1]) * rad, f = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], r = unit(cross(f, [0, 1, 0])); return { f, r, u: cross(r, f) }; }
  // where the place p stands when the eye looks along az, el: degrees to the right of the middle and above it. The eye goes round the own ship, so the place moves with the turn
  stands(p, me, az, el, L, back = this.wantBack) { const { f, r, u } = this.axes(az, el), d = sub(p, add(add(add(me, f, -BACK * back * L), r, SIDE * L), u, UP * L)), z = dot(d, f), x = dot(d, r); return [Math.atan2(x, z) / rad, Math.atan2(dot(d, u), Math.hypot(x, z)) / rad]; }
  // turns the wish az, el so that the place p stands free
  frees(p, me, az, el, L, held) {
    const ox = -Math.atan2(SIDE, BACK * this.wantBack) / rad, oy = -Math.atan2(UP, BACK * this.wantBack) / rad, go = (way) => { let a = az, e = el, left = 0; for (let i = 0; i < 5; i++) { const [x, y] = this.stands(p, me, a, e, L); left = way === 'up' ? oy + FREE.up + FREE.air - y : ox + FREE.side + FREE.air - x; if (left <= .05) break; if (way === 'up') e -= left; else a -= left; } return { way, a, e: Math.max(-58, e), cost: Math.abs(a - az) + Math.abs(e - el) + (way === this.way ? -FREE.keep : 0) + (way === 'side' ? 3 : 0) }; };
    const [x, y] = this.stands(p, me, az, el, L); const more = this.way ? FREE.air : 0; if (y < oy + FREE.up + more && x < ox + FREE.side + more) { const q = [go('up'), go('side')].sort((m, n) => m.cost - n.cost)[0]; this.way = q.way; az = q.a; el = q.e; } else this.way = null;
    for (let i = 0; i < 2; i++) { const [x1, y1] = this.stands(p, me, az, el, L); if (y1 > FREE.top) el += y1 - FREE.top; if (Math.abs(x1) > FREE.wide) az += x1 - Math.sign(x1) * FREE.wide; } return [az, el];
  }
  // az, el and how far back, so that ship q and his target p both stand in the picture. wide: degrees from the middle to its right edge
  both(q, p, me, az, el, L, wide) {
    const top = this.fov / 2 - BOTH.edge, side = wide - BOTH.edge, l = [q, p && { p, r: 0 }].filter(Boolean); let best = null; for (let B = 1; B <= BOTH.back + .01; B += .15) { let a = az, e = el; for (let i = 0; i < 6; i++) for (const o of l.toReversed()) { const [x, y] = this.stands(o.p, me, a, e, L, B), r = Math.atan2(o.r, len(sub(o.p, me)) + BACK * B * L) / rad, sx = Math.max(4, side - r), sy = Math.max(3, top - r); if (Math.abs(x) > sx) a += x - Math.sign(x) * sx; if (Math.abs(y) > sy) e += y - Math.sign(y) * sy; } e = Math.max(-58, Math.min(70, e)); const out = l.reduce((n, o) => { const [x, y] = this.stands(o.p, me, a, e, L, B), r = Math.atan2(o.r, len(sub(o.p, me)) + BACK * B * L) / rad; return n + Math.max(0, Math.abs(x) + r - side) + Math.max(0, Math.abs(y) + r - top); }, 0); if (!best || out < best.out - .5) best = { a, e, B, out }; if (out < .5) break; }
    this.wantBack = best.B; return [best.a, best.e];
  }
  step(dt, { me, foes, threat = null /* threatens(f) */, wide = 37, push = [0, 0, 0], focus = null /* { p, held } */, sway = null /* sways(f) */ }, L = 600) {
    const P = focus ? focus.held ? FREE.held : FREE.eyed : { turn: TURN, w: 1.5 }, pull = P.pull ?? 1, k0 = soft(dt, 3); this.pace.turn += (Math.max(P.turn, threat ? BOTH.turn : 0) - this.pace.turn) * k0; this.pace.w += (Math.max(P.w, threat ? BOTH.w : 0) - this.pace.w) * k0; if (!threat) this.wantBack = 1;
    let m = [0, 0, 0], all = 0; for (const f of foes) { m = add(m, unit(sub(f.p, me)), f.w); all += f.w; } if (all) { m = unit(m); let az = Math.atan2(m[2], m[0]) / rad; const l = foes.filter((f) => f.w >= 1).map((f) => { const d = sub(f.p, me), x = Math.atan2(d[2], d[0]) / rad - az; return x - 360 * Math.round(x / 360); }); if (l.length > 1) az += Math.max(Math.max(...l) - ROOM[1], Math.min(Math.min(...l) + ROOM[0], 0)); /* no ship stands on the own one, and none leaves the picture on the right */ let el = Math.asin(m[1]) / rad * .95; if (focus && this.az != null) { /* it turns no more than it has to: from where it looks now, and only gently back to the middle of them all */ az = this.az + (az - this.az - 360 * Math.round((az - this.az) / 360)) * pull; el = this.el + (el - this.el) * pull; } if (focus) [az, el] = this.frees(focus.p, me, az, el, L, focus.held); if (threat) [az, el] = this.both(threat, focus?.p, me, az, el, L, wide); this.want = [az, el]; if (this.az == null) { this.az = az; this.el = el; } [this.az, this.va] = this.swing(this.az, this.va, az, dt); [this.el, this.ve] = this.swing(this.el, this.ve, el, dt); } this.az ??= 0;
    const { f, r, u } = this.axes(this.az, this.el); this.f = f; this.r = r; this.u = u;
    this.lag = this.lag.map((x, i) => x + (push[i] - x) * soft(dt, 2.6)); // a hard push throws the ship forward in the picture, and the eye follows it a little late
    this.back += (this.wantBack - this.back) * soft(dt, 2.2); this.at = sub(add(add(add(me, f, -BACK * this.back * L), r, SIDE * L), u, UP * L), this.lag); this.leans(sway, dt); return this;
  }
  // the picture turns about the target
  leans(q, dt) {
    const S = this.sway, W = WEIGHT, most = (x) => Math.max(-1, Math.min(1, x)), to = q ? [W.burst * most(dot(q.v, this.r) / W.at) - W.turn * most(q.w[1] / W.spin), .8 * W.burst * most(dot(q.v, this.u) / W.at)] : [0, 0], n = Math.max(1, Math.ceil(dt / .02)), h = dt / n;
    for (let i = 0; i < n; i++) for (const [k, v, x] of [['x', 'vx', to[0]], ['y', 'vy', to[1]]]) { S[v] += (W.w * W.w * (x - S[k]) - 2 * W.w * S[v]) * h; S[v] = Math.max(-W.fast, Math.min(W.fast, S[v])); S[k] += S[v] * h; }
    if (q?.aim) S.far += (len(sub(q.aim, this.at)) - S.far) * soft(dt, 2); if (Math.abs(S.x) + Math.abs(S.y) < 1e-4) return;
    const { r, u } = this, { f, r: r1, u: u1 } = this.axes(this.az + S.x, this.el + S.y); this.at = add(add(this.at, r, -Math.tan(S.x * rad) * S.far * W.holds), u, -Math.tan(S.y * rad) * S.far * W.holds); this.f = f; this.r = r1; this.u = u1;
  }
  see(p, W, H) { const d = sub(p, this.at), z = dot(d, this.f), k = H / 2 / Math.tan(this.fov * rad / 2), q = Math.max(1, Math.abs(z)); return { x: W / 2 + dot(d, this.r) / q * k * (z < 0 ? -1 : 1), y: H / 2 - dot(d, this.u) / q * k, z, front: z > 1 }; }
  px(r, p, H) { return r * H / 2 / Math.tan(this.fov * rad / 2) / Math.max(1, len(sub(p, this.at))); }
  // the way from the eye through a place on the screen
  ray(x, y, W, H) { const k = Math.tan(this.fov * rad / 2) * 2 / H; return unit(add(add(this.f, this.r, (x - W / 2) * k), this.u, (H / 2 - y) * k)); }
}
