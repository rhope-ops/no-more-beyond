// The sound board: it plays one sound at a time, shows where it is, and keeps the pick and the note of each moment.
import { MOMENTS, MUSIC, VERSIONS, ROUND, IDS, asks, cap, fileOf, shape } from './board.js';

const $ = (s, n = document) => n.querySelector(s), make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const mine = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* not kept */ } } };

// ---------------------------------------------------------------- sound
// No compressor of the browser in the way: it adds level by itself. The files stay under -1 dB, one plays at a time, and the volume only goes down from there.
const ears = {
  c: null, out: null, now: null, bufs: new Map(), wait: new Map(), level: Math.min(1, Math.max(0, Number(mine.get('nmb-ears-level') ?? .5) || 0)),
  context() { if (!this.c) { this.c = new AudioContext({ latencyHint: 'interactive' }); this.out = this.c.createGain(); this.out.gain.value = this.level ** 1.6; this.out.connect(this.c.destination); } return this.c; },
  load(id) {
    if (this.bufs.has(id)) return Promise.resolve(this.bufs.get(id));
    if (!this.wait.has(id)) this.wait.set(id, (async () => { try { const r = await fetch(fileOf(id)); if (!r.ok) throw new Error(`${r.status}`); const b = await this.context().decodeAudioData(await r.arrayBuffer()); this.bufs.set(id, b); drawShape(id, b); return b; } finally { this.wait.delete(id); } })());
    return this.wait.get(id);
  },
  async play(id) {
    const turn = this.turn = (this.turn ?? 0) + 1, c = this.context(); this.stop(false); mark(id, 'load'); const awake = c.state === 'running' || Promise.race([Promise.resolve(c.resume?.()).catch(() => 0), new Promise((r) => { setTimeout(r, 1500); })]);
    let b; try { b = await this.load(id); } catch { if (turn === this.turn) { mark(null); say('This sound did not load. Press it again.'); } return; }
    await awake; if (turn !== this.turn) return; if (c.state !== 'running') { mark(null); say('The browser holds the sound back. Press again.'); return; }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = id.startsWith('music'); s.connect(g).connect(this.out); s.start(); const now = this.now = { id, s, g, t: c.currentTime, long: b.duration };
    s.onended = () => { if (this.now === now) { this.now = null; mark(null); } }; mark(id, 'on'); run(now);
  },
  stop(clear = true) { if (clear) this.turn = (this.turn ?? 0) + 1; const n = this.now; this.now = null; if (n) { const t = this.c.currentTime; n.g.gain.setValueAtTime(1, t); n.g.gain.linearRampToValueAtTime(0, t + .03); n.s.stop(t + .04); } if (clear) mark(null); },
  volume(v) { this.level = v; if (this.out) this.out.gain.setTargetAtTime(v ** 1.6, this.c.currentTime, .02); mine.set('nmb-ears-level', String(v)); },
};

// ---------------------------------------------------------------- the picks, saved on the page (or in this browser, when the page can't)
const keep = {
  db: null, rows: {}, busy: new Map(), fresh: {}, // fresh: what changed here before the store answered; the rest of a saved row stays
  async open() {
    try { this.rows = JSON.parse(mine.get(`nmb-ears-${ROUND}`) || '{}') || {}; } catch { this.rows = {}; } for (const [k, r] of Object.entries(this.rows)) { showPick(k); if (r.late) this.fresh[k] = { ...(r.pick && { pick: r.pick }), ...(r.note && { note: r.note }), at: r.at }; }
    const limit = new Promise((r) => { setTimeout(() => r(null), 12000); }), db = await Promise.race([globalThis.claude?.use?.('db') ?? null, limit]).catch(() => null);
    if (!db) return void say('Your picks stay in this browser only.', true);
    try { const all = await db.collection('picks').get(); for (const d of all.docs) { const v = d.data(); const here = this.rows[v.moment]; if (v.round === ROUND) { this.rows[v.moment] = here?.late ? { ...v, ...this.fresh[v.moment], late: true } : { ...v }; showPick(v.moment); } } this.db = db; for (const k of Object.keys(this.rows)) if (this.rows[k].late) this.send(k); }
    catch { say('Your picks stay in this browser for now. Load the page again to save them.', true); }
  },
  put(moment, change) { if (!this.db) this.fresh[moment] = { ...this.fresh[moment], ...change, at: new Date().toISOString() }; this.rows[moment] = { pick: '', note: '', ...this.rows[moment], ...change, moment, round: ROUND, at: new Date().toISOString(), late: true }; this.local(); showPick(moment); this.send(moment); },
  local() { mine.set(`nmb-ears-${ROUND}`, JSON.stringify(this.rows)); },
  async send(moment) { // one write at a time for each moment; a change during it goes out after it
    if (!this.db) return; if (this.busy.get(moment)) { this.busy.set(moment, 2); return; } this.busy.set(moment, 1); const { late, ...row } = this.rows[moment]; let ok = true;
    try { await this.db.doc(`picks/${ROUND}-${moment}`).set(row); } catch { ok = false; }
    const again = this.busy.get(moment) === 2; this.busy.delete(moment); if (again) return void this.send(moment); if (ok) { delete this.rows[moment].late; this.local(); } say(ok ? 'Saved.' : 'Not saved yet. It stays in this browser. Pick again to try once more.');
  },
};

