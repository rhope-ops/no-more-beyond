// What a hurt ship drags behind it: fire at the hole, then dark gas that the flight pulls into one long torn stream. One flat strip for each hole, turned to the eye, all of them in one draw call (the row of round puffs before it was seven for each hole and looked like a string of balls).
//   const m = new Smoke(scene, noise, 24)   m.begin()   m.put(root, way, r, { hot, k, seed })   m.end(t, sun)   way: from the hole to where the stream ends (metres). r: radius of the hole
import { THREE, V } from './show-weapons-kit.js';
const VERT = `attribute vec4 iA,iB,iC;varying vec2 vU;flat varying vec4 vA,vC;varying float vL;uniform vec3 uSun;
void main(){float x=position.x,y=position.y;vU=vec2(x,y);vA=iC;vec4 a=viewMatrix*vec4(iA.xyz,1.),b=viewMatrix*vec4(iB.xyz,1.);gl_Position=vec4(0.,0.,9.,1.);vL=0.;vC=vec4(0.);if(a.z>-2.||b.z>-2.||iC.y<.004)return;vec3 d=b.xyz-a.xyz;float l=length(d);d/=max(l,1e-3);vec3 p=mix(a.xyz,b.xyz,x),s=cross(d,normalize(p));float q=length(s);s=q>.05?s/q:vec3(0.,1.,0.);
 /* a stream that comes straight at the eye still has a body */p.xyz+=s*y*iA.w*(.55+3.1*pow(x,.75))-d*iA.w*.4*(1.-x);vL=l*x/iA.w;vC=vec4(dot((viewMatrix*vec4(uSun,0.)).xyz,s),iB.w,l/iA.w,0.);gl_Position=projectionMatrix*vec4(p,1.);}`;
const FRAG = `varying vec2 vU;flat varying vec4 vA,vC;varying float vL;uniform float uT;uniform highp sampler3D uN;vec4 T(vec3 p){return texture(uN,p);}
void main(){float x=vU.x,sd=vC.y,run=vL*.052-uT*.30;
 // the stream wanders, more the farther it is, and tears into threads
 float v=vU.y+(T(vec3(run*.45,sd,sd*1.7)).r-.5)*2.2*sqrt(x)*(1.-abs(vU.y)*.4),r=abs(v);float n=T(vec3(run,v*.11+sd,sd*.7)).r,f=T(vec3(run*2.7+n*.12,v*.34+sd,sd+.4)).a,g=n*.62+f*.55,old=x*x;
 float thin=smoothstep(.30+.34*old,.62+.30*old,g-r*r*.30-.10*x)*smoothstep(1.,.55,r)*smoothstep(1.,.45,abs(vU.y))*smoothstep(1.,.35,x),hot=vA.x*smoothstep(.34,.78,g+.16-r*.50-x*2.2)*smoothstep(1.,.5,abs(vU.y));
 float k=vA.y*thin*(.62-.36*x)*smoothstep(0.,.035,x),lit=.45+.85*clamp(.5+v*vC.x*.7+(f-.5)*1.3,0.,1.);vec3 c=vec3(.075,.071,.070)*lit+vec3(.42,.12,.03)*vA.x*exp(-x*7.)*(.4+f);
 float e=hot*(.75+.5*f);gl_FragColor=vec4(c*k+e*mix(vec3(1.5,.34,.05),vec3(3.2,1.7,.6),smoothstep(.45,1.,e)),clamp(k+e*.35,0.,.9));if(gl_FragColor.a+gl_FragColor.r<.003)discard;}`;
const D = V();
export class Smoke {
  constructor(scene, noise, most = 24) {
    const g = this.g = new THREE.InstancedBufferGeometry(), P = [], I = [], N = 8; for (let i = 0; i <= N; i++) P.push(i / N, -1, 0, i / N, 1, 0); for (let i = 0; i < N; i++) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.a = ['iA', 'iB', 'iC'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0; this.most = most; this.n = 0;
    this.u = { uT: { value: 0 }, uSun: { value: V(0, 1, 0) }, uN: { value: noise } }; this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.m.frustumCulled = false; this.m.renderOrder = 4; scene.add(this.m);
  }
  begin() { this.n = 0; }
  put(p, way, r, { hot = 1, k = 1, seed = 0 } = {}) { if (this.n >= this.most || k < .004) return; const i = this.n++, [a, b, c] = this.a; D.copy(p).add(way); a.setXYZW(i, p.x, p.y, p.z, r); b.setXYZW(i, D.x, D.y, D.z, (seed * .377) % 1); c.setXYZW(i, hot, k, 0, 0); }
  end(t, sun) { this.g.instanceCount = this.n; this.m.visible = this.n > 0; this.u.uT.value = t % 1000; if (sun) this.u.uSun.value.copy(sun).normalize(); if (this.n) for (const a of this.a) a.needsUpdate = true; }
  dispose() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}
