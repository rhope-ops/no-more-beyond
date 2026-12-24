// The ship in view fires its own weapons at a point that the person clicks. Every shot starts at a real mouth (mouths.js) and every load runs together there (fx-gather.js).
//   const own = new OwnFire(scene, group);       group: a ship from assemble()
//   own.pick(ray)                                the point for a click: beside the ship where the person clicks, or in front of it for a click on the hull
//   own.at(point)                                the order. Returns what fires, for example ['rail', 'cell']. When no gun can point there, the ship turns first, fires and turns back. The answer has .none when the ship has no weapon left
//   own.home()                                   ends all at once, for example before a shot at this ship
//   own.step(seconds)                            after the step of the ship, before the picture. Returns false when all is over
//   own.free()
// Pools have a fixed size: 900 streaks, 360 soft sprites and 12 missiles. That is at most 3 draw calls, and none while nothing fires
import { THREE } from './stage.js';
import { mouths, guns, next, bear, point, path } from './mouths.js';
import { gather, eject } from './fx-gather.js';
import { Fx, Swarm, flame } from './show-weapons-kit.js';
const V = () => new THREE.Vector3(), P = V(), D = V(), C = V(), E = V(), INV = new THREE.Matrix4(), sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const TURN = .9, LOAD = { rail: 1.1, spine: 1.8, laser: .8, beam: 1.6, guard: .5, cut: 1.4 }, MOST = { rail: 4, laser: 3, spine: 1, beam: 1, guard: 4, cut: 2 }, AS = { guard: 'rail', cut: 'laser' }, GUNS = ['rail', 'laser', 'spine', 'beam'], SMALL = ['guard', 'cut'], CELLS = 8, LIGHT = [1.3, 1.05, .8], WIDE = [.7, .95, 1.5];

