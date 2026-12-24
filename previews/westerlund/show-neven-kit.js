// Tools for the neven films (show-neven.js): a hull that folds into a point or is pushed out of it, and a film that has them ready.
import { THREE, hullMaterial } from './stage.js';
import { Kit } from './kit.js';
import { Film, V, ease, mix } from './show-damage-kit.js';
import { Fx, Swarm, way, flame } from './show-weapons-kit.js';
import { hotHull } from './fx-fire.js';
import { mouths, next } from './mouths.js';

export const rn = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const VI = [.62, .3, 1.5], NIL = V(1e-3, 0, 0), WELLS = 4;
export const quiet = (s) => { s.scuttles = false; s.nerve = 9; for (const u of s.units) u.fuel.fill(0); }, slow = (b, k) => { for (let i = 0; i < 3; i++) { b.v[i] *= k; b.o[i] *= k; } };

// ---------- the fold. The hull runs into a point as cloth through a ring: r'^3 = r^3 - reach^3, with pleats, because the plates have too much width for the smaller circle. A reach below 0 pushes out: the hull opens round an empty ball.
// uNvP: point in the world, reach in metres. uNvN: the way out of the hull there, size of the pleats. uNvB: bend of the whole ship (radians), length of the hinge, radius in which the lamps are out, violet light in the seams. uNvX: the long axis
const MOVE = `uniform vec4 uNvP[${WELLS}],uNvN[${WELLS}],uNvB;uniform vec3 uNvX;varying vec4 vNv;
vec3 nvTurn(vec3 d,float x){float a=uNvB.x*smoothstep(0.,uNvB.y,abs(x))*sign(x),y=dot(d,uNvN[0].xyz),c=cos(a),s=sin(a),h=dot(d,uNvX);return d-uNvX*h-uNvN[0].xyz*y+uNvX*(h*c-y*s)+uNvN[0].xyz*(y*c+h*s);}
vec3 nvFold(vec3 v){vNv=vec4(0.,0.,9.,1e5);if(uNvP[0].w==0.&&uNvB.z<=0.)return v;mat3 m=mat3(modelMatrix);vec3 p=(modelMatrix*vec4(v,1.)).xyz;vNv.w=distance(p,uNvP[0].xyz);
for(int i=0;i<${WELLS};i++){float K=uNvP[i].w;if(K==0.)continue;vec3 q=p-uNvP[i].xyz,n=uNvN[i].xyz;float r=max(length(q),.01),s=pow(max(r*r*r-K*K*K,0.),.33333),t=1.-min(s/r,1.);if(K<0.){t=.5*max(0.,1.-r/s);}
 vec3 e=normalize(cross(n,abs(n.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.)));float f=atan(dot(q,cross(n,e)),dot(q,e)),w=sin(f*9.+2.1*sin(f*2.+float(i))+1.3*sin(f*5.));p=uNvP[i].xyz+q*(s/r)+n*w*uNvN[i].w*t*(1.-t)*4.*min(abs(K),s);if(t>vNv.x){vNv.x=t;vNv.y=w;}vNv.z=min(vNv.z,s/max(abs(K),1.));}
if(uNvB.x!=0.){vec3 d=p-uNvP[0].xyz;p=uNvP[0].xyz+nvTurn(d,dot(d,uNvX));}return (p-modelMatrix[3].xyz)*m/dot(m[0],m[0]);}
`;
// where the hull is folded the light comes from the real shape; deep in the fold it is dark, and thin violet light runs in the seams
const FRAG = `varying vec4 vNv;uniform vec4 uNvB;\n`, NORMAL = `if(vNv.x>.015){vec3 g=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));if(dot(g,vViewPosition)<0.)g=-g;normal=normalize(mix(normal,g,smoothstep(.015,.12,vNv.x)*.85));}`,
  LAMPS = `totalEmissiveRadiance*=smoothstep(uNvB.z*.9,uNvB.z*1.05+.1,vNv.w);`, OUT = `if(vNv.x>.01){float nd=smoothstep(.1,1.15,vNv.z);outgoingLight*=mix(1.,.05+.95*nd,smoothstep(.02,.4,vNv.x));float se=smoothstep(.2,1.,-vNv.y),sl=1.-abs(vNv.y+.93)*9.;outgoingLight+=vec3(.34,.13,1.)*uNvB.w*smoothstep(.06,.6,vNv.x)*(se*.05+max(0.,sl)*1.3)*smoothstep(.0,.25,vNv.z);}`;
