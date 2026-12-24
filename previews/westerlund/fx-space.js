// Space that gives way: Xenoform and Folder technology. It does not shine by itself. You know it by the stars and the hull behind it, that move, and by thin violet light that runs where space is torn.
//   folds.hole(p, r, k)          a black ball. Light goes round it, so the view behind makes a ring
//   folds.wave(p, r, rgb)        a ripple that goes outward: the view behind shakes, torn threads of light on its front
//   folds.door(p, r, k)          the edge of an open door (the film draws what you see through it). k: how much it tears, 1 is quiet
//   folds.line(a, b, w, k)       a line that pulls the view to it
// Call them for each picture; fresh() starts a new picture. nevenite(material) is for crystals, nevenite(material, { strand: true }) for living threads
import { THREE, NOISE, OVER, SAFE, volume } from './fx-core.js';
import { DEPTH } from './fx-pane.js';

const MAX = 40, LINES = 4, FIT = 'uniform vec3 uEye;varying vec2 vU;varying vec3 vW;varying float vR;';
const VERT = 'attribute vec4 iP,iC;attribute vec2 iK;varying vec2 vU,vK;varying vec3 vW;varying vec4 vC;varying float vR;varying vec2 vF;void main(){vec4 p=viewMatrix*vec4(iP.xyz,1.);float e=iK.x<.5?3.2:iK.x<1.5?1.4:2.8;vU=(position.xy)*e;vR=iP.w;p.xy+=vU*iP.w;vC=iC;vK=iK;vF=vec2(projectionMatrix[0][0],projectionMatrix[1][1])*.5*iP.w/max(1.,-p.z);vW=(inverse(viewMatrix)*vec4(p.xyz,1.)).xyz;gl_Position=projectionMatrix*p;}';
// how far the view moves, in radii. A light path that passes at d comes from d - E/d
const WARP = `${FIT}varying vec2 vK,vF;varying vec4 vC;${DEPTH}${NOISE}uniform float uW;void main(){float d=length(vU);vec2 n=vU/max(d,1e-3);vec3 see=vW-uEye;float far=length(see);if(wall(see/far)<far-vR*.5)discard;vec2 b=vec2(0.);
 if(vK.x>.5&&vK.x<1.5){float t=T(vec3(n*.3,vK.y+uW*.03)).r-.5,x=(d-.86-t*.12)/.13;b=-n*x*exp(-x*x)*.34*min(1.,sqrt(vC.a)*2.2);}
 else if(d>.96){float e=vK.x<.5?1.75/d*smoothstep(3.2,1.35,d):min(1.5/d*smoothstep(2.8,1.3,d),max(0.,d-1.04)*.82);/* a door: never look through it from the side */b=-n*e*min(1.,vC.a);}
 b*=vF;float m=length(b);if(m>.3)b*=.3/m;gl_FragColor=vec4(b,0.,1.);if(!(dot(abs(b),vec2(1.))<1.))gl_FragColor=vec4(0.);}`;
