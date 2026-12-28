// The sound of the firing solution: the storm sounds (tools/music/storm_game.py) put together from what happens in the fight, and the music. Nothing here decides anything: without a file, without a speaker, the fight goes on.
//   const ears = new Ears()   ears.wake(): in a press of the player   ears.hear(e): an event of lock.js   ears.step(S): once for each picture, S = { f, stage, lesson, over, paused }   ears.tick(full)   ears.burn(on)
//   ears.needs(f): load what this fight needs, as soon as it is known   ears.flip() → on or off   ears.loud(0 … 1)   ears.knob() → a button and a slider for the page
// Without step() all of it still sounds, but from the middle, at one distance, and slow time does not slow it.
// ---------- WHO SOUNDS LIKE WHAT. One table: change a name here and the fight sounds different. The names are files: sounds/<name>-1.mp3 … (as many as `takes` says)
export const CAST = {
  ours: { light: 'gun-exu', echo: 'roll-exu', battery: 'slug-exu', lance: 'lance' /* the held breath: his pick */, siege: 'siege-exu', beam: 'beam-exu', great: 'great-exu', missile: 'missile-exu' }, // the Extrasolar Union
  theirs: { escort: 'beam-cng', cruiser: 'heavy-cng' }, // The Congress
  hit: { shield: 'wall', broken: 'tear', hull: 'bite', light: 'patter', own: 'roof', part: 'piece', death: 'death' },
};
export const TUNES = { battle: ['nothing-between-us', 'no-quarter', 'every-gun', 'blackout-run', 'black-doors'] /* a new one for each fight */, flight: ['through-the-dust'] };
// takes, how loud (loudest 400 ms in LUFS, at the ear, for a thing that is close), how many at once, and how much one differs from the next (pitch)
export const SOUNDS = {
  'gun-exu': [3, -23.5, 2, .03], 'roll-exu': [3, -30, 2, .05], 'slug-exu': [4, -21.5, 6, .05], lance: [3, -16.5, 2, .02], 'siege-exu': [3, -15.5, 2, .02], 'missile-exu': [4, -24, 5, .06], 'beam-exu': [4, -21.5, 3, .04], 'great-exu': [3, -19, 2, .02], 'beam-cng': [4, -22.5, 4, .06], 'heavy-cng': [4, -21, 3, .04],
  wall: [4, -20.5, 4, .07], tear: [2, -19, 2, .04], bite: [4, -23, 5, .08], patter: [3, -28.5, 3, .1], roof: [4, -17.5, 3, .05], piece: [3, -20.5, 2, .06], death: [3, -11, 3, .03], boost: [3, -20.5, 2, .05], burn: [2, -17.5, 1, .02],
  breath: [1, -22, 1, 0], cut: [1, -21, 1, 0], tick: [1, -31, 2, 0], tock: [1, -27, 2, 0], solved: [1, -25, 2, 0], dry: [1, -28, 1, .04], flare: [1, -26, 5, .04], opens: [1, -21, 1, 0], lock: [1, -21, 3, 0], slip: [1, -24, 1, .03], slows: [1, -21, 1, 0], snap: [1, -22, 1, 0],
};
const MOST = 26 /* voices */, TUNE = { battle: -25.5, flight: -24 } /* LUFS */, HAVE = { battle: -15, flight: -19 }, FIRST = new Set(['death', 'lance', 'siege-exu', 'tear', 'lock', 'opens']) /* never cut off for another one */, STEPS = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20, 22, 24]; // of a chain, in half tones
const db = (x) => 10 ** (x / 20), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), kept = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* not kept */ } };
// how a ship sounds from here. far: metres → quieter, duller, later
export const from = (far) => ({ db: -8.5 * clamp(Math.log2(Math.max(1, far / 1300)) / 2), cut: Math.min(20000, 15000 * (1300 / Math.max(700, far)) ** 1.15), wait: Math.min(.22, far / 22000) });
// slow time: half speed is only a little lower and quieter. When time nearly stands still, all sinks
export const slowed = (rate) => (rate >= .4 ? { pitch: 1 - .12 * (1 - Math.min(1, rate)) / .6, db: -2.5 * (1 - Math.min(1, rate)) / .6, cut: 20000 } : { pitch: .88 - .30 * (1 - rate / .4), db: -2.5 - 6 * (1 - rate / .4), cut: 900 + 19100 * (rate / .4) ** 2 });
// the names of the sounds that a fight needs. f: the fight
export function needs(f) {
  const { ours: O, theirs: T, hit: H } = CAST, big = f.big > 1, l = new Set([O.light, O.echo, O.battery, big ? O.siege : f.me.len < 300 ? O.battery : O.lance, big ? O.great : O.beam, O.missile, ...Object.values(H), 'breath', 'boost', 'burn', 'tick', 'tock', 'solved', 'dry', 'flare', 'slows', 'snap']); for (const s of f.foes) l.add(T[s.kind] || T.escort); if (f.how.chain) for (const n of ['opens', 'lock', 'slip']) l.add(n); if (f.how.paint === 'key') l.add('cut').add('opens'); return [...l];
}
export class Ears {
  constructor() { this.on = kept('nmb-fight-sound', '1') !== '0'; this.level = clamp(+kept('nmb-fight-volume', '.7') || 0); this.bufs = new Map(); this.wait = new Map(); this.voices = []; this.last = {}; this.f = null; this.s = { pitch: 1, db: 0, cut: 20000 }; this.rate = 1; this.low = false; this.tunes = {}; this.asked = new Set(); this.knobs = []; this.mood = null; this.scene = false; }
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
    if (this.bufs.has(file)) return Promise.resolve(this.bufs.get(file)); if (!this.c) return Promise.resolve(null); if (!this.wait.has(file)) this.wait.set(file, (async () => { try { const r = await fetch(`sounds/${file}.mp3`); if (!r.ok) throw new Error(`${r.status}`); const b = await this.c.decodeAudioData(await r.arrayBuffer()); this.bufs.set(file, b); return b; } catch { return null; /* the fight goes on without it. The next fight asks again */ } finally { this.wait.delete(file); } })()); return this.wait.get(file);
  }
  needs(f) { if (!f) return null; const l = needs(f).flatMap((n) => Array.from({ length: SOUNDS[n][0] }, (_, i) => `${n}-${i + 1}`)); if (!this.c) { this.want = f; return null; } const todo = [...l], next = async () => { while (todo.length) await this.load(todo.shift()); }; this.next ??= this.pick('battle'); const done = Promise.all([1, 2, 3, 4, 5, 6].map(next)), tune = this.next; done.then(() => this.load(`music-${tune}`)); return done; }
  // ---------- one sound. o: db, pan −1 … 1, cut (Hz), wait (s), rate (pitch), front: not slowed, loop, only: seconds until it stops
  play(name, o = {}) {
    const { c } = this, S = SOUNDS[name]; if (!c || !this.on || !S) return null; const [takes, want, most, play] = S; let i = Math.floor(Math.random() * takes); if (takes > 1 && i === this.last[name]) i = (i + 1) % takes; const file = `${name}-${i + 1}`, b = this.bufs.get(file) || Array.from({ length: takes }, (_, k) => this.bufs.get(`${name}-${k + 1}`)).find(Boolean); if (!b) { this.load(file); return null; } this.last[name] = i;
    const t = c.currentTime + Math.max(0, o.wait || 0), mine = this.voices.filter((v) => v.name === name); if (mine.length >= most) this.end(mine[0], .04); if (this.voices.length >= MOST) { const q = this.voices.filter((v) => !FIRST.has(v.name) && !v.loop).sort((a, z) => a.db - z.db)[0]; if (q) { if (q.db > want + (o.db || 0) && !FIRST.has(name)) return null; this.end(q, .03); } }
    const s = c.createBufferSource(), g = c.createGain(), have = this.has?.[name]?.[i] ?? -15, wild = takes > 1 ? 1.5 * (Math.random() - .5) : 0, soft = name !== CAST.hit.death && c.currentTime < (this.after || 0) ? -4 : 0 /* a ship is dying: it has the word */, level = want + (o.db || 0) + wild + soft, rate = (o.rate || 1) * (1 + play * 2 * (Math.random() - .5)); s.buffer = b; s.loop = !!o.loop; g.gain.value = db(level - have); let q = s; q.connect(g); q = g; if (o.cut && o.cut < 19000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut; f.Q.value = .5; q.connect(f); q = f; } if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); q.connect(p); q = p; } q.connect(o.front ? this.front : this.world);
    const v = { name, file, s, g, have, db: level, rate, front: !!o.front, loop: s.loop, t }; s.playbackRate.value = rate * (v.front ? 1 : this.s.pitch); s.start(t, o.skip || 0); s.onended = () => { this.voices = this.voices.filter((x) => x !== v); }; this.voices.push(v); this.heard?.({ ...o, ...v }); if (o.only) this.end(v, .04, o.only); return v;
  }
  end(v, secs = .03, wait = 0) { if (!v || v.over) return; v.over = true; const t = Math.max(this.c.currentTime + wait, v.t); v.g.gain.cancelScheduledValues?.(t); v.g.gain.setValueAtTime(db(v.db - v.have), t); v.g.gain.linearRampToValueAtTime(0, t + secs); try { v.s.stop(t + secs + .01); } catch { /* it had stopped */ } if (!wait) this.voices = this.voices.filter((x) => x !== v); this.gone?.(v, t, secs); }
  // a ship dies: all that sounds now steps back
  back(by) { const t = this.c.currentTime; this.after = t + 2.5; for (const v of this.voices) if (!v.over && v.name !== CAST.hit.death) { v.db += by; v.g.gain.setTargetAtTime(db(v.db - v.have), t, .04); this.sinks?.(v, t, by); } }
  // the music makes room
  // the floor: where it stays as long as a scene, a chain or a pause lasts. A short duck comes back to it
  duck(by, hold = .4, back = .8) { if (!this.c) return; const t = this.c.currentTime; if (t < (this.ducks || 0) && by >= (this.by || 0)) return; this.by = by; this.ducks = t + hold; this.room(back); }
  floor(v) { if (v === (this.low0 || 0)) return; this.low0 = v; if (this.c) this.room(1); }
  room(back) { const t = this.c.currentTime, g = this.song.gain, low = this.low0 || 0, busy = t < (this.ducks || 0), to = busy ? Math.min(this.by, low) : low; g.cancelScheduledValues?.(t); g.setTargetAtTime(db(to), t, to < 0 ? .025 : back / 3); if (busy && to < low) g.setTargetAtTime(db(low), this.ducks, back / 3); this.made?.(t, to, busy ? this.ducks : 0, low, back); }
  // ---------- the music: one piece at a time, from one into the next
  pick(mood) { const l = TUNES[mood]; if (l.length < 2) return l[0]; const n = (Number(kept('nmb-fight-tune', '-1')) + 1) % l.length || 0; keep('nmb-fight-tune', String(n)); return l[n]; }
  async tune(mood, again = false) {
    if (this.mood === mood && !again && this.playing) return; this.mood = mood; if (!this.c) return; const id = mood === 'battle' ? (this.next ?? this.pick(mood)) : this.pick(mood), turn = this.turns = (this.turns || 0) + 1; if (mood === 'battle') this.next = null; const b = await this.load(`music-${id}`); if (turn !== this.turns) return; const { c } = this, t = c.currentTime, old = this.playing; if (old) { old.g.gain.setTargetAtTime(0, t, mood === 'battle' ? .25 : .9); old.s.stop(t + 6); this.playing = null; } if (!b) return;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(db(TUNE[mood] - HAVE[mood]), t, mood === 'battle' ? .05 : 1.2); s.connect(g); g.connect(this.song); s.start(t); this.playing = { id, s, g }; for (const k of [...this.bufs.keys()]) if (k.startsWith('music-') && k !== `music-${id}` && k !== `music-${this.next}`) this.bufs.delete(k); /* a piece takes 20 MB */ this.sung?.({ id, mood, t });
  }
  // ---------- once for each picture: where everything is, how fast time runs, which music
  step(S) {
    const f = S?.f || null; if (f !== this.f) { this.f = f; this.stopBurst(); for (const q of Object.values(this.flares || {})) this.end(q.v, .03); this.flares = {}; if (f) { this.needs(f); if (!S.lesson) this.tune('battle', true); } } if (S?.over || S?.lesson || !f) { if (this.mood !== 'flight') this.tune('flight'); } else if (f && this.mood !== 'battle') this.tune('battle');
    this.S = S; if (!this.c) return; if (this.b && (!f || S.paused || 'brush' in S && !S.brush)) this.burn(false); const scene = !!f?.frozen, still = !!(f && (S.paused || scene)); this.floor(!f ? 0 : f.painting?.chain ? -9 : S.paused ? -8 : scene ? -7 : 0); if (!f) return;
    const rate = S.paused ? .1 : scene ? .12 : f.over ? 1 : f.rate, t = this.c.currentTime, w = slowed(rate); if (S.paused) this.low = false; else if (rate < .25) this.low = true; else if (this.low && rate > .34) { this.low = false; if (!f.over) this.play('snap', { front: true }); } // time is back
    if (Math.abs(w.pitch - this.s.pitch) > .004 || Math.abs(w.db - this.s.db) > .1) { const back = w.pitch > this.s.pitch, k = back ? .03 : .09; this.s = w; this.world.gain.setTargetAtTime(db(w.db), t, k); this.air.frequency.setTargetAtTime(w.cut, t, k); for (const v of this.voices) if (!v.front) v.s.playbackRate.setTargetAtTime(v.rate * w.pitch, t, k); this.slow?.(w, t, k); }
    const m = scene ? .9 : rate < .4 ? w.pitch : 1; if (this.playing && Math.abs(m - (this.playing.pitch ?? 1)) > .01) { this.playing.pitch = m; this.playing.s.playbackRate.setTargetAtTime(m, t, m < 1 ? .12 : .04); } // the music sinks when time nearly stands still. The small slow moments leave it alone
    const h = this.held; if (h && (f.t >= h.until || still)) this.stopBurst();
    // who is about to fire: the charge climbs until the shot. While the fight stands still it is quiet, and then it goes on from the same place
    const l = this.flares ??= {}; for (const [k, q] of Object.entries(l)) { const e = f.s[k]?.flare; if (!e || e.from !== q.from || f.s[k].gone || still) { this.end(q.v, .03); if (!still) delete l[k]; else q.v = null; } else if (q.v) q.v.s.playbackRate.setTargetAtTime(Math.max(.4, f.rate) * q.v.rate, t, .02); }
    if (!still) for (const s of f.foes) if (s.flare && !s.gone && !l[s.k]?.v && !l[s.k]?.done) { const left = s.flare.hit - f.t, v = left > .08 ? this.play('flare', { pan: this.at(s.k).pan, front: true, skip: Math.max(0, .85 - left) }) : null; l[s.k] = { v, from: s.flare.from, done: !v }; }
  }
  // where ship k is for the ear. In a scene the eye is close to the ship that is hit
  at(k) {
    const { f, S } = this; if (!f?.at || !k || !f.s?.[k]) return { db: 0, pan: 0, front: !!f?.frozen }; if (f.frozen) return { db: 0, pan: 0, front: true }; let pan = 0, far = 2600; try { const [a, b] = [f.at(k), f.at(0)]; far = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); const m = S?.stage?.see?.(a); if (m) { pan = (m.x / (globalThis.innerWidth || 1440)) * 2 - 1; pan = m.front ? clamp(pan, -1, 1) * .8 : pan > 0 ? -.8 : .8; } } catch { /* from the middle, then */ } return { pan, ...from(far / (f.big || 1)) }; // a capital ship fights from farther away, in larger measures
  }
  stopBurst() { const h = this.held; if (!h) return; this.held = null; this.end(h.v, .03); this.play(CAST.ours.echo, h.o); }
  // ---------- what happened
  hear(e) {
    if (!this.c || !this.on) return; const { ours: O, theirs: T, hit: H } = CAST, { f } = this, own = !e.k, rate = Math.max(.25, f?.frozen ? 1 : f?.rate ?? 1), wait = e.go != null && e.t != null ? Math.max(0, (e.go - e.t) / rate) : 0;
    switch (e.kind) {
      case 'shot': {
        const s = f?.s?.[e.k], a = { ...this.at(e.k) }, scene = e.go == null; if (scene) this.hush1(); if (e.k && !s?.mate) { const n = T[s?.kind] || T.escort; this.play(n, { ...a, wait: wait + (e.to ? a.wait || 0 : 0) /* what hits you is heard when it hits */, db: a.db + (e.to ? -5 : 0) }); return; } if (!own) { this.play(O.battery, { ...a, wait: wait + (a.wait || 0), db: a.db - 6, rate: 1.22 }); return; }
        const big = (f?.big || 1) > 1, small = (f?.me?.len || 602) < 300, o = { front: scene, wait, db: scene ? (big ? -5.5 : -3) : 0 /* all of them in one instant */ }; if (e.what === 'missile') this.play(O.missile, { ...o, pan: (e.j % 2 ? .5 : -.5) });
        else if (e.what === 'beam') { this.play(big ? O.great : O.beam, o); this.duck(-4, .5); } else if (e.what === 'light') { this.stopBurst(); const v = this.play(O.light, o); if (v) { if (f && e.go != null) this.held = { v, until: e.go + .72 + .16 * Math.random(), o: { db: 0, front: scene } }; else { this.end(v, .03, wait + .75); this.play(O.echo, { ...o, wait: wait + .75 }); } } }
        else if (e.gun === 'lance') { this.play(big ? O.siege : small ? O.battery : O.lance, o); this.duck(small ? -5 : -10, small ? .5 : 1.1, 1.4); } else for (let j = 0, n = scene ? (big ? 5 : small ? 2 : 3) : 1; j < n; j++) { this.play(O.battery, { ...o, wait: wait + j * .1, pan: e.gun === 'port' ? -.35 : e.gun === 'star' ? .35 : 0, rate: big ? .84 : small ? 1.22 : 1, db: (big ? 1.5 : small ? -2 : 0) + (scene ? (big ? -6 : -3.5) : 0) }); this.duck(-5, .5); } return; }
      case 'hit': { const a = this.at(e.k); if (e.held > (e.bite || 1) * .5) this.play(H.shield, { ...a, db: a.db + (e.what === 'light' ? -7 : -1) }); else this.play(e.what === 'light' ? H.light : H.hull, a); return; }
      case 'struck': { const n = 20 * Math.log10(clamp(e.share ?? 1, .3, 1)), a = this.at(e.by), pan = (a.pan || 0) * .4; if (e.held > (e.bite || 1) * .5) this.play(H.shield, { pan, db: 2 + n }); if ((e.bite || 1) - (e.held || 0) > (e.bite || 1) * .3) this.play(H.own, { pan, db: n }); this.duck(-6, .5); return; }
      case 'broke': this.play(H.broken, this.at(e.k)); return;
      case 'part': { const a = this.at(e.k); this.play(H.part, own ? { db: 1 } : { ...a, db: a.db + 1 }); return; }
      case 'beaten': case 'mate': { const a = this.at(e.k); this.back(-9); this.play(H.death, { ...a, db: a.db * .12, cut: a.cut && Math.max(7000, a.cut) }); this.duck(-10, 2.2, 2.5); return; } case 'lost': this.stopBurst(); this.back(-9); this.play(H.death, { front: true, db: 1 }); this.play(H.own, { front: true }); this.duck(-14, 4, 3); return;
      case 'aim': this.stopBurst(); if (!e.brief) this.breath = this.play('breath', { front: true, rate: .95 }); return;
      case 'fire': if (e.perfect) this.play('solved', { front: true }); return; case 'empty': this.play('dry', { front: true }); return;
      case 'close': this.play('opens', { front: true, db: -5 }); return; /* 'flare': step() plays it, because it knows how long the shot still takes */
      case 'perfect': this.play('boost'); this.play('solved', { front: true, rate: 1.335, db: -2 }); return; case 'good': this.play('boost', { db: -3 }); return; case 'early': this.play('boost', { db: -8, rate: .84 }); this.play('dry', { front: true }); return; case 'burn': this.play('burn'); this.duck(-6, 1.2, 1.5); return;
      // a chain. Each lock is higher and shorter than the last, and each blow is harder
      case 'chain': this.play('opens', { front: true }); this.duck(-9, 1.2, 1.2); return; /* and it stays down: floor() */
      case 'strike': { const n = Math.max(1, e.hits || 1), up = STEPS[Math.min(STEPS.length, n) - 1]; this.play('lock', { front: true, rate: 2 ** (up / 12), only: .5 * .86 ** (n - 1) + .06, db: Math.min(3, .4 * n) }); this.play(H.hull, { front: true, wait: .13, db: Math.min(5, -2 + n), rate: Math.max(.72, 1.06 - .035 * n) }); if (e.last) this.play(H.part, { front: true, wait: .15, db: 2 }); return; }
      case 'slip': this.play('slip', { front: true }); return; case 'heavy': this.play('slows', { front: true }); return; default:
    }
  }
  // the guns speak: the breath stops at once
  hush1() { if (this.breath) { this.end(this.breath, .012); this.breath = null; } }
  tick(full) { this.play(full ? 'tock' : 'tick', { front: true }); }
  burn(on) { if (on && !this.b) this.b = this.play('cut', { front: true, loop: true }); else if (!on && this.b) { this.end(this.b, .08); this.b = null; } }
}
