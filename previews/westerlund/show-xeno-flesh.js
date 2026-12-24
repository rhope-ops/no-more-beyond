// Living tissue on a steel frame: what Perdition's Reach grows on its ships. Three parts, each one draw call:
// Hide = skin plates of cartilage (the form and the direction of the Xenoform scales, but wet and uneven), Muscle = bundles with pale tendons at both ends,
// Sheet = a thin membrane that light goes through. All are dark, wet and quiet. Nothing here has a face, teeth or a wound of a person.
import { THREE, V, rnd } from './show-weapons-kit.js';

const TAU = Math.PI * 2, m4 = new THREE.Matrix4(), g1 = V();
const NOISE = 'float bh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float bn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+1.),f.x),f.y);}float bf(vec2 p){return bn(p)*.55+bn(p*2.3+7.)*.3+bn(p*5.1+3.)*.15;}float vein(vec2 p){p+=1.6*vec2(bn(p*.7),bn(p*.7+9.));return 1.-smoothstep(.0,.075,abs(bn(p)-.5));}';
// a height field bends the light on the surface. d: how much it rises to the next pixel, right and up. These steps are sampled, not taken from the neighbours, so there are no blocks of four pixels
const BUMP = 'vec3 bump(vec3 n,vec2 h,float k){vec3 a=dFdx(vViewPosition),b=dFdy(vViewPosition),r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);vec3 g=sign(d)*(h.x*r1+h.y*r2);return normalize(abs(d)*n+k*g);}';
const wet = (o) => new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: .5, clearcoat: .42, clearcoatRoughness: .3, envMapIntensity: 1.2, ...o });

// ---------- skin plates. +x: the free edge. -x: the root, where the muscle holds it. +y: out
function leaf() {
  // a long hexagon, flat, with a low ridge along it and a sharp free edge, as a hard scale. Rings from the middle to the edge, then round the edge to the back
  const O = [], K = 36, p = [], e = [], ix = [], ring = [[0, .15], [.4, .145], [.76, .13], [.8, .125], [.96, .035], [1, .012], [1, -.012], [.96, -.03], [.7, -.05], [0, -.05]];
  for (let i = 0; i < K; i++) { const a = i / K * TAU, s = ((a % (TAU / 6)) + TAU / 6) % (TAU / 6) - TAU / 12, r = .9 / Math.cos(s) * (1 + .012 * Math.cos(s * 6)) * (1 + .02 * Math.sin(a * 2 + 1)); O.push([Math.cos(a) * r * 1.32, Math.sin(a) * r * .84]); }
  for (const [f, y] of ring) for (let i = 0; i < K; i++) { const x = O[i][0] * f, z = O[i][1] * f, k = Math.max(0, 1 - Math.abs(z) * 1.5) * Math.max(0, 1 - f * f * .6); p.push(x, y - .07 * x * x - .1 * z * z + .1 * k + .012 * Math.sin(x * 5 + z * 3) * f, z); e.push(f); }
  for (let j = 0; j + 1 < ring.length; j++) for (let i = 0; i < K; i++) { const a = j * K + i, b = j * K + (i + 1) % K; ix.push(a, b + K, a + K, a, b, b + K); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 1)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export class Hide {
  constructor(api, parent, n) {
    const g = leaf(); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aG', this.a); const mat = wet({ side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aE;attribute vec2 aG;varying vec3 vK,vO;varying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=aG;vK=vec3(aE,fract(sin(float(gl_InstanceID)*12.9898)*43758.5453),position.x);vO=position*vec3(length(instanceMatrix[0].xyz),1.,length(instanceMatrix[2].xyz));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vK,vO;varying vec2 vG;${NOISE}${BUMP}float hh;vec2 hd;float ht(vec2 q){return .3*bf(q*.55)+.1*bn(vec2(q.x*.35,q.y*2.4))+.04*vein(q*vec2(.16,.3));}`).replace('#include <color_fragment>', `#include <color_fragment>
        {vec2 q=vO.xz+vK.y*70.;float f=bf(q*.55),v=vein(q*vec2(.16,.3));hh=ht(q);hd=(vec2(ht(q+dFdx(q)),ht(q+dFdy(q)))-hh)*clamp(1.4-2.*length(fwidth(q)),0.,1.);
        vec3 c=mix(vec3(.024,.018,.022),vec3(.082,.052,.048),smoothstep(.25,.75,f));c=mix(c,vec3(.13,.092,.078),smoothstep(.7,1.,vK.x)*.5);c=mix(c,vec3(.13,.035,.03),smoothstep(-.4,-1.2,vK.z)*.75);c*=1.-.45*v;c*=.75+.5*vK.y;
        c=mix(c,vec3(.018,.014,.013)*(.5+f),clamp(vG.x*1.4,0.,1.));diffuseColor.rgb=c;}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.95,clamp(vG.x,0.,1.))-.16*hh;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bump(normal,hd,1.1);')
        .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal=normalize(mix(clearcoatNormal,normal,.6));')
        .replace('#include <emissivemap_fragment>', 'float hot=vG.y*smoothstep(.2,1.,bn(vO.xz*.9+vK.y*9.)+.35*vG.y);totalEmissiveRadiance+=vec3(1.3,.3,.04)*hot*hot*.9;');
    }; mat.customProgramCacheKey = () => 'flesh-hide';
    const m = this.m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(m); this.n = n; api.keep(this);
  }
  // burnt: 0 fresh, 1 black and dry. heat: it still glows
  put(i, p, q, x, y = x, z = x, burnt = 0, heat = 0) { m4.compose(p, q, g1.set(x, y, z)); this.m.setMatrixAt(i, m4); this.a.array[i * 2] = burnt; this.a.array[i * 2 + 1] = heat; }
  hide(i) { m4.makeScale(0, 0, 0); this.m.setMatrixAt(i, m4); }
  end() { this.m.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true; }
  dispose() { this.m.removeFromParent(); this.m.dispose(); this.m.geometry.dispose(); this.m.material.dispose(); }
}

