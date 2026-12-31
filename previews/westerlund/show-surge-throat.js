// The plasma cannon of Perdition's Reach for the film "Plasma cannon" (show-surge.js): a burnt steel barrel with a deep bore, and arms of flesh that hold it. Forms and looks: throat-form.js. Two draw calls
import { THREE, NOISE, volume } from './fx-core.js';
import { ARM_F, ARM_V, ARMS, NET, RINGS, TUBE_F, arm, barrel, skin } from './throat-form.js';

const X = new THREE.Vector3(1, 0, 0), BUMP = (h) => `#include <normal_fragment_maps>
{vec3 x=dFdx(-vViewPosition),y=dFdy(-vViewPosition),r1=cross(y,normal),r2=cross(normal,x);float e=dot(x,r1),a=.55*length(x),b=.55*length(y),hx=clamp(dFdx(${h}),-a,a),hy=clamp(dFdy(${h}),-b,b);normal=normalize(abs(e)*normal-sign(e)*(hx*r1+hy*r2));}`;
// the text of a look goes into the material of three.js: it gives the colour, the roughness, the small relief and the light of its own
const dress = (m, u, key, { vars, vert, look, metal }) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${vars}`).replace('#include <beginnormal_vertex>', vert[0]).replace('#include <begin_vertex>', vert[1]);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}uniform vec3 uGlow;${look}vec3 lC,lG;float lR,lM,lB;`).replace('#include <color_fragment>', `#include <color_fragment>\nlM=0.;${metal ? 'tubeLook(lC,lR,lM,lB,lG,uGlow);' : 'armLook(lC,lR,lB,lG,uGlow);'}diffuseColor.rgb=lC;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=lR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=lM;').replace('#include <normal_fragment_maps>', BUMP('lB')).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=lG;'); }; m.customProgramCacheKey = () => `throat-${key}`; return m; };
export class Throat {
  // f: a film, c: the colour of the light
  constructor(f, c) {
    this.d = new Float32Array(RINGS * NET * ARMS); const t = this.t = new THREE.DataTexture(this.d, RINGS * 3, ARMS, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true;
    const u = this.u = { uN: { value: volume() }, uTe: { value: t }, uGlow: { value: new THREE.Vector3(...c) }, uGun: { value: new THREE.Vector4() } }, G = this.G = new THREE.Group();
    const s = skin(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(s.position.length), 3)); g.setAttribute('aH', new THREE.BufferAttribute(s.hook, 4)); g.setIndex(new THREE.BufferAttribute(s.index, 1));
    const flesh = dress(new THREE.MeshStandardMaterial({ color: '#ffffff', envMapIntensity: .8 }), u, 'arm', { vars: ARM_V, vert: ['vec3 tP,objectNormal;armSkin(position,tP,objectNormal);', 'vec3 transformed=tP;'], look: ARM_F });
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = (q) => { Object.assign(q.uniforms, u); q.vertexShader = q.vertexShader.replace('#include <common>', `#include <common>\n${ARM_V}`).replace('#include <begin_vertex>', 'vec3 tP,tN;armSkin(position,tP,tN);vec3 transformed=tP;'); }; depth.customProgramCacheKey = () => 'throat-arm-d';
    const b = barrel(), h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(b.position, 3)); h.setAttribute('normal', new THREE.BufferAttribute(b.normal, 3)); h.setAttribute('aK', new THREE.BufferAttribute(b.kind, 2));
    const steel = dress(new THREE.MeshStandardMaterial({ color: '#ffffff', envMapIntensity: 1.2 }), u, 'tube', { vars: 'attribute vec2 aK;varying vec2 vK;varying vec3 vO;', vert: ['#include <beginnormal_vertex>', '#include <begin_vertex>\nvK=aK;vO=position;'], look: TUBE_F, metal: true });
    const arms = this.arms = new THREE.Mesh(g, flesh), tube = this.tube = new THREE.Mesh(h, steel); arms.customDepthMaterial = depth; for (const m of [arms, tube]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; G.add(m); }
    f.scene.add(G); f.loose.push(G); f.trash.push(g, h, flesh, steel, depth, t);
  }
  // m: the mouth of the ship (place p, way d). s: what arm() of throat-form.js reads. hot, soot: the end of the barrel
  pose(m, s, hot = 0, soot = 0) { this.G.position.copy(m.p); this.G.quaternion.setFromUnitVectors(X, m.d); for (let i = 0; i < ARMS; i++) arm(i, s, this.d, i * RINGS * NET); this.t.needsUpdate = true; this.u.uGun.value.set(hot, s.load, soot, s.w); this.G.updateMatrixWorld(true); }
  // where the point of arm i is in the world, and its way
  tip(i, p, d) { const o = (i * RINGS + RINGS - 2) * NET, a = this.d; p.set(a[o], a[o + 1], a[o + 2]).applyMatrix4(this.G.matrixWorld); d?.set(a[o + 8], a[o + 9], a[o + 10]).transformDirection(this.G.matrixWorld); return p; }
}
