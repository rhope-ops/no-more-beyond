// People and robots in the films: the figures of body.js, with a rifle that lies in the hands, and feet that go as far as the figure goes.
//   const men = await people(f, 'exu', 'suit', 4, { gun: true })     f: a film with scene, cam and trash
//   men.begin(); men.put(x, y, z, yaw, o); men.end()                 x, y, z: where the soles stand. yaw: 0 looks to +x
//   o.go: 0 stands, 1 walks or runs. o.gait: 'walk' (magnet boots), 'run' or 'drift' (no weight, legs together). o.way: metres walked so far. o.aim: a point of the world for the rifle. o.low: metres down on the knees. o.lie: a turn of the whole body (quaternion). o.lamp: 0 to 1. o.pose: a complete pose
//   after each put: men.lamp (place of the head lamp), men.gun.p and men.gun.d (the opening of the barrel and its way)
import { THREE } from './stage.js';
import { Crew, figure } from './body.js';
import { stand, run, float, magnetWalk, work, blend, MAG, RUN } from './body-move.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), X = V(1, 0, 0), A = V(), B = V(), C = V(), Q = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), M0 = new THREE.Matrix4(), ONE = V(1, 1, 1);
export class People {
  constructor(f, fig, n, o = {}) { this.f = f; this.fig = fig; this.S = fig.spec; this.o = o; const clips = []; this.c = new Crew(f.scene, fig, n, { clips: [...clips, 'stand'], levels: o.levels || 'nmf', look: o.look }); this.n = 0; this.lamp = V(); this.gun = { p: V(), d: V() }; if (o.gun) { this.arms = new Crew(f.scene, o.gun, n, { clips: ['stand'], levels: o.levels || 'nmf' }); this.nose = o.gun.lamps.nose; } const l = Object.values(fig.lamps || {})[0]; this.lp = l ? V(...l.p) : V(.1, 1.7, 0); f.trash.push(this); }
  begin() { this.c.begin(); if (this.f.cam) this.c.level(this.f.cam, this.o.px || 560); if (this.arms) { this.arms.begin(); if (this.f.cam) this.arms.level(this.f.cam, this.o.px || 560); } this.n = 0; return this; }
  put(x, y, z, yaw, o = {}) { const { S } = this, t = this.f.t || 0, go = o.go || 0, i = this.n, gait = o.gait || 'run', G = gait === 'run' ? RUN : MAG, ph = (o.way || 0) / G.way(); A.set(x, y, z); Q.setFromAxisAngle(Y, yaw); if (o.lie) Q.multiply(o.lie); let q = o.pose || stand((t * .16 + i * .37) % 1, S);
    let d = null; const grip = [.27, S.chest + .12, .1]; if (this.arms && !o.free) { if (o.aim) { B.copy(o.aim).sub(C.fromArray(grip).applyQuaternion(Q).add(A)).applyQuaternion(Q1.copy(Q).invert()).normalize(); d = [B.x, B.y, B.z]; } else d = [.82, -.5, -.3]; const w = work((t * .2 + i * .31) % 1, S, { p: grip, d }); if (o.aim) q = { ...w, look: [Math.atan2(-d[2], d[0]) * .7, -Math.asin(d[1]) * .6] }; else q = { ...q, hand: w.hand }; }
    if (gait === 'drift') { const g = float((t * .11 + i * .37) % 1, S); if (d) g.hand = q.hand.map((h) => ({ ...h, p: [h.p[0] + g.hip[0] - q.hip[0], h.p[1] + g.hip[1] - q.hip[1], h.p[2] + g.hip[2] - q.hip[2]] })); q = blend(q, g, Math.min(1, go)); } else if (go > .01) { const g = (gait === 'run' ? run : magnetWalk)(ph - Math.floor(ph), S), b = blend(q, g, Math.min(1, go * 1.4)); if (d) b.hand = q.hand.map((h) => ({ ...h, p: [h.p[0] + b.hip[0] - q.hip[0], h.p[1] + b.hip[1] - q.hip[1], h.p[2] + b.hip[2] - q.hip[2]] })); q = b; }
    if (o.low) q = { ...q, hip: [q.hip[0] - o.low * .2, q.hip[1] - o.low, q.hip[2]], hand: q.hand.map((h) => ({ ...h, p: [h.p[0], h.p[1] - o.low, h.p[2]] })) };
    if (!this.c.put(A, Q, q, { tint: o.tint, dirt: o.dirt })) return false;
    if (this.arms && !o.free) { this.arms.put(A, Q, q); const R = this.arms.fig.rig, { bone, p, d: w } = this.nose; this.gun.p.set(...R.world(bone, p)); this.gun.d.set(...R.world(bone, [p[0] + w[0], p[1] + w[1], p[2] + w[2]])).sub(this.gun.p).applyQuaternion(Q).normalize(); this.gun.p.applyQuaternion(Q).add(A); }
    this.lamp.copy(this.lp); this.lamp.y -= (S.hip - q.hip[1]); this.lamp.x += q.hip[0]; this.lamp.applyQuaternion(Q).add(A); this.n++; return true; }
  end() { this.c.end(); this.arms?.end(); }
  dispose() { this.c.dispose(); this.arms?.dispose(); }
}
// o.gun: with the rifle of this fleet (body-suit.js)
export async function people(f, fleet, name, n, o = {}) { const [a, gun] = await Promise.all([figure(fleet, name), o.gun ? figure(fleet, 'rifle') : null]); return new People(f, a, n, { ...o, gun }); }
