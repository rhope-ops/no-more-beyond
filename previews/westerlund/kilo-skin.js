// The surface of the kilo structures (kilo-forms.js). A body is 5 to 200 km long and has few faces; this shader cuts plates, floors, openings and lamps of true size in each face, with their own shadows.
// One unit of a model is 10 m. The shader works in metres: aU is the place on the face, aT the direction of u.
import { THREE, V, col, volume, NOISE } from './show-sky-kit.js';
export const UNIT = 10;
const PLATE = `float h2(vec2 p,float s){return h1(vec3(p,s)+.37);}
float gLean=0.;
// plates that are cut in two again and again. gives: distance to the edge, id, size of the short side
vec3 plate(vec2 p,vec2 S,float s,int n){p.x+=S.x*h2(vec2(floor(p.y/S.y),3.),s);vec2 lo=floor(p/S)*S,hi=lo+S;float h=h2(floor(p/S),s);for(int i=0;i<n;i++){if(i>1&&fract(h*17.31)<.3)break;vec2 z=hi-lo;float r=.26+.48*fract(h*91.73);if(z.x>z.y*(.7+.8*fract(h*7.77))){float m=lo.x+z.x*r;if(p.x<m){hi.x=m;h=fract(h*13.13+.171);}else{lo.x=m;h=fract(h*29.71+.532);}}else{float m=lo.y+z.y*r;if(p.y<m){hi.y=m;h=fract(h*11.37+.313);}else{lo.y=m;h=fract(h*23.93+.719);}}}vec2 a=min(p-lo,hi-p),z=hi-lo;gLean=dot(p-(lo+hi)*.5,vec2(fract(h*47.3),fract(h*83.9))-.5);return vec3(min(a.x,a.y),h,min(z.x,z.y));}
float see(float size,float px){return smoothstep(.45,.12,px/size);}
// a relief of plates: S the largest plate in m, d how deep, g the width of the gap between two
float cut(vec2 u,vec2 S,float s,float d,float g,float px,inout float id){float v=see(min(S.x,S.y)*.3,px);if(v<=0.)return 0.;vec3 p=plate(u,S,s,5);id=mix(id,p.y,v);return v*(d*((p.y-.5)-.8*smoothstep(g+px,g*.3,p.x)*min(1.,g*2./px))+gLean*.022);}
// rows of openings. P: height of a floor, Q: distance from one to the next, w: how wide, f: how many. gives how open, 0 to 1
float rows(vec2 u,float P,float Q,float w,float f,float k,float px,out float id){float v=see(min(P,Q)*.55,px);id=0.;if(v<=0.)return 0.;float i=floor(u.y/P),x=u.x/Q+h2(vec2(i,k),1.),c=floor(x);id=h2(vec2(c,i),k+5.);float on=step(id,f);vec2 q=abs(vec2(fract(x)-.5,fract(u.y/P)-.45));vec2 e=vec2(px/Q,px/P)*.7+.01;return v*on*smoothstep(w*.5+e.x,w*.5-e.x,q.x)*smoothstep(.27+e.y,.27-e.y,q.y);}
// single lamps, about one for each P m. A lamp stays a small point from far, and gets weaker
float dots(vec2 u,float P,float r,float f,float k,float px){vec2 q=u/P,i=floor(q),j=vec2(h2(i,k),h2(i,k+2.))*.7+.15;float id=h2(i,k+4.);vec2 d=(q-i-j)*P;float w=r*r+px*px*.45;return step(1.-f,id)*exp(-dot(d,d)/w)*min(1.,sq(3.2*r/px))*see(P*2.2,px);}
// what people leave on a hull of 100 km: canals with machines and lamps between the great fields, bays for ships, places where the plates are off and work goes on, and wear. n: how much, 0 to 1
float works(vec2 u,float s,float px,float n,inout vec4 m){float h=0.,id=.5,j=.5;vec3 z=plate(u,vec2(30000.,12000.),s+21.,4);float w=mix(90.,190.,fract(z.y*9.7)),cn=smoothstep(w+px,w-px*.5,z.x)*see(w*2.4,px);h-=cn*110.;h+=cn*cut(u,vec2(230.,96.),s+31.,46.,9.,px,j);m.x=mix(m.x,.55+.45*j,cn);m.w+=cn*.12;m.y+=cn*(dots(u,210.,7.,.55*n,s+3.,px)*2.6+dots(u,900.,15.,.5*n,s+5.,px)*3.);
 {vec2 S=vec2(3100.,1250.),i=floor(u/S),q=abs(fract(u/S)-.5)*S;float o=h2(i,s+41.);if(o>1.-.16*n){float b=smoothstep(px,-px,max(q.x-900.,q.y-210.))*see(420.,px),r=smoothstep(px,-px,max(q.x-960.,q.y-270.))*see(420.,px);h+=r*22.-b*230.;m.x=mix(m.x,.95,b);m.y+=b*(.05+rows(u,70.,90.,.5,.45,s+43.,px,id)*.9+dots(u,300.,12.,.7,s+44.,px)*2.);}}
 {vec3 y=plate(u,vec2(5200.,2300.),s+51.,4);if(y.y>1.-.06*n&&y.z>500.){float k=smoothstep(20.-px,20.+px,y.x)*see(260.,px);vec2 g=abs(fract(u/vec2(260.,190.))-.5)*vec2(260.,190.);float bar=smoothstep(12.+px,9.,min(g.x,g.y)),dg=smoothstep(9.+px,6.,abs(fract((u.x/260.+u.y/190.))-.5)*150.);h+=k*(-70.+60.*max(bar,dg*.8));m.x=mix(m.x,1.-.7*max(bar,dg),k);m.y+=k*(dots(u,330.,14.,.6,s+53.,px)*4.+.012);}}
 h+=cut(u,vec2(210.,84.),s+61.,1.8,1.6,px,id);m.x=clamp(m.x+.16*(id-.5)*see(60.,px)+.22*n*(T(vec3(u.x/1500.,u.y/13000.,s*.3)).r+T(vec3(u.x/210.,u.y/3100.,s*.7)).g-1.),0.,1.);m.y+=dots(u,2600.,16.,.35*n,s+7.,px)*2.2;return h;}`;
