// The sound of the game page, on the engine of the shipyard (show-sound.js, sound-bus.js; they do not change). The page makes one and calls frame() on each picture.
//   const ears = new GameSound(state, keep);   state: the settings of the page. ears.panel(): the two buttons. ears.join(view): a fight opens. ears.look(page): after each change of the page. ears.ui(name): a sound of the interface
// The fight says what happens (FightEar in sound-fight.js). Here each ship gets its true distance and side, and a ship that the player cannot see stays silent. What a hull does comes through Sound.ship(), as for a ship under fire in the shipyard.
// Time stands still: all voices fade, a low console stays. A browser gives no sound before the first click or key. A file that is missing is silent, and nobody hears of it.
import { Sound, bytes, rows } from './show-sound.js';
import { BEAT, SHIP, one } from './sound-cues.js';
import { FightEar, clearTouches, fallen } from './sound-fight.js';
import { ARMS, Bus, FLEETS, files } from './sound-bus.js';
import { fieldOf } from './game-hex.js';
import { Score, PIECES } from './game-music.js';

const near = (x, a, b) => Math.min(b, Math.max(a, x)), clock = () => performance.now() / 1000, KEEP = 150; // seconds of decoded sound that stay when no fight needs them (about 55 MB)
// ---------- which files the page can play. slim(): two near versions of each sound and three of a gun are enough, the others give way to them, so a fight needs less memory
const GUN = new RegExp(`^heavy-(${FLEETS.join('|')})(${Object.keys(ARMS).join('|')})\\.`), slim = (f) => { const m = /^(heavy-[a-z0-9]+\.[AB]\.)(\d+)$/.exec(f), n = GUN.test(f) ? 3 : 2; return m && +m[2] > n ? `${m[1]}${(m[2] - 1) % n + 1}` : f; };
const KNOWN = new Map();
export const needs = (f) => KNOWN.get(f) ?? KNOWN.set(f, [...new Set(files(f).filter((x) => (!x.includes('-hold.') || /drive-hold/.test(x)) && !(x.includes('-far.') && close().has(f))).map(slim))]).get(f); // only an engine goes on and on in the game; a sound of the interface is never far away
const HULL = new Set(['tank', 'magazine', 'reactor', 'breach', 'part', 'death', 'dark', 'alarm', 'vent', 'pod', 'cargo']); // what a hull says and the log of the fight does not
export const UI = ['select', 'ack', 'cannot', 'warn', 'fitted', 'in-sight', 'clamp', 'clampoff', 'foldup', 'jump', 'push', 'gateopen', 'pass', 'dark', 'tap-build', 'tap-research', 'tap-crew', 'tap-fleet'], BEDS = ['cabc~', 'conc'];
const ASI = { rail: 'asi-needle', launch: 'asi-volley', laser: 'asi-cut', heat: 'asi-strike', particle2: 'asi-strike', emp: 'asi-strike' };
const DEBRIS = ['bounce-plate', 'bounce-frame', 'bounce-pipe', 'bounce-large'];
export const namesOf = (...f) => [...FightEar.namesOf(...f), ...DEBRIS, ...f.filter((x) => FLEETS.includes(x)).map((x) => `${x}-drive`), ...(f.includes('asi') ? new Set(Object.values(ASI)) : [])];
const cues = () => [...HULL].flatMap((k) => SHIP[k].f), of = (names) => names.map((n) => one(n)?.[0]).filter(Boolean);
let NEAR = null; const close = () => { if (!NEAR) { const war = new Set([...of(namesOf(...FLEETS, 'asi')), ...cues()]); NEAR = new Set(of([...UI, ...BEDS]).filter((f) => !war.has(f))); } return NEAR; };
// all that a player can hear: the list for the upload (game-audio.mjs)
export const everything = () => ({ sounds: [...new Set([...of([...UI, ...BEDS, ...namesOf(...FLEETS, 'asi')]), ...cues()].flatMap(needs))].sort(), music: PIECES.map((p) => `${p}.mp3`) });

