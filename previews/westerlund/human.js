// The people of the ship hub: real human shapes, bent by a skeleton. All bodies lie one time in textures that every room shares; a room draws all its people in one call.
//   const S = await stock()                 the bodies, one time for the page: { names, spec(name), ... }
//   const c = new Crowd(group, S, most)     c.begin()   c.put(name, level, bones, look)   c.end()   c.tris   c.dispose()
//     bones: Float32Array, 12 numbers for each bone (three rows of a matrix, rest shape -> space of the group), from solve() of human-act.js. look: { tint: [r, g, b], dirt, kind }
// The drawing: pieces of 128 triangles. The shader takes the point, its three bones and its picture from the textures, so there is no limit on how many different bodies are in one call
import * as THREE from 'three';
export const BONES = 65, PIECE = 128, WIDE = 2048, LEVELS = 3;
const FILES = [() => import('./human-body-1.js')];
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const open = async (s) => new Uint8Array(await new Response(new Blob([bytes(s)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
async function picture(s, size) { const b = await createImageBitmap(new Blob([bytes(s)], { type: 'image/webp' }), { resizeWidth: size, resizeHeight: size, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(size, size), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, size, size).data; }
let made = null;
// px: size of the colour pictures. 1024 for a real graphics card, 512 for a weak computer
export const stock = (px = 1024) => (made ??= build(px).catch((e) => { made = null; throw e; }));
async function build(px) {
  const all = Object.assign({}, ...(await Promise.all(FILES.map((f) => f()))).map((m) => m.default)), names = Object.keys(all), S = { names, body: {} }, V = [], T = []; let nv = 0, nt = 0;
  for (const n of names) { const r = all[n], d = await open(r.bin), at = { u4: (k) => { const a = new Uint32Array(d.slice(o, o + k * 4).buffer); o += k * 4; return a; }, u2: (k) => { const a = new Uint16Array(d.slice(o, o + k * 2).buffer); o += k * 2; return a; } }; let o = 0; const lv = [];
    for (const [a, t] of r.lv) { const p = at.u4(a * 4), i = at.u2(t * 3), pieces = Math.ceil(t / PIECE), I = new Uint32Array(pieces * PIECE * 3).fill(nv); for (let j = 0; j < i.length; j++) I[j] = i[j] + nv; const q = new Uint32Array(a * 4); for (let j = 0; j < a; j++) for (let c = 0; c < 4; c++) q[j * 4 + c] = p[c * a + j]; lv.push({ from: nt, pieces, tris: t }); V.push(q); T.push(I); nv += a; nt += pieces * PIECE; }
    S.body[n] = { lv, layer: names.indexOf(n), H: new Float32Array(d.slice(o, o + BONES * 12).buffer) }; }
  const flat = (L, n, k, C) => { const h = Math.ceil(n / WIDE), a = new C(WIDE * h * k); let o = 0; for (const x of L) { a.set(x, o); o += x.length; } return [a, h]; }, tex = (a, h, f) => { const t = new THREE.DataTexture(a, WIDE, h, f, THREE.UnsignedIntType); t.internalFormat = f === THREE.RedIntegerFormat ? 'R32UI' : 'RGBA32UI'; t.needsUpdate = true; return t; };
  const [va, vh] = flat(V, nv, 4, Uint32Array), [ta, th] = flat(T, nt * 3, 1, Uint32Array); S.pts = tex(va, vh, THREE.RGBAIntegerFormat); S.tri = tex(ta, th, THREE.RedIntegerFormat);
  const array = (size, srgb) => { const t = new THREE.DataArrayTexture(new Uint8Array(size * size * 4 * names.length), size, size, names.length); t.format = THREE.RGBAFormat; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; return t; }, np = 512; S.col = array(px, true); S.nrm = array(np, false);
  for (const [i, n] of names.entries()) { const c = await picture(all[n].col, px), h = await picture(all[n].hair, px / 4), m = await picture(all[n].nrm, np), q = px / 4; for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) c[((y + 2 * q) * px + x + 2 * q) * 4 + 3] = h[(y * q + x) * 4]; S.col.image.data.set(c, i * px * px * 4); S.nrm.image.data.set(m, i * np * np * 4); await new Promise((r) => setTimeout(r)); }
  S.col.needsUpdate = S.nrm.needsUpdate = true; S.names = names; return S;
}
const HEAD = `attribute vec2 aPiece;uniform highp usampler2D uPts,uTri;uniform highp sampler2D uPal;uniform highp sampler2DArray uNrm;
varying vec2 vAt;varying mat3 vTurn;flat varying float vMat;flat varying vec4 vTint;flat varying vec4 vMore;vec3 hP;mat3 hR;
vec4 row(int x,int r){return texelFetch(uPal,ivec2(x,r),0);}
void person(){int r=int(aPiece.y+.5),i=int(aPiece.x+.5)*3+gl_VertexID;uint k=texelFetch(uTri,ivec2(i%${WIDE},i/${WIDE}),0).r;int v=int(k);uvec4 q=texelFetch(uPts,ivec2(v%${WIDE},v/${WIDE}),0);
vec4 p=vec4(vec3(q.x&65535u,q.x>>16,q.y&65535u)/65535.*2.4-vec3(1.2,.2,1.2),1.);vec3 w=vec3(q.w>>24,(q.y>>16)&255u,0.)/255.;w.z=max(0.,1.-w.x-w.y);ivec3 b=ivec3(q.w&255u,(q.w>>8)&255u,(q.w>>16)&255u)*3;
vec4 A=row(b.x,r)*w.x+row(b.y,r)*w.y+row(b.z,r)*w.z,B=row(b.x+1,r)*w.x+row(b.y+1,r)*w.y+row(b.z+1,r)*w.z,C=row(b.x+2,r)*w.x+row(b.y+2,r)*w.y+row(b.z+2,r)*w.z;
hP=vec3(dot(A,p),dot(B,p),dot(C,p));hR=transpose(mat3(A.xyz,B.xyz,C.xyz));vAt=vec2(q.z&65535u,q.z>>16)/65535.;vAt.y=1.-vAt.y;vMat=float(q.y>>24);vTint=row(${BONES * 3},r);vMore=row(${BONES * 3 + 1},r);}
`;
const bend = (o, S, pal, depth) => { o.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uPts: { value: S.pts }, uTri: { value: S.tri }, uPal: { value: pal }, uNrm: { value: S.nrm }, uCol: { value: S.col } });
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <beginnormal_vertex>', depth ? '#include <beginnormal_vertex>' : 'person();vec3 objectNormal=normalize(hR*(textureLod(uNrm,vec3(vAt,vTint.w),0.).xyz*2.-1.));vTurn=normalMatrix*hR;').replace('#include <begin_vertex>', `${depth ? 'person();' : ''}vec3 transformed=hP;`);
  if (depth) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray uCol;varying vec2 vAt;flat varying float vMat;flat varying vec4 vTint;').replace('#include <map_fragment>', 'if(vMat>3.5&&vMat<4.5&&texture(uCol,vec3(vAt,vTint.w)).a<.5)discard;');
  else s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray uCol,uNrm;varying vec2 vAt;varying mat3 vTurn;flat varying float vMat;flat varying vec4 vTint,vMore;')
    .replace('#include <map_fragment>', 'vec4 hC=texture(uCol,vec3(vAt,vTint.w));bool hHair=vMat>3.5&&vMat<4.5,hSkin=vMat<.5,hEye=vMat>4.5&&vMat<5.5;if(hHair&&hC.a<.5)discard;diffuseColor.rgb=hC.rgb;if(vMat>.5&&vMat<1.5){float hL=dot(vTint.rgb,vec3(.3,.55,.15));diffuseColor.rgb*=mix(vec3(hL),vTint.rgb,.62)*2.1;}')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=hSkin?.52:hHair?.78:hEye?.12:vMat<2.5?.9:vMat<3.5?.55:.4;')
    .replace('#include <normal_fragment_maps>', 'normal=normalize(vTurn*(texture(uNrm,vec3(vAt,vTint.w)).xyz*2.-1.));if(!hEye&&!hSkin&&!hHair&&!gl_FrontFacing)normal=-normal;'); }; o.customProgramCacheKey = () => `human${depth}`; return o; };
export class Crowd {
  constructor(group, S, most = 24) {
    this.S = S; this.most = most; this.group = group; this.W = BONES * 3 + 2; this.data = new Float32Array(this.W * 4 * most); this.pal = new THREE.DataTexture(this.data, this.W, most, THREE.RGBAFormat, THREE.FloatType); this.pal.needsUpdate = true;
    const g = new THREE.InstancedBufferGeometry(), max = most * Math.max(...Object.values(S.body).map((b) => b.lv[0].pieces)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PIECE * 9), 3)); this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); this.at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPiece', this.at); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.mat = bend(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, shadowSide: THREE.BackSide, envMapIntensity: .45 }), S, this.pal, false); const m = (this.mesh = new THREE.Mesh(g, this.mat)); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), S, this.pal, true); m.customDistanceMaterial = bend(new THREE.MeshDistanceMaterial({ side: THREE.DoubleSide }), S, this.pal, true); group.add(m); this.begin(); }
  begin() { this.k = 0; this.n = 0; this.tris = 0; return this; }
  put(name, level, bones, look = {}) { if (this.k >= this.most) return false; const b = this.S.body[name], l = b.lv[level], r = this.k++, o = r * this.W * 4, t = look.tint || [.4, .4, .4]; this.data.set(bones, o); this.data.set([t[0], t[1], t[2], b.layer, look.dirt ?? 1, look.kind || 0, 0, 0], o + BONES * 12); for (let i = 0; i < l.pieces; i++) { this.at.array[this.n * 2] = l.from + i * PIECE; this.at.array[this.n++ * 2 + 1] = r; } this.tris += l.pieces * PIECE; return true; }
  end() { this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; this.at.needsUpdate = this.pal.needsUpdate = true; return this; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mat.dispose(); this.mesh.customDepthMaterial.dispose(); this.mesh.customDistanceMaterial.dispose(); this.pal.dispose(); }
}
