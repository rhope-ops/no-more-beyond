// Tools for the films of heavy energy weapons (show-surge.js): a hull that takes the light of a shot, leaks light from its seams and loses its lamps, and a film with a gun, a target and the four beats of fx-surge.js.
import { THREE, fitSun } from './stage.js';
import { Film, V, ease, mix } from './show-damage-kit.js';
import { Fx } from './show-weapons-kit.js';
import { gunOf, quiet } from './show-neven-kit.js';
import { probe } from './show-strike-kit.js';
import { hotHull } from './fx-fire.js';
import { LEVEL } from './fx-core.js';
import { Surge, ballAt, rnd, sat } from './fx-surge.js';

// ---------- the hull. All places are in the rest space of the ship, so a loose piece keeps its light
//   uSa, uSb: both ends of the line; .w: strength, core radius. uSc: its colour. uSp: a second lamp (the ball, the mouth), uSq: its colour. The hull itself throws the shadow: the light looks through the volume of the ship on its way
//   uSs: the place where light leaks from the seams, how far; uSt: strength of the seams, lamps are out from x (.y) to x (.z), strength of the hot metal. uSh: the place that is hot and how far. uSi: the place that is lit from inside, how far; uSk: how strong. uSo: the ball that eats the hull and its radius: nothing is left inside it; uSe: how much it pulls, how hot the edge is
const SEEN = `uniform vec4 uSa,uSb,uSp,uSs,uSt,uSh,uSi,uSw;uniform vec3 uSc,uSq;uniform float uSk;uniform vec4 uSo;uniform vec2 uSe;
float sgShade(vec3 o,vec3 d,float l){float s=0.,q=min(l,length(uSz)*.32)/9.;for(int i=1;i<9;i++){vec3 p=(o+d*q*(float(i)-.35)-uLo)/uSz;if(all(greaterThan(p,vec3(0.)))&&all(lessThan(p,vec3(1.))))s+=smoothstep(.42,.72,texture(uAO,p).r);}return exp(-s*1.7);}
vec3 sgLight(vec3 at,vec3 c,float k,float soft,vec3 n,vec3 v,vec3 alb,float ro,float me){vec3 d=at-vO;float l=length(d);d/=l;float nl=dot(n,d);if(nl<=0.||k<=0.)return vec3(0.);vec3 h=normalize(d+v);float g=1.-ro;return c*k*sgShade(vO+vON*uP*1.6,d,l)/(l*l/(soft*soft)+l/soft*.35+1.)*nl*(alb*(1.-me*.75)+mix(vec3(.04),alb,me)*pow(max(dot(n,h),0.),6.+70.*g*g)*(.4+3.*g));}
`;
const LOOK = `float sgO=uSo.w>0.?distance(vO,uSo.xyz)/uSo.w+.03*(texture(uN,vO*.03).r-.5):9.;if(sgO<1.)discard;
{vec3 sn=normalize(vON),sv=normalize(sgEye-vO);sn=normalize(sn+(normal-normalize(vNormal))*mat3(sgM)*.9);vec3 al=diffuseColor.rgb;float lv=uLive;
 if(uSt.z>uSt.y){float cx=floor(vO.x/uSz.x*26.+.5)*uSz.x/26.;if(cx>uSt.y&&cx<uSt.z)outgoingLight-=gE*uLive*vLive*.97;}
 if(uSa.w>0.){vec3 ab=uSb.xyz-uSa.xyz;float t=clamp(dot(vO-uSa.xyz,ab)/dot(ab,ab),0.,1.);vec3 q=uSa.xyz+ab*t;float d=distance(q,vO);t=clamp(t+d*.35/length(ab)*sign(.5-t),0.,1.);outgoingLight+=sgLight(uSa.xyz+ab*t,uSc,uSa.w,uSb.w,sn,sv,al,roughnessFactor,metalnessFactor);}
 if(uSp.w>0.)outgoingLight+=sgLight(uSp.xyz,uSq,uSp.w,uSs.w,sn,sv,al,roughnessFactor,metalnessFactor);
 float gap=(1.-gOcc)*(1.-gOcc),cut=smoothstep(.25,.7,gap);
 if(uSt.x>0.){float d=distance(vO,uSs.xyz)/uSi.w,p=texture(uN,vO*.021+vec3(uTime*.31,0.,uTime*.17)).r;outgoingLight+=mix(uSc,vec3(1.),cut*.4)*uSt.x*exp(-d*d*2.6)*smoothstep(.22,.88,p+.08*uSt.x)*(gap*.16+cut*cut*.85);}
 // rings of light run along the hull in step. One of them is not in step: it is white and too strong
 if(uSw.z>0.){float x=(vO.x-uSw.x)/uSw.y,k=abs(fract(x)-.5)*uSw.y,w=uSz.x*.0035,e=exp(-k*k/(w*w))+.25*exp(-k/(w*5.)),d=vO.x-uSw.w,h=exp(-d*d/(w*w*3.))*2.6+.6*exp(-abs(d)/(w*7.));float br=smoothstep(.25,.55,texture(uN,vO*.013+uTime*.2).r+.1);outgoingLight+=uSc*uSw.z*e*(.10+.9*cut+.5*gap)*smoothstep(uSz.x*.95,uSz.x*.6,distance(vO,uSs.xyz))+mix(uSc,vec3(1.),.6)*uSh2*h*br*(.25+1.2*cut+gap);}
 if(uSt.w>0.){float d=distance(vO,uSh.xyz)/uSh.w,h=uSt.w*exp(-d*d*1.8)*(.72+.5*texture(uN,vO*.35/uSh.w).r)*(.72+.4*gOcc+.5*cut);vec3 hc=vec3(1.,.34*h,.13*h*h)*h*h*(1.2+h);outgoingLight+=hc;}
 // the edge of the round bite: white, then orange, then red, and further out only the seams
 if(sgO<3.&&uSe.y>0.){float y=sgO-1.,h=uSe.y*(exp(-y*34.)*1.5+exp(-y*7.)*(.35+.6*cut+.4*gap));outgoingLight+=vec3(1.,.36*h,.14*h*h)*h*h*2.2+uSc*uSe.x*exp(-y*5.)*(.25+2.*cut+gap);}
 if(uSk>0.){float d=distance(vO,uSi.xyz)/uSp2,p=texture(uN,vO*.03+uTime*.4).r,e=exp(-d*d*2.)*uSk;outgoingLight+=mix(uSc,vec3(1.),cut*.7)*e*(.10+.5*smoothstep(.45,.75,p)+cut*4.+gap*.8);}
}`;
// the same for the light hull of a weak computer (lite.js): no texture read of its own and no shadow walk. It uses the one read that the light hull makes: 1-o is how deep a place lies between other parts, so the seams are there
const SEEN_LITE = 'uniform vec4 uSa,uSb,uSp,uSs,uSt,uSh,uSi,uSw;uniform vec3 uSc,uSq;uniform float uSk;uniform vec2 uSe;uniform vec4 uSo;\nvec3 sgLamp(vec3 at,vec3 c,float k,float soft,vec3 n){vec3 d=at-vO;float l=length(d),x=l/soft;return c*(k*max(dot(n,d),0.)/(l*(x*x+x*.35+1.)));}\n';
const LOOK_LITE = `{float gap=smoothstep(.12,.75,1.-o),cut=gap*gap;
 if(uSt.z>uSt.y&&vO.x>uSt.y&&vO.x<uSt.z)live*=.03;
 vec3 sl=vec3(0.),se=vec3(0.);if(uSa.w>0.){vec3 ab=uSb.xyz-uSa.xyz;float t=clamp(dot(vO-uSa.xyz,ab)/dot(ab,ab),0.,1.);sl+=sgLamp(uSa.xyz+ab*t,uSc,uSa.w,uSb.w,n);}
 if(uSp.w>0.)sl+=sgLamp(uSp.xyz,uSq,uSp.w,uSs.w,n);L+=sl*(a*(1.-m*.6)+.04)*o;
 if(uSt.x>0.){vec3 d=(vO-uSs.xyz)/uSi.w;se+=mix(uSc,vec3(1.),cut*.4)*uSt.x*exp(-dot(d,d)*2.6)*(gap*.10+cut*.7);}
 if(uSw.z>0.){float x=(vO.x-uSw.x)/uSw.y,k=abs(fract(x)-.5)*uSw.y,w=uSz.x*.0035,e2=exp(-k*k/(w*w))+.25*exp(-k/(w*5.)),d=vO.x-uSw.w,h=exp(-d*d/(w*w*3.))*2.6+.6*exp(-abs(d)/(w*7.));se+=uSc*uSw.z*e2*(.10+.9*cut+.5*gap)*smoothstep(uSz.x*.95,uSz.x*.6,distance(vO,uSs.xyz))+mix(uSc,vec3(1.),.6)*uSh2*h*(.12+.6*cut+.5*gap);}
 if(uSt.w>0.){vec3 d=(vO-uSh.xyz)/uSh.w;float h=uSt.w*exp(-dot(d,d)*1.8)*(.5+.35*o+.4*cut);se+=vec3(1.,.34*h,.13*h*h)*h*h*(1.2+h);}
 if(uSo.w>0.&&uSe.y>0.){float y=max(distance(vO,uSo.xyz)/uSo.w-1.,0.),h=uSe.y*(exp(-y*34.)*1.2+exp(-y*7.)*(.2+.5*cut+.3*gap));se+=vec3(1.,.36*h,.14*h*h)*h*h*1.6+uSc*uSe.x*exp(-y*5.)*(.2+1.6*cut+gap);}
 if(uSk>0.){vec3 d=(vO-uSi.xyz)/uSp2;se+=mix(uSc,vec3(1.),cut*.7)*exp(-dot(d,d)*2.)*uSk*(.2+3.*cut+.8*gap);}
 L+=se;}
`;
// The film room keeps the last hulls (show-damage-kit.js) and the fight uses them too. A shader holds the numbers that it was made with, so they stay with the material, and dark() puts out all light when a film begins and when it is left
const OWN = new WeakMap(); // material -> its numbers
const NIL = () => new THREE.Vector4(0, 0, 0, 0); // without numbers the fourth one is 1, and here it is a strength
const GIVE = () => ({ uSa: { value: NIL() }, uSb: { value: new THREE.Vector4(0, 0, 0, 1) }, uSc: { value: V(1, 1, 1) }, uSp: { value: NIL() }, uSq: { value: V(1, 1, 1) }, uSs: { value: new THREE.Vector4(0, 0, 0, 1) }, uSt: { value: NIL() }, uSh: { value: new THREE.Vector4(0, 0, 0, 1) }, uSi: { value: new THREE.Vector4(0, 0, 0, 1) }, uSw: { value: new THREE.Vector4(0, 1, 0, 0) }, uSh2: { value: 0 }, uSv: { value: new THREE.Vector4(0, 0, 0, 1) }, uSu: { value: 0 }, uSo: { value: NIL() }, uSe: { value: new THREE.Vector2() }, uSk: { value: 0 }, uSp2: { value: 1 }, sgEye: { value: V() }, sgM: { value: new THREE.Matrix4() } });
const NIGHT = GIVE();
export function dark(u) { for (const k in NIGHT) { const v = NIGHT[k].value; if (typeof v === 'number') u[k].value = v; else u[k].value.copy(v); } return u; }
function lit(m, u) { if (OWN.has(m) || !m.isMeshStandardMaterial || !m.userData.u?.uHit) return; OWN.set(m, u); const old = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { old.call(m, s, r); Object.assign(s.uniforms, u); if (LEVEL.lite) { const i = s.fragmentShader.indexOf('void main(){'), at = ' gl_FragColor=vec4(L+e*live', j = s.fragmentShader.indexOf(at); if (i > 0 && j > i) s.fragmentShader = `${s.fragmentShader.slice(0, i)}uniform float uSp2,uSh2;\n${SEEN_LITE}${s.fragmentShader.slice(i, j)}${LOOK_LITE}${s.fragmentShader.slice(j)}`; return; } s.vertexShader = s.vertexShader.replace('void main() {', 'uniform vec4 uSv,uSo;uniform vec2 uSe;uniform float uSu;vec3 sgPull(vec3 o,vec3 n){if(uSo.w<=0.||uSe.x<=0.)return vec3(0.);vec3 z=uSo.xyz-o;float l=length(z)/uSo.w,e=uSe.x*smoothstep(1.7,.95,l);vec3 c=floor(o/uSo.w*7.+.5);float h=fract(sin(dot(c,vec3(12.9,78.2,37.7)))*43758.5);return (z/l*(.03+.13*h)+n*uSo.w*.09*h)*e*e;}\nvec3 sgBend(vec3 o,vec3 n){if(uSu<=0.)return vec3(0.);float d=distance(o,uSv.xyz)/uSv.w;vec3 q=o/uSv.w*vec3(7.,9.,9.);return (n*(sin(q.x+1.3*sin(q.z))*sin(q.y+q.z)+.35)+vec3(0.,.3,.3)*sin(q.zxy*1.7))*uSu*exp(-d*d*2.);}\nvoid main() {').replace('#include <project_vertex>', 'transformed+=sgBend(position,objectNormal)+sgPull(position,objectNormal);\n#include <project_vertex>'); let f = s.fragmentShader; const i = f.lastIndexOf('void main() {'), j = f.lastIndexOf('#include <opaque_fragment>'); if (i < 0 || j < 0) return; s.fragmentShader = f = `${f.slice(0, i)}uniform float uSp2,uSh2;uniform vec3 sgEye;uniform mat4 sgM;\n${SEEN}${f.slice(i, j)}${LOOK}\n${f.slice(j)}`; };
  m.customProgramCacheKey = () => (LEVEL.lite ? key.call(m) : `${key.call(m)}-surge-tide`); sort(m); } // "-tide": lite.js keeps the full hull for such a material. A weak computer gets its light hull with SEEN_LITE. The key must stay the plain one there, so the define tells the two programs apart