// ---------- the ear of a fight: who does it, how far away, on which side of the picture
export class GameEar extends FightEar {
  constructor(fight, clockOf) { super(clockOf); this.fight = fight; this.by = new Map([[0, this.last]]); this.who = null; this.saw = new Map(); }
  // a ship that is lost stays as it was seen last: the field forgets it, but it still burns and breaks
  sees(k) { const f = this.fight, b = f.b; if (k === 0 || f.replay || f.mode === 'done') return true; const S = b.sides[k], me = b.sides[0]; if (S && S.team != null && S.team === me.team) return true; /* an escort tells where it is */ if (S?.end && this.saw.has(k)) return this.saw.get(k); const y = b.many ? !!b.seesPair(0, k) : !!b.sides[0].sees; this.saw.set(k, y); return y; }
  // dist: 3 km is near, 25 km is far; the ship in the picture is nearer. pan: the side of the picture
  where(k) {
    const f = this.fight, S = f.b.sides[k], me = f.b.sides[0]; if (!k || !S) return { k: 0, pan: -.12, dist: 0 }; const d = Math.hypot(S.at[0] - me.at[0], S.at[1] - me.at[1], (S.y || 0) - (me.y || 0)), dist = near((1 - Math.exp(-d / 18000)) * (f.who === k ? .55 : 1), .1, .85), cam = f.film?.cam, m = cam?.matrixWorld?.elements; if (!m) return { k, pan: .3, dist };
    const x = S.at[0] - m[12], y = (S.y || 0) - m[13], z = S.at[1] - m[14], l = Math.hypot(x, y, z) || 1; return { k, pan: near((x * m[0] + y * m[1] + z * m[2]) / l, -.7, .7), dist };
  }
  log(e, fleet) {
    const k = e.side; if (e.kind === 'ship' || !(k >= 0)) return; /* the hull speaks for itself: Sound.ship() */ const seen = this.sees(k); if (!seen && !(e.kind === 'launch' && e.what !== 'slug')) return; // missiles from behind a rock are heard, as the screen tells of them, but not from where and by whom
    if (!this.by.has(k)) this.by.set(k, new Map()); this.last = this.by.get(k); if (!seen) fleet = null; this.who = { ...(seen ? this.where(k) : { k, pan: 0, dist: .7 }), fleet, gun: e.kind === 'launch' || e.kind === 'beam' }; try { super.log(e, fleet); } finally { this.who = null; this.last = this.by.get(0); }
  }
  say(name, level, pan, dist) { const w = this.who, was = this.heard.at(-1); super.say(name, level, w ? w.pan : pan, w ? w.dist : dist); const q = this.heard.at(-1); if (q !== was && w?.gun && w.fleet === 'asi' && ASI[name]) q[0] = ASI[name]; }
  lately(k, name, sec = .5) { return this.clock() - (this.by.get(k)?.get(name) ?? -99) < sec; }
}

// ---------- the mix. A voice knows its own level, because a browser may not tell it inside a fade; and one moment starts only a few voices, however much happens in it
class GameBus extends Bus {
  play(b, o = {}) { const now = this.c.currentTime, prio = o.prio ?? 1; this.starts = (this.starts || []).filter((t) => now - t < .05 && t <= now); if (!o.loop && this.starts.length >= (prio > 3 ? 7 : 5)) return null; const v = super.play(b, o); if (v) { if (!o.loop) this.starts.push(now); else v.fade = [0, (o.level ?? 1) * (1 - .3 * (o.dist ?? 0)), now, now + (o.from ? .004 : .25)]; } return v; }
  gain(v, t) { const f = v.fade; return !f ? v.g.gain.value : t >= f[3] ? f[1] : t <= f[2] ? f[0] : f[0] + (f[1] - f[0]) * (t - f[2]) / (f[3] - f[2]); }
  fade(v, sec, after = 0) { const now = this.c.currentTime, t = now + after, g = v.g.gain, l = this.gain(v, now); if (!after) { g.cancelScheduledValues(t); this.v = this.v.filter((x) => x !== v); } g.setValueAtTime(l, t); g.linearRampToValueAtTime(0, t + sec); v.fade = [l, 0, t, t + sec]; try { v.s.stop(t + sec + .01); } catch { /* it has stopped already */ } }
}
const roof = () => Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 2048 - 1, y = Math.abs(x) * 2; return Math.sign(x) * (y < .7 ? y : .7 + .27 * Math.tanh((y - .7) / .27)); });
const FOES = { xft: 'xeno', asi: 'asi', uic: 'uic' }, VOLUME = (x) => near(Number.isFinite(x) ? x : 1, 0, 1) ** 2;

