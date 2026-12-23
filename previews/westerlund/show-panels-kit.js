// Shared parts of the interface samples: one view = a frozen 3D place + one HTML layer of 1920 x 1080. Buttons carry data-do="verb:value".
import { THREE, addLights, fitSun, SUN } from './stage.js';
import { rockGeo, rockAt, stone } from './show-sky-kit.js';
export { THREE, SUN };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
if (!document.querySelector('link[data-panels]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('show-panels.css', import.meta.url).href; l.dataset.panels = '1'; document.head.append(l); }

// o: { cls, sky, ships: [{ id: 'exu-A-ship2', at, yaw, roll, burn, scale }], light: index of the ship that casts shadows, cam: { yaw, pit, dist, at, fov, x, y }, points: { name: Vector3 },
//      state, html(s), act(s, verb, value), make(scene, view), frame(s, t, dt, view), rests(s, t): true while nothing moves, then nothing is drawn, still, loop, held: true when the mouse does not turn the view }
export async function panel(ctx, o) {
  const base = o.place && await o.place(ctx), scene = base?.scene || new THREE.Scene(), stars = base ? null : ctx.sky(scene, o.sky || {}).stars; if (base) for (const x of scene.children) if (x.isGroup) x.visible = false; /* place: a film of the World tab. Its ships go, its worlds and its light stay */
  const lights = addLights(scene, 1024), cam = new THREE.PerspectiveCamera(o.cam.fov || 30, 16 / 9, 1, 3e5), root = document.createElement('div'), junk = [], ships = [], mine = [];
  lights.sun.shadow.autoUpdate = false; root.className = `sp ${o.cls}`; root.tabIndex = -1; if (base) { lights.sun.intensity *= o.key ?? .5; lights.fill.intensity *= o.key ?? .5; lights.back.intensity *= o.key ?? .5; } else if (o.dim) { lights.sun.intensity *= o.dim; lights.fill.intensity *= o.dim; lights.back.intensity *= o.dim; scene.environmentIntensity = o.dim; scene.backgroundIntensity = o.back ?? 1; }
  const list = await Promise.all((o.ships || []).map((s) => ctx.ship(...s.id.split('-'))));
  list.forEach((m, i) => { const q = o.ships[i], g = new THREE.Group(); g.add(m.g); g.position.copy(q.at || V()); g.rotation.set(q.roll || 0, q.yaw || 0, q.pitch || 0, 'YXZ'); g.scale.setScalar(q.scale || 1); g.updateMatrixWorld(true); scene.add(g); m.burn(q.burn ?? 1, 0); ships.push({ g, m, q }); });
  const S = structuredClone(o.state || {}), P = {}, c = { yaw: 0, pit: 0, dist: 1, at: V(), zoom: 1, ...o.cam }, tmp = V(); let marks = [], lines = [], moved = true, last = 0;
  for (const [k, p] of Object.entries(o.points || {})) P[k] = p.isVector3 ? p.clone() : ships[p[0]].g.localToWorld(V(...p[1]));
  const view = { ctx, scene, cam, el: root, S, P, c, ships, lights, root, junk, still: o.still ?? 1, loop: o.loop || 0, stars,
    add: (x) => { scene.add(x); junk.push(x); return x; }, touch: () => { moved = true; },
    // where a named point is on the 1920 x 1080 layer
    spot(k) { tmp.copy(P[k]).project(cam); return [(tmp.x + 1) * 960, (1 - tmp.y) * 540]; },
    paint() { const f = root.contains(document.activeElement) ? document.activeElement.dataset.do : null; root.innerHTML = o.html(S, view); marks = [...root.querySelectorAll('[data-at]')]; lines = [...root.querySelectorAll('[data-line]')]; moved = true; if (f || document.activeElement === root) { const b = f && root.querySelector(`button[data-do="${f}"]`), ok = (x) => x && getComputedStyle(x).visibility !== 'hidden'; (ok(b) ? b : [...root.querySelectorAll('button[data-do=again],button.go,button.ln')].find(ok) || root).focus({ preventScroll: true }); } view.after?.(); },
    aim() { const y = c.yaw, p = c.pit, d = c.dist * c.zoom; cam.position.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).multiplyScalar(d).add(c.at); cam.lookAt(c.at); if (c.tilt) cam.rotateZ(c.tilt); cam.near = d * .004; cam.far = 3e5; cam.setViewOffset(1920, 1080, -(c.x || 0), -(c.y || 0), 1920, 1080); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); },
    pin() { for (const m of marks) { const [x, y] = view.spot(m.dataset.at); m.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } for (const l of lines) { const [a, b] = l.dataset.line.split('>'), p = view.spot(a), q = view.spot(b); l.setAttribute('d', `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`); } view.pinned?.(); },
    step(t, dt) { if (t < last - .001) view.restart?.(); last = t; view.rest = t > 1 && !!o.rests?.(S, t); /* the first second is always drawn */ if (view.rest && !moved) return; base?.step(20 + t * .3, dt); const m = o.frame?.(S, t, dt, view); if (m) moved = true; if (moved) view.changed?.(); for (const s of ships) s.m.burn(s.q.burn ?? 1, t); if (moved) { view.aim(); view.pin(); moved = false; } },
    drag(dx, dy) { if (o.held) return; c.yaw -= dx * 2.4; c.pit = clamp(c.pit + dy * 1.6, -1.2, 1.2); moved = true; }, zoom(k) { if (o.held) return; c.zoom = clamp(c.zoom * k, .5, 2.2); moved = true; },
    dispose() { for (const s of ships) s.m.free(); for (const j of junk) { j.removeFromParent(); j.traverse?.((x) => { x.geometry?.dispose(); x.material?.dispose?.(); x.dispose?.(); }); } lights.sun.shadow.map?.dispose(); base?.dispose(); root.remove(); } };
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b) return; const [v, ...r] = b.dataset.do.split(':'); o.act(S, v, r.join(':'), view); view.paint(); });
  o.make?.(scene, view);
  if (ships.length) { const m = ships[o.light || 0], b = new THREE.Box3().copy(m.m.box).applyMatrix4(m.g.matrixWorld), mid = b.getCenter(V()), r = b.getSize(V()).length() / 2; fitSun(lights.sun, r); lights.sun.position.add(mid); lights.sun.target.position.copy(mid); if (o.sun) { lights.sun.position.copy(mid).addScaledVector(o.sun, r * 3); } lights.sun.target.updateMatrixWorld(); lights.sun.shadow.needsUpdate = true; }
  view.paint(); view.aim(); view.pin(); return view;
}

