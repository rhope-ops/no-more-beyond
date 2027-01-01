// The sound of the firing solution: the storm sounds (tools/music/storm_game.py) put together from what happens in the fight, and the music. Nothing here decides anything: without a file, without a speaker, the fight goes on.
//   const ears = new Ears()   ears.wake(): in a press of the player   ears.hear(e): an event of lock.js   ears.step(S): once for each picture, S = { f, stage, lesson, over, paused }   ears.tick(full)   ears.burn(on)
//   ears.needs(f): load what this fight needs, as soon as it is known   ears.flip() → on or off   ears.loud(0 … 1)   ears.knob() → a button and a slider for the page
// Without step() all of it still sounds, but from the middle, at one distance, and slow time does not slow it.
// ---------- WHO SOUNDS LIKE WHAT. Change a name here and the fight sounds different. The names are files: sounds/<name>-1.mp3 … (as many as SOUNDS says)
// A line with several names: they take turns, never the same twice in a row, and what happens may ask for one of them (hear()). "use all of it" (the Maintainer, 2026-12-28): each version of the sound board has its place here
export const WAYS = {
  light: ['gun-exu', 'gun-a', 'gun-b', 'gun-c'], // Union, beside the barrels, down range (its growl comes later), the hull howls
  lance: ['lance', 'lance-a', 'lance-b'], siege: ['siege-exu', 'lance-b'], // held breath (his pick), lightning, the keel; the siege gun of a capital ship
  beam: ['beam-exu', 'beam-a', 'beam-b', 'beam-c'], great: ['great-exu', 'beam-c'], // Union, plasma cutter, waterjet, lance
  missile: ['missile-exu', 'missile-a', 'missile-b', 'missile-c'], // Union, hot launch, cold launch, howlers
  shield: ['wall', 'ice', 'field'], broken: ['tear', 'ice-breaks', 'field-breaks'], // storm wall, lake of ice, overloaded field
  own: ['roof', 'armour', 'pierced'], death: ['death', 'keel', 'silence'], // tin roof, armour, pierced; storm, along the keel, silence first
};
export const LOADS = { lance: 'breath', 'lance-a': 'creep', 'lance-b': 'load', 'siege-exu': 'load' }; // how a great gun loads while you aim
export const CAST = { battery: 'slug-exu', echo: 'roll-exu', hull: 'bite', patter: 'patter', part: 'piece' };
// every other weapon: <weapon>-<maker>-<S|M|L>. The maker is the first three letters of the ship's model (exuPship2), the size is that of the ship. Some have a name of their own
export const MAKERS = ['std', 'exu', 'jsn', 'spc', 'nmb', 'uic', 'gfd', 'mma', 'cng', 'asi', 'xft'], NAMED = { 'beam-exu-M': 'beam-exu', 'beam-exu-L': 'great-exu', 'beam-cng-S': 'beam-cng', 'beam-cng-M': 'heavy-cng', 'rail-exu-M': 'slug-exu', 'rail-exu-L': 'siege-exu', 'missiles-exu-M': 'missile-exu' };
export const TUNES = { battle: ['nothing-between-us', 'no-quarter', 'every-gun', 'blackout-run', 'black-doors', 'teeth'] /* a new one for each fight */, flight: ['through-the-dust', 'twilight-lane', 'the-long-way-down', 'hull-song', 'gold-and-dust', 'far-from-every-star'] /* the lesson and the end */ };
import { victoryCue } from './victory-stats.js';
// three songs for each enemy (tools/music/westerlund_factions.py): while you stalk each other, the full fight, the end. "3 total for each faction that play when fighting against them" (the Maintainer, 2026-12-28)
// The one who has the most hull on the other side gives the songs. A maker who is not here, or a file that is not there: a piece of TUNES.battle
export const SONGS = {
  cng: ['quorum', 'the-ayes-have-it', 'motion-to-adjourn'],
  asi: ['sample-size', 'recalculating', 'residual'],
  jsn: ['bulkhead', 'blast-doors', 'no-second-warning'],
  exu: ['four-abreast', 'by-right', 'the-line-advances'],
};
export const TURNS = { stalk: 30 /* s without a hit, and the fight song comes anyway */, end: .35 /* of all their hull is left */, stay: 8 /* bars that a song plays at least */, four: 960 / 174 /* s: they are all 174 beats a minute, and the next one comes in where four bars end */ };
// takes, how loud (loudest 400 ms in LUFS, at the ear, for a thing that is close), how many at once, and how much one differs from the next (pitch)
export const SOUNDS = {
  'gun-exu': [3, -23.5, 2, .03], 'gun-a': [2, -23.5, 2, .03], 'gun-b': [2, -25, 2, .03], growl: [2, -25.5, 2, .03], 'gun-c': [2, -23.5, 2, .03], 'roll-exu': [3, -30, 2, .05], 'slug-exu': [4, -21.5, 6, .05], lance: [3, -16.5, 2, .02], 'lance-a': [2, -16.5, 2, .02], 'lance-b': [2, -16.5, 2, .02], 'siege-exu': [3, -15.5, 2, .02],
  'missile-exu': [6, -24, 6, .06], 'missile-a': [5, -24, 6, .08], 'missile-b': [5, -24, 6, .08], 'missile-c': [5, -24, 6, .08], 'beam-exu': [4, -21.5, 3, .04], 'beam-a': [2, -21.5, 3, .05], 'beam-b': [2, -21.5, 3, .05], 'beam-c': [2, -20.5, 3, .04], 'great-exu': [3, -19, 2, .02], 'beam-cng': [4, -22.5, 4, .06], 'heavy-cng': [4, -21, 3, .04],
  wall: [4, -20.5, 4, .07], ice: [3, -21, 4, .07], field: [3, -21, 4, .03], tear: [2, -19, 2, .04], 'ice-breaks': [2, -19, 2, .04], 'field-breaks': [2, -19, 2, .03], bite: [4, -23, 5, .08], patter: [3, -28.5, 3, .1], roof: [4, -17.5, 3, .05], armour: [3, -17.5, 3, .05], pierced: [3, -17.5, 3, .05], piece: [3, -20.5, 2, .06], death: [3, -11, 3, .03], keel: [2, -11, 2, .02], silence: [2, -11, 2, .02], boost: [3, -20.5, 2, .05], burn: [2, -17.5, 1, .02],
  breath: [1, -22, 1, 0], creep: [1, -24, 1, 0], load: [1, -22, 1, 0], cut: [1, -21, 1, 0], tick: [3, -29, 2, .02], tock: [2, -25, 2, .02], solved: [2, -23, 2, .02], dry: [1, -28, 1, .04], flare: [1, -26, 5, .04], opens: [1, -20, 1, 0], lock: [6, -22, 3, 0] /* six steps, not six takes */, strain: [1, -27, 1, 0], slip: [1, -24, 1, .03], slows: [1, -21, 1, 0], snap: [1, -22, 1, 0],
};
for (const [cat, l] of Object.entries({ gun: [-23.5, -22, -19.5], rail: [-23, -21, -16.5], missiles: [-26, -24, -20.5], beam: [-22.5, -21, -18.5] })) for (const w of MAKERS) ['S', 'M', 'L'].forEach((z, i) => { const n = `${cat}-${w}-${z}`; if (!NAMED[n]) SOUNDS[n] = [2, l[i], 4 - i, .06]; });
// what is hit, by its maker (tools/music/storm_fall.py): <kind>-<maker>. Your own ship keeps the sounds of WAYS, so that you know which of the two is hit
for (const [kind, v] of Object.entries({ shield: [3, -20.5, 4, .05], broken: [2, -18.5, 2, .03], hull: [3, -22.5, 5, .06], death: [2, -11, 4, .02] })) for (const w of MAKERS) if (w !== 'std') SOUNDS[`${kind}-${w}`] = v;
const MOST = 26 /* voices */, TUNE = { battle: -25.5, flight: -24 } /* LUFS */, HAVE = { battle: -15, flight: -19 }, FIRST = new Set([...WAYS.death, ...WAYS.lance, ...WAYS.siege, ...WAYS.broken, ...Object.keys(SOUNDS).filter((n) => /^(broken|death)-/.test(n)), 'lock', 'opens', 'strain']) /* never cut off for another one */, LATE = .34 /* s: down range, the growl comes after the rip */;
const dies = (n) => WAYS.death.includes(n) || n.startsWith('death-');
const db = (x) => 10 ** (x / 20), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), kept = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* not kept */ } };
// how a ship sounds from here. far: metres → quieter, duller, later
export const from = (far) => ({ db: -8.5 * clamp(Math.log2(Math.max(1, far / 1300)) / 2), cut: Math.min(20000, 15000 * (1300 / Math.max(700, far)) ** 1.15), wait: Math.min(.22, far / 22000) });
// slow time: half speed is only a little lower and quieter. When time nearly stands still, all sinks
export const slowed = (rate) => (rate >= .4 ? { pitch: 1 - .12 * (1 - Math.min(1, rate)) / .6, db: -2.5 * (1 - Math.min(1, rate)) / .6, cut: 20000 } : { pitch: .88 - .30 * (1 - rate / .4), db: -2.5 - 6 * (1 - rate / .4), cut: 900 + 19100 * (rate / .4) ** 2 });
// who built ship s, how large its guns are, and the sound of one of its weapons. what: slug, beam, missile, light
const maker = (s, or) => { const w = String(s?.model || '').slice(0, 3); return MAKERS.includes(w) ? w : or; }, size = (s) => ({ fighter: 'S', escort: 'S', cruiser: 'M', capital: 'L' }[s?.has?.ship || s?.kind] || 'M'), CAT = { slug: 'rail', beam: 'beam', missile: 'missiles', light: 'gun' };
export const weapon = (what, who, z) => { const n = `${CAT[what] || 'rail'}-${who}-${z}`; return NAMED[n] || n; };
// the names of the sounds that a fight needs. f: the fight. A ship of another maker brings its own. s.arms: what it fires besides beams, if it does
// whom you fight: the maker with the most hull. How far the fight is: 0 before the first hit, 1, 2 when little of them is left
export function foe(f) { const n = {}; for (const s of f.s || f.foes) { const m = s !== f.me && s.k !== 0 && !s.mate ? maker(s) : null; if (m) n[m] = (n[m] || 0) + (s.full || 1); } return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null; }
export function stage(f, blood) { let all = 0, left = 0; for (const s of f.s) if (s.k && !s.mate) { all += s.full || 0; left += s.gone ? 0 : s.hull || 0; } return blood && all && left < all * TURNS.end ? 2 : blood || f.t > TURNS.stalk ? 1 : 0; }
export function needs(f) {
  const big = f.big > 1, W = WAYS, l = new Set(), put = (...n) => { for (const x of n) l.add(x); }, w = maker(f.me, 'exu'), small = f.me.len < 300;
  if (w === 'exu') { put(...W.light, 'growl', CAST.echo, CAST.battery, ...(big ? W.siege : small ? [] : W.lance), ...(big ? W.great : W.beam), ...W.missile); if (!small) for (const n of big ? W.siege : W.lance) put(LOADS[n]); } else put(weapon('light', w, 'S'), weapon('slug', w, size(f.me)), weapon('slug', w, small ? 'M' : 'L'), weapon('beam', w, size(f.me)), weapon('missile', w, 'M'));
  put(...Object.values(CAST), ...W.shield, ...W.broken, ...W.own, ...W.death, 'breath', 'boost', 'burn', 'tick', 'tock', 'solved', 'dry', 'flare', 'slows', 'snap'); for (const s of f.foes) for (const a of s.arms || ['beam']) put(weapon(a, maker(s, 'cng'), size(s))); for (const s of f.mates || []) put(weapon('light', maker(s, 'exu'), size(s)));
  for (const s of [...f.foes, ...(f.mates || [])]) { const m = maker(s); if (m && m !== 'std') put(...['shield', 'broken', 'hull', 'death'].map((k) => `${k}-${m}`)); }
  if (f.spine) put('lock', 'slip'); if (f.how.chain) put('opens', 'lock', 'strain', 'slip'); if (f.how.paint === 'key') put('cut', 'opens'); return [...l];
}
export class Ears {
  constructor() { this.on = kept('nmb-fight-sound', '1') !== '0'; this.level = clamp(+kept('nmb-fight-volume', '.7') || 0); this.bufs = new Map(); this.wait = new Map(); this.voices = []; this.last = {}; this.past = {}; this.f = null; this.s = { pitch: 1, db: 0, cut: 20000 }; this.rate = 1; this.low = false; this.tunes = {}; this.lost = new Set(); this.knobs = []; this.mood = null; this.turns0 = {}; this.blows = {}; this.leans = null; }
  // which of the versions comes now: the one that is asked for, if it was not the last one, or the one that waits longest
  turn(what, ask) { const l = this.turns0[what] ??= WAYS[what].map((n) => [Math.random(), n]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), has = l.filter((x) => this.bufs.has(`${x}-1`) || this.bufs.has(`${x}-2`)), free = has.length ? has : l /* a file that is not there yet does not leave a gun without a sound */, n = free.includes(ask) && l.at(-1) !== ask ? ask : free.find((x) => x !== l.at(-1)) ?? free[0]; l.splice(l.indexOf(n), 1); l.push(n); return n; }
  // what only the maker of ship k has: its shield, its hull, its end. Nothing for the own ship, for a ship without a maker, or while the file is not there: then the common sound plays
  its(kind, k) { const m = k ? maker(this.f?.s?.[k]) : null, n = `${kind}-${m}`; return m && SOUNDS[n] && [1, 2].some((i) => this.bufs.has(`${n}-${i}`)) ? n : null; }
  // shots that arrive together are one blow and sound alike
  blow(what, k, ask) { const q = this.blows[`${what}${k}`], t = this.c.currentTime; if (q && t - q.t < .35 && t - q.from < 1.2) { q.t = t; return q.n; } const n = this.turn(what, ask); this.blows[`${what}${k}`] = { t, from: t, n }; return n; }
  // ---------- the way out: world (what slow time pulls down) and front (scenes, signs) → all → a limiter that looks ahead → the volume. The music has its own way in
  wake() {
    if (!this.on) return; if (this.c) { if (this.c.state === 'suspended' && !globalThis.document?.hidden) this.c.resume?.()?.catch?.(() => 0); return; } try {
      const c = this.c = new AudioContext({ latencyHint: 'interactive' }), gain = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }; this.vol = gain(this.level ** 1.6, c.destination); this.all = gain(1); this.front = gain(1, this.all); this.world = gain(1); this.air = c.createBiquadFilter(); this.air.type = 'lowpass'; this.air.frequency.value = 20000; this.air.Q.value = .5; this.world.connect(this.air); this.air.connect(this.all); this.song = gain(1, this.all); this.guard();
      this.book = fetch('sounds/sounds.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((l) => (this.has = l)); globalThis.document?.addEventListener?.('visibilitychange', () => { if (document.hidden) c.suspend?.(); else if (this.on) c.resume?.(); }); if (this.want) this.needs(this.want); this.tune(this.mood || 'flight');
    } catch { this.c = null; }
  }
  // nothing may go over the top, however much happens at once. Until the worklet is there, or when it does not come, the browser's own compressor stands in: as a wall, and without the level that it adds by itself
  guard() {
    const { c, all, vol } = this, k = c.createDynamicsCompressor?.(), g = c.createGain(); if (k) { k.threshold.value = -4; k.knee.value = 0; k.ratio.value = 20; k.attack.value = .001; k.release.value = .16; g.gain.value = db(-2.6); all.connect(k); k.connect(g); g.connect(vol); } else all.connect(vol);
    c.audioWorklet?.addModule?.(new URL('./lock-ears-wall.js', import.meta.url)).then(() => { const w = new AudioWorkletNode(c, 'wall', { outputChannelCount: [2] }); all.disconnect(); all.connect(w); w.connect(vol); this.wall = w; }).catch(() => 0);
  }
  loud(v) { this.level = clamp(v); keep('nmb-fight-volume', String(this.level)); if (this.level > 0 && !this.on) this.flip(); this.vol?.gain.setTargetAtTime(this.on ? this.level ** 1.6 : 0, this.c.currentTime, .03); this.show(); }
  flip() { this.on = !this.on; keep('nmb-fight-sound', this.on ? '1' : '0'); if (this.on) this.wake(); this.vol?.gain.setTargetAtTime(this.on ? this.level ** 1.6 : 0, this.c.currentTime, .03); this.show(); return this.on; }
  // a button and a slider. The page may ask for as many as it has places for them
  knob() {
    const d = document, box = d.createElement('div'), b = d.createElement('button'), i = d.createElement('input'); box.className = 'row sound'; b.type = 'button'; i.type = 'range'; i.min = 0; i.max = 100; i.setAttribute('aria-label', 'Volume'); box.append(b, i); b.addEventListener('click', (e) => { e.stopPropagation(); this.flip(); }); i.addEventListener('input', () => { this.wake(); this.loud(i.value / 100); }); this.knobs = this.knobs.filter((q) => q.b.isConnected !== false).slice(-3); this.knobs.push({ b, i }); this.show(); return box;
  }
  show() { for (const { b, i } of this.knobs) { b.textContent = this.on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', String(this.on)); i.value = String(Math.round(this.level * 100)); } }
  // ---------- files
  load(file) {
    if (this.bufs.has(file)) return Promise.resolve(this.bufs.get(file)); if (!this.c) return Promise.resolve(null); if (!this.wait.has(file)) this.wait.set(file, (async () => { try { const r = await fetch(`sounds/${file}.mp3`); if (!r.ok) throw new Error(`${r.status}`); const b = await this.c.decodeAudioData(await r.arrayBuffer()); this.bufs.set(file, b); return b; } catch { this.lost.add(file); return null; /* the fight goes on without it. The next fight asks again */ } finally { this.wait.delete(file); } })()); return this.wait.get(file);
  }
  needs(f) { if (!f) return null; this.lost.clear(); const l = needs(f).flatMap((n) => Array.from({ length: SOUNDS[n][0] }, (_, i) => `${n}-${i + 1}`)); if (!this.c) { this.want = f; return null; } for (const x of [...this.bufs.keys()]) if (!x.startsWith('music-') && !l.includes(x)) this.bufs.delete(x); /* what only the last fight had goes: a second of sound is 384 KB */ const todo = [...l], next = async () => { while (todo.length) await this.load(todo.shift()); }; this.songs = SONGS[foe(f)] || null; if (this.songs) this.next = this.songs[0]; else if (!TUNES.battle.includes(this.next)) this.next = this.pick('battle'); const done = Promise.all([1, 2, 3, 4, 5, 6].map(next)), tune = this.next; done.then(() => this.load(`music-${tune}`)); return done; }
  // ---------- one sound. o: db, pan −1 … 1, cut (Hz), wait (s), rate (pitch), front: not slowed, loop, only: seconds until it stops
  play(name, o = {}) {
    const { c } = this, S = SOUNDS[name]; if (!c || !this.on || !S) return null; const [takes, want, most, play] = S; let i = o.take ?? Math.floor(Math.random() * takes); if (o.take == null && takes > 1) { const old = this.past[name]; while (i === this.last[name] || (takes > 3 && i === old)) i = (i + 1) % takes; } const file = `${name}-${i + 1}`, j = this.bufs.has(file) ? i : Array.from({ length: takes }, (_, k) => k).find((k) => this.bufs.has(`${name}-${k + 1}`)), b = this.bufs.get(`${name}-${(j ?? i) + 1}`); if (!b) { if (!this.lost.has(file)) this.load(file); return null; } this.past[name] = this.last[name]; this.last[name] = i;
    const lead = this.has?.lead?.[name] || 0 /* some makers need a moment before the shot. What of it does not fit before the shot is left out */, t = c.currentTime + Math.max(0, (o.wait || 0) - lead), from0 = (o.skip || 0) + Math.max(0, lead - (o.wait || 0)), motor = WAYS.missile.includes(name), mine = this.voices.filter((v) => motor ? WAYS.missile.includes(v.name) : v.name === name); if (mine.length >= (motor ? 8 : most) /* all versions together, or a held row takes the voices of the hits */) this.end(mine[0], name.startsWith('missile') ? .35 : .04); /* a motor flies away, it is not cut off */ if (this.voices.length >= MOST) { const q = this.voices.filter((v) => !FIRST.has(v.name) && !v.loop).sort((a, z) => a.db - z.db)[0]; if (q) { if (q.db > want + (o.db || 0) && !FIRST.has(name)) return null; this.end(q, .03); } }
    const s = c.createBufferSource(), g = c.createGain(), have = this.has?.[name]?.[j] ?? -15, wild = takes > 1 ? 1.5 * (Math.random() - .5) : 0, soft = !dies(name) && c.currentTime < (this.after || 0) ? -4 : 0 /* a ship is dying: it has the word */, level = want + (o.db || 0) + wild + soft, rate = (o.rate || 1) * (1 + play * 2 * (Math.random() - .5)); s.buffer = b; s.loop = !!o.loop; g.gain.value = db(level - have); let q = s; q.connect(g); q = g; if (o.cut && o.cut < 19000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut; f.Q.value = .5; q.connect(f); q = f; } if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); q.connect(p); q = p; } q.connect(o.front ? this.front : this.world);
    const v = { name, file, s, g, have, db: level, rate, front: !!o.front, loop: s.loop, t }; s.playbackRate.value = rate * (v.front ? 1 : this.s.pitch); s.start(t, from0); s.onended = () => { this.voices = this.voices.filter((x) => x !== v); }; this.voices.push(v); this.heard?.({ ...o, ...v, skip: from0 }); if (o.only) this.end(v, .04, o.only); return v;
  }
  end(v, secs = .03, wait = 0) { if (!v || v.over) return; v.over = true; const t = Math.max(this.c.currentTime + wait, v.t); v.g.gain.cancelScheduledValues?.(t); v.g.gain.setValueAtTime(db(v.db - v.have), t); v.g.gain.linearRampToValueAtTime(0, t + secs); try { v.s.stop(t + secs + .01); } catch { /* it had stopped */ } if (!wait) this.voices = this.voices.filter((x) => x !== v); this.gone?.(v, t, secs); }
  // a ship dies: all that sounds now steps back
  back(by) { const t = this.c.currentTime; this.after = t + 2.5; for (const v of this.voices) if (!v.over && !dies(v.name)) { v.db += by; v.g.gain.setTargetAtTime(db(v.db - v.have), t, .04); this.sinks?.(v, t, by); } }
  // the music makes room
  // the floor: where it stays as long as a scene, a chain or a pause lasts. A short duck comes back to it
  duck(by, hold = .4, back = .8) { if (!this.c) return; const t = this.c.currentTime; if (t < (this.ducks || 0) && by >= (this.by || 0)) return; this.by = by; this.ducks = t + hold; this.room(back); }
  floor(v) { if (v === (this.low0 || 0)) return; this.low0 = v; if (this.c) this.room(1); }
  room(back) { const t = this.c.currentTime, g = this.song.gain, low = this.low0 || 0, busy = t < (this.ducks || 0), to = busy ? Math.min(this.by, low) : low; g.cancelScheduledValues?.(t); g.setTargetAtTime(db(to), t, to < 0 ? .025 : back / 3); if (busy && to < low) g.setTargetAtTime(db(low), this.ducks, back / 3); this.made?.(t, to, busy ? this.ducks : 0, low, back); }
  // ---------- the music: one piece at a time, from one into the next
  pick(mood) { const l = TUNES[mood], k = mood === 'battle' ? 'nmb-fight-tune' : 'nmb-fight-tune-flight', n = (Number(this.tunes[mood] ?? kept(k, '-1')) + 1) % l.length || 0; this.tunes[mood] = n; keep(k, String(n)); return l[n]; }
  tune(mood, again = false) {
    if (this.mood === mood && !again && (this.playing || this.coming)) return; this.mood = mood; if (!this.c) return; const id = mood === 'battle' ? (this.next ?? this.pick(mood)) : this.pick(mood), turn = this.turns = (this.turns || 0) + 1, b = this.bufs.get(`music-${id}`); if (mood === 'battle') this.next = null; if (b) { this.coming = false; this.sing(id, mood, b); } else { this.coming = true; this.load(`music-${id}`).then((x) => { if (turn !== this.turns) return; this.coming = false; if (!x && this.songs?.includes(id)) { this.songs = null; this.tune(mood, true); } else this.sing(id, mood, x); }); }
  }
  // the next song of the same enemy, when the fight is that far: loaded early, and it comes in on the beat
  follow(f, t) {
    const p = this.playing, l = this.songs; if (!p || !l || this.mood !== 'battle') return; p.run = (p.run || 0) + Math.min(.25, t - (p.seen ?? t)) * (p.pitch ?? 1); p.seen = t; const now = l.indexOf(p.id); if (now < 0 || now === l.length - 1) return;
    const far = Math.max(now, stage(f, this.blood)), id = l[Math.max(now + 1, far)]; this.then = id; if (!this.bufs.has(`music-${id}`)) { if (!this.lost.has(`music-${id}`)) this.load(`music-${id}`); return; } if (far === now || p.run + .15 < TURNS.stay * TURNS.four / 4) return;
    const wait = (TURNS.four - p.run % TURNS.four) / (p.pitch ?? 1); if (wait < .12) this.sing(id, 'battle', this.bufs.get(`music-${id}`), wait);
  }
  sing(id, mood, b, wait = null) {
    const { c } = this, t = c.currentTime + (wait || 0), old = this.playing; if (old) { old.g.gain.setTargetAtTime(0, t, wait != null ? .02 : mood === 'battle' ? .25 : .9); old.s.stop(t + 6); this.playing = null; } if (!b) return;
    const s = c.createBufferSource(), g = c.createGain(), lift = TUNE[mood] - (this.has?.[`music-${id}`]?.[0] ?? HAVE[mood]); s.buffer = b; s.loop = true; if (Object.values(SONGS).flat().includes(id)) s.loopEnd = Math.floor(b.duration / TURNS.four * 4 + .01) * TURNS.four / 4; /* back to the start on the beat: whole bars, without the last echo */ g.gain.value = 0; g.gain.setTargetAtTime(db(lift), t, wait != null ? .004 : mood === 'battle' ? .05 : 1.2); s.connect(g); g.connect(this.song); s.start(t); this.playing = { id, s, g }; for (const k of [...this.bufs.keys()]) if (k.startsWith('music-') && k !== `music-${id}` && k !== `music-${this.next}` && k !== `music-${this.then}`) this.bufs.delete(k); /* a piece takes 20 MB */ this.sung?.({ id, mood, t, lift });
  }
  // ---------- once for each picture: where everything is, how fast time runs, which music
  step(S) {
    const f = S?.f || null; if (f !== this.f) { this.f = f; this.leans = null; this.blows = {}; this.hits = {}; this.skin = {}; this.loaded = this.tubes = null; this.hush1(); if (this.steel) { this.end(this.steel, .05); this.steel = null; } this.stopBurst(true); for (const q of Object.values(this.flares || {})) this.end(q.v, .03); this.flares = {}; this.blood = false; this.then = null; if (f) { this.needs(f); if (!S.lesson) this.tune('battle', true); } } if (S?.over || S?.lesson || !f) { if (this.mood !== 'flight') this.tune('flight'); } else if (f && this.mood !== 'battle') this.tune('battle');
    this.S = S; if (!this.c) return; if (this.b && (!f || S.paused || 'brush' in S && !S.brush)) this.burn(false); const scene = !!f?.frozen, still = !!(f && (S.paused || scene)); this.floor(!f ? 0 : f.painting?.chain ? -9 : S.paused ? -8 : scene ? -7 : 0); if (!f) return;
    const rate = S.paused ? .1 : scene ? .12 : f.over ? 1 : f.rate, t = this.c.currentTime, w = slowed(rate); if (S.paused) this.low = false; else if (rate < .25) this.low = true; else if (this.low && rate > .34) { this.low = false; if (!f.over) this.play('snap', { front: true }); } // time is back
    if (Math.abs(w.pitch - this.s.pitch) > .004 || Math.abs(w.db - this.s.db) > .1) { const back = w.pitch > this.s.pitch, k = back ? .03 : .09; this.s = w; this.world.gain.setTargetAtTime(db(w.db), t, k); this.air.frequency.setTargetAtTime(w.cut, t, k); for (const v of this.voices) if (!v.front) v.s.playbackRate.setTargetAtTime(v.rate * w.pitch, t, k); this.slow?.(w, t, k); }
    const m = scene ? .9 : rate < .4 ? w.pitch : 1; if (this.playing && Math.abs(m - (this.playing.pitch ?? 1)) > .01) { this.playing.pitch = m; this.playing.s.playbackRate.setTargetAtTime(m, t, m < 1 ? .12 : .04); } // the music sinks when time nearly stands still. The small slow moments leave it alone
    if (!f.over && !S.paused) this.follow(f, t); const h = this.held; if (h && (f.t >= h.until || still)) this.stopBurst(still);
    // a chain lasts: the steel under load, harder with each lock
    if (!f.painting?.chain) { if (this.leans != null && !still) this.leans = null; } const hold = f.painting?.chain && !S.paused && this.leans != null; if (!hold && this.steel) { this.end(this.steel, .12); this.steel = null; } else if (hold && !this.steel) this.steel = this.play('strain', { front: true, loop: true, db: Math.min(6, this.leans) }); else if (hold && this.steel.lean !== this.leans) { const v = this.steel; v.lean = this.leans; v.db = SOUNDS.strain[1] + Math.min(6, 1.2 * v.lean); v.g.gain.setTargetAtTime(db(v.db - v.have), t, .05); this.leant?.(v, t); }
    // who is about to fire: the charge climbs until the shot. While the fight stands still it is quiet, and then it goes on from the same place
    const l = this.flares ??= {}; for (const [k, q] of Object.entries(l)) { const e = f.s[k]?.flare; if (!e || e.from !== q.from || f.s[k].gone || still) { this.end(q.v, .03); if (!still) delete l[k]; else q.v = null; } else if (q.v) q.v.s.playbackRate.setTargetAtTime(Math.max(.4, f.rate) * q.v.rate, t, .02); }
    if (!still) for (const s of f.foes) if (s.flare && !s.gone && !l[s.k]?.v && !l[s.k]?.done) { const left = s.flare.hit - f.t, v = left > .08 ? this.play('flare', { pan: this.at(s.k).pan, front: true, ...(s.flare.great ? { rate: .7, db: 4 } : {}) /* all their beams: deeper and louder, it says that this one counts */, skip: Math.max(0, .85 - left * (s.flare.great ? .7 : 1)) }) : null; l[s.k] = { v, from: s.flare.from, done: !v }; }
  }
  // where ship k is for the ear. In a scene the eye is close to the ship that is hit
  at(k) {
    const { f, S } = this; if (!f?.at || !k || !f.s?.[k]) return { db: 0, pan: 0, front: !!f?.frozen }; if (f.frozen) return { db: 0, pan: 0, front: true }; let pan = 0, far = 2600; try { const [a, b] = [f.at(k), f.at(0)]; far = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); const m = S?.stage?.see?.(a); if (m) { pan = (m.x / (globalThis.innerWidth || 1440)) * 2 - 1; pan = m.front ? clamp(pan, -1, 1) * .8 : pan > 0 ? -.8 : .8; } } catch { /* from the middle, then */ } return { pan, ...from(far / (f.big || 1)) }; // a capital ship fights from farther away, in larger measures
  }
  // the light guns fire until the picture stops them. now: at once, with the growl that would come after
  stopBurst(now = false) { const h = this.held; if (!h) return; this.held = null; this.end(h.v, .03); if (h.late) this.end(h.late, .05, now ? 0 : LATE); this.play(CAST.echo, h.o); }
  spray(o, until) { const n = this.turn('light'), v = this.play(n, o), late = v && n === 'gun-b' ? this.play('growl', { ...o, wait: (o.wait || 0) + LATE }) : null; if (!v) return; if (until != null) this.held = { v, late, until, o: { db: 0, front: o.front } }; else { const w = (o.wait || 0) + .75; this.end(v, .03, w); if (late) this.end(late, .05, w + LATE); this.play(CAST.echo, { ...o, wait: w }); } }
  // ---------- what happened
  hear(e) {
    if (e.kind === 'hit' || e.kind === 'struck') this.blood = true; // the stalking is over
    if (!this.c || !this.on) return; const { f } = this, own = !e.k, rate = Math.max(.25, f?.frozen ? 1 : f?.rate ?? 1), wait = e.go != null && e.t != null ? Math.max(0, (e.go - e.t) / rate) : 0;
    switch (e.kind) {
      case 'shot': {
        const s = f?.s?.[e.k], a = { ...this.at(e.k) }, scene = e.go == null; if (scene) this.hush1(); if (!own) { const mate = !!s?.mate, what = mate && e.gun === 'light' ? 'light' : e.what; if (what === 'light' && e.j) return; /* one burst, not two */ this.play(weapon(what, maker(s, mate ? 'exu' : 'cng'), size(s)), { ...a, wait: wait + (mate || e.to ? a.wait || 0 : 0) /* what hits you is heard when it hits */, db: a.db + (mate ? -4 : e.to ? -5 : 0) }); return; }
        const big = (f?.big || 1) > 1, small = (f?.me?.len || 602) < 300, who = maker(f?.me, 'exu'), o = { front: scene, wait, db: scene ? (big ? -5.5 : -3) : 0 /* all of them in one instant */ }, side = { port: -.35, star: .35 }[e.gun] || 0;
        if (who !== 'exu') { this.play(weapon(e.what, who, e.what === 'light' ? 'S' : e.gun === 'lance' ? (small ? 'M' : 'L') : e.what === 'missile' ? 'M' : size(f.me)), { ...o, pan: e.what === 'missile' ? (e.j % 2 ? .5 : -.5) : side }); if (e.what !== 'light' && e.what !== 'missile') this.duck(e.gun === 'lance' ? -10 : -5, e.gun === 'lance' ? 1.1 : .5); return; }
        if (e.what === 'missile') { // one volley, one kind. As long as the trigger is held it is a row: no fixed order, from tube to tube, and the first launches are the loudest. e.sound: the game chooses the version, one for each type of missile
          const t = this.c.currentTime + wait, near = t - (this.lit ?? -9) < .6, n = this.row = near ? (this.row || 0) + (e.j ? 0 : 1) : 0 /* a volley of four is one step */; this.lit = t; if (WAYS.missile.includes(e.sound)) this.tubes = e.sound; else if (!e.j || !this.tubes) { if (n) { const there = WAYS.missile.filter((x) => this.bufs.has(`${x}-1`) || this.bufs.has(`${x}-2`)), l = there.filter((x) => x !== this.tubes); this.tubes = l[Math.floor(Math.random() * l.length)] ?? there[0] ?? this.turn('missile'); } else this.tubes = this.turn('missile'); }
          this.play(this.tubes, { ...o, db: o.db - Math.min(3, .75 * n), pan: ((n + (e.j || 0)) % 2 ? 1 : -1) * (.3 + .4 * Math.random()) }); }
        else if (e.what === 'beam') { const n = this.turn(big ? 'great' : 'beam'); this.play(n, big && n === 'beam-c' ? { ...o, db: o.db + 1.5, rate: .82 } : o); this.duck(-4, .5); } else if (e.what === 'light') { this.stopBurst(true); this.spray(o, f && e.go != null ? e.go + .72 + .16 * Math.random() : null); }
        else if (e.gun === 'lance') { const n = small ? CAST.battery : this.loaded || this.turn(big ? 'siege' : 'lance'); this.loaded = null; this.play(n, o); this.duck(small ? -5 : -10, small ? .5 : 1.1, 1.4); } else for (let j = 0, n = scene ? (big ? 5 : small ? 2 : 3) : 1; j < n; j++) { this.play(CAST.battery, { ...o, wait: wait + [0, .12, .27, .38, .54][j] /* never even: large guns, not an automatic rifle */, pan: side, rate: big ? .84 : small ? 1.22 : 1, db: (big ? 1.5 : small ? -2 : 0) + (scene ? (big ? -6 : -3.5) : 0) }); this.duck(-5, .5); } return; }
      case 'hit': { const a = this.at(e.k), s = f?.s?.[e.k], l = (this.hits ??= {}); l[e.k] = e; if (e.held > (e.bite || 1) * .5) this.guard1(e.k, e.what, s, { ...a, db: a.db + (e.what === 'light' ? -7 : -1) }); else this.play(e.what === 'light' ? CAST.patter : this.its('hull', e.k) || CAST.hull, a); return; }
      // the own hull: it goes through (a part may break), it only grazes, or the plates hold
      case 'struck': { const n = 20 * Math.log10(clamp(e.share ?? 1, .3, 1)), a = this.at(e.by), pan = (a.pan || 0) * .4, in0 = (e.bite || 1) - (e.held || 0); if (e.held > (e.bite || 1) * .5) this.guard1(0, 'beam', f?.me, { pan, db: 2 + n }); if (in0 > (e.bite || 1) * .3) this.play(this.blow('own', 0, in0 > 14 && !(e.held > 0) ? 'pierced' : e.share < 1 ? 'roof' : 'armour'), { pan, db: n }); if (e.great) { this.play(CAST.part, { pan, db: 4, rate: .75 }); this.duck(-13, 1.6, 1.6); } else this.duck(-6, .5); return; }
      case 'broke': this.play(this.its('broken', e.k) || this.turn('broken', { ice: 'ice-breaks', field: 'field-breaks', wall: 'tear' }[this.skin?.[e.k]]), this.at(e.k)); return;
      case 'part': { const a = this.at(e.k); this.play(CAST.part, own ? { db: 1 } : { ...a, db: a.db + 1 }); return; }
      // one blow took half of it, or the shot that you aimed: silence first. A large ship: along the keel. Else the storm
      case 'beaten': case 'mate': { const a = this.at(e.k), s = f?.s?.[e.k], h = this.hits?.[e.k], one = h && (h.what === 'aimed' || h.what !== 'chain' && h.bite - h.held >= .5 * (s?.full || 1e9)); const n = this.its('death', e.k) || this.turn('death', one ? 'silence' : size(s) !== 'S' ? 'keel' : 'death'); this.back(-9); this.play(n, { ...a, db: a.db * .12, cut: a.cut && Math.max(7000, a.cut) }); this.duck(n === 'silence' ? -16 : -10, 2.2, 2.5); return; }
      case 'lost': this.stopBurst(true); this.back(-9); this.play(this.turn('death', 'keel'), { front: true, db: 1 }); if (e.why !== 'struck') this.play('pierced', { front: true }); /* else the blow that did it sounds already */ this.duck(-14, 4, 3); return;
      case 'aim': { this.stopBurst(true); if (e.brief) return; const g = f && f.me?.len >= 300 && maker(f.me, 'exu') === 'exu' && (!e.guns?.length || e.guns.some((x) => x.id === 'lance')) ? (this.loaded = this.turn(f.big > 1 ? 'siege' : 'lance')) : null; this.hush1(); this.breath = this.play(LOADS[g] || 'breath', { front: true, rate: .95 }); return; }
      case 'fire': if (e.perfect) this.play('solved', { front: true }); return; case 'empty': this.play('dry', { front: true }); return;
      case 'close': this.play('opens', { front: true, db: -5 }); return; /* 'flare': step() plays it, because it knows how long the shot still takes */
      case 'perfect': this.play('boost'); this.play('solved', { front: true, rate: 1.12, db: -3 }); return; case 'good': this.play('boost', { db: -3 }); return; case 'early': this.play('boost', { db: -8, rate: .84 }); this.play('dry', { front: true }); return; case 'burn': this.play('burn'); this.duck(-6, 1.2, 1.5); return;
      // a chain. No tone climbs: with each lock the breech slams with more mass, its pawl goes a tooth further, the steel is under more load (step()), and the blow is harder
      case 'chain': this.leans = 0; this.play('opens', { front: true }); this.duck(-9, 1.2, 1.2); return; /* and it stays down: floor() */
      // each hit brings in more: the light guns under it, from the third the beam, from the fifth the missiles. The last blow is the heaviest, and then it is nearly still
      case 'strike': { const n = Math.max(1, e.hits || 1), front = true, exu = maker(f?.me, 'exu') === 'exu', big = f?.big > 1, z = size(f?.me), arm = (what, way) => (exu ? this.turn(way) : weapon(what, maker(f?.me, 'exu'), z)); this.leans = n; this.play('lock', { front, take: Math.min(SOUNDS.lock[0], n) - 1, rate: 1 - .012 * Math.max(0, n - SOUNDS.lock[0]), db: Math.min(3.5, .6 * (n - 1)) }); this.play(this.its('hull', e.k) || CAST.hull, { front, wait: .13, db: Math.min(5, -2 + n), rate: Math.max(.72, 1.06 - .035 * n) });
        if (n > 1) this.play(arm('light', 'light'), { front, wait: .06, db: Math.min(-3, -9 + n) }); if (n >= 3) this.play(arm('beam', big ? 'great' : 'beam'), { front, wait: .04, db: Math.min(-2, -7 + n * .6), rate: .94 }); if (n >= 5) { this.play(arm('missile', 'missile'), { front, wait: .02, db: -4 }); this.play(this.its('hull', e.k) || CAST.hull, { front, wait: .62, db: 1, rate: .74 }); }
        if (e.last) { this.play(CAST.part, { front, wait: .15, db: 5, rate: .74 }); this.play(this.its('hull', e.k) || CAST.hull, { front, wait: .15, db: 5, rate: .62 }); this.duck(-15, .9, 1.8); } return; }
      // the gun along the spine wakes in three steps, each a heavier breech, and with the third one it draws its charge. A break in the row: it lets go
      case 'mark': this.play('lock', { front: true, take: Math.min(6, 2 * e.n) - 1, rate: .78, db: -3 + e.n }); return; case 'spun': { const n = this.loaded = this.turn(f?.big > 1 ? 'siege' : 'lance'); this.hush1(); this.breath = this.play(LOADS[n] || 'breath', { front: true, rate: .9, db: 2 }); return; } case 'unmarked': if (e.why !== 'gone') this.play('slip', { front: true, rate: .7, db: -3 }); return;
      case 'step': if (e.n) this.play('tock', { ...this.at(e.k), front: true, rate: .8 - .1 * e.n, db: 2 * e.n }); return; // theirs
      case 'nospine': case 'nomissiles': this.play('dry', { front: true }); return; case 'rack': this.play('tick', { front: true }); return; case 'dark': this.play('field-breaks', { ...this.at(e.k), rate: .8 }); return; case 'held-still': this.play('tear', { ...this.at(e.k), rate: .6 }); return;
      case 'landed': if (e.great && !f?.s?.[e.k]?.gone) { this.play('keel', { front: true, db: -4 }); this.duck(-14, 2, 2); } return;
      case 'slip': this.play('slip', { front: true }); return; case 'heavy': this.play('slows', { front: true }); return; default:
    }
  }
  // a shield takes a hit. A slug: the storm wall. Light rounds: cracks in ice. A beam: the field hums, higher when less of it is left. A maker with a shield of its own has that one for all three
  guard1(k, what, s, o) { const own = this.its('shield', k); if (own) { this.play(own, { ...o, rate: what === 'light' ? 1.08 : what === 'beam' ? 1 + .22 * (1 - clamp((s?.sh ?? 1) / (s?.top || 1))) : 1 }); return; } const n = this.blow('shield', k, what === 'beam' ? 'field' : what === 'light' ? 'ice' : 'wall'); (this.skin ??= {})[k] = n; this.play(n, n === 'field' ? { ...o, rate: 1 + .5 * (1 - clamp((s?.sh ?? 1) / (s?.top || 1))) } : o); }
  // stop any playing or pending victory call cleanly (e.g., when starting a new fight)
  stopVictory() {
    this._vt = (this._vt || 0) + 1;
    if (this.vict && this.c) {
      const { s, g } = this.vict, t = this.c.currentTime;
      try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .05); s.stop(t + .06); } catch { /* ended */ }
    }
    this.vict = null;
  }
  // play the graded victory call (tools/music/westerlund_victory_recorded.py) after a won fight, ducking music underneath
  async victory(faction, efficiency, onStart) {
    this.stopVictory();
    const tok = this._vt;
    const cue = victoryCue(faction, efficiency);
    if (!this.c || !this.on) { onStart?.(cue); return cue; }
    let played = cue;
    let b = await this.load(cue.file);
    if (!b && cue.fallback !== cue.file) {
      b = await this.load(cue.fallback);
      if (b) played = victoryCue('neutral', efficiency);
    }
    if (tok !== this._vt) return played;
    if (!b || !this.c || !this.on) { onStart?.(played); return played; }
    this.duck(-14, played.duration + 0.4, 1.4);
    const { c } = this, t = c.currentTime, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b;
    g.gain.value = db([-19, -17, -15][played.grade.index] - (this.has?.[played.file]?.[0] ?? -17));
    s.connect(g).connect(this.front);
    s.start(t);
    this.vict = { cue: played, s, g, t };
    s.onended = () => { if (this.vict?.s === s) this.vict = null; };
    onStart?.(played);
    this.won?.({ cue: played, t });
    return played;
  }
  // the guns speak: the breath stops at once
  hush1() { if (this.breath) { this.end(this.breath, .012); this.breath = null; } }
  tick(full) { this.play(full ? 'tock' : 'tick', { front: true }); }
  burn(on) { if (on && !this.b) this.b = this.play('cut', { front: true, loop: true }); else if (!on && this.b) { this.end(this.b, .08); this.b = null; } }
}