export class GameSound extends Sound {
  constructor(state = {}, keep = () => {}) { super(state, keep); Object.assign(this, { ear: null, side: null, mode: null, low: null, drives: new Map(), uiAt: new Map(), seenAt: 0, was: null, dread: null, none: 0, lost: new Map() });
    for (const k of ['frame', 'at', 'join', 'look', 'news', 'order', 'told', 'leaves', 'stop']) { const f = this[k]; this[k] = (...a) => { try { return f.apply(this, a); } catch (x) { if (!this.fell) { this.fell = true; console.error('sound', x); } return a[0]; } }; } // a fault here never stops the game
  }
  get music() { return this.S.music !== false; }
  // ---------- one clock for both, one roof over both, so that effects and music together never clip
  wake() {
    if ((this.on || this.music) && !this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C({ latencyHint: 'interactive' }), g = (x, to) => { const n = c.createGain(); n.gain.value = x; n.connect(to); return n; }, r = c.createWaveShaper(); r.curve = roof(); r.connect(c.destination); const sum = this.sum = g(.5, r); this.fx = g(this.on ? VOLUME(this.S.soundLevel) : 0, sum); this.mu = g(this.music ? VOLUME(this.S.musicLevel) : 0, sum); this.bus = new GameBus(c, this.fx); this.score = new Score(c, this.mu); this.load(); }
    this.power();
  }
  power() { const c = this.ctx; if (!c) return; const go = (this.on || this.music) && !document.hidden; if (go && c.state !== 'running') c.resume().catch(() => {}); else if (!go && c.state === 'running') c.suspend().then(() => { if (!document.hidden && (this.on || this.music)) this.power(); }).catch(() => {}); /* the page came back before it slept */ this.score.hold(!go); if (go) this.score.again(); }
  // what: 'sound' or 'music'. on: true or false; level: 0 to 1
  set(what, on, level = this.S[`${what}Level`]) { const was = this.S[what] !== false; this.S[what] = on; if (level != null) this.S[`${what}Level`] = level; this.keep(); this.wake(); if (!this.ctx) return; const g = what === 'sound' ? this.fx : this.mu; g.gain.setTargetAtTime(on ? VOLUME(level) : 0, this.ctx.currentTime, .03); if (what === 'sound') { if (on) { if (!was && this.ear) for (const q of this.ear.fight.b?.sides || []) if (q.sim) this.past(q.sim); if (!was) this.load(); } else { this.low = null; this.drives.clear(); this.hush(.1); } } else if (!on) this.score.to(null); }
  // ---------- files: each gets two tries; without the list there is no try at all. A loop is made in small steps, so that the page does not stop
  get(f0) {
    const f = slim(f0); let q = this.files.get(f); if (q && !(q.bad && q.tries < 2 && !this.none && performance.now() - q.bad > 2e4)) { this.files.delete(f); this.files.set(f, q); return q; } q = { b: null, late: null, tries: (q?.tries || 0) + 1 }; this.files.set(f, q); if (this.none) { q.bad = performance.now(); return q; }
    this.pull(`${f}.mp3`).then((d) => this.ctx.decodeAudioData(d)).then(async (b) => { if (/drive-hold|heavy-con|heavy-cab/.test(f)) q.ring = await mill(this.ctx, b, BEAT[f.replace('-hold', '').replace(/\.[AB]\./, '.')]); q.b = b; const w = q.late; q.late = null; if (w) { for (const y of this.files.values()) if (y.late === w) y.late = null; if (this.ctx.currentTime - w[0] < .35) this.play(...w[1]); } this.trim(f); }).catch(() => { q.bad = performance.now(); q.late = null; });
    return q;
  }
  // what nobody needs now goes, the oldest first. now: a file that has just come
  trim(now) { let sum = 0; for (const x of this.files.values()) sum += x.b?.duration || 0; for (const [k, x] of this.files) { if (sum <= KEEP) break; if (x.b && k !== now && !this.pin.has(k)) { sum -= x.b.duration; this.files.delete(k); } } }
  // a pack is asked two times at most, also when many of its sounds are wanted
  async pull(file) { const p = (await rows()).find((x) => x.file === file)?.pack, q = this.lost.get(p); if (q?.n > 1 || q && clock() - q.t < 5) throw Error(`no pack ${p}`); try { return await bytes(file); } catch (x) { const t = clock(), w = this.lost.get(p); if (!w || t - w.t > 5) this.lost.set(p, { n: (w?.n || 0) + 1, t }); throw x; } }
  fetchAll(f, keep) { for (const x of needs(f)) { if (keep) this.pin.add(x); this.get(x); } }
  load() { if (!this.ctx || !this.on) return; if (!this.asked) { this.asked = true; rows().catch(() => { this.none = 1; }); } const l = [...new Set((this.ear ? [...of(['conc', ...this.names]), ...cues()] : of([...UI, ...BEDS])).flatMap(needs))], job = this.job = {}; for (const x of l) this.pin.add(x); const some = () => { if (this.job !== job) return; for (const x of l.splice(0, 8)) this.get(x); if (l.length) setTimeout(some); }; some(); } // a few at a time, so that the page does not stop
  warm() {} // load() has it all
  // ---------- voices. Those of a fight end with it; those of the interface and the bed go on when the picture changes
  play(f, level, pan, o) { const v = super.play(f, level, pan, o); if (v) v.fight = !!this.ear && !this.free; return v; }
  hush(sec = .05) { for (const q of this.files.values()) q.late = null; for (const v of [...this.bus?.v || []]) this.bus.fade(v, sec); }
  still(sec) { for (const v of [...this.bus?.v || []]) if (v.fight) this.bus.fade(v, sec); for (const q of this.files.values()) q.late = null; this.drives.clear(); }
  // the page closes a view, and opens one
  stop() { this.still(.6); if (this.ear) { this.ear = this.view = null; this.mode = null; this.pin.clear(); this.load(); this.trim(); } }
  film() {}
  join(v) { const f = v.fight; this.ear = f.ear = new GameEar(f); v.heard = this.ear.heard; this.view = v; this.mode = null; const S = f.b.sides, arms = new Set(S.flatMap((q) => q.P.map((x) => `${q.ship.fleet}-${{ lance: 'beam', emp: 'beam' }[x.arm] || (x.kind === 'missiles' ? 'cells' : x.arm)}`))); this.names = namesOf(...new Set(S.map((q) => q.ship.fleet))).filter((n) => !/^[a-z]{3}-(rail|laser|beam|cells)$/.test(n) || arms.has(n)); /* a gun that nobody has here is not made ready */ clearTouches(); this.pin.clear(); this.load(); if (this.music) for (const [i, r] of ['plan', this.foe(f) || 'fight'].entries()) setTimeout(() => { if (this.ear?.fight === f) this.score?.ready(r); }, 60 * i + 60); return v; }
  at() { const said = [...(this.view?.heard?.splice(0) || []), ...fallen()]; if (this.ctx && this.on) for (const [n, level, pan, dist] of said) this.say(n, level ?? 1, pan, dist); }
  bed(name, level) { // one bed at a time; it starts when its loop is ready
    if (!this.on || this.low?.name === name) return; if (this.low?.v) this.bus.fade(this.low.v, 1.2); this.low = null; if (!name) return; const f = one(name)[0]; if (!this.get(f).ring) return; this.free = true; const v = this.play(f, level, 0, { dist: 0, loop: true }); this.free = false; if (v) this.low = { name, v };
  }
  ui(name, level = .5, rest = .12) { const t = clock(); if (!this.ctx || !this.on || t - (this.uiAt.get(name) ?? -99) < rest) return; this.uiAt.set(name, t); const f = one(name); this.free = true; if (f) this.play(f[0], level * f[1], 0, { dist: 0, event: true }); this.free = false; }