const LIGHT = `${FIT}varying vec2 vK;varying vec4 vC;${DEPTH}${NOISE}uniform float uW;const vec3 VI=vec3(.40,.17,1.),HI=vec3(1.05,.85,1.5);
 float fil(vec2 n,float d,float s,float turn){float l=log(max(d,.05)),a=turn*l+uW*.22;n=mat2(cos(a),sin(a),-sin(a),cos(a))*n;return smoothstep(.62,.93,T(vec3(n*.40,l*.9+s-uW*.05)).a*.62+T(vec3(n*.95,l*2.6+s*2.)).a*.42);}
 void main(){float d=length(vU);vec2 n=vU/max(d,1e-3);vec3 see=vW-uEye;float far=length(see),in_=smoothstep(0.,1.,(wall(see/far)-far)/(vR*.4)+.6);vec3 c=vec3(0.);float a=0.;
 if(vK.x>.5&&vK.x<1.5){float s=vK.y;for(float i=0.;i<3.;i++){float w=T(vec3(n*.33,s+i*.37+uW*.04)).r-.5,q=T(vec3(n*.42,s*2.+i*.21-uW*.06)).a,x=d-.86-w*(.10+.10*i);c+=(exp(-sq(x*120.))*1.5*smoothstep(.04,.4,vC.a)+exp(-sq(x*24.))*.07+exp(-sq(x*9.))*.12*(1.-smoothstep(.04,.4,vC.a)))*smoothstep(.52,.86,q)*(1.-.28*i);}c*=mix(vC.rgb,vec3(max(vC.r,max(vC.g,vC.b))),.18)*1.9;}
 else{bool door=vK.x>1.5;float k=vC.a,f=fil(n,d,vK.y,door?.35:1.5),o=max(0.,d-1.),side=.45+.55*dot(n,normalize(vec2(-.6,.8)));if(!door)a=smoothstep(1.03,.96,d)*min(1.,k);
  float up=smoothstep(.95,1.02,d);c=HI*exp(-sq((d-1.03)*46.))*(.06+1.7*side*side*side)*(door?.8:1.1)+VI*up*(exp(-o*6.)*(door?.07:.16)+f*f*exp(-o*(door?5.:3.6))*(door?.9:2.2));if(door)c+=mix(VI,HI,.4)*up*pow(T(vec3(n*2.2,vK.y+uW*.08)).a,7.)*exp(-o*1.7)*max(0.,k-1.)*1.1;c*=min(1.6,k)*smoothstep(3.1,1.6,d);}
 gl_FragColor=vec4(c,a)*in_;${SAFE}}`;
const LV = 'attribute vec4 iP,iC;varying float vY,vK,vX;varying vec2 vN;varying vec3 vW;uniform float uE;void main(){vec4 a=viewMatrix*vec4(iP.xyz,1.),b=viewMatrix*vec4(iC.xyz,1.);float n=-1.;if(a.z>n&&b.z>n){gl_Position=vec4(2.,2.,2.,1.);return;}if(a.z>n)a=mix(b,a,(n-b.z)/(a.z-b.z));if(b.z>n)b=mix(a,b,(n-a.z)/(b.z-a.z));vX=position.x*.5+.5;vec4 p=mix(a,b,vX);vec3 s=normalize(cross(b.xyz-a.xyz,p.xyz));vY=position.y*5.;p.xyz+=s*vY*iP.w;vN=s.xy*iP.w*vec2(projectionMatrix[0][0],projectionMatrix[1][1])*.5;vK=iC.w;vW=(inverse(viewMatrix)*vec4(p.xyz,1.)).xyz;gl_Position=projectionMatrix*p;}';
const LF = `varying float vY,vK,vX;varying vec2 vN;varying vec3 vW;uniform vec3 uEye;${DEPTH}void main(){vec3 see=vW-uEye;float far=length(see);if(wall(see/far)<far)discard;float y=abs(vY);vec2 b=-vN/max(far,1.)*sign(vY)*.85/max(y,1.)*smoothstep(5.,1.8,y)*smoothstep(.9,1.7,y)*min(1.,vK);float m=length(b);if(m>.12)b*=.12/m;gl_FragColor=vec4(b,0.,1.);if(!(m<9.))gl_FragColor=vec4(0.);}`;
const many = (n, list) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; const at = {}; for (const [k, z] of list) g.setAttribute(k, at[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * z), z).setUsage(THREE.DynamicDrawUsage)); return { g, at }; };
export class Folds {
  constructor(pane, clock) {
    const u = { ...pane.share, uW: clock, uN: { value: volume() } }, ADD = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }, SUM = { ...ADD, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
    this.a = many(MAX, [['iP', 4], ['iC', 4], ['iK', 2]]); this.b = many(LINES, [['iP', 4], ['iC', 4]]); this.mats = [new THREE.ShaderMaterial({ ...SUM, uniforms: u, vertexShader: VERT, fragmentShader: WARP }), new THREE.ShaderMaterial({ ...OVER, ...ADD, uniforms: u, vertexShader: VERT, fragmentShader: LIGHT }), new THREE.ShaderMaterial({ ...SUM, uniforms: u, vertexShader: LV, fragmentShader: LF })];
    this.m = [[this.a, 0, pane.warp], [this.a, 1, pane.gas], [this.b, 2, pane.warp]].map(([k, i, to]) => { const m = new THREE.Mesh(k.g, this.mats[i]); m.frustumCulled = false; m.visible = false; m.renderOrder = 9; to.add(m); return m; }); this.fresh(); }
  fresh() { this.n = this.nl = 0; this.a.g.instanceCount = this.b.g.instanceCount = 0; for (const m of this.m) m.visible = false; }
  put(p, r, kind, x, y, z, k) { if (this.n >= MAX || !(k > .004) || !(r > 0)) return; const i = this.n++, { iP, iC, iK } = this.a.at; iP.setXYZW(i, p.x, p.y, p.z, r); iC.setXYZW(i, x, y, z, k); iK.setXY(i, kind, i * .619 % 1); iP.needsUpdate = iC.needsUpdate = iK.needsUpdate = true; this.a.g.instanceCount = this.n; this.m[0].visible = this.m[1].visible = true; }
  // a ring that a film puts on the same place belongs to the hole, which has its own
  hole(p, r, k = 1) { const { iP, iK } = this.a.at, i = this.n - 1; if (i >= 0 && iK.getX(i) === 1 && Math.abs(iP.getX(i) - p.x) + Math.abs(iP.getY(i) - p.y) + Math.abs(iP.getZ(i) - p.z) < .01) this.n--; this.put(p, r, 0, 0, 0, 0, k); }
  wave(p, r, c) { this.put(p, r, 1, c[0], c[1], c[2], Math.max(c[0], c[1], c[2])); }
  door(p, r, k = 1) { this.put(p, r, 2, 0, 0, 0, k); }
  line(a, b, w, k = 1) { const { iP, iC } = this.b.at, l = this.nl - 1; if (this.nl >= LINES || !(k > .01) || (l >= 0 && Math.abs(iP.getX(l) - a.x) + Math.abs(iP.getY(l) - a.y) + Math.abs(iC.getX(l) - b.x) < .01)) return; const i = this.nl++; iP.setXYZW(i, a.x, a.y, a.z, w); iC.setXYZW(i, b.x, b.y, b.z, k); iP.needsUpdate = iC.needsUpdate = true; this.b.g.instanceCount = this.nl; this.m[2].visible = true; }
  free() { for (const m of this.m) m.removeFromParent(); for (const x of [this.a.g, this.b.g, ...this.mats]) x.dispose(); }
}

