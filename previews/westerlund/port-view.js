// The living port: the drawing. It reads a Port (port.js) and shows it. It decides nothing and changes nothing in the rules.
import { THREE, hullMaterial } from './stage.js';
import { Kit, M } from './kit.js';
import { GOODS, SHUTTLE } from './port-data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const IRIS = 6.6;                                                    // radius of the mouth of a hangar, metres
const PAL = { void: '#050608', hull: '#a9a69c', hull2: '#5d6064', dark: '#1d1f22', truss: '#8b8d8c', trim: '#c4902f', suit: '#d8d6cc', visor: '#20303c', can: '#ffffff' };
const make = (pal, fn) => { const k = new Kit(pal, 3); fn(k); return k.build(); };

// ---------- shapes, each made once for a port
const SHAPES = {
  // one load: a frame of real 12 m containers. 1, 8 or 64 of them; the hidden ones inside are left out
  box: (pal, S) => make(PAL, (k) => { const n = Math.round(Math.cbrt(S.box.cans)), l = S.box.l / n, s = S.box.s / n; for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) { if (n > 2 && [x, y, z].every((q) => q > 0 && q < n - 1)) continue; const c = V((x - (n - 1) / 2) * l, (y + .5) * s, (z - (n - 1) / 2) * s), t = .62 + .38 * k.r(); k.box(c.x, c.y, c.z, l * .94, s * .9, s * .9, [t, t, t], M.plain, { bevel: s * .03 }); if (n < 3) { for (const e of [-.47, .47]) k.box(c.x + l * e, c.y, c.z, s * .1, s * .96, s * .96, [.12, .12, .13], M.dark, { bevel: .01 }); k.row(n === 1 ? 7 : 3, c.x - l * .36, c.x + l * .36, (q) => k.box(q, c.y, c.z, s * .06, s * .94, s * .94, [t * .8, t * .8, t * .8], M.plain, { bevel: .01 })); } } }),
  crate: () => make(PAL, (k) => { k.box(0, .08, 0, 1.7, .16, 1.3, 'dark', M.dark); for (const [x, y, z, a] of [[-.4, .55, 0, .8], [.42, .5, .2, .7], [.4, .5, -.4, .55], [-.3, 1.2, .1, .55]]) k.box(x, y, z, a, a, a, 'can', M.plain, { bevel: .04 }); }),
  suit: () => make(PAL, (k) => { k.at(0, .95, 0, (q) => { q.cyl(-.36, .36, .27, .3, 0, 0, 'suit', M.cloth, 'round'); }, 0, 0, Math.PI / 2); k.ball(.02, 1.55, 0, .21, 'suit', M.plain, 1, 8); k.ball(.1, 1.56, 0, .16, 'visor', M.glass, 1, 8); k.box(-.32, 1.1, 0, .28, .72, .5, 'hull', M.plain, { bevel: .05 }); for (const z of [-.2, .2]) { k.strut([.02, .62, z * .6], [-.08, .05, z], .11, 'suit', M.cloth, 7); k.box(-.02, .02, z, .3, .12, .15, 'dark', M.dark); k.strut([0, 1.25, z * 1.4], [.5, 1.12, z * 1.5], .085, 'suit', M.cloth, 7); } k.box(0, .62, 0, .5, .06, .52, 'trim', M.plain); }),
  drone: () => make(PAL, (k) => { k.box(0, .35, 0, 1.6, .3, .8, 'hull', M.plain, { bevel: .08 }); k.box(.7, .3, 0, .3, .2, .5, 'dark', M.dark); for (const x of [-.7, .7]) for (const z of [-.6, .6]) { k.strut([x * .6, .35, z * .5], [x, .4, z], .06, 'hull2', M.bare); k.ball(x, .4, z, .14, 'dark', M.bare, 1, 6); k.strut([x * .5, .2, z * .5], [x * .5, -.02, z * .5], .05, 'trim', M.plain); } }),
  hose: () => { const g = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); g.rotateZ(Math.PI / 2); return g; },
  deck: (pal, S, b) => make(pal, (k) => { const { l, s } = S.box, [w0, w1] = b.wide, w = w1 - w0, c = (w0 + w1) / 2, L = b.long; k.at(0, 0, 0, (q) => { for (const z of [w0, w1]) q.truss(0, L, s * .55, -s * .5, z); }); k.row(S.deck.cols * 2 + 1, l * .2, L - l * .2, (x) => k.box(x, -s * .5, c, s * .16, s * .3, w, 'hull2', M.hull)); k.box(L / 2, -s * .28, c, L * .97, s * .08, w * .96, 'dark', M.dark);
    for (const q of b.slots) for (const x of [-.36, .36]) k.box(q.at[0] + l * x, -s * .12, q.at[2], s * .16, s * .22, s * 1.05, 'trim', M.haz); for (const z of [w0, w1]) k.box(L / 2, s * .02, z, L, s * .14, s * .16, 'hull', M.hull); k.box(l * .16, s * .5, w1 + s * .7, l * .3, s * 1.2, s * 1.1, 'hull', M.win);
    if (!b.port.spec.open) { k.box(-l * .27, s * 1.62, c, l * 1.06, s * 3.8, w, 'hull', M.win); for (const q of b.slots.filter((x) => x.col === 0)) { k.box(l * .262, s * 1.72, q.at[2], s * .04, s * 1.24, s * 1.24, 'void', M.dark, { bevel: .01 }); for (const e of [-1, 1]) k.box(l * .27, s * 1.72, q.at[2] + e * s * .67, s * .12, s * 1.34, s * .1, 'trim', M.haz, { bevel: .01 }); } } }), // closed stations: the store house behind the deck, one gate for each row
  // hangar for one shuttle: a tube with an iris at its mouth. The mouth points along +x
  pad: (pal, S, b) => make(pal, (k) => { const u = -(b.clear + S.box.s * 2.5), D = SHUTTLE.door, R = IRIS, tube = (r, col, m, back) => k.loft((back ? [[D, r, r, u, 0], [-2, r, r, u, 0]] : [[-2, r, r, u, 0], [D, r, r, u, 0]]), 'round', col, m, { open: true });
    tube(R + .75, 'hull', M.win); tube(R + .1, 'hull2', M.hull, true); k.cyl(-3, -1.8, R + .9, R + .9, u, 0, 'hull2', M.hull); k.ring(D - .3, R + .5, .55, 1.1, 'hull2', M.bare, { y: u, n: 48 }); for (const x of [2, 9.5, 17]) k.ring(x, R + .7, .3, .7, 'hull2', M.bare, { y: u, n: 40 });
    k.box(D / 2 - 1, u - R + .75, 0, D - 3, .4, R * 1.1, 'dark', M.dark); for (const z of [-1, 1]) { k.box(D / 2 - 1, u - R + 1, z * 2.3, D - 4, .16, .5, 'trim', M.haz); k.box(D / 2 - 1, u + R * .72, z * R * .6, D - 6, .25, .5, 'visor', M.glow); }
    k.at(-1, 0, 0, (q) => q.truss(-b.r * .8, u + R + 1, 2.6), 0, 0, Math.PI / 2); k.box(-1, u + R, 0, 5, 4, 6, 'hull2', M.hull); }),
  petal: () => make(PAL, (k) => { const w = IRIS * Math.tan(Math.PI / 8); k.loft([[-.16, 1, 1], [.16, 1, 1]], [[w, 0], [-w, 0], [0, -IRIS * .99]], 'hull2', M.hull, { smooth: false }); k.box(.2, -.55, 0, .08, .5, w * 1.6, 'trim', M.haz, { bevel: .01 }); }),
  slab: () => make({ ...PAL, can: '#ffffff' }, (k) => k.box(0, 0, 0, 1, 1, 1, 'can', M.plain, { bevel: .01 })),
  collar: () => { const g = new THREE.CylinderGeometry(1, 1, 1, 56, 1, true); g.rotateZ(Math.PI / 2); return g; },
  disc: () => { const g = new THREE.CircleGeometry(1, 48); g.rotateY(Math.PI / 2); return g; },
  mast: (pal, S, b) => make(pal, (k) => { const s = S.box.s, H = b.top + s * 2; for (const z of [b.wide[0] + s * .6, b.wide[1] - s * .6]) k.at(-s * .4, -b.r * .2, z, (q) => q.truss(0, H, s * .6), 0, 0, Math.PI / 2); k.box(-s * .5, 0, b.wide[1] / 2, s * .9, s * .9, b.wide[1], 'hull2', M.hull); k.cyl(-s * 2, 0, b.r * .5, b.r * .7, 0, 0, 'hull2', M.hull); k.ring(0, b.r * .86, b.r * .14, b.r * .1, 'trim', M.haz, { n: 28 });
    if (b.port.spec.open) { const y = b.r * 1.05, l = S.box.l, T = b.top + s * 2.6; for (const z of [-.36, .36]) k.strut([s * .1, y, l * z], [s * .1, T, l * z], s * .11, 'truss', M.bare, 6); k.row(Math.ceil((T - y) / (s * 3)) + 1, y, T, (v) => k.box(s * .1, v, 0, s * .12, s * .16, l * .76, 'truss', M.bare)); k.box(s * .3, y - s * .1, 0, s * 2.2, s * 1.5, l * 1.16, 'hull', M.hull); k.box(s * .75, y + s * .68, 0, s * 1.2, s * .1, l * 1.02, 'dark', M.dark); for (const z of [-.54, .54]) k.box(s * .75, y + s * .7, l * z, s * 1.3, s * .16, s * .14, 'trim', M.haz); } }), // open stations: the frame that carries loads down the outside
  beam: (pal, S, b) => make(pal, (k) => { const s = S.box.s, z0 = -s * 1.6, z1 = b.wide[1] + s * .3, h = s * 4.4; k.at(0, h, 0, (q) => q.at(0, 0, 0, (p) => p.truss(-z1, -z0, s * .5), 0, Math.PI / 2, 0)); for (const z of [b.wide[0], b.wide[1]]) for (const x of [-.5, .5]) k.strut([x * s * 1.6, s * .1, z], [x * s * .5, h, z], s * .1, 'hull', M.hull, 6); for (const z of [b.wide[0], b.wide[1]]) k.box(0, s * .14, z, s * 2, s * .22, s * .3, 'trim', M.haz); }),
  trolley: (pal, S) => make(pal, (k) => { const s = S.box.s; k.box(0, s * 4.1, 0, s * .9, s * .45, s * .9, 'hull', M.hull); }),
  hook: (pal, S) => make(pal, (k) => { const { l, s } = S.box; k.box(0, s * .12, 0, l * .82, s * .12, s * .16, 'trim', M.haz); for (const x of [-.4, .4]) k.box(l * x, s * .06, 0, s * .16, s * .2, s * .98, 'hull2', M.hull); }),
  pier: (pal, S, b, pier) => make(pal, (k) => { const s = S.box.s * 1.6; k.truss(pier.from, pier.x, s * 1.2); k.cyl(pier.x - s * 2.5, pier.x + s * .5, s * 1.7, s * 1.7, 0, 0, 'hull', M.win, 'oct'); for (let i = 0; i < pier.arms; i++) { const t = (i + (pier.arms > 2 ? .5 : 0)) / pier.arms * Math.PI * 2, c = Math.cos(t), z = Math.sin(t); k.at(0, 0, 0, (q) => { q.at(pier.x - s, 0, 0, (p) => p.truss(0, pier.reach, s), 0, 0, Math.PI / 2); q.strut([pier.x - s * 8, 0, 0], [pier.x - s, pier.reach * .6, 0], s * .13, 'truss', M.bare, 6); q.box(pier.x - s * .8, pier.reach, 0, s * 1.8, s * 1.8, s * 1.8, 'hull', M.win); }, t); } }),
};

