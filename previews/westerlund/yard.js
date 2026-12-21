// Fleet round 2: ships and stations built as a tree of real parts. A part is its own mesh, so habitats turn, guns track, doors open and
// cut sections drift away with everything on them. All positions stay in the ship's rest space; a part only adds its own motion.
import { Kit, M } from './kit.js';
import { THREE, hullMaterial, plumes } from './stage.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), END = 16;   // END: seconds until a cut piece has come to rest
export const spinRate = (r, g) => Math.sqrt(9.81 * g / r);                        // radians per second for g at radius r

export class Yard extends Kit {
  constructor(pal, seed) { super(pal, seed); this.root = this.cur = this.fresh('root', null, {}); this.all = [this.root]; this.use(this.root); this.info = {}; }
  fresh(kind, parent, o) { return { kind, parent, o, pos: [], nor: [], col: [], mat: [], engines: [], id: 0 }; }
  use(p) { this.cur = p; for (const k of ['pos', 'nor', 'col', 'mat', 'engines']) this[k] = p[k]; }
  // at, axis and dir are given in the local frame and stored in ship space
  part(kind, o, fn) {
    const p = this.fresh(kind, this.cur, o), was = this.cur, dirOf = (d) => V(...d).transformDirection(this.m), det = this.m.determinant() < 0 ? -1 : 1;
    p.at = V(...(o.at || [0, 0, 0])).applyMatrix4(this.m); p.axis = o.axis ? dirOf(o.axis).multiplyScalar(det) : null; p.dir = o.dir ? dirOf(o.dir) : null; p.slide = o.slide ? V(...o.slide).applyMatrix3(new THREE.Matrix3().setFromMatrix4(this.m)) : null;
    p.id = this.all.length; this.all.push(p); this.use(p); fn(this); this.use(was); return this;
  }
  // ---- motion
  spin(x, r, g, fn, way = 1) { this.info.spin ??= [r, g]; return this.part('spin', { at: [x, 0, 0], axis: [1, 0, 0], w: way * spinRate(r, g) }, fn); }  // habitat: real speed for its size
  turn(at, axis, w, fn) { return this.part('spin', { at, axis, w }, fn); }                                                                             // radar and other steady turns
  track(x, y, z, fn, o = {}) { return this.at(x, y, z, (k) => k.part('sweep', { axis: [0, 1, 0], amp: o.amp ?? .7, w: o.w ?? .22, ph: this.r() * 9 }, fn), o.rx || 0, o.ry || 0, o.rz || 0); } // a mount that aims
  open(o, fn) { return this.part('open', o, fn); }                                                                                                     // slide [x,y,z] or axis + ang; from..to = its slot in the sequence
  // name = what a salvage crew would call it. weak: a visible junction that a player can cut. Not weak: the hull only breaks there when the ship dies. tear: a hit rips it off
  sec(name, at, dir, fn, o = {}) { return this.part('section', { name, at, dir, dist: o.dist ?? 60, weak: !!o.weak, tear: !!o.tear, axis: o.axis || [.3, this.rand(-1, 1), this.rand(-1, 1)], ang: o.ang ?? .5 }, fn); }
  loose(at, fn, s = 40) { const p = V(...at), r = Math.hypot(p.y, p.z) || 1; return this.part('loose', { at, dir: [this.rand(-.5, .5), p.y / r + this.rand(-.3, .3), p.z / r + this.rand(-.3, .3)], dist: s * this.rand(1, 3.2), axis: [this.rand(-1, 1), this.rand(-1, 1), this.rand(-1, 1)], ang: this.rand(-3, 3), crush: this.r() < .3 ? [this.rand(.1, .3), this.rand(.25, .5)] : null }, fn); }

