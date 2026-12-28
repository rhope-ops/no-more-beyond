// Two hex maps of one place, to choose between: 1 a hybrid of the views 2, 3, 7 and 9 of "Angled hex views", 2 hexes that are huge volumes of space. A preview: the game does not use it yet.
// The world, the ships, the camera and the flight are the same in both. Only the hexes and what they say differ. Rules: hex-maps-law.js. Every number is a sample.
// Tests in a browser use window.maps: { set(map), stop(name), fly([x, y, z]), step(seconds), time, info() }
import { THREE, lens } from './stage.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'; import { Pass } from 'three/addons/postprocessing/Pass.js'; import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'; import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MAPS, BODY, clamp, mix, ease, dist, sag, bent, middle, hexAt, open, border, near, way, onWay, start, flyOn, through, left, hold, guess, km, ground, count } from './hex-maps-law.js';
import { Plane, Strokes, Veils, rgb } from './hex-maps-grid.js';
import { World, ROCK, ICE, BARE } from './hex-maps-world.js';
import { Ships } from './hex-maps-ships.js';
const $ = (q) => document.querySelector(q), canvas = $('#view'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, len3 = (a) => Math.hypot(a[0], a[1], a[2]), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (a) => { const l = len3(a) || 1; return a.map((x) => x / l); };
const C = { you: '#8cc09a', gfd: '#ff8d7d', spc: '#e0a66e', cng: '#cfd8de', xft: '#b184ff' }, AMBER = rgb('#ffc25e'), PALE = rgb('#c9d6de'), VIOLET = rgb('#8f5cff'), WHITE = [1, 1, 1], SKY = rgb('#bcd8f2'), GREEN = rgb(C.you);

// ---------- the picture
const small = innerWidth * innerHeight < 5e5, R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.autoClear = false; R.info.autoReset = false;
const warm = (node, cam, scene) => { const was = R.getRenderTarget(); R.setRenderTarget(film.renderTarget1); const p = R.compileAsync(node, cam, scene); R.setRenderTarget(was); return p.catch((e) => console.warn(e)); }, world = new World(R, small), ships = new Ships(R, world, small, warm), eye = world.cam;
class Both extends Pass { constructor() { super(); this.needsSwap = false; } render(r, write, read) { r.setRenderTarget(read); r.clear(); r.render(world.scene, eye); r.clearDepth(); r.render(ships.scene, ships.cam); } }
const QUALITY = [[1.5, 4, true], [1.25, 4, true], [1, 4, true], [1, 2, false], [.8, 2, false], [.65, 2, false], [.65, 0, false]]; // points for each point of the page at most, samples, glow
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), film = new EffectComposer(R, target), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .6, 1.1); film.addPass(new Both()); film.addPass(bloom); film.addPass(new OutputPass()); lens(R, bloom, { exposure: 1.32, glow: .26, from: 1.05 });
let W = 1, H = 1, level = 2, fresh = true; try { const k = +localStorage.getItem('nmb-hex-level'); if (localStorage.getItem('nmb-hex-level') != null && QUALITY[k]) level = k; } catch { /* a private window */ }
function size() { W = innerWidth; H = innerHeight; const [top, samples, glow] = QUALITY[level], px = Math.min(level < 3 ? Math.max(1, devicePixelRatio || 1) : 1, top) * (level < 3 ? 1 : top); for (const t of [film.renderTarget1, film.renderTarget2]) if (t.samples !== samples) { t.samples = samples; t.dispose(); } bloom.enabled = glow; R.setPixelRatio(px); R.setSize(W, H, false); film.setPixelRatio(px); film.setSize(W, H); eye.aspect = W / H; eye.updateProjectionMatrix(); fresh = true; }
addEventListener('resize', size);

// ---------- the place. Lengths of a group in metres, places on the map in units of 1,000 km
const turnTo = (d, roll = 0) => { const x = new THREE.Vector3(...unit(d)), z = new THREE.Vector3().crossVectors(x, new THREE.Vector3(0, 1, 0)).normalize(), y = new THREE.Vector3().crossVectors(z, x); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), roll)); };
const group = (o) => ships.add({ at: [...o.p], turn: turnTo(o.dir), ...o });
const you = group({ id: 'you', name: 'You', p: [116, 3, 76], dir: [.62, 0, -.78], col: C.you, list: [{ id: ['exu', 'P', 'role3'], at: [0, 0, 0], own: true }, { id: ['exu', 'P', 'role1'], at: [-420, -40, 330] }, { id: ['exu', 'P', 'role1'], at: [-560, 60, -300] }] });
const patrol = group({ id: 'patrol', name: 'Federation patrol', p: [167, 2, -100], dir: [-.55, 0, .83], col: C.gfd, big: 1.15, list: [{ id: ['gfd', 'B', 'ship1'], at: [0, 0, 0], fire: '#ffd9a8' }, { id: ['gfd', 'B', 'ship1'], at: [-420, 30, 380], fire: '#ffd9a8' }, { id: ['gfd', 'B', 'ship1'], at: [-460, -30, -360], fire: '#ffd9a8' }] });
const convoy = group({ id: 'convoy', name: 'Guild convoy', p: [188, -2, 26], dir: [.5, 0, .86], col: C.spc, big: 1.2, list: [{ id: ['spc', 'B', 'ship2'], at: [0, 0, 0] }, { id: ['spc', 'B', 'ship1'], at: [-900, 60, 240] }] });
const star = group({ id: 'star', name: 'The Congress', p: [74, 6, 158], dir: [.5, 0, -.86], col: C.cng, big: 1.15, list: [{ id: ['cng', 'A', 'ship1'], at: [0, 0, 0] }] });
const xeno = group({ id: 'xeno', name: 'Xenoform', p: [136, 9, -62], dir: [.8, .1, .6], col: C.xft, big: 1.9, dead: true, list: [{ id: ['xft', 'A', 'ship2'], at: [0, 0, 0] }] });
const things = ships.groups, rocks = [ROCK], places = [{ name: 'Broken moon', at: ROCK.p, r: ROCK.r }, { name: 'Ice moon', at: ICE.p, r: ICE.r }, { name: 'Small moon', at: BARE.p, r: BARE.r }];
const home = [...xeno.p]; let hop = { from: home, to: home, t0: -99 }, next = 15; // the Xenoform rests, then it is somewhere else

