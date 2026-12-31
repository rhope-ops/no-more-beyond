// Westerlund shipyard: compare, turn, listen, pick. Picks: db "picks" when the page has it, always localStorage too.
import { THREE, SUN, makeSky, addLights, fitSun, backlight, newLight } from './stage.js';
import { Wreck } from './fx-live.js';
import { LEVEL } from './fx-core.js';
import { Yard, assemble } from './yard.js';
import { WEAPONS, STATES } from './sim.js';
import { PortPage } from './port-page.js';
import { CongressPort } from './dock-cng.js';
import { ReachPort } from './dock-mma.js';
import { ShardPort } from './dock-asi.js';
import { RANKS } from './ranks.js';
import { Sound, renew, rows as soundRows, bytes } from './show-sound.js';
import { NOW, TAKES } from './sound-now.js';
import { musicShelves } from './sound-yard.js';
import { soundTable } from './sound-tab.js';
import { Show, GROUPS, formerFilms } from './show.js';
import { tabOfFilm } from './show-groups.js';
import { dress, UNIT } from './colony.js';
import { paintShip, bare } from './livery.js';
import { makeWorld, setting } from './world.js';
import { OwnFire } from './own-fire.js';
import { gunSound } from './sound-fight.js';
import { canLaunch, makeWing } from './launch.js';
import { STATES as LIFE, States } from './states.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { putRef } from './scale-bar.js';
import { NowPage } from './now.js';
import { PendingPage, drafted } from './pending.js';
import { FLEETS as GAME, PROPOSED, PORTS, WORKS, NEW_ONLY, SOVEREIGN, DIRECTIONS, CUES, DIR_SLUG, OUT, NEWS, AGAIN, MOVED, wasKey } from './data.js';
import { ABOUT } from './about.js';
import { SHIPS, SONGS } from './names.js';
import { find, list as findList } from './find.js';
import { shelf, SHELVES, ARCHIVE, ARCHIVE_ROW, SOVEREIGNS, archived, said } from './shelf.js';

const FLEETS = [...GAME, ...PROPOSED, ARCHIVE_ROW]; // the shelf of proposals and the archive stand after the factions
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const [k, v] of Object.entries(props.attr || {})) e.setAttribute(k, v); e.append(...kids.filter((x) => x != null)); return e; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- picks
// One record per item: { r, rt, n, nt, q, qt } = pick, its time, note, its time, finish (1 rework, 2 improve, 3 perfect), its time. Two copies merge field by field, so a pick never erases a note.
const old = (p = {}) => (p.t && !p.rt && !p.nt ? { r: p.r, rt: p.r != null ? p.t : 0, n: p.n, nt: p.n != null ? p.t : 0 } : p); // the first page version kept one time per record
const FIELDS = ['r', 'n', 'q'], newer = (x, y) => { const a = old(x), b = old(y); return Object.fromEntries(FIELDS.flatMap((f) => { const t = `${f}t`, s = (b[t] || 0) > (a[t] || 0) ? b : a; return [[f, s[f] || ''], [t, s[t] || 0]]; })); };
const same = (a = {}, b = {}) => FIELDS.every((f) => (a[`${f}t`] || 0) === (b[`${f}t`] || 0));
// One database call may hang: give up after 15 s and try again later.
const within = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('no answer')), 15000))]);
const picks = Object.fromEntries(Object.entries(store.get('wl-picks', {})).map(([k, v]) => [k, newer(v)])), queue = new Set(); let db = null, loaded = false, sending = false, local = true, later, ready = false;
const former = (k) => { const w = MOVED[k], p = picks[w]; return p && Object.fromEntries(FIELDS.flatMap((f) => { const t = `${f}t`, mine = (p[t] || 0) < AGAIN[w]; return [[f, mine ? p[f] : ''], [t, mine ? p[t] : 0]]; })); };
const rec = (k) => { const w = wasKey(k), p = former(k) || (w && picks[w]); return p ? newer(p, picks[k]) : picks[k]; }; // a ship that changed its faction keeps its picks and its note
const pick = (k) => ((rec(k)?.rt || 0) < (AGAIN[k] || 0) ? '' : rec(k)?.r || ''); // the pick to show: none for a version made again since
const grade = (k) => ((rec(k)?.qt || 0) < (AGAIN[k] || 0) ? '' : rec(k)?.q || ''); // the finish, by the same rule
const status = (t) => { $('#saved').textContent = t; };
const count = () => { const moved = new Set(Object.keys(picks).map(wasKey)), all = Object.keys(picks).filter((k) => !moved.has(k) && !k.startsWith('hull-') /* a mark on a hull is about a group of ships */), v = all.map(pick), n = (r) => v.filter((p) => p === r).length; return `${n('y')} yes · ${n('m')} maybe · ${n('n')} no · ${all.filter(grade).length} rated`; };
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
    if (!loaded) { const s = await within(db.collection('picks').limit(1000 /* about 700 marks in December 2026, and at most 200 more on hulls */).get()); if (s.metadata?.fromCache) throw new Error('offline copy'); const have = {}; s.docs.forEach((d) => { have[d.id] = d.data(); merge(d.id, d.data()); });
      for (const [k, v] of Object.entries(picks)) if (pend()[k] || !same(v, old(have[k]))) queue.add(k); loaded = ready = true; paint(); noteSync(); }
    let bad = 0; for (let again = true; again;) { again = false; for (const k of [...queue]) try { const doc = db.doc(`picks/${k}`), now = await within(doc.get()), was = picks[k], data = now.exists ? now.data() : {}, mine = merge(k, data); if (!same(was, picks[k])) { paint(); noteSync(); }
      const sent = { ...picks[k] }; if (!same(sent, old(data))) await within(doc.set(sent)); if (unflag(k, mine) && same(sent, picks[k])) queue.delete(k); else again = true; } catch { if (++bad > 3) throw new Error('database'); } } // one bad record does not hold up the others
    if (queue.size) soon(8000);
  } catch { soon(8000); }
  sending = false; if (!ready) { ready = true; noteSync(); } tell();
}
// a first mark on a new film under an old key: what he said about the film before goes to its new key first, so nothing is written over
function handOver(key) { for (const to in MOVED) if (MOVED[to] === key) { const o = former(to); if (o && FIELDS.some((f) => o[`${f}t`])) { picks[to] = newer(o, picks[to]); queue.add(to); } } }
function save(key, change, wait = 0) { handOver(key); const p = newer(rec(key)), t = Math.max(Date.now(), ...FIELDS.map((f) => p[`${f}t`] + 1)), c = {}; for (const f in change) Object.assign(c, { [f]: change[f], [`${f}t`]: t }); picks[key] = { ...p, ...c }; keepLocal(); for (const f in change) flag(key, f); queue.add(key); tell(); if (db) soon(wait); paint(); }
addEventListener('storage', (e) => { if (e.key === 'wl-picks') { for (const [k, v] of Object.entries(store.get('wl-picks', {}))) picks[k] = newer(picks[k], v); paint(); noteSync(); tell(); } });
addEventListener('pagehide', () => { sync(); });
const pageOf = {}; // pages that other parts tell about a new pick
const TABS = ['now', 'pending', 'ships', 'hulls', 'structures', 'combat', 'world', 'interface', 'music', 'sounds', 'archive'];
const RATE = [['y', 'Yes'], ['m', 'Maybe'], ['n', 'No']], GRADE = [['1', 'Rework'], ['2', 'Needs some improvement'], ['3', 'Perfect']];
function rate(key, name) { const w = el('div', { className: 'rate', attr: { role: 'group', 'aria-label': `Your pick for ${name}` } }); w.dataset.key = key; for (const [r, t] of RATE) w.append(el('button', { textContent: t, onclick: () => save(key, { r: pick(key) === r ? '' : r }), attr: { 'data-r': r } }));
  const g = el('div', { className: 'grade', attr: { role: 'group', 'aria-label': `Finish of ${name}` } }), mine = RANKS[key]; for (const [q, t] of GRADE) g.append(el('button', { textContent: q, title: `${q}: ${t}`, onclick: () => save(key, { q: grade(key) === q ? '' : q }), attr: { 'data-q': q, 'aria-label': `${q}: ${t}` } }));
  if (mine) g.append(el('span', { textContent: `Claude: ${mine[0]}`, title: mine[1] })); w.append(g); return w; }
// what is in the archive asks for nothing: only the old answer shows, and the note stays open
function wasRated(key) { const p = el('p', { className: 'was' }); p.dataset.key = key; return p; }
const answered = (key) => { const r = RATE.find(([x]) => x === pick(key))?.[1], q = grade(key); return r || q ? `Your old answer: ${[r, q && `finish ${q}`].filter(Boolean).join(', ')}` : ''; };
function paint() { pageOf.pending?.look(); for (const p of $$('p.was')) p.textContent = answered(p.dataset.key); for (const w of $$('.rate')) for (const b of w.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.q ? grade(w.dataset.key) === b.dataset.q : pick(w.dataset.key) === b.dataset.r);
  for (const c of $$('.cell')) c.className = `cell${c.classList.contains('shot') ? ' shot' : ''} r-${pick(c.dataset.key)}`;
  for (const b of $$('#fleets button')) { const f = b.dataset.f.slice(3), x = f === 'agf' ? toJudge(shelf(f)) : 0; $('small', b).textContent = x ? `${x} to judge` : ''; } }
const toJudge = (l) => l.filter((q) => q.home === 'agf' && !q.yet && !ARCHIVE.includes(q.size) && !pick(`fleet2-${q.home}-${q.set}-${q.key}`)).length; // only the proposals wait for a mark
(async () => { keepLocal(); tell(); const free = setTimeout(() => { ready = true; noteSync(); }, 15000); try { db = await window.claude?.use?.('db'); } catch { db = null; } clearTimeout(free); if (!db) { ready = true; noteSync(); } tell(); if (db) sync(); })();
function noteBox(key, label) { const t = el('textarea', { rows: 2, value: rec(key)?.n || '', id: `note-${key}`, readOnly: !ready }); t.dataset.note = key; t.addEventListener('input', () => save(key, { n: t.value }, 600)); return el('label', {}, label, t); }
// Each key press is stored before anything else runs, so the stored text is always the newest: also in a box that has the focus, and in a second tab.
function noteSync() { for (const t of $$('[data-note]')) { t.readOnly = !ready; const n = rec(t.dataset.note)?.n || ''; if (t.value !== n) t.value = n; } pageOf.pending?.look(); }

