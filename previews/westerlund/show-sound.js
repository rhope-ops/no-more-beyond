// Sound for everything that moves on the page: the films of the show room, the shots in the Ships tab and the living ports.
// A film plays by its own seconds (sound-cues.js). A ship under fire plays by what its simulation reports. The files are in audio/sfx/ (tools/music/westerlund_sfx.py and westerlund_sfx_arms.py).
// A film can say itself what happens. Two ways, both optional, on the view that make() returns (names: FILE in sound-cues.js; a wrong name does nothing):
//   view.cues = '1.5 rail .9 -.2; 7.1 hit .5; 10-13 laser .7'   the seconds are known: second or from-to, name, level, place left -1 to right 1. It replaces the line in sound-cues.js.
//   view.heard = []; then view.heard.push(['boom', .8, .2]) at the moment when it happens (name, level, place). The player empties the list on each picture.
// A browser gives no sound before the first click or key. After that sound is on, and the button "Sound" switches it off; the page keeps the choice.
import { BEAT, CUES, SHIP, one, read } from './sound-cues.js';
import { clearTouches, fallen } from './sound-fight.js';

const NONE = { c: [], l: [] }, VOICES = 12, KEEP = 70, LATE = .35, SAME = .08; // voices at one time, decoded files kept, seconds after which a missed cue stays silent, shortest pause between two equal sounds
const DRIFT = [1, .965, 1.03, .985, 1.045, .95], near = (x, a, b) => Math.min(b, Math.max(a, x)), pick = (l) => (Array.isArray(l) ? l[Math.floor(Math.random() * l.length)] : l);

// Several sounds lie one after the other in one file (tools/music/westerlund_pack.py). rows(): the list. bytes(): one version, cut out of its file
const got = async (url) => { const r = await fetch(url); if (!r.ok) throw Error(`${url} ${r.status}`); return r; }, packs = new Map(); let list = null;
export const rows = () => (list ??= got('audio/pack.json').then((r) => r.json()).catch((e) => { list = null; throw e; }));
export async function bytes(file) {
  const r = (await rows()).find((x) => x.file === file); if (!r) throw Error(`no sound ${file}`);
  if (!packs.get(r.pack)) packs.set(r.pack, got(`audio/pack/${r.pack}.mp3`).then((x) => x.arrayBuffer()).catch((e) => { packs.set(r.pack, null); throw e; }));
  return (await packs.get(r.pack)).slice(r.at[0], r.at[0] + r.at[1]);
}

export class Sound {
  // state: the settings of the page (state.sound: false = off). keep: saves them
  constructor(state = {}, keep = () => {}) {
    Object.assign(this, { S: state, keep, ctx: null, files: new Map(), voices: [], last: new Map(), key: null, t: -1, next: 0, beds: new Map(), run: true, seen: new WeakMap(), rest: new Map(), turn: 0 });
    const wake = () => { this.wake(); }; for (const k of ['pointerup', 'keydown']) addEventListener(k, wake, true); document.addEventListener('visibilitychange', () => this.power());
  }
  get on() { return this.S.sound !== false; }
  set on(v) { this.S.sound = v; this.keep(); if (!v) this.hush(); this.wake(); }
  button(el) { const b = el('button', { textContent: 'Sound', attr: { 'aria-pressed': this.on }, onclick: () => { this.on = !this.on; b.setAttribute('aria-pressed', this.on); } }); return b; }