// ---------- muscle. A bundle goes from a to b by way of c (the middle of the curve). It is thick where it works, and pale and thin at the ends
const CURVE = 'attribute vec3 iA,iB,iC;attribute vec4 iR,iS;vec3 cu(float t){return mix(mix(iA,iC,t),mix(iC,iB,t),t);}vec3 cd(float t){return 2.*mix(iC-iA,iB-iC,t);}float th(float t){float b=pow(max(0.,sin(3.14159*clamp((t-iS.y)*1.,0.,1.))),1.35);return mix(iR.x,iR.y,t)+iR.z*b;}';
const TUBE = 'float ct=position.y,ca=position.x;vec3 cT=normalize(cd(ct)+vec3(1e-5)),cR=abs(cT.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),cN=normalize(cross(cR,cT)),cB=cross(cT,cN);float cW=th(ct),cL=1.+.13*cos(ca*5.+iS.x*20.+ct*2.6);vec3 cO=cN*cos(ca)+cB*sin(ca);';
export class Muscle {
  constructor(api, parent, n, { sides = 14, long = 22, color = '#5a1f1a' } = {}) {
    const g = this.g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let j = 0; j <= long; j++) for (let i = 0; i <= sides; i++) p.push(i / sides * TAU, j / long, 0); for (let j = 0; j < long; j++) for (let i = 0; i < sides; i++) { const a = j * (sides + 1) + i, b = a + sides + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setIndex(ix); const at = (k, z) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * z), z).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.L = [this.a = at('iA', 3), this.b = at('iB', 3), this.c = at('iC', 3), this.r = at('iR', 4), this.s = at('iS', 4)];
    const mat = this.mat = wet({ side: THREE.DoubleSide, roughness: .55, clearcoat: .45, clearcoatRoughness: .32 }), col = { value: new THREE.Color(color) }; mat.onBeforeCompile = (s) => { s.uniforms.uCol = col;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${CURVE}varying vec4 vM;varying vec3 vR;`).replace('#include <beginnormal_vertex>', `${TUBE}vec3 objectNormal=normalize(cO-cT*(th(min(1.,ct+.03))-th(max(0.,ct-.03)))/(length(cd(ct))*.06+1e-4));`).replace('#include <begin_vertex>', 'vec3 transformed=cu(ct)+cO*cW*cL;vM=vec4(ca,ct*length(iB-iA),ct,iS.x);vR=vec3(iR.w,iS.z,iS.w);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uCol;varying vec4 vM;varying vec3 vR;${NOISE}${BUMP}float hh;vec2 hd;float ht(vec2 q){float a=q.x/6.28318;return .5*bn(vec2(a*26.+vM.w*30.,q.y*.11))+.25*bn(vec2(a*70.+vM.w*30.,q.y*.2))+.15*bn(vec2(a*5.,q.y*.5));}`).replace('#include <color_fragment>', `#include <color_fragment>
        {float a=vM.x/6.28318,f=bn(vec2(a*26.+vM.w*30.,vM.y*.11)),f2=bn(vec2(a*70.+vM.w*30.,vM.y*.2)),b=bn(vec2(a*5.,vM.y*.5)),e=min(vM.z,1.-vM.z);vec2 q=vM.xy,qx=dFdx(q),qy=dFdy(q);if(abs(qx.x)>3.)qx.x=0.;if(abs(qy.x)>3.)qy.x=0.;hh=ht(q);hd=(vec2(ht(q+qx),ht(q+qy))-hh)*clamp(1.5-3.*(abs(qx.x)+abs(qy.x)),0.,1.);
        float td=1.-smoothstep(.06,.24,e+.06*(f-.5));vec3 c=uCol*(.28+.95*f)*(.7+.6*b);c=mix(c,vec3(.2,.155,.13)*(.5+.6*f2),td*.8*vR.z);c=mix(c,vec3(.02,.015,.014),clamp(vR.x,0.,1.));diffuseColor.rgb=c;}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.95,vR.x)-.1*hh;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bump(normal,hd,.8);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.7,.42,.06)*vR.y*vR.y*(.4+hh);'); }; mat.customProgramCacheKey = () => 'flesh-muscle';
    // the same curve for the shadow
    this.dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); this.dep.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${CURVE}`).replace('#include <begin_vertex>', `${TUBE}vec3 transformed=cu(ct)+cO*cW*cL;`); }; this.dep.customProgramCacheKey = () => 'flesh-muscle-d';
    const m = this.m = new THREE.Mesh(g, mat); m.customDepthMaterial = this.dep; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; parent.add(m); this.max = n; this.n = 0; api.keep(this);
  }
  begin() { this.n = 0; return this; }
  // r0, r1: thickness at the ends, belly: how much thicker the middle is, seed, wave: moves the thick part (-.5 to .5), burnt, heat, pale: 1 a muscle with tendon ends, 0 a root that goes on in the next piece
  put(a, b, c, r0, r1, belly, seed = 0, wave = 0, burnt = 0, heat = 0, pale = 1) { const i = this.n; if (i >= this.max) return; this.n++; a.toArray(this.a.array, i * 3); b.toArray(this.b.array, i * 3); c.toArray(this.c.array, i * 3); const R = this.r.array, S = this.s.array, o = i * 4; R[o] = r0; R[o + 1] = r1; R[o + 2] = belly; R[o + 3] = burnt; S[o] = rnd(seed + 3); S[o + 1] = wave; S[o + 2] = heat; S[o + 3] = pale; }
  end() { this.g.instanceCount = this.n; this.m.visible = this.n > 0; for (const a of this.L) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, this.n) * a.itemSize); a.needsUpdate = true; } }
  dispose() { this.m.removeFromParent(); this.g.dispose(); this.mat.dispose(); this.dep.dispose(); }
}

