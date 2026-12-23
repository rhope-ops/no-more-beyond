// The new suits (rig-<faction>.js) in motion, for the films: boarding (show-arms-raid.js) and mining on foot (show-sky-dig.js).
//   const s = await suits(add, 'spc', 'rig2', 3)     three copies of one suit. add(object3d) puts a copy in the scene, s.free() takes all away
//   s.open(k)                                        0 folded, 1 at work (for all copies of this set)
//   s.list[0].pose(p, q, { walk, low, dir, lift })   p, q: where the suit stands. walk: metres walked so far. low: metres that the body goes down on its legs. lift: feet off the ground, 0 to 1. go: 0 stands, 1 walks
//   s.list[0].cut(i)                                 mouth number i of the cutter in the world { p, d, r }
// The legs are part of a solid model. A small addition to the vertex shader moves each leg from its foot up: a planted foot stays where it is while the body goes on. No bones, no work for the processor
//   new Deck(u, from, d, R)                          the height of the hull in a square of 2R, so that a suit stands on the real plates
import { THREE, hullMaterial } from './stage.js';
import { Yard, assemble } from './yard.js';
import { mouths } from './mouths.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { sin, cos, PI, min, max, floor, hypot, abs } = Math, D = PI / 180;
// legs: hip x, z, azimuth in degrees to starboard, length on the ground, half width at the hip, extra width at the foot, share of the step at which it lifts. still: the share of a leg line that lies in the body and does not move
const ray = (l, wide, more) => l.map(([x, z, a, r, ph]) => [x, z, x + cos(a * D) * r, z + sin(a * D) * r, wide, more, ph]);
const GAIT = {
  spc: { still: .12, stride: .9, duty: .72, up: .3, legs: ray([[1.2, .56, 38, 1.2, 0], [1.2, -.56, -42, 1.15, .4], [-.1, .6, 88, 1.25, .6], [-1.45, .56, 145, 1.15, .2], [-1, -.6, -118, 1.25, .8]], .3, .28) },
  exu: { still: .25, stride: .8, duty: .7, up: .24, legs: ray([[1.05, .62, 42, 1.08, 0], [1.05, -.62, -42, 1.08, .5], [-1.2, .62, 138, 1.08, .5], [-1.2, -.62, -138, 1.08, 0]], .3, .2) },
  mma: { stride: .7, duty: .76, up: .22, legs: [[.3, .22, 1.26, 1.08, .35, .75, 0], [-.35, .25, -1.1, 1.2, .35, .75, .5], [-.4, -.2, -1.54, -.86, .35, .75, .75], [.32, -.25, .86, -1.28, .35, .75, .25]] },
  cng: { still: .5, stride: .8, duty: .62, up: .2, legs: ray([[0, 0, 45, 1.3, 0], [0, 0, 135, 1.3, .5], [0, 0, 225, 1.3, 0], [0, 0, 315, 1.3, .5]], .22, .1) },
  jsn: { still: .22, stride: .7, duty: .75, up: .16, legs: [[1.3, .85, 1.3, 2.1, .3, .3, 0], [-1.3, .85, -1.3, 2.1, .3, .3, .5], [1.3, -.85, 1.3, -2.1, .3, .3, .5], [-1.3, -.85, -1.3, -2.1, .3, .3, 0]], far: 1 },
  nmb: { stride: .5, duty: .62, up: .1, two: 1, legs: [[0, .115, 0, .19, 0, 0, 0], [0, -.115, 0, -.19, 0, 0, .5], [.1, -.8, .1, -.5, 0, 0, .1], [.1, -1.3, .1, -1.6, 0, 0, .6], [-.8, -.8, -.8, -.5, 0, 0, .6], [-.8, -1.3, -.8, -1.6, 0, 0, .1]] } };
