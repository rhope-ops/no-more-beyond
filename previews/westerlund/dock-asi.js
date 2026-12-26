// Aggregated Synthetic Intelligence, docking. A ship does not slow down in time, does not ask and does not wait. It flies into an empty mould (station-asi.js): three black slivers with the hollow form of its hull. Needles take it, the slivers close, and the ship is gone from sight. What it brought goes into the core. Then the form breaks open and the ship leaves at full power, whoever is behind it.
// No arm, no clamp, no hose, no gangway, no crane, no lamp, no person and no robot. The ship and the mould are parts of one mind, so nothing is said and nothing is signed.
// The class ShardPort has the same methods as PortPage (port-page.js) and ReachPort (dock-mma.js). The rules (Yield) need no library, so they can run in a test.
const { min, max, floor, sin, cos, hypot, PI } = Math, U = PI * 2;
const soft = (t) => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };

// ---------- rules
export const TICK = .1, FAR = 9;                                  // FAR: how far away a ship starts, in its own lengths
export const TIME = { come: 16, take: 5, shut: 3.5, split: 2.4, go: 12 }, STATE = { come: 'comes in', take: 'needles take it', shut: 'the form closes', yield: 'gives what it has', split: 'the form breaks open', go: 'leaves at full power' };
const NEXT = { free: 'come', come: 'take', take: 'shut', shut: 'yield', yield: 'split', split: 'go', go: 'free' };
export const NAMES = { ship1: 'Best Response', ship2: 'Dominant Strategy', ship3: 'Instrumental Convergence' };
export const LOAD = { ship1: 40, ship2: 700, ship3: 9000 };      // tonnes of metal, wreck and Xenoform matter in one visit
export const FUEL = { ship1: .6, ship2: 11, ship3: 140 };        // kg of antimatter that a ship takes along
const FATE = ['The offer to the Union is withdrawn. It was never needed', 'A treaty is worth less than it was a minute ago. It ends', 'It pays a colony ten times the price of its ore, and does not say why', 'One hull is worth more as metal. It does not leave again as itself', 'A wreck is read down to its last atom', 'It buys a silence of one hour, for the price of a moon'];
export class Yield {
  constructor(seats, seed = 1) { let s = seed >>> 0 || 1; this.r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.t = 0; this.log = []; this.got = this.fuel = this.visits = 0; this.seats = seats.map((q, id) => ({ ...q, id, state: 'free', t: 0, long: 5 + this.r() * 30 })); this.seats.forEach((q, i) => { if (!i || this.r() < .45) { this.set(q, 'yield'); q.t = q.long * this.r() * .4; } }); }
  get here() { return this.seats.filter((q) => q.state !== 'free'); }
  say(kind, text) { this.log.push({ t: this.t, kind, text }); if (this.log.length > 60) this.log.splice(0, 20); }
  set(q, state) { q.state = state; q.t = 0; q.long = TIME[state] ?? (state === 'yield' ? 24 + this.r() * 50 : 6 + this.r() * 45); const n = NAMES[q.ship];
    if (state === 'shut') this.say('shut', `The form closes. ${n} cannot be seen`); if (state === 'split') { this.visits++; this.fuel += FUEL[q.ship]; this.say('split', this.r() < .35 ? FATE[floor(this.r() * FATE.length)] : `${n} has given ${LOAD[q.ship]} t`); } if (state === 'go') this.say('go', `${n} leaves at full power`); }
  step(dt = TICK) { this.t += dt; for (const q of this.seats) { const d = min(dt, q.long - q.t); if (q.state === 'yield' && d > 0) this.got += LOAD[q.ship] * d / q.long; q.t += dt; if (q.t >= q.long) this.set(q, NEXT[q.state]); } }
  // where the ship is on its line, in its own lengths: less than 0 before the mould, 0 in it. It brakes only at the very end, and it leaves faster and faster
  way(q) { const k = q.t / q.long; return q.state === 'come' ? -FAR * (1 - min(1, k)) ** 3 : q.state === 'go' ? FAR * k ** 3 : 0; }
  // how far the slivers stand off: 1 open, 0 closed
  open(q) { const k = q.t / q.long, s = q.state; return s === 'take' ? 1 - .45 * soft(k) : s === 'shut' ? .55 * (1 - soft(k)) : s === 'yield' ? 0 : s === 'split' ? 1 - (1 - min(1, k)) ** 3 : 1; }
  // how far the needles are out: 0 in the sliver, 1 on the hull
  reach(q) { const k = q.t / q.long, s = q.state; return s === 'take' ? soft(k * 1.6) : s === 'shut' || s === 'yield' ? 1 : s === 'split' ? 1 - soft(k * 2.2) : 0; }
}