  // ---------- a hull of the fight. The rest between two equal sounds counts for each ship alone
  cue(name) { const w = this.side, q = SHIP[name], t = clock(), key = `${w?.k} ${name}`; if (!w || !q || !HULL.has(name) || (this.rest.get(key) ?? -9) > t || (name === 'alarm' && w.k) || (name === 'part' && (this.ear.lately(w.k, 'shear') || this.ear.lately(w.k, 'snap')))) return false; this.rest.set(key, t + q.rest); this.play(q.f[Math.floor(Math.random() * q.f.length)], q.level * (w.k ? .8 : 1), w.pan, { until: q.until, dist: w.dist, event: true }); return true; }
  past(s) { const q = this.note(s); q.n = s.log.length; q.hits = s.hits; q.pods = s.pods.length; q.gas = s.bodies.filter((b) => b.vent > 0 && b.chunks.size).length; } // what nobody heard stays unheard
  hulls(f) { f.b.sides.forEach((S, k) => { const s = S.sim; if (!s) return; if (!this.ear.sees(k)) { this.past(s); return; } this.side = this.ear.where(k); this.ship(S); }); this.side = null; }
  // the engine of the own ship and of the one in the picture, while they burn propellant
  burn(f, on) { const foe = f.b.many ? f.targetK : 1; for (const k of new Set([0, foe, ...this.drives.keys()])) { const S = f.b.sides[k], v = this.drives.get(k), go = on && (!k || k === foe) && !!S && !S.end && !!S.thrust && S.dv > 0 && this.ear.sees(k); if (go) { if (v) v.idle = 0; else { const n = one(`${S.ship.fleet}-drive`), w = this.ear.where(k); if (n && this.get(needs(n[0]).find((x) => x.includes('-hold')) || n[0]).ring) { const q = this.play(n[0], k ? .35 : .45, w.pan, { loop: true, dist: w.dist }); if (q) this.drives.set(k, q); } } } else if (v && (v.idle = (v.idle || 0) + 1) > 3) { this.drives.delete(k); this.bus.fade(v, .5); } } }

