// The sound board: it plays one sound at a time or a row of them, shows where it is, and keeps the marks and the notes.
import { ARMS, MAKERS, MOMENTS, MUSIC, SIZES, VERSIONS, ROUND, armsOf, asks, cap, fileOf, shape, step } from './board.js';

const $ = (s, n = document) => n.querySelector(s), make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const mine = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* not kept */ } } };

// ---------------------------------------------------------------- sound
// No compressor of the browser in the way: it adds level by itself. The files stay under -1 dB, one plays at a time, and the volume only goes down from there.
const ears = {
  c: null, out: null, now: null, bufs: new Map(), wait: new Map(), level: Math.min(1, Math.max(0, Number(mine.get('nmb-ears-level') ?? .5) || 0)),
  context() { if (!this.c) { this.c = new AudioContext({ latencyHint: 'interactive' }); this.out = this.c.createGain(); this.out.gain.value = this.level ** 1.6; this.out.connect(this.c.destination); } return this.c; },
  load(id) {
    if (this.bufs.has(id)) return Promise.resolve(this.bufs.get(id));
    if (!this.wait.has(id)) this.wait.set(id, (async () => { try { const r = await fetch(fileOf(id)); if (!r.ok) throw new Error(`${r.status}`); const b = await this.context().decodeAudioData(await r.arrayBuffer()); this.bufs.set(id, b); drawShape(id, b); this.trim(id); return b; } finally { this.wait.delete(id); } })());
    return this.wait.get(id);
  },
  // decoded sound is large (0.4 MB for each second): keep about 400 seconds, the longest unused go first
  trim(but) { let sec = 0; for (const b of this.bufs.values()) sec += b.duration; for (const [k, b] of this.bufs) { if (sec <= 400) break; if (k !== but && k !== this.now?.id) { this.bufs.delete(k); sec -= b.duration; } } },
  async play(id, then = []) { // then: the sounds that follow by themselves
    const turn = this.turn = (this.turn ?? 0) + 1, c = this.context(); this.stop(false); mark(id, 'load'); const awake = c.state === 'running' || Promise.race([Promise.resolve(c.resume?.()).catch(() => 0), new Promise((r) => { setTimeout(r, 1500); })]);
    let b; try { b = await this.load(id); } catch { if (turn === this.turn) { mark(null); say('This sound did not load. Press it again.'); } return; }
    await awake; if (turn !== this.turn) return; if (c.state !== 'running') { mark(null); say('The browser holds the sound back. Press again.'); return; }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; this.bufs.delete(id); this.bufs.set(id, b); s.loop = id.startsWith('music'); s.connect(g).connect(this.out); s.start(); const now = this.now = { id, s, g, t: c.currentTime, long: b.duration };
    s.onended = () => { if (this.now === now) { this.now = null; mark(null); if (then.length) this.play(then[0], then.slice(1)); } }; mark(id, 'on'); run(now);
  },
  stop(clear = true) { if (clear) this.turn = (this.turn ?? 0) + 1; const n = this.now; this.now = null; if (n) { const t = this.c.currentTime; n.g.gain.setValueAtTime(1, t); n.g.gain.linearRampToValueAtTime(0, t + .03); n.s.stop(t + .04); } if (clear) mark(null); },
  volume(v) { this.level = v; if (this.out) this.out.gain.setTargetAtTime(v ** 1.6, this.c.currentTime, .02); mine.set('nmb-ears-level', String(v)); },
};

// ---------------------------------------------------------------- the picks, saved on the page (or in this browser, when the page can't)
const keep = {
  db: null, rows: {}, busy: new Map(), // a row's `late` holds what changed here and is not saved yet; the rest of a saved row stays
  async open() {
    try { this.rows = JSON.parse(mine.get(`nmb-ears-${ROUND}`) || '{}') || {}; } catch { this.rows = {}; } for (const [k, r] of Object.entries(this.rows)) { if (r.late === true) r.late = { pick: r.pick, note: r.note }; showPick(k); }
    const limit = new Promise((r) => { setTimeout(() => r(null), 12000); }), db = await Promise.race([globalThis.claude?.use?.('db') ?? null, limit]).catch(() => null);
    if (!db) return void say('Your picks stay in this browser only.', true);
    try { const all = await db.collection('picks').get(); for (const d of all.docs) { const v = d.data(); const here = this.rows[v.moment]; if (v.round === ROUND) { this.rows[v.moment] = here?.late ? { ...v, ...here.late, at: here.at, late: here.late } : { ...v }; showPick(v.moment); } } this.db = db; for (const k of Object.keys(this.rows)) if (this.rows[k].late) this.send(k); }
    catch { say('Your picks stay in this browser for now. Load the page again to save them.', true); }
  },
  put(moment, change) { const late = { ...this.rows[moment]?.late, ...change }; this.rows[moment] = { pick: '', note: '', ...this.rows[moment], ...change, moment, round: ROUND, at: new Date().toISOString(), late }; this.local(); showPick(moment); this.send(moment); },
  local() { mine.set(`nmb-ears-${ROUND}`, JSON.stringify(this.rows)); },
  async send(moment) { // one write at a time for each moment; a change during it goes out after it
    if (!this.db) return; if (this.busy.get(moment)) { this.busy.set(moment, 2); return; } this.busy.set(moment, 1); const { late, ...row } = this.rows[moment]; let ok = true;
    try { await this.db.doc(`picks/${ROUND}-${moment}`).set(row); } catch { ok = false; }
    const again = this.busy.get(moment) === 2; this.busy.delete(moment); if (again) return void this.send(moment); if (ok) { delete this.rows[moment].late; this.local(); } else setTimeout(() => { if (this.rows[moment].late) this.send(moment); }, 8000); say(ok ? 'Saved.' : 'Not saved yet. It stays in this browser, and the page tries again.');
  },
};

