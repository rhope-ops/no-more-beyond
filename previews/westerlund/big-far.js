// What a battle shows from far away (big-stage.js): ships in one draw for each kind (always at true length, with the ship's own colours and scene light, cross-faded with the true hull), quiet screen-size markers for ships too small to read, engine light, and shields.
//   const F = new Far(scene, moulds, most)   F.begin()   F.ship(kind, p, n, up, dim, share)   F.mark(p, side, alpha)   F.jet(p, r, k, c)   F.end(tall)
//   const S = new Shields(scene)   S.begin()   S.add(p, n, up, half, hits, colour, t)   S.end()     hits: [[x, y, z] in the ship, second]
import { THREE, SUN } from './stage.js';
import { KNEE } from './lite.js';
const OVER = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const BAYER = 'float bayer(vec2 p){vec2 q=mod(floor(p),4.),lo=mod(q,2.),hi=floor(q*.5);return(abs(lo.x-lo.y)*8.+lo.y*4.+abs(hi.x-hi.y)*2.+hi.y+.5)/16.;}\n';
// own blue and enemy red from big-hud.js (#9fd6ff, #ff7660), dimmed below bloom threshold (.82) so far markers stay quiet
export const MARKER_COLORS = { own: '#9fd6ff', foe: '#ff7660' };
const MARK_OWN = new THREE.Color(MARKER_COLORS.own).multiplyScalar(.72);
const MARK_FOE = new THREE.Color(MARKER_COLORS.foe).multiplyScalar(.72);
const SKY_C = new THREE.Color('#8fa3cb').multiplyScalar(4.6), GND_C = new THREE.Color('#a8958a').multiplyScalar(4.6);
const SUN_C = new THREE.Color('#f1f4ff').multiplyScalar(4.1), BACK_C = new THREE.Color('#b98a6a').multiplyScalar(.42);
const BACK_D = new THREE.Vector3(.78, -.42, .46).normalize();
// a far shape: coarsest hull level C.whole[4] directly when <= most tris, else grid-welded from C.whole[4] while keeping extreme-tip triangles so true length stays within 2%
export function simple(C, [least, most] = [300, 900]) {
  const g4 = C.whole?.[C.whole.length - 1];
  if (g4?.attributes?.position && g4.attributes.normal && g4.attributes.color && g4.attributes.mat && g4.index) {
    if (g4.index.count / 3 <= most) {
      const g = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'color', 'mat']) g.setAttribute(k, g4.attributes[k]);
      g.setIndex(g4.index);
      g.boundingSphere = (C.sphere || g4.boundingSphere)?.clone() || new THREE.Sphere(new THREE.Vector3(), C.len);
      return g;
    }
    const ix = g4.index.array, P2 = g4.attributes.position.array, N2 = g4.attributes.normal.array, C2 = g4.attributes.color.array, M2 = g4.attributes.mat.array;
    if (ix && P2 && N2 && C2 && M2) {
      const n = ix.length / 3, bx = C.box, sz = [bx.max.x - bx.min.x, bx.max.y - bx.min.y, bx.max.z - bx.min.z];
      const ax = sz[0] >= sz[1] && sz[0] >= sz[2] ? 0 : sz[1] >= sz[2] ? 1 : 2;
      const loT = bx.min.getComponent(ax) + sz[ax] * .03, hiT = bx.max.getComponent(ax) - sz[ax] * .03;
      let best = null;
      for (const cut of [16, 22, 28, 36, 48]) {
        const q = cut / C.len, seen = new Set(), pos = [], nor = [], col = [], mat = [];
        for (let i = 0; i < n; i++) {
          const idx = [ix[i * 3], ix[i * 3 + 1], ix[i * 3 + 2]];
          const tip = idx.some((v) => P2[v * 3 + ax] <= loT || P2[v * 3 + ax] >= hiT);
          if (!tip) {
            const c = idx.map((v) => [Math.round(P2[v * 3] * q), Math.round(P2[v * 3 + 1] * q * 1.6), Math.round(P2[v * 3 + 2] * q * 1.6)]);
            const id = c.map((x) => x.join());
            if (id[0] === id[1] || id[1] === id[2] || id[0] === id[2]) continue;
            const key = [...id].sort().join('|'); if (seen.has(key)) continue; seen.add(key);
          }
          for (const v of idx) {
            pos.push(P2[v * 3], P2[v * 3 + 1], P2[v * 3 + 2]);
            nor.push(N2[v * 3], N2[v * 3 + 1], N2[v * 3 + 2]);
            col.push(C2[v * 3], C2[v * 3 + 1], C2[v * 3 + 2]);
            mat.push(M2[v * 4], M2[v * 4 + 1], M2[v * 4 + 2], M2[v * 4 + 3]);
          }
        }
        if (best && pos.length / 9 > most) break;
        best = { pos, nor, col, mat };
        if (pos.length / 9 >= least) break;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(best.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(best.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(best.col, 3));
      g.setAttribute('mat', new THREE.Float32BufferAttribute(best.mat, 4));
      g.boundingSphere = (C.sphere || g4.boundingSphere)?.clone() || new THREE.Sphere(new THREE.Vector3(), C.len);
      return g;
    }
  }
  // fallback if C.whole is absent
  const P = C.hull2, len = C.len, n = P.length / 9; let best = null;
  for (const cut of [14, 18, 24, 32, 42, 56]) {
    const q = cut / len, seen = new Set(), out = [];
    for (let i = 0; i < n; i++) {
      const c = [0, 1, 2].map((k) => { const o = i * 9 + k * 3; return [Math.round(P[o] * q), Math.round(P[o + 1] * q * 1.6), Math.round(P[o + 2] * q * 1.6)]; }), id = c.map((x) => x.join());
      if (id[0] === id[1] || id[1] === id[2] || id[0] === id[2]) continue;
      const key = [...id].sort().join('|'); if (seen.has(key)) continue; seen.add(key);
      for (let k = 0; k < 3; k++) out.push(P[i * 9 + k * 3], P[i * 9 + k * 3 + 1], P[i * 9 + k * 3 + 2]);
    }
    if (best && out.length / 9 > most) break; best = out; if (out.length / 9 >= least) break;
  }
  const vCount = best.length / 3, col = new Float32Array(vCount * 3), mat = new Float32Array(vCount * 4);
  const fc = C.fleet === 'cng' ? [.24, .18, .15] : [.105, .115, .122];
  for (let i = 0; i < vCount; i++) { col[i * 3] = fc[0]; col[i * 3 + 1] = fc[1]; col[i * 3 + 2] = fc[2]; mat[i * 4] = .55; mat[i * 4 + 1] = .35; mat[i * 4 + 2] = 0; mat[i * 4 + 3] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(best, 3)); g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mat', new THREE.BufferAttribute(mat, 4));
  g.boundingSphere = C.sphere?.clone() || new THREE.Sphere(new THREE.Vector3(), len); return g;
}
const inst = (base, max, names) => { const g = new THREE.InstancedBufferGeometry(), a = {}; for (const k of ['position', 'normal', 'color', 'mat']) if (base.attributes[k]) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); if (base.boundingSphere) g.boundingSphere = base.boundingSphere.clone(); for (const [k, z] of Object.entries(names)) g.setAttribute(k, a[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * z), z).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; return { g, a, n: 0, max }; };
const show = (scene, g, m, order = 0) => { const x = new THREE.Mesh(g, m); x.frustumCulled = x.matrixAutoUpdate = false; x.raycast = () => {}; x.renderOrder = order; scene.add(x); return x; };
const send = (q) => { q.g.instanceCount = q.n; q.m.visible = q.n > 0; if (q.n) for (const a of Object.values(q.a)) { a.clearUpdateRanges(); a.addUpdateRange(0, q.n * a.itemSize); a.needsUpdate = true; } };
const POSE = 'attribute vec3 iP,iN,iY;attribute vec2 iK;vec3 at(vec3 p){vec3 z=cross(iN,iY);return iN*p.x+iY*p.y+z*p.z;}';
const FAR_VS = `attribute vec3 color;attribute vec4 mat;${POSE}uniform vec3 uS,uTint,uSunC,uSkyC,uGndC,uBackD,uBackC;uniform float uSheen;varying vec3 vC;varying float vSh;${KNEE}void main(){
vec3 wP=at(position)+iP,N=normalize(at(normal)),V=normalize(cameraPosition-wP);if(dot(N,V)<0.)N=-N;
vec3 a=color*uTint,e=vec3(0.);float m=mat.y,r=mat.x,det=mat.w;
if(uSheen>.5){float l=dot(a,vec3(.333)),s=mat.z<=0.&&det<2.5?smoothstep(.2,.4,l)*smoothstep(.45,.7,a.b/max(a.r,.01))*(1.-smoothstep(.6,.8,m)):0.;a=mix(a,(vec3(.045,.056,.074)+vec3(.036,-.020,.022)*cos(l*5.-abs(dot(N,V))*7.5))*l*1.7,s);m=mix(m,.4,s);r=mix(r,.35,s);}
if(det>9.){a=det>12.5?vec3(.40,.42,.44):vec3(.30,.31,.32);m=det>12.5?1.:.9;r=.3;}else if(det>3.5&&det<4.5){a*=.8;if(r>.9){a*=3.4;r=.4;m=.16;}}else if(det>.5)a*=1.04;else a*=.8;
if(mat.z>0.)e+=color*mat.z*(det>.5?1.:r>.95?1.5:.55);
float o=.78;vec3 d=a*(1.-m),f=mix(vec3(.04),a,m),L=(a*vec3(.022,.024,.030)+vec3(.0050,.0062,.0095)*(1.-r*.5))*o;
float w=.5+.5*N.y;vec3 h=mix(uGndC,uSkyC,w);L+=(d*.318*(.32+.68*o)*(det>9.?vec3(.9,1.35,1.5):vec3(1.))+f*(1.-r*.6)*o*.20*(.4+.6*w))*h;
float k=max(dot(N,uS),0.),g=1.-r;vec3 H=normalize(uS+V);float p=pow(max(dot(N,H),0.),4.+90.*g*g*g);L+=(d*.318+f*p*(.06+.7*g*g))*k*(.25+.75*o)*uSunC;
L+=d*.318*max(dot(N,uBackD),0.)*(.25+.75*o)*uBackC;
L*=mix(knee(max(L.r,max(L.g,L.b))),1.,smoothstep(.55,.82,m));
vC=L*iK.x+e*step(.5,iK.x);if(!(dot(abs(vC),vec3(1.))<1e5))vC=vec3(0.);vSh=iK.y;
gl_Position=projectionMatrix*viewMatrix*vec4(wP,1.);}`;
const FAR_FS = `varying vec3 vC;varying float vSh;${BAYER}void main(){if(vSh<.999&&bayer(gl_FragCoord.xy)<1.-vSh)discard;gl_FragColor=vec4(vC,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`;
export class Far {
  constructor(scene, moulds, most = 260) {
    const sun = SUN.clone(); this.uH = { value: 900 }; this.kinds = new Map();
    for (const [id, C] of moulds) {
      const q = inst(simple(C), most, { iP: 3, iN: 3, iY: 3, iK: 2 });
      q.m = show(scene, q.g, new THREE.ShaderMaterial({
        uniforms: { uS: { value: sun }, uTint: { value: new THREE.Color(C.o?.tint || '#ffffff') }, uSheen: { value: C.o?.sheen ? 1 : 0 }, uSunC: { value: SUN_C }, uSkyC: { value: SKY_C }, uGndC: { value: GND_C }, uBackD: { value: BACK_D }, uBackC: { value: BACK_C } },
        side: THREE.DoubleSide, vertexShader: FAR_VS, fragmentShader: FAR_FS,
      }));
      this.kinds.set(id, q);
    }
    const quad = new THREE.PlaneGeometry(2, 2);
    this.jets = inst(quad, most * 4, { iP: 3, iK: 2, iC: 3 });
    this.jets.m = show(scene, this.jets.g, new THREE.ShaderMaterial({ ...OVER, uniforms: { uH: this.uH }, vertexShader: 'attribute vec3 iP,iC;attribute vec2 iK;uniform float uH;varying vec2 vU;varying vec3 vC;void main(){vU=position.xy;vec4 p=viewMatrix*vec4(iP,1.);float px=1.7*-p.z*2./(uH*projectionMatrix[1][1]),r=max(iK.x,px);vC=iC*iK.y*min(1.,.25+.75*iK.x/r);p.xy+=position.xy*r;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 vU;varying vec3 vC;void main(){float d=length(vU);if(d>1.)discard;float a=pow(1.-d,2.6);gl_FragColor=vec4(vC*a*2.4,1.);}' }), 5);
    // quiet constant-screen-size tactical pip for ships too small to read
    this.marks = inst(quad, most, { iP: 3, iC: 3, iA: 1 });
    this.marks.m = show(scene, this.marks.g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, uniforms: { uH: this.uH },
      vertexShader: 'attribute vec3 iP,iC;attribute float iA;uniform float uH;varying vec2 vU;varying vec3 vC;varying float vA;void main(){vU=position.xy;vC=iC;vA=iA;vec4 p=viewMatrix*vec4(iP,1.);p.xyz*=1.-min(1200.,-p.z*.02)/max(1.,-p.z);float r=3.2*-p.z*2./(uH*projectionMatrix[1][1]);p.xy+=position.xy*r;gl_Position=projectionMatrix*p;}',
      fragmentShader: 'varying vec2 vU;varying vec3 vC;varying float vA;void main(){float d=abs(vU.x)+abs(vU.y);if(d>1.)discard;float a=smoothstep(1.,.32,d)*.62*vA;gl_FragColor=vec4(vC,a);}',
    }), 6);
  }
  begin() { for (const q of this.kinds.values()) q.n = 0; this.jets.n = 0; this.marks.n = 0; }
  // dim: how bright the hull is (a wreck is dark). share: 0..1 cross-fade share of the far model (always drawn at true length)
  ship(id, p, n, up, dim = 1, share = 1) { const q = this.kinds.get(id); if (q.n >= q.max) return; const i = q.n++, o = i * 3; for (let k = 0; k < 3; k++) { q.a.iP.array[o + k] = p[k]; q.a.iN.array[o + k] = n[k]; q.a.iY.array[o + k] = up[k]; } q.a.iK.array[i * 2] = dim; q.a.iK.array[i * 2 + 1] = share; }
  mark(p, side, alpha) { const q = this.marks; if (q.n >= q.max || alpha <= .005) return; const i = q.n++, o = i * 3, c = side ? MARK_FOE : MARK_OWN; q.a.iP.array[o] = p[0]; q.a.iP.array[o + 1] = p[1]; q.a.iP.array[o + 2] = p[2]; q.a.iC.array[o] = c.r; q.a.iC.array[o + 1] = c.g; q.a.iC.array[o + 2] = c.b; q.a.iA.array[i] = alpha; }
  jet(p, r, k, c = [.55, .75, 1]) { const q = this.jets; if (q.n >= q.max) return; const i = q.n++, o = i * 3; for (let j = 0; j < 3; j++) { q.a.iP.array[o + j] = p[j]; q.a.iC.array[o + j] = c[j]; } q.a.iK.array[i * 2] = r; q.a.iK.array[i * 2 + 1] = k; }
  end(tall) { this.uH.value = tall; for (const q of this.kinds.values()) send(q); send(this.jets); send(this.marks); }
}
// ---------- the shields: one draw. Nothing is seen until something hits
const CELLS = 'vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}vec2 vo(vec3 p){vec3 i=floor(p-.5);float a=9.,b=9.;for(int k=0;k<8;k++){vec3 g=i+vec3(k&1,(k>>1)&1,k>>2),r=g+.12+.76*h3(g)-p;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}';
export class Shields {
  constructor(scene, most = 64) {
    const q = this.q = inst(new THREE.SphereGeometry(1, 40, 26), most, { iP: 3, iN: 3, iY: 3, iR: 3, iH: 4, iG: 4, iC: 3, iM: 2 });
    q.m = show(scene, q.g, new THREE.ShaderMaterial({ ...OVER, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 iP,iN,iY,iR,iC;attribute vec4 iH,iG;attribute vec2 iM;varying vec3 vE,vR,vC;varying vec4 vH,vG;varying vec2 vM;void main(){mat3 M=mat3(iN,iY,cross(iN,iY));vE=position;vR=iR;vH=iH;vG=iG;vC=iC;vM=iM;gl_Position=projectionMatrix*viewMatrix*vec4(M*(position*iR)+iP,1.);}',
      fragmentShader: `varying vec3 vE,vR,vC;varying vec4 vH,vG;varying vec2 vM;${CELLS}float hit(vec4 h,vec3 q,float e,float w){if(h.w<0.)return 0.;float a=h.w,d=distance(q,normalize(h.xyz)*vR)/w;return exp(-a*2.4)*exp(-d*d*2.2)*(.25+1.8*e)+exp(-a*3.)*exp(-pow((d-a*2.4)*5.,2.))*.6+exp(-a*14.)*exp(-d*d*9.)*3.;}void main(){float w=vR.x*.34;vec3 q=normalize(vE)*vR;vec2 v=vo(q/(w*.3));float e=smoothstep(.1,.0,v.y-v.x),k=hit(vH,q,e,w)+hit(vG,q,e,w);if(vM.x>.5){vec3 ax=abs(normalize(vE));float seam=smoothstep(.04,.16,abs(ax.x-ax.z));k*=mix(.35,1.,seam);}if(vM.y>.5){k*=1.18;float rim=pow(1.-abs(normalize(vE).y),2.)*.16*max(step(0.,vH.w),step(0.,vG.w));k+=rim*e;}if(k<.004)discard;gl_FragColor=vec4(vC*k,1.);}` }), 4);
  }
  begin() { this.q.n = 0; }
  add(p, n, up, half, hits, c, t, modular = 0, outer = 0) { const q = this.q; if (q.n >= q.max) return; const i = q.n++, o = i * 3, h = i * 4, a = q.a; for (let k = 0; k < 3; k++) { a.iP.array[o + k] = p[k]; a.iN.array[o + k] = n[k]; a.iY.array[o + k] = up[k]; a.iR.array[o + k] = half[k]; a.iC.array[o + k] = c[k]; } a.iM.array[i * 2] = modular; a.iM.array[i * 2 + 1] = outer; for (const [l, x] of [[a.iH.array, hits[0]], [a.iG.array, hits[1]]]) { for (let k = 0; k < 3; k++) l[h + k] = x ? x[0][k] : 0; l[h + 3] = x && t - x[1] < 2.6 ? Math.max(0, t - x[1]) : -1; } }
  end() { send(this.q); }
}
