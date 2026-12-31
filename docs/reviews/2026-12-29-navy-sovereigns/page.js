// Zeus, the Sovereign of the Jovian Systems Navy, before and after its small touches, for the Administrator's look (2026-12-29, 9:30 PM Central: "zeus, but give it a bit more character. small touches"). The same frame as the page of Monitor 44.
// One ship at a time under one sun, both at one scale in metres and from the same place: the switch changes the ship and nothing else. Nothing of the game loads this page.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const code = new URL(document.documentElement.dataset.code, location.href).href, get = (f) => import(`${code}${f}`), $ = (id) => document.getElementById(id), say = $('say');
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FROM = V(-.50, .36, .79);
async function start() {
  const [{ makeSky, addLights, fitSun, starlight, lens }, { Yard, assemble }, { paintShip }, { horizon }, { pal, look, models }, fresh] = await Promise.all(['stage.js', 'yard.js', 'livery.js', 'fx-planet.js', 'fleet-jsn.js', 'zeus-new.js'].map(get));
  const canvas = $('gl'), R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 1, 4e5), sky = makeSky(R, scene, { a: '#03050a', b: '#0a1018', c: '#0a1422', dust: .05, stars: 1200, cluster: false }), lights = addLights(scene, 2048), C = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82);
  C.addPass(new RenderPass(scene, cam)); C.addPass(bloom); C.addPass(new OutputPass());
  // the same numbers as model() of game-models.js, so these are the ships of the fleet and no copies
  const ships = []; for (const from of [models, fresh.models]) {
    const set = 'A', n = 0, [name, , make] = from.A.ship4, k = new Yard(pal, n * 31 + 5 * 7 + 4 + 3); make(k); const G = assemble(k, look, n * 3 + 4 + 1, 'jsn', false), u = G.userData; u.name = name; if (k.info.finish) await k.info.finish(THREE, G, true); await paintShip(G, { fleet: 'jsn', set, key: 'ship4', name, seed: 1, big: true });
    const i = u.instance(), mid = ships[0]?.mid ?? u.box.getCenter(V()), g = new THREE.Group(); i.g.position.copy(mid).negate(); g.add(i.g); g.visible = false; scene.add(g); i.burn(.5, 1); g.updateMatrixWorld(true); ships.push({ g, i, u, mid, name: `${name}, ${ships.length ? 'new' : 'before'}`, len: Math.round(ships[0]?.len ?? u.len), size: u.box.getSize(V()) });
  }
  const L = Math.max(...ships.map((s) => s.size.x)), S = L / 2; fitSun(lights.sun, S * 1.4); horizon(R, scene, { at: V(0, -6.15e6, 0), r: 6e6, sun: FROM, cloud: .42, seed: 4, sea: '#0d2236', land: '#0f2740', dry: 1, lum: .5 }); starlight(scene, lights, { star: '#fffaf2', power: 7.8, from: FROM, fill: { to: V(0, -1, 0), colour: '#3a5c8c', power: .7 }, air: '#04070c', mirror: .16 }); lens(R, bloom, { exposure: 1.3, glow: .34 }); sky.stars.material.uniforms.uS.value = .8;
  const O = new OrbitControls(cam, canvas); O.enablePan = false; O.enableDamping = true; O.dampingFactor = .12; O.rotateSpeed = .8; O.minPolarAngle = .05; O.maxPolarAngle = Math.PI - .05;
  let now = 0, asked = false, rest = 0, framed = false;
  const far = () => L * .56 / (Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
  const set = (q) => { const x = Math.min(devicePixelRatio || 1, 2) * q; R.setPixelRatio(x); R.setSize(innerWidth, innerHeight, false); C.setPixelRatio(x); C.setSize(innerWidth, innerHeight); };
  const size = () => { const was = framed ? cam.position.length() / far() : 1; cam.aspect = innerWidth / innerHeight; const d = far(); if (!framed) { cam.position.set(.62, .22, .76); framed = true; } cam.position.normalize().multiplyScalar(d * was); O.minDistance = d * .14; O.maxDistance = d * 2.2; cam.near = d * .02; cam.far = 6e5; cam.updateProjectionMatrix(); set(1); };
  const draw = () => { lights.sun.shadow.needsUpdate = true; C.render(); };
  // it draws only when something moves. While it moves on a slow computer it takes fewer points, and sharpens at rest
  let last = 0, slow = 0, low = false; const frame = (t) => { asked = false; const dt = Math.min(.1, (t - last) / 1000 || .016); last = t; const turned = O.update(); if (dt > .045 && dt < .1) slow++; else slow = Math.max(0, slow - 1); if (slow > 6 && !low) { low = true; set(.55); } draw(); if (turned) ask(); else { clearTimeout(rest); rest = setTimeout(() => { if (low) { low = false; slow = 0; set(1); draw(); } }, 160); } };
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(frame); } }; O.addEventListener('change', ask); addEventListener('resize', () => { size(); ask(); });
  const pick = (n) => { now = n; ships.forEach((s, m) => { s.g.visible = m === n; }); $('name').textContent = ships[n].name; $('len').textContent = `${ships[n].len.toLocaleString('en-US')} m`; for (const b of $('ship').children) b.setAttribute('aria-pressed', String(+b.dataset.n === n)); ask(); };
  for (const b of $('ship').children) b.onclick = () => pick(+b.dataset.n);
  canvas.addEventListener('keydown', (e) => { const s = new THREE.Spherical().setFromVector3(cam.position), k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key], z = { '+': .9, '=': .9, '-': 1.11 }[e.key]; if (!k && !z) return; e.preventDefault(); if (k) { s.theta += k[0]; s.phi = Math.min(3.09, Math.max(.05, s.phi + k[1])); } else s.radius = Math.min(O.maxDistance, Math.max(O.minDistance, s.radius * z)); cam.position.setFromSpherical(s); ask(); });
  pick(0); size(); O.update(); draw(); $('bar').hidden = false; say.textContent = ''; window.pair = { ships, cam, pick, state: () => ({ now, d: cam.position.length(), at: cam.position.toArray() }) };
}
start().catch((e) => { console.error(e); say.textContent = 'The ships did not load. Reload the page.'; });