// ---------- state
const S = { own: true, tab: 'ships', f: 'f2-spc', view: 'nine', lines: true, kind: 'ship', lang: 'A', n: '3', motion: null, gun: 'missile', place: 0, ...store.get('wl-state', {}) };
if (!store.get('wl-state', {}).kind) Object.assign(S, { f: 'f2-spc', view: 'nine' }); // first visit since the new fleets: start there
if (S.fresh !== 5) Object.assign(S, { fresh: 5, kind: 'ship', lang: 'N', view: 'nine', n: '1', size: {}, type: {} }); // the first visit since the ships stand by class and type
const list = () => shelf(S.f.slice(3)), sec = () => (S.tab === 'structures' ? 'struct' : 'ship'), hulls = () => S.tab === 'ships' || S.tab === 'structures'; // sec: ship or struct, the half of the catalog in view
const SETS_ = (kind) => (alone(kind) ? (kind === 'port' && ['f2-cng', 'f2-mma', 'f2-nmb'].includes(S.f) ? ['P'] : kind === 'port' && S.f === 'f2-asi' ? ['A'] : ['A', 'B']) : ['N']); if (!FLEETS.some((x) => x[0] === S.f)) S.f = 'f2-cng';
if (S.motion !== true && S.motion !== false) S.motion = null; // null: the page decides from the frame rate and the reduced-motion setting
const fleet = () => FLEETS.find((x) => x[0] === S.f), item = () => (alone() ? null : list()[S.n - 1]), key = (n) => (alone() ? S.kind + n : `new${n}`), K3 = () => (S.kind === 'mod' ? 'mod' : S.kind === 'port' ? `station${S.n}` : key(S.n)), inPort = () => S.kind === 'port' && port.on; function alone(kind = S.kind) { return kind === 'mod' || kind === 'port'; }
if (!WEAPONS[S.gun]) S.gun = 'missile'; 
const wanted = () => list().map((q, i) => ({ ...q, n: String(i + 1) })).filter((q) => q.sec === sec() && q.size === S.size[sec()]), inType = () => wanted().filter((q) => !S.type[sec()] || q.type === S.type[sec()]);
const sizes = () => (S.kind === 'port' ? (S.f === 'f2-cng' ? ['Shipyard', 'Split station', 'Thin station', 'Outpost'] : PORTS) : S.kind === 'mod' ? [] : list().map((q) => `${q.type}${list().some((x) => x !== q && x.sec === q.sec && x.size === q.size && x.type === q.type) ? ` ${q.no}` : ''}`)); // the label of each number
const NS = () => (alone() ? sizes().map((_, i) => String(i + 1)) : inType().map((q) => q.n)), wide = () => { const n = NS().length; return n > 16 ? 5 : n > 9 ? 4 : n > 4 ? 3 : n > 3 ? 2 : Math.max(1, n); };
const cells = () => NS().map((n, i) => ({ id: SETS_(S.kind)[0], c: key(n), n, x: i % wide(), y: Math.floor(i / wide()) }));

const COUNT = { 'f2-mma': ['kills', 'Confirmed kills', 'A ship of the Reach gets warpaint only after a confirmed kill in combat: one ring round the body for each kill. From 5 kills on it has the full paint of its pilot', [0, 1, 4, 12, 38]], 'f2-spc': ['raids', 'Ships robbed', 'The Spacers paint one small ship for each ship that they robbed or took, in the shape and color of its faction', [0, 1, 4, 11, 27]] };
const keep = () => store.set('wl-state', { fresh: S.fresh, tab: S.tab, f: S.f, view: S.view, lines: S.lines, kind: S.kind, lang: S.lang, n: S.n, size: S.size, type: S.type, motion: S.motion, gun: S.gun, place: S.place, show: S.show, sound: S.sound, inside: S.inside, pend: S.pend, now: S.now, paint: S.paint, coat: S.coat, kills: S.kills, raids: S.raids, lite: S.lite, hull: S.hull });
const rows = () => Math.max(1, ...cells().map((q) => q.y + 1)), half = () => (shown.length < 6 ? shown.length : Math.ceil(shown.length / 2)); // half: models in the left column of the view of true sizes
const real = (f, id, c) => { const q = id === 'N' && shelf(f.slice(3))[c.slice(3) - 1]; return q ? [q.set, q.key, q.home] : [id, c, f.slice(3)]; }; // the model behind a number of the shelf, and the files that it comes from
const shipKey = (f, id, c) => { const [s, k, h] = real(f, id, c); return `fleet2-${h}-${s}-${k}`; }; // the key of a mark never changes, on no shelf

// ---------- renderer
const canvas = $('#gl'), stage = $('#stage'); let R, scene, lights, cam, composer, bloom, sky, wreck, starry, dead = false;
try {
  R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
  scene = new THREE.Scene(); sky = makeSky(R, scene); lights = addLights(scene, 2048); cam = new THREE.PerspectiveCamera(26, 1, 1, 4e5);
  composer = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, cam)); wreck = new Wreck(scene, cam, lights.sun); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, .82); const hp = bloom.materialHighPassFilter, tx = 'vec4 texel = texture2D( tDiffuse, vUv );'; if (!hp.fragmentShader.includes(tx)) console.warn('The glow guard did not apply.'); hp.fragmentShader = hp.fragmentShader.replace(tx, tx + ' if (!(dot(abs(texel.rgb), vec3(1.)) < 1e3)) texel = vec4(0., 0., 0., 1.);'); // the glow spreads one invalid pixel into a black box: drop it first
  composer.addPass(bloom); composer.addPass(new OutputPass()); starry = newLight(R, bloom);
} catch { dead = true; $('#load').textContent = 'This browser could not start 3D graphics. Turn on hardware acceleration in the browser settings, then open the page again.'; }
const mods = {}, cache = new Map();
// metres in one pixel at the middle of the box; h: height of the picture in pixels, unit: metres in one unit of the model
const mpp = (box, h, unit = 1) => cam.position.distanceTo(box.getCenter(new THREE.Vector3())) * 2 * Math.tan(cam.fov * Math.PI / 360) / h * unit;
// a fleet and its later parts: roles and colonies have their own files
const fleetMod = async (f) => { const none = (e) => { console.error(e); return {}; }, whole = !NEW_ONLY.includes(f), [m, r, k, w, p, s] = await Promise.all([import(`./fleet-${f}.js`), whole || NEWS[f]?.some((q) => q[0] === 'R') ? import(`./roles-${f}.js`).catch(none) : {}, whole || NEWS[f]?.some((q) => q[0] === 'K') ? import(`./colony-${f}.js`).catch(none) : {}, WORKS[f] ? import(`./works-${f}.js`).catch(none) : {}, NEWS[f]?.some((q) => q[0] === 'P') ? import(`./new-${f}.js`).catch(none) : {}, NEWS[f]?.some((q) => q[0] === 'S') ? import(`./rig-${f}.js`).catch(none) : {}]); return { ...m, next: p, rig: s, models: { ...m.models, P: p.models?.P || {}, W: p.models?.W || {}, S: s.models?.P || {}, R: r.roles || {}, ...(f === 'cng' && { O: (await import('./diamond-cng.js')).models.O }), K: k.colonies || {}, Y: w.yards || {}, D: w.defences || {} } }; };
const loadMod = async (f) => { redrawn ??= (await import('./redraw-fleet.js')).taken; const own = f.slice(3); await Promise.all([...new Set(shelf(own).map((q) => q.home))].filter((h) => h !== own).map((h) => loadMod(`f2-${h}`))); /* a shelf can hold ships of other files */ const m = (mods[f] ??= own === 'old' ? { models: {}, langs: {} } : await fleetMod(own)), C = m.models.C; if (C && !C.more1) Object.values(C).forEach((e, i) => { C[`more${i + 1}`] = e; }); return m; }; // the extra ships: more1, more2 in their order
// six ships that were drawn again because their modules did not work (the Administrator said yes on 2026-12-29), and Zeus, his Sovereign of the Navy, with the small touches that he asked for the same evening. Only the Ships and the Hulls show them; a film keeps the ship that it was made with
let redrawn; const entry = (m, f, id, c) => { const [s, k, h] = real(f, id, c), e = redrawn?.[`${h}-${s}-${k}`] || (h === f.slice(3) ? m : mods[`f2-${h}`])?.models[s]?.[k], n = SHIPS[`${h}-${s}-${k}`]; return e && n ? [n[0], n[1], e[2]] : e; }; // the names and texts of names.js; the model stays
const before = (key) => { const w = SHIPS[key.replace('fleet2-', '')]?.[2]; return w ? el('p', { className: 'before', textContent: `before: ${w}` }) : null; };
const formOf = (f, id, c) => (f === 'f2-cng' && archived('cng', { sec: 'ship', set: id, key: c }) ? (id === 'O' ? ', the diamond' : ', the star') : ''); // The Congress had two forms of each ship: the one in the archive says which it is
const weight = () => [...cache.values()].reduce((n, g) => n + (g.userData.tris || 0), 0);
// the oldest models go first, by number and by size; the last ones built are in use
// few: the show room closed, so only the last few models stay
function trim(few) { for (const [k, g] of [...cache].slice(0, few ?? -Math.max(13, NS().length + 3))) { if (few == null && cache.size <= 48 && weight() < 1.6e6) break; if (g.parent || g.userData.held) continue; cache.delete(k); g.userData.mend?.(); g.traverse((o) => { o.geometry?.dispose(); o.material?.userData?.u?.uAO?.value.dispose(); o.material?.userData?.first?.dispose(); o.material?.dispose?.(); }); } }
// a yard at work: a ship that is not finished, in the slip, with the lamps of the yard on it (works-<fleet>.js says which ship)
async function atWork(G, m, c, k, f) {
  const s = k.info.slip, w = m.inSlip?.[c] || { set: 'A', key: 'ship1', done: .6 }, e = m.models[w.set]?.[w.key]; if (!s || !e) return;
  const { unfinished } = await import('./works-exu.js'), q = new Yard(m.pal, 5); e[2](q); unfinished(q, w.done); const h = assemble(q, m.look, 4, f.slice(3), false), hull = h.userData, o = hull.box.getCenter(new THREE.Vector3()), x = new THREE.Vector3(...s.way).normalize(), y = new THREE.Vector3(...s.up).normalize(), pose = new THREE.Group();
  h.position.copy(o).negate(); pose.add(h); pose.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))); pose.position.set(...s.p); G.add(pose); G.userData.tris += hull.tris || 0;
  const z = new THREE.Vector3().crossVectors(x, y), lamps = k.info.lamps || [-1, 0, 1].map((i) => ({ p: new THREE.Vector3(...s.p).addScaledVector(x, i * s.l * .33).addScaledVector(y, s.h * .42).addScaledVector(z, (i || 1) * s.w * .3).toArray() }));
  for (const { p, color = '#ffeccd', intensity = 900, decay = 1.2 } of lamps.slice(0, 3)) { const l = new THREE.PointLight(color, intensity, 0, decay); l.position.set(...p); G.add(l); }
}
// paint: small for grids, films and ports, large for the one ship in view
// a model with a proposal (tab Pending Approval): the card shows it as it is today, or as proposed. Films and grids always take today's
let proposed = false; const hasDraft = () => S.view === 'one' && !!item() && drafted.has(`${item().home}-${item().set}-${item().key}`);
async function ship(f, id, c, big = false, draft = false, longer = null, film = false) { const g = await make(f, id, c, draft, longer, film), [set, key] = real(f, id, c); if ((S.paint === false && g.userData.whose !== 'mma') || g.userData.from?.bare || g.userData.info?.bare) bare(g); else await paintShip(g, { fleet: g.userData.whose, set: g.userData.from?.set ?? (set === 'W' ? 'P' : set), key: g.userData.from?.key ?? key, seed: S.coat || 1, big, kills: S.kills || 0, raids: S.raids || 0, ...(g.userData.pods && { name: g.userData.name.replace(/ with side thrusters$/, '') }) }); return g; }
// the side thrusters that Antigravity proposes, on a ship of today. They are only a picture: they do not break, so they go when the ship is hit
async function sidePods(G, spec) { const [{ buildVtolPods }, { plumes }] = await Promise.all([import('./agf-pods.js'), import('./stage.js')]), { group } = buildVtolPods(THREE, plumes, spec, G.userData.box); G.userData.pods = group; G.add(group); }
async function make(f, id, c, draft = false, longer = null /* a prototype or a production version, see hull-more.js */, film = false) {
  { const [s, k, h] = real(f, id, c); id = s; c = k; f = `f2-${h}`; }
  draft &&= draft === 'film' || drafted.has(`${f.slice(3)}-${id}-${c}`); const key = `${f}-${id}${c}${film ? '~' : ''}${draft ? '+' : ''}${longer ? `+${longer.at}+${longer.by}` : ''}`; if (cache.has(key)) { const g = cache.get(key); cache.delete(key); cache.set(key, g); return g; }
  const home = await loadMod(f), from = home.from?.[c], m = from ? await loadMod(`f2-${from.fleet}`) : home, whose = from?.fleet ?? f.slice(3), kind = from?.set ?? (id === 'W' ? 'P' : id) /* W: a hull that only a film still shows (new-nmb.js) */, sid = from?.key ? from.set : id, sc = from?.key ?? c /* a ship of today with something on it grows from its own numbers */, [name, role, own] = film ? home.models[id][c] : entry(home, f, id, c), fn = own ?? m.models[from.set][from.key][2], { pal, look } = kind === 'P' ? m.next : kind === 'S' ? m.rig : m /* a proposal (fleet-agf.js) takes the colors and the skin of its faction */, k = new Yard(pal, 'ABRKYD'.indexOf(sid) * 31 + sc.length * 7 + (+sc.slice(-1) || 0) + 3); if (draft) k.draft = true; fn(k); if (longer) (await import('./hull-more.js')).more(k, longer); const G = assemble(k, look, 'ABRKYD'.indexOf(sid) * 3 + (+sc.slice(-1) || 0) + 1, whose, /^(station|colony|yard|def)/.test(c)); Object.assign(G.userData, { name: name + formOf(f, id, c), role, about: home.langs[id], from, whose }); if (home.unit?.[c]) G.userData.unit = home.unit[c]; /* a mothership is drawn in tens of metres */ if (from?.pods) await sidePods(G, from.pods); if (id === 'K') dress(G); const paintOn = ((kind === 'P' || id === 'K') && m.next?.dress) || m.dress; if (paintOn) { G.userData.arm?.(); paintOn(THREE, G); } /* arm() makes the material that can break: the fleet's own surface must go on that one too */ if (k.info.finish) await k.info.finish(THREE, G, calm); else if (id === 'Y') await atWork(G, m, c, k, f); cache.set(key, G); trim(); return G;
}