const HEAD = `uniform mat4 uRoot,uRootI;uniform vec4 uLeg[6];uniform vec3 uLegW[6];uniform vec3 uOff[6];uniform int uLegs;uniform float uTwo;uniform mat3 uAim;
const vec3 PIV=vec3(-.12,1.86,.24);
vec3 gait(vec3 p){vec3 o=vec3(0.);float best=0.;if(uTwo>.5){if(p.z>.155&&p.y>1.8)return uAim*(p-PIV)+PIV-p;int i=-1;float w=0.;if(p.z>-.52){i=p.z>0.?0:1;w=clamp((.98-p.y)/.72,0.,1.);if(abs(p.z)>.33)w=0.;}else{i=(p.x>-.42?2:4)+(p.z<-1.05?1:0);w=clamp((.52-p.y)/.42,0.,1.)*smoothstep(.12,.3,abs(p.z+1.05));}
 for(int k=0;k<6;k++)if(k==i)o=uOff[k]*w;return o;}
 for(int i=0;i<6;i++){if(i>=uLegs)break;vec2 a=uLeg[i].xy,d=uLeg[i].zw-a;float L=dot(d,d),t=dot(p.xz-a,d)/L,q=length(p.xz-a-d*clamp(t,0.,1.3)),z=uLegW[i].z,w=clamp(z>0.?(t-z)/(.86-z):t*1.12-.04,0.,1.)*step(q,uLegW[i].x+uLegW[i].y*clamp(t,0.,1.));if(w>best){best=w;o=uOff[i]*w;}}return o;}
`, MOVE = '\n{vec4 rp=uRootI*modelMatrix*vec4(transformed,1.);vec4 mv=viewMatrix*uRoot*vec4(gait(rp.xyz),0.);mvPosition+=mv;gl_Position=projectionMatrix*mvPosition;}\n';
const wear = (m, u, key, hide) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was?.call(m, s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('void main() {', `${HEAD}void main() {`).replace('#include <project_vertex>', `#include <project_vertex>${MOVE}`).replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined(USE_ENVMAP)||defined(DISTANCE)||defined(USE_SHADOWMAP)||defined(USE_TRANSMISSION)||NUM_SPOT_LIGHT_COORDS>0\n{vec4 rp=uRootI*modelMatrix*vec4(transformed,1.);worldPosition+=uRoot*vec4(gait(rp.xyz),0.);}\n#endif'); if (hide) s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uDrum;void main() {if(uDrum>.5&&${hide})discard;`); }; m.customProgramCacheKey = () => key; return m; };

// what a film can take off a boarding suit: the stolen drum of the Spacers, the two marines who ride on the Union carrier
const HIDE = { spc: 'abs(vO.z)<.9&&distance(vO.xy,vec2(-1.62,1.51))<.462', exu: 'vO.x<-1.765&&vO.y>.66' };
const T0 = V(), T1 = V(), M0 = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), E0 = new THREE.Euler(), PIV = V(-.12, 1.86, .24), mix = (a, b, k) => a + (b - a) * k;
class Suit {
  constructor(set, c) { this.set = set; this.c = c; this.g = c.g; this.node = c.node; this.u = set.u; const G = set.gait, n = G.legs.length, pad = (f) => Array.from({ length: 6 }, (_, i) => f(G.legs[i % n]));
    this.un = { uRoot: { value: new THREE.Matrix4() }, uRootI: { value: new THREE.Matrix4() }, uLeg: { value: pad((l) => new THREE.Vector4(l[0], l[1], l[2], l[3])) }, uLegW: { value: pad((l) => V(l[4], l[5], G.still || 0)) }, uOff: { value: pad(() => V()) }, uLegs: { value: n }, uTwo: { value: G.two || 0 }, uDrum: { value: 0 }, uAim: { value: new THREE.Matrix3() } };
    this.mats = []; const drum = set.key === 'rig2' && HIDE[set.fleet], mat = new Map(); c.g.traverse((o) => { if (!o.isMesh) return; if (o.renderOrder === -.5) { o.visible = false; o.userData.off = 1; return; } const u = o.material.userData.u; if (!u?.uN) return; let m = mat.get(o.material); if (!m) { m = wear(hullMaterial(null, { fine: true, sheen: set.sheen }, u), this.un, `suit${drum ? set.fleet : ''}${set.sheen ? 'p' : ''}`, drum); m.userData.u.uLive = this.live = { value: 1 }; mat.set(o.material, m); this.mats.push(m); } o.material = m; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.customDepthMaterial = set.depth(this); });
    this.up = V(); this.feet = G.legs.map(() => ({ p: V(), on: true })); this.hit = V(); }
  // where the suit is. o.walk: metres walked. o.dir: which way it walks, in its own frame (default +x). o.sway [x, y, z] and o.tilt (a turn): how the body moves over feet that stay
  pose(p, q, o = {}) { const { g, un, set } = this, G = set.gait, w = o.walk || 0, S = G.stride, pace = min(1, o.go ?? 1), ph = w * G.duty / S, dx = o.dir ? o.dir[0] : 1, dz = o.dir ? o.dir[1] : 0, B = this.b ??= V(), t = o.tilt, lift = o.lift || 0; B.set(0, -(o.low || 0) + .018 * pace * sin(ph * 4 * PI), 0); if (o.sway) { B.x += o.sway[0]; B.y += o.sway[1]; B.z += o.sway[2]; }
    g.quaternion.copy(q); g.position.copy(B).applyQuaternion(q).add(p); if (t) { g.quaternion.multiply(t); Q0.copy(t).invert(); } g.updateMatrixWorld(true); un.uRoot.value.copy(g.matrixWorld); un.uRootI.value.copy(g.matrixWorld).invert(); this.up.set(0, 1, 0).applyQuaternion(q);
    for (let i = 0; i < 6; i++) { const l = G.legs[i % G.legs.length], a = ph + l[6], f = a - floor(a), on = f < G.duty, k = on ? .5 - f / G.duty : -.5 + (f - G.duty) / (1 - G.duty), e = on ? k : k * k * k * -2 + k * 1.5, off = un.uOff.value[i], fx = l[2], fz = l[3]; T0.set(fx + dx * e * S * pace, on ? 0 : sin((f - G.duty) / (1 - G.duty) * PI) * G.up * pace, fz + dz * e * S * pace); if (o.feet) T0.add(o.feet[i % o.feet.length]);
      if (lift) { const r = hypot(fx, fz) || 1; T0.set(mix(T0.x, fx - fx / r * .35, lift), mix(T0.y, B.y + .45, lift), mix(T0.z, fz - fz / r * .35, lift)); } const F = this.feet[i]; if (F) { F.on = on && !lift; F.p.copy(T0).applyQuaternion(q).add(p); }
      T0.sub(B); if (t) T0.applyQuaternion(Q0); off.set(T0.x - fx, T0.y, T0.z - fz); }
    return this; }
  // No More Beyond: the laser on the shoulder turns to a point of the world
  aim(to) { const L = T1.copy(to).applyMatrix4(this.un.uRootI.value).sub(PIV).normalize(), y = Math.atan2(-L.z, L.x), z = Math.asin(max(-1, min(1, L.y))); M0.makeRotationFromEuler(E0.set(0, y, z, 'YZX')); this.un.uAim.value.setFromMatrix4(M0); this.aimed = 1; return this; }
  // the drum in the clamps of the Spacers rig: 0 shows it, 1 hides it
  empty(k) { this.un.uDrum.value = k; }
  cut(i = 0) { const l = mouths(this, 'cut'), m = l[i % l.length].now(); if (this.aimed) { m.p.copy(m.of.p).sub(PIV).applyMatrix3(this.un.uAim.value).add(PIV).applyMatrix4(this.g.matrixWorld); m.d.copy(m.of.d).applyMatrix3(this.un.uAim.value).transformDirection(this.g.matrixWorld); } return m; }
  // the small thrusters: fn(place, direction, radius) for each
  jets(fn) { for (const j of this.set.jets) fn(T0.set(...j.p).applyMatrix4(this.g.matrixWorld), T1.set(...j.d).transformDirection(this.g.matrixWorld), j.r); }
  at(x, y, z, o = V()) { return this.g.localToWorld(o.set(x, y, z)); }
  show(on) { this.g.visible = on; }
}
export class Suits {
  constructor(add, m, fleet, key, n) { this.fleet = fleet; this.key = key; this.sheen = m.look.sheen; this.gait = GAIT[fleet]; const y = new Yard(m.pal, 161); m.models.P[key][2](y); this.G = assemble(y, m.look, 3, fleet); this.u = this.G.userData; this.info = this.u.info; this.deps = []; this.list = Array.from({ length: n }, () => { const s = new Suit(this, this.u.instance()); add(s.g); return s; }); this.was = -1; }
  depth(s) { if (this.of === s) return this.dm; this.of = s; const m = this.dm = wear(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), s.un, 'suit-depth'); this.deps.push(m); return m; }
  open(k, t = 0) { const st = this.u.st; if (k === this.was && !t) return; this.was = k; st.t = t; st.open = st.want = k; this.u.step(0, false); for (const s of this.list) { s.g.traverse((o) => { o.matrixWorldNeedsUpdate = true; if (o.userData.off) o.visible = false; }); } }
  get jets() { return this.info.jets || []; }
  dispose() { for (const s of this.list) { s.c.free(); for (const m of s.mats) m.dispose(); } for (const m of this.deps) m.dispose(); this.u.mend(); this.G.traverse((x) => { x.geometry?.dispose(); x.material?.userData?.u?.uAO?.value.dispose(); x.material?.userData?.first?.dispose(); x.material?.dispose?.(); }); }
  free() { this.dispose(); }
}
export async function suits(add, fleet, key, n = 1) { return new Suits(add, await import(`./rig-${fleet}.js`), fleet, key, n); }