const planes = { fine: new Plane(world.scene, MAPS.fine, { gain: .30, line: 1.1, soft: .05 }), huge: new Plane(world.scene, MAPS.huge, { gain: .62, line: 1.9, soft: .34, col: '#cfe0f4' }) }, strokes = new Strokes(world.scene), veils = new Veils(world.scene);
let map = 'fine', shown = { fine: 1, huge: 0 }, t = 0; const now = () => MAPS[map], wells = { fine: null, huge: null };

// ---------- the eye: it turns round a point, near or far. It moves along one path, so that what it goes to stays in the picture
const VIEW = { fine: { f: [129, 0, -10], D: 196, yaw: .84, pit: .43 }, huge: { f: [84, 0, 0], D: 390, yaw: .66, pit: .47 } }, LOW = 7, BIG = 760;
const cam = { f: [...VIEW.fine.f], D: VIEW.fine.D, yaw: VIEW.fine.yaw, pit: VIEW.fine.pit, on: null, run: null };
const spotOf = (o) => (o.on ? o.on.at : o.f);
function move(goal, s = 1.6) { const g = { f: [...cam.f], on: cam.on, D: cam.D, yaw: cam.yaw, pit: cam.pit, ...goal }; if (!goal.on && goal.f) g.on = null; cam.on = g.on; cam.run = { g, s: calm ? .01 : s, t: 0, off: sub(cam.f, spotOf(g)), D: cam.D, yaw: cam.yaw, pit: cam.pit }; cam.goal = g; }
function eyeStep(dt) {
  const q = cam.run; if (q) { q.t += dt / q.s; const x = q.s < .5 ? 1 - (1 - clamp(q.t)) ** 3 : ease(q.t), at = spotOf(q.g); cam.D = Math.exp(mix(Math.log(q.D), Math.log(q.g.D), x)); cam.yaw = mix(q.yaw, q.g.yaw, x); cam.pit = mix(q.pit, q.g.pit, x); const r = Math.abs(q.D / q.g.D - 1) > .02 ? (cam.D - q.g.D) / (q.D - q.g.D) : 1 - x; cam.f = add(at, q.off, r); if (q.t >= 1) { cam.run = null; cam.f = [...at]; } } else if (cam.on) cam.f = [...cam.on.at];
  const c = Math.cos(cam.pit); eye.position.set(Math.sin(cam.yaw) * c, Math.sin(cam.pit), Math.cos(cam.yaw) * c).multiplyScalar(cam.D); { const s = add(cam.f, eye.position.toArray()), l = len3(s), least_ = BODY.r * 1.07; if (l < least_ && l > 0) eye.position.set(...sub(s.map((x) => x / l * least_), cam.f)); } /* never inside the giant */ eye.up.set(0, 1, 0); eye.lookAt(0, 0, 0); eye.near = Math.max(.02, Math.min(1, cam.D * .02)); /* nearer, and the numbers of the card are too coarse for the worlds; the ships have an eye of their own */ eye.far = 4000; eye.updateProjectionMatrix(); eye.updateMatrixWorld();
}
const v3 = new THREE.Vector3(), at2 = (p) => { v3.set(p[0] - cam.f[0], p[1] - cam.f[1], p[2] - cam.f[2]).project(eye); return [(v3.x + 1) * W / 2, (1 - v3.y) * H / 2, v3.z < 1 && v3.z > -1]; };
const rayAt = (x, y) => { v3.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(eye).sub(eye.position).normalize(); return v3.toArray(); }, seat = () => [cam.f[0] + eye.position.x, cam.f[1] + eye.position.y, cam.f[2] + eye.position.z];
// what lies under the cursor: a group, a world, or a place on the bent plane
function under(x, y, wide = 34) {
  let best = null, d = wide; for (const g of things) { if (!g.node.visible) continue; const [a, b, ok] = at2(g.at), n = Math.hypot(a - x, b - y) - g.px * .4; if (ok && n < d) { d = n; best = g; } } if (best) return { thing: best, p: best.at };
  const o = seat(), r = rayAt(x, y), ball = (c, R0) => { const q = sub(o, c), b = q[0] * r[0] + q[1] * r[1] + q[2] * r[2], h = b * b - (len3(q) ** 2 - R0 * R0); return h > 0 && -b - Math.sqrt(h) > 0 ? -b - Math.sqrt(h) : 1e9; }; let hit = 1e9, ground_ = null; const w = wells[map];
  if (Math.abs(r[1]) > 1e-4) { let k = -o[1] / r[1]; for (let i = 0; i < 14 && k > 0; i++) k = mix(k, (sag(w, o[0] + r[0] * k, o[2] + r[2] * k) - o[1]) / r[1], .6); if (k > 0 && k < 1400) { hit = k; ground_ = add(o, r, k); } }
  let moon = null, dm = 1e9; for (const m of places) { const k = ball(m.at, m.r * 1.05); if (k < dm) { dm = k; moon = m; } } const body = ball([0, 0, 0], BODY.r); if (dm < 1e9 && dm < body) return { place: moon, p: moon.at }; if (body < hit) return { body: true, p: add(o, r, body) }; if (ground_) { const c = hexAt(now(), ground_[0], ground_[2], w); if (open(now(), c)) return { hex: c, p: ground_ }; return { p: ground_ }; } return null;
}
const pointer = { x: 0, y: 0, here: false, hit: null, used: false }; let drag = null, last_ = null, touched = false;
// a hand on the picture turns the eye, also while it is on its way
const turn = (y, p) => { const lim = (x) => clamp(x, -.45, 1.53); if (cam.run) { const q = cam.run; q.yaw += y; q.g.yaw += y; q.pit = lim(q.pit + p); q.g.pit = lim(q.g.pit + p); } cam.yaw += y; cam.pit = lim(cam.pit + p); };
const helped = () => { if (!touched) { touched = true; setTimeout(() => $('#help').classList.add('gone'), 2500); } };
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: 0, pan: e.button !== 0 || e.shiftKey }; pointer.here = true; pointer.x = e.clientX; pointer.y = e.clientY; });
canvas.addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.here = pointer.used = true; if (!drag) return; const x = e.clientX - drag.x, y = e.clientY - drag.y; drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0)); if (drag.far < 5) return; canvas.classList.add('turn'); drag.x = e.clientX; drag.y = e.clientY; if (drag.pan) { cam.run = null; const k = cam.D * 2 * Math.tan(eye.fov * Math.PI / 360) / H, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); if (cam.D > LOW) { cam.on = null; const up = y * k / Math.max(.3, Math.sin(Math.abs(cam.pit))); cam.f = [cam.f[0] - x * k * c - up * s, cam.f[1], cam.f[2] + x * k * s - up * c]; } } else turn(-x / H * 3.4, y / H * 2.6); helped(); });
const drop = (e) => { const d = drag; drag = null; canvas.classList.remove('turn'); if (!d || d.far >= 5 || d.pan || e.type !== 'pointerup') return; const now_ = performance.now(), two = last_ && now_ - last_.t < 450 && Math.hypot(e.clientX - last_.x, e.clientY - last_.y) < 8; helped(); if (two) { undo(last_.was); const h = last_.hit; last_ = null; look(h); return; } const hit = under(e.clientX, e.clientY); last_ = { t: now_, x: e.clientX, y: e.clientY, hit, was: keep() }; if (hit?.thing === you) halt(); else if (hit) go(hit); };
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop); canvas.addEventListener('pointerleave', () => { if (!drag) pointer.here = false; });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); helped(); zoom(e.deltaY * (e.deltaMode === 1 ? 33 : 1) * (e.ctrlKey ? 5 : 1), e.clientX, e.clientY); }, { passive: false });
// how near the eye may come to a thing
const least = (g) => (g.near || 160) * 1.35e-6;
// smart: the point under the cursor stays under the cursor. Between a hex and a ship lies a million times nothing: there the eye goes faster, and only to a ship
function zoom(dy, x, y) {
  const q = cam.run, from = q && q.s <= .5 ? cam.goal : { ...cam, f: [...cam.f], on: cam.D < LOW ? cam.on : null }, D = from.D, near_ = from.on ? least(from.on) * 3 : .01, gap = D < LOW * 2 && D > near_ && (from.on || D > LOW); let k = Math.exp(clamp(dy, -260, 260) * .0032 * (gap && (from.on || dy > 0) ? 4 : 1)), on = from.on, f = on ? [...on.at] : [...from.f];
  const hit = D > LOW ? under(x, y, dy < 0 ? 60 : 1) : null;
  if (dy < 0) {
    if (D > LOW) { on = hit?.thing || null; if (!on && D * k < LOW * 1.6) { let d = Math.min(W, H) * .42; for (const g of things) { const p = at2(g.at), n = Math.hypot(p[0] - x, p[1] - y); if (g.node.visible && p[2] && n < d) { d = n; on = g; } } } const a = on ? on.at : hit?.p || f; f = add(a, sub(f, a), k); }
    k = on ? Math.max(k, least(on) / D) : Math.max(k, Math.min(1, LOW / D)); if (on && D * k < LOW) f = [...on.at]; if (k > .999) return;
  } else { if (on && D * k > LOW * 2) on = null; if (D * k > BIG) k = BIG / D; if (!on && hit?.p && k > 1) { const n = add(hit.p, sub(f, hit.p), k), l = Math.hypot(n[0], n[2]); if (l < 260) f = n; } if (D * k > 240) f = add(f, f, -(1 - 1 / Math.sqrt(k))); }
  const goal = { D: D * k, yaw: from.yaw, pit: from.pit }; if (on && goal.D < LOW * 1.6) goal.on = on; else goal.f = f; if (!goal.on) { const s = [f[0] + Math.sin(goal.yaw) * Math.cos(goal.pit) * goal.D, f[1] + Math.sin(goal.pit) * goal.D, f[2] + Math.cos(goal.yaw) * Math.cos(goal.pit) * goal.D]; if (dy < 0 && len3(s) < BODY.r * 1.08) return; } move(goal, .28);
}
function look(hit) { if (!hit) return; if (hit.thing) move({ on: hit.thing, D: least(hit.thing) * 2.1, pit: Math.min(cam.pit, .32) }, 2.4); else if (hit.place) move({ f: [...hit.place.at], D: hit.place.r * 5 }, 1.8); else if (hit.body) move({ f: [0, 0, 0], D: 260 }, 1.8); else if (hit.hex) { const c = middle(now(), hit.hex, wells[map]); move({ f: [c[0], sag(wells[map], ...c), c[1]], D: Math.max(LOW * 2, now().wide * (map === 'fine' ? 5 : 1.9)) }, 1.6); } }
// the nearest way round to a side
const turned = (y) => cam.yaw + Math.atan2(Math.sin(y - cam.yaw), Math.cos(y - cam.yaw));
const STOPS = { ship: () => move({ on: you, D: least(you) * 1.7, pit: .17, yaw: turned(.62) }, 2.6), hexes: () => move({ ...VIEW[map], yaw: cam.yaw }, 2), xeno: () => move({ f: [xeno.at[0], xeno.at[1] - (map === 'fine' ? 14 : 20), xeno.at[2]], D: map === 'fine' ? 92 : 190, pit: .46, yaw: turned(Math.atan2(xeno.at[0], xeno.at[2]) - .25) }, 2), all: () => move({ f: [0, 0, 0], D: 610, pit: .48, yaw: cam.yaw }, 2) };
for (const b of document.querySelectorAll('[data-stop]')) b.onclick = () => { STOPS[b.dataset.stop](); helped(); };
canvas.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (k) { turn(...k); e.preventDefault(); } else if (e.key === 'Escape') halt(); else if (e.key === '+' || e.key === '=') zoom(-120, W / 2, H / 2); else if (e.key === '-') zoom(120, W / 2, H / 2); });

