// Westerlund shipyard: compare, turn, listen, pick. Picks: db "picks" when the page has it, always localStorage too.
import { THREE, hullMaterial, makeSky, addLights, fitSun, plumes } from './stage.js';
import { Kit } from './kit.js';
import { Yard, assemble } from './yard.js';
import { WEAPONS, STATES } from './sim.js';
import { PortPage } from './port-page.js';
import { RANKS } from './ranks.js';
import { Sound, rows as soundRows, bytes } from './show-sound.js';
import { Show, GROUPS } from './show.js';
import { dress, UNIT } from './colony.js';
import { makeWorld, setting } from './world.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FACTIONS, FLEETS, KINDS, SETS, WORKS, MADE, ROLE_SIZE, SIZES, SOVEREIGN, CLASSES, DIRECTIONS, IDEAS, CUES, DIR_SLUG, TAKE, OUT, FORMS, AGAIN, SOUNDS } from './data.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const [k, v] of Object.entries(props.attr || {})) e.setAttribute(k, v); e.append(...kids.filter((x) => x != null)); return e; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
const ids = Object.keys(IDEAS), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dirName = (id) => DIRECTIONS.find((d) => d[0] === id[0])[1];

// ---------- picks
// One record per item: { r, rt, n, nt, q, qt } = pick, its time, note, its time, finish (1 rework, 2 improve, 3 perfect), its time. Two copies merge field by field, so a pick never erases a note.
const old = (p = {}) => (p.t && !p.rt && !p.nt ? { r: p.r, rt: p.r != null ? p.t : 0, n: p.n, nt: p.n != null ? p.t : 0 } : p); // the first page version kept one time per record
const FIELDS = ['r', 'n', 'q'], newer = (x, y) => { const a = old(x), b = old(y); return Object.fromEntries(FIELDS.flatMap((f) => { const t = `${f}t`, s = (b[t] || 0) > (a[t] || 0) ? b : a; return [[f, s[f] || ''], [t, s[t] || 0]]; })); };
const same = (a = {}, b = {}) => FIELDS.every((f) => (a[`${f}t`] || 0) === (b[`${f}t`] || 0));
// One database call may hang: give up after 15 s and try again later.
const within = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('no answer')), 15000))]);
const picks = Object.fromEntries(Object.entries(store.get('wl-picks', {})).map(([k, v]) => [k, newer(v)])), queue = new Set(); let db = null, loaded = false, sending = false, local = true, later, ready = false;
const pick = (k) => ((picks[k]?.rt || 0) < (AGAIN[k] || 0) ? '' : picks[k]?.r || ''); // the pick to show: none for a version made again since
const grade = (k) => ((picks[k]?.qt || 0) < (AGAIN[k] || 0) ? '' : picks[k]?.q || ''); // the finish, by the same rule
const status = (t) => { $('#saved').textContent = t; };
const count = () => { const v = Object.keys(picks).map(pick), n = (r) => v.filter((p) => p === r).length; return `${n('y')} yes · ${n('m')} maybe · ${n('n')} no · ${Object.keys(picks).filter(grade).length} rated`; };
const tell = () => status(`${count()} · ${db && loaded ? (queue.size ? (sending ? 'saving' : 'waiting to save') : 'saved') : db ? (local ? 'saved in this browser; Claude cannot read it yet' : 'not saved yet, trying again') : local ? 'saved in this browser' : 'not saved: this browser blocks storage'}`);
function keepLocal() { const other = store.get('wl-picks', {}); for (const [k, v] of Object.entries(other)) picks[k] = newer(picks[k], v); local = store.set('wl-picks', picks); }
// Edits made in this browser and not stored yet: { key: { r: edit id, n: edit id } }. Such a field wins over the database whatever the clocks say.
let mem = {}; const pend = () => (mem = store.get('wl-pend', mem)), setPend = (p) => { mem = p; store.set('wl-pend', p); };
const flag = (k, f) => { const p = pend(); (p[k] ??= {})[f] = Math.random().toString(36).slice(2); setPend(p); };
const unflag = (k, sent) => { const p = pend(), e = p[k]; if (!e) return true; for (const f of FIELDS) if (sent[f] && e[f] === sent[f]) delete e[f]; const free = !FIELDS.some((f) => e[f]); if (free) delete p[k]; setPend(p); return free; };
// The record to keep: a waiting edit from here with a later time than the database has, else the newer of the two. Returns the edits it holds.
function merge(k, data) { const mine = { ...pend()[k] }; keepLocal(); const a = newer(picks[k]), b = newer(data), m = newer(a, b), now = Date.now(); for (const f of FIELDS) if (mine[f]) { m[f] = a[f]; m[`${f}t`] = Math.max(now, a[`${f}t`], b[`${f}t`] + 1); } picks[k] = m; keepLocal(); return mine; }
const soon = (ms) => { clearTimeout(later); later = setTimeout(sync, ms); };
async function sync() {
  if (!db || sending) return; sending = true;
  try {
    if (!loaded) { const s = await within(db.collection('picks').limit(1000).get()); if (s.metadata?.fromCache) throw new Error('offline copy'); const have = {}; s.docs.forEach((d) => { have[d.id] = d.data(); merge(d.id, d.data()); });
      for (const [k, v] of Object.entries(picks)) if (pend()[k] || !same(v, old(have[k]))) queue.add(k); loaded = ready = true; paint(); noteSync(); }
    let bad = 0; for (let again = true; again;) { again = false; for (const k of [...queue]) try { const doc = db.doc(`picks/${k}`), now = await within(doc.get()), was = picks[k], data = now.exists ? now.data() : {}, mine = merge(k, data); if (!same(was, picks[k])) { paint(); noteSync(); }
      const sent = { ...picks[k] }; if (!same(sent, old(data))) await within(doc.set(sent)); if (unflag(k, mine) && same(sent, picks[k])) queue.delete(k); else again = true; } catch { if (++bad > 3) throw new Error('database'); } } // one bad record does not hold up the others
    if (queue.size) soon(8000);
  } catch { soon(8000); }
  sending = false; if (!ready) { ready = true; noteSync(); } tell();
}
function save(key, change, wait = 0) { const p = newer(picks[key]), t = Math.max(Date.now(), ...FIELDS.map((f) => p[`${f}t`] + 1)), c = {}; for (const f in change) Object.assign(c, { [f]: change[f], [`${f}t`]: t }); picks[key] = { ...p, ...c }; keepLocal(); for (const f in change) flag(key, f); queue.add(key); tell(); if (db) soon(wait); paint(); }
addEventListener('storage', (e) => { if (e.key === 'wl-picks') { for (const [k, v] of Object.entries(store.get('wl-picks', {}))) picks[k] = newer(picks[k], v); paint(); noteSync(); tell(); } });
addEventListener('pagehide', () => { sync(); });
const TABS = ['ships', 'shapes', 'combat', 'world', 'interface', 'music', 'sounds', 'take'];
const RATE = [['y', 'Yes'], ['m', 'Maybe'], ['n', 'No']], GRADE = [['1', 'Rework'], ['2', 'Needs some improvement'], ['3', 'Perfect']];
function rate(key, name) { const w = el('div', { className: 'rate', attr: { role: 'group', 'aria-label': `Your pick for ${name}` } }); w.dataset.key = key; for (const [r, t] of RATE) w.append(el('button', { textContent: t, onclick: () => save(key, { r: pick(key) === r ? '' : r }), attr: { 'data-r': r } }));
  const g = el('div', { className: 'grade', attr: { role: 'group', 'aria-label': `Finish of ${name}` } }), mine = RANKS[key]; for (const [q, t] of GRADE) g.append(el('button', { textContent: q, title: `${q}: ${t}`, onclick: () => save(key, { q: grade(key) === q ? '' : q }), attr: { 'data-q': q, 'aria-label': `${q}: ${t}` } }));
  if (mine) g.append(el('span', { textContent: `Claude: ${mine[0]}`, title: mine[1] })); w.append(g); return w; }
function paint() { for (const w of $$('.rate')) for (const b of w.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.q ? grade(w.dataset.key) === b.dataset.q : pick(w.dataset.key) === b.dataset.r);
  for (const c of $$('.cell')) c.className = `cell${c.classList.contains('shot') ? ' shot' : ''} r-${pick(c.dataset.key)}`;
  for (const b of $$('#factions button')) { const at = `ship-${b.dataset.f}-`, all = CLASSES.flatMap(([c]) => ids.map((i) => `${at}${i}-${c}`)).filter((k) => !OUT.has(k)); $('small', b).textContent = `${all.filter(pick).length} of ${all.length}`; }
  for (const b of $$('#fleets button')) { const n = Object.entries(picks).filter(([k, v]) => k.startsWith(`fleet2-${b.dataset.f.slice(3)}-`) && /\d$/.test(k) && v.r).length; $('small', b).textContent = `${n} of ${Object.entries(SIZES).reduce((n, [k, v]) => n + (MADE(b.dataset.f, k) < 9 ? MADE(b.dataset.f, k) : b.dataset.f !== 'f2-xft' ? SETS(k).length * v.length : k === 'port' ? 0 : k === 'role' ? 10 : SETS(k).length * v.length), 0)}`; } }