// ---------- the ground of a hull. u: the ship (its rest geometry). from: a point on it, d: the way down (into the hull), R: half the side of the square, res: metres between two points
const spins = (p) => { for (; p; p = p.parent) if (p.kind === 'spin') return true; return false; };
export class Deck {
  constructor(u, from, d, R, res = .2, G = null) {
    this.O = V(...from); this.d = V(...d).normalize(); this.up = this.d.clone().negate(); this.x = abs(this.up.x) > .9 ? V(0, 1, 0) : V(1, 0, 0); this.x.addScaledVector(this.up, -this.x.dot(this.up)).normalize(); this.z = V().crossVectors(this.x, this.up); this.R = R; this.res = res; this.G = G; const n = this.n = Math.ceil(2 * R / res) + 1, H = this.H = new Float32Array(n * n).fill(-1e3), a = V(), P = [V(), V(), V()];
    for (const p of u.parts) { if (!p.geo || spins(p)) continue; const A = p.geo.attributes.position.array; for (let o = 0; o < A.length; o += 9) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y1 = -1e9; for (let i = 0; i < 3; i++) { a.set(A[o + i * 3], A[o + i * 3 + 1], A[o + i * 3 + 2]).sub(this.O); const q = P[i].set(a.dot(this.x), a.dot(this.up), a.dot(this.z)); x0 = min(x0, q.x); x1 = max(x1, q.x); z0 = min(z0, q.z); z1 = max(z1, q.z); y1 = max(y1, q.y); } if (x1 < -R || x0 > R || z1 < -R || z0 > R || y1 < -30) continue;
        const [A0, B0, C0] = P, det = (B0.z - C0.z) * (A0.x - C0.x) + (C0.x - B0.x) * (A0.z - C0.z); if (abs(det) < 1e-9) continue; for (let i = max(0, Math.ceil((x0 + R) / res)); i <= min(n - 1, floor((x1 + R) / res)); i++) for (let j = max(0, Math.ceil((z0 + R) / res)); j <= min(n - 1, floor((z1 + R) / res)); j++) { const x = i * res - R, z = j * res - R, l = ((B0.z - C0.z) * (x - C0.x) + (C0.x - B0.x) * (z - C0.z)) / det, m = ((C0.z - A0.z) * (x - C0.x) + (A0.x - C0.x) * (z - C0.z)) / det; if (l < -1e-4 || m < -1e-4 || l + m > 1.0001) continue; const y = l * A0.y + m * B0.y + (1 - l - m) * C0.y; if (y > H[i * n + j]) H[i * n + j] = y; } } }
  }
  // height over the point `from` at x, z of the square
  h(x, z) { const { n, R, res, H } = this, i = min(n - 1, max(0, Math.round((x + R) / res))), j = min(n - 1, max(0, Math.round((z + R) / res))); return H[i * n + j]; }
  // the plane on which a suit of radius r stands: { y, slope x, slope z }
  plane(x, z, r = 1.5) { let s = 0, sx = 0, sz = 0, m = -1e3; for (let i = 0; i < 8; i++) { const a = i * PI / 4, c = cos(a), e = sin(a), y = max(-3, this.h(x + c * r, z + e * r)); s += y; sx += y * c; sz += y * e; m = max(m, y); } return [s / 8, sx / 4 / r, sz / 4 / r, m]; }
  // to the rest space of the ship, or to the world when the ship group was given
  to(x, y, z, o = V()) { o.copy(this.O).addScaledVector(this.x, x).addScaledVector(this.up, y).addScaledVector(this.z, z); return this.G ? this.G.localToWorld(o) : o; }
  way(x, y, z, o = V()) { o.set(0, 0, 0).addScaledVector(this.x, x).addScaledVector(this.up, y).addScaledVector(this.z, z); return this.G ? o.transformDirection(this.G.matrixWorld) : o; }
  // puts a suit at x, z of the square, looking along yaw (0 = +x, to +z), y metres above the plates
  stand(s, x, z, yaw, o = {}) { const [y, a, b] = o.plane || this.plane(x, z, o.r); const n = T0.set(-a, 1, -b).normalize(), f = T1.set(cos(yaw), 0, sin(yaw)); f.addScaledVector(n, -f.dot(n)).normalize(); const F = this.way(f.x, f.y, f.z, V()), N = this.way(n.x, n.y, n.z, V()), S = V().crossVectors(F, N); M0.makeBasis(F, N, S); (this.q ??= new THREE.Quaternion()).setFromRotationMatrix(M0); return s.pose(this.to(x, y + (o.y || 0), z, this.p ??= V()), this.q, o); }
}