// ---------- a force field: a thin skin of light with waves that run to the rim. tube: the skin of a collar, else a disc
const field = (tube) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 vU;varying vec3 vC;void main(){vU=uv;vC=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nvC=instanceColor;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vU;varying vec3 vC;uniform float uT;void main(){${tube ? 'float r=vU.y,k=.035+.5*pow(abs(r*2.-1.),14.)+.03*sin(r*60.-uT*4.)+.02*sin(vU.x*100.6);' : 'vec2 p=vU*2.-1.;float r=length(p),k=.13+.75*pow(r,9.)+.09*sin(r*34.-uT*5.)+.05*sin(p.y*46.)*sin(p.x*46.);'}gl_FragColor=vec4(vC*max(k,0.),1.);}` });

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
    const N = port.berths.length, work = N * b0.workers.length, slots = N * b0.slots.length, lids = port.size.hold + N, glow = (tube) => own(field(tube)); this.lids = new Map(); this.gates = new Map();
    this.pool = { box: pool('box', slots * 2 + work * 2), crate: pool('crate', slots * 2 + work * 2), petal: pool('petal', N * 8), slab: pool('slab', lids * S.deck.cols * 7 + N * S.deck.rows, own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55, envMapIntensity: 1.6 }))), disc: pool('disc', N, glow(false)), sleeve: pool('collar', N, glow(true)), suit: pool('suit', work * 2), drone: pool('drone', work + slots), hose: pool('hose', port.berths.length * S.lines * 18, own(new THREE.MeshStandardMaterial({ color: '#3b3e41', roughness: .7, metalness: .3, side: THREE.DoubleSide }))), beam: pool('beam', work), trolley: pool('trolley', work), hook: pool('hook', work), cable: pool('hose', work * 2, own(new THREE.MeshStandardMaterial({ color: '#8a8d90', roughness: .4, metalness: .9 }))) };
    for (const n of ['disc', 'sleeve']) { const p = this.pool[n]; p.castShadow = p.receiveShadow = false; p.renderOrder = 3; } this.berths = port.berths.map((b) => { const g = new THREE.Group(), deck = new THREE.Group(), frame = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(...b.up), V(...b.side)).setPosition(...b.p); g.matrixAutoUpdate = false; g.matrix.copy(frame); g.add(deck); this.g.add(g); return { b, g, deck, frame, turn: new THREE.Quaternion().setFromRotationMatrix(frame) }; });
    const dg = shape('deck'), dm = hull(dg); for (const q of this.berths) { const mast = own(SHAPES.mast(paint, S, q.b)), solid = new THREE.Mesh(mast, this.plain), top = new THREE.Mesh(dg, dm); const dock = new THREE.Mesh(own(SHAPES.pad(paint, S, q.b)), this.plain); dock.castShadow = dock.receiveShadow = true; q.g.add(dock); for (const m of [solid, top]) m.castShadow = m.receiveShadow = true; q.g.add(solid); q.deck.add(top); q.tube = new THREE.Mesh(this.pool.hose.geometry, this.pool.hose.material); q.tube.castShadow = true; q.g.add(q.tube); }
    if (pier) { const g = shape('pier'), m = new THREE.Mesh(g, hull(g)); m.castShadow = m.receiveShadow = true; this.g.add(m); }
    this.lamps = lamps(); this.trash.push(this.lamps.pts.geometry, this.lamps.m); this.g.add(this.lamps.pts);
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
      const b = q.b, sink = (w) => (w.phase === 'grab' && w.job?.way === 'in' ? clamp(w.wait / w.grab) : w.phase === 'set' && w.job?.way === 'out' ? 1 - clamp(w.wait / w.grab) : 0) * s * 1.15, at = (a, u, w, out = V(0, 0, 0)) => out.set(a, u, w).applyMatrix4(q.frame), load = (x, a, u, w, turn = 0) => { const crate = GOODS[x.good].way === 'crate', k = crate ? s * .42 : 1; A.compose(at(a, u, w, p), turn ? Q.setFromAxisAngle(V(0, 1, 0), turn).premultiply(q.turn) : q.turn, z.set(k, k, k)); this.put(crate ? 'crate' : 'box', A, this.tone[x.good]); };
      q.deck.position.y = b.deck; const reach = Math.max(.05, S.tube * (b.line || (b.ship && b.ship.state === 'connect' ? b.line : 0))); q.tube.scale.set(reach, b.r * .52, b.r * .52); q.tube.position.x = reach / 2;
      for (const x of b.slots) if (x.load) load(x.load, x.at[0], b.deck, x.at[2]);
      for (const w of b.workers) if (w.phase === 'grab' && w.job?.way === 'in' && !w.load && w.move.still) load({ good: w.job.good }, w.move.p[0], b.deck + w.move.p[1] - sink(w), w.move.p[2]); // it comes up out of the ship
      b.workers.forEach((w, i) => this.worker(q, w, i, at, (x, a, u, c, f) => load(x, a, u - sink(w), c, f), L)); this.hauls(q, dt, at, L); this.hangar(q, L);
      this.lines(q, at, A, B, Q); const pulse = b.ship && !['work', 'hold'].includes(b.ship.state) ? (this.t * 1.2 % 1 < .5 ? 1 : .15) : .6;
      for (const [a, w] of [[0, b.wide[0]], [b.long, b.wide[0]], [0, b.wide[1]], [b.long, b.wide[1]]]) L.add(at(a, b.deck + s * .5, w, p), s * .9, 2.2 * pulse, 1.7 * pulse, .9 * pulse);
      for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; L.add(at(.6, Math.cos(t) * b.r, Math.sin(t) * b.r, p), Math.min(b.r * .35, s * .8), .5 * pulse, 1.5 * pulse, 1.9 * pulse); }
    }
    this.puffs = this.puffs.filter((x) => (x.a += dt) < x.life); for (const x of this.puffs) { const k = 1 - x.a / x.life; x.p.addScaledVector(x.v, dt); L.add(x.p, x.size * (1.1 - k * .4), x.tone[0] * k * k, x.tone[1] * k * k, x.tone[2] * k * k); }
    for (const k in this.pool) { const m = this.pool[k]; m.count = m.userData.n; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } L.end();
  }

  // a box of any size: middle, size and colour, in the frame F
  slab(F, x, y, z, a, b, c, tone) { const m = this.m1 ??= new THREE.Matrix4(); m.makeScale(a, b, c).setPosition(x, y, z).premultiply(F); this.put('slab', m, tone); }
  // ---- loads on their way between the deck and the stores, each under a small carrier. Gates open for them
  hauls(q, dt, at, L) {
    const { l, s } = this.S.box, b = q.b, m = new THREE.Matrix4(), r = new THREE.Quaternion(), open = this.port.spec.open, busy = new Set();
    for (const h of b.hauls) {
      const P = b.path(h.slot); let d = clamp(h.way === 'in' ? h.t / h.T : 1 - h.t / h.T) * P.slice(1).reduce((n, p, i) => n + dist(p, P[i]), 0), i = 0; while (i < P.length - 2 && d > dist(P[i + 1], P[i])) { d -= dist(P[i + 1], P[i]); i++; }
      const f = clamp(d / (dist(P[i + 1], P[i]) || 1)), [a, u, c] = P[i].map((x, k) => x + (P[i + 1][k] - x) * f), turn = open ? (i === 1 ? f : i > 1 ? 1 : 0) * Math.PI / 2 : 0, crate = GOODS[h.load.good].way === 'crate', k = crate ? s * .42 : 1; r.setFromAxisAngle(UP, turn).premultiply(q.turn);
      m.compose(at(a, b.deck + u, c, V(0, 0, 0)), r, V(k, k, k)); this.put(crate ? 'crate' : 'box', m, this.tone[h.load.good]); const t = b.deck + u + s * (crate ? .72 : .98), e = s * .5; m.compose(at(a, t, c, V(0, 0, 0)), r, V(e, e, e)); this.put('drone', m); L.add(at(a, t + e * .7, c, V(0, 0, 0)), e * .9, .5, 1.5, 1.9); busy.add(h.slot.at[2]);
    }
    if (open) return; const D = m.copy(q.frame).multiply(new THREE.Matrix4().makeTranslation(0, b.deck, 0)); // one gate for each row, it slides up
    for (const x of b.slots) if (x.col === 0) { const id = `${b.id}:${x.at[2]}`, v = near(this.gates.get(id) || 0, busy.has(x.at[2]) ? 1 : 0, dt * this.port.pace / 1.6); this.gates.set(id, v); this.slab(D, l * .285, s * (1.72 + v * 1.2), x.at[2], s * .08, s * 1.22, s * 1.24, DOOR[this.port.spec.fleet][0]); if (v > .02) L.add(at(l * .3, b.deck + s * 2.5, x.at[2], V(0, 0, 0)), s * .9, 2 * v, 1.6 * v, .8 * v); }
  }
  // ---- the iris and the field of a hangar, and the field between the dock and the nose of a ship
  hangar(q, L) {
    const b = q.b, u = this.port.pad(b), v = b.door, F = q.frame.clone().setPosition(...u).multiply(new THREE.Matrix4().makeTranslation(SHUTTLE.door - SHUTTLE.bay, 0, 0)), m = new THREE.Matrix4(), n = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < 8; i++) { m.copy(F).multiply(n.makeRotationX(i / 8 * Math.PI * 2 + Math.PI / 8)).multiply(n.makeTranslation(-.5 - (i % 2) * .06, IRIS, 0)).multiply(n.makeRotationZ(-v * 1.62)); this.put('petal', m); }
    if (v > .02) { m.copy(F).multiply(n.makeScale(1, IRIS, IRIS)); this.put('disc', m, c.setRGB(.5, 1.25, 1.9).multiplyScalar(v)); } const p = V(0, 0, 0); for (const z of [-3.6, 3.6]) for (const x of [-20, -12, -4]) L.add(p.set(x, IRIS * .7, z).applyMatrix4(F), 1.2, 1.6 * v, 1.7 * v, 1.8 * v); for (const z of [-1, 1]) L.add(p.set(.6, 0, z * (IRIS + .6)).applyMatrix4(F), 1.5, v > .02 ? 2.4 : .25, v > .02 ? 1.5 : 1.1, v > .02 ? .3 : 1.3);
    if (b.line > .02) { const len = (this.S.tube + b.ship?.model.len * .05 || this.S.tube) * b.line; m.copy(q.frame).multiply(n.makeTranslation(len / 2, 0, 0)).multiply(n.makeScale(len, b.r, b.r)); this.put('sleeve', m, c.setRGB(.4, 1, 1.5).multiplyScalar(b.line)); }
  }
  // ---- cargo doors of a ship that hides its cargo: a low frame, a dark shaft and two leaves that slide apart
  doors(s, v, dt) {
    const { l, s: h } = this.S.box, lid = this.lids.get(s) || this.lids.set(s, []).get(s), work = s.berth && ['connect', 'work'].includes(s.state), tone = DOOR[s.model.fleet], top = s.model.mid + s.model.len / 2; let was = -1;
    s.model.hatches.forEach((q, i) => { if (Math.abs(q.a - was) < l * 1.15 && was >= 0) return; was = q.a; const on = work && s.berth.workers.some((w) => w.job && w.cols[0] === i), o = lid[i] = near(lid[i] || 0, on ? 1 : 0, dt * this.port.pace / 2.2); if (i && s.hold0 < s.model.hatches.length && !o) return; const x = 0, y = 0, F = (this.m2 ??= new THREE.Matrix4()).makeRotationZ(-q.tilt).setPosition(top - q.a, q.u, 0).premultiply(v.g.matrix);
      this.slab(F, x, y - h * .5, 0, l * 1.12, h * 1.1, h * 1.3, tone[0]); if (o > .01) this.slab(F, x, y + h * .03, 0, l * 1.02, h * .08, h * 1.1, BLACK); for (const e of [-1, 1]) { this.slab(F, x + e * l * .54, y + h * .06, 0, h * .1, h * .16, h * 1.3, tone[1]); this.slab(F, x, y + h * .12, e * h * (.29 + .57 * o), l * 1.05, h * .07, h * .58, tone[0]); } });
  }
  // racks of a ship that carries its cargo outside show what is in the hold. The last containers go first
  racks(s, v) {
    if (!v.racks) { v.racks = []; v.g.traverse((x) => { if (x.isMesh && x.userData.rack) { const g = new THREE.BufferGeometry(); for (const k in x.geometry.attributes) g.setAttribute(k, x.geometry.attributes[k]); g.index = x.geometry.index; g.boundingSphere = x.geometry.boundingSphere; g.boundingBox = x.geometry.boundingBox; x.geometry = g; v.racks.push([g, g.index ? g.index.count : g.attributes.position.count, x.userData.rack]); } }); }
    let n = 0; for (const g in GOODS) if (GOODS[g].way !== 'line') n += s.hold[g]; if (s.berth) for (const w of s.berth.workers) if (w.job?.way === 'in' && ['fetch', 'grab'].includes(w.phase)) n++; const f = clamp(n / s.hold0); if (f === v.full) return; v.full = f; const all = v.racks.reduce((a, r) => a + r[2], 0); let left = Math.round(all * f);
    for (const [g, count, cans] of v.racks) { const k = Math.min(cans, left); left -= k; g.setDrawRange(0, Math.round(count / cans) * k); }
  }

  // ---- ships
  fleet(dt, L) {
    const { port } = this, seen = new Set(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), p = V(0, 0, 0);
    for (const s of port.here) {
      seen.add(s); let v = this.ships.get(s); if (!v) { const u = this.model(s.model.id); v = u.instance(); v.g.matrixAutoUpdate = false; this.g.add(v.g); this.ships.set(s, v); v.up = null; }
      const up = s.berth ? s.berth.up : [0, 1, 0], U = V(...up), dir = V(-Math.cos(s.yaw), 0, 0).addScaledVector(V(0, 0, 0).crossVectors(U, V(1, 0, 0)), Math.sin(s.yaw)); q.setFromRotationMatrix(m.makeBasis(dir, U, V(0, 0, 0).crossVectors(dir, U)));
      if (!v.q || dt > 3) v.q = q.clone(); else v.q.slerp(q, 1 - Math.exp(-dt * port.pace * .25)); v.g.matrix.compose(p.set(...s.move.p), v.q, ONE).multiply(m.makeTranslation(-s.model.mid, 0, 0)); v.g.updateMatrixWorld(true);
      if (s.model.open) this.racks(s, v); else this.doors(s, v, dt);
      v.burn(s.state === 'burn' ? 1 : s.state === 'cross' ? .25 : 0, this.t);
      if (['cross', 'approach', 'dock', 'back', 'turn', 'hold'].includes(s.state) && (!s.move.still || s.state === 'turn') && Math.random() < dt * 5) { const e = Math.random() < .5 ? -1 : 1, w = V((Math.random() < .5 ? .42 : -.38) * s.model.len + s.model.mid, 0, e * Math.min(s.model.wide * .5, s.model.hatches[0].u + 2)).applyMatrix4(v.g.matrix), a = V(0, 0, e).transformDirection(v.g.matrix); this.puff(w, s.model.len * .05, .7, [.5, .6, .75], a.multiplyScalar(s.model.len * .05)); }
      const w = s.model.wide * .4, on = this.t % 1.6 < .12 ? 5 : 0; for (const [x, y, r, g, b2] of [[.46, 0, 1, 1, 1], [-.44, 1, 1, .85, .6]]) L.add(V(x * s.model.len + s.model.mid, y * w, 0).applyMatrix4(v.g.matrix), s.model.len * .02, r * on, g * on, b2 * on);
    }
    for (const [s, v] of this.ships) if (!seen.has(s)) { this.drop(v); this.ships.delete(s); this.lids.delete(s); }
  }

  drop(v) { for (const [g] of v.racks || []) { for (const k in g.attributes) g.deleteAttribute(k); g.index = null; g.dispose(); } v.free(); } // the attributes belong to the model

  // ---- crew shuttles
  crew(dt, L) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(); for (const s of this.port.shuttles) {
      const [f, b] = this.van(s), u = this.model(f); let v = this.vans.get(s); if (!v) { v = u.instance(); v.g.matrixAutoUpdate = false; v.mid = (u.box.max.x + u.box.min.x) / 2; this.g.add(v.g); this.vans.set(s, v); }
      const X = V(...(s.state === 'rest' || s.state === 'land' || s.ready > 0 || (s.state === 'out' && s.move.p[0] < this.port.gate() - 1) ? [1, 0, 0] : s.close && s.state !== 'meet' ? [-1, 0, 0] : s.face)).normalize(); if (s.close || Math.abs(X.y) > .95) X.set(-1, 0, 0); const U = V(...(s.pad.up)); if (Math.abs(U.dot(X)) > .9) U.set(0, 0, 1).cross(X).normalize(); const Z = V(0, 0, 0).crossVectors(X, U).normalize(); U.crossVectors(Z, X); q.setFromRotationMatrix(m.makeBasis(X, U, Z));
      if (!v.q || dt > 3) v.q = q.clone(); else v.q.slerp(q, 1 - Math.exp(-dt * this.port.pace * 1.2)); v.g.matrix.compose(V(...s.move.p), v.q, ONE).multiply(m.makeTranslation(-v.mid, 0, 0)); v.g.updateMatrixWorld(true); const fast = s.move.v / SHUTTLE.top[this.port.spec.size - 1]; v.burn(s.state === 'out' && s.ready <= 0 && !s.move.still ? .25 + fast * .5 : 0, this.t);
      const on = this.t * 1.1 % 1 < .14 ? 5 : .4; L.add(V(0, b, 0).applyMatrix4(v.g.matrix), 3.2, on, on * .9, on * .7); if (s.close && Math.random() < dt * 6) this.puff(V(...s.move.p), 2, .5, [.5, .6, .75], V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(5));
    }
  }
  van(s) { const l = this.rides; return [l[s.id % l.length], 2.6]; }

  // ---- crew, drones and cranes
  worker(q, w, i, at, load, L) {
    const { l, s } = this.S.box, b = q.b, [a, u, c] = w.move.p, h = b.deck + u, m = new THREE.Matrix4(), t = V(0, 0, 0), going = w.move.v > .3, y = V(0, 1, 0), aim = !w.move.still ? Math.atan2(-(w.move.way[0][2] - c), w.move.way[0][0] - a) : w.face || 0; if (going) w.face = aim;
    const stand = (name, x, up, z, turn, k, lean = 0) => { const r = new THREE.Quaternion().setFromAxisAngle(y, turn); if (lean) r.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -lean)); m.compose(at(x, up, z, t), r.premultiply(q.turn), V(k, k, k)); this.put(name, m); };
    if (w.kind === 'pair') { if (w.load) load(w.load, a, h, c); const e = w.load || w.phase === 'grab' ? l / 2 + .75 : 1.3, up = h + (w.load ? s * .5 - 1 : 0); for (const d of [-1, 1]) { stand('suit', a + d * e, up, c, w.load || w.phase === 'grab' ? (d > 0 ? Math.PI : 0) : w.face || 0, 1, going ? .5 : 0); this.crewLight(at, a + d * e, up, c, L, going, w); } }
    else if (w.kind === 'hand') { const k = s * .42, f = w.face || 0; if (w.load) load(w.load, a, h, c, f); const back = w.load ? k * .9 + .75 : 0; stand('suit', a - Math.cos(f) * back, h, c + Math.sin(f) * back, f, 1, going ? .5 : 0); this.crewLight(at, a - Math.cos(f) * back, h, c + Math.sin(f) * back, L, going, w); }
    else if (w.kind === 'drone') { const k = s * .55, top = w.load ? (GOODS[w.load.good].way === 'crate' ? s * .7 : s) : 0; if (w.load) load(w.load, a, h, c); stand('drone', a, h + top, c, w.load ? 0 : w.face || 0, k); L.add(at(a, h + top + k * .6, c, t), k * .8, .4, 1.4, 1.9); if (going && Math.random() < .25) this.puff(at(a, h + top + k * .4, c, t), k * 1.2, .35, [.3, .5, .7]); }
    else { const high = b.deck + s * 4; if (w.load) load(w.load, a, h, c); const grip = h + (w.load && GOODS[w.load.good].way === 'crate' ? s * .7 : s), q0 = q.turn; m.compose(at(a, b.deck, 0, t), q0, ONE); this.put('beam', m); m.compose(at(a, b.deck, c, t), q0, ONE); this.put('trolley', m); m.compose(at(a, grip, c, t), q0, ONE); this.put('hook', m);
      const len = Math.max(.1, high - grip), r = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2).premultiply(q0); for (const d of [-.3, .3]) { m.compose(at(a + d * s, (high + grip) / 2, c, t), r, V(len, s * .025, s * .025)); this.put('cable', m); } L.add(at(a, high, c, t), s * 1.4, 2.4, 2, 1.2); L.add(at(a, grip, c, t), s * .7, 2, 1.2, .3); }
  }
  crewLight(at, a, u, c, L, going, w) { L.add(at(a, u + 1.8, c, V(0, 0, 0)), .34, 1.8, 1.9, 2.2); if (going && Math.random() < .3) this.puff(at(a - Math.cos(w.face || 0) * .4, u + .9, c + Math.sin(w.face || 0) * .4, V(0, 0, 0)), .8, .4, [.5, .55, .6]); }

  // ---- umbilicals: they reach from the deck to the hull, bend, and pulse while something flows
  lines(q, at, A, B, Q) {
    const b = q.b, { l, s } = this.S.box, n = 18, X = V(1, 0, 0), ship = b.ship; for (let i = 0; i < this.S.lines; i++) {
      const h = ship?.model.hatches[Math.min(i, ship.model.hatches.length - 1)], from = V(l * (.35 + i * 1.2), b.deck - s * .5, b.wide[0] * .5), stub = from.clone().add(V(0, -s * 1.2, -s * .4)), to = h && b.line > 0 ? stub.clone().lerp(V(this.S.tube + h.a + l * .62, h.u, 0), b.line ** 1.5) : stub, r = s * .17 * (1.15 - i * .18), bow = V(0, 0, -from.distanceTo(to) * .28), last = at(from.x, from.y, from.z), now = V(0, 0, 0);
      for (let k = 1; k <= n; k++) { const t = k / n, e = 1 - t, c = from.clone().multiplyScalar(e * e).addScaledVector(from.clone().lerp(to, .5).add(bow), 2 * e * t).addScaledVector(to, t * t); at(c.x, c.y, c.z, now); const d = now.clone().sub(last), len = d.length(), fat = r * (b.flow ? 1 + .22 * Math.max(0, Math.sin(k * 1.3 - this.t * 7)) : 1) * (k % 3 ? 1 : 1.25); A.compose(last.clone().add(now).multiplyScalar(.5), Q.setFromUnitVectors(X, d.normalize()), V(len * 1.06, fat, fat)); this.put('hose', A); last.copy(now); } }
  }

  // ---- what the camera can look at
  focus(what, i = 0) {
    const box = new THREE.Box3(), q = this.berths[Math.min(i, this.berths.length - 1)], b = q.b, { l, s } = this.S.box, wide = b.ship ? Math.min(b.ship.model.wide, b.clear) : b.clear * .5, near = (a, u, c, r) => { const p = V(a, u, c).applyMatrix4(q.frame); box.min.copy(p).addScalar(-r); box.max.copy(p).addScalar(r); return box; };
    if (what === 'berth') { const e = V(0, 0, 0); for (const a of [-S0(s), b.long + l * .5]) for (const u of [-Math.min(wide, b.deck), b.deck + s * 5]) for (const c of [-wide, Math.max(wide, b.wide[1])]) box.expandByPoint(e.set(a, u, c).applyMatrix4(q.frame)); return box; }
    if (what === 'work') { const w = b.workers.find((x) => x.load) || b.workers.find((x) => x.job) || b.workers[0], hold = this.eye?.job && this.eyeAt === i ? this.eye : (this.eye = w); this.eyeAt = i; const [a, u, c] = hold.move.p; return near(a, b.deck + u + s * .5, c, l * .62); }
    if (what === 'crew') { const s = this.port.shuttles[Math.min(i, this.port.shuttles.length - 1)], p = V(...s.move.p); box.min.copy(p).addScalar(-13); box.max.copy(p).addScalar(13); return box; }
    if (what === 'ship') { const v = port1(this.port, i); if (v) { const p = V(...v.move.p), r = V(v.model.len * .5, v.model.wide * .8, v.model.wide * .8); box.min.copy(p).sub(r); box.max.copy(p).add(r); return box; } }
    if (this.home) box.copy(this.home); for (const x of this.berths) box.expandByPoint(V(x.b.long, 0, 0).add(V(...x.b.p))); return box; // the station with all its berths
  }
  labels() { return [...this.port.shuttles.filter((s) => s.state !== 'rest').map((s) => ({ id: s.name, text: s.name, sub: `${s.aboard} aboard`, at: V(...s.move.p).add(V(0, 5, 0)), near: true })), ...this.port.here.map((s) => ({ id: s.name, text: s.name, sub: STATE[s.state], at: V(...s.move.p).add(V(0, s.model.wide * .6, 0)), near: true }))]; }
  dispose() { for (const v of [...this.ships.values(), ...this.vans.values()]) this.drop(v); this.ships.clear(); this.vans.clear(); this.g.removeFromParent(); for (const x of this.trash) x.dispose?.(); }
}
const UP = V(0, 1, 0), clamp = (x) => Math.min(1, Math.max(0, x)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), near = (x, to, step) => (x < to ? Math.min(to, x + step) : Math.max(to, x - step)), BLACK = new THREE.Color('#020203');
const DOOR = { jsn: [new THREE.Color('#07090c'), new THREE.Color('#12151b')], spc: [new THREE.Color('#77756d'), new THREE.Color('#a9741f')], exu: [new THREE.Color('#6a7076'), new THREE.Color('#b08a2c')] }; // plates and frame
const S0 = (s) => s * 1.5, port1 = (port, i) => port.here[Math.min(i, port.here.length - 1)];
export const STATE = { hold: 'waiting', cross: 'moving in', approach: 'on approach', dock: 'docking', connect: 'connecting', work: 'trading', release: 'casting off', back: 'backing out', turn: 'turning', burn: 'leaving' };
