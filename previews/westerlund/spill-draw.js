// The people who went out of broken ships, as one picture: at most NEAR figures, the rest as points, cabin things and frozen air. All motion is in the shaders
// from one time value: drift and tumble, nothing else. The page gives rows of spill.js in scene space.
//   const D = new SpillDraw(scene);  D.add(rows);  each picture: D.step(t, cam, height);  D.act(row of the rules, from);  D.clear();  D.free()
import { THREE, SUN } from './stage.js';
export const NEAR = 200, FAR = 2000;
const PUFF = 9, TALL = 4, CUT = 4, THINGS = 400, FROST = 3600, LINES = 300, EVERY = 20;
// colour of the clothes by kind, for a person without a suit; a suit is the same for all who wear one
const TINT = { person: '#66707c', xeno: '#5a7264', cyborg: '#706755', meta: '#6c5a74', body: '#9d998c', machine: '#474c52', tissue: '#5c3f3e' }, SUIT = '#aaa79e', DEAD = .72;
const GLSL = 'attribute vec4 a0,a1,a2,a3,a4;uniform float uT;varying vec3 vC;'
  + 'vec3 turn(vec3 p,vec3 k,float a){return p*cos(a)+cross(k,p)*sin(a)+k*dot(k,p)*(1.-cos(a));}'
  + 'vec3 where(float t){vec3 q=a0.xyz+a1.xyz*(t-a0.w);return a4.w<0.?q:mix(q,a4.xyz,smoothstep(0.,1.,(t-a4.w)/max(1.,a3.w)));}';
