// The living port: the drawing. It reads a Port (port.js) and shows it. It decides nothing and changes nothing in the rules.
import { THREE, hullMaterial } from './stage.js';
import { Kit, M } from './kit.js';
import { GOODS, SHUTTLE } from './port-data.js';
import { TICK, column, pose } from './port.js';
import { thick } from './port-site.js';
import { Arm, gear, coat } from './port-gear.js';
import { radius } from './deposit.js';
import { SHEET, worked, glass } from './port-skin.js';
import { Gang } from './body.js';
// the clothes of the people without a suit. A fleet that is not here has nobody behind glass in its port
const CLOTH = { uic: [.55, .58, .62], exu: [.24, .20, .15], spc: [.30, .22, .13] };

const V = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const bayOf = (S) => S.box.s * 3;
const IRIS = 6.6;                                                    // radius of the mouth of a hangar, metres
const PAL = { void: '#050608', hull: '#a9a69c', hull2: '#5d6064', dark: '#1d1f22', truss: '#8b8d8c', trim: '#c4902f', suit: '#d8d6cc', visor: '#20303c', can: '#ffffff' };
// the owners of the containers in the holds
const PAINT = ['#8f3b2a', '#2f5f7a', '#c08a2a', '#d3d0c6', '#4c6b45', '#6d7278', '#7a4f6a', '#b5633a'].map((c) => new THREE.Color(c).multiplyScalar(.72));
const make = (pal, fn) => { const k = new Kit(pal, 3); fn(k); const g = k.build(); g.userData.men = k.men; g.userData.panes = k.panes; return g; };

// ---------- shapes, each made once for a port
export const SHAPES = {
  // one container, 1 x 1 x 1: it gets its length, its side and its colour when it is drawn. The same look as Yard.can
  box: () => make(PAL, (k) => { k.box(0, .5, 0, .992, .955, .955, 'can', SHEET, { bevel: 0 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box(0, .5 + a * .478, b * .478, 1, .044, .044, [.62, .62, .62], M.plain, { bevel: 0 }); for (const e of [-1, 1]) k.box(e * .494, .5 + a * .474, b * .474, .014, .056, .056, [.2, .2, .21], M.bare, { bevel: 0 }); } for (const e of [-1, 1]) { for (const a of [-1, 1]) { k.box(e * .496, .5, a * .478, .008, .92, .044, [.55, .55, .55], M.plain, { bevel: 0 }); k.box(e * .496, .5 + a * .478, 0, .008, .044, .92, [.55, .55, .55], M.plain, { bevel: 0 }); } } }), // a frame with corner castings; the shader presses the sides and draws the doors
  crate: () => make(PAL, (k) => { k.box(0, .08, 0, 1.7, .16, 1.3, 'dark', M.dark); for (const [x, y, z, a] of [[-.4, .55, 0, .8], [.42, .5, .2, .7], [.4, .5, -.4, .55], [-.3, 1.2, .1, .55]]) k.box(x, y, z, a, a, a, 'can', M.plain, { bevel: .04 }); }),
  deck: (pal, S, b) => make(pal, (k) => { const { l, s } = S.box, [w0, w1] = b.wide, w = w1 - w0, c = (w0 + w1) / 2, L = b.long; k.at(0, 0, 0, (q) => { for (const z of [w0, w1]) q.at(0, -s * .5, z, (p) => b.style.post(p, 0, L, s * .3)); }); k.row(S.deck.cols * 2 + 1, l * .2, L - l * .2, (x) => k.box(x, -s * .5, c, s * .16, s * .3, w, 'hull2', M.hull)); k.box(L / 2, -s * .28, c, L * .97, s * .08, w * .96, 'dark', M.dark);
    for (const q of b.slots) for (const x of [-.36, .36]) { k.box(q.at[0] + l * x, -s * .225, q.at[2], s * .09, s * .03, s * 1.02, 'trim', M.haz, { bevel: 0 }); for (const e of [-.5, .5]) { k.box(q.at[0] + l * x, -s * .16, q.at[2] + e * s * 1.08, s * .2, s * .16, s * .1, 'hull2', M.bare); k.box(q.at[0] + l * x * .97, -s * .12, q.at[2] + e * s * 1.08, s * .05, s * .05, s * .06, 'window', M.glow, { bevel: 0 }); } } for (const z of [w0, w1]) k.box(L / 2, s * .02, z, L, s * .14, s * .16, 'hull', M.hull); k.box(l * .16, s * .5, w1 + s * .7, l * .3, s * 1.2, s * 1.1, 'hull', M.win);
  }),
  // closed stations: the store house at the mast, one gate for each row. It goes up and down with the deck, but it does not slide
  house: (pal, S, b) => make(pal, (k) => { const { l, s } = S.box, [w0, w1] = b.wide, w = w1 - w0, c = (w0 + w1) / 2;
    { k.box(-l * .27, s * 1.62, c, l * 1.06, s * 3.8, w, 'hull', M.win); for (const q of b.slots.filter((x) => x.col === 0)) { k.box(l * .262, s * 1.72, q.at[2], s * .04, s * 1.24, s * 1.24, 'void', M.dark, { bevel: .01 }); for (const e of [-1, 1]) k.box(l * .27, s * 1.72, q.at[2] + e * s * .67, s * .12, s * 1.34, s * .1, 'trim', M.haz, { bevel: .01 }); } } }),
  // one bay of the boom between the mast and the deck, 1 long: two rails with cross pieces. It is stretched a little to fit
  bay: (pal, S, b) => make(pal, (k) => { const { s } = S.box, [w0, w1] = b.wide, L = bayOf(S); for (const z of [w0, w1]) k.at(0, -s * .5, z, (q) => b.style.post(q, -L / 2, L / 2, s * .28)); k.box(0, -s * .3, (w0 + w1) / 2, s * .16, s * .2, w1 - w0, 'hull2', M.hull); for (const q of b.slots.filter((x) => x.col === 0)) for (const e of [-.3, .3]) k.box(0, -s * .1, q.at[2] + e * s, L, s * .1, s * .08, 'trim', M.bare); }),
  // the fixed frame of a berth, see cradle in port-gear.js
  cradle: (pal, S, b) => make(pal, (k) => b.style.cradle(k, { hi: 270 + Math.acos(Math.min(1, (Math.max(S.box.s * 1.6, hang(b.port) + S.box.s * .8) + S.box.s) / b.clear)) * 180 / Math.PI - 1, R: b.clear, L: S.tube + Math.max(...b.port.spec.models.filter((m) => m.wide <= b.clear).map((m) => m.len), b.clear) * .9, s: S.box.s, r: b.r })),
  // hangar for one shuttle: a round bay with an iris at its mouth, in a house that each fleet builds in its own way (shed in port-gear.js). The mouth points along +x
  pad: (pal, S, b) => make(pal, (k) => { const u = -(b.clear + S.box.s * 2.5), D = SHUTTLE.door, R = IRIS; k.at(0, u, 0, (q) => { b.style.shed(q, D, R);
      q.loft([[D, R + .1, R + .1], [-2, R + .1, R + .1]], 'round', 'hull2', M.hull, { open: true }); q.cyl(-2.2, -1.9, R + .3, R + .3, 0, 0, 'hull2', M.hull); // the bay: frames, pipes, a floor with rails, lamps, the door to the station
      for (const x of [3, 8, 13, 18]) q.ring(x, R - .12, .14, .22, 'dark', M.bare, { n: 32 }); q.radial(3, (p) => { for (const e of [-.5, 0, .4]) p.at(0, 0, 0, (o) => o.cyl(-1.8, D - 1.5, .09, .09, R - .36, 0, e ? '#7b5a34' : 'hull', M.bare, 'oct'), e * .1); }, .9);
      q.box(D / 2 - 1, -R + .9, 0, D - 3, .25, R * 1.15, 'dark', M.dark); for (const z of [-1, 1]) { q.box(D / 2 - 1, -R + 1.1, z * 1.9, D - 4, .14, .16, 'hull2', M.bare); q.box(D / 2 - 1, -R + 1.04, z * 3.2, D - 4, .04, .3, 'trim', M.haz); for (const x of [2, 8, 14, 20]) q.box(x, R * .74, z * R * .52, 2.6, .12, .3, 'visor', M.glow); } q.box(-1.8, -R + 2.3, 0, .3, 2.5, 1.7, 'hull', M.hull); q.box(-1.62, -R + 3.75, 0, .1, .12, 1.7, 'beacon', M.glow); });
    k.at(-1, 0, 0, (q) => q.truss(-b.r * .8, u + R + 1.6, 2.6), 0, 0, Math.PI / 2); k.box(-1, u + R + 1.2, 0, 5, 2.6, 5, 'hull2', M.hull); }),
  petal: () => make(PAL, (k) => { const w = IRIS * Math.tan(Math.PI / 8); k.loft([[-.16, 1, 1], [.16, 1, 1]], [[w, 0], [-w, 0], [0, -IRIS * .99]], 'hull2', M.hull, { smooth: false }); k.box(.2, -.55, 0, .08, .5, w * 1.6, 'trim', M.haz, { bevel: .01 }); }),
  slab: () => make({ ...PAL, can: '#ffffff' }, (k) => k.box(0, 0, 0, 1, 1, 1, 'can', M.plain, { bevel: .01 })),
  disc: () => { const g = new THREE.CircleGeometry(1, 48); g.rotateY(Math.PI / 2); return g; },
  mast: (pal, S, b) => make(pal, (k) => { const s = S.box.s, H = b.top + s * 2; for (const z of [b.wide[0] + s * .6, b.wide[1] - s * .6]) k.at(-s * .4, -b.r * .2, z, (q) => b.style.post(q, 0, H, s * .42), 0, 0, Math.PI / 2); k.box(-s * .5, 0, b.wide[1] / 2, s * .9, s * .9, b.wide[1], 'hull2', M.hull); k.cyl(-s * 2, 0, b.r * .5, b.r * .7, 0, 0, 'hull2', M.hull); k.ring(0, b.r * .86, b.r * .14, b.r * .1, 'trim', M.haz, { n: 28 });
    if (b.port.spec.open) { const y = b.r * 1.05, l = S.box.l, T = b.top + s * 2.6; for (const z of [-.36, .36]) k.strut([s * .1, y, l * z], [s * .1, T, l * z], s * .11, 'truss', M.bare, 6); k.row(Math.ceil((T - y) / (s * 3)) + 1, y, T, (v) => k.box(s * .1, v, 0, s * .12, s * .16, l * .76, 'truss', M.bare)); k.box(s * .3, y - s * .1, 0, s * 2.2, s * 1.5, l * 1.16, 'hull', M.hull); k.box(s * .75, y + s * .68, 0, s * 1.2, s * .1, l * 1.02, 'dark', M.dark); for (const z of [-.54, .54]) k.box(s * .75, y + s * .7, l * z, s * 1.3, s * .16, s * .14, 'trim', M.haz); } }), // open stations: the frame that carries loads down the outside
  // a body of rock: rough, made once, 1 m in radius
  rock: () => { const g = new THREE.IcosahedronGeometry(1, 5), a = g.attributes.position, v = V(0, 0, 0), c = [], n = (x, y, z) => Math.sin(x * 2.1 + 1.3 * Math.sin(y * 1.7)) * Math.sin(y * 2.7 + z) * Math.sin(z * 2.3 - x * .6); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).normalize(); const big = n(v.x * 1.1, v.y * 1.1 + 4, v.z * 1.1), mid = n(v.x * 3 + 7, v.y * 3, v.z * 3), fine = n(v.x * 9, v.y * 9 + 2, v.z * 9), r = 1 + big * .34 + mid * .13 + fine * .035; v.multiplyScalar(r).multiply(V(1.12, .86, 1)); a.setXYZ(i, v.x, v.y, v.z); const q = .1 + .05 * fine + .05 * mid + .02 * big; c.push(q * 1.15, q, q * .86); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; },
  pier: (pal, S, b, pier) => make(pal, (k) => { const s = S.box.s * 1.6; k.truss(pier.from, pier.x, s * 1.2); k.cyl(pier.x - s * 2.5, pier.x + s * .5, s * 1.7, s * 1.7, 0, 0, 'hull', M.win, 'oct'); for (let i = 0; i < pier.arms; i++) { const t = (i + (pier.arms > 2 ? .5 : 0)) / pier.arms * Math.PI * 2, c = Math.cos(t), z = Math.sin(t); k.at(0, 0, 0, (q) => { q.at(pier.x - s, 0, 0, (p) => p.truss(0, pier.reach, s), 0, 0, Math.PI / 2); q.strut([pier.x - s * 8, 0, 0], [pier.x - s, pier.reach * .6, 0], s * .13, 'truss', M.bare, 6); q.box(pier.x - s * .8, pier.reach, 0, s * 1.8, s * 1.8, s * 1.8, 'hull', M.win); }, t); } }),
};