// ---------- drawing. Each kind of ship has one mould: three meshes, made once from the real hull. All needles of a port are one mesh
const GAP = .05, SIDES = 7, NEEDLES = 72, KEY = 'f2-asiA', CUTS = [-1.05, 1.05, PI];
let T, S, A, F, K, stage, X; const load = async () => { if (!T) [T, S, A, F, K, stage] = await Promise.all([import('three'), import('./station-asi.js'), import('./shard-asi.js'), import('./fleet-asi.js'), import('./kit.js'), import('./stage.js')]); X ??= { m: new T.Matrix4(), q: new T.Quaternion(), up: V(0, 1, 0), a: V(0, 0, 0), d: V(0, 0, 0), z: V(0, 0, 0) }; }; // X: made once, for the work of each frame
const V = (...a) => new T.Vector3(...a);
// the hull, felt from outside: the distance from the axis to the outermost face at x and the angle a
const feel = (u) => { const flat = new T.MeshBasicMaterial({ side: T.DoubleSide }), ray = new T.Raycaster(), L = u.parts.filter((p) => p.geo).map((p) => new T.Mesh(p.geo, flat)), far = hypot(u.box.max.y, u.box.max.z, u.box.min.y, u.box.min.z) * 1.5; return (x, a) => { const d = V(0, cos(a), sin(a)); ray.set(V(x, d.y * far, d.z * far), d.negate()); let b = far; for (const m of L) for (const h of ray.intersectObject(m)) b = min(b, h.distance); return far - b; }; };
export function form(ship, u) {
  // the hollow: planes that lie on the hull, moved out by the gap. So every corner of the ship is inside, whatever its form
  const { x0, x1, r } = S.BODY[ship], L = x1 - x0, g = r * GAP, at = feel(u), lean = r / L * 2, N = [[-1, 0, 0], [1, 0, 0]]; for (let j = 0; j < SIDES; j++) for (const s of [-.95, .06, .85]) { const a = (j + .3) / SIDES * U; N.push(A.vec.unit([s * lean, cos(a), sin(a)])); }
  const far = N.map(() => -1e9); for (const p of u.parts) if (p.geo) { const v = p.geo.attributes.position.array; for (let i = 0; i < v.length; i += 3) for (let j = 0; j < N.length; j++) { const n = N[j], d = n[0] * v[i] + n[1] * v[i + 1] + n[2] * v[i + 2]; if (d > far[j]) far[j] = d; } }
  const pit = N.reduce((q, n, j) => A.clean(q, n.map((v) => -v), -far[j] - g), A.prism(-L * 3, L * 3, A.rect(r * 6, r * 6))), seed = +ship.slice(-1) * 3 + 2, planes = (q) => q.map((f) => { const n = A.normal(f); return [n, A.vec.dot(n, f.p[0])]; });
  // the outside: one long sliver, as slim as the hollow allows
  let B, fat = .8; do { B = A.hone(A.sliver(x0 - L * .16, x1 + L * .3, r * 1.4 * fat, r * 1.7 * fat, r * 1.5 * fat, r * 1.3 * fat, { tip: [r * .2, -r * .35], at: [.44, .4, .46, .5], st: .3 }), r * .2, seed); fat += .05; } while (fat < 2 && planes(B).some(([n, d]) => pit.some((f) => f.p.some((p) => A.vec.dot(n, p) > d - r * .05))));
  const wedge = A.wedges(B, [0, 0], CUTS, r * .07), wall = (p, d) => A.depth(pit, p, d), look = { ...F.look, seed, fine: true };
  const parts = wedge.map((w) => { const k = new K.Kit(F.pal, 3); for (const s of A.hollow([w.S], pit).flat(1)) A.draw(k, s.length ? s : [s], r * .006); const geo = k.build(), mat = stage.hullMaterial(geo, look); return { a: w.a, geo, mat }; });
  F.dress(T, { userData: { info: {} }, add() {}, traverse: (f) => parts.forEach((p) => f({ material: p.mat })) });
  // the needles: thick where the hull is far from the wall. [sliver, foot on the wall, point on the hull]
  const pins = []; for (let i = 0; pins.length < NEEDLES && i < NEEDLES * 3; i++) { const f = ((i * .618034) % 1), x = x0 + L * (.06 + .86 * f), a = i * 2.399963, d = [0, cos(a), sin(a)], h = at(x, a); if (h < r * .04) continue; const n = parts.reduce((m, p, j) => (cos(p.a - a) > cos(parts[m].a - a) ? j : m), 0), R = wall([x, 0, 0], d); if (R > r * 4) continue; pins.push({ n, foot: V(x + (i % 2 ? 1 : -1) * r * .12, d[1] * (R + g * .5), d[2] * (R + g * .5)), tip: V(x, d[1] * h, d[2] * h), w: r * (.02 + .012 * (i % 3)) }); }
  return { parts, pins, pit, r, L, wide: max(...B.flatMap((f) => f.p.map((p) => hypot(p[1], p[2])))), long: [min(...B.flatMap((f) => f.p.map((p) => p[0]))), max(...B.flatMap((f) => f.p.map((p) => p[0])))] }; }

