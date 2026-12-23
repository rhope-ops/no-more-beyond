// The page of the fleet battle. ?ships=60&seed=1. For the runner (fleet-bench.mjs): window.bench
import { meter } from './fleet-meter.js';
import { THREE, makeSky, addLights, fitSun } from './stage.js';
import { mould } from './fleet-class.js';
import { DELAY } from './fleet-draw.js';
import { FleetBattle, makers, cellAt } from './fleet-battle.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const q = new URLSearchParams(location.search), canvas = document.getElementById('gl');
export async function open({ ships = 60, seed = 1, make = 'fleet', threads = 2, w = innerWidth, h = innerHeight } = {}, told) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.info.autoReset = false;
  const scene = new THREE.Scene(), sky = makeSky(R, scene), lights = addLights(scene, 2048), cam = new THREE.PerspectiveCamera(40, w / h, 12, 4e5), b = new FleetBattle({ scene, cam, sun: lights.sun, renderer: R, ships, seed, make, threads });
  const c = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })), pass = new RenderPass(b.pane.scene, b.pane.cam), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82); c.addPass(pass); c.addPass(bloom); c.addPass(new OutputPass()); R.setPixelRatio(1); R.setSize(w, h, false); c.setPixelRatio(1); c.setSize(w, h);
  await b.build(told); const draw = (dt) => { if (b.shadows) { R.shadowMap.needsUpdate = true; b.shadows = false; } c.render(dt); };
  if (ships) { R.setViewport(0, 0, 8, 8); await b.warm(() => draw(0)); R.setViewport(0, 0, w, h); }
  return { R, scene, cam, sky, lights, battle: b, composer: c, bloom, draw, meter };
}
// one ship, drawn by the page and then by the fleet, from one place, whole or after the same hit: both pictures must look the same (fleet-bench.mjs --pair)
export async function pair({ id, t = 0, w = 'torpedo', r = .5, zoom = 1, yaw = .7, pit = .25, make }) {
  const B = await open({ ships: 0, seed: 1, make, threads: 0 }), b = B.battle, { cam } = B, C = await mould(id), len = C.len; let s; if (make === 'page') { const G = await makers.page(id); B.scene.add(G); s = G.userData; b.vfx.follow({ G, u: s, get sim() { return s.sim; }, cell: (x, y, z) => cellAt(s.sim, x, y, z), now: (c) => { const o = c.u.own[c.i]; return o < 0 ? null : s.sim.place(s.sim.chunks[o], c.u.cells[c.i]); }, world: (p, out = new THREE.Vector3()) => out.set(...p) }); s.st.want = s.st.open = 1; s.st.alert = 1; s.st.t = 1 - DELAY; } else s = await b.fleet.add(id, { p: new THREE.Vector3(), seed: 304 });
  const c = C.sphere.center; cam.fov = 26; cam.position.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)).multiplyScalar(len * 1.9 * zoom).add(c); cam.near = len * .02; cam.lookAt(c); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); fitSun(B.lights.sun, len * .7); B.lights.sun.position.add(c); B.lights.sun.target.position.copy(c); B.lights.sun.target.updateMatrixWorld(); const dir = new THREE.Vector3(-1, -.3, -.5).normalize(), h = 1 / 30;
  if (make === 'page') { s.step(0, false); if (t) { const S = s.sim, q = S.chunks.filter((x) => x.cells.length).reduce((x, y) => (y.cells.length > x.cells.length ? y : x)); s.shoot(w, S.place(q, q.u.cells[q.cells[Math.floor(r * q.cells.length)]]), dir.toArray()); for (let i = 0; i < t * 30; i++) { b.vfx.clock.value += h; b.vfx.tick(h); s.step(h + 1e-9, true); b.vfx.step(b.vfx.w); } } }
  else { const F = b.fleet; F.t = 1; F.step(0); if (t) { F.hit(s, w, dir, r); for (let i = 0; i < t * 30 + 2.6; i++) { F.step(h); b.vfx.tick(h); b.vfx.step(b.vfx.w); } } }
  B.R.shadowMap.needsUpdate = true; B.draw(.01); B.R.shadowMap.needsUpdate = true; B.draw(.01); return { page: s.sim?.bodies?.length, slots: b.fleet?.counts().bodies }; }
window.bench = { open, pair, meter, THREE };
if (!q.has('hold')) { const b = await open({ ships: +q.get('ships') || 60, seed: +q.get('seed') || 1 }); let was = performance.now(); const go = (t) => { const dt = Math.min(.1, (t - was) / 1000); was = t; b.battle.step(dt); b.draw(dt); requestAnimationFrame(go); }; requestAnimationFrame(go); }
