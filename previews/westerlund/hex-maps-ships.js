// The ships of both hex maps. True hulls, one draw for each. From far they grow, so that an eye finds them, and end as a flat outline in the colour of their side.
// A ship is some hundred metres long and the map is a million kilometres wide, so the ships have a picture of their own over that of the world: the eye is its origin, and each group is drawn at a near distance in the right size.
import { THREE, hullMaterial, plumes } from './stage.js';
import { mould } from './fleet-class.js';
import { V, stone, rockAt, rockGeo, rnd } from './show-sky-kit.js';
import { STAR } from './hex-maps-world.js';
import { clamp, mix, shade } from './hex-maps-law.js';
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

// fine dust round a ship near the eye, in metres, one draw. It glows toward the star, is warm at the edge of the shadow of the giant and nearly dark in it. A few large soft ones are the haze
const DUST = 7000;
class Dust {
  constructor(scene, small) {
    const n = small ? 1500 : 3600, haze = small ? 16 : 44, r = rnd(71), P = [], S = []; for (let i = 0; i < n; i++) { P.push(r(), r(), r()); S.push(i < haze ? 700 + 1100 * r() : 1 + 9 * r() ** 5, i < haze ? 1 : 0, r()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('sz', new THREE.Float32BufferAttribute(S, 3));
    const u = this.u = { uO: { value: V() }, uF: { value: 900 }, uL: { value: 160 }, uM: { value: 1 }, uA: { value: 0 }, uD: { value: .5 }, uSun: { value: STAR }, uC: { value: new THREE.Color('#fff0dc') } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: `attribute vec3 sz;uniform vec3 uO,uSun;uniform float uF,uL,uM,uA,uD;varying float vA,vH,vK;
void main(){vK=sz.z;vec3 q=fract(position-uO)-.5;float e=max(abs(q.x),max(abs(q.y),abs(q.z)));vec3 m=q*vec3(${DUST}.,${DUST * .6 | 0}.,${DUST}.);vec4 w=modelMatrix*vec4(m,1.),v=viewMatrix*w;float d=max(1e-6,-v.z),s=sz.x*uM/d*uF,px=clamp(s,1.1,sz.y>.5?900.:16.);
 float on=smoothstep(sz.z-.12,sz.z+.12,uD),ahead=max(0.,dot(normalize(w.xyz-cameraPosition),uSun));vH=sz.y;
 vA=uA*on*smoothstep(.5,.24,e)*(sz.y>.5?.050:min(1.,s/1.1+.2)*.85)*(.30+.5*ahead+3.4*pow(ahead,9.))*(sz.y>.5?smoothstep(900.,300.,s):smoothstep(uL*.35,uL*.75,length(m))*smoothstep(16.,7.,s));
 gl_Position=projectionMatrix*v;gl_PointSize=px;}`, fragmentShader: `uniform vec3 uC;varying float vA,vH,vK;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;float a;if(vH>.5){vec2 p=q*3.+vK*37.;a=(1.-d*d)*(1.-d*d)*smoothstep(.30,.85,n(p)*.55+n(p*2.3+3.)*.3+n(p*5.1)*.15);}else a=smoothstep(1.,.1,d);gl_FragColor=vec4(uC*vA*a,1.);}` }));
    this.points.frustumCulled = false; this.points.renderOrder = 3; this.points.visible = false; scene.add(this.points);
  }
  // g: the ship at the eye. gone: metres that it flew. thick: 0 to 1. lit: from shade()
  place(g, gone, thick, lit, H, fov) { const u = this.u, a = g ? 1 - smooth(1.4, 4, g.k) : 0; this.points.visible = a > .01; if (!this.points.visible) return; this.points.position.copy(g.node.position); this.points.scale.setScalar(g.scale); u.uO.value.set(gone.x / DUST, gone.y / (DUST * .6), gone.z / DUST); u.uM.value = g.scale; u.uL.value = g.near || 160; u.uF.value = H / 2 / Math.tan(fov * Math.PI / 360); u.uA.value = a * mix(.10, 1, lit); u.uD.value = thick; u.uC.value.set('#ffb27a').lerp(this.white ??= new THREE.Color('#fff0dc'), lit * lit); }
}

