// The orders of a turn, drawn in the space of the long fight: the cone where the enemy can be, the way of the own ship, and the free point with its height. Used by far-fight.js, on top of far-stage.js. It changes nothing in the fight.
import { THREE } from './stage.js';
const N = 40, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export class Signs {
  constructor(space) {
    this.s = space; this.G = new THREE.Group(); this.G.renderOrder = 5; space.film.scene.add(this.G); const see = (opacity, more = {}) => ({ transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false, ...more });
    this.skin = new THREE.MeshBasicMaterial(see(.1, { color: '#ff7a68', side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.rim = new THREE.LineBasicMaterial(see(.55, { color: '#ff9c8c' })); this.disc = new THREE.LineBasicMaterial(see(.4, { color: '#a9d8b4' })); this.base = [0, 0, 0]; this.cones = [];
  }
  clear() { for (const m of [...this.G.children]) { this.G.remove(m); m.geometry.dispose(); } this.cones = []; this.s.dirty = true; }
  // l: from coneOf() of far-desk.js. The skin is the space that all balls fill, with a rim at each half turn and a round end
  cone(l, turn = 60) {
    this.cones.push(l); const o = l[0].p, z = l.at(-1), ax = new THREE.Vector3(...sub(z.p, o)); if (ax.length() < z.r * .2) { const eye = this.s.stage.here(0); ax.set(...sub(o, eye)); } /* he stands still: the cone opens along the line of sight */ ax.normalize();
    const u = new THREE.Vector3(Math.abs(ax.y) > .9 ? 1 : 0, Math.abs(ax.y) > .9 ? 0 : 1, 0).cross(ax).normalize(), v = ax.clone().cross(u), rows = l.map((q) => [sub(q.p, o), q.r, 0]); for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; rows.push([sub(z.p, o), z.r * Math.cos(a), z.r * Math.sin(a)]); }
    const pos = [], idx = [], at = ([p, r, f], j) => { const a = j / N * 2 * Math.PI, c = Math.cos(a) * r, s = Math.sin(a) * r; return [p[0] + ax.x * f + u.x * c + v.x * s, p[1] + ax.y * f + u.y * c + v.y * s, p[2] + ax.z * f + u.z * c + v.z * s]; };
    rows.forEach((q, i) => { for (let j = 0; j < N; j++) { pos.push(...at(q, j)); if (i) { const a = (i - 1) * N + j, b = (i - 1) * N + (j + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); } } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.add(new THREE.Mesh(g, this.skin), o);
    l.forEach((q, i) => { if (!i || q.t % (turn / 2) && q !== z) return; this.add(new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: N }, (_, j) => at(rows[i], j)).flat(), 3)), this.rim), o); });
  }
  // a flat ring of r metres round a place: the height of the free point is read from it
  ring(p, r) { const l = []; for (let j = 0; j < 72; j++) l.push(Math.cos(j / 36 * Math.PI) * r, 0, Math.sin(j / 36 * Math.PI) * r); this.add(new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3)), this.disc), p); }
  add(m, at) { m.at = at; m.frustumCulled = false; m.renderOrder = 5; this.G.add(m); this.s.dirty = true; }
  // the picture moves (far-stage.js), so each sign gets its place again in each picture
  place() { const O = this.s.stage.O; for (const m of this.G.children) m.position.set(...sub(m.at, O)); }
}
