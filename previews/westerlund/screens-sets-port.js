// The scenes of the port (12 to 19) for screens-bake.mjs. The contract: screens-scenes.js. The own ship is built from its design, as the fight does it (yard-ship.js)
import { THREE } from './stage.js';
import { V, space, glare } from './show-charts-kit.js';
import { rnd, rockAt, rockGeo, stone, rocks } from './show-sky-kit.js';
import { air, stars, globe, SCENES as SYS } from './screens-scenes.js';
import { loadKit, MODS } from './show-panels-build.js';
import { raise } from './yard-ship.js';
import { screenOf } from './join-yard.js';
import { SEATS } from './ship-rules.js';
import { hulls } from './hub-data.js';
import { RoomArt } from './hub-room-draw.js';
import { DESIGNS } from './hub-room.js';
import { Staff, bodiesFor } from './hub-people.js';
const TAU = Math.PI * 2;
// the ship of the player as a model, and the middle of each module: at['m-<id>.<x>.<t>'] = [x, y, z, half of its length]
export async function own(w, node, at, pre = 'm-') {
  const K = await loadKit(), G = w.game.w, D = screenOf(G.ships[G.me.ship]), m = raise(D, K); node.add(m.G); node.updateMatrixWorld(true);
  for (const i of D.list) { const S = SEATS[i.id], side = S.seat === 'side' || S.seat === 'pair', a = i.t * Math.PI / 2, r = side ? 14 : 0, p = V((i.x + S.len / 2 - D.n / 2) * 12, Math.cos(a) * r, Math.sin(a) * r); at[`${pre}${i.id}.${i.x}.${i.t}`] = [...node.localToWorld(p).toArray(), S.len * 6]; }
  at.ship = [...node.localToWorld(V()).toArray(), D.n * 6]; at.nose = node.localToWorld(V(D.n * 6, 0, 0)).toArray(); at.tail = node.localToWorld(V(-D.n * 6 - 6, 0, 0)).toArray(); return { K, D, ...m };
}
// one shape of the yard: f(k) draws it with the tools of yard.js
const made = (K, f, node, look = 'exu', seed = 5) => { const y = new K.Yard({ slab: '#7d868d', nev: K.fleets[look].pal.trim, ...K.fleets[look].pal }, seed); f(y); const G = K.assemble(y, K.fleets[look].look, seed, 'nmb'); node.add(G); return G; };
const lamp = (S, p, c, k, d = 900) => { const l = new THREE.PointLight(c, k, d, 1.6); l.position.set(...p); S.scene.add(l); return l; };
// a room of the hub with its people, and the light that hub-view.js gives them. at['p<n>'] = the head of the person n
async function chamber(ctx, name, C, more) {
  const R = ctx.R, r = DESIGNS[name], scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(r.lens, 1.92, r.near || .06, 200), art = new RoomArt(THREE, R), A = art.mesh(name), g = new THREE.Group(), at = {}, P = C.id.map((id, i) => ({ id, kind: C.kind[i], dept: C.dept[i], bed: 0, on: true, mood: 60, level: 1 })); scene.add(g); scene.background = new THREE.Color('#05080b');
  while (A.jobs.length) if (!A.jobs[0]()) A.jobs.shift(); await A.ready; g.add(new THREE.Mesh(A.geo, A.mat)); art.tell({ name: 'Second Shift', n: 14, wear: 0, hold: {}, load: 0, people: { n: P.length, on: P.length, off: 0, hurt: 0, short: 0, kinds: {}, mood: 60 }, mods: [] });
  const staff = new Staff(g, r, { weight: 'none' }); await bodiesFor(P); await staff.open(P); for (let i = 0; i < 40; i++) staff.step(.05);
  scene.add(new THREE.HemisphereLight('#c8d8e8', '#5a4a3a', r.people?.fill ?? .4)); const e = await ctx.env?.(); if (e) scene.environment = e; r.lamps.forEach((p, i) => { const l = new THREE.SpotLight(r.people?.tones?.[i] || '#ffe6c4', r.people?.spot ?? 8, 30, 1.25, .8, 1.6); l.position.set(...p); l.target.position.set(p[0] * .7, 0, p[2] - .9); if (!i) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .02; l.shadow.camera.near = .3; } scene.add(l, l.target); }); const glow = new THREE.PointLight('#9fc0d8', r.people?.glow ?? 1.2, 24, 1.8); glow.position.set(0, r.H * .55, (r.F || .5) + 2.5); scene.add(glow);
  cam.position.set(...r.eye); cam.lookAt(...r.look); more?.(cam, scene); cam.updateMatrixWorld(); for (const h of staff.heads) at[`p${P.findIndex((p) => p.id === h.id)}`] = [h.p.x, h.p.y, h.p.z, .16]; return { scene, cam, at, dispose() { staff.dispose(); art.dispose(); }, step(t, dt) { staff.step(dt || .001); } };
}
export const SCENES = {
  // 12: the own ship from the side at the quay, near enough to read each tank
  async stores(ctx, w) {
    const S = space(ctx, null, { fov: 24, near: 4, key: 6.5, fill: 1.5, sun: V(-.5, .62, .6) }), { scene, cam } = S, at = {}, n = new THREE.Group(); scene.add(n); S.L.fill.color.set('#86a4c4'); S.L.fill.groundColor.set('#3c3430');
    scene.add(air({ a: '#0b151d', b: '#22394a', warm: '#d99a68', at: [.86, .30], reach: .5, dust: .9, scale: .75, seed: 23.4, gain: 1 }), stars(800, 41, .8), globe({ r: 5200, at: [900, -5480, -2600], sun: [.35, .42, -.62], deep: '#1c1916', high: '#7a5a40', air: '#9cc0d6', dusk: '#ff9a5a', seed: 8.2, zoom: 6, cloud: .3, thick: .014, gain: .8 }));
    n.rotation.set(.10, -.16, 0); n.position.set(28, 6, 0); const m = await own(w, n, at); m.u.step?.(0, true); lamp(S, [-160, 120, 190], '#fff0dc', 9000); lamp(S, [120, -80, 160], '#9fd4ff', 4200);
    cam.position.set(0, 34, 430); cam.lookAt(0, 2, 0); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { m.u.step?.(t, true); } };
  },
  // 15: the ship in the slip, frames and cranes round it
  async yard(ctx, w) {
    const S = space(ctx, null, { fov: 27, near: 4, key: 3.2, fill: 1.1, sun: V(.45, .72, .35) }), { scene, cam } = S, at = {}, n = new THREE.Group(), slip = new THREE.Group(), r = rnd(3); scene.add(n, slip); S.L.fill.color.set('#7f9cc0'); S.L.fill.groundColor.set('#5a4028');
    scene.add(air({ a: '#0a1016', b: '#1d2c38', warm: '#e0a060', at: [.72, .72], reach: .42, dust: .9, scale: .8, seed: 31.2, gain: .9 }), stars(700, 43, .7)); const m = await own(w, n, at), { K } = m, { M } = K; m.u.step?.(0, true);
    made(K, (k) => { for (const z of [-62, 62]) for (const y of [-52]) k.truss(-190, 190, 7, y, z, 'truss', 1.1, 14); k.truss(-190, 190, 6, 60, -62, 'truss', 1, 14); for (let x = -168; x <= 168; x += 56) { for (const z of [-62]) k.box(x, 4, z, 4.5, 112, 5, 'hull2', M.hull, { bevel: .4 }); k.box(x, -54, 0, 4.5, 4, 124, 'hull2', M.hull, { bevel: .4 }); k.box(x, 60, -44, 4, 4, 40, 'trim', M.hull, { bevel: .4 }); k.box(x, 34, -40, 2, 2, 44, 'dark', M.bare); k.box(x, -30, -40, 2, 2, 44, 'dark', M.bare); for (const y of [20, -20]) k.box(x + 3, y, -59, .6, 1, 2.4, 'window', M.glow); }
      k.box(-20, -40, -70, 330, 1.2, 18, 'slab', M.hull); k.box(20, 66, -20, 10, 7, 12, 'trim', M.haz, { bevel: .5 }); k.box(20, 46, -16, 1.2, 34, 1.2, 'dark', M.bare); k.box(-90, -46, 26, 26, 8, 14, 'c1', M.hull, { bevel: .5 }); k.box(-58, -46, 28, 18, 8, 12, 'slab', M.hull, { bevel: .5 }); k.box(70, -46, 24, 30, 8, 14, 'c1', M.hull, { bevel: .5 }); }, slip, 'exu', 9);
    for (let x = -168; x <= 168; x += 56) { const g = glare('#ffdcae', 15); g.position.set(x, 56, -34); scene.add(g); lamp(S, [x, 46, -26], '#ffdcae', 900, 260); } for (let i = 0; i < 5; i++) { const g = glare('#cfe8ff', 5 + r() * 5); g.position.set([-52, 34, 96, -120, 60][i], [14, 17, -12, -13, 15][i], 13); scene.add(g); lamp(S, [g.position.x, g.position.y, 22], '#bfe0ff', 260, 60); }
    cam.position.set(120, 74, 300); cam.lookAt(-8, -8, 0); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { m.u.step?.(t, true); } };
  },
  // 16 and 15: each part of the builder by itself, on black. The screens cut their pictures from it
  async parts(ctx) {
    const S = space(ctx, null, { fov: 20, near: 4, key: 6.5, fill: 2.4, sun: V(-.5, .6, .6) }), { scene } = S, K = await loadKit(), cam = new THREE.OrthographicCamera(-960, 960, 500, -500, 1, 6000), at = {}; scene.background = new THREE.Color('#000000'); cam.position.set(0, 0, 2000); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const T = hulls(MODS, Object.keys(K.fleets)), l = Object.keys(T).filter((id) => id !== 'plate' && (K.shapes[id] || K.shapes.plain)), cols = 9, cw = 1920 / cols, rh = 1000 / Math.ceil(l.length / cols);
    l.forEach((id, i) => { const n = new THREE.Group(), g = made(K, (k) => (K.shapes[id] || K.shapes.plain(T[id]))(k), n, T[id].from, i + 3), b = new THREE.Box3().setFromObject(g), c = b.getCenter(V()), s = b.getSize(V()), k = Math.min(cw * .74 / Math.hypot(s.x, s.z * .6), rh * .72 / Math.hypot(s.y, s.z * .4)); g.position.sub(c); n.scale.setScalar(k); n.rotation.set(.42, -.55, 0); n.position.set(-960 + (i % cols + .5) * cw, 500 - (Math.floor(i / cols) + .5) * rh, 0); scene.add(n); at[id] = [n.position.x, n.position.y, 0, cw / 2]; });
    return { scene, cam, at, dispose: () => S.free(), step() {} };
  },
  // 18: a ship of each faction round the own company
  async powers(ctx) {
    const S = space(ctx, null, { fov: 27, near: 8, key: 6.5, fill: 2, sun: V(-.35, .75, .5) }), { scene, cam } = S, at = {}, L = ['jsn', 'cng', 'uic', 'asi', 'mma', 'gfd', 'exu', 'spc']; S.L.fill.color.set('#8fa8c8'); S.L.fill.groundColor.set('#4a5a74');
    scene.add(air({ a: '#0a131b', b: '#1f3646', warm: '#a8805f', at: [.5, 1.02], reach: .42, dust: .85, scale: .7, seed: 45.1, gain: .9 }), stars(900, 51, .8));
    const put = async (f, l, x, z, size) => { let s; for (const a of l) { try { s = await S.ship(f, ...a); break; } catch { /* the next model */ } } if (!s) return; const d = s.box.getSize(V()), q = size / Math.max(d.x, d.y * 2.2, d.z * 1.5), c = s.box.getCenter(V()); s.node.scale.setScalar(q); s.node.rotation.set(0, -.35, 0); s.node.updateMatrixWorld(true); s.node.position.set(x, 0, z).sub(c.multiplyScalar(q).applyEuler(s.node.rotation)); s.burn(.2, 0); at[f] = [x, 0, z, size / 2]; };
    for (const [i, f] of L.entries()) { const a = (i / L.length) * TAU - Math.PI / 2; await put(f, f === 'uic' || f === 'asi' ? [['A', 'ship3'], ['A', 'ship2']] : f === 'cng' ? [['P', 'role5'], ['P', 'ship2'], ['A', 'ship2']] : f === 'gfd' ? [['A', 'ship2']] : [['P', 'ship2'], ['A', 'ship2']], Math.cos(a) * 535, Math.sin(a) * 370 + 20, f === 'cng' ? 260 : 205); if (at[f] && f !== 'exu') lamp(S, [at[f][0] - 60, 170, at[f][2] + 150], '#e8f0ff', { asi: 90000, mma: 0, jsn: 14000, spc: 9000, uic: 5000 }[f] || 14000, 420); } await put('nmb', [['P', 'ship2']], 0, 20, 190);
    cam.position.set(-128, 1010, 1570); cam.lookAt(-128, -14, 66); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { for (const s of S.ships) s.burn(.2, t); } };
  },
  // 14: the ship that the player attacked. It got away
  async law(ctx) {
    const S = space(ctx, null, { fov: 27, near: 4, key: 8, fill: 1.3, sun: V(-.7, .35, -.25) }), { scene, cam } = S, at = {}, foe = await S.ship('exu', 'P', 'ship2'); S.L.fill.color.set('#7f9cc0'); S.L.fill.groundColor.set('#3c2a22');
    scene.add(air({ a: '#0a1118', b: '#1e303d', warm: '#d8874f', at: [.30, .70], reach: .42, dust: .95, scale: .8, seed: 52.4, gain: .95 }), stars(900, 61, .9), globe({ r: 2600, at: [2600, 900, -6200], sun: [-.8, .2, .1], deep: '#2a211b', high: '#8a6242', air: '#c9a88a', dusk: '#ff9a5a', seed: 6.6, zoom: 4, cloud: .1, thick: .02, gain: .8 }));
    foe.node.rotation.set(.03, 2.75, 0); foe.node.position.set(150, 40, -120); foe.burn(.9, 0); foe.node.updateMatrixWorld(true); const F = foe.box, m = F.getCenter(V()); at.foe = [...foe.node.localToWorld(m.clone()).toArray(), (F.max.x - F.min.x) / 2]; at['foe-top'] = foe.node.localToWorld(V(m.x, F.max.y, 0)).toArray(); at['foe-nose'] = foe.node.localToWorld(V(F.max.x, 0, 0)).toArray(); at['foe-tail'] = foe.node.localToWorld(V(F.min.x, 0, 0)).toArray();
    const l = F.max.x - F.min.x; cam.position.set(-60, 70, l * 2.5); cam.lookAt(-60, 0, 0); cam.updateMatrixWorld(); lamp(S, [260, 160, 200], '#a9d4ff', 16000); return { scene, cam, at, dispose: () => S.free(), step(t) { foe.burn(.9, t); } };
  },
  // 13: the hold of the own ship with its four people
  crew: (ctx, w) => chamber(ctx, 'hold1', w.view.crew.crew.people, (cam, scene) => { cam.position.set(7.2, 1.95, .55); cam.lookAt(-1.4, 1.25, -2.05); for (const [x, y, z, k] of [[2.6, 2.6, .3, 9], [-2.4, 2.8, .2, 10], [5.6, 2.4, -1.0, 5]]) { const l = new THREE.PointLight('#dfeaff', k, 9, 1.7); l.position.set(x, y, z); scene.add(l); } }),
  // 27: the room of the reactor with the four people
  room: (ctx, w) => chamber(ctx, 'reactor', w.view.crew.crew.people),
  // 17: the star system from low over the plane. The ways to the work rise over it
  async work(ctx, w) { const v = await SYS.system(ctx, w), c = v.cam, C = V(-25, -20, 10); c.fov = 26; c.position.set(330, 330, 940); c.lookAt(C); c.updateProjectionMatrix(); c.updateMatrixWorld(); v.scene.children.find((x) => x.renderOrder === -10)?.removeFromParent(); const s = V().project(c); v.scene.add(air({ a: '#0b131a', b: '#22323c', warm: '#d98a55', at: [(s.x + 1) / 2, (s.y + 1) / 2], reach: .3, dust: .95, scale: .8, seed: 71.4, flat: 1.8, gain: .95 })); return v; },
  // 16: a laboratory
  lab: (ctx, w) => chamber(ctx, 'laboratory', { id: ['l1', 'l2', 'l3'], kind: ['person', 'person', 'cyborg'], dept: ['medical', 'sensors', 'engineering'] }),
  // 19: a rock of ore, and on it the camp that can stand there: made of parts of the yard
  async holdings(ctx, w) {
    const S = space(ctx, null, { fov: 30, near: 2, key: 5, fill: 1, sun: V(-.62, .5, .35) }), { scene, cam } = S, at = {}, K = await loadKit(), r = rnd(12); S.L.fill.color.set('#8fa6c8'); S.L.fill.groundColor.set('#4a3a30');
    scene.add(air({ a: '#0c141b', b: '#24333d', warm: '#d9a070', at: [.80, .80], reach: .5, dust: .95, scale: .75, seed: 61.3, gain: 1 }), stars(700, 71, .8), globe({ r: 1100, at: [-2100, 900, -5200], sun: [-.6, .5, .35], deep: '#3a2a20', high: '#a87a52', air: '#c9a88a', dusk: '#ff9a5a', seed: 3.1, zoom: 3, cloud: .1, thick: .02, gain: .8 }));
    const mat = stone({ color: '#867767', color2: '#3b332d', scale: 70, bump: .4, vein: .2, veinC: '#5a3cff' }), big = new THREE.Mesh(rockGeo(rockAt(5, { lump: 1.1, pits: [[.05, 1, .12, .5, .10], [-.7, .6, .4, .3, .12], [.6, .55, .6, .25, .1]] }), 420, 110, [1.25, .62, 1]), mat); big.position.set(120, -330, -60); scene.add(big); big.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(), low = (x, z) => { ray.set(V(x, 900, z), V(0, -1, 0)); const h = ray.intersectObject(big)[0]; return h ? h.point.y : -200; }, camp = new THREE.Group(), T = hulls(MODS, Object.keys(K.fleets)); scene.add(camp);
    // a camp that nobody has built yet: a drawing of light, not a thing
    const film = new THREE.MeshBasicMaterial({ color: '#9ff0e2', transparent: true, opacity: .016, blending: THREE.AdditiveBlending, depthWrite: false }), wire = new THREE.LineBasicMaterial({ color: '#9ff0e2', transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false }), plan = (g) => { const l = []; g.traverse((o) => o.isMesh && l.push(o)); for (const o of l) { o.material = film; o.castShadow = false; const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 28), wire); if (!o.isInstancedMesh) o.add(e); } };
    const put = (id, x, z, ry, s, name, up = 0) => { const n = new THREE.Group(), g = made(K, (k) => (K.shapes[id] || K.shapes.plain(T[id]))(k), n, T[id].from, 3), b = new THREE.Box3().setFromObject(g), c = b.getCenter(V()); g.position.set(-c.x, -b.min.y, -c.z); n.scale.setScalar(s); n.rotation.y = ry; const y = low(x, z); n.position.set(x, y - 1 + up, z); camp.add(n); plan(g); at[name] = [x, y + (b.max.y - b.min.y) * s * .5, z, Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * s / 2]; };
    put('berths', 60, 60, .3, 1.5, 'beds'); put('green', 92, 34, .3, 1.4, 'beds2'); put('cargo', 150, 84, -.5, 1.4, 'store'); put('cargo', 186, 52, .7, 1.4, 'store2'); put('tank', 20, 20, 1.2, 1.4, 'tank'); put('reactor1', 120, -10, .1, 1.3, 'power'); put('sensor', 210, 0, 0, 1.8, 'ear');
    for (const [x, z] of [[60, 78], [100, 60], [150, 104], [130, 30], [200, 72]]) { lamp(S, [x, low(x, z) + 16, z + 4], '#9ff0e2', 260, 130); } const y0 = low(110, 50); at.camp = [110, y0, 50, 110]; at.rock = [120, -330, -60, 420];
    const geo = [11, 12].map((s) => rockGeo(rockAt(s, { lump: 1.4 }), 1, 10)), m2 = stone({ color: '#7c6e60', color2: '#3a322c', scale: 26, bump: .5, inst: true }); geo.forEach((g, i) => scene.add(rocks(110, g, m2, (_, p, s) => { const z = -900 - r() ** 1.4 * 3600; p.set((r() * 2 - 1) * -z * .7, (r() * 2 - 1) * -z * .22 + 60, z); s.setScalar(5 + 60 * r() ** 5); }, 31 + i)));
    const n = new THREE.Group(); scene.add(n); n.position.set(-30, y0 + 124, 60); n.rotation.set(.04, -.4, .02); n.scale.setScalar(.7); const m = await own(w, n, {}); m.u.step?.(0, true); at.ship = [...n.position.toArray(), 58]; lamp(S, [-60, y0 + 240, 240], '#fff0dc', 9000);
    cam.position.set(0, y0 + 150, 560); cam.lookAt(-10, y0 + 40, 0); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { m.u.step?.(t, true); } };
  },
};
