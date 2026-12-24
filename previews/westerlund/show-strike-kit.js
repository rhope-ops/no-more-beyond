// Tools for the films of show-mines-strike.js: machines in the skin of a faction, thick steel cable, forged chain, a hole that something heavy has made, and things that stay on a hull that moves or breaks.
// Every place in these films is a function of the second, so a film can jump. Only the damage simulation remembers.
import { Film, THREE, V, ease, mix } from './show-damage-kit.js';
import { Fx, rnd, sat } from './show-weapons-kit.js';
import { hullMaterial } from './stage.js';
import { Kit, M } from './kit.js';
export { Film, THREE, V, ease, mix, Kit, M, rnd, sat };
export const XX = V(1, 0, 0), YY = V(0, 1, 0), ZZ = V(0, 0, 1), PI = Math.PI, TAU = PI * 2;
const A = V(), B = V(), C = V(), S1 = V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), MX = new THREE.Matrix4();
export const quiet = (s) => { s.scuttles = false; s.nerve = 99; for (const u of s.units) { u.fuel.fill(0); } };
// brighter metal than the ships of the dark factions, so that a small machine stays readable
export const style = async (f, pal, look) => { const m = await import(`./fleet-${f}.js`); return { pal: { ...m.pal, ...pal }, look: { ...m.look, ...look } }; };

export async function open(ctx, o) {
  const f = new Film(ctx, o), fx = f.fx = new Fx(f.scene, { streaks: 1700, puffs: 420, bits: 200, ...o.fx }); f.trash.push(fx); ctx.undo?.(() => { for (const x of f.trash) x.dispose(); });
  f.shot = (t, w, dt) => { fx.begin(); for (const g of f.gears || []) g.n = 0; f.draw(t, w, dt); for (const g of f.gears || []) g.end(); fx.end(); }; return f;
}

// n copies of one machine: one draw call. Set live (0 dark, 1 lit) and tint; put() or aim() each copy in each picture
export class Gear {
  constructor(f, st, n, build, o = {}) { const k = new Kit({ ...st.pal, ...o.pal }, o.seed || 7); build(k); this.geo = o.geo || k.build(); this.mat = hullMaterial(this.geo, { ...st.look, fine: true, panel: 1.6, ...o.look, seed: o.seed || 3 }); this.u = this.mat.userData.u; this.m = new THREE.InstancedMesh(this.geo, this.mat, n); this.m.frustumCulled = false; this.m.castShadow = o.shadow ?? true; this.m.receiveShadow = true; f.scene.add(this.m); this.n = 0; f.trash.push(this); (f.gears ??= []).push(this); }
  set live(x) { this.u.uLive.value = x; }
  put(p, q, s = 1) { if (this.n < this.m.instanceMatrix.count) this.m.setMatrixAt(this.n++, MX.compose(p, q, typeof s === 'number' ? S1.setScalar(s) : s)); }
  aim(p, d, roll = 0, s = 1) { Q.setFromUnitVectors(XX, d); if (roll) Q.premultiply(Q2.setFromAxisAngle(d, roll)); this.put(p, Q, s); }
  // on another machine that stands at p, q: place at, then a turn of its own
  on(p, q, at, turn, s = 1) { A.copy(at).applyQuaternion(q).add(p); Q.copy(q); if (turn) Q.multiply(turn); this.put(A, Q, s); }
  end() { this.m.count = this.n; this.m.visible = this.n > 0; this.m.instanceMatrix.needsUpdate = true; }
  dispose() { this.m.removeFromParent(); this.m.dispose(); this.geo.dispose(); this.u.uAO?.value.dispose(); this.mat.userData.first?.dispose(); this.mat.dispose(); }
}
class Plain { constructor(f, geo, mat, n) { this.m = new THREE.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true; f.scene.add(this.m); this.n = 0; f.trash.push(geo, mat, this); (f.gears ??= []).push(this); } dispose() { this.m.removeFromParent(); this.m.dispose(); } }
Object.assign(Plain.prototype, { put: Gear.prototype.put, aim: Gear.prototype.aim, end: Gear.prototype.end });

