// The show room: the elements that are not ships (combat, world, interface). Nine versions of each: three directions, three ideas in each.
// The versions live in show-<part>.js. This file knows only the frame: a grid of nine stills, one version in motion, the picks.
//
// A part exports ELEMENTS: [{ id, group: 'combat' | 'world' | 'interface', name, brief, versions: { c1: [name, line, make], ... a3 }, dirs: { c, l, a } (optional: other names for the three columns) }]
// make(ctx) returns (or promises) a view: {
//   scene, cam       a three.js scene and camera, or nothing for a flat screen
//   el               an HTML element on top, drawn for 1920 x 1080 and scaled to fit, or nothing
//   loop             seconds after which the film starts again (0: endless), still: the second that the grid shows
//   step(t, dt)      puts everything where it is at second t. t can jump back to 0, or to `still` at once
//   drag(dx, dy), zoom(k)   optional: the mouse in the large view (screen parts; k > 1 is away)
//   dispose()        frees what it made }
// ctx: { THREE, R, small: true for a grid still, calm: true for reduced motion,
//   ship(fleet, set, key)   a promise of a copy of a real model: { g, step?, burn(power, t), free(), box, len, marks, info, u }
//   sky(scene, look)        background, stars and surroundings light: like makeSky, but each look is made only once. Do not dispose of it }
import { SHEETS } from './sheets.js';
import { THREE, makeSky } from './stage.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DIRECTIONS, OUT } from './data.js';
import { RANKS } from './ranks.js';
import { Governor, screenTime } from './fleet-govern.js';
import { LEVEL, EASE } from './fx-core.js';

const PARTS = ['weapons', 'damage', 'sky', 'charts', 'panels'], IDS = ['c1', 'l1', 'a1', 'c2', 'l2', 'a2', 'c3', 'l3', 'a3'], W = 1920, H = 1080;
export const GROUPS = { combat: 'Combat', world: 'World', interface: 'Interface' };
// what is not good enough yet, said on the page. {a1}: the name of that version
const WEAK = {
  guns: '{a1} is too dark.', missiles: '{c2} is too dark.', shields: 'The iron in {c2} is hard to see from far away.', modules: '{c3} is too dark.', camera: 'Time in {a1} makes small jumps.',
  planets: '{c1}, {l1} and {c3} make a short pause when they open.', gates: '{a3} is dark before the gate opens. The ships in {l3} look small, and a dotted line shows on one blade.', capital: 'It takes some time to open. The frame rate on a graphics card is not measured. In {c1} the names cover the colony. A finished ring or Sovereign disappears far out with no jump flash.', wild: 'Some quiet places are almost black. The beam in {a1} shows a fine dot pattern in a small picture. How long a new place takes on a graphics card is not measured.', board: '{l1} and {l3} are the heaviest films: a short stop is possible at the hit. In {a1} the Xenoform craft looks purple, not like a black mirror. {l3} and {a3} are very dark.', gravity: 'The hit in {a3} takes long to calculate. In {l1} most of the small ships bend and vanish, but do not break into parts. In {c2} the hot rings look like plain metal for two seconds. The frame rate on a graphics card is not measured.', hold: 'In {l2} the net stops the jump but hardly slows the ship. In {c3} the wreck is only a small light at the end.', smash: 'In {l2} the hull is too white at the hit.', heat: 'In {l1} one moment takes long to calculate.', disable: 'The start of {l2} is very dark. The searchlight in {l3} has no lamp that you can see. In {c1}, the gun that the crew turns by hand is hard to understand without the text.', campaign: '{l1} needs the most computer time. The frame of the window covers part of the view.', mining: 'The rock in {l3} goes through the cargo at the end.',
  hex: 'The first world takes a moment to open. {c2} starts again with no message when you leave the plane.', map: 'In {c1} the gate and Vane stand close together. In {l2} the areas are plain circles.',
  research: 'In {c1} it is almost impossible to lose a part by accident. In {a1} the copy keeps some loose blocks until the end. The numbers are samples.', build: 'Only {l1} has the large frame. In {a1} you cannot change the armor.', scales: '{a2} is too dark. The bone plates in {l3} look a little like leaves from far away.',
  menu: 'New game opens its pages, but no game starts. In {l3} the ship goes into the gate and then the menu comes back. {c1}, {c2}, {c3} and {l2} take a moment to open.', crew: 'All people on board are of one kind here. In the real game you mix them. The weights of morale are samples.', choice: 'Between rocks and in an ambush, the usual plan is not a good measure of a player. The counts need about 6 to 20 seconds.', fleet: 'Ships with another task are very small. Pay and pilots are samples.', flight: 'Labels can cross the rocks, and in {c3} the post of the window. The worlds stand still, and the first one takes a moment to open.', combat: 'In {c2} some names stand on a gold hull and are hard to read. The worlds stand still, and the first one takes a moment to open.' };