export class OwnFire {
  constructor(scene, group) {
    this.g = group; this.u = group.userData; this.jobs = []; this.told = []; /* what it does, for the sound: ['load', 'rail'] */ this.fx = new Fx(scene, { streaks: 900, puffs: 360, bits: 1 }); this.fx.begin(); this.fx.end();
    this.swarm = new Swarm(scene, 12, 'slim', { hull: '#8d9194' }); this.swarm.begin(); this.swarm.end(); this.t = 0;
  }
  live(m) { for (let p = m.part; p; p = p.parent) if (p.node && !p.node.visible) return false; return true; }
  pick(ray) {
    const { box } = this.u, l = this.u.len, c = box.getCenter(C).applyMatrix4(this.g.matrixWorld), n = E.copy(ray.direction), k = P.copy(c).sub(ray.origin).dot(n), p = ray.at(k, V()), out = p.clone().sub(c), far = out.length();
    INV.copy(this.g.matrixWorld).invert(); const o = ray.clone().applyMatrix4(INV), hit = o.intersectBox(box, P); if (hit) return p.addScaledVector(n, -l * 1.6); return far < l * .8 ? p.copy(c).addScaledVector(out, l * .8 / Math.max(far, 1e-3)) : p;
  }
  at(to) {
    const { g, jobs } = this; if (jobs.length > 24) return []; g.updateMatrixWorld(true); const t0 = this.t, what = [], doors = this.u.hides && !this.u.slits ? Math.max(0, 1 - (this.u.st.open || 0)) * 4 : 0; if (this.u.hides && !this.u.slits && !this.u.st.want) { this.u.show(true); this.told.push(['doors', '']); } // the weapons come out of the hull first
    // Which weapons: the large guns; without them the missiles; without both the small guns. No gun reaches the point: the whole ship turns until one does (face), and the shots wait for it
    if (this.way?.on && jobs.length) { this.later = to.clone(); return ['later']; }
    const { st } = this.u, was = st.open, plan = doors > 0 && (e => { st.open = e; this.u.step(0, false); g.updateMatrixWorld(true); }); if (plan) plan(1); // where the guns are when they are out
    const all = mouths(g, 'cell').length + mouths(g, 'tube').length, list = (kinds) => kinds.flatMap((kind) => guns(g, kind).filter((l) => l[0].kind === kind && this.live(l[0]))), big = list(GUNS), kinds = big.length ? GUNS : all ? null : SMALL, own = big.length ? big : kinds ? list(SMALL) : [];
    to = to.clone(); const turn = own.length && (this.way || !own.some((l) => bear(l[0].now(), to).over <= .03)) ? this.face(to, own) : 0, wait = Math.max(doors, turn * .94);
    for (const kind of kinds || []) { let n = 0; for (const l of guns(g, kind)) { if (n >= MOST[kind]) break; const m = l[0]; if (m.kind !== kind || !this.live(m) || jobs.some((j) => j.l === l)) continue; m.now(); if (bear(m, to).over > .03) continue; jobs.push({ kind: AS[kind] || kind, l, m, to: to.clone(), t0: t0 + wait + n * .22, T: LOAD[kind], s: n }); n++; } if (n) what.push(kind); }
    const S = E.set(0, 1, 0); let n = 0; for (let i = 0; i < Math.min(CELLS * 3, all) && n < CELLS && jobs.filter((j) => j.w).length < 12; i++) { const m = next(g, 'cells', i + (this.salvo || 0)); if (!m || !this.live(m) || jobs.some((j) => j.w && j.m === m)) continue; const v = Math.max(120, this.u.len * 1.1); jobs.push({ kind: 'cell', m, to: to.clone(), t0: t0 + wait + .3 + n * .16, w: path(m, to, v, { side: S.clone().applyAxisAngle(m.d, n * 2.4).multiplyScalar(this.u.len * .12) }) }); n++; } this.salvo = (this.salvo || 0) + CELLS; if (n) what.push('cell');
    if (turn) this.pose(this.way.a); if (plan) plan(was); what.none = !all && !own.length; return what;
  }
  // ---- the turn of the ship: from where it is to where a gun bears, hold while it fires, and slowly back. Small ships need 1 to 3 s, a Sovereign about 6
  pose(q) { const { g } = this, c = this.mid; g.quaternion.copy(q); if (q.w === 1) g.position.set(0, 0, 0); else g.position.copy(c).sub(P.copy(c).applyQuaternion(q)); g.updateMatrixWorld(true); }
  // plans the turn and leaves the ship in its last place, so that the caller can see which guns bear there. step() moves it. Returns the seconds
  face(to, list) {
    const { g, u } = this, main = list.filter((l) => l[0].kind === 'spine' || l[0].kind === 'beam'), from = g.quaternion.clone(), best = new THREE.Quaternion(), q = new THREE.Quaternion(), p = V(), d = V(); let min = Infinity, reach = 0; if (!this.way) this.mid = u.box.getCenter(V()); const c = this.mid; INV.copy(g.matrixWorld).invert();
    for (const l of main.length ? main : list) { const m = l[0].now(), rest = m.mount?.node?.parent; p.copy(m.p).applyMatrix4(INV); if (rest) d.copy(m.of.d).transformDirection(rest.matrixWorld); else d.copy(m.d); d.transformDirection(INV); p.sub(c); D.copy(to).sub(c); const far = Math.max(D.length(), p.length() + u.len * .25), e = p.dot(d), a = q.setFromUnitVectors(p.addScaledVector(d, Math.sqrt(e * e - p.lengthSq() + far * far) - e).normalize(), D.normalize()).angleTo(from); if (a < min) { min = a; best.copy(q); reach = far; } } // the place on the line of the gun that is as far from the middle as the target turns onto the target
    D.copy(to).sub(c).setLength(reach); to.copy(c).add(D);
    return this.go(from, best, min, true);
  }
  go(a, b, ang, on) { const T = Math.max(.8, Math.min(6, .7 + .1 * Math.sqrt(this.u.len)) * Math.min(1.5, Math.max(.5, ang / 1.5))) * (on ? 1 : 1.8); this.way = { a, b, T, on, t0: this.t, jets: this.nozzles(a.clone().invert().multiply(b)) }; if (on) { this.pose(b); this.box = this.u.box.clone().applyMatrix4(this.g.matrix.compose(this.g.position, b, this.g.scale)); } else { this.box = null; this.pose(a); } return T; } // box: what the camera must hold while the ship points away
  // four places on the hull for the gas: bow and stern, one pair starts the turn and the other stops it
  nozzles(q) {
    const w = D.set(q.x, q.y, q.z).multiplyScalar(q.w < 0 ? -1 : 1), f = V().set(0, -w.z, w.y).negate(); if (f.lengthSq() < 1e-6) return []; f.normalize(); // w x (1, 0, 0): the way the bow goes
    if (!this.skin) { const { parts } = this.u, n = parts.reduce((s, p) => s + (p.geo?.attributes.position.count || 0), 0), hop = Math.max(1, Math.ceil(n / 3000)); this.skin = []; INV.copy(this.g.matrixWorld).invert(); for (const p of parts) if (p.geo && p.kind !== 'spin' && p.kind !== 'sweep' && p.kind !== 'open') for (let i = 0, a = p.geo.attributes.position; i < a.count; i += hop) this.skin.push(V().fromBufferAttribute(a, i).applyMatrix4(p.node.matrixWorld).applyMatrix4(INV)); }
    const l = this.u.len * .28, c = this.mid, at = (bow, s) => { let k = -Infinity, r = null; for (const p of this.skin) { if ((p.x - c.x) * bow < l) continue; const e = p.dot(f) * s; if (e > k) { k = e; r = p; } } return r && { p: r, d: f.clone().multiplyScalar(s) }; }; return [[at(1, -1), at(-1, 1)], [at(1, 1), at(-1, -1)]].map((x) => x.filter(Boolean));
  }
  steer() {
    const w = this.way; if (!w) return false; const x = sat((this.t - w.t0) / w.T); this.pose(new THREE.Quaternion().slerpQuaternions(w.a, w.b, x * x * x * (x * (x * 6 - 15) + 10))); if (x < 1) return true; if (!w.on) { this.way = null; this.pose(new THREE.Quaternion()); return true; }
    if (!this.jobs.length) { if (this.later) { const to = this.later; this.later = null; this.at(to); if (this.way.t0 === this.t) this.pose(this.way.a); } else if (this.t > w.t0 + w.T + .4) this.go(w.b.clone(), new THREE.Quaternion(), w.b.angleTo(new THREE.Quaternion()), false); } return true;
  }
  gas() { const w = this.way, { fx, u } = this; if (!w?.jets.length) return; const x = (this.t - w.t0) / w.T, L = u.len; for (const [i, [a, b]] of [[0, .34], [.66, 1]].entries()) { if (x <= a || x >= b) continue; const k = Math.sin((x - a) / (b - a) * Math.PI), l = L * (.03 + .06 * k), s = L * .012; for (const n of w.jets[i]) { P.copy(n.p).applyMatrix4(this.g.matrixWorld); D.copy(n.d).transformDirection(this.g.matrixWorld); fx.line(P.x + D.x * l, P.y + D.y * l, P.z + D.z * l, P.x, P.y, P.z, s * 1.5, s * .25, .5 * k, .58 * k, .7 * k, 0, 1); for (let e = 1; e < 6; e++) fx.puff(P.x + D.x * l * e * .2, P.y + D.y * l * e * .2, P.z + D.z * l * e * .2, s * (.4 + e * .35), .12 * k, .14 * k, .17 * k, 0, 1, e); } } }
  // at once: no shots and the ship as it was
  home() { for (const j of this.jobs) j.m.open(0); this.jobs.length = 0; this.later = this.box = null; if (this.way) { this.way = null; this.pose(new THREE.Quaternion()); } }
  step(h) {
    this.t += h; const { fx, swarm, jobs, t } = this, turning = this.steer(); if (!jobs.length && !turning) { if (this.on) { fx.begin(); fx.end(); swarm.begin(); swarm.end(); this.on = false; } return false; } this.on = true; this.g.updateMatrixWorld(true); fx.begin(); swarm.begin(); this.gas(); const L = this.u.len;
    for (let i = jobs.length - 1; i >= 0; i--) { const j = jobs[i], a = t - j.t0, { m, to } = j; if (a < 0) continue; if (!j.w && !j.said && a >= TURN) { j.said = 1; this.told.push(['load', j.kind]); } if (j.said !== 2 && (j.w || a >= TURN + j.T)) { j.said = 2; this.told.push(['shot', j.kind]); } if (this.u.slits && !j.w && !j.open) { j.open = 1; this.told.push(['open', j.kind]); } if (!this.live(m)) { jobs.splice(i, 1); continue; }
      if (j.w) { const w = j.w, q = eject(fx, m, a, { path: w }), o = q - w.T; if (o > 1.2) { m.open(0); jobs.splice(i, 1); continue; } if (o < 0) { if (w.out(q)) { const s = Math.max(.4, m.r * 1.1); w.at(q, P, D); swarm.put(P, D, i, s); flame(fx, P, D, s, w.burn(q)); } } else fx.strike(to, D.copy(w.e).sub(w.c).normalize().negate(), o, L * .02, i + 1); continue; }
      const end = j.T + TURN, beam = j.kind === 'laser' || j.kind === 'beam', stay = beam ? .9 : .5, k = a < end + stay ? sat(a / TURN) : 1 - sat((a - end - stay) / 1.1); if (k <= 0 && a > end) { if (this.u.slits) { m.open(0); this.told.push(['shut', j.kind]); } jobs.splice(i, 1); continue; } point(m, to, k); if (this.u.slits) m.open(Math.min(1, k * 1.6));
      for (const [n, q] of j.l.entries()) { if (n > 2) break; q.now(); const s = gather(fx, q, a - TURN, { T: j.T + n * .07, seed: j.s * 7 + n + 1, k: 1.3 }); if (s < 0) continue; D.copy(to).sub(q.p).normalize();
        if (!beam) { fx.muzzle(q.p, D, s, q.r * 1.6); fx.slug(q.p, D, s, L * 14, L * 30, Math.max(q.r * .3, .12), 1.6); }
        else if (s < stay) { const f = sat(s * 20) * sat((stay - s) * 6), c = j.kind === 'beam' ? WIDE : LIGHT; E.copy(q.p).addScaledVector(D, L * 30); fx.ray(q.p, E, q.r * .7, c, 1.2 * f); fx.ray(q.p, E, q.r * .24, [2.4, 2.2, 2], 2 * f); fx.glow(q.p, q.r * 2, c, 1.6 * f); } } }
    fx.end(); swarm.end(); return true;
  }
  free() { this.home(); this.fx.dispose(); this.swarm.dispose(); }
}
