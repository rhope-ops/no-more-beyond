// The ship in view fires its own weapons at a point that the person clicks. Every shot starts at a real mouth (mouths.js) and every load runs together there (fx-gather.js).
//   const own = new OwnFire(scene, group);       group: a ship from assemble()
//   own.pick(ray)                                the point for a click: beside the ship where the person clicks, or in front of it for a click on the hull
//   own.at(point)                                the order. Returns what fires, for example ['rail', 'cell'], or [] when no weapon can point there
//   own.step(seconds)                            after the step of the ship, before the picture. Returns false when all is over
//   own.free()
// Pools have a fixed size: 900 streaks, 360 soft sprites and 12 missiles. That is at most 3 draw calls, and none while nothing fires
import { THREE } from './stage.js';
import { mouths, guns, next, bear, point, path } from './mouths.js';
import { gather, eject } from './fx-gather.js';
import { Fx, Swarm, flame } from './show-weapons-kit.js';
const V = () => new THREE.Vector3(), P = V(), D = V(), C = V(), E = V(), INV = new THREE.Matrix4(), sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const TURN = .9, LOAD = { rail: 1.1, spine: 1.8, laser: .8, beam: 1.6 }, MOST = { rail: 4, laser: 3, spine: 1, beam: 1 }, CELLS = 8, LIGHT = [1.3, 1.05, .8], WIDE = [.7, .95, 1.5];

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
    for (const kind of ['rail', 'laser', 'spine', 'beam']) { let n = 0; for (const l of guns(g, kind)) { if (n >= MOST[kind]) break; const m = l[0]; if (m.kind !== kind || !this.live(m) || jobs.some((j) => j.l === l)) continue; m.now(); if (bear(m, to).over > .03) continue; jobs.push({ kind, l, m, to: to.clone(), t0: t0 + doors + n * .22, T: LOAD[kind], s: n }); n++; } if (n) what.push(kind); }
    const all = mouths(g, 'cell').length + mouths(g, 'tube').length, S = E.set(0, 1, 0); let n = 0; for (let i = 0; i < Math.min(CELLS * 3, all) && n < CELLS && jobs.filter((j) => j.w).length < 12; i++) { const m = next(g, 'cells', i + (this.salvo || 0)); if (!m || !this.live(m) || jobs.some((j) => j.w && j.m === m)) continue; const v = Math.max(120, this.u.len * 1.1); jobs.push({ kind: 'cell', m, to: to.clone(), t0: t0 + doors + .3 + n * .16, w: path(m, to, v, { side: S.clone().applyAxisAngle(m.d, n * 2.4).multiplyScalar(this.u.len * .12) }) }); n++; } this.salvo = (this.salvo || 0) + CELLS; if (n) what.push('cell');
    return what;
  }
  step(h) {
    this.t += h; const { fx, swarm, jobs, t } = this; if (!jobs.length) { if (this.on) { fx.begin(); fx.end(); swarm.begin(); swarm.end(); this.on = false; } return false; } this.on = true; this.g.updateMatrixWorld(true); fx.begin(); swarm.begin(); const L = this.u.len;
    for (let i = jobs.length - 1; i >= 0; i--) { const j = jobs[i], a = t - j.t0, { m, to } = j; if (a < 0) continue; if (!j.w && !j.said && a >= TURN) { j.said = 1; this.told.push(['load', j.kind]); } if (j.said !== 2 && (j.w || a >= TURN + j.T)) { j.said = 2; this.told.push(['shot', j.kind]); } if (this.u.slits && !j.w && !j.open) { j.open = 1; this.told.push(['open', j.kind]); } if (!this.live(m)) { jobs.splice(i, 1); continue; }
      if (j.w) { const w = j.w, q = eject(fx, m, a, { path: w }), o = q - w.T; if (o > 1.2) { m.open(0); jobs.splice(i, 1); continue; } if (o < 0) { if (w.out(q)) { const s = Math.max(.4, m.r * 1.1); w.at(q, P, D); swarm.put(P, D, i, s); flame(fx, P, D, s, w.burn(q)); } } else fx.strike(to, D.copy(w.e).sub(w.c).normalize().negate(), o, L * .02, i + 1); continue; }
      const end = j.T + TURN, beam = j.kind === 'laser' || j.kind === 'beam', stay = beam ? .9 : .5, k = a < end + stay ? sat(a / TURN) : 1 - sat((a - end - stay) / 1.1); if (k <= 0 && a > end) { if (this.u.slits) { m.open(0); this.told.push(['shut', j.kind]); } jobs.splice(i, 1); continue; } point(m, to, k); if (this.u.slits) m.open(Math.min(1, k * 1.6));
      for (const [n, q] of j.l.entries()) { if (n > 2) break; q.now(); const s = gather(fx, q, a - TURN, { T: j.T + n * .07, seed: j.s * 7 + n + 1, k: 1.3 }); if (s < 0) continue; D.copy(to).sub(q.p).normalize();
        if (!beam) { fx.muzzle(q.p, D, s, q.r * 1.6); fx.slug(q.p, D, s, L * 14, L * 30, Math.max(q.r * .3, .12), 1.6); }
        else if (s < stay) { const f = sat(s * 20) * sat((stay - s) * 6), c = j.kind === 'beam' ? WIDE : LIGHT; E.copy(q.p).addScaledVector(D, L * 30); fx.ray(q.p, E, q.r * .7, c, 1.2 * f); fx.ray(q.p, E, q.r * .24, [2.4, 2.2, 2], 2 * f); fx.glow(q.p, q.r * 2, c, 1.6 * f); } } }
    fx.end(); swarm.end(); return true;
  }
  free() { for (const j of this.jobs) j.m.open(0); this.jobs.length = 0; this.fx.dispose(); this.swarm.dispose(); }
}