function sort(m) { m.defines ??= {}; if (LEVEL.lite) m.defines.SURGE = 1; else delete m.defines.SURGE; m.needsUpdate = true; }
export function soak(a) { if (!a.sg) { a.G.traverse((o) => { if (o.material) a.sg ??= OWN.get(o.material); }); a.sg = dark(a.sg || GIVE()); } let todo = false; if (a.sgLite !== LEVEL.lite) { if (a.sgLite != null) a.G.traverse((o) => { if (OWN.has(o.material)) sort(o.material); }); a.sgLite = LEVEL.lite; } a.G.traverse((o) => { if (o.material?.userData?.u?.uHit && !OWN.has(o.material)) todo = true; }); if (!todo) return a.sg; hotHull(a.G); a.G.traverse((o) => { if (o.material?.userData) lit(o.material, a.sg); }); return a.sg; }

const A = V(), B = V(), C = V(), D = V(), I = new THREE.Matrix4();
// ---------- one gun, one target
export class Duel extends Film {
  constructor(ctx, o) { super(ctx, o); this.fx = new Fx(this.scene, { streaks: 1500, puffs: 220, bits: 160, ...o.fx }); this.sg = new Surge(this.scene, { level: LEVEL.lite ? 'cheap' : 'full' }); this.trash.push(this.fx, this.sg); this.base = [this.lights.sun.intensity, this.lights.fill.intensity, this.lights.back.intensity]; this.sunC = this.lights.sun.color.clone(); this.v1 = V(); }
  async ship(...q) { const a = await super.ship(...q); soak(a); this.trash.push({ dispose() { dark(a.sg); } }); const { reset } = a; a.reset = () => { reset.call(a); dark(soak(a)); }; return a; }
  spilled() {}
  step(t, dt) { super.step(t, dt); for (const a of this.ships) soak(a); }
  gun(a, ...kinds) { const m = gunOf(a, ...kinds); m.now(); return m; }
  // places on the hull of a near x0 to x1 (rest space), found once with rays from all sides
  skin(a, x0, x1, n = 44, R = 300) { const out = []; for (let i = 0; i < n * 2 && out.length < n; i++) { const w = i * 2.399, x = mix(x0, x1, rnd(i * 3 + 1)), h = probe(a, V(x, Math.cos(w) * R, Math.sin(w) * R), V(0, -Math.cos(w), -Math.sin(w))); if (h && Math.hypot(h.p.y, h.p.z) < R * .9) out.push({ q: h.p.clone(), m: h.n.clone(), p: V(), n: V() }); } return Object.assign(out, { of: a }); }
  // where they are now: the ship moves and shakes
  ride(skin) { const M = skin.of.G.matrixWorld; for (const s of skin) { s.p.copy(s.q).applyMatrix4(M); s.n.copy(s.m).transformDirection(M); } return skin; }
  // the light of the film: k 1 is the usual day, 0 is night. For one shot the sun is the light of the gun: from is the place where it comes from
  day(k, sky = k) { const [s, f, b] = this.base, l = this.lights; l.sun.intensity = s * k; l.fill.intensity = f * Math.max(.05, sky); l.back.intensity = b * k; l.sun.color.copy(this.sunC); this.scene.backgroundIntensity = .25 + .75 * sky; this.scene.environmentIntensity = Math.max(.12, sky); }
  key(p, R, from, c, k) { const s = this.lights.sun; fitSun(s, R); s.target.position.copy(p); s.position.copy(from).sub(p).normalize().multiplyScalar(R * 3).add(p); s.target.updateMatrixWorld(); s.intensity = k; s.color.setRGB(c[0], c[1], c[2]); }
  // what the hull of ship a gets from the shot. o.beam, o.seams, o.from, o.to, o.hot, o.in, o.orb: strengths; the rest are places in the world
  give(a, o) { const u = a.sg, G = a.G; I.copy(G.matrixWorld).invert(); u.sgEye.value.copy(this.cam.position).applyMatrix4(I); u.sgM.value.multiplyMatrices(this.cam.matrixWorldInverse, G.matrixWorld);
    A.copy(o.a).applyMatrix4(I); B.copy(o.b).applyMatrix4(I); u.uSa.value.set(A.x, A.y, A.z, o.beam || 0); u.uSb.value.set(B.x, B.y, B.z, o.soft); u.uSc.value.set(...o.c); if (o.orb > 0) { C.copy(o.at).applyMatrix4(I); u.uSp.value.set(C.x, C.y, C.z, o.orb); } else u.uSp.value.w = 0; u.uSq.value.set(...(o.oc || o.c));
    const s = o.spot; u.uSs.value.set(s.x, s.y, s.z, o.wide || o.soft); u.uSi.value.set(s.x, s.y, s.z, o.reach); u.uSt.value.set(o.seams || 0, o.from ?? 0, o.to ?? -1, o.hot || 0); u.uSh.value.set(s.x, s.y, s.z, o.melt || 10); u.uSk.value = o.in || 0; if (o.hole) { u.uSo.value.set(o.hole.x, o.hole.y, o.hole.z, o.R || 0); u.uSe.value.set(o.pull || 0, o.edge || 0); } if (o.ring) u.uSw.value.set(...o.ring); u.uSh2.value = o.rogue || 0; u.uSv.value.set(s.x, s.y, s.z, o.reach); u.uSu.value = o.bend || 0; u.uSp2.value = o.glow || o.reach; }
}
export { THREE, V, ease, mix, sat, rnd, quiet, ballAt, D as TMP };
