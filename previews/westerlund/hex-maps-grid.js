// What the two hex maps draw with: the bent plane of hexes, lines with a width in pixels, and veils (walls and curtains of light).
// All of it lives in the space of hex-maps-world.js: the point that the eye turns round is the origin, so nothing loses its precision near a ship.
import { THREE } from './stage.js';
import { S3, dist } from './hex-maps-law.js';
const N = 128 /* as many hexes as the widest map has */, HALF = N / 2;
// the same bend as sag() and flat() in hex-maps-law.js. uW: x, z, depth, radius. uT2: twist, pinch
const BEND = `uniform vec4 uW;uniform vec2 uT2;
float sagY(vec2 p){float k=length(p-uW.xy)/uW.w;return -uW.z/(1.+k*k);}
vec2 flatXZ(vec2 p){vec2 d=p-uW.xy;float k=length(d)/uW.w,a=uT2.x/(1.+k*k*k),c=cos(a),s=sin(a);return uW.xy+vec2(c*d.x-s*d.y,s*d.x+c*d.y)*(1.+uT2.y/(1.+k*k));}`;
// a disc of triangles, dense in the middle, so that a bend is round wherever the eye is
function disc(rings = 150, parts = 150, r0 = .4, r1 = 900) { const P = [0, 0, 0], I = []; for (let i = 0; i < rings; i++) { const r = r0 * (r1 / r0) ** (i / (rings - 1)); for (let j = 0; j < parts; j++) { const a = (j + (i % 2) / 2) / parts * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } } for (let j = 0; j < parts; j++) I.push(0, 1 + (j + 1) % parts, 1 + j); for (let i = 1; i < rings; i++) for (let j = 0; j < parts; j++) { const a = 1 + (i - 1) * parts + j, b = 1 + (i - 1) * parts + (j + 1) % parts, c = 1 + i * parts + j, d = 1 + i * parts + (j + 1) % parts; I.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }
let DISC = null;

export class Plane {
  // m: a map of hex-maps-law.js. o: { line (px), gain, col, soft (0..1: light inside the edge) }
  constructor(scene, m, o = {}) {
    this.m = m; this.A = new Uint8Array(N * N * 4); this.B = new Uint8Array(N * N * 4); const tex = (a) => { const t = new THREE.DataTexture(a, N, N); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }; this.tA = tex(this.A); this.tB = tex(this.B);
    const u = this.u = { tA: { value: this.tA }, tB: { value: this.tB }, uS: { value: m.wide / S3 }, uN: { value: m.n }, uL: { value: o.line ?? 1.1 }, uC: { value: new THREE.Color(o.col || '#c8d6ea') }, uG: { value: o.gain ?? .3 }, uSoft: { value: o.soft ?? 0 }, uShow: { value: 0 }, uFill: { value: 1 }, uEdge: { value: o.edge ?? 0 } /* so far from the middle the grid fades to nothing. 0: it does not */, uAt: { value: new THREE.Vector2() }, uW: { value: new THREE.Vector4(0, 0, 0, 1) }, uT2: { value: new THREE.Vector2() }, uGlow: { value: new THREE.Color(o.glow || '#7c4dff') } };
    const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `uniform vec2 uAt;varying vec2 vP;${BEND}void main(){vP=position.xz+uAt;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,sagY(vP),position.z,1.);}`,
      fragmentShader: `varying vec2 vP;uniform sampler2D tA,tB;uniform float uS,uN,uL,uG,uSoft,uShow,uFill,uEdge;uniform vec3 uC,uGlow;${BEND}
vec2 cell(vec2 p){float r=p.y/(1.5*uS),q=p.x/(1.7320508*uS)-r*.5,s=-q-r;vec3 a=vec3(q,s,r),b=floor(a+.5),d=abs(b-a);if(d.x>d.y&&d.x>d.z)b.x=-b.y-b.z;else if(d.z>d.y)b.z=-b.x-b.y;return b.xz;}
float far(vec2 c){return max(abs(c.x),max(abs(c.y),abs(c.x+c.y)));}
vec4 at(sampler2D t,vec2 c){return texture2D(t,(c+${HALF}.5)/${N}.);}
void main(){vec2 p=flatXZ(vP),c=cell(p),l=p-vec2(1.7320508*uS*(c.x+c.y*.5),1.5*uS*c.y),dx=dFdx(p),dy=dFdy(p);
 float a0=l.x,a1=dot(l,vec2(.5,.8660254)),a2=dot(l,vec2(-.5,.8660254));vec2 nb,ax;float m;
 if(abs(a0)>abs(a1)&&abs(a0)>abs(a2)){m=abs(a0);nb=vec2(sign(a0),0.);ax=vec2(1.,0.);}else if(abs(a1)>abs(a2)){m=abs(a1);nb=vec2(0.,sign(a1));ax=vec2(.5,.8660254);}else{m=abs(a2);nb=vec2(-sign(a2),sign(a2));ax=vec2(-.5,.8660254);}
 float in0=far(c),in1=far(c+nb);if(in0>uN+.5)discard;
 // px: how much of the plane one point of the picture covers, across this side of the hex. big: along the worst way
 float px=length(vec2(dot(dx,ax),dot(dy,ax)))+1e-9,big=max(length(dx),length(dy)),e=uS*.8660254-m,see=clamp(1.-big*2.6/uS,0.,1.);see*=see;
 vec4 f=at(tA,c),b=at(tB,c),b2=in1>uN+.5?vec4(0.):at(tB,c+nb);
 float w=uL*.5*(in1>uN+.5?1.6:1.),ln=smoothstep(px*(w+.7),px*max(w-.7,0.),e)*see,halo=exp(-e/(px*4.))*.16*see,soft=uSoft*uFill*exp(-e/(uS*.10))*.5;
 float k=length(vP-uW.xy)/uW.w,near=uW.z>0.?exp(-k*k*.9):0.;vec3 lc=mix(uC,uGlow*1.6+.25,near*.75);float gain=uG*(1.+near*1.6);
 vec3 col=lc*(ln+halo+soft)*(gain+b.g*1.3);float al=clamp((ln+halo+soft)*(gain+b.g)*1.2,0.,1.);
 col+=f.rgb*f.a*uFill;al=max(al,f.a*.75*uFill);
 if(abs(b.r-b2.r)>.002&&b.r>b2.r-.001){float t=smoothstep(px*2.6,px*1.1,e),g=exp(-e/(uS*.16))*.36*uFill;col+=f.rgb*g*b.a*min(f.a*6.,1.);al=max(al,g*b.a*.4);col=mix(col,f.rgb*1.35+.05,t*b.a);al=max(al,t*b.a);}
 float ed=uEdge>0.?1.-smoothstep(uEdge*.72,uEdge,length(vP)):1.;col*=uShow*ed;al*=uShow*ed;if(al<.003)discard;gl_FragColor=vec4(col,al);}` });
    this.mesh = new THREE.Mesh(DISC ??= disc(), mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh);
  }
  // focus: the point that the eye turns round. w: the well of hex-maps-law.js
  place(focus, w) { this.mesh.position.set(0, -focus[1], 0); this.u.uAt.value.set(focus[0], focus[2]); if (w) { this.u.uW.value.set(w.x, w.z, w.deep, w.r); this.u.uT2.value.set(w.twist, w.pinch); } }
  // fill: how much of the colour in the hexes stays. Near a ship the plane is all round the eye
  show(k, fill = 1) { this.u.uFill.value = fill; this.u.uShow.value = k; this.mesh.visible = k > .002; }
  clear() { this.A.fill(0); this.B.fill(0); }
  // fill of one hex. id: number of an area, a border runs where it changes. line: brighter sides
  set(c, col, a = .2, id = 0, line = 0) { if (dist(c, [0, 0]) > this.m.n) return; const i = ((c[1] + HALF) * N + c[0] + HALF) * 4; if (col) { this.A[i] = col[0] * 255; this.A[i + 1] = col[1] * 255; this.A[i + 2] = col[2] * 255; } this.A[i + 3] = Math.min(1, a) * 255; this.B[i] = id; this.B[i + 1] = Math.min(1, line) * 255; this.B[i + 3] = id ? 255 : 0; }
  has(c) { return this.B[((c[1] + HALF) * N + c[0] + HALF) * 4] > 0; }
  send() { this.tA.needsUpdate = this.tB.needsUpdate = true; }
}