// ---------- steel cable: six strands round a core, real metal with light and shadow. Each piece turns by half a lay, so the strands run on from piece to piece
export class Rope extends Plain {
  constructor(f, n, color = '#8e8a82') { const p = [], nn = [], I = [], K = 36, R = 5; for (let i = 0; i <= R; i++) for (let j = 0; j <= K; j++) { const u = i / R, a = j / K * TAU, b = a - u * PI, l = Math.abs(Math.cos(b * 3)), r = .74 + .26 * Math.sqrt(l), s = -Math.sign(Math.cos(b * 3)) * Math.sin(b * 3) * .75; p.push(u, Math.cos(a) * r, Math.sin(a) * r); A.set(0, Math.cos(a) + Math.sin(a) * s, Math.sin(a) - Math.cos(a) * s).normalize(); nn.push(A.x, A.y, A.z); }
    for (let i = 0; i < R; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(I); super(f, g, new THREE.MeshStandardMaterial({ color, metalness: .78, roughness: .42, envMapIntensity: 2.4, side: THREE.DoubleSide }), n); }
  // through at(u, out), u from 0 to 1. r: radius. The pieces are longest where the cable is straight
  run(at, len, r, from = 0) { const n = Math.max(1, Math.min(60, Math.ceil(len / (r * 7)))); at(from, A); for (let i = 1; i <= n; i++) { at(from + (1 - from) * i / n, B); C.subVectors(B, A); const l = C.length(); if (l > 1e-4) { Q.setFromUnitVectors(XX, C.multiplyScalar(1 / l)); if (this.n < this.m.instanceMatrix.count) this.m.setMatrixAt(this.n++, MX.compose(A, Q, S1.set(l * 1.01, r, r))); } A.copy(B); } }
}
// a cable from a to b: slack hangs in a wave that dies when the winch pulls. slack: metres to the side
export const line = (a, b, slack, seed, t = 0) => (u, o) => { o.lerpVectors(a, b, u); if (slack > .01) { const s = Math.sin(u * PI) * slack; o.y += s * (Math.sin(u * 5.1 + seed) * .8 + .25 * Math.sin(u * 13 + t * 3 + seed)); o.z += s * Math.cos(u * 6.3 + seed * 2 + t) * .7; o.x += s * .4 * Math.sin(u * 8 + seed * 3); } return o; };

// ---------- the hull
const plates = (a) => a.u.parts.filter((p) => p.unit != null && p.geo && p.lat?.start), E1 = V(), E2 = V(), PV = V(), TV = V(), QV = V();
// first metal on the way from o along d, in the rest space of the ship: { p, n, c }, c: a cell close to it that can be followed
export function probe(a, o, d) {
  let best = Infinity; const n = V(); d = d.clone().normalize();
  for (const p of plates(a)) { const q = p.geo.attributes.position.array; for (let t = 0; t < q.length; t += 9) { E1.set(q[t + 3] - q[t], q[t + 4] - q[t + 1], q[t + 5] - q[t + 2]); E2.set(q[t + 6] - q[t], q[t + 7] - q[t + 1], q[t + 8] - q[t + 2]); PV.crossVectors(d, E2); const e = E1.dot(PV); if (Math.abs(e) < 1e-9) continue; TV.set(o.x - q[t], o.y - q[t + 1], o.z - q[t + 2]); const u = TV.dot(PV) / e; if (u < 0 || u > 1) continue; QV.crossVectors(TV, E1); const v = d.dot(QV) / e; if (v < 0 || u + v > 1) continue; const l = E2.dot(QV) / e; if (l > 0 && l < best) { best = l; n.crossVectors(E1, E2).normalize(); } } }
  if (best === Infinity) return null; if (n.dot(d) > 0) n.negate(); const p = o.clone().addScaledVector(d, best); return { p, n, d, c: a.cell(p.x, p.y, p.z) };
}
// where a point and a direction of the hull are now, in the world. false: that piece is gone
const T3 = [0, 0, 0];
export function ride(a, h, p, n) { const S = a.sim, o = h.c ? S.units[h.c.u.id].own[h.c.i] : -1; if (!(o >= 0)) return false; const k = S.chunks[o]; if (p) { T3[0] = h.p.x; T3[1] = h.p.y; T3[2] = h.p.z; const q = S.place(k, T3); p.set(q[0], q[1], q[2]); a.G.localToWorld(p); } if (n) { const q = k.body.q; n.copy(h.n).applyQuaternion(Q.set(q[0], q[1], q[2], q[3])).applyQuaternion(a.G.quaternion); } return true; }
export const throttle = (a, k) => { for (const p of a.u.parts) if (p.plume) { p.plume.visible = k > .01; if (k > .01) p.plume.userData.u.uG.value *= k; } };
export const off = (S) => { S.reactor = { state: 'off', until: 0 }; S.wire(); };
export const calm = (S, k = .97) => { S.fires.clear(); for (const b of S.bodies) if (b.chunks.size) { b.vent = 0; if (b.m > S.whole * .03) for (let i = 0; i < 3; i++) { b.v[i] *= k; b.o[i] *= k; } } };
// a body of the simulation goes exactly where the film wants it. p and q in the space of the ship
export const place = (b, p, q) => { for (let i = 0; i < 3; i++) { b.p[i] = p.getComponent(i); b.v[i] = b.o[i] = 0; } b.q[0] = q.x; b.q[1] = q.y; b.q[2] = q.z; b.q[3] = q.w; };

// ---------- a hole in thick plate. x = out. The plate is bent in where the thing went through, thrown up at the edge, black behind
export const wound = (k, r = 1, n = 11) => { k.cyl(-.02 * r, .05 * r, r * 1.02, r * 1.02, 0, 0, 'void', M.void, 'round'); for (let i = 0; i < n; i++) { const w = (i + .3 * rnd(i * 7)) / n * TAU, l = .28 + .42 * rnd(i * 3 + 2), h = .16 + .4 * rnd(i * 5 + 1), g = .82 * PI / n; k.at(0, 0, 0, (q) => { const p = (x, y, a) => new THREE.Vector3(x * r, Math.cos(a) * y * r, Math.sin(a) * y * r), c = q.c(i % 3 ? 'torn' : 'hull2'); const b0 = p(0, .84, -g), b1 = p(0, .84, g), m0 = p(h * .45, 1.0, -g * .9), m1 = p(h * .5, 1.02, g * .8), t = p(h, 1.02 + l, (rnd(i) - .5) * g), o0 = p(-.01, 1.28, -g), o1 = p(-.01, 1.3, g); q.quad(b0, m0, m1, b1, c, M.bare); q.tri(m0, t, m1, c, M.bare); q.tri(m0, o0, t, c, M.bare); q.tri(t, o1, m1, c, M.bare); q.tri(o0, o1, t, c, M.bare); }, w); } };
export const TORN = { torn: '#6d6c69' };
// hot metal round a hole that cools. a: seconds since it was made
export const ember = (fx, p, n, r, a, seed = 0) => { if (a < 0 || a > 9) return; const h = Math.exp(-a * .45); C.set(n.y, n.z, n.x).cross(n).normalize(); B.crossVectors(n, C); for (let i = 0, m = 14; i < m; i++) { const q = i / m * TAU, e = (i + 1) / m * TAU, s = r * (.95 + .08 * rnd(i + seed)), g = h * (.55 + .8 * rnd(i * 3 + seed)); fx.line(p.x + (C.x * Math.cos(q) + B.x * Math.sin(q)) * s + n.x * .2 * r, p.y + (C.y * Math.cos(q) + B.y * Math.sin(q)) * s + n.y * .2 * r, p.z + (C.z * Math.cos(q) + B.z * Math.sin(q)) * s + n.z * .2 * r, p.x + (C.x * Math.cos(e) + B.x * Math.sin(e)) * s + n.x * .2 * r, p.y + (C.y * Math.cos(e) + B.y * Math.sin(e)) * s + n.y * .2 * r, p.z + (C.z * Math.cos(e) + B.z * Math.sin(e)) * s + n.z * .2 * r, r * .07, r * .07, 3 * g, 1.1 * g * h, .3 * g * h * h); } };
// thrust: a hot throat and a long thin plume. d: the way the gas goes
export const jet = (fx, p, d, r, l, k, c = [1.5, 1.1, .75]) => { if (k < .01) return; fx.line(p.x + d.x * l * k, p.y + d.y * l * k, p.z + d.z * l * k, p.x, p.y, p.z, r * .5, r * 1.15, c[0] * 1.3 * k, c[1] * 1.3 * k, c[2] * 1.3 * k, 0, 1); fx.line(p.x + d.x * l * .35 * k, p.y + d.y * l * .35 * k, p.z + d.z * l * .35 * k, p.x, p.y, p.z, r * .3, r * .7, c[0] * 5 * k, c[1] * 5 * k, c[2] * 5 * k, 0, 1); fx.puff(p.x, p.y, p.z, r * 4.5, c[0] * 2 * k, c[1] * 2 * k, c[2] * 2 * k); };
// cold gas from a small nozzle: short and white
export const cold = (fx, p, d, s, k, seed = 0) => { if (k < .02) return; for (let i = 0; i < 6; i++) { const u = (i + rnd(seed + i)) / 6; fx.puff(p.x + d.x * s * 5 * u, p.y + d.y * s * 5 * u, p.z + d.z * s * 5 * u, s * (.3 + 1.1 * u), .3 * k * (1 - u), .32 * k * (1 - u), .35 * k * (1 - u), .1 * k * (1 - u), 1, rnd(i + seed)); } };
export const bezier = (P0, P1, P2, P3, k, o, d) => { const u = 1 - k; o.set(0, 0, 0).addScaledVector(P0, u * u * u).addScaledVector(P1, 3 * u * u * k).addScaledVector(P2, 3 * u * k * k).addScaledVector(P3, k * k * k); if (d) d.set(0, 0, 0).addScaledVector(P0, -u * u).addScaledVector(P1, u * u - 2 * u * k).addScaledVector(P2, 2 * u * k - k * k).addScaledVector(P3, k * k).normalize(); return o; };
