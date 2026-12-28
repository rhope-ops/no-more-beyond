// The ships of both hex maps. True hulls, one draw for each. From far they grow, so that an eye finds them, and end as a flat outline in the colour of their side.
// A ship is some hundred metres long and the map is a million kilometres wide, so the ships have a picture of their own over that of the world: the eye is its origin, and each group is drawn at a near distance in the right size.
import { THREE, hullMaterial, plumes } from './stage.js';
import { mould } from './fleet-class.js';
import { V, stone, rockAt, rockGeo, rnd } from './show-sky-kit.js';
import { STAR } from './hex-maps-world.js';
import { clamp, mix } from './hex-maps-law.js';
const M = 1e-6; // one metre in units of the map
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// the outline: two flat tones and a bright rim
const flat = (col) => new THREE.ShaderMaterial({ transparent: true, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, uniforms: { uC: { value: new THREE.Color(col) }, uA: { value: 0 }, uL: { value: STAR } }, vertexShader: 'varying vec3 vN,vV;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vV=normalize(-w.xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 vN,vV;uniform vec3 uC,uL;uniform float uA;void main(){vec3 n=normalize(vN);float r=1.-abs(dot(n,vV)),l=smoothstep(-.1,.1,dot(n,uL));gl_FragColor=vec4(uC*(mix(.30,.85,l)+1.1*r*r),uA);}' });

// one class: its hull at each level, its materials, the places of its engines
const kinds = new Map();
const kind = (id) => { const key = id.join('-'); if (!kinds.has(key)) kinds.set(key, make(id)); return kinds.get(key); };
async function make(id) {
  const C = await mould(id), skin = (far) => { const m = hullMaterial(null, { ...C.o, burn: false }, C.u), q = new THREE.Mesh(C.whole[0], m); if (far) m.defines.FAR = 1; C.dress?.(THREE, { userData: { info: {} }, add() {}, traverse: (f) => f(q) }); return q.material; };
  for (const g of C.whole) g.boundingSphere ??= C.sphere.clone(); /* the places of the corners leave the memory once the card has them */ const near = skin(false); return { C, len: C.len, r: C.sphere.radius, mid: C.sphere.center, near, far: skin(true), first: near.userData.first || null, u: C.u };
}

