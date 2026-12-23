// The Demiurges: how their works look in a film. One work is one mesh and one draw call: each block carries its own way, and the graphics card moves it.
//   const m = shape(S, w, { ... })     S: a stage of show-sky-gate-kit.js, w: a work of demi-form.js
//   m.open(k)          0 as it was found, 1 awake.   m.glow(v)   light in the cuts, 0 to 1
//   m.sky(world)       another sky in the opening, painted before all metal, as in the gates
import { THREE } from './show-sky-kit.js';
import { alloy, open } from './show-sky-gate-kit.js';
import { put, edged, normal, sub, unit, cross, dot, radii, wayOf, extent, half } from './demi-form.js';

const MANY = 24;
// the triangles of all blocks. Broken faces get small steps, so that they look like broken metal
export function mesh(w, o = {}) {
  const P = [], N = [], U = [], I = [], W = [], K = [], R0 = w.stop.map((s) => s * w.wide), e = w.edge;
  for (const b of w.blocks) { const S = edged(b.S, e, (a, c) => a !== 2 && c !== 2), at = put(b, w, R0[b.j], S), id = (b.n * .618) % 7;
    for (const F of at) { const n = normal(F), u = unit(Math.abs(n[0]) > .8 ? cross(n, [0, 0, 1]) : cross([1, 0, 0], n)), v = cross(n, u), T = []; for (let i = 2; i < F.p.length; i++) T.push([F.p[0], F.p[i - 1], F.p[i]]);
      let L = T; if (F.k === 2) for (let q = 0; q < (o.rough ?? 4); q++) L = L.flatMap(([a, c, d]) => { const x = mid(a, c), y = mid(c, d), z = mid(d, a); return [[a, x, z], [x, c, y], [z, y, d], [x, y, z]]; });
      const step = w.thick * .05, rim = F.k === 2 ? (p) => { let m = Infinity; F.p.forEach((a, i) => { const c = F.p[(i + 1) % F.p.length], t = unit(sub(c, a)), d = sub(p, a), h = dot(d, t); m = Math.min(m, Math.hypot(...d.map((x, k) => x - t[k] * h))); }); return Math.min(1, m / step); } : null, dent = (p) => { if (!rim) return p; const q = p.map((x) => x / w.thick * 3), h = (cell(q) * .7 + cell(q.map((x) => x * 2.7 + 5)) * .3) * step * 2.2 * rim(p); return p.map((x, i) => x - n[i] * h); };
      for (const t of L) { const D = t.map(dent), m = rim ? unit(cross(sub(D[1], D[0]), sub(D[2], D[0]))) : n; for (const p of D) { P.push(...p); N.push(...m); U.push(dot(p, u), dot(p, v)); I.push(id); W.push(...b.way, b.j); K.push(F.k); } } } }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['aU', U, 2], ['aI', I, 1], ['aW', W, 4], ['aK', K, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g; }
const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
// flat steps with sharp sides: thick metal breaks along its grains
function cell(p) { let best = 9, h = 0; const c = p.map(Math.floor); for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) { const q = [c[0] + x, c[1] + y, c[2] + z], d = Math.hypot(q[0] + hash(...q) - p[0], q[1] + hash(q[1], q[2], q[0]) - p[1], q[2] + hash(q[2], q[0], q[1]) - p[2]); if (d < best) { best = d; h = hash(q[0] + 9, q[1], q[2]); } } return h; }

const MOVE = 'attribute vec4 aW;uniform float uR[24];', GO = 'transformed+=aW.xyz*uR[int(aW.w+.5)];';
// D: the size of the plates and pits. It grows more slowly than the work, so a large work has finer detail, and the eye sees that it is large
// the metal of the gates, a little lighter. Age shows only when you are near: pits, dust, a dull skin. A cut stays bright
export function metal(w, o = {}) {
  const T = w.thick, D = Math.min(T, T * (T / 60) ** -.24) * (T < 60 ? .8 : 1), m = alloy({ even: 1, plate: [D * 1.9, D * .62], cuts: 3, joint: D * .002, mirror: .10, rough: .40, color: o.color || '#878e98', tilt: .005, bevel: .25, glow: o.glow || '#cfe0ff', seed: 1 + (w.seed.length * 7) % 5,
    light: `float cu=step(.5,vK)*step(vK,1.5),wa=step(3.5,vK),wv=exp(-pow((vO.x-uF.x)/uF.y,2.)),nr=exp(-max(0.,(uF.w>-9.?abs(dot(vO.yz,vec2(cos(uF.w),sin(uF.w)))):length(vO.yz))-uF.z*.55)/(uF.z*.28));e=uW*(wa*(.035+.42*wv)+cu*nr*nr*(.03+.40*wv));` });
  const was = m.onBeforeCompile, uR = { value: new Float32Array(MANY) }, uD = { value: D }; m.uR = uR; m.uOld = { value: o.old ?? 1 };
  m.onBeforeCompile = (s) => { was(s); s.uniforms.uR = uR; s.uniforms.uD = uD; s.uniforms.uOld = m.uOld;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${MOVE}attribute float aK;varying float vK;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${GO}vK=aK;`).replace('vec4(position,1.)).xyz;', 'vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK;uniform float uD,uOld;float old,pit;vec3 dent;')
      .replace('#include <roughnessmap_fragment>', '').replace('float roughnessFactor=', `{float skin=1.-step(.5,vK),br=step(1.5,vK)*step(vK,2.5),ed=step(2.5,vK)*step(vK,3.5),cu=1.-skin-br-ed;vec3 q=vO/uD;
 float a=fbm(q*2.1+uSe),b=fbm(q*9.+3.),c=T(q*21.).g,far=clamp(1.4-px/(uD*.02),0.,1.),f2=clamp(1.4-px/(uD*.004),0.,1.);old=skin*uOld;
 vec3 g0=q*5.,i0=floor(g0),f0=fract(g0)-.5;float h0=h1(i0+7.),rr=.05+.22*h0*h0,dd=length(f0-(vec3(h1(i0+1.),h1(i0+2.),h1(i0+3.))-.5)*.4)/rr;vec3 g1=q*23.,i1=floor(g1),f1=fract(g1)-.5;float h4=h1(i1+4.),r1=.05+.25*h4*h4,d1=length(f1-(vec3(h1(i1+5.),h1(i1+6.),h1(i1+8.))-.5)*.4)/r1;
 pit=(step(.55,h0)*smoothstep(1.,.5,dd)*far+step(.4,h4)*smoothstep(1.,.5,d1)*f2*.7)*old;float rim=(step(.55,h0)*exp(-sq((dd-1.1)*5.))*far+step(.4,h4)*exp(-sq((d1-1.1)*5.))*f2*.6)*old;dent=(step(.55,h0)*normalize(f0+1e-5)*smoothstep(1.15,.6,dd)*far+step(.4,h4)*normalize(f1+1e-5)*smoothstep(1.15,.6,d1)*f2*.7)*old;
 float dust=smoothstep(.36,.70,a*.55+b*.45)*old;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.173,.178)*(.82+.36*b),dust*.55);diffuseColor.rgb*=1.-.55*pit;diffuseColor.rgb+=rim*.10;diffuseColor.rgb*=mix(1.,.72+.56*c,old*f2);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.172,.18)*(.55+.9*b),br);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.54,.60),ed*.7);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.17,.205)*(.8+.4*a),cu*.92);old=dust;}