// ---------- combat, world and interface: nine versions of each element
// A film gets a copy of a model. The copy shares its geometry with the model of the Ships tab, so that model stays in memory while a copy lives (instance() counts them)
renew(NOW, TAKES); const sound = new Sound(S, keep);
const show = new Show({ closed: () => trim(-4), sound, root: $('#show'), el, rate, was: wasRated, look: paint, note: noteBox, calm, state: S, keep, ship: async (f, set, key, draft) => { const g = await ship(`f2-${f}`, set, key, false, draft, null, true), u = g.userData; return { ...u.instance(), box: u.box, len: u.len, marks: u.marks, info: u.info, u }; } });
show.onready = () => { paint(); noteSync(); };

// ---------- camera: exact fit of a box from any angle
const orbit = { yaw: .74, pit: .27, zoom: 1, turn: !calm }; const v3 = () => new THREE.Vector3();
function place(box, aspect, { yaw = orbit.yaw, pit = orbit.pit, zoom = 1, pad = 1.12, shift = 0, lift = 0, deep = 1.3 } = {}) {
  const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)), r = v3().crossVectors(new THREE.Vector3(0, 1, 0), d).normalize(), u = v3().crossVectors(d, r), c = box.getCenter(v3()), tv = Math.tan(cam.fov * Math.PI / 360) / pad, th = tv * aspect; let D = 1;
  for (let i = 0; i < 8; i++) { const p = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c); D = Math.max(D, p.dot(d) + Math.abs(p.dot(r)) / th, p.dot(d) + Math.abs(p.dot(u)) / tv); }
  D *= zoom; const rad = box.getSize(v3()).length() / 2; cam.aspect = aspect; cam.position.copy(c).addScaledVector(d, D); cam.up.set(0, 1, 0); cam.lookAt(c); cam.near = Math.max(D * .004, D - rad * deep); cam.far = 4e5; if (shift || lift) cam.setViewOffset(1000 * aspect, 1000, shift * 1000 * aspect, lift * 1000, 1000 * aspect, 1000); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
function light(box) { const c = box.getCenter(v3()), r = box.getSize(v3()).length() / 2 * 1.02; fitSun(lights.sun, r); lights.sun.position.add(c); lights.sun.target.position.copy(c); lights.sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true; }

// ---------- scene per view
const whose = () => shown[0]?.userData.whose ?? S.f.slice(3); // whose ship is in view: its sounds and its doors
let shown = [], job = 0, dirty = true, allBox = new THREE.Box3(), hover = null;
let port, ports; ports = [PortPage, CongressPort, ReachPort, ShardPort].map((P) => new P({ el, change: () => { dirty = true; dom(); }, aim: (d) => { orbit.yaw = Math.atan2(d.x, d.z); orbit.pit = Math.max(-1.35, Math.min(1.35, Math.asin(d.y))); } })); port = ports[0]; // The Congress docks in its own way
// colonies: the planet and the elevator of the place in view, and lengths in kilometres
let world = null; const colony = () => (S.view === 'one' ? item()?.set === 'K' : !alone() && inType().some((q) => q.set === 'K')), place3 = () => item()?.key.slice(-1), far = (u) => (u.unit ? `${(u.len * u.unit / 1000).toFixed(1)} km` : `${Math.round(u.len).toLocaleString()} m`);
function settleIn(g) { world?.userData.free(); world = null; if (g && colony() && S.view === 'one') { world = makeWorld(setting(S.f.slice(3), place3(), S.place), g.userData); scene.add(world); } dirty = true; }
let guests = []; const letGo = (l) => { for (const u of l) u.held--; }; // the models of the open port stay in memory
let own = null; // the weapons of the ship in view, see own-fire.js
let wing = null; const land = () => { wing?.free(); wing = null; cam.fov = 26; }; // the fighters of the carrier in view, see launch.js
let life = null; const living = () => !!life && life.id !== 'work'; // the state of the structure in view, see states.js
const clear = () => { life?.s.set('work'); life?.s.free(); life = null; own?.free(); own = null; land(); port.close(); letGo(guests); guests = []; settleIn(null); for (const g of shown) { g.userData.reset?.(); if (g.userData.pods) g.userData.pods.visible = true; scene.remove(g); g.position.set(0, 0, 0); g.scale.setScalar(1); g.visible = true; } shown = []; };
const great = () => { const k = SOVEREIGNS[S.f.slice(3)]; return k ? [k[0], k.slice(1)] : S.f === 'f2-nmb' ? ['P', 'role10'] : ['A', 'ship4']; }; // the largest warship of the faction, to compare with a colony
const breathe = () => new Promise((r) => setTimeout(r));
async function rebuild() {
  if (dead) return; const me = ++job, L = $('#load'); L.hidden = false; dom(); clear(); backlight(scene, lights, sky, S.f === 'f2-asi' || (S.view === 'one' && item()?.home === 'agf' && /^[pr]6$/.test(item().key))); /* the two proposals in the black of the ASI */ dirty = true; settle();
  try {
    if (S.view === 'nine') { const got = [], all = cells(); for (const q of all) { L.textContent = `Building: ${got.length} of ${all.length}`; await breathe(); if (me !== job) return; got.push(await ship(S.f, q.id, q.c)); if (me !== job) return; } clear(); shown = got; for (const g of got) { g.visible = false; scene.add(g); } }
    else if (S.view === 'one') { L.textContent = 'Building the ship'; await breathe(); const g = await ship(S.f, S.lang, K3(), S.kind !== 'port', proposed && hasDraft()); if (me !== job) return; if (S.kind === 'port') { await openPort(me, g, L); if (me !== job) return; } else { clear(); if (g.userData.fleet && S.kind !== 'mod' && !g.userData.colony) { g.userData.arm(); g.userData.fresh = true; } shown = [g]; scene.add(g); settleIn(g); allBox.copy(g.userData.box); if (S.kind === 'struct' && g.userData.fleet) life = { s: new States(THREE, g, { scene, fleet: S.f.slice(3), kind: /^[a-z]+/.exec(item().key)[0], calm, capital: item().key === 'colony1' }), id: 'work', x: 0, play: false }; } }
    else { const g = []; for (const c of NS().map(key)) { L.textContent = `Building the ships: ${g.length} of ${NS().length}`; await breathe(); if (me !== job) return; g.push(await ship(S.f, 'N', c)); } if (colony()) for (const [l, c] of [S.f === 'f2-nmb' ? ['P', 'station2'] : ['A', 'station3'], great()]) if ((await loadMod(S.f)).models[l]?.[c]) g.push(await ship(S.f, l, c)); if (me !== job) return; clear(); shown = g; allBox.makeEmpty();
      const H = half(), real = (q) => (colony() ? (q.userData.unit ? 1 : 1 / UNIT) : q.userData.unit || 1), W = Math.max(...g.slice(0, H).map((q) => q.userData.len * real(q))), gap = W * .16; (H < g.length ? [0, H] : [0]).forEach((o) => { let y = 0; for (let i = Math.min(H, g.length - o) - 1; i >= 0; i--) { const q = g[o + i], s = o && colony() ? 1 : real(q), b = q.userData.box; q.scale.setScalar(s); const h = (b.max.y - b.min.y) * s; q.position.set(o ? gap / 2 - b.min.x * s : -gap / 2 - W - b.min.x * s, y - b.min.y * s, -(b.max.z + b.min.z) / 2 * s); y += h + W * .055; scene.add(q); q.updateMatrixWorld(true); allBox.union(new THREE.Box3().copy(b).applyMatrix4(q.matrixWorld)); } }); }
    if (S.view === 'size' && colony()) { // the capital on the left, the rest in a column beside it
      const at = (q, x, y) => { const b = q.userData.box, s = q.scale.x; q.position.set(x - b.min.x * s, y - b.min.y * s, -(b.max.z + b.min.z) / 2 * s); q.updateMatrixWorld(true); allBox.union(new THREE.Box3().copy(b).applyMatrix4(q.matrixWorld)); }, tall = (q) => (q.userData.box.max.y - q.userData.box.min.y) * q.scale.y, [big, ...rest] = shown, gap = big.userData.len * .07, H = rest.reduce((n, q) => n + tall(q) + gap, -gap); let y = Math.max(0, (tall(big) - H) / 2) + H; allBox.makeEmpty(); at(big, 0, Math.max(0, (H - tall(big)) / 2)); for (const q of rest) { y -= tall(q); at(q, big.userData.box.max.x - big.userData.box.min.x + gap * 1.5, y); y -= gap; } }
    if (S.view !== 'nine') light(allBox); L.hidden = true; if (S.view === 'one') dom(); settle();
  } catch (e) { console.error(e); if (me === job) L.textContent = 'A ship did not load. Choose the faction again, or reload the page.'; }
}
// the living port: the station in view, and the ships that visit it
async function openPort(me, g, L) {
  const home = S.f, size = +S.n, next = ports[{ 'f2-cng': 1, 'f2-mma': 2, 'f2-asi': 3 }[home] || 0], list = next.constructor.guests(home, size), ships = new Map(), m = await loadMod(home), mine = []; let i = 0; const hold = (u) => { u.held = (u.held || 0) + 1; mine.push(u); }; hold(g.userData); if (next !== port) { port.close(); port = next; }
  try {
  for (const q of list) { L.textContent = `Building the ships that visit: ${i++} of ${list.length}`; await breathe(); if (me !== job) return; if (!(await loadMod(q.f)).models[q.lang][q.key]) continue; const s = await ship(q.f, q.lang, q.key); hold(s.userData); if (me !== job) return; ships.set(`${q.f}${q.lang}${q.key}`, { u: s.userData, fleet: q.f.slice(3), cls: q.cls, mines: q.mines, ride: q.ride }); }
  L.textContent = 'Opening the port'; await breathe(); if (me !== job) return; await port.ready(shipKey(home, S.lang, `port${S.n}`), g.userData, home.slice(3), size, ships, { pal: m.pal, look: m.look }, (x) => R.compileAsync(x, cam, scene)); if (me !== job) return; clear(); guests = mine.splice(0); for (const s of ships.values()) s.u.reset?.(); shown = [g]; scene.add(g); scene.add(port.open(shipKey(home, S.lang, `port${S.n}`), g.userData, home.slice(3), size, ships, { pal: m.pal, look: m.look })); allBox.copy(port.box());
  } finally { letGo(mine); }
}

