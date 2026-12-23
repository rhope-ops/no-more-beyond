// Light, fire, gas and machines for the life of a structure (states.js). Every picture is a pure function of a time, so a jump gives the same picture as play.
import { THREE } from './stage.js';
import { Kit, M } from './kit.js';
import { kitMesh, TAU } from './show-sky-kit.js';
import { MODELS, PAL } from './build-gear.js';

// ---- soft points. One draw call: hot cores, gas, fire, lamps
export class Dust {
  constructor(max = 3600) { const g = new THREE.BufferGeometry(); this.max = max; this.n = 0; this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 3); this.s = new Float32Array(max * 2); for (const [k, a, z] of [['position', this.p, 3], ['color', this.c, 3], ['how', this.s, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, z).setUsage(THREE.DynamicDrawUsage)); this.u = { uH: { value: 1 } };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: 'attribute vec3 color;attribute vec2 how;uniform float uH;varying vec3 vC;varying float vK;void main(){vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;float z=how.x*length(modelMatrix[0].xyz)*uH*projectionMatrix[1][1]*.5/max(-q.z,.01);gl_PointSize=clamp(z,1.3,uH*.45);vK=how.y;vC=color*min(1.,z*z/1.7);}', fragmentShader: 'varying vec3 vC;varying float vK;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=mix(exp(-d*d*60.)*3.+exp(-d*9.)*.5+.04*(1.-d),(1.-d)*(1.-d)*(1.+d),vK);gl_FragColor=vec4(vC*a*(1.-d),1.);}' });
    this.m = new THREE.Points(g, m); this.m.frustumCulled = false; this.m.renderOrder = 4; this.m.raycast = () => {}; const z = new THREE.Vector2(); this.m.onBeforeRender = (R) => { const t = R.getRenderTarget(); this.u.uH.value = t ? t.height : R.getDrawingBufferSize(z).y; }; }
  // soft: 0 a hot point with a glare, 1 a cloud
  put(x, y, z, r, g, b, s, soft = 0) { const i = this.n; if (i >= this.max) return; this.n++; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.c[i * 3] = r; this.c[i * 3 + 1] = g; this.c[i * 3 + 2] = b; this.s[i * 2] = s; this.s[i * 2 + 1] = soft; }
  end() { const g = this.m.geometry; g.setDrawRange(0, this.n); this.m.visible = this.n > 0; for (const k of ['position', 'color', 'how']) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } }
  free() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}

// ---- machines. x = 0 is the face that touches the work; the thrust goes along +x. Each is about 34 m long, like the tug of build-gear.js
const MINE = {
  // a sled with no cab: three jaws, a pressure frame, tanks, one engine. Two arms fold back beside it
  robot: (k) => { k.radial(3, (q) => { q.strut([-9, 1.6, 0], [-4, 5.6, 0], .5, 'truss', M.bare, 5); q.strut([-4, 5.6, 0], [0, 3.6, 0], .4, 'truss', M.bare, 5); q.cyl(-.5, 0, .8, .8, 3.6, 0, 'trim', M.haz, 'hex'); }); k.loft([[-9, 2.4, 2.4], [-12, 3.6, 3.2], [-17, 3.6, 3.2], [-20, 2, 2]], 'hex', 'hull', M.hull, { smooth: false }); k.radial(3, (q) => q.at(0, 4.6, 0, (p) => p.tank(-19, 0, 0, 1.6, 6, 'tank')), TAU / 6); k.radial(3, (q) => q.plate([[-15, 3], [-27, 3], [-27, 9], [-25, 9]], .22, 'rad', M.plain)); k.cyl(-28, -19, 1.3, 1.3, 0, 0, 'hull2', M.bare); k.bell(-28, 0, 0, 2.6); k.box(-10.4, 3.4, 0, .9, .5, 1.6, 'bay', M.glow); },
  // a ring of thin arms round a flat drive: clean, few parts
  drone: (k) => { k.radial(4, (q) => { q.strut([-10, 1.2, 0], [0, 7, 0], .34, 'hull', M.hull, 6); q.cyl(-.4, 0, 1, 1, 7, 0, 'dark', M.dark); }); k.loft([[-9, 1.6, 1.6], [-13, 5.4, 5.4], [-16, 5.4, 5.4], [-19, 2.4, 2.4]], 'round', 'hull', M.hull); k.radial(4, (q) => q.bell(-18.4, 3.4, 0, 1), TAU / 8); k.cyl(-14.7, -14.2, 5.5, 5.5, 0, 0, 'trim', M.plain); },
  // a body of the Congress: a wedge with a sharp keel and four folded hands. It has no lamp
  body: (k) => { k.loft([[0, .4, .4], [-5, 3.4, 1.5], [-16, 5.2, 2], [-30, .6, .4]], [[1, 0], [0, 1], [-1, 0], [0, -1.4]], 'hull', [.42, .8, 0, 0], { smooth: false }); k.radial(4, (q) => { q.strut([-7, 1.6, 0], [-1.5, 6, 0], .26, 'hull2', M.bare, 4); q.strut([-1.5, 6, 0], [2.5, 3.4, 0], .2, 'hull2', M.bare, 4); }, TAU / 8); },
};
// a pooled mesh of n machines in the colours of the faction
export function machine(name, n, pal) { const k = new Kit({ ...PAL, ...pal }, 5); (MINE[name] || MODELS[name])(k); const m = kitMesh(k, { env: 1.3 }), i = new THREE.InstancedMesh(m.geometry, m.material, n); i.frustumCulled = false; i.castShadow = name !== 'suit' && name !== 'scaffold'; i.receiveShadow = true; i.count = 0; i.raycast = () => {}; i.jets = m.geometry.userData.engines || []; return i; }