// ---------- the two maps
const SIZE = { fine: 'A little narrower than the Earth.', huge: 'More than four Earths fit side by side in one.' };
function set(k, quick) {
  if (!MAPS[k]) return; const was = map; map = k; for (const b of document.querySelectorAll('[data-map]')) b.setAttribute('aria-pressed', String(b.dataset.map === k)); $('#size').innerHTML = `<b>One hex: ${km(MAPS[k].wide)} across</b>${SIZE[k]} ${count(MAPS[k]).toLocaleString('en-US')} hexes round this giant.`; if (quick) shown = { fine: +(k === 'fine'), huge: +(k === 'huge') }; else if (was !== k && cam.D > LOW * 2 && !cam.run?.g.on) { const v = VIEW[k]; move({ ...v, yaw: cam.yaw }, 1.6); } fresh = true;
  try { localStorage.setItem('nmb-hex-map', k); } catch { /* a private window */ }
}
for (const b of document.querySelectorAll('[data-map]')) b.onclick = () => set(b.dataset.map);

// ---------- to fly
let plan = null, planKey = '', flight = null;
// where a click would bring the ship: map 1 to the middle of a hex, map 2 to that very place
function goalOf(hit) { if (!hit || hit.body || hit.thing === you) return null; const w = wells[map]; if (hit.thing || hit.place) { const p = hit.p, r = (hit.place?.r || 1.6) + 1.6, d = unit([you.p[0] - p[0], 0, you.p[2] - p[2]]); const q = add(p, d, r + (hit.thing === xeno ? 5 : 0)); return [q[0], 1.5, q[2]]; } if (!hit.hex) return null; if (map === 'fine') { const c = middle(now(), hit.hex, w); return [c[0], 1, c[1]]; } return [hit.p[0], 1, hit.p[2]]; }
const wayTo = (p) => way(you.p, unit(you.dir), p, rocks);
function go(hit) { const p = goalOf(hit); if (!p) return; const from = wayTo(p); if (from.straight < .5) return; flight = start(from, flight ? flight.v : 0); plan = from; fresh = true; }
// a stop: the ship comes to rest on its way
function halt() { if (!flight) return; flight.end = Math.min(flight.end, flight.s + flight.v * flight.v / (2 * flight.a)); plan = null; planKey = ''; fresh = true; }
// a second click takes the first one back
const keep = () => ({ flight: flight && { ...flight }, plan, p: [...you.p], dir: [...you.dir], roll: you.roll }), undo = (s) => { flight = s.flight; plan = s.plan; planKey = ''; you.p = s.p; you.dir = s.dir; you.roll = s.roll; fresh = true; };
const START = [149, 1, -50];