// ---------- resolution follows the frame rate, up to 4K. A slow machine draws only on a change: light while the ship turns, sharp when it stops.
const LOW = .3, Q = { s: 1, cap: 1, refresh: 16.7, budget: 18.5, t: [], calm: 0, probe: null, up: 0, over: 0, fps: 0, slow: false, cost: 0, now: 1, gap: 17 }, settle = () => { Q.t = []; Q.cap = 1; Q.calm = Q.up = Q.over = 0; Q.probe = null; Q.budget = Math.max(18.5, Q.refresh * 1.15); };
const card3d = (() => { if (dead) return ''; const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) || ''); })(), noCard = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(card3d);
const cardName = (/^ANGLE \([^,]*, (?:ANGLE Metal Renderer: )?(.*?)(?: \(0x| Direct3D|, |\)$)/.exec(card3d)?.[1] || card3d || 'card name hidden').slice(0, 60);
show.noCard = noCard || dead;
if (noCard) { Q.slow = true; Q.s = .5; $('#nocard').hidden = false; }
let vw = 1, vh = 1, dpr = 1, movedAt = 0, drawnLast = false; const touch = () => { movedAt = performance.now(); dirty = true; if (wing) wing.film = false; }; // a person who turns the ship takes the camera back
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
  requestAnimationFrame(frame); if (S.tab === 'hulls') { const d = t - last; last = t; if (hullPage && !dead && !document.hidden) drawHull(d); return; } if (GROUPS[S.tab]) { show.frame(t - last); last = t; return; } if (!hulls() || !shown.length || document.hidden) { last = t; return; } const dt = t - last; last = t; draw(t, dt);
}
// Moving parts and the damage simulation of the ship in view. Returns true while they need frames. A slow page or reduced motion goes straight to the result.
let tick = 0; const run = () => S.motion ?? (!calm && !Q.slow);
// Fire, gas and hot metal of the ship in view. It runs before the ship's own step, or the first shot has no fire
function burn(sec, g) { LEVEL.value = Q.slow ? .5 : Math.max(.5, Math.min(1, Q.now)); wreck.step(sec, g); const p = composer.passes[0]; p.scene = wreck.scene; p.camera = wreck.cam; return wreck.busy; }
function act(dt) {
  const sec = Math.min(dt, 250) / 1000, on = run(), alone = S.view === 'one' && shown[0]?.userData.fleet && !inPort(), hot = burn(on ? sec : 0, on && alone ? shown[0] : null);
  if (S.view === 'nine' || !shown[0]?.userData.fleet) return false; if (inPort()) return actPort(dt); let go = hot;
  if (living()) { if (on) { const n = life.s.length(life.id); if (n && life.play) { life.x = Math.min(1, life.x + sec / n); if (life.x === 1) life.play = false; life.s.at(life.x); } life.s.step(sec); if (life.play && (life.dark = (life.dark || 0) + sec) > .2) { life.dark = 0; R.shadowMap.needsUpdate = true; } go = true; } if (on || dirty) lifeLine(); }
  else for (const g of shown) { const u = g.userData, was = u.busy; if (u.pods) u.pods.visible = !u.fight; if (!on && !u.busy && !u.fresh) continue; const jump = !on; u.busy = u.step(sec, on, jump); if (jump || (was && !u.busy)) R.shadowMap.needsUpdate = true; go ||= !jump; if (u.fresh || u.busy || was) logs(u); if (jump && (u.fresh || was && !u.busy)) dirty = true; u.fresh = false; }
  if (S.view === 'one') { const b = own?.box || shown[0].userData.box, d = Math.max(b.min.distanceTo(allBox.min), b.max.distanceTo(allBox.max)); if (d > .5) { const k = on ? 1 - Math.exp(-sec * 2.6) : 1; allBox.min.lerp(b.min, k); allBox.max.lerp(b.max, k); if (d < 1) allBox.copy(b); light(allBox); dirty = true; } }
  if (own && on && own.step(sec)) { go = true; dirty = true; } if (own?.told.length) for (const [w, k] of own.told.splice(0)) { if (w === 'load') sound.arms(whose()); const q = gunSound(w, k, whose()); if (q) sound.say(...q); }
  if (wing && on && !wing.over) { const was = wing.line; wing.step(sec); wing.play(sound); if (wing.line !== was) status(wing.line); go = true; dirty = true; }
  if (world && on) world.userData.step(shown[0].userData.st.t);
  if (go && ++tick % 3 === 0) R.shadowMap.needsUpdate = true; return go;
}
function actPort(dt) {
  sound.port(port.port);
  const sec = Math.min(dt, 250) / 1000, on = run(), tall = vh * dpr * Q.now; if (on) { shown[0].userData.step(sec, true); port.step(sec, tall); } else if (dirty) { for (const s of [shown[0].userData, ...[...port.ships.values()].map((q) => q.u)]) s.step(9, false, true); port.draw(tall); } // no motion: every model in its last state
  const b = port.box(), k = on ? 1 - Math.exp(-sec * 2.2) : 1, far = b.min.distanceTo(allBox.min) + b.max.distanceTo(allBox.max); if (far > .01) { allBox.min.lerp(b.min, k); allBox.max.lerp(b.max, k); if (!on) { light(allBox); dirty = true; } }
  if (on && ++tick % 2 === 0) light(allBox); if (on ? tick % 20 === 0 : dirty) port.refresh($('#card')); return on;
}
function draw(t, dt) { const nine = S.view === 'nine', parts = act(dt), turning = orbit.turn && !(inPort() && port.look === 'work') && !calm && !Q.slow && S.view === 'one', moving = (ptr.size > 0 && !nine) || performance.now() - movedAt < Math.max(250, Math.min(1500, Q.gap * 2.5)), live = turning || moving || parts || (!nine && !calm && !Q.slow);
  const want = live ? Q.s : still(); if (!live && !dirty && Math.abs(want - Q.now) < .02 && !(nine && hover >= 0 && !Q.slow && !calm)) { drawnLast = false; return; }
  if (Math.abs(want - Q.now) >= .02) { Q.now = want; size(); }
  if (live && drawnLast) Q.gap = dt; // never the gap after a sharp picture: it would count as motion
  if (S.view === 'nine') {
    const only = dirty || !(hover >= 0) ? null : hover, at = cells(); if (!dirty && only == null) return; const w = vw / wide(), h = vh / rows(); if (only == null) { R.setClearColor('#020305', 1); R.clear(); } /* a cell with no model must not keep the last picture */ R.setScissorTest(true); R.shadowMap.enabled = true;
    shown.forEach((g, i) => { if (only != null && i !== only) return; const { x, y } = at[i]; if (only != null && g.userData.fleet) g.userData.step(Math.min(dt, 100) / 1000, true); g.visible = true; light(g.userData.box); place(g.userData.box, w / h, { pad: 1.2 }); R.setViewport(x * w, vh - (y + 1) * h, w, h); R.setScissor(x * w, vh - (y + 1) * h, w, h); R.render(scene, cam); g.visible = false; const c = $('#grid').children[i], u = g.userData, ref = c && $('.ref', c); if (ref && S.kind !== 'mod') { putRef(ref, mpp(u.box, h, u.unit), w * (shown.length > 9 ? .3 : .42), shown.length > 9); const t = $('.idea', c); if (!t.dataset.len && u.len) { t.dataset.len = 1; t.textContent += ` · ${far(u)}`; } } }); R.setScissorTest(false); R.setViewport(0, 0, vw, vh); if (moving && drawnLast && only == null) pace(dt); drawnLast = moving && only == null; dirty = false; return; }
  if (turning) orbit.yaw += dt * .00006; if (shown.some((g) => g.userData.mesh?.material.userData.u.uDrift.value) && !calm && !Q.slow && (t % 200 < dt)) R.shadowMap.needsUpdate = true;
  if (wing) cam.fov = 26; place(allBox, vw / vh, { zoom: orbit.zoom, deep: inPort() || wing ? 1e6 : shown[0].userData.fight ? 3.2 : 1.3, pad: S.view === 'one' ? (S.kind === 'mod' ? 1.5 : 1.14) : 1.3, ...(S.view === 'size' ? { yaw: orbit.yaw - .6, pit: orbit.pit - .12 } : {}), shift: S.view === 'one' && vw > 900 ? (S.kind === 'mod' ? -.1 : -.13) : 0, lift: S.view === 'size' ? .07 : S.view === 'one' ? -.04 : 0 }); const film = !!wing?.view(cam); for (const id of ['#tags', '#lines']) $(id).style.visibility = film || living() ? 'hidden' : ''; composer.render(dt / 1000); { const b = $('#ref'); if (S.kind === 'mod' || film) b.hidden = true; else putRef(b, mpp(allBox, vh, S.view === 'size' ? (colony() ? UNIT : 1) : shown[0].userData.unit), vw * .22); } tags(); dirty = false; if (live && drawnLast) pace(dt); drawnLast = live;
}

