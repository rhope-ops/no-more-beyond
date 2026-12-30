// Shared base of the effects (fx-*.js): one clock, the colour of heat, sparks, ice and glare in one draw call, torn plates, and a small pool of lamps.
// All motion follows from the time of birth. The page writes only new things; the graphics card moves them. So a film can jump, stop and run slowly.
import { THREE } from './stage.js';
import { volume, NOISE } from './show-sky-kit.js';
import { Solids, LIMITS, leg } from './fx-bounce.js';
import { bounced, touches } from './sound-fight.js';
import { FRONT, load } from './blast.js';
import { Lists, shows, fineness } from './fx-pieces.js';
export { THREE, volume, NOISE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- chance with a seed: the same film gives the same picture each time
const SEED = new Int32Array([1]); /* a list, because a variable with such a large number makes new memory at each change */ export const seedFx = (s) => { SEED[0] = s | 0 || 1; };
export const rn = () => { const seed = SEED[0] = SEED[0] + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const ball = (o) => { const a = rn() * 6.2832, z = rn() * 2 - 1, s = Math.sqrt(1 - z * z); return o.set(Math.cos(a) * s, z, Math.sin(a) * s); };

// ---------- the light of a hot body, in linear light with no upper limit. T: thousands of kelvin. The hue is that of a real black body (Wien); the range is pressed together, as film does it
// one number for slow graphics cards, .5 to 1: fewer steps through gas, and a smaller picture for it. The page can change it at any time: LEVEL.value = .7
export const LEVEL = { value: 1, lite: false, samples: 4 }; // samples: the most for each point of the picture. 0: the edges are smoothed after the picture (fx-pane.js), which costs a small part of it // lite: a weak computer. Fewer points for each pixel in the pictures behind a glass
// Fire must not cost frames. Each picture tells this how long it took. The calm frame time is the measure: when pictures with fire take a quarter longer than that, the gas is drawn in fewer steps (1, .75, .5). It goes back up only when the fire is out
export class Ease {
  constructor() { this.value = 1; this.calm = 16.7; this.t = []; this.last = 0; this.out = 0; }
  step(now, busy) { if (this.off) return; /* another governor has the gas now (show.js) */ const d = now - this.last; this.last = now; if (!(d > 1 && d < 250)) return; const l = this.t; if (busy !== this.was) { this.was = busy; l.length = 0; } l.push(d); if (!busy && this.value < 1 && (this.out += d) > 900) { this.value = 1; l.length = 0; } if (busy) this.out = 0; if (l.length < 14) return; const m = l.sort((a, b) => a - b)[7]; l.length = 0;
    if (!busy) this.calm = this.value < 1 ? this.calm : m; else if (m > this.calm * 1.25 && this.value > .5) this.value -= .25; }
}
export const EASE = new Ease(), quality = { get value() { return Math.max(.5, Math.min(1, LEVEL.value * EASE.value)); } };
export const HEAT = `vec3 heat(float T){float q=1./max(T,.35);return exp(9.6*(.5556-q))*vec3(1.,exp(-3.05*(q-.154)),exp(-7.35*(q-.154)))*1.6;}
`;
export const heat = (T, o = V()) => { const q = 1 / Math.max(T, .35), k = 1.6 * Math.exp(9.6 * (.5556 - q)); return o.set(k, k * Math.exp(-3.05 * (q - .154)), k * Math.exp(-7.35 * (q - .154))); };
export const SAFE = 'if(!(dot(abs(gl_FragColor),vec4(1.))<1e5))gl_FragColor=vec4(0.);gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(60.));';
export const OVER = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

// a ring of instances: the oldest one makes room. Only what is new goes to the graphics card
export class Ring {
  constructor(geo, max, names) { this.g = geo; this.max = max; this.n = 0; this.from = 0; this.dirty = 0; this.old = []; this.a = {}; for (const [k, n] of Object.entries(names)) geo.setAttribute(k, this.a[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage)); geo.instanceCount = 0; this.list = Object.values(this.a); }
  next() { this.dirty++; return this.n++ % this.max; }
  touch(i) { this.old.push(i); } // an instance that is on the card already has a new end (iL)
  send() { if (!this.dirty && !this.old.length) return; const { max, list } = this, d = Math.min(this.dirty, max), b = this.n - d; for (const a of list) { const z = a.itemSize; a.clearUpdateRanges(); const s = b % max, l = Math.min(d, max - s); if (l) a.addUpdateRange(s * z, l * z); if (l < d) a.addUpdateRange(0, (d - l) * z); if (a === this.a.iL) for (const i of this.old) a.addUpdateRange(i * z, z); if (this.dirty || a === this.a.iL) a.needsUpdate = true; } this.old.length = 0; this.g.instanceCount = Math.min(this.n, max); this.dirty = 0; }
  clear() { this.n = this.dirty = this.old.length = 0; this.g.instanceCount = 0; }
}

// ---------- sparks (0), ice in the sun (1), glare (2). One draw call, 2 triangles each
const MOTE = `attribute vec4 iP,iV,iC,iS;uniform float uW,uPx;uniform vec3 uSun;varying vec4 vC;varying vec3 vU;${HEAT}
void main(){float a=uW-iP.w,t=a/iV.w;vU=vec3(position.xy,iC.w);vC=vec4(0.);gl_Position=vec4(0.,0.,9.,1.);if(a<0.||t>1.||iV.w<=0.)return;float dr=iS.y;vec3 p=iP.xyz+iV.xyz*(dr>0.?(1.-exp(-dr*a))/dr:a);vec4 q=viewMatrix*vec4(p,1.);if(q.z>-.05)return;float px=-q.z*uPx,s=iS.x;vec2 ax=vec2(1.,0.);float l=1.;
if(iC.w<.5){vec3 v=(viewMatrix*vec4(iV.xyz*(dr>0.?exp(-dr*a):1.),0.)).xyz;vec2 e=v.xy-q.xy/q.z*v.z;float m=length(e);ax=m>1e-4?e/m:ax;s*=1.-.5*t;float w=max(s,px*.8);float T=iC.x*(1.-.62*t);vC=vec4(heat(T)*(s/w)*iC.y*smoothstep(1.,.8,t),0.);l=max(w,min(m*iS.z,w*40.))/w;s=w;}
else if(iC.w<1.5){float w=max(s,px*.75),tw=sin(a*iS.z*6.+iS.w*40.)*.5+.5;vC=vec4(vec3(.8,.9,1.)*iC.x*(.05+3.2*pow(tw,14.))*min(1.,s*s/(w*w)*3.)*smoothstep(0.,.05,t)*(1.-t),0.);s=w;}
else{float f=exp(-a*iS.z);vC=vec4(iC.xyz*f,0.);s*=.55+.45*f;}
q.xy+=(ax*position.x*l+vec2(-ax.y,ax.x)*position.y)*s;gl_Position=projectionMatrix*q;if(iC.w>1.5)gl_Position.z-=.0*gl_Position.w;}`;
const MOTE_F = `varying vec4 vC;varying vec3 vU;void main(){float d=length(vU.xy),a;if(vU.z<.5){a=pow(max(0.,1.-abs(vU.y)),1.5)*smoothstep(1.,.2,abs(vU.x))*(.35+.65*smoothstep(-1.,.8,vU.x))*1.5;}else if(vU.z<1.5)a=smoothstep(1.,.1,d);
else{if(d>1.)discard;float n=atan(vU.y,vU.x);a=exp(-d*d*900.)*14.+exp(-d*16.)*1.1+.085*exp(-d*4.)*(1.-d);a+=(.5*exp(-d*9.)+.05*exp(-d*3.5)*(1.-d))*pow(abs(cos(n*3.+.35)),70.)*1.6;}gl_FragColor=vec4(vC.rgb*a,0.);${SAFE}}`;
export class Motes {
  constructor(scene, max = 3200) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.r = new Ring(g, max, { iP: 4, iV: 4, iC: 4, iS: 4 }); this.u = { uW: { value: 0 }, uPx: { value: .001 }, uSun: { value: V(0, 1, 0) } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...OVER, uniforms: this.u, vertexShader: MOTE, fragmentShader: MOTE_F })); this.m.frustumCulled = false; this.m.renderOrder = 9; scene.add(this.m); const z = new THREE.Vector2(); this.m.onBeforeRender = (r, s, c) => { const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(z).y; this.u.uPx.value = 2 / (c.projectionMatrix.elements[5] * h); };
  }
  put(k, x, y, z, vx, vy, vz, life, late, a, b, c, size, drag, z2, sd) { const i = this.r.next(), A = this.r.a; A.iP.setXYZW(i, x, y, z, this.u.uW.value + late); A.iV.setXYZW(i, vx, vy, vz, life); A.iC.setXYZW(i, a, b, c, k); A.iS.setXYZW(i, size, drag, z2, sd); }
  // T: heat at birth (thousands of kelvin). len: how long the trail is, in seconds of flight
  spark(x, y, z, vx, vy, vz, life, size, T = 2.4, gain = 2, late = 0, len = .035) { this.put(0, x, y, z, vx, vy, vz, life, late, T, gain, 0, size, 0, len, 0); }
  // n sparks from one place, written straight into the lists: put() for each would make 200 bytes of new memory for each spark. d: direction or null, by wide off it. The order of the calls to rn() is part of the look of each film
  fan(p, d, n, v, wide, size, life, T, gain, late, vel) { const { iP, iV, iC, iS } = this.r.a, P = iP.array, F = iV.array, C = iC.array, S = iS.array, w = this.u.uW.value, dx = d ? d.x : 0, dy = d ? d.y : 0, dz = d ? d.z : 0, ux = vel ? vel.x : 0, uy = vel ? vel.y : 0, uz = vel ? vel.z : 0, px = p.x, py = p.y, pz = p.z;
    for (let i = 0; i < n; i++) { const a = rn() * 6.2832, h = rn() * 2 - 1, q = Math.sqrt(1 - h * h); let x = Math.cos(a) * q * wide + dx, y = h * wide + dy, z = Math.sin(a) * q * wide + dz; const s = v * (.12 + .88 * rn() ** 2.2) / (Math.sqrt(x * x + y * y + z * z) || 1), j = this.r.next() * 4; P[j] = px; P[j + 1] = py; P[j + 2] = pz; F[j] = x * s + ux; F[j + 1] = y * s + uy; F[j + 2] = z * s + uz; F[j + 3] = life * (.25 + rn() * .75); S[j] = size * (.35 + 1.2 * rn() ** 3); S[j + 1] = 0; C[j] = T * (.72 + rn() * .43); C[j + 1] = gain; C[j + 2] = C[j + 3] = 0; P[j + 3] = w + late * rn(); S[j + 2] = .012 + .04 * rn(); S[j + 3] = 0; } }
  ice(x, y, z, vx, vy, vz, life, size, gain = 1, late = 0, drag = 0) { this.put(1, x, y, z, vx, vy, vz, life, late, gain, 0, 0, size, drag, .25 + rn() * 1.3, rn()); }
  // fall: how fast the glare dies, per second
  glare(p, size, r, g, b, fall = 9, life = 1.2) { this.put(2, p.x, p.y, p.z, 0, 0, 0, life, 0, r, g, b, size, 0, fall, 0); }
  free() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}