(async () => { keepLocal(); tell(); const free = setTimeout(() => { ready = true; noteSync(); }, 15000); try { db = await window.claude?.use?.('db'); } catch { db = null; } clearTimeout(free); if (!db) { ready = true; noteSync(); } tell(); if (db) sync(); })();
function noteBox(key, label) { const t = el('textarea', { rows: 2, value: picks[key]?.n || '', id: `note-${key}`, readOnly: !ready }); t.dataset.note = key; t.addEventListener('input', () => save(key, { n: t.value }, 600)); return el('label', {}, label, t); }
// Each key press is stored before anything else runs, so the stored text is always the newest: also in a box that has the focus, and in a second tab.
function noteSync() { for (const t of $$('[data-note]')) { t.readOnly = !ready; const n = picks[t.dataset.note]?.n || ''; if (t.value !== n) t.value = n; } }

// ---------- state
const S = { tab: 'ships', f: 'f2-spc', c: 'c', view: 'nine', id: 'c1', lines: true, ag: false, kind: 'ship', lang: 'A', n: '3', motion: null, gun: 'missile', place: 0, ...store.get('wl-state', {}) };
if (!store.get('wl-state', {}).kind) Object.assign(S, { f: 'f2-spc', view: 'nine' }); // first visit since the new fleets: start there
if (![...FACTIONS, ...FLEETS].some((x) => x[0] === S.f)) S.f = 'f2-spc'; if (!KINDS.some((k) => k[0] === S.kind)) S.kind = 'ship'; if (S.f.startsWith('f2-') && !MADE(S.f, S.kind)) S.kind = 'ship'; if (!SETS(S.kind).includes(S.lang)) S.lang = SETS(S.kind)[0]; if (!(SIZES[S.kind] || [1, 2, 3]).some((_, i) => String(i + 1) === S.n)) S.n = '1';
if (S.motion !== true && S.motion !== false) S.motion = null; // null: the page decides from the frame rate and the reduced-motion setting
const fleet = () => FLEETS.find((x) => x[0] === S.f), I = () => (fleet() ? S.lang : S.id), K3 = () => (fleet() ? (S.kind === 'mod' ? 'mod' : (S.kind === 'port' ? 'station' : S.kind) + S.n) : S.c), alone = () => fleet() && (S.kind === 'mod' || S.kind === 'port'), inPort = () => fleet() && S.kind === 'port' && port.on;
if (fleet()?.[4] && alone()) Object.assign(S, { kind: 'ship', view: 'nine' }); if (alone()) S.view = 'one'; if (!WEAPONS[S.gun]) S.gun = 'missile';
const sizes = () => (S.f === 'f2-xft' && (S.kind === 'craft' || S.kind === 'role') ? SIZES[S.kind].slice(0, S.kind === 'role' ? 10 : 3).map((_, i) => `Form ${i + 1}`) : (SIZES[S.kind] || SIZES.ship).slice(0, MADE(S.f, S.kind))); // nobody can tell what a Xenoform is for
const NS = (kind = S.kind) => ((kind === S.kind ? sizes() : SIZES[kind]) || []).map((_, i) => String(i + 1)), wide = () => (fleet() ? (S.kind === 'role' ? Math.ceil(NS().length / 3) : NS().length) : 3); // sizes of this kind
const cells = () => (fleet() ? SETS(S.kind).flatMap((id, y) => NS().map((n, i) => ({ id, c: S.kind + n, n, x: i % wide(), y: y + Math.floor(i / wide()) }))) : left().map((id, i) => ({ id, c: S.c, x: i % 3, y: Math.floor(i / 3) })));
const left = (c = S.c) => ids.filter((id) => !OUT.has(`ship-${S.f}-${id}-${c}`)); // first round: the designs that are not taken out
S.ag = false; if (TABS.includes(location.hash.slice(1))) S.tab = location.hash.slice(1);
const keep = () => store.set('wl-state', { tab: S.tab, f: S.f, c: S.c, view: S.view, id: S.id, lines: S.lines, kind: S.kind, lang: S.lang, n: S.n, motion: S.motion, gun: S.gun, place: S.place, show: S.show, sound: S.sound });
const rows = () => (fleet() ? Math.max(1, ...cells().map((q) => q.y + 1)) : 3), half = () => (fleet() && SETS(S.kind).length < 2 && shown.length < 6 ? shown.length : Math.ceil(shown.length / 2)); // half: models in the left column of the view of true sizes
const shipKey = (f, id, c) => (f.startsWith('f2-') ? `fleet2-${f.slice(3)}-${id}-${c}` : `ship-${f}-${id}-${c}`);

// ---------- renderer
const canvas = $('#gl'), stage = $('#stage'); let R, scene, lights, cam, composer, bloom, sky, dead = false;
try {
  R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
  scene = new THREE.Scene(); sky = makeSky(R, scene); lights = addLights(scene, 2048); cam = new THREE.PerspectiveCamera(26, 1, 1, 4e5);
  composer = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, cam)); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82); const hp = bloom.materialHighPassFilter, tx = 'vec4 texel = texture2D( tDiffuse, vUv );'; if (!hp.fragmentShader.includes(tx)) console.warn('The glow guard did not apply.'); hp.fragmentShader = hp.fragmentShader.replace(tx, tx + ' if (!(dot(abs(texel.rgb), vec3(1.)) < 1e3)) texel = vec4(0., 0., 0., 1.);'); // the glow spreads one invalid pixel into a black box: drop it first
  composer.addPass(bloom); composer.addPass(new OutputPass());
} catch { dead = true; $('#load').textContent = 'This browser could not start 3D graphics. Turn on hardware acceleration in the browser settings, then open the page again.'; }
const mods = {}, cache = new Map(); let agData;
// a fleet and its later parts: roles and colonies have their own files
const fleetMod = async (f) => { const none = (e) => { console.error(e); return {}; }, [m, r, k, w] = await Promise.all([import(`./fleet-${f}.js`), import(`./roles-${f}.js`).catch(none), import(`./colony-${f}.js`).catch(none), WORKS[f] ? import(`./works-${f}.js`).catch(none) : {}]); return { ...m, models: { ...m.models, R: r.roles || {}, K: k.colonies || {}, Y: w.yards || {}, D: w.defences || {} } }; };
const loadMod = async (f) => (mods[f] ??= f.startsWith('f2-') ? await fleetMod(f.slice(3)) : await import(`./ships-${f}.js`));
async function agLoad() { return (agData ??= await fetch('ag-ships.json').then((r) => { if (!r.ok) throw new Error('AG ships did not load'); return r.json(); })); }
const weight = () => [...cache.values()].reduce((n, g) => n + (g.userData.tris || 0), 0);
// the oldest models go first, by number and by size; the last thirteen built are in use
function trim() { for (const [k, g] of [...cache].slice(0, -13)) { if (cache.size <= 48 && weight() < 1.6e6) break; if (g.parent || g.userData.held) continue; cache.delete(k); g.userData.mend?.(); g.traverse((o) => { o.geometry?.dispose(); o.material?.userData?.u?.uAO?.value.dispose(); o.material?.userData?.first?.dispose(); o.material?.dispose?.(); }); } }
// a yard at work: a ship that is not finished, in the slip, with the lamps of the yard on it (works-<fleet>.js says which ship)
async function atWork(G, m, c, k, f) {
  const s = k.info.slip, w = m.inSlip?.[c] || { set: 'A', key: 'ship1', done: .6 }, e = m.models[w.set]?.[w.key]; if (!s || !e) return;
  const { unfinished } = await import('./works-exu.js'), q = new Yard(m.pal, 5); e[2](q); unfinished(q, w.done); const h = assemble(q, m.look, 4, f.slice(3), false), hull = h.userData, o = hull.box.getCenter(new THREE.Vector3()), x = new THREE.Vector3(...s.way).normalize(), y = new THREE.Vector3(...s.up).normalize(), pose = new THREE.Group();
  h.position.copy(o).negate(); pose.add(h); pose.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))); pose.position.set(...s.p); G.add(pose); G.userData.tris += hull.tris || 0;
  const z = new THREE.Vector3().crossVectors(x, y), lamps = k.info.lamps || [-1, 0, 1].map((i) => ({ p: new THREE.Vector3(...s.p).addScaledVector(x, i * s.l * .33).addScaledVector(y, s.h * .42).addScaledVector(z, (i || 1) * s.w * .3).toArray() }));
  for (const { p, color = '#ffeccd', intensity = 900, decay = 1.2 } of lamps.slice(0, 3)) { const l = new THREE.PointLight(color, intensity, 0, decay); l.position.set(...p); G.add(l); }
}
async function ship(f, id, c) {
  const key = id === 'ag' ? `ag-${f}${c}` : `${f}-${id}${c}`; if (cache.has(key)) { const g = cache.get(key); cache.delete(key); cache.set(key, g); return g; }
  if (f.startsWith('f2-') && id !== 'ag') { const m = await loadMod(f), [name, role, fn] = m.models[id][c], k = new Yard(m.pal, 'ABRKYD'.indexOf(id) * 31 + c.length * 7 + (+c.slice(-1) || 0) + 3); fn(k); const G = assemble(k, m.look, 'ABRKYD'.indexOf(id) * 3 + (+c.slice(-1) || 0) + 1, f.slice(3), /^(station|colony|yard|def)/.test(c)); Object.assign(G.userData, { name, role, about: m.langs[id] }); if (id === 'K') dress(G); if (id === 'Y') await atWork(G, m, c, k, f); cache.set(key, G); trim(); return G; }
  let geo, look = {}, info; const G = new THREE.Group();
  if (id === 'ag') { const d = (await agLoad()).find((x) => x.ship === f + c), n = d.glow.length, P = Float32Array.from(d.position), N = Float32Array.from(d.normal, (x) => x / 127), C = Float32Array.from(d.color, (x) => (x / 255) ** 2), M = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) M.set([.5, .5, d.glow[k] / 255, 0], k * 4);
    geo = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['mat', M, 4]]) geo.setAttribute(k, new THREE.BufferAttribute(a, s)); geo.computeBoundingBox(); geo.computeBoundingSphere(); geo.userData = { engines: [], marks: {}, tris: n / 3 }; info = { name: 'AG’s ship' };
  } else { const m = await loadMod(f), [name, role, , fn] = m.ships[id][c], k = new Kit(m.pal, ids.indexOf(id) * 7 + 'fcb'.indexOf(c) + 3); fn(k); geo = k.build(); look = { ...m.look, ...(m.looks?.[id] || {}) }; info = { name, role }; }
  const mesh = new THREE.Mesh(geo, hullMaterial(geo, { ...look, seed: ids.indexOf(id) * 3 + 2 })); mesh.castShadow = mesh.receiveShadow = true; G.add(mesh); const first = new THREE.Mesh(geo, mesh.material.userData.first); first.renderOrder = -.5; G.add(first);
  if (geo.userData.engines.length) { const p = plumes(geo, look.plume); G.add(p); G.userData.plume = p; }
  Object.assign(G.userData, { mesh, box: geo.boundingBox, marks: geo.userData.marks, tris: geo.userData.tris, len: geo.boundingBox.getSize(new THREE.Vector3()).x, ...info }); cache.set(key, G); trim(); return G;
}

