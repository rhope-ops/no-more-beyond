// Tools for the films of heavy energy weapons (show-surge.js): a hull that takes the light of a shot, leaks light from its seams and loses its lamps, and a film with a gun, a target and the four beats of fx-surge.js.
import { THREE, fitSun } from './stage.js';
import { Film, V, ease, mix } from './show-damage-kit.js';
import { Fx } from './show-weapons-kit.js';
import { gunOf, quiet } from './show-neven-kit.js';
import { probe } from './show-strike-kit.js';
import { hotHull } from './fx-fire.js';
import { LEVEL, NOISE, SAFE, volume } from './fx-core.js';
import { Surge, THROUGH, rnd, sat } from './fx-surge.js';

// ---------- the hull. All places are in the rest space of the ship, so a loose piece keeps its light
//   uSa, uSb: both ends of the line; .w: strength, core radius. uSc: its colour. uSp: a second lamp (the ball, the mouth), uSq: its colour. The hull itself throws the shadow: the light looks through the volume of the ship on its way
//   uSs: the place where light leaks from the seams, how far; uSt: strength of the seams, lamps are out from x (.y) to x (.z), strength of the hot metal. uSh: the place that is hot and how far. uSi: the place that is lit from inside, how far; uSk: how strong. the slot that the straight line cuts (class Cut): uSo: a place where the light went in first and the radius there, uS1: the way of the light, uS2: the same place now and the radius at the far side, uS3: how deep the ship is at both, .z: soot and scale round the hot place; nothing is left inside it. uSe: how hot its edge is, and how wide the heat is in metres
// metres from the wall of the slot (below 0: inside), and when it was cut: 0 first, 1 now. The line is straight, so the slot is a flat tunnel: small where the light goes in, wide where it comes out
const SLOT = `vec3 sgSlot(vec3 o){if(uSo.w<=0.)return vec3(1e3,0.,0.);vec3 q=uS2.xyz-uSo.xyz,e=o-uSo.xyz;float a=dot(e,uS1.xyz);e-=uS1.xyz*a;float t=clamp(dot(e,q)/max(dot(q,q),1e-4),0.,1.),k=clamp(a/mix(uS3.x,uS3.y,t),0.,1.),R=mix(uSo.w,uS2.w,k*k*k);return vec3(distance(e,q*t)-R,t,k);}
`;
const SEEN = `uniform vec4 uSa,uSb,uSp,uSs,uSt,uSh,uSi,uSw;uniform vec3 uSc,uSq;uniform float uSk;uniform vec4 uSo,uS1,uS2,uS3;uniform vec2 uSe;
${SLOT}float sgShade(vec3 o,vec3 d,float l){float s=0.,q=min(l,length(uSz)*.32)/9.;for(int i=1;i<9;i++){vec3 p=(o+d*q*(float(i)-.35)-uLo)/uSz;if(all(greaterThan(p,vec3(0.)))&&all(lessThan(p,vec3(1.))))s+=smoothstep(.42,.72,texture(uAO,p).r);}return exp(-s*1.7);}
vec3 sgLight(vec3 at,vec3 c,float k,float soft,vec3 n,vec3 v,vec3 alb,float ro,float me){vec3 d=at-vO;float l=length(d);d/=l;float nl=dot(n,d);if(nl<=0.||k<=0.)return vec3(0.);vec3 h=normalize(d+v);float g=1.-ro;return c*k*sgShade(vO+vON*uP*1.6,d,l)/(l*l/(soft*soft)+l/soft*.35+1.)*nl*(alb*(1.-me*.75)+mix(vec3(.04),alb,me)*pow(max(dot(n,h),0.),6.+70.*g*g)*(.4+3.*g));}
`;
const LOOK = `vec3 sgO=sgSlot(vO);if(uSo.w>0.){float sr=mix(uSo.w,uS2.w,sgO.z);sgO.x+=sr*.55*max(0.,texture(uN,vO*.9/sr).r-.42)*(.35+sgO.z);if(sgO.x<0.)discard;}
{vec3 sn=normalize(vON),sv=normalize(sgEye-vO);sn=normalize(sn+(normal-normalize(vNormal))*mat3(sgM)*.9);vec3 al=diffuseColor.rgb;float lv=uLive;
 if(uSt.z>uSt.y){float cx=floor(vO.x/uSz.x*26.+.5)*uSz.x/26.;if(cx>uSt.y&&cx<uSt.z)outgoingLight-=gE*uLive*vLive*.97;}
 if(uSa.w>0.){vec3 ab=uSb.xyz-uSa.xyz;float t=clamp(dot(vO-uSa.xyz,ab)/dot(ab,ab),0.,1.);vec3 q=uSa.xyz+ab*t;float d=distance(q,vO);t=clamp(t+d*.35/length(ab)*sign(.5-t),0.,1.);outgoingLight+=sgLight(uSa.xyz+ab*t,uSc,uSa.w,uSb.w,sn,sv,al,roughnessFactor,metalnessFactor);}
 if(uSp.w>0.)outgoingLight+=sgLight(uSp.xyz,uSq,uSp.w,uSs.w,sn,sv,al,roughnessFactor,metalnessFactor);
 float gap=(1.-gOcc)*(1.-gOcc),cut=smoothstep(.25,.7,gap);
 if(uSt.x>0.){float d=distance(vO,uSs.xyz)/uSi.w,p=texture(uN,vO*.021+vec3(uTime*.31,0.,uTime*.17)).r;outgoingLight+=mix(uSc,vec3(1.),cut*.4)*uSt.x*exp(-d*d*2.6)*smoothstep(.22,.88,p+.08*uSt.x)*(gap*.16+cut*cut*.85);}
 // rings of light run along the hull in step. One of them is not in step: it is white and too strong
 if(uSw.z>0.){float x=(vO.x-uSw.x)/uSw.y,k=abs(fract(x)-.5)*uSw.y,w=uSz.x*.0035,e=exp(-k*k/(w*w))+.25*exp(-k/(w*5.)),d=vO.x-uSw.w,h=exp(-d*d/(w*w*3.))*2.6+.6*exp(-abs(d)/(w*7.));float br=smoothstep(.25,.55,texture(uN,vO*.013+uTime*.2).r+.1);outgoingLight+=uSc*uSw.z*e*(.10+.9*cut+.5*gap)*smoothstep(uSz.x*.95,uSz.x*.6,distance(vO,uSs.xyz))+mix(uSc,vec3(1.),.6)*uSh2*h*br*(.25+1.2*cut+gap);}
 if(uSt.w>0.||uS3.z>0.){float d=distance(vO,uSh.xyz)/uSh.w,sc=texture(uN,vO*1.3/uSh.w).r*.45+texture(uN,vO*5./uSh.w).g*.35+texture(uN,vO*15./uSh.w).r*.2,st=uS3.z*exp(-d*d*.55)*(.5+.8*sc),h=uSt.w*1.4*exp(-d*d*3.2)*mix(1.,.2+1.35*sc,min(1.,.3+uS3.z))*(.72+.4*gOcc+.5*cut);vec3 hc=vec3(1.,.34*h,.13*h*h)*h*h*(1.2+h);outgoingLight*=1.-.88*min(1.,st);outgoingLight+=hc;}
 // the edge of the slot: white, then orange, then red, and further out only the seams. What was cut first is colder
 if(uSo.w>0.&&uSe.x>0.){float y=sgO.x/uSe.y,h=uSe.x*mix(.45,1.,sgO.y*sgO.y)*(exp(-y*7.)*1.5+exp(-y*1.4)*(.30+.6*cut+.4*gap)*(.6+.8*texture(uN,vO*.06).r));outgoingLight+=vec3(1.,.36*h,.14*h*h)*h*h*2.2;}
 if(uSk>0.){float d=distance(vO,uSi.xyz)/uSp2,p=texture(uN,vO*.03+uTime*.4).r,e=exp(-d*d*2.)*uSk;outgoingLight+=mix(uSc,vec3(1.),cut*.7)*e*(.10+.5*smoothstep(.45,.75,p)+cut*4.+gap*.8);}
}`;
// the same for the light hull of a weak computer (lite.js): no texture read of its own and no shadow walk. It uses the one read that the light hull makes: 1-o is how deep a place lies between other parts, so the seams are there
const SEEN_LITE = 'uniform vec4 uSa,uSb,uSp,uSs,uSt,uSh,uSi,uSw;uniform vec3 uSc,uSq;uniform float uSk;uniform vec2 uSe;uniform vec4 uSo,uS1,uS2,uS3;\n' + SLOT + 'vec3 sgLamp(vec3 at,vec3 c,float k,float soft,vec3 n){vec3 d=at-vO;float l=length(d),x=l/soft;return c*(k*max(dot(n,d),0.)/(l*(x*x+x*.35+1.)));}\n';
const LOOK_LITE = `{vec3 sgO=sgSlot(vO);if(sgO.x<0.)discard;float gap=smoothstep(.12,.75,1.-o),cut=gap*gap;
 if(uSt.z>uSt.y&&vO.x>uSt.y&&vO.x<uSt.z)live*=.03;
 vec3 sl=vec3(0.),se=vec3(0.);if(uSa.w>0.){vec3 ab=uSb.xyz-uSa.xyz;float t=clamp(dot(vO-uSa.xyz,ab)/dot(ab,ab),0.,1.);sl+=sgLamp(uSa.xyz+ab*t,uSc,uSa.w,uSb.w,n);}
 if(uSp.w>0.)sl+=sgLamp(uSp.xyz,uSq,uSp.w,uSs.w,n);L+=sl*(a*(1.-m*.6)+.04)*o;
 if(uSt.x>0.){vec3 d=(vO-uSs.xyz)/uSi.w;se+=mix(uSc,vec3(1.),cut*.4)*uSt.x*exp(-dot(d,d)*2.6)*(gap*.10+cut*.7);}
 if(uSw.z>0.){float x=(vO.x-uSw.x)/uSw.y,k=abs(fract(x)-.5)*uSw.y,w=uSz.x*.0035,e2=exp(-k*k/(w*w))+.25*exp(-k/(w*5.)),d=vO.x-uSw.w,h=exp(-d*d/(w*w*3.))*2.6+.6*exp(-abs(d)/(w*7.));se+=uSc*uSw.z*e2*(.10+.9*cut+.5*gap)*smoothstep(uSz.x*.95,uSz.x*.6,distance(vO,uSs.xyz))+mix(uSc,vec3(1.),.6)*uSh2*h*(.12+.6*cut+.5*gap);}
 if(uSt.w>0.||uS3.z>0.){vec3 d=(vO-uSh.xyz)/uSh.w;float h=uSt.w*1.4*exp(-dot(d,d)*3.2)*(.5+.35*o+.4*cut);L*=1.-.7*uS3.z*exp(-dot(d,d)*.55);se+=vec3(1.,.34*h,.13*h*h)*h*h*(1.2+h);}
 if(uSo.w>0.&&uSe.x>0.){float y=sgO.x/uSe.y,h=uSe.x*mix(.45,1.,sgO.y*sgO.y)*(exp(-y*7.)*1.3+exp(-y*1.4)*(.2+.5*cut+.3*gap));se+=vec3(1.,.36*h,.14*h*h)*h*h*1.6;}
 if(uSk>0.){vec3 d=(vO-uSi.xyz)/uSp2;se+=mix(uSc,vec3(1.),cut*.7)*exp(-dot(d,d)*2.)*uSk*(.2+3.*cut+.8*gap);}
 L+=se;}
`;
// The film room keeps the last hulls (show-damage-kit.js) and the fight uses them too. A shader holds the numbers that it was made with, so they stay with the material, and dark() puts out all light when a film begins and when it is left
const OWN = new WeakMap(); // material -> its numbers
const NIL = () => new THREE.Vector4(0, 0, 0, 0); // without numbers the fourth one is 1, and here it is a strength
const GIVE = () => ({ uSa: { value: NIL() }, uSb: { value: new THREE.Vector4(0, 0, 0, 1) }, uSc: { value: V(1, 1, 1) }, uSp: { value: NIL() }, uSq: { value: V(1, 1, 1) }, uSs: { value: new THREE.Vector4(0, 0, 0, 1) }, uSt: { value: NIL() }, uSh: { value: new THREE.Vector4(0, 0, 0, 1) }, uSi: { value: new THREE.Vector4(0, 0, 0, 1) }, uSw: { value: new THREE.Vector4(0, 1, 0, 0) }, uSh2: { value: 0 }, uSv: { value: new THREE.Vector4(0, 0, 0, 1) }, uSu: { value: 0 }, uSo: { value: NIL() }, uS1: { value: NIL() }, uS2: { value: NIL() }, uS3: { value: new THREE.Vector4(1, 1, 0, 0) }, uSe: { value: new THREE.Vector2() }, uSk: { value: 0 }, uSp2: { value: 1 }, sgEye: { value: V() }, sgM: { value: new THREE.Matrix4() } });
const NIGHT = GIVE();
export function dark(u) { for (const k in NIGHT) { const v = NIGHT[k].value; if (typeof v === 'number') u[k].value = v; else u[k].value.copy(v); } return u; }
function lit(m, u) { if (OWN.has(m) || !m.isMeshStandardMaterial || !m.userData.u?.uHit) return; OWN.set(m, u); const old = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { old.call(m, s, r); Object.assign(s.uniforms, u); if (LEVEL.lite) { const i = s.fragmentShader.indexOf('void main(){'), at = ' gl_FragColor=vec4(L+e*live', j = s.fragmentShader.indexOf(at); if (i > 0 && j > i) s.fragmentShader = `${s.fragmentShader.slice(0, i)}uniform float uSp2,uSh2;\n${SEEN_LITE}${s.fragmentShader.slice(i, j)}${LOOK_LITE}${s.fragmentShader.slice(j)}`; return; } s.vertexShader = s.vertexShader.replace('void main() {', 'uniform vec4 uSv;uniform float uSu;vec3 sgBend(vec3 o,vec3 n){if(uSu<=0.)return vec3(0.);float d=distance(o,uSv.xyz)/uSv.w;vec3 q=o/uSv.w*vec3(7.,9.,9.);return (n*(sin(q.x+1.3*sin(q.z))*sin(q.y+q.z)+.35)+vec3(0.,.3,.3)*sin(q.zxy*1.7))*uSu*exp(-d*d*2.);}\nvoid main() {').replace('#include <project_vertex>', 'transformed+=sgBend(position,objectNormal);\n#include <project_vertex>'); let f = s.fragmentShader; const i = f.lastIndexOf('void main() {'), j = f.lastIndexOf('#include <opaque_fragment>'); if (i < 0 || j < 0) return; s.fragmentShader = f = `${f.slice(0, i)}uniform float uSp2,uSh2;uniform vec3 sgEye;uniform mat4 sgM;\n${SEEN}${f.slice(i, j)}${LOOK}\n${f.slice(j)}`; };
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
    const s = o.spot; u.uSs.value.set(s.x, s.y, s.z, o.wide || o.soft); u.uSi.value.set(s.x, s.y, s.z, o.reach); u.uSt.value.set(o.seams || 0, o.from ?? 0, o.to ?? -1, o.hot || 0); u.uSh.value.set(s.x, s.y, s.z, o.melt || 10); u.uSk.value = o.in || 0; if (o.ring) u.uSw.value.set(...o.ring); u.uSh2.value = o.rogue || 0; u.uSv.value.set(s.x, s.y, s.z, o.reach); u.uSu.value = o.bend || 0; u.uSp2.value = o.glow || o.reach; const q = o.cut; if (q) { q.at(0, C).addScaledVector(q.D, q.in0); u.uSo.value.set(C.x, C.y, C.z, q.r); q.at(o.t, C).addScaledVector(q.D, q.in0); u.uS1.value.set(q.D.x, q.D.y, q.D.z, 0); u.uS2.value.set(C.x, C.y, C.z, q.R); u.uS3.value.set(q.deep[0], q.deep[0] + (q.deep[1] - q.deep[0]) * o.t, 0, 0); u.uSe.value.set(o.edge, o.warm || q.R * .7); } else u.uSo.value.w = 0; u.uS3.value.z = o.soot || 0; }
}