function pleat(m, u) {
  if (m.userData.nv) return; m.userData.nv = true;
  if (m.isShaderMaterial) { if (!/vec4 mvPosition=vec4\(transformed/.test(m.vertexShader)) return; Object.assign(m.uniforms, u); m.vertexShader = m.vertexShader.replace('void main(){', MOVE + 'void main(){').replace('vec4 mvPosition=vec4(transformed', 'transformed=nvFold(transformed);vec4 mvPosition=vec4(transformed'); }
  else { const old = m.onBeforeCompile, key = m.customProgramCacheKey, std = m.isMeshStandardMaterial; m.onBeforeCompile = (s, r) => { old.call(m, s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('void main() {', MOVE + 'void main() {').replace('#include <project_vertex>', `transformed=nvFold(transformed);${std ? 'if(uNvB.x!=0.){vec3 wn=mat3(modelMatrix)*objectNormal;vNormal=normalize(mat3(viewMatrix)*nvTurn(wn,dot((modelMatrix*vec4(transformed,1.)).xyz-uNvP[0].xyz,uNvX)));}' : ''}\n#include <project_vertex>`);
    if (std) { let f = s.fragmentShader; const i = f.lastIndexOf('void main() {'); f = f.slice(0, i) + FRAG + f.slice(i); const put = (a, b) => { const j = f.lastIndexOf(a); if (j >= 0) f = f.slice(0, j) + b + f.slice(j + a.length); }; put('#include <lights_physical_fragment>', `${NORMAL}\n${LAMPS}\n#include <lights_physical_fragment>`); put('#include <opaque_fragment>', `${OUT}\n#include <opaque_fragment>`); s.fragmentShader = f; } }; m.customProgramCacheKey = () => `${key.call(m)}-nv`; }
  m.needsUpdate = true;
}

export class Nev extends Film {
  constructor(ctx, o) { super(ctx, o); this.fx = new Fx(this.scene, { streaks: 900, puffs: 160, bits: 90, ...o.fx }); this.trash.push(this.fx); }
  async ship(...q) {
    const a = await super.ship(...q), u = a.nv = a.u.nv ??= { uNvP: { value: Array.from({ length: WELLS }, () => new THREE.Vector4()) }, uNvN: { value: Array.from({ length: WELLS }, () => new THREE.Vector4(0, 1, 0, 0)) }, uNvB: { value: new THREE.Vector4(0, 1, 0, 0) }, uNvX: { value: V(1, 0, 0) } }, flat = () => { for (const p of u.uNvP.value) p.w = 0; u.uNvB.value.set(0, 1, 0, 0); };
    flat(); this.trash.push({ dispose: flat }); this.soak(a); const { reset } = a; a.reset = () => { reset.call(a); flat(); this.soak(a); }; return a;
  }
  // a ship outside the picture: its engine light is drawn from the start, so that no program is made in the film
  async extra(...o) { const c = await super.extra(...o); c.g.traverse((m) => { if (m.material?.isShaderMaterial) m.frustumCulled = false; }); return c; }
  // the heat of fx-fire.js comes first: it knows a hull by the name of its program, and the fold changes that name
  soak(a) { let todo = false; a.G.traverse((o) => { for (const m of [o.material, o.customDepthMaterial]) if (fits(m) && !m.userData.nv) todo = true; }); if (!todo) return; hotHull(a.G); a.G.traverse((o) => { for (const m of [o.material, o.customDepthMaterial]) if (fits(m)) { if (m === o.material && /^skin/.test(m.customProgramCacheKey())) a.ribs = o; pleat(m, a.nv); } }); }
  // the pictures of these films show no people
  spilled() {}
  // new pieces and torn edges of a hull get the same fold: a short look at each picture
  step(t, dt) { super.step(t, dt); for (const a of this.ships) { this.soak(a); if (a.ribs) a.ribs.visible = true; /* the torn frames: their program is made at the start, also when the first hit tears none */ } }
  // well i of ship a: point in the world, the way out, reach, size of the pleats
  fold(a, i, p, n, reach, pleats = .35) { a.nv.uNvP.value[i].set(p.x, p.y, p.z, reach); a.nv.uNvN.value[i].set(n.x, n.y, n.z, pleats); }
  mood(a, bend, dark, seams) { a.nv.uNvB.value.set(bend, 85, dark, seams); a.nv.uNvX.value.set(1, 0, 0).transformDirection(a.G.matrixWorld); const n = a.nv.uNvN.value[0], x = a.nv.uNvX.value, d = n.x * x.x + n.y * x.y + n.z * x.z; B.set(n.x - x.x * d, n.y - x.y * d, n.z - x.z * d).normalize(); n.set(B.x, B.y, B.z, n.w); }
  // a machine that is not part of a ship model
  gear(pal, look, build, parent = this.scene) { const k = new Kit({ nev: '#8a55ff', ...pal }, 9); build(k); const g = k.build(), m = hullMaterial(g, { fine: true, seed: 5, ...look }), o = this.mesh(g, m, parent); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.trash.push({ dispose() { m.userData.u.uAO?.value.dispose(); m.userData.first?.dispose(); } }); o.u = m.userData.u; return o; }
  twin(o, parent = this.scene) { const m = new THREE.Mesh(o.geometry, o.material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m); this.loose.push(m); return m; }
  // a hit without the flash of the simulation, for effects that must run back
  still_(fn) { fn(); for (const a of this.ships) a.sim.fx.length = 0; for (const q of this.vfx?.ships || []) q.ev.length = 0; }
  // the sun and its shadow for one shot
  sunAt(id, p, r) { if (this.lit === id) return; this.lit = id; this.light(p, r); }
}
const B = V(), fits = (m) => m && !m.isPointsMaterial && (m.isMeshStandardMaterial || m.isMeshDepthMaterial || m.isShaderMaterial);
// the opening from which a ship shoots: the first of these kinds that it has
export const gunOf = (c, ...kinds) => { (c.g || c.G).updateMatrixWorld(true); for (const k of kinds) { const m = mouths(c, k); if (m.length) return m[0]; } return mouths(c)[0]; };
// a warhead as a pure function of its age a: it can run back. s: 1 is one heavy missile
const BSP = { n: 150, wide: 1, life: 2.6, tail: .07 }, BPL = { n: 34, wide: 1, hot: 1 }, BB = { d: V(), life: 3.4, dust: 1.1, grow: 4.4 }, WARM = [1, 1, 1];
export const bang = (f, p, n, a, s, seed, tint = WARM, gain = 1, back = false, spark) => { if (a < 0 || a > 5) return; const { fx } = f, q = Math.exp(-a * 9), r = s * 24; if (q > .02 && !back) { fx.glow(p, r * 3.2, tint, 5 * q * gain); fx.glow(p, r * 1.1, tint, 11 * q * gain, 3); } BB.d.copy(n).multiplyScalar(.7); BB.tint = tint; BB.heat = spark ? 5.5 : 2.9; BB.life = spark ? 1.5 : 3; BB.seed = seed; BB.gas = gain; f.vfx?.blasts.now(p, r, a, BB); BSP.v = r * 9; BSP.w = r * .012; BSP.seed = seed; BSP.c = spark; fx.sparks(p, n, a, BSP); BPL.v = r * 2.6; BPL.s = r * .22; BPL.seed = seed; fx.plates(p, n, a, BPL); };
// one missile that leaves a real cell of ship c, burns, flies dark, burns again and arrives at p in second T. up: metres of the cold start
export class Missile {
  constructor(f, c, { style = 'bus', cell = 0, pal, size = 1 } = {}) { this.f = f; this.m = new Swarm(f.scene, 1, style, pal, { panel: .9 }); f.trash.push(this.m); this.size = size; c.g.updateMatrixWorld(true); const m = next(c, 'cells', cell) || mouths(c)[0]; this.p = m.p.clone(); this.d = m.d.clone(); this.P = V(); this.D = V(); this.w = null; }
  aim(to, from, T0, T, side = NIL) { const l = to.distanceTo(this.p); this.T0 = T0; this.T = T; this.w = [this.p, this.p.clone().addScaledVector(this.d, Math.min(300, l * .25)), to.clone().addScaledVector(from, -l * .4).add(side), to.clone()]; return this; }
  show(w) { const { m, f, P, D } = this, k = (w - this.T0) / (this.T - this.T0); m.begin(); if (k > 0 && k < 1) { way(this.w, k * (.45 + .55 * k), P, D); m.put(P, D, w * .3, this.size); flame(f.fx, P, D, this.size, ease(.02, .06, k)); } m.end(); }
}
// a loose thing goes out, gets slow, stands still, and comes back faster and faster. d: seconds, gap: seconds from start to start. The answer is the age of the effect
export const breath = (d, gap, dark = .4) => { const F = gap * .46, A = F * .6366; return d < F ? A * Math.sin(d / F * 1.5708) : d < gap - dark ? A * (1 - ((d - F) / (gap - dark - F)) ** 2.3) : -1; };
export { THREE, V, ease, mix, way };