export class ShardPort {
  constructor({ el, change, aim }) { this.el = el; this.change = change; this.aim = aim; this.kept = new Map(); this.look = 'mould'; this.index = 0; this.speed = 1; this.acc = 0; }
  get on() { return !!this.g; }
  // the bodies that come here: those that the station has moulds for
  static guests(home, size) { return [null, ['ship1'], ['ship1', 'ship2'], ['ship1', 'ship2', 'ship3']][size].map((key) => ({ f: 'f2-asi', lang: 'A', key, cls: +key.slice(-1) - 1 })); }
  async ready() { await load(); }
  open(key, station, fleet, size, ships) {
    this.close(); this.ships = ships; this.station = station; this.g = new T.Group(); this.models = Object.fromEntries([...ships].map(([k, q]) => [k.slice(KEY.length), q.u])); this.forms = {};
    const seats = this.seats = (station.info.moulds || []).filter((q) => this.models[q.ship]).map((q) => { const u = this.models[q.ship], M = this.forms[q.ship] ??= form(q.ship, u), n = new T.Group(), v = u.instance(), frame = new T.Matrix4().fromArray(q.m); n.matrixAutoUpdate = v.g.matrixAutoUpdate = false; n.matrix.copy(frame); const leaves = M.parts.map((p) => { const m = new T.Mesh(p.geo, p.mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; n.add(m); return m; }); n.add(v.g); this.g.add(n); return { ...q, frame, M, v, n, leaves, off: leaves.map(() => V(0, 0, 0)), o: -1, e: -1 }; }); // off: where each sliver stands. o, e: open and reach at the last change
    const cone = new T.ConeGeometry(1, 1, 3, 1); cone.translate(0, .5, 0); this.pin = new T.InstancedMesh(cone, new T.MeshStandardMaterial({ color: '#0d0f14', roughness: .3, metalness: .85, envMapIntensity: 1.5 }), seats.reduce((s, q) => s + q.M.pins.length, 0)); this.pin.frustumCulled = false; let from = 0; for (const s of seats) { s.from = from; from += s.M.pins.length; } this.g.add(this.pin);
    let port = this.kept.get(key); if (!port) this.kept.set(key, port = new Yield(seats.map(({ ship }) => ({ ship })), [...key].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, size))); this.port = port;
    this.index = min(this.index, seats.length - 1); this.update(); if (this.look !== 'all') this.aim(this.side()); return this.g; }
  close() { if (!this.g) return; for (const s of this.seats) s.v.free(); for (const f of Object.values(this.forms)) for (const p of f.parts) { p.geo.dispose(); p.mat.userData.u?.uAO?.value?.dispose?.(); p.mat.userData.first?.dispose(); p.mat.dispose(); } this.pin.geometry.dispose(); this.pin.material.dispose(); this.pin.dispose(); this.g.removeFromParent(); this.g = null; }
  // a mould that does not move is not touched
  update() { const { port, seats } = this, { m, q, up, a, d, z } = X; let moved = false;
    for (let i = 0; i < seats.length; i++) { const s = seats[i], p = port.seats[i], x = port.way(p), o = port.open(p), e = port.reach(p), { r, L, parts, pins } = s.M; s.v.g.visible = p.state !== 'free' && p.state !== 'yield'; if (s.v.g.visible) { s.v.g.matrix.makeTranslation(x * L, 0, 0); s.v.g.matrixWorldNeedsUpdate = true; } s.v.burn(p.state === 'go' ? 1 : p.state === 'come' ? .5 * min(1, -x) : 0, port.t);
      if (o === s.o && e === s.e) continue; s.o = o; s.e = e; moved = true; for (let j = 0; j < parts.length; j++) { const w = parts[j].a, l = s.leaves[j]; l.matrix.makeTranslation(s.off[j].set((j - 1) * r * .5 * o, cos(w) * r * S.OPEN * o, sin(w) * r * S.OPEN * o)); l.matrixWorldNeedsUpdate = true; }
      for (let j = 0; j < pins.length; j++) { const n = pins[j]; a.copy(n.foot).add(s.off[n.n]); d.copy(n.tip).sub(a); const l = d.length() * e; if (l < .01) m.makeScale(0, 0, 0); else { q.setFromUnitVectors(up, d.normalize()); m.compose(a, q, z.set(n.w, l, n.w)); } this.pin.setMatrixAt(s.from + j, m.premultiply(s.frame)); } }
    if (moved) this.pin.instanceMatrix.needsUpdate = true; }
  step(sec) { this.acc = min(this.acc + sec * this.speed, 6); while (this.acc >= TICK) { this.port.step(); this.acc -= TICK; } this.update(); }
  skip(seconds) { for (let i = 0; i < seconds / TICK; i++) this.port.step(); this.update(); }
  draw() { this.update(); }

