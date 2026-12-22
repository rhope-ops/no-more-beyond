// Fleet round 2: ships and stations built as a tree of real parts. A part is its own mesh, so habitats turn, guns track, doors open and
// sections break away with everything on them (sim.js decides when). All positions stay in the ship's rest space; a part only adds its own motion.
import { Kit, M } from './kit.js';
import { ARMS } from './arms.js';
import { panel } from './panels.js';
import { Skin } from './skin.js';
import { THREE, hullMaterial, plumes } from './stage.js';
import { Sim, STEP, STATES, WEAPONS, lattice } from './sim.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1);
export const spinRate = (r, g) => Math.sqrt(9.81 * g / r);                        // radians per second for g at radius r

export class Yard extends Kit {
  constructor(pal, seed) { super(pal, seed); this.root = this.cur = this.fresh('root', null, {}); this.all = [this.root]; this.use(this.root); this.info = {}; this.mods = []; }
  // names a module for the damage model. moves: the module is the next part, so it can stop when it is hit
  mod(kind, name, x, y, z, r, moves) { this.mods.push({ kind, name, p: V(x, y, z).applyMatrix4(this.m), r, part: this.cur, move: moves ? this.all.length : 0 }); return this; }
  fresh(kind, parent, o) { return { kind, parent, o, pos: [], nor: [], col: [], mat: [], engines: [], id: 0 }; }
  use(p) { this.cur = p; for (const k of ['pos', 'nor', 'col', 'mat', 'engines']) this[k] = p[k]; }
  // at, axis and dir are given in the local frame and stored in ship space
  part(kind, o, fn) {
    const p = this.fresh(kind, this.cur, o), was = this.cur, dirOf = (d) => V(...d).transformDirection(this.m), det = this.m.determinant() < 0 ? -1 : 1;
    p.at = V(...(o.at || [0, 0, 0])).applyMatrix4(this.m); p.axis = o.axis ? dirOf(o.axis).multiplyScalar(det) : null; p.dir = o.dir ? dirOf(o.dir) : null; p.slide = o.slide ? V(...o.slide).applyMatrix3(new THREE.Matrix3().setFromMatrix4(this.m)) : null;
    p.id = this.all.length; this.all.push(p); this.use(p); fn(this); this.use(was); return this;
  }
  // ---- motion
  spin(x, r, g, fn, way = 1) { this.info.spin ??= [r, g]; return this.part('spin', { at: [x, 0, 0], axis: [1, 0, 0], w: way * spinRate(r, g), hab: r }, fn); }  // habitat: real speed for its size
  turn(at, axis, w, fn) { return this.part('spin', { at, axis, w }, fn); }                                                                             // radar and other steady turns
  track(x, y, z, fn, o = {}) { return this.at(x, y, z, (k) => k.part('sweep', { axis: [0, 1, 0], amp: o.amp ?? .7, ph: this.r() * 9, slow: o.slow }, fn), o.rx || 0, o.ry || 0, o.rz || 0); } // a mount that aims
  open(o, fn) { return this.part('open', o, fn); }                                                                                                     // slide [x,y,z] or axis + ang; from..to = its slot in the sequence
  // name = what a salvage crew would call it. weak: a visible junction (haulers and small ships). tear: a mount that a hit can rip off. Neither: a hull frame, which only gives way with the hull around it
  sec(name, at, dir, fn, o = {}) { return this.part('section', { name, at, hold: o.weak ? 'weak' : o.tear ? 'tear' : 'frame' }, fn); }
  loose(at, fn) { return this.part('loose', { name: 'Containers', at, hold: 'loose', cans: 0 }, fn); }