// ---------- thin tactical lines
function tags() { const box = $('#tags'), svg = $('#lines'); if (S.view === 'one') return shown[0] && fleetTags(shown[0].userData, box, svg);
  const list = shown.map((g, i) => { const b = g.userData.box, p = new THREE.Vector3(b.min.x, b.max.y, 0).multiplyScalar(g.scale.x).add(g.position); return [`s${i}`, g.userData.name, `${sizes()[NS()[i] - 1] || (i === NS().length ? 'City station' : SOVEREIGNS[S.f.slice(3)] ? 'Sovereign' : 'Dreadnought')}, ${far(g.userData)}`, p]; });
  if (box.dataset.k !== list.map((x) => x[1]).join()) { box.dataset.k = list.map((x) => x[1]).join(); box.replaceChildren(...list.map((x) => el('div', { className: 'tag', textContent: x[1] }, el('span', { textContent: x[2] })))); svg.replaceChildren(...list.map(() => document.createElementNS('http://www.w3.org/2000/svg', 'path'))); }
  const pts = list.map((x) => { const p = x[3].clone().project(cam); return [(p.x + 1) / 2 * vw, (1 - p.y) / 2 * vh]; }); if (S.view === 'size') for (const o of half() < list.length ? [0, half()] : [0]) for (let i = Math.min(half(), list.length - o) - 2; i >= 0; i--) pts[o + i][1] = Math.min(pts[o + i][1], pts[o + i + 1][1] - 42); const order = pts.map((_, i) => i).sort((a, b) => pts[a][0] - pts[b][0]);
  order.forEach((i, n) => { const [x, y] = pts[i], one = S.view === 'one', X = one ? Math.min(vw - 250, Math.max(20, x + (n - (order.length - 1) / 2) * 190)) : x, Y = one ? Math.max(56, vh * .13 + (n % 2) * 52) : y - 44; box.children[i].style.transform = `translate(${X}px,${Y}px)`; svg.children[i].setAttribute('d', one ? `M${X - 6} ${Y + 4}V${Y + 36}L${x} ${y}` : ''); }); }

const turns = ([r, g]) => `${(Math.sqrt(9.81 * g / r) * 60 / (Math.PI * 2)).toFixed(1)} turns a minute, ${g} g at the floor`;
const place2 = (svg, box, i, x, y, X, Y, up) => { box.children[i].style.transform = `translate(${X}px,${Y}px)`; svg.children[i].setAttribute('d', up == null ? '' : `M${X - 6} ${Y + 4}V${Y + up}L${x} ${y}`); };
function fleetTags(u, box, svg) {
  const list = inPort() ? (S.lines ? port.labels() : []) : u.labels(S.lines, S.kind === 'mod'), key = list.map((q) => `${q.id}${q.text}${q.sub}`).join('|');
  if (box.dataset.k !== key) { box.dataset.k = key; const had = document.activeElement?.dataset?.aim; box.replaceChildren(...list.map((q) => el('div', { className: `tag${q.aim ? ' act' : ''}` }, q.aim ? el('button', { textContent: q.text, onclick: () => fire(q.aim), attr: { 'data-aim': q.id } }) : q.text, q.sub ? el('span', { textContent: q.sub }) : null))); if (had) $(`[data-aim="${had}"]`, box)?.focus(); svg.replaceChildren(...list.map(() => document.createElementNS('http://www.w3.org/2000/svg', 'path'))); }
  const v = v3(), at = list.map((q) => { v.copy(q.at); if (own?.way && !inPort()) v.applyMatrix4(shown[0].matrixWorld); v.project(cam); return [(v.x + 1) / 2 * vw, (1 - v.y) / 2 * vh]; }), top = list.map((_, i) => i).filter((i) => !list[i].aim && !list[i].near).sort((a, b) => at[a][0] - at[b][0]), low = list.map((_, i) => i).filter((i) => list[i].aim).sort((a, b) => at[a][0] - at[b][0]);
  const bench = S.kind === 'mod', rows = vw < 700 ? 4 : 2; top.forEach((i, n) => { const [x, y] = at[i]; if (bench) return place2(svg, box, i, x, y, 20 + n * (vw - 150) / Math.max(1, top.length - 1), 40 + (n % rows) * 40, 26); place2(svg, box, i, x, y, Math.min(vw - 250, Math.max(20, x + (n - (top.length - 1) / 2) * 190)), Math.max(48, vh * .1 + (n % 2) * 52), 36); });
  const floor = vh - 64; low.forEach((i, n) => { const [x, y] = at[i], X = Math.min(vw - 210, Math.max(430, x + (n - (low.length - 1) / 2) * 60)), Y = Math.min(floor, Math.max(y + 60, vh * .66) + (n % 3) * 38); box.children[i].style.transform = `translate(${X}px,${Y}px)`; svg.children[i].setAttribute('d', `M${X + 12} ${Y}L${x} ${y}`); });
  list.forEach((q, i) => { if (q.near) place2(svg, box, i, 0, 0, at[i][0] + 10, at[i][1] - 34); });
}
// ---------- page parts
function dom() { dirty = true;
  stage.className = `v-${S.view}`; const [f, , about] = fleet(); $('#about').textContent = ABOUT[f] || about; const hush = fleet()[4]; stage.style.setProperty('--cols', wide()); stage.style.setProperty('--rows', rows()); shelves(); for (const b of $$('#fleets button')) { b.setAttribute('aria-pressed', b.dataset.f === f); b.hidden = ['f2-agf', 'f2-old'].includes(b.dataset.f) && sec() !== 'ship'; } // the proposals and the archive are ships only
  $('#sizehead').textContent = S.f === 'f2-old' ? 'Shelf' : sec() === 'ship' ? 'Class' : 'Size'; $('#open').hidden = sec() !== 'ship' || SOVEREIGNS[S.f.slice(3)] !== null;
  for (const b of $$('#views button')) b.setAttribute('aria-pressed', b.dataset.view === S.view); for (const b of $$('#views button')) b.disabled = (alone() && b.dataset.view !== 'one') || (b.dataset.view === 'size' && few());
  const grid = $('#grid'), card = $('#card'); grid.hidden = S.view !== 'nine'; card.hidden = S.view === 'nine'; $('#tags').replaceChildren(); delete $('#tags').dataset.k; $('#lines').replaceChildren(); $('#paint').setAttribute('aria-pressed', S.paint !== false); { const m = S.f === 'f2-mma', c = COUNT[S.f], n = c && S[c[0]] || 0; $('#kills').hidden = !c; $('#paint').hidden = m; $('#coat').hidden = m && n < 5; if (c) { $('#kills').textContent = `${c[1]}: ${n}`; $('#kills').title = c[2]; } }
  loadMod(S.f).then((m) => { if (S.f === f) fleetDom(m, grid, card); }).catch((e) => console.error(e));
}
// size, then type, then the variants in the grid
function shelves() { // the keyboard stays where it was, on the same button of the new row
  const a = document.activeElement, row = a?.closest?.('#sizes, #types'), at = row ? [...row.querySelectorAll('button')].indexOf(a) : -1; fillShelves(); if (at >= 0) row.querySelectorAll('button')[at]?.focus({ preventScroll: true });
}
function fillShelves() {
  const k = sec(), free = toJudge, all = list().filter((q) => q.sec === k), shelf = wanted(), port1 = S.kind === 'port';
  const b = (text, l, on, fn) => el('button', { onclick: fn, attr: { 'aria-pressed': on } }, el('span', { textContent: text }), el('small', { textContent: `${l.length}${free(l) ? `, ${free(l)} to judge` : ''}` }));
  $('#sizes').replaceChildren(...(port1 ? sizes().map((t, i) => el('button', { textContent: t, onclick: () => go({ n: String(i + 1) }), attr: { 'aria-pressed': S.n === String(i + 1) } })) : SHELVES[k].map((z) => [z, all.filter((q) => q.size === z)]).filter((x) => x[1].length).map(([z, l]) => b(z, l, !alone() && z === S.size[k], () => go({ kind: k, view: S.view === 'size' ? 'size' : 'nine', size: { ...S.size, [k]: z }, type: { ...S.type, [k]: '' } })))));
  const types = [...new Set(shelf.map((q) => q.type))]; $('#typebox').hidden = alone() || types.length < 2;
  const to = (t) => () => go({ view: S.view === 'size' ? 'size' : 'nine', type: { ...S.type, [k]: t } }); $('#types').replaceChildren(b('All types', shelf, !S.type[k], to('')), ...types.map((t) => b(t, shelf.filter((q) => q.type === t), S.type[k] === t, to(t))));
  const g = $('#extra'); g.hidden = !!fleet()[4] || NEW_ONLY.includes(S.f.slice(3)) || k !== 'ship'; g.setAttribute('aria-pressed', S.kind === 'mod'); g.onclick = () => (S.kind === 'mod' ? go({ kind: k, view: 'nine' }) : go({ kind: 'mod', lang: 'A', view: 'one' }));
}
// The page parts of a fleet
const STEPS = () => (S.kind === 'mod' ? SETS_('mod').map((lang) => ({ lang })) : SETS_(S.kind).flatMap((lang) => NS().map((n) => ({ lang, n }))));
const state = (q) => (q.yet ? ', not in the game yet' : q.home === 'agf' && S.f !== 'f2-old' ? ', a proposal' : ''); // what a card says after the kind of the ship
function fleetDom(m, grid, card) {
  const f = S.f, vote = (id) => el('div', { className: 'row' }, el('span', { className: 'facts', textContent: `Language ${id}, as a whole` }), rate(shipKey(f, id, 'all'), `language ${id}`));
  if (S.view === 'nine') { grid.classList.toggle('many', cells().length > 9); grid.replaceChildren(...cells().map((q) => { const it = list()[q.n - 1], [name, line] = entry(m, f, q.id, q.c) || ['Not loaded', 'Reload the page to try again.'], role = said(line, it), key = shipKey(f, q.id, q.c), c = el('div', { className: 'cell' }); c.dataset.key = key; c.append(el('div', { className: 'top' }, el('button', { className: 'open', textContent: name + formOf(`f2-${it.home}`, it.set, it.key), onclick: () => go({ view: 'one', lang: q.id, n: q.n }) }), el('span', { className: 'idea', textContent: `${sizes()[+q.n - 1]}${state(it)}` })), before(key) ?? '', el('p', { className: 'sub', textContent: role }), el('div', { className: 'ref' }), (S.f === ARCHIVE_ROW[0] ? wasRated : rate)(key, name)); return c; })); return paint(); }
  const [name, line] = entry(m, f, S.lang, K3()), role = said(line, item()), key = shipKey(f, S.lang, S.kind === 'port' ? `port${S.n}` : K3()), at = card.contains(document.activeElement) ? document.activeElement.textContent : null, u = shown[0]?.userData, all = STEPS(), here = all.findIndex((q) => q.lang === S.lang && (!q.n || q.n === S.n)), step = (d) => go(all[(here + d + all.length) % all.length]), size = S.view === 'size';
  const tog = (text, on, fn) => el('button', { textContent: text, onclick: fn, attr: { 'aria-pressed': on } });
  card.replaceChildren(...(size ? [el('div', {}, el('h3', { textContent: `All ${shown.length || ''} together` }), el('p', { className: 'meta', textContent: colony() ? 'All at true relative scale. The City station and the largest warship are there to compare.' : 'All at true relative scale.' }))] : [
    el('div', {}, el('p', { className: 'facts', textContent: item() ? `${item().size}, ${sizes()[+S.n - 1].toLowerCase()}${state(item()) || (m.langs[item().set] ? `. Style: ${m.langs[item().set][0]}` : '')}` : sizes()[+S.n - 1] || m.langs[S.lang]?.[0] || '' }), el('h3', { textContent: name + (item() ? formOf(`f2-${item().home}`, item().set, item().key) : '') }), before(key), el('p', { className: 'meta', textContent: `${role.replace(/\.$/, '')}. ${u?.fleet ? `${far(u)}.` : ''}` }), item()?.size === 'Sovereign' && S.f !== 'f2-xft' ? el('p', { className: 'facts', textContent: SOVEREIGN.text }) : null),
    el('div', { className: 'row' }, el('button', { textContent: 'Previous', onclick: () => step(-1) }), el('button', { textContent: 'Next', onclick: () => step(1) }), tog('Lines', S.lines, () => { S.lines = !S.lines; keep(); dom(); }), tog('Motion', run(), () => { S.motion = !run(); keep(); dom(); })),
    ...(hasDraft() ? [el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'Look' } }, tog('Today', !proposed, () => { proposed = false; rebuild(); }), tog('Proposed', proposed, () => { proposed = true; rebuild(); }), el('button', { textContent: 'Back to Pending Approval', onclick: () => tab('pending') })), pending.answerFor(`${S.f.slice(3)}-${item().set}-${item().key}`)] : []),
    ...(dockable() ? [el('div', { className: 'row' }, el('button', { textContent: 'Ships dock and trade here', onclick: () => go({ kind: 'port', lang: item().set, n: item().key.slice(-1), back: S.n }) }))] : []), ...(S.kind === 'port' ? [el('div', { className: 'row' }, el('button', { textContent: 'Back to the station', onclick: () => go({ kind: sec(), lang: 'N', n: S.back || '1' }) }))] : []),
    ...(S.kind === 'mod' ? [] : S.kind === 'port' ? (port.on ? [port.panel()] : []) : colony() ? [el('p', { className: 'facts', textContent: setting(S.f.slice(3), place3(), S.place).text }), el('div', { className: 'row' }, el('button', { textContent: 'Another place', onclick: () => { S.place++; keep(); settleIn(shown[0]); dom(); } }))] : suit() ? [] : living() ? [] : [battle(u, tog)]), ...(life && !size ? [lifeCard(tog)] : []), el('div', { className: 'row' }, (S.f === ARCHIVE_ROW[0] ? wasRated : rate)(key, name)), noteBox(key, `Note on ${name}`), m.langs[S.lang] ? vote(S.lang) : null].filter(Boolean))); if (at) $$('button', card).find((b) => b.textContent === at)?.focus(); paint(); if (inPort()) port.refresh(card); else if (u?.fleet) logs(u); }