// many small things of one form: the ring of their instances (r) stays on the page, and the card gets only those that show now (fx-pieces.js). geos: one for each fineness. names: { attribute: numbers }
export class Pieces {
  constructor(scene, geos, mat, max, names) { let w = 0; this.put = Object.entries(names).map(([k, n]) => [k, n, (w += n) - n]); this.wide = w; this.r = new Ring({ setAttribute() {} }, max, names); this.L = new Lists(max, geos.length); this.ms = geos.map((geo) => { const b = new THREE.InstancedInterleavedBuffer(new Float32Array(max * w), w).setUsage(THREE.DynamicDrawUsage); for (const [k, n, o] of this.put) geo.setAttribute(k, new THREE.InterleavedBufferAttribute(b, n, o)); geo.instanceCount = 0; const m = new THREE.Mesh(geo, mat); m.userData.b = b; m.frustumCulled = m.visible = false; scene.add(m); return m; }); this.fresh = new Uint8Array(max); }
  // to(i, was): the list of instance i for this picture, -1: it does not show
  send(to) {
    const { r, L, ms, fresh, wide: w } = this, n = Math.min(r.n, r.max); for (let i = r.n - Math.min(r.dirty, r.max); i < r.n; i++) fresh[i % r.max] = 1; for (const i of r.old) fresh[i] = 1; r.dirty = r.old.length = 0; const all = ms.length < 2; this.turn = (this.turn || 0) + 1; for (let i = 0; i < n; i++) { if (!all && !fresh[i] && (i + this.turn) & 3) continue; /* in a battle each one is looked at in every fourth picture: the shader hides it to the exact time */ L.put(i, to(i, L.at[i]), fresh[i] === 1); fresh[i] = 0; }
    ms.forEach((m, k) => { const l = L.take(k), b = m.userData.b, A = b.array, ids = L.ids[k]; m.geometry.instanceCount = L.n[k]; m.visible = L.n[k] > 0; if (!l.length) return; for (const [q, z, o] of this.put) { const from = r.a[q].array; for (const s of l) { const i = ids[s] * z, j = s * w + o; for (let c = 0; c < z; c++) A[j + c] = from[i + c]; } }
      /* three.js forgets the ranges when it has sent them. Without a picture since the last step they are still there */ if (b.updateRanges.length > 60) { b.clearUpdateRanges(); b.addUpdateRange(0, A.length); } else if (l.length > 12) b.addUpdateRange(l[0] * w, (l.at(-1) - l[0] + 1) * w); else for (const s of l) b.addUpdateRange(s * w, w); b.needsUpdate = true; }); }
  clear() { this.r.clear(); this.L.clear(); this.fresh.fill(0); for (const m of this.ms) { m.geometry.instanceCount = 0; m.visible = false; } }
  free() { for (const m of this.ms) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}
const METAL = { iP: 4, iV: 4, iS: 4, iX: 4, iL: 3 };
// ---------- torn metal: a bent plate with a ragged edge, a broken frame, a bundle of pipes. Three draw calls. Real materials: the sun, the sky and the lamps light them
const weld = (L) => { const P = [], E = []; for (const [g, e] of L) { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); E.push(e(p.getX(i), p.getY(i), p.getZ(i))); } g.dispose(); if (q !== g) q.dispose(); } const o = new THREE.InstancedBufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('edge', new THREE.Float32BufferAttribute(E, 1)); o.computeVertexNormals(); return o; };
// light: a third of the triangles, for many small pieces. 2: 5 to 20 triangles, for pieces of some points of the picture
const star = (n, rx, rz) => { const g = new THREE.BufferGeometry(), P = []; for (let i = 0; i < n; i++) { const c = (k) => { const a = k % n / n * 6.2832, r = .7 + .3 * Math.abs(Math.sin(k % n * 2.4 + 1.1)); return [Math.cos(a) * r * rx, .28 * (Math.cos(a) * r) ** 2, Math.sin(a) * r * rz]; }; P.push(0, 0, 0, ...c(i + 1), ...c(i)); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g; };
// a bar as two flat bands that cross
const strip = (a, b, w) => { const A = V(...a), B = V(...b), d = B.clone().sub(A).normalize(), P = []; for (const n of [V(0, 1, 0), V(0, 0, 1)]) { const s = n.addScaledVector(d, -n.dot(d)).normalize().multiplyScalar(w * .55), q = [A.clone().sub(s), B.clone().sub(s), B.clone().add(s), A.clone().add(s)]; for (const i of [0, 1, 2, 0, 2, 3]) P.push(...q[i].toArray()); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g; };
export function plateGeo(light) { if (light === 2) return weld([[star(5, 1, .72), (x, y, z) => Math.min(1, Math.hypot(x, z / .72))]]); const N = light ? 7 : 11, P = [], at = (i, k, y) => { const a = i / N * 6.2832, r = k * (.62 + .38 * Math.abs(Math.sin(i * 2.4 + 1.1)) + .18 * Math.sin(i * 5.3)), x = Math.cos(a) * r, z = Math.sin(a) * r * .72; return [x, y + x * x * .30 - .22 * z * Math.abs(z) + .1 * Math.sin(x * 5), z]; }; const E = [];
  for (let i = 0; i < N; i++) for (const y of [.018, -.018]) { const a = at(i, 1, y), b = at(i + 1, 1, y), c = at(i, .55, y), d = at(i + 1, .55, y), o = [0, y, 0], f = y > 0 ? [[o, 0], [d, 0], [c, 0], [c, 0], [d, 0], [a, 1], [a, 1], [d, 0], [b, 1]] : [[o, 0], [c, 0], [d, 0], [c, 0], [a, 1], [d, 0], [a, 1], [b, 1], [d, 0]]; for (const [p, e] of f) { P.push(...p); E.push(e); } if (y > 0) { const a2 = at(i, 1, -y), b2 = at(i + 1, 1, -y); for (const p of [a, b, a2, a2, b, b2]) { P.push(...p); E.push(1); } } }
  const rib = new THREE.BoxGeometry(1.25, .1, .05, light ? 1 : 4, 1, 1), p = rib.attributes.position; rib.translate(0, -.06, .12); for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + p.getX(i) ** 2 * .3); const r = rib.toNonIndexed(); for (let i = 0; i < r.attributes.position.count; i++) { P.push(r.attributes.position.getX(i), r.attributes.position.getY(i), r.attributes.position.getZ(i)); E.push(Math.abs(r.attributes.position.getX(i)) > .5 ? 1 : 0); } rib.dispose(); r.dispose();
  const o = new THREE.InstancedBufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('edge', new THREE.Float32BufferAttribute(E, 1)); o.computeVertexNormals(); return o; }
export function frameGeo(light) { const L = [], bar = (x0, y0, z0, x1, y1, z1, w) => { if (light === 2) { L.push([strip([x0, y0, z0], [x1, y1, z1], w), (x) => Math.max(0, Math.abs(x) - .7) * 3]); return; } const a = V(x0, y0, z0), b = V(x1, y1, z1), l = a.distanceTo(b), g = new THREE.BoxGeometry(l, w, w * .6, light ? 1 : 2, 1, 1); g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), b.sub(a).normalize()), V(1, 1, 1))); L.push([g, (x) => Math.max(0, Math.abs(x) - .7) * 3]); };
  bar(-1, .22, 0, .9, .27, .05, .07); bar(-.8, -.25, .02, 1, -.2, 0, .07); bar(-.7, -.24, 0, -.2, .24, .02, .045); bar(-.2, .24, .02, .3, -.22, 0, .045); bar(.3, -.22, 0, .75, .26, .04, .045); if (!light) bar(-.75, .22, 0, -.95, -.1, .2, .045); return weld(L); }