  // ---------- on each picture. Ten times a second it looks at the fight, the bed and the music
  frame(page) {
    if (!this.ctx) return; const t = clock(), f = this.ear?.fight, m = f?.mode; if (f && m !== this.mode) { if (m === 'plan' && this.mode === 'film') { if (this.on) this.hulls(f); this.still(.5); } this.mode = m; } if (t - this.seenAt < .1) return; this.seenAt = t;
    if (page.mode === 'fight' && !f) { this.bed(null); if (!this.heldForFight) { this.heldForFight = true; this.score?.to?.(null); this.score?.hold?.(true); } return; }
    if (this.heldForFight) { this.heldForFight = false; this.score?.hold?.(false); this.score?.again?.(); }
    if (this.on) { if (f?.b) { if (m !== 'brief') this.hulls(f); /* with little motion a whole turn passes in one picture */ this.burn(f, m === 'film'); } const flies = m === 'film' || m === 'done'; this.bed(page.mode === 'start' || flies ? null : f || page.mode === 'map' ? 'conc' : 'cabc~', f ? .3 : .22); }
    if (this.music) { const [role, first] = this.want(page, f, m); if (role) this.score.to(role, first); } this.score.tick();
  }
  foe(f) { return this.ear.foe ??= f.b.sides.filter((S, k) => k && (S.team ?? k) !== (f.b.sides[0].team ?? 0) && this.ear.sees(k)).map((S) => FOES[S.ship.fleet]).find(Boolean); } // only one that the player has seen; then its piece stays
  want(page, f, m) {
    if (page.mode === 'opening') return [];
    if (page.mode === 'fight') { if (!f?.b) return []; const foe = this.foe(f); if (m === 'done') return ['map', f.b.over?.winner === 0 ? 'last-beacon' : 'no-carrier']; return [m === 'film' || foe === 'xeno' ? foe || 'fight' : 'plan']; }
    if (page.mode === 'start') return typeof document !== 'undefined' && document.querySelector?.('#face .start-live') ? [] : ['menu']; const d = this.dread, v = page.v; return [v && this.ruin(v) ? 'demi' : d && v && v.day < d.until && v.me.hex && fieldOf(v.me.hex) === d.field ? 'xeno' : 'map'];
  }

