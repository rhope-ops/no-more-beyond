// The rock that a site is made of. It reads Works (build.js): the rock has the size of its mass, so it gets smaller while a miner works, until it is gone.
//   const q = new Quarry(stage, ctx, { at, sun, glints, fleet, faction })     q.show(on)     q.step(works, t, clock)     q.kg: what is left. q.at, q.look: where the camera looks
// Simulated: the mass of the rock, which miner works and since when, how it comes and goes. Only drawn: the place of the cut, dust and sparks.
import { THREE, V, clamp, ease, rnd, TAU, stone, rockAt, rockGeo, beam } from './show-sky-kit.js';
import { radius } from './deposit.js';
import { RATE, legAt } from './build.js';
// muzzles of two of the four mining lasers of each ship: Ilmenite (new-exu-mine.js), Core Sample (fleet-uic.js)
const MOUTHS = { exu: [[54, 7.4, 19.6], [54, -7.4, -19.6]], uic: [[52, 10, 13.3], [52, -10, -13.3]] };
const X = V(1, 0, 0), P = V(), N = V(), Q = V(), E = V(), hash = (x) => { x = Math.sin(x * 12.9898) * 43758.5453; return x - Math.floor(x); };
export class Quarry {
  constructor(S, ctx, { at, sun, glints, faction = 'exu', set = 'P', key = 'craft2', seed = 11 }) {
    Object.assign(this, { S, at, faction, glints, kg: 0, body: null, ships: [], look: at.clone() }); const g = this.g = new THREE.Group(); g.position.copy(at); g.visible = false; S.scene.add(g);
    // old cuts: benches that the lasers left. The live cut is hot
    const r = rnd(seed), pits = Array.from({ length: 9 }, () => { const d = V(r() - .5, r() - .5, r() - .5).normalize(); return [d.x * .95, d.y * .95, d.z * .95, .24 + .22 * r(), .10 + .10 * r()]; }); this.shape = rockAt(seed, { lump: .9, pits }); this.mat = stone({ color: '#756a5e', color2: '#3a332d', scale: 9, bump: .85, env: 1 }); this.rock = new THREE.Mesh(rockGeo(this.shape, 1, ctx.small ? 40 : 90), this.mat); Object.assign(this.rock, { own: true, castShadow: true, receiveShadow: true }); g.add(this.rock); this.mat.u.uK.value = 1.7; /* the shape has a radius of 1, and its pattern goes with it */
    this.beams = [0, 1, 2, 3].map(() => { const b = beam('#bfe0ff', .34, { base: .8, grain: .4 }); b.visible = false; S.scene.add(b); return b; }); this.glow = S.add(new THREE.PointLight('#ff9a55', 0, 120, 1.7)); this.sun = sun;
    // the real mining ship of the faction. ctx.ship gives a copy, and the stage gives it back
    this.ready = Promise.all([0, 1].map((i) => S.ship(faction, set, key, V(0, -1e6, 0)).then((q) => { q.g.visible = false; this.ships[i] = q; }, (e) => console.warn('No mining ship to show:', e.message))));
  }
  show(on) { this.g.visible = on; if (!on) { this.glow.intensity = 0; for (const b of this.beams) b.visible = false; for (const q of this.ships) if (q) q.g.visible = false; } }
  // the point where a ray from a direction meets the rock, now
  skin(d, R, out) { return out.copy(d).multiplyScalar(this.shape(d.x, d.y, d.z) * R).add(this.at); }
  step(w, t, clock) {
    const crew = w.craft.filter((c) => c.kind === 'miner' && c.good === 'ore' && c.body), dig = crew.filter((c) => c.state === 'mine'), b = (dig[0] || crew.find((c) => c.state === 'back') || crew[0])?.body; this.kg = 0; if (b) { this.kg = b.kg; for (const c of dig) if (c.body === b) this.kg -= RATE * Math.max(0, t - c.t0); if (this.kg < 1) this.kg = 0; }
    const R = this.kg ? radius({ ...b, kg: this.kg }) : 0; this.rock.visible = R > 0; this.rock.scale.setScalar(Math.max(R, 1e-3)); this.rock.rotation.y = .4; this.R = R; let n = 0, heat = 0; this.glow.intensity = 0;
    crew.slice(0, 9).forEach((c) => { let d = 0; if (c.state === 'mine') d = 0; else if (c.state === 'out') d = c.d * (1 - legAt('miner', c.d, t - c.t0)); else if (c.state === 'back') d = c.d * legAt('miner', c.d, t - c.t0); else return; const q = this.ships[n]; if (d > 6000 || !q || n > 1) return; const k = n++, side = c.id % 2 ? 1 : -1;
      // it stands off on one side, bow to the rock. It backs away before it turns for home
      N.set(side * .94, .1, .34 * side).normalize(); const len = q.len || 90, off = Math.max(R, 9) + len * .5 + 16; P.copy(this.at).addScaledVector(N, off + d); q.g.visible = true; q.g.position.copy(P); q.g.quaternion.setFromUnitVectors(X, E.copy(N).negate()); q.step?.(clock); q.burn?.(d > 1 && d < 5000 ? .5 : 0, clock);
      const on = c.state === 'mine' && R > .3, two = [this.beams[k * 2], this.beams[k * 2 + 1]]; for (const B of two) B.visible = on; if (!on) return; const a = clock * .35 + k * 2, lift = .32 * Math.sin(clock * .21 + k), dir = Q.copy(N).add(E.set(Math.sin(a) * -.3 * N.z, lift, Math.sin(a) * .3 * N.x)).normalize(); dir.applyAxisAngle(V(0, 1, 0), 0); const hit = this.skin(P.copy(dir).applyAxisAngle(Y, -.4), R, V()).sub(this.at).applyAxisAngle(Y, .4).add(this.at), nose = V().copy(q.g.position).addScaledVector(N, -len * .5);
      // two of the four lasers work at a time. They sit on the prongs of the bow and meet at the cut
      q.g.updateMatrixWorld(); two.forEach((B, e) => { B.u.uA.value.set(...(MOUTHS[this.faction] || MOUTHS.exu)[e]).applyMatrix4(q.g.matrixWorld); B.u.uB.value.copy(hit); B.u.uT.value = clock + e; }); heat = 1; this.mat.u.uHot.value.set(...hit.clone().sub(this.at).applyAxisAngle(Y, -.4).divideScalar(R).toArray(), .16); this.glow.position.copy(hit).addScaledVector(N, 5); this.glow.intensity = 1300 * (.85 + .15 * hash(Math.floor(clock * 20)));
      const G = this.glints; G.put(hit.x, hit.y, hit.z, 6, 4.4, 3, 9); // metal and broken stone fly out; the collectors at the bow pull in what is loose
      for (let i = 0; i < 150; i++) { const u = clock * (.25 + .3 * hash(i)) + hash(i * 3.3), x = u - Math.floor(u), h = i + Math.floor(u) * 31, y = hash(h) * TAU, s = (3 + 11 * hash(h + 1)) * Math.sin(x * Math.PI * .72), p = E.copy(hit).lerp(nose, ease(clamp(x * 1.15))), hot = Math.exp(-x * 7); G.put(p.x + Math.cos(y) * s * N.z, p.y + Math.sin(y) * s, p.z - Math.cos(y) * s * N.x, .20 + 2.4 * hot, .17 + 1.1 * hot, .14 + .3 * hot, .35 + .9 * hash(h + 2)); } });
    for (let i = n; i < 2; i++) { if (this.ships[i]) this.ships[i].g.visible = false; this.beams[i * 2].visible = this.beams[i * 2 + 1].visible = false; } this.mat.u.uHeat.value = heat; 
  }
}
const Y = V(0, 1, 0);