export class Ships {
  constructor(R, world, small, warm) {
    this.warm = warm; // makes the programs of the card before the first picture needs them
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 1, .02, 4000); this.scene.environmentIntensity = .34; this.groups = []; this.size = 1; /* how large a far ship is drawn: smaller where the hexes are small */ this.small = small; this.world = world;
    const sun = new THREE.DirectionalLight('#fff3e2', 5.6); sun.position.copy(STAR).multiplyScalar(10); this.fill = new THREE.DirectionalLight('#e0bd8c', .9); this.scene.add(sun, this.fill, new THREE.HemisphereLight('#41506a', '#5a4a38', .55));
    // pieces of the ring round a ship: they pass by when it flies
    const mat = stone({ color: '#a39885', color2: '#756b5e', scale: .5, rough: .95, env: .5, bump: .3 }), n = this.n = small ? 130 : 230, r = rnd(44); this.field = new THREE.InstancedMesh(rockGeo(rockAt(6, { lump: 1.2 }), 1, small ? 5 : 9), mat, n); this.field.frustumCulled = false; this.scene.add(this.field); this.bits = Array.from({ length: n }, () => ({ p: [r(), r(), r()], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), s: 12 + 150 * r() ** 5 })); this.gone = V();
    this.sun = sun; this.dust = new Dust(this.scene, small);
  }
  // g: { id, name, p: [x, y, z], dir: [x, y, z], col, list: [{ id: [fleet, set, key], at: [m, m, m], own? }], big }
  add(g) { g.node = new THREE.Group(); g.ships = []; g.burn = 0; g.roll = 0; g.px = 60; g.span = Math.max(...g.list.map((q) => Math.hypot(...q.at))) || 0; this.scene.add(g.node); this.groups.push(g); return g; }
  async load(g) {
    for (const q of g.list) { const K = await kind(q.id), n = new THREE.Group(), hull = new THREE.Mesh(K.C.whole[0], K.near), pre = K.first ? new THREE.Mesh(K.C.whole[0], K.first) : null, line = new THREE.Mesh(K.C.whole[0], flat(g.col)); n.position.set(...q.at); if (q.turn) n.rotation.set(...q.turn); if (pre) { pre.renderOrder = -.5; n.add(pre); } line.renderOrder = 1; n.add(hull, line); let fire = null; if (K.C.engines.length && !g.dead) { fire = plumes({ userData: { engines: K.C.engines } }, q.fire || '#9fc4ff', 1); n.add(fire); } for (const x of n.children) x.traverse((c) => { c.frustumCulled = false; }); g.node.add(n); g.ships.push({ K, n, hull, pre, line, fire, at: q.at, level: 0 }); g.len = Math.max(g.len || 0, K.len); g.near = Math.max(g.near || 0, g.ships.length === 1 ? K.len : 0); await new Promise((r) => setTimeout(r)); }
    for (const s of g.ships) s.hull.material = [s.K.near, s.K.far]; await this.warm(g.node, this.cam, this.scene); for (const s of g.ships) s.hull.material = s.K.near; g.reach = Math.max(...g.ships.map((s) => Math.hypot(...s.at) + s.K.r)); g.ready = true;
  }
  // eye: the camera of the world. focus: its origin. D: how far the eye is from it. H: height of the picture in points. hidden(p): behind a world
  place(eye, focus, D, H, t, hidden) {
    this.H = H;     const c = this.cam; c.near = .01; c.fov = eye.fov; c.aspect = eye.aspect; c.quaternion.copy(eye.quaternion); c.position.set(0, 0, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); const f = H / 2 / Math.tan(eye.fov * Math.PI / 360), P = eye.position, close = 1 - smooth(.5, 6, D);
    const seen = []; for (const g of this.groups) { const d = [0, 1, 2].map((i) => g.at[i] - focus[i] - [P.x, P.y, P.z][i]), L = Math.hypot(...d); g.L = L; g.way = d.map((x) => x / L); const mine = L < 4 ? 1 : 0, want = mix(mix(92 * this.size, 30 * mix(1, this.size, .6), smooth(Math.log(12), Math.log(620), Math.log(Math.max(12, L)))), 24, mine ? 0 : close) * (g.big || 1) * (H / 900), len = g.near || 160, true_ = len * M / L * f; g.px = Math.max(want, true_); g.k = g.px / true_; g.true = true_ >= want; g.node.visible = !!g.ready && !hidden(g.at) && g.fade !== 0; if (g.skin && g.node.visible) for (const [m, a] of g.skin) m.opacity = a * (g.fade ?? 1); if (g.node.visible) seen.push(g); }
    this.scene.environment ??= this.world.light || null; seen.sort((a, b) => a.L - b.L); let end = 0; // each group stands behind the one before it, and none cuts into another
    for (const [i, g] of seen.entries()) { const wide = g.reach * M * g.k / g.L, z = i ? end * 1.1 / (1 - Math.min(.9, wide)) : 1; end = z * (1 + wide); g.scale = z / g.L * M * g.k; g.node.position.set(...g.way.map((x) => x * z)); g.node.scale.setScalar(g.scale); g.node.quaternion.copy(g.turn);
      const f = g.fade ?? 1, line = Math.max(smooth(58, 42, g.px / (H / 900)), smooth(1, .5, f)) /* a hull that comes is first an outline that gets lighter, then the hull shows through it */, one = 1 / Math.max(1e-6, g.px / (g.near || 160)); for (const s of g.ships) { s.n.position.set(...s.at).multiplyScalar(mix(1, .5, smooth(2, 60, g.k))); /* from far a group stands closer, so that it stays in its hex */ let l = 0; for (let k = s.K.C.error.length - 1; k > 0; k--) if (s.K.C.error[k] < one * (s.level >= k ? 1.15 : .9)) { l = k; break; } if (l !== s.level) { s.level = l; for (const m of [s.hull, s.pre, s.line]) if (m) m.geometry = s.K.C.whole[l]; } s.hull.material = l ? s.K.far : s.K.near; s.hull.visible = line < .9 && f > .5; if (s.pre) s.pre.visible = s.hull.visible && g.true; s.line.visible = line > .01; s.line.material.uniforms.uA.value = (line < .9 ? line : 1) * smooth(0, .5, f); s.K.u.uTime.value = t; if (s.fire) { s.fire.visible = g.burn > .02; s.fire.userData.u.uG.value = g.burn * mix(1, 2.2, smooth(1, 4, g.k)); s.fire.userData.u.uT.value = t; } } }
    c.near = .01; c.far = Math.max(60, end * 1.2); c.updateProjectionMatrix();
  }
  // the light on the ships near the eye, and the dust round them. p: where the eye turns, close: 0 to 1, thick: how much dust is there
  air(g, p, close, thick) { const lit = mix(1, shade(p, [STAR.x, STAR.y, STAR.z]), close); this.lit = lit; this.sun.intensity = 5.6 * mix(.03, 1, lit); this.sun.color.set('#ff9d5c').lerp(this.day ??= new THREE.Color('#fff3e2'), Math.min(1, lit * 1.3)); this.dust.place(g?.ready && g.node.visible ? g : null, this.gone, thick, lit, this.H || 900, this.cam.fov); }
  // the rocks near a ship. g: the group that the eye is at, or null. go: metres that it flew since the last picture
  drift(g, on, go) {
    this.gone.add(go); this.field.visible = !!(g?.ready && on && g.k < 3 && g.node.visible); if (!this.field.visible) return; const B = 20000, x = new THREE.Matrix4(), p = V(), s = V(); this.field.position.copy(g.node.position); this.field.scale.setScalar(g.scale); const o = this.gone; this.bits.forEach((b, i) => { p.set(((b.p[0] - o.x / B) % 1 + 1) % 1 - .5, ((b.p[1] - o.y / B * 1) % 1 + 1) % 1 - .5, ((b.p[2] - o.z / B) % 1 + 1) % 1 - .5); const edge = Math.max(Math.abs(p.x), Math.abs(p.z)), k = smooth(.5, .22, edge) * smooth(.018, .04, Math.hypot(p.x, p.y * .22, p.z)); p.multiplyScalar(B); p.y *= .22; this.field.setMatrixAt(i, x.compose(p, b.q, s.setScalar(Math.max(1e-3, b.s * k)))); }); this.field.instanceMatrix.needsUpdate = true;
  }
}