  // a ruin that was just found from here, or the ship lies at one
  ruin(v) { const R = v.demis?.ruins || [], at = v.me.at; if (R.length > (this.ruins ?? R.length)) this.near = at; this.ruins = R.length; if (this.near !== at) this.near = null; return this.near != null || at != null && R.some((q) => q.place === at); }

  // ---------- what the world says. news: the list of the page. A visit of Xenoforms lasts two days (game-war.js); in the field of the player it is heard
  news(l, v) { for (const e of l || []) if (e.kind === 'visit') { const p = v.map.places[e.place], field = p?.field ?? (p?.hex && fieldOf(p.hex)); if (field && v.me.hex && fieldOf(v.me.hex) === field && v.day < (e.day ?? v.day) + 2) { this.dread = { field, until: (e.day ?? v.day) + 2 }; this.ui('dark', .9, 20); } } }
  // compares the world with the last look: a ship in front, a dock, few stores. Each one sounds when it becomes true
  look(page) {
    const v = page.v; if (!v || page.mode === 'fly' || page.mode === 'start') { if (page.mode === 'start') this.was = null; return; } const s = v.supply?.stores, now = { ship: v.me.ship?.id, dock: v.me.here?.welcome ? v.me.at : null, meet: v.me.meet?.ship ?? null, low: !!s?.length && Math.min(...s.map((q) => q.days)) < 10 }, w = this.was; this.was = now; if (!w) return;
    if (now.meet && now.meet !== w.meet) { this.ui('in-sight', .7); if (v.me.meet.foe) this.ui('warn', .55, 5); } else if (now.dock && now.dock !== w.dock) this.ui('clamp', .6); if (now.low && !w.low && now.ship === w.ship) this.ui('warn', .5, 5);
  }
  // an order of the player, and what came of it
  order(k, a) { if (k === 'new' || k === 'load') this.dread = this.near = this.ruins = null; /* another world */ const n = { new: 'ack', load: 'ack', hub: 'tap-crew', map: 'tap-fleet' }[k] || (k === 'tab' ? { yard: 'tap-build', lab: 'tap-research' }[a] : null) || (/^(tab|pick|star|here|desk|power|talk|part|start|look)$/.test(k) ? 'select' : null); if (n) this.ui(n, .45); }
  told(id, name, a, was, now) { if (name === 'price' || name === 'parts') return; if (!a.ok) this.ui('cannot', .45); else if (id === 'me' && name === 'gate') { const g = now?.me.gate, on = now?.me.at !== was?.me.gate?.from || (!g && !now?.me.meet && !!now?.me.trip); if (on) { this.ui('gateopen', .6); this.ui('pass', .6); } else this.ui(g?.ok ? 'ack' : 'cannot', .45); } /* through, let in, or sent back */ else if (id !== 'me' || !/^(go|on)$/.test(name)) this.ui(name === 'refit' || name === 'build' || name === 'repair' ? 'fitted' : 'ack', .45); }
  leaves(jumps, docked) { if (docked) this.ui('clampoff', .5); this.ui(jumps ? 'foldup' : 'push', .5); if (jumps) setTimeout(() => this.ui('jump', .6), 900); }

