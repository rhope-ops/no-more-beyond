// Draws what is near and streams past: dust, rocks and the moon (lock-near.js has the numbers and says why)
//   const n = new Near(scene, { few })   n.draw(fx, { c: the own ship, L: its length, v: its speed, t: seconds of the fight, rate, eye, aim: the target }) once for each picture   n.dispose()
import { THREE, V, boulder } from './duel-fx.js'; import { MOON, NEAR, rnd, shows, wrap } from './lock-near.js';
export class Near {
  constructor(scene, { few = false } = {}) {
    this.k = few ? .5 : 1; this.run = [0, 0, 0]; this.lag = [0, 0, 0]; this.t = null; const R = NEAR.rocks, each = Math.ceil(R.n * this.k / R.shapes); this.l = []; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion();
    for (let s = 0; s < R.shapes; s++) { const b = boulder(311 + s * 97, 1, .3), m = new THREE.InstancedMesh(b.geometry, b.material, each); m.frustumCulled = m.castShadow = m.receiveShadow = false; m.userData.mine = true; scene.add(m); this.l.push({ m, at: Array.from({ length: each }, (_, i) => { const j = 7000 + s * 500 + i * 7; return { j, r: R.r[0] + (R.r[1] - R.r[0]) * rnd(j + 3) ** 2.4, axis: V(rnd(j + 4) - .5, rnd(j + 5) - .5, rnd(j + 6) - .5).normalize(), spin: .1 + .5 * rnd(j + 7) }; }) }); }
    this.moon = boulder(4021, MOON.far * Math.sin(MOON.half * Math.PI / 180), .8); this.moon.castShadow = this.moon.receiveShadow = false; this.moon.frustumCulled = false; this.moon.userData.mine = true; scene.add(this.moon);
  }
  draw(fx, { c, L, v, t, rate = 1, eye, aim, burn = 0 /* the main drive burns: longer streaks, not more of them */ }) {
    const dt = this.t == null ? 0 : Math.max(0, Math.min(.1, t - this.t)); this.t = t; for (let j = 0; j < 3; j++) { this.run[j] += v[j] * NEAR.extra * dt; this.lag[j] += v[j] * (NEAR.pass - 1) * dt; } const { run, lag } = this;
    for (const [n, D] of NEAR.dust.entries()) { const q = D.q * NEAR.pass * Math.max(.3, rate) * (1 + burn); for (let i = 0; i < D.n * this.k; i++) { const j = n * 1000 + i * 3, x = wrap(j, D.box, c[0], lag[0]), y = wrap(j + 1, D.box, c[1], lag[1]), z = wrap(j + 2, D.box, c[2], lag[2]), g = D.k * (.45 + rnd(j + 900)); fx.line(x, y, z, x - v[0] * q, y - v[1] * q, z - v[2] * q, D.w, D.w, .52 * g, .55 * g, .62 * g); } }
    const { box } = NEAR.rocks; for (const { m, at } of this.l) { at.forEach((q, i) => { const p = [0, 1, 2].map((j) => wrap(q.j + j, box, c[j], run[j])), s = q.r * shows(p, q.r, { c, L, eye, aim, box }); this.M.compose(V(...p), this.Q.setFromAxisAngle(q.axis, q.spin * t), V(s, s, s)); m.setMatrixAt(i, this.M); }); m.instanceMatrix.needsUpdate = true; }
    if (eye) this.moon.position.set(...eye.map((x, j) => x + MOON.to[j] * MOON.far));
  }
  dispose() { for (const o of [...this.l.map((q) => q.m), this.moon]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); o.dispose?.(); } }
}
