// The old and the new Monitor 44 side by side in 3D, for the Maintainer to compare (2026-12-28, 7:01 PM Central: "need to see it in 3d. i think the old one looks better but the 3d might decide").
// Both stand in one scene under one sun, at one scale in metres. One camera looks at both, so they turn together. Nothing of the game loads this page.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const code = new URL(document.documentElement.dataset.code, location.href).href, get = (f) => import(`${code}${f}`), $ = (id) => document.getElementById(id), say = $('say');
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FROM = V(-.50, .36, .79), UP = V(0, 1, 0);
async function start() {
  const [{ makeSky, addLights, fitSun, starlight, lens }, { Yard, assemble }, { paintShip }, { horizon }, base, late, { refined1 }, { gunship }] = await Promise.all(['stage.js', 'yard.js', 'livery.js', 'fx-planet.js', 'fleet-exu.js', 'new-exu.js', 'refined.js', 'turn-gun.js'].map(get));
  const canvas = $('gl'), R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 1, 4e5), sky = makeSky(R, scene, { a: '#03050a', b: '#0a1018', c: '#0a1422', dust: .05, stars: 1200, cluster: false }), lights = addLights(scene, 2048), C = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82);
  C.addPass(new RenderPass(scene, cam)); C.addPass(bloom); C.addPass(new OutputPass());
  const look = late.look ?? base.look, pal = late.pal ?? base.pal, dress = late.dress ?? base.dress;
  const ships = []; for (const make of [refined1.r4[2], gunship()]) {
    const k = new Yard(pal, 47); make(k); const G = assemble(k, look, 5, 'exu', false), u = G.userData; u.name = 'Monitor 44'; if (dress) { u.arm?.(); dress(THREE, G); } if (k.info.finish) await k.info.finish(THREE, G, true); await paintShip(G, { fleet: 'exu', set: 'P', key: 'r4', name: 'Monitor 44', seed: 1, big: true });
    const i = u.instance(), mid = u.box.getCenter(V()), g = new THREE.Group(); i.g.position.copy(mid).negate(); g.add(i.g); scene.add(g); g.updateMatrixWorld(true);
    // the side engines: each part that turns and has a flame. A bow engine pushes the bow to one side, a stern engine the stern to the other, so the ship turns on the spot. Only the engine on the outer side turns; the other one would blow at its own hull
    const jets = u.parts.filter((p) => p.kind === 'sweep' && p.engines.length).map((p) => { const e = p.engines[0], at = V(e.p.x, e.p.y, e.p.z).applyMatrix4(i.node(p).matrixWorld).add(mid), side = Math.sign(at.z), out = at.x > mid.x ? -1 : 1, d = e.d.clone(); let a = Math.PI * .41; if (Math.sign(d.clone().applyAxisAngle(UP, a).z) !== side) a = -a; return { p, a, works: side === out, flame: i.node(p).children.find((x) => x.userData?.u) }; });
    ships.push({ g, i, u, jets, size: u.box.getSize(V()) });
  }
  const L = Math.max(...ships.map((s) => s.size.x)), S = L / 2; fitSun(lights.sun, S * 1.3); horizon(R, scene, { at: V(0, -6.15e6, 0), r: 6e6, sun: FROM, cloud: .42, seed: 4, sea: '#0d2236', lum: .5 }); starlight(scene, lights, { star: '#fffaf2', power: 7.8, from: FROM, fill: { to: V(0, -1, 0), colour: '#3a5c8c', power: .7 }, air: '#04070c', mirror: .16 }); lens(R, bloom, { exposure: 1.3, glow: .34 }); sky.stars.material.uniforms.uS.value = .8;
  const M = new THREE.Matrix4(), T = new THREE.Matrix4(); let work = 0, goal = 0;
  const pose = () => { for (const s of ships) { s.i.burn(.5, 1); for (const j of s.jets) { const p = j.p, e = work * work * (3 - 2 * work); M.makeTranslation(p.at.x, p.at.y, p.at.z).multiply(T.makeRotationAxis(UP, j.works ? j.a * e : 0)).multiply(T.makeTranslation(-p.at.x, -p.at.y, -p.at.z)); p.node.matrix.copy(M); const n = s.i.node(p); n.matrix = p.node.matrix; n.matrixWorldNeedsUpdate = true; if (j.flame) { const v = j.works ? .5 * (1 - e) + 1.5 * Math.max(0, e * 3 - 2) : .5 * (1 - e); j.flame.visible = v > .01; j.flame.userData.u.uG.value = v; } } s.g.updateMatrixWorld(true); } };
  const O = new OrbitControls(cam, canvas); O.enablePan = false; O.enableDamping = true; O.dampingFactor = .12; O.rotateSpeed = .8; O.minPolarAngle = .05; O.maxPolarAngle = Math.PI - .05;
  let W = 0, H = 0, panes = [], dpr = 1, asked = false, rest = 0, framed = false;
  const far = () => { const t = Math.tan(cam.fov * Math.PI / 360); return L * .56 / (t * cam.aspect); };
  const size = () => { W = innerWidth; H = innerHeight; const tall = H >= W, w = tall ? W : Math.floor(W / 2), h = tall ? Math.floor(H / 2) : H; panes = tall ? [[0, H - h, w, h], [0, 0, w, h]] : [[0, 0, w, h], [W - w, 0, w, h]]; const was = framed ? cam.position.length() / far() : 1; cam.aspect = w / h; const d = far(); if (!framed) { cam.position.set(.62, .22, .76); framed = true; } cam.position.normalize().multiplyScalar(d * was); O.minDistance = d * .16; O.maxDistance = d * 2.2; cam.near = d * .02; cam.far = 6e5; cam.updateProjectionMatrix(); set(1); };
  const set = (q) => { const x = Math.min(devicePixelRatio || 1, 2) * q; dpr = x; R.setPixelRatio(x); R.setSize(W, H, false); C.setPixelRatio(x); C.setSize(panes[0][2], panes[0][3]); };
  const draw = () => { R.setScissorTest(true); panes.forEach((p, n) => { ships.forEach((s, m) => { s.g.visible = m === n; }); R.setViewport(...p); R.setScissor(...p); lights.sun.shadow.needsUpdate = true; C.render(); }); };
  // it draws only when something moves. While it moves on a slow computer it takes fewer points, and sharpens at rest
  let last = 0, slow = 0, low = false; const frame = (t) => { asked = false; const dt = Math.min(.1, (t - last) / 1000 || .016); last = t; if (work !== goal) { work = goal > work ? Math.min(goal, work + dt / 1.1) : Math.max(goal, work - dt / 1.1); pose(); } const moved = O.update(); if (dt > .045 && dt < .1) slow++; else slow = Math.max(0, slow - 1); if (slow > 6 && !low) { low = true; set(.55); } draw(); if (moved || work !== goal) ask(); else { clearTimeout(rest); rest = setTimeout(() => { if (low) { low = false; slow = 0; set(1); draw(); } }, 160); } };
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(frame); } }; O.addEventListener('change', ask); addEventListener('resize', () => { size(); ask(); });
  canvas.addEventListener('keydown', (e) => { const s = new THREE.Spherical().setFromVector3(cam.position), k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key], z = { '+': .9, '=': .9, '-': 1.11 }[e.key]; if (!k && !z) return; e.preventDefault(); if (k) { s.theta += k[0]; s.phi = Math.min(3.09, Math.max(.05, s.phi + k[1])); } else s.radius = Math.min(O.maxDistance, Math.max(O.minDistance, s.radius * z)); cam.position.setFromSpherical(s); ask(); });
  const b = $('work'); b.onclick = () => { goal = goal ? 0 : 1; b.setAttribute('aria-pressed', String(!!goal)); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { work = goal; pose(); } last = performance.now(); ask(); };
  pose(); size(); O.update(); draw(); b.hidden = false; say.textContent = ''; window.pair = { ships, cam, state: () => ({ work, d: cam.position.length(), at: cam.position.toArray(), jets: ships.map((s) => [s.jets.length, s.jets.filter((j) => j.works).length]) }) };
}
start().catch((e) => { console.error(e); say.textContent = 'The ships did not load. Reload the page.'; });