// ---------- combat, world and interface: nine versions of each element
// A film gets a copy of a model. The copy shares its geometry with the model of the Ships tab, so that model stays in memory while a copy lives (instance() counts them)
const sound = new Sound(S, keep);
const show = new Show({ sound, root: $('#show'), el, rate, note: noteBox, calm, state: S, keep, ship: async (f, set, key) => { const g = await ship(`f2-${f}`, set, key), u = g.userData; return { ...u.instance(), box: u.box, len: u.len, marks: u.marks, info: u.info, u }; } });
show.onready = () => { paint(); noteSync(); };

// ---------- camera: exact fit of a box from any angle
const orbit = { yaw: .74, pit: .27, zoom: 1, turn: !calm }; const v3 = () => new THREE.Vector3();
function place(box, aspect, { yaw = orbit.yaw, pit = orbit.pit, zoom = 1, pad = 1.12, shift = 0, lift = 0, deep = 1.3 } = {}) {
  const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)), r = v3().crossVectors(new THREE.Vector3(0, 1, 0), d).normalize(), u = v3().crossVectors(d, r), c = box.getCenter(v3()), tv = Math.tan(cam.fov * Math.PI / 360) / pad, th = tv * aspect; let D = 1;
  for (let i = 0; i < 8; i++) { const p = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c); D = Math.max(D, p.dot(d) + Math.abs(p.dot(r)) / th, p.dot(d) + Math.abs(p.dot(u)) / tv); }
  D *= zoom; const rad = box.getSize(v3()).length() / 2; cam.aspect = aspect; cam.position.copy(c).addScaledVector(d, D); cam.up.set(0, 1, 0); cam.lookAt(c); cam.near = Math.max(D * .004, D - rad * deep); cam.far = 4e5; if (shift || lift) cam.setViewOffset(1000 * aspect, 1000, shift * 1000 * aspect, lift * 1000, 1000 * aspect, 1000); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
function light(box) { const c = box.getCenter(v3()), r = box.getSize(v3()).length() / 2 * 1.02; fitSun(lights.sun, r); lights.sun.position.add(c); lights.sun.target.position.copy(c); lights.sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true; }

// ---------- scene per view
let shown = [], job = 0, dirty = true, allBox = new THREE.Box3(), hover = null;
const port = new PortPage({ el, change: () => { dirty = true; dom(); }, aim: (d) => { orbit.yaw = Math.atan2(d.x, d.z); orbit.pit = Math.max(-1.35, Math.min(1.35, Math.asin(d.y))); } });
// colonies: the planet and the elevator of the place in view, and lengths in kilometres
let world = null; const colony = () => fleet() && S.kind === 'colony', far = (u) => (u.unit ? `${(u.len * u.unit / 1000).toFixed(1)} km` : `${Math.round(u.len).toLocaleString()} m`);
function settleIn(g) { world?.userData.free(); world = null; if (g && colony() && S.view === 'one') { world = makeWorld(setting(S.f.slice(3), S.n, S.place), g.userData); scene.add(world); } dirty = true; }
let guests = []; const letGo = (l) => { for (const u of l) u.held--; }; // the models of the open port stay in memory
const clear = () => { port.close(); letGo(guests); guests = []; settleIn(null); for (const g of shown) { g.userData.reset?.(); scene.remove(g); g.position.set(0, 0, 0); g.scale.setScalar(1); g.visible = true; } shown = []; };
const breathe = () => new Promise((r) => setTimeout(r));
async function rebuild() {
  if (dead) return; const me = ++job, L = $('#load'); L.hidden = false; dom(); clear(); dirty = true; settle();
  try {
    if (S.view === 'nine') { const got = [], all = cells(); for (const q of all) { L.textContent = `Building: ${got.length} of ${all.length}`; await breathe(); if (me !== job) return; got.push(await ship(S.f, q.id, q.c)); if (me !== job) return; } clear(); shown = got; for (const g of got) { g.visible = false; scene.add(g); } }
    else if (S.view === 'one') { L.textContent = 'Building the ship'; await breathe(); const g = await ship(S.f, S.ag ? 'ag' : I(), K3()); if (me !== job) return; if (fleet() && S.kind === 'port') { await openPort(me, g, L); if (me !== job) return; } else { clear(); if (g.userData.fleet && S.kind !== 'mod' && !g.userData.colony) { g.userData.arm(); g.userData.fresh = true; } shown = [g]; scene.add(g); settleIn(g); allBox.copy(g.userData.box); } }
    else { const g = [], fl = fleet(); for (const src of fl ? SETS(S.kind) : [S.id, 'ag']) for (const c of fl ? NS().map((n) => S.kind + n) : 'fcb') { L.textContent = `Building the ships: ${g.length} of ${(fl ? SETS(S.kind).length : 2) * (fl ? NS().length : 3)}`; await breathe(); if (me !== job) return; g.push(await ship(S.f, src, c)); } if (colony()) for (const c of ['station3', 'ship4']) g.push(await ship(S.f, 'A', c)); if (me !== job) return; clear(); shown = g; allBox.makeEmpty();
      const k = fl ? 1 : g[2].userData.len / g[5].userData.len, H = half(), real = (q) => (colony() && !q.userData.unit ? 1 / UNIT : 1), W = Math.max(...g.slice(0, H).map((q) => q.userData.len * real(q))), gap = W * .16; (H < g.length ? [0, H] : [0]).forEach((o) => { let y = 0; for (let i = Math.min(H, g.length - o) - 1; i >= 0; i--) { const q = g[o + i], s = o ? k : real(q), b = q.userData.box; q.scale.setScalar(s); const h = (b.max.y - b.min.y) * s; q.position.set(o ? gap / 2 - b.min.x * s : -gap / 2 - W - b.min.x * s, y - b.min.y * s, -(b.max.z + b.min.z) / 2 * s); y += h + W * .055; scene.add(q); q.updateMatrixWorld(true); allBox.union(new THREE.Box3().copy(b).applyMatrix4(q.matrixWorld)); } }); }
    if (S.view === 'size' && colony()) { // the capital on the left, the rest in a column beside it
      const at = (q, x, y) => { const b = q.userData.box, s = q.scale.x; q.position.set(x - b.min.x * s, y - b.min.y * s, -(b.max.z + b.min.z) / 2 * s); q.updateMatrixWorld(true); allBox.union(new THREE.Box3().copy(b).applyMatrix4(q.matrixWorld)); }, tall = (q) => (q.userData.box.max.y - q.userData.box.min.y) * q.scale.y, [big, ...rest] = shown, gap = big.userData.len * .07, H = rest.reduce((n, q) => n + tall(q) + gap, -gap); let y = Math.max(0, (tall(big) - H) / 2) + H; allBox.makeEmpty(); at(big, 0, Math.max(0, (H - tall(big)) / 2)); for (const q of rest) { y -= tall(q); at(q, big.userData.box.max.x - big.userData.box.min.x + gap * 1.5, y); y -= gap; } }
    if (S.view !== 'nine') light(allBox); L.hidden = true; if (fleet() && S.view === 'one') dom(); if (!fleet()) await agShot(me); settle();
  } catch (e) { console.error(e); if (me === job) L.textContent = 'A ship did not load. Choose the faction again, or reload the page.'; }
}
// the living port: the station in view, and the ships that visit it
async function openPort(me, g, L) {
  const home = S.f, size = +S.n, list = PortPage.guests(home, size), ships = new Map(), m = await loadMod(home), mine = []; let i = 0; const hold = (u) => { u.held = (u.held || 0) + 1; mine.push(u); }; hold(g.userData);
  try {
  for (const q of list) { L.textContent = `Building the ships that visit: ${i++} of ${list.length}`; await breathe(); if (me !== job) return; if (!(await loadMod(q.f)).models[q.lang][q.key]) continue; const s = await ship(q.f, q.lang, q.key); hold(s.userData); if (me !== job) return; ships.set(`${q.f}${q.lang}${q.key}`, { u: s.userData, fleet: q.f.slice(3), cls: q.cls, mines: q.mines, ride: q.ride }); }
  L.textContent = 'Opening the port'; await breathe(); if (me !== job) return; await port.ready(shipKey(home, S.lang, `port${S.n}`), g.userData, home.slice(3), size, ships); if (me !== job) return; clear(); guests = mine.splice(0); for (const s of ships.values()) s.u.reset?.(); shown = [g]; scene.add(g); scene.add(port.open(shipKey(home, S.lang, `port${S.n}`), g.userData, home.slice(3), size, ships, { pal: m.pal, look: m.look })); allBox.copy(port.box());
  } finally { letGo(mine); }
}
async function agShot(me) { const g = await ship(S.f, 'ag', S.c); if (me !== job) return; const box = $('#agcell'), w = 480, h = 300; $('#agtext').textContent = `AG’s ${CLASSES.find((c) => c[0] === S.c)[1].toLowerCase()} in the same light: ${g.userData.tris.toLocaleString()} triangles.`;
  const vis = shown.map((q) => q.visible), had = g.parent; shown.forEach((q) => { q.visible = false; }); const old = [g.position.clone(), g.scale.x]; g.position.set(0, 0, 0); g.scale.setScalar(1); g.visible = true; if (!had) scene.add(g); g.updateMatrixWorld(true); light(g.userData.box); place(g.userData.box, w / h, { yaw: .74, pit: .27 });
  const c = el('canvas', { width: w, height: h }), k = R.getPixelRatio(); R.setSize(w / k, h / k, false); R.render(scene, cam); c.getContext('2d').drawImage(canvas, 0, 0, w, h); box.style.backgroundImage = `url(${c.toDataURL('image/jpeg', .9)})`; size();
  if (!had) scene.remove(g); g.position.copy(old[0]); g.scale.setScalar(old[1]); g.updateMatrixWorld(true); shown.forEach((q, i) => { q.visible = vis[i]; }); if (S.view !== 'nine') light(allBox); dirty = true; draw(last, 16); }