// ---------- a force field: a thin disc of light with waves that run to the rim. Only the small hangars of the shuttles have one
const field = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 vU;varying vec3 vC;void main(){vU=uv;vC=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nvC=instanceColor;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vU;varying vec3 vC;uniform float uT;void main(){vec2 p=vU*2.-1.;float r=length(p),k=.13+.75*pow(r,9.)+.09*sin(r*34.-uT*5.)+.05*sin(p.y*46.)*sin(p.x*46.);gl_FragColor=vec4(vC*max(k,0.),1.);}` });

// ---------- small lights, jets and flashes: one draw call
const LIGHTS = 900;
function lamps() {
  const g = new THREE.BufferGeometry(), P = new Float32Array(LIGHTS * 3), C = new Float32Array(LIGHTS * 3), Z = new Float32Array(LIGHTS); for (const [n, a, s] of [['position', P, 3], ['tone', C, 3], ['big', Z, 1]]) g.setAttribute(n, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 1000 } }, vertexShader: 'attribute vec3 tone;attribute float big;uniform float uH;varying vec3 vT;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float s=big*uH*projectionMatrix[1][1]/max(.1,-p.z);vT=tone*min(1.,s*s/2.5+.12);gl_PointSize=clamp(s,1.6,uH*.7);}', fragmentShader: 'varying vec3 vT;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vT*(pow(1.-d,3.)+smoothstep(.22,.05,d)),1.);}' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; let n = 0;
  return { pts, m, start() { n = 0; }, add(p, size, r, gr, b) { if (n >= LIGHTS) return; P.set([p.x, p.y, p.z], n * 3); C.set([r, gr, b], n * 3); Z[n++] = size; }, end() { g.setDrawRange(0, n); for (const a of ['position', 'tone', 'big']) g.attributes[a].needsUpdate = true; } };
}

export class PortView {
  // port: the rules. model(id): the built ship. pal, look: paint of the station. pier: from port-site.js
  // steps: do not build now, but give the work as this.steps, a list of small parts, so that the page can draw between them
  constructor(port, o, steps) { this.steps = this.build(port, o); if (!steps) for (const _ of this.steps); }
  *build(port, { model, pal, look, pier, home, rides }) {
    this.home = home; this.rides = rides; const style = this.style = gear(port.spec.fleet); this.held = new Map(); this.port = port; this.model = model; this.g = new THREE.Group(); this.S = port.size; this.ships = new Map(); this.vans = new Map(); this.puffs = []; this.trash = []; this.t = 0;
    const own = (x) => { this.trash.push(x); return x; }, S = this.S, paint = { ...PAL, ...pal }, b0 = port.berths[0], face = (b) => ({ port, r: b.r, top: b.top, clear: b.clear, wide: b.wide, long: b.long, slots: b.slots, style });
    const shape = (n, b = b0) => own(SHAPES[n](paint, S, face(b), pier)), tool = (fn) => own(make(paint, (k) => fn(k, S)));
    this.plain = own(worked(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .25, envMapIntensity: 2 }), undefined, style.wear));
    const hull = (g) => { const m = own(hullMaterial(g, { ...look, seed: 4, fine: true })); this.trash.push(m.userData.first, m.userData.u.uAO.value); return m; };
    const pool = (n, count, mat = this.plain) => { const m = new THREE.InstancedMesh(typeof n === 'string' ? shape(n) : own(n), mat, count); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.n = 0; this.g.add(m); own(m); return m; };
    yield; const N = port.berths.length, work = N * b0.workers.length, slots = N * b0.slots.length, cols = S.deck.cols, bays = Math.ceil(Math.max(0, ...port.spec.models.map((m) => m.shift)) / bayOf(S)) + 1; this.lids = new Map(); this.gates = new Map();
    this.pool = { box: pool('box', slots + work + N * S.deck.rows * 4 + (port.size.hold + N + 1) * 32), crate: pool('crate', slots * 2 + work * 2), petal: pool('petal', N * 8), slab: pool('slab', N * (cols * 5 + S.deck.rows + 14), own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55, envMapIntensity: 1.6 }))), disc: pool('disc', N, own(field())), bay: pool('bay', N * bays), rock: pool('rock', 64) };
    this.men = own(new Gang(this.g, port.spec.fleet, work * 2 + 20, { clips: ['carry', 'push', 'float', 'stand'] })); this.lag = new Map();
    // people at their posts: suits outside, crew in air behind glass. Only the nearest ones are drawn, see staff()
    { const f = port.spec.fleet, tint = CLOTH[f]; this.cloth = tint; this.folk = tint ? ['a', 'b', 'c'].map((name) => own(new Gang(this.g, 'crew', 8, { name, clips: ['stand'], look: { grime: .14, tint } }))) : []; for (const c of this.folk) c.ready.then(() => { const m = c.men?.mat; if (!m) return; const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('totalEmissiveRadiance=vColor.rgb*gE*uGlow;', 'totalEmissiveRadiance=vColor.rgb*gE*uGlow+diffuseColor.rgb*.9;'); }; const k = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => `inside-${k?.()}`; }); /* the light of the room they are in */ }
    yield; // the gear of this fleet, each shape once
    { const { l, s } = S.box, m = own(coat(style)), z0 = -Math.max(s * 1.6, hang(port) + s * .8), arms = 2, P = this.pool; for (const [k, [n, fn]] of Object.entries(style.parts)) { P[`g-${k}`] = pool(tool(fn), N * n, m); yield; } P.tube = pool(tool(style.hose.tube), N * S.lines * 19, m); P.cuff = pool(tool(style.hose.cuff), N * S.lines * 5, m); this.hue = style.hose.tones?.map((c) => new THREE.Color(c)); P.drone = pool(tool(style.drone), work + slots, m); yield;
      P.beam = pool(tool((k) => style.beam(k, s, z0, b0.wide[1] + s * .3, s * 6.6, b0.wide)), work, m); P.trolley = pool(tool((k) => style.trolley(k, s)), work, m); P.hook = pool(tool((k) => style.hook(k, l, s)), work, m); P.cable = pool(tool((k) => k.strut([-.5, 0, 0], [.5, 0, 0], 1, style.rope.col, M.bare, 6)), work * style.rope.n, m); };
    { const p = this.pool.disc; p.castShadow = p.receiveShadow = false; p.renderOrder = 3; } this.berths = port.berths.map((b) => { const g = new THREE.Group(), deck = new THREE.Group(), frame = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(...b.up), V(...b.side)).setPosition(...b.p); g.matrixAutoUpdate = false; g.matrix.copy(frame); g.add(deck); this.g.add(g); return { b, g, deck, frame, turn: new THREE.Quaternion().setFromRotationMatrix(frame) }; });
    yield; const dg = shape('deck'); yield; const dm = hull(dg); yield; const hg = port.spec.open ? null : shape('house'); yield; const hm = hg && hull(hg); for (const q of this.berths) { yield; const mast = own(SHAPES.mast(paint, S, face(q.b))), solid = new THREE.Mesh(mast, this.plain), top = new THREE.Mesh(dg, dm); yield; const dock = new THREE.Mesh(own(SHAPES.pad(paint, S, face(q.b))), this.plain); dock.castShadow = dock.receiveShadow = true; q.g.add(dock); if (style.cradle) { yield; const cg = own(SHAPES.cradle(paint, S, face(q.b))); yield; const c = new THREE.Mesh(cg, style.rooms ? this.plain : hull(cg)); /* rooms: LAB is in the skin of the port */ c.castShadow = c.receiveShadow = true; q.g.add(c); } for (const m of [solid, top]) m.castShadow = m.receiveShadow = true; q.g.add(solid); q.deck.add(top); if (hg) { q.house = new THREE.Mesh(hg, hm); q.house.castShadow = q.house.receiveShadow = true; q.g.add(q.house); } }
    yield; if (pier) { const g = shape('pier'); yield; const m = new THREE.Mesh(g, hull(g)); m.castShadow = m.receiveShadow = true; this.g.add(m); }
    this.f = 1; this.look = new Map(); this.bare = new Map(); this.tints = new Map(); this.lamps = lamps(); this.trash.push(this.lamps.pts.geometry, this.lamps.m); this.g.add(this.lamps.pts); this.windows();
    this.tone = Object.fromEntries(Object.entries(GOODS).map(([k, g]) => [k, new THREE.Color(g.col)])); for (const s of port.here) { yield; if (s.model.kind === 'rack') this.shell(s.model); } yield; this.update(0, 0);
  }

  put(name, m, tone) { const p = this.pool[name], n = p.userData.n; if (n >= p.instanceMatrix.count) return; p.setMatrixAt(n, m); if (tone) p.setColorAt(n, tone); p.userData.n++; }
  puff(p, size, life, tone, v) { if (this.puffs.length < 240) this.puffs.push({ p: p.clone(), size, life, a: 0, tone, v: v || V(0, 0, 0) }); }

  // dt: seconds that passed on the screen, for things that only look (jets, flashes)
  update(dt, height = 1000) {
    this.t += dt; const { port, S } = this, { l, s } = S.box, L = this.lamps, A = new THREE.Matrix4(), B = new THREE.Matrix4(), Q = new THREE.Quaternion(), p = V(0, 0, 0), z = V(0, 0, 0); L.start(); L.m.uniforms.uH.value = height; for (const k in this.pool) this.pool[k].userData.n = 0; this.men.begin();
    for (const f of port.fx.splice(0)) { p.set(...f.p); if (f.kind === 'fold') { this.puff(p, f.r * 1.5, 1.1, [1.6, 1.9, 2.6]); this.puff(p, f.r * .5, .5, [5, 5.4, 6]); } else this.puff(p, f.r * 5, .5, [1.4, 1.2, .8]); }
    this.fleet(dt, L); this.crew(dt, L); this.rocks(dt);
    for (const q of this.berths) {
      const b = q.b; q.up = lerp(b.deck0 ?? b.deck, b.deck, this.f); q.x = lerp(b.shift0 ?? b.shift, b.shift, this.f); const at = (a, u, w, out = V(0, 0, 0)) => out.set(a + q.x, u, w).applyMatrix4(q.frame), load = (x, a, u, w, turn = 0) => { const crate = x.form === 'crate', [L1, S1] = x.dim, k = S1 * .42; A.compose(at(a, u, w, p), turn ? Q.setFromAxisAngle(UP, turn).premultiply(q.turn) : q.turn, crate ? z.set(k, k, k) : z.set(L1, S1, S1)); this.put(crate ? 'crate' : 'box', A, crate ? this.tone[x.good] : this.tint(x)); };
      q.deck.position.set(q.x, q.up, 0); if (q.house) q.house.position.y = q.up; const nb = Math.ceil(q.x / bayOf(S) - .01); for (let i = 0; i < nb; i++) { const L1 = q.x / nb; A.compose(p.set((i + .5) * L1, q.up, 0).applyMatrix4(q.frame), q.turn, z.set(L1 / bayOf(S), 1, 1)); this.put('bay', A); }
      for (const x of b.slots) if (x.load) load(x.load, x.at[0], q.up, x.at[2]);
      for (const w of b.workers) this.worker(q, w, dt, at, load, L); this.hauls(q, dt, at, load, L); this.hangar(q, L);
      this.lines(q); this.arms(q, L); const pulse = b.ship && !['work', 'hold'].includes(b.ship.state) ? (this.t * 1.2 % 1 < .5 ? 1 : .15) : .6;
      for (const [a, w] of [[0, b.wide[0]], [b.long, b.wide[0]], [0, b.wide[1]], [b.long, b.wide[1]]]) L.add(at(a, q.up + s * .5, w, p), s * .3, 3.2 * pulse, 1.7 * pulse, .9 * pulse);
      for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; L.add(at(.6 - q.x, Math.cos(t) * b.r, Math.sin(t) * b.r, p), Math.min(b.r * .12, s * .3), .5 * pulse, 1.5 * pulse, 1.9 * pulse); }
    }
    this.puffs = this.puffs.filter((x) => (x.a += dt) < x.life); for (const x of this.puffs) { const k = 1 - x.a / x.life; x.p.addScaledVector(x.v, dt); L.add(x.p, x.size * (1.1 - k * .4), x.tone[0] * k * k, x.tone[1] * k * k, x.tone[2] * k * k); }
    for (const k in this.pool) { const m = this.pool[k]; m.count = m.userData.n; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } this.staff(); this.men.end(); L.end();
  }

  // a box of any size: middle, size and colour, in the frame F
  slab(F, x, y, z, a, b, c, tone) { const m = this.m1 ??= new THREE.Matrix4(); m.makeScale(a, b, c).setPosition(x, y, z).premultiply(F); this.put('slab', m, tone); }
  // ---- loads on their way between the deck and the stores, each under a small carrier. Gates open for them
  hauls(q, dt, at, load, L) {
    const { l, s } = this.S.box, b = q.b, m = new THREE.Matrix4(), r = new THREE.Quaternion(), open = this.port.spec.open, busy = new Set();
    for (const h of b.hauls) {
      const t = Math.max(0, h.t - TICK * (1 - this.f)), { p: [a, u, c], turn } = b.haulAt(h, t), y = turn * Math.PI / 2, crate = h.load.form === 'crate', S1 = h.load.dim[1]; load(h.load, a, q.up + u, c, y);
      const top = q.up + u + S1 * (crate ? .72 : 1), e = S1 * .5 * clamp((h.way === 'in' ? t : h.T - t) / .8); r.setFromAxisAngle(UP, y).premultiply(q.turn); m.compose(at(a, top, c, V(0, 0, 0)), r, V(e, e, e)); this.put('drone', m); L.add(at(a, top + e * .7, c, V(0, 0, 0)), e * .35, .5, 1.5, 1.9); busy.add(h.slot.at[2]); // the carrier unfolds on the load
    }
    if (open) return; const D = m.copy(q.frame).multiply(new THREE.Matrix4().makeTranslation(0, q.up, 0)); // one gate for each row, it slides up
    for (const x of b.slots) if (x.col === 0) { const id = `${b.id}:${x.at[2]}`, v = near(this.gates.get(id) || 0, busy.has(x.at[2]) ? 1 : 0, dt * this.port.pace / 1.6); this.gates.set(id, v); this.slab(D, l * .285, s * (1.72 + v * 1.2), x.at[2], s * .08, s * 1.22, s * 1.24, DOOR[this.port.spec.fleet][0]); if (v > .02) L.add(at(l * .3, q.up + s * 2.5, x.at[2], V(0, 0, 0)), s * .34, 2 * v, 1.6 * v, .8 * v); }
  }
  // ---- the iris and the field of a hangar
  hangar(q, L) {
    const b = q.b, u = this.port.pad(b), v = lerp(b.door0 ?? b.door, b.door, this.f), F = q.frame.clone().setPosition(...u).multiply(new THREE.Matrix4().makeTranslation(SHUTTLE.door - SHUTTLE.bay, 0, 0)), m = new THREE.Matrix4(), n = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < 8; i++) { m.copy(F).multiply(n.makeRotationX(i / 8 * Math.PI * 2 + Math.PI / 8)).multiply(n.makeTranslation(-.5 - (i % 2) * .06, IRIS, 0)).multiply(n.makeRotationZ(-v * 1.62)); this.put('petal', m); }
    if (v > .02) { m.copy(F).multiply(n.makeScale(1, IRIS, IRIS)); this.put('disc', m, c.setRGB(.5, 1.25, 1.9).multiplyScalar(v)); } const p = V(0, 0, 0); for (const z of [-3.6, 3.6]) for (const x of [-20, -12, -4]) L.add(p.set(x, IRIS * .7, z).applyMatrix4(F), .6, 1.6 * v, 1.7 * v, 1.8 * v); for (const z of [-1, 1]) L.add(p.set(.6, 0, z * (IRIS + .6)).applyMatrix4(F), .55, v > .02 ? 2.4 : .25, v > .02 ? 1.5 : 1.1, v > .02 ? .3 : 1.3);
  }
  // the colour of a container: from the racks of its ship, or one of the owners' colours
  tint(x) { if (!x.tint) return PAINT[x.id * 5 % PAINT.length]; let c = this.tints.get(x.tint); if (!c) this.tints.set(x.tint, c = new THREE.Color(...x.tint)); return c; }
  // ---- doors in the hull, only on ships that keep their cargo inside. The rules open them (Berth.doors); here the leaves of the model move, and the container stands on the floor of the room behind them while it is not on a worker.
  // It is put there or taken away only while the door is shut. A hull without a room has only the closed hatch: a dark opening shows there
  doors(s, v) {
    if (s.model.kind !== 'door') return; const lid = this.lids.get(s) || this.lids.set(s, []).get(s), b = s.berth?.ship === s ? s.berth : null, nose = s.model.mid + s.model.len / 2, m = (this.m2 ??= new THREE.Matrix4());
    s.model.cols.forEach(({ spots: [q] }, i) => {
      const w = b?.workers[i], r = b?.lids[i], j = r?.job, o = lid[i] ??= { on: 0, load: null }, on = r ? lerp(r.on0, r.on, this.f) : 0; if (s.model.room && on !== o.on) v.door(q.hold, on); o.on = on;
      if (!on) { o.load = null; return; } if (j?.way === 'in') o.load = w.load === j.load || !w.job || w.job !== j ? null : j.load; else if (j && !w.load && w.job !== j) o.load = j.load; // sold: from the floor to the worker. bought: from the worker to the floor
      m.makeTranslation(nose - q.a, q.u, -q.z).premultiply(v.g.matrix); if (o.load) { const x = o.load, crate = x.form === 'crate', [l1, s1] = x.dim, k = s1 * .42; (this.m3 ??= new THREE.Matrix4()).copy(m).scale(this.v3 = (this.v3 || V(0, 0, 0)).set(crate ? k : l1, crate ? k : s1, crate ? k : s1)); if (s.model.room) this.put(crate ? 'crate' : 'box', this.m3, crate ? this.tone[x.good] : this.tint(x)); }
      if (s.model.room) return; const h = q.s, l = h * 4.3, e = on * on * (3 - 2 * on), tone = DOOR[s.model.fleet] || DOOR.spc; this.slab(m, 0, h * .02, 0, l * .985, h * .03, h * 1.27, BLACK); for (const k of [-1, 1]) this.slab(m, 0, h * .07, k * h * (.32 + .62 * e), l * .985, h * .06, h * .63, tone[0]); });
  }
  // containers that hang outside: those that the port can move are taken out of the model (rackless) and drawn one by one, so every container that leaves is the one that was there
  shell(m) { return this.bare.get(m.id) || this.bare.set(m.id, rackless(this.model(m.id), m)).get(m.id); }
  racks(s, v) {
    if (!v.bare) { v.bare = true; const own = this.shell(s.model); v.g.traverse((x) => { const g = x.isMesh && x.userData.rack && own.get(x.geometry); if (g) x.geometry = g; }); }
    const m = new THREE.Matrix4(), units = this.model(s.model.id).info.units; for (const col of s.rack) for (const q of col) if (q.good) { seat(units[q.id], m).premultiply(v.g.matrix); this.put('box', m, this.tint(q)); }
  }
  // ---- arms and a gangway hold a ship and let people on board. They follow the lines that the survey tested (way() in port-site.js), and their looks come from port-gear.js. A place that does not move is not computed again
  arms(q, L) {
    const b = q.b, ship = b.ship, k = lerp(b.line0 ?? b.line, b.line, this.f), key = ship && k > .001 ? k : 0; let h = this.held.get(q); if (!h) this.held.set(q, h = { key: -1, ship: null, n: 0, list: [], tips: [] });
    if (h.key !== key || h.ship !== ship) { h.key = key; h.ship = ship; h.n = 0; h.tips.length = 0; const put = (name, m) => { const o = h.list[h.n] ??= { name, m: new THREE.Matrix4() }; o.name = `g-${name}`; o.m.copy(m).premultiply(q.frame); h.n++; };
      if (key) ship.model.ties.forEach((t, i) => { if (t.how === 'hose') return; const a = new Arm(t.path, t.how === 'walk' ? bit(k, .1, .9) : bit(k, i % 2 ? .06 : 0, i % 2 ? 1 : .94), thick(this.S, t.how) * .9, i, put), d = this.style[t.how](a); if (t.how === 'arm') h.tips.push(a.at(Math.max(.01, Math.min(a.len, d))).p.applyMatrix4(q.frame)); }); }
    for (let i = 0; i < h.n; i++) this.put(h.list[i].name, h.list[i].m); const [r, g, c] = this.style.end || this.style.light; for (const p of h.tips) L.add(p, this.S.box.s * .22, r * .9, g * .7, c * .7);
  }
  // ---- the rock that the miners of this port cut: far out, beside the lanes. A body is drawn with the size that its mass gives it, and at zero it is gone
  rocks() {
    const { port } = this, far = port.edge() * 1.5 + 600, m = this.m2 ??= new THREE.Matrix4(), v = this.v3 ||= V(0, 0, 0); this.spin ??= new THREE.Quaternion(); this.axis ??= V(.3, .9, .2).normalize();
    port.field.forEach((q, i) => { const a = i / port.field.length * Math.PI * 1.1 + .4, R = far * (.55 + .1 * (i % 3)); q.list.forEach((b, k) => { const r = radius(b); if (r < .2) return; let x = 0, y = 0; for (const c of b.id.split('.').slice(1)) { x += c === '1' ? -1 : 1.4; y += c === '1' ? .5 : -.8; } const r0 = Math.cbrt(3 * b.was / (4 * Math.PI * b.density)); this.spin.setFromAxisAngle(this.axis, i * 2.1 + k + this.t * .012); m.compose(v.set(far * .8 + (i % 2) * far * .12 + x * r0 * 1.7, Math.cos(a) * R + y * r0 * 1.7, Math.sin(a) * R + x * r0), this.spin, this.v4 = (this.v4 || V(0, 0, 0)).setScalar(r)); this.put('rock', m); }); });
  }

  // ---- ships
  fleet(dt, L) {
    const { port } = this, seen = new Set(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), p = V(0, 0, 0);
    for (const s of [...port.here, ...port.roster.filter((x) => x.trail)]) {
      seen.add(s); let v = this.ships.get(s); if (!v) { const u = this.model(s.model.id); v = u.instance(); v.g.matrixAutoUpdate = false; this.g.add(v.g); this.ships.set(s, v); v.up = null; }
      stance(s, q);
      if (!v.q || dt > 3) v.q = q.clone(); else v.q.slerp(q, 1 - Math.exp(-dt * port.pace * .25)); v.g.matrix.compose(p.set(...this.at(s.move)), v.q, ONE).multiply(m.makeTranslation(-s.model.mid, 0, 0)); v.g.updateMatrixWorld(true);
      if (s.model.kind === 'rack') this.racks(s, v); else this.doors(s, v);
      v.burn(s.state === 'burn' || (s.trail && !s.move.still && s.yaw > 3) ? 1 : s.model.mines && s.state === 'hold' && !s.move.still ? .4 : s.state === 'cross' ? .25 : 0, this.t);
      if (['cross', 'approach', 'dock', 'back', 'turn', 'hold'].includes(s.state) && (!s.move.still || s.state === 'turn') && Math.random() < dt * 5) { const e = Math.random() < .5 ? -1 : 1, w = V((Math.random() < .5 ? .42 : -.38) * s.model.len + s.model.mid, 0, e * Math.min(s.model.wide * .5, s.model.crew.u + 2)).applyMatrix4(v.g.matrix), a = V(0, 0, e).transformDirection(v.g.matrix); this.puff(w, s.model.len * .05, .7, [.5, .6, .75], a.multiplyScalar(s.model.len * .05)); }
      const w = s.model.wide * .4, on = this.t % 1.6 < .12 ? 5 : 0; for (const [x, y, r, g, b2] of [[.46, 0, 1, 1, 1], [-.44, 1, 1, .85, .6]]) L.add(V(x * s.model.len + s.model.mid, y * w, 0).applyMatrix4(v.g.matrix), s.model.len * .02, r * on, g * on, b2 * on);
    }
    for (const [s, v] of this.ships) if (!seen.has(s)) { this.drop(v); this.ships.delete(s); this.lids.delete(s); }
  }

  drop(v) { v.free(); }

  // ---- crew shuttles
  crew(dt, L) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(); for (const s of this.port.shuttles) {
      const [f, b] = this.van(s), u = this.model(f); let v = this.vans.get(s); if (!v) { v = u.instance(); v.g.matrixAutoUpdate = false; v.mid = (u.box.max.x + u.box.min.x) / 2; this.g.add(v.g); this.vans.set(s, v); }
      const X = V(...(s.state === 'rest' || s.state === 'land' || s.ready > 0 || (s.state === 'out' && s.move.p[0] < this.port.gate() - 1) ? [1, 0, 0] : s.close && s.state !== 'meet' ? [-1, 0, 0] : s.face)).normalize(); if (s.close || Math.abs(X.y) > .95) X.set(-1, 0, 0); const U = V(...(s.pad.up)); if (Math.abs(U.dot(X)) > .9) U.set(0, 0, 1).cross(X).normalize(); const Z = V(0, 0, 0).crossVectors(X, U).normalize(); U.crossVectors(Z, X); q.setFromRotationMatrix(m.makeBasis(X, U, Z));
      if (!v.q || dt > 3) v.q = q.clone(); else v.q.slerp(q, 1 - Math.exp(-dt * this.port.pace * 1.2)); v.g.matrix.compose(V(...this.at(s.move)), v.q, ONE).multiply(m.makeTranslation(-v.mid, 0, 0)); v.g.updateMatrixWorld(true); const fast = s.move.v / SHUTTLE.top[this.port.spec.size - 1]; v.burn(s.state === 'out' && s.ready <= 0 && !s.move.still ? .25 + fast * .5 : 0, this.t);
      const on = this.t * 1.1 % 1 < .14 ? 5 : .4; L.add(V(0, b, 0).applyMatrix4(v.g.matrix), 3.2, on, on * .9, on * .7); if (s.close && Math.random() < dt * 6) this.puff(V(...s.move.p), 2, .5, [.5, .6, .75], V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(5));
    }
  }
  van(s) { const l = this.rides; return [l[s.id % l.length], 2.6]; }

  // ---- crew, drones and cranes
  // state of the looks of a worker: how high the grip is (top), how far a pair stands apart (wide), where it looks (face). They follow softly, so nothing jumps
  worker(q, w, dt, at, load, L) {
    const { l, s } = this.S.box, [a, u, c] = this.at(w.move), m = new THREE.Matrix4(), t = V(0, 0, 0), going = w.move.v > .3, held = w.load || w.job?.load || w.job?.slot.load, crate = held?.form === 'crate', [l1, s1] = held?.dim || b0(q)?.dim || [l, s], o = this.look.get(w) || { top: s, wide: 1.3, face: 0, dip: 0 }, quick = dt > 3 ? 1e9 : dt * this.port.pace;
    o.top = near(o.top, crate ? s1 * .7 : s1, quick * s * .5); o.wide = near(o.wide, held && !crate ? l1 / 2 - 1.4 : 1.3, quick * l * .3); if (!w.move.still && Math.abs(w.move.way[0][2] - c) > .5) o.aim = w.move.way[0][2] > c ? -Math.PI / 2 : Math.PI / 2; o.face = near(o.face, o.aim ?? 0, quick * 2.5); this.look.set(w, o);
    // at a door the grip goes down into the ship and comes up again. Half way it takes the load, or leaves it. In a rack it only takes hold
    const x = Math.min(1, (w.last - (w.last - w.wait) * this.f) / w.grab || 0), deep = w.b?.ship?.model.kind === 'door' && !w.b.ship.model.room, into = w.job && w.move.still && !w.over && (w.phase === 'grab' && w.job.way === 'in' || w.phase === 'set' && w.job.way === 'out'), dip = into ? Math.sin(Math.min(1, x) * Math.PI) ** 2 * s1 * 1.35 * deep : 0, h = q.up + u - dip, stay = q.up + u;
    const has = into && deep ? (w.phase === 'grab' ? x < .5 && x < 1 : x > .5) && (w.load || w.job.load) : w.load, stand = (name, x2, up, z, turn, k, lean = 0) => { const r = new THREE.Quaternion().setFromAxisAngle(UP, turn); if (lean) r.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -lean)); m.compose(at(x2, up, z, t), r.premultiply(q.turn), V(k, k, k)); this.put(name, m); };
    // The crew has no floor here: it floats and holds the load. The body follows the hands late, so it leans back when the load starts and swings forward when it stops
    const man = (i, x2, up, z, turn, clip) => { const id = `${w.id ?? this.names(w)}:${i}`, g = this.lag.get(id) || { v: 0, k: 0, s: 0, ph: Math.random() }, v = w.move.v || 0, all = Math.min(1, dt * this.port.pace), n = Math.ceil(all / .1), dt2 = all / (n || 1), v0 = g.v; for (let i = 0; i < n; i++) { const a2 = clamp((v - v0) / all * .06, -.4, .4); g.s += ((a2 - g.k) * 9 - g.s * 4.2) * dt2; g.k += g.s * dt2; g.ph = (g.ph + dt2 / 6) % 1; } g.v = v; this.lag.set(id, g); const r = new THREE.Quaternion().setFromAxisAngle(UP, turn).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), g.k)); m.compose(at(x2, up, z, t), r.premultiply(q.turn), ONE); this.men.at(m, clip, g.ph, { who: id }); this.crewLight(at, x2, up + (clip === 'carry' ? -.6 : -.1), z, L, going, w); };
    if (w.kind === 'pair') { if (has) load(has, a, h, c); for (const d of [-1, 1]) man(d, a + d * o.wide, stay + o.top, c, d > 0 ? Math.PI : 0, has ? 'carry' : 'float'); }
    else if (w.kind === 'hand') { const f = o.face, back = s1 * .42 * .9 + .75; if (has) load(has, a, h, c, f); man(0, a - Math.cos(f) * back, stay - .35, c + Math.sin(f) * back, f, has ? 'push' : 'float'); }
    else if (w.kind === 'drone') { const k = s1 * .5; if (has) load(has, a, h, c); stand('drone', a, h + o.top, c, 0, k); L.add(at(a, h + o.top + k * .6, c, t), k * .8, .4, 1.4, 1.9); if (going && Math.random() < .25) this.puff(at(a, h + o.top + k * .4, c, t), k * 1.2, .35, [.3, .5, .7]); }
    else { const high = q.up + s * 6.3, q0 = q.turn, grip = h + o.top; if (has) load(has, a, h, c); m.compose(at(a, q.up, 0, t), q0, ONE); this.put('beam', m); m.compose(at(a, q.up + s * 6.1, c, t), q0, ONE); this.put('trolley', m); m.compose(at(a, grip, c, t), q0, V(l1 / l, 1, s1 / s)); this.put('hook', m);
      const len = Math.max(.1, high - grip), r = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2).premultiply(q0); { const { n, w: fat, gap, flat = 1 } = this.style.rope; for (let i = 0; i < n; i++) { const g1 = n > 1 ? (i % 2 ? 1 : -1) * gap * s : 0, g2 = n > 2 ? (i < 2 ? 1 : -1) * gap * s * (s1 / s) : 0; m.compose(at(a + g1, (high + grip) / 2 + s1 * .1, c + g2, t), r, V(len, s * fat, s * fat * flat)); this.put('cable', m); } } L.add(at(a, high, c, t), s * .42, 3.4, 2.9, 1.9); L.add(at(a, grip, c, t), s * .24, 2.6, 1.6, .5); }
  }
  // the panes of all fixed shapes and machines, one mesh
  windows() {
    const still = [], moving = []; this.g.updateMatrixWorld(true); this.g.traverse((o) => { const d = o.isMesh && o.geometry.userData; if (!d || !(d.men || d.panes)) return; (o.isInstancedMesh ? moving : still).push(o); });
    const n = still.reduce((k, o) => k + (o.geometry.userData.panes?.length || 0), 0) + moving.reduce((k, o) => k + (o.geometry.userData.panes?.length || 0) * o.instanceMatrix.count, 0); this.still = still; this.moving = moving; if (!n) return;
    const g = new THREE.PlaneGeometry(1, 1), m = glass(), w = this.glass = new THREE.InstancedMesh(g, m, n); this.trash.push(g, m, w); w.frustumCulled = false; w.renderOrder = 2; let i = 0; const A = new THREE.Matrix4(), root = this.g.matrixWorld.clone().invert(); for (const o of still) for (const p of o.geometry.userData.panes || []) w.setMatrixAt(i++, A.copy(root).multiply(o.matrixWorld).multiply(p)); this.fixed = w.count = i; this.g.add(w);
    w.onBeforeRender = (r, s, cam) => { if (cam.isPerspectiveCamera) { cam.getWorldPosition(this.eye ??= V(0, 0, 0)); if (this.seen && this.seen.distanceToSquared(this.eye) > 9) { clearTimeout(this.wait); this.wait = setTimeout(() => this.again?.(), 120); } } }; /* a port at rest is drawn again when the camera has moved, so that the people near it come */ }
  // who is near enough to be seen: at most 20 people in 260 m, the nearest first. Machines carry their people and their glass with them
  staff() {
  // the worker to follow: the same one while it has a job
  busy(b, i) { return this.eye?.job && this.eyeAt === i ? this.eye : b.workers.find((x) => x.load) || b.workers.find((x) => x.job) || b.workers[0]; }
    const w = this.glass; if (!w) return; if (this.eye) (this.seen ??= V(0, 0, 0)).copy(this.eye); let i = this.fixed; const A = this.m3 ??= new THREE.Matrix4(), B = this.m4 ??= new THREE.Matrix4(), root = B.copy(this.g.matrixWorld).invert(), eye = this.eye && this.eye.clone().applyMatrix4(root), near = [], add = (m, o) => { const p = V(0, 0, 0).setFromMatrixPosition(m), d = eye ? p.distanceTo(eye) : 1e9; if (d < 260) near.push({ d, p, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m)), o }); };
    if (eye) for (const o of this.still) for (const x of o.geometry.userData.men || []) add(new THREE.Matrix4().multiplyMatrices(root, o.matrixWorld).multiply(x.m), x);
    for (const o of this.moving) for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, A); for (const p of o.geometry.userData.panes || []) w.setMatrixAt(i++, new THREE.Matrix4().multiplyMatrices(A, p)); if (eye) for (const x of o.geometry.userData.men || []) add(new THREE.Matrix4().multiplyMatrices(A, x.m), x); }
    w.count = i; w.instanceMatrix.needsUpdate = true; for (const c of this.folk) c.begin(); near.sort((a, b) => a.d - b.d); const M = new THREE.Matrix4(); for (const { p, q, o } of near.slice(0, 20)) { const id = this.names(o); M.compose(p, q, ONE); (o.inside && this.folk.length ? this.folk[id % this.folk.length] : this.men).at(M, o.pose, (this.t / 6 + id * .37) % 1, o.inside && this.cloth ? { tint: this.cloth } : {}); } for (const c of this.folk) c.end(); }
  names(w) { this.ids ??= new Map(); if (!this.ids.has(w)) this.ids.set(w, this.ids.size); return this.ids.get(w); }
  // where a mover is on the screen: between its last two places
  at(m) { return m.p.map((x, i) => lerp(m.was[i], x, this.f)); }
  crewLight(at, a, u, c, L, going, w) { L.add(at(a, u + 1.8, c, V(0, 0, 0)), .34, 1.8, 1.9, 2.2); if (going && Math.random() < .3) this.puff(at(a - Math.cos(0) * .4, u + .9, c + Math.sin(0) * .4, V(0, 0, 0)), .8, .4, [.5, .55, .6]); }

  // ---- hoses: they come out of the edge of the deck along their line, a cuff in front, and pulse while something flows. Parked they hang under the edge
  lines(q) {
    const b = q.b, { l, s } = this.S.box, ship = b.ship, k = ship ? lerp(b.line0 ?? b.line, b.line, this.f) : 0, r = thick(this.S, 'hose') * .62, A = this.m2 ??= new THREE.Matrix4(), X = this.x1 ??= V(1, 0, 0), a = this.v5 ??= V(0, 0, 0), c = this.v6 ??= V(0, 0, 0), d = this.v7 ??= V(0, 0, 0), z = this.v8 ??= V(0, 0, 0), Q = this.q5 ??= new THREE.Quaternion(), fat = this.style.hose.fat; let i = 0;
    if (ship && k > .001) for (const t of ship.model.ties) { if (t.how !== 'hose') continue; const P = t.path, n = P.length - 1, e = clamp(k * (1.06 - i * .03)) * n, w = r * (1.1 - i++ * .12); a.set(P[0][0] - P[1][0], P[0][1] - P[1][1], P[0][2] - P[1][2]).normalize().transformDirection(q.frame); Q.setFromUnitVectors(X, a); a.set(...P[0]).applyMatrix4(q.frame); A.compose(a, Q, z.set(w, w, w)); this.put('cuff', A); // a joint that turns, and a short pipe from it into the edge of the deck
        Q.setFromAxisAngle(this.y1 ??= V(0, 1, 0), -Math.PI / 2).premultiply(q.turn); c.set(P[0][0], P[0][1], P[0][2] + s * .3).applyMatrix4(q.frame); A.compose(c, Q, z.set(s * .6, w, w)); this.put('tube', A, this.hue?.[0]); c.set(P[0][0], P[0][1], P[0][2] + s * .5).applyMatrix4(q.frame); A.compose(c, Q, z.set(w, w, w)); this.put('cuff', A);
      for (let j = 0; j < e; j++) { const f = Math.min(1, e - j); c.set(P[j][0] + (P[j + 1][0] - P[j][0]) * f, P[j][1] + (P[j + 1][1] - P[j][1]) * f, P[j][2] + (P[j + 1][2] - P[j][2]) * f).applyMatrix4(q.frame); d.copy(c).sub(a); const len = d.length(); if (len < 1e-3) continue; Q.setFromUnitVectors(X, d.divideScalar(len)); const g = w * fat[j % fat.length] * (b.flow ? 1 + .16 * Math.max(0, Math.sin(j * 1.3 - this.t * 7)) : 1); d.copy(a).add(c).multiplyScalar(.5); A.compose(d, Q, z.set(len * 1.05, g, g)); this.put('tube', A, this.hue?.[j % this.hue.length]); a.copy(c); if (this.style.hose.join?.includes(j + 1)) { A.compose(a, Q, z.set(w, w, w)); this.put('cuff', A); } }
      A.compose(a, Q, z.set(w * 1.1, w * 1.1, w * 1.1)); this.put('cuff', A); }
    for (; i < this.S.lines; i++) { a.set(q.x + l * (.3 + i * .5), q.up - s * .8, b.wide[0] - s * .4).applyMatrix4(q.frame); Q.setFromAxisAngle(this.z1 ??= V(0, 0, 1), -Math.PI / 2).premultiply(q.turn); A.compose(a, Q, z.set(s * .7, r, r)); this.put('tube', A, this.hue?.[i % this.hue.length]); a.set(q.x + l * (.3 + i * .5), q.up - s * 1.15, b.wide[0] - s * .4).applyMatrix4(q.frame); A.compose(a, Q, z.set(r, r, r)); this.put('cuff', A); }
  }

  // ---- what the camera can look at
  // from the open side of a berth: above the deck, a little out and to the side. From other sides the hull of the station can hide the work
  // Far below the deck, at a tall ship that lies on its side, the deck would be in the way: there it looks along the deck, across the ship
  side(i) { const q = this.berths[Math.min(i, this.berths.length - 1)], [, u, c] = this.at(this.busy(q.b, i).move); return (u < -this.S.box.s * 3 ? V(.42, .16, c < 0 ? .89 : -.89) : V(.5, .75, .45)).transformDirection(q.frame); }
  focus(what, i = 0) {
    const box = new THREE.Box3(), q = this.berths[Math.min(i, this.berths.length - 1)], b = q.b, { l, s } = this.S.box, wide = b.ship ? Math.min(b.ship.model.wide, b.clear) : b.clear * .5, near = (a, u, c, r) => { const p = V(a + b.shift, u, c).applyMatrix4(q.frame); box.min.copy(p).addScalar(-r); box.max.copy(p).addScalar(r); return box; };
    if (what === 'berth') { const e = V(0, 0, 0); for (const a of [Math.max(0, b.shift - l) - S0(s), b.shift + b.long + l * .5]) for (const u of [-Math.min(wide, b.deck), b.deck + s * 5]) for (const c of [-wide, Math.max(wide, b.wide[1])]) box.expandByPoint(e.set(a, u, c).applyMatrix4(q.frame)); return box; }
    if (what === 'work') { const w = this.eye = this.busy(b, i); this.eyeAt = i; const [a, u, c] = this.at(w.move); return near(a, q.up + u + s * .5, c, l * .62); }
    if (what === 'crew') { const s = this.port.shuttles[Math.min(i, this.port.shuttles.length - 1)], p = V(...this.at(s.move)); box.min.copy(p).addScalar(-13); box.max.copy(p).addScalar(13); return box; }
    if (what === 'ship') { const v = port1(this.port, i); if (v) { const p = V(...this.at(v.move)), r = V(v.model.len * .5, v.model.wide * .8, v.model.wide * .8); box.min.copy(p).sub(r); box.max.copy(p).add(r); return box; } }
    if (this.home) box.copy(this.home); for (const x of this.berths) box.expandByPoint(V(x.b.shift + x.b.long, 0, 0).add(V(...x.b.p))); return box; // the station with all its berths
  }
  labels() { return [...this.port.shuttles.filter((s) => s.state !== 'rest').map((s) => ({ id: s.name, text: s.name, sub: `${s.aboard} aboard`, at: V(...this.at(s.move)).add(V(0, 5, 0)), near: true })), ...this.port.here.map((s) => ({ id: s.name, text: s.name, sub: STATE[s.state], at: V(...this.at(s.move)).add(V(0, s.model.wide * .6, 0)), near: true }))]; }
  dispose() { clearTimeout(this.wait); this.again = null; for (const v of [...this.ships.values(), ...this.vans.values()]) this.drop(v); this.ships.clear(); this.vans.clear(); this.g.removeFromParent(); for (const l of this.bare.values()) for (const g of l.values()) { for (const k in g.attributes) g.deleteAttribute(k); g.dispose(); } for (const x of this.trash) x.dispose?.(); }
}
const bit = (t, a, b) => clamp((t - a) / (b - a)), UP = V(0, 1, 0), lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), b0 = (q) => q.b.ship?.model, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), near = (x, to, step) => (x < to ? Math.min(to, x + step) : Math.max(to, x - step)), BLACK = new THREE.Color('#020203');
const DOOR = { jsn: [new THREE.Color('#07090c'), new THREE.Color('#12151b')], spc: [new THREE.Color('#77756d'), new THREE.Color('#a9741f')], exu: [new THREE.Color('#6a7076'), new THREE.Color('#b08a2c')], nmb: [new THREE.Color('#d9d8d2'), new THREE.Color('#c98a1e')], uic: [new THREE.Color('#d9d8d2'), new THREE.Color('#2a45b4')], gfd: [new THREE.Color('#1a2440'), new THREE.Color('#9a7a3a')], mma: [new THREE.Color('#34303a'), new THREE.Color('#cfc6b2')] }; // plates and frame
// how far the cranes reach past the middle line of a ship, away from the deck: as far as the containers of the visitors
export const hang = (port) => Math.max(0, ...port.spec.models.flatMap((m) => m.cols.flatMap((c) => c.spots.map((q) => -q.z))));
// How a ship lies in space. At a berth it also rolls, so that its cargo faces the deck: see lie() in port-site.js
export function stance(s, q = new THREE.Quaternion()) {
  const { up, turn } = pose(s), U = V(...up), dir = V(-Math.cos(s.yaw), 0, 0).addScaledVector(V(0, 0, 0).crossVectors(U, V(1, 0, 0)), Math.sin(s.yaw)); q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, U, V(0, 0, 0).crossVectors(dir, U)));
  return turn ? q.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), turn)) : q;
}
// A container of a model, from its own axes: the matrix that draws it (seat), and whether a point of the model belongs to it (inside)
const across = ({ way: w, up: u }) => [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
export const seat = (q, m) => m.makeBasis(V(...q.way).multiplyScalar(q.l), V(...q.up).multiplyScalar(q.s), V(...across(q)).multiplyScalar(q.s)).setPosition(...q.p.map((x, i) => x - q.up[i] * q.s / 2));
const inside = (q, a, j) => { const d = [a[j] - q.p[0], a[j + 1] - q.p[1], a[j + 2] - q.p[2]], on = (e) => Math.abs(d[0] * e[0] + d[1] * e[1] + d[2] * e[2]); return on(q.way) <= q.l / 2 + .01 && on(q.up) <= q.s * .505 && on(across(q)) <= q.s * .505; };
// The meshes of a model without the containers that the port moves: Map mesh geometry -> the same geometry with a shorter index. The attributes belong to the model
function rackless(u, model) {
  const units = model.cols.flatMap((c) => c.spots.map((q) => u.info.units[q.id])), out = new Map(); for (const p of u.parts) { if (p.kind !== 'loose' || !p.geo) continue; const b = p.geo.boundingBox || (p.geo.computeBoundingBox(), p.geo.boundingBox), mine = units.filter((q) => b.containsPoint(V(...q.p))); if (!mine.length) continue;
    const a = p.geo.attributes.position.array, ix = p.geo.index?.array, n = ix ? ix.length : a.length / 3, keep = []; for (let i = 0; i < n; i += 3) { const v = [0, 1, 2].map((k) => (ix ? ix[i + k] : i + k)); if (!mine.some((q) => v.every((j) => inside(q, a, j * 3)))) keep.push(...v); }
    const g = new THREE.BufferGeometry(); for (const k in p.geo.attributes) g.setAttribute(k, p.geo.attributes[k]); g.setIndex(keep); g.boundingSphere = p.geo.boundingSphere; g.boundingBox = p.geo.boundingBox; out.set(p.geo, g); } return out;
}
const S0 = (s) => s * 1.5, port1 = (port, i) => port.here[Math.min(i, port.here.length - 1)];
export const STATE = { hold: 'waiting', cross: 'moving in', approach: 'on approach', dock: 'docking', connect: 'connecting', work: 'trading', release: 'casting off', back: 'backing out', turn: 'turning', burn: 'leaving' };