// ---------- a ship that drifts through a straight line of light. The line does not move: the ship does, so the line cuts a slot, and the ship comes apart along it
//   o.from, o.to: rest places of the ship that the line meets first and last. o.r: radius where it goes in, o.R: where it comes out. o.t0: second of the first light, o.time: how long it cuts, o.v: how fast the halves leave
const WALL_V = 'attribute vec3 side;varying vec3 vO,vN,vI,vE;void main(){vO=position;vN=normal;vI=side;vE=position-(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// decks, rooms and bulkheads, cut open. Each room has a depth: the ray of the eye goes into it until it meets a floor, a wall or its back
const WALL_F = `varying vec3 vO,vN,vI,vE;uniform vec4 uC,uNow;uniform float uSide,uW,uLen,uFlesh;uniform vec3 uD;${NOISE}
float h1(float x){return fract(sin(x*127.1)*43758.5);}
// a ship of the Reach has no decks: muscle in bundles, layers of fat, open vessels, dark hollows with organs in them, and bone in cross-section. Wet, and burned black where the light went
vec3 meat(vec3 o,vec3 N,vec3 e,float ds,float heat,vec3 lamp,float n,float n2,float n3){vec3 w=o+7.*(vec3(n,n2,n3)-.5);float bun=T(w*vec3(.012,.05,.05)).r,fib=.5+.5*sin(w.y*2.3+w.z*1.7+n2*14.),hol=smoothstep(.50,.62,T(w*.021+.4).g),org=T(w*.043+.9).b,fat=smoothstep(.035,.0,abs(bun-.5))*smoothstep(.3,.6,n2);
 float cx=fract(w.x*.021+.13*n)-.5,cy=length(vec2(cx*47.,(fract(w.y*.023+w.z*.023)-.5)*43.)),bone=smoothstep(5.2,4.6,cy)*step(.45,h1(floor(w.x*.021)+floor(w.y*.023+w.z*.023)*7.)),mar=smoothstep(3.2,2.4,cy);
 vec3 k=mix(vec3(.10,.006,.005),vec3(.30,.035,.025),fib*.6+.5*(bun-.3));k=mix(k,vec3(.40,.27,.14),fat*.8);k=mix(k,mix(vec3(.035,.002,.003),mix(vec3(.16,.02,.03),vec3(.30,.15,.12),smoothstep(.45,.6,org)),smoothstep(.40,.55,org)),hol);k=mix(k,mix(vec3(.55,.47,.34),vec3(.24,.03,.02),mar),bone);
 float ves=smoothstep(.12,.05,length(fract(w.yz*.09+n)-.5));k=mix(k,vec3(.015,.0,.001),ves*(1.-bone));vec3 q=normalize(N+(vec3(n3,n2,n)-.5)*1.5);float hi=pow(max(0.,dot(q,normalize(-e+vec3(.3,.8,.4)))),40.)*(1.-.7*bone);float burn=clamp(exp(-ds*.05)*uNow.y*.5+smoothstep(.55,.75,n2)*.35*uNow.z,0.,1.);
 k=mix(k,vec3(.018,.012,.010),burn*.85);float h=heat*.42*smoothstep(.5,.8,n+.25*n2);return k*(.55+.45*(1.-hol))*(.42+lamp*2.2)+vec3(.55,.45,.42)*hi*.5*(1.-burn)+vec3(1.,.34*h,.12*h*h)*h*h*1.6;}
void main(){if(vI.x>uNow.x||vI.y*uSide<0.)discard;if(vI.z<.5)discard;float ds=(uNow.x-vI.x)*uLen,n=T(vO*.017).r,n2=T(vO*.07+.3).a,n3=T(vO*.33).g;
 vec3 N=normalize(vN),Y=vec3(0.,1.,0.);Y=normalize(abs(N.y)>.9?vec3(1.,0.,0.):Y-N*N.y);vec3 A=cross(Y,N),e=normalize(vE);if(dot(e,N)>0.)N=-N;vec3 q=vec3(dot(vO,A),dot(vO,Y),0.),d=vec3(dot(e,A),dot(e,Y),max(.02,-dot(e,N)));
 float H=3.6,fl=floor(q.y/H),gr=floor(fl/3.),B=10.+26.*h1(gr*3.1+floor((q.x+400.)/90.)),off=B*h1(gr+7.),rm=floor((q.x+off)/B),id=h1(rm*7.3+fl*31.7),dp=3.+9.*h1(rm+fl*13.);vec2 p=vec2(fract((q.x+off)/B)*B,fract(q.y/H)*H),pw=max(fwidth(q.xy)*1.2,vec2(.02));
 float slab=max(1.-smoothstep(.27,.27+pw.y,min(p.y,H-p.y)),1.-smoothstep(.16,.16+pw.x,min(p.x,B-p.x)));slab*=smoothstep(.42,.56,T(vO*.041+.7).r*.75+n3*.25); // many decks are torn away: no even grid
 vec3 b=vec3(d.x>0.?B-p.x:-p.x,d.y>0.?H-p.y:-p.y,dp),t3=b/(d+sign(d)*1e-4);float t=min(min(t3.x,t3.y),t3.z);vec3 z=vec3(p,0.)+d*t;bool back=t==t3.z,flo=t==t3.y;
 float in1=exp(-z.z*.42),pan=back?.6+.4*step(.08,fract(z.x*.7))*step(.1,fract(z.y*.9)):flo?.75:.5+.2*step(.5,fract(z.z*.8)),far=smoothstep(.35,1.2,max(pw.x/B*3.,pw.y/H));
 // the metal is white at the cut and gets cold from there: thin plates first, thick frames last
 float heat=uNow.y*exp(-ds*uNow.w)*(.5+.8*n2)+uNow.z*(.25+1.5*smoothstep(.35,.75,n*.6+n2*.4));heat*=.3+1.2*smoothstep(.36,.64,T(vO*.027+.2).r);float hs=heat*(.75+.5*n3),hr=heat*in1*(.10+.62*smoothstep(.5,.72,n*.5+n2*.5));
 vec3 lamp=uC.rgb*uC.a/(1.+ds*ds*.004),steel=vec3(.050,.052,.057)*(.6+.8*n3)*(1.+lamp*2.5)+vec3(1.,.34*hs,.12*hs*hs)*hs*hs*1.5;
 vec3 room=vec3(.040,.041,.045)*pan*(.12+.9*in1)*(1.+lamp*3.*in1)+vec3(1.,.36*hr,.13*hr*hr)*hr*hr*2.*pan;room+=vec3(1.,.40,.11)*step(.86,id)*uNow.z*(.25+1.1*T(vec3(z.xy*.05+id,uW*.35)).a)*(.35+.65*in1)*.8;
 if(back&&id<.22&&uNow.x<1.)room+=vec3(.9,.95,1.)*.7*step(.86,fract(z.x*.35))*step(.7,z.y/H);
 vec3 c=mix(mix(room,steel,slab),mix(room,steel,.35),far);if(uFlesh>0.){c=meat(vO,N,e,ds,heat,lamp,n,n2,n3);}gl_FragColor=vec4(c,1.);${SAFE}}`;
