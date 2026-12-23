// The page of the fleet battle. ?ships=60&seed=1. For the runner (fleet-bench.mjs): window.bench
import { meter } from './fleet-meter.js';
import { THREE, makeSky, addLights, fitSun } from './stage.js';
import { mould } from './fleet-class.js';
import { LEVEL, EASE } from './fx-core.js';
import { Governor, Card } from './fleet-govern.js';
import { DELAY } from './fleet-draw.js';
import { FleetBattle, makers, cellAt } from './fleet-battle.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const q = new URLSearchParams(location.search), canvas = document.getElementById('gl');
export async function open({ ships = 60, seed = 1, make = 'fleet', threads, w = innerWidth, h = innerHeight } = {}, told) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.info.autoReset = false;
  const scene = new THREE.Scene(), sky = makeSky(R, scene), lights = addLights(scene, 2048), cam = new THREE.PerspectiveCamera(40, w / h, 12, 4e5), b = new FleetBattle({ scene, cam, sun: lights.sun, renderer: R, ships, seed, make, threads });
  const c = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })), pass = new RenderPass(b.pane.scene, b.pane.cam), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82); c.addPass(pass); c.addPass(bloom); c.addPass(new OutputPass()); R.setPixelRatio(1); R.setSize(w, h, false); c.setPixelRatio(1); c.setSize(w, h);
  await b.build(told); const draw = (dt) => { if (b.shadows) { R.shadowMap.needsUpdate = true; b.shadows = false; } c.render(dt); };
  if (ships) { R.setViewport(0, 0, 8, 8); await b.warm(() => draw(0)); R.setViewport(0, 0, w, h); }
  return { R, scene, cam, sky, lights, battle: b, composer: c, bloom, draw, meter };
}
// one ship, drawn by the page and then by the fleet, from one place, whole or after the same hit: both pictures must look the same (fleet-bench.mjs --pair)
export async function pair({ id, t = 0, w = 'torpedo', r = .5, zoom = 1, yaw = .7, pit = .25, make }) {
  const B = await open({ ships: 0, seed: 1, make, threads: 0 }), b = B.battle, { cam } = B, C = await mould(id), len = C.len; let s; if (make === 'page') { const G = await makers.page(id); B.scene.add(G); s = G.userData; b.vfx.follow({ G, u: s, get sim() { return s.sim; }, cell: (x, y, z) => cellAt(s.sim, x, y, z), now: (c) => { const o = c.u.own[c.i]; return o < 0 ? null : s.sim.place(s.sim.chunks[o], c.u.cells[c.i]); }, world: (p, out = new THREE.Vector3()) => out.set(...p) }); s.st.want = s.st.open = 1; s.st.alert = 1; s.st.t = 1 - DELAY; for (const u of s.sim.units) if (u.w) u.ang = u.w * s.st.t; } else s = await b.fleet.add(id, { p: new THREE.Vector3(), seed: 304 });
  const c = C.sphere.center; cam.fov = 26; cam.position.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)).multiplyScalar(len * 1.9 * zoom).add(c); cam.near = len * .02; cam.lookAt(c); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); fitSun(B.lights.sun, len * .7); B.lights.sun.position.add(c); B.lights.sun.target.position.copy(c); B.lights.sun.target.updateMatrixWorld(); const dir = new THREE.Vector3(-1, -.3, -.5).normalize(), h = 1 / 30;
  if (make === 'page') { s.step(0, false); if (t) { const S = s.sim, q = S.chunks.filter((x) => x.cells.length).reduce((x, y) => (y.cells.length > x.cells.length ? y : x)); s.shoot(w, S.place(q, q.u.cells[q.cells[Math.floor(r * q.cells.length)]]), dir.toArray()); for (let i = 0; i < t * 30; i++) { b.vfx.clock.value += h; b.vfx.tick(h); s.step(h + 1e-9, true); b.vfx.step(b.vfx.w); } } }
  else { const F = b.fleet; F.t = 1; F.step(0); if (t) { F.hit(s, w, dir, r); for (let i = 0; i < t * 30 + 2.6; i++) { F.step(h); b.vfx.tick(h); b.vfx.step(b.vfx.w); } } }
  B.R.shadowMap.needsUpdate = true; B.draw(.01); B.R.shadowMap.needsUpdate = true; B.draw(.01); return { page: s.sim?.bodies?.length, slots: b.fleet?.counts().bodies }; }
window.bench = { open, pair, meter, THREE };
if (q.has('hold')) document.getElementById('card').hidden = true; else page();