export function pipeGeo(light) { const L = []; if (light === 2) { for (const [a, b, c] of [[[-1, 0, 0], [0, -.08, .02], [.7, .02, .28]], [[-.8, .15, .12], [0, .03, -.06], [.45, .08, -.28]]]) for (const [p, q] of [[a, b], [b, c]]) L.push([strip(p, q, .075), (x) => Math.max(0, x - .35) * 2.4]); return weld(L); } for (let k = 0; k < (light ? 2 : 4); k++) { const c = new THREE.CatmullRomCurve3([V(-1 + k * .1, k * .07, k * .06), V(-.4, .1 * k - .1, .1), V(.2, -.12 + .06 * k, -.05 * k), V(.7 - k * .12, .25 * Math.sin(k * 2.1), .3 * Math.cos(k * 1.7))]); L.push([new THREE.TubeGeometry(c, light ? 5 : 10, .03 + .012 * (k % 2), light ? 3 : 5), (x) => Math.max(0, x - .35) * 2.4]); } return weld(L); }
// how large the flash of a hit starts. The cloud grows to about four times that, so on a ship under 60 m it starts smaller: it then does not hide the ship
export const flashOf = (r, len) => (len < 60 ? Math.min(r, len * .22) : r);
export class Scrap {
  constructor(scene, max = 90, color = '#7b7f82') {
    this.solids = new Solids(); // what the pieces bounce off
    this.u = { uW: { value: 0 } }; this.mat = new THREE.MeshStandardMaterial({ color, roughness: .52, metalness: .75, side: THREE.DoubleSide, envMapIntensity: 2.2 }); this.mat.customProgramCacheKey = () => 'fx-scrap';
    this.mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u, { uN: { value: volume() } }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 iP,iV,iS,iX;attribute vec3 iL;attribute float edge;uniform float uW;varying vec4 vH;varying vec3 vQ;vec3 tw(vec3 v){float a=iX.w*(uW-iP.w)+iS.w*9.+iL.z;float c=cos(a),n=sin(a);return v*c+cross(iX.xyz,v)*n+iX.xyz*dot(iX.xyz,v)*(1.-c);}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=tw(normal/vec3(1.,iS.y,1.));').replace('#include <begin_vertex>', 'float age=uW-iP.w,old=age+iL.y;vQ=position+iS.w*7.;vH=vec4(edge,old,iS.z,step(0.,age)*step(age,iL.x)*step(old,iV.w));vec3 transformed=iP.xyz+iV.xyz*age+tw(position*vec3(1.,iS.y,1.)*iS.x*smoothstep(iV.w,iV.w*.8,old))*vH.w;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vH;varying vec3 vQ;${NOISE}${HEAT}`).replace('#include <color_fragment>', 'if(vH.w<.5)discard;float nq=fbm(vQ*2.6),nr=T(vQ*.9).a;if(vH.x+(T(vQ*1.5).a-.6)*2.4>1.02)discard;float soot=smoothstep(.62,.3,nq);diffuseColor.rgb*=mix(1.,.16,soot)*(.7+.6*nr);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+.4*soot-.3*(nr-.5),.2,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-.7*soot);')
        .replace('#include <emissivemap_fragment>', 'float Tq=vH.z*exp(-vH.y*.32)*(.42+.62*smoothstep(0.,1.,vH.x+(nq-.5)*.9));totalEmissiveRadiance+=heat(Tq)*1.5*smoothstep(.72,1.,Tq);'); };
    this.scene = scene; this.max = max; this.many = max > 200; /* a battle: far pieces are drawn with fewer triangles. A film has some dozens, near the eye */ this.glass = null; /* set for the pieces of one hit: they are pieces of a silver hull, see shards() */
    this.k = [plateGeo, frameGeo, pipeGeo].map((f, i) => new Pieces(scene, this.many ? [f(), f(true), f(2)] : [f()], this.mat, [max, max >> 1, max >> 2][i], METAL));
  }
  // a fleet whose hulls do not tear as metal gives its own form: { P: corners, E: 1 on the rim } (the Congress: long shards of silver, and each sixth piece a bronze rod from the inside). One more draw, made only when such a ship takes part
  shards({ P, E }) { if (this.k[3]) return; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(E, 1)); g.scale(.55, .55, .55); g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: '#6a6e73', roughness: .3, metalness: .95, side: THREE.DoubleSide, envMapIntensity: 2.2 }), base = this.mat.onBeforeCompile; mat.customProgramCacheKey = () => 'fx-shard';
    mat.onBeforeCompile = (s) => { base(s); s.vertexShader = s.vertexShader.replace('varying vec3 vQ;', 'varying vec3 vQ;varying float vRod;varying vec3 vUp;').replace('vec3 transformed=iP.xyz', 'vUp=objectNormal;vRod=step(iS.w,.1667);vec3 rod=mix(vec3(1.),vec3(.6,.9,.2),vRod);vec3 transformed=iP.xyz').replace('tw(position*vec3(1.,iS.y,1.)', 'tw(position*rod*vec3(1.,iS.y,1.)');
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vQ;', 'varying vec3 vQ;varying float vRod;varying vec3 vUp;').replace(/if\(vH\.w<\.5\)discard;[^]*?diffuseColor\.rgb\*=mix[^;]*;/, 'if(vH.w<.5)discard;float nq=.5,nr=.5,soot=0.;if(vRod>.5)diffuseColor.rgb=vec3(.40,.26,.15);').replace('smoothstep(0.,1.,vH.x+', 'smoothstep(.55,1.,vH.x+').replace('float Tq=', 'float up=clamp(vUp.y*(gl_FrontFacing?.5:-.5)+.5,0.,1.);totalEmissiveRadiance+=vec3(.13,.137,.145)*up*up*(1.-vRod);/* the metal shows only what it mirrors: the light from above */float Tq='); };
    this.k[3] = new Pieces(this.scene, [g], mat, this.max, METAL); }
  // which pool a piece goes to. x: 0 to 1
  pool(x, glass = this.glass) { return this.k[glass && this.k[3] ? 3 : x < .62 ? 0 : x < .88 ? 1 : 2].r; }
  // size: half of its length. T: heat of its torn edge
  // A piece bounces off ships and off other large pieces: its way is a few straight legs (fx-bounce.js), and each leg is one instance that shows from its own time on. iL: when the leg ends, how old the piece was at its start, how far it had turned
  // one piece of metal, and one of a silver hull where a ship takes part that breaks so: for a first picture that makes every program
  both(x, y, z) { const was = this.glass; for (const g of this.k[3] ? [null, true] : [null]) { this.glass = g; this.put(x, y, z, 1, 1, 1, 3); } this.glass = was; }
  put(x, y, z, vx, vy, vz, size, T = 1.7, life = 40) { const r = this.pool(rn()); ball(B0); const w = this.u.uW.value, o = { r, w, life, at: [], S: [size, .6 + rn() * .9, T * (.75 + rn() * .4), rn()], X: [B0.x, B0.y, B0.z, .3 + rn() * 3.4] };
    const q = this.solids.piece([x, y, z], [vx, vy, vz], size * .5, life, w, o, (p) => this.legs(p)); this.legs(q); if (q.legs[1]) bounced(q.legs[1].t, size); }
  // an explosion takes the pieces with it that fly already: the push of blast.js, when its front arrives. lit(p): the shadow of a hull. What a piece would have done after that does not come
  push(p, r, e, lit) { const w = this.u.uW.value; for (const o of this.solids.live) { const l = leg(o.legs, w), at = (k, t) => k.p.map((x, i) => x + k.v[i] * (t - k.t)), q = at(l, w), d = Math.hypot(q[0] - p.x, q[1] - p.y, q[2] - p.z) + .01, t = w + d / FRONT.speed; if (d > r * FRONT.reach || t >= o.end) continue; const top = FRONT.gas * 1.4, v = top * (1 - Math.exp(-load(d, r, e) / (.22 * Math.max(.6, o.r)) / top)) * lit(q) * (.6 + rn() * .8); if (v < .3) continue;
      const k = leg(o.legs, t), i = o.legs.indexOf(k), P = at(k, t), n = [q[0] - p.x, q[1] - p.y, q[2] - p.z], V1 = k.v.map((x, j) => x + n[j] / d * v), S = this.solids, more = S.fresh++ < LIMITS.picture ? S.path(P, V1, o.r, o.end - t) : [{ t: 0, p: P, v: V1 }], T = o.tag, A = T.r.a; for (const s of T.at.splice(i + 1)) if (T.r.n - s.n <= T.r.max) { A.iL.setX(s.i, -1); T.r.touch(s.i); }
      o.legs.length = i + 1; for (const m of more) o.legs.push({ ...m, t: m.t + t }); o.legs[i + 1].w = Math.min(14, T.X[3] + v * .25 / Math.max(.6, o.r)); this.legs(o); } }
  // writes the legs of a piece. A leg that is already on the card only gets a new end
  legs({ legs, tag: o }) { let turned = 0; for (let i = 0; i < legs.length; i++) { const l = legs[i], end = legs[i + 1] ? legs[i + 1].t - l.t : 1e9, spin = l.w ?? o.X[3] * (i % 2 ? -.6 : 1); let s = o.at[i]; if (s && o.r.n - s.n > o.r.max) return; const A = o.r.a; if (s) { if (s.end !== end) { s.end = end; A.iL.setX(s.i, end); o.r.touch(s.i); } } else { const n = o.r.n, j = o.r.next(), k = j * 4, P = A.iP.array, F = A.iV.array, S = A.iS.array, X = A.iX.array, L = A.iL.array; o.at[i] = { i: j, n, end }; for (let c = 0; c < 3; c++) { P[k + c] = l.p[c]; F[k + c] = l.v[c]; S[k + c] = o.S[c]; X[k + c] = o.X[c]; } P[k + 3] = l.t; F[k + 3] = o.life; S[k + 3] = o.S[3]; X[k + 3] = spin; L[j * 3] = end; L[j * 3 + 1] = l.t - o.w; L[j * 3 + 2] = turned; } turned += spin * Math.min(end, o.life); } }
  // eye, sharp: the camera, and how many points of the picture a metre has at a distance of 1 m
  send(eye, sharp = 0) { touches(this.u.uW.value); const w = this.u.uW.value; for (const q of this.k) { const { iP, iV, iS, iL } = q.r.a, P = iP.array, F = iV.array, S = iS.array, E = iL.array, some = q.ms.length > 1 && eye;
    q.send((i, was) => { const k = i * 4, a = w - P[k + 3]; if (!shows(P[k + 3], E[i * 3], F[k + 3], E[i * 3 + 1], w)) return -1; if (!some) return 0; const x = P[k] + F[k] * a - eye.x, y = P[k + 1] + F[k + 1] * a - eye.y, z = P[k + 2] + F[k + 2] * a - eye.z; return fineness(2 * S[k] * sharp / (Math.sqrt(x * x + y * y + z * z) || 1), was); }); } }
  clear() { this.solids.clear(); for (const q of this.k) q.clear(); }
  free() { for (const q of this.k) q.free(); }
}
const B0 = V();

// ---------- lamps: a fixed number for the whole film, because a new lamp compiles every surface again. Each step the strongest wishes get one
export class Lamps {
  constructor(scene, n = 3) { this.l = Array.from({ length: n }, () => { const p = new THREE.PointLight('#ffffff', 0, 0, 2); scene.add(p); return p; }); this.w = Array.from({ length: 24 }, () => ({ p: V(), c: V(), k: 0 })); this.n = 0; }
  begin() { this.n = 0; }
  // k: as PointLight.intensity (about 6e4 for a hole of 5 m, 1e6 for a blast of 30 m)
  want(p, k, r, g, b) { if (this.n >= 24 || k <= 0) return; const o = this.w[this.n++]; o.p.copy(p); o.c.set(r, g, b); o.k = k; }
  end() { const { w, l } = this; for (const o of l) o.intensity = 0; for (let j = 0; j < l.length; j++) { let b = null; for (let i = 0; i < this.n; i++) if (w[i].k > 0 && (!b || w[i].k > b.k)) b = w[i]; if (!b) break; l[j].position.copy(b.p); l[j].color.setRGB(b.c.x, b.c.y, b.c.z); l[j].intensity = b.k; b.k = 0; } }
  free() { for (const o of this.l) { o.removeFromParent(); o.dispose(); } }
}