function live(dt) {
  t += dt; // others: a slow round for each
  const round = (g, a, b, s) => { const x = Math.sin(t * s), y = Math.cos(t * s); g.p = [g.start[0] + a * x, g.start[1], g.start[2] + b * (1 - y)]; const d = [a * y, 0, b * x]; g.dir = unit(d); g.turn = turnTo(d); g.burn = .5; }; for (const g of [patrol, convoy, star]) g.start ??= [...g.p]; round(patrol, -6, 5, .05); round(convoy, 5, 6, .04); round(star, 5, -4, .035); star.burn = .3;
  if (t > next && !calm) { const m = MAPS.fine, w = wells.fine, c = hexAt(m, xeno.p[0], xeno.p[2], w), l = guess(m, c, hexAt(m, you.p[0], you.p[2], w)).filter((q) => q.d > 1 && Math.hypot(...middle(m, q.c, w).map((x, i) => x - home[i * 2])) < 34 && Math.hypot(...middle(m, q.c, w)) > 86); const q = l[Math.floor((t * 7.3) % 1 * Math.min(6, l.length))]; if (q) { const p = middle(m, q.c, w); hop = { from: [...xeno.p], to: [p[0], home[1], p[1]], t0: t }; } next = t + 17; }
  { const k = clamp((t - hop.t0) / 1.1), e = k * k * k * (k * (k * 6 - 15) + 10); xeno.p = hop.from.map((x, i) => mix(x, hop.to[i], e)); xeno.p[1] = home[1] + Math.sin(t * .4) * .5; xeno.turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(.35 + Math.sin(t * .13) * .2, t * .05, .85)); if (k < 1) fresh = true; }
  for (const k in MAPS) { const m = MAPS[k].well, b = 1 + .06 * Math.sin(t * .5); wells[k] = { x: xeno.p[0], z: xeno.p[2], deep: m.deep * b, r: m.r, twist: m.twist + .12 * Math.sin(t * .37), pinch: m.pinch }; }
  let fast = 0; if (flight) { const over = flyOn(flight, dt), k = flight.s / flight.W.len, a = onWay(flight.W, k), b = onWay(flight.W, Math.min(1, k + .012)), d = sub(b, a); fast = clamp(flight.v / flight.top); if (len3(d) > 1e-6) { const was = you.dir, to = unit(d), side = was[0] * to[2] - was[2] * to[0]; you.dir = to; you.roll = mix(you.roll, clamp(side * 34, -1.05, 1.05), 1 - Math.exp(-dt * 3)); } you.p = a; you.burn = flight.end - flight.s > flight.v * flight.v / (2 * flight.a) + .5 ? .5 + .5 * fast : .2; if (over) { flight = null; plan = null; you.dir = unit([you.dir[0], 0, you.dir[2]]); } fresh = true; } else { you.roll *= Math.exp(-dt * 2); you.burn = mix(you.burn, .06, 1 - Math.exp(-dt * 2)); }
  you.turn = turnTo(you.dir, you.roll); const w = wells[map]; for (const g of things) { const s = sag(w, g.p[0], g.p[2]) * (g !== xeno ? 1 : map === 'huge' ? .7 : 0); g.low = g.low == null || !dt ? s : mix(g.low, s, 1 - Math.exp(-dt * 6)); g.at = [g.p[0], g.p[1] + g.low, g.p[2]]; } return fast;
}

