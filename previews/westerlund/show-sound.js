// Sound for everything that moves on the page: the films of the show room, the shots in the Ships tab and the living ports.
// A film plays by its own seconds (sound-cues.js). A ship under fire plays by what its simulation reports. The files are in audio/sfx/ (tools/music/westerlund_sfx.py and westerlund_sfx_arms.py).
// A film can say itself what happens. Two ways, both optional, on the view that make() returns (names: FILE in sound-cues.js; a wrong name does nothing):
//   view.cues = '1.5 rail .9 -.2; 7.1 hit .5; 10-13 laser .7'   the seconds are known: second or from-to, name, level, place left -1 to right 1. It replaces the line in sound-cues.js.
//   view.heard = []; then view.heard.push(['boom', .8, .2]) at the moment when it happens (name, level, place). The player empties the list on each picture.
// A browser gives no sound before the first click or key. After that sound is on, and the button "Sound" switches it off; the page keeps the choice.
import { BEAT, CUES, SHIP, one, read } from './sound-cues.js';
import { clearTouches, fallen } from './sound-fight.js';
import { Bus, away, family, files, retake, version } from './sound-bus.js';
import { WORLD_LEAD } from './sound-world.js';

const NONE = { c: [], l: [] }, KEEP = 330, LATE = .35, SAME = .08; // seconds of decoded sound kept (about 130 MB), seconds after which a missed cue stays silent, shortest pause between two equal sounds
const DRIFT = [1, .965, 1.03, .985, 1.045, .95], near = (x, a, b) => Math.min(b, Math.max(a, x)), pick = (l) => (Array.isArray(l) ? l[Math.floor(Math.random() * l.length)] : l);

// Several sounds lie one after the other in one file (tools/music/westerlund_pack.py). rows(): the list. bytes(): one version, cut out of its file
const got = async (url) => { const r = await fetch(url); if (!r.ok) throw Error(`${url} ${r.status}`); return r; }, packs = new Map(); let list = null;
export const rows = () => (list ??= got('audio/pack.json').then((r) => r.json()).catch((e) => { list = null; throw e; }));
export async function bytes(file) {
  const r = (await rows()).find((x) => x.file === file); if (!r) throw Error(`no sound ${file}`);
  if (!packs.get(r.pack)) packs.set(r.pack, got(`audio/pack/${r.pack}.mp3`).then((x) => x.arrayBuffer()).catch((e) => { packs.set(r.pack, null); throw e; }));
  return (await packs.get(r.pack)).slice(r.at[0], r.at[0] + r.at[1]);
}

// A page can play newer sounds in the place of old ones (sound-now.js): old file -> [new file, how much louder, seconds left out of its start; below 0: it waits]. A new file that is not there: the old one plays
const newer = new Map();
export function renew(now, takes) { for (const [f, n] of Object.entries(now)) newer.set(f, n); retake(takes); }
export function fit(c, b, [, loud, cut]) {
  const R = b.sampleRate, k = Math.round(cut * R), n = Math.max(1, b.length - k), o = c.createBuffer(b.numberOfChannels, n, R);
  for (let i = 0; i < b.numberOfChannels; i++) { const s = b.getChannelData(i), d = o.getChannelData(i); for (let j = Math.max(0, -k); j < n; j++) d[j] = s[j + k] * loud; if (k > 0) for (let j = 0, m = Math.min(n, 96); j < m; j++) d[j] *= j / m; } return o;
}

export class Sound {
  // state: the settings of the page (state.sound: false = off). keep: saves them
  constructor(state = {}, keep = () => {}) {
    Object.assign(this, { S: state, keep, ctx: null, files: new Map(), pin: new Set(), last: new Map(), key: null, t: -1, next: 0, beds: new Map(), run: true, seen: new WeakMap(), rest: new Map(), turn: 0 });
    const wake = () => { this.wake(); }; for (const k of ['pointerup', 'keydown']) addEventListener(k, wake, true); document.addEventListener('visibilitychange', () => this.power());
  }
  get on() { return this.S.sound !== false; }
  set on(v) { this.S.sound = v; this.keep(); if (!v) this.hush(); this.wake(); }
  button(el) { const b = el('button', { textContent: 'Sound', attr: { 'aria-pressed': this.on }, onclick: () => { this.on = !this.on; b.setAttribute('aria-pressed', this.on); } }); return b; }

