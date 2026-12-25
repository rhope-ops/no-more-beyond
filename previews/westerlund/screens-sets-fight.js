// The scenes of the fight screens (28, 30, 31, 32) for screens-bake.mjs. The contract: screens-scenes.js
import { V, space } from './show-charts-kit.js';
import { air, stars, globe } from './screens-scenes.js';
import { Film } from './show-damage-kit.js';
import { VIEW } from './screens-view.js';
const parts = async (node, at, box) => { const { duel } = await import('./one-fight.js'), put = (k, p) => { at[k] = node.localToWorld(V(...p)).toArray(); }; for (const g of duel().view().parts) put(`foe-${g.id}`, g.p); put('foe', [(box.max.x + box.min.x) / 2, 0, 0]); put('foe-nose', [box.max.x, 0, 0]); put('foe-tail', [box.min.x, 0, 0]); put('foe-top', [0, box.max.y, 0]); put('foe-low', [0, box.min.y, 0]); };
// the 14 km of a fight, in units of 20 m. The ships are drawn five times larger than they are. The same places as in one-battle.js
export const LARGE = [['me', 'nmb-P-role5', [0, 0, 0], 0], ['wing', 'nmb-P-ship2', [-90, 40, 210], .1], ['ally', 'uic-A-ship3', [60, -30, -260], .05], ['a', 'mma-P-role5', [700, 60, -60], Math.PI + .15], ['b', 'mma-P-ship2', [620, -40, 250], Math.PI - .2], ['c', 'exu-P-role5', [790, 90, -330], Math.PI + .3]];
export const SCENES = {
  // 28: the other ship, near and large, before anything happens
  async before(ctx) {
    const S = space(ctx, null, { fov: 29, near: 8, key: 9, fill: 1.6, sun: V(-.55, .5, .55) }), { scene, cam } = S, foe = await S.ship('gfd', 'A', 'ship2'), at = {}; S.L.fill.color.set('#7f8fc0'); S.L.fill.groundColor.set('#5a3a2a');
    scene.add(air({ a: '#0c1119', b: '#232c3a', warm: '#c98a5a', at: [.62, .98], reach: .55, dust: .85, scale: .75, seed: 12.7, gain: 1 }), stars(900, 21, .9), globe({ r: 5200, at: [3300, -5000, -5200], sun: [-.7, .5, .15], deep: '#1a1512', high: '#6d5038', air: '#c9a27a', dusk: '#ff8a4a', seed: 5.4, zoom: 6, cloud: .15, thick: .012, gain: .75 }));
    foe.node.rotation.set(.04, 2.55, 0); foe.node.position.set(130, 70, 0); foe.node.updateMatrixWorld(true); foe.burn(.35, 0); cam.position.set(-40, 60, 1130); cam.lookAt(-70, -30, 0); cam.updateMatrixWorld(); await parts(foe.node, at, foe.box);
    return { scene, cam, at, dispose: () => S.free(), step(t) { foe.burn(.35, t); } };
  },
  // 30: three against three. Each ship stands where the rules have it
  async large(ctx) {
    const S = space(ctx, null, { fov: 30, near: 4, key: 8, fill: 1.8, sun: V(-.35, .7, .4) }), { scene, cam } = S, at = {}; S.L.fill.color.set('#8fa8c8'); S.L.fill.groundColor.set('#40506a');
    scene.add(air({ a: '#0b1219', b: '#1c2f3c', warm: '#b0785a', at: [.86, .90], reach: .5, dust: .95, scale: .9, seed: 17.3, gain: 1 }), stars(900, 33, .8));
    for (const [k, id, p, yaw] of LARGE) { const [f, l, n] = id.split('-'), s = await S.ship(f, l, n), z = 150 / (s.box.max.x - s.box.min.x) * ({ ship1: .6, ship2: .85, ship3: 1.6 }[n] || 1) * (k === 'ally' ? 1 / .85 : 1); s.node.scale.setScalar(z); s.node.rotation.y = yaw; s.node.position.set(...p); s.node.updateMatrixWorld(true); s.burn(.6, 0); at[k] = [...p, 75]; }
    cam.position.set(150, 560, 1150); cam.lookAt(340, -70, 0); cam.updateMatrixWorld(); return { scene, cam, at, dispose: () => S.free(), step(t) { for (const s of S.ships) s.burn(.6, t); } };
  },
  // 31: only the place of the fight. The ships, the shots and the shields are live (screens-film.js), and the eye is the same (screens-view.js). me, foe: the ships, -a and -b their ends
  async film(ctx) {
    const S = space(ctx, null, { fov: VIEW.fov, near: 8, key: 9, fill: 1.4, sun: V(-.55, .75, .35) }), { scene, cam } = S, at = {}, foe = [VIEW.gap, 0, VIEW.side];
    scene.add(air({ a: '#0b1017', b: '#1d2a38', warm: '#d98a55', at: [.70, .60], reach: .38, dust: .85, scale: .8, seed: 8.8, gain: 1 }), stars(900, 40, .8), globe({ r: 9000, at: [5200, -9700, -9000], sun: [-.5, .6, .4], deep: '#0a1a24', high: '#24465a', air: '#6fb0c8', dusk: '#ff9a5a', seed: 7.7, zoom: 8, cloud: .8, thick: .012, gain: .7 }));
    cam.position.set(...VIEW.cam); cam.lookAt(...VIEW.aim); cam.updateMatrixWorld(); for (const [k, c, [yaw, a, b, r]] of [['me', [0, 0, 0], VIEW.hulls[0]], ['foe', foe, VIEW.hulls[1]]]) { const end = (x) => [c[0] + Math.cos(yaw) * x, c[1], c[2] - Math.sin(yaw) * x, r]; at[k] = [...c, r]; at[`${k}-a`] = end(a); at[`${k}-b`] = end(b); }
    return { scene, cam, at, dispose: () => S.free(), step() {} };
  },
  // 32: what is left of the other ship
  async after(ctx) {
    const f = new Film(ctx, { loop: 30, still: 9, fov: 27, sky: { dust: .2 }, sun: 1.25, fill: 1.1 }), a = await f.ship('gfd', 'A', 'ship2', { yaw: .5, p: [60, 40, 0] }), P = V(), at = {}; f.scene.background = null; if (f.stars) f.stars.visible = false;
    f.scene.add(air({ a: '#0c1218', b: '#22303a', warm: '#c9905f', at: [.30, .86], reach: .5, dust: .9, scale: .7, seed: 22.1, gain: 1 }), stars(900, 51, .9), globe({ r: 7000, at: [1500, -7900, -4600], sun: [-.6, .5, .3], deep: '#141a1c', high: '#4a5a58', air: '#9ac0bc', dusk: '#ff9a5a', seed: 4.4, zoom: 7, cloud: .5, thick: .012, gain: .7 })); f.light(V(60, 40, 0), 520);
    f.on(.6, () => { for (const x of [-180, -34, 28, 104]) { const p = a.hit(x, 16, 46, 'torpedo', [0, 0, -1]); a.world(p, P); f.boom(P, 24, { embers: 90, gas: 14 }); } }); f.on(1.1, () => { a.dark(); a.part(20, { e: 1.1, r: 60 }); }); f.on(1.5, () => { a.hit(150, 0, 40, 'torpedo', [0, 0, -1]); });
    f.shot = () => { f.look(-120, 130, 1330, -190, 0, 0, 27); }; const v = f.view(); f.shot(); const now = async () => { const { duel } = await import('./one-fight.js'), B = a.sim.bodies.filter((b) => b.chunks.size).sort((x, y) => y.m - x.m); a.G.updateMatrixWorld(true); at.wreck = [...a.world(a.sim.main.p, V()).toArray(), a.sim.main.R || 100]; B.slice(1, 4).forEach((b, i) => { at[`piece${i}`] = a.world(b.p, V()).toArray(); }); const F = duel(); F.view().parts.forEach((g) => { const p = a.now(a.cell(...g.p)); if (p) at[`foe-${g.id}`] = a.world(p, V()).toArray(); }); F.all().forEach((c, i) => { const p = a.now(a.cell(...c)); if (p) at[`m${i}`] = a.world(p, V()).toArray(); }); return at; }; // the pieces, where they are now
    return { scene: v.scene, cam: v.cam, eye: f.cam, at: now, seconds: 11, step: v.step, dispose: v.dispose };
  },
};