// ---------- the words over the picture
const marks = []; let used = 0; const box = $('#marks');
let walls = []; const wall = () => { walls = [...document.querySelectorAll('header button,#size,#stops button,#help:not(.gone),#load:not(:empty)')].map((x) => { const r = x.getBoundingClientRect(); return [r.x + r.width / 2, r.y - 2, r.width / 2 + 2, r.height + 4]; }); }; setInterval(wall, 700); // the parts of the page that no word may cover
let asked = []; const RANK = { big: 0, name: 1, wall: 2, 'step note': 2, step: 3 }, mark = (p, html, cls, up = 0, col = '') => { asked.push([p, html, cls, up, col]); };
// the words that matter most come first. What would cover another word goes over it or under it, or is left out
function markAll() {
  const taken = [...walls]; used = 0; asked.sort((a, b) => RANK[a[2]] - RANK[b[2]]);
  for (const [p, html, cls, up, col] of asked) {
    const [x, y0, ok] = at2(p); if (!ok || x < -80 || x > W + 80 || y0 < -40 || y0 > H + 40) continue; const [head, small = ''] = html.split('<small>'), big = cls === 'big', w = Math.max(head.length * (big ? 16 : 7.6), small && (small.length - 8) * 6.6) / 2 + 3, h = (big ? 30 : 19) + (small ? 19 : 0); let y = null;
    for (const d of cls === 'step' ? [0, -20] : [0, -h, h, -h * 2, h * 2]) { const a = y0 + up + d; if (!taken.some((q) => Math.abs(q[0] - x) < q[2] + w && a < q[1] + q[3] && q[1] < a + h)) { y = a; break; } } if (y == null) continue; taken.push([x, y, w, h]);
    let e = marks[used]; if (!e) { e = marks[used] = document.createElement('p'); e.append(e.s = document.createElement('span')); box.append(e); } used++; if (e._h !== html) e.s.innerHTML = e._h = html; if (e._c !== cls) e.className = e._c = cls; if (e._k !== col) e.style.color = e._k = col; const s = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (e._s !== s) e.style.transform = e._s = s; if (e._o) { e._o = false; e.style.display = ''; }
  }
  asked = []; for (let i = used; i < marks.length; i++) if (!marks[i]._o) { marks[i]._o = true; marks[i].style.display = 'none'; }
}
const onPlane = (x, z, up = 0) => [x, sag(wells[map], x, z) + up, z], lift = (p) => [p[0], p[1] + sag(wells[map], p[0], p[2]), p[2]];