const V = new THREE.Vector3(), W = new THREE.Vector3(), C = new THREE.Color(), THREAD = 22; // m: a thread of the Reach that is longer has torn
const box = (P, L, x, y, z, w, h, d, limb) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), a = g.attributes.position.array; for (let i = 0; i < a.length; i += 3) { P.push(a[i] + x, a[i + 1] + y, a[i + 2] + z); L.push(limb); } g.dispose(); };
// a plain figure, 1.85 m, without a face. limb: 1 and -1 are the arms, so they can move
function figure() {
  const P = [], L = [];
  box(P, L, 0, .28, 0, .4, .58, .22, 0); box(P, L, 0, .73, 0, .26, .26, .26, 0); box(P, L, 0, .3, -.17, .3, .42, .14, 0); /* pack */ for (const s of [-1, 1]) { box(P, L, s * .12, -.25, 0, .17, .46, .18, 0); box(P, L, s * .13, -.68, .03, .12, .42, .13, 0); box(P, L, s * .29, .33, 0, .13, .4, .14, s); box(P, L, s * .31, -.04, .02, .1, .36, .11, s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('limb', new THREE.Float32BufferAttribute(L, 1)); g.computeVertexNormals(); return g;
}
const sun = () => ({ uT: { value: 0 }, uH: { value: 900 }, uSun: { value: SUN } });
const solid = (limbs) => new THREE.ShaderMaterial({ uniforms: sun(), vertexShader: GLSL + (limbs ? 'attribute float limb;' : '') + 'uniform vec3 uSun;void main(){float a=uT-a0.w;vec3 p=position,n=normal;'
  + (limbs ? 'if(limb!=0.&&a1.w>0.){float an=limb*(limb>0.?1.2+sin(uT*.6+a2.w)*.4:.3+sin(uT*.4+a2.w*2.)*.12)*a1.w;vec3 o=vec3(limb*.26,.5,0.);p=turn(p-o,vec3(0.,0.,1.),an)+o;n=turn(n,vec3(0.,0.,1.),an);}' : '')
  + 'float r=a2.w+a*length(a2.xyz);vec3 k=normalize(a2.xyz);p=turn(p,k,r);n=turn(n,k,r);if(a<0.)p*=0.;vec3 w=where(uT)+p;vC=a3.rgb*(.14+.86*max(0.,dot(normalize(n),uSun)));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}' });
// far people, and the small light of who lives. size in m, at least `least` points of the picture
const dots = (lamp) => new THREE.ShaderMaterial({ uniforms: sun(), transparent: true, depthWrite: false, vertexShader: GLSL + 'uniform float uH;attribute float fig;varying float vR;void main(){vec4 v=viewMatrix*vec4(where(uT),1.);'
  + (lamp ? 'v.xyz-=normalize(v.xyz)*.6;gl_Position=projectionMatrix*v;/* before the body, else the figure hides it */vC=vec3(.25,.9,.55)*(.7+.3*sin(uT*1.6+a2.w));vR=-1.;gl_PointSize=a1.w>0.&&uT>=a0.w?clamp(uH*.5/max(1.,-v.z),1.5,3.):0.;' : 'gl_Position=projectionMatrix*v;vR=a2.w+uT*length(a2.xyz);vC=mix(a3.rgb,vec3(.62,.57,.5),.6)*(.9+.2*abs(sin(vR)));gl_PointSize=uT>=a0.w&&fig<.5?clamp(uH*1.85/max(1.,-v.z),2.5,4.):0.;') + '}',
  fragmentShader: 'varying vec3 vC;varying float vR;void main(){vec2 p=gl_PointCoord-.5;if(vR<0.){if(length(p)>.5)discard;}else{float c=cos(vR),s=sin(vR);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);if(abs(p.x)>.2||abs(p.y)>.5)discard;}gl_FragColor=vec4(vC,1.);}' });
// frozen air: it slows and fades
const frost = () => new THREE.ShaderMaterial({ uniforms: sun(), transparent: true, depthWrite: false, vertexShader: 'attribute vec4 a0,a1,a2;uniform float uT,uH;varying float vA;void main(){float a=uT-a0.w,k=.35;vec4 v=viewMatrix*vec4(a0.xyz+a2.xyz*max(0.,a)+a1.xyz*(1.-exp(-k*max(0.,a)))/k,1.);gl_Position=projectionMatrix*v;vA=a<0.||a>a1.w?0.:.45*(1.-a/a1.w);gl_PointSize=vA>0.?clamp(uH*(.2+a*.12)/max(1.,-v.z),1.,4.):0.;}',
  fragmentShader: 'varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.75,.82,.9,vA*max(0.,1.-d));}' });
const NAMES = ['a0', 'a1', 'a2', 'a3', 'a4'];
const lists = (g, n, names, instanced) => { const Ctor = instanced ? THREE.InstancedBufferAttribute : THREE.BufferAttribute; for (const k of names) g.setAttribute(k, new Ctor(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); return g; };
export class SpillDraw {
  constructor(scene) {
    this.rows = []; this.ends = []; this.shot = []; this.tick = this.nThing = this.nFrost = this.n = 0; this.dist = new Float64Array(FAR); this.order = []; this.byDist = (a, b) => this.dist[a] - this.dist[b];
    const f = figure(), ig = new THREE.InstancedBufferGeometry(); ig.setAttribute('position', f.attributes.position); ig.setAttribute('normal', f.attributes.normal); ig.setAttribute('limb', f.attributes.limb); lists(ig, NEAR, NAMES, true); ig.instanceCount = 0;
    const tg = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(.5, .35, .2); tg.setIndex(b.index); tg.setAttribute('position', b.attributes.position); tg.setAttribute('normal', b.attributes.normal); lists(tg, THINGS, NAMES, true); tg.instanceCount = 0;
    const dg = lists(new THREE.BufferGeometry(), FAR, NAMES), fg = lists(new THREE.BufferGeometry(), FROST, ['a0', 'a1', 'a2']); dg.setAttribute('fig', new THREE.BufferAttribute(new Float32Array(FAR), 1).setUsage(THREE.DynamicDrawUsage)); for (const g of [dg, fg]) { g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((g === fg ? FROST : FAR) * 3), 3)); g.setDrawRange(0, 0); }
    const line = new THREE.BufferGeometry(); line.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINES * 6), 3).setUsage(THREE.DynamicDrawUsage)); line.setAttribute('color', new THREE.BufferAttribute(new Float32Array(LINES * 6), 3).setUsage(THREE.DynamicDrawUsage)); line.setDrawRange(0, 0);
    this.fig = new THREE.Mesh(ig, solid(true)); this.things = new THREE.Mesh(tg, solid(false)); this.far = new THREE.Points(dg, dots(false)); this.lamps = new THREE.Points(dg, dots(true)) /* the same list as the points: no second copy */; this.frost = new THREE.Points(fg, frost()); this.lines = new THREE.LineSegments(line, new THREE.LineBasicMaterial({ vertexColors: true }));
    this.all = [this.fig, this.things, this.far, this.lamps, this.frost, this.lines]; for (const o of this.all) { o.frustumCulled = false; scene.add(o); }
  }
  // rows of spill.js, p, v and hole in scene space. Each person has one place in the list of points for good, so it goes to the card one time. Past FAR the oldest place is used again
  add(rows) {
    for (const q of rows) { const slot = this.n++ % FAR, r = { ...q, slot, hook: null, pull: -1, secs: 0 }; this.rows[slot] = r; this.far.geometry.attributes.fig.array[slot] = 0; this.fresh = true; this.point(r); this.scatter(r); }
    this.far.geometry.setDrawRange(0, this.rows.length);
  }
  point(q) { const g = this.far.geometry; this.write(g, q.slot, q); this.send(g, NAMES, q.slot, 1); }
  // only the changed part of each list goes to the card
  send(g, names, from, n) { for (const k of names) { const a = g.attributes[k], L = a.updateRanges, l = L[L.length - 1]; if (l && l.start + l.count === from * 4) l.count += n * 4; /* new ones lie one behind the other */ else a.addUpdateRange(from * 4, n * 4); a.needsUpdate = true; } }
  // cabin things and frozen air with each person, from the same hole
  scatter(q) {
    const R = Math.random, t0 = this.nThing % THINGS, f0 = this.nFrost % FROST, put = (g, i, k, x, y, z, w) => g.attributes[k].setXYZW(i, x, y, z, w), tg = this.things.geometry, fg = this.frost.geometry;
    for (let n = 0; n < 2; n++) { const i = this.nThing++ % THINGS; C.set(R() < .3 ? '#8a7a52' : R() < .5 ? '#b9b4a6' : '#4a4f55'); put(tg, i, 'a0', q.p[0], q.p[1], q.p[2], q.t); put(tg, i, 'a1', q.v[0] + (R() - .5) * 6, q.v[1] + (R() - .5) * 6, q.v[2] + (R() - .5) * 6, 0); put(tg, i, 'a2', R() - .5, R() * 2, R() - .5, R() * 6); put(tg, i, 'a3', C.r, C.g, C.b, 1); put(tg, i, 'a4', 0, 0, 0, -1); }
    const w = q.w || [0, 0, 0]; for (let n = 0; n < PUFF; n++) { const i = this.nFrost++ % FROST; put(fg, i, 'a0', q.p[0], q.p[1], q.p[2], q.t + R() * .6); put(fg, i, 'a1', (q.v[0] - w[0]) * 1.6 + (R() - .5) * 7, (q.v[1] - w[1]) * 1.6 + (R() - .5) * 7, (q.v[2] - w[2]) * 1.6 + (R() - .5) * 7, 4 + R() * 5); put(fg, i, 'a2', w[0], w[1], w[2], 0); }
    tg.instanceCount = Math.min(this.nThing, THINGS); fg.setDrawRange(0, Math.min(this.nFrost, FROST)); this.send(tg, NAMES, t0 + 2 > THINGS ? 0 : t0, t0 + 2 > THINGS ? THINGS : 2); this.send(fg, ['a0', 'a1', 'a2'], f0 + PUFF > FROST ? 0 : f0, f0 + PUFF > FROST ? FROST : PUFF);
  }
  // one act of the rules list { who, do: 'pick' | 'take' | 'shoot', t, take }. from [3]: where the collector or the shooter is, in scene space
  act(a, from) {
    const q = this.rows.find((r) => r.id === a.who); if (!q) return; const t1 = a.t + (a.take || 0);
    if (a.do === 'air' && q.hook) { this.where(q, a.t, V); Object.assign(q, { p: V.toArray(), v: [0, 0, 0], t: a.t, hook: null }); this.point(q); } // nobody pulls a dead person in
    if (a.do === 'pick' || a.do === 'take') { Object.assign(q, { hook: from, pull: a.t, secs: a.take, hole: null }); this.point(q); } else { this.ends.push([t1, q]); if (a.do === 'shoot' && from) this.shot.push({ t: t1, from, q }); } this.tick = 0;
  }
  write(g, i, q) {
    const at = g.attributes; C.set(q.suit && q.kind !== 'machine' && q.kind !== 'body' && q.kind !== 'tissue' ? SUIT : TINT[q.kind]); const dim = q.alive ? 1 : DEAD;
    at.a0.setXYZW(i, q.p[0], q.p[1], q.p[2], q.t); at.a1.setXYZW(i, q.v[0], q.v[1], q.v[2], q.alive && q.kind !== 'tissue' ? 1 : 0); at.a2.setXYZW(i, q.spin[0] * q.rate, q.spin[1] * q.rate, q.spin[2] * q.rate, q.phase);
    at.a3.setXYZW(i, C.r * dim, C.g * dim, C.b * dim, q.secs); at.a4.setXYZW(i, ...(q.hook || [0, 0, 0]), q.hook ? q.pull : -1);
  }
  where(q, t, out) { const a = Math.max(0, t - q.t); out.set(q.p[0] + q.v[0] * a, q.p[1] + q.v[1] * a, q.p[2] + q.v[2] * a); if (q.hook) { const x = Math.min(1, Math.max(0, (t - q.pull) / Math.max(1, q.secs))); out.lerp(HOOK.fromArray(q.hook), x * x * (3 - 2 * x)); } return out; }
  // which ones are figures: the nearest of those that are TALL points or more. It runs one time in EVERY pictures. The shader of the points leaves those out
  sort(t, cam, focal) {
    const reach = (focal * 1.85 / TALL) ** 2, R = this.rows, D = this.dist, order = this.order, fg = this.fig.geometry; order.length = 0; for (let i = 0; i < R.length; i++) { D[i] = this.where(R[i], t, V).distanceToSquared(cam.position); if (D[i] < reach) order.push(i); } order.sort(this.byDist);
    const n = Math.min(order.length, NEAR), mark = this.far.geometry.attributes.fig, F = mark.array; F.fill(0, 0, R.length); for (let k = 0; k < n; k++) F[order[k]] = 1; mark.clearUpdateRanges(); if (R.length) { mark.addUpdateRange(0, R.length); mark.needsUpdate = true; } for (let k = 0; k < n; k++) this.write(fg, k, R[order[k]]); fg.instanceCount = n; if (n) { for (const a of NAMES) fg.attributes[a].clearUpdateRanges(); this.send(fg, NAMES, 0, n); }
  }
  // lines: who holds on to the wreck (it parts after CUT seconds), the threads between the people of the Reach, a collector's line and a shot
  threads(t) {
    const at = this.lines.geometry.attributes, P = at.position, K = at.color; let n = 0, last = null;
    const line = (x, y, z, to, col) => { if (n >= LINES) return; P.setXYZ(n * 2, x, y, z); P.setXYZ(n * 2 + 1, to.x, to.y, to.z); K.setXYZ(n * 2, col.r, col.g, col.b); K.setXYZ(n * 2 + 1, col.r, col.g, col.b); n++; };
    for (const q of this.rows) { if (t < q.t) continue; const s = t - q.t;
      if (q.hole && s < CUT) line(q.hole[0] + q.v[0] * s, q.hole[1] + q.v[1] * s, q.hole[2] + q.v[2] * s, this.where(q, t, V), ROPE);
      if (q.kind === 'tissue') { if (last && last.g === q.g && last.ship === q.ship) { this.where(last, t, W); this.where(q, t, V); if (V.distanceToSquared(W) < THREAD * THREAD) line(W.x, W.y, W.z, V, REACH); } last = q; }
      if (q.hook && t > q.pull) line(q.hook[0], q.hook[1], q.hook[2], this.where(q, t, V), q.kind === 'tissue' ? REACH : ROPE); }
    for (const x of this.shot) if (t >= x.t - .25 && t <= x.t) line(x.from[0], x.from[1], x.from[2], this.where(x.q, t, V), SHOT);
    this.lines.geometry.setDrawRange(0, n * 2); if (n) for (const a of [P, K]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 6); a.needsUpdate = true; }
  }
  // t: the sim second of the picture. height: of the picture in points
  step(t, cam, height = 900) {
    for (const o of this.all) { const u = o.material.uniforms; if (u) { u.uT.value = t; u.uH.value = height / (2 * Math.tan(cam.fov * Math.PI / 360)); } o.visible = this.warming || this.rows.length > 0; }
    if (!this.rows.length) return; for (let i = this.ends.length - 1; i >= 0; i--) if (t >= this.ends[i][0]) { const q = this.ends[i][1]; q.alive = false; this.point(q); this.ends.splice(i, 1); this.tick = 0; } if (this.tick++ % EVERY === 0 || this.fresh && this.tick % 4 === 0) this.fresh = false, this.sort(t, cam, height / (2 * Math.tan(cam.fov * Math.PI / 360))); this.threads(t);
  }
  clear() { this.ends.length = this.shot.length = 0; this.rows.length = 0; this.tick = this.nThing = this.nFrost = this.n = 0; this.things.geometry.instanceCount = this.fig.geometry.instanceCount = 0; for (const o of [this.far, this.frost, this.lines]) o.geometry.setDrawRange(0, 0); for (const o of this.all) o.visible = false; }
  free() { for (const o of this.all) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } /* the lamps share a list: a second dispose does nothing */ }
}
const HOOK = new THREE.Vector3(), ROPE = new THREE.Color('#8d939a'), REACH = new THREE.Color('#7e4a44'), SHOT = new THREE.Color('#ffd9a0');