// the name of a column: a direction, or what the element calls it (dirs)
const label = (e, id) => e.dirs?.[id[0]] || DIRECTIONS.find((d) => d[0] === id[0])[1];
const live = (e, i) => e.versions[i] && !OUT.has(`el-${e.id}-${i}`); // a version that is not taken out
let all; const load = () => (all ??= Promise.all(PARTS.map((p) => import(`./show-${p}.js`).then((m) => m.ELEMENTS, (e) => { console.error(p, e); return []; }))).then((l) => l.flat()));

export class Show {
  // el, rate, note: makers of page parts. ship: see ctx. root: the section of the page
  constructor({ root, el, rate, note, ship, calm, state, keep, sound }) { Object.assign(this, { sound, root, el, rate, note, ship, calm, S: state, keep }); this.job = 0; this.stills = new Map(); this.skies = new Map(); this.purges = new Set(); this.t = 0; this.play = !calm; this.size = 1; this.times = []; this.pictures = true; this.bare = new Set(); /* versions with no picture file */ this.settle(); new ResizeObserver(() => { for (const x of this.root.querySelectorAll('.flat')) this.fit(x, x.parentNode); }).observe(root); }

  async open(group) {
    this.group = group; this.on = true; if (!this.hz) { this.hz = 16.7; screenTime().then((ms) => { this.hz = ms; this.gov.set(ms); }); } const list = (await load()).filter((e) => e.group === group); if (!this.on || this.group !== group) return; this.list = list; const s = (this.S.show ??= {}); this.e = list.find((e) => e.id === s[group]) || list[0]; this.id = null; this.build();
  }
  close() { this.on = false; this.job++; this.drop(); for (const f of this.purges) f(); this.clean(); if (this.R) { this.k = null; this.C.setSize(4, 4); this.R.setSize(4, 4, false); } }
  clean() { for (const q of this.skies.values()) q.free(); this.skies.clear(); }
  // the quality of the picture: one governor for all films. A new film starts at the step that the last one needed
  settle() { this.gov ??= new Governor(10, 0, 500); this.gov.clear(); this.n = 0; }
  drop() { this.sound?.stop(); this.view?.el?.remove(); this.view?.dispose?.(); this.view = null; if (this.skies.size > 5) this.clean(); }

  build() {
    const { el, root, e } = this; if (!e) { root.replaceChildren(el('p', { className: 'empty', textContent: 'Nothing here yet. This part is still in work.' })); return; }
    const stage = el('div', { className: 'showstage' }); this.stage = stage; const tab = (x) => el('button', { textContent: x.name, onclick: () => { this.e = x; this.id = null; this.S.show[this.group] = x.id; this.keep(); this.build(); }, attr: { 'aria-pressed': x === e } });
    root.replaceChildren(el('div', { className: 'showbar' }, el('div', { className: 'showtabs', attr: { role: 'group', 'aria-label': 'Elements' } }, ...this.list.map(tab)), el('p', { textContent: e.brief }), WEAK[e.id] ? el('p', { className: 'weak' }, el('b', { textContent: 'Weak points: ' }), WEAK[e.id].replace(/{(\w\d)}/g, (_, i) => `“${e.versions[i]?.[0] ?? i}”`)) : null), stage); this.id ? this.one() : this.grid();
  }