// lines with a width in pixels, all in one draw. add([x, y, z], [x, y, z], [r, g, b], alpha, width, dash (px, 0: none))
export class Strokes {
  constructor(scene, max = 1600) {
    this.max = max; this.n = 0; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = Object.fromEntries([['pa', 3], ['pb', 3], ['co', 4], ['wd', 2]].map(([k, z]) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(max * z), z); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return [k, q]; }));
    this.u = { uR: { value: new THREE.Vector2(1, 1) } }; const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 pa,pb;attribute vec4 co;attribute vec2 wd;uniform vec2 uR;varying float vX,vL;varying vec4 vC;varying vec2 vW;
void main(){mat4 M=projectionMatrix*modelViewMatrix;vec4 A=M*vec4(pa,1.),B=M*vec4(pb,1.);const float E=1e-6;if(A.w<E&&B.w<E){gl_Position=vec4(2.,2.,2.,1.);return;}if(A.w<E)A=mix(A,B,(E-A.w)/(B.w-A.w));if(B.w<E)B=mix(B,A,(E-B.w)/(A.w-B.w));
vec2 a=A.xy/A.w*uR*.5,b=B.xy/B.w*uR*.5,d=b-a;float L=length(d);d=L>1e-4?d/L:vec2(1.,0.);vec2 n=vec2(-d.y,d.x);float h=wd.x*.5+1.;vec4 p=mix(A,B,position.x);p.xy+=(n*position.y*h+d*(position.x*2.-1.)*.5)/(uR*.5)*p.w;gl_Position=p;vX=position.y*h;vL=position.x*L;vC=co;vW=wd;}`,
      fragmentShader: 'varying float vX,vL;varying vec4 vC;varying vec2 vW;void main(){float a=smoothstep(vW.x*.5+.6,vW.x*.5-.6,abs(vX))*vC.a;if(vW.y>0.)a*=smoothstep(.0,.12,fract(vL/vW.y))*smoothstep(.62,.5,fract(vL/vW.y));if(a<.004)discard;gl_FragColor=vec4(vC.rgb*a,a*.9);}' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; scene.add(this.mesh);
  }
  begin(focus) { this.n = 0; this.f = focus; }
  add(a, b, c, al = 1, w = 2, dash = 0) { if (this.n >= this.max || al < .004) return; const i = this.n++, f = this.f, { pa, pb, co, wd } = this.a; pa.array[i * 3] = a[0] - f[0]; pa.array[i * 3 + 1] = a[1] - f[1]; pa.array[i * 3 + 2] = a[2] - f[2]; pb.array[i * 3] = b[0] - f[0]; pb.array[i * 3 + 1] = b[1] - f[1]; pb.array[i * 3 + 2] = b[2] - f[2]; co.array.set([c[0], c[1], c[2], al], i * 4); wd.array[i * 2] = w; wd.array[i * 2 + 1] = dash; }
  line(l, c, al, w, dash) { for (let i = 1; i < l.length; i++) this.add(l[i - 1], l[i], c, al, w, dash); }
  end(W, H) { this.u.uR.value.set(W, H); this.g.instanceCount = this.n; for (const q of Object.values(this.a)) { q.clearUpdateRanges(); q.addUpdateRange(0, this.n * q.itemSize); q.needsUpdate = true; } this.mesh.visible = this.n > 0; }
}

// sheets of light: quad(a, b, c, d) with one alpha at each corner
export class Veils {
  constructor(scene, max = 1200) { this.max = max; const g = this.g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(max * 12), 3); this.c = new THREE.BufferAttribute(new Float32Array(max * 16), 4); this.p.setUsage(THREE.DynamicDrawUsage); this.c.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('co', this.c); const I = []; for (let i = 0; i < max; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 co;varying vec4 vC;void main(){vC=co;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec4 vC;void main(){gl_FragColor=vec4(vC.rgb*vC.a,vC.a*.35);}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh); this.n = 0; }
  begin(focus) { this.n = 0; this.f = focus; }
  quad(P, col, A) { if (this.n >= this.max) return; const i = this.n++, f = this.f; for (let k = 0; k < 4; k++) { const o = i * 12 + k * 3; this.p.array[o] = P[k][0] - f[0]; this.p.array[o + 1] = P[k][1] - f[1]; this.p.array[o + 2] = P[k][2] - f[2]; this.c.array.set([col[0], col[1], col[2], A[k]], i * 16 + k * 4); } }
  end() { this.g.setDrawRange(0, this.n * 6); for (const q of [this.p, this.c]) { q.clearUpdateRanges(); q.addUpdateRange(0, this.n * 4 * q.itemSize); q.needsUpdate = true; } this.mesh.visible = this.n > 0; }
}
export const rgb = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