// bays: the sheet is cut in triangles between the struts of a frame that go down and up. Each triangle keeps its own distance to the steel (uGap, metres)
const PANEL = 'float bs=vU.x*uBays,bt=1.-abs(2.*fract(bs)-1.);bool dn=vU.y<bt;int bi=dn?2*int(floor(bs))+1:2*int(floor(bs+.5));float hw=.5*uWH.x/uBays,bd=min(abs(vU.y-bt)*uWH.y*hw/length(vec2(uWH.y,hw)),dn?vU.y*uWH.y:(1.-vU.y)*uWH.y),bg=uGap[bi];if(bd<bg)discard;ho=min(ho,1.+(bd-bg)*.55);ha=max(ha,ho<1.7&&bd-bg<1.3?9.:0.);';
// ---------- membrane. shape(u, v, out) gives each point; call draw(shape) once a frame. Holes: hole(u, v, r, age) in the space of the sheet, metres of size w x h
export const HOLES = 28;
export class Sheet {
  constructor(api, parent, nu, nv, w, h, { color = '#3f2a27', thin = .5, bays = 0 } = {}) {
    this.nu = nu; this.nv = nv; const g = this.g = new THREE.BufferGeometry(), n = (nu + 1) * (nv + 1), uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) uv.push(i / nu, j / nv); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    this.P = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.N = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.P); g.setAttribute('normal', this.N); g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const H = this.H = Array.from({ length: HOLES }, () => new THREE.Vector4(0, 0, 0, -1)), u = this.u = { uHo: { value: H }, uWH: { value: new THREE.Vector2(w, h) }, uCol: { value: new THREE.Color(color) }, uThin: { value: thin }, uBays: { value: bays }, uGap: { value: new Float32Array(bays * 2 + 2) }, uTight: { value: 0 } }, mat = this.mat = wet({ side: THREE.DoubleSide, roughness: .42, clearcoat: .6 });
    const gaps = bays ? `uniform float uBays,uGap[${bays * 2 + 2}];` : '';
    // the edge of a hole is thick, dark and still hot. A tight skin has lines in the direction of the pull
    const cut = `float ho=9.,ha=9.;for(int i=0;i<${HOLES};i++){if(uHo[i].w<0.)continue;vec2 d=(vU-uHo[i].xy)*uWH;float an=atan(d.y,d.x),k=float(i),r=uHo[i].z*(1.+.17*sin(an*2.+k*2.1)+.06*sin(an*3.+k)+.03*sin(an*9.+k*2.)+.02*sin(an*17.+k));float q=length(d)/max(r,.01);if(q<ho){ho=q;ha=uHo[i].w;}}if(ho<1.)discard;${bays ? PANEL : ''}`;
    mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aUV;varying vec2 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=aUV;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vU;uniform vec4 uHo[${HOLES}];uniform vec2 uWH;${gaps}uniform vec3 uCol;uniform float uThin,uTight;${NOISE}${BUMP}float hh,tr,rimH;vec2 hd;float ht(vec2 q){float f=bf(q*.12);return .34*clamp(vein(q*.055)+.6*vein(q*.13+30.),0.,1.)+.35*f+.14*uTight*bn(vec2(q.x*.12,q.y*.6)+f);}`).replace('#include <color_fragment>', `#include <color_fragment>
        {${cut}vec2 q=vU*uWH;float v=vein(q*.055)+.6*vein(q*.13+30.),f=bf(q*.12);v=clamp(v,0.,1.);float rim=1.-smoothstep(1.,1.45,ho);hh=ht(q);hd=vec2(ht(q+dFdx(q)),ht(q+dFdy(q)))-hh;tr=(1.-.75*v)*(.55+.6*f)*(1.-rim);
        vec3 c=uCol*(.22+.5*f);c=mix(c,vec3(.05,.018,.02),v*.8);c=mix(c,vec3(.02,.014,.012),rim);diffuseColor.rgb=c;rimH=pow(rim,3.)*exp(-ha*1.9);}`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bump(normal,hd,1.2);')
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=vec3(2.4,.7,.12)*rimH;
        #if NUM_DIR_LIGHTS > 0
        {float bk=max(0.,-dot(normal,directionalLights[0].direction));totalEmissiveRadiance+=directionalLights[0].color*uCol*vec3(.62,.36,.26)*bk*tr*uThin;}
        #endif`); }; mat.customProgramCacheKey = () => 'flesh-sheet' + bays;
    this.dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); this.dep.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aUV;varying vec2 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=aUV;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vU;uniform vec4 uHo[${HOLES}];uniform vec2 uWH;${gaps}`).replace('void main() {', `void main() {${cut}`); }; this.dep.customProgramCacheKey = () => 'flesh-sheet-d' + bays;
    const m = this.m = new THREE.Mesh(g, mat); m.customDepthMaterial = this.dep; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = !bays; /* a sheet that stands alone: its own shadow would only make fine lines on it */ parent.add(m); this.o = V(); api.keep(this);
  }
  hole(i, u, v, r, age) { this.H[i % HOLES].set(u, v, r, r > 0 ? age : -1); }
  draw(shape) {
    const { nu, nv, o } = this, P = this.P.array, N = this.N.array, s = nu + 1; let k = 0; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { shape(i / nu, j / nv, o); P[k++] = o.x; P[k++] = o.y; P[k++] = o.z; }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (j * s + Math.max(0, i - 1)) * 3, b = (j * s + Math.min(nu, i + 1)) * 3, c = (Math.max(0, j - 1) * s + i) * 3, d = (Math.min(nv, j + 1) * s + i) * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], X = P[d] - P[c], Y = P[d + 1] - P[c + 1], Z = P[d + 2] - P[c + 2]; let p = y * Z - z * Y, q = z * X - x * Z, r = x * Y - y * X; const l = Math.hypot(p, q, r) || 1, n = (j * s + i) * 3; N[n] = p / l; N[n + 1] = q / l; N[n + 2] = r / l; }
    this.P.needsUpdate = this.N.needsUpdate = true;
  }
  dispose() { this.m.removeFromParent(); this.g.dispose(); this.mat.dispose(); this.dep.dispose(); }
}
// what comes out of it when it is hit: a dark mist that freezes at once, a few drops. Never a fountain
export const MIST = { n: 16, v: 9, s: .7, grow: 3, life: 3.2, wide: .8, k: .34, c: [.13, .05, .045], end: 1.3, seed: 61 }, DROP = { n: 26, v: 16, s: .4, wide: .9, seed: 62 };
export const bleed = (fx, p, n, a, s = 1, seed = 1) => { if (a < 0) return; MIST.v = 8 * s; MIST.s = .6 * s; MIST.grow = 2.6 * s; MIST.seed = seed; fx.gas(p, n, a, MIST); DROP.s = .34 * s; DROP.v = 14 * s; DROP.seed = seed + 5; fx.plates(p, n, a, DROP); };