// dark glass that keeps light inside. For a MeshStandardMaterial of an InstancedMesh whose shape goes from y = 0 (root) to y = 1 (point), or a thread from y = -.5 to .5. emissiveIntensity still says how strong it is; for a crystal 0 counts as 1
export function nevenite(mat, { strand = false } = {}) {
  mat.onBeforeCompile = (s) => { s.uniforms.uN = { value: volume() }; const own = 'varying float vH;varying vec3 vI;';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${own}${NOISE}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvH=position.y;vI=(instanceMatrix*vec4(position,1.)).xyz;${strand ? 'float bu=T(vI*.013).a;transformed.xz*=.45+1.2*smoothstep(.45,.95,bu);' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${own}${NOISE}`).replace('#include <emissivemap_fragment>', strand
      ? 'float fr=1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),pu=smoothstep(.62,.93,T(vI*vec3(.004,.02,.02)).a*.62+T(vI*vec3(.011,.05,.05)+.3).a*.42);totalEmissiveRadiance=mix(vec3(.30,.11,.85),vec3(.95,.72,1.5),pu*pu)*emissive.b*(.22+1.5*pu*pu)*(1.-.8*fr)*1.2;diffuseColor.rgb*=.5+T(vI*.05).r;roughnessFactor=.8;metalnessFactor=0.;'
      : 'float fr=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),3.),v1=T(vI*.045).a,v2=T(vI*.13+.3).a,ve=smoothstep(.60,.96,v1*.6+v2*.42),ro=pow(1.-clamp(vH,0.,1.),4.);totalEmissiveRadiance=vec3(.36,.13,1.)*(ve*ve*(.25+1.9*ro)+ro*.35+fr*.42)+vec3(.8,.6,1.3)*pow(ve,5.)*ro*1.5;diffuseColor.rgb*=.4+1.1*v2;roughnessFactor=clamp(roughnessFactor+(v2-.6)*.25,.06,.4);'); };
  mat.customProgramCacheKey = () => (strand ? 'nevS' : 'nevC'); mat.needsUpdate = true; return mat; }
