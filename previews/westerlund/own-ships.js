// The frame for the review of new ships: each one beside ships that are in the fleet today. One sun, one sky, one camera and one scale in metres for all of them, so that only the ships differ. A test page: nothing links to it.
//   own-ships.html?r=<row>&v=side|front|near|fight   The runner (tests/aa_own_ships_visual_e2e.py) opens it with &hold and calls window.own
//   A row: { name, ships: [[faction, set, key], …] }. The new ones come first; 'agf' is a proposal of Antigravity (fleet-agf.js), 'own' one of our own list (fleet-own.js). A ship that is not built yet is left out of the row
import { THREE, makeSky, addLights, fitSun, starlight, lens } from './stage.js';
import { fleet } from './game-models.js';
import { Yard, assemble } from './yard.js';
import { paintShip } from './livery.js';
import { horizon } from './fx-planet.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const o = (n) => ['own', 'A', `o${n}`], pair = (...n) => [...n.map((i) => ['own', 'A', `r${i}`]), ...n.map((i) => ['agf', 'A', `p${i}`])]; // pair: the refined version first, then the proposal that it comes from
export const ROWS = {
  mother: { name: 'Motherships', ships: [o(1), ['agf', 'A', 'p1'], ['mma', 'P', 'ship4']] },
  fighter: { name: 'Fighters', ships: [o(2), ['agf', 'A', 'p2'], ['nmb', 'P', 'fighter1']] },
  jammer: { name: 'Jammers', ships: [o(3), ['agf', 'A', 'p3'], ['jsn', 'P', 'ship2']] },
  minds: { name: 'Congress and ASI of today', ships: [['cng', 'A', 'ship1'], ['asi', 'A', 'ship1']] },
  union: { name: 'Union, small', ships: [o(21), o(4), ['agf', 'A', 'p4']] },
  works: { name: 'Union, middle', ships: [o(5), o(6), ['exu', 'P', 'ship2']] },
  heavy: { name: 'Heavy ships', ships: [o(7), o(20), o(12)] },
  reach: { name: 'Reach', ships: [o(8), o(9), ['mma', 'P', 'ship2']] },
  small: { name: 'Small craft', ships: [o(15), o(19), o(16), o(14), o(11)] },
  feeder: { name: 'Feeder', ships: [o(10), ['mma', 'P', 'taker1']] },
  middle: { name: 'Middle ships', ships: [o(13), o(18), o(17)] },
  mother2: { name: 'Again: mothership', ships: pair(1) },
  fighter2: { name: 'Again: fighter', ships: pair(2) },
  jammer2: { name: 'Again: jammers', ships: pair(3, 5) },
  gun2: { name: 'Again: gunship and miner', ships: pair(4, 9) },
  tall2: { name: 'Again: relay and trap', ships: pair(8, 6) },
  small2: { name: 'Again: small craft', ships: pair(10, 11, 12) },
  ...Object.fromEntries(Object.entries({ 2: 'fighter', 3: 'jammer', 4: 'boarding ship', 5: 'gunship', 6: 'guard', 7: 'assault ship', 8: 'hand of the Reach', 9: 'belly of the Reach', 10: 'feeder of the Reach', 11: 'thief', 12: 'courier', 13: 'bonded courier', 14: 'dark tender', 15: 'split tender', 16: 'layered jammer', 17: 'vault tender', 18: 'round tender', 19: 'supply tender', 20: 'treasure ship', 21: 'miner', 22: 'nurse', 24: 'tender', 25: 'gunship', 26: 'slot tender', 27: 'cross jammer' }).flatMap(([i, n]) => [[`old${i}`, `Old ${n}`, 'own', { 5: 'r4', 6: 'r2', 7: 'o18', 12: 'o16', 13: 'r11', 14: 'r10', 15: 'o15', 16: 'r3', 17: 'r12', 18: 'o14', 19: 'o19', 20: 'r13', 21: 'r9', 22: 'r14', 24: 'r10', 25: 'r4', 26: 'o15', 27: 'r3' }[i] ?? `o${i}`], [`new${i}`, `New ${n}`, 'turn', `n${i}`], [`turn${i}`, `New ${n}, engines turned`, 'turn', `t${i}`], ...(i === '3' ? [['more3', 'New jammer, open, all engines turned', 'turn', 'u3']] : [])]).map(([k, name, f, key]) => [k, { name, ships: [[f, 'A', key]] }])), // one ship alone, so that old and new stand at the same angles
  ...Object.fromEntries([['jsn', 'A', 'ship1'], ['jsn2', 'P', 'ship1'], ['asi', 'A', 'ship1'], ['asi2', 'A', 'ship2'], ['exu', 'P', 'ship2'], ['uic', 'A', 'ship2'], ['gfd', 'A', 'ship2'], ['spc', 'P', 'ship2'], ['nmb', 'P', 'ship2'], ['mma', 'P', 'ship2'], ['cng', 'A', 'ship1']].map(([f, s, k]) => [`ref${f}`, { name: `Today: ${f}`, ships: [[f.slice(0, 3), s, k]] }])), // one approved ship of each faction, for a reviewer who has to name the faction of a new one
  ...Object.fromEntries([['asi-R-role3', 'Hidden Variable'], ['gfd-B-ship2', 'Proclamation'], ['spc-P-role8', 'Past Due'], ['own-A-o6', 'Public Works'], ['jsn-A-craft2', 'Undertow'], ['gfd-R-role3', 'Stylus']].flatMap(([id, n], i) => [[`was${i + 1}`, { name: `${n}, today`, ships: [id.split('-')] }], [`red${i + 1}`, { name: `${n}, redrawn`, ships: [['redraw', 'A', id]] }]])), // drawn again because of the places of the modules
  ...Object.fromEntries([['spc', 'P', 'role5'], ['exu', 'P', 'ship2'], ['jsn', 'A', 'ship2'], ['nmb', 'P', 'ship4'], ['uic', 'A', 'ship3'], ['gfd', 'A', 'ship2'], ['mma', 'P', 'role5'], ['cng', 'A', 'ship2'], ['asi', 'A', 'ship2']].flatMap(([f, s, k], i) => [[`std${i + 1}`, { name: `Cruiser today: ${f}`, ships: [[f, s, k]] }], [`flex${i + 1}`, { name: `Flexible cruiser: ${f}`, ships: [['flex', 'A', f]] }]])), // proposals: one hull with places for any module, in the style of each faction
  ...Object.fromEntries(['role10', 'ship3', 'role8', 'ship2', 'ship1', 'ship4', 'role1', 'role2', 'role3', 'role4', 'role5', 'role6', 'role9', 'role11', 'role13', 'carrier1', 'fighter1', 'drone1', 'craft1', 'craft2', 'craft3'].flatMap((k) => [[`keel-${k}`, { name: 'With the keel', ships: [['nmb', 'P', k]] }], [`then-${k}`, { name: 'Before the keel', ships: [['then', 'P', k]] }], [`pale-${k}`, { name: 'A pale keel, for comparison', ships: [['pale', 'P', k]] }], [`dark-${k}`, { name: 'A dark keel, for comparison', ships: [['dark', 'P', k]] }], [`lite-${k}`, { name: 'The light hull for weak computers', ships: [['lite', 'P', k]] }]])), 'keel-o16': { name: 'With the keel', ships: [['own', 'A', 'o16']] }, 'keel-r11': { name: 'With the keel', ships: [['own', 'A', 'r11']] }, 'keel-flex': { name: 'With the keel', ships: [['flex', 'A', 'nmb']] }, 'keel-exu5': { name: 'Two layers', ships: [['exu', 'P', 'ship5']] }, // No More Beyond with one keel below, beside the hulls before
  small3: { name: 'Again: tenders', ships: pair(13, 14, 15) },
};
export const VIEWS = { side: 'Side', front: 'Front', near: 'Close', back: 'From behind', under: 'From below', top: 'From above', high: 'Above and ahead', beam: 'Broad side', fight: 'As in a fight', game: 'From the seat of the player' };
const FROM = [-.50, .36, .79]; // the way to the sun: low and from the side of the eye, so that a ship does not lie in the shadow of the one above it
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), q = new URLSearchParams(location.search), hold = q.has('hold'), R = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: hold });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping;
const made = new Map();
async function model([f, set, key]) {
  const id = `${f}-${set}-${key}`; if (made.has(id)) return made.get(id);
  const own = f === 'turn' ? await import('./turn-fleet.js') : f === 'redraw' ? await import('./redraw-fleet.js') : f === 'flex' ? await import('./flex-fleet.js') : f === 'pale' || f === 'dark' || f === 'lite' ? { models: (await fleet('nmb', set)).models, from: { [key]: { fleet: 'nmb', set, key } } } : f === 'then' ? { models: { P: (await import('./new-nmb.js')).before }, from: { [key]: { fleet: 'nmb', set, key } } } : await fleet(f, set), from = own.from?.[key] ?? { fleet: f, set }, m = f === from.fleet ? own : await fleet(from.fleet, from.set) /* a proposal takes the colors, the skin and the paint of its faction */, n = 'ABRKYD'.indexOf(set), t = +key.slice(-1) || 0, k = new Yard(m.pal, n * 31 + key.length * 7 + t + 3), [name, , build] = own.models[set][key];
  if (f === 'pale' || f === 'dark') k.pale = f === 'pale' ? 1 : 0; build(k); const G = assemble(k, m.look, n * 3 + t + 1, from.fleet, false); G.userData.name = f === 'agf' ? `${name} (Antigravity)` : key[0] === 'r' ? `${name} (refined)` : name; G.userData.unit = own.unit?.[key] ?? 1; if (m.dress) { G.userData.arm?.(); m.dress(THREE, G); } if (k.info.finish) await k.info.finish(THREE, G, true); /* the skin of the faction: without it a ship of the Congress looks like paper */ G.userData.sharp = () => from.bare ? null : paintShip(G, { fleet: from.fleet, set: from.set, key: from.key ?? key, name: name.split(',')[0], seed: from.seed ?? 1, big: true }); await G.userData.sharp(); if (f === 'lite') { const { lite } = await import('./lite.js'); let n = 0; G.traverse((x) => { for (const q of [x.material].flat()) if (q && lite(q)) n++; }); if (!n) console.error(`${id}: no light hull`); } made.set(id, G); return G;
}