  // ---------- nine stills
  grid() {
    const { el, e } = this; this.drop(); const me = ++this.job; this.stage.className = 'showstage nine'; this.stage.replaceChildren(...IDS.filter((i) => live(e, i)).map((id) => { const [name, line] = e.versions[id], key = `el-${e.id}-${id}`, pic = el('canvas', { width: 960, height: 540 }), face = el('div', { className: 'face' }, pic, el('p', { className: 'wait', textContent: 'Waiting' })); face.dataset.id = id;
      const c = el('div', { className: 'cell shot' }, el('button', { className: 'pic', onclick: () => this.pick(id), attr: { 'aria-label': `Open ${name}` } }, face), el('div', { className: 'cap' }, el('div', {}, el('b', { textContent: name }), el('span', { className: `d-${id[0]}`, textContent: label(this.e, id) }), el('p', { textContent: line })), this.rate(key, name))); c.dataset.key = key; return c; }));
    (async () => { for (const id of IDS) { const face = this.stage.querySelector(`[data-id=${id}]`); if (!face) continue; const k = `${e.id}-${id}`; try { if (this.pictures && !this.bare.has(k) && !this.stills.has(k)) { const img = SHEETS[e.id]?.split(' ').includes(id) ? await cell(e.id, IDS.indexOf(id)) : null; if (me !== this.job) return; if (img) this.stills.set(k, { img }); else this.bare.add(k); } if (!this.stills.has(k)) { face.querySelector('.wait').textContent = 'Drawing'; await new Promise((r) => setTimeout(r, 30)); if (me !== this.job) return; const v = await this.start(e.versions[id][2], true); if (me !== this.job) { v.dispose?.(); return; } try { const at = v.still ?? 0; if (v.el) { v.el.style.visibility = 'hidden'; face.append(v.el); } v.step(0, 0); v.step(at, 1 / 60); let img = null; if (v.scene) { this.R.shadowMap.autoUpdate = true; this.draw(v, 960, 540, 1); img = document.createElement('canvas'); img.width = 960; img.height = 540; img.getContext('2d').drawImage(this.R.domElement, 0, 0, 960, 540); } this.stills.set(k, { img, el: v.el?.cloneNode(true) }); copyCanvas(v.el, this.stills.get(k).el); if (v.el) this.stills.get(k).el.style.visibility = ''; } finally { v.el?.remove(); v.dispose?.(); } }
      const s = this.stills.get(k), g = face.firstChild.getContext('2d'); g.fillStyle = '#050608'; g.fillRect(0, 0, 960, 540); if (s.img) g.drawImage(s.img, 0, 0, 960, 540); if (s.el) { s.el.className += ' flat'; s.el.inert = true; face.append(s.el); this.fit(s.el, face); } face.querySelector('.wait')?.remove(); face.classList.add('done'); } catch (x) { if (me !== this.job) return; console.error(k, x); face.querySelector('.wait')?.remove(); face.append(this.el('p', { className: 'bad', textContent: 'This version did not start.' })); } } this.onready?.(); })();
  }
  fit(x, box) { const k = Math.min(box.clientWidth / W, box.clientHeight / H); Object.assign(x.style, { position: 'absolute', width: `${W}px`, height: `${H}px`, left: `${(box.clientWidth - W * k) / 2}px`, top: `${(box.clientHeight - H * k) / 2}px`, transformOrigin: '0 0', transform: `scale(${k})` }); }

