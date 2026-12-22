// The living port: the drawing. It reads a Port (port.js) and shows it. It decides nothing and changes nothing in the rules.
import { THREE, hullMaterial } from './stage.js';
import { Kit, M } from './kit.js';
import { GOODS, SHUTTLE } from './port-data.js';
import { TICK, column } from './port.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const bayOf = (S) => S.box.s * 3;
const IRIS = 6.6;                                                    // radius of the mouth of a hangar, metres
const PAL = { void: '#050608', hull: '#a9a69c', hull2: '#5d6064', dark: '#1d1f22', truss: '#8b8d8c', trim: '#c4902f', suit: '#d8d6cc', visor: '#20303c', can: '#ffffff' };
// the owners of the containers in the holds
const PAINT = ['#8f3b2a', '#2f5f7a', '#c08a2a', '#d3d0c6', '#4c6b45', '#6d7278', '#7a4f6a', '#b5633a'].map((c) => new THREE.Color(c).multiplyScalar(.72));
const make = (pal, fn) => { const k = new Kit(pal, 3); fn(k); return k.build(); };

// ---------- shapes, each made once for a port
const SHAPES = {
  // one container, 1 x 1 x 1: it gets its length, its side and its colour when it is drawn. The same look as Yard.can
  box: () => make(PAL, (k) => { k.box(0, .5, 0, 1, .97, .97, 'can', M.plain, { bevel: 0 }); k.row(4, -.32, .32, (x) => k.box(x, .5, 0, .026, .995, .995, [.8, .8, .8], M.plain, { bevel: 0 })); for (const e of [-.49, .49]) k.box(e, .5, 0, .02, 1, 1, [.16, .16, .17], M.dark, { bevel: 0 }); }),
  crate: () => make(PAL, (k) => { k.box(0, .08, 0, 1.7, .16, 1.3, 'dark', M.dark); for (const [x, y, z, a] of [[-.4, .55, 0, .8], [.42, .5, .2, .7], [.4, .5, -.4, .55], [-.3, 1.2, .1, .55]]) k.box(x, y, z, a, a, a, 'can', M.plain, { bevel: .04 }); }),
  suit: () => make(PAL, (k) => { k.at(0, .95, 0, (q) => { q.cyl(-.36, .36, .27, .3, 0, 0, 'suit', M.cloth, 'round'); }, 0, 0, Math.PI / 2); k.ball(.02, 1.55, 0, .21, 'suit', M.plain, 1, 8); k.ball(.1, 1.56, 0, .16, 'visor', M.glass, 1, 8); k.box(-.32, 1.1, 0, .28, .72, .5, 'hull', M.plain, { bevel: .05 }); for (const z of [-.2, .2]) { k.strut([.02, .62, z * .6], [-.08, .05, z], .11, 'suit', M.cloth, 7); k.box(-.02, .02, z, .3, .12, .15, 'dark', M.dark); k.strut([0, 1.25, z * 1.4], [.5, 1.12, z * 1.5], .085, 'suit', M.cloth, 7); } k.box(0, .62, 0, .5, .06, .52, 'trim', M.plain); }),
  drone: () => make(PAL, (k) => { k.box(0, .35, 0, 1.6, .3, .8, 'hull', M.plain, { bevel: .08 }); k.box(.7, .3, 0, .3, .2, .5, 'dark', M.dark); for (const x of [-.7, .7]) for (const z of [-.6, .6]) { k.strut([x * .6, .35, z * .5], [x, .4, z], .06, 'hull2', M.bare); k.ball(x, .4, z, .14, 'dark', M.bare, 1, 6); k.strut([x * .5, .2, z * .5], [x * .5, -.02, z * .5], .05, 'trim', M.plain); } }),
  hose: () => { const g = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); g.rotateZ(Math.PI / 2); return g; },
  deck: (pal, S, b) => make(pal, (k) => { const { l, s } = S.box, [w0, w1] = b.wide, w = w1 - w0, c = (w0 + w1) / 2, L = b.long; k.at(0, 0, 0, (q) => { for (const z of [w0, w1]) q.truss(0, L, s * .55, -s * .5, z); }); k.row(S.deck.cols * 2 + 1, l * .2, L - l * .2, (x) => k.box(x, -s * .5, c, s * .16, s * .3, w, 'hull2', M.hull)); k.box(L / 2, -s * .28, c, L * .97, s * .08, w * .96, 'dark', M.dark);
    for (const q of b.slots) for (const x of [-.36, .36]) k.box(q.at[0] + l * x, -s * .12, q.at[2], s * .16, s * .22, s * 1.05, 'trim', M.haz); for (const z of [w0, w1]) k.box(L / 2, s * .02, z, L, s * .14, s * .16, 'hull', M.hull); k.box(l * .16, s * .5, w1 + s * .7, l * .3, s * 1.2, s * 1.1, 'hull', M.win);
  }),
  // closed stations: the store house at the mast, one gate for each row. It goes up and down with the deck, but it does not slide
  house: (pal, S, b) => make(pal, (k) => { const { l, s } = S.box, [w0, w1] = b.wide, w = w1 - w0, c = (w0 + w1) / 2;
    { k.box(-l * .27, s * 1.62, c, l * 1.06, s * 3.8, w, 'hull', M.win); for (const q of b.slots.filter((x) => x.col === 0)) { k.box(l * .262, s * 1.72, q.at[2], s * .04, s * 1.24, s * 1.24, 'void', M.dark, { bevel: .01 }); for (const e of [-1, 1]) k.box(l * .27, s * 1.72, q.at[2] + e * s * .67, s * .12, s * 1.34, s * .1, 'trim', M.haz, { bevel: .01 }); } } }),
  // one bay of the boom between the mast and the deck, 1 long: two rails with cross pieces. It is stretched a little to fit
  bay: (pal, S, b) => make(pal, (k) => { const { s } = S.box, [w0, w1] = b.wide, L = bayOf(S); for (const z of [w0, w1]) { k.box(0, -s * .2, z, L, s * .16, s * .2, 'truss', M.bare); k.box(0, -s * .8, z, L, s * .12, s * .14, 'truss', M.bare); k.strut([-L / 2, -s * .8, z], [L / 2, -s * .2, z], s * .06, 'truss', M.bare, 5); } k.box(0, -s * .3, (w0 + w1) / 2, s * .16, s * .2, w1 - w0, 'hull2', M.hull); for (const q of b.slots.filter((x) => x.col === 0)) for (const e of [-.3, .3]) k.box(0, -s * .1, q.at[2] + e * s, L, s * .1, s * .08, 'trim', M.haz); }),
  // hangar for one shuttle: a tube with an iris at its mouth. The mouth points along +x
  pad: (pal, S, b) => make(pal, (k) => { const u = -(b.clear + S.box.s * 2.5), D = SHUTTLE.door, R = IRIS, tube = (r, col, m, back) => k.loft((back ? [[D, r, r, u, 0], [-2, r, r, u, 0]] : [[-2, r, r, u, 0], [D, r, r, u, 0]]), 'round', col, m, { open: true });
    tube(R + .75, 'hull', M.win); tube(R + .1, 'hull2', M.hull, true); k.cyl(-3, -1.8, R + .9, R + .9, u, 0, 'hull2', M.hull); k.ring(D - .3, R + .5, .55, 1.1, 'hull2', M.bare, { y: u, n: 48 }); for (const x of [2, 9.5, 17]) k.ring(x, R + .7, .3, .7, 'hull2', M.bare, { y: u, n: 40 });
    k.box(D / 2 - 1, u - R + .75, 0, D - 3, .4, R * 1.1, 'dark', M.dark); for (const z of [-1, 1]) { k.box(D / 2 - 1, u - R + 1, z * 2.3, D - 4, .16, .5, 'trim', M.haz); k.box(D / 2 - 1, u + R * .72, z * R * .6, D - 6, .25, .5, 'visor', M.glow); }
    k.at(-1, 0, 0, (q) => q.truss(-b.r * .8, u + R + 1, 2.6), 0, 0, Math.PI / 2); k.box(-1, u + R, 0, 5, 4, 6, 'hull2', M.hull); }),
  petal: () => make(PAL, (k) => { const w = IRIS * Math.tan(Math.PI / 8); k.loft([[-.16, 1, 1], [.16, 1, 1]], [[w, 0], [-w, 0], [0, -IRIS * .99]], 'hull2', M.hull, { smooth: false }); k.box(.2, -.55, 0, .08, .5, w * 1.6, 'trim', M.haz, { bevel: .01 }); }),
  slab: () => make({ ...PAL, can: '#ffffff' }, (k) => k.box(0, 0, 0, 1, 1, 1, 'can', M.plain, { bevel: .01 })),
  disc: () => { const g = new THREE.CircleGeometry(1, 48); g.rotateY(Math.PI / 2); return g; },
  mast: (pal, S, b) => make(pal, (k) => { const s = S.box.s, H = b.top + s * 2; for (const z of [b.wide[0] + s * .6, b.wide[1] - s * .6]) k.at(-s * .4, -b.r * .2, z, (q) => q.truss(0, H, s * .6), 0, 0, Math.PI / 2); k.box(-s * .5, 0, b.wide[1] / 2, s * .9, s * .9, b.wide[1], 'hull2', M.hull); k.cyl(-s * 2, 0, b.r * .5, b.r * .7, 0, 0, 'hull2', M.hull); k.ring(0, b.r * .86, b.r * .14, b.r * .1, 'trim', M.haz, { n: 28 });
    if (b.port.spec.open) { const y = b.r * 1.05, l = S.box.l, T = b.top + s * 2.6; for (const z of [-.36, .36]) k.strut([s * .1, y, l * z], [s * .1, T, l * z], s * .11, 'truss', M.bare, 6); k.row(Math.ceil((T - y) / (s * 3)) + 1, y, T, (v) => k.box(s * .1, v, 0, s * .12, s * .16, l * .76, 'truss', M.bare)); k.box(s * .3, y - s * .1, 0, s * 2.2, s * 1.5, l * 1.16, 'hull', M.hull); k.box(s * .75, y + s * .68, 0, s * 1.2, s * .1, l * 1.02, 'dark', M.dark); for (const z of [-.54, .54]) k.box(s * .75, y + s * .7, l * z, s * 1.3, s * .16, s * .14, 'trim', M.haz); } }), // open stations: the frame that carries loads down the outside
  beam: (pal, S, b) => make(pal, (k) => { const s = S.box.s, z0 = -Math.max(s * 1.6, hang(b.port) + s * .8), z1 = b.wide[1] + s * .3, h = s * 6.6; k.at(0, h, 0, (q) => q.at(0, 0, 0, (p) => p.truss(-z1, -z0, s * .5), 0, Math.PI / 2, 0)); for (const z of [b.wide[0], b.wide[1]]) for (const x of [-.5, .5]) k.strut([x * s * 1.6, s * .1, z], [x * s * .5, h, z], s * .1, 'hull', M.hull, 6); for (const z of [b.wide[0], b.wide[1]]) k.box(0, s * .14, z, s * 2, s * .22, s * .3, 'trim', M.haz); }),
  trolley: (pal, S) => make(pal, (k) => { const s = S.box.s; k.box(0, s * 6.3, 0, s * .9, s * .45, s * .9, 'hull', M.hull); }),
  hook: (pal, S) => make(pal, (k) => { const { l, s } = S.box; k.box(0, s * .12, 0, l * .82, s * .12, s * .16, 'trim', M.haz); for (const x of [-.4, .4]) k.box(l * x, s * .06, 0, s * .16, s * .2, s * .98, 'hull2', M.hull); }),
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
  constructor(port, { model, pal, look, pier, home, rides }) {
    this.home = home; this.rides = rides; this.port = port; this.model = model; this.g = new THREE.Group(); this.S = port.size; this.ships = new Map(); this.vans = new Map(); this.puffs = []; this.trash = []; this.t = 0;
    const own = (x) => { this.trash.push(x); return x; }, S = this.S, paint = { ...PAL, ...pal }, b0 = port.berths[0];
    const shape = (n, b = b0) => own(SHAPES[n](paint, S, b, pier));
    this.plain = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .25, envMapIntensity: 2.2, emissive: '#ffffff', emissiveIntensity: .035 }));
    const hull = (g) => { const m = own(hullMaterial(g, { ...look, seed: 4, fine: true })); this.trash.push(m.userData.first, m.userData.u.uAO.value); return m; };
    const pool = (n, count, mat = this.plain) => { const m = new THREE.InstancedMesh(shape(n), mat, count); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.n = 0; this.g.add(m); own(m); return m; };
    const N = port.berths.length, work = N * b0.workers.length, slots = N * b0.slots.length, cols = S.deck.cols, bays = Math.ceil(Math.max(0, ...port.spec.models.map((m) => m.shift)) / bayOf(S)) + 1; this.lids = new Map(); this.gates = new Map();
    this.pool = { box: pool('box', slots + work + N * S.deck.rows * 4 + (port.size.hold + N + 1) * 32), crate: pool('crate', slots * 2 + work * 2), petal: pool('petal', N * 8), slab: pool('slab', N * (cols * 5 + S.deck.rows + 14), own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55, envMapIntensity: 1.6 }))), disc: pool('disc', N, own(field())), bay: pool('bay', N * bays), suit: pool('suit', work * 2), drone: pool('drone', work + slots), hose: pool('hose', port.berths.length * S.lines * 18, own(new THREE.MeshStandardMaterial({ color: '#3b3e41', roughness: .7, metalness: .3, side: THREE.DoubleSide }))), beam: pool('beam', work), trolley: pool('trolley', work), hook: pool('hook', work), cable: pool('hose', work * 2, own(new THREE.MeshStandardMaterial({ color: '#8a8d90', roughness: .4, metalness: .9 }))) };
    { const p = this.pool.disc; p.castShadow = p.receiveShadow = false; p.renderOrder = 3; } this.berths = port.berths.map((b) => { const g = new THREE.Group(), deck = new THREE.Group(), frame = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(...b.up), V(...b.side)).setPosition(...b.p); g.matrixAutoUpdate = false; g.matrix.copy(frame); g.add(deck); this.g.add(g); return { b, g, deck, frame, turn: new THREE.Quaternion().setFromRotationMatrix(frame) }; });
    const dg = shape('deck'), dm = hull(dg), hg = port.spec.open ? null : shape('house'), hm = hg && hull(hg); for (const q of this.berths) { const mast = own(SHAPES.mast(paint, S, q.b)), solid = new THREE.Mesh(mast, this.plain), top = new THREE.Mesh(dg, dm); const dock = new THREE.Mesh(own(SHAPES.pad(paint, S, q.b)), this.plain); dock.castShadow = dock.receiveShadow = true; q.g.add(dock); for (const m of [solid, top]) m.castShadow = m.receiveShadow = true; q.g.add(solid); q.deck.add(top); if (hg) { q.house = new THREE.Mesh(hg, hm); q.house.castShadow = q.house.receiveShadow = true; q.g.add(q.house); } }
    if (pier) { const g = shape('pier'), m = new THREE.Mesh(g, hull(g)); m.castShadow = m.receiveShadow = true; this.g.add(m); }
    this.f = 1; this.look = new Map(); this.bare = new Map(); this.tints = new Map(); this.lamps = lamps(); this.trash.push(this.lamps.pts.geometry, this.lamps.m); this.g.add(this.lamps.pts);
    this.tone = Object.fromEntries(Object.entries(GOODS).map(([k, g]) => [k, new THREE.Color(g.col)])); this.update(0, 0);
  }

  put(name, m, tone) { const p = this.pool[name], n = p.userData.n; if (n >= p.instanceMatrix.count) return; p.setMatrixAt(n, m); if (tone) p.setColorAt(n, tone); p.userData.n++; }
  puff(p, size, life, tone, v) { if (this.puffs.length < 240) this.puffs.push({ p: p.clone(), size, life, a: 0, tone, v: v || V(0, 0, 0) }); }

  // dt: seconds that passed on the screen, for things that only look (jets, flashes)
  update(dt, height = 1000) {
    this.t += dt; const { port, S } = this, { l, s } = S.box, L = this.lamps, A = new THREE.Matrix4(), B = new THREE.Matrix4(), Q = new THREE.Quaternion(), p = V(0, 0, 0), z = V(0, 0, 0); L.start(); L.m.uniforms.uH.value = height; for (const k in this.pool) this.pool[k].userData.n = 0;
    for (const f of port.fx.splice(0)) { p.set(...f.p); if (f.kind === 'fold') { this.puff(p, f.r * 1.5, 1.1, [1.6, 1.9, 2.6]); this.puff(p, f.r * .5, .5, [5, 5.4, 6]); } else this.puff(p, f.r * 5, .5, [1.4, 1.2, .8]); }
    this.fleet(dt, L); this.crew(dt, L);
    for (const q of this.berths) {
      const b = q.b; q.up = lerp(b.deck0 ?? b.deck, b.deck, this.f); q.x = lerp(b.shift0 ?? b.shift, b.shift, this.f); const at = (a, u, w, out = V(0, 0, 0)) => out.set(a + q.x, u, w).applyMatrix4(q.frame), load = (x, a, u, w, turn = 0) => { const crate = x.form === 'crate', [L1, S1] = x.dim, k = S1 * .42; A.compose(at(a, u, w, p), turn ? Q.setFromAxisAngle(UP, turn).premultiply(q.turn) : q.turn, crate ? z.set(k, k, k) : z.set(L1, S1, S1)); this.put(crate ? 'crate' : 'box', A, crate ? this.tone[x.good] : this.tint(x)); };
      q.deck.position.set(q.x, q.up, 0); if (q.house) q.house.position.y = q.up; const nb = Math.ceil(q.x / bayOf(S) - .01); for (let i = 0; i < nb; i++) { const L1 = q.x / nb; A.compose(p.set((i + .5) * L1, q.up, 0).applyMatrix4(q.frame), q.turn, z.set(L1 / bayOf(S), 1, 1)); this.put('bay', A); }
      for (const x of b.slots) if (x.load) load(x.load, x.at[0], q.up, x.at[2]);
      for (const w of b.workers) this.worker(q, w, dt, at, load, L); this.hauls(q, dt, at, load, L); this.hangar(q, L);
      this.lines(q, at, A, B, Q); this.arms(q); const pulse = b.ship && !['work', 'hold'].includes(b.ship.state) ? (this.t * 1.2 % 1 < .5 ? 1 : .15) : .6;
      for (const [a, w] of [[0, b.wide[0]], [b.long, b.wide[0]], [0, b.wide[1]], [b.long, b.wide[1]]]) L.add(at(a, q.up + s * .5, w, p), s * .9, 2.2 * pulse, 1.7 * pulse, .9 * pulse);
      for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; L.add(at(.6 - q.x, Math.cos(t) * b.r, Math.sin(t) * b.r, p), Math.min(b.r * .35, s * .8), .5 * pulse, 1.5 * pulse, 1.9 * pulse); }
    }
    this.puffs = this.puffs.filter((x) => (x.a += dt) < x.life); for (const x of this.puffs) { const k = 1 - x.a / x.life; x.p.addScaledVector(x.v, dt); L.add(x.p, x.size * (1.1 - k * .4), x.tone[0] * k * k, x.tone[1] * k * k, x.tone[2] * k * k); }
    for (const k in this.pool) { const m = this.pool[k]; m.count = m.userData.n; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } L.end();
  }

  // a box of any size: middle, size and colour, in the frame F
  slab(F, x, y, z, a, b, c, tone) { const m = this.m1 ??= new THREE.Matrix4(); m.makeScale(a, b, c).setPosition(x, y, z).premultiply(F); this.put('slab', m, tone); }
  // ---- loads on their way between the deck and the stores, each under a small carrier. Gates open for them
  hauls(q, dt, at, load, L) {
    const { l, s } = this.S.box, b = q.b, m = new THREE.Matrix4(), r = new THREE.Quaternion(), open = this.port.spec.open, busy = new Set();
    for (const h of b.hauls) {
      const t = Math.max(0, h.t - TICK * (1 - this.f)), { p: [a, u, c], turn } = b.haulAt(h, t), y = turn * Math.PI / 2, crate = h.load.form === 'crate', S1 = h.load.dim[1]; load(h.load, a, q.up + u, c, y);
      const top = q.up + u + S1 * (crate ? .72 : 1), e = S1 * .5 * clamp((h.way === 'in' ? t : h.T - t) / .8); r.setFromAxisAngle(UP, y).premultiply(q.turn); m.compose(at(a, top, c, V(0, 0, 0)), r, V(e, e, e)); this.put('drone', m); L.add(at(a, top + e * .7, c, V(0, 0, 0)), e * .9, .5, 1.5, 1.9); busy.add(h.slot.at[2]); // the carrier unfolds on the load
    }
    if (open) return; const D = m.copy(q.frame).multiply(new THREE.Matrix4().makeTranslation(0, q.up, 0)); // one gate for each row, it slides up
    for (const x of b.slots) if (x.col === 0) { const id = `${b.id}:${x.at[2]}`, v = near(this.gates.get(id) || 0, busy.has(x.at[2]) ? 1 : 0, dt * this.port.pace / 1.6); this.gates.set(id, v); this.slab(D, l * .285, s * (1.72 + v * 1.2), x.at[2], s * .08, s * 1.22, s * 1.24, DOOR[this.port.spec.fleet][0]); if (v > .02) L.add(at(l * .3, q.up + s * 2.5, x.at[2], V(0, 0, 0)), s * .9, 2 * v, 1.6 * v, .8 * v); }
  }
  // ---- the iris and the field of a hangar
  hangar(q, L) {
    const b = q.b, u = this.port.pad(b), v = lerp(b.door0 ?? b.door, b.door, this.f), F = q.frame.clone().setPosition(...u).multiply(new THREE.Matrix4().makeTranslation(SHUTTLE.door - SHUTTLE.bay, 0, 0)), m = new THREE.Matrix4(), n = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < 8; i++) { m.copy(F).multiply(n.makeRotationX(i / 8 * Math.PI * 2 + Math.PI / 8)).multiply(n.makeTranslation(-.5 - (i % 2) * .06, IRIS, 0)).multiply(n.makeRotationZ(-v * 1.62)); this.put('petal', m); }
    if (v > .02) { m.copy(F).multiply(n.makeScale(1, IRIS, IRIS)); this.put('disc', m, c.setRGB(.5, 1.25, 1.9).multiplyScalar(v)); } const p = V(0, 0, 0); for (const z of [-3.6, 3.6]) for (const x of [-20, -12, -4]) L.add(p.set(x, IRIS * .7, z).applyMatrix4(F), 1.2, 1.6 * v, 1.7 * v, 1.8 * v); for (const z of [-1, 1]) L.add(p.set(.6, 0, z * (IRIS + .6)).applyMatrix4(F), 1.5, v > .02 ? 2.4 : .25, v > .02 ? 1.5 : 1.1, v > .02 ? .3 : 1.3);
  }
  // the colour of a container: from the racks of its ship, or one of the owners' colours
  tint(x) { if (!x.tint) return PAINT[x.id * 5 % PAINT.length]; let c = this.tints.get(x.tint); if (!c) this.tints.set(x.tint, c = new THREE.Color(...x.tint)); return c; }
  // ---- doors in the hull, only on ships that keep their cargo inside. The model has the closed door; while a worker needs it, two leaves slide apart over a dark opening and the load comes out of it
  doors(s, v, dt) {
    if (s.model.kind !== 'door') return; const lid = this.lids.get(s) || this.lids.set(s, []).get(s), b = s.berth, tone = DOOR[s.model.fleet] || DOOR.spc, nose = s.model.mid + s.model.len / 2;
    s.model.cols.forEach(({ spots: [q] }, i) => { const w = b?.workers[i], j = w?.job, o = lid[i] ??= { on: 0 }, on = b?.ship === s && j && (j.way === 'in' ? w.phase === 'grab' || w.phase === 'fetch' && !w.over : w.phase === 'set' || w.phase === 'carry' && !w.over); o.on = near(o.on, on ? 1 : 0, dt * this.port.pace / 1.4); if (!o.on) return;
      const F = (this.m2 ??= new THREE.Matrix4()).makeTranslation(nose - q.a, q.u, -q.z).premultiply(v.g.matrix), h = q.s, l = h * 4.3, e = o.on * o.on * (3 - 2 * o.on);
      this.slab(F, 0, h * .02, 0, l * .985, h * .03, h * 1.27, BLACK); for (const k of [-1, 1]) this.slab(F, 0, h * .07, k * h * (.32 + .62 * e), l * .985, h * .06, h * .63, tone[0]); });
  }
  // containers that hang outside: those that the port can move are taken out of the model (rackless) and drawn one by one, so every container that leaves is the one that was there
  racks(s, v) {
    if (!v.bare) { v.bare = true; const own = this.bare.get(s.model.id) || this.bare.set(s.model.id, rackless(this.model(s.model.id), s.model)).get(s.model.id); v.g.traverse((x) => { const g = x.isMesh && x.userData.rack && own.get(x.geometry); if (g) x.geometry = g; }); }
    const m = new THREE.Matrix4(), units = this.model(s.model.id).info.units; for (const col of s.rack) for (const q of col) if (q.good) { seat(units[q.id], m).premultiply(v.g.matrix); this.put('box', m, this.tint(q)); }
  }
  // ---- two arms and a gangway hold a ship and let people on board. They reach from the edge of the deck to free places on the hull
  arms(q) {
    const b = q.b, ship = b.ship, k = lerp(b.line0 ?? b.line, b.line, this.f); if (!ship || k < .01) return; const { s, l } = this.S.box, F = new THREE.Matrix4(), X = V(0, 0, 0), Y = V(0, 0, 0), Z = V(0, 0, 0), tone = DOOR[ship.model.fleet] || DOOR.spc;
    ship.model.ties.slice(this.S.lines, this.S.lines + 3).forEach((t, i) => { const a = this.S.tube + t.a, d = clamp(a, q.x + l * .1, q.x + b.long - l * .1), from = V(d, q.up - s * .4, b.wide[0]), to = V(a, t.u, t.z), way = to.clone().sub(from), n = way.length(); if (n < 1) return; way.divideScalar(n); X.copy(way); Y.set(1, 0, 0).addScaledVector(X, -X.x).normalize(); Z.crossVectors(X, Y);
      const walk = i === 1, w = walk ? 2.4 : s * .34, L = n * k, h = walk ? 2.6 : w; F.makeBasis(X, Y, Z).setPosition(from).premultiply(q.frame); this.slab(F, L * .3, 0, 0, L * .6, w * 1.25, h * 1.25, ARM[0]); this.slab(F, L * .7, 0, 0, L * .6, w, h, walk ? ARM[1] : ARM[0]); this.slab(F, L - s * .1, 0, 0, s * .2, w * 2, h * 2, ARM[2]); });
  }

  // ---- ships
  fleet(dt, L) {
    const { port } = this, seen = new Set(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), p = V(0, 0, 0);
    for (const s of port.here) {
      seen.add(s); let v = this.ships.get(s); if (!v) { const u = this.model(s.model.id); v = u.instance(); v.g.matrixAutoUpdate = false; this.g.add(v.g); this.ships.set(s, v); v.up = null; }
      stance(s, q);
      if (!v.q || dt > 3) v.q = q.clone(); else v.q.slerp(q, 1 - Math.exp(-dt * port.pace * .25)); v.g.matrix.compose(p.set(...this.at(s.move)), v.q, ONE).multiply(m.makeTranslation(-s.model.mid, 0, 0)); v.g.updateMatrixWorld(true);
      if (s.model.kind === 'rack') this.racks(s, v); else this.doors(s, v, dt);
      v.burn(s.state === 'burn' ? 1 : s.state === 'cross' ? .25 : 0, this.t);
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
    const x = Math.min(1, (w.last - (w.last - w.wait) * this.f) / w.grab || 0), deep = w.b?.ship?.model.kind === 'door', into = w.job && w.move.still && !w.over && (w.phase === 'grab' && w.job.way === 'in' || w.phase === 'set' && w.job.way === 'out'), dip = into ? Math.sin(Math.min(1, x) * Math.PI) ** 2 * s1 * 1.35 * deep : 0, h = q.up + u - dip, stay = q.up + u;
    const has = into ? (w.phase === 'grab' ? x < .5 && x < 1 : x > .5) && (w.load || w.job.load) : w.load, stand = (name, x2, up, z, turn, k, lean = 0) => { const r = new THREE.Quaternion().setFromAxisAngle(UP, turn); if (lean) r.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -lean)); m.compose(at(x2, up, z, t), r.premultiply(q.turn), V(k, k, k)); this.put(name, m); };
    if (w.kind === 'pair') { if (has) load(has, a, h, c); for (const d of [-1, 1]) { const up = stay + o.top; stand('suit', a + d * o.wide, up, c, d > 0 ? Math.PI : 0, 1, 0); this.crewLight(at, a + d * o.wide, up, c, L, going, w); } }
    else if (w.kind === 'hand') { const f = o.face, back = s1 * .42 * .9 + .75; if (has) load(has, a, h, c, f); const z = c + Math.sin(f) * back, x2 = a - Math.cos(f) * back; stand('suit', x2, stay, z, f, 1, going ? .35 : 0); this.crewLight(at, x2, stay, z, L, going, w); }
    else if (w.kind === 'drone') { const k = s1 * .5; if (has) load(has, a, h, c); stand('drone', a, h + o.top, c, 0, k); L.add(at(a, h + o.top + k * .6, c, t), k * .8, .4, 1.4, 1.9); if (going && Math.random() < .25) this.puff(at(a, h + o.top + k * .4, c, t), k * 1.2, .35, [.3, .5, .7]); }
    else { const high = q.up + s * 6.3, q0 = q.turn, grip = h + o.top; if (has) load(has, a, h, c); m.compose(at(a, q.up, 0, t), q0, ONE); this.put('beam', m); m.compose(at(a, q.up, c, t), q0, ONE); this.put('trolley', m); m.compose(at(a, grip, c, t), q0, V(l1 / l, 1, s1 / s)); this.put('hook', m);
      const len = Math.max(.1, high - grip), r = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2).premultiply(q0); for (const d of [-.3, .3]) { m.compose(at(a + d * s, (high + grip) / 2, c, t), r, V(len, s * .025, s * .025)); this.put('cable', m); } L.add(at(a, high, c, t), s * 1.4, 2.4, 2, 1.2); L.add(at(a, grip, c, t), s * .7, 2, 1.2, .3); }
  }
  // where a mover is on the screen: between its last two places
  at(m) { return m.p.map((x, i) => lerp(m.was[i], x, this.f)); }
  crewLight(at, a, u, c, L, going, w) { L.add(at(a, u + 1.8, c, V(0, 0, 0)), .34, 1.8, 1.9, 2.2); if (going && Math.random() < .3) this.puff(at(a - Math.cos(0) * .4, u + .9, c + Math.sin(0) * .4, V(0, 0, 0)), .8, .4, [.5, .55, .6]); }

  // ---- umbilicals: they reach from the deck to the hull, bend, and pulse while something flows
  lines(q, at, A, B, Q) {
    const b = q.b, { l, s } = this.S.box, n = 18, X = V(1, 0, 0), ship = b.ship; for (let i = 0; i < this.S.lines; i++) {
      const h = ship?.model.ties[i], a = h ? clamp(this.S.tube + h.a - q.x, l * .1, b.long - l * .1) : l * (.3 + i * .5), from = V(a, q.up - s * .5, b.wide[0] - s * .4), stub = from.clone().add(V(0, -s * 1.2, -s * .4)), to = h && b.line > 0 ? stub.clone().lerp(V(this.S.tube + h.a - q.x, h.u, h.z), lerp(b.line0 ?? b.line, b.line, this.f) ** 1.5) : stub, r = s * .17 * (1.15 - i * .18), bow = V(0, 0, -from.distanceTo(to) * .28), last = at(from.x, from.y, from.z), now = V(0, 0, 0);
      for (let k = 1; k <= n; k++) { const t = k / n, e = 1 - t, c = from.clone().multiplyScalar(e * e).addScaledVector(from.clone().lerp(to, .5).add(bow), 2 * e * t).addScaledVector(to, t * t); at(c.x, c.y, c.z, now); const d = now.clone().sub(last), len = d.length(), fat = r * (b.flow ? 1 + .22 * Math.max(0, Math.sin(k * 1.3 - this.t * 7)) : 1) * (k % 3 ? 1 : 1.25); A.compose(last.clone().add(now).multiplyScalar(.5), Q.setFromUnitVectors(X, d.normalize()), V(len * 1.06, fat, fat)); this.put('hose', A); last.copy(now); } }
  }

  // ---- what the camera can look at
  // from the open side of a berth: above the deck, a little out and to the side. From other sides the hull of the station can hide the work
  side(i) { return V(.5, .75, .45).transformDirection(this.berths[Math.min(i, this.berths.length - 1)].frame); }
  focus(what, i = 0) {
    const box = new THREE.Box3(), q = this.berths[Math.min(i, this.berths.length - 1)], b = q.b, { l, s } = this.S.box, wide = b.ship ? Math.min(b.ship.model.wide, b.clear) : b.clear * .5, near = (a, u, c, r) => { const p = V(a + b.shift, u, c).applyMatrix4(q.frame); box.min.copy(p).addScalar(-r); box.max.copy(p).addScalar(r); return box; };
    if (what === 'berth') { const e = V(0, 0, 0); for (const a of [Math.max(0, b.shift - l) - S0(s), b.shift + b.long + l * .5]) for (const u of [-Math.min(wide, b.deck), b.deck + s * 5]) for (const c of [-wide, Math.max(wide, b.wide[1])]) box.expandByPoint(e.set(a, u, c).applyMatrix4(q.frame)); return box; }
    if (what === 'work') { const w = b.workers.find((x) => x.load) || b.workers.find((x) => x.job) || b.workers[0], hold = this.eye?.job && this.eyeAt === i ? this.eye : (this.eye = w); this.eyeAt = i; const [a, u, c] = this.at(hold.move); return near(a, q.up + u + s * .5, c, l * .62); }
    if (what === 'crew') { const s = this.port.shuttles[Math.min(i, this.port.shuttles.length - 1)], p = V(...this.at(s.move)); box.min.copy(p).addScalar(-13); box.max.copy(p).addScalar(13); return box; }
    if (what === 'ship') { const v = port1(this.port, i); if (v) { const p = V(...this.at(v.move)), r = V(v.model.len * .5, v.model.wide * .8, v.model.wide * .8); box.min.copy(p).sub(r); box.max.copy(p).add(r); return box; } }
    if (this.home) box.copy(this.home); for (const x of this.berths) box.expandByPoint(V(x.b.shift + x.b.long, 0, 0).add(V(...x.b.p))); return box; // the station with all its berths
  }
  labels() { return [...this.port.shuttles.filter((s) => s.state !== 'rest').map((s) => ({ id: s.name, text: s.name, sub: `${s.aboard} aboard`, at: V(...this.at(s.move)).add(V(0, 5, 0)), near: true })), ...this.port.here.map((s) => ({ id: s.name, text: s.name, sub: STATE[s.state], at: V(...this.at(s.move)).add(V(0, s.model.wide * .6, 0)), near: true }))]; }
  dispose() { for (const v of [...this.ships.values(), ...this.vans.values()]) this.drop(v); this.ships.clear(); this.vans.clear(); this.g.removeFromParent(); for (const l of this.bare.values()) for (const g of l.values()) { for (const k in g.attributes) g.deleteAttribute(k); g.dispose(); } for (const x of this.trash) x.dispose?.(); }
}
const UP = V(0, 1, 0), lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), b0 = (q) => q.b.ship?.model, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), near = (x, to, step) => (x < to ? Math.min(to, x + step) : Math.max(to, x - step)), BLACK = new THREE.Color('#020203');
const DOOR = { jsn: [new THREE.Color('#07090c'), new THREE.Color('#12151b')], spc: [new THREE.Color('#77756d'), new THREE.Color('#a9741f')], exu: [new THREE.Color('#6a7076'), new THREE.Color('#b08a2c')], nmb: [new THREE.Color('#d9d8d2'), new THREE.Color('#c98a1e')], gfd: [new THREE.Color('#1a2440'), new THREE.Color('#9a7a3a')], mma: [new THREE.Color('#34303a'), new THREE.Color('#cfc6b2')] }; // plates and frame
const ARM = ['#8b8d8c', '#d9d8d2', '#3a3d41'].map((c) => new THREE.Color(c));
// how far the cranes reach past the middle line of a ship, away from the deck: as far as the containers of the visitors
export const hang = (port) => Math.max(0, ...port.spec.models.flatMap((m) => m.cols.flatMap((c) => c.spots.map((q) => -q.z))));
// How a ship lies in space. At a berth it also rolls, so that its cargo faces the deck: see lie() in port-site.js
export function stance(s, q = new THREE.Quaternion()) {
  const U = V(...(s.berth ? s.berth.up : [0, 1, 0])), dir = V(-Math.cos(s.yaw), 0, 0).addScaledVector(V(0, 0, 0).crossVectors(U, V(1, 0, 0)), Math.sin(s.yaw)); q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, U, V(0, 0, 0).crossVectors(dir, U)));
  return s.berth && s.model.turn ? q.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), s.model.turn)) : q;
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
