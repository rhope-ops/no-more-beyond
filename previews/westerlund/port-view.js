// The living port: the drawing. It reads a Port (port.js) and shows it. It decides nothing and changes nothing in the rules.
import { THREE, hullMaterial } from './stage.js';
import { Kit, M } from './kit.js';
import { GOODS, SHUTTLE } from './port-data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const PAL = { hull: '#a9a69c', hull2: '#5d6064', dark: '#1d1f22', truss: '#8b8d8c', trim: '#c4902f', suit: '#d8d6cc', visor: '#20303c', can: '#ffffff' };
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
    for (const q of b.slots) for (const x of [-.36, .36]) k.box(q.at[0] + l * x, -s * .12, q.at[2], s * .16, s * .22, s * 1.05, 'trim', M.haz); for (const z of [w0, w1]) k.box(L / 2, s * .02, z, L, s * .14, s * .16, 'hull', M.hull); k.box(l * .16, s * .5, w1 + s * .7, l * .3, s * 1.2, s * 1.1, 'hull', M.win); }),
  pad: (pal, S, b) => make(pal, (k) => { const u = -(b.clear + S.box.s * 2.5), a = SHUTTLE.bay; k.at(1, 0, 0, (q) => q.truss(-b.r * .8 - 0, u + 5, 2.6), 0, 0, Math.PI / 2); k.strut([1, u + 7, 0], [a, u - 3.4, 0], .7, 'hull2', M.bare); k.box(a, u - 3.6, 0, 16, .7, 11, 'hull2', M.hull); k.box(a, u - 3.2, 0, 14, .16, 1.2, 'trim', M.haz); for (const z of [-5.2, 5.2]) k.box(a, u - 3.1, z, 16, .3, .5, 'trim', M.haz); k.box(1.5, u - 1, 0, 5, 6, 8, 'hull', M.win); }),
  mast: (pal, S, b) => make(pal, (k) => { const s = S.box.s, H = b.top + s * 2; for (const z of [b.wide[0] + s * .6, b.wide[1] - s * .6]) k.at(-s * .4, -b.r * .2, z, (q) => q.truss(0, H, s * .6), 0, 0, Math.PI / 2); k.box(-s * .5, 0, b.wide[1] / 2, s * .9, s * .9, b.wide[1], 'hull2', M.hull); k.cyl(-s * 2, 0, b.r * .5, b.r * .7, 0, 0, 'hull2', M.hull); k.ring(0, b.r * .86, b.r * .14, b.r * .1, 'trim', M.haz, { n: 28 }); }),
  beam: (pal, S, b) => make(pal, (k) => { const s = S.box.s, z0 = -s * 1.6, z1 = b.wide[1] + s * .3, h = s * 4.4; k.at(0, h, 0, (q) => q.at(0, 0, 0, (p) => p.truss(-z1, -z0, s * .5), 0, Math.PI / 2, 0)); for (const z of [b.wide[0], b.wide[1]]) for (const x of [-.5, .5]) k.strut([x * s * 1.6, s * .1, z], [x * s * .5, h, z], s * .1, 'hull', M.hull, 6); for (const z of [b.wide[0], b.wide[1]]) k.box(0, s * .14, z, s * 2, s * .22, s * .3, 'trim', M.haz); }),
  trolley: (pal, S) => make(pal, (k) => { const s = S.box.s; k.box(0, s * 4.1, 0, s * .9, s * .45, s * .9, 'hull', M.hull); }),
  hook: (pal, S) => make(pal, (k) => { const { l, s } = S.box; k.box(0, s * .12, 0, l * .82, s * .12, s * .16, 'trim', M.haz); for (const x of [-.4, .4]) k.box(l * x, s * .06, 0, s * .16, s * .2, s * .98, 'hull2', M.hull); }),
  pier: (pal, S, b, pier) => make(pal, (k) => { const s = S.box.s * 1.6; k.truss(pier.from, pier.x, s * 1.2); k.cyl(pier.x - s * 2.5, pier.x + s * .5, s * 1.7, s * 1.7, 0, 0, 'hull', M.win, 'oct'); for (let i = 0; i < pier.arms; i++) { const t = (i + (pier.arms > 2 ? .5 : 0)) / pier.arms * Math.PI * 2, c = Math.cos(t), z = Math.sin(t); k.at(0, 0, 0, (q) => { q.at(pier.x - s, 0, 0, (p) => p.truss(0, pier.reach, s), 0, 0, Math.PI / 2); q.strut([pier.x - s * 8, 0, 0], [pier.x - s, pier.reach * .6, 0], s * .13, 'truss', M.bare, 6); q.box(pier.x - s * .8, pier.reach, 0, s * 1.8, s * 1.8, s * 1.8, 'hull', M.win); }, t); } }),
};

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
    const hull = (g) => { const m = own(hullMaterial(g, { ...look, seed: 4 })); this.trash.push(m.userData.first, m.userData.u.uAO.value); return m; };
    const pool = (n, count, mat = this.plain) => { const m = new THREE.InstancedMesh(shape(n), mat, count); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.n = 0; this.g.add(m); own(m); return m; };
    const work = port.berths.length * port.berths[0].workers.length, slots = port.berths.length * b0.slots.length;
    this.pool = { box: pool('box', slots + work), crate: pool('crate', slots + work), suit: pool('suit', work * 2), drone: pool('drone', work), hose: pool('hose', port.berths.length * S.lines * 18, own(new THREE.MeshStandardMaterial({ color: '#3b3e41', roughness: .7, metalness: .3, side: THREE.DoubleSide }))), beam: pool('beam', work), trolley: pool('trolley', work), hook: pool('hook', work), cable: pool('hose', work * 2, own(new THREE.MeshStandardMaterial({ color: '#8a8d90', roughness: .4, metalness: .9 }))) };
    this.berths = port.berths.map((b) => { const g = new THREE.Group(), deck = new THREE.Group(), frame = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(...b.up), V(...b.side)).setPosition(...b.p); g.matrixAutoUpdate = false; g.matrix.copy(frame); g.add(deck); this.g.add(g); return { b, g, deck, frame, turn: new THREE.Quaternion().setFromRotationMatrix(frame) }; });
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
      const b = q.b, at = (a, u, w, out = V(0, 0, 0)) => out.set(a, u, w).applyMatrix4(q.frame), load = (x, a, u, w, turn = 0) => { const crate = GOODS[x.good].way === 'crate', k = crate ? s * .42 : 1; A.compose(at(a, u, w, p), turn ? Q.setFromAxisAngle(V(0, 1, 0), turn).premultiply(q.turn) : q.turn, z.set(k, k, k)); this.put(crate ? 'crate' : 'box', A, this.tone[x.good]); };
      q.deck.position.y = b.deck; const reach = Math.max(.05, S.tube * (b.line || (b.ship && b.ship.state === 'connect' ? b.line : 0))); q.tube.scale.set(reach, b.r * .52, b.r * .52); q.tube.position.x = reach / 2;
      for (const x of b.slots) if (x.load) load(x.load, x.at[0], b.deck, x.at[2]);
      b.workers.forEach((w, i) => this.worker(q, w, i, at, load, L));
      this.lines(q, at, A, B, Q); const pulse = b.ship && !['work', 'hold'].includes(b.ship.state) ? (this.t * 1.2 % 1 < .5 ? 1 : .15) : .6;
      for (const [a, w] of [[0, b.wide[0]], [b.long, b.wide[0]], [0, b.wide[1]], [b.long, b.wide[1]]]) L.add(at(a, b.deck + s * .5, w, p), s * .9, 2.2 * pulse, 1.7 * pulse, .9 * pulse);
      for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; L.add(at(.6, Math.cos(t) * b.r, Math.sin(t) * b.r, p), Math.min(b.r * .35, s * .8), .5 * pulse, 1.5 * pulse, 1.9 * pulse); }
    }
    this.puffs = this.puffs.filter((x) => (x.a += dt) < x.life); for (const x of this.puffs) { const k = 1 - x.a / x.life; x.p.addScaledVector(x.v, dt); L.add(x.p, x.size * (1.1 - k * .4), x.tone[0] * k * k, x.tone[1] * k * k, x.tone[2] * k * k); }
    for (const k in this.pool) { const m = this.pool[k]; m.count = m.userData.n; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } L.end();
  }

  // ---- ships
  fleet(dt, L) {
    const { port } = this, seen = new Set(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), p = V(0, 0, 0);
    for (const s of port.here) {
      seen.add(s); let v = this.ships.get(s); if (!v) { const u = this.model(s.model.id); v = u.instance(); v.g.matrixAutoUpdate = false; this.g.add(v.g); this.ships.set(s, v); v.up = null; }
      const up = s.berth ? s.berth.up : [0, 1, 0], U = V(...up), dir = V(-Math.cos(s.yaw), 0, 0).addScaledVector(V(0, 0, 0).crossVectors(U, V(1, 0, 0)), Math.sin(s.yaw)); q.setFromRotationMatrix(m.makeBasis(dir, U, V(0, 0, 0).crossVectors(dir, U)));
      if (!v.q || dt > 3) v.q = q.clone(); else v.q.slerp(q, 1 - Math.exp(-dt * port.pace * .25)); v.g.matrix.compose(p.set(...s.move.p), v.q, ONE).multiply(m.makeTranslation(-s.model.mid, 0, 0)); v.g.updateMatrixWorld(true);
      v.burn(s.state === 'burn' ? 1 : s.state === 'cross' ? .25 : 0, this.t);
      if (['cross', 'approach', 'dock', 'back', 'turn', 'hold'].includes(s.state) && (!s.move.still || s.state === 'turn') && Math.random() < dt * 5) { const e = Math.random() < .5 ? -1 : 1, w = V((Math.random() < .5 ? .42 : -.38) * s.model.len + s.model.mid, 0, e * Math.min(s.model.wide * .5, s.model.hatches[0].u + 2)).applyMatrix4(v.g.matrix), a = V(0, 0, e).transformDirection(v.g.matrix); this.puff(w, s.model.len * .05, .7, [.5, .6, .75], a.multiplyScalar(s.model.len * .05)); }
      const w = s.model.wide * .4, on = this.t % 1.6 < .12 ? 5 : 0; for (const [x, y, r, g, b2] of [[.46, 0, 1, 1, 1], [-.44, 1, 1, .85, .6]]) L.add(V(x * s.model.len + s.model.mid, y * w, 0).applyMatrix4(v.g.matrix), s.model.len * .02, r * on, g * on, b2 * on);
    }
    for (const [s, v] of this.ships) if (!seen.has(s)) { v.free(); this.ships.delete(s); }
  }

  // ---- crew shuttles
  crew(dt, L) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(); for (const s of this.port.shuttles) {
      const [f, b] = this.van(s), u = this.model(f); let v = this.vans.get(s); if (!v) { v = u.instance(); v.g.matrixAutoUpdate = false; v.mid = (u.box.max.x + u.box.min.x) / 2; this.g.add(v.g); this.vans.set(s, v); }
      const X = V(...(s.state === 'rest' || s.state === 'land' ? [1, 0, 0] : s.close && s.state !== 'meet' ? [-1, 0, 0] : s.face)).normalize(); if (s.close || Math.abs(X.y) > .95) X.set(-1, 0, 0); const U = V(...(s.pad.up)); if (Math.abs(U.dot(X)) > .9) U.set(0, 0, 1).cross(X).normalize(); const Z = V(0, 0, 0).crossVectors(X, U).normalize(); U.crossVectors(Z, X); q.setFromRotationMatrix(m.makeBasis(X, U, Z));
      if (!v.q || dt > 3) v.q = q.clone(); else v.q.slerp(q, 1 - Math.exp(-dt * this.port.pace * 1.2)); v.g.matrix.compose(V(...s.move.p), v.q, ONE).multiply(m.makeTranslation(-v.mid, 0, 0)); v.g.updateMatrixWorld(true); const fast = s.move.v / SHUTTLE.top[this.port.spec.size - 1]; v.burn(s.state === 'out' && !s.move.still ? .25 + fast * .5 : 0, this.t);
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
  dispose() { for (const v of [...this.ships.values(), ...this.vans.values()]) v.free(); this.ships.clear(); this.vans.clear(); this.g.removeFromParent(); for (const x of this.trash) x.dispose?.(); }
}
const S0 = (s) => s * 1.5, port1 = (port, i) => port.here[Math.min(i, port.here.length - 1)];
export const STATE = { hold: 'waiting', cross: 'moving in', approach: 'on approach', dock: 'docking', connect: 'connecting', work: 'trading', release: 'casting off', back: 'backing out', turn: 'turning', burn: 'leaving' };