  // ---------- one version in motion
  pick(id) { this.id = id; this.one(); }
  async one() {
    const { el, e, id } = this; this.drop(); const me = ++this.job, [name, line, make] = e.versions[id], key = `el-${e.id}-${id}`, face = el('div', { className: 'face big' }, el('p', { className: 'wait', textContent: 'Starting' })), step = (d) => { const l = IDS.filter((i) => live(e, i)); this.pick(l[(l.indexOf(id) + d + l.length) % l.length]); };
    const go = el('button', { textContent: this.play ? 'Pause' : 'Play', onclick: () => { this.play = !this.play; go.textContent = this.play ? 'Pause' : 'Play'; } }), card = el('div', { className: 'showcard' }, el('div', {}, el('h3', { textContent: name }), el('p', { className: 'meta' }, el('span', { className: `d-${id[0]}`, textContent: label(this.e, id) }), ` ${line}`), RANKS[key] ? el('p', { className: 'meta', textContent: `Claude’s rating: ${RANKS[key][0]}. ${RANKS[key][1]}` }) : null), el('div', { className: 'row' }, el('button', { textContent: 'All versions', onclick: () => { this.id = null; this.grid(); } }), el('button', { textContent: 'Previous', onclick: () => step(-1) }), el('button', { textContent: 'Next', onclick: () => step(1) }), go, el('button', { textContent: 'Replay', onclick: () => { this.t = 0; this.play = true; go.textContent = 'Pause'; } }), ...(this.sound ? [this.sound.button(el)] : [])), this.rate(key, name), this.note(key, `Note on ${name}`));
    if (this.group === 'interface' && !['hub', 'dock'].includes(e.id)) face.addEventListener('click', (q) => { if (q.target.closest('button,[data-a],[data-act],a,input')) this.sound?.say(`tap-${e.id}`, .8); }, true);
    this.face = face; this.stage.className = 'showstage solo'; this.stage.replaceChildren(face, card); this.onready?.(); let v; try { v = await this.start(make, false); if (me === this.job) await this.prepare(v, face, me); } catch (x) { if (me !== this.job) return; console.error(key, x); face.replaceChildren(el('p', { className: 'bad', textContent: 'This version did not start. Reload the page, or choose another one.' })); return; } if (me !== this.job) { v.dispose?.(); return; }
    this.view = v; v.changed ??= () => { this.dirty = true; }; this.t = 0; this.sound?.film(`${e.id}-${id}`, v); face.replaceChildren(); if (v.scene) { face.append(this.gl().domElement); } if (v.el) { face.append(v.el); this.fit(v.el, face); } this.dirty = true; this.settle(); try { v.step(this.t = this.play ? 0 : v.still ?? 0, 0); } catch (x) { this.fail(key, x); return; }
    let hold = null; face.onpointerdown = (q) => { if (q.target.closest('button,input,a,[data-live]')) return; hold = [q.clientX, q.clientY]; face.setPointerCapture(q.pointerId); }; face.onpointermove = (q) => { if (!hold) return; v.drag?.((q.clientX - hold[0]) / face.clientWidth, (q.clientY - hold[1]) / face.clientHeight); hold = [q.clientX, q.clientY]; this.dirty = true; }; face.onpointerup = face.onpointercancel = () => { hold = null; }; face.onwheel = (q) => { if (!v.zoom) return; q.preventDefault(); v.zoom(Math.exp(q.deltaY * .001)); this.dirty = true; }; face.onclick = () => { this.dirty = true; };
  }

  // Plays the whole film one time in a picture of 64 x 36 points before anybody sees it. All shader programs, grids and buffers are then ready, so nothing stops in the middle of an explosion. The programs stay for the next film
  async prepare(v, face, me) {
    if (!v.scene || (!v.loop && !v.warm) || this.group === 'interface') return; const keep = () => { for (const q of this.R.info.programs) if (!q.stays) { q.stays = true; q.usedTimes++; } this.k = null; }; if (v.warm) { this.k = null; v.step(0, 0); v.warm(() => { this.R.shadowMap.autoUpdate = true; this.draw(v, 64, 36, 1); }); keep(); return; } const say = face.querySelector('.wait'), end = Math.min(v.loop, 40), t0 = performance.now(); let was = t0; this.k = null;
    for (let t = 0; t < end; t += .1) { v.step(t, t ? .1 : 0); this.R.shadowMap.autoUpdate = true; this.draw(v, 64, 36, 1); const now = performance.now(); if (now - t0 > 8000) break; if (now - was > 50) { if (say) say.textContent = `Preparing: ${Math.round(t / end * 100)} %`; await new Promise((r) => setTimeout(r)); if (me !== this.job) return; was = performance.now(); } }
    keep(); }