// o.relief: GLSL that sets the height h in m from u (m on the face), k (kind of the face), s (seed of the body), px (m in one pixel); and m: x tone 0 to 1, y lamp, z second metal, w how rough
// o.c: [first colour, second colour, second metal, lamp]. o.more: GLSL at the end, may change diffuseColor
export function skin(o) {
  const [a, b, g, l] = o.c, u = { uN: { value: volume() }, uC1: { value: col(b) }, uC2: { value: col(g) }, uL: { value: col(l) }, uLn: { value: col(o.line || l).multiplyScalar(o.lineLum ?? 1.6) }, uSd: { value: V(0, 1, 0) }, uOn: { value: o.on ?? 1 }, uHz: { value: new THREE.Vector4(0, 0, 0, 1e9) }, uB: { value: o.build ?? 2 } };
  const m = new THREE.MeshStandardMaterial({ color: a, metalness: o.metal ?? .6, roughness: o.rough ?? .5, envMapIntensity: o.env ?? 1, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aU;attribute vec3 aT;attribute vec3 aK;varying vec2 vU;varying vec3 vTg,vNg,vW;flat varying vec3 vK;').replace('#include <begin_vertex>', `#include <begin_vertex>
mat3 kiM=mat3(1.);
#ifdef USE_INSTANCING
kiM=mat3(instanceMatrix);
#endif
vU=aU;vK=aK;vTg=normalize(mat3(modelMatrix)*kiM*aT);vNg=normalize(mat3(modelMatrix)*kiM*normal);
#ifdef USE_INSTANCING
vU*=length(kiM*aT);vK.y+=float(gl_InstanceID)*.37;vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
#else
vW=(modelMatrix*vec4(position,1.)).xyz;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vU;varying vec3 vTg,vNg,vW;flat varying vec3 vK;uniform vec3 uC1,uC2,uL,uLn,uSd;uniform float uOn,uB;uniform vec4 uHz;${NOISE}${PLATE}${o.head || ''}
float H(vec2 u,float k,float s,float px,out vec4 m){float h=0.;m=vec4(.5,0.,0.,0.);${o.relief}
return h;}
vec4 mm;float shd;`).replace('#include <color_fragment>', `#include <color_fragment>
float px=length(fwidth(vU))*.7;vec3 ng=normalize(vNg)*(gl_FrontFacing?1.:-1.),tg=normalize(vTg-ng*dot(vTg,ng)),bg=cross(ng,tg);float h0=H(vU,vK.x,vK.y,px,mm),e=max(px*.9,.6);vec4 m2;
// aU grows along tg and along bg or against it
float sg=sign(dot(dFdx(vW),bg)*dFdx(vU.y)+dot(dFdy(vW),bg)*dFdy(vU.y)+1e-12);
float hx=(H(vU+vec2(e,0.),vK.x,vK.y,px,m2)-h0)/e,hy=(H(vU+vec2(0.,e),vK.x,vK.y,px,m2)-h0)/e;vec3 nr=normalize(ng-clamp(hx,-3.,3.)*tg-clamp(hy,-3.,3.)*bg*sg);
vec3 Lt=vec3(dot(uSd,tg),dot(uSd,bg)*sg,dot(uSd,ng));shd=1.;if(Lt.z>.01){float st=max(px*1.4,2.5);for(int i=0;i<7;i++){float t=st;st*=1.9;float hh=H(vU+Lt.xy/Lt.z*t,vK.x,vK.y,px,m2);shd=min(shd,1.-smoothstep(0.,max(px*.8,1.),hh-h0-t));if(t>${(o.deep ?? 90).toFixed(1)})break;}}
diffuseColor.rgb=mix(mix(diffuseColor.rgb,uC1,mm.x),uC2,mm.z);{float dirt=T(vec3(vU/2600.,vK.y)).r*.55+T(vec3(vU/310.,vK.y+.3)).g*.45;diffuseColor.rgb*=.74+.52*dirt;}
${o.more || ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+mm.w,.06,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(metalness,.95,clamp(mm.z,0.,1.));')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(nr,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=(vK.x>2.5&&vK.x<3.5?uLn:uL)*mm.y*uOn;${o.glow || ''}`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n{float hz=1.-exp(-sq(length(cameraPosition-vW)/uHz.w));gl_FragColor.rgb=mix(gl_FragColor.rgb,uHz.rgb,hz);}')
      .replace('#include <lights_fragment_end>', 'reflectedLight.directDiffuse*=mix(.06,1.,shd);reflectedLight.directSpecular*=shd;\n#include <lights_fragment_end>'); };
  m.customProgramCacheKey = () => (o.key || '') + o.relief.length + (o.more || '').length + (o.head || '').length; m.u = u; return m; }

// ---------- bodies: few faces, each with its place in metres
export class Big {
  constructor() { this.P = []; this.N = []; this.U = []; this.T = []; this.K = []; this.id = 0; this.tris = 0; }
  // the next body: its own seed, and later one part that can break off
  body(fn) { this.id++; fn(this); return this; }
  face(L, k = 0, o = {}) { // L: 3 or 4 corners, flat. u runs from the first to the second. o.n: normals, one for each corner. o.at: place of the first corner in m
    const n = o.f || L[1].clone().sub(L[0]).cross(L[L.length - 1].clone().sub(L[0])).normalize(), t = L[1].clone().sub(L[0]).normalize(), b = n.clone().cross(t), at = o.at || [this.id * 377, this.id * 911];
    for (const i of L.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { const p = L[i], d = p.clone().sub(L[0]), q = o.n ? o.n[i] : n; this.P.push(p.x, p.y, p.z); this.N.push(q.x, q.y, q.z); this.T.push(t.x, t.y, t.z); const uv = o.uv ? o.uv[i] : [d.dot(t) * UNIT, d.dot(b) * UNIT]; this.U.push(uv[0] + at[0], uv[1] + at[1]); this.K.push(k, this.id, 0); }
    this.tris += L.length - 2; }
  // a closed body from loops with the same number of corners. k: kind, or a function (side, step) => kind. caps: kind of the two ends
  loft(loops, k = 0, caps = k) { const from = this.P.length, n = loops[0].length, kk = typeof k === 'function' ? k : () => k, c = V(); let m = 0; for (const l of loops) for (const p of l) { c.add(p); m++; } c.multiplyScalar(1 / m);
    let up = 0; for (let j = 0; j + 1 < loops.length; j++) { const A = loops[j], B = loops[j + 1]; for (let i = 0; i < n; i++) { const L = [A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]], q = L.filter((p, z) => p.distanceToSquared(L[(z + 1) % 4]) > 1e-6); if (q.length < 3) continue; this.face(q, kk(i, j), { at: [this.id * 377 + i * 5100, this.id * 911 + up] }); } up += A[0].distanceTo(B[0]) * UNIT; }
    if (caps != null) for (const [l, e] of [[loops[0], 1], [loops[loops.length - 1], 0]]) { const mid = l.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / n); if (l.some((p) => p.distanceToSquared(mid) > 1e-6)) for (let i = 0; i < n; i++) { const L = [l[i], l[(i + 1) % n], mid]; this.face(e ? L.reverse() : L, caps); } }
    if (caps != null) this.outward(from, c); return this; }
  // a closed body looks outward, else it stands in its own shadow
  outward(from, c) { const { P, N, U } = this; let v = 0; for (let i = from; i < P.length; i += 9) { const [a, b, d] = [0, 3, 6].map((q) => V(P[i + q] - c.x, P[i + q + 1] - c.y, P[i + q + 2] - c.z)); v += a.dot(b.cross(d)); } if (v >= 0) return; for (let i = from; i < P.length; i += 9) { for (let q = 0; q < 3; q++) [P[i + 3 + q], P[i + 6 + q]] = [P[i + 6 + q], P[i + 3 + q]]; for (let q = 0; q < 9; q++) N[i + q] *= -1; const u = i / 3 * 2; for (let q = 0; q < 2; q++) [U[u + 2 + q], U[u + 4 + q]] = [U[u + 4 + q], U[u + 2 + q]]; } }
  // a beam from a to b with a square section; w, h in units
  beam(a, b, w, h = w, k = 0, up = V(0, 1, 0)) { const d = b.clone().sub(a).normalize(), s = d.clone().cross(Math.abs(d.dot(up)) > .98 ? V(1, 0, 0) : up).normalize().multiplyScalar(w / 2), t = s.clone().cross(d).normalize().multiplyScalar(h / 2), R = (p) => [p.clone().add(s).add(t), p.clone().sub(s).add(t), p.clone().sub(s).sub(t), p.clone().add(s).sub(t)]; return this.loft([R(a), R(b)], k, k); }
  // a turned part: profile [[r, y], ...], n sides, from the turn a0 over arc
  turn(prof, n, k = 0, a0 = 0, arc = 1) { const kk = typeof k === 'function' ? k : () => k, at = (r, y, i) => { const a = (a0 + arc * i / n) * Math.PI * 2; return V(r * Math.cos(a), y, r * Math.sin(a)); }; let up = 0; for (let j = 0; j + 1 < prof.length; j++) { const [r, y] = prof[j], [q, z] = prof[j + 1], l = Math.hypot(q - r, z - y), rm = Math.max(r, q); for (let i = 0; i < n; i++) { const L = [at(r, y, i + 1), at(r, y, i), at(q, z, i), at(q, z, i + 1)], N = [i + 1, i, i, i + 1].map((e) => { const a = (a0 + arc * e / n) * Math.PI * 2; return V((z - y) / l * Math.cos(a), -(q - r) / l, (z - y) / l * Math.sin(a)); }), w = rm * arc / n * Math.PI * 2 * UNIT, uv = [[-(i + 1) * w, up], [-i * w, up], [-i * w, up + l * UNIT], [-(i + 1) * w, up + l * UNIT]], q4 = L.filter((p, x) => p.distanceToSquared(L[(x + 1) % 4]) > 1e-6), pick = L.map((p, x) => p.distanceToSquared(L[(x + 1) % 4]) > 1e-6); if (q4.length < 3) continue; const t = L[1].clone().sub(L[0]); this.face(q4, kk(i, j), { n: N.filter((_, x) => pick[x]), uv: uv.filter((_, x) => pick[x]), at: [this.id * 377, this.id * 911] }); void t; } up += l * UNIT; } return this; }
  // lost: the numbers of the bodies that broke off. light: only the parts of light, or only the others
  geo(lost = [], light = 0) { const out = new Set(lost), K = this.K, on = (a, s) => a.filter((_, i) => { const v = Math.floor(i / s) * 3; return (K[v] === 3) === !!light && !out.has(K[v + 1]); }), g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(on(a, s), s)); f('position', this.P, 3); f('normal', this.N, 3); f('aT', this.T, 3); f('aU', this.U, 2); f('aK', this.K, 3); return g; }
}