// the way of the ship: a white line in space, and a curtain under it that shows how high it is
function drawWay(P, k0, m, w) {
  const l = P.p.map(lift), f = P.p.map((p) => onPlane(p[0], p[2])), n = l.length - 1, i0 = Math.floor(k0 * n), top = P.top[1] > 5; for (let i = i0; i < n; i++) { const a = i === i0 ? lift(onWay(P, k0)) : l[i]; strokes.add(a, l[i + 1], WHITE, .95, 2.6); if (P.p[i][1] > 1.6 || P.p[i + 1][1] > 1.6) { const h = (y) => clamp(y / 9) * .34; veils.quad([l[i], l[i + 1], f[i + 1], f[i]], SKY, [h(P.p[i][1]), h(P.p[i + 1][1]), .02, .02]); strokes.add(f[i], f[i + 1], SKY, .4, 1.2); if (i % 6 === 0) strokes.add(f[i], l[i], SKY, .32, 1); } }
  if (top && k0 < .5) mark(lift(P.top), `+${km(P.top[1])}`, 'step', -26); return f[n];
}
const outline = (m, c, w, col, al, wide, up = 0, n = 4) => { const l = border(m, c, w, n).map(([x, z]) => onPlane(x, z, up)); l.push(l[0]); strokes.line(l, col, al, wide); return l; };
// a hex as a volume: walls of light over and under the plane
function volume_(m, c, w, col, al, tall, veil = .3) { const l = border(m, c, w, 8).map(([x, z]) => [onPlane(x, z, tall), onPlane(x, z), onPlane(x, z, -tall)]), n = l.length; for (let i = 0; i < n; i++) { const a = l[i], b = l[(i + 1) % n]; veils.quad([a[0], b[0], b[1], a[1]], col, [0, 0, al * veil, al * veil]); veils.quad([a[1], b[1], b[2], a[2]], col, [al * veil, al * veil, 0, 0]); strokes.add(a[1], b[1], col, al, 2.4); strokes.add(a[0], b[0], col, al * .32, 1.2); strokes.add(a[2], b[2], col, al * .22, 1); if (i % 8 === 0) { strokes.add(a[0], a[1], col, al * .7, 1.6); strokes.add(a[1], a[2], col, al * .5, 1.6); } } }
const holds = (m, c, w) => { const l = []; for (const g of things) if (!dist(hexAt(m, g.p[0], g.p[2], w), c)) l.push(g === you ? 'your ships' : g.name); for (const q of places) if (!dist(hexAt(m, q.at[0], q.at[2], w), c)) l.push(q.name); return l; };