// ---------- a world: rock, ice or gas, lit from one side, with a thin line of air
const NOISE = 'float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}';
export function world({ r, at, a = '#3a3f45', b = '#8a8f92', c = '#c9cdd0', air = '#7fb4d8', gas = 0, sun = SUN, seed = 0, glow = 1, gain = 1 }) {
  const u = { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uC: { value: new THREE.Color(c) }, uAir: { value: new THREE.Color(air) }, uS: { value: sun.clone().normalize() }, uG: { value: gas }, uN: { value: seed }, uW: { value: glow }, uK: { value: gain } }, vs = 'varying vec3 vN,vP,vL;void main(){vL=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 160, 96), new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: `varying vec3 vN,vP,vL;uniform vec3 uA,uB,uC,uAir,uS;uniform float uG,uN,uW,uK;${NOISE}
void main(){vec3 q=vL*3.+uN;float e;if(uG>.5){float w=fb(vec3(q.x*1.5,q.y*3.,q.z*1.5));e=fb(vec3(q.x*.7+w,q.y*9.+w*1.6,q.z*.7+w));}else{float w=fb(q*1.4);e=fb(q*2.+w*1.7);e=mix(e,abs(fb(q*9.)-.5)*2.,.32);}
vec3 k=mix(uA,uB,smoothstep(.28,.52,e));k=mix(k,uC,smoothstep(.52,.74,e));vec3 N=normalize(vN);if(uG<.5){float d=.004;vec3 z=vec3(fb((vL+vec3(d,0,0))*30.),fb((vL+vec3(0,d,0))*30.),fb((vL+vec3(0,0,d))*30.))-fb(vL*30.);N=normalize(N-z*2.2);}
float l=max(dot(N,uS),0.),s=smoothstep(-.06,.12,dot(normalize(vN),uS));vec3 E=normalize(cameraPosition-vP);float f=pow(1.-max(dot(normalize(vN),E),0.),3.5);gl_FragColor=vec4((k*l*s*2.1+uAir*f*s*uW*.9)*uK+k*.004,1.);}` })));
  const h = new THREE.Mesh(new THREE.SphereGeometry(r * 1.018, 128, 64), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: vs, fragmentShader: 'varying vec3 vN,vP;uniform vec3 uAir,uS;uniform float uW,uK;void main(){vec3 E=normalize(cameraPosition-vP);float f=max(dot(-normalize(vN),E),0.);gl_FragColor=vec4(uAir*pow(f*5.,2.)*smoothstep(-.15,.3,dot(normalize(vN),uS))*uW*uK*.6,1.);}' })); g.add(h); if (at) g.position.copy(at); return g;
}
// rocks: one shape, many places
export function rocks({ n, seed = 5, place, size, color = '#a59a88', fine = 24 }) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), g = rockGeo(rockAt(seed, { lump: .85 }), .82, fine), m = new THREE.InstancedMesh(g, stone({ color, color2: '#4d463c', scale: .34, rough: .92 }), n), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) { Q.set(r() - .5, r() - .5, r() - .5, r() - .5).normalize(); m.setMatrixAt(i, M.compose(place(r, i), Q, V(1, 1, 1).multiplyScalar(size(r, i)))); } m.frustumCulled = false; return m;
}
// soft points of light, all in one draw: put(i, x, y, z, size, r, g, b)
export class Glow {
  constructor(n, over = false) { const g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.s = new Float32Array(n); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 3)); g.setAttribute('sz', new THREE.BufferAttribute(this.s, 1)); this.u = { uH: { value: 540 } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, depthTest: !over, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 col;attribute float sz;uniform float uH;varying vec3 vC;void main(){vC=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=sz>0.?max(1.5,sz*uH*projectionMatrix[1][1]/-m.z):0.;}', fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vC*(exp(-d*d*9.)*1.+exp(-d*d*60.)*2.)*(1.-d),1.);}' })); this.mesh.frustumCulled = false; this.n = 0; this.size = new THREE.Vector2();
    this.mesh.onBeforeRender = (R) => { this.u.uH.value = R.getDrawingBufferSize(this.size).y / 2; }; }
  start() { this.n = 0; }
  put(x, y, z, s, r, g, b) { const i = this.n; if (i >= this.s.length) return; this.n++; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.s[i] = s; this.c[i * 3] = r; this.c[i * 3 + 1] = g; this.c[i * 3 + 2] = b; }
  end() { const g = this.mesh.geometry; g.setDrawRange(0, this.n); for (const k of ['position', 'col', 'sz']) g.attributes[k].needsUpdate = true; }
}
export const btn = (d, text, cls = '', on = null) => `<button type="button" data-do="${d}" class="${cls}"${on === null ? '' : ` aria-pressed="${on}"`}>${text}</button>`;