float roughnessFactor=`).replace('roughnessFactor=clamp(', '{float skin=1.-step(.5,vK),br=step(1.5,vK)*step(vK,2.5),ed=step(2.5,vK)*step(vK,3.5),cu=1.-skin-br-ed;roughnessFactor=mix(roughnessFactor,.72,max(old*.8,br*.7));roughnessFactor=mix(roughnessFactor,.17,cu*.85);roughnessFactor=mix(roughnessFactor,.22,ed);roughnessFactor=mix(roughnessFactor,.8,pit*.6);}roughnessFactor=clamp(')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.25,old*.8);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nnormal=normalize(normal-(viewMatrix*vec4(dent,0.)).xyz*.5);').replace('vec3(1.8))', 'vec3(1.15))'); };
  const key = m.customProgramCacheKey; m.customProgramCacheKey = () => `demi${key()}`; return m; }

export function shape(S, w, o = {}) {
  const g = mesh(w, o), m = metal(w, o), x = S.mesh(g, m), R0 = w.stop.map((s) => s * w.wide), R = m.uR.value; x.frustumCulled = false; g.userData.blocks = w.blocks.length;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); depth.onBeforeCompile = (s) => { s.uniforms.uR = m.uR; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${MOVE}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${GO}`); }; x.customDepthMaterial = depth; S.own(depth); m.u.uF.value.set(0, w.len * .13, w.wide, w.sides === 2 ? Math.atan2(w.blocks[0].way[2], w.blocks[0].way[1]) : -10);
  let k0 = -1; const q = { x, w, m, tris: g.attributes.position.count / 3, R: R0.slice(), open(k) { if (k === k0) return q; k0 = k; q.R = radii(w, k); q.R.forEach((r, j) => { R[j] = r - R0[j]; }); if (q.door) { const r = q.R[q.at]; q.door.scale.set(1, Math.max(r, w.wide * .001), Math.max(r, w.wide * .001)); q.door.visible = r > w.wide * .02; } return q; }, glow(v, x0) { m.u.uW.value = v; if (x0 !== undefined) m.u.uF.value.x = x0; return q; },
    // the other sky fills the opening in one plane, in the length `at`. A slot has open ends, so its sky ends where both blocks still have metal
    sky(world, at = Math.floor(w.cuts / 2), p = {}) { q.at = at; const n = w.sides, xm = (w.X[at] + w.X[at + 1]) / 2, [lo, hi] = n === 2 ? ((B) => B.map((b) => { const u = [0, -B[0].way[2], B[0].way[1]], f = half(b.S, [1, 0, 0], xm, 9).find((q) => q.k === 9), e = f?.p.filter((p) => dot(p, b.way) < w.thick * 1e-4).map((p) => dot(p, u)); return e?.length > 1 ? [Math.min(...e), Math.max(...e)] : [0, 0]; }))(w.blocks.filter((b) => b.j === at)).reduce((p, q) => [Math.max(p[0], q[0]), Math.min(p[1], q[1])], [-1e9, 1e9]).map((v) => v * .985 / w.wide) : [0, 0], a = Math.atan2(w.blocks.find((b) => b.j === at)?.way[2] ?? 0, w.blocks.find((b) => b.j === at)?.way[1] ?? 1), i = w.blocks.find((b) => b.j === at)?.i ?? 0, geo = new THREE.BufferGeometry(), C = n === 2 ? [[1, lo], [1, hi], [-1, hi], [-1, lo]].map(([u, v]) => [0, u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)]) : Array.from({ length: n }, (_, j) => wayOf(n, j, a - (i + .5) / n * Math.PI * 2)); 
      const T = []; for (let j = 2; j < C.length; j++) T.push(...C[0], ...C[j - 1], ...C[j]); geo.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); const d = open(S, world, geo, { solid: true, ...p }); S.scene.remove(d); x.add(d); d.position.set((w.X[at] + w.X[at + 1]) / 2, 0, 0); q.door = d; k0 = -1; return q; } };
  return q.open(0).glow(0); }
