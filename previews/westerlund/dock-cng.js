// The Congress, docking. The ships have no people, so there is no tube, no collar and no crane. One small air lock for a human guest stands on the skin, apart from everything else. A ship comes in upright and slides into its place; the faces stay some metres apart and never touch.
// Then slits open on both sides and machine bodies cross in ordered groups. Few minds move them, so a whole group turns at the same moment. Cargo is sealed blocks that go from body to body. The slits close and leave no trace.
// A ship of humans waits outside, and the bodies come out to it.
// The class CongressPort has the same methods as PortPage (port-page.js), so the page can use it in the same way. The rules (Dock) need no library, so they can run in a test. The places are info.seats of the station (station-cng.js).
const { min, max, abs, hypot, floor, PI } = Math;
const ease = (t) => { t = min(1, max(0, t)); return t * t * t * (t * (t * 6 - 15) + 10); }, soft = (t) => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };

// ---------- rules
export const TICK = .1, FAR = 14000;
// seconds in each state. free and work are chosen again for each visit
export const TIME = { approach: 90, slide: 45, open: 5, close: 5, back: 45, leave: 90 }, STATE = { approach: 'on approach', slide: 'moving into its place', open: 'opening', work: 'bodies cross', close: 'closing', back: 'moving out', leave: 'leaving', wait: 'waiting outside' };
const NEXT = { free: 'approach', approach: 'slide', slide: 'open', open: 'work', work: 'close', close: 'back', back: 'leave', leave: 'free' }, OUTSIDE = { free: 'approach', approach: 'wait', wait: 'open', open: 'work', work: 'close', close: 'leave', leave: 'free' };
const NAMES = { ship1: 'Point of Order', ship2: 'Casting Vote', ship3: 'Joint Session', heavy: 'Second Reading', carrier: 'Delegation' };
// a group: 3 by 6 bodies. SPEED: metres per second. GAP: seconds between two groups. BEAT: seconds for one block from one body to the next. LINK: metres between two bodies of the chain
export const GROUP = { wide: 3, long: 6, side: 4.6, step: 5.4 }, SPEED = 4.5, GAP = 13, BEAT = 1.7, LINK = 8;
export class Dock {
  constructor(seats, seed = 1) { let s = seed >>> 0 || 1; this.r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.t = 0; this.log = []; this.moved = 0; this.seats = seats.map((q, id) => ({ ...q, id, state: 'free', t: 0, long: 30, path: q.path ?? 90 }));
    this.seats.forEach((q, i) => { if (i === 0 || this.r() < .62) { this.set(q, 'work'); q.t = this.r() * q.long * .5; } else { q.long = 8 + this.r() * 110; } }); }
  get here() { return this.seats.filter((q) => q.state !== 'free'); }
  say(kind, text) { this.log.push({ t: this.t, kind, text }); if (this.log.length > 60) this.log.splice(0, 20); }
  // the work ends only when the last group and the last block are across: nobody stays between the faces
  cross(q) { return (q.path + GROUP.step * GROUP.long) / SPEED + 4; }
  set(q, state) { q.state = state; q.t = 0; q.long = TIME[state] ?? (state === 'work' ? 170 + this.r() * 190 + this.cross(q) * 2 : state === 'wait' ? 14 : 25 + this.r() * 90); const n = q.name ?? NAMES[q.ship];
    if (state === 'open') this.say('open', `${n}: the slits open`); if (state === 'close') this.say('close', `${n}: the slits close`); if (state === 'wait') this.say('wait', `${n} waits outside`); if (state === 'back' || (q.guest && state === 'leave')) this.say('go', `${n} leaves`); }
  step(dt = TICK) { this.t += dt; for (const q of this.seats) { q.t += dt; if (q.state === 'work') { const b = floor(q.t / BEAT); if (b !== q.beat && this.block(q, b)) this.moved++; q.beat = b; } if (q.t >= q.long) this.set(q, (q.guest ? OUTSIDE : NEXT)[q.state]); } }
  // how far the ship is from its place, 0 to 1 of each leg: far (from open space to a stop in front) and near (from there into the place)
  way(q) { const k = q.t / q.long; return { far: q.state === 'approach' ? 1 - ease(k) : q.state === 'leave' ? ease(k) : 0, near: q.guest ? 0 : q.state === 'slide' ? 1 - ease(k) : q.state === 'back' ? ease(k) : q.state === 'approach' || q.state === 'leave' ? 1 : 0 }; }
  open(q) { return q.state === 'open' ? soft(q.t / q.long) : q.state === 'work' ? 1 : q.state === 'close' ? 1 - soft(q.t / q.long) : 0; }
  // groups between the faces now: { s: metres of the first row from the slit where it starts, back: from the station to the ship or the other way, turn: 0 to 1 }
  groups(q) { if (q.state !== 'work') return []; const out = [], long = this.cross(q), last = q.long - long; for (let i = max(0, floor((q.t - long) / GAP)); i * GAP <= q.t; i++) { const a = q.t - i * GAP; if (a > long || i * GAP > last) continue; out.push({ i, back: i % 2 === 1, s: a * SPEED, turn: soft((a - (q.path * .5 + GROUP.step * GROUP.long * .5) / SPEED) / .8) }); } return out; }
  // the chain that passes blocks stands from the start of the work to its end. 0: all inside, 1: all in their places
  chain(q) { if (q.state !== 'work') return 0; const n = q.path / SPEED + 2; return soft(q.t / n) * (1 - soft((q.t - q.long + n) / n)); }
  block(q, beat) { const n = q.path / SPEED + 2, links = floor(q.path / LINK) + 1, b0 = Math.ceil(n / BEAT); return beat >= b0 && (beat - b0) % 3 === 0 && (beat + links + 2) * BEAT < q.long - n; } // does a new block start at this beat
  // the shuttle of the guest: 0 at the ship, 1 at the small lock
  ride(q) { return q.guest && q.state === 'work' ? soft((q.t - 12) / 38) * (1 - soft((q.t - q.long + 52) / 38)) : 0; }
  // fighters: wings of 6 leave the wall and come home again. How far wing i is out, 0 (in its seats) to 1 (gone)
  wing(i) { const t = (this.t + i * 23) % 184; return t < 60 ? 0 : t < 92 ? ease((t - 60) / 32) ** 2 : t < 140 ? 1 : 1 - Math.sqrt(ease((t - 140) / 44)); }
  blocks(q) { const out = []; if (q.state !== 'work') return out; const links = floor(q.path / LINK) + 1, now = q.t / BEAT, b = floor(now); for (let k = 0; k <= links; k++) if (this.block(q, b - k)) out.push(min(q.path, max(0, (k - 1 + soft((now - b) * 1.7)) * LINK + LINK * .5))); return out; }
}