  // ---- camera, names, panel
  side() { const s = this.seats[this.index], out = V(0, 1, 0).transformDirection(s.frame); return out.multiplyScalar(.55).addScaledVector(V(0, 0, 1).transformDirection(s.frame), .75).addScaledVector(V(1, 0, 0), .4).normalize(); }
  box() { const b = new T.Box3(), s = this.seats[this.index]; if (this.look === 'all') { b.copy(this.station.box); for (const q of this.seats) b.expandByPoint(V(0, S.BODY[q.ship].r * 3.4, 0).applyMatrix4(q.frame)); return b; } const { x0, x1, r } = S.BODY[s.ship], near = this.look === 'needles', w = near ? r * 3.2 : (x1 - x0) * .72; return b.setFromCenterAndSize(V(x0 + (x1 - x0) * (near ? .4 : .5), 0, 0).applyMatrix4(s.frame), V(w, w, w)); }
  labels() { if (this.look === 'needles') return []; return this.port.seats.flatMap((q, i) => { if (q.state === 'free') return []; const s = this.seats[i], at = V(this.port.way(q) * s.M.L, s.M.r * 2, 0).applyMatrix4(s.frame); return [{ id: `s${i}`, text: q.state === 'yield' ? 'Nothing here' : NAMES[q.ship], sub: STATE[q.state], at, near: true }]; }); }
  see(what) { if (what !== 'all' && this.look === what) this.index = (this.index + 1) % this.seats.length; this.look = what; if (what !== 'all') this.aim(this.side()); }
  panel() { const { el } = this, press = (text, on, fn) => el('button', { textContent: text, onclick: () => { fn(); this.change(); }, attr: { 'aria-pressed': on } });
    return el('div', { id: 'port' }, el('p', { className: 'facts', textContent: `Moulds: ${this.seats.length}. Each one is the empty form of one hull. A ship flies in at full speed, needles take it, and three black slivers close on it. Then nobody can see it. There are no people here, and nobody else docks.` }),
      el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'Camera' } }, press('Station', this.look === 'all', () => this.see('all')), press('Mould', this.look === 'mould', () => this.see('mould')), press('Needles', this.look === 'needles', () => this.see('needles'))),
      el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'Speed' } }, ...[1, 4, 16].map((x) => press(`${x}×`, this.speed === x, () => { this.speed = x; })), el('button', { textContent: 'Skip 1 minute', onclick: () => { this.skip(60); this.change(); } })),
      el('p', { className: 'facts', textContent: 'Press Mould or Needles again to see the next one.' }), el('div', { id: 'p-berths' }), el('ol', { id: 'p-log', attr: { 'aria-label': 'What happens in the moulds' } })); }
  refresh(root) { const { el, port } = this, B = root.querySelector('#p-berths'), L = root.querySelector('#p-log'); if (!B) return; const rows = port.seats.map((q, i) => [`${i === this.index ? '› ' : ''}Mould ${i + 1}`, q.state === 'free' ? 'empty' : `${NAMES[q.ship]}, ${STATE[q.state]}`]); rows.push(['Matter taken in', `${Math.round(port.got).toLocaleString('en-US')} t`], ['Antimatter given out', `${port.fuel.toFixed(1)} kg`]);
    const k = rows.flat().join(); if (B.dataset.k !== k) { B.dataset.k = k; B.replaceChildren(...rows.map(([a, b]) => el('p', {}, a, el('span', { textContent: b })))); } const k3 = `${port.log.length}${port.log.at(-1)?.t}`; if (L.dataset.k !== k3) { L.dataset.k = k3; L.replaceChildren(...port.log.slice(-4).map((x) => el('li', { textContent: `${floor(x.t / 60)}:${String(floor(x.t % 60)).padStart(2, '0')}  ${x.text}` }))); } }
}
