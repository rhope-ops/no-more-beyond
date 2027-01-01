// What moves at the station, drawn live over a stored picture of it: the ships that come and go at the pier, and the work of the yard at your ship. Same camera, lamps, hulls and tone curve as the tool that drew the picture. Nothing is drawn while nothing moves
//   const L = await open(kit, view)     view: { src, depth, eye, look, fov, yard }: the picture, how far each of its points is (guild-bake.js) and its camera. null: this browser can't
//   await L.need('own' or a visitor of guild-data.js)      builds a hull. It takes a moment, so guild.js asks for it while nothing moves.  L.has(id)
//   L.draw([{ id, n, s, comes }], t)     each ship s seconds into its way at berth n (guild-ways.js).  L.rest()   nothing moves any more: the canvas goes softly from the stored picture
//   await L.job(id, view)                makes the work at one broken place of your ship ready (yard-crew.js).  L.stage(id) -> an element with its picture and the canvas.  L.work(id, x, t)   the share x of that work
//   L.pace                               how large and how fine it draws: measured with your ship, then it follows the pictures.  L.force(fine, scale)   for the test
import { THREE } from './stage.js'; import { wreck } from './guild-hurt.js'; import { VISITS } from './guild-data.js'; import { COME, OUT, SIDE, TOUCH, BERTH, EYE, OFF, pier, way } from './guild-ways.js'; import { FILL, KEY, LENS, SOOT, holes, lamps, sky, slip } from './guild-light.js'; import { gear, grips } from './moor-gear.js'; import { ship } from './game-models.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clip = (x) => Math.max(0, Math.min(1, x)), idOf = (v) => v.name.toLowerCase().replace(/ /g, '-'), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], noise = (t) => { const i = Math.floor(t), f = t - i, h = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }; return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f); };
const NEAR = { 'work.rads': .54, 'work.cells': 1.00 }; /* so near, white paint in the sun is only a white patch, and under the bow the eye needs a little more */
const YARD = pier(.93, 552, 284) /* the camera of the yard: the holes face it */;

// ---- light that is added to the page must not cover it: colour without cover, and with the tone curve that the drawing tool puts over the whole picture
const last = (s) => { const i = s.lastIndexOf('}'); return `${s.slice(0, i)}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`; };
const adds = (m) => { if (m.userData.adds || m.blending !== THREE.AdditiveBlending) return; m.userData.adds = true; Object.assign(m, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); if (m.isShaderMaterial && !m.fragmentShader.includes('tonemapping_fragment')) m.fragmentShader = last(m.fragmentShader); m.needsUpdate = true; };
// the simple hull of lite.js, for a computer that is too slow for the full one
const plain = (G, on) => { const first = new Set(), all = []; G.traverse((o) => { all.push(o); for (const m of [o.material].flat()) { if (!m?.userData?.u?.uAO) continue; if (m.userData.first) first.add(m.userData.first); if (!!m.defines?.LITE === on) continue; m.defines ??= {}; if (on) m.defines.LITE = m.defines.FAR = 1; else { delete m.defines.LITE; delete m.defines.FAR; } m.needsUpdate = true; } }); for (const o of all) if (first.has(o.material)) o.layers.mask = on ? 0 : 1; /* this hull needs no depth of its own first */ };