let painted = -1;
function paint() { // the hexes that carry a colour. Only when something changed
  const m = now(), w = wells[map], P = planes[map]; P.clear(); const here = hexAt(m, you.p[0], you.p[2], w), end = plan ? plan.p.at(-1) : you.p, e2 = hexAt(m, end[0], end[2], w); you.cell = here;
  if (map === 'fine') {
    const x = hexAt(m, xeno.p[0], xeno.p[2], w), l = guess(m, x, e2, w), top = l[0].w; for (const q of l) { const k = q.w / top; if (k > .10) P.set(q.c, VIOLET, .08 + k * .42, 10 + Math.ceil(k * 3), .10); } you.best = l[0]; you.share = l.reduce((n, q) => n + (dist(q.c, l[0].c) <= 1 ? q.w : 0), 0);
    const a = plan ? sub(plan.p.at(-1), plan.p.at(-4)) : you.dir, dir = Math.atan2(a[2], a[0]); you.odds = 0; const foe = hexAt(m, patrol.p[0], patrol.p[2], w);
    for (const c of near(e2, m.reach)) { if (!open(m, c)) continue; const q = hold(m, end, dir, c, w); if (q.odds && (q.ahead || !P.has(c))) P.set(c, q.ahead ? AMBER : PALE, q.ahead ? .10 + q.odds * .30 : .09, q.ahead ? 2 : 3, .05); if (!dist(c, foe)) you.odds = q.odds; }
  } else { for (const g of things) if (g !== you) P.set(hexAt(m, g.p[0], g.p[2], w), rgb(g.col), g === xeno ? .16 : .07, 7 + things.indexOf(g), .1); if (cam.D > LOW * .5 && !dist(here, hexAt(m, xeno.p[0], xeno.p[2], w))) P.set(here, VIOLET, .16, 5, .1); else if (cam.D > LOW * .5) P.set(here, GREEN, .07, 5, .1); const c = pointer.hit?.hex; if (c && dist(c, here) && !P.has(c)) P.set(c, SKY, .07, 6, .1); }
  P.send();
}
function draw() {
  const m = now(), w = wells[map], f = cam.f, close = 1 - ease((cam.D - .5) / 6), wide = ease((cam.D - LOW) / 14); strokes.begin(f); veils.begin(f);
  const k0 = flight ? flight.s / flight.W.len : 0;
  if (wide > .01 || flight) { if (plan) { const end = drawWay(plan, k0, m, w), e2 = plan.p.at(-1); if (map === 'fine') { outline(m, hexAt(m, e2[0], e2[2], w), w, WHITE, .95, 2.6); let said = false; const l = left(m, plan, w), n = l.length - 1, each = Math.max(1, Math.ceil(n / 9)); if (!flight && cam.D < 420) l.forEach((q, i) => { if (!i || (i % each && i < n - 4) || !q.n) return; const p = onWay(plan, (q.k + (l[i + 1]?.k ?? 1)) / 2); const note = i && l[i - 1].n === q.n && !said; if (note) said = true; mark(onPlane(p[0], p[2]), note ? `${q.n}<small>bent space: the count stops</small>` : String(q.n), note ? 'step note' : 'step', note ? 14 : 5); }); } else { const c = 7, s = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; s.push(add(end, [Math.cos(a) * c * .45, 0, Math.sin(a) * c * .45])); } strokes.line(s, WHITE, .9, 2.4); } } }
  if (map === 'huge') { const hit = pointer.hit?.hex; volume_(m, you.cell || [0, 0], w, GREEN, mix(.62, .8, close), 15, mix(.3, .02, close)); if (hit && you.cell && dist(hit, you.cell) && close < .5) volume_(m, hit, w, SKY, .8, 15);
    for (const q of corners(m)) { const [x, z] = q.at || q.p; strokes.add(onPlane(x, z, 7), onPlane(x, z, -7), SKY, .34 * (1 - close), 1.2); } if (close > .5) near(you.cell, 1).forEach((c) => { if (!dist(c, you.cell)) return; const a = middle(m, you.cell, w), b = middle(m, c, w), p = [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2]; mark(onPlane(p[0], p[2], 2), `${open(m, c) ? ground(m, c) : 'The giant'}<small>${km(Math.hypot(p[0] - you.p[0], p[2] - you.p[2]))}</small>`, 'wall', -20); }); }
  // from each ship a line down to its place on the plane
  for (const g of things) { if (!g.node.visible || cam.D < LOW && g.L < 5) continue; const foot = onPlane(g.p[0], g.p[2]), col = rgb(g.col), h = g.at[1] - foot[1], s = .55 * (map === 'fine' ? 1 : 1.6), al = 1 - close; if (Math.abs(h) > .8) strokes.add(g.at, foot, col, .6 * al, 1.4); const l = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2; l.push([foot[0] + Math.cos(a) * s, foot[1], foot[2] + Math.sin(a) * s]); } strokes.line(l, col, .7 * al, 1.6); }
  strokes.end(W, H); veils.end();
  for (const g of things) { if (!g.node.visible || (cam.D < LOW && g.L < 5)) continue; const d = len3(sub(g.at, you.at)), txt = close > .5 && g !== you ? `${g.name}<small>${km(d)}</small>` : g.name; mark(g === xeno && map === 'huge' && close < .5 ? onPlane(g.p[0], g.p[2]) : g.at, txt, 'name', g === xeno && map === 'huge' && close < .5 ? 8 : g.px * (g === xeno ? .5 : .36) + 8, g === you ? '#c4ecc9' : g === xeno ? '#eadfff' : g === patrol ? '#ffc4ad' : ''); }
  if (close < .5 && cam.D < 420) { const q = [ROCK.p[0], sag(w, ROCK.p[0], ROCK.p[2]) * 0 + ROCK.p[1], ROCK.p[2]]; if (!world.behind(ROCK.p, f)) mark(add(q, [0, -ROCK.r * .8, 0]), 'Broken moon', 'name', 6); }
  if (map === 'fine' && close < .5) { if (cam.D < 330) { mark(patrol.at, you.odds ? `${Math.round(you.odds * 100)}%<small>to catch them</small>` : 'Out of reach', you.odds ? 'big' : 'name', -patrol.px * .34 - (you.odds ? 58 : 26), you.odds ? '#ffd58a' : ''); if (you.best) { const c = middle(m, you.best.c, w); mark(onPlane(c[0], c[1]), `${Math.round(you.share * 100)}%<small>best guess for its next place</small>`, 'big', -22, '#eadfff'); } } }
  markAll();
}
// every corner of the huge hexes one time, bent with the grid
let cornersOf = null; function corners(m) { if (!cornersOf) { const s = new Map(); for (const c of near([0, 0], m.n)) if (open(m, c)) for (const p of border(m, c, null, 1)) s.set(p.map((x) => x.toFixed(2)).join(), { p }); cornersOf = [...s.values()]; } const w = wells.huge; for (const q of cornersOf) q.at = bentAt(w, q.p); return cornersOf; }
const bentAt = (w, p) => { const d = Math.hypot(p[0] - w.x, p[1] - w.z); return d > w.r * 5 ? p : bent(w, p[0], p[1]); };