  // ---- modules: ship systems have one shape per job in every fleet. Weapons and sensors differ (arms.js)
  drum(x, r, l) { this.mod('reactor', 'Reactor', x, r * .9, 0, r); this.marks.reactor ??= V(x, 0, 0).applyMatrix4(this.m).toArray(); this.cyl(x - l / 2, x + l / 2, r * .86, r * .86, 0, 0, 'dark', M.dark); this.radial(16, (k) => k.box(x, r * .92, 0, l * .94, r * .14, r * .1, 'hull2', M.bare)); // reactor: finned drum, hot belt, shadow cone toward the crew
    for (const e of [-.5, .5]) this.ring(x + l * e, r, r * .07, r * .07, 'hull2', M.bare, { n: 32 }); this.ring(x, r * .97, r * .05, r * .09, 'engine', M.glow, { n: 32 }); return this.loft([[x + l * .55, r * 1.12, r * 1.12], [x + l * .75, r * .8, r * .8], [x + l * .95, r * .3, r * .3]], 'round', 'hull', M.hull); }
  coil(x, y, z, r, l = r * 2.6, n = 5) { // drive, open magnetic nozzle: rings on rails that widen aft
    const R = (t) => r * (.42 + .58 * Math.sqrt(t)); for (let i = 0; i < n; i++) { const t = i / (n - 1); this.ring(x - l * t, R(t), r * .075, r * .11, i % 2 ? 'hull2' : 'dark', M.bare, { y, z, n: 28 }); }
    this.at(0, y, z, (k) => k.radial(6, (q) => { for (let i = 0; i < n - 1; i++) { const a = i / (n - 1), b = (i + 1) / (n - 1); q.strut([x - l * a, R(a) * 1.06, 0], [x - l * b, R(b) * 1.06, 0], r * .035, 'dark', M.bare, 4); } }));
    this.cyl(x - r * .05, x + r * .7, r * .4, r * .5, y, z, 'hull2', M.bare, 'oct'); this.ball(x - r * .2, y, z, r * .26, 'engine', M.glow, 1.3, 8); return this.exhaust(x - l * .8, y, z, r * .8); }
  exhaust(x, y, z, r, wide = 1) { this.engines.push({ p: V(x, y, z).applyMatrix4(this.m), r: r * wide, h: r * .62, d: V(-1, 0, 0).transformDirection(this.m) }); return this; }
  shroud(x, y, z, r, l = r * 2) { // drive, armoured square nozzle
    const S = (a) => a.map(([q, k]) => [x - q * l, r * k, r * k, y, z]); this.loft(S([[-.35, .8], [0, .84], [.12, .98], [.75, 1], [1, .9]]), 'box', 'hull2', M.hull, { open: true }); this.loft(S([[1, .82], [.7, .74], [.2, .5], [.1, .3]]), 'box', 'dark', M.hot, { open: true }); this.box(x - l * .16, y, z, r * .1, r * .7, r * .7, 'engine', M.glow);
    for (const s of [-1, 1]) for (const e of [.3, .52, .74]) this.box(x - l * e, y + s * r * .99, z, l * .09, r * .07, r * 1.5, 'dark', M.dark); return this.exhaust(x - l * .72, y, z, r * .8); }
  folder(x, y, z, r, o) { this.mod('folder', 'Folder engine', x, y + r, z, r); return super.folder(x, y, z, r, o); }
  heat(x, y, z, l, w, o = {}) { this.mod('radiator', 'Radiator', x, y, z, l); return this.at(x, y, z, (k) => panel(k, [-l / 2, l / 2], [-l / 2, l / 2], w, o), o.rx || 0, o.ry || 0, 0); } // radiator: each faction has its own (panels.js)
  capsule(x, y, z, r, l, col = 'tank', mat) { this.mod('tank', 'Tank', x, y + r, z, r); this.tank(x, y, z, r, l, col, mat); for (const e of [-.42, 0, .42]) this.ring(x + l * e, r * 1.02, r * .035, r * .05, 'dark', M.bare, { y, z, n: 24 }); return this; }
  // weapons and sensors: every fleet has its own shapes (arms.js). They stay parked and only turn in a fight
  arm(job, name, x, y, z, s, o, still) { const fn = (k) => ARMS[k.pal.arms || 'exu'][job](k, s, o); this.mod('gun', name, x, y, z, s, still ? 0 : 1); return still ? this.at(x, y, z, fn, o.rx || 0, o.ry || 0, o.rz || 0) : this.track(x, y, z, fn, o); }
  rail(x, y, z, s, o = {}) { return this.arm('rail', 'Railgun', x, y, z, s, { amp: .55, ...o }); }
  laser(x, y, z, s, o = {}) { return this.arm('laser', 'Laser', x, y, z, s, { amp: 1.1, ...o }); }
  cells(x, y, z, nx, nz, s) { this.mod('missiles', 'Missile cells', x, y, z, s * Math.sqrt(nx * nz) * .5); this.mods.at(-1).n = nx * nz; return this.at(x, y, z, (k) => ARMS[k.pal.arms || 'exu'].cells(k, s, nx, nz)); }
  guard(x, y, z, s, o = {}) { return this.arm('guard', 'Point defence', x, y, z, s, { amp: 2.4, ...o }); }
  shield(x, y, z, s, o = {}) { return this.arm('shield', 'Shield emitter', x, y, z, s, o, 1); }
  sensor(x, y, z, s, o = {}) { return this.arm('sensor', 'Sensor', x, y, z, s, o, 1); } // fixed: flat panels, whip antennas or one small dish, by fleet and size
  // a weapon as long as the ship: the ship is built round it. It points along +x from the breech, or as rx, ry, rz say
  spine(x, y, z, l, r, o = {}) { return this.at(x, y, z, (k) => { k.mod('gun', o.beam ? 'Spine beam' : 'Spine railgun', l * .5, 0, 0, Math.min(l * .16, r * 3)); ARMS[k.pal.arms || 'exu'].spine(k, l, r, o.beam); }, o.rx || 0, o.ry || 0, o.rz || 0); }
  crane(x, y, z, s, o = {}) { return this.mod('gun', 'Crane', x, y, z, s, 1).track(x, y, z, (k) => { k.at(0, 0, 0, (q) => q.cyl(0, s * .3, s * .3, s * .26, 0, 0, 'dark', M.bare), 0, 0, Math.PI / 2); k.truss(0, s * 2.4, s * .22, s * .5); k.box(-s * .5, s * .5, 0, s * .8, s * .4, s * .4, 'trim', M.haz); k.strut([s * 2.3, s * .5, 0], [s * 2.9, s * 1.3, 0], s * .06, 'dark', M.bare); for (const e of [-1, 1]) k.strut([s * 2.9, s * 1.3, 0], [s * 3.2, s * 1.2, e * s * .22], s * .05, 'trim', M.haz); }, { amp: 1, slow: 1, ...o }); } // crane: hazard counterweight, lattice arm, claw
  dock(x, y, z, s) { (this.info.docks ??= []).push({ p: V(x, y, z).applyMatrix4(this.m), d: V(1, 0, 0).transformDirection(this.m), s }); this.cyl(x, x + s * .5, s, s, y, z, 'hull2', M.hull); this.ring(x + s * .5, s * .86, s * .14, s * .1, 'trim', M.haz, { y, z, n: 28 }); this.cyl(x + s * .5, x + s * .53, s * .6, s * .6, y, z, 'dark', M.dark); return this.radial(4, () => this.box(x + s * .56, y + s * .86, z, s * .1, s * .1, s * .1, 'beacon', M.glow)); }
  // cargo containers: a bundle of four long ones, each with ribs and corner frames. One of the four is one load at a port, so each has a place in info.units (see port-site.js)
  can(x, y, z, l, s, col) {
    const h = s / 2; if (this.cur.kind === 'loose') this.cur.o.cans += 4; let q = this.cur, still = true; while (q) { if (q.kind === 'spin') still = false; q = q.parent; }
    for (const a of [-.5, .5]) for (const b of [-.5, .5]) {
      const Y = y + a * h, Z = z + b * h, w = h * .97; this.box(x, Y, Z, l, w, w, col, M.hull, { bevel: h * .03 }); this.row(4, x - l * .32, x + l * .32, (u) => this.box(u, Y, Z, h * .12, h * .995, h * .995, col, M.hull, { bevel: 0 }));
      if (still && this.cur.kind === 'loose') (this.info.units ??= []).push({ p: V(x, Y, Z).applyMatrix4(this.m).toArray(), up: V(0, 1, 0).transformDirection(this.m).toArray(), way: V(1, 0, 0).transformDirection(this.m).toArray(), l, s: h, tint: [...this.c(col)].slice(0, 3) });
    }
    for (const e of [-.5, .5]) this.box(x + l * e, y, z, s * .08, s * 1.03, s * 1.03, 'dark', M.dark, { bevel: s * .02 }); return this;
  }
  // The place where a ship keeps cargo inside: n doors in a row on its upper side. Each door is two leaves in a low frame, flush with the hull. Behind it lies a real room, see bore(). At a port the leaves open and the cargo comes out here.
  // x: middle of the row, y: height of the hull there, s: height of one container (a door is 4.3 s long and 1.3 s wide), z: to the side, d: how far the hold house goes down, where the hull is not flat
  hold(x, y, n = 3, s = 3, z = 0, d = 0) {
    const l = s * 4.3, P = l * 1.16, t = s * .1, X = (i) => x + (i - (n - 1) / 2) * P;
    if (d) this.box(x, y - d / 2, z, P * n + s * .1, d, s * 1.5, 'hull', M.hull, { bevel: s * .06 }); this.box(x, y + t * .2, z, P * n + s * .3, t * 1.6, s * 1.62, 'dark', M.dark, { bevel: s * .02 });
    const row = this.rows = (this.rows || 0) + 1; for (let i = 0; i < n; i++) { const b = { m: this.m.clone().multiply(new THREE.Matrix4().makeTranslation(X(i), y, z)), s, l: l * .985, t, row, part: this.cur, leaves: [], id: (this.info.holds || []).length }; (this.bays ??= []).push(b);
      for (const e of [-1, 1]) { const from = this.pos.length / 3; this.box(X(i), y + t, z + e * s * .325, l * .985, t, s * .63, 'hull2', M.hull, { bevel: s * .02 }); b.leaves.push({ e, from, to: this.pos.length / 3 }); this.box(X(i), y + t * 1.1, z + e * s * .73, l * .98, t * 1.3, s * .1, 'trim', M.haz, { bevel: s * .01 }); } (this.info.holds ??= []).push({ p: V(X(i), y + t * 1.5, z).applyMatrix4(this.m).toArray(), l: l * .93, s }); }
    return this;
  }
  // Makes the rooms behind the doors: cuts the opening through every fixed part, lines it with walls and a floor, and gives the leaves to a part of kind 'door' on the hull that was cut. No random numbers here.
  // A hull that is too thin for one container, or that has a turning part or a gun under the door, keeps the closed hatch as it was, and info.holds has no room for it
  bore() {
    const fixed = (p) => { for (; p; p = p.parent) if (p.kind !== 'root' && p.kind !== 'section') return false; return true; }, still = this.all.filter((p) => p.pos.length && fixed(p)), rest = this.all.filter((p) => p.pos.length && !fixed(p)), out = [], v = V(0, 0, 0), sets = new Map(), was = [this.m, this.cur];
    for (const b of this.bays) { const h = this.info.holds[b.id]; const deep = this.depth(b, still, rest); if (deep >= b.s * 1.02) { b.deep = Math.min(deep, b.s * 1.3); out.push(b); } }
    for (const p of new Set(out.map((b) => b.part))) { const own = out.filter((b) => b.part === p).flatMap((b) => b.leaves).sort((a, c) => c.from - a.from); for (const q of own) for (const [k, n] of [['pos', 3], ['nor', 3], ['col', 3], ['mat', 4]]) q[k] = p[k].splice(q.from * n, (q.to - q.from) * n); }
    for (const b of out) {
      const { s, l, t, deep } = b, inv = b.m.clone().invert(), [X, Z] = [l / 2 + s * .005, s * .642], most = { area: 0, p: b.part }; for (const p of still) { const area = this.carve(p, inv, [-X, -deep, -Z], [X, t * 2, Z]); if (area > most.area) Object.assign(most, { area, p }); } b.own = most.p;
      // the room: its size inside is one container and a hand of air. Ribs, a lit line under the edge, rails on the floor
      this.use(b.own); this.m = b.m; const w = s * .05, D = deep - w, y0 = t * .45, H = D + y0, c = y0 - H / 2, light = this.pal.window ? 'window' : '#ffe2b0', bv = { bevel: s * .004 };
      for (const e of [-1, 1]) { this.box(0, c, e * (Z - w / 2), l, H, w, 'hull2', M.hull, bv); this.box(e * (X - w / 2), c, 0, w, H, Z * 2 - w * 2, 'hull2', M.hull, bv); this.box(0, y0 - s * .13, e * (Z - w * 1.15), l * .9, s * .035, s * .02, light, M.glow, { bevel: .001 }); this.box(0, w * .25 - D, e * s * .3, l * .94, w * .5, s * .1, 'trim', M.haz, { bevel: .001 }); this.row(6, -l * .42, l * .42, (x) => this.box(x, c - s * .1, e * (Z - w * 1.3), s * .07, H - s * .22, w * .6, 'dark', M.dark, { bevel: .001 })); }
      this.box(0, -D - w / 2, 0, l, w, Z * 2, 'dark', M.dark, bv); const h = this.info.holds[b.id]; h.room = D - w * .5; h.floor = v.set(0, w * .5 - D, 0).applyMatrix4(b.m).toArray(); h.up = v.set(0, 1, 0).transformDirection(b.m).toArray();
      const key = `${b.row}:${b.own.id}`, d = sets.get(key) || sets.set(key, Object.assign(this.fresh('door', b.own, { name: 'Cargo doors', leaves: [] }), { at: V(0, 0, 0).applyMatrix4(b.m) })).get(key);
      for (const q of b.leaves) { d.o.leaves.push({ hold: b.id, from: d.pos.length / 3, n: q.to - q.from, at: v.set(0, t * 1.8, q.e * s * .645).applyMatrix4(b.m).toArray(), axis: v.set(1, 0, 0).transformDirection(b.m).multiplyScalar(q.e * (b.m.determinant() < 0 ? -1 : 1)).toArray(), up: v.set(0, t * 1.5, 0).applyMatrix3(new THREE.Matrix3().setFromMatrix4(b.m)).toArray(), side: v.set(0, 0, q.e * s * .66).applyMatrix3(new THREE.Matrix3().setFromMatrix4(b.m)).toArray() }); for (const k of ['pos', 'nor', 'col', 'mat']) for (const x of q[k]) d[k].push(x); }
    }
    this.m = was[0]; this.use(was[1]); for (const d of sets.values()) { d.id = this.all.length; this.all.push(d); }
  }
  // how deep a room can go under a door: down to the skin on the other side, and not into anything that turns or aims
  depth(b, still, rest) {
    const { s, l } = b, inv = b.m.clone().invert(), want = s * 1.3, X = l / 2, Z = s * .64, P = []; for (const x of [-.98, -.5, 0, .5, .98]) for (const z of [-.98, 0, .98]) P.push([x * X, z * Z, 0]); let deep = want + s * .1; const T = [0, 1, 2].map(() => V(0, 0, 0));
    const each = (p, fn) => { const a = p.pos; for (let i = 0; i < a.length; i += 9) { for (let k = 0; k < 3; k++) T[k].set(a[i + k * 3], a[i + k * 3 + 1], a[i + k * 3 + 2]).applyMatrix4(inv); if (Math.min(T[0].x, T[1].x, T[2].x) < X && Math.max(T[0].x, T[1].x, T[2].x) > -X && Math.min(T[0].z, T[1].z, T[2].z) < Z && Math.max(T[0].z, T[1].z, T[2].z) > -Z) fn(...T); } };
    for (const p of still) each(p, (A, B, C) => { const d = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z); if (Math.abs(d) < 1e-9) return; for (const q of P) { const u = ((B.z - C.z) * (q[0] - C.x) + (C.x - B.x) * (q[1] - C.z)) / d, w = ((C.z - A.z) * (q[0] - C.x) + (A.x - C.x) * (q[1] - C.z)) / d; if (u >= 0 && w >= 0 && u + w <= 1) q[2] = Math.min(q[2], u * A.y + w * B.y + (1 - u - w) * C.y); } });
    for (const q of P) deep = Math.min(deep, -q[2]);
    for (const p of rest) { if (p.kind === 'loose') { each(p, (A, B, C) => { const y = Math.max(A.y, B.y, C.y); if (y < 0) deep = Math.min(deep, -y); }); continue; } let q = p; while (q && q.kind !== 'spin') q = q.parent; if (!q) { each(p, (A, B, C) => { const y = Math.max(A.y, B.y, C.y); if (y < b.t) deep = Math.min(deep, Math.max(0, -y)); }); continue; }
      const O = q.at.clone().applyMatrix4(inv), ax = q.axis.clone().transformDirection(inv); if (Math.abs(ax.x) < .99) { each(p, (A, B, C) => { deep = Math.min(deep, Math.max(0, -Math.max(A.y, B.y, C.y))); }); continue; } // a wheel on the long axis: the ring that it sweeps
      const a = p.pos; for (let i = 0; i < a.length; i += 9) { let lo = Infinity, hi = -Infinity, far = 0; for (let k = 0; k < 3; k++) { T[k].set(a[i + k * 3], a[i + k * 3 + 1], a[i + k * 3 + 2]).applyMatrix4(inv); lo = Math.min(lo, T[k].x); hi = Math.max(hi, T[k].x); far = Math.max(far, Math.hypot(T[k].y - O.y, T[k].z - O.z)); } if (hi > -X && lo < X) deep = Math.min(deep, Math.max(0, -(O.y + far))); } }
    return deep - s * .08;
  }
  // cuts a box out of a part. m: from the ship to the axes of the box. Returns the area that went away
  carve(p, m, lo, hi) {
    const { pos } = p, n = pos.length / 9, e = m.elements, q = new Float64Array(9), hits = []; let area = 0;
    for (let i = 0; i < n; i++) { const o = i * 9; let out = false; for (let k = 0; k < 9; k += 3) { const x = pos[o + k], y = pos[o + k + 1], z = pos[o + k + 2]; for (let a = 0; a < 3; a++) q[k + a] = e[a] * x + e[a + 4] * y + e[a + 8] * z + e[a + 12]; } for (let a = 0; a < 3 && !out; a++) out = Math.max(q[a], q[a + 3], q[a + 6]) <= lo[a] || Math.min(q[a], q[a + 3], q[a + 6]) >= hi[a]; if (!out) hits.push([i, [0, 3, 6].map((k) => [q[k], q[k + 1], q[k + 2]])]); } if (!hits.length) return 0;
    const W = [['pos', 3], ['nor', 3], ['col', 3], ['mat', 4]], more = { pos: [], nor: [], col: [], mat: [] }, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), put = (f) => { for (let k = 1; k + 1 < f.length; k++) for (const [, at] of [f[0], f[k], f[k + 1]]) { let o = 0; for (const [name, w] of W) { for (let i = 0; i < w; i++) more[name].push(at[o + i]); o += w; } } };
    for (const [i, L] of hits) {
      let f = [0, 1, 2].map((k) => [L[k], W.flatMap(([name, w]) => p[name].slice((i * 3 + k) * w, (i * 3 + k + 1) * w))]); // [place in the box, all values of the vertex]
      for (let a = 0; a < 3 && f.length; a++) for (const [d, sign] of [[lo[a], 1], [hi[a], -1]]) { const A = [], B = []; for (let k = 0; k < f.length; k++) { const P = f[k], Q = f[(k + 1) % f.length], x = (P[0][a] - d) * sign, y = (Q[0][a] - d) * sign; (x >= 0 ? A : B).push(P); if ((x >= 0) !== (y >= 0)) { const t = x / (x - y), c = [mix(P[0], Q[0], t), mix(P[1], Q[1], t)]; A.push(c); B.push(c); } } if (B.length > 2) put(B); f = A.length > 2 ? A : []; if (!f.length) break; }
      for (let k = 1; k + 1 < f.length; k++) area += V(...f[k][0]).sub(V(...f[0][0])).cross(V(...f[k + 1][0]).sub(V(...f[0][0]))).length() / 2;
    }
    // the triangles that were cut go out, the pieces outside of the box go to the end
    for (const [name, w] of W) { const a = p[name], s = 3 * w; let to = hits[0][0] * s; hits.forEach(([i], h) => { const end = (hits[h + 1]?.[0] ?? n) * s; for (let k = (i + 1) * s; k < end; k++) a[to++] = a[k]; }); a.length = to; for (const x of more[name]) a.push(x); } return area;
  }
  // ---- mining: big lasers break the rock, small tugs bring the pieces, and crew cut them up in an open bay
  rock(x, y, z, r, col = 'dark') { const n = 6, S = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1, q = Math.max(.12, Math.sqrt(1 - t * t * .97)) * r; return [x + t * r * this.rand(.95, 1.05), q * this.rand(.78, 1.08), q * this.rand(.78, 1.08), y + r * this.rand(-.07, .07), z + r * this.rand(-.07, .07)]; }); return this.loft(S, 'hexv', col, M.plain, { smooth: false }); }
  cutter(x, y, z, s, o = {}) { this.mod('gun', 'Mining laser', x, y, z, s * 1.3, 1); return this.track(x, y, z, (k) => ARMS[k.pal.arms || 'exu'].cut(k, s), { amp: .25, slow: 1, ...o }); }
  suit(x, y, z, a = 0) { return this.at(x, y, z, (k) => { k.at(0, .95, 0, (q) => q.cyl(-.36, .36, .27, .3, 0, 0, 'suit', M.cloth), 0, 0, Math.PI / 2); k.ball(.02, 1.55, 0, .21, 'suit', M.plain, 1, 6); k.ball(.1, 1.56, 0, .16, 'lens', M.glass, 1, 6); k.box(-.32, 1.1, 0, .28, .72, .5, 'hull2', M.plain); for (const z of [-.2, .2]) { k.strut([.02, .62, z * .6], [-.08, .05, z], .11, 'suit', M.cloth, 5); k.strut([0, 1.25, z * 1.4], [.5, 1.12, z * 1.5], .085, 'suit', M.cloth, 5); } }, 0, a, 0); } // a crew member in a mining suit, 1.8 m
  // the open bay of a miner: a lit deck with a frame round it, a piece of rock in work, suited crew with hand cutters. x0..x1 long, w wide, h high, the deck at y
  bay(x0, x1, y, h, w, o = {}) {
    const c = (x0 + x1) / 2, l = x1 - x0; this.mod('tank', 'Processing bay', c, y + h * .3, 0, Math.min(l, w) * .4); this.info.bay = V(c, y, 0).applyMatrix4(this.m).toArray(); this.box(c, y - .5, 0, l, 1, w, 'hull2', M.hull); this.box(c, y + .06, 0, l * .94, .1, w * .9, 'dark', M.dark); for (const s of [-1, 1]) this.box(c, y + .15, s * w * .47, l, .3, .7, 'trim', M.haz);
    const n = o.n || 3; this.row(n, x0 + 1, x1 - 1, (x) => { for (const s of [-1, 1]) this.box(x, y + h / 2, s * w * .49, 1.2, h, .9, 'hull', M.hull); this.box(x, y + h, 0, 1.2, 1, w, 'hull', M.hull); this.box(x, y + h - .65, 0, .5, .3, w * .7, 'window', M.glow, { bevel: .05 }); });
    this.rock(c, y + h * .3, 0, Math.min(h * .3, w * .24, l * .2), 'ore'); for (let i = 0; i < 9; i++) this.rock(x0 + l * this.rand(.1, .9), y + .5, this.rand(-.4, .4) * w, this.rand(.4, 1.1), 'ore'); const R = Math.min(h * .3, w * .24, l * .2) + 1.2; for (const a of [.5, 2.2, 3.9, 5.2]) this.suit(c + Math.cos(a) * R, y + .1, Math.sin(a) * R, Math.PI - a); return this; }
  // a tug that catches a piece of rock and pulls it in: about 8 m, one pilot. The rock does not count for the length. Every fleet dresses it with its own engine. o.net or o.hooks: the number of lines; without them the tug is parked and the launcher is closed
  tug(x, y, z, s = 1, o = {}) { return this.at(x, y, z, (k) => { k.box(-1.2, 0, 0, 5, 1.7, 2.2, 'hull', M.hull); k.loft([[1.2, 1, .9, .1], [2.4, .95, .8, .1], [3.3, .5, .4, -.1]], 'oct', 'glassy', M.glass); k.box(.9, 0, 0, .6, 2, 2.3, 'hull2', M.hull); for (const e of [-1, 1]) { k.box(-1.6, 0, e * 1.9, 3.6, .9, .9, 'hull2', M.hull); k.strut([-.6, 0, e * 1.1], [-.6, 0, e * 1.9], .16, 'dark', M.bare); (k.engine || k.coil).call(k, -3.6, 0, e * 1.9, .62); k.box(.28, 0, e * 1.9, .3, .4, .4, 'window', M.glow); }
    k.box(-.5, 1, 0, 2.2, .4, 1.3, 'hull2', M.bare); if (o.hooks) { k.box(-.3, 1.5, 0, 2, .74, 1.5, 'hull2', M.hull); k.box(.62, 1.5, 0, .2, .84, 1.6, 'trim', M.haz); for (const h of [-.18, .18]) for (const w of [-.48, 0, .48]) k.cyl(.7, .78, .14, .14, 1.5 + h, w, 'dark', M.dark); } else { k.cyl(-1.2, .62, .5, .56, 1.52, 0, 'hull2', M.hull); k.cyl(.5, .74, .64, .64, 1.52, 0, 'trim', M.haz); k.cyl(.74, .77, .5, .5, 1.52, 0, 'dark', M.dark); }
    if (o.net || o.hooks) k.haul(o); }, o.rx || 0, o.ry || 0, o.rz || 0, s); }
  // the catch: a net or a salvo of small hooks flies out, closes on the rock, and the lines pull it in. Three moving parts: rock, gear, lines
  haul({ net, hooks }) { const A = [.7, 1.52, 0], C = [7.6, .5, 0], r = 1.9, B = C[0] - r * (net ? 1.02 : .62), n = net || hooks, U = Math.PI * 2, F = this.m.clone(), o = (role) => ({ role, A, C, B, F, R: F.clone().invert() }), on = (x, q, a) => [x, C[1] + Math.cos(a) * q, Math.sin(a) * q];
    this.part('haul', o('rock'), (k) => k.rock(...C, r, 'ore'));
    this.part('haul', o('gear'), (k) => { if (net) { const S = [[-1.02, .3], [-.86, .66], [-.52, .92], [-.08, 1.03], [.36, 1], [.74, .76]].map(([x, q]) => [C[0] + x * r, q * r]); S.forEach(([x, q], i) => { for (let a = 0; a < n; a++) { const w = a / n * U, v = (a + 1) / n * U; k.strut(on(x, q, w), on(x, q, v), .02, 'trim', M.plain, 3); if (i) { k.strut(on(S[i - 1][0], S[i - 1][1], w), on(x, q, w), .02, 'trim', M.plain, 3); } if (i === S.length - 1) k.box(...on(x, q, w), .24, .17, .17, 'hull2', M.bare); } }); }
      else for (let a = 0; a < n; a++) { const w = (a + .5) / n * U; k.at(...on(B, r * .74, w), (q) => { q.cyl(-.16, .3, .09, .13, 0, 0, 'hull2', M.bare); q.radial(3, (p) => p.strut([.1, .08, 0], [.46, .3, 0], .045, 'trim', M.bare, 4)); }); } });
    this.part('haul', o('line'), (k) => { for (let a = 0; a < n; a++) { const w = (a + (net ? 0 : .5)) / n * U, m = net ? [A[0], A[1] + Math.cos(w) * .3, Math.sin(w) * .3] : [A[0], A[1] + (Math.cos(w) > 0 ? .18 : -.18), Math.round(Math.sin(w) * 1.2) * .48]; k.strut(m, on(B, r * (net ? .3 : .74), w), .03, 'dark', M.bare, 3); } }); return this; }
  bin(x, y, z, l, h, w) { // open ore bin, full of broken rock
    this.box(x, y - h * .46, z, l, h * .08, w, 'hull2', M.hull); for (const s of [-1, 1]) { this.box(x, y, z + s * w * .48, l, h, w * .05, 'hull', M.hull, { bevel: h * .02 }); this.box(x + s * l * .485, y, z, l * .03, h, w, 'hull', M.hull, { bevel: h * .02 }); this.box(x, y + h * .5, z + s * w * .48, l * 1.02, h * .06, w * .08, 'trim', M.haz); } this.row(4, x - l * .36, x + l * .36, (q) => { for (const s of [-1, 1]) this.box(q, y, z + s * w * .52, l * .03, h * .96, w * .04, 'hull2', M.bare); });
    const n = Math.max(6, Math.round(l * w / (h * h) * 9)); for (let i = 0; i < n; i++) { const r = h * this.rand(.16, .34); this.rock(x + this.rand(-.42, .42) * l, y + h * this.rand(.22, .42), z + this.rand(-.38, .38) * w, r, this.r() < .7 ? 'ore' : 'dark'); } return this; }

  // cargo: containers clamped on a truss. Every `group` containers are one loose piece that floats free when the ship dies
  rack(x0, x1, s, cols, o = {}) { const l = s * 2.4, n = Math.max(1, Math.floor((x1 - x0) / (l * 1.06))), per = o.per || 4, rows = o.rows || 1, g = o.group || 1, r0 = (o.r || s * .75) + s * .5; if (o.wall) this.at(0, 0, 0, (k) => { for (const e of [-.4, .4]) k.box((x0 + x1) / 2, o.r + s * .02, e * s, x1 - x0, s * .1, s * .1, 'dark', M.bare); k.row(n + 1, x0, x1, (q) => k.box(q, o.r + s * .04, 0, s * .1, s * .14, s, 'hull2', M.bare)); }); else this.truss(x0, x1, (o.r || s * .75) * 1.3);
    for (let i = 0; i < n; i += g) for (let j = 0; j < per; j++) { if (!o.wall) this.at(0, 0, 0, (k) => k.box(x0 + (i + g / 2) * l * 1.06, (o.r || s * .75) * .8, 0, s * .4, (o.r || s * .75) * .43, s * .4, 'hull2', M.bare), (o.a0 || 0) + j / per * Math.PI * 2); const c = (k, q) => { for (let u = i; u < Math.min(n, i + g); u++) for (let v = 0; v < rows; v++) if (k.r() <= (o.gap ?? .1)) break; else k.can(x0 + l * .53 + u * l * 1.06, r0 + v * s * 1.06, 0, l, s, cols[Math.floor(k.r() * cols.length)]); };
      this.at(0, 0, 0, (k) => k.loose([x0 + (i + g / 2) * l * 1.06, r0 + rows * s / 2, 0], c), o.a0 + j / per * Math.PI * 2 || j / per * Math.PI * 2); } this.info.cans = 1; return this; }
  // small real things on a round hull: hatches, boxes, pipe runs, handrails. They give the eye a scale
  skin(x0, x1, r, n, s, o = {}) { for (let i = 0; i < n; i++) this.at(0, o.y || 0, o.z || 0, (k) => { const x = k.rand(x0, x1), t = k.r(), l = s * k.rand(.5, 1.8); if (t < .55) k.box(x, r + s * .1, 0, l, s * k.rand(.2, .5), s * k.rand(.4, 1.1), t < .2 ? 'dark' : 'hull2', M.hull, { bevel: s * .05 }); else if (t < .8) k.box(x, r + s * .08, 0, Math.min((x1 - x0) * .5, s * k.rand(3, 9)), s * .14, s * .14, 'dark', M.bare, { bevel: s * .02 }); else if (t < .93) k.at(x, r, 0, (q) => q.cyl(0, s * .16, s * .42, s * .36, 0, 0, 'hull2', M.bare, 'oct'), 0, 0, Math.PI / 2); else k.strut([x, r, 0], [x, r + s * k.rand(1, 2.6), 0], s * .05, 'dark', M.bare, 4); }, this.rand(0, 6.283)); return this; }
  collar(x, r, o = {}) { this.ring(x, r, r * .1, r * .16, 'dark', M.bare, { n: 36 }); this.ring(x, r * 1.06, r * .05, r * .05, 'trim', M.haz, { n: 36 }); return this.radial(o.n || 6, (k) => { k.box(x, r * 1.12, 0, r * .5, r * .16, r * .16, 'hull2', M.bare); }); } // a weak junction: clamp ring with bolts
  torn(x, w, h, way = 1) { const n = 26; for (let i = 0; i < n; i++) { const a = this.rand(0, 6.28), q = Math.sqrt(this.r()) * .85; this.box(x + way * this.rand(-.05, .02) * h, Math.sin(a) * q * h, Math.cos(a) * q * w, this.rand(.03, .16) * h, this.rand(.06, .3) * h, this.rand(.06, .3) * w, this.r() < .8 ? 'dark' : 'hull2', M.dark); } return this; } // inside of a broken hull, hidden while the ship is whole
  plating(x0, x1, y, z, h, n, t, col = 'hull') { let x = x0; const L = (x1 - x0) / n; for (let i = 0; i < n; i++) { const l = L * this.rand(.75, .98), q = h * this.rand(.6, 1); this.box(x + L / 2, y + this.rand(-.5, .5) * (h - q), z, l, q, t * this.rand(.7, 1.3), this.r() < .75 ? col : 'hull2', M.hull, { bevel: t * .3 }); x += L; } return this; } // bolted armour, upright on +z

  // ---- finish: one geometry per part, plus a merged one for the occlusion volume
  model() {
    if (this.bays) this.bore();
    const geo = (p) => { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['mat', 'mat', 4]]) g.setAttribute(k, new THREE.BufferAttribute(Float32Array.from(p[a]), n)); g.computeBoundingBox(); g.computeBoundingSphere(); g.userData = { engines: p.engines }; return g; };
    const pos = new Float32Array(this.all.reduce((s, p) => s + p.pos.length, 0)); let o = 0; for (const p of this.all) { pos.set(p.pos, o); o += p.pos.length; } const whole = new THREE.BufferGeometry(); whole.setAttribute('position', new THREE.BufferAttribute(pos, 3)); whole.computeBoundingBox();
    for (const p of this.all) { p.geo = p.pos.length ? geo(p) : null; p.pts = extremes(p.pos); for (const k of ['pos', 'nor', 'col', 'mat']) p[k] = null; } return { whole, tris: o / 9 };
  }
}
// the cargo places of a fleet, one line for each model: { Aship1: [x, y, n, s, z, d] }, see Yard.hold
export const holds = (models, list) => { for (const [at, h] of Object.entries(list)) { const m = models[at[0]][at.slice(1)], fn = m[2]; m[2] = (k) => { fn(k); k.hold(...h); }; } return models; };
export const guide = (k) => { // the module guide: every module once, on one bench
  const T = (name, x, z, fn) => k.at(x, 0, z, (q) => { q.marks[name] = [x, 0, z]; fn(q); }), a = -150, d = 60;
  k.at(0, -14, 0, (q) => { q.truss(-190, 190, 10, 0, -45); q.truss(-190, 190, 10, 0, 45); q.row(7, -180, 180, (x) => q.box(x, 0, 0, 5, 4, 100, 'dark', M.dark)); });
  T('Reactor', a, -45, (q) => q.drum(0, 13, 24)); T('Drive', a + d, -45, (q) => { (k.engine || q.coil).call(q, 14, 0, 0, 12); }); T('Folder engine', a + 2 * d, -45, (q) => q.folder(0, 4, 0, 16)); T('Radiator', a + 3 * d, -45, (q) => q.heat(0, 0, -18, 34, 38)); T('Tank', a + 4 * d, -45, (q) => q.capsule(0, 0, 0, 10, 18, k.pal.foil ? 'foil' : 'tank', k.pal.foil ? M.foil : M.hull)); T('Containers', a + 5 * d, -45, (q) => { q.can(0, -4, -6, 26, 11, k.pal.c1); q.can(0, -4, 6, 26, 11, k.pal.c2); q.can(2, 7.4, 0, 26, 11, k.pal.c3); });
  T('Railgun', a, 45, (q) => q.rail(-6, -10, 0, 8)); T('Laser', a + d, 45, (q) => q.laser(0, -10, 0, 12)); T('Missiles', a + 2 * d, 45, (q) => q.cells(0, -10, 0, 4, 3, 9)); T('Point defence', a + 3 * d, 45, (q) => q.guard(0, -10, 0, 12)); T('Shield emitter', a + 4 * d, 45, (q) => q.shield(0, -10, 0, 14)); T('Sensor', a + 5 * d, 45, (q) => q.sensor(0, -10, 0, 11));
};
const DIRS = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) DIRS.push([x, y, z]);
for (let i = 0; i < 16; i++) DIRS.push([0, Math.cos(i / 8 * Math.PI), Math.sin(i / 8 * Math.PI)]);
function extremes(p) { return p.length ? DIRS.map(([a, b, c]) => { let m = -Infinity, k = 0; for (let i = 0; i < p.length; i += 3) { const d = p[i] * a + p[i + 1] * b + p[i + 2] * c; if (d > m) { m = d; k = i; } } return V(p[k], p[k + 1], p[k + 2]); }) : []; }