// ---- the station as the canvas sees it: how far each point is, the light that a ship throws on it, and the dark next to a hull
const LIGHTS = 6, STATION = {
  vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `precision highp float;varying vec2 vU;uniform sampler2D uDepth,uPic;uniform vec3 uEye,uF,uR,uU,uA,uB,uC[${LIGHTS}];uniform vec4 uL[${LIGHTS}];uniform float uNear,uFar,uWide;
vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){vec2 q=texture2D(uDepth,vU).rg;float e=(q.r*65280.+q.g*255.)/65535.,d=uNear*pow(uFar/uNear,e);gl_FragDepth=clamp(uFar/(uFar-uNear)*(1.-uNear/d),0.,1.);
 vec2 s=vU*2.-1.;vec3 p=uEye+(uF+uR*s.x+uU*s.y)*d,c=texture2D(uPic,vU).rgb,l=vec3(0.);
 for(int i=0;i<${LIGHTS};i++){vec3 k=p-uL[i].xyz;float q=dot(k,k)/(uL[i].w*uL[i].w),z=max(0.,1.-q/6.25);l+=uC[i]*z*z/(1.+q);}
 vec3 b=uB-uA;float t=clamp(dot(p-uA,b)/max(dot(b,b),1e-3),0.,1.),shade=e>.995||uWide<.1?0.:.42*(1.-smoothstep(uWide*.75,uWide*1.9,length(p-uA-b*t)));
 gl_FragColor=vec4((srgb(min(c*(1.+l),vec3(1.)))-srgb(c))*(1.-shade)*step(e,.995),shade);}`,
};

