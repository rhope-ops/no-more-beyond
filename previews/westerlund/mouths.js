// Where a ship lets go of its shots: the reading side. The writing side is k.mouth() and k.lid() in kit.js, yard.js and arms*.js.
//   const l = mouths(ship, 'cell')          all openings of one kind. ship: an Actor of a film, a ship of the page (ctx.ship), or a group from assemble(). No kind: all of them
//   const m = next(ship, 'cell', i, to)     opening number i of a salvo. Neighbours in the list are far apart on the ship. to: only openings that can bear on this point, if there are some
//   m.now()                                 brings m.p (middle of the opening), m.d (the way out) and m.r (radius) to this moment, in the world. Call it after the ship has moved
//   m.open(e)                               its door, 0 shut to 1 open. A mouth without a door: nothing happens
//   const w = path(m, target, v)            the way of a missile: w.at(t, P, D). t = 0 is the start in the tube, so begin at w.from. w.burn(t), w.step(t) (door)
// kinds: rail, spine, laser, beam, cut (mining laser), guard (point defence), cell, tube, bay, mine, tether, gravity. Old names of the films: pd, cells, broad
import { THREE } from './stage.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), OLD = { pd: ['guard'], cells: ['cell', 'tube'], spine: ['spine', 'beam'], missile: ['cell', 'tube'], broad: ['rail'] }, known = new WeakMap(), NONE = [];
const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), ease = (x) => { x = sat(x); return x * x * (3 - 2 * x); };
const data = (x) => x.u || x.userData || x;                                                       // the record of the ship, see assemble() in yard.js
// a part of the ship as it hangs in this copy of it
const nodeOf = (x, part) => (x.s?.node || x.node)?.(part) || part.node || x.g || x.G;

export class Mouth {
  constructor(x, m) { this.x = x; this.of = m; this.kind = m.kind; this.name = m.name; this.i = m.i; this.lid = m.lid; this.part = m.part; this.mod = m.mod; this.p = V(); this.d = V(); this.r = m.r; this.depth = m.depth; this.node = nodeOf(x, m.part); this.now(); }
  now() { const M = this.node?.matrixWorld; this.p.copy(this.of.p); this.d.copy(this.of.d); if (M) { this.p.applyMatrix4(M); this.d.transformDirection(M); } return this; }
  open(e) { if (this.lid != null) data(this.x).lid?.(this.lid, sat(e)); return this; }
  // the part that turns with it, or null: a fixed gun
  get mount() { for (let p = this.part; p; p = p.parent) if (p.kind === 'sweep') return p; return null; }
}
export function mouths(x, kind) {
  const u = data(x); if (!u?.mouths?.length) return NONE; let c = known.get(x); if (!c || c.u !== u) known.set(x, c = { u, all: u.mouths.map((m) => new Mouth(x, m)) }); if (!kind) return c.all; if (c[kind]) return c[kind];
  const want = OLD[kind] || [kind]; return c[kind] = c.all.filter((m) => want.includes(m.kind) && (kind !== 'broad' || /Broadside/.test(m.name)));
}
// a step that visits every number of the list one time and jumps about .38 of the list each time
const gcd = (a, b) => (b ? gcd(b, a % b) : a), stride = (n) => { let s = Math.max(1, Math.round(n * .382)); while (gcd(s, n) > 1) s++; return s; };
export function next(x, kind, i = 0, to) { const l = mouths(x, kind), n = l.length; if (!n) return null; const s = stride(n), a = (i * s) % n; if (!to || l[0].kind === 'cell' || l[0].kind === 'tube') return l[a].now(); for (let j = 0; j < n; j++) { const m = l[(a + j * s) % n]; if (bear(m.now(), to).ok) return m; } return l[a]; }

// ---------- turning. A gun turns round the axis of its mount as far as its place allows (amp in yard.js), then it lifts its barrels
const A = V(), B = V(), C = V(), S = V(), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), LOW = -.12, HIGH = 1.25, out = { yaw: 0, pitch: 0, ok: true, over: 0 };
// how far a mouth must turn to look at a point of the world. over: radians past its limit
export function bear(m, to) {
  const t = m.mount, up = m.node?.parent; if (!t) { A.copy(to).sub(m.p).normalize(); const a = Math.acos(Math.min(1, Math.max(-1, A.dot(m.d)))); out.yaw = a; out.pitch = 0; out.over = Math.max(0, a - .06); out.ok = !out.over; return out; }
  const n = nodeOf(m.x, t).parent; M4.copy(n.matrixWorld).invert(); return turn(t, m.of.d, A.copy(to).applyMatrix4(M4).sub(t.at), out);
}
function turn(t, d, l, o) { C.copy(t.axis).normalize(); B.copy(d).addScaledVector(C, -d.dot(C)).normalize(); S.crossVectors(C, B); const h = l.dot(C), x = l.dot(B), z = l.dot(S), amp = t.o.amp || 0; o.yaw = Math.atan2(z, x); o.pitch = Math.atan2(h, Math.hypot(x, z)); o.over = Math.max(0, Math.abs(o.yaw) - amp, LOW - o.pitch, o.pitch - HIGH); o.ok = o.over < .02; return o; }
// the turn for a mount, inside its limits. t: the part, d: the way of its barrel at rest, l: the target seen from the mount (same frame), q: gets the turn. Returns what is missing, in radians
export function swing(t, d, l, q) { turn(t, d, l, out); const amp = t.o.amp || 0, y = Math.min(amp, Math.max(-amp, out.yaw)), p = Math.min(HIGH, Math.max(LOW, out.pitch)); S.crossVectors(B, C); q.setFromAxisAngle(C, y).multiply(Q1.setFromAxisAngle(S, p)); return out.over; }