  // ---- modules: one shape per job, the same in every fleet; only paint and trim differ
  drum(x, r, l) { this.marks.reactor ??= V(x, 0, 0).applyMatrix4(this.m).toArray(); this.cyl(x - l / 2, x + l / 2, r * .86, r * .86, 0, 0, 'dark', M.dark); this.radial(16, (k) => k.box(x, r * .92, 0, l * .94, r * .14, r * .1, 'hull2', M.bare)); // reactor: finned drum, hot belt, shadow cone toward the crew
    for (const e of [-.5, .5]) this.ring(x + l * e, r, r * .07, r * .07, 'hull2', M.bare, { n: 32 }); this.ring(x, r * .97, r * .05, r * .09, 'engine', M.glow, { n: 32 }); return this.loft([[x + l * .55, r * 1.12, r * 1.12], [x + l * .75, r * .8, r * .8], [x + l * .95, r * .3, r * .3]], 'round', 'hull', M.hull); }
  coil(x, y, z, r, l = r * 2.6, n = 5) { // drive, open magnetic nozzle: rings on rails that widen aft
    const R = (t) => r * (.42 + .58 * Math.sqrt(t)); for (let i = 0; i < n; i++) { const t = i / (n - 1); this.ring(x - l * t, R(t), r * .075, r * .11, i % 2 ? 'hull2' : 'dark', M.bare, { y, z, n: 28 }); }
    this.at(0, y, z, (k) => k.radial(6, (q) => { for (let i = 0; i < n - 1; i++) { const a = i / (n - 1), b = (i + 1) / (n - 1); q.strut([x - l * a, R(a) * 1.06, 0], [x - l * b, R(b) * 1.06, 0], r * .035, 'dark', M.bare, 4); } }));
    this.cyl(x - r * .05, x + r * .7, r * .4, r * .5, y, z, 'hull2', M.bare, 'oct'); this.ball(x - r * .2, y, z, r * .26, 'engine', M.glow, 1.3, 8); return this.exhaust(x - l * .8, y, z, r * .8); }
  exhaust(x, y, z, r, wide = 1) { this.engines.push({ p: V(x, y, z).applyMatrix4(this.m), r: r * wide, h: r * .62, d: V(-1, 0, 0).transformDirection(this.m) }); return this; }
  shroud(x, y, z, r, l = r * 2) { // drive, armoured square nozzle
    const S = (a) => a.map(([q, k]) => [x - q * l, r * k, r * k, y, z]); this.loft(S([[-.35, .8], [0, .84], [.12, .98], [.75, 1], [1, .9]]), 'box', 'hull2', M.hull, { open: true }); this.loft(S([[1, .82], [.7, .74], [.2, .5], [.1, .3]]), 'box', 'dark', M.hot, { open: true }); this.box(x - l * .16, y, z, r * .1, r * .7, r * .7, 'engine', M.glow);
    for (const s of [-1, 1]) for (const e of [.3, .52, .74]) this.box(x - l * e, y + s * r * .99, z, l * .09, r * .07, r * 1.5, 'dark', M.dark); return this.exhaust(x - l * .72, y, z, r * .8); }
  heat(x, y, z, l, w, o = {}) { // radiator: a flat finned panel on a hinged boom, dull red near the root
    return this.at(x, y, z, (k) => { k.strut([0, 0, 0], [0, 0, w * 1.02], Math.min(l, w) * .03, 'dark', M.bare, 6); const n = o.n || 4; for (let i = 0; i < n; i++) { const a = w * (.1 + .9 * i / n), h = w * .9 / n * .93; for (const s of [-1, 1]) { k.box(s * l * .26, 0, a + h / 2, l * .47, Math.max(.25, l * .012), h, 'rad', M.plain, { bevel: .05 }); k.row(5, s * l * .07, s * l * .45, (q) => k.box(q, Math.max(.2, l * .01), a + h / 2, l * .012, Math.max(.25, l * .012), h * .96, i === 0 ? 'hot' : 'dark', i === 0 ? [.9, 0, .1, 1] : M.bare, { bevel: .02 })); } } }, o.rx || 0, o.ry || 0, 0); }
  capsule(x, y, z, r, l, col = 'tank', mat) { this.tank(x, y, z, r, l, col, mat); for (const e of [-.42, 0, .42]) this.ring(x + l * e, r * 1.02, r * .035, r * .05, 'dark', M.bare, { y, z, n: 24 }); return this; }
  rail(x, y, z, s, o = {}) { // railgun: long twin rails with clamps, capacitor block behind, on a turntable that tracks
    return this.track(x, y, z, (k) => { k.at(0, 0, 0, (q) => q.cyl(0, s * .34, s * .7, s * .62, 0, 0, 'dark', M.dark), 0, 0, Math.PI / 2); k.box(-s * .5, s * .72, 0, s * 1.5, s * .72, s * 1.05, 'hull', M.hull, { taper: [.85, .8] }); k.row(4, -s * 1.05, -s * .25, (q) => k.box(q, s * 1.14, 0, s * .1, s * .2, s * .8, 'dark', M.bare));
      for (const e of [-.2, .2]) k.box(s * 1.75, s * .74, s * e, s * 3.7, s * .3, s * .12, 'dark', M.bare); k.row(6, s * .3, s * 3.4, (q) => k.box(q, s * .74, 0, s * .12, s * .44, s * .66, 'hull2', M.plain)); }, { amp: .55, w: .16, ...o }); }
  laser(x, y, z, s, o = {}) { // laser: a ball in a yoke with one dark lens
    return this.track(x, y, z, (k) => { k.at(0, 0, 0, (q) => q.cyl(0, s * .3, s * .85, s * .8, 0, 0, 'hull2', M.hull), 0, 0, Math.PI / 2); for (const e of [-.78, .78]) k.box(0, s * .8, s * e, s * .7, s * 1.1, s * .16, 'hull2', M.hull); k.ball(0, s * .95, 0, s * .66, 'hull', M.plain, 1, 14);
      k.cyl(s * .5, s * .84, s * .4, s * .46, s * .95, 0, 'dark', M.bare); k.cyl(s * .8, s * .86, s * .36, s * .36, s * .95, 0, 'lens', M.glass); }, { amp: 1.1, w: .3, ...o }); }
  cells(x, y, z, nx, nz, s) { this.box(x, y + s * .22, z, (nx + .5) * s, s * .5, (nz + .5) * s, 'hull2', M.hull); this.row(nx, x - (nx - 1) / 2 * s, x + (nx - 1) / 2 * s, (a, i) => this.row(nz, z - (nz - 1) / 2 * s, z + (nz - 1) / 2 * s, (b, j) => { this.box(a, y + s * .5, b, s * .8, s * .14, s * .8, 'dark', M.dark, { bevel: s * .05 }); this.box(a, y + s * .58, b, s * .5, s * .05, s * .5, (i + j) % 4 ? 'hull' : 'trim', M.plain, { bevel: .01 }); })); return this; } // missiles: square lids in a grid
  guard(x, y, z, s, o = {}) { return this.track(x, y, z, (k) => { k.ball(0, s * .35, 0, s * .6, 'hull', M.plain, 1, 8); k.at(s * .3, s * .5, 0, (q) => { q.cyl(0, s * 1.5, s * .2, s * .17, 0, 0, 'dark', M.bare, 'hex'); }, 0, 0, .25); }, { amp: 2.4, w: .7, ...o }); }        // point defence: dome with one short barrel
  shield(x, y, z, s, o = {}) { return this.at(x, y, z, (k) => { k.at(0, 0, 0, (q) => { q.cyl(0, s * .5, s * .2, s * .16, 0, 0, 'dark', M.bare); q.cyl(s * .5, s * .66, s, s * .9, 0, 0, 'hull2', M.hull, 'hex'); q.cyl(s * .66, s * .7, s * .72, s * .72, 0, 0, 'dark', M.glass, 'hex'); q.radial(6, (w) => w.box(s * .7, s * .8, 0, s * .07, s * .12, s * .12, 'fold', M.glow)); }, 0, 0, Math.PI / 2); }, o.rx || 0, 0, o.rz || 0); } // shield emitter: six-sided face with six lights
  sensor(x, y, z, s, o = {}) { return this.at(x, y, z, (k) => { k.strut([0, 0, 0], [0, s * 1.5, 0], s * .07, 'hull2', M.bare, 6); k.box(0, s * .5, 0, s * .3, s * .3, s * .3, 'dark', M.dark); k.turn([0, s * 1.5, 0], [0, 1, 0], .5, (q) => { q.dish(0, s * 1.6, 0, s * .8); q.box(-s * .5, s * 1.6, 0, s * .5, s * .3, s * .7, 'hull2', M.hull); }); }, o.rx || 0); }  // sensor: dish on a mast, always turning
  crane(x, y, z, s, o = {}) { return this.track(x, y, z, (k) => { k.at(0, 0, 0, (q) => q.cyl(0, s * .3, s * .3, s * .26, 0, 0, 'dark', M.bare), 0, 0, Math.PI / 2); k.truss(0, s * 2.4, s * .22, s * .5); k.box(-s * .5, s * .5, 0, s * .8, s * .4, s * .4, 'trim', M.haz); k.strut([s * 2.3, s * .5, 0], [s * 2.9, s * 1.3, 0], s * .06, 'dark', M.bare); for (const e of [-1, 1]) k.strut([s * 2.9, s * 1.3, 0], [s * 3.2, s * 1.2, e * s * .22], s * .05, 'trim', M.haz); }, { amp: 1, w: .14, ...o }); } // crane: hazard counterweight, lattice arm, claw
  dock(x, y, z, s) { this.cyl(x, x + s * .5, s, s, y, z, 'hull2', M.hull); this.ring(x + s * .5, s * .86, s * .14, s * .1, 'trim', M.haz, { y, z, n: 28 }); this.cyl(x + s * .5, x + s * .53, s * .6, s * .6, y, z, 'dark', M.dark); return this.radial(4, () => this.box(x + s * .56, y + s * .86, z, s * .1, s * .1, s * .1, 'beacon', M.glow)); }
  can(x, y, z, l, s, col) { // cargo container: ribs, corner frame, doors
    this.box(x, y, z, l, s, s, col, M.hull, { bevel: s * .02 }); for (const e of [-.5, .5]) this.box(x + l * e, y, z, s * .1, s * 1.05, s * 1.05, 'dark', M.dark, { bevel: s * .02 }); this.row(4, x - l * .3, x + l * .3, (q) => this.box(q, y, z, s * .07, s * 1.03, s * 1.03, col, M.hull, { bevel: s * .01 })); return this; }
  // cargo: containers clamped on a truss. Every `group` containers are one loose piece that floats free when the ship dies
  rack(x0, x1, s, cols, o = {}) { const l = s * 2.4, n = Math.max(1, Math.floor((x1 - x0) / (l * 1.06))), per = o.per || 4, rows = o.rows || 1, g = o.group || 1, r0 = (o.r || s * .75) + s * .5; if (o.wall) this.at(0, 0, 0, (k) => { for (const e of [-.4, .4]) k.box((x0 + x1) / 2, o.r + s * .02, e * s, x1 - x0, s * .1, s * .1, 'dark', M.bare); k.row(n + 1, x0, x1, (q) => k.box(q, o.r + s * .04, 0, s * .1, s * .14, s, 'hull2', M.bare)); }); else this.truss(x0, x1, (o.r || s * .75) * 1.3);
    for (let i = 0; i < n; i += g) for (let j = 0; j < per; j++) { const c = (k, q) => { for (let u = i; u < Math.min(n, i + g); u++) for (let v = 0; v < rows; v++) if (k.r() > (o.gap ?? .1)) k.can(x0 + l * .53 + u * l * 1.06, r0 + v * s * 1.06, 0, l, s, cols[Math.floor(k.r() * cols.length)]); };
      this.at(0, 0, 0, (k) => k.loose([x0 + (i + g / 2) * l * 1.06, r0 + rows * s / 2, 0], c, s * 2.5), o.a0 + j / per * Math.PI * 2 || j / per * Math.PI * 2); } this.info.cans = 1; return this; }
  // small real things on a round hull: hatches, boxes, pipe runs, handrails. They give the eye a scale
  skin(x0, x1, r, n, s, o = {}) { for (let i = 0; i < n; i++) this.at(0, o.y || 0, o.z || 0, (k) => { const x = k.rand(x0, x1), t = k.r(), l = s * k.rand(.5, 1.8); if (t < .55) k.box(x, r + s * .1, 0, l, s * k.rand(.2, .5), s * k.rand(.4, 1.1), t < .2 ? 'dark' : 'hull2', M.hull, { bevel: s * .05 }); else if (t < .8) k.box(x, r + s * .08, 0, Math.min((x1 - x0) * .5, s * k.rand(3, 9)), s * .14, s * .14, 'dark', M.bare, { bevel: s * .02 }); else if (t < .93) k.at(x, r, 0, (q) => q.cyl(0, s * .16, s * .42, s * .36, 0, 0, 'hull2', M.bare, 'oct'), 0, 0, Math.PI / 2); else k.strut([x, r, 0], [x, r + s * k.rand(1, 2.6), 0], s * .05, 'dark', M.bare, 4); }, this.rand(0, 6.283)); return this; }
  collar(x, r, o = {}) { this.ring(x, r, r * .1, r * .16, 'dark', M.bare, { n: 36 }); this.ring(x, r * 1.06, r * .05, r * .05, 'trim', M.haz, { n: 36 }); return this.radial(o.n || 6, (k) => { k.box(x, r * 1.12, 0, r * .5, r * .16, r * .16, 'hull2', M.bare); }); } // a weak junction: clamp ring with bolts
  torn(x, w, h, way = 1) { const n = 26; for (let i = 0; i < n; i++) { const a = this.rand(0, 6.28), q = Math.sqrt(this.r()) * .85; this.box(x + way * this.rand(-.05, .02) * h, Math.sin(a) * q * h, Math.cos(a) * q * w, this.rand(.03, .16) * h, this.rand(.06, .3) * h, this.rand(.06, .3) * w, this.r() < .8 ? 'dark' : 'hull2', M.dark); } return this; } // inside of a broken hull, hidden while the ship is whole
  plating(x0, x1, y, z, h, n, t, col = 'hull') { let x = x0; const L = (x1 - x0) / n; for (let i = 0; i < n; i++) { const l = L * this.rand(.75, .98), q = h * this.rand(.6, 1); this.box(x + L / 2, y + this.rand(-.5, .5) * (h - q), z, l, q, t * this.rand(.7, 1.3), this.r() < .75 ? col : 'hull2', M.hull, { bevel: t * .3 }); x += L; } return this; } // bolted armour, upright on +z

