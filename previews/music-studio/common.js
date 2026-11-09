// Shared state and a mock transport for the three Music Studio proposals.
// No audio: Play advances a clock and moves the level meters so the layout can be judged on a phone.
// The chosen proposal keeps the real engine, db "feedback" collection and keys from previews/claude-audio/desk.template.html.
(() => {
const D = window.STUDIO;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('nmb-studio-proto:' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('nmb-studio-proto:' + k, JSON.stringify(v)); } catch {} } };

// theme: dark default, light on request, remembered on this device
const theme = { get: () => document.documentElement.dataset.theme || 'dark',
  set(t) { document.documentElement.dataset.theme = t; store.set('theme', t);
    document.querySelectorAll('[data-theme-toggle]').forEach(b => { b.setAttribute('aria-pressed', String(t === 'light')); b.querySelector('span').textContent = t === 'light' ? 'Light' : 'Dark'; }); } };
document.documentElement.dataset.theme = store.get('theme', 'dark');

const S = {
  track: 0, ver: D.tracks[0].versions.length - 1, playing: false, pos: 0, part: 0,
  solo: null, muted: new Set(), pinned: {}, verdict: store.get('verdict', {}), note: store.get('note', {}),
  game: { aggr: .5, minute: 4, hp: .8, elites: 0 }, toggles: { chrono: false, ovr: false, pause: false, cards: false },
};
const track = () => D.tracks[S.track];
const version = () => track().versions[S.ver];
const partLen = 16, len = () => track().parts.length * partLen;
const key = layer => `${track().id}__${version().label}__${layer || 'track'}`;
const listeners = new Set();
const emit = what => listeners.forEach(f => f(what));

function setVerdict(layer, v) { const k = key(layer); S.verdict[k] = S.verdict[k] === v ? '' : v; store.set('verdict', S.verdict); emit('verdict'); return S.verdict[k]; }
function setNote(layer, text) { S.note[key(layer)] = text.slice(0, 1000); store.set('note', S.note); }
function verdictOf(layer) { return S.verdict[key(layer)] || ''; }
function noteOf(layer) { return S.note[key(layer)] || ''; }
function judged() { return D.layers.filter(l => verdictOf(l.id)).length; }
function notesOn(t, v) { const p = `${t.id}__${v.label}__`; return Object.keys(S.verdict).filter(k => k.startsWith(p) && S.verdict[k]).length + Object.keys(S.note).filter(k => k.startsWith(p) && S.note[k] && !S.verdict[k]).length; }

function pickTrack(i) { S.track = (i + D.tracks.length) % D.tracks.length; S.ver = track().versions.length - 1; S.pos = 0; S.part = 0; S.pinned = {}; emit('track'); }
function pickVersion(i) { S.ver = Math.max(0, Math.min(track().versions.length - 1, i)); emit('track'); }
function play(on = !S.playing) { S.playing = on; emit('play'); }
function seek(sec) { S.pos = Math.max(0, Math.min(len() - .01, sec)); S.part = Math.floor(S.pos / partLen); emit('tick'); }
function jumpPart(i) { seek(i * partLen); if (!S.playing) play(true); }
function solo(id) { S.solo = S.solo === id ? null : id; emit('mix'); }
function mute(id) { S.muted.has(id) ? S.muted.delete(id) : S.muted.add(id); emit('mix'); }
function clearMix() { S.solo = null; S.muted.clear(); emit('mix'); say('Solo and mutes cleared.'); }
function pin(layer, take) { S.pinned[layer] = S.pinned[layer] === take ? undefined : take; emit('mix'); say(S.pinned[layer] ? `${layer}: holding take ${take}.` : `${layer}: takes rotate again.`); }
// level of a layer from the game state (mock: a stable pseudo-random base, moved by aggression and the clock)
function level(l, i) { if (!S.playing) return 0; if (S.muted.has(l.id) || (S.solo && S.solo !== l.id)) return 0;
  const base = .35 + .5 * Math.abs(Math.sin(i * 1.7 + 1)); return Math.min(1, base * (.55 + .45 * S.game.aggr) * (.8 + .2 * Math.sin(S.pos * 2.1 + i))); }

let last = 0;
function loop(t) { if (S.playing) { const dt = last ? (t - last) / 1000 : 0; S.pos = (S.pos + dt) % len(); const p = Math.floor(S.pos / partLen); if (p !== S.part) S.part = p; emit('tick'); } last = t; requestAnimationFrame(loop); }
requestAnimationFrame(loop);

// polite status line + short toast
let toastTimer;
function say(text) { let live = $('status-live'); if (!live) { live = document.createElement('p'); live.id = 'status-live'; live.className = 'sr-only'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); document.body.append(live); }
  live.textContent = text; let t = $('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('aria-hidden', 'true'); document.body.append(t); }
  t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 2000); }

// range fill (--p) for WebKit
function fillRange(r) { r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); }
document.addEventListener('input', e => { if (e.target.type === 'range') fillRange(e.target); });