// ---------- drawing. Limits: one draw call for all bodies, one for all blocks, one for all slits
const MOST = { body: 330, block: 90, slit: 60, still: 170, fly: 48 }, WING = 6, WINGS = 8;
const SLIT = { ship1: { y: [10, 62], z: .8, w: 1.7 }, ship2: { y: [44, 122], z: .82, w: 3.4 }, ship3: { y: [-600, -500], z: .87, w: 4.6 }, heavy: { y: [40, 128], z: .85, w: 3 }, carrier: { y: [-300, -190], z: .85, w: 3 } }; // the slit on a ship, near its side corner. z: share of the half width there
const DEEP = { ship1: 60, ship2: 370, ship3: 450, heavy: 280, carrier: 225 }, KEY = { ship1: 'f2-cngAship1', ship2: 'f2-cngAship2', ship3: 'f2-cngAship3', heavy: 'f2-cngCship1', carrier: 'f2-cngCcarrier1', proxy: 'f2-cngCfighter1', guest: 'f2-spcAship1', shuttle: 'f2-spcAcraft1' }; // the key of each model in the list of the page
const OUTER = [null, [2240, 1500, -120], [500, 640, -120], [700, 720, -120], [-700, 66, -20, 70], [-2300, 560, -120]]; // the place of the guest: height and side, by station, how far to the side of it the lock is, and how far up
let T, Kit, M, C, Site; const load = async () => { if (!T) [T, { Kit, M }, C, Site] = await Promise.all([import('three'), import('./kit.js'), import('./fleet-cng.js'), import('./station-cng.js')]); };