  wake() {
    if (!this.on) { this.power(); return; }
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C({ latencyHint: 'interactive' }); this.bus = new Bus(c); this.load(); if (this.want) this.warm(); }
    this.power();
  }
  // a pause of the film stops the clock of the sound too, so each sound goes on where it was
  power() { const c = this.ctx; if (!c) return; const go = this.on && this.run && !document.hidden; if (go && c.state !== 'running') c.resume().catch(() => {}); else if (!go && c.state === 'running') c.suspend().catch(() => {}); }

  // ---------- files: fetched when a film opens, decoded one time, the oldest go first
  get(f) {
    let q = this.files.get(f); if (q && !(performance.now() - q.bad > 5000)) { /* a load that failed waits 5 s before the next try */ this.files.delete(f); this.files.set(f, q); return q; } q = { b: null, late: null }; this.files.set(f, q);
    const n = newer.get(f), read = (x) => bytes(`${x}.mp3`).then((d) => this.ctx.decodeAudioData(d)); (n ? read(n[0]).then((b) => fit(this.ctx, b, n), () => read(f)) : read(f)).then((b) => { q.b = b; if (f.includes('-hold.')) q.ring = ring(this.ctx, b, BEAT[f.replace('-hold', '').replace(/\.[AB]\./, '.')]); const w = q.late; if (w) for (const y of this.files.values()) if (y.late === w) y.late = null; q.late = null; if (w && this.ctx.currentTime - w[0] < LATE) this.play(...w[1]); }, () => { q.bad = performance.now(); });
    let sum = 0; for (const x of this.files.values()) sum += x.b?.duration || 0; if (sum > KEEP) for (const [k, x] of this.files) { if (sum <= KEEP) break; if (x.b && !this.pin.has(k)) { sum -= x.b.duration; this.files.delete(k); } } return q;
  }
  // a file, or all versions of a heavy sound. keep: it stays decoded until the next film opens
  fetchAll(f, keep) { for (const x of files(f)) { if (keep) this.pin.add(x); this.get(x); } }
  // the guns of a faction, before its ship fires for the first time
  arms(fleet) { if (this.ctx && this.on) for (const k of ['rail', 'spine', 'laser', 'beam', 'cells']) { const f = one(`${fleet}-${k}`); if (f) this.fetchAll(f[0]); } }
  load() { const c = this.ctx && this.on && this.list; if (c) for (const x of [...(c.c || []).map((q) => q[1]), ...(c.l || []).map((q) => q[2])]) this.fetchAll(x); if (this.ctx && this.on) for (const n of this.view?.names || []) { const f = one(n); if (f) this.fetchAll(f[0], true); } }

  // ---------- one voice. until: seconds after which it fades out. loop: the middle of the file, joined end to start
  play(f, level = 1, pan = 0, { until = 0, loop = false, rate, dist, since, event } = {}) {
    const c = this.ctx; if (!c || !this.on) return null; const h = family(f), now = c.currentTime, id = h ? h.key : f, [was, wasD] = this.last.get(id) ?? [-9, 0], D = h?.far ? away(level, dist) : h ? 0 : dist ?? 0; if (!loop && now - was < SAME && !(h && D < wasD - .2)) return null; // of two equal sounds the nearer one counts
    let x = !h ? f : loop ? (h.hold ? `heavy-${h.name}-hold.${h.world}.1` : f) : version(h, D), q = this.get(x); if (h) this.fetchAll(f);
    if (!q.b && h && !loop) { const o = files(f).find((y) => !/-(far|hold)\./.test(y) && this.files.get(y)?.b); if (o) q = this.get(x = o); } // another version is ready: it plays now
    if (!q.b) { if (!loop) { const w = [since ?? now, [f, level, pan, { until, rate, dist, event, since: since ?? now }]]; for (const y of h ? files(f) : [x]) if (!y.includes('-hold')) this.get(y).late = w; } return null; // the version that is ready first plays
    }
    if (!loop) this.last.set(id, [now, D]);
    const beat = BEAT[f.replace(/\.[AB]\./, '.')], b = loop ? (q.ring ??= ring(c, q.b, beat)) : q.b, a = q.b.duration * .12, from = loop && h?.hold === 2 && beat ? Math.max(0, Math.ceil(a / beat) * beat - a - .004) : event && h ? Math.max(0, (WORLD_LEAD[f.replace(/\.[AB]\./, '.')] || 0) - .03) : 0; // an event is now: the part before the blow is left out. // a battery starts with the first blow of a beat
    if (loop && h?.hold === 1) this.play(f, level, pan, { dist }); // a beam starts with its blow, then the steady part goes on
    const L = level * (h || now - was >= .3 ? 1 : .75) * (h && !loop ? (D >= .7 && x.includes('-far') ? 1.8 : 1) * 10 ** ((Math.random() - .5) * .15) : 1);
    return this.bus.play(b, { level: L, pan, dist: loop ? Math.min(D, .65) : D, prio: h ? h.prio : loop ? 0 : 1, loop, until, from, far: x.includes('-far'), rate: rate ?? (loop ? 1 : h ? .97 + Math.random() * .06 : now - was > 6 ? 1 : DRIFT[this.turn++ % DRIFT.length]) });
  }
  say(name, level = 1, pan = 0, dist) { if (!this.run) return; /* a paused film would keep the sounds and play them together */ const f = one(name); if (f) this.play(f[0], level * f[1], pan, { dist, event: true }); }
  fade(v, sec, after = 0) { this.bus.fade(v, sec, after); }
  hush(sec = .05) { this.beds.clear(); for (const q of this.files.values()) q.late = null; this.bus?.calm(sec); }

  // ---------- films. The show room calls film() when a version opens, at() on every picture, stop() when it closes
  fresh() { clearTouches(); } // the test run before a film makes bounces that nobody may hear
  film(key, view = {}) { this.stop(); this.key = key; this.view = view; this.list = view.cues ? read(view.cues) : CUES[key]; clearTouches(); this.pin.clear(); this.t = -1; this.next = 0; this.run = true; this.load(); this.power(); }
  stop() { this.key = this.list = this.view = null; this.hush(); this.run = true; this.power(); }
  at(t, play) {
    if (this.run !== play) { this.run = play; this.power(); } const q = this.list || NONE, said = [...(this.view?.heard?.splice(0) || []), ...fallen()]; if (!this.ctx || !this.on || !play) { if (t < this.t) { this.hush(); this.next = 0; } this.t = t; return; }
    if (t < this.t - 1e-4) { this.hush(); this.next = 0; } for (const [n, level, pan, dist] of said) this.say(n, level ?? 1, pan, dist);
    const c = q.c || []; if (this.next === 0) this.t = Math.min(this.t, t); this.t = t;
    while (this.next < c.length && c[this.next][0] <= t) { const [s, f, level, pan, sec] = c[this.next++]; if (t - s < LATE) this.play(f, level, pan, { until: sec }); }
    for (const [i, [a, b, f, level, pan, rate]] of (q.l || []).entries()) { const v = this.beds.get(i), on = t >= a && t < b; if (on && !v) { const n = this.play(f, level, pan, { loop: true, rate }); if (n) this.beds.set(i, n); } else if (!on && v) { this.beds.delete(i); this.fade(v, .35); } }
  }

  // ---------- ships under fire. shot(): right after a shot or an order. ship(): on every picture; it plays what is new in the simulation
  cue(name, now = performance.now() / 1000) { const q = SHIP[name]; if (!q || (this.rest.get(name) ?? -9) > now) return false; this.rest.set(name, now + q.rest); this.play(pick(q.f), q.level, (Math.random() - .5) * .3, { rate: q.rate, until: q.until, event: true }); return true; }
  warm() { this.want = true; if (!this.ctx || !this.on || this.warmed) return; this.warmed = true; for (const q of Object.values(SHIP)) for (const f of [q.f].flat()) this.fetchAll(f); }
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