  // ---- finish: one geometry per part, plus a merged one for the occlusion volume
  model() {
    const geo = (p) => { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['mat', 'mat', 4]]) g.setAttribute(k, new THREE.BufferAttribute(Float32Array.from(p[a]), n)); g.computeBoundingBox(); g.computeBoundingSphere(); g.userData = { engines: p.engines }; return g; };
    const pos = new Float32Array(this.all.reduce((s, p) => s + p.pos.length, 0)); let o = 0; for (const p of this.all) { pos.set(p.pos, o); o += p.pos.length; } const whole = new THREE.BufferGeometry(); whole.setAttribute('position', new THREE.BufferAttribute(pos, 3)); whole.computeBoundingBox();
    for (const p of this.all) { p.geo = p.pos.length ? geo(p) : null; p.pts = extremes(p.pos); for (const k of ['pos', 'nor', 'col', 'mat']) p[k] = null; } return { whole, tris: o / 9 };
  }
}
export const guide = (k) => { // the module guide: every module once, on one bench
  const T = (name, x, z, fn) => k.at(x, 0, z, (q) => { q.marks[name] = [x, 0, z]; fn(q); }), a = -150, d = 60;
  k.at(0, -14, 0, (q) => { q.truss(-190, 190, 10, 0, -45); q.truss(-190, 190, 10, 0, 45); q.row(7, -180, 180, (x) => q.box(x, 0, 0, 5, 4, 100, 'dark', M.dark)); });
  T('Reactor', a, -45, (q) => q.drum(0, 13, 24)); T('Drive', a + d, -45, (q) => { (k.engine || q.coil).call(q, 14, 0, 0, 12); }); T('Folder engine', a + 2 * d, -45, (q) => q.folder(0, 4, 0, 16)); T('Radiator', a + 3 * d, -45, (q) => q.heat(0, 0, -18, 34, 38)); T('Tank', a + 4 * d, -45, (q) => q.capsule(0, 0, 0, 10, 18, k.pal.foil ? 'foil' : 'tank', k.pal.foil ? M.foil : M.hull)); T('Containers', a + 5 * d, -45, (q) => { q.can(0, -4, -6, 26, 11, k.pal.c1); q.can(0, -4, 6, 26, 11, k.pal.c2); q.can(2, 7.4, 0, 26, 11, k.pal.c3); });
  T('Railgun', a, 45, (q) => q.rail(-6, -10, 0, 8)); T('Laser', a + d, 45, (q) => q.laser(0, -10, 0, 12)); T('Missiles', a + 2 * d, 45, (q) => q.cells(0, -10, 0, 4, 3, 9)); T('Point defence', a + 3 * d, 45, (q) => q.guard(0, -10, 0, 12)); T('Shield emitter', a + 4 * d, 45, (q) => q.shield(0, -10, 0, 14)); T('Sensor', a + 5 * d, 45, (q) => q.sensor(0, -10, 0, 11));
};
const DIRS = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) DIRS.push([x, y, z]);
for (let i = 0; i < 16; i++) DIRS.push([0, Math.cos(i / 8 * Math.PI), Math.sin(i / 8 * Math.PI)]);
function extremes(p) { return p.length ? DIRS.map(([a, b, c]) => { let m = -Infinity, k = 0; for (let i = 0; i < p.length; i += 3) { const d = p[i] * a + p[i + 1] * b + p[i + 2] * c; if (d > m) { m = d; k = i; } } return V(p[k], p[k + 1], p[k + 2]); }) : []; }

