// The scenes of travel, finds, talks, the ship and the start (1 to 3, 8 to 10, 20 to 27) for screens-bake.mjs. The contract: screens-scenes.js
import { THREE } from './stage.js';
import { V, space, glare } from './show-charts-kit.js';
import { rnd, rockAt, rockGeo, stone, rocks } from './show-sky-kit.js';
import { air, stars, globe } from './screens-scenes.js';
import { own, chamber, made } from './screens-sets-port.js';
import { loadKit } from './show-panels-build.js';
import { Film } from './show-damage-kit.js';
import { HULLS } from './intel-data.js';
import { BACKGROUNDS } from './backgrounds.js';
import { view as formView } from './kilo-forms.js';
const lamp = (S, p, c, k, d = 900) => { const l = new THREE.PointLight(c, k, d, 1.6); l.position.set(...p); S.scene.add(l); return l; };
const field = (scene, seed, n, put, size, c = '#7c6e60') => { const m = stone({ color: c, color2: '#3a322c', scale: 26, bump: .5, inst: true }); [seed, seed + 1].forEach((s, i) => scene.add(rocks(n, rockGeo(rockAt(s, { lump: 1.4 }), 1, 10), m, put(size), 31 + i))); };
const fit = (s, size) => { const d = s.box.getSize(V()), q = size / Math.max(d.x, d.y, d.z), c = s.box.getCenter(V()); s.node.scale.setScalar(q); return c.multiplyScalar(-q); };
// the pod that saves the player
const podOf = (K, g) => made(K, (k) => { const { M } = K, W = M.glow; k.cyl(-24, 22, 24, 21, 0, 0, 'hull', M.hull); k.cyl(-17, -10, 25.2, 25, 0, 0, 'trim', M.haz); k.cyl(22, 36, 21, 12, 0, 0, 'hull2', M.hull); k.cyl(36, 40, 12.6, 12.6, 0, 0, 'dark', M.bare); k.cyl(-31, -24, 28, 27, 0, 0, 'dark', M.bare); k.cyl(-41, -31, 9, 13, 0, 0, 'dark', M.bare); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832 + .2, y = Math.cos(a), z = Math.sin(a); k.box(0, y * 23.6, z * 23.6, 40, 2.6, 2.6, 'dark', M.bare); if (i % 2) { k.cyl(-15, 9, 3.4, 3.4, y * 28, z * 28, 'hull2', M.hull); k.cyl(-20, -15, 4.4, 2, y * 28, z * 28, 'dark', M.bare); } else for (const x of [2, 12]) k.box(x, y * 23.4, z * 23.4, 4.6, 3, 3, 'window', W); } k.cyl(18, 21, 22.4, 22, 0, 0, 'dark', M.bare); k.box(15, 34, 0, 1, 26, 1, 'dark', M.bare); k.box(15, 40, 0, 5, .8, .8, 'dark', M.bare); }, g, 'exu', 6);
export const SCENES = {
  // 8: the own ship from behind, and far away the world to which the trip goes. s0 to s11: the stops on the way
  async trip(ctx, w) {
    const S = space(ctx, null, { fov: 32, near: 4, key: 6, fill: 1.5, sun: V(.35, .45, .1) }), { scene, cam } = S, at = {}, n = new THREE.Group(), r = rnd(5); scene.add(n); S.L.fill.color.set('#86a4c4'); S.L.fill.groundColor.set('#4a3a30'); const P = V(1560, 210, -3300);
    scene.add(air({ a: '#0a131b', b: '#20333f', warm: '#d08a5c', at: [.62, .52], reach: .42, dust: .95, scale: .85, seed: 81.3, gain: 1 }), stars(1000, 81, .9), globe({ r: 400, at: P.toArray(), sun: [-.7, .35, .55], deep: '#1a2c40', high: '#7fa3c0', air: '#a9d4ec', dusk: '#ffb27a', seed: 5.1, zoom: 2.2, cloud: .55, thick: .03, gain: .95 }));
    { const P0 = [], C = []; for (let i = 0; i < 60000; i++) { const a = r() * 6.2832, d = 560 + 380 * r(), k = (.25 + .5 * r()) * (Math.sin(d * .09) > -.4 ? 1 : .25), v = V(Math.cos(a) * d, 0, Math.sin(a) * d).applyEuler(new THREE.Euler(.42, 0, -.3)).add(P); P0.push(...v.toArray()); C.push(k, k * .9, k * .78); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .5, depthWrite: false }))); }
    n.position.set(-62, -44, -70); n.rotation.set(.10, 1.0, .12); const m = await own(w, n, at); m.u.step?.(0, true); lamp(S, [-260, 90, 160], '#ffe6cc', 9000); lamp(S, [40, -90, 60], '#9fd4ff', 3600); const a = V(...at.nose), c = V(-250, 560, -1900), e = V(P.x - 400, P.y + 120, P.z + 300); for (let i = 0; i <= 15; i++) { const t = i / 15, k = 1 - t; at[`s${i}`] = [k * k * a.x + 2 * k * t * c.x + t * t * e.x, k * k * a.y + 2 * k * t * c.y + t * t * e.y, k * k * a.z + 2 * k * t * c.z + t * t * e.z]; } at.goal = [...P.toArray(), 400];
    cam.position.set(-60, 60, 330); cam.lookAt(30, 10, -400); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { m.u.step?.(t, true); } };
  },
  // 9: the own ship under way, near, from the front. The light of the star lies behind it
  async way(ctx, w) {
    const S = space(ctx, null, { fov: 30, near: 4, key: 7.5, fill: 1.2, sun: V(-.55, .3, -.55) }), { scene, cam } = S, at = {}, n = new THREE.Group(), r = rnd(9); scene.add(n); S.L.fill.color.set('#7f9cc0'); S.L.fill.groundColor.set('#4a3428');
    scene.add(air({ a: '#0b131a', b: '#26343c', warm: '#e09a62', at: [.24, .66], reach: .40, dust: 1, scale: .9, seed: 91.7, gain: 1 }), stars(900, 91, .9)); const g = glare('#ffdcae', 520); g.position.set(-1500, 420, -3000); scene.add(g);
    field(scene, 21, 130, (z) => (_, p, s) => { const d = -500 - r() ** 1.3 * 3800; p.set((r() * 2 - 1) * -d * .75, (r() * 2 - 1) * -d * .10 - 90, d); s.setScalar(3 + z * r() ** 6); }, 46);
    n.position.set(60, 4, 0); n.rotation.set(.04, -.62, .05); const m = await own(w, n, at); m.u.step?.(0, true); lamp(S, [220, 120, 260], '#fff0dc', 12000); lamp(S, [20, -120, 180], '#9fd4ff', 4200);
    cam.position.set(20, 22, 330); cam.lookAt(12, 8, 0); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { m.u.step?.(t, true); } };
  },
  // 10: a ship without a flag stands on the way. The own ship lies in front, from behind
  async stop(ctx, w) {
    const S = space(ctx, null, { fov: 32, near: 3, key: 5.5, fill: 1, sun: V(.6, .4, -.1) }), { scene, cam } = S, at = {}, n = new THREE.Group(), r = rnd(14); scene.add(n); S.L.fill.color.set('#7f9cc0'); S.L.fill.groundColor.set('#4a3428');
    scene.add(air({ a: '#0a1117', b: '#222f36', warm: '#d97f4c', at: [.70, .56], reach: .36, dust: 1, scale: .95, seed: 101.2, gain: .95 }), stars(900, 101, .8));
    field(scene, 33, 150, (z) => (_, p, s) => { const d = -260 - r() ** 1.2 * 3000; let x = (r() * 2 - 1) * -d * .72; if (d > -1500 && Math.abs(x) < 420) x += x < 0 ? -560 : 520; p.set(x, (r() * 2 - 1) * -d * .30 - 20, d); s.setScalar(4 + z * r() ** 5); }, 74);
    const big = new THREE.Mesh(rockGeo(rockAt(8, { lump: 1.2 }), 92, 50), stone({ color: '#7c6e60', color2: '#3a322c', scale: 60, bump: .5 })); big.position.set(-215, 52, -470); scene.add(big); at.rock = [-215, 52, -470, 92];
    n.position.set(-10, -40, -20); n.rotation.set(.08, 1.12, .10); n.scale.setScalar(.8); const m = await own(w, n, at); m.u.step?.(0, true); lamp(S, [-240, 70, 220], '#ffe6cc', 9000); lamp(S, [90, -70, 150], '#9fd4ff', 3200);
    const foe = await S.ship('spc', 'R', 'role1'), c = fit(foe, 170); foe.node.rotation.set(.05, 2.45, 0); foe.node.position.set(300, 95, -560); foe.burn(.8, 0); void c; lamp(S, [250, 190, -420], '#ffd0a0', 14000, 500); at.foe = [300, 95, -560, 85];
    cam.position.set(-20, 40, 350); cam.lookAt(40, 26, -300); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { m.u.step?.(t, true); foe.burn(.8, t); } };
  },
  // 24: one deck of the Guild, and round it a ship of each of the four families. Your goods lie on the left, theirs on the right
  async talk(ctx) {
    const S = space(ctx, null, { fov: 30, near: 8, key: 5.5, fill: 1.1, sun: V(-.5, .42, .15) }), { scene, cam } = S, at = {}, K = await loadKit(), n = new THREE.Group(), r = rnd(12); S.L.fill.color.set('#7f9cc0'); S.L.fill.groundColor.set('#5a4030'); scene.add(n);
    scene.add(air({ a: '#0b1218', b: '#26343a', warm: '#e0935a', at: [.46, .62], reach: .44, dust: 1, scale: .85, seed: 104.6, gain: 1.05 }), stars(900, 104, .9)); { const g = glare('#ffdcae', 420); g.position.set(-300, 500, -4200); scene.add(g); }
    made(K, (k) => { const { M } = K; k.box(0, -6, 0, 430, 12, 210, 'hull2', M.hull, { bevel: 2 }); for (const z of [-104, 104]) { k.truss(-214, 214, 9, -16, z, 'truss', 1.2, 18); for (let x = -200; x <= 200; x += 25) k.box(x, 1.4, z * .985, 9, 1.4, 2, 'window', M.glow); } for (const z of [-88, 88]) k.box(0, .5, z, 410, .6, 5, 'trim', M.haz); for (const x of [-140, -70, 0, 70, 140]) k.box(x, .4, 0, 1.4, .4, 170, 'dark', M.bare); for (const [x, z] of [[-206, -96], [206, -96], [-206, 96], [206, 96]]) { k.box(x, 26, z, 5, 54, 5, 'dark', M.bare); k.box(x, 54, z, 9, 4, 9, 'window', M.glow); }
      const pile = (x0, l) => l.forEach(([col, nx, nz, ny], i) => { for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) for (let c = 0; c < ny - (r() < .35 ? 1 : 0); c++) { const x = x0 + (i % 2) * 74 + a * 25 - 40, z = -46 + Math.floor(i / 2) * 62 + b * 14, y = 7 + c * 13; k.box(x, y, z, 23, 12, 12, col, M.box, { bevel: .7 }); k.box(x - 11.7, y, z, .5, 10.5, 10.5, 'dark', M.bare); } }); pile(-150, [['hull', 2, 3, 3], ['trim', 2, 2, 2], ['hull2', 2, 2, 1], ['hull', 2, 3, 2]]); pile(76, [['trim', 2, 3, 2], ['hull', 2, 3, 3], ['trim', 2, 2, 1], ['hull2', 2, 2, 2]]); }, n, 'spc', 9);
    const ships = [['P', 'ship1', [-540, 168, -600], .42, 345], ['P', 'ship2', [-205, 232, -680], .18, 390], ['A', 'ship1', [205, 232, -680], -.18, 390], ['B', 'ship1', [560, 168, -600], -.42, 320]]; for (const [i, [l, m, p, yaw, size]] of ships.entries()) { const s = await S.ship('spc', l, m), c = fit(s, size), g = new THREE.Group(); s.node.position.copy(c); g.add(s.node); g.position.set(...p); g.rotation.set(.04, yaw + (i > 1 ? Math.PI : 0), 0); scene.add(g); s.burn(0, 0); at[`f${i}`] = [...p, size / 2]; lamp(S, [p[0] * .8, p[1] + 170, p[2] + 260], i % 2 ? '#ffd9b0' : '#d6e6ff', 52000, 760); }
    lamp(S, [-110, 130, 70], '#ffe2bc', 17000, 420); lamp(S, [120, 130, 70], '#ffe2bc', 17000, 420); at.mine = [-112, 40, 10, 70]; at.theirs = [112, 40, 10, 70]; at.deck = [0, 0, 0, 215]; cam.position.set(0, 290, 860); cam.lookAt(0, 62, -120); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step() {} };
  },
  // 25: a Xenoform, and the own ship in front of it
  async xeno(ctx, w) {
    const S = space(ctx, null, { fov: 30, near: 4, key: 6.5, fill: 1.3, sun: V(-.5, .6, .35) }), { scene, cam } = S, at = {}, n = new THREE.Group(); scene.add(n); S.L.fill.color.set('#8a86b8'); S.L.fill.groundColor.set('#2a2036');
    scene.add(air({ a: '#090c12', b: '#262338', warm: '#8a6fb0', at: [.60, .60], reach: .46, dust: 1, scale: .8, seed: 111.4, gain: .95 }), stars(900, 111, .8)); const f = await S.ship('xft', 'B', 'station2'); fit(f, 500); f.node.rotation.set(.06, .5, -.05); f.node.position.set(330, 62, -1250); at.xeno = [330, 62, -1250, 250]; lamp(S, [100, 500, -300], '#b9a4ff', 160000, 2600); lamp(S, [900, -300, -500], '#ffc9a0', 60000, 1800);
    n.position.set(-40, -58, 0); n.rotation.set(.10, .95, .08); n.scale.setScalar(.6); const m = await own(w, n, at); m.u.step?.(0, true); lamp(S, [-240, 40, 200], '#ffe6cc', 7000);
    cam.position.set(0, 20, 400); cam.lookAt(40, 30, -300); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { m.u.step?.(t, true); f.burn?.(0, t); } };
  },
  // 26: the whole own ship, near
  async hub(ctx, w) {
    const S = space(ctx, null, { fov: 30, near: 2, key: 6, fill: 1.6, sun: V(-.3, .7, .6) }), { scene, cam } = S, at = {}, n = new THREE.Group(); scene.add(n); S.L.fill.color.set('#86a4c4'); S.L.fill.groundColor.set('#3c3430');
    scene.add(air({ a: '#0a131a', b: '#1d303c', warm: '#c98f62', at: [.12, .90], reach: .46, dust: .8, scale: .8, seed: 121.9, gain: .9 }), stars(800, 121, .8)); n.rotation.set(.16, -.52, .04); n.position.set(28, 8, 0); const m = await own(w, n, at); m.u.step?.(0, true); lamp(S, [-120, 120, 180], '#fff0dc', 9000); lamp(S, [140, 60, 200], '#fff0dc', 7000); lamp(S, [60, -110, 120], '#9fd4ff', 4200);
    cam.position.set(6, 40, 262); cam.lookAt(2, 4, 0); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { m.u.step?.(t, true); } };
  },
  room: (ctx, w) => chamber(ctx, 'reactor', people(w, 'reactor1.2.0')),
  // 27, when a robot works there
  room2: (ctx, w) => chamber(ctx, 'reactor', people(w, 'drive2.0.0')),
  // 20: nobody knows what it is. One thing of the makers, far away and against the light
  async search(ctx) {
    const S = space(ctx, null, { fov: 28, near: 8, key: 5, fill: .5, sun: V(.2, .3, -.9) }), { scene, cam } = S, f = await S.ship('dem', 'A', 'ship2'); scene.add(air({ a: '#090f15', b: '#1b2d38', warm: '#c79a72', at: [.60, .58], reach: .52, dust: 1, scale: .7, seed: 131.5, gain: 1.05 }), stars(1300, 131, 1)); fit(f, 620); f.node.rotation.set(.18, .7, .1); f.node.position.set(380, 130, -2300); const g = glare('#ffd9ae', 420); g.position.set(400, 150, -2900); scene.add(g);
    cam.position.set(0, 0, 400); cam.lookAt(0, 0, -600); cam.updateMatrixWorld(); return { scene, cam, at: { thing: [380, 130, -2300, 310] }, dispose: () => S.free(), step() {} };
  },
  // 21: the ship that lost the fight at South Shoal. m0 to m22: its modules, where they are now
  async wrecks(ctx) {
    const f = new Film(ctx, { loop: 30, still: 9, fov: 27, sky: { dust: .2 }, sun: 1.3, fill: 1.2 }), a = await f.ship('uic', 'A', 'ship2', { yaw: .42, p: [30, 10, 0] }), P = V(), at = {}; f.scene.background = null; if (f.stars) f.stars.visible = false;
    f.scene.add(air({ a: '#0c1319', b: '#25343c', warm: '#d99a68', at: [.86, .80], reach: .5, dust: .95, scale: .8, seed: 141.2, gain: 1 }), stars(900, 141, .9), globe({ r: 5200, at: [-2600, -5700, -5200], sun: [.6, .5, .1], deep: '#2a211b', high: '#8a6242', air: '#c9a88a', dusk: '#ff9a5a', seed: 6.6, zoom: 5, cloud: .2, thick: .014, gain: .8 })); f.light(V(30, 40, 0), 420);
    f.on(.6, () => { const p = a.hit(-20, 8, 16, 'rail', [0, 0, -1]) || [0, 0, 0]; a.world(p, P); f.boom(P, 9, { embers: 50, gas: 6 }); }); f.on(1.1, () => { a.dark(); a.part(8, { e: .42, r: 36 }); a.bite(a.cell(62, 6, 30)?.u.cells[a.cell(62, 6, 30).i] || [62, 6, 20], 17); });
    const v = f.view(); f.shot = () => { f.look(-30, 80, 470, -48, 4, 0, 27); }; f.shot(); const now = async () => { a.G.updateMatrixWorld(true); at.wreck = [...a.world(a.sim.main.p, V()).toArray(), 100]; HULLS['uic-A-ship2'].parts.forEach((g, i) => { const p = a.now(a.cell(...g.p)); at[`m${i}`] = p ? a.world(p, V()).toArray() : a.world(V(...g.p), V()).toArray(); }); return at; };
    return { scene: v.scene, cam: v.cam, eye: f.cam, at: now, seconds: 6, step: v.step, dispose: v.dispose };
  },
  // 22: a kilo structure in its place (kilo-forms.js). What stands is a thing; the rest is a drawing of light. [form, how much of it stands, along which axis, how bright the drawing is, how far the picture moves]
  ...Object.fromEntries(Object.entries({ works: ['uicC', .5, 0, .03, -150], works2: ['jsnC', .5, 0, .2, -290], works3: ['cngA', .5, 1, .12, -160], works4: ['exuB', .5, 0, .12, -120], works5: ['nmbB', 0, 0, .2, -230] }).map(([id, [form, done, axis, glow, left]]) => [id, async (ctx) => {
    const F = await formView(ctx, form, 'whole', { bare: form === 'jsnC' }), l = []; F.scene.traverse((o) => { const n = o.geometry?.attributes?.position?.count || 0; if (o.isMesh && n > 300 && o.castShadow) l.push([n, o]); }); l.sort((a, b) => b[0] - a[0]); const o = l[0][1], g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = g.attributes.position, T = P.count / 3, mid = Array.from({ length: T }, (_, i) => (P.array[i * 9 + axis] + P.array[i * 9 + 3 + axis] + P.array[i * 9 + 6 + axis]) / 3), cut = done ? [...mid].sort((a, b) => a - b)[Math.floor(T * done)] : -1e9;
    const part = (on) => { const q = new THREE.BufferGeometry(), keep = mid.map((v, i) => [v, i]).filter(([v]) => (v <= cut) === on).map((v) => v[1]); for (const [k, a] of Object.entries(g.attributes)) { const n = a.itemSize * 3, b = new a.array.constructor(keep.length * n); keep.forEach((i, w) => b.set(a.array.subarray(i * n, i * n + n), w * n)); q.setAttribute(k, new THREE.BufferAttribute(b, a.itemSize, a.normalized)); } return q; };
    const light = part(false); o.geometry = part(true); o.add(new THREE.Mesh(light, new THREE.MeshBasicMaterial({ color: '#9ff0e2', transparent: true, opacity: glow * .1, blending: THREE.AdditiveBlending, depthWrite: false, side: 2 })), ...(light.attributes.position.count > 9e5 ? [] : [new THREE.LineSegments(new THREE.EdgesGeometry(light, 25), new THREE.LineBasicMaterial({ color: '#9ff0e2', transparent: true, opacity: glow, blending: THREE.AdditiveBlending, depthWrite: false }))])); F.step(); { const d = F.scene.children.find((q) => q.renderOrder === -5); if (d) d.visible = false; if (form === 'jsnC') F.scene.add(globe({ r: 5.2e4, at: [1.15e5, 5e3, -1.35e5], sun: [-.42, .4, .8], deep: '#5a3a26', high: '#c99a6a', air: '#e8c9a0', dusk: '#ff9a5a', seed: 4.4, zoom: 2.2, cloud: .6, thick: .012, gain: .8 })); F.scene.add(air({ a: '#0a131b', b: '#20333f', warm: '#d99a68', at: [.86, .74], reach: .46, dust: .9, scale: .8, seed: 151.8 + done * axis, gain: 1 }), stars(900, 151, .9)); if (!done) for (const q of F.scene.children) if (q !== o && q.own && q.material.isShaderMaterial && !q.renderOrder) q.visible = false; F.cam.setViewOffset(1920, 1000, left, 0, 1920, 1000); } const b = new THREE.Box3().setFromBufferAttribute(P), c = b.getCenter(V());
    return { scene: F.scene, cam: F.cam, at: { work: [...c.toArray(), b.getSize(V()).length() / 2] }, dispose: F.dispose, step() {} };
  }])),
  // 23: the pod of the player, and far away the ship that heard its call
  async rescue(ctx) {
    const S = space(ctx, null, { fov: 30, near: 1, key: 6, fill: 1, sun: V(-.55, .5, .2) }), { scene, cam } = S, at = {}, g = new THREE.Group(); S.L.fill.color.set('#7f9cc0'); S.L.fill.groundColor.set('#4a3428');
    scene.add(air({ a: '#090f14', b: '#1f2d35', warm: '#d08a5c', at: [.22, .72], reach: .38, dust: .95, scale: .9, seed: 161.3, gain: .95 }), stars(1300, 161, 1)); const h = await S.ship('exu', 'P', 'role4'); fit(h, 260); h.node.rotation.set(.03, -2.3, 0); h.node.position.set(560, 170, -1500); h.burn(1, 0); at.foe = [560, 170, -1500, 130]; lamp(S, [420, 320, -1250], '#cfe4ff', 60000, 900);
    const K = await loadKit(); g.add(podOf(K, g)); const b = glare('#ff9a5a', 26); b.position.set(15, 48, 0); g.add(b); lamp(S, [20, 56, 20], '#ff9a5a', 700, 160);
    g.position.set(-52, -22, 60); g.rotation.set(.35, -.55, .22); scene.add(g); lamp(S, [-150, 90, 220], '#ffe6cc', 9000); lamp(S, [90, -60, 160], '#9fd4ff', 2600); at.pod = [-52, -22, 60, 46]; g.updateMatrixWorld(true); at.lamp = g.localToWorld(V(15, 48, 0)).toArray();
    cam.position.set(0, 8, 300); cam.lookAt(10, 6, 0); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { h.burn(1, t); } };
  },
  // 1: the small ship, the large world, and the light behind it
  async title(ctx, w) {
    const S = space(ctx, null, { fov: 30, near: 4, key: 8, fill: .8, sun: V(.72, .22, -.45) }), { scene, cam } = S, at = {}, n = new THREE.Group(), r = rnd(3); scene.add(n); S.L.fill.color.set('#6f8fb4'); S.L.fill.groundColor.set('#5a3a28');
    scene.add(air({ a: '#080e14', b: '#1f333f', warm: '#f0a264', at: [.80, .56], reach: .44, dust: 1, scale: .75, seed: 171.6, gain: 1.1 }), stars(1200, 171, 1), globe({ r: 5200, at: [2700, -4300, -7200], sun: [.62, .62, -.72], deep: '#14110f', high: '#7a553a', air: '#ffc08a', dusk: '#ff8a4a', seed: 2.9, zoom: 6, cloud: .3, thick: .016, gain: .85 })); const g = glare('#ffe2bc', 760); g.position.set(3000, 900, -6200); scene.add(g);
    field(scene, 51, 90, (z) => (_, p, s) => { const d = -700 - r() ** 1.2 * 4200; p.set((r() * 2 - 1) * -d * .8, (r() - .62) * -d * .22, d); s.setScalar(4 + z * r() ** 6); }, 60);
    n.position.set(60, 0, -120); n.rotation.set(.06, -2.45, .10); const m = await own(w, n, at); m.u.step?.(0, true); lamp(S, [200, 80, -40], '#ffd0a0', 16000); lamp(S, [-120, -60, 60], '#7fb4e0', 5200);
    cam.position.set(0, 10, 330); cam.lookAt(0, 30, -300); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { m.u.step?.(t, true); } };
  },
  // 2: the air behind the ships of the backgrounds
  async begin(ctx) { const S = space(ctx, null, { fov: 30, near: 4 }), { scene, cam } = S; scene.add(air({ a: '#0a131a', b: '#22353f', warm: '#c98f62', at: [.66, .62], reach: .5, dust: .95, scale: .7, seed: 181.4, gain: .95 }), stars(1000, 181, .9)); cam.position.set(0, 0, 400); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); return { scene, cam, at: {}, dispose: () => S.free(), step() {} }; },
};
// the first ship of each background, on black: six pictures with four places each, the ships of the families last. at[id] = its cell
const people = (w, key) => { const C = w.view.crew.crew.people, at = w.view.hub.at, l = C.id.map((id, i) => i).filter((i) => at[C.id[i]] === key); return Object.fromEntries(Object.entries(C).map(([k, v]) => [k, Array.isArray(v) ? l.map((i) => v[i]) : v])); };
[0, 1, 2, 3, 4, 5].forEach((page) => { SCENES[`ships${page + 1}`] = async (ctx) => {
  const S = space(ctx, null, { fov: 20, near: 4, key: 7, fill: 1.6, sun: V(-.4, .6, .6) }), { scene } = S, cam = new THREE.PerspectiveCamera(7.153, 1.92, 100, 14000), at = {}; scene.background = new THREE.Color('#000000'); cam.position.set(0, 0, 8000); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); const l = [...Object.entries(BACKGROUNDS), ...['varga', 'castellane'].map((f) => [`spc.born/${f}`, BACKGROUNDS['spc.born'].families[f]])].slice(page * 4, page * 4 + 4), burn = [];
  for (const [i, [id, b]] of l.entries()) { const p = b.ship.split('/'), q = p.length === 2 ? [p[0], 'P', p[1]] : p, X = -480 + (i % 2) * 960, Y = 250 - Math.floor(i / 2) * 500; if (b.ship === 'pod') { const g = new THREE.Group(); scene.add(g); g.add(podOf(await loadKit(), g)); g.scale.setScalar(4.6); g.rotation.set(.3, -.55, .1); g.position.set(X, Y - 20, 0); at[id] = [X, Y, 0, 480]; continue; } let s = null; for (const a of [...(b.ship === 'spc/A/craft1' ? [['spc', 'P', 'craft1']] : []), q, [q[0], 'A', q[2]], [q[0], 'P', q[2]], [q[0], 'P', 'ship1']]) { try { s = await S.ship(...a); break; } catch (x) { console.log(id, x.message); } } if (!s) continue; const d = s.box.getSize(V()), k = Math.min(760 / Math.hypot(d.x, d.z * .6), 380 / Math.hypot(d.y, d.z * .5)), c = s.box.getCenter(V()), g = new THREE.Group(); at[id] = [X, Y, 0, 480]; s.node.position.copy(c.multiplyScalar(-1)); scene.add(g); g.add(s.node); g.scale.setScalar(k); g.rotation.set(.26, -.52, .03); g.position.set(X, Y, 0); if (q[0] === 'cng') { g.rotation.set(1.0, -.5, .25); g.scale.setScalar(k * 1.75); } if (['cng', 'asi'].includes(q[0])) for (const [x, y, z] of [[-260, 260, 420], [240, 120, 380], [0, -260, 300]]) lamp(S, [X + x, Y + y, z], '#dfeaf4', q[0] === 'asi' ? 1100000 : 320000, y < 0 ? 330 : 520); s.burn(.5, 0); burn.push(s); }
  return { scene, cam, at, dispose: () => S.free(), step(t) { for (const s of burn) s.burn(.5, t); } };
}; });