// The states of a structure: construction from the first beam to the end, damage, and its death
async function setLife(id) { const me = job, L = $('#load'); own?.free(); own = null; L.hidden = false; L.textContent = 'Preparing this state'; await breathe(); if (me !== job || !life) return; shown[0].userData.reset?.(); life.id = id; life.x = 0; life.s.set(id); life.play = !!life.s.length(id) && run(); if (life.s.length(id) && !run()) life.s.at(life.x = 1); L.hidden = true; R.shadowMap.needsUpdate = dirty = true; dom(); }
function lifeCard(tog) {
  const n = life.s.length(life.id), bar = el('input', { type: 'range', min: 0, max: 1000, value: Math.round(life.x * 1000), id: 'l-time', oninput: (e) => { life.play = false; life.x = e.target.value / 1000; life.s.at(life.x); R.shadowMap.needsUpdate = dirty = true; lifeLine(); }, attr: { 'aria-label': 'Time in this state' } });
  return el('div', { id: 'life' }, el('p', { className: 'facts', textContent: 'State of this structure' }), el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'State' } }, ...LIFE.filter(([id]) => life.s.has(id)).map(([id, t]) => tog(t, life.id === id, () => setLife(id)))),
    n ? el('div', { className: 'row' }, el('button', { id: 'l-play', textContent: 'Play', onclick: () => { if (!run()) S.motion = true; if (life.x >= 1) life.x = 0; life.play = !life.play; dirty = true; lifeLine(); } }), bar) : null, living() ? el('p', { className: 'meta', id: 'l-text', textContent: life.s.text() }) : null);
}
function lifeLine() { const b = $('#l-time'), t = $('#l-text'), p = $('#l-play'); if (b && document.activeElement !== b || b && life.play) b.value = Math.round(life.x * 1000); if (p) { const w = life.play ? 'Pause' : life.x >= 1 ? 'Play again' : 'Play'; if (p.textContent !== w) p.textContent = w; } if (t) { const w = life.s.text(); if (t.textContent !== w) t.textContent = w; } }
// The battle panel: weapon, target, orders, what happened and what is left
const suit = () => /^(role12|rig\d)$/.test(item()?.key || ''); // a person in a suit is no target
const shut = () => !!fleet()[4] && S.f !== 'f2-asi', dockable = () => /^station/.test(item()?.key || '') && !shut() && (S.f !== 'f2-mma' || item().set === 'P'); // the station has a living port
const fightNow = () => (S.view === 'one' && !living() && !alone() && !suit() && shown[0]?.userData.sim ? shown[0].userData : null), ray = new THREE.Raycaster();
function fire(j) { const u = fightNow(); if (!u) return; u.shoot(S.gun, j.j, new THREE.Vector3(...j.at).sub(cam.position).normalize().toArray()); after(u); }
function aimAt(e) { const u = fightNow(); if (!u) return; own?.home(); const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); shown[0].updateMatrixWorld(true); const h = ray.intersectObject(shown[0], true).find((x) => x.object.material.userData?.u?.uLive && seen(x.object)); if (!h) return status('No hit: click on the hull.'); u.shoot(S.gun, h.point.toArray(), ray.ray.direction.toArray()); after(u); }
const seen = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
// the ship in view fires its own weapons at the point of the click
function ownShot(e) { const g = shown[0]; if (!g?.userData.fleet || living() || inPort()) return; if (!run()) return status('Turn motion on to see the weapons fire.'); const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); if (own?.g !== g) { own?.free(); own = new OwnFire(scene, g); sound.arms(whose()); } const l = own.at(own.pick(ray.ray)); status(l.none ? 'No weapon of this ship can fire.' : ''); sound.warm?.(); dirty = true; }
// the carrier in view sends its fighters
async function sendFighters() {
  const g = shown[0], me = job, L = $('#load'); if (!run()) return status('Turn motion on to see the fighters.'); own?.free(); own = null; land(); L.hidden = false; L.textContent = 'Preparing the fighters'; await breathe();
  try { const w = await makeWing({ scene, group: g, fleet: S.f.slice(3), ship }); if (me !== job || shown[0] !== g) return w?.free(); land(); wing = w; status(w.line); } catch (e) { console.error(e); status('The fighters did not load. Reload the page.'); } finally { if (me === job) L.hidden = true; dirty = true; }
}
function after(u) { sound.shot(u, S.gun); dirty = true; logs(u); }
// a shot without a mouse: a random place on the side that faces the camera
function salvo(u) { own?.home(); const l = u.sim.chunks.filter((c) => !c.bit && c.cells.length), c = l[Math.floor(Math.random() * l.length)]; if (!c) return; let p = null, b = Infinity; for (let i = 0; i < 6; i++) { const q = u.sim.place(c, c.u.cells[c.cells[Math.floor(Math.random() * c.cells.length)]]), d = cam.position.distanceTo(new THREE.Vector3(...q)); if (d < b) { b = d; p = q; } } u.shoot(S.gun, p, new THREE.Vector3(...p).sub(cam.position).normalize().toArray()); after(u); }
function battle(u, tog) {
  const u2 = () => fightNow(), act = (id, text, fn) => el('button', { textContent: text, id, onclick: () => { const q = u2(); if (q) { fn(q); dirty = true; logs(q); } } });
  return el('div', { id: 'battle' }, el('p', { className: 'facts', textContent: S.f === 'f2-xft' ? 'Nobody can tell what is inside.' : u?.kit?.length ? (u.hides ? `Hidden inside: ${u.kit.join(', ')}.` : `${u.kit.join(', ')}.${!u.arms && u.armed ? ' Its weapons are fixed in the hull and always ready.' : ''}`) : '' }),
    el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'Who fires' } }, tog('This ship fires', !!S.own, () => { S.own = true; dom(); }), tog('Shoot at this ship', !S.own, () => { S.own = false; dom(); })),
    S.own ? null : el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'Weapon' } }, ...Object.entries(WEAPONS).map(([k, w]) => tog(w.name, S.gun === k, () => { S.gun = k; keep(); dom(); }))),
    el('p', { className: 'facts', textContent: S.own ? 'Click a point beside the ship. Each weapon that can point there fires. If no gun can, the ship turns first.' : 'Click the hull to shoot there. The result is simulated, so the same shot can end in a different way.' }),
    el('div', { className: 'row' }, canLaunch(shown[0]) ? el('button', { textContent: 'Launch fighters', id: 'b-wing', onclick: sendFighters }) : null, S.own ? null : act('b-shot', 'Shoot at random', salvo), sound.button(el), u?.arms && S.f !== 'f2-xft' ? act('b-guns', u.hides ? 'Weapons out' : 'Weapons ready', (q) => { q.show(!q.st.want); const lid = { cng: ['cng-shut', 'cng-mouth'], jsn: ['jsn-shut', 'jsn-open'] }[whose()]; if (lid) sound.cue(lid[+!!q.st.want]); dirty = true; q.fresh = true; }) : null, u?.cans ? act('b-dump', 'Jettison cargo', (q) => q.order('jettison')) : null, S.f === 'f2-xft' ? null : act('b-leave', 'Abandon ship', (q) => q.order('abandon')), act('b-new', 'Repair all', (q) => { land(); q.reset(); allBox.copy(q.box); light(allBox); })),
    el('ol', { id: 'log', attr: { 'aria-label': 'What happened', 'aria-live': 'polite' } }), el('div', { id: 'left' }));
}
function logs(u) {
  sound.ship(u);
  const L = $('#log'), D = $('#left'); if (!L || !D || !u.fleet) return; const l = u.log || [], key = `${u.name}${l.length}${l.at(-1)?.t}`; const g = $('#b-guns'); if (g) g.setAttribute('aria-pressed', !!u.st.want); $('#b-new').disabled = !u.fight;
  if (L.dataset.k !== key) { L.dataset.k = key; L.hidden = !l.length; L.replaceChildren(...l.slice(-7).map((x) => el('li', { className: `k-${x.kind}`, textContent: `${x.t.toFixed(0)} s  ${x.text}` }))); }
  const r = u.fight && u.report, text = r ? [...r.list.slice(0, 6).map((x) => `${x.name}|${STATES[x.state]}`), ...(r.cans.all ? [`Containers|${r.cans.good} of ${r.cans.all} intact, ${r.cans.adrift} adrift`] : []), ...(r.pods ? [`Escape pods|${r.pods} away`] : [])] : []; const t = text.join('/'); if (D.dataset.k === t) return; D.dataset.k = t; D.replaceChildren(...(r ? [el('h3', { textContent: 'Salvage' }), ...(text.length ? text.map((x) => { const [a, b] = x.split('|'); return el('p', {}, a, el('span', { textContent: b })); }) : [el('p', { textContent: 'Nothing large enough to tow.' })])] : []));
}
const few = () => alone() || NS().length < 2; // one model alone has nothing to compare with
// the paint of the ships: on or off, and the next seed. Two factions count on the hull, no other faction does: it is undignified (the Administrator, 2026-12-22)
$('#paint').onclick = () => { S.paint = S.paint === false; keep(); rebuild(); }; $('#kills').onclick = () => { const [k, , , L] = COUNT[S.f]; S.paint = true; S[k] = L[(L.indexOf(S[k] || 0) + 1) % L.length]; keep(); rebuild(); };
// the page has one light, the one that the Administrator chose on 2026-12-25 (stage.js, newLight). The old one is only there for tests/westerlund_light_visual_e2e.py, which compares them
function lamp(old = false) { starry?.set(!old); dirty = show.dirty = true; }
$('#coat').onclick = () => { S.paint = true; S.coat = (S.coat || 1) + 1; keep(); rebuild(); };
const fits = () => { // a choice that this faction does not have goes to the nearest one that it has
  const k = sec(); if (!alone() && !list().some((q) => q.sec === k)) S.f = FLEETS[0][0]; /* the shelf of proposals has no structures */ S.size ??= {}; S.type ??= {}; if (alone()) { if ((S.kind === 'mod' ? fleet()[4] : shut()) || (S.kind === 'mod' ? k !== 'ship' || NEW_ONLY.includes(S.f.slice(3)) : k !== 'struct')) Object.assign(S, { kind: k, view: 'nine' }); } if (!alone()) { S.kind = k; const z = SHELVES[k].filter((x) => list().some((q) => q.sec === k && q.size === x)); if (!z.includes(S.size[k])) S.size[k] = ['Small', 'Cruiser'].find((x) => z.includes(x)) || z[0]; if (!wanted().some((q) => q.type === S.type[k])) S.type[k] = ''; if (S.view === 'size' && few()) S.view = 'nine'; }
  if (!SETS_(S.kind).includes(S.lang)) S.lang = SETS_(S.kind)[0]; const n = NS(); if (n.length && !n.includes(S.n)) S.n = n[0]; if (alone()) S.view = 'one'; };