// ---------- resolution follows the frame rate, up to 4K. A slow machine draws only on a change: light while the ship turns, sharp when it stops.
const LOW = .3, Q = { s: 1, cap: 1, refresh: 16.7, budget: 18.5, t: [], calm: 0, probe: null, up: 0, over: 0, fps: 0, slow: false, cost: 0, now: 1, gap: 17 }, settle = () => { Q.t = []; Q.cap = 1; Q.calm = Q.up = Q.over = 0; Q.probe = null; Q.budget = Math.max(18.5, Q.refresh * 1.15); };
const card3d = (() => { if (dead) return ''; const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) || ''); })(), noCard = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(card3d);
const cardName = (/^ANGLE \([^,]*, (?:ANGLE Metal Renderer: )?(.*?)(?: \(0x| Direct3D|, |\)$)/.exec(card3d)?.[1] || card3d || 'card name hidden').slice(0, 60);
if (noCard) { Q.slow = true; Q.s = .5; $('#nocard').hidden = false; }
let vw = 1, vh = 1, dpr = 1, movedAt = 0, drawnLast = false; const touch = () => { movedAt = performance.now(); dirty = true; };
function size() { if (dead) return; vw = Math.max(1, stage.clientWidth); vh = Math.max(1, stage.clientHeight); dpr = Math.min(devicePixelRatio || 1, Math.sqrt(3840 * 2160 / (vw * vh))); const r = dpr * Q.now; R.setPixelRatio(r); R.setSize(vw, vh, false); composer.setPixelRatio(r); composer.setSize(vw, vh); sky.stars.material.uniforms.uS.value = Math.max(1, r * vh / 1000); bloom.enabled = Q.now >= .5; for (const x of [composer.renderTarget1, composer.renderTarget2]) x.samples = Q.now >= .75 ? 4 : Q.now >= .5 ? 2 : 0; dirty = true; }
const still = () => (Q.slow ? Math.max(Q.s, .6, Math.min(1, Math.sqrt(500 / (Q.cost || vw * vh * dpr * dpr * 3e-4)))) : 1); // one sharp picture may take about half a second
function pace(ms) { if (ms > 4000) return; Q.t.push(ms); if (Q.t.length < 40 && (Q.t.length < 4 || Q.t.reduce((x, y) => x + y) < 700)) return; const a = Q.t.sort((x, y) => x - y)[Q.t.length >> 1], old = Q.s; Q.t = []; Q.fps = Math.round(1000 / a); Q.cost = a / (old * old);
  if (a > Q.budget) { Q.calm = 0;
    if (Q.up) { Q.cap = Q.s = Q.up; Q.up = 0; } // the last step up was too much: stay below it for this ship
    else if (Q.s > (Q.slow ? LOW : .5)) { Q.probe ??= { s: Q.s, a }; Q.s = Math.max(Q.slow ? LOW : .5, Q.s * Math.max(.5, Math.min(.92, Math.sqrt(16 / a)))); }
    else if (Q.slow) { /* already the lightest picture */ }
    else if (Q.probe && a > Q.probe.a * .93 && a <= 45) { Q.s = Q.probe.s; Q.budget = a * 1.12; Q.probe = null; } // fewer pixels did not help: the screen sets this rate, so keep the sharp picture
    else if ((a > 90 || !shown[0]?.userData.fight) && ++Q.over > 1) Q.slow = true; // half size is still too much: no constant motion, a light picture while it moves and a sharp one at rest
  } else { if (Q.s >= .6 && !noCard) Q.slow = false; Q.probe = null; Q.up = Q.over = 0; if (Q.s < Q.cap && ++Q.calm > 1) { Q.up = Q.s; Q.s = Math.min(Q.cap, Q.s * 1.15); Q.calm = 0; } }
  $('#perf').textContent = `${Q.fps} FPS · ${Math.round(vw * dpr * Q.now)} × ${Math.round(vh * dpr * Q.now)} · ${cardName}`; }
let last = 0;
function frame(t) {
  requestAnimationFrame(frame); if (GROUPS[S.tab]) { show.frame(t - last); last = t; return; } if (S.tab !== 'ships' || !shown.length || document.hidden) { last = t; return; } const dt = t - last; last = t; draw(t, dt);
}
// Moving parts and the damage simulation of the ship in view. Returns true while they need frames. A slow page or reduced motion goes straight to the result.
let tick = 0; const run = () => S.motion ?? (!calm && !Q.slow);
function act(dt) {
  if (S.view === 'nine' || !shown[0]?.userData.fleet) return false; if (inPort()) return actPort(dt); let go = false; const sec = Math.min(dt, 250) / 1000, on = run();
  for (const g of shown) { const u = g.userData, was = u.busy; if (!on && !u.busy && !u.fresh) continue; const jump = !on; u.busy = u.step(sec, on, jump); if (jump || (was && !u.busy)) R.shadowMap.needsUpdate = true; go ||= !jump; if (u.fresh || u.busy || was) logs(u); if (jump && (u.fresh || was && !u.busy)) dirty = true; u.fresh = false; }
  if (S.view === 'one') { const b = shown[0].userData.box, d = Math.max(b.min.distanceTo(allBox.min), b.max.distanceTo(allBox.max)); if (d > .5) { const k = on ? 1 - Math.exp(-sec * 2.6) : 1; allBox.min.lerp(b.min, k); allBox.max.lerp(b.max, k); if (d < 1) allBox.copy(b); light(allBox); dirty = true; } }
  if (world && on) world.userData.step(shown[0].userData.st.t);
  if (go && ++tick % 3 === 0) R.shadowMap.needsUpdate = true; return go;
}
function actPort(dt) {
  sound.port(port.port);
  const sec = Math.min(dt, 250) / 1000, on = run(), tall = vh * dpr * Q.now; if (on) { shown[0].userData.step(sec, true); port.step(sec, tall); } else if (dirty) { for (const s of [shown[0].userData, ...[...port.ships.values()].map((q) => q.u)]) s.step(9, false, true); port.draw(tall); } // no motion: every model in its last state
  const b = port.box(), k = on ? 1 - Math.exp(-sec * 2.2) : 1, far = b.min.distanceTo(allBox.min) + b.max.distanceTo(allBox.max); if (far > .01) { allBox.min.lerp(b.min, k); allBox.max.lerp(b.max, k); if (!on) { light(allBox); dirty = true; } }
  if (on && ++tick % 2 === 0) light(allBox); if (on ? tick % 20 === 0 : dirty) port.refresh($('#card')); return on;
}
function draw(t, dt) { const T = Q.slow ? 0 : t / 1000, nine = S.view === 'nine', parts = act(dt), turning = orbit.turn && !(inPort() && port.look === 'work') && !calm && !Q.slow && S.view === 'one', moving = (ptr.size > 0 && !nine) || performance.now() - movedAt < Math.max(250, Math.min(1500, Q.gap * 2.5)), live = turning || moving || parts || (!nine && !calm && !Q.slow);
  const want = live ? Q.s : still(); if (!live && !dirty && Math.abs(want - Q.now) < .02 && !(nine && hover >= 0 && !Q.slow && !calm)) { drawnLast = false; return; }
  if (Math.abs(want - Q.now) >= .02) { Q.now = want; size(); }
  if (live && drawnLast) Q.gap = dt; // never the gap after a sharp picture: it would count as motion
  for (const g of shown) { if (g.userData.fleet) continue; g.userData.mesh.material.userData.u.uTime.value = calm ? 0 : T; if (g.userData.plume) g.userData.plume.userData.u.uT.value = T; }
  if (S.view === 'nine') {
    const only = dirty || !(hover >= 0) ? null : hover, at = cells(); if (!dirty && only == null) return; const w = vw / wide(), h = vh / rows(); R.setScissorTest(true); R.shadowMap.enabled = true;
    shown.forEach((g, i) => { if (only != null && i !== only) return; const { x, y } = at[i]; if (only != null && g.userData.fleet) g.userData.step(Math.min(dt, 100) / 1000, true); g.visible = true; light(g.userData.box); place(g.userData.box, w / h, { pad: 1.2 }); R.setViewport(x * w, vh - (y + 1) * h, w, h); R.setScissor(x * w, vh - (y + 1) * h, w, h); R.render(scene, cam); g.visible = false; }); R.setScissorTest(false); R.setViewport(0, 0, vw, vh); if (moving && drawnLast && only == null) pace(dt); drawnLast = moving && only == null; dirty = false; return; }
  if (turning) orbit.yaw += dt * .00006; if (shown.some((g) => g.userData.mesh?.material.userData.u.uDrift.value) && !calm && !Q.slow && (t % 200 < dt)) R.shadowMap.needsUpdate = true;
  place(allBox, vw / vh, { zoom: orbit.zoom, deep: inPort() ? 1e6 : shown[0].userData.fight ? 3.2 : 1.3, pad: S.view === 'one' ? (fleet() && S.kind === 'mod' ? 1.5 : 1.14) : 1.3, ...(S.view === 'size' ? { yaw: orbit.yaw - .6, pit: orbit.pit - .12 } : {}), shift: S.view === 'one' && vw > 900 ? (fleet() && S.kind === 'mod' ? -.1 : -.13) : 0, lift: S.view === 'size' ? .07 : S.view === 'one' && fleet() ? -.04 : 0 }); composer.render(dt / 1000); tags(); dirty = false; if (live && drawnLast) pace(dt); drawnLast = live;
}

// ---------- thin tactical lines
const MARK = { reactor: ['Reactor', 'limits how big the ship can grow'], bridge: ['Bridge', 'the second limit on size'], folder: ['Folder engine', 'more mass needs more or bigger ones'], core: ['Bright core', 'purpose unknown'] };
function tags() { const box = $('#tags'), svg = $('#lines'); if (S.view === 'one' && shown[0]?.userData.fleet) return fleetTags(shown[0].userData, box, svg); if (S.view === 'one' && (!S.lines || S.ag)) { if (box.childElementCount) box.replaceChildren(); svg.replaceChildren(); return; }
  const list = S.view === 'one' ? Object.entries(shown[0].userData.marks).filter(([k]) => MARK[k]).map(([k, p]) => [k, ...MARK[k], new THREE.Vector3(...p)]) : shown.map((g, i) => { const b = g.userData.box, p = new THREE.Vector3(b.min.x, b.max.y, 0).multiplyScalar(g.scale.x).add(g.position); return [`s${i}`, i < 3 || fleet() ? g.userData.name : `AG ${CLASSES[i - 3][1].toLowerCase()}`, i < 3 || fleet() ? `${fleet() ? (SETS(S.kind).length > 1 ? `${i < half() ? 'A' : 'B'}, ${sizes()[i % half()].toLowerCase()}` : sizes()[i] || (i === sizes().length ? 'City station' : 'Sovereign ship')) : CLASSES[i][1]}, ${far(g.userData)}` : `${g.userData.tris.toLocaleString()} triangles`, p]; });
  if (box.dataset.k !== list.map((x) => x[1]).join()) { box.dataset.k = list.map((x) => x[1]).join(); box.replaceChildren(...list.map((x) => el('div', { className: 'tag', textContent: x[1] }, el('span', { textContent: x[2] })))); svg.replaceChildren(...list.map(() => document.createElementNS('http://www.w3.org/2000/svg', 'path'))); }
  const pts = list.map((x) => { const p = x[3].clone().project(cam); return [(p.x + 1) / 2 * vw, (1 - p.y) / 2 * vh]; }); if (S.view === 'size') for (const o of half() < list.length ? [0, half()] : [0]) for (let i = Math.min(half(), list.length - o) - 2; i >= 0; i--) pts[o + i][1] = Math.min(pts[o + i][1], pts[o + i + 1][1] - 42); const order = pts.map((_, i) => i).sort((a, b) => pts[a][0] - pts[b][0]);
  order.forEach((i, n) => { const [x, y] = pts[i], one = S.view === 'one', X = one ? Math.min(vw - 250, Math.max(20, x + (n - (order.length - 1) / 2) * 190)) : x, Y = one ? Math.max(56, vh * .13 + (n % 2) * 52) : y - 44; box.children[i].style.transform = `translate(${X}px,${Y}px)`; svg.children[i].setAttribute('d', one ? `M${X - 6} ${Y + 4}V${Y + 36}L${x} ${y}` : ''); }); }

const turns = ([r, g]) => `${(Math.sqrt(9.81 * g / r) * 60 / (Math.PI * 2)).toFixed(1)} turns a minute, ${g} g at the floor`;
const place2 = (svg, box, i, x, y, X, Y, up) => { box.children[i].style.transform = `translate(${X}px,${Y}px)`; svg.children[i].setAttribute('d', up == null ? '' : `M${X - 6} ${Y + 4}V${Y + up}L${x} ${y}`); };
function fleetTags(u, box, svg) {
  const list = inPort() ? (S.lines ? port.labels() : []) : u.labels(S.lines, S.kind === 'mod'), key = list.map((q) => `${q.id}${q.text}${q.sub}`).join('|');
  if (box.dataset.k !== key) { box.dataset.k = key; const had = document.activeElement?.dataset?.aim; box.replaceChildren(...list.map((q) => el('div', { className: `tag${q.aim ? ' act' : ''}` }, q.aim ? el('button', { textContent: q.text, onclick: () => fire(q.aim), attr: { 'data-aim': q.id } }) : q.text, q.sub ? el('span', { textContent: q.sub }) : null))); if (had) $(`[data-aim="${had}"]`, box)?.focus(); svg.replaceChildren(...list.map(() => document.createElementNS('http://www.w3.org/2000/svg', 'path'))); }
  const v = v3(), at = list.map((q) => { v.copy(q.at).project(cam); return [(v.x + 1) / 2 * vw, (1 - v.y) / 2 * vh]; }), top = list.map((_, i) => i).filter((i) => !list[i].aim && !list[i].near).sort((a, b) => at[a][0] - at[b][0]), low = list.map((_, i) => i).filter((i) => list[i].aim).sort((a, b) => at[a][0] - at[b][0]);
  const bench = S.kind === 'mod', rows = vw < 700 ? 4 : 2; top.forEach((i, n) => { const [x, y] = at[i]; if (bench) return place2(svg, box, i, x, y, 20 + n * (vw - 150) / Math.max(1, top.length - 1), 40 + (n % rows) * 40, 26); place2(svg, box, i, x, y, Math.min(vw - 250, Math.max(20, x + (n - (top.length - 1) / 2) * 190)), Math.max(48, vh * .1 + (n % 2) * 52), 36); });
  const floor = vh - 64; low.forEach((i, n) => { const [x, y] = at[i], X = Math.min(vw - 210, Math.max(430, x + (n - (low.length - 1) / 2) * 60)), Y = Math.min(floor, Math.max(y + 60, vh * .66) + (n % 3) * 38); box.children[i].style.transform = `translate(${X}px,${Y}px)`; svg.children[i].setAttribute('d', `M${X + 12} ${Y}L${x} ${y}`); });
  list.forEach((q, i) => { if (q.near) place2(svg, box, i, 0, 0, at[i][0] + 10, at[i][1] - 34); });
}
// ---------- page parts
function dom() { dirty = true;
  stage.className = `v-${S.view}`; const [f, fname, about] = [...FLEETS, ...FACTIONS].find((x) => x[0] === S.f); $('#about').textContent = about; { const n = FORMS.filter((q) => q[0].startsWith(`form-${f.replace('f2-', '')}-`)).length, b = $('#newforms'); b.hidden = !n || !f.startsWith('f2-'); b.textContent = `See ${n} new shapes for this fleet`; } const fl = fleet(), mod = fl && S.kind === 'mod'; stage.classList.toggle('v-fleet', !!fl); stage.style.setProperty('--cols', wide()); stage.style.setProperty('--rows', fl ? rows() : 3); $('#classes').classList.toggle('many', sizes().length > 4); $('#kindbox').hidden = !fl; $('#sizebox').hidden = !!mod || (fl && S.view !== 'one'); $('#agbox').hidden = !!fl; for (const b of $$('#kinds button')) { b.setAttribute('aria-pressed', b.dataset.k === S.kind); b.hidden = !!fl?.[4] && (b.dataset.k === 'mod' || b.dataset.k === 'port'); const none = !!fl && !MADE(f, b.dataset.k), kind = KINDS.find((k) => k[0] === b.dataset.k)[1]; b.disabled = none; b.textContent = none ? `${kind}: ${Object.values(WORKS).some((w) => w[b.dataset.k]) ? 'some fleets only' : 'in work'}` : kind; } for (const b of $$('#fleets button')) b.setAttribute('aria-pressed', b.dataset.f === f);
  for (const b of $$('#factions button')) b.setAttribute('aria-pressed', b.dataset.f === f); $$('#classes button').forEach((b, i) => { b.setAttribute('aria-pressed', fl ? S.n === String(i + 1) : b.dataset.c === S.c); b.textContent = (fl ? sizes() : ['Frigate', 'Cruiser', 'Capital'])[i] || ''; b.hidden = !b.textContent; }); for (const b of $$('#views button')) b.setAttribute('aria-pressed', b.dataset.view === S.view); for (const b of $$('#views button')) b.disabled = (!!alone() && b.dataset.view !== 'one') || (b.dataset.view === 'size' && few());
  const grid = $('#grid'), card = $('#card'); grid.hidden = S.view !== 'nine'; card.hidden = S.view === 'nine'; $('#tags').replaceChildren(); delete $('#tags').dataset.k; $('#lines').replaceChildren();
  loadMod(S.f).then((m) => { if (S.f !== f) return; if (fl) return fleetDom(m, grid, card);
    if (S.view === 'nine') { grid.replaceChildren(...left().map((id) => { const [d, r] = [id[0], +id[1]], [name, role] = m.ships[id][S.c], key = shipKey(f, id, S.c), c = el('div', { className: 'cell' }); c.dataset.key = key; c.append(el('div', { className: 'top' }, el('button', { className: 'open', textContent: name, onclick: () => go({ view: 'one', id }) }), el('span', { className: `idea d-${d}`, textContent: r === 1 ? `${dirName(id)}: ${IDEAS[id][0]}` : IDEAS[id][0] })), el('p', { className: 'sub', textContent: role }), rate(key, name)); return c; })); }
    else { const [name, role] = m.ships[S.id][S.c], key = shipKey(f, S.id, S.c), step = (n) => { const l = left(); go({ id: l[(l.indexOf(S.id) + n + l.length) % l.length], ag: false }); };
      const at = card.contains(document.activeElement) ? document.activeElement.textContent : null;
      card.replaceChildren(...[el('div', {}, el('p', { className: `d-${S.id[0]}`, textContent: `${dirName(S.id)}: ${IDEAS[S.id][0]}` }), el('h3', { textContent: S.view === 'size' ? `${m.ships[S.id].f[0]}, ${m.ships[S.id].c[0]}, ${m.ships[S.id].b[0]}` : name }), el('p', { className: 'meta', textContent: S.view === 'size' ? 'Mine on the left, AG’s on the right, each group at true relative scale.' : S.f === 'xft' ? `${role}.` : `${role}. ${IDEAS[S.id][1]}` })),
        el('div', { className: 'row' }, el('button', { textContent: 'Previous', onclick: () => step(-1) }), el('button', { textContent: 'Next', onclick: () => step(1) }), S.view === 'one' ? el('button', { textContent: 'AG’s version', onclick: () => go({ ag: !S.ag }), attr: { 'aria-pressed': S.ag } }) : null, S.view === 'one' ? el('button', { textContent: 'Lines', onclick: () => { S.lines = !S.lines; keep(); dom(); }, attr: { 'aria-pressed': S.lines } }) : null),
        el('div', { className: 'row' }, S.view === 'one' ? rate(key, name) : el('div', { className: 'row' }, ...RATE.map(([r, t]) => el('button', { textContent: `${t} to all three`, onclick: () => { for (const [c] of CLASSES) save(shipKey(f, S.id, c), { r }); } })))), S.view === 'one' ? noteBox(key, `Note on ${name}`) : null].filter(Boolean)); if (at) $$('button', card).find((b) => b.textContent === at)?.focus(); }
    paint(); }).catch((e) => console.error(e));
}
// The page parts of a new fleet
const STEPS = () => SETS(S.kind === 'port' ? 'station' : S.kind).flatMap((lang) => (S.kind === 'mod' ? [{ lang }] : NS().map((n) => ({ lang, n }))));
function fleetDom(m, grid, card) {
  const f = S.f, vote = (id) => el('div', { className: 'row' }, el('span', { className: 'facts', textContent: `Language ${id}, as a whole` }), rate(shipKey(f, id, 'all'), `language ${id}`));
  if (S.view === 'nine') { grid.classList.toggle('many', cells().length > 9); grid.replaceChildren(...cells().map((q) => { const [name, role] = m.models[q.id][q.c] || ['Not loaded', 'Reload the page to try again.'], key = shipKey(f, q.id, q.c), c = el('div', { className: 'cell' }); c.dataset.key = key; c.append(el('div', { className: 'top' }, el('button', { className: 'open', textContent: name, onclick: () => go({ view: 'one', lang: q.id, n: q.n }) }), el('span', { className: 'idea', textContent: q.id === 'R' && ROLE_SIZE[+q.n - 1] && S.f !== 'f2-xft' ? `${sizes()[+q.n - 1]}, ${ROLE_SIZE[+q.n - 1]}` : sizes()[+q.n - 1] })), q.x === 0 && m.langs[q.id] ? el('p', { className: 'lang', textContent: `${q.id}: ${m.langs[q.id][0]}. ${m.langs[q.id][1]}` }) : '', el('p', { className: 'sub', textContent: role }), rate(key, name)); return c; })); return paint(); }
  const [name, role] = m.models[S.lang][K3()], key = shipKey(f, S.lang, S.kind === 'port' ? `port${S.n}` : K3()), at = card.contains(document.activeElement) ? document.activeElement.textContent : null, u = shown[0]?.userData, all = STEPS(), here = all.findIndex((q) => q.lang === S.lang && (!q.n || q.n === S.n)), step = (d) => go(all[(here + d + all.length) % all.length]), size = S.view === 'size';
  const tog = (text, on, fn) => el('button', { textContent: text, onclick: fn, attr: { 'aria-pressed': on } });
  card.replaceChildren(...(size ? [el('div', {}, el('h3', { textContent: SETS(S.kind).length > 1 ? 'A on the left, B on the right' : `All ${shown.length || ''} together` }), el('p', { className: 'meta', textContent: S.kind === 'colony' ? 'All at true relative scale. The City station and the Sovereign are there to compare.' : 'All at true relative scale.' })), ...(SETS(S.kind).length > 1 ? [vote('A'), vote('B')] : [])] : [
    el('div', {}, el('p', { className: 'facts', textContent: m.langs[S.lang] ? `Language ${S.lang}: ${m.langs[S.lang][0]}` : sizes()[+S.n - 1] }), el('h3', { textContent: name }), el('p', { className: 'meta', textContent: `${role}. ${u?.fleet ? `${far(u)}.` : ''}` }), S.kind === 'ship' && S.n === SOVEREIGN.n ? el('p', { className: 'facts', textContent: SOVEREIGN.text }) : null),
    el('div', { className: 'row' }, el('button', { textContent: 'Previous', onclick: () => step(-1) }), el('button', { textContent: 'Next', onclick: () => step(1) }), tog('Lines', S.lines, () => { S.lines = !S.lines; keep(); dom(); }), tog('Motion', run(), () => { S.motion = !run(); keep(); dom(); })),
    ...(S.kind === 'mod' ? [] : S.kind === 'port' ? (port.on ? [port.panel()] : []) : S.kind === 'colony' ? [el('p', { className: 'facts', textContent: setting(S.f.slice(3), S.n, S.place).text }), el('div', { className: 'row' }, el('button', { textContent: 'Another place', onclick: () => { S.place++; keep(); settleIn(shown[0]); dom(); } }))] : suit() ? [] : [battle(u, tog)]), el('div', { className: 'row' }, rate(key, name)), noteBox(key, `Note on ${name}`), m.langs[S.lang] ? vote(S.lang) : null].filter(Boolean))); if (at) $$('button', card).find((b) => b.textContent === at)?.focus(); paint(); if (inPort()) port.refresh(card); else if (u?.fleet) logs(u); }
// The battle panel: weapon, target, orders, what happened and what is left
const suit = () => S.kind === 'role' && S.n === '12' && S.f !== 'f2-xft'; // a person in a suit is no target
const fightNow = () => (S.view === 'one' && !alone() && !suit() && shown[0]?.userData.sim ? shown[0].userData : null), ray = new THREE.Raycaster();
function fire(j) { const u = fightNow(); if (!u) return; u.shoot(S.gun, j.j, new THREE.Vector3(...j.at).sub(cam.position).normalize().toArray()); after(u); }
function aimAt(e) { const u = fightNow(); if (!u) return; const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); shown[0].updateMatrixWorld(true); const h = ray.intersectObject(shown[0], true).find((x) => x.object.material.userData?.u?.uLive && seen(x.object)); if (!h) return status('No hit: click on the hull.'); u.shoot(S.gun, h.point.toArray(), ray.ray.direction.toArray()); after(u); }
const seen = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
function after(u) { sound.shot(u, S.gun); dirty = true; logs(u); }
// a shot without a mouse: a random place on the side that faces the camera
function salvo(u) { const l = u.sim.chunks.filter((c) => !c.bit && c.cells.length), c = l[Math.floor(Math.random() * l.length)]; if (!c) return; let p = null, b = Infinity; for (let i = 0; i < 6; i++) { const q = u.sim.place(c, c.u.cells[c.cells[Math.floor(Math.random() * c.cells.length)]]), d = cam.position.distanceTo(new THREE.Vector3(...q)); if (d < b) { b = d; p = q; } } u.shoot(S.gun, p, new THREE.Vector3(...p).sub(cam.position).normalize().toArray()); after(u); }
function battle(u, tog) {
  const u2 = () => fightNow(), act = (id, text, fn) => el('button', { textContent: text, id, onclick: () => { const q = u2(); if (q) { fn(q); after(q); } } });
  return el('div', { id: 'battle' }, el('p', { className: 'facts', textContent: S.f === 'f2-xft' ? 'Nobody can tell what is inside.' : u?.kit?.length ? (u.hides ? `Hidden inside: ${u.kit.join(', ')}.` : `${u.kit.join(', ')}.`) : '' }),
    el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'Weapon' } }, ...Object.entries(WEAPONS).map(([k, w]) => tog(w.name, S.gun === k, () => { S.gun = k; keep(); dom(); }))),
    el('p', { className: 'facts', textContent: 'Click the hull to shoot there. The result is simulated, so the same shot can end in a different way.' }),
    el('div', { className: 'row' }, act('b-shot', 'Shoot at random', salvo), sound.button(el), u?.hides && S.f !== 'f2-xft' ? act('b-guns', 'Weapons out', (q) => { q.show(!q.st.want); dirty = true; q.fresh = true; }) : null, u?.cans ? act('b-dump', 'Jettison cargo', (q) => q.order('jettison')) : null, S.f === 'f2-xft' ? null : act('b-leave', 'Abandon ship', (q) => q.order('abandon')), act('b-new', 'Repair all', (q) => { q.reset(); allBox.copy(q.box); light(allBox); })),
    el('ol', { id: 'log', attr: { 'aria-label': 'What happened', 'aria-live': 'polite' } }), el('div', { id: 'left' }));
}
function logs(u) {
  sound.ship(u);
  const L = $('#log'), D = $('#left'); if (!L || !D || !u.fleet) return; const l = u.log || [], key = `${u.name}${l.length}${l.at(-1)?.t}`; const g = $('#b-guns'); if (g) g.setAttribute('aria-pressed', !!u.st.want); $('#b-new').disabled = !u.fight;
  if (L.dataset.k !== key) { L.dataset.k = key; L.hidden = !l.length; L.replaceChildren(...l.slice(-7).map((x) => el('li', { className: `k-${x.kind}`, textContent: `${x.t.toFixed(0)} s  ${x.text}` }))); }
  const r = u.fight && u.report, text = r ? [...r.list.slice(0, 6).map((x) => `${x.name}|${STATES[x.state]}`), ...(r.cans.all ? [`Containers|${r.cans.good} of ${r.cans.all} intact, ${r.cans.adrift} adrift`] : []), ...(r.pods ? [`Escape pods|${r.pods} away`] : [])] : []; const t = text.join('/'); if (D.dataset.k === t) return; D.dataset.k = t; D.replaceChildren(...(r ? [el('h3', { textContent: 'Salvage' }), ...(text.length ? text.map((x) => { const [a, b] = x.split('|'); return el('p', {}, a, el('span', { textContent: b })); }) : [el('p', { textContent: 'Nothing large enough to tow.' })])] : []));
}
const few = () => fleet() && MADE(S.f, S.kind) < 2; // one model alone has nothing to compare with
const fits = () => { if (fleet() && !MADE(S.f, S.kind)) S.kind = 'ship'; if (S.view === 'size' && few()) S.view = 'nine'; if (!SETS(S.kind).includes(S.lang)) S.lang = SETS(S.kind)[0]; const n = NS(); if (n.length && !n.includes(S.n)) S.n = n[n.length - 1]; if (!fleet() && S.view === 'one' && !left().includes(S.id)) S.id = left()[0]; }; // a kind with fewer sizes
function go(ch) { const nine = S.view; Object.assign(S, ch); if (fleet()?.[4] && alone()) Object.assign(S, { kind: 'ship', view: 'nine' }); fits(); if (alone()) S.view = 'one'; if (ch.view && ch.view !== nine) { orbit.zoom = 1; Q.cost = 0; if (!noCard && Q.slow) { Q.slow = false; Q.s = Math.max(Q.s, .5); } settle(); size(); } keep(); rebuild(); }
function tab(t) { S.tab = t; keep(); for (const id of ['ships', 'shapes', 'music', 'sounds', 'take']) $(`#${id}`).hidden = id !== t; $('#show').hidden = !GROUPS[t]; $('#show').setAttribute('aria-label', GROUPS[t] || ''); show.close(); if (GROUPS[t]) show.open(t); for (const b of $$('#tabs button')) b.setAttribute('aria-pressed', b.dataset.tab === t); if (location.hash.slice(1) !== t) history.replaceState(null, '', `#${t}`); if (t === 'ships') { size(); if (!shown.length) rebuild(); } }
$('#fleets').append(...FLEETS.map(([f, n]) => { const b = el('button', { onclick: () => go({ f, ag: false }) }, n, el('small')); b.dataset.f = f; return b; }));
$('#kinds').append(...KINDS.map(([k, n]) => { const b = el('button', { textContent: n, onclick: () => go({ kind: k, ...(k === 'mod' || k === 'port' ? { view: 'one' } : alone() ? { view: 'nine' } : {}) }) }); b.dataset.k = k; return b; }));
$('#factions').append(...FACTIONS.map(([f, n]) => { const b = el('button', { onclick: () => go({ f, ag: false }) }, n, el('small')); b.dataset.f = f; return b; }));
$('#classes').append(...[...CLASSES, ...Array(10).fill(['', ''])].map(([c, n], i) => { const b = el('button', { textContent: n === 'Capital ship' ? 'Capital' : n, onclick: () => go(fleet() ? { n: String(i + 1) } : { c }) }); b.dataset.c = c; return b; }));
for (const b of $$('#views button')) b.onclick = () => go({ view: b.dataset.view, ag: false }); for (const b of $$('#tabs button')) b.onclick = () => tab(b.dataset.tab);
addEventListener('hashchange', () => { const t = location.hash.slice(1); if (TABS.includes(t)) tab(t); });
const ptr = new Map(); let moved = 0;
const cellAt = (e) => { const b = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - b.left) / b.width * wide()), y = Math.floor((e.clientY - b.top) / b.height * rows()); return cells().findIndex((q) => q.x === x && q.y === y); };
canvas.addEventListener('pointerdown', (e) => { hover = cellAt(e); ptr.set(e.pointerId, e); moved = 0; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (!e.buttons) ptr.delete(e.pointerId); const p = ptr.get(e.pointerId); if (!p) { hover = cellAt(e); return; } const dx = e.clientX - p.clientX, dy = e.clientY - p.clientY; moved += Math.abs(dx) + Math.abs(dy); ptr.set(e.pointerId, e); orbit.turn = false; orbit.yaw -= dx * .006; orbit.pit = Math.max(-1.35, Math.min(1.35, orbit.pit + dy * .005)); touch(); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { ptr.delete(e.pointerId); if (n !== 'pointerup' || moved >= 5) return; const q = S.view === 'nine' && cells()[hover]; if (q) go(fleet() ? { view: 'one', lang: q.id, n: q.n } : { view: 'one', id: q.id }); else if (S.view === 'one' && fleet()) aimAt(e); });
canvas.addEventListener('lostpointercapture', (e) => { ptr.delete(e.pointerId); });
canvas.addEventListener('pointerleave', () => { hover = null; });
canvas.addEventListener('wheel', (e) => { if (S.view === 'nine') return; e.preventDefault(); orbit.zoom = Math.max(colony() ? .05 : .16, Math.min(3, orbit.zoom * Math.exp(e.deltaY * .0011))); touch(); }, { passive: false });
addEventListener('keydown', (e) => { if (S.tab !== 'ships' || /TEXTAREA|INPUT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.target === canvas && S.view !== 'nine') { const k = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key], z = { '+': .88, '=': .88, '-': 1.14 }[e.key]; if (k || z) { e.preventDefault(); orbit.turn = false; if (k) { orbit.yaw += k[0]; orbit.pit = Math.max(-1.35, Math.min(1.35, orbit.pit + k[1])); } if (z) orbit.zoom = Math.max(colony() ? .05 : .16, Math.min(3, orbit.zoom * z)); touch(); return; } }
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && S.view !== 'nine' && fleet()) { const all = STEPS(), i = all.findIndex((q) => q.lang === S.lang && (!q.n || q.n === S.n)); go(all[(i + d + all.length) % all.length]); } else if (d && S.view !== 'nine') { const l = left(); go({ id: l[(l.indexOf(S.id) + d + l.length) % l.length], ag: false }); } if (e.key === 'Escape' && S.view !== 'nine' && !alone()) go({ view: 'nine', ag: false }); const r = { y: 'y', m: 'm', n: 'n' }[e.key], q = '123'.includes(e.key) && e.key; if ((r || q) && S.view === 'one') save(shipKey(S.f, I(), fleet() && S.kind === 'port' ? `port${S.n}` : K3()), r ? { r } : { q }); });