const slitMaterial = () => new T.ShaderMaterial({ side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  vertexShader: 'attribute vec3 aS;varying vec3 vP,vR,vS;void main(){mat4 m=modelMatrix*instanceMatrix;vec4 w=m*vec4(position*vec3(aS.x,1.,aS.y),1.);vP=position*vec3(aS.x,1.,aS.y);vR=transpose(mat3(m))*(w.xyz-cameraPosition);vS=aS;gl_Position=projectionMatrix*viewMatrix*w;}',
  // the room behind the slit is computed for each pixel: two walls and a floor with one line of light
  fragmentShader: `varying vec3 vP,vR,vS;void main(){float w=vS.y*vS.z*min(1.,(1.-abs(vP.x)/vS.x)*5.);if(abs(vP.z)>=w||w<.02)discard;vec3 r=normalize(vR);float D=vS.y*4.5,ty=r.y<-1e-3?-D/r.y:1e6,tz=abs(r.z)>1e-4?((r.z>0.?w:-w)-vP.z)/r.z:1e6;vec3 c;
   if(ty<tz){float z=abs(vP.z+r.z*ty)/w;c=mix(vec3(.05,.045,.04),vec3(2.6,2.1,1.45),smoothstep(.42,.3,z));}else{float d=clamp(-r.y*tz/D,0.,1.),x=vP.x+r.x*tz;float rib=smoothstep(.03,.0,abs(fract(x/6.)-.5)-.46);c=vec3(.34,.27,.18)*pow(d,1.6)*(.55+.45*rib)+vec3(.012,.014,.016);}
   c+=vec3(.5,.52,.5)*smoothstep(w-.22,w-.05,abs(vP.z))*.5;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
const plain = () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .55, envMapIntensity: 2.6 });
const model = (fn) => { const k = new Kit(C.pal, 3); fn(k); return k.build(); };

// first face that a line meets: { p, n } or null
const meet = (() => { let ray, flat; return (parts, from, dir) => { ray ??= new T.Raycaster(); flat ??= new T.MeshBasicMaterial({ side: T.DoubleSide }); ray.set(from, dir); let best = null; for (const p of parts) { if (!p.geo) continue; const l = []; new T.Mesh(p.geo, flat).raycast(ray, l); for (const h of l) if (!best || h.distance < best.distance) best = h; } if (!best) return null; const n = best.face.normal.clone(); if (n.dot(dir) > 0) n.negate(); return { p: best.point, n }; }; })();
const V = (...a) => new T.Vector3(...a);
// a slit: a, b its ends, n out of the face. Returns its frame: middle, u along it, n, half length
const frame = (a, b, n) => { const u = b.clone().sub(a), l = u.length() / 2; u.normalize(); return { p: a.clone().add(b).multiplyScalar(.5), u, n: n.clone().normalize(), l }; };
// the line from slit A to slit B: out of one face, over, and into the other. ahead: the open side of the gap, where the line swings to. Points at equal distances
function lane(A, B, ahead) { const d = A.p.distanceTo(B.p), out = (q) => (ahead ? q.p.clone().addScaledVector(q.n, d * .2 + 3).addScaledVector(ahead, d * .35 + 9) : q.p.clone().addScaledVector(q.n, d * .42 + 5)), c = new T.CubicBezierCurve3(A.p, out(A), out(B), B.p), L = c.getLength(), n = 48, P = c.getSpacedPoints(n), u = B.u.dot(A.u) < 0 ? B.u.clone().negate() : B.u;
  return { L, at(s, v, m) { const e = s / L * n, i = min(n - 1, max(0, floor(e))), f = e - i, x = P[i + 1].clone().sub(P[i]), p = P[i].clone().addScaledVector(x, f), t = min(1, max(0, s / L)), side = A.u.clone().lerp(u, t).normalize(); p.addScaledVector(side, v); /* along the slit, so nobody comes through the face beside it */ x.normalize(); side.addScaledVector(x, -side.dot(x)).normalize(); return m.makeBasis(x, V().crossVectors(side, x), side).setPosition(p); } }; }

export class CongressPort {
  constructor({ el, change, aim }) { this.el = el; this.change = change; this.aim = aim; this.kept = new Map(); this.look = 'berth'; this.index = 0; this.speed = 1; this.acc = 0; }
  get on() { return !!this.g; }
  // the ships that come here, one ship of humans that stays outside, and its shuttle. need: the places that each station has
  static guests(home, size) { const need = [null, ['ship1', 'ship2', 'ship3'], ['ship1', 'ship2'], ['ship1', 'ship2', 'heavy', 'ship3', 'carrier', 'proxy'], ['ship2'], ['ship2']][size]; return [...need, 'guest', 'shuttle'].map((k) => { const [, f, lang, key] = /^(f2-...)(.)(.+)$/.exec(KEY[k]); return { f, lang, key, cls: 0, ride: k === 'shuttle' || k === 'proxy' }; }); }
  async ready() { await load(); }

  open(key, station, fleet, size, ships) {
    this.close(); this.homes = null; if (this.look === 'wall') this.look = 'berth'; this.ships = ships; this.station = station; this.g = new T.Group(); this.models = Object.fromEntries(Object.entries(KEY).filter(([, id]) => ships.has(id)).map(([k, id]) => [k, ships.get(id).u]));
    const seats = (station.info.seats || []).filter((q) => this.models[q.ship]).map((q) => this.survey(q)); const out = this.outside(size); if (out) seats.push(out);
    let port = this.kept.get(key); if (!port) this.kept.set(key, port = new Dock(seats.map(({ ship, guest, name, path }) => ({ ship, guest, name, path })), [...key].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, size)));
    this.port = port; this.seats = seats; const pool = (geo, mat, n) => { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; this.g.add(m); return m; };
    this.body = pool(model((k) => C.bodies.worker(k, false, true)), plain(), MOST.body); this.block = pool(model((k) => { k.box(0, 0, 0, 5, 3, 3, 'cer', M.plain, { bevel: .12 }); for (const e of [-1.2, 1.2]) k.box(e, 0, 0, .16, 3.06, 3.06, 'hull', M.plain, { bevel: .02 }); }), plain(), MOST.block); for (const m of [this.body, this.block]) m.castShadow = m.receiveShadow = true;
    this.still = this.fly = null; const homes = station.info.homes; if (homes && this.models.proxy) { // 168 Proxies in their seats, few triangles each; the ones that fly are the true model
      const two = (k) => { for (const [z, w, h, f] of [[0, 1.55, 1, 3.2], [2, .6, .75, 1.6], [-2, .6, .75, 1.6]]) for (const e of [1, -1]) for (const s of [1, -1]) for (const x of [f, -2.2]) { const tip = V(0, e > 0 ? 1.5 + 5 * h : 1.5 - 11 * h, z), a = V(x, 1.5, z), b = V(0, 1.5, z + s * w), n = a.clone().sub(tip).cross(b.clone().sub(tip)), out = V(x, 1.5 + e, z + s).sub(V(0, 1.5, z)); n.dot(out) > 0 ? k.tri(tip, a, b, k.c('hull'), M.plain) : k.tri(tip, b, a, k.c('hull'), M.plain); } };
      this.homes = homes.map((h) => { const n = V(...h.n), v = V(...h.v); return new T.Matrix4().makeBasis(n, v, V().crossVectors(n, v)).setPosition(...h.p); }); this.still = pool(model(two), plain(), MOST.still); const part = this.models.proxy.parts.find((p) => p.geo), geo = part.geo.clone(); this.fly = pool(geo, part.mesh[0].material, MOST.fly); this.fly.userData.lent = true; this.still.castShadow = true; }
    const q = new T.PlaneGeometry(2, 2).rotateX(-PI / 2); this.size = new T.InstancedBufferAttribute(new Float32Array(MOST.slit * 3), 3); q.setAttribute('aS', this.size); this.slits = pool(q, slitMaterial(), MOST.slit);
    for (const s of seats) { const u = this.models[s.guest ? 'guest' : s.ship]; s.v = u.instance(); s.v.g.matrixAutoUpdate = false; this.g.add(s.v.g); s.tall = (u.box.max.y - u.box.min.y) / 2; }
    const [oy, oz, away, up = 10] = OUTER[size], f = out && meet(this.station.parts, V(9000, oy + up, oz + away), V(-1, 0, 0)); if (f) { const lock = new T.Mesh(model((k) => { k.cyl(-3, 7, 4.2, 4.2, 0, 0, 'hull3', M.plain); k.cyl(7, 8.4, 4.2, 2.6, 0, 0, 'hull3', M.plain); k.ring(8.4, 2.3, .3, .35, 'trim', M.plain, { n: 28 }); k.cyl(8.3, 8.5, 2, 2, 0, 0, 'dark', M.dark); k.box(3, 4.3, 0, 5, .25, .5, 'engine', M.glow, { bevel: .02 }); }), plain()); lock.quaternion.setFromUnitVectors(V(1, 0, 0), f.n); lock.position.copy(f.p); lock.castShadow = lock.receiveShadow = true; this.g.add(lock); this.lock = lock; if (this.models.shuttle) { const u = this.models.shuttle, v = u.instance(), hull = V(...out.p).add(V(-30, 46, 0)), nose = u.box.max.x + 9.2; v.g.matrixAutoUpdate = false; this.g.add(v.g); this.van = { v, seat: seats.length - 1, line: new T.CubicBezierCurve3(hull, hull.clone().add(V(-20, 45, 0)), f.p.clone().addScaledVector(f.n, nose + 60), f.p.clone().addScaledVector(f.n, nose)), turn: new T.Quaternion().setFromUnitVectors(V(1, 0, 0), f.n.clone().negate()) }; } } // the one small room with air, for a human guest. It stands outside on the skin, far from the places of the ships
    this.lamp = new T.PointLight('#ffdcae', 0, 0, 1.25); this.g.add(this.lamp); // the light that falls out of the slits of the place in view. One lamp, no shadow
    this.index = min(this.index, seats.length - 1); if (port.seats[this.index].state === 'free') this.index = max(0, port.seats.findIndex((x) => x.state === 'work')); this.update(); if (this.look !== 'all') this.aim(this.side()); return this.g;
  }
  close() { if (!this.g) return; for (const m of [this.body, this.block, this.slits, this.lock, this.still, this.fly]) { m?.geometry.dispose(); if (!m?.userData.lent) m?.material.dispose(); m?.dispose?.(); } this.lock = this.van = null; this.g.removeFromParent(); this.g = null; }

  // finds the two faces on each side of a place and puts a slit in each
  survey(q) {
    const F = new T.Matrix4().makeRotationY(q.ry).setPosition(...q.p), turn = new T.Matrix4().extractRotation(F), I = F.clone().invert(), X = q.slit || SLIT[q.ship], u = this.models[q.ship], sides = [];
    for (const e of [-1, 1]) { const at = X.y.map((y) => meet(u.parts, V(3000, y, e * Site.half(q.ship, y) * X.z), V(-1, 0, 0))); if (!at[0] || !at[1]) continue;
      const A = frame(at[0].p, at[1].p, at[0].n), way = V(0, 0, e), hit = at.map((h) => meet(this.station.parts, h.p.clone().addScaledVector(h.n, 2).applyMatrix4(F), way.clone().transformDirection(F))); if (!hit[0] || !hit[1]) continue;
      const n = hit[0].n.clone().transformDirection(I), a = hit[0].p.clone().applyMatrix4(I), b = hit[1].p.clone().applyMatrix4(I); b.addScaledVector(n, -b.clone().sub(a).dot(n)); if (a.distanceTo(at[0].p) > 320) continue; const B = frame(a, b, n); B.l = A.l = min(A.l, B.l); sides.push({ e, A, B, w: X.w, lane: lane(B, A, q.way === 'up' ? V(0, -1, 0) : V(1, 0, 0)) }); }
    return { ...q, F, turn, sides, path: max(20, ...sides.map((s) => s.lane.L)), stage: q.way === 'up' ? Site.OUT[q.ship][0][1] * 2 + 700 : DEEP[q.ship] * 2 + 500, dir: q.way === 'up' ? V(0, -1, 0) : V(1, 0, 0) }; // dir: the way out of the place
  }
  // the place of the guest: beside its lane no ship of The Congress comes near
  outside(size) { const u = this.models.guest, [y, z] = OUTER[size]; if (!u) return null; const h = meet(this.station.parts, V(9000, y, z), V(-1, 0, 0)); if (!h) return null; const half = max(abs(u.box.min.z), u.box.max.z), top = V(0, 1, 0).addScaledVector(h.n, -h.n.y).normalize(), c = u.box.getCenter(V());
    const p = h.p.clone().add(V(150 + half, 0, 0)), F = new T.Matrix4().makeRotationY(-PI / 2).setPosition(p).multiply(new T.Matrix4().makeTranslation(-c.x, -c.y, -c.z)), I = F.clone().invert(), hull = meet(u.parts, h.p.clone().applyMatrix4(I), p.clone().sub(h.p).applyMatrix4(new T.Matrix4().extractRotation(I)).normalize()), to = (hull ? hull.p.applyMatrix4(F) : p).add(V(-9, 0, 0)), l = 24;
    const B = frame(h.p.clone().addScaledVector(top, -l), h.p.clone().addScaledVector(top, l), h.n), A = { p: to, u: V(0, 1, 0), n: V(-1, 0, 0), l }, L = lane(B, A); return { guest: true, ship: 'guest', name: 'Guest ship', p: p.toArray(), ry: -PI / 2, F, turn: new T.Matrix4(), world: true, sides: [{ e: 1, A: null, B, w: 3, lane: L }], path: L.L, stage: 0 }; }

  // ---- each frame
  update() {
    const { port, seats } = this, m = new T.Matrix4(), w = new T.Matrix4(), flip = new T.Matrix4(), n = { body: 0, block: 0, slit: 0 }, put = (name, mesh, x) => { if (n[name] < MOST[name]) mesh.setMatrixAt(n[name]++, x); }, order = seats.map((_, i) => i).sort((a, b) => (b === this.index) - (a === this.index) || !!seats[b].guest - !!seats[a].guest); // the place in view gets its bodies first
    for (const i of order) { const s = seats[i], q = port.seats[i], here = q.state !== 'free'; s.v.g.visible = here; if (!here) continue; const { far, near } = port.way(q); s.v.g.matrix.copy(s.F).multiply(w.makeTranslation(...(s.dir ? s.dir.toArray().map((v) => v * near * s.stage) : [0, 0, 0]))).premultiply(m.makeTranslation(far * FAR, 0, 0)); s.v.g.matrixWorldNeedsUpdate = true;
      const open = port.open(q); if (open <= 0) continue; const base = s.world ? null : s.F, set = (name, mesh, x) => put(name, mesh, base ? x.premultiply(base) : x), k = port.chain(q), G = port.groups(q), K = port.blocks(q), run = GROUP.step * GROUP.long;
      for (const { A, B, w: wide, lane: L, e } of s.sides) {
        for (const c of [A, B]) if (c && n.slit < MOST.slit) { this.size.setXYZ(n.slit, c.l, wide, open); set('slit', this.slits, m.makeBasis(c.u, c.n, V().crossVectors(c.u, c.n)).setPosition(c.p.clone().addScaledVector(c.n, .4))); }
        const l = B.l; for (const g of G) for (let a = 0; a < GROUP.long; a++) { let x = g.s - a * GROUP.step; if (x < -4 || x > L.L + 4) continue; if (g.back) x = L.L - x; for (let b = 0; b < GROUP.wide; b++) { L.at(x, l * (g.back ? .12 : .6) + (b - (GROUP.wide - 1) / 2) * min(GROUP.side, l * .15), m); m.multiply(flip.makeRotationY((g.back ? PI : 0) + g.turn * PI)); set('body', this.body, m); } }
        const links = floor(L.L / LINK) + 1; if (k > 0) for (let a = 0; a < links; a++) { L.at(min(L.L, a * LINK) * k, -l * .5, m); m.multiply(flip.makeRotationY(a % 2 ? PI / 2 : -PI / 2)).multiply(flip.makeTranslation(-3.4, 0, 0)); set('body', this.body, m); }
        for (const x of K) if (x < L.L + 3) { L.at(x, -l * .5, m); set('block', this.block, m); } } }
    if (this.still) { let a = 0, b = 0; this.homes.forEach((h, i) => { const wing = floor(i / 12) * 2 + floor((i % 12) / WING), w0 = wing % 3 ? -1 : wing / 3 % WINGS, out = w0 < 0 ? 0 : port.wing(w0); if (out >= 1) return; if (out <= 0) return this.still.setMatrixAt(a++, h); if (b >= MOST.fly) return; const d = out * 5200; m.copy(h).multiply(w.makeTranslation(d, min(d * .12, 300) + (i % 3) * min(d * .02, 9), (i % WING - 2.5) * min(d * .02, 14))); this.fly.setMatrixAt(b++, m); }); this.still.count = a; this.fly.count = b; this.still.instanceMatrix.needsUpdate = this.fly.instanceMatrix.needsUpdate = true; }
    if (this.van) { const { v, seat, line, turn } = this.van, q = port.seats[seat]; v.g.visible = q.state !== 'free' && port.way(q).far === 0; if (v.g.visible) { v.g.matrix.compose(line.getPoint(port.ride(q)), turn, V(1, 1, 1)); v.g.matrixWorldNeedsUpdate = true; } }
    { const s = seats[this.index], L = s.sides[0]?.lane, o = port.open(port.seats[this.index]); this.lamp.intensity = L && !s.world ? 20 * o * Math.sqrt(L.L) : 0; if (L && o) { this.lamp.position.setFromMatrixPosition(L.at(L.L * .5, 0, m)).applyMatrix4(s.F); this.lamp.position.addScaledVector((s.dir || V(1, 0, 0)).clone().transformDirection(s.F), s.way ? 40 : 70); } }
    this.body.count = n.body; this.block.count = n.block; this.slits.count = n.slit; for (const x of [this.body, this.block, this.slits]) x.instanceMatrix.needsUpdate = true; this.size.needsUpdate = true; this.count = n;
  }
  step(sec) { this.acc = min(this.acc + sec * this.speed, 6); while (this.acc >= TICK) { this.port.step(); this.acc -= TICK; } this.update(); }
  skip(seconds) { for (let i = 0; i < seconds / TICK; i++) this.port.step(); this.update(); }
  draw() { this.update(); }

  // ---- camera, names, panel
  side() { const s = this.seats[this.index], q = s.sides[0], e = q?.e ?? 1, down = q?.A && q.A.n.y < 0 ? -1 : 1; if (s.guest) return V(.5, .35, .8).normalize(); // looks along the gap from the front. In a deep bay the walls hide that place, so it takes the first direction that nothing of the station is in
    const gap = this.look === 'work' && q, from = gap ? q.lane.at(q.lane.L / 2, 0, new T.Matrix4()) : new T.Matrix4().makeTranslation(DEEP[s.ship] * .5, 0, 0), p = V().setFromMatrixPosition(from).applyMatrix4(s.F), far = gap ? max(44, q.lane.L * .62) * 3 : s.tall * 6, low = [[.72, -.4, -.56 * e], [.6, -.66, -.45 * e], [.45, -.82, -.34 * e], [.5, -.8, .3 * e], [.3, -.93, .22 * e], [.2, -.97, -.14 * e], [.3, -.95, 0], [.62, -.78, 0], [.12, -.98, .12 * e]], ways = (s.way === 'up' ? low : [[.72, .34 * down, -.6 * e], [.86, .3 * down, -.4 * e], [.94, .26 * down, -.2 * e], [.97, .2 * down, 0], [.95, .2 * down, .24 * e]]).map((w) => V(...w).normalize().transformDirection(s.F));
    const back = s.F.clone().invert(), wide = gap ? [0] : [-.92, 0, .92].map((k) => k * Math.max(...Site.OUT[s.ship].map((q) => q[0]))), z = V(0, 0, 1).transformDirection(s.F); return ways.find((w) => wide.every((k) => { const a = p.clone().addScaledVector(z, k), h = meet(this.station.parts, a, w), b = gap && meet(this.models[s.ship].parts, a.clone().applyMatrix4(back), w.clone().transformDirection(back)); return (!h || h.p.distanceTo(a) > far) && !b; })) || ways[3]; }
  box() { const s = this.seats[this.index], b = new T.Box3(), around = (p, r) => b.setFromCenterAndSize(p, V(r, r, r)); if (this.look === 'wall' && this.homes) return around(V().setFromMatrixPosition(this.homes[90]), 170); if (this.look === 'all') return b.copy(this.station.box);
    if (this.look === 'work' && s.sides[0]) { const { lane: L } = s.sides[0], m = L.at(L.L / 2, 0, new T.Matrix4()); if (!s.world) m.premultiply(s.F); return around(V().setFromMatrixPosition(m), max(44, L.L * .62)); }
    return around(V(...s.p), s.guest ? 240 : s.tall * 2.1); }
  labels() { if (this.look === 'work' || this.look === 'wall') return []; return this.port.seats.flatMap((q, i) => { const s = this.seats[i]; if (q.state === 'free') return []; return [{ id: `s${i}`, text: q.name ?? NAMES[q.ship], sub: STATE[q.state], at: V(0, s.tall, 0).add(V().setFromMatrixPosition(s.v.g.matrix)), near: true }]; }); }
  see(what) { if (what === 'wall') { this.look = what; return this.aim(V(.8, .22, .55).normalize()); } const n = this.seats.length, g = this.seats.findIndex((s) => s.guest); if (what === 'guest') { this.index = max(0, g); this.look = 'berth'; } else { this.index = this.look === what && what !== 'all' ? (this.index + 1) % n : this.index; this.look = what; } if (what !== 'all') this.aim(this.side()); }
  panel() { const { el } = this, press = (text, on, fn) => el('button', { textContent: text, onclick: () => { fn(); this.change(); }, attr: { 'aria-pressed': on } }), guest = !!this.seats[this.index].guest;
    return el('div', { id: 'port' }, el('p', { className: 'facts', textContent: `Places for ships: ${this.seats.filter((s) => !s.guest).length}. The ships have no air lock and do not touch the station: machine bodies cross the gap, and sealed blocks go from body to body. One small lock outside is for human guests.` }),
      el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'Camera' } }, press('Station', this.look === 'all', () => this.see('all')), press('Place', this.look === 'berth' && !guest, () => this.see('berth')), press('Gap', this.look === 'work', () => this.see('work')), press('Guest', this.look === 'berth' && guest, () => this.see('guest')), this.homes ? press('Fighters', this.look === 'wall', () => this.see('wall')) : ''),
      el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'Speed' } }, ...[1, 4, 16].map((x) => press(`${x}×`, this.speed === x, () => { this.speed = x; })), el('button', { textContent: 'Skip 1 minute', onclick: () => { this.skip(60); this.change(); } })),
      el('p', { className: 'facts', textContent: 'Press Place or Gap again to see the next one.' }), el('div', { id: 'p-berths' }), el('ol', { id: 'p-log', attr: { 'aria-label': 'What happens in the port' } })); }
  refresh(root) { const { el, port } = this, B = root.querySelector('#p-berths'), L = root.querySelector('#p-log'); if (!B) return; const rows = port.seats.map((q, i) => [`${i === this.index ? '› ' : ''}${q.guest ? 'Outside' : `Place ${i + 1}`}`, q.state === 'free' ? 'free' : `${q.name ?? NAMES[q.ship]}, ${STATE[q.state]}`]); rows.push(['Blocks moved', String(port.moved)]);
    const k = rows.flat().join(); if (B.dataset.k !== k) { B.dataset.k = k; B.replaceChildren(...rows.map(([a, b]) => el('p', {}, a, el('span', { textContent: b })))); } const k3 = `${port.log.length}${port.log.at(-1)?.t}`; if (L.dataset.k !== k3) { L.dataset.k = k3; L.replaceChildren(...port.log.slice(-4).map((x) => el('li', { textContent: `${floor(x.t / 60)}:${String(floor(x.t % 60)).padStart(2, '0')}  ${x.text}` }))); } }
}