function go(ch) { const nine = S.view; if (ch.n || ch.f) proposed = false; Object.assign(S, ch); fits(); if (ch.view && ch.view !== nine) { orbit.zoom = 1; Q.cost = 0; if (!noCard && Q.slow) { Q.slow = false; Q.s = Math.max(Q.s, .5); } settle(); size(); } keep(); rebuild(); }
// at: one film of a tab of films, opened at once
function tab(t, at = null) { if (at && GROUPS[t]) t = tabOfFilm(at) || t; /* a film can stand in the archive now */ const y = Math.max($('#pending').scrollTop, scrollY) /* on a phone the whole window scrolls */, from = S.tab; S.tab = t; if (from === 'hulls' && t !== 'hulls') { job++; hullPage?.close(); clear(); if (orbit0) { Object.assign(orbit, orbit0.cam); Object.assign(Q, { s: orbit0.s, slow: orbit0.slow }); } orbit0 = null; /* the camera and the sharpness of the tab Ships as they were */ } const h = hulls(), was = S.kind; if (h) { fits(); if (was !== S.kind) { S.view = alone() ? 'one' : 'nine'; } } keep(); $('#ships').hidden = !h && t !== 'hulls'; $('#ships').classList.toggle('hullpage', t === 'hulls'); for (const id of ['now', 'music', 'sounds', 'pending']) $(`#${id}`).hidden = id !== t; $('#show').hidden = !GROUPS[t]; $('#show').setAttribute('aria-label', GROUPS[t] || ''); show.close(); nowPage.close(); if (t === 'now') nowPage.open(); if (GROUPS[t]) show.open(t, at, () => { tab('pending'); $('#pending').scrollTop = y; scrollTo(0, y); }); if (t === 'pending') pending.open(); for (const b of $$('#tabs button')) b.setAttribute('aria-pressed', b.dataset.tab === t); scrollTo(0, 0); $(`#tabs [data-tab=${t}]`)?.scrollIntoView({ block: 'nearest', inline: 'center' }); if (location.hash.slice(1) !== t) history.replaceState(null, '', `#${t}`); if (h) { size(); if (!shown.length || was !== S.kind) rebuild(); } if (t === 'hulls') openHulls(); }
// ---------- the tab Hulls (hull-view.js): one hull, its fixed places and its variants on the same stage. It never touches the ship, the shelf or the view of the tab Ships, and a mark there is a mark on a hull (hull-<id>)
let hullPage = null, orbit0 = null, rested = false;
// beside: one more ship of the same hull, over the first one and in the same scale, so that a person can compare them
async function hullShip(q, longer = null, beside = null) {
  if (dead) return null; const me = ++job, L = $('#load'); clear(); dirty = true; if (!q) { L.hidden = true; return null; }
  L.hidden = false; L.textContent = 'Building the ship'; await breathe(); if (me !== job) return null;
  try { const get = (x, l) => ship(x.idea ? 'f2-agf' : `f2-${q.f}`, x.set, x.key, true, false, l), g = await get(q, longer), b = beside && await get(beside, null); if (me !== job) return null; clear(); backlight(scene, lights, sky, q.f === 'asi'); shown = b ? [g, b] : [g]; allBox.makeEmpty();
    for (const x of shown) { const u = x.userData; scene.add(x); if (u.hides) { u.show(true); u.step(9, false, true); } /* the guns stand behind doors: open them */ if (x === b) x.position.set(...hullPage.stand(g.userData.box, u.box, SUN)); x.updateMatrixWorld(true); allBox.union(u.box.clone().translate(x.position)); }
    light(allBox); Object.assign(orbit, { yaw: .5, pit: .34, zoom: 1 }); L.hidden = true; settle(); dirty = true; rested = false; return b ? [g, b] : [g]; } catch (e) { console.error(e); if (me === job) L.textContent = 'This ship did not load. Choose it again, or reload the page.'; return null; }
}
async function openHulls() {
  job++; clear(); size(); orbit0 ??= { cam: { ...orbit }, s: Q.s, slow: Q.slow }; if (allBox.isEmpty()) allBox.set(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1)); if (!hullPage) try { $('#load').hidden = false; $('#load').textContent = 'Loading the hulls'; const { HullView } = await import('./hull-view.js'); hullPage ??= new HullView({ root: $('#hull'), canvas, el, rate, note: noteBox, state: S, keep, names: GAME, ship: hullShip, form: formOf, orbit, touch, look: () => { paint(); noteSync(); } }); } catch (e) { console.error(e); if (S.tab === 'hulls') $('#load').textContent = 'The hulls did not load. Reload the page and try again.'; return; } if (S.tab !== 'hulls') return; await hullPage.open();
}
function drawHull(dt) {
  burn(0, null); const moving = ptr.size > 0 || performance.now() - movedAt < Math.max(250, Math.min(1500, Q.gap * 2.5)), want = moving ? Q.s : still(); if (!moving && !dirty && rested && Math.abs(want - Q.now) < .02) { drawnLast = false; return; } if (Math.abs(want - Q.now) >= .02) { Q.now = want; size(); } if (moving && drawnLast) Q.gap = dt;
  place(allBox, vw / vh, { zoom: orbit.zoom, pad: 1.5, lift: hullPage.lift(vh), shift: vw < 1600 ? -.09 : -.04 /* the words of the hull stand on the left */ }); composer.render(dt / 1000); hullPage.draw(cam, vw, vh, !moving); rested = !moving; /* the words find their places in the first picture at rest */ dirty = false; if (moving && drawnLast) pace(dt); drawnLast = moving;
}
$('#fleets').append(...FLEETS.map(([f, n]) => { const b = el('button', { onclick: () => go({ f }) }, n, el('small')); b.dataset.f = f; return b; }));


const nowPage = new NowPage({ root: $('#now'), el, state: S, keep });
const pending = pageOf.pending = new PendingPage({ ready: () => ready, root: $('#pending'), el, pick, save, note: noteBox, state: S, keep, go: tab, told: (n) => { $('#tabs [data-tab=pending]').textContent = n ? `Pending Approval (${n})` : 'Pending Approval'; },
  turn: (key) => openShip(key), said: (key) => rec(key)?.n || '', older: (key) => (rec(key)?.nt || 0) < (AGAIN[key] || 0), song: (t, f) => player(`audio/${f}`, t, '', t, true), hush: () => { au.pause(); stop(); },
  sound: (t, name) => { let next = null; return player(async () => { next ??= inTurn((await soundRows()).filter((x) => x.group === 'new' && x.file.replace(/^.*\/|-\d+\.mp3$/g, '') === name).map((x) => x.file)); return next(); }, t, '', t); } });
function openShip(key) { { const [f0, set, k] = key.split('-'), here = (g) => shelf(g).findIndex((q) => q.home === f0 && q.set === set && q.key === k), f = [f0, 'old', ...FLEETS.map(([id]) => id.slice(3))].find((g) => here(g) >= 0); if (!f) return; const i = here(f), it = shelf(f)[i], struct = it.sec === 'struct'; Object.assign(S, { size: { ...S.size, [it.sec]: it.size }, type: { ...S.type, [it.sec]: '' }, f: `f2-${f}`, kind: struct ? 'struct' : 'ship', view: 'one', lang: 'N', n: String(i + 1) }); proposed = true; tab(struct ? 'structures' : 'ships'); rebuild(); } }
// the search: by the name of today or the one before
{ const box = $('#find'), hits = $('#hits'), FACTION = Object.fromEntries(FLEETS.map(([id, n]) => [id.slice(3), n])); let all = null, films = null;
  const place = (q) => { if (q.kind === 'film') return GROUPS[tabOfFilm(q.key)] || 'Films'; if (q.kind === 'song') return 'Music'; const [f, set, key] = q.key.split('-'), at = [f, 'old', 'spc', 'exu', 'jsn', 'nmb', 'uic', 'gfd', 'mma'].find((g) => shelf(g).some((x) => x.home === f && x.set === set && x.key === key)), it = at && shelf(at).find((x) => x.home === f && x.set === set && x.key === key); return it ? `${FACTION[at] || 'Archive'}, ${it.size}` : ''; };
  const go1 = (q) => { hits.hidden = true; box.value = ''; if (q.kind === 'ship') openShip(q.key); else if (q.kind === 'song') { tab('music'); const h = $$('#cues h3').find((x) => x.textContent === q.name); if (h) { h.closest('details').open = true; h.scrollIntoView({ block: 'center' }); } } else tab(tabOfFilm(q.key), q.key); };
  const show1 = () => { const l = find(all || findList(films || {}, songsWere), box.value); hits.replaceChildren(...(l.length ? l.map((q) => el('button', { onclick: () => go1(q) }, el('b', { textContent: q.name }), q.was ? el('span', { textContent: `before: ${q.was}` }) : null, el('small', { textContent: place(q) }))) : box.value.trim().length > 1 ? [el('p', { textContent: 'Nothing has this name.' })] : [])); hits.hidden = !hits.childElementCount; };
  box.addEventListener('focus', async () => { if (films) return; films = {}; films = await formerFilms().catch(() => ({})); all = findList(films, songsWere); if (box.value) show1(); }); box.addEventListener('input', show1); box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { box.value = ''; hits.hidden = true; } else if (e.key === 'Enter') $('button', hits)?.click(); }); addEventListener('pointerdown', (e) => { if (!e.target.closest('#search')) hits.hidden = true; }); }