// ---- small clouds in one draw: the gas of the thrusters, vapor at the clamps, the lights of a ship. p, r: place and size in m, c: colour, a: how dense, k: how much it covers, 0 = only light
const CLOUDS = 256;
class Clouds {
  constructor(scene) {
    const g = this.g = new THREE.BufferGeometry(), n = CLOUDS * 4, ix = []; for (let i = 0; i < CLOUDS; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); g.setIndex(ix); for (const [k, z] of [['position', 3], ['corner', 4], ['tone', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * z), z).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 corner,tone;varying vec2 vC;varying vec4 vT;varying float vS;void main(){vC=corner.xy;vT=tone;vS=corner.w;vec4 p=modelViewMatrix*vec4(position,1.);p.xy+=corner.xy*corner.z;gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying vec2 vC;varying vec4 vT;varying float vS;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(vC);if(r>1.)discard;float a;if(vS<-1.5)a=exp(-r*r*5.)*(1.-r);else if(vS<0.)a=.012/(r*r+.012)*smoothstep(1.,.5,r);else{float q=n(vC*1.7+vS)*.6+n(vC*4.1-vS)*.4;a=smoothstep(1.,.1,r+(q-.5)*.8);a*=a;}gl_FragColor=vec4(vT.rgb*a,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.a=max(0.,vT.a)*a;}` })); this.m.frustumCulled = false; this.m.renderOrder = 50; scene.add(this.m); this.n = 0;
  }
  start() { this.n = 0; }
  // seed -1: a point of light with a small halo. -2: a soft glow
  put(p, r, c, a, cover, seed) { if (this.n >= CLOUDS || a <= .003) return; const { position: P, corner: K, tone: T } = this.g.attributes, o = this.n++ * 4; for (let i = 0; i < 4; i++) { P.setXYZ(o + i, p[0], p[1], p[2]); K.setXYZW(o + i, i === 0 || i === 3 ? -1 : 1, i < 2 ? -1 : 1, r, seed); T.setXYZW(o + i, c[0] * a, c[1] * a, c[2] * a, cover * a); } }
  end() { this.g.setDrawRange(0, this.n * 6); for (const k of ['position', 'corner', 'tone']) this.g.attributes[k].needsUpdate = true; }
}

const picture = (src, color) => new Promise((ok, no) => { const img = new Image(); img.onload = () => { const t = new THREE.Texture(img); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.minFilter = t.magFilter = color ? THREE.LinearFilter : THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; ok(t); }; img.onerror = () => no(Error(`no picture ${src}`)); img.src = src; });
export async function open(kit, view) {
  const canvas = document.createElement('canvas'); canvas.className = 'live'; canvas.setAttribute('aria-hidden', 'true'); let R; try { R = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
  const L = new Live(kit, canvas, R); await L.bring('berth', view); return L;
}
class Live {
  constructor(kit, canvas, R) {
    Object.assign(this, { kit, canvas, R, views: {}, ships: {}, jobs: {}, works: {}, dead: false, took: [], pace: { fine: true, fly: 1, work: 1, known: false }, mode: 'fly', times: [] }); canvas.addEventListener('webglcontextlost', () => { this.dead = true; canvas.remove(); });
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.setClearColor(0, 0); R.autoClear = false; const S = this.scene = new THREE.Scene(), v3 = () => ({ value: V() }); this.cam = new THREE.PerspectiveCamera(40, 16 / 9, 8, 3e5); this.lights = sky(S); lamps(S); this.slip = slip(S); this.slipBase = this.slip.map((l) => l.intensity); /* three that a ship or slip brings along: engine, hull lamps, and under-bow work fill. Always present so shaders compile once */ this.fire = new THREE.PointLight('#9fc4ff', 0, 260, 1.5); this.own = new THREE.PointLight('#e6efff', 0, 900, 1.2); this.under = new THREE.PointLight('#ffe2c2', 0, 44, 1.6); S.add(this.fire, this.own, this.under);
    this.u = { uDepth: { value: null }, uPic: { value: null }, uEye: v3(), uF: v3(), uR: v3(), uU: v3(), uA: v3(), uB: v3(), uWide: { value: 0 }, uNear: { value: 8 }, uFar: { value: 3e5 }, uL: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, 0, 0, 1)) }, uC: { value: Array.from({ length: LIGHTS }, () => V()) } };
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...STATION, uniforms: this.u, depthFunc: THREE.AlwaysDepth, blending: THREE.NoBlending, toneMapped: false })); q.frustumCulled = false; q.renderOrder = -1e3; S.add(q); this.clouds = new Clouds(S); this.m = new THREE.Matrix4();
  }
  async bring(name, v) { const [far, pic] = await Promise.all([picture(v.depth), picture(v.src, true)]); this.views[name] = { ...v, far, pic }; }
  look(name) {
    if (this.at === name) return; this.at = name; const v = this.views[name], c = this.cam, u = this.u; c.fov = v.fov; c.updateProjectionMatrix(); c.position.set(...v.eye); c.lookAt(...v.look); c.updateMatrixWorld(); for (const l of this.slip) l.visible = !!v.yard; this.tan = Math.tan(v.fov * Math.PI / 360); this.R.toneMappingExposure = 1.05 * (NEAR[name] ?? 1);
    this.lights.sun.intensity = KEY; this.lights.fill.intensity = FILL; this.lights.fill.groundColor.set('#4a3828'); this.under.intensity = 0; this.slip.forEach((l, i) => { l.intensity = this.slipBase[i]; });
    if (name === 'work.rads') { this.lights.sun.intensity = KEY * .40; this.lights.fill.intensity = FILL * 1.15; this.slip[0].intensity = 1800; }
    else if (name === 'work.cells') { const to = V(...v.look), d = V(...v.eye).sub(to).normalize(), right = V(0, 1, 0).cross(d).normalize(); this.lights.fill.intensity = FILL * 1.15; this.lights.fill.groundColor.set('#565d68'); this.under.position.copy(to).addScaledVector(d, 9).addScaledVector(right, 4).add(V(0, -3, 0)); this.under.intensity = 900; }
    const e = c.matrixWorld.elements, ax = (to, i, k) => to.value.set(e[i], e[i + 1], e[i + 2]).multiplyScalar(k); u.uDepth.value = v.far; u.uPic.value = v.pic; u.uEye.value.copy(c.position); ax(u.uF, 8, -1); ax(u.uR, 0, this.tan * 16 / 9); ax(u.uU, 4, this.tan);
  }
  has(id) { return !this.dead && !!this.ships[id]; }
  need(id) { return (this.jobs[id] ??= this.build(id).catch((x) => { console.info(`live: ${id}`, x); return false; })); }
  async build(id) {
    const from = performance.now(), v = id === 'own' ? null : VISITS.find((x) => idOf(x) === id), n = v ? v.berth : 1, node = new THREE.Group(); let s, own = null;
    if (v) { const m = await ship(...v.hull); m.u.held = true; m.u.step?.(0, true); node.add(m.g); s = { box: m.box, len: m.len, burn: m.burn }; } else { own = await wreck('exu', 'role1'); node.add(own.G); s = { box: own.u.box, len: own.u.len, burn: own.burn }; }
    const mid = (s.box.min.x + s.box.max.x) / 2, o = { id, n, node, mid, own, ...s, jets: null }; node.visible = false; this.scene.add(node); this.put(o, way(n, COME, true)); o.home = pier(BERTH[n], OFF, 14);
    // the gear and the jets are found on the whole hull; then your ship gets its holes
    o.gear = gear(n, grips(n, node, s.len)); o.gear.G.visible = false; this.scene.add(o.gear.G); o.gear.set(1); o.jets = this.nozzles(o); o.half = Math.max(-s.box.min.z, s.box.max.z); o.flames = this.flames(o); if (own) { o.balls = holes(own, (p) => own.G.localToWorld(V(...p)).toArray(), YARD).balls; this.break(o); }
    this.tidy(node); if (!this.pace.fine) plain(node, true); await this.warm(o); this.ships[id] = o; this.took.push([id, Math.round(performance.now() - from)]); return true;
  }
  // its engines: where each one burns, how wide it is, and which way its flame goes
  flames(o) { const l = [], inv = o.node.matrixWorld.clone().invert(); o.node.traverse((m) => { if (!m.isMesh || !m.material?.uniforms?.uG) return; const t = inv.clone().multiply(m.matrixWorld), g = m.geometry.parameters, p = V().setFromMatrixPosition(t), d = V(0, -1, 0).transformDirection(t); if (d.x < -.5) l.push({ p: p.toArray(), d: d.toArray(), r: (g?.radiusTop || 2) * Math.max(1, m.scale.x) }); }); return l.sort((a, b) => b.r - a.r).slice(0, 8); }
  break(o) { o.own.soot = SOOT; o.own.hurt(Object.values(o.balls).map((b) => [b])); o.broken = true; }
  tidy(G) { G.traverse((x) => { x.frustumCulled = false; for (const m of [x.material].flat()) if (m) adds(m); }); }
  force(fine, scale) { Object.assign(this.pace, { fine, fly: scale, work: scale, known: true, fixed: true }); this.slow = false; for (const o of Object.values(this.ships)) plain(o.node, !fine); }
  only(...l) { for (const id in this.ships) { const o = this.ships[id]; o.node.visible = o.gear.G.visible = l.includes(id); } for (const id in this.works) this.works[id].G.visible = l.includes(`work.${id}`); }
  // the first picture of a hull compiles its shaders. That happens here, on a canvas that nobody sees. With your ship it also tells how fast this computer is
  async warm(o) {
    if (!this.busy) { this.mode = 'fly'; this.look('berth'); this.size(); this.only(); } try { await this.R.compileAsync(this.scene, this.cam); /* also what can't be seen now */ } catch { /* the first picture does it */ } if (this.busy) return; if (o.id === 'own' && !this.pace.known) this.measure(o); else this.time(o);
  }
  // ms for one whole picture with this ship
  time(o) {
    const show = (on) => { o.node.visible = o.gear.G.visible = on; }; this.mode = 'fly'; this.look('berth'); this.size(); this.only(); show(true); const gl = this.R.getContext(), px = new Uint8Array(4), one = () => { const t = performance.now(); this.shot(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; }; const first = one(), l = first > 400 ? [first, first, first] : [one(), one(), one()].sort((a, b) => a - b); this.R.clear(); show(false); return l[1];
  }
  // how fine and how large it may draw. Over 40 ms with the simple hull at half the size: too slow for anything that moves, so the page only changes its pictures
  measure(o = this.ships.own) {
    const P = this.pace, time = () => this.time(o); time(); let ms = time(); P.ms = [ms]; P.known = true; if (ms > 150) { this.slow = true; return; } if (ms > 9) { P.fine = false; for (const q of [o, ...Object.values(this.ships)]) plain(q.node, true); time(); ms = time(); P.ms.push(ms); } while (ms > 11 && P.fly > .5) { P.fly = Math.max(.5, +(P.fly * .8).toFixed(2)); this.size(); ms = time(); P.ms.push(ms); } this.slow = ms > 40;
  }
  // the pictures come too slowly: fewer points. When that does not help, something else is slow, and it goes back
  beat() {
    const P = this.pace, k = this.mode, l = this.times, now = performance.now(), d = now - (this.was || 0); this.was = now; if (d > 400) { l.length = 0; return; } l.push(d); if (l.length < 24) return; const mid = [...l].sort((a, b) => a - b)[12]; this.fps = Math.round(1000 / mid); l.length = 0; if (P.fixed || this.stuck) return;
    if (this.tried && mid > this.tried.mid * .92) { P[k] = this.tried.was; this.tried = null; this.stuck = true; return; } this.tried = null; if (mid > 21 && P[k] > .5) { this.tried = { mid, was: P[k] }; P[k] = Math.max(.5, +(P[k] * .8).toFixed(2)); }
  }
  // where gas can come out: the outermost points of the hull at the bow and at the stern, to each side, up and down, and two that look ahead
  nozzles(o) {
    const { min, max } = o.box, L = max.x - min.x, P = V(), best = {}, inv = o.node.matrixWorld.clone().invert(), want = [['bowL', .72, .86, (p) => -p.z], ['bowR', .72, .86, (p) => p.z], ['sternL', .10, .26, (p) => -p.z], ['sternR', .10, .26, (p) => p.z], ['downB', .60, .80, (p) => -p.y], ['downS', .12, .32, (p) => -p.y], ['upB', .60, .80, (p) => p.y], ['upS', .12, .32, (p) => p.y], ['headL', .55, 1, (p) => p.x - .4 * Math.abs(p.z + max.z * .55)], ['headR', .55, 1, (p) => p.x - .4 * Math.abs(p.z - max.z * .55)]];
    o.node.traverse((m) => { const a = m.isMesh && !m.isInstancedMesh && m.geometry.attributes.position; if (!a || m.material?.transparent || m.material?.colorWrite === false) return; const t = inv.clone().multiply(m.matrixWorld); for (let i = 0; i < a.count; i += 3) { P.fromBufferAttribute(a, i).applyMatrix4(t); if (P.x < min.x || P.x > max.x || Math.abs(P.y) > 200) continue; const x = (P.x - min.x) / L; for (const [k, lo, hi, f] of want) if (x >= lo && x <= hi) { const w = f(P); if (!best[k] || w > best[k].w) best[k] = { w, p: P.toArray() }; } } });
    const way = { L: [0, 0, -1], R: [0, 0, 1], d: [0, -1, 0], u: [0, 1, 0], h: [1, 0, 0] }; return Object.fromEntries(Object.entries(best).map(([k, b]) => [k, { p: b.p, d: way[k.startsWith('head') ? 'h' : k.startsWith('down') ? 'd' : k.startsWith('up') ? 'u' : k.at(-1)] }]));
  }
  // the box of the hull in the picture, in shares: words keep out of it
  shape(o) { const { min, max } = o.box, P = V(), b = [9, 9, -9, -9]; for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) { P.set(x, y, z).applyMatrix4(o.node.matrixWorld).project(this.cam); if (P.z > 1) continue; const u = (P.x + 1) / 2, v = (1 - P.y) / 2; b[0] = Math.min(b[0], u); b[1] = Math.min(b[1], v); b[2] = Math.max(b[2], u); b[3] = Math.max(b[3], v); } return b; }
  put(o, q) { const x = V(...q.nose), z = V().crossVectors(x, V(0, 1, 0)).normalize(), y = V().crossVectors(z, x); o.node.quaternion.setFromRotationMatrix(this.m.makeBasis(x, y, z)); if (q.roll) o.node.rotateX(q.roll); o.node.position.set(...q.p).addScaledVector(x, -o.mid); o.node.updateMatrixWorld(true); }
  size() { const { kit } = this, W = Math.min(2560, Math.round(16 * kit.z * Math.min(devicePixelRatio || 1, 2) * this.pace[this.mode])), H = Math.round(W * 9 / 16); if (this.W === W) return; this.W = W; this.H = H; this.R.setPixelRatio(1); this.R.setSize(W, H, false); }
  // box: the part of the picture that changes, in shares. null: all
  shot(box) { const { R, W, H } = this; R.setScissorTest(false); R.clear(); if (box) { const x = Math.floor(clip(box[0]) * W), y = Math.floor(clip(1 - box[3]) * H), w = Math.ceil(clip(box[2]) * W) - x, h = Math.ceil(clip(1 - box[1]) * H) - y; if (w < 2 || h < 2) return; R.setScissor(x, y, w, h); R.setScissorTest(true); } R.render(this.scene, this.cam); R.setScissorTest(false); }
  // the canvas stands in the picture of the pier under the ships that lie nearer. It comes and goes softly, and the stored ship is under it at both moments
  hang(n) {
    const pic = this.kit.pics.lastElementChild, c = this.canvas; if (!pic) return false; const far = (k) => Math.hypot(...pier(BERTH[k], OFF, 14).map((x, i) => x - this.cam.position.getComponent(i)));
    if (c.parentNode !== pic || this.on !== n) { const fresh = c.parentNode !== pic; pic.insertBefore(c, [...pic.querySelectorAll('.cut')].find((e) => this.kit.shot.cuts?.[e.dataset.cut]?.far < far(n) - 1) || null); this.on = n; if (fresh) { c.classList.remove('on'); void c.offsetWidth; } } c.classList.add('on'); return true;
  }
  rest() { const c = this.canvas; this.busy = false; if (!c.classList.contains('on')) return; c.classList.remove('on'); setTimeout(() => { if (!this.busy && !c.classList.contains('on') && !c.closest('.film')) c.remove(); }, 450); }
  draw(list, t = performance.now() / 1000) {
    list = this.dead ? [] : list.filter((q) => this.ships[q.id]); if (!list.length) return; this.busy = true; if (this.mode !== 'fly') { this.mode = 'fly'; this.times.length = 0; this.stuck = false; } this.look('berth'); if (!this.hang(Math.min(...list.map((q) => q.n)))) return;
    this.beat(); this.size(); this.only(...list.map((q) => q.id)); const { uL, uC, uA, uB, uWide } = this.u, tan = this.tan; for (const l of uC.value) l.set(0, 0, 0); uWide.value = 0; let k = 0; const lit = (p, r, c, a) => { if (k < LIGHTS && a > .01) { uL.value[k].set(...p, r); uC.value[k++].set(c[0] * a, c[1] * a, c[2] * a); seen(p, r * 2.5); } }, box = [1, 1, 0, 0], P = V(); let hot = 0; this.fire.intensity = this.own.intensity = 0; this.boxes = []; this.clouds.start();
    const seen = (p, r) => { P.set(...p).applyMatrix4(this.cam.matrixWorldInverse); const d = -P.z; if (d < 1) return; P.applyMatrix4(this.cam.projectionMatrix); const h = r / d / tan / 2, w = h * 9 / 16, x = (P.x + 1) / 2, y = (1 - P.y) / 2; box[0] = Math.min(box[0], x - w); box[1] = Math.min(box[1], y - h); box[2] = Math.max(box[2], x + w); box[3] = Math.max(box[3], y + h); };
    for (const { id, n, s, comes } of list) {
      const o = this.ships[id], q = way(n, s, comes), off = dot(q.p.map((x, i) => x - o.home[i]), SIDE); if (o.own && !o.broken) { this.break(o); plain(o.node, !this.pace.fine); } this.put(o, q); o.burn(q.burn, t); o.gear.set(q.gear, t, Math.max(-1, Math.min(4, off))); const at = (p) => o.node.localToWorld(V(...p)), aim = (d) => V(...d).transformDirection(o.node.matrixWorld);
      if (!comes || s < TOUCH) this.boxes.push(this.shape(o)); seen(q.p, o.len * .62 + 26); seen(pier(BERTH[n], 185, 24), 62); if (!uWide.value && off < 90) { uA.value.copy(at([o.box.min.x + o.half, 0, 0])); uB.value.copy(at([o.box.max.x - o.half, 0, 0])); uWide.value = o.half; }
      // the engines: a slim flame from each, long and soft, with a small hot core. They light the stern and what is near. Far away one small star is left of them
      if (q.burn > .02) {
        const p = at([o.box.min.x - 4, 0, 0]), d = P.copy(p).distanceTo(this.cam.position), g = q.burn * q.solid, shake = .94 + .06 * noise(t * 23); for (const e of o.flames) { const a = at(e.p).toArray(), w = aim(e.d).toArray(), n = Math.min(9, Math.round(72 / o.flames.length)); for (let i = 0; i < n; i++) { const f = i / (n - 1), far = e.r * (1 + 26 * f ** 1.4 * q.burn); this.clouds.put(a.map((x, k) => x + w[k] * far), e.r * (1.5 + 1.1 * f), [.55 + .7 * (1 - f) ** 3, .95 + .7 * (1 - f) ** 3, 2.3], g * shake * .85 * (1 - f) ** 1.7, 0, -2); } this.clouds.put(a, e.r * 1.6, [1.5, 1.8, 2.4], g * .8, 0, -1); }
        this.clouds.put(p.toArray(), d * .0045, [1.1, 1.7, 3], g * clip((d - 1200) / 1500), 0, -1); lit(p.toArray(), 60, [.4, .65, 1.2], g); seen(p.toArray(), o.len * .5 + d * .01); if (q.burn > hot) { hot = q.burn; this.fire.position.copy(at([o.box.min.x - 10, o.half * .4, 0])); this.fire.intensity = 3000 * g; }
      }
      // on its way in it shows its lamps: two at the bow, and light on its own hull, so that the eye finds it. They go down when the lamps of the pier take over
      const show = comes ? 1 - clip((s - 6.5) / 4) : 0; if (show > .01) { for (const e of [-.35, .35]) { const p = at([o.box.max.x - o.len * .06, 0, o.half * e]), d = P.copy(p).distanceTo(this.cam.position); this.clouds.put(p.toArray(), Math.max(5, d * .011), [2.2, 2.3, 2.5], show * q.solid * (.45 + .55 * clip(aim([1, 0, 0]).dot(P.copy(this.cam.position).sub(p).normalize()) + .5)), 0, -1); } const m = at([0, 0, 0]); this.own.position.copy(this.cam.position).sub(m).normalize().multiplyScalar(170).add(m); this.own.position.y += 90; this.own.intensity = 2600 * show; }
      // the thrusters: each push needs a jet on the other side. They fire in short bursts, never like a lamp
      const J = o.jets, u = q.push, fire = (name, x) => { const j = J[name]; if (!j || x < .05) return; const i = name.length * 7 + name.charCodeAt(0) + n, a = clip((x * (.55 + .9 * noise(t * 5.5 + i * 3.7)) - .22) * 2.2); if (a < .02) return; const p = at(j.p).toArray(), d = aim(j.d).toArray(); for (let m = 0; m < 6; m++) { const f = ((m + (t * 3.2 + i) % 1) / 6), r = .7 + 6.5 * f; this.clouds.put(p.map((x, k) => x + d[k] * (1 + 24 * f)), r, [.62, .76, .92], a * .42 * (1 - f) ** 1.6, .35, i + m * 1.7 + t * .8); } this.clouds.put(p, 2.6, [1.3, 1.7, 2.3], a * .8, 0, -1); lit(p.map((x, k) => x + d[k] * 8), 26, [.55, .7, .95], a * .55); };
      fire('bowL', u.side - u.turn); fire('sternL', u.side + u.turn); fire('bowR', -u.side + u.turn); fire('sternR', -u.side - u.turn); fire('downB', u.up); fire('downS', u.up); fire('upB', -u.up); fire('upS', -u.up); fire('headL', -u.ahead); fire('headR', -u.ahead);
      // its lamps: red at the left, green at the right, a white one that blinks
      for (const [name, c] of [['sternL', [2.6, .25, .16]], ['sternR', [.2, 2.2, .7]]]) if (J[name]) this.clouds.put(at(J[name].p).toArray(), 2.2, c, .8, 0, -1); if (J.upS && t % 1.4 < .12) this.clouds.put(at(J.upS.p).toArray(), 5, [3, 3, 3.2], 1, 0, -1);
      for (const w of o.gear.puffs(q.gear)) this.clouds.put(w.p, w.r, [.70, .74, .78], w.a, .85, w.r * 3); const y = comes ? clip((s - TOUCH + 3) / 3) : clip(q.gear * 2); lit(pier(BERTH[n], 170, 38), 34, [1.1, .8, .5], .35 * y);
    }
    this.clouds.end(); this.shot(box);
  }

  // ---- the work of the yard: cranes, crew and plates at the real holes of your ship, near by
  job(id, v) { return (this.jobs[`work.${id}`] ??= (this.making = (this.making || 0) + 1, this.line = (this.line || Promise.resolve()).then(() => this.make(id, v)).catch((x) => { console.info(`live: work at ${id}`, x); return false; }).finally(() => { this.making--; }))); }
  async make(id, v) {
    if (!(await this.need('own')) || this.dead) return false; const from = performance.now(), o = this.ships.own, name = `work.${id}`, { work } = await import('./yard-crew.js'); await this.bring(name, { ...v, yard: true }); const eye = V(...v.eye), at = V(...v.look), n = eye.clone().sub(at), far = n.length(), high = far * Math.tan(LENS * Math.PI / 360); n.normalize(); const up = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), G = new THREE.Group(); G.visible = false;
    this.put(o, way(1, COME, true)); o.burn(0, 0); plain(o.node, false); /* so near, only the full hull will do */ o.own.whole(); o.broken = false; o.own.soot = 0; o.gear.set(1); this.scene.add(G); const cam = this.cam.clone(); cam.position.copy(eye); cam.updateMatrixWorld(); const W = await work({ scene: G, cam }, o.own, { balls: o.balls[id], n, up, wide: high * 16 / 9, high }); this.tidy(G); this.works[id] = { G, W }; G.visible = false;
    if (!this.busy) { this.mode = 'work'; this.look(name); this.size(); this.only('own', name); W.at(.3, 3); try { await this.R.compileAsync(this.scene, this.cam); } catch { /* the first picture does it */ } if (!this.busy) this.shot(null); this.only(); } this.took.push([name, Math.round(performance.now() - from)]); return true;
  }
  // the canvas moves into the picture of the next work; where it was, its last picture stays
  leave() { const c = this.canvas, was = c.closest('.film'); if (was) { const e = document.createElement('canvas'); e.width = c.width; e.height = c.height; if (this.last) this.work(...this.last); e.getContext('2d').drawImage(c, 0, 0); c.replaceWith(e); } this.last = null; this.busy = false; }
  stage(id) { this.leave(); const e = document.createElement('div'), img = new Image(); e.className = 'film'; img.alt = ''; img.src = this.views[`work.${id}`].src; e.append(img, this.canvas); this.canvas.classList.add('on'); return e; }
  work(id, x, t) {
    if (this.dead || !this.works[id]) return; this.busy = true; this.last = [id, x, t]; const o = this.ships.own; if (this.mode !== 'work') { this.mode = 'work'; this.times.length = 0; this.stuck = false; } this.look(`work.${id}`); this.beat(); this.size(); this.only('own', `work.${id}`); this.put(o, way(1, COME, true)); o.burn(0, t); o.gear.set(1, t); if (o.broken) plain(o.node, false); o.broken = false; this.u.uWide.value = 0; for (const l of this.u.uC.value) l.set(0, 0, 0); this.clouds.start(); this.clouds.end();
    const from = performance.now(); this.fire.intensity = this.own.intensity = 0; this.works[id].W.at(x, t); this.most = Math.max(this.most || 0, performance.now() - from); this.shot(null);
  }
}