export async function open(row) {
  const scene = new THREE.Scene(), sky = makeSky(R, scene, { a: '#03050a', b: '#0a1018', c: '#0a1422', dust: .05, stars: 1200, cluster: false }), lights = addLights(scene, 2048), torch = new THREE.DirectionalLight('#dfe6f2', 0) /* only from below, where the sun does not reach */, cam = new THREE.PerspectiveCamera(24, 1, 1, 4e5), C = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82);
  scene.add(torch, torch.target); C.addPass(new RenderPass(scene, cam)); C.addPass(bloom); C.addPass(new OutputPass());
  // the ships lie one below the other, all bows to the right, the middle of each on one line
  const ships = []; let y = 0; for (const s of ROWS[row].ships) { const G = await model(s), i = G.userData.instance(), u = G.userData.unit, box = G.userData.box.clone() /* the hull at rest, without the flames of the engines */; box.min.multiplyScalar(u); box.max.multiplyScalar(u); i.g.scale.multiplyScalar(u); const size = box.getSize(V()), mid = box.getCenter(V()); ships.push({ i, size, mid, sharp: G.userData.sharp, name: G.userData.name, len: G.userData.len * u }); scene.add(i.g); }
  const long = Math.max(...ships.map((s) => Math.max(s.size.x, s.size.y))), gap = long * .10; ships.forEach((s, n) => { if (n) y -= ships[n - 1].size.y / 2 + gap + s.size.y / 2; s.at = V(0, y, 0); }); const high = ships[0].size.y / 2 - y + ships.at(-1).size.y / 2, off = (ships[0].size.y / 2 + y - ships.at(-1).size.y / 2) / 2;
  for (const s of ships) { s.at.y -= off; s.i.g.position.copy(s.at).sub(s.mid); s.i.burn?.(.6, 1); s.i.g.updateMatrixWorld(true); }
  const S = Math.max(long, high) / 2; fitSun(lights.sun, S * 1.3); const world = horizon(R, scene, { at: V(0, -6.15e6, 0), r: 6e6, sun: V(...FROM), cloud: .42, seed: 4, sea: '#0d2236', lum: .5 }), undo = [starlight(scene, lights, { star: '#fffaf2', power: 7.8, from: V(...FROM), fill: { to: V(0, -1, 0), colour: '#3a5c8c', power: .7 }, air: '#04070c', mirror: .16 }), lens(R, bloom, { exposure: 1.3, glow: .34 })]; sky.stars.material.uniforms.uS.value = .8;
  const place = (v, n = 0) => { const wide = Math.max(long / 2 * 1.16, high / 2 * 1.35 * cam.aspect), tan = Math.tan(cam.fov * Math.PI / 360) * cam.aspect, d = wide / tan, [dir, to, far] = { side: [V(.0, .12, 1), V(), d], front: [V(.78, .24, .60), V(), d * 1.25], ...Object.fromEntries([['near', .62, .20, .72], ['back', -.72, .30, .62], ['under', .55, -.42, .72], ['top', .10, .95, .30], ['high', .50, .62, .72], ['beam', 0, .06, 1], ['game', -3.1, .62, .42]].map(([k, a, b, c]) => [k, [V(a, b, c), V(0, ships[n].at.y, 0), Math.max(ships[n].size.x * .52, ships[n].size.y * .6 * cam.aspect) / tan * (k === 'near' ? 1 : 1.12)]])), fight: [V(.55, .22, .80), V(), d * 3.5] }[v]; cam.position.copy(dir.normalize()).multiplyScalar(far).add(to); cam.near = far / 400; cam.far = far * 20 + S * 20; cam.updateProjectionMatrix(); cam.lookAt(to); torch.intensity = v === 'under' ? 2.2 : 0; torch.position.copy(cam.position); torch.target.position.copy(to); torch.target.updateMatrixWorld(); cam.updateMatrixWorld(); };
  return { ships, long, place, sharp: (n) => ships[n].sharp(), /* livery.js keeps the large picture for two ships only: make it again for the one in view */ size(w, h, dpr = 1) { R.setPixelRatio(dpr); R.setSize(w, h, false); C.setPixelRatio(dpr); C.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }, draw() { C.render(); },
    // where the name of each ship stands in the picture: below its middle
    tags: (w, h) => ships.map((s) => { const p = s.at.clone().add(V(0, -s.size.y / 2, 0)).project(cam); return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h + 6, name: s.name, len: Math.round(s.len), box: s.size.toArray().map(Math.round) }; }),
    free() { undo.forEach((u) => u()); world.free(); for (const s of ships) scene.remove(s.i.g); sky.free(); lights.sun.shadow.map?.dispose(); C.dispose(); bloom.dispose(); } };
}
window.own = { open, ROWS, VIEWS };
if (!hold) {
  let v = null, job = 0, r = ROWS[q.get('r')] ? q.get('r') : 'reach', w = VIEWS[q.get('v')] ? q.get('v') : 'side'; const say = document.getElementById('say'), tags = document.getElementById('tags'), bar = (id, l, name, set) => { for (const k in l) { const b = document.createElement('button'); b.textContent = name(l[k]); b.dataset.k = k; b.onclick = () => set(k); document.getElementById(id).append(b); } };
  const mark = () => { for (const [id, k] of [['rows', r], ['views', w]]) for (const b of document.getElementById(id).children) b.setAttribute('aria-pressed', b.dataset.k === k); };
  const show = () => { if (!v) return; v.size(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); v.place(w); v.draw(); tags.replaceChildren(...(w === 'near' ? [] : v.tags(innerWidth, innerHeight)).map((t) => { const e = document.createElement('div'), s = document.createElement('small'); e.className = 'tag'; e.style.left = `${t.x}px`; e.style.top = `${t.y}px`; e.textContent = t.name; s.textContent = `${t.len.toLocaleString('en-US')} m`; e.append(s); return e; })); };
  const go = async () => { const me = ++job; mark(); say.textContent = 'Loading the ships.'; tags.replaceChildren(); v?.free(); v = null; const x = await open(r); if (me !== job) { x.free(); return; } v = x; say.textContent = ''; show(); };
  bar('rows', ROWS, (x) => x.name, (k) => { r = k; go(); }); bar('views', VIEWS, (x) => x, (k) => { w = k; mark(); show(); }); addEventListener('resize', show); go();
}
