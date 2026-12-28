// The trails behind the tips and the drives of a ship: thin and pale while it glides, broad and thick as smoke when it burns hard. They show how fast a ship goes, how hard it turns and how far away it is.
//   const T = new Trails(scene, { n: 12, long: 56 })   T.add(k, place, strength, now) for each trail in each picture   T.send(now)   T.clear()
// One draw call for all of them. A trail is a row of pieces between two places. It remembers where the tip was, so the film must run forward; a jump back clears it. now: seconds of the film
import { THREE, NOISE, OVER, SAFE, volume } from './fx-core.js';
export const LIFE = 1.5, EVERY = .035; // s that a piece stays · s between two places that are kept
const NONE = new THREE.Vector3();
export class Trails {
  constructor(scene, { n = 12, long = 46, tint = [] } = {}) {
    this.n = n; this.long = long; this.scene = scene; const m = n * long, g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = {};
    for (const k of ['iA', 'iB', 'iU', 'iV', 'iC', 'iW', 'iX']) { const a = this.a[k] = new THREE.InstancedBufferAttribute(new Float32Array(m * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } this.a.iA.array.fill(-1e3); this.a.iB.array.fill(-1e3); g.instanceCount = m;
    this.u = { uW: { value: 0 }, uN: { value: volume() } }; this.rows = Array.from({ length: n }, (_, i) => ({ at: 0, last: null, t: -1e3, s: 0, w: 1, c: tint[i] || [.8, .9, 1], run: 0 })); // iA, iB: a place and when it was there. iU, iV: the way of the tip there and how strong. iC: colour and width
    this.mat = new THREE.ShaderMaterial({ ...OVER, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `attribute vec4 iA,iB,iU,iV,iC,iW,iX;uniform float uW;varying vec4 vC;varying vec3 vK;varying float vS;void main(){float e=position.x;vec4 q=mix(iA,iB,e),u=mix(iU,iV,e);float age=(uW-q.w)/${LIFE.toFixed(2)};vec4 p=viewMatrix*vec4(q.xyz+mix(iW.xyz,iX.xyz,e)*(uW-q.w),1.);vec3 d=normalize(mat3(viewMatrix)*u.xyz+1e-5),s=cross(d,normalize(p.xyz));float sl=length(s);s=sl>1e-3?s/sl:vec3(0.,1.,0.);
      float st=u.w,w=iC.w*(.3+.6*st+(1.6+3.6*st)*pow(clamp(age,0.,1.),.7)),m=-p.z*.0011/projectionMatrix[1][1]*2.;vS=min(1.,w/m+.12);w=max(w,m);p.xyz+=s*position.y*w;vC=vec4(iC.rgb,st);vK=vec3(position.y,age,q.w*7.);gl_Position=(iA.w<-900.||iB.w<-900.||age>1.||st<.004||p.z>-.5)?vec4(2.,2.,2.,1.):projectionMatrix*p;}`,
      fragmentShader: `varying vec4 vC;varying vec3 vK;varying float vS;${NOISE}void main(){float a=clamp(vK.y,0.,1.),y=vK.x;float n=T(vec3(vK.z*.045,y*.10+.3,vK.z*.012)).r*.6+T(vec3(vK.z*.13,y*.24,.7)).a*.4;float body=exp(-y*y*(3.2-1.6*a))-.04;body=max(0.,body)*mix(1.,smoothstep(.30+.18*a,.72,n)*1.7,smoothstep(.02,.35,a));float k=body*vC.a*(.62*pow(1.-a,3.)+.5*exp(-a*9.))*vS;float hot=exp(-a*12.)*vC.a;vec3 c=vC.rgb*(.5+1.9*hot)+vec3(1.,.75,.45)*hot*.6;gl_FragColor=vec4(c*k,clamp(k*.42,0.,.6));${SAFE}}` });
    this.m = new THREE.Mesh(g, this.mat); this.m.frustumCulled = false; this.m.renderOrder = 4.5; scene.add(this.m); this.way = new THREE.Vector3();
  }
  // s: 0 to 1 and more, how hard the ship pulls now. w: width in metres at the tip. wind: how fast the smoke streams away, m/s of the film. Without it the tips of a ship that spins draw knots round its hull
  add(k, p, s, now, w = 1, wind = NONE) {
    const r = this.rows[k]; if (!r) return; if (now < r.t - .001 || now > r.t + .6) { r.last = null; r.at = 0; this.wipe(k); } if (!r.last) { r.last = { p: p.clone(), t: now, s, d: new THREE.Vector3(1, 0, 0), w: wind.clone() }; r.t = now; r.s = s; return; } r.s += (s - r.s) * .35; const fresh = now - r.last.t >= EVERY; this.way.copy(p).sub(r.last.p); const l = this.way.length(); if (l < .01) { r.t = now; return; } this.way.divideScalar(l);
    // the piece at the tip moves with it until it is long enough, then the next one begins
    const i = (k * this.long + r.at) * 4, { iA, iB, iU, iV, iC, iW, iX } = this.a, q = r.last; iW.array.set([q.w.x, q.w.y, q.w.z, 0], i); iX.array.set([wind.x, wind.y, wind.z, 0], i); iA.array.set([q.p.x, q.p.y, q.p.z, q.t], i); iB.array.set([p.x, p.y, p.z, now], i); iU.array.set([q.d.x, q.d.y, q.d.z, q.s], i); iV.array.set([this.way.x, this.way.y, this.way.z, r.s], i); iC.array.set([...r.c, w], i); this.news = true;
    r.t = now; if (fresh) { q.p.copy(p); q.t = now; q.s = r.s; q.d.copy(this.way); q.w.copy(wind); r.at = (r.at + 1) % this.long; }
  }
  wipe(k) { const f = k * this.long * 4, n = this.long * 4; this.a.iA.array.fill(-1e3, f, f + n); this.a.iB.array.fill(-1e3, f, f + n); this.news = true; }
  // the trails of this ship are gone with it (it folded)
  send(now) { this.u.uW.value = now; if (!this.news) return; this.news = false; for (const a of Object.values(this.a)) a.needsUpdate = true; }
  clear() { for (const [k, r] of this.rows.entries()) { r.last = null; r.at = 0; r.t = -1e3; this.wipe(k); } }
  dispose() { this.m.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}
// how thick a trail is. a: acceleration in km/s², w: how fast the ship turns in radians/s, both of the rules. A crew stands about 1 km/s², a ship of machines four times that
export const strength = (a, w = 0) => { const x = Math.max(0, a - .12) / 3 + Math.max(0, w - .12) * .45; return .05 + 1.05 * (1 - Math.exp(-x * 1.9)); };