const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, Qn = new THREE.Quaternion(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), I4 = new THREE.Matrix4();
// A gun or a crane turns to a target, holds it, and then turns to the next one. slow: a crane at work
const mark = (n) => { const q = Math.sin(n * 127.1) * 43758.5453; return (q - Math.floor(q)) * 2 - 1; };
function aim(t, o) { const T = (o.slow ? 16 : 5) + (o.ph % 1) * 8, u = t / T + o.ph, n = Math.floor(u), f = ease((u - n) * T / (o.slow ? 7 : 1.6)); return mark(n + o.ph) * (1 - f) + mark(n + 1 + o.ph) * f; }
// The catch of a tug, one round in 27 s: held 0 to 10 s, let go, the rock drifts out, the gear flies at 17 s, and the lines pull the rock in
const REACH = 5.5, H = new THREE.Matrix4();
function haul(o, t, out) {
  t %= 27; const far = REACH * (t < 16 ? ease((t - 10.6) / 5) : 1 - ease((t - 18.4) / 8)), c = t < 14 ? 1 - ease((t - 10) / 2.2) : ease((t - 17) / 1.2), { A, C } = o; if (!far && c === 1) return out.identity();
  if (o.role === 'rock') H.makeTranslation(far, 0, 0); else {
    const s = .08 + .92 * c, P = [0, 1, 2].map((i) => A[i] + (C[i] + (i ? 0 : far) - A[i]) * c); // the gear opens as it flies
    if (o.role === 'gear') H.set(s, 0, 0, P[0] - s * C[0], 0, s, 0, P[1] - s * C[1], 0, 0, s, P[2] - s * C[2], 0, 0, 0, 1);
    else { const w = P.map((p, i) => (p - A[i] - s * (C[i] - A[i])) / (o.B - A[0])), q = w.map((v, i) => A[i] - s * A[i] - v * A[0]); H.set(s + w[0], 0, 0, q[0], w[1], s, 0, q[1], w[2], 0, s, q[2], 0, 0, 0, 1); } }
  return out.multiplyMatrices(o.F, H).multiply(o.R);
}
// Own motion of a moving part. st: { t: clock, open: 0..1 }
function motion(p, st, out) {
  let ang = 0, off = null; const o = p.o, t = p.stop ?? st.t;
  if (p.kind === 'haul') return haul(o, t, out);
  if (p.kind === 'spin') ang = o.w * t; else if (p.kind === 'sweep') ang = o.amp * aim(t, o) * (o.slow ? 1 : st.alert || 0) * (o.wait ? ease(st.open * 3 - 2) : 1);
  else if (p.kind === 'open') { const e = ease((st.open - (o.from ?? 0)) / ((o.to ?? 1) - (o.from ?? 0))); if (o.ang) ang = o.ang * e; if (p.slide) off = p.slide.clone().multiplyScalar(e); }
  if (!ang && !off) return out.identity();
  if (p.axis) Qn.setFromAxisAngle(p.axis, ang); else Qn.identity();
  A.compose(off ? p.at.clone().add(off) : p.at, Qn, ONE); return out.multiplyMatrices(A, B.makeTranslation(-p.at.x, -p.at.y, -p.at.z));
}
// A leaf of a cargo door, 0 closed to 1 open. It folds up and out like the door of a cargo bay, or (slide) it lifts and slides to the side
export function leaf(q, e, slide, out) {
  if (!slide) { A.compose(P0.set(...q.at), Qn.setFromAxisAngle(P2.set(...q.axis), e * 1.66), ONE); return out.multiplyMatrices(A, B.makeTranslation(-q.at[0], -q.at[1], -q.at[2])); }
  const a = Math.min(1, e * 4), b = Math.max(0, e * 4 - 1) / 3; return out.makeTranslation(q.up[0] * a + q.side[0] * b, q.up[1] * a + q.side[1] * b, q.up[2] * a + q.side[2] * b);
}
const P0 = V(0, 0, 0), P2 = V(0, 0, 0);
// Cuts long triangles so that a break can run through a flat plate. Two neighbours cut a shared edge at the same point, so no cracks appear.
function dice(p, max) {
  const n = p.length / 9, big = [], q = max * max, D = (a, i, j) => (a[i] - a[j]) ** 2 + (a[i + 1] - a[j + 1]) ** 2 + (a[i + 2] - a[j + 2]) ** 2; for (let i = 0; i < n; i++) { const o = i * 9; if (D(p, o, o + 3) > q || D(p, o + 3, o + 6) > q || D(p, o + 6, o) > q) big.push(i); }
  const src = [], w = []; if (!big.length) return { src, w, big }; const at = (i, b) => { const o = i * 9; return [0, 1, 2].map((k) => p[o + k] * b[0] + p[o + 3 + k] * b[1] + p[o + 6 + k] * b[2]); }, d3 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  for (const i of big) { const todo = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((b) => [b, at(i, b)])]; while (todo.length) { const t = todo.pop(), l = [d3(t[0][1], t[1][1]), d3(t[1][1], t[2][1]), d3(t[2][1], t[0][1])], m = l[0] >= l[1] && l[0] >= l[2] ? 0 : l[1] >= l[2] ? 1 : 2; if (l[m] <= q || src.length > 6e5) { src.push(i); w.push(...t[0][0], ...t[1][0], ...t[2][0]); continue; } const a = t[m], b = t[(m + 1) % 3], c = t[(m + 2) % 3], h = a[0].map((x, k) => (x + b[0][k]) / 2), H = [h, at(i, h)]; todo.push([a, H, c], [H, b, c]); } }
  return { src, w, big };
}
const PX = 900, BITS = 260, PODS = 40, BIT = new THREE.BoxGeometry(1, .5, .7), POD = new THREE.CapsuleGeometry(1, 1.6, 3, 10);
// Sparks, venting air, fire and pod lights: one draw call. Loose plates: one draw call. Both pools are fixed in size.
function effects(G) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(PX * 3), col = new Float32Array(PX * 4), size = new Float32Array(PX); for (const [k, a, n] of [['position', pos, 3], ['tint', col, 4], ['size', size, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uH: { value: 800 } }, vertexShader: 'attribute vec4 tint;attribute float size;uniform float uH;varying vec4 vT;void main(){vT=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(size*projectionMatrix[1][1]*uH*.5/max(.1,-p.z),tint.a<-.5?3.:0.,420.);}', fragmentShader: 'varying vec4 vT;void main(){float d=length(gl_PointCoord-.5)*2.,a=pow(max(0.,1.-d),1.7);gl_FragColor=vec4(vT.rgb*a,max(0.,vT.a)*a);}' });
  const pts = new THREE.Points(g, mat), bits = new THREE.InstancedMesh(BIT, new THREE.MeshStandardMaterial({ color: '#46484a', roughness: .6, metalness: .6 }), BITS), pods = new THREE.InstancedMesh(POD, new THREE.MeshStandardMaterial({ color: '#c9c6bb', roughness: .5, metalness: .3 }), PODS); pts.frustumCulled = bits.frustumCulled = pods.frustumCulled = false; pts.renderOrder = 5; bits.count = pods.count = 0; const size2 = new THREE.Vector2(); pts.onBeforeRender = (r) => { mat.uniforms.uH.value = r.getDrawingBufferSize(size2).y; }; G.add(pts, bits, pods);
  const P = [], D = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), R = Math.random, ball = () => V(R() - .5, R() - .5, R() - .5).normalize(), up = V(0, 1, 0);
  let large = 0; const LARGE = 150; // large soft sprites cover each other: above this number more of them cost frames and show nothing new
  const puff = (o) => { if (o.cool && ++large > LARGE) return; if (P.length < PX - PODS - 2) P.push(o); };
  return {
    blast(p, r, line) { const n = line ? 40 : 90; if (!line) { puff({ p: V(...p), v: V(0, 0, 0), a: 0, l: .34, s: r * 1.3, g: r * 2.6, c: [6, 5, 3.6], k: 0 }); for (let i = 0, m = Math.max(5, 26 * (1 - large / LARGE)); i < m; i++) { const d = ball(); puff({ p: V(...p).addScaledVector(d, r * .3 * R()), v: d.multiplyScalar(r * (.25 + R() * .7)), a: -R() * .12, l: .7 + R() * 1.7, s: r * (.25 + R() * .4), g: r * .45, c: [2.6, 1.05, .32], k: .55, cool: 1 }); } } for (let i = 0; i < n; i++) puff({ p: V(...p), v: ball().multiplyScalar(r * (1 + R() ** 2 * 7)), a: 0, l: .6 + R() * 2.4, s: Math.max(.35, r * .035 * (1 + R())), g: 0, c: [5, 3, 1.3], k: 0 }); this.plates(p, r * .8, line ? 8 : 46); },
    plates(p, r, n, v) { for (let i = 0; i < n; i++) { const d = ball(), o = { p: V(...p).addScaledVector(d, r * .4 * R()), v: d.multiplyScalar(r * (.08 + R() ** 2 * .9)), ax: ball(), w: R() * 5, a: 0, s: V(1, .25 + R() * .5, .5 + R() * .7).multiplyScalar(Math.max(.4, r * (.015 + .1 * R() ** 3))) }; if (v) o.v.add(V(...v)); if (D.length < BITS) D.push(o); else D[Math.floor(R() * BITS)] = o; } },
    vent(p, d, s) { const k = V(...d).add(ball().multiplyScalar(.35)); puff({ p: V(...p), v: k.multiplyScalar(s * 3), a: 0, l: 1 + R(), s: s * .5, g: s * 1.6, c: [.10, .12, .14], k: .1 }); },
    fire(p, s, v) { puff({ p: V(...p).add(ball().multiplyScalar(s * .5)), v: V(...v).add(ball().multiplyScalar(s * .5)), a: 0, l: .35 + R() * .7, s: s * (.35 + R() * .5), g: s * .5, c: [2.4, .95, .28], k: .35, cool: 1 }); },
    clear() { P.length = D.length = 0; this.step(0, []); },
    step(h, list) {
      const drag = Math.exp(-h / 26); let n = 0; large = 0; for (const o of P) if (o.cool) large++; for (let i = P.length - 1; i >= 0; i--) { const o = P[i]; o.a += h; if (o.a > o.l) { P[i] = P[P.length - 1]; P.pop(); } else if (o.a > 0) o.p.addScaledVector(o.v, h); }
      for (const o of P) { if (o.a < 0) continue; const t = o.a / o.l, f = (1 - t) ** 1.6, c = o.cool ? Math.exp(-t * 3.2) : 1; pos.set([o.p.x, o.p.y, o.p.z], n * 3); col.set([o.c[0] * f * c, o.c[1] * f * c * c, o.c[2] * f * c * c, o.k * f], n * 4); size[n++] = o.s + o.g * t; }
      list.forEach((o, i) => { m.compose(V(...o.p), q.setFromUnitVectors(up, V(...o.d)), V(1, 1, 1).multiplyScalar(o.s)); pods.setMatrixAt(i, m); const w = o.t % 1.2 < .16; pos.set(o.p, n * 3); col.set(o.burn ? [1.6, 2.4, 4.4, -1] : w ? [6, 6, 6, -1] : [.35, .4, .42, -1], n * 4); size[n++] = o.s * (o.burn ? 5 : 3); }); pods.count = list.length; pods.instanceMatrix.needsUpdate = true;
      D.forEach((o, i) => { o.a += h; o.v.multiplyScalar(drag); o.p.addScaledVector(o.v, h); bits.setMatrixAt(i, m.compose(o.p, q.setFromAxisAngle(o.ax, o.w * o.a), o.s)); }); bits.count = D.length; bits.instanceMatrix.needsUpdate = true; g.setDrawRange(0, n); for (const k of ['position', 'tint', 'size']) g.attributes[k].needsUpdate = true; pts.visible = n > 0; },
    free() { for (const x of [pts, bits, pods]) { x.removeFromParent(); x.material.dispose(); } g.dispose(); bits.dispose(); pods.dispose(); },
  };
}
export function assemble(k, look, seed, fleet = 'exu', station = false) {
  const { whole, tris } = k.model(), O = { ...look, seed, burn: true, fine: true }, base = hullMaterial(whole, O), G = new THREE.Group(), dead = hullMaterial(null, O, base.userData.u), dim = hullMaterial(null, O, base.userData.u), st = { t: 0, open: 0, want: 0, alert: 0 }; whole.dispose(); dead.userData.u.uLive.value = 0;
  const free = (p) => p.kind === 'root' || p.kind === 'section' || p.kind === 'loose' || !!p.o.hab, units = [];                                       // units can come away whole
  for (const p of k.all) { p.home = free(p) ? p : p.parent.home; p.up = p.home === p ? p.parent?.home : null; }
  const solid = (p) => p.geo || k.all.some((q) => q.parent === p && solid(q)); for (const p of k.all) if (p.home === p && solid(p)) { p.unit = units.length; units.push(p); }
  let hull = null; const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat), f = new THREE.Mesh(geo, (mat === hull ? hull : base).userData.first); m.castShadow = m.receiveShadow = true; f.renderOrder = -.5; for (const x of [m, f]) x.matrixAutoUpdate = false; return [m, f]; };
  for (const p of k.all) { p.node = new THREE.Group(); p.node.matrixAutoUpdate = false; if (p.home === p) { p.mat = base; G.add(p.node); } else p.parent.node.add(p.node);
    if (p.geo) { p.mesh = mesh(p.geo, p.home.mat); p.node.add(...p.mesh); } if (p.engines.length) { p.plume = plumes({ userData: { engines: p.engines } }, look.plume); p.node.add(p.plume); p.engines.forEach((e, i) => k.mods.push({ kind: 'drive', name: 'Drive', p: e.p, r: e.r, part: p, jet: i })); } }
  if (!k.mods.some((m) => m.kind === 'reactor') && k.marks.reactor) { const q = V(...k.marks.reactor), u = units.filter((p) => p.geo && !p.o.hab && p.kind !== 'loose').sort((a, b) => a.geo.boundingBox.distanceToPoint(q) - b.geo.boundingBox.distanceToPoint(q))[0]; k.mods.push({ kind: 'reactor', name: 'Reactor', p: q, r: 10, part: u }); }
  if (k.marks.bridge) { const q = V(...k.marks.bridge), u = units.filter((p) => p.geo && !p.o.hab && p.kind !== 'loose').sort((a, b) => a.geo.boundingBox.distanceToPoint(q) - b.geo.boundingBox.distanceToPoint(q))[0]; k.mods.push({ kind: 'bridge', name: 'Bridge', p: q, r: 6, part: u }); }
  // the box of the whole ship covers every turn of the habitats, and the weapons when they are out
  const world = new Map(), tm = new THREE.Matrix4(), rest = (all = true) => { const box = new THREE.Box3(), v = V(0, 0, 0); for (let i = 0; i < 12; i++) for (const p of k.all) { p.kind === 'spin' ? tm.compose(p.at, Qn.setFromAxisAngle(p.axis, i / 12 * Math.PI * 2), ONE).multiply(B.makeTranslation(-p.at.x, -p.at.y, -p.at.z)) : motion(p, { t: p.kind === 'haul' && i ? 16 : 0, open: st.want }, tm); const w = world.get(p) || new THREE.Matrix4(); world.set(p, w); p.parent ? w.multiplyMatrices(world.get(p.parent), tm) : w.copy(tm); if (!all && p.kind === 'haul') continue; for (const q of p.pts) box.expandByPoint(v.copy(q).applyMatrix4(w)); } return box; };
  const L = G.userData, R0 = rest(); L.len = Math.max(...rest(false).getSize(V(0, 0, 0)).toArray()); L.box = R0; let sim = null, view = [], skin = null, fx = null, todo = new Set(), left = 0, acc = 0, seen = 0, seenBox = 0, round = seed * 101, hitN = 0;
  Object.assign(L, { fleet: true, st, parts: k.all, tris, marks: k.marks, info: k.info, hides: k.all.some((p) => p.kind === 'open'), draws: k.all.filter((p) => p.geo).length, log: [], report: null, unitsN: units.length });

  // ---- made at the first shot: hull cells, triangles sorted by cell, and the damage model
  const arm = () => {
    if (sim) return; const spec = { fleet, station, len: L.len, units: [] };
    for (const p of units) { if (!p.lat) { const b = p.geo ? p.geo.boundingBox : new THREE.Box3(p.at.clone().subScalar(3), p.at.clone().addScalar(3)), d = b.getSize(V(0, 0, 0)), l = Math.max(d.x, d.y, d.z), s = Math.max(5, l / (p.kind === 'loose' ? 3 : 26)); p.s = s; p.jr = Math.max(2, Math.min(d.x, d.y, d.z, 60) / 2); if (p.geo) sortCells(p, s); else p.lat = { at: [p.at.toArray()], near: [[]] }; }
      const mods = []; for (const m of k.mods) if (m.part.home === p) { let b = Infinity; m.cell = 0; p.lat.at.forEach((c, i) => { const q = (c[0] - m.p.x) ** 2 + (c[1] - m.p.y) ** 2 + (c[2] - m.p.z) ** 2; if (q < b) { b = q; m.cell = i; } }); mods.push({ kind: m.kind, name: m.name, cell: m.cell, r: m.r, m }); }
      const par = p.up; spec.units.push({ name: p.o.name || (p.o.hab ? 'Habitat' : 'Main hull'), kind: p.o.hab ? 'hab' : p.kind, hold: p.o.hab ? 'hab' : station && p.o.hold === 'weak' ? 'frame' : p.o.hold, parent: par ? par.unit : null, at: (p.at || V(0, 0, 0)).toArray(), axis: p.axis?.toArray(), w: p.o.hab ? p.o.w : 0, s: p.s, cells: p.lat.at, near: p.lat.near, r: p.o.hab ? Math.min(40, p.o.hab * .2) : p.jr, mods, cans: p.o.cans || 0, crew: !!p.o.hab || mods.some((m) => m.kind === 'bridge') || p.kind === 'root' }); }
    for (const p of k.all) if (p.home !== p && p.parent.home === p.parent) { let b = Infinity; const c = p.at || p.parent.at || V(0, 0, 0); p.cell = 0; p.home.lat.at.forEach((q, i) => { const d = (q[0] - c.x) ** 2 + (q[1] - c.y) ** 2 + (q[2] - c.z) ** 2; if (d < b) { b = d; p.cell = i; } }); p.mount = true; }
    L.spec = spec; sim = new Sim(spec, ++round); for (const u of sim.units) if (u.w) u.ang = u.w * st.t; view = units.map((p) => ({ node: p.node, p })); fx ??= effects(G); L.sim = sim; wrap();
  };
  const sortCells = (p, s) => {
    const g = p.geo, a = g.attributes, N = { position: 3, normal: 3, color: 3, mat: 4 }, cut = dice(a.position.array, s * .9), n0 = a.position.count / 3, skip = new Uint8Array(n0); for (const i of cut.big) skip[i] = 1; const n = n0 - cut.big.length + cut.src.length, out = {};
    for (const [k2, z] of Object.entries(N)) { const from = a[k2].array, to = new Float32Array(n * 3 * z); let o = 0; for (let i = 0; i < n0; i++) if (!skip[i]) { const j = i * 3 * z; for (let q = 0; q < 3 * z; q++) to[o++] = from[j + q]; } for (let i = 0; i < cut.src.length; i++) { const j = cut.src[i] * 3 * z; for (let v = 0; v < 3; v++) { const w = i * 9 + v * 3; for (let q = 0; q < z; q++) to[o++] = from[j + q] * cut.w[w] + from[j + z + q] * cut.w[w + 1] + from[j + 2 * z + q] * cut.w[w + 2]; } } out[k2] = to; }
    const lat = lattice(out.position, s), m = lat.at.length, start = new Uint32Array(m + 1); for (const c of lat.of) start[c + 1]++; for (let i = 0; i < m; i++) start[i + 1] += start[i]; const put = start.slice(), order = new Uint32Array(n); for (let i = 0; i < n; i++) order[put[lat.of[i]]++] = i;
    const e = new THREE.BufferGeometry(); for (const [k2, z] of Object.entries(N)) { const f = out[k2], to = new Float32Array(f.length), w = 3 * z; for (let i = 0; i < n; i++) to.set(f.subarray(order[i] * w, order[i] * w + w), i * w); e.setAttribute(k2, new THREE.BufferAttribute(to, z)); } e.boundingBox = g.boundingBox; e.boundingSphere = g.boundingSphere; e.userData = g.userData; p.geo = e; p.lat = { at: lat.at, near: lat.near, start }; for (const x of p.mesh) x.geometry = e; g.dispose();
  };
  // the hull of every unit goes under the root of the ship, in one skin (skin.js). Guns and dishes stay nodes on the piece that carries them
  const wrap = () => {
    if (!skin) { let n = 0; for (const p of units) { p.base = n; n += p.lat.at.length; } skin = new Skin(n); hull = hullMaterial(null, O, base.userData.u, skin); G.add(skin.ribs);
      for (const p of units) { if (!p.geo) continue; const m = p.geo.attributes.position.count, id = new Float32Array(m), S = p.lat.start; for (let c = 0; c + 1 < S.length; c++) id.fill(p.base + c + 1, S[c] * 3, S[c + 1] * 3); p.geo.setAttribute('cid', new THREE.BufferAttribute(id, 1)); p.node.remove(...p.mesh); p.mesh = mesh(p.geo, hull); p.mesh[0].customDepthMaterial = skin.depth; p.mesh[0].raycast = (ray, out) => pick(p, ray, out); p.mesh[1].raycast = () => {}; for (const x of p.mesh) x.frustumCulled = false; G.add(...p.mesh); }
      for (const p of k.all) if (p.mount) { p.kin = k.all.filter((q) => { for (; q; q = q.parent) if (q === p) return true; return false; }); p.now = base; } }
    skin.clear(); todo.clear(); for (const u of sim.units) { skin.cells(units[u.id].base, u.own); u.rib = new Uint8Array(u.n); u.mid = null; } };
  // a click on the hull: the ray goes into the rest space of each piece
  const RY = new THREE.Ray(), MI = new THREE.Matrix4(), [T0, T1, T2, HIT] = [0, 0, 0, 0].map(() => V(0, 0, 0));
  const pick = (p, caster, out) => { if (!sim) return; const pos = p.geo.attributes.position.array, S = p.lat.start, u = sim.units[p.unit], R = (u.s * 2) ** 2; for (const c of sim.chunks) { if (c.u !== u || !c.cells.length) continue; const m = place(c, M0).premultiply(G.matrixWorld); RY.copy(caster.ray).applyMatrix4(MI.copy(m).invert()); let best = Infinity; for (const i of c.cells) { if (RY.distanceSqToPoint(T0.set(...u.cells[i])) > R) continue; for (let t = S[i] * 9; t < S[i + 1] * 9; t += 9) if (RY.intersectTriangle(T0.fromArray(pos, t), T1.fromArray(pos, t + 3), T2.fromArray(pos, t + 6), false, HIT)) best = Math.min(best, HIT.distanceTo(RY.origin)); } if (best < Infinity) { const point = RY.at(best, V(0, 0, 0)).applyMatrix4(m), distance = point.distanceTo(caster.ray.origin); if (distance >= caster.near && distance <= caster.far) out.push({ distance, point, object: p.mesh[0] }); } } };
  // torn frames and decks at the open edge, so that a broken hull is not an empty shell. Each belongs to a cell: it moves and goes with it
  const RC = V(0, 0, 0), RD = V(0, 0, 0), RE = V(0, 0, 0), RX = V(1, 0, 0), RO = V(0, 0, 0), RQ = new THREE.Quaternion(), RM = new THREE.Matrix4(), RS = V(0, 0, 0);
  const ribs = (c, p, end) => { const u = c.u; if (c.bit || u.kind === 'loose' || u.kind === 'hab' || !p.geo) return true;
    for (const i of c.cells) { if (u.rib[i]) continue; RD.set(0, 0, 0); let open = 0; const e = u.cells[i]; for (const n of u.near[i]) if (u.own[n] !== c.id) { const q = u.cells[n]; RD.x += q[0] - e[0]; RD.y += q[1] - e[1]; RD.z += q[2] - e[2]; open++; } if (!open || RD.lengthSq() < 1e-4) continue; if (performance.now() > end) return false; u.rib[i] = 1;
      if (!u.mid) { u.mid = new Map(); for (let j = 0; j < u.n; j++) { const w = u.mid.get(u.bin[j]) || [0, 0, 0, 0]; for (let k = 0; k < 3; k++) w[k] += u.cells[j][k]; w[3]++; u.mid.set(u.bin[j], w); } }
      const w = u.mid.get(u.bin[i]), f = (z) => { const t = Math.sin(i * 12.9 + z * 78.2) * 43758.5; return t - Math.floor(t); }; RE.set(0, w[1] / w[3] - e[1], w[2] / w[3] - e[2]); const deep = RE.length(); if (deep > .01) RE.multiplyScalar(1 / deep); RD.normalize(); const into = RD.dot(RE); if (into < 0) RD.addScaledVector(RE, -into).normalize(); // never out of the hull
      // thin torn frames: they start inside the cell, point into the hole and lean inward. The last one is a strip of deck
      for (let j = 0; j < 3; j++) { const deck = j === 2, l = u.s * (deck ? .5 : .3 + .45 * f(j)), h = u.s * (deck ? .022 : .04); RO.copy(RD).addScaledVector(RE, .25 + .5 * f(j + 3)).normalize(); RQ.setFromUnitVectors(RX, RO); RC.set(e[0], e[1], e[2]).addScaledVector(RE, Math.min(deep * .5, u.s * (.3 + .3 * f(j + 5)))).addScaledVector(RO, l * .5); RS.set(l, h, deck ? u.s * .3 : h); RM.compose(RC, RQ, RS); skin.rib(p.base + i, RM); } } return true; };
  const frames = (ms) => { const end = performance.now() + ms; for (const c of todo) if (ribs(c, units[c.u.id], end)) todo.delete(c); else break; }; // a few at a time: the flash hides the wait
  // takes over what the simulation says: which piece holds each cell, and mounts go with the hull cell under them
  const sync = () => {
    const seenU = new Set(); for (const c of sim.changed) { seenU.add(c.u); todo.add(c); } for (const u of seenU) skin.cells(units[u.id].base, u.own); for (const p of units) p.node.visible = sim.chunks[p.unit].cells.length > 0;
    for (const p of k.all) if (p.mount && seenU.has(sim.units[p.home.unit])) { const o = sim.units[p.home.unit].own[p.cell]; p.node.visible = o >= 0; if (o < 0) continue; let v = view[o]; if (!v) { const node = new THREE.Group(); node.matrixAutoUpdate = false; G.add(node); v = view[o] = { node, own: true, p: p.home }; } if (p.node.parent !== v.node) v.node.add(p.node); }
    for (const u of sim.units) for (const m of u.mods) { if (m.out && m.m.move && k.all[m.m.move]) k.all[m.m.move].stop ??= st.t; if (m.m.jet != null && (m.out || m.m.part.home === m.m.part && u.own[m.cell] !== u.id)) m.m.part.plume.children[m.m.jet].visible = false; } // a flame stays with its own piece
    sim.changed.clear();
  };
  const wear = (p, m) => { p.now = m; for (const q of p.kin) if (q.mesh) q.mesh[0].material = m; };
  const M0 = new THREE.Matrix4();
  // where a piece is now
  const place = (c, m) => { const b = c.body; m.compose(P1.set(...b.p), Q1.set(...b.q), ONE).multiply(M1.makeTranslation(-b.com[0], -b.com[1], -b.com[2])); if (c.pre) m.multiply(M1.compose(P1.set(...c.pre.p), Q1.set(...c.pre.q), ONE)); else if (c.live) { A.compose(P1.set(...c.u.at), Q1.setFromAxisAngle(units[c.u.id].axis, c.u.ang), ONE); m.multiply(A).multiply(M1.makeTranslation(-c.u.at[0], -c.u.at[1], -c.u.at[2])); } return m; };
  const M1 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), P1 = V(0, 0, 0);
  const pose = () => {
    for (const p of k.all) { if (p.home === p && sim) continue; motion(p, st, p.node.matrix); p.node.matrixWorldNeedsUpdate = true; }
    if (sim) { let last = 99;
      for (const c of sim.chunks) { if (!c.cells.length) continue; const m = place(c, M0), d = c.on === 0 ? sim.t - c.off : -1, live = d < 0 ? 1 : d < 1.6 ? (1 - d / 1.6) * (Math.sin(d * 41) > -.2 ? 1 : .15) : 0, v = view[c.id]; skin.piece(c.id, m, c.bit ? 0 : live); if (d >= 0) last = Math.min(last, d); if (!v) continue; v.node.matrix.copy(m); v.node.matrixWorldNeedsUpdate = true;
        if (!v.own && v.p.plume) { v.p.plume.visible = d < .8; v.p.plume.userData.u.uG.value = d < 0 ? 1 : Math.max(0, 1 - d / .8); } }
      skin.send(); dim.userData.u.uLive.value = last < 1.6 ? (1 - last / 1.6) * (Math.sin(last * 41) > -.2 ? 1 : .15) : 0;
      for (const p of k.all) if (p.mount) { const c = sim.chunks[sim.units[p.home.unit].own[p.cell]]; if (!c) continue; const w = c.bit ? dead : c.on !== 0 ? base : sim.t - c.off < 1.6 ? dim : dead; if (p.now !== w) { wear(p, w); if (w !== base) for (const q of p.kin) q.stop ??= st.t; } } }
    for (const p of k.all) if (p.plume) p.plume.userData.u.uT.value = st.t; base.userData.u.uTime.value = st.t; if (sim) { const a = base.userData.u.uAge.value; for (let i = 0; i < Math.min(hitN, 16); i++) a[i] = sim.t - marks[i]; }
  };
  const marks = new Float64Array(16);
  // the camera follows the wreck, not every plate: the main hull and the larger pieces near it
  const wreck = () => { const box = new THREE.Box3(), v = V(0, 0, 0), M = sim.main.p, l = L.len; for (const c of sim.chunks) { if (c.bit || !c.cells.length || c.body.m < sim.whole * .006) continue; const b = c.body; if (b !== sim.main && Math.hypot(b.p[0] - M[0], b.p[1] - M[1], b.p[2] - M[2]) > l * .95) continue; if (c.live) { v.set(...sim.place(c, c.u.at)); const R = c.R + Math.hypot(...c.mid.map((x, i) => x - c.u.at[i])); box.expandByPoint(v.clone().addScalar(R * .9)); box.expandByPoint(v.addScalar(-R * .9)); continue; } if (c.boxN !== c.cells.length) { c.boxN = c.cells.length; c.lo = [1e9, 1e9, 1e9]; c.hi = [-1e9, -1e9, -1e9]; for (const i of c.cells) for (let q = 0; q < 3; q++) { c.lo[q] = Math.min(c.lo[q], c.u.cells[i][q]); c.hi[q] = Math.max(c.hi[q], c.u.cells[i][q]); } } for (let i = 0; i < 8; i++) box.expandByPoint(v.set(...sim.place(c, [i & 1 ? c.lo[0] : c.hi[0], i & 2 ? c.lo[1] : c.hi[1], i & 4 ? c.lo[2] : c.hi[2]]))); }
    if (box.isEmpty()) return R0; const c = V(...M), w = Math.max(...R0.getSize(V(0, 0, 0)).toArray()) * 1.15; box.min.max(c.clone().addScalar(-w)); box.max.min(c.addScalar(w)); return box; };
  const burn = (f) => { if (!f.rest) return; const i = hitN++ % 16, u = base.userData.u; u.uHit.value[i].set(f.rest[0], f.rest[1], f.rest[2], f.r * (f.line ? 1 : 1.15)); marks[i] = sim.t; };
  const flush = (quick) => { for (const f of sim.fx) { if (f.kind === 'blast') { burn(f); if (!quick) fx.blast(f.p, f.r, f.line); } else if (!quick) fx.plates(f.p, f.r, f.kind === 'debris' ? 5 : 14, f.v); } sim.fx.length = 0; };
  const show = (list) => list.map((p) => ({ ...p, s: Math.max(1.4, L.len * .0035), burn: p.burn > 0 })).filter((p) => p.ok).slice(0, PODS);
  L.arm = arm; L.show = (v) => { st.want = v ? 1 : 0; if (!sim || !sim.hits) L.box = rest(); };
  // run: animate. jump: go straight to the state in which nothing more happens by itself
  L.step = (dt, run, jump) => {
    let busy = false; { const a = L.fight || (st.want && L.hides) ? 1 : 0; if (st.alert !== a) { st.alert = jump ? a : Math.min(1, Math.max(0, st.alert + Math.sign(a - st.alert) * dt / 2)); busy = !jump; } } if (st.open !== st.want) { const d = dt / 4; st.open = jump ? st.want : st.want > st.open ? Math.min(st.want, st.open + d) : Math.max(st.want, st.open - d); busy = !jump; }
    if (sim) { const go = () => { sim.step(); if (!jump && sim.changed.size) sync(); if (sim.fx.length) flush(jump); };
      if (jump) { if (L.fight) { const end = performance.now() + 25; while (left > 0 && (sim.busy || sim.quiet < 9)) { go(); left--; if (left % 16 === 0 && performance.now() > end) { busy = true; break; } } sync(); st.t = Math.max(st.t, sim.t); fx.clear(); } } /* in slices: a slow computer must not stop for this */ else if (run) { acc = Math.min(acc + dt, .25); const n = Math.floor(acc / STEP); acc -= n * STEP; for (let i = 0; i < n; i++) { go(); st.t += STEP; if (L.fight && i === 0) for (const b of sim.bodies) if (b.vent > 0 && b.chunks.size && b.cut) { const c = [...b.chunks][0]; fx.vent(b.p.map((x, j) => x - b.gas[j] * b.R * .8), b.gas.map((x) => -x), Math.min(b.R * .16, 26)); } } if (L.fight && n) for (const f of sim.fires.values()) if (Math.random() < .5) { const c = sim.chunks[f.u.own[f.i]]; if (c) fx.fire(sim.place(c, f.u.cells[f.i]), f.u.s, c.body.v); } fx.step(n * STEP, show(sim.pods)); }
      if (L.fight) { if (todo.size) frames(jump ? 200 : 1.5); busy ||= !jump && (todo.size || sim.busy || sim.quiet < 20); if (jump) fx.step(0, show(sim.pods)); if (jump || sim.t - seenBox > .25 || sim.t < seenBox) { seenBox = sim.t; L.box = wreck(); L.report = sim.salvage(); } }
      if (sim.log.length !== seen) { seen = sim.log.length; L.log = sim.log; } } else if (run) st.t += dt; pose(); return busy; };
  L.shoot = (w, p, dir) => { arm(); L.fight = true; if (L.hides && !st.want) st.want = 1; p.u ? sim.cut(p, w, dir) : sim.hit(p, w, dir); if (!sim.log.length || sim.log.at(-1).t !== sim.t) sim.say('hit', `${WEAPONS[w].name} hit`); flush(false); sync(); left = 90 / STEP; L.report = sim.salvage(); L.fresh = true; };
  L.order = (o) => { arm(); L.fight = true; const ok = o === 'jettison' ? sim.jettison() : sim.abandon(); sync(); left = 90 / STEP; L.report = sim.salvage(); L.fresh = true; return ok; };
  L.joints = () => { arm(); return sim.joints.filter((j) => j.u.hold === 'weak').map((j) => { const o = j.a.map((i) => j.u.own[i]).find((i) => i >= 0), c = sim.chunks[o]; return { j, name: j.u.name, ok: j.ok && !!c, bent: j.stress > j.hold * .3, at: c ? sim.place(c, j.u.at) : j.u.at }; }); };
  L.reset = () => { if (L.hides && (st.want || st.open)) { st.want = st.open = 0; L.fresh = true; if (!L.fight) L.box = rest(); } st.alert = 0; if (!sim || !L.fight) { pose(); return; } for (const v of view) if (v) { if (v.own) v.node.removeFromParent(); else v.node.visible = true; } for (const p of k.all) { p.stop = undefined; if (p.home !== p) { p.node.visible = true; if (p.mount && p.node.parent !== p.home.node) { p.home.node.add(p.node); } if (p.mount) wear(p, base); } if (p.plume) { p.plume.visible = true; p.plume.userData.u.uG.value = 1; for (const x of p.plume.children) x.visible = true; } }
    for (const h of base.userData.u.uHit.value) h.set(0, 0, 0, 0); hitN = 0; fx.clear(); sim = null; view = []; L.sim = null; L.fight = false; L.log = []; L.report = null; seen = seenBox = 0; arm(); L.box = rest(); L.fresh = true; pose(); }; // posed at once: a port may show this ship next, without a step
  // one more of the same ship, for a port: own place and flames, shared hull, shared movement of the parts
  // door(hold, e): moves the leaves of one cargo door (its number in info.holds). All doors are one mesh; only while one is open each leaf is a mesh of its own
  L.instance = () => { const g = new THREE.Group(), at = new Map(), jets = [], gates = []; for (const p of k.all) { const n = new THREE.Group(); n.matrixAutoUpdate = false; n.matrix = p.node.matrix; at.set(p, n); (p.home === p ? g : at.get(p.parent)).add(n); if (p.geo) { const l = mesh(p.geo, p.home.mat); if (p.kind === 'loose') for (const x of l) x.userData.rack = p.o.cans; n.add(...l); if (p.kind === 'door') gates.push({ p, n, l, own: null, e: new Map() }); } if (p.engines.length) { const f = plumes({ userData: { engines: p.engines } }, look.plume); n.add(f); jets.push(f); } }
    L.held = (L.held || 0) + 1; let gone = false; const shut = (d) => { for (const o of d.own || []) for (const x of o.l) { x.removeFromParent(); for (const k in x.geometry.attributes) x.geometry.deleteAttribute(k); x.geometry.dispose(); } d.own = null; };
    const door = (hold, e) => { for (const d of gates) { if (!d.p.o.leaves.some((q) => q.hold === hold) || (d.e.get(hold) || 0) === e) continue; d.e.set(hold, e); const any = [...d.e.values()].some((x) => x > 0); for (const x of d.l) x.visible = !any; if (!any) { shut(d); continue; }
      d.own ??= d.p.o.leaves.map((q) => { const f = new THREE.BufferGeometry(); for (const k in d.p.geo.attributes) f.setAttribute(k, d.p.geo.attributes[k]); f.setDrawRange(q.from, q.n); f.boundingBox = d.p.geo.boundingBox; f.boundingSphere = d.p.geo.boundingSphere; const l = mesh(f, d.p.home.mat); d.n.add(...l); return { q, l }; });
      for (const { q, l } of d.own) if (q.hold === hold) for (const x of l) { leaf(q, ease(e), fleet === 'jsn' || fleet === 'nmb', x.matrix); x.matrixWorldNeedsUpdate = true; } } };
    return { g, door, burn: (gain, t) => { for (const f of jets) { f.visible = gain > .01; f.userData.u.uG.value = gain; f.userData.u.uT.value = t; } }, free: () => { if (gone) return; gone = true; L.held--; for (const d of gates) shut(d); g.removeFromParent(); for (const f of jets) f.traverse((x) => { x.geometry?.dispose(); x.material?.dispose(); }); } }; };
  L.mend = () => { L.reset(); fx?.free(); fx = null; dead.dispose(); dim.dispose(); skin?.free(); };
  const count = (name) => k.mods.filter((m) => m.name === name).length; L.kit = [['Railgun', 'railguns'], ['Spine railgun', 'spine railguns'], ['Spine beam', 'spine beams'], ['Laser', 'lasers'], ['Mining laser', 'mining lasers'], ['Point defence', 'point defence guns'], ['Shield emitter', 'shield emitters'], ['Sensor', 'sensors']].map(([a, b]) => [count(a), b]).filter((x) => x[0]).map(([n, b]) => `${n} ${n === 1 ? b.replace(/s$/, '') : b}`); const mis = k.mods.reduce((s, m) => s + (m.n || 0), 0), cans = k.all.reduce((s, p) => s + (p.o.cans || 0), 0); if (mis) L.kit.push(`${mis} missile cells`); if (cans) L.kit.push(`${cans} containers`); L.cans = cans;
  // place in the ship now, for a tag: rest point q of unit p
  const now = (p, q) => { if (!sim) return V(...q).applyMatrix4(p.home.node.matrix); const u = sim.units[p.home.unit]; let b = Infinity, k2 = -1; u.cells.forEach((c, i) => { if (u.own[i] < 0) return; const d = (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2; if (d < b) { b = d; k2 = i; } }); return k2 < 0 ? null : V(...sim.place(sim.chunks[u.own[k2]], q)); };
  const MARK = [['reactor', 'Reactor'], ['bridge', 'Bridge'], ['folder', 'Folder engine']];
  L.labels = (lines, bench) => { const out = []; if (bench) return lines ? Object.entries(k.marks).filter(([n]) => /^[A-Z]/.test(n)).map(([n, p]) => ({ id: n, text: n, sub: '', at: V(...p) })) : []; const hidden = L.hides && st.open < .9;
    if (lines && !L.fight) { if (!hidden && fleet !== 'xft') for (const [kind, text] of MARK) { const m = k.mods.find((x) => x.kind === kind); const at = m && now(m.part, m.p.toArray()); if (at) out.push({ id: kind, text, sub: '', at }); } if (k.info.spin && fleet !== 'xft') { const h = k.all.find((p) => p.o.hab); out.push({ id: 'hab', text: 'Habitat', sub: `${(Math.sqrt(9.81 * k.info.spin[1] / k.info.spin[0]) * 60 / (Math.PI * 2)).toFixed(1)} turns a minute, ${k.info.spin[1]} g`, at: V(h.at.x, h.o.hab, 0) }); } if (hidden && fleet !== 'xft') out.push({ id: 'dark', text: 'No weapons visible', sub: 'they come out when it fights', at: V(L.len * .2, 0, 0) }); }
    if (!station && sim) for (const j of L.joints()) if (j.ok) out.push({ id: `j${j.j.u.id}`, text: `Aim: ${j.name}`, sub: j.bent ? 'bent, still holding' : 'weak junction', at: V(...j.at), aim: j });
    if (L.fight && L.report) for (const s of L.report.list.slice(0, 6)) out.push({ id: `b${s.b.id}`, text: s.name, sub: STATES[s.state], at: V(...s.b.p), near: true }); return out; };
  pose(); return G;
}