  wake() {
    if (!this.on) { this.power(); return; }
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C({ latencyHint: 'interactive' }), l = c.createDynamicsCompressor(); Object.assign(this, { out: c.createGain() }); this.out.gain.value = .75; for (const [k, v] of [['threshold', -12], ['knee', 8], ['ratio', 8], ['attack', .003], ['release', .22]]) l[k].value = v; this.out.connect(l).connect(c.destination); this.load(); if (this.want) this.warm(); }
    this.power();
  }
  // a pause of the film stops the clock of the sound too, so each sound goes on where it was
  power() { const c = this.ctx; if (!c) return; const go = this.on && this.run && !document.hidden; if (go && c.state !== 'running') c.resume().catch(() => {}); else if (!go && c.state === 'running') c.suspend().catch(() => {}); }

  // ---------- files: fetched when a film opens, decoded one time, the oldest go first
  get(f) {
    let q = this.files.get(f); if (q && !(performance.now() - q.bad > 5000)) { /* a load that failed waits 5 s before the next try */ this.files.delete(f); this.files.set(f, q); return q; } q = { b: null, late: null }; this.files.set(f, q);
    bytes(`${f}.mp3`).then((d) => this.ctx.decodeAudioData(d)).then((b) => { q.b = b; const w = q.late; q.late = null; if (w && this.ctx.currentTime - w[0] < LATE) this.play(...w[1]); }, () => { q.bad = performance.now(); });
    if (this.files.size > KEEP) for (const k of this.files.keys()) { if (this.files.size <= KEEP) break; if (this.files.get(k).b) this.files.delete(k); } return q;
  }
  load() { const c = this.ctx && this.on && this.list; if (c) for (const x of [...(c.c || []).map((q) => q[1]), ...(c.l || []).map((q) => q[2])]) this.get(x); }

  // ---------- one voice. until: seconds after which it fades out. loop: the middle of the file, joined end to start
  play(f, level = 1, pan = 0, { until = 0, loop = false, rate } = {}) {
    const c = this.ctx; if (!c || !this.on) return null; const q = this.get(f); if (!q.b) { if (!loop) q.late = [c.currentTime, [f, level, pan, { until, rate }]]; return null; } const now = c.currentTime, was = this.last.get(f) ?? -9; if (!loop && now - was < SAME) return null; if (!loop) this.last.set(f, now);
    if (this.voices.length >= VOICES) { const o = this.voices.find((v) => !v.loop); if (!o) return null; this.fade(o, .04); }
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), v = { s, g, loop, f }; s.buffer = loop ? (q.ring ??= ring(c, q.b, BEAT[f.replace(/\.[AB]\./, '.')])) : q.b; s.loop = loop; s.playbackRate.value = rate ?? (loop || now - was > 6 ? 1 : DRIFT[this.turn++ % DRIFT.length]); p.pan.value = near(pan, -.85, .85); const L = level * (now - was < .3 ? .75 : 1);
    if (loop) { g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(L, now + .25); } else g.gain.value = L; s.connect(g).connect(p).connect(this.out); s.onended = () => { this.voices = this.voices.filter((x) => x !== v); p.disconnect(); }; s.start(); this.voices.push(v); if (until) this.fade(v, .12, until); return v;
  }
  say(name, level = 1, pan = 0) { if (!this.run) return; /* a paused film would keep the sounds and play them together */ const f = one(name); if (f) this.play(f[0], level * f[1], pan); }
  fade(v, sec, after = 0) { const t = this.ctx.currentTime + after, g = v.g.gain; if (!after) { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); this.voices = this.voices.filter((x) => x !== v); } else g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + sec); try { v.s.stop(t + sec + .01); } catch { /* it has stopped already */ } }
  hush(sec = .05) { this.beds.clear(); for (const q of this.files.values()) q.late = null; if (this.ctx) for (const v of [...this.voices]) this.fade(v, sec); }

  // ---------- films. The show room calls film() when a version opens, at() on every picture, stop() when it closes
  film(key, view = {}) { this.stop(); this.key = key; this.view = view; this.list = view.cues ? read(view.cues) : CUES[key]; clearTouches(); if (this.ctx) for (const n of view.names || []) { const f = one(n); if (f) this.get(f[0]); } this.t = -1; this.next = 0; this.run = true; this.load(); this.power(); }
  stop() { this.key = this.list = this.view = null; this.hush(); this.run = true; this.power(); }
  at(t, play) {
    if (this.run !== play) { this.run = play; this.power(); } const q = this.list || NONE, said = [...(this.view?.heard?.splice(0) || []), ...fallen()]; if (!this.ctx || !this.on || !play) { if (t < this.t) { this.hush(); this.next = 0; } this.t = t; return; }
    if (t < this.t - 1e-4) { this.hush(); this.next = 0; } for (const [n, level, pan] of said) { const f = one(n); if (f) this.play(f[0], (level ?? 1) * f[1], pan); }
    const c = q.c || []; if (this.next === 0) this.t = Math.min(this.t, t); this.t = t;
    while (this.next < c.length && c[this.next][0] <= t) { const [s, f, level, pan, sec] = c[this.next++]; if (t - s < LATE) this.play(f, level, pan, { until: sec }); }
    for (const [i, [a, b, f, level, pan, rate]] of (q.l || []).entries()) { const v = this.beds.get(i), on = t >= a && t < b; if (on && !v) { const n = this.play(f, level, pan, { loop: true, rate }); if (n) this.beds.set(i, n); } else if (!on && v) { this.beds.delete(i); this.fade(v, .35); } }
  }

  // ---------- ships under fire. shot(): right after a shot or an order. ship(): on every picture; it plays what is new in the simulation
  cue(name, now = performance.now() / 1000) { const q = SHIP[name]; if (!q || (this.rest.get(name) ?? -9) > now) return false; this.rest.set(name, now + q.rest); this.play(pick(q.f), q.level, (Math.random() - .5) * .3, { rate: q.rate, until: q.until }); return true; }
  warm() { this.want = true; if (!this.ctx || !this.on || this.warmed) return; this.warmed = true; for (const q of Object.values(SHIP)) for (const f of [q.f].flat()) this.get(f); }
  shot(u, gun) { const s = u.sim; if (!s) return; this.warm(); const old = this.seen.has(s), q = this.note(s), i = s.log.findIndex((x) => x.t >= s.t - 1e-6); if (!old) { q.n = i < 0 ? s.log.length : i; q.hits = s.hits - 1; } this.cue(gun); this.ship(u); }
  note(s) { let q = this.seen.get(s); if (!q) this.seen.set(s, q = s.t < .5 ? { n: 0, hits: 0, pods: 0, gas: 0 } : { n: s.log.length, hits: s.hits, pods: s.pods.length, gas: 0 }); return q; }
  ship(u) {
    const s = u?.sim; if (!u || !this.on) return; this.warm(); if (!s) return; const q = this.note(s), all = new Set(); if (s.hits > q.hits) all.add('pop'); q.hits = s.hits; if (s.pods.length > q.pods) all.add('pod'); q.pods = s.pods.length;
    let gas = 0; for (const b of s.bodies) if (b.vent > 0 && b.chunks.size) gas++; if (gas > q.gas) all.add('vent'); q.gas = gas;
    for (; q.n < s.log.length; q.n++) { const { kind, text } = s.log[q.n], n = SAYS.find(([k, r]) => k === kind && (!r || r.test(text))); if (n) all.add(n[2]); }
    if (all.has('magazine') || all.has('tank')) all.delete('pop'); let n = 0; for (const k of ORDER) if (all.has(k) && this.cue(k) && ++n > 2) break; // a slow page works out many seconds at once: then only the three largest events play
  }
  // ---------- a living port: ships that arrive, dock and cast off
  port(p) { const l = p?.log; if (!l || !this.on) return; this.warm(); const old = this.seen.get(p), end = l.at(-1); this.seen.set(p, end || {}); if (!old || old === end) return; const i = l.indexOf(old); for (const x of l.slice(i < 0 ? -3 : i + 1)) { const n = PORT.find(([k, r]) => k === x.kind && r.test(x.text)); if (n) this.cue(n[2]); } }
}
// what the simulation says (kind, words) -> name of a sound in SHIP
const SAYS = [['blast', /magazine|capacitor/i, 'magazine'], ['blast', /folder|breach|not known/i, 'breach'], ['blast', /reactor/i, 'reactor'], ['blast', null, 'tank'], ['part', /main hull/i, 'death'], ['part', null, 'part'], ['joint', null, 'bend'], ['mod', null, 'mod'], ['fire', null, 'pop'], ['cargo', /adrift|:/, 'cargo'], ['reactor', /failing|light inside/i, 'alarm'], ['reactor', /throws off/i, 'part'], ['reactor', /cold|shuts down|dark/i, 'dark']];
const PORT = [['traffic', /arrives|is back|leaves/, 'fold'], ['dock', /docks/, 'clamp'], ['dock', /casts off/, 'unclamp'], ['trouble', /sticks/, 'stuck'], ['crew', /lands|brings/, 'shuttle']];
const ORDER = ['breach', 'reactor', 'death', 'magazine', 'tank', 'part', 'dark', 'alarm', 'vent', 'mod', 'pod', 'cargo', 'pop', 'bend'];

// the middle of a sound as a ring: the end runs into the start with a slow change, so a loop has no gap and no click
// beat: seconds of one beat; the ring is then a whole number of beats long
function ring(c, b, beat) {
  const R = b.sampleRate, a = Math.floor(b.length * .12), n0 = Math.floor(b.length * .84) - a, w = beat && Math.floor((n0 / R - .25) / beat), n = w ? Math.round(w * beat * R) : n0 - Math.min(Math.floor(R * 1.2), Math.floor(n0 * .35)), x = Math.min(n0 - n, n), o = c.createBuffer(b.numberOfChannels, n, R);
  for (let k = 0; k < b.numberOfChannels; k++) { const s = b.getChannelData(k), d = o.getChannelData(k); for (let i = 0; i < n; i++) { const u = i < x ? i / x * Math.PI / 2 : 0; d[i] = i < x ? s[a + i] * Math.sin(u) + s[a + n + i] * Math.cos(u) : s[a + i]; } } return o;
}