for (const b of $$('#views button')) b.onclick = () => go({ view: b.dataset.view }); for (const b of $$('#tabs button')) { b.onclick = () => tab(b.dataset.tab); }
addEventListener('hashchange', () => { const t = location.hash.slice(1); if (TABS.includes(t)) tab(t); });
const ptr = new Map(); let moved = 0;
const cellAt = (e) => { const b = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - b.left) / b.width * wide()), y = Math.floor((e.clientY - b.top) / b.height * rows()); return cells().findIndex((q) => q.x === x && q.y === y); };
canvas.addEventListener('pointerdown', (e) => { hover = cellAt(e); ptr.set(e.pointerId, e); moved = 0; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (!e.buttons) ptr.delete(e.pointerId); const p = ptr.get(e.pointerId); if (!p) { hover = cellAt(e); return; } const dx = e.clientX - p.clientX, dy = e.clientY - p.clientY; moved += Math.abs(dx) + Math.abs(dy); ptr.set(e.pointerId, e); orbit.turn = false; orbit.yaw -= dx * .006; orbit.pit = Math.max(-1.35, Math.min(1.35, orbit.pit + dy * .005)); touch(); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { ptr.delete(e.pointerId); if (n !== 'pointerup' || moved >= 5) return; if (S.tab === 'hulls') { hullPage?.hit(e); return; } /* no shot and no cell here */ const q = S.view === 'nine' && cells()[hover]; if (q) go({ view: 'one', lang: q.id, n: q.n }); else if (S.view === 'one') (S.own ? ownShot : aimAt)(e); });
canvas.addEventListener('lostpointercapture', (e) => { ptr.delete(e.pointerId); });
canvas.addEventListener('pointerleave', () => { hover = null; });
canvas.addEventListener('wheel', (e) => { if (S.view === 'nine' && S.tab !== 'hulls') return; e.preventDefault(); orbit.zoom = Math.max(colony() ? .05 : .16, Math.min(3, orbit.zoom * Math.exp(e.deltaY * .0011))); touch(); }, { passive: false });
addEventListener('keydown', (e) => { if (!hulls() || /TEXTAREA|INPUT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.target === canvas && S.view !== 'nine') { const k = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key], z = { '+': .88, '=': .88, '-': 1.14 }[e.key]; if (k || z) { e.preventDefault(); orbit.turn = false; if (k) { orbit.yaw += k[0]; orbit.pit = Math.max(-1.35, Math.min(1.35, orbit.pit + k[1])); } if (z) orbit.zoom = Math.max(colony() ? .05 : .16, Math.min(3, orbit.zoom * z)); touch(); return; } }
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && S.view !== 'nine') { const all = STEPS(), i = all.findIndex((q) => q.lang === S.lang && (!q.n || q.n === S.n)); go(all[(i + d + all.length) % all.length]); } if (e.key === 'Escape' && S.view !== 'nine' && !alone()) go({ view: 'nine' }); const r = { y: 'y', m: 'm', n: 'n' }[e.key], q = '123'.includes(e.key) && e.key; if ((r || q) && S.view === 'one') save(shipKey(S.f, S.lang, S.kind === 'port' ? `port${S.n}` : K3()), r ? { r } : { q }); });

// ---------- audio
const au = $('#au'); let on = null, skipBar = null, wantSeek = null, srcReady = false, dragging = false; const stop = () => { if (on) { on.setAttribute('aria-pressed', 'false'); $('i', on).style.width = 0; } if (skipBar) skipBar.value = 0; on = null; skipBar = null; wantSeek = null; srcReady = false; };
const cut = (file) => { let u; return async () => (u ??= URL.createObjectURL(new Blob([await bytes(file)], { type: 'audio/mpeg' }))); }; // one version as an address for the player
const inTurn = (l) => { const c = l.map(cut); let i = 0; return () => c[i++ % c.length](); }; // several versions of one sound: each press plays the next one
const trackCache = new Map(), trackBusy = new Map(), trackSrc = (url) => () => { if (trackCache.has(url)) { const u = trackCache.get(url); trackCache.delete(url); trackCache.set(url, u); return Promise.resolve(u); } if (trackBusy.has(url)) return trackBusy.get(url); const p = fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject())).then((blob) => { if (trackCache.has(url)) return trackCache.get(url); const u = URL.createObjectURL(blob); trackCache.set(url, u); if (trackCache.size > 6) { const old = trackCache.keys().next().value; URL.revokeObjectURL(trackCache.get(old)); trackCache.delete(old); } return u; }).catch(() => url).finally(() => trackBusy.delete(url)); trackBusy.set(url, p); return p; };
function player(file, label, right, name, withSkip = false) {
  const b = el('button', { className: 'play', attr: { 'aria-pressed': 'false', 'aria-label': `Play ${name}` } }, el('span', { textContent: label }), right ? el('span', { textContent: right }) : null, el('i'));
  const bar = withSkip ? el('input', { type: 'range', className: 'skip', min: 0, max: 1000, value: 0, attr: { 'aria-label': `Skip in ${name}` } }) : null;
  const load = withSkip && typeof file === 'string' ? trackSrc(file) : file;
  const start = (frac = null) => { au.pause(); stop(); on = b; skipBar = bar; wantSeek = frac; b.setAttribute('aria-pressed', 'true'); Promise.resolve(load.call ? load() : load).then((src) => { if (on !== b) return null; srcReady = false; au.src = src; return au.play(); }).catch((e) => { if (e.name !== 'AbortError') { stop(); status('That sound did not load. Reload the page and try again.'); } }); };
  b.onclick = () => { if (on === b) { au.pause(); stop(); return; } start(); };
  if (bar) {
    bar.onpointerdown = () => { dragging = true; }; bar.onpointerup = bar.onpointercancel = bar.onchange = () => { dragging = false; };
    bar.oninput = () => { const f = +bar.value / 1000; if (on !== b) { start(f); return; } if (srcReady && Number.isFinite(au.duration) && au.duration > 0) { au.currentTime = f * au.duration; $('i', b).style.width = `${f * 100}%`; } else wantSeek = f; };
    return el('div', { className: 'track' }, b, bar);
  }
  return b;
}
au.addEventListener('loadedmetadata', () => { if (!on) return; srcReady = true; if (wantSeek != null && Number.isFinite(au.duration) && au.duration > 0) { au.currentTime = wantSeek * au.duration; $('i', on).style.width = `${wantSeek * 100}%`; if (skipBar && !dragging) skipBar.value = Math.round(wantSeek * 1000); wantSeek = null; } });
au.addEventListener('timeupdate', () => { if (!on || !srcReady) return; const p = au.currentTime / (au.duration || 1); $('i', on).style.width = `${p * 100}%`; if (skipBar && !dragging) skipBar.value = Math.round(p * 1000); }); au.addEventListener('ended', stop);
const secs = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
// form: 'full' is a complete track, without it the piece is a sketch. version 2 was made after the notes on version 1, which stays beside it
function piece(m, title, label, d) { const n = m.version > 1 && !m.part ? ` ${m.version}` : '', key = `music-${m.cue}-${d}${m.version > 1 ? `-${m.version}` : ''}`; return el('div', { className: 'piece' }, player(`audio/${m.file}`, label + n, secs(m.seconds), `${title}, ${label}${n}`, true), el('p', { textContent: `${SONGS[m.file]?.[1] || SONGS[m.cue]?.[1] || m.idea} ${m.bpm} beats per minute.` }), rate(key, `${title}, ${label}${n}`), noteBox(key, 'Note')); }
const songsWere = {}; fetch('audio/music.json').then((r) => r.json()).then((M) => { const row = ([id, was, sub]) => { const title = SONGS[id]?.[0] || was; songsWere[id] = was; return el('div', { className: 'cue' }, el('div', {}, el('h3', { textContent: title }), title.toLowerCase() !== was.toLowerCase() ? el('p', { className: 'before', textContent: `before: ${was}` }) : null, el('p', { textContent: sub })), ...(M.some((x) => x.cue === id && x.form !== 'full') ? DIRECTIONS : []).map(([d, dn]) => { return el('div', { className: 'pieces' }, ...M.filter((x) => x.cue === id && x.form !== 'full' && DIR_SLUG[x.direction] === d && !OUT.has(`music-${id}-${d}${x.version > 1 ? `-${x.version}` : ''}`)).map((m) => piece(m, title, dn, d))); }), ...M.filter((x) => x.cue === id && x.form === 'full').map((m) => el('div', { className: 'whole' }, piece(m, title, SONGS[m.file]?.[0] || m.part || 'Full track', 'full')))); }; $('#cues').replaceChildren(...musicShelves(M, CUES).map((q) => el('details', { open: !!q.open }, el('summary', {}, el('h2', { textContent: `${q.head} (${q.cues.length})` })), el('p', { textContent: q.text }), ...q.cues.map(row)))); paint(); noteSync(); }).catch(() => { $('#cues').textContent = 'The music is not on this page yet.'; });
function soundList() {
  return soundRows().then((X) => {
    const first = !$('#fx details'), open = new Set($$('#fx details[open]').map((d) => d.dataset.head)), takes = (r, l) => el('div', { className: 'takes' }, ...(l.length ? l.map(([n, f]) => player(inTurn(f), n, '', `${r.name}, ${n}`)) : [el('span', { textContent: 'No older sound' })]));
    $('#fx').replaceChildren(...soundTable(X, S.inside, NOW).map((q) => el('details', { open: first ? q.open : open.has(q.head), attr: { 'data-head': q.head } }, el('summary', {}, el('h2', { textContent: `${q.head} (${q.rows.length})` })), q.note ? el('p', { textContent: q.note }) : null, ...q.rows.map((r) => el('div', { className: r.old ? 'fx' : 'fx new' }, el('div', {}, el('h3', { textContent: r.name }), el('p', { textContent: r.idea })), takes(r, r.now), r.old ? takes(r, r.old) : null, rate(r.key, r.name))))));
    for (const b of $$('#ears button')) b.setAttribute('aria-pressed', !!S.inside === (b.dataset.in === '1')); paint();
  }).catch(() => { $('#fx').textContent = 'The sounds are not on this page yet.'; });
}
for (const b of $$('#ears button')) b.onclick = () => { S.inside = b.dataset.in === '1'; au.pause(); stop(); keep(); soundList(); };
soundList();

// The screen's own rate, from about 12 empty frames before the first ship is built
if (!dead && !document.hidden) await new Promise((r) => { const g = []; let l = 0, over = false; setTimeout(() => { over = true; r(); }, 700); const f = (t) => { if (over) return; if (l) g.push(t - l); l = t; if (g.length < 12) requestAnimationFrame(f); else { Q.refresh = Math.max(4, Math.min(34, g.sort((x, y) => x - y)[3])); settle(); r(); } }; requestAnimationFrame(f); });
lamp(); new ResizeObserver(size).observe(stage); tab([location.hash.slice(1), S.tab].find((t) => TABS.includes(t)) || 'ships'); paint(); if (!dead) requestAnimationFrame(frame);
window.wl = { lamp, get hulls() { return hullPage; }, show, R, scene, cam, composer, bloom, size, get shown() { return shown; }, S, go, orbit, Q, pace, settle, picks };
