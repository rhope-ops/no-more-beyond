// The page of the click test: the ring of the fight (lock-hud.js), its sounds (lock-ears.js), and nothing else. The rules are in click-rules.js
import { Test } from './click-rules.js'; import { Hud } from './lock-hud.js'; import { Ears, WAYS } from './lock-ears.js';
const $ = (id) => document.getElementById(id), cv = $('c'), g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)').matches, KEPT = 'nmb-click-last', S = window.clicks = { test: new Test(), row: null, state: 'start', since: performance.now(), last: 0, hud: new Hud(), ears: new Ears(), frames: [], stops: 0, saved: null };
// ---------- the sounds of a chain in the fight, without the music. The ears believe that a Union cruiser fires at a Congress ship
const E = S.ears; E.tune = () => {}; E.f = { me: { model: 'exuPship2', kind: 'cruiser', len: 602 }, s: [null, { k: 1, model: 'cngPship1', kind: 'escort', full: 60 }], foes: [], big: 1, frozen: true, rate: 1 }; const FILES = ['opens-1', 'slip-1', 'strain-1', 'piece-1', ...[1, 2, 3, 4, 5, 6].map((i) => `lock-${i}`), ...[1, 2, 3].flatMap((i) => [`hull-cng-${i}`, `piece-${i}`]), ...[...WAYS.light, ...WAYS.beam, ...WAYS.missile].flatMap((n) => [1, 2, 3].map((i) => `${n}-${i}`))];
function wake() { E.wake(); if (S.loads || !E.c) return; S.loads = true; (async () => { const has = await E.book; for (const f of new Set(FILES)) { const [, n, i] = /^(.*)-(\d)$/.exec(f); if (!Object.keys(has || {}).length || has[n]?.[i - 1] != null) await E.load(f); } })(); }
function heard(n) { try { E.hear({ ...n, k: 1 }); if (E.steel) { const db = Math.min(6, 1.2 * n.hits); E.steel.g.gain.setTargetAtTime(10 ** ((E.steel.db + db - E.steel.have) / 20), E.c.currentTime, .05); } } catch { /* the test goes on without a sound */ } }
function load(on) { try { if (on) { E.hear({ kind: 'chain', k: 1 }); E.steel ??= E.play('strain', { front: true, loop: true, db: 0 }); } else if (E.steel) { E.end(E.steel, .15); E.steel = null; } } catch { E.steel = null; } }
// ---------- what the page says
const LAST = () => S.test.parts.length - S.test.i, tell = (name, says, far = '') => { $('name').textContent = name; $('says').textContent = says; $('far').textContent = far; }, state = (s) => { S.state = s; S.since = performance.now(); document.body.classList.toggle('live', s === 'play'); };
function ready() {
  const T = S.test, q = T.spec; S.row = null; $('go').replaceChildren(); if (!q) return void finish(); if (q.whole) { const n = T.i - T.first + 1; tell(`Chain ${n} of ${T.parts.length - T.first}`, n === 1 ? 'Now whole chains, up to nine hits each. Two misses in a row end one. After six hits, a single miss does.' : 'Nine hits is a full chain.', 'Click to start'); } else tell(q.name, q.says, 'Click to start'); state('ready');
}
function begin() { const T = S.test; S.row = T.row(); S.hud.pulse = []; S.last = performance.now(); S.frames.push(0); tell('', ''); state('play'); load(true); }
function news() {
  const q = S.row; for (const n of q.news.splice(0)) { heard(n); S.hud.pulse.push({ age: 0, hit: n.kind === 'strike', last: n.last }); } if (!q.over || S.state !== 'play') return; load(false); S.test.done(q); keep(); state('after');
}
const WORDS = ['Too easy', 'Right', 'Too hard'];
function ask() { const q = S.row; tell(`${q.c.hits} of 9`, 'How was that one?'); state('ask'); $('go').replaceChildren(...WORDS.map((w, i) => { const b = document.createElement('button'), k = document.createElement('i'); b.className = 'same'; /* the cursor often rests on the middle one, and that must not look like a choice */ b.textContent = w; k.textContent = i + 1; b.append(k); b.disabled = true; b.onclick = () => answer(i); return b; })); setTimeout(() => { for (const b of $('go').children) b.disabled = false; }, 450); /* the last quick clicks must not answer */ }
function answer(i) { if (S.state !== 'ask' || performance.now() - S.since < 440) return; S.test.call(WORDS[i].toLowerCase()); keep(); ready(); }
function stop() { if (S.state !== 'play') return; load(false); S.stops++; S.test.again(); ready(); $('far').textContent = 'Stopped. Click to play this part again'; }
// ---------- saving: one entry for each run, written again after each part. One write at a time
const id = `run-${Date.now().toString(36)}`, db = (async () => { try { return await window.claude?.use?.('db') || null; } catch { return null; } })(), fps = () => { const l = S.frames.filter((x) => x > 0).sort((a, b) => a - b); return l.length ? Math.round(1000 / l[l.length >> 1]) : null; };
const data = () => S.test.data({ when: new Date().toISOString(), done: !S.test.spec, fps: fps(), stops: S.stops }); let busy = false, again = false;
async function keep() {
  try { localStorage.setItem(KEPT, JSON.stringify({ words: S.test.words(), data: data() })); } catch { /* not kept here */ } if (S.test.i < 2) return; if (busy) { again = true; return; } busy = true; do { again = false; try { const d = await db; if (!d) { S.saved = false; break; } await d.doc(`runs/${id}`).set(data()); S.saved = true; } catch { S.saved = false; } } while (again); busy = false; note();
}
const note = () => { const n = $('kept'); if (n) n.textContent = S.saved ? 'Saved. Claude can read it, so there\'s nothing to send.' : S.saved === false ? 'This couldn\'t be saved. Copy it and paste it into the chat.' : 'Saving'; };
function finish(old = null) {
  state('end'); $('top').hidden = $('go').hidden = true; const box = $('end'), words = old?.words || S.test.words(), all = old?.data || data(), text = `${words.map(([a, b]) => `${a}: ${b}`).join('\n')}\n\n${JSON.stringify(all)}`, el = (t, s, ...l) => { const e = document.createElement(t); if (s) e.textContent = s; e.append(...l); return e; };
  const copy = el('button', 'Copy the numbers'), more = el('button', 'Play it again'), kept = el('span'), acts = el('div', '', copy, more, kept), pre = el('pre', text), full = el('details', '', el('summary', 'All numbers'), pre); copy.className = 'main'; acts.className = 'acts'; kept.id = 'kept'; more.onclick = () => location.reload(); copy.onclick = async () => { try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; } catch { full.open = true; const q = getSelection(); q.selectAllChildren(pre); copy.textContent = 'Marked, press Ctrl C'; } setTimeout(() => { copy.textContent = 'Copy the numbers'; }, 2500); };
  box.replaceChildren(el('h1', old ? 'Your last run' : 'That\'s your hand'), el('dl', '', ...words.flatMap(([a, b]) => [el('dt', a), el('dd', b)])), acts, full); box.hidden = false; if (old) kept.remove(); else note();
}
// ---------- the picture: the ring in the middle, a little lower than the words
function draw(dt) {
  const W = cv.clientWidth, H = cv.clientHeight, D = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) { cv.width = Math.round(W * D); cv.height = Math.round(H * D); } g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); const h = S.hud; h.W = W; h.H = H; h.U = H / 810; h.boxes = []; h.at = {}; g.textBaseline = 'middle'; const p = { x: W / 2, y: H * .53 }, { row } = S; if (S.state === 'end' || S.state === 'start') return;
  if (S.state === 'ready') { g.strokeStyle = 'rgba(255,226,160,.35)'; g.lineWidth = 1.4 * h.U; g.beginPath(); g.arc(p.x, p.y, 104 * h.U, 0, Math.PI * 2); g.stroke(); return; } if (!row) return;
  if (row.spec.taps) { const U = h.U, k = row.c.hits / row.spec.of; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,226,160,.35)'; g.lineWidth = 1.4 * U; g.beginPath(); g.arc(p.x, p.y, 104 * U, 0, Math.PI * 2); g.stroke(); if (k) { g.strokeStyle = 'rgb(255,226,160)'; g.lineWidth = 9 * U; g.beginPath(); g.arc(p.x, p.y, 104 * U, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke(); } h.show = new Set(['chain-hit', 'chain-count']); } else h.show = null; h.chain(g, row.c, p, { dt, still });
}
// the clock goes on to moment t, so that a click counts for the time when the hand made it, and not for the next picture
function until(t) { const dt = Math.min(.25, Math.max(0, (t - S.last) / 1000)); S.last = Math.max(S.last, t); if (S.row) { S.row.step(dt); news(); } return dt; }
function frame() {
  const t = performance.now(), wall = t - (S.shown ?? t); S.shown = t; if (S.state === 'play' && wall > 0 && wall < 250) { S.frames.push(wall); if (S.frames.length > 4000) S.frames.splice(0, 2000); } const dt = S.state === 'play' || S.state === 'after' || S.state === 'ask' ? until(t) : 0; draw(Math.max(dt, S.state === 'ask' ? wall / 1000 : 0)); if (S.state === 'after' && t - S.since > 700) { if (S.row.spec.whole) ask(); else ready(); } requestAnimationFrame(frame);
}
addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary || e.target.closest?.('button,input,#end')) return; e.preventDefault(); if (S.state === 'play') { const now = performance.now(), t = e.timeStamp > now - 250 && e.timeStamp <= now ? e.timeStamp : now; until(t); if (S.state === 'play') { S.row.click(); news(); } } else if (S.state === 'ready' && performance.now() - S.since > 450) { wake(); begin(); }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') stop(); const n = '123'.indexOf(e.key); if (S.state === 'ask' && n >= 0 && e.key) answer(n); }); document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }); addEventListener('contextmenu', (e) => { if (S.state !== 'end') e.preventDefault(); });
$('start').onclick = () => { wake(); ready(); }; E.knob && $('knob').append(E.knob() || ''); try { const old = JSON.parse(localStorage.getItem(KEPT)); if (old?.data?.done) { const b = document.createElement('button'); b.textContent = 'See your last run'; b.onclick = () => finish(old); $('go').append(b); } } catch { /* nothing kept */ }
requestAnimationFrame(frame);