  // makes a version. When it fails part way, or the visitor has left, everything that it took goes back
  async start(make, small) { const undo = []; try { return await make(this.ctx(small, undo)); } catch (x) { undo.over = true; for (const f of undo.splice(0)) f(); throw x; } }
  ctx(small, undo) { const job = this.job, late = () => { if (undo.over || job !== this.job) throw Error('closed'); }; return { THREE, R: this.gl(), small, calm: this.calm, undo: (f) => { if (undo.over) f(); else undo.push(f); late(); }, purge: (f) => this.purges.add(f), ship: async (...q) => { const s = await this.ship(...q), f = () => s.free(); if (undo.over) f(); else undo.push(f); late(); return s; }, sky: (scene, look = {}) => { late(); const k = JSON.stringify(look); let q = this.skies.get(k); if (!q) { const tmp = new THREE.Scene(), { stars, free } = makeSky(this.gl(), tmp, { size: 768, ...look }); this.skies.set(k, q = { bg: tmp.background, env: tmp.environment, stars, free }); } scene.background = q.bg; scene.environment = q.env; const st = new THREE.Points(q.stars.geometry, q.stars.material); st.frustumCulled = false; st.renderOrder = -1; scene.add(st); return { stars: st }; } }; }
  gl() {
    if (this.R) return this.R; const R = this.R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.domElement.className = 'showgl';
    this.C = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.pass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera()); this.C.addPass(this.pass); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82); const hp = this.bloom.materialHighPassFilter, tx = 'vec4 texel = texture2D( tDiffuse, vUv );'; hp.fragmentShader = hp.fragmentShader.replace(tx, `${tx} if (!(dot(abs(texel.rgb), vec3(1.)) < 1e3)) texel = vec4(0., 0., 0., 1.);`); this.C.addPass(this.bloom); this.C.addPass(new OutputPass()); return R;
  }
  draw(v, w, h, ratio) { const R = this.gl(), s = v.cam.isOrthographicCamera ? 0 : 4; /* such a view is one flat picture that is smoothed already: to do it twice costs a second full set of points */ for (const t of [this.C.renderTarget1, this.C.renderTarget2]) if (t.samples !== s) { t.samples = s; t.dispose(); } const k = `${w}x${h}x${ratio}`; if (this.k !== k) { this.k = k; R.setPixelRatio(ratio); R.setSize(w, h, false); this.C.setPixelRatio(ratio); this.C.setSize(w, h); } if (v.cam.isPerspectiveCamera && Math.abs(v.cam.aspect - w / h) > 1e-3) { v.cam.aspect = w / h; v.cam.updateProjectionMatrix(); } this.pass.scene = v.scene; this.pass.camera = v.cam; this.C.render(); }
  fail(key, x) { console.error(key, x); this.drop(); this.face.replaceChildren(this.el('p', { className: 'bad', textContent: 'This version stopped. Choose it again, or choose another one.' })); }
  // the page calls this on every picture of the screen
  frame(ms) { try { this.tick(ms); } catch (x) { this.fail(`el-${this.e?.id}-${this.id}`, x); } }
  tick(ms) {
    if (!this.on || document.hidden) return; const from = performance.now(), v = this.view; if (!v) return; this.sound?.at(this.t, this.play); const dt = Math.min(ms, 100) / 1000, w = this.face.clientWidth, h = this.face.clientHeight; if (!w) return;
    if (this.w !== w || this.h !== h) { this.w = w; this.h = h; if (v.el) this.fit(v.el, this.face); this.dirty = true; } if (this.play) { this.t += dt; if (v.loop && this.t > v.loop) this.t = 0; v.step(this.t, dt); } else if (!this.dirty) return; else v.step(this.t, 0); const calm = !!v.rest; if (calm && !this.dirty && this.sharp) return; this.sharp = calm; /* nothing moves: one last picture with all its pixels, then the graphics card has no work */ this.dirty = false;
    // the picture keeps its 16:9 shape. Fewer pixels when the screen cannot follow, at most 4K
    if (v.scene) { this.R.shadowMap.autoUpdate = this.n++ % (this.play ? this.gov.now.shadow - 1 : 1) === 0; /* shadows every second picture */ const s = Math.min(w / 16, h / 9), a = Math.floor(s * 16), b = Math.floor(s * 9), dpr = Math.min(devicePixelRatio || 1, 3840 / a); Object.assign(this.R.domElement.style, { width: `${a}px`, height: `${b}px`, left: `${(w - a) / 2}px`, top: `${(h - b) / 2}px` }); this.draw(v, a, b, dpr * (calm ? 1 : this.size)); }
    const g = this.gov; if (calm) { g.clear(); return; } this.cost = performance.now() - from; if (v.scene && this.play && g.feed({ card: null, script: this.cost, frame: ms })) this.apply(); }
  apply() { const g = this.gov.now; this.size = g.scale; LEVEL.value = g.level; EASE.value = 1; this.dirty = true;
  }
}
// a still that was made before (one cell of stills/sheets/<element>.jpg, written by sheets.py), or nothing: then the page draws it itself
const files = new Map(), picture = (src) => { if (!files.has(src)) files.set(src, new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; })); return files.get(src); };
async function cell(name, n) { const i = await picture(`stills/sheets/${name}.jpg`); if (!i) return null; const c = document.createElement('canvas'); c.width = 960; c.height = 540; c.getContext('2d').drawImage(i, n % 3 * 960, Math.floor(n / 3) * 540, 960, 540, 0, 0, 960, 540); return c; }
// a copy of an element loses what was drawn in its canvases
function copyCanvas(from, to) { if (!from) return; const a = from.querySelectorAll('canvas'), b = to.querySelectorAll('canvas'); a.forEach((c, i) => { try { b[i].getContext('2d').drawImage(c, 0, 0); } catch { /* a 3D canvas has no copy */ } }); }
