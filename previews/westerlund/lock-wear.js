// What the fight leaves on a ship. No bar tells the state of a hull (the Maintainer, 2026-12-28), so the hull has to: burnt places of its own, soot that spreads as it weakens, points that are shot off, and a ship that breaks in two when it dies.
//   const w = new Wear(A, scene)   once for each ship, after clear()   w.soot = 0 … 1   w.cut(i, n, d)   the hull is gone where dot(place, n) > d   w.age(dt)   w.piece(i) → a Group: the part that cut i took off   w.mend()   w.free()
// Ships of one kind share one skin (yard.js). Here each gets its own numbers for hits and cuts and keeps the shared program, so it costs no new shader and the picture stays as fast.
import { THREE } from './fx-core.js'; import { INSIDE, PAINTED, insideOf } from './lock-inside.js'; import { FLAT, dented } from './lock-solid.js';
export const CUTS = 4, FAR = 1e9; // 0 … 2: points that were shot off, 3: the break
export const HEAD = `float rag(vec3 v){return texture(uN,v/uP*.046+.42).r*1.25+(texture(uN,v/uP*.225).r-.5)*.4;}uniform vec4 uCut[${CUTS}];uniform float uJag[${CUTS}],uCold[${CUTS}],uCuts,uSoot,uGlow;float gCut,gCold;void cuts(vec3 v,float n){gCut=-1e9;gCold=9.;for(int i=0;i<${CUTS};i++){if(uCut[i].w>1e8)continue;float x=dot(v,uCut[i].xyz)-uCut[i].w+(n-.5)*uP*uJag[i];if(x>gCut){gCut=x;gCold=uCold[i];}}}\n`;
// how far the place v is outside of the cuts, for the inside of the ship: the same sums as in cuts(). l: which copy of the noise
export const CUT_AT = `float cutAt(vec3 v,float l){float n=textureLod(uN,v/uP*.046+.42,max(0.,l-5.)).r*1.25+(textureLod(uN,v/uP*.225,max(0.,l-3.)).r-.5)*.4,m=-1e9;for(int i=0;i<${CUTS};i++){if(uCut[i].w>1e8)continue;m=max(m,dot(v,uCut[i].xyz)-uCut[i].w+(n-.5)*uP*uJag[i]);}return m;}\n`;
const RAG = 'rag(vO)' /* one text for both shaders: else the depth and the hull would end at different places */, GONE = `if(uCuts>0.){cuts(vO,${RAG});if(gCut>0.)discard;}`;
// the edge of a cut glows and cools, and soot lies behind it. Soot over the whole hull: in patches, so that the form stays
const BURNT = `if(uCuts>0.){float e=-gCut/uGlow /* a small ship glows near the cut only, and not all over */;gA*=mix(.16,1.,smoothstep(.2,5.,e));gE*=smoothstep(.5,4.,e);gR=mix(.8,gR,smoothstep(.5,4.,e));gH+=(vec3(3.4,1.15,.28)*exp(-e*2.6)+vec3(1.5,.22,.04)*exp(-e*1.1))*(exp(-gCold*.32)*1.1+.10)*(.5+fbm(vO/uP*3.1));}
if(uSoot>0.){float s=smoothstep(.92-uSoot*.62,1.12-uSoot*.5,fbm(vO/uP*.23+9.)+.35*(fbm(vO/uP*1.3)-.5));gA*=mix(vec3(1.),vec3(.12,.105,.1),s);gR=mix(gR,.88,s);gM*=1.-.75*s;gE*=1.-.95*s;float g=smoothstep(.55,.95,s)*smoothstep(.62,.8,fbm(vO/uP*2.3+3.))*uSoot;gH+=vec3(1.7,.38,.07)*g*(.55+.45*sin(uTime*5.+fbm(vO/uP*.4)*40.));}`;
const V4 = () => new THREE.Vector4(0, 0, 0, FAR);
const cutsOf = () => ({ uCut: { value: Array.from({ length: CUTS }, V4) }, uJag: { value: new Array(CUTS).fill(5) }, uCold: { value: new Array(CUTS).fill(9) }, uCuts: { value: 0 }, uSoot: { value: 0 } });
const must = (t, a) => { if (!t.includes(a)) throw Error(`lock-wear: the hull shader has changed, "${a}" is not there`); return a; };
// a copy of a hull skin with its own numbers
function copy(m, mine) {
  const data = m.userData; m.userData = {}; const c = m.clone(); m.userData = data; c.defines = { ...m.defines }; const u = { ...data.u, ...mine }, was = m.onBeforeCompile, key = m.customProgramCacheKey(); c.userData = { ...data, u };
  c.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, u); const f = dented(s.fragmentShader), at = f.indexOf(must(f, 'hull();diffuseColor')), head = must(f, 'vec3 gA;float gR'); let line = f.lastIndexOf('if(uHit[0].w>0.&&torn(', at); if (line < 0 || at - line > 200) line = at; const tear = f.slice(line, at).match(/<([\d.]+)\)discard/)?.[1], open = tear && f.includes('float torn('); s.fragmentShader = (f.slice(0, line) + GONE + f.slice(line, at) + 'hull();' + BURNT + (open ? PAINTED : '') + f.slice(at + 7)).replace(head, HEAD + (open ? CUT_AT + INSIDE.replace('TEAR', tear) : '') + head); }; c.customProgramCacheKey = () => `${key}-wear`;
  const F = data.first; if (F) { const vo = F.vertexShader.includes('vO=position'); c.userData.first = new THREE.ShaderMaterial({ uniforms: { ...F.uniforms, uHit: { value: null }, ...mine }, vertexShader: F.vertexShader, fragmentShader: vo ? dented(F.fragmentShader).replace(/float fbm\(vec3 p\)\{[^}]*\}/, 'float fbm(vec3 p){return texture(uN,p/12.).r+.055;}') /* the noise of the hull: both end at the same edge */.replace('void main(){', `${HEAD}void main(){${GONE}`) : F.fragmentShader, colorWrite: false, side: F.side, polygonOffset: F.polygonOffset, polygonOffsetFactor: F.polygonOffsetFactor, polygonOffsetUnits: F.polygonOffsetUnits }); } return c;
}
export class Wear {
  constructor(A, scene) {
    this.A = A; this.scene = scene; this.made = new Map(); this.pieces = []; this.u = { ...cutsOf(), uHit: { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uAge: { value: new Float32Array(16) }, uOut: { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, 1, 0, FLAT)) }, ...insideOf(A) }; this.put(A.g, this.u, this.made); if (A.mat) A.mat = { ...A.mat, uHit: this.u.uHit, uAge: this.u.uAge };
  }
  // every skin of the ship that can burn, and the one that draws its depth first
  put(G, mine, made) { const l = []; G.traverse((o) => { const m = o.material; if (m?.userData?.u?.uHit && !made.has(m)) { const c = copy(m, mine); made.set(m, c); if (m.userData.first) made.set(m.userData.first, c.userData.first); } if (m) l.push(o); }); for (const o of l) if (made.has(o.material)) { o.userData.was ??= o.material; o.material = made.get(o.material); } }
  set soot(x) { this.u.uSoot.value = x; for (const p of this.pieces) p.u.uSoot.value = x; } get soot() { return this.u.uSoot.value; }
  // jag: how ragged, in plates
  cut(i, n, d, jag = 5) { this.u.uCut.value[i].set(n.x, n.y, n.z, d); this.u.uJag.value[i] = jag; this.u.uCold.value[i] = 0; this.u.uCuts.value = 1; }
  has(i) { return this.u.uCut.value[i].w < FAR / 2; }
  // the pieces that fly off and the cut edges get colder. eat: metres that the fire takes from both sides of the break in this step
  age(dt, eat = 0) { for (const u of [this.u, ...this.pieces.map((p) => p.u)]) { u.uCold.value = u.uCold.value.map((x) => x + dt); if (eat) u.uCut.value[3].w -= eat; } }
  // the other side of cut i: the same places of the hull, with the cut turned round
  piece(i) {
    const { A } = this, u = { ...cutsOf(), uHit: this.u.uHit, uAge: this.u.uAge, uOut: this.u.uOut, uBox: this.u.uBox, uBl: this.u.uBl, uBs: this.u.uBs, uBc: this.u.uBc, uGlow: this.u.uGlow, uMod: this.u.uMod, uKind: this.u.uKind, uRoom: this.u.uRoom, uPix: this.u.uPix, uDeep: this.u.uDeep, uDead: this.u.uDead, uEye: { value: new THREE.Vector3() } }, G = new THREE.Group(), inv = new THREE.Matrix4(); u.uCut.value.forEach((q, j) => q.copy(this.u.uCut.value[j])); u.uJag.value = [...this.u.uJag.value]; u.uCold.value = [...this.u.uCold.value]; u.uCut.value[i].multiplyScalar(-1); u.uJag.value[i] *= -1; u.uCuts.value = 1; u.uSoot.value = this.soot; const made = new Map(); A.g.updateMatrixWorld(true); inv.copy(A.g.matrixWorld).invert();
    const seen = (o) => { for (let q = o; q && q !== A.g; q = q.parent) if (!q.visible) return false; return true; }; A.g.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.userData.was || !seen(o)) return; const w = o.userData.was, base = w.userData?.u ? w : null; let m; if (base) { m = made.get(w); if (!m) { m = copy(w, u); made.set(w, m); if (w.userData.first) made.set(w.userData.first, m.userData.first); } } else m = made.get(w); if (!m) return; const c = new THREE.Mesh(o.geometry, m); c.matrixAutoUpdate = false; c.matrix.multiplyMatrices(inv, o.matrixWorld); c.renderOrder = o.renderOrder; c.frustumCulled = false; c.receiveShadow = true; G.add(c); });
    const p = { G, u, i, made, free: () => { G.removeFromParent(); for (const m of made.values()) m.dispose(); this.pieces = this.pieces.filter((x) => x !== p); } }; this.scene.add(G); this.pieces.push(p); return p;
  }
  // from where it is seen: the inside behind a hole hangs on it. pix: metres in one point of the screen, one metre away
  eye(at, pix) { this.outs(); this.u.uPix.value = pix; this.A.g.worldToLocal(this.u.uEye.value.copy(at)); for (const p of this.pieces) p.G.worldToLocal(p.u.uEye.value.copy(at)); }
  // the way out of the hull at each wound: where the shot met it, else from the form of the ship. A wound in its middle opens upward
  outs() { const b = this.A.box, l = this.A.hits || []; this.u.uHit.value.forEach((h, i) => { if (h.w <= 0) return; const o = this.u.uOut.value[i], n = l[i]?.[0] && Math.abs(l[i][0].x - h.x) < .01 && l[i].n; if (n) { o.set(n.x, n.y, n.z, FLAT); return; } let x = 2 * h.x / (b.max.x - b.min.x), y = 2 * h.y / (b.max.y - b.min.y), z = 2 * h.z / (b.max.z - b.min.z); if (Math.hypot(x, y, z) < .2) { x = z = 0; y = 1; } x /= b.max.x - b.min.x; y /= b.max.y - b.min.y; z /= b.max.z - b.min.z; const q = Math.hypot(x, y, z) || 1; o.set(x / q, y / q, z / q, FLAT); }); }
  set deep(x) { this.u.uDeep.value = x ? 1 : 0; }
  set dead(x) { this.u.uDead.value = x; } get dead() { return this.u.uDead.value; }
  mend() { this.u.uDead.value = 0; for (const p of [...this.pieces]) p.free(); this.u.uCut.value.forEach((q) => q.set(0, 0, 0, FAR)); this.u.uCuts.value = 0; this.u.uSoot.value = 0; this.u.uHit.value.forEach((q) => q.set(0, 0, 0, 0)); }
  free() { this.mend(); this.A.g.traverse((o) => { if (o.userData.was) { o.material = o.userData.was; delete o.userData.was; } }); for (const m of this.made.values()) m.dispose(); }
  dispose() { this.free(); }
}
