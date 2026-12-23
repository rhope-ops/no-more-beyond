// The page of the fleet battle. ?ships=60&seed=1. For the runner (fleet-bench.mjs): window.bench
import { meter } from './fleet-meter.js';
import { THREE, makeSky, addLights } from './stage.js';
import { FleetBattle } from './fleet-battle.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const q = new URLSearchParams(location.search), canvas = document.getElementById('gl');
export async function open({ ships = 60, seed = 1, make = 'page', w = innerWidth, h = innerHeight } = {}, told) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.info.autoReset = false;
  const scene = new THREE.Scene(), sky = makeSky(R, scene), lights = addLights(scene, 2048), cam = new THREE.PerspectiveCamera(40, w / h, 12, 4e5), b = new FleetBattle({ scene, cam, sun: lights.sun, ships, seed, make });
  const c = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })), pass = new RenderPass(b.pane.scene, b.pane.cam), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82); c.addPass(pass); c.addPass(bloom); c.addPass(new OutputPass()); R.setPixelRatio(1); R.setSize(w, h, false); c.setPixelRatio(1); c.setSize(w, h);
  await b.build(told); const draw = (dt) => { if (b.shadows) { R.shadowMap.needsUpdate = true; b.shadows = false; } c.render(dt); };
  return { R, scene, cam, sky, lights, battle: b, composer: c, bloom, draw, meter };
}
window.bench = { open, meter, THREE };
if (!q.has('hold')) { const b = await open({ ships: +q.get('ships') || 60, seed: +q.get('seed') || 1 }); let was = performance.now(); const go = (t) => { const dt = Math.min(.1, (t - was) / 1000); was = t; b.battle.step(dt); b.draw(dt); requestAnimationFrame(go); }; requestAnimationFrame(go); }