// ---------- a missile. It is pushed out along its tube by cold gas, drifts until it is clear of the hull, lights its motor and only then turns
const N = 32;
export class Path {
  // o.push: speed out of the tube, m/s. o.clear: metres from the opening before the motor lights. o.side: a vector that bends the way, so a salvo spreads. o.dir: the way it comes in at the target. o.first: cold only, for so many seconds more. o.time: the flight takes this many seconds from the first move (then v is not used)
  constructor(m, target, v = 400, o = {}) {
    m.now(); this.m = m; this.p = m.p.clone(); this.d = m.d.clone(); this.v = v; this.o = o; this.depth = m.depth;
    this.clear = o.clear ?? Math.max(m.r * 8, this.free(m)); this.push = o.push ?? Math.max(16, this.clear / 1.5); this.from = -.7; this.lit = (this.clear + this.depth) / this.push + (o.first || 0);
    this.a = this.p.clone().addScaledVector(this.d, this.push * this.lit - this.depth); this.b = V(); this.c = V(); this.e = V(); this.l = new Float32Array(N + 1); this.aim(target);
  }
  // metres until the box of the ship is behind it
  free(m) { const u = data(m.x), b = u.box, g = m.x.g || m.x.G || m.x; if (!b || !g.matrixWorld) return 30; M4.copy(g.matrixWorld).invert(); A.copy(m.p).applyMatrix4(M4); B.copy(m.d).transformDirection(M4); let s = Infinity; for (const k of ['x', 'y', 'z']) if (Math.abs(B[k]) > .25) s = Math.min(s, ((B[k] > 0 ? b.max[k] : b.min[k]) - A[k]) / B[k]); return Math.min(70, Math.max(12, s + m.r * 4)); }
  // a new target for the part of the way after the motor. The start stays
  aim(target) { const { a, b, c, e, d, o, l } = this; e.copy(target); const far = a.distanceTo(e), k = Math.min(far * .4, o.bend ?? 120 + far * .12); b.copy(a).addScaledVector(d, k); if (o.dir) c.copy(e).addScaledVector(o.dir, -far * .3); else c.copy(e).lerp(b, .35); if (o.side) c.add(o.side); let s = 0; A.copy(a); l[0] = 0; for (let i = 1; i <= N; i++) { this.curve(i / N, B); s += B.distanceTo(A); A.copy(B); l[i] = s; } this.far = s; const w = Math.max(o.time ? 2 * s / Math.max(.1, o.time - this.lit) - this.push : this.v, this.push * 1.01); this.acc = (w * w - this.push * this.push) / (2 * s); this.T = this.lit + (w - this.push) / this.acc; return this; }
  curve(k, p, d) { const { a, b, c, e } = this, u = 1 - k, x = u * u * u, y = 3 * u * u * k, z = 3 * u * k * k, w = k * k * k; p.set(a.x * x + b.x * y + c.x * z + e.x * w, a.y * x + b.y * y + c.y * z + e.y * w, a.z * x + b.z * y + c.z * z + e.z * w); if (d) d.set((b.x - a.x) * u * u + 2 * (c.x - b.x) * u * k + (e.x - c.x) * k * k, (b.y - a.y) * u * u + 2 * (c.y - b.y) * u * k + (e.y - c.y) * k * k, (b.z - a.z) * u * u + 2 * (c.z - b.z) * u * k + (e.z - c.z) * k * k).normalize(); return p; }
  // place and heading at second t after it starts to move
  at(t, p, d) { if (t <= this.lit) { d?.copy(this.d); return p.copy(this.p).addScaledVector(this.d, Math.max(0, t) * this.push - this.depth); } const x = Math.min(this.T, t) - this.lit, s = this.push * x + .5 * this.acc * x * x, { l } = this; let i = 1; while (i < N && l[i] < s) i++; return this.curve(Math.min(1, (i - 1 + (s - l[i - 1]) / Math.max(1e-6, l[i] - l[i - 1])) / N), p, d); }
  burn(t) { return t < this.lit || t > this.T ? 0 : Math.min(1, (t - this.lit) * 7); }
  out(t) { return t * this.push - this.depth > 0; }                                               // false: still in the tube, so do not draw it
  // moves the door for second t: open before it goes, shut when it is far
  step(t) { this.m.open(t < this.lit + 1 ? ease((t - this.from) / .5) : 1 - ease((t - this.lit - 1) / .8)); return this; }
}
export const path = (m, target, v, o) => new Path(m, target, v, o);
// turns the mount of a mouth to a point of the world, inside its limits. Call it after the step of the ship (the step puts every mount back) and before the picture. k: 0 parked, 1 on the target. Returns what is missing, in radians
const QA = new THREE.Quaternion(), QI = new THREE.Quaternion(), ONE = V(1, 1, 1), G = V();
export function point(m, to, k = 1) {
  const t = m.mount; if (!t) return bear(m, to).over; const n = nodeOf(m.x, t), up = n.parent; up.updateWorldMatrix(true, false); M4.copy(up.matrixWorld).invert(); const miss = swing(t, m.of.d, G.copy(to).applyMatrix4(M4).sub(t.at), QA); if (k < 1) QA.slerp(QI.identity(), 1 - ease(k));
  n.matrix.compose(t.at, QA, ONE).multiply(M4.makeTranslation(-t.at.x, -t.at.y, -t.at.z)); n.matrixWorldNeedsUpdate = true; n.updateWorldMatrix(false, true); m.now(); return miss;
}
// the mouths of one kind that belong to the weapon nearest to a place of the ship (its own metres). For a fight that knows only the middle of each module
export function near(x, kinds, p) { let b = Infinity, r = null; for (const k of kinds) for (const m of mouths(x, k)) { const o = m.of.p, d = (o.x - p[0]) ** 2 + (o.y - p[1]) ** 2 + (o.z - p[2]) ** 2; if (d < b) { b = d; r = m; } } return r ? mouths(x, r.kind).filter((m) => m.mod === r.mod && m.name === r.name) : NONE; }
// the mouths of one kind, one list for each gun: a turret with three barrels is one gun. In the order in which the ship was built
export function guns(x, kind) { const c = [], at = new Map(); for (const m of mouths(x, kind)) { const k = m.mod >= 0 ? m.mod : m.part; let l = at.get(k); if (!l) { at.set(k, l = []); c.push(l); } l.push(m); } return c; }
// for a beam: the barrel follows the point until the point lies exactly on its axis, also past the limits of its mount, for a line of light must leave along its barrel. A mount turns round its foot and its barrel can stand beside the foot, so the turn is found in steps. false: a fixed gun, it stays as it is
const F0 = V(), F1 = V(), F2 = V();
export function follow(m, to) {
  const t = m.mount; if (!t) { m.now(); return false; } const n = nodeOf(m.x, t), up = n.parent, d = m.of.d; up.updateWorldMatrix(true, false); M4.copy(up.matrixWorld).invert(); G.copy(to).applyMatrix4(M4).sub(t.at); F0.copy(m.of.p).sub(t.at); F0.addScaledVector(d, -F0.dot(d)); /* how far the barrel stands beside the foot */ QA.identity();
  for (let i = 0; i < 4; i++) { F1.copy(F0).applyQuaternion(QA); turn(t, d, F2.copy(G).sub(F1), out); S.crossVectors(B, C); const rest = Math.asin(Math.max(-1, Math.min(1, d.dot(C)))); QA.setFromAxisAngle(C, out.yaw).multiply(Q1.setFromAxisAngle(S, out.pitch - rest)); }
  n.matrix.compose(t.at, QA, ONE).multiply(M4.makeTranslation(-t.at.x, -t.at.y, -t.at.z)); n.matrixWorldNeedsUpdate = true; n.updateWorldMatrix(false, true); m.now(); return true;
}
// true: nothing of its own hull stands between the mouth and the point. sim: the hull of the ship (sim.js), G: its group
export function clear(m, to, sim, G) {
  M4.copy(G.matrixWorld).invert(); m.now(); F0.copy(m.p).applyMatrix4(M4); F1.copy(to).applyMatrix4(M4).sub(F0).normalize();
  for (const u of sim?.units || NONE) { const R = (u.s * .6) ** 2, a = u.s * 1.2; for (let i = 0; i < u.n; i++) { if (u.own[i] < 0) continue; const c = u.cells[i], x = c[0] - F0.x, y = c[1] - F0.y, z = c[2] - F0.z, l = x * F1.x + y * F1.y + z * F1.z; if (l > a && x * x + y * y + z * z - l * l < R) return false; } } return true;
}