// ---------- the page for a person: one click, 60 seconds, a result that can be copied
function page() {
  // the time between two empty pictures, in ms
  const rate = () => new Promise((r) => { const l = []; let was = 0; const f = (t) => { if (was) l.push(t - was); was = t; if (l.length < 40) requestAnimationFrame(f); else r(l.sort((x, y) => x - y)[20]); }; requestAnimationFrame(f); });
  const $ = (s) => document.querySelector(s), ships = +q.get('ships') || 60, SEC = +q.get('seconds') || 60, say = (t) => { $('#say').textContent = t; }, start = $('#start'); $('#n').textContent = ships;
  start.onclick = async () => {
    start.hidden = $('#how').hidden = true; const screen = await rate(); $('#bar').hidden = false; const dpr = Math.min(devicePixelRatio || 1, Math.sqrt(3840 * 2160 / (innerWidth * innerHeight))), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr); let B;
    try { say('The page builds the ships.'); B = await open({ ships, seed: +q.get('seed') || 1, w: W, h: H, threads: undefined }, (n, of) => { $('#bar').value = n / of; say(`The page builds the ships: ${n} of ${of}.`); }); } catch (e) { console.error(e); $('#bar').hidden = true; say('The test did not start. Open this page in Chrome or Edge on a computer with a graphics card.'); return; }
    $('#card').hidden = true; const { R, battle: b, composer: c, draw } = B, gov = new Governor(10, screen), card = new Card(R), F = [], S = [], C = [], D = []; let was = 0, t0 = 0, left = false; const seen = () => { if (document.hidden) left = true; }; document.addEventListener('visibilitychange', seen); EASE.step = () => {}; EASE.value = 1;
    const apply = () => { const g = gov.now; b.fleet.bias = g.bias; b.every = g.shadow; LEVEL.value = g.level; R.setSize(Math.round(W * g.scale), Math.round(H * g.scale), false); c.setSize(Math.round(W * g.scale), Math.round(H * g.scale)); };
    let bad = ''; const stop = (e) => { console.error(e); bad = String(e?.message || e); done(); }, go = (t) => { try { turn(t); } catch (e) { stop(e); } }, turn = (t) => { if (!t0) { t0 = was = t; requestAnimationFrame(go); return; } const ms = t - was, run = (t - t0) / 1000; was = t; meter.reset(); const a = performance.now(); b.step(Math.min(.1, ms / 1000)); card.begin(); draw(0); card.end(); const s = performance.now() - a; if (run > 1) { F.push(ms); S.push(s); D.push(meter.draws); if (card.ms != null) C.push(card.ms); } if (gov.feed({ card: card.ms, script: s, frame: ms })) apply(); if (b.fleet.failed) throw Error('a thread of the damage stopped'); if (run < SEC) requestAnimationFrame(go); else done(); };
    const at = (l, x) => { const s = [...l].sort((m, n) => m - n); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * x))] : 0; }, done = () => {
      document.removeEventListener('visibilitychange', seen); const slow = [...F].sort((x, y) => y - x), low = slow.slice(0, Math.max(1, Math.round(F.length / 100))), g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), name = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'not known', mean = low.reduce((m, n) => m + n, 0) / low.length, k = gov.now, fps = F.length ? 1000 / at(F, .5) : 0;
      const rows = [...(bad ? [['NOT VALID', `the battle stopped: ${bad}`]] : []), ['Median FPS', fps.toFixed(0)], ['1 % low FPS', (1000 / (mean || 1e9)).toFixed(0)], ['Slowest picture', `${(slow[0] || 0).toFixed(1)} ms`], ['Pictures a second of this screen', (1000 / screen).toFixed(0)], ['Resolution', `${W} x ${H}`], ['Resolution at the end', `${Math.round(W * k.scale)} x ${Math.round(H * k.scale)} (${k.name})`], ['Time of the graphics card', C.length ? `${at(C, .5).toFixed(1)} ms median, ${at(C, .99).toFixed(1)} ms at 99 %` : 'the browser does not tell'], ['Time of the script', `${at(S, .5).toFixed(1)} ms median, ${at(S, .99).toFixed(1)} ms at 99 %`], ['Draw calls', `${at(D, .5)} median, ${Math.max(...D)} most`], ['Ships', `${ships}, and ${Math.round(ships / 6)} break every 10 seconds`], ['Pictures', `${F.length} in ${SEC} seconds`], ['Threads for the damage', b.fleet.threads.filter((T) => T.w).length], ['Late steps of the damage', b.fleet.stats.late || 0], ['Graphics card', name], ['Browser', (navigator.userAgent.match(/(Edg|Firefox|Chrome)\/[\d.]+/) || ['not known'])[0]], ['Window hidden during the test', left ? 'yes: run the test again' : 'no']];
      const text = `Westerlund fleet battle speed test\n${rows.map((r) => r.join(': ')).join('\n')}`; $('#out').replaceChildren(...rows.flatMap(([m, n]) => [Object.assign(document.createElement('dt'), { textContent: m }), Object.assign(document.createElement('dd'), { textContent: n })])); $('#say').textContent = ''; $('#title').textContent = /SwiftShader|llvmpipe|Basic Render/.test(name) ? 'Result: this browser uses no graphics card' : 'Result'; $('#card').hidden = $('#result').hidden = false; $('#bar').hidden = true; say('Click Copy the result, then paste it in your chat with Claude.'); window.fleetResult = text;
      $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(text); $('#copy').textContent = 'Copied'; } catch { const r = document.createRange(); r.selectNodeContents($('#out')); getSelection().removeAllRanges(); getSelection().addRange(r); say('The browser did not allow the copy. The result is selected: press Ctrl+C.'); } }; $('#again').onclick = () => location.reload(); $('#copy').focus({ preventScroll: true }); };
    apply(); requestAnimationFrame(go);
  };
}