const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, Qn = new THREE.Quaternion(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), C = new THREE.Matrix4();
// Own motion of a part. st: { t: clock, open: 0..1, cut: Map(part id -> seconds since the cut) }
function motion(p, st, out) {
  let ang = 0, off = null; const o = p.o, c = st.cut.get(p.id) ?? 0, gone = 1 - Math.exp(-c / 3.6);
  if (p.kind === 'spin') ang = o.w * st.t; else if (p.kind === 'sweep') ang = o.amp * (.65 * Math.sin(st.t * o.w + o.ph) + .35 * Math.sin(st.t * o.w * 2.3 + o.ph * 2)) * (o.wait ? ease(st.open * 3 - 2) : 1);
  else if (p.kind === 'open') { const e = ease((st.open - (o.from ?? 0)) / ((o.to ?? 1) - (o.from ?? 0))); if (o.ang) ang = o.ang * e; if (p.slide) off = p.slide.clone().multiplyScalar(e); }
  else if (c > 0 && p.dir) { ang = o.ang * gone; off = p.dir.clone().multiplyScalar(o.dist * gone); }
  if (!ang && !off) return out.identity();
  if (p.axis) Qn.setFromAxisAngle(p.axis, ang); else Qn.identity();
  A.compose(off ? p.at.clone().add(off) : p.at, Qn, ONE); B.makeTranslation(-p.at.x, -p.at.y, -p.at.z); if (o.crush && c > 0) A.multiply(C.makeScale(1 - o.crush[0] * Math.min(1, c * 2), 1 - o.crush[1] * Math.min(1, c * 2), 1)); return out.multiplyMatrices(A, B);
}
const BIT = new THREE.BoxGeometry(1, .5, .7), BALL = new THREE.SphereGeometry(1, 16, 10);
// a short flash and a cloud of plates where something broke. The plates stay near the wreck
function blast(at, dir, R) {
  const g = new THREE.Group(), n = 34, bits = new THREE.InstancedMesh(BIT, new THREE.MeshStandardMaterial({ color: '#3a3b3c', roughness: .6, metalness: .6 }), n), fire = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: '#ffd9a8', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  const d = Array.from({ length: n }, () => ({ v: V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(R * (.5 + 2.6 * Math.random() ** 2)).addScaledVector(dir || V(0, 0, 0), R * Math.random()), s: R * (.02 + .11 * Math.random() ** 3), a: V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), w: 9 * Math.random() })), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0);
  bits.frustumCulled = false; g.add(bits, fire); fire.position.copy(at);
  g.userData.step = (c) => { const e = 1 - Math.exp(-c / 3); d.forEach((x, i) => bits.setMatrixAt(i, m.compose(p.copy(at).addScaledVector(x.v, e), q.setFromAxisAngle(x.a, x.w * e), V(x.s, x.s, x.s)))); bits.instanceMatrix.needsUpdate = true; const k = Math.exp(-c * 5); fire.visible = k > .02; fire.scale.setScalar(R * (.25 + .5 * (1 - k))); fire.material.opacity = k * .9; };
  g.userData.free = () => { bits.material.dispose(); fire.material.dispose(); bits.dispose(); g.removeFromParent(); }; return g;
}
export function assemble(k, look, seed) {
  const { whole, tris } = k.model(), base = hullMaterial(whole, { ...look, seed }), G = new THREE.Group(), secs = []; whole.dispose();
  for (const p of k.all) {
    p.node = new THREE.Group(); p.node.matrixAutoUpdate = false; (p.parent ? p.parent.node : G).add(p.node); p.world = new THREE.Matrix4();
    p.home = p.kind === 'root' || p.kind === 'section' || p.kind === 'loose' ? p : p.parent.home;              // the piece that this part belongs to: it lives and dies with it
    if (p.home === p) { p.mat = p.kind === 'root' ? base : hullMaterial(null, look, base.userData.u); secs.push(p); }
    if (p.geo) { const m = new THREE.Mesh(p.geo, p.home.mat); m.castShadow = m.receiveShadow = true; const f = new THREE.Mesh(p.geo, base.userData.first); f.renderOrder = -.5; for (const x of [m, f]) { x.matrixAutoUpdate = false; p.node.add(x); } }
    if (p.engines.length) { p.plume = plumes({ userData: { engines: p.engines } }, look.plume); p.node.add(p.plume); }
  }
  const st = { t: 0, open: 0, want: 0, cut: new Map(), dead: false }, fx = new Map(), boom = (p) => { if (!p.dir || fx.has(p.id) || p.kind === 'loose') return; const g = blast(p.at, p.dir, p.o.dist * .2); fx.set(p.id, g); G.add(g); }, tm = new THREE.Matrix4();
  const under = (p, q) => { for (; p; p = p.parent) if (p === q) return true; return false; };
  const off = (p) => { let c = null; for (let q = p; q; q = q.parent) { const v = st.cut.get(q.id); if (v != null) c = Math.max(c ?? 0, v); } return c; }; // seconds without power: a cut piece has no reactor, a dead ship has none at all
  const pose = () => { for (const p of k.all) motion(p, st, p.node.matrix); for (const p of k.all) { p.node.matrixWorldNeedsUpdate = true; if (!p.home.mat || p.home !== p) continue; const c = off(p), live = c == null ? 1 : Math.max(0, 1 - c / 1.6) * (c < 1.6 && Math.sin(c * 41) > -.2 ? 1 : .15); p.mat.userData.u.uLive.value = live; } for (const p of k.all) if (p.plume) { const c = off(p); p.plume.visible = c == null || c < .8; p.plume.userData.u.uG.value = c == null ? 1 : Math.max(0, 1 - c / .8); } };
  // One box for camera, near plane and light. It covers every turn of the habitats and the end of every motion that has started
  const bounds = () => { const box = new THREE.Box3(), v = V(0, 0, 0), end = { open: 0, cut: new Map([...st.cut.keys()].map((i) => [i, END])) }; for (const open of st.want ? [1] : [0]) for (let i = 0; i < 12; i++) { const s = { ...end, open, t: 0 }; for (const p of k.all) { p.kind === 'spin' ? tm.compose(p.at, Qn.setFromAxisAngle(p.axis, i / 12 * Math.PI * 2), ONE).multiply(B.makeTranslation(-p.at.x, -p.at.y, -p.at.z)) : motion(p, s, tm); p.parent ? p.world.multiplyMatrices(p.parent.world, tm) : p.world.copy(tm); for (const q of p.pts) box.expandByPoint(v.copy(q).applyMatrix4(p.world)); } } return box; };
  const L = G.userData; Object.assign(L, { fleet: true, st, parts: k.all, pose, bounds, tris, marks: k.marks, info: k.info, hides: k.all.some((p) => p.kind === 'open'), draws: k.all.filter((p) => p.geo).length });
  L.weak = k.all.filter((p) => p.o.weak); L.tear = k.all.filter((p) => p.o.tear);
  L.cut = (p) => { if (!st.cut.has(p.id)) { st.cut.set(p.id, 1e-4); boom(p); } L.box = bounds(); };
  L.kill = () => { st.dead = true; for (const p of k.all) if (['root', 'section', 'loose'].includes(p.kind) && !st.cut.has(p.id)) { st.cut.set(p.id, 1e-4); boom(p); } L.box = bounds(); };
  L.mend = () => { for (const g of fx.values()) g.userData.free(); fx.clear(); st.dead = false; st.cut.clear(); L.box = bounds(); }; L.show = (v) => { st.want = v ? 1 : 0; L.box = bounds(); };
  // returns true while something still moves on its way to an end pose. jump: go to the end pose at once
  L.step = (dt, run, jump) => { let busy = false; if (run) st.t += dt; if (st.open !== st.want) { const d = dt / 4; st.open = jump ? st.want : st.want > st.open ? Math.min(st.want, st.open + d) : Math.max(st.want, st.open - d); busy = !jump; } for (const [i, c] of st.cut) if (c < END) { st.cut.set(i, jump ? END : Math.min(END, c + dt)); busy ||= !jump; } for (const [i, g] of fx) g.userData.step(st.cut.get(i)); pose(); base.userData.u.uTime.value = st.t; return busy; };
  // place in the ship now, for a tag: rest point p of part
  L.where = (p, at) => { const w = new THREE.Matrix4(); for (let q = p; q; q = q.parent) w.premultiply(motion(q, st, tm)); return at.clone().applyMatrix4(w); };
  L.under = under; L.box = bounds(); L.len = L.box.max.x - L.box.min.x; pose(); return G;
}
