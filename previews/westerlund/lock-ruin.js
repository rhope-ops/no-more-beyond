// What is left of a ship. "the ship i exploded with the railgun seemed to melt and disappear, which is wrong. its pieces are tangible and should remain behind ... there should be debris for me to salvage and examine. my own ship is now melting and disappearing on death instead of breaking apart via explosions with some ruins left" (the Maintainer, 2026-12-30). Until then the fire ate both halves from the break outward, 42 % of the length of the ship in a second, and after 11.5 s the rest was taken away.
// Now a ship breaks into four pieces of its own hull, each time with a blast. They fly apart hard, get slower, and then drift and turn until the fight ends. Nothing takes them away.
// Pure: numbers in lists, no picture and no clock. Metres, seconds, places seen from the own ship
//   planes({ n, d, star, L, box, seed }) → [{ n, d } for the half that keeps its place, { n, d } for the other]: where each half breaks once more   split(split) → the two times of that, s after the first break
//   keeps(P, idx, cuts, pads) → the corners of the triangles that are left inside all cuts   middle(P, cuts) → { c, r, n }: the middle of a piece, its size, how many places of the hull lie on it
//   const r = new Ruin({ p, q, mid, r, v, w, seed })   p: its middle, q: how it lies, mid: its middle in the axes of the ship, v: speeds [the blast, the hit], w: how it spins (axis x rad/s)   r.step(dt, others)   r.at(): where the ship would stand that this piece belongs to   r.cut(mid, r, v): a part of it broke off
import { rnd } from './lock-near.js'; import { mul, spin as turned } from './lock-line.js';
export const RUIN = { blast: 1.1 /* s in which the push of a blast runs out */, hit: 5 /* and that of the shot */, drift: [4, 11] /* m/s that never end */, spin: [.03, .11] /* rad/s that never end */, tame: 5 /* s until it spins no faster than that */, free: 1.15 /* so many times its own size it keeps off a ship */, most: 420 /* m/s that it moves out of the way */, eye: 700 /* m: so near no piece stands before the eye */ };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a, o = [1, 0, 0]) => { const l = Math.hypot(...a); return l > 1e-9 ? a.map((x) => x / l) : o; }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
// a star breaks between its points, so that each piece keeps one. A hull with a bow breaks across, never at a right angle: a straight cut looks sawn
export function planes({ n, d, star, L, box, seed }) {
  return [-1, 1].map((x, i) => {
    const a = seed + 40 + i * 9; if (star) { const m = unit([.1 * (rnd(a) - .5), -n[2] + .3 * (rnd(a + 1) - .5), n[1] + .3 * (rnd(a + 2) - .5)]); return { n: m, d: L * .04 * (rnd(a + 3) - .5) }; }
    const m = unit([1, (.35 + .4 * rnd(a)) * (rnd(a + 1) < .5 ? 1 : -1), .5 * (rnd(a + 2) - .5)]), end = x > 0 ? box.max.x : box.min.x, x0 = d / (n[0] || 1), mid = x0 + (end - x0) * (.42 + .16 * rnd(a + 3)); return { n: m, d: m[0] * mid };
  });
}
export const split = (great, seed) => (great ? [2.3, 3] : [.34, .72]).map((t, i) => t + .22 * rnd(seed + 61 + i));
export function keeps(P, idx, cuts, pads) {
  const n = idx ? idx.length : P.length / 3, out = new Uint32Array(n); let m = 0; for (let i = 0; i < n; i += 3) { const a = (idx ? idx[i] : i) * 3, b = (idx ? idx[i + 1] : i + 1) * 3, c = (idx ? idx[i + 2] : i + 2) * 3; let on = true; for (let j = 0; on && j < cuts.length; j++) { const [x, y, z, w] = cuts[j], far = w + pads[j]; on = P[a] * x + P[a + 1] * y + P[a + 2] * z < far || P[b] * x + P[b + 1] * y + P[b + 2] * z < far || P[c] * x + P[c + 1] * y + P[c + 2] * z < far; } if (on) { out[m++] = a / 3; out[m++] = b / 3; out[m++] = c / 3; } } return out.slice(0, m);
}
const inside = (P, i, cuts) => cuts.every(([x, y, z, w]) => P[i] * x + P[i + 1] * y + P[i + 2] * z <= w);
export function middle(P, cuts) { let n = 0; const c = [0, 0, 0]; for (let i = 0; i < P.length; i += 3) if (inside(P, i, cuts)) { n++; for (let j = 0; j < 3; j++) c[j] += P[i + j]; } if (!n) return { c, r: 0, n }; for (let j = 0; j < 3; j++) c[j] /= n; let r = 0; for (let i = 0; i < P.length; i += 3) if (inside(P, i, cuts)) r = Math.max(r, Math.hypot(P[i] - c[0], P[i + 1] - c[1], P[i + 2] - c[2])); return { c, r, n }; }
export class Ruin {
  constructor({ p, q, mid, r, v: [blast, hit], w, seed }) { this.p = [...p]; this.q = [...q]; this.mid = [...mid]; this.r = r; this.a = [...blast]; this.b = [...hit]; this.w = [...w]; const away = unit(add(blast, hit), [0, 1, 0]), f = Math.hypot(...p), out = unit(p, away) /* never slowly toward the own ship */, d = add(away, out, f > 1 ? Math.max(0, .3 - dot(away, out)) : 0), k = RUIN.drift[0] + (RUIN.drift[1] - RUIN.drift[0]) * rnd(seed); this.drift = unit(d).map((x) => x * k); this.slow = RUIN.spin[0] + (RUIN.spin[1] - RUIN.spin[0]) * rnd(seed + 1); }
  get v() { return add(add(this.a, this.b), this.drift); }
  at() { return add(this.p, turned(this.q, this.mid), -1); }
  // the rest of this piece: its middle lies elsewhere now, and the blast pushes it
  cut(mid, r, v) { this.p = add(this.p, turned(this.q, add(mid, this.mid, -1))); this.mid = [...mid]; this.r = r; this.a = add(this.a, v); }
  // others: [{ p, r }], ships and the eye. A piece moves out of their way, and never stands in one
  step(dt, others = []) {
    if (!(dt > 0)) return; this.p = add(this.p, this.v, dt); const ka = Math.exp(-dt / RUIN.blast), kb = Math.exp(-dt / RUIN.hit); this.a = this.a.map((x) => x * ka); this.b = this.b.map((x) => x * kb);
    for (const o of others) { const d = add(this.p, o.p, -1), l = Math.hypot(...d), need = this.r * (RUIN.free - 1) + this.r + o.r; if (l >= need) continue; this.p = add(this.p, unit(d, unit(this.drift)), Math.min((need - l) * (1 - Math.exp(-dt * 2.5)), RUIN.most * dt)); }
    const s = Math.hypot(...this.w); if (s > this.slow) { const k = this.slow + (s - this.slow) * Math.exp(-dt / RUIN.tame); this.w = this.w.map((x) => x * k / s); } else if (s < this.slow) this.w = unit(this.w, unit(this.drift)).map((x) => x * Math.min(this.slow, s + dt * .02)); const a = Math.hypot(...this.w) * dt / 2, u = unit(this.w); this.q = mul([...u.map((x) => x * Math.sin(a)), Math.cos(a)], this.q); const l = Math.hypot(...this.q); this.q = this.q.map((x) => x / l);
  }
}