const E = V(), G0 = V(), WAY = V(), ORIGIN = [0, 0, 0], AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], STEPS = 14, WAVES = 12, LARGE = 9; // LARGE: cells in the largest piece that Cut.ruin() leaves
export class Cut {
  constructor(f, a, mark, way, o) {
    Object.assign(this, { f, a, o, r: o.r, R: o.R, t0: o.t0, time: o.time, mark: mark.clone(), way: way.clone(), way1: V(), path: { a: V(), b: V(), r: o.R, wide: o.wide }, n: 0 }); const G = a.G; G.updateMatrixWorld(true); I.copy(G.matrixWorld).invert(); this.D = way.clone().transformDirection(I); this.turn = G.quaternion.clone();
    this.from = V(...o.from); this.S = V(...o.to).sub(this.from); this.S.addScaledVector(this.D, -this.S.dot(this.D)); this.N = V().crossVectors(this.D, this.S).normalize(); this.len = this.S.length();
    // where the line goes in and out, found once on the whole hull: at 13 places of its way
    const far = a.len * 1.5, D = this.D, back = D.clone().negate(), ends = (p) => { const i = probe(a, p.clone().addScaledVector(D, -far), D), q = i && probe(a, p.clone().addScaledVector(D, far), back); return i && [i.p.sub(p).dot(D), q.p.sub(p).dot(D)]; }; this.ends = Array.from({ length: 13 }, (_, i) => ends(this.at(i / 12, V())));
    if (!this.ends.some(Boolean)) throw new Error('the beam misses'); for (let k = 0; k < 13; k++) for (let i = 0; i < 13; i++) this.ends[i] ??= this.ends[i - 1] || this.ends[i + 1]; const E0 = this.ends; this.in0 = Math.min(...E0.map((e) => e[0])); this.deep = [E0[0][1] - this.in0, E0[12][1] - this.in0]; this.wall(ends);
    for (let i = 0; i < STEPS; i++) f.on(this.t0 + .02 + this.time * i / (STEPS - 1), () => this.bore(i)); if (o.ruin) { this.far = null; for (let i = 0; i < WAVES; i++) f.on(this.t0 + .06 + o.ruin * (i / (WAVES - 1)) ** 1.25, () => this.ruin(i)); } else { f.on(this.t0 + this.time + .12, () => this.tear()); for (let i = 0; i < 5; i++) f.on(this.t0 + this.time + .35 + i * .42, () => this.after(i)); }
  }
  at(t, out) { return out.copy(this.from).addScaledVector(this.S, t); }
  // the radius of the slot: small where the light goes in, large where it comes out
  wide(a, t) { const k = sat((a - this.in0) / mix(this.deep[0], this.deep[1], t)); return mix(this.r, this.R, k * k * k); }
  // 0: first light, 1: the line has gone through. After the shot the ship slows down, so that the camera keeps it
  when(w) { const t = (w - this.t0) / this.time; return t < 1 ? t : 1 + (1 - Math.exp(-(t - 1) * .9)) / .9; }
  // the inside of the ship in the wall of the slot: made once, shown as far as the line has come. Each half takes its own side with it
  wall(ends) {
    const l = []; for (const u of this.a.sim.units) for (const c of u.cells) { E.set(c[0], c[1], c[2]).sub(this.from); const t = sat(E.dot(this.S) / this.len ** 2); if (E.addScaledVector(this.S, -t).addScaledVector(this.D, -E.dot(this.D)).length() < this.R + u.s * 2) l.push([c, u.s * 1.05]); } const solid = (p) => l.some(([c, r]) => Math.abs(c[0] - p.x) < r && Math.abs(c[1] - p.y) < r && Math.abs(c[2] - p.z) < r); // no wall in the empty space between a hull and its wing
    const P = [], N = [], S = [], X = [], ring = [], s = this.S.clone().normalize(), M = 22, q = V(), o = V(); for (let i = 0; i <= 8; i++) ring.push([0, Math.PI * (.5 + i / 8)]); for (let i = 0; i <= 20; i++) ring.push([i / 20, -Math.PI / 2]); for (let i = 0; i <= 8; i++) ring.push([1, Math.PI * (-.5 + i / 8)]); for (let i = 0; i <= 20; i++) ring.push([1 - i / 20, Math.PI / 2]);
    for (const [t, w] of ring) { o.copy(s).multiplyScalar(Math.cos(w)).addScaledVector(this.N, Math.sin(w)); const e = ends(this.at(t, q).addScaledVector(o, (this.r + this.R) * .5)); for (let j = 0; j <= M; j++) { const a = e ? mix(e[0] + .3, e[1] - .3, j / M) : 0, R = e ? this.wide(a, t) : 0; this.at(t, q).addScaledVector(this.D, a).addScaledVector(o, R); P.push(q.x, q.y, q.z); N.push(-o.x, -o.y, -o.z); S.push(t, Math.abs(Math.sin(w)) < 1e-3 ? 0 : Math.sin(w), solid(q) ? 1 : 0); } }
    for (let i = 0; i + 1 < ring.length; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; X.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); for (const [k, l] of [['position', P], ['normal', N], ['side', S]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, 3)); g.setIndex(X); const u = this.u = { uN: { value: volume() }, uC: { value: NIL() }, uNow: { value: new THREE.Vector4(-1, 0, 0, .03) }, uW: { value: 0 }, uLen: { value: this.len }, uFlesh: { value: this.a.sim.spec.fleet === 'mma' ? 1 : 0 }, uD: { value: this.D } };
    this.walls = [1, -1].map((k) => { const m = this.f.mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...u, uSide: { value: k } }, vertexShader: WALL_V, fragmentShader: WALL_F }), this.a.G); m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.raycast = () => {}; return { m, k, c: null }; }); }
  // one step of the cut in the damage model: what is in the line is gone, and what stood round the hole on the far side leaves with the light
  bore(i) {
    const { a, D, S } = this, M = a.sim, t0 = Math.max(0, (i - 1) / (STEPS - 1)), t1 = i / (STEPS - 1), L2 = this.len * this.len, near = new Set(), out = []; a.u.fight = true; M.hits ||= 1; if (!i) this.n = 0;
    for (const c of M.chunks) { if (c.bit || !c.cells.length) continue; const { u } = c; let n = 0; for (const j of c.cells) { E.set(...u.cells[j]).sub(this.from); const x = E.dot(D), t = Math.min(t1, Math.max(t0, E.dot(S) / L2)), k = sat((x - this.in0) / mix(this.deep[0], this.deep[1], t)), R = this.wide(x, t), l = E.addScaledVector(D, -x).addScaledVector(S, -t).length(); if (l < Math.max(R * .92, u.s * .55)) { u.own[j] = -1; n++; } else if (k > .5 && l < R * 1.7 + u.s * .5 && rnd(j * 3 + u.id) < .55) out.push([c, j, l]); }
      if (n) near.add(c); }
    const v = this.o.kick ?? 150, take = new Map(); for (const [c, j] of out) if (c.u.own[j] === c.id) take.set(c.id * 65536 + j, [c, j]);
    for (const [key, [c, j]] of take) { if (this.n >= 90) break; if (c.u.own[j] !== c.id) continue; const g = [j], want = 1 + Math.floor(rnd(key) ** 2 * 11); for (let k = 0; k < g.length && g.length < want; k++) for (const q of c.u.near[g[k]]) if (g.length < want && !g.includes(q) && take.has(c.id * 65536 + q) && c.u.own[q] === c.id) g.push(q);
      const b = M.body(), B = c.body, z = key + i * 7; for (const k of ['p', 'q', 'com', 'v', 'o']) b[k] = [...B[k]]; const p = M.chunk(c.u, g, b, c); p.bit = true; p.live = c.live; M.freeze(p); M.settle(b); near.add(c); this.n++;
      const go = v * (.35 + 1.5 * rnd(z + 1) ** 2), s = .10 + .34 * rnd(z + 2); E.set(...c.u.cells[j]).sub(this.from); E.addScaledVector(D, -E.dot(D)).addScaledVector(S, -Math.min(t1, Math.max(0, E.dot(S) / L2))).normalize(); b.v = [0, 1, 2].map((q) => D.getComponent(q) * go + E.getComponent(q) * go * s); b.o = [0, 1, 2].map((q) => (rnd(z + 3 + q) - .5) * 5); }
    for (const c of near) { c.cells = c.cells.filter((q) => c.u.own[q] === c.id); M.changed.add(c); } if (near.size) M.split(this.at(t1, E).toArray(), { e: .1, r: 6 });
    for (const w of this.walls) { this.at(.5, E).addScaledVector(this.N, w.k * (this.R + 12)).addScaledVector(D, this.in0 + this.deep[0] * .5); w.c = a.cell(E.x, E.y, E.z); w.sim = M; }
  }
  // the line has gone through: nothing holds the two halves any more
  tear() {
    const { a, N, D, f } = this, M = a.sim, big = () => M.bodies.filter((b) => b.chunks.size && b.m > M.whole * .08); if (big().length < 2) a.part(this.at(.5, E).x, { e: .6, r: 40 });
    const v = this.o.v ?? 9; this.at(.5, G0); for (const b of M.bodies) { if (!b.chunks.size || b.m < M.whole * .004 || [...b.chunks].every((c) => c.bit)) continue; E.set(...b.p).sub(G0); const s = E.dot(N) > 0 ? 1 : -1, k = b.m > M.whole * .08 ? 1 : 2.4; b.v = [0, 1, 2].map((q) => N.getComponent(q) * s * v * k + D.getComponent(q) * v * .35 * k); b.o = [0, 1, 2].map((q) => D.getComponent(q) * s * .035 * k + (rnd(b.id * 3 + q) - .5) * .02 * k); b.vent = 0; }
    f.boom(this.path.b, this.R * .7, { embers: 70, gas: 12, v: WAY.copy(this.way).multiplyScalar(60) }); }
  // the whole ship goes, not only the slot: a front runs from the line to the bow and to the stern, and behind it every part of the hull is dust or a small piece that leaves with the light. After the last wave no piece has more than LARGE cells
  ruin(i) { const { a, D, f } = this, M = a.sim, G = a.G, near = new Set(), v = this.o.kick ?? 200, last = i === WAVES - 1; a.u.fight = true; M.hits ||= 1; this.at(.5, G0);
    const way = (c, j) => { E.set(...c.u.cells[j]).sub(G0); return E.addScaledVector(D, -E.dot(D)).length(); }; if (!i || !this.far) { this.far = 1; for (const c of M.chunks) if (!c.bit) for (const j of c.cells) this.far = Math.max(this.far, way(c, j)); } const front = last ? Infinity : this.R * .6 + this.far * ((i + 1) / WAVES);
    let first = null; for (const c of [...M.chunks]) { if (c.bit || !c.cells.length) continue; const in1 = c.cells.filter((j) => c.u.own[j] === c.id && way(c, j) < front); if (!in1.length) continue; near.add(c); const take = new Set(in1), B = c.body; for (const j of in1) { if (!take.has(j)) continue; take.delete(j); const z = j * 7 + c.u.id * 131 + i; if (rnd(z) < .64) { c.u.own[j] = -1; continue; } const g = [j], want = 1 + Math.floor(rnd(z + 1) ** 2.6 * LARGE); for (let k = 0; k < g.length && g.length < want; k++) for (const q of c.u.near[g[k]]) if (g.length < want && take.has(q)) { take.delete(q); g.push(q); }
        const b = M.body(); for (const k of ['p', 'q', 'com', 'v', 'o']) b[k] = [...B[k]]; const p = M.chunk(c.u, g, b, c); p.bit = true; p.live = c.live; M.freeze(p); M.settle(b); way(c, j); const l = E.length(); E.multiplyScalar(1 / Math.max(l, 1)); const go = v * (.25 + 2.2 * rnd(z + 2) ** 2) * (1 - .45 * sat(l / this.far)), s = v * (.12 + .85 * rnd(z + 3) ** 2); b.v = [0, 1, 2].map((q) => D.getComponent(q) * go + E.getComponent(q) * s + (rnd(z + 4 + q) - .5) * v * .12); b.o = [0, 1, 2].map((q) => (rnd(z + 7 + q) - .5) * 4); if (!first && rnd(z + 9) < .1) first = M.place(p, c.u.cells[j]); } }
    for (const c of near) { c.cells = c.cells.filter((q) => c.u.own[q] === c.id); M.changed.add(c); } if (near.size) M.split(this.at(.5, E).toArray(), { e: .1, r: 6 });
    if (first && i % 2 === 0) { const p = G.localToWorld(V(...first)); f.boom(p, this.R * (.5 + .4 * rnd(i)), { embers: 60, gas: 10, v: WAY.copy(this.way).multiplyScalar(120) }); f.flash(p, 5e5, .3, '#d8c0ff'); } }
  // tanks and lines along the cut go up, one after the other
  after(i) { const { a, f, D } = this, t = .12 + .76 * rnd(i * 3 + 1), k = i % 2 ? 1 : -1, p = this.at(t, V()).addScaledVector(this.N, k * (this.r + 6)).addScaledVector(D, this.in0 + mix(this.deep[0], this.deep[1], t) * (.15 + .8 * rnd(i + 7))), q = a.now(a.cell(p.x, p.y, p.z)); if (!q) return; a.world(q, p); f.boom(p, this.R * (.35 + .4 * rnd(i + 4)), { embers: 46, gas: 9, v: G0.copy(this.N).multiplyScalar(-k).transformDirection(a.G.matrixWorld).multiplyScalar(50) }); f.flash(p, 6e5, .35, '#ffb070'); }
  // from behind the ship through the hole, to the gun. d: metres behind the ship
  through(d, side, up, fov, t = .45) { const { a, D, f } = this, e = this.ends[Math.round(t * 12)]; a.G.updateMatrixWorld(true); this.at(t, E); const p = a.G.localToWorld(E.clone().addScaledVector(D, e[1] + d).addScaledVector(this.N, side).addScaledVector(this.S, up / this.len)), q = a.G.localToWorld(E.addScaledVector(D, e[0])); f.look(p.x, p.y, p.z, q.x, q.y, q.z, fov); }
  // one picture. fire: strength of the light, tl: what the hull gets besides (Duel.give)
  draw(w, fire, burn, col, tl, r) {
    const { a, u } = this, G = a.G, t = this.when(w), k = sat(t), on = w >= this.t0, x = k * 12, i = Math.min(11, Math.floor(x)), y = x - i, e0 = this.ends[i], e1 = this.ends[i + 1], in1 = mix(e0[0], e1[0], y), out1 = mix(e0[1], e1[1], y), p = this.path, after = w - this.t0 - this.time;
    this.at(t, E).applyQuaternion(G.quaternion); G.position.copy(this.mark).sub(E); G.updateMatrixWorld(true); this.at(k, p.a).addScaledVector(this.D, in1); this.at(k, p.b).addScaledVector(this.D, out1); tl.spot = this.mid ??= V(); this.at(k, tl.spot).addScaledVector(this.D, mix(in1, out1, .5)); G.localToWorld(p.a); G.localToWorld(p.b);
    tl.a.copy(p.a).addScaledVector(this.way, -r * 30); tl.b.copy(p.b).addScaledVector(this.way, r * 60); const hot = !on ? 0 : after < 0 ? 1.25 : 1.25 * Math.exp(-after * .22); tl.edge = hot * (this.o.heat ?? 1); tl.cut = on ? this : null; tl.t = k;
    for (const q of this.walls) { let see = w >= this.t0 + .02 && !!q.c && q.sim === a.sim; /* a film that begins again has a new model */ if (see) { const o = q.c.u.own[q.c.i], M = a.sim; if (!(o >= 0) || M.chunks[o].bit) see = false; else { const c = M.chunks[o], z = M.place(c, ORIGIN), l = AXES.map((s) => M.place(c, s).map((h, j) => h - z[j])); q.m.matrix.set(l[0][0], l[1][0], l[2][0], z[0], l[0][1], l[1][1], l[2][1], z[1], l[0][2], l[1][2], l[2][2], z[2], 0, 0, 0, 1); q.m.matrixWorldNeedsUpdate = true; } } q.m.visible = see; }
    const warm = this.o.heat ?? 1; u.uNow.value.set(k, (after < 0 ? 1.7 : 1.7 * Math.exp(-after * .5)) * warm, hot * .62 * warm, 2.2 / this.len); u.uC.value.set(col[0], col[1], col[2], fire * 5); u.uW.value = w; return p; }
}
// l2: where ship i of the joined beam is, s seconds into the strain. The place is measured from the mouth of the gun that they all feed, x along its line. Two rings behind it, and the barrel of each ship looks exactly at that mouth, so its light leaves along its own barrel. gun: where the barrel of such a ship ends, from its middle
// dead: the second in which it gives too much. After that it falls back along its own line, and then the outer ones turn away. fx-surge.test.mjs measures the distances
export const SWARM = 18, INNER = 6; const WX = V(1, 0, 0), WR = V(), WD = V(), WT = V(), WQ = new THREE.Quaternion();
export function swarm(i, s, p, q, gun) { const inner = i < INNER, g = inner ? i * Math.PI / 3 + .2 : (i - INNER + .5) * Math.PI / 6 + .2, e = inner ? .54 : .80 + .08 * rnd(i + 7), far = (inner ? 190 : 290) + 70 * rnd(i + 2), dead = i % 3 === 1 ? 1.5 + 4.4 * rnd(i + 5) : 1e9, t = Math.max(0, s - dead - .5) /* its last light goes along the barrel too */; WR.set(0, Math.cos(g), Math.sin(g)); WD.copy(WX).multiplyScalar(Math.cos(e)).addScaledVector(WR, -Math.sin(e));
  q.setFromUnitVectors(WX, WD).multiply(WQ.setFromAxisAngle(WX, g * .2 + .22 * t * (rnd(i) < .5 ? -1 : 1))); if (t > 0 && !inner) q.premultiply(WQ.setFromAxisAngle(WT.crossVectors(WX, WR), Math.min(.9, .09 * t * Math.min(1, t)))); p.copy(gun).applyQuaternion(q).negate().addScaledVector(WD, -(far + 3 * t + 1.1 * t * t)); return dead; }
export { THREE, V, ease, mix, sat, rnd, quiet, THROUGH, D as TMP };
