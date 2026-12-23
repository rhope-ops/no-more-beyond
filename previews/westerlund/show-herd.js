// All copies of one rig in one draw call for each level of detail. Before: one call for each part of each copy, two times (picture and shadow).
//   const h = new Herd(u, list, o)      u: the record of the rig from assemble() (yard.js). list: the copies, each { g: group, un: { off: 6 vectors, aim: matrix, drum, live } }
//   h.g goes into the scene. It reads the copies itself when the picture is drawn, so a film only moves the groups
// A texture holds one row for the parts (they open at the same time in all copies) and one row for each copy (feet, aim, light).
// Levels: the triangles lie in the order of the size of the small solid that they belong to, so a far rig draws only the first part of the same mesh: bolts and pipes go, plates and legs stay.
import { THREE, hullMaterial } from './stage.js';
import { LIGHT, light, watch, leave } from './body.js';
const { max, floor, round, hypot } = Math, V0 = new THREE.Vector3();
const KEEP = [1, .5, .2], SMALL = [0, .3, .6], LOSE = [3, 7]; // share of the triangles in each level; a solid larger than SMALL metres is never left out (the Reach has large parts only); points on the screen that a lost solid may have (full, light)

// the size of the solid of each triangle: triangles that share a point belong together
function solids(P, mat) {
  const n = P.length / 9, up = Int32Array.from({ length: n }, (_, i) => i), at = new Map(), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < n; t++) for (let c = 0; c < 9; c += 3) { const k = round(P[t * 9 + c] * 2000) * 73856093 ^ round(P[t * 9 + c + 1] * 2000) * 19349663 ^ round(P[t * 9 + c + 2] * 2000) * 83492791, o = at.get(k); if (o === undefined) at.set(k, t); else { const a = root(o), b = root(t); if (a !== b) up[b] = a; } }
  const box = new Map(); for (let t = 0; t < n; t++) { const r = root(t); let b = box.get(r); if (!b) box.set(r, b = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]); for (let c = 0; c < 9; c++) { const v = P[t * 9 + c], i = c % 3; if (v < b[i]) b[i] = v; if (v > b[i + 3]) b[i + 3] = v; } }
  return Float32Array.from({ length: n }, (_, t) => { const b = box.get(root(t)); const s = hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]); return s > .07 && ((b[1] + b[4]) / 2 < .5 || mat?.[t * 12 + 2] > 0) ? s * 4 : s; }); // an ankle is small, but without it the foot floats; a lamp is small, but everybody sees it
}
function merge(parts) {
  const names = [...new Set(parts.flatMap((p) => Object.keys(p.geo.attributes)))], rows = []; parts.forEach((p, i) => { const s = solids(p.geo.attributes.position.array, p.geo.attributes.mat?.array); for (let t = 0; t < s.length; t++) rows.push([s[t], i, t]); }); rows.sort((a, b) => b[0] - a[0]);
  const g = new THREE.BufferGeometry(), n = rows.length; for (const k of names) { const a = parts.find((p) => p.geo.attributes[k]).geo.attributes[k], w = a.itemSize * 3, A = new a.array.constructor(n * w); rows.forEach(([, i, t], j) => { const q = parts[i].geo.attributes[k]; if (q) A.set(q.array.subarray(t * w, t * w + w), j * w); }); g.setAttribute(k, new THREE.BufferAttribute(A, a.itemSize, a.normalized)); }
  g.setAttribute('grp', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => rows[floor(i / 3)][1]), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 6); return { g, n, size: rows.map((r) => r[0]) };
}
const HEAD = (gait) => `attribute float grp,aHerd;uniform highp sampler2D uHerd;flat varying vec2 vHerd;
vec4 herdAt(int x,int y){return texelFetch(uHerd,ivec2(x,y),0);}
mat4 herdPart(){int i=int(grp+.5)*3;vec4 a=herdAt(i,0),b=herdAt(i+1,0),c=herdAt(i+2,0);return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}
vec3 legOff(int i){return herdAt(i,int(aHerd+.5)).xyz;}
mat3 herdAim(){int y=int(aHerd+.5);vec3 a=herdAt(7,y).xyz,b=herdAt(8,y).xyz,c=herdAt(9,y).xyz;return mat3(a.x,b.x,c.x,a.y,b.y,c.y,a.z,b.z,c.z);}
${gait}`;
const PLACE = 'transformed=(herdM*vec4(transformed,1.)).xyz;transformed+=gait(transformed);vHerd=herdAt(6,int(aHerd+.5)).xy;\n#include <project_vertex>';
// o: keep (share of the triangles in each level, for a rig whose small parts are its skin), gait (the text of the function gait() in the shader), uniforms (of the gait), look (of hullMaterial), hide (a test on vO: what a copy can take off)
function patch(m, un, o, depth) {
  const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was?.call(m, s, r); Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('void main() {', `${HEAD(o.gait)}void main() {`).replace('#include <project_vertex>', (depth ? 'mat4 herdM=herdPart();' : '') + PLACE); if (depth) return;
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nmat4 herdM=herdPart();objectNormal=mat3(herdM)*objectNormal;').replace('vec3 rn=rnd;', 'vec3 rn=mat3(herdM)*rnd;').replace('lm=lm*mat3(instanceMatrix);', 'lm=lm*mat3(instanceMatrix)*mat3(herdM);');
    // the hull for weak machines (lite.js) has a main() of its own: the same light and the same parts taken off
    s.fragmentShader = s.fragmentShader.replace('uniform float uP,uLive;', 'uniform float uP;flat varying vec2 vHerd;\n#define uLive vHerd.x\n').replace('void main(){', `void main(){${o.hide ? `if(vHerd.y>.5&&${o.hide})discard;` : ''}`);
    // light: the colour of the part and the shade of the whole rig, without the noise, the small plates and the wear
    s.fragmentShader = s.fragmentShader.replace('uSeed,uLive;', 'uSeed;').replace('void main() {', `flat varying vec2 vHerd;uniform float uLight;\n#define uLive vHerd.x\nvoid main() {${o.hide ? `if(vHerd.y>.5&&${o.hide})discard;` : ''}`).replace('hull();diffuseColor.rgb=gA;', `if(uLight>.5${o.look.sheen ? '&&false' : ''}){gA=vColor.rgb*uTint*.82;gR=clamp(vMat.x+.08,.1,1.);gM=vMat.y*mix(.25,1.,smoothstep(.55,.82,vMat.y));gB=vec3(0.);gOcc=clamp(1.-texture(uAO,(vO-uLo)/uSz+normalize(vON)*uP*1.6/uSz).r*1.5,.08,1.);gE=vMat.z>0.?vColor.rgb*vMat.z*1.5:vec3(0.);if(vMat.z>0.&&vMat.x>.95)gA=vec3(0.);}else hull();diffuseColor.rgb=gA;`); };
  m.customProgramCacheKey = () => `herd${depth || ''}${o.id}`; return m;
}
export class Herd {
  constructor(u, list, o) {
    this.u = u; this.list = list; this.parts = u.parts.filter((p) => p.geo); const { g, n, size } = merge(this.parts); this.geo = g; this.n = n; const W = this.W = max(10, this.parts.length * 3), H = list.length + 1; this.data = new Float32Array(W * H * 4); this.tex = new THREE.DataTexture(this.data, W, H, THREE.RGBAFormat, THREE.FloatType);
    const un = { uHerd: { value: this.tex }, uLight: LIGHT, ...o.uniforms }, base = this.parts[0].mesh[0].material.userData.u; this.mat = patch(hullMaterial(null, { fine: true, sheen: o.look.sheen }, base), un, o); this.far = patch(new THREE.MeshDistanceMaterial(), un, o, 2); this.dm = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), un, o, 1);
    // what a level leaves out is not larger than drop metres (a part near the ground counts four times)
    this.keep = (o.keep || KEEP).map((k, l) => { let i = max(1, floor(n * k)); while (i < n && size[i] > SMALL[l]) i++; return i; }); this.drop = this.keep.map((k) => (k < n ? size[k] : 0)); this.g = new THREE.Group(); this.g.matrixAutoUpdate = false;
    this.levels = this.keep.map((k, l) => { const q = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) q.setAttribute(name, a); q.boundingSphere = g.boundingSphere; q.setAttribute('aHerd', new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1)); q.setDrawRange(0, k * 3); const m = new THREE.InstancedMesh(q, this.mat, list.length); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = this.dm; m.customDistanceMaterial = this.far; m.matrixAutoUpdate = false;
      m.onBeforeShadow = () => { q.setDrawRange(0, this.keep[max(l, LIGHT.value ? 2 : 1)] * 3); }; m.onAfterShadow = () => { q.setDrawRange(0, k * 3); }; this.g.add(m); return m; });
    const up = this.g.updateMatrixWorld; this.g.updateMatrixWorld = (f) => { this.fill(); up.call(this.g, f); };
  }
  // px: points for one metre at the rig. was: its level in the last picture; it holds a little longer
  pick(px, was) { let l = 0; while (l < 2 && this.drop[l + 1] * px < LOSE[LIGHT.value] * (was > l ? 1.12 : 1)) l++; return max(l, LIGHT.value); }
  sort(eye, per) { for (const m of this.levels) m.count = 0; this.list.forEach((s, i) => { if (!s.g.visible) return; const l = eye ? this.pick(per / max(.5, eye.distanceTo(V0.setFromMatrixPosition(s.g.matrixWorld)) - 2), s.lv) : LIGHT.value, m = this.levels[l], j = m.count++; m.setMatrixAt(j, s.g.matrixWorld); m.geometry.attributes.aHerd.setX(j, i + 1); if (eye) s.lv = l; });
    for (const m of this.levels) { m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = m.geometry.attributes.aHerd.needsUpdate = true; } }
  row(y, x, m) { const d = this.data, e = m.elements, i = (y * this.W + x) * 4; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[i + r * 4 + c] = e.length > 9 ? e[c * 4 + r] : c < 3 ? e[c * 3 + r] : 0; }
  fill() {
    light(); const d = this.data, G = this.u.parts; for (const p of G) { p.herdM ??= new THREE.Matrix4(); if (p.parent && p.home !== p) p.herdM.multiplyMatrices(p.parent.herdM, p.node.matrix); else p.herdM.copy(p.node.matrix); } this.parts.forEach((p, i) => this.row(0, i * 3, p.herdM));
    this.list.forEach((s, i) => { if (!s.g.visible) return; const y = i + 1, o = (y * this.W) * 4, un = s.un; for (let k = 0; k < 6; k++) un.off[k].toArray(d, o + k * 4); d[o + 24] = un.live.value; d[o + 25] = un.drum; this.row(y, 7, un.aim); s.g.updateWorldMatrix(true, false); }); this.tex.needsUpdate = true; watch(this); this.sort(null); }
  dispose() { leave(this); this.g.removeFromParent(); for (const m of this.levels) { m.dispose(); m.geometry.dispose(); } this.geo.dispose(); this.tex.dispose(); this.mat.dispose(); this.dm.dispose(); this.far.dispose(); }
}
