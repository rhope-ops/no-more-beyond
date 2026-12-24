// Draws the rooms of hub-room.js: one shape and one material for each room, the light from the two pictures of hub-bake.mjs. The same program at each level of the picture: it reads the light, one small picture of wear, and the prints, and needs no lamp of the scene.
//   const D = new RoomArt(T3, renderer)      D.mesh(name) -> { mesh, geo, mat, u, ready: Promise }: one for each design; a module makes its own Mesh of geo and mat      u.uCut: what is nearer to the front (+z) than this is not drawn      D.dispose()
import { DESIGNS, stepsOf } from './hub-room.js';
import { BAKED } from './hub-light.js';
import { draw as drawPrints } from './hub-room-print.js';
const VERT = `attribute vec4 mat;attribute vec2 lu,pu,es;flat varying vec2 vS;centroid varying vec3 vN,vV,vE;centroid varying vec2 vL,vU;varying vec3 vC,vP;varying vec4 vM;flat varying float vF;uniform sampler2D uC;uniform float uTop;
void main(){vC=color;vN=normal;vP=position;vL=lu;vU=pu;vS=es;vM=mat;vF=lu.x<0.?1.:0.;vec3 e=texelFetch(uC,textureSize(uC,0).x<512?ivec2(0):ivec2(gl_VertexID%512,gl_VertexID/512),0).rgb;/* the plain picture has one point */vE=e*e*uTop;vec3 eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;vV=eye-position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const FRAG = `flat varying vec2 vS;centroid varying vec3 vN,vV,vE;centroid varying vec2 vL,vU;varying vec3 vC,vP;varying vec4 vM;flat varying float vF;uniform sampler2D uL,uS,uW;uniform float uTop,uGain,uCut,uLive,uAge;uniform vec3 uLamp[3],uLampC[3];
void main(){if(vP.z>uCut)discard;vec3 N=normalize(vN),V=normalize(vV),an=abs(N),a=vC,e=vec3(0.);float r=vM.x,m=vM.y,k=vM.w;
 vec3 l=texture2D(uL,vL).rgb;vec3 E=(vF>.5?vE:l*l*uTop)*uGain;vec2 p=an.y>an.x&&an.y>an.z?vP.xz:an.x>an.z?vP.zy:vP.xy;vec4 w=texture2D(uW,p*.41),f=texture2D(uW,p*2.7+.37);
 float glow=0.;if(k>.5&&k<2.5){vec4 q=texture2D(uS,vU);if(k>1.5){e=q.rgb*q.rgb*vM.z;a=vec3(.003);glow=1.;}else{a=q.rgb*q.rgb*.62;}}
 else if(k>4.5&&k<5.5){e=a*vM.z;a=vec3(0.);}
 else if(k>2.5&&k<3.5){a*=.78+.44*w.r;a*=.86+.28*f.b;r=1.;}
 else if(k>7.5){vec2 c=vU*2.-1.;float t=texture2D(uW,p*vec2(1.3,.9)+.6).r*.9+f.g*.28-dot(c,c)*.55;if(t<.40)discard;a*=.7+.6*f.g;}
 else if(k>6.5){vec2 c=fract(p/.19)-.5;float s=min(.5-abs(c.x),.5-abs(c.y));a*=(.42+.58*smoothstep(0.,.17,s))*(1.+.34*c.y);a*=(.8+.4*w.r)*(.88+.24*f.b);r=1.;}
 else if(k>5.5){float g=texture2D(uW,p*vec2(.35,3.1)).r;a*=.55+.9*g;r+=.2*(f.r-.5);}
 else{float old=uAge*smoothstep(.50,.78,w.r+.25*(f.g-.5));a*=.80+.40*w.r;if(m<.5){a=mix(a,a*.55+vec3(.016,.014,.011),old*.55);r+=.25*(w.a-.5);}else{a*=.75+.5*f.g;r+=.3*(f.g-.4);}
  if(vS.x>0.&&m<.5){vec2 q=min(vU,vS-vU);float d=min(q.x,q.y),t=uAge*(1.-smoothstep(.0,.030,d-.022*(w.r-.35)-.012*(f.g-.4)));a=mix(a,a*1.9+vec3(.05,.049,.046),t*.62);r=mix(r,.38,t*.5);a*=1.-.22*(1.-smoothstep(.0,.16,q.y))*w.a;}}
 r=clamp(r,.08,1.);float lum=dot(E,vec3(.33));vec3 R=reflect(-V,N),F0=mix(vec3(.04),a,m);float fr=pow(1.-clamp(dot(N,V),0.,1.),5.);vec3 F=(F0+(1.-F0)*fr*(1.-r)*.6)*(1.-glow*.93);
 vec3 c=a*(1.-m)*E*.318;float up=smoothstep(-.9,.9,R.y);c+=F*E*.318*(1.-r*.45)*(.35+1.3*up);
 float g=max(r*r,.012);for(int i=0;i<3;i++){vec3 d=uLamp[i]-vP;float q=dot(d,d);d/=sqrt(q);vec3 H=normalize(d+V);float h=max(dot(N,H),0.),t=h*h*(g*g-1.)+1.;c+=F*uLampC[i]*(g*g/(3.14*t*t))*.25*max(dot(N,d),0.)/(q+.15)*min(1.,lum*lum*9.);}
 c+=e*uLive;gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
// wear: r soft clouds, g scratches, b threads, a fine grain. It repeats
function wear(T3) { const N = 256, d = new Uint8Array(N * N * 4); let q = 9176; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647), field = (per) => { const g = Float32Array.from({ length: per * per }, rnd); return (x, y) => { const X = x / N * per, Y = y / N * per, i = Math.floor(X), j = Math.floor(Y), s = (v) => v * v * (3 - 2 * v), u = s(X - i), v = s(Y - j), a = (m, n) => g[(n % per) * per + m % per]; return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; }; }, F = [4, 8, 16, 32, 64].map(field), G = [field(128), field(64)], S = new Float32Array(N * N);
  for (let i = 0; i < 260; i++) { let x = rnd() * N, y = rnd() * N; const a = rnd() * 6.28, l = 6 + rnd() * 50, k = .3 + rnd() * .7; for (let t = 0; t < l; t++) { x += Math.cos(a); y += Math.sin(a); S[((y | 0) & 255) * N + ((x | 0) & 255)] = Math.max(S[((y | 0) & 255) * N + ((x | 0) & 255)], k * Math.sin(t / l * 3.14)); } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, c = F[0](x, y) * .4 + F[1](x, y) * .26 + F[2](x, y) * .16 + F[3](x, y) * .1 + F[4](x, y) * .08; d[o] = c * 255; d[o + 1] = Math.min(255, (G[1](x, y) * .55 + S[y * N + x] * .6) * 255); d[o + 2] = (.5 + .25 * (Math.sin(x * Math.PI / 2) + Math.sin(y * Math.PI / 2 + (x >> 1 & 1) * Math.PI)) * .8 + (rnd() - .5) * .2) * 255; d[o + 3] = (G[0](x, y) * .6 + F[2](x, y) * .4) * 255; }
  const t = new T3.DataTexture(d, N, N); t.wrapS = t.wrapT = T3.RepeatWrapping; t.minFilter = T3.LinearMipmapLinearFilter; t.magFilter = T3.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
export class RoomArt {
  constructor(T3, R, data) { this.T3 = T3; this.R = R; this.bin = []; this.made = new Map(); this.wear = this.keep(wear(T3)); const c = this.canvas = drawPrints(data), s = new T3.CanvasTexture(c); s.flipY = false; s.anisotropy = 4; s.colorSpace = T3.NoColorSpace; this.prints = this.keep(s); const g = this.keep(new T3.DataTexture(new Uint8Array([46, 44, 42, 255]), 1, 1)); g.needsUpdate = true; this.grey = g; }
  // new values on the displays. Nothing is drawn when they are the same
  tell(data) { const k = JSON.stringify(data); if (k === this.told) return; if (this.told !== undefined) { drawPrints(data, this.canvas); this.prints.needsUpdate = true; } this.told = k; }
  keep(x) { this.bin.push(x); return x; }
  // a picture as it is: no colour change, no flip. near: each point stays alone (the light of the corners)
  async light(file, near, H) { const { T3 } = this, r = await fetch(new URL(`stills/hub-light/${file}`, import.meta.url), { cache: 'no-cache' /* asks if the file is new */ }); if (!r.ok) throw Error(`${file}: ${r.status}`); const i = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = new T3.Texture(i); if (this.gone || H && i.height !== H) { i.close(); throw Error(this.gone ? 'closed' : `${file} is an old picture`); } t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = near ? T3.NearestFilter : T3.LinearFilter; t.colorSpace = T3.NoColorSpace; t.needsUpdate = true; this.R.initTexture(t); return this.keep(t); }
  // the forms are made in jobs (q.jobs), so that no picture waits long: call them in their order. The mesh is empty before
  mesh(name) { let q = this.made.get(name); if (q) return q; const { T3 } = this, d = DESIGNS[name], b = BAKED[name], u = { uL: { value: this.grey }, uC: { value: this.grey }, uS: { value: this.prints }, uW: { value: this.wear }, uTop: { value: b?.top || 1 }, uGain: { value: d.gain || 20 }, uCut: { value: 1e3 }, uLive: { value: 1 }, uAge: { value: d.age ?? .6 }, uLamp: { value: [0, 1, 2].map((i) => new T3.Vector3(...(d.shine?.[i]?.at || d.lamps[i % d.lamps.length]))) }, uLampC: { value: [0, 1, 2].map((i) => new T3.Color(d.shine?.[i]?.c || '#ffd9a8').multiplyScalar(d.shine?.[i]?.k ?? 1.2)) } };
    let stale = !b; const plain = () => { u.uL.value = u.uC.value = this.grey; u.uTop.value = 1; u.uGain.value = 8; }; // light of another form would put shadows in wrong places
    if (stale) plain(); const mat = this.keep(new T3.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, vertexColors: true })), geo = this.keep(new T3.BufferGeometry()), steps = stepsOf(name), last = steps.pop(), fill = () => { const g = last(); for (const [k, a, n] of [['position', g.pos, 3], ['normal', g.nor, 3], ['color', g.col, 3], ['mat', g.mat, 4], ['lu', g.lu, 2], ['pu', g.pu, 2], ['es', g.es, 2]]) geo.setAttribute(k, new T3.BufferAttribute(a, n)); geo.computeBoundingSphere(); mesh.visible = true; q.tris = g.n / 3; if (b?.key !== g.key) { stale = true; plain(); }
      if (stale) console.warn(`The light of the room ${name} is not for this form. Run hub-bake.mjs.`); }, mesh = new T3.Mesh(geo, mat); mesh.name = `room ${name}`; mesh.visible = false;
    q = { mesh, geo, mat, u, tris: 0, d, jobs: [...steps, fill], ready: b ? Promise.all([this.light(`${name}.jpg`, false, b.H), this.light(`${name}-c.jpg`, true, b.C)]).then(([a, c]) => { if (stale) return false; u.uL.value = a; u.uC.value = c; return true; }, (x) => { if (!this.gone) console.warn(`The room ${name} has no light picture.`, x); plain(); return false; }) : Promise.resolve(false) }; this.made.set(name, q); return q; }
  dispose() { if (this.gone) return; this.gone = true; for (const x of this.bin) { x.image?.close?.(); x.dispose(); } }
}