export class Ships {
  constructor(R, world, small, warm) {
    this.warm = warm; // makes the programs of the card before the first picture needs them
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 1, .02, 4000); this.scene.environmentIntensity = .34; this.groups = []; this.size = 1; /* how large a far ship is drawn: smaller where the hexes are small */ this.small = small; this.world = world;
    const sun = new THREE.DirectionalLight('#fff3e2', 5.6); sun.position.copy(STAR).multiplyScalar(10); this.fill = new THREE.DirectionalLight('#e0bd8c', .9); this.scene.add(sun, this.fill, new THREE.HemisphereLight('#41506a', '#5a4a38', .55));
    // pieces of the ring round a ship: they pass by when it flies
    const mat = stone({ color: '#a39885', color2: '#756b5e', scale: .5, rough: .95, env: .5, bump: .3 }), n = this.n = small ? 130 : 230, r = rnd(44); this.field = new THREE.InstancedMesh(rockGeo(rockAt(6, { lump: 1.2 }), 1, small ? 5 : 9), mat, n); this.field.frustumCulled = false; this.scene.add(this.field); this.bits = Array.from({ length: n }, () => ({ p: [r(), r(), r()], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), s: 12 + 130 * r() ** 5 })); this.gone = V();
  }
  // g: { id, name, p: [x, y, z], dir: [x, y, z], col, list: [{ id: [fleet, set, key], at: [m, m, m], own? }], big }
  add(g) { g.node = new THREE.Group(); g.ships = []; g.burn = 0; g.roll = 0; g.px = 60; g.span = Math.max(...g.list.map((q) => Math.hypot(...q.at))) || 0; this.scene.add(g.node); this.groups.push(g); return g; }
  async load(g) {
    for (const q of g.list) { const K = await kind(q.id), n = new THREE.Group(), hull = new THREE.Mesh(K.C.whole[0], K.near), pre = K.first ? new THREE.Mesh(K.C.whole[0], K.first) : null, line = new THREE.Mesh(K.C.whole[0], flat(g.col)); n.position.set(...q.at); if (q.turn) n.rotation.set(...q.turn); if (pre) { pre.renderOrder = -.5; n.add(pre); } line.renderOrder = 1; n.add(hull, line); let fire = null; if (K.C.engines.length && !g.dead) { fire = plumes({ userData: { engines: K.C.engines } }, q.fire || '#9fc4ff', 1); n.add(fire); } for (const x of n.children) x.traverse((c) => { c.frustumCulled = false; }); g.node.add(n); g.ships.push({ K, n, hull, pre, line, fire, at: q.at, level: 0 }); g.len = Math.max(g.len || 0, K.len); g.near = Math.max(g.near || 0, g.ships.length === 1 ? K.len : 0); await new Promise((r) => setTimeout(r)); }
    for (const s of g.ships) s.hull.material = [s.K.near, s.K.far]; await this.warm(g.node, this.cam, this.scene); for (const s of g.ships) s.hull.material = s.K.near; g.reach = Math.max(...g.ships.map((s) => Math.hypot(...s.at) + s.K.r)); g.ready = true;
  }
  // eye: the camera of the world. focus: its origin. D: how far the eye is from it. H: height of the picture in points. hidden(p): behind a world
  place(eye, focus, D, H, t, hidden) {
    const c = this.cam; c.near = .01; c.fov = eye.fov; c.aspect = eye.aspect; c.quaternion.copy(eye.quaternion); c.position.set(0, 0, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); const f = H / 2 / Math.tan(eye.fov * Math.PI / 360), P = eye.position, close = 1 - smooth(.5, 6, D);
    const seen = []; for (const g of this.groups) { const d = [0, 1, 2].map((i) => g.at[i] - focus[i] - [P.x, P.y, P.z][i]), L = Math.hypot(...d); g.L = L; g.way = d.map((x) => x / L); const mine = L < 4 ? 1 : 0, want = mix(mix(92 * this.size, 30 * mix(1, this.size, .6), smooth(Math.log(12), Math.log(620), Math.log(Math.max(12, L)))), 24, mine ? 0 : close) * (g.big || 1) * (H / 900), len = g.near || 160, true_ = len * M / L * f; g.px = Math.max(want, true_); g.k = g.px / true_; g.true = true_ >= want; g.node.visible = !!g.ready && !hidden(g.at) && g.fade !== 0; if (g.node.visible) seen.push(g); }
    this.scene.environment ??= this.world.light || null; seen.sort((a, b) => a.L - b.L); let end = 0; // each group stands behind the one before it, and none cuts into another
    for (const [i, g] of seen.entries()) { const wide = g.reach * M * g.k / g.L, z = i ? end * 1.1 / (1 - Math.min(.9, wide)) : 1; end = z * (1 + wide); g.scale = z / g.L * M * g.k; g.node.position.set(...g.way.map((x) => x * z)); g.node.scale.setScalar(g.scale); g.node.quaternion.copy(g.turn);
      const line = smooth(58, 42, g.px / (H / 900)), one = 1 / Math.max(1e-6, g.px / (g.near || 160)); for (const s of g.ships) { s.n.position.set(...s.at).multiplyScalar(mix(1, .5, smooth(2, 60, g.k))); /* from far a group stands closer, so that it stays in its hex */ let l = 0; for (let k = s.K.C.error.length - 1; k > 0; k--) if (s.K.C.error[k] < one * (s.level >= k ? 1.15 : .9)) { l = k; break; } if (l !== s.level) { s.level = l; for (const m of [s.hull, s.pre, s.line]) if (m) m.geometry = s.K.C.whole[l]; } s.hull.material = l ? s.K.far : s.K.near; s.hull.visible = line < .9; if (s.pre) s.pre.visible = s.hull.visible && g.true; s.line.visible = line > .01; s.line.material.uniforms.uA.value = line < .9 ? line : 1; s.K.u.uTime.value = t; if (s.fire) { s.fire.visible = g.burn > .02; s.fire.userData.u.uG.value = g.burn * mix(1, 2.2, smooth(1, 4, g.k)); s.fire.userData.u.uT.value = t; } } }
    c.near = .01; c.far = Math.max(60, end * 1.2); c.updateProjectionMatrix();
  }
  // the rocks near a ship. g: the group that the eye is at, or null. go: metres that it flew since the last picture
  drift(g, on, go) {
    this.field.visible = !!(g?.ready && on && g.k < 3 && g.node.visible); if (!this.field.visible) return; const B = 9000, x = new THREE.Matrix4(), p = V(), s = V(); this.gone.add(go); this.field.position.copy(g.node.position); this.field.scale.setScalar(g.scale); const o = this.gone; this.bits.forEach((b, i) => { p.set(((b.p[0] - o.x / B) % 1 + 1) % 1 - .5, ((b.p[1] - o.y / B * 1) % 1 + 1) % 1 - .5, ((b.p[2] - o.z / B) % 1 + 1) % 1 - .5); const edge = Math.max(Math.abs(p.x), Math.abs(p.z)), k = smooth(.5, .40, edge) * smooth(.07, .11, Math.hypot(p.x, p.y * .22, p.z)); p.multiplyScalar(B); p.y *= .22; this.field.setMatrixAt(i, x.compose(p, b.q, s.setScalar(Math.max(1e-3, b.s * k)))); }); this.field.instanceMatrix.needsUpdate = true;
  }
}