// ---------------------------------------------------------------- the page
let hush, stays = ''; function say(t, long) { const n = $('#say'); n.textContent = t; if (long) stays = t; clearTimeout(hush); hush = setTimeout(() => { n.textContent = stays; }, 6000); }
function mark(id, how) { for (const n of document.querySelectorAll('.pad.on, .pad.load')) { n.classList.remove('on', 'load'); $('.head', n).style.transform = 'scaleX(0)'; } if (id) $(`[data-id="${id}"]`)?.classList.add(how); }
function run(n) { if (!n || ears.now !== n) return; const p = $(`[data-id="${n.id}"] .head`); if (p) p.style.transform = `scaleX(${((ears.c.currentTime - n.t) / n.long) % 1})`; requestAnimationFrame(() => run(n)); }
function drawShape(id, b) { const n = $(`[data-id="${id}"] .wave`); if (n) n.setAttribute('d', shape(b.getChannelData(0)).map((v, i) => `M${i * 2 + 1} ${(20 - v * 19).toFixed(1)}V${(20 + v * 19).toFixed(1)}`).join('')); }
function pad(id, name, line) {
  const b = make('button', 'pad'); b.type = 'button'; b.dataset.id = id; b.innerHTML = '<svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><path class="wave" d=""/></svg><i class="head"></i>'; b.append(make('kbd', '', cap(id)), make('b', '', name), make('span', '', line)); b.addEventListener('click', () => ears.play(id)); return b;
}
function choose(m, v, text, name) { const l = make('label', 'pick'), i = make('input'); i.type = 'radio'; i.name = `pick-${m}`; i.value = v; i.id = `pick-${m}-${v}`; i.setAttribute('aria-label', `${text}: ${name}`); i.addEventListener('change', () => keep.put(m, { pick: v })); l.append(i, make('em', '', text)); return l; }
function note(m, title) { const t = make('textarea'); t.id = `note-${m}`; t.rows = 2; t.placeholder = 'What is wrong or right?'; t.setAttribute('aria-label', `Your note: ${title}`); let timer; const save = () => { clearTimeout(timer); timer = 0; keep.put(m, { note: t.value.slice(0, 2000) }); }; t.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(save, 900); }); for (const [n, k] of [[t, 'blur'], [globalThis, 'pagehide']]) n.addEventListener(k, () => { if (timer) save(); }); return t; }
function showPick(m) { const r = keep.rows[m]; if (!r) return; const i = document.getElementById(`pick-${m}-${r.pick}`); if (i) i.checked = true; const t = document.getElementById(`note-${m}`); if (t && t !== document.activeElement) t.value = r.note ?? ''; document.getElementById(`card-${m}`)?.classList.toggle('done', !!r.pick); const n = MOMENTS.filter(([k]) => keep.rows[k]?.pick).length; $('#count').textContent = `${n} of ${MOMENTS.length} picked`; }

function build() {
  const board = $('#board');
  for (const [m, title, v] of MOMENTS) {
    const c = make('section', 'card'); c.id = `card-${m}`; c.append(make('h2', '', title));
    for (const k of VERSIONS) { const row = make('div', 'row'); row.append(pad(`${m}.${k}`, k === 'today' ? 'Today' : v[k][0], k === 'today' ? 'How the game sounds now.' : v[k][1]), choose(m, k, 'Pick', `${title}, ${k === 'today' ? 'today' : v[k][0]}`)); c.append(row); }
    const foot = make('div', 'foot'); foot.append(choose(m, 'none', 'None of these', title), note(m, title)); c.append(foot); board.append(c);
  }
  const music = $('#music'); for (const [m, title, line] of MUSIC) { const c = make('section', 'card'); c.id = `card-${m}`; c.append(make('h2', '', title), pad(m, 'Play', line)); const foot = make('div', 'foot'); foot.append(choose(m, 'fits', 'It fits', title), choose(m, 'none', 'It does not fit', title), note(m, title)); c.append(foot); music.append(c); }
  const vol = $('#volume'); vol.value = String(Math.round(ears.level * 100)); vol.addEventListener('input', () => ears.volume(vol.value / 100)); $('#stop').addEventListener('click', () => ears.stop());
  addEventListener('keydown', (e) => { const a = asks(e); if (!a) return; e.preventDefault(); if (a === 'stop') ears.stop(); else { ears.play(a); document.querySelector(`[data-id="${a}"]`)?.scrollIntoView({ block: 'nearest' }); } });
  addEventListener('keyup', (e) => { if (e.code === 'Space' && asks(e) === 'stop') e.preventDefault(); }); // no second press of the button that has the focus
}
build(); keep.open();
// all sounds come in the background, the short ones first, two at a time
(async () => { const list = [...IDS.filter((i) => !/^(fight|music)/.test(i)), ...IDS.filter((i) => /^(fight|music)/.test(i))], next = async () => { while (list.length) { try { await ears.load(list.shift()); } catch { /* the press on it tries again */ } } }; await Promise.all([next(), next()]); })();