// ---------------------------------------------------------------- the page
let hush, stays = ''; function say(t, long) { const n = $('#say'); n.textContent = t; if (long) stays = t; clearTimeout(hush); hush = setTimeout(() => { n.textContent = stays; }, 6000); }
function mark(id, how) { for (const n of document.querySelectorAll('.pad.on, .pad.load')) { n.classList.remove('on', 'load'); $('.head', n).style.transform = 'scaleX(0)'; } if (id) $(`[data-id="${id}"]`)?.classList.add(how); }
function run(n) { if (!n || ears.now !== n) return; const p = $(`[data-id="${n.id}"] .head`); if (p) p.style.transform = `scaleX(${((ears.c.currentTime - n.t) / n.long) % 1})`; requestAnimationFrame(() => run(n)); }
function drawShape(id, b) { const n = $(`[data-id="${id}"] .wave`); if (n) n.setAttribute('d', shape(b.getChannelData(0)).map((v, i) => `M${i * 2 + 1} ${(20 - v * 19).toFixed(1)}V${(20 + v * 19).toFixed(1)}`).join('')); }
function pad(id, name, line) {
  const b = make('button', 'pad'); b.type = 'button'; b.dataset.id = id; b.innerHTML = '<svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><path class="wave" d=""/></svg><i class="head"></i>'; if (cap(id)) b.append(make('kbd', '', cap(id))); b.append(make('b', '', name), make('span', '', line)); b.addEventListener('click', () => { b.focus({ preventScroll: true }); ears.play(id); }); return b;
}
function choose(m, v, text, name) { const l = make('label', 'pick'), i = make('input'); i.type = 'radio'; i.name = `pick-${m}`; i.value = v; i.id = `pick-${m}-${v}`; i.setAttribute('aria-label', `${text}: ${name}`); i.addEventListener('change', () => keep.put(m, { pick: v })); l.append(i, make('em', '', text)); return l; }
function note(m, title) { const t = make('textarea'); t.id = `note-${m}`; t.rows = 2; t.placeholder = 'What is wrong or right?'; t.setAttribute('aria-label', `Your note: ${title}`); let timer; const save = () => { clearTimeout(timer); timer = 0; keep.put(m, { note: t.value.slice(0, 2000) }); }; t.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(save, 900); }); for (const [n, k] of [[t, 'blur'], [globalThis, 'pagehide']]) n.addEventListener(k, () => { if (timer) save(); }); return t; }
function redo(m, title) { const l = make('label', 'pick redo'), i = make('input'); i.type = 'checkbox'; i.id = `pick-${m}-redo`; i.setAttribute('aria-label', `Redo: ${title}`); i.addEventListener('change', () => keep.put(m, { pick: i.checked ? 'redo' : '' })); l.append(i, make('em', '', 'Redo')); return l; }
function showPick(m) {
  const r = keep.rows[m]; if (!r) return; const again = document.getElementById(`pick-${m}-redo`), i = document.getElementById(`pick-${m}-${r.pick}`); if (again) again.checked = r.pick === 'redo'; else if (i) i.checked = true;
  const t = document.getElementById(`note-${m}`); if (t && t !== document.activeElement) t.value = r.note ?? ''; document.getElementById(`card-${m}`)?.classList.toggle('done', !!r.pick);
  const n = Object.values(keep.rows).filter((x) => x.pick === 'redo' || x.pick === 'none').length; $('#count').textContent = n ? `${n} to redo` : 'Nothing to redo';
}

