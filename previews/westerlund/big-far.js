// What a battle shows from far away (big-stage.js): ships in one draw for each kind, the light of their engines, and the shields of all ships, seen only where something hits them. The shapes and the shaders of the shields come from the ship count test (count-far.js on claude/nmb-ship-count-test).
//   const F = new Far(scene, moulds, most)   F.begin()   F.ship(kind, p, n, up, k)   F.jet(p, r, k)   F.end(tall)
//   const S = new Shields(scene)   S.begin()   S.add(p, n, up, half, hits, colour, t)   S.end()     hits: [[x, y, z] in the ship, second]
import { THREE, SUN } from './stage.js';
const TINT = { exu: '#8b9096', cng: '#8f9499' }, OVER = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
// a far shape: the corners of the farthest hull, moved to a grid. Finer until it has enough triangles to look like its ship
export function simple(C, [least, most] = [300, 900]) {
  const P = C.hull2, n = P.length / 9, len = C.len; let best = null; for (const cut of [14, 18, 24, 32, 42, 56]) {
    const q = cut / len, seen = new Set(), out = []; for (let i = 0; i < n; i++) { const c = [0, 1, 2].map((k) => { const o = i * 9 + k * 3; return [Math.round(P[o] * q), Math.round(P[o + 1] * q * 1.6), Math.round(P[o + 2] * q * 1.6)]; }), id = c.map((x) => x.join()); if (id[0] === id[1] || id[1] === id[2] || id[0] === id[2]) continue; const key = [...id].sort().join('|'); if (seen.has(key)) continue; seen.add(key); for (let k = 0; k < 3; k++) out.push(P[i * 9 + k * 3], P[i * 9 + k * 3 + 1], P[i * 9 + k * 3 + 2]); }
    if (best && out.length / 9 > most) break; best = out; if (out.length / 9 >= least) break; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(best, 3)); g.computeVertexNormals(); return g;
}
const inst = (base, max, names) => { const g = new THREE.InstancedBufferGeometry(), a = {}; g.setAttribute('position', base.attributes.position); if (base.attributes.normal) g.setAttribute('normal', base.attributes.normal); g.setIndex(base.index); for (const [k, z] of Object.entries(names)) g.setAttribute(k, a[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * z), z).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; return { g, a, n: 0, max }; };
const show = (scene, g, m, order = 0) => { const x = new THREE.Mesh(g, m); x.frustumCulled = x.matrixAutoUpdate = false; x.raycast = () => {}; x.renderOrder = order; scene.add(x); return x; };
const send = (q) => { q.g.instanceCount = q.n; q.m.visible = q.n > 0; if (q.n) for (const a of Object.values(q.a)) { a.clearUpdateRanges(); a.addUpdateRange(0, q.n * a.itemSize); a.needsUpdate = true; } };
const POSE = 'attribute vec3 iP,iN,iY;attribute vec2 iK;vec3 at(vec3 p){vec3 z=cross(iN,iY);return iN*p.x+iY*p.y+z*p.z;}';
export class Far {
  constructor(scene, moulds, most = 260) {
    const sun = SUN.clone(); this.uH = { value: 900 }; this.kinds = new Map(); for (const [id, C] of moulds) { const q = inst(simple(C), most, { iP: 3, iN: 3, iY: 3, iK: 2 }); q.m = show(scene, q.g, new THREE.ShaderMaterial({ uniforms: { uS: { value: sun }, uC: { value: new THREE.Color(TINT[C.fleet] || '#888') } }, side: THREE.DoubleSide, vertexShader: `${POSE}varying vec3 vN;varying float vK;void main(){vN=at(normal);vK=iK.y;gl_Position=projectionMatrix*viewMatrix*vec4(at(position*iK.x)+iP,1.);}`, fragmentShader: 'varying vec3 vN;varying float vK;uniform vec3 uS,uC;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float s=max(0.,dot(n,uS));gl_FragColor=vec4(uC*(vec3(1.5,1.46,1.38)*s+vec3(.11,.13,.18)*(.6+.4*n.y))*vK,1.);\n#include <colorspace_fragment>\n}' })); this.kinds.set(id, q); }
    const quad = new THREE.PlaneGeometry(2, 2); this.jets = inst(quad, most * 4, { iP: 3, iK: 2, iC: 3 }); this.jets.m = show(scene, this.jets.g, new THREE.ShaderMaterial({ ...OVER, uniforms: { uH: this.uH }, vertexShader: 'attribute vec3 iP,iC;attribute vec2 iK;uniform float uH;varying vec2 vU;varying vec3 vC;void main(){vU=position.xy;vec4 p=viewMatrix*vec4(iP,1.);float px=1.7*-p.z*2./(uH*projectionMatrix[1][1]),r=max(iK.x,px);vC=iC*iK.y*min(1.,.25+.75*iK.x/r);p.xy+=position.xy*r;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 vU;varying vec3 vC;void main(){float d=length(vU);if(d>1.)discard;float a=pow(1.-d,2.6);gl_FragColor=vec4(vC*a*2.4,1.);}' }), 5);
  }
  begin() { for (const q of this.kinds.values()) q.n = 0; this.jets.n = 0; }
  // dim: how bright the hull is (a wreck is dark). size: 1 = as long as it is
  ship(id, p, n, up, size = 1, dim = 1) { const q = this.kinds.get(id); if (q.n >= q.max) return; const o = q.n++ * 3; for (let k = 0; k < 3; k++) { q.a.iP.array[o + k] = p[k]; q.a.iN.array[o + k] = n[k]; q.a.iY.array[o + k] = up[k]; } q.a.iK.array[o / 3 * 2] = size; q.a.iK.array[o / 3 * 2 + 1] = dim; }
  jet(p, r, k, c = [.55, .75, 1]) { const q = this.jets; if (q.n >= q.max) return; const i = q.n++, o = i * 3; for (let j = 0; j < 3; j++) { q.a.iP.array[o + j] = p[j]; q.a.iC.array[o + j] = c[j]; } q.a.iK.array[i * 2] = r; q.a.iK.array[i * 2 + 1] = k; }
  end(tall) { this.uH.value = tall; for (const q of this.kinds.values()) send(q); send(this.jets); }
}
// ---------- the shields: one draw. Nothing is seen until something hits
const CELLS = 'vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}vec2 vo(vec3 p){vec3 i=floor(p-.5);float a=9.,b=9.;for(int k=0;k<8;k++){vec3 g=i+vec3(k&1,(k>>1)&1,k>>2),r=g+.12+.76*h3(g)-p;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}';
export class Shields {
  constructor(scene, most = 64) {
    const q = this.q = inst(new THREE.SphereGeometry(1, 40, 26), most, { iP: 3, iN: 3, iY: 3, iR: 3, iH: 4, iG: 4, iC: 3 }); q.m = show(scene, q.g, new THREE.ShaderMaterial({ ...OVER, side: THREE.DoubleSide, vertexShader: 'attribute vec3 iP,iN,iY,iR,iC;attribute vec4 iH,iG;varying vec3 vE,vR,vC;varying vec4 vH,vG;void main(){mat3 M=mat3(iN,iY,cross(iN,iY));vE=position;vR=iR;vH=iH;vG=iG;vC=iC;gl_Position=projectionMatrix*viewMatrix*vec4(M*(position*iR)+iP,1.);}',
      fragmentShader: `varying vec3 vE,vR,vC;varying vec4 vH,vG;${CELLS}float hit(vec4 h,vec3 q,float e,float w){if(h.w<0.)return 0.;float a=h.w,d=distance(q,normalize(h.xyz)*vR)/w;return exp(-a*2.4)*exp(-d*d*2.2)*(.25+1.8*e)+exp(-a*3.)*exp(-pow((d-a*2.4)*5.,2.))*.6+exp(-a*14.)*exp(-d*d*9.)*3.;}void main(){float w=vR.x*.34;vec3 q=normalize(vE)*vR;vec2 v=vo(q/(w*.3));float e=smoothstep(.1,.0,v.y-v.x),k=hit(vH,q,e,w)+hit(vG,q,e,w);if(k<.004)discard;gl_FragColor=vec4(vC*k,1.);}` }), 4);
  }
  begin() { this.q.n = 0; }
  add(p, n, up, half, hits, c, t) { const q = this.q; if (q.n >= q.max) return; const i = q.n++, o = i * 3, h = i * 4, a = q.a; for (let k = 0; k < 3; k++) { a.iP.array[o + k] = p[k]; a.iN.array[o + k] = n[k]; a.iY.array[o + k] = up[k]; a.iR.array[o + k] = half[k]; a.iC.array[o + k] = c[k]; } for (const [l, x] of [[a.iH.array, hits[0]], [a.iG.array, hits[1]]]) { for (let k = 0; k < 3; k++) l[h + k] = x ? x[0][k] : 0; l[h + 3] = x && t - x[1] < 2.6 ? Math.max(0, t - x[1]) : -1; } }
  end() { send(this.q); }
}
