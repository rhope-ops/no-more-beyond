// People at work in one room of the ship hub: who stands at which post, what the hands do, the walk from post to post, and in and out through the door. The figures are those of body.js.
//   const P = new Staff(group, room, { weight })     await P.set(list)   list: persons of hub-data.js who are here. Who is new comes through the door, who is gone leaves through it
//   P.step(dt)   P.heads -> [{ id, p: Vector3 in the space of the group }]   P.dispose()
// Each person has an own seed for the pace, the order of the tasks and the size, so nobody moves in step
import * as THREE from 'three';
import { figure, Crew } from './body.js';
import { HUMAN, stand, float, work, magnetWalk, MAG, blend, smooth, unit, clamp, turnZ } from './body-move.js';
const { sin, cos, PI, floor, hypot, atan2, abs } = Math, TAU = PI * 2;
export const MOST = 24; // people in one picture
const rng = (s) => { s = (s >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---------- ways of work. t: seconds of this task, r: numbers of this person (0 to 1). Each gives a pose of body-move.js. The feet hold on magnet soles; without weight the knees are soft and a free arm floats
const base = (t, r, w) => { const q = stand(t * (.09 + .04 * r[0]) + r[1]); if (w === 'none') { q.hip = [q.hip[0] - .02, q.hip[1] - .045, q.hip[2]]; q.bend = [q.bend[0], q.bend[1] + .07, q.bend[2]]; } return q; };
const drift = (s, t, r) => ({ p: [.27 + .02 * sin(t * .7 + r[2] * 6), 1.13 + .025 * sin(t * .5 + s), s * .27], out: [-.45, -.55, .75 * s], d: unit([.72, .05, -.28 * s]), n: unit([.1, -.75, -.6 * s]), grip: .34 });
// a value that stays, then goes on to the next: hands do not swing like a pendulum
const hop = (t, sec, seed) => { const x = t / sec, a = floor(x), v = (k) => { const q = sin(k * 91.7 + seed * 57.3) * 43758.5; return q - floor(q); }; return v(a) + (v(a + 1) - v(a)) * smooth(.72, 1, x - a); };
export const DO = {
  desk(t, r, w) { const q = base(t, r, w), u = [hop(t, 1.3 + r[0], r[1]), hop(t + 4, 1.7 + r[2], r[3])], up = hop(t, 6 + 3 * r[0], r[2]); q.hip = [.0, q.hip[1], q.hip[2]]; q.bend = [(u[0] - .5) * .1, .17, 0]; q.look = [(up - .5) * .7, .1 + .34 * (1 - up)]; q.hand = [1, -1].map((s, i) => ({ p: [.42 + .09 * u[i], 1.115 + .018 * abs(sin(t * 5.1 + i * 2)) * (u[i] > .4 ? 1 : 0), s * (.13 + .13 * u[1 - i])], out: [-.35, -.8, .5 * s], d: unit([1, -.22, -.16 * s]), n: [0, -1, 0], grip: .22, point: i === 0 && u[0] > .5 })); if (r[3] > .55 && up > .6) q.hand[1] = { p: [.37, 1.0, -.3], out: [-.4, -.8, -.5], d: unit([.8, -.5, .3]), n: [0, -1, 0], grip: .8 }; return q; },
  wheel(t, r, w, o = {}) { const q = base(t, r, w), T = 3.2 + r[0], x = (t % T) / T, turn = x < .62 ? smooth(0, .62, x) : 1 - smooth(.7, .98, x), a = -.7 + 1.5 * turn, R = o.r || .22, y = o.y || 1.15, rest = floor(t / T) % 4 === 3; q.turn = [(turn - .5) * .16, .08, 0]; q.bend = [(turn - .5) * .22, .14, (turn - .5) * .1]; q.look = [rest ? .5 : 0, rest ? -.25 : .28]; q.hand = [1, -1].map((s) => { const b = (rest ? -.7 : a) + (s > 0 ? 0 : PI); return { p: [.36, y + R * sin(b), R * cos(b)], out: [-.3, -.75, .65 * s], d: unit([.75, .5 * cos(b), -.5 * sin(b)]), n: unit([.5, -.4, -.5 * s]), grip: .86 }; }); return q; },
  tool(t, r, w, o = {}) { const k = hop(t, 5 + 3 * r[0], r[1]), q = work(t * .12 + r[2], HUMAN, { p: [.33 + .05 * k, 1.12 + .22 * k, .05 + .1 * (r[3] - .5)], d: o.d || [1, .1 - .35 * k, 0] }); if (w === 'none') q.hip = [q.hip[0], q.hip[1] - .03, q.hip[2]]; return q; },
  slate(t, r, w) { const q = base(t, r, w), up = hop(t, 4 + 3 * r[1], r[0]), tap = hop(t, .9, r[2]); q.look = [(up > .55 ? 1 : 0) * (r[3] - .3) * .8, up > .55 ? -.18 : .42]; q.bend = [.05 * (up - .5), .1, 0]; q.hand = [up > .55 && w === 'none' ? drift(1, t, r) : { p: [.36 + .03 * tap, 1.2 + .05 * tap, .06 - .08 * tap], out: [-.3, -.8, .6], d: unit([.75, -.1, -.65]), n: [0, -1, 0], grip: .5, point: true }, { p: [.31, 1.13, -.12], out: [-.4, -.85, -.35], d: unit([.8, .1, .5]), n: unit([0, 1, .15]), grip: .45 }]; q.slate = 1; return q; },
  strap(t, r, w) { const q = base(t, r, w), T = 2.6 + r[0], x = (t % T) / T, pull = smooth(.05, .45, x) - smooth(.6, .95, x), hold = hop(t, 9, r[1]) > .75; q.bend = [.12 * (pull - .5), .16 + .12 * pull, 0]; q.hip = [-.03 - .05 * pull, q.hip[1] - .03, 0]; q.look = [0, .25]; q.hand = [{ p: [.4 - .16 * pull, 1.32 - .3 * (hold ? 0 : pull), .06], out: [-.4, -.6, .7], d: unit([.8, .3, -.2]), n: unit([0, -.3, -1]), grip: .9 }, { p: [.44, 1.36, -.05], out: [-.3, -.7, -.6], d: unit([.8, .45, .2]), n: unit([.1, -.2, 1]), grip: .85 }]; return q; },
  // at a bench: both hands low and near, small moves, the head down
  bench(t, r, w) { const q = base(t, r, w), u = hop(t, 2.2 + r[0], r[1]), v = hop(t + 3, 1.6 + r[2], r[3]), up = hop(t, 9, r[2]) > .8; q.bend = [(u - .5) * .08, .24, 0]; q.look = [(u - .5) * .2, up ? -.1 : .5]; q.hand = [1, -1].map((s, i) => ({ p: [.4 + .05 * (i ? u : v), 1.03 + .05 * (i ? v : u), s * (.07 + .08 * (i ? v : u))], out: [-.3, -.85, .5 * s], d: unit([.9, -.3, -.35 * s]), n: unit([0, -1, -.3 * s]), grip: .55 })); return q; },
  // both arms in the gloves of a closed box
  glove(t, r, w) { const q = base(t, r, w), u = hop(t, 2.8 + r[0], r[1]), v = hop(t + 2, 2.1, r[3]); q.bend = [(u - .5) * .06, .16, 0]; q.look = [0, .3]; q.hand = [1, -1].map((s, i) => ({ p: [.54 + .06 * (i ? u : v), 1.24 + .06 * ((i ? v : u) - .5), s * (.2 - .06 * u)], out: [-.1, -.8, .7 * s], d: unit([1, .05, -.35 * s]), n: unit([0, -1, -.2 * s]), grip: .5 })); return q; },
  // hands on the edge of a table, a look over it
  table(t, r, w) { const q = base(t, r, w), u = hop(t, 5 + 3 * r[0], r[1]); q.bend = [(u - .5) * .2, .3, 0]; q.look = [(u - .5) * .9, .25]; q.hand = [1, -1].map((s) => ({ p: s > 0 && u > .6 ? [.5, 1.02, .02] : [.38, .95, s * .3], out: [-.5, -.5, .8 * s], d: unit([.9, -.3, -.2 * s]), n: [0, -1, 0], grip: .15, point: s > 0 && u > .6 })); return q; },
  // in a couch. The hip lies on the pad, the belts hold
  sit(t, r) { const u = [hop(t, 1.8 + r[0], r[1]), hop(t + 5, 2.4 + r[2], r[3])], up = hop(t, 7, r[2]), b = sin(t * .9 + r[0] * 6) * .006; return { hip: [0, .6, 0], turn: [0, -.12, 0], bend: [0, .06 + b, 0], look: [(up - .5) * .6, .02 + .2 * (1 - up)], foot: [1, -1].map((s) => ({ p: [.52, .02, s * .13], yaw: .1, peel: 0, out: [.6, 1, .1 * s] })), hand: [1, -1].map((s, i) => ({ p: [.5 + .06 * u[i], .98, s * (.16 + .12 * u[1 - i])], out: [-.3, -.8, .5 * s], d: unit([1, -.15, -.15 * s]), n: [0, -1, 0], grip: .25 })) }; },
  // asleep on the back, the head to -x. o.y: height of the mattress
  lie(t, r, w, o = {}) { const y = (o.y || .7) + .13, b = sin(t * 1.4 + r[0] * 6) * .004; return { hip: [0, y, 0], turn: [0, -PI / 2, 0], bend: [0, .04, 0], look: [(r[1] - .5) * .5, .12], foot: [1, -1].map((s) => ({ p: [.93, y + .1, s * .1], r: turnZ(PI / 2 - .5), free: 1, out: [.1, 1, .1 * s] })), hand: [1, -1].map((s) => ({ p: [-.2 + .03 * s, y + .17 + b, s * .06], out: [0, -.2, 1 * s], d: unit([.5, .05, -.8 * s]), n: [0, -1, 0], grip: .3 })) }; },
  look(t, r, w) { const q = base(t, r, w); if (w === 'none') q.hand = [1, -1].map((s) => drift(s, t, r)); q.look = [(hop(t, 3 + 2 * r[0], r[1]) - .5) * 1.1, .05]; return q; },
};

// ---------- who looks how. The kind chooses the body; a xenohuman is taller and wears the same cloth, a cybernetic human has no hair and a dark coverall (inside the ship nobody wears a pressure suit); people of the same kind differ by face, size and cloth
const SKIN = ['a', 'b', 'c', 'd'], BODY = { person: (h) => ['crew', SKIN[h % 4], .95 + (h % 11) * .01], xeno: (h) => ['crew', SKIN[(h >>> 3) % 4], 1.09 + (h % 5) * .01], cyborg: (h) => ['crew', 'd', 1.02 + (h % 5) * .008], machine: () => ['gfd', 'steward', 1], body: () => ['cng', 'member', 1], tissue: () => ['mma', 'reacher', 1] };
const CLOTH = { command: [.135, .140, .153], helm: [.135, .140, .153], gunnery: [.153, .090, .068], engineering: [.180, .122, .041], control: [.180, .122, .041], sensors: [.072, .122, .162], medical: [.198, .203, .194], marines: [.090, .104, .081], deck: [.077, .108, .149] };
const hashOf = (id) => { let h = 7; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return (h ^ (h >>> 13)) >>> 0; };

// the body of a person: [file, name, size]
export const bodyOf = (p) => (BODY[p.kind] || BODY.person)(hashOf(p.id));
// loads the bodies of these people before somebody looks at them
export const bodiesFor = (people) => Promise.all([...new Map(people.map((p) => (BODY[p.kind] || BODY.person)(hashOf(p.id))).map((b) => [`${b[0]}/${b[1]}`, b])).values()].map((b) => figure(b[0], b[1])));

export class Staff {
  constructor(group, room, { weight = 'none' } = {}) { Object.assign(this, { group, room, weight, all: new Map(), crews: new Map(), heads: [], job: 0 }); this.Q = new THREE.Quaternion(); this.V = new THREE.Vector3(); this.Y = new THREE.Vector3(0, 1, 0); this.M = new THREE.Matrix4(); this.S = new THREE.Vector3(1, 1, 1);
    const g = new THREE.BoxGeometry(.21, .012, .3), f = new THREE.PlaneGeometry(.18, .26).rotateX(-PI / 2).translate(0, .0065, 0); this.slates = [new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#1b1e20', roughness: .5, metalness: .4 }), MOST), new THREE.InstancedMesh(f, new THREE.MeshBasicMaterial({ color: '#3d6470' }), MOST)]; for (const s of this.slates) { s.frustumCulled = false; s.count = 0; group.add(s); } }
  door() { const { L, door } = this.room; return [door.x * (L / 2 + .75), door.z]; }
  // the posts that are free, nearest first is not wanted: by chance of this person
  post(q) { const used = new Set([...this.all.values()].filter((x) => x !== q && !x.leave).map((x) => x.post)), free = this.room.posts.map((_, i) => i).filter((i) => !used.has(i) && i !== q.post && !(this.room.posts[i].do === 'lie' && q.who.kind === 'machine')); // a robot does not sleep
    if (!free.length) return q.post ?? -1; const first = q.post == null && !used.has(0) && 0; return first === 0 ? 0 : free[floor(q.r() * free.length)]; }
  spot(i, q) { const p = this.room.posts[i]; if (p) return p; const n = q.h % 7; return { p: [-this.room.L / 2 + 1.2 + n * (this.room.L - 2.4) / 6, this.room.aisle + .45], yaw: (q.h % 13) / 13 * TAU, do: 'look' }; } // more people than posts: they wait in the aisle
  async set(list, { quiet = false } = {}) {
    const job = ++this.job, want = list.slice(0, MOST), kinds = new Map(); for (const p of want) { const b = (BODY[p.kind] || BODY.person)(hashOf(p.id)); kinds.set(`${b[0]}/${b[1]}`, b); }
    const figs = await Promise.all([...kinds].filter(([k]) => !this.crews.has(k)).map(async ([k, b]) => [k, await figure(b[0], b[1])])); if (job !== this.job || this.gone) return; for (const [k, f] of figs) if (!this.crews.has(k)) { const c = new Crew(this.group, f, MOST, { levels: 'mf', clips: [] }); c.mat.envMapIntensity = .45; /* a room has less sky than space */ this.crews.set(k, c); }
    const ids = new Set(want.map((p) => p.id)); for (const [id, q] of this.all) if (!ids.has(id) && !q.leave) { q.leave = true; this.go(q, this.door()); }
    for (const p of want) { let q = this.all.get(p.id); if (q && !q.leave) { q.who = p; continue; } const h = hashOf(p.id), r = rng(h + 11), b = (BODY[p.kind] || BODY.person)(h); q = { who: p, h, r, n: [r(), r(), r(), r()], b, key: `${b[0]}/${b[1]}`, t: r() * 20, ph: r(), post: null, yaw: 0, k: 1, path: null }; q.post = this.post(q); const s = this.spot(q.post, q); if (quiet || !this.ready) { q.at = [...s.p]; q.yaw = s.yaw; } else { q.at = this.door(); q.yaw = this.room.door.x > 0 ? PI : 0; } this.all.set(p.id, q); this.rest(q); if (!quiet && this.ready) this.go(q, s.p, s.yaw); }
    this.ready = true; }
  rest(q) { const slow = 1 + clamp((55 - (q.who.mood ?? 60)) / 60) * .6; q.left = (9 + q.r() * 22) * slow; q.slow = slow; }
  go(q, to, yaw = null) { const a = this.room.aisle, P = [[...q.at]]; if (abs(q.at[1] - a) > .3 && hypot(q.at[0] - to[0], q.at[1] - to[1]) > 1) P.push([q.at[0] + (to[0] - q.at[0]) * .12, a]); if (abs(to[1] - a) > .3 && P.length > 1 || abs(to[1] - a) > .3 && abs(q.at[0] - to[0]) > 1) P.push([to[0] + (q.at[0] - to[0]) * .08, a]); P.push([...to]); q.path = P; q.leg = 1; q.end = yaw; }
  // the eye comes back to this room: whoever is here stands at work already
  open(list) { this.all.clear(); this.ready = false; return this.set(list, { quiet: true }); }
  step(dt, warm = false) {
    dt = Math.min(dt, .1); for (const c of this.crews.values()) c.begin(); this.heads.length = 0; let ns = 0; const w = this.weight;
    for (const [id, q] of this.all) {
      q.t += dt / q.slow; let speed = 0;
      if (q.path) { const p = q.path[q.leg], dx = p[0] - q.at[0], dz = p[1] - q.at[1], d = hypot(dx, dz), v = (MAG.way() / MAG.sec) * 1.5 / q.slow; const want = atan2(-dz, dx); let da = ((want - q.yaw + PI) % TAU + TAU) % TAU - PI; q.yaw += clamp(da, -2.6 * dt, 2.6 * dt); speed = abs(da) < 1 ? v : v * .15; const s = Math.min(d, speed * dt); if (d > 1e-4) { q.at[0] += dx / d * s; q.at[1] += dz / d * s; } q.ph = (q.ph + s / MAG.way()) % 1; if (d < .03) { if (++q.leg >= q.path.length) { q.path = null; if (q.leave) { this.all.delete(id); continue; } this.rest(q); } } }
      else { const s = this.spot(q.post, q); let da = ((s.yaw - q.yaw + PI) % TAU + TAU) % TAU - PI; q.yaw += clamp(da, -2 * dt, 2 * dt); q.left -= dt; if (q.left < 0) { const n = this.post(q); if (n !== q.post && n >= 0) { q.post = n; const e = this.spot(n, q); this.go(q, e.p, e.yaw); } else this.rest(q); } }
      q.k = clamp(q.k + (q.path ? 1 : -1) * dt * 2.4); const s = this.spot(q.post, q), at = q.k < 1 && DO[s.do](q.t, q.n, w, s.o), pose = q.k > 0 ? (at ? blend(at, magnetWalk(q.ph), smooth(0, 1, q.k)) : magnetWalk(q.ph)) : at;
      this.Q.setFromAxisAngle(this.Y, q.yaw); this.V.set(q.at[0], 0, q.at[1]); this.crews.get(q.key)?.put(this.V, this.Q, pose, { size: q.b[2], tint: q.who.kind === 'cyborg' ? [.045, .05, .06] : CLOTH[q.who.dept] || CLOTH.deck, dirt: .7 + .9 * q.n[2], ...(warm && { level: 1 }) }); // warm: in a very small picture a figure would be left out
      if (at?.slate && q.k < .35 && ns < MOST) { this.M.compose(this.V.set(.37, 1.165, -.09).multiplyScalar(q.b[2]).applyQuaternion(this.Q).add(new THREE.Vector3(q.at[0], 0, q.at[1])), this.Q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), .3)), this.S); for (const m of this.slates) m.setMatrixAt(ns, this.M); ns++; }
      this.heads.push({ id, walks: !!q.path, p: new THREE.Vector3(q.at[0], 1.95 * q.b[2], q.at[1]) });
    }
    for (const c of this.crews.values()) c.end(); for (const m of this.slates) { m.count = warm ? Math.max(1, ns) : ns; m.instanceMatrix.needsUpdate = true; }
  }
  dispose() { this.gone = true; for (const c of this.crews.values()) c.dispose(); for (const m of this.slates) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose(); } }
}
