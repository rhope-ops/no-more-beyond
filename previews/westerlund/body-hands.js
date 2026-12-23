// Your own arms in first person: the arms and gloves of a figure (body-<fleet>.js), fixed to the camera. Only the arms are drawn, so the camera is never inside a helmet.
//   const g = await ownArms(fleet, { r: { p, d, n }, l: { p, d, n }, grip })      a group; put it on the camera or on the tool
// The space of the group is the space of a camera: x to the right, y up, -z ahead. p: the palm, d: the way the fingers point, n: the way the palm looks
import { THREE } from './stage.js';
import { Crew, figure, WHO } from './body.js';
import { B, NB, stand, add, sub, mul, unit } from './body-move.js';
const KEEP = /^(uarm|elH|farm|hand|[timrl][12])[RL]$/, HIDE = Object.keys(B).filter((n) => !KEEP.test(n));
export async function ownArms(fleet, o) {
  const fig = await figure(fleet, o.name || WHO[fleet]), S = fig.spec, g = new THREE.Group(), c = new Crew(g, fig, 1, { levels: 'n', clips: ['stand'], look: o.look }), W = ([x, y, z]) => [-z, y, x], turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), at = new THREE.Vector3(); // figure +x goes to camera -z
  // the shoulders: behind and below the hands, so that both arms reach with bent elbows
  const mid = W(mul(add(o.r.p, o.l.p), .5)), sh = o.shoulder ? W(o.shoulder) : add(mid, [-.36, -.13, -.02]), off = sub([S.sh[0], S.sh[1], 0], sh); at.set(...[-off[2], -off[1], off[0]]);
  g.pose = (grip = o.grip ?? .8, move = [0, 0, 0]) => { const q = stand(0, S); q.hand = [o.r, o.l].map((h, i) => { const s = i ? -1 : 1, d = unit(W(h.d)); return { p: add(add(add(W(h.p), off), mul(d, -.085)), W(move)), d, n: unit(W(h.n)), out: h.out ? W(h.out) : [-.15, -.85, .55 * s], grip: h.grip ?? grip, oppose: h.oppose }; }); c.begin(); c.put(at, turn, q, { level: 0 }); for (const n of HIDE) { const k = B[n] * 12, side = n.endsWith('L') ? 'L' : 'R', p = fig.rig.P[B['uarm' + side]]; for (let a = 0; a < 3; a++) { c.data[k + a * 4] = c.data[k + a * 4 + 1] = c.data[k + a * 4 + 2] = 0; c.data[k + a * 4 + 3] = p[a]; } } c.end(); };
  g.pose(); g.crew = c; g.dispose = () => c.dispose(); return g;
}