const tip = $('#tip'); let tipText = '';
function hover() {
  if (cam.D > LOW && (drag || cam.run)) return; const hit = pointer.here && cam.D > LOW ? under(pointer.x, pointer.y) : null, m = now(), w = wells[map], key = hit?.hex ? hit.hex.join() : hit?.thing?.id || hit?.place?.name || '', old = pointer.hit?.hex?.join() || ''; pointer.hit = hit; if (key !== old) fresh = true;
  if (!flight) { const p = hit ? goalOf(hit) : pointer.used ? null : START; const k = p ? `${p.map((x) => x.toFixed(map === 'fine' ? 1 : 2)).join()}/${map}` : ''; if (k !== planKey || (p && !plan)) { planKey = k; plan = p && Math.hypot(p[0] - you.p[0], p[2] - you.p[2]) > 2 ? wayTo(p) : null; fresh = true; } }
  let html = ''; if (hit?.hex && map === 'huge') { const l = holds(m, hit.hex, w); html = `<b>${ground(m, hit.hex)}</b>${l.length ? l.join(', ').replace(/^./, (c) => c.toUpperCase()) : 'Nothing that you see'}`; } if (html !== tipText) { tipText = html; tip.innerHTML = html; tip.hidden = !html; } if (html) tip.style.transform = `translate(${Math.min(W - 270, pointer.x + 18)}px,${Math.min(H - 80, pointer.y + 18)}px)`;
}

// ---------- each picture
const stat = { ms: [], at: 0, up: 0, cpu: 0, best: 99, top: 0 }; // top: the best level that this card can draw in time
 let last = 0, held = new URLSearchParams(location.search).has('hold');
function step(dt) {
  const fast = live(dt); eyeStep(dt); hover(); for (const k in shown) { shown[k] = clamp(shown[k] + (k === map ? 1 : -1) * dt * 2.6); planes[k].place(cam.f, wells[k]); planes[k].show(ease(shown[k]), mix(.05, 1, ease((cam.D - 1) / 30))); } if (fresh || Math.floor(t * 4) !== painted) { painted = Math.floor(t * 4); fresh = false; paint(); }
  world.at(cam.f, t); ships.size = mix(.74, 1, ease(shown.huge)); ships.place(eye, cam.f, cam.D, H, t, (p) => world.behind(p, cam.f)); const ring = Math.hypot(you.p[0], you.p[2]); ships.drift(cam.on, cam.on && ring > BODY.ring[0] && ring < BODY.ring[1] + 6 && cam.on !== xeno, new THREE.Vector3(...you.dir).multiplyScalar(cam.on === you ? dt * (30 + 2600 * fast) : dt * 30)); ships.fill.position.set(-cam.f[0], -cam.f[1] - 20, -cam.f[2]).normalize(); draw();
}
function frame(ts) {
  requestAnimationFrame(frame); const raw = last ? ts - last : 16; last = ts; if (made < 1) { made = world.make(raw); tell(); if (made === 1) warm(world.scene, eye).then(() => { world.done = true; tell(); }); return; } if (held || !world.done) return; const a = performance.now(); step(Math.min(.05, raw / 1000)); R.info.reset(); film.render(); stat.cpu = mix(stat.cpu, performance.now() - a, .05);
  // a slow computer gets fewer points, and gets them back when it has time
  if (raw < 2500 && !document.hidden && ready) { stat.ms.push(raw); if (stat.ms.length >= (raw > 45 ? 8 : 50)) { const s = [...stat.ms].sort((x, y) => x - y), mid = s[s.length >> 1]; stat.ms.length = 0; stat.mid = mid; stat.best = Math.min(stat.best, Math.max(6, mid)); const set_ = (k) => { level = clamp(k, 0, QUALITY.length - 1); stat.up = ts + 15000; stat.ms.length = 0; size(); try { localStorage.setItem('nmb-hex-level', level); } catch { /* a private window */ } }; if (mid > 21 && level < QUALITY.length - 1) { stat.top = Math.max(stat.top, level + 1); set_(level + (mid > 45 ? 2 : 1)); } else if (mid < Math.max(18, stat.best * 1.15) && level > stat.top && ts > stat.up) set_(level - 1); } }
}
let ready = false, made = 0, here = 0; const tell = (s) => { $('#load').textContent = s ?? (made < 1 ? `The sky: ${Math.round(made * 100)}%` : here < things.length ? `Ships: ${here} of ${things.length}` : ''); };
canvas.addEventListener('webglcontextlost', () => { held = true; tell('The graphics card stopped the picture. Load the page again.'); });
try { const k = localStorage.getItem('nmb-hex-map'); set(MAPS[k] ? k : 'fine', true); } catch { set('fine', true); } Object.assign(cam, structuredClone(VIEW[map])); size(); live(0); requestAnimationFrame(frame);
window.maps = { set, stop: (k) => STOPS[k](), fly: (p) => { flight = start(wayTo(p)); plan = flight.W; }, step: (s) => { for (let i = 0; i < Math.ceil(s * 30); i++) step(1 / 30); film.render(); }, hold: (v) => { held = v; }, point: (x, y) => { pointer.x = x; pointer.y = y; pointer.here = true; }, cam, move, things, zoom, marks, parts: { world, ships, planes, strokes, veils, eye }, under, at2, info: () => ({ made, level, mid: stat.mid, cpu: stat.cpu, calls: R.info.render.calls, tris: R.info.render.triangles, D: cam.D, map, ready: ready && !!world.done }) };
try { for (const g of [you, xeno, patrol, convoy, star]) { await ships.load(g); here++; fresh = true; tell(); } } catch (e) { console.error(e); tell('Some ships did not load. The maps still work.'); } ready = true;
