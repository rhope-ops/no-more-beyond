// A hull that breaks without new geometry. The mesh of a unit stays as it is; each vertex knows its cell. One texture says which piece holds a cell (or that the cell is gone),
// a second one says where that piece is and if it has power. A ship in a thousand pieces so costs the same draw calls as a whole one.
import * as THREE from 'three';
const W = 256, R1 = 1500;
// the same text goes into every shader that draws the hull, so the depths are equal
export const SKIN = `attribute float cid;uniform int uSkin;uniform highp sampler2D uCell,uPiece;vec4 k0,k1,k2;float kL;bool kOn;
void skin(){kL=1.;kOn=uSkin==1&&cid>.5;if(!kOn)return;int i=int(cid+.5);float c=texelFetch(uCell,ivec2(i&255,i>>8),0).r;if(c<0.){k0=k1=k2=vec4(0.);return;}int o=int(c+.5);ivec2 p=ivec2((o&63)*4,o>>6);k0=texelFetch(uPiece,p,0);k1=texelFetch(uPiece,p+ivec2(1,0),0);k2=texelFetch(uPiece,p+ivec2(2,0),0);kL=texelFetch(uPiece,p+ivec2(3,0),0).r;}
vec3 skinP(vec3 v){return kOn?vec3(dot(k0,vec4(v,1.)),dot(k1,vec4(v,1.)),dot(k2,vec4(v,1.))):v;}
vec3 skinN(vec3 v){return kOn?vec3(dot(k0.xyz,v),dot(k1.xyz,v),dot(k2.xyz,v)):v;}
`;
export const skinOff = () => ({ uSkin: { value: 0 }, uCell: { value: null }, uPiece: { value: null } });
const patch = (m, u) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN).replace('void main() {', 'void main() {\nskin();').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=skinP(transformed);').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=skinN(objectNormal);'); }; m.customProgramCacheKey = () => 'skin'; return m; };
const table = (w, h, f) => { const n = f === THREE.RedFormat ? 1 : 4, t = new THREE.DataTexture(new Float32Array(w * h * n), w, h, f, THREE.FloatType); t.needsUpdate = true; return t; };
const BOX = new THREE.BoxGeometry(1, .5, .7), BP = BOX.attributes.position.array, BN = BOX.attributes.normal.array, BI = BOX.index.array, NV = BP.length / 3;

export class Skin {
  constructor(cells) { this.u = { uSkin: { value: 1 }, uCell: { value: table(W, Math.ceil((cells + 1) / W), THREE.RedFormat) }, uPiece: { value: table(W, 4, THREE.RGBAFormat) } }; this.depth = patch(new THREE.MeshDepthMaterial(), this.u);
    const g = this.geo = new THREE.BufferGeometry(), ix = new Uint32Array(R1 * BI.length); for (let i = 0; i < R1; i++) for (let j = 0; j < BI.length; j++) ix[i * BI.length + j] = i * NV + BI[j]; g.setIndex(new THREE.BufferAttribute(ix, 1)); for (const [k, n] of [['position', 3], ['normal', 3], ['cid', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(R1 * NV * n), n).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
    this.ribs = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ color: '#2b2d2f', roughness: .75, metalness: .5 }), this.u)); this.ribs.customDepthMaterial = this.depth; this.ribs.castShadow = this.ribs.receiveShadow = true; this.ribs.frustumCulled = this.ribs.matrixAutoUpdate = false; this.ribs.raycast = () => {}; this.ribs.visible = false; this.n = 0; }
  // the cells of one unit: own[i] is the piece that holds cell i, or -1
  cells(base, own) { const t = this.u.uCell.value, d = t.image.data; for (let i = 0; i < own.length; i++) d[base + i + 1] = own[i]; t.needsUpdate = true; }
  // place and power of a piece. The table grows when more pieces exist
  piece(id, m, live) { let t = this.u.uPiece.value; if (id >= t.image.height * 64) { const b = table(W, Math.max(t.image.height * 2, (id >> 6) + 1), THREE.RGBAFormat); b.image.data.set(t.image.data); t.dispose(); t = this.u.uPiece.value = b; }
    const d = t.image.data, o = id * 16, e = m.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[o + r * 4 + c] = e[c * 4 + r]; d[o + 12] = live; }
  send() { this.u.uPiece.value.needsUpdate = true; }
  // one torn frame at a cell. The oldest makes room for a new one
  rib(id, m) { const i = this.n++ % R1, a = this.geo.attributes, P = a.position.array, N = a.normal.array, C = a.cid.array, v = new THREE.Vector3(), q = new THREE.Matrix3().getNormalMatrix(m); for (let j = 0; j < NV; j++) { const o = (i * NV + j) * 3; v.fromArray(BP, j * 3).applyMatrix4(m).toArray(P, o); v.fromArray(BN, j * 3).applyMatrix3(q).normalize().toArray(N, o); C[i * NV + j] = id + 1; }
    for (const [k, n] of [['position', 3], ['normal', 3], ['cid', 1]]) { a[k].addUpdateRange(i * NV * n, NV * n); a[k].needsUpdate = true; } this.geo.setDrawRange(0, Math.min(this.n, R1) * BI.length); this.ribs.visible = true; }
  clear() { this.n = 0; this.geo.setDrawRange(0, 0); this.ribs.visible = false; }
  free() { this.ribs.removeFromParent(); this.ribs.material.dispose(); this.geo.dispose(); this.depth.dispose(); this.u.uCell.value.dispose(); this.u.uPiece.value.dispose(); }
}