// ---------- audio
const au = $('#au'); let on = null; const stop = () => { if (on) { on.setAttribute('aria-pressed', 'false'); $('i', on).style.width = 0; } on = null; };
const cut = (file) => { let u; return async () => (u ??= URL.createObjectURL(new Blob([await bytes(file)], { type: 'audio/mpeg' }))); }; // one version as an address for the player
function player(file, label, right, name) { const b = el('button', { className: 'play', attr: { 'aria-pressed': 'false', 'aria-label': `Play ${name}` } }, el('span', { textContent: label }), right ? el('span', { textContent: right }) : null, el('i')); b.onclick = () => { if (on === b) { au.pause(); stop(); return; } stop(); on = b; b.setAttribute('aria-pressed', 'true'); Promise.resolve(file.call ? file() : file).then((src) => { if (on !== b) return null; au.src = src; return au.play(); }).catch((e) => { if (e.name !== 'AbortError') { stop(); status('That sound did not load. Reload the page and try again.'); } }); }; return b; }
au.addEventListener('timeupdate', () => { if (on) $('i', on).style.width = `${au.currentTime / (au.duration || 1) * 100}%`; }); au.addEventListener('ended', stop);
const secs = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
// form: 'full' is a complete track, without it the piece is a sketch. version 2 was made after the notes on version 1, which stays beside it
function piece(m, title, label, d) { const n = m.version > 1 ? ` ${m.version}` : '', key = `music-${m.cue}-${d}${m.version > 1 ? `-${m.version}` : ''}`; return el('div', { className: 'piece' }, player(`audio/${m.file}`, label + n, secs(m.seconds), `${title}, ${label}${n}`), el('p', { textContent: `${m.idea} ${m.bpm} beats per minute.` }), rate(key, `${title}, ${label}${n}`), noteBox(key, 'Note')); }
fetch('audio/music.json').then((r) => r.json()).then((M) => { $('#cues').replaceChildren(...CUES.map(([id, title, sub]) => el('div', { className: 'cue' }, el('div', {}, el('h3', { textContent: title }), el('p', { textContent: sub })), ...(M.some((x) => x.cue === id && x.form !== 'full') ? DIRECTIONS : []).map(([d, dn]) => { return el('div', { className: 'pieces' }, ...M.filter((x) => x.cue === id && x.form !== 'full' && DIR_SLUG[x.direction] === d && !OUT.has(`music-${id}-${d}${x.version > 1 ? `-${x.version}` : ''}`)).map((m) => piece(m, title, dn, d))); }), ...M.filter((x) => x.cue === id && x.form === 'full').map((m) => el('div', { className: 'whole' }, piece(m, title, m.part || 'Full track', 'full')))))); paint(); noteSync(); }).catch(() => { $('#cues').textContent = 'The music is not on this page yet.'; });
soundRows().then((X) => { $('#fx').replaceChildren(...SOUNDS.flatMap(([g, head]) => { const l = [...new Set(X.filter((x) => (x.group || '') === g).map((x) => x.sound))]; return l.length ? [el('h2', { textContent: head }), ...l] : []; }).map((s) => { if (s instanceof Node) return s; const L = X.filter((x) => x.sound === s), ag = L.find((x) => x.world === 'AG'), t = L[0].title.replace(' (bed)', ', continuous'); return el('div', { className: 'fx' }, el('h3', { textContent: t }), L[0].group ? el('div') : el('div', { className: 'world' }, el('h4', { textContent: 'AG' }), ag ? player(cut(ag.file), 'Play', '', `${t}, AG’s version`) : el('p', { textContent: 'None' })), ...[['A', 'Your hull'], ['B', 'Film']].map(([w, wn]) => el('div', { className: 'world' }, el('h4', { textContent: wn }), ...L.filter((x) => x.world === w && !OUT.has(`sfx-${s}-${w}${x.version}`)).map((x) => { const key = `sfx-${s}-${w}${x.version}`; return el('div', { className: x.round > 1 ? 'v new' : 'v' }, player(cut(x.file), x.idea.split(/[:;]/)[0], '', `${t}, ${wn}, version ${x.version}: ${x.idea}`), rate(key, `${t} ${wn} ${x.version}`)); })))); })); paint(); }).catch(() => { $('#fx').textContent = 'The sounds are not on this page yet.'; });
$('#newforms').onclick = () => { const f = S.f.replace('f2-', ''), mine = $$('#forms figure').filter((q) => q.id.startsWith(`form-${f}-`)); $('#forms').prepend(...mine); tab('shapes'); $('#shapes').scrollTop = 0; scrollTo(0, 0); }; // the fleet's own shapes first
for (const [key, name, line, src] of FORMS) $('#forms').append(el('figure', { id: key }, el('a', { href: src, target: '_blank', rel: 'noopener' }, el('img', { src, alt: `${name}. ${line}`, loading: 'lazy' })), el('figcaption', {}, el('h3', { textContent: name }), el('p', { textContent: line }), rate(key, name), noteBox(key, `Note on ${name}`))));
$('#verdicts').append(el('table', {}, el('tbody', {}, ...TAKE.flatMap(([g, n, v, t], i) => [i === 0 || TAKE[i - 1][0] !== g ? el('tr', { className: 'g' }, el('td', { colSpan: 3, textContent: g })) : null, el('tr', {}, el('td', { textContent: n }), el('td', { textContent: v }), el('td', { textContent: t }))]).filter(Boolean))));

// The screen's own rate, from about 12 empty frames before the first ship is built
if (!dead && !document.hidden) await new Promise((r) => { const g = []; let l = 0, over = false; setTimeout(() => { over = true; r(); }, 700); const f = (t) => { if (over) return; if (l) g.push(t - l); l = t; if (g.length < 12) requestAnimationFrame(f); else { Q.refresh = Math.max(4, Math.min(34, g.sort((x, y) => x - y)[3])); settle(); r(); } }; requestAnimationFrame(f); });
new ResizeObserver(size).observe(stage); tab(S.tab); paint(); if (!dead) requestAnimationFrame(frame);
window.wl = { show, R, scene, cam, composer, bloom, size, get shown() { return shown; }, S, go, orbit, Q, pace, settle, picks };