// one kind of weapon: a row for each maker, a place for each size
function rack([kind, title, ...sizes]) {
  const g = make('div', 'rack'); g.id = `rack-${kind}`; const top = make('div', 'arm top'); top.append(make('b', 'who', title));
  SIZES.forEach((s, i) => { const b = make('button', 'all', `Play all ${sizes[i][0].toLowerCase()}`); b.type = 'button'; b.id = `all-${kind}-${s}`; b.addEventListener('click', () => { const [a, ...then] = MAKERS.map(([m]) => `${kind}-${m}-${s}`); ears.play(a, then); }); top.append(b); }); g.append(top);
  for (const [m, name, words] of MAKERS) {
    const id = `${kind}-${m}`, r = make('div', 'arm'), who = make('div', 'who'), row = SIZES.map((s) => `${id}-${s}`); r.id = `card-${id}`; const b = make('button', 'all', 'Play three'); b.type = 'button'; b.setAttribute('aria-label', `Play three: ${name}`); b.addEventListener('click', () => ears.play(row[0], row.slice(1)));
    who.append(make('h3', '', name), make('p', '', words), b); r.append(who, ...row.map((x, i) => { const p = pad(x, sizes[i][0], sizes[i][1]); p.setAttribute('aria-label', `${name}, ${sizes[i][1]}, ${sizes[i][0].toLowerCase()}`); return p; }));
    const mark_ = make('div', 'mark'), t = note(id, `${name}, ${title}`); t.placeholder = 'Note'; mark_.append(redo(id, `${name}, ${title}`), t); r.append(mark_); g.append(r);
  }
  const pads = armsOf(kind); g.addEventListener('keydown', (e) => { const i = pads.indexOf(e.target?.dataset?.id), to = i < 0 ? null : step(i, e.code); if (to === null || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (e.repeat) return; $(`[data-id="${pads[to]}"]`).focus(); ears.play(pads[to]); });
  return g;
}
function open(kind) { for (const [k] of ARMS) { document.getElementById(`rack-${k}`).hidden = k !== kind; document.getElementById(`tab-${k}`).setAttribute('aria-pressed', String(k === kind)); } mine.set('nmb-ears-kind', kind); warm(armsOf(kind)); }
// the sounds of the open kind come in the background, two at a time; all others come when they are pressed
let warming = 0;
async function warm(ids) { const turn = ++warming, list = [...ids], next = async () => { while (list.length && turn === warming) { try { await ears.load(list.shift()); } catch { /* the press on it tries again */ } } }; await Promise.all([next(), next()]); }

function build() {
  for (const a of ARMS) { const b = make('button', 'tab', a[1]); b.type = 'button'; b.id = `tab-${a[0]}`; b.addEventListener('click', () => { ears.stop(); open(a[0]); }); $('#tabs').append(b); $('#arms').append(rack(a)); }
  const board = $('#board');
  for (const [m, title, v] of MOMENTS) {
    const c = make('section', 'card'); c.id = `card-${m}`; c.append(make('h3', '', title));
    for (const k of VERSIONS) { const row = make('div', 'row'); row.append(pad(`${m}.${k}`, k === 'today' ? 'Today' : v[k][0], k === 'today' ? 'How the game sounds now.' : v[k][1]), choose(m, k, 'Pick', `${title}, ${k === 'today' ? 'today' : v[k][0]}`)); c.append(row); }
    const foot = make('div', 'foot'); foot.append(choose(m, 'none', 'None of these', title), note(m, title)); c.append(foot); board.append(c);
  }
  for (const [m, title, line, place] of MUSIC) { const c = make('section', 'card'); c.id = `card-${m}`; c.append(pad(m, title, line)); const foot = make('div', 'foot'); foot.append(choose(m, 'fits', 'It fits', title), choose(m, 'none', 'It does not fit', title), note(m, title)); c.append(foot); $(`#${place}`).append(c); }
  const vol = $('#volume'); vol.value = String(Math.round(ears.level * 100)); vol.addEventListener('input', () => ears.volume(vol.value / 100)); $('#stop').addEventListener('click', () => ears.stop());
  addEventListener('click', (e) => { const n = e.target; if (e.detail && (n?.type === 'radio' || n?.type === 'checkbox' || (n?.closest?.('button') && !n.closest('.pad')))) document.activeElement?.blur?.(); }); // after a mouse click Space means stop again
  addEventListener('keydown', (e) => { const a = asks(e); if (!a) return; e.preventDefault(); if (a === 'stop') ears.stop(); else { ears.play(a); document.querySelector(`[data-id="${a}"]`)?.scrollIntoView({ block: 'nearest' }); } });
  addEventListener('keyup', (e) => { if (e.code === 'Space' && asks(e) === 'stop') e.preventDefault(); }); // no second press of the button that has the focus
}
build(); keep.open(); { const last = mine.get('nmb-ears-kind'); open(ARMS.some(([k]) => k === last) ? last : 'gun'); }