// keyboard: same keys as the current studio
document.addEventListener('keydown', e => {
  if (e.target.closest('input[type=text],textarea,select')) return;
  if (e.code === 'Space') { e.preventDefault(); play(); }
  else if (/^Digit[1-8]$/.test(e.code)) { const i = +e.code.slice(5) - 1; if (i < track().parts.length) jumpPart(i); }
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); pickTrack(S.track + (e.key === 'ArrowDown' ? 1 : -1)); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { pickVersion(S.ver + (e.key === 'ArrowRight' ? 1 : -1)); }
  else if (e.key === 'Escape') clearMix();
});

const PRESETS = { 'Calm start': { aggr: .05, minute: .33, hp: 1, elites: 0 }, 'Mid run': { aggr: .5, minute: 4, hp: .8, elites: 0 }, 'Peak': { aggr: 1, minute: 10, hp: .9, elites: 1 },
  'Low health': { aggr: .6, minute: 6, hp: .15, elites: 0 }, 'Elite wave': { aggr: .7, minute: 8, hp: .6, elites: 4 }, 'Endgame': { aggr: 1, minute: 14.5, hp: .5, elites: 2 } };
const ICON = { play: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3l12 7-12 7z"/></svg>', stop: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4h12v12H4z"/></svg>',
  prev: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 3L5 10l8 7z"/></svg>', next: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 3l8 7-8 7z"/></svg>',
  dl: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M9 2h2v9l3-3 1.4 1.4L10 14.8 4.6 9.4 6 8l3 3zM3 16h14v2H3z"/></svg>',
  close: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.4 3L10 8.6 15.6 3 17 4.4 11.4 10 17 15.6 15.6 17 10 11.4 4.4 17 3 15.6 8.6 10 3 4.4z"/></svg>' };

// game-state controls, shared markup (sliders + presets + toggles)
function gameStateHTML() {
  const sl = (id, label, min, max, step, v, out) => `<div class="slider"><label for="g-${id}">${label}</label><output id="o-${id}" for="g-${id}">${out(v)}</output><input id="g-${id}" type="range" min="${min}" max="${max}" step="${step}" value="${v}"></div>`;
  const g = S.game;
  return `<div class="presets" role="group" aria-label="Presets">${Object.keys(PRESETS).map(p => `<button class="btn" data-preset="${esc(p)}" aria-pressed="false">${esc(p)}</button>`).join('')}</div>
  ${sl('aggr', 'Aggression', 0, 1, .01, g.aggr, v => Math.round(v * 100) + '%')}
  ${sl('minute', 'Run time', 0, 15, .25, g.minute, v => fmt(v * 60))}
  ${sl('hp', 'Health', 0, 1, .01, g.hp, v => Math.round(v * 100) + '%')}
  ${sl('elites', 'Elites alive', 0, 6, 1, g.elites, v => String(v))}
  <div class="toggles" role="group" aria-label="Game events">${[['chrono', 'Chrono aim'], ['ovr', 'OVR'], ['pause', 'Pause'], ['cards', 'Card screen']].map(([k, l]) => `<button class="btn" data-toggle="${k}" aria-pressed="false">${l}</button>`).join('')}
  <button class="btn" data-event="burst">Kill burst</button><button class="btn" data-event="spawn">Elite spawns</button></div>
  <p class="muted hint">Changes land as in the game: aggression waits 1.2 s, then lands on the next beat. Run time unlocks later takes.</p>`;
}
const outFmt = { aggr: v => Math.round(v * 100) + '%', minute: v => fmt(v * 60), hp: v => Math.round(v * 100) + '%', elites: v => String(v) };
function wireGameState(root) {
  const sync = () => { const m = Object.entries(PRESETS).find(([, p]) => Object.entries(p).every(([k, v]) => S.game[k] === v))?.[0];
    root.querySelectorAll('[data-preset]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.preset === m)));
    for (const k of Object.keys(S.game)) { const r = root.querySelector('#g-' + k); if (r) { r.value = S.game[k]; fillRange(r); root.querySelector('#o-' + k).textContent = outFmt[k](S.game[k]); } } };
  root.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => { Object.assign(S.game, PRESETS[b.dataset.preset]); sync(); say(`Game state: ${b.dataset.preset}.`); });
  for (const k of Object.keys(S.game)) { const r = root.querySelector('#g-' + k); if (r) r.addEventListener('input', () => { S.game[k] = +r.value; sync(); }); }
  root.querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => { const k = b.dataset.toggle; S.toggles[k] = !S.toggles[k]; b.setAttribute('aria-pressed', String(S.toggles[k])); });
  root.querySelectorAll('[data-event]').forEach(b => b.onclick = () => say(b.dataset.event === 'burst' ? 'Kill burst sent.' : 'Elite spawn sent.'));
  sync();
}

window.Studio = { D, S, $, esc, fmt, store, theme, track, version, len, partLen, key, on: f => listeners.add(f), emit, setVerdict, setNote, verdictOf, noteOf, judged, notesOn,
  pickTrack, pickVersion, play, seek, jumpPart, solo, mute, clearMix, pin, level, say, fillRange, PRESETS, ICON, gameStateHTML, wireGameState };
document.addEventListener('DOMContentLoaded', () => { document.querySelectorAll('[data-theme-toggle]').forEach(b => b.onclick = () => theme.set(theme.get() === 'dark' ? 'light' : 'dark')); theme.set(theme.get());
  document.querySelectorAll('input[type=range]').forEach(fillRange); });
})();