  // ---------- the two buttons, each with its level. They stand under the page in each view, also in a fight
  panel() {
    const box = document.createElement('div'); box.className = 'ears'; if (!document.querySelector('#ears-look')) { const s = document.createElement('style'); s.id = 'ears-look'; s.textContent = LOOK; document.head.append(s); }
    for (const [k, name] of [['sound', 'Sound'], ['music', 'Music']]) {
      const b = document.createElement('button'), r = document.createElement('input'), on = () => this.S[k] !== false, show = () => { b.textContent = `${name} ${on() ? 'on' : 'off'}`; b.setAttribute('aria-pressed', on()); r.disabled = !on(); }; b.type = 'button'; b.dataset.ear = k; Object.assign(r, { type: 'range', min: 0, max: 100, step: 5, value: Math.round((this.S[`${k}Level`] ?? 1) * 100) }); r.dataset.level = k; r.setAttribute('aria-label', `${name} level`);
      b.onclick = (e) => { this.set(k, !on()); show(); if (e.detail) b.blur(); }; r.oninput = () => this.set(k, true, r.value / 100); r.onpointerup = () => r.blur(); show(); box.append(b, r);
    }
    for (const e of ['keydown', 'click', 'input', 'change', 'pointerdown']) box.addEventListener(e, (q) => q.stopPropagation()); return box; // a key on a level is not an order of the fight
  }
}
const LOOK = '#hud .ears{position:absolute;left:72px;bottom:4px;height:34px;display:flex;align-items:center;gap:12px;z-index:3}#hud .ears button{min-width:96px;padding:4px 0 6px;border:0;background:none;text-align:left;font:500 21px/1 "Barlow Semi Condensed",Barlow,sans-serif;color:#c3ccd1;cursor:pointer;text-shadow:0 0 6px #000}#hud .ears button:hover{color:#fff}#hud .ears button[aria-pressed=false]{color:#97a2a9}#hud .ears input{width:120px;height:20px;margin:0 26px 0 0;accent-color:#c3ccd1;cursor:pointer}#hud .ears input:disabled{opacity:.35}#hud .ears :focus-visible{outline:3px solid #fff;outline-offset:2px}';
// the middle of a sound as a ring without a gap, as ring() in show-sound.js, but in steps of about 1 ms. beat: the ring is a whole number of beats
async function mill(c, b, beat) {
  const R = b.sampleRate, a = Math.floor(b.length * .12), n0 = Math.floor(b.length * .84) - a, w = beat && Math.floor((n0 / R - .25) / beat), n = w ? Math.round(w * beat * R) : n0 - Math.min(Math.floor(R * 1.2), Math.floor(n0 * .35)), x = Math.min(n0 - n, n), o = c.createBuffer(b.numberOfChannels, n, R), rest = () => new Promise((r) => setTimeout(r));
  for (let k = 0; k < b.numberOfChannels; k++) { const s = b.getChannelData(k), d = o.getChannelData(k); await rest(); for (let i = 0; i < x;) { for (const e = Math.min(x, i + 12000); i < e; i++) { const u = i / x * Math.PI / 2; d[i] = s[a + i] * Math.sin(u) + s[a + n + i] * Math.cos(u); } await rest(); } d.set(s.subarray(a + x, a + n), x); await rest(); } return o;
}
