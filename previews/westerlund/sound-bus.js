// The one way out for all sound of the page: every voice goes through this mix, so that many ships that fire stay clear and strong.
//   voice: file -> distance (dark and quiet) -> level -> duck -> place      sum: saturation -> compressor -> minus its own makeup -> limiter -> soft ceiling
// A heavy hit pushes the older and less important voices down for a moment, so that each blow has room. All of that runs on the clock of the sound, so a pause stops it too.
// from: a loop starts at this second of its file, at once and not softly.
// far: the file itself is a far version, so it is not made darker.
//   const bus = new Bus(ctx);  bus.play(buffer, { level, pan, dist, prio, rate, loop, until });  bus.fade(v, sec, after);  bus.calm()
// dist: 0 near to 1 far. prio: 0 a bed or a tone of the interface, 1 small, 2 a hit or a gun, 3 a large gun, 4 the end of a ship.
import { MORE } from './sound-heavy.js';

export const VOICES = 24, BURST = 4; // voices at one time; new ones in one picture (20 ms)

// The heavy set (tools/music/westerlund_heavy.py): family -> [prio, loop: 1 a steady hold after one blow, 2 a battery whose loop has its own blows]. Each family has 4 near versions in the film, 2 in the hull, and one far version
export const HEAVY = { rail: [2], spine: [3], siege: [3, 1], laser: [2, 1], launch: [2], flak: [2, 2], pd: [1, 2], shield: [2], hull: [2], impact: [3], death: [4], reactor: [4], charge: [1],
  tear: [3], vent: [2], poweroff: [2], ram: [3], hatch: [3], fall: [3], glance: [2], rock: [3], keel: [2], jump: [3], plasma: [2], gravity: [3], line: [2], clamp: [2], unclamp: [2], plate: [1],
  uiselect: [1, 0, 0], uiconfirm: [1, 0, 0], uicannot: [1, 0, 0], uiwarning: [2, 0, 0], ...MORE }; // third value: the family of the far version, 0: never far. Fourth and fifth: versions in the film (4) and in the hull (2)
// The guns of each faction: four near versions, and the common far one. ARMS: kind -> [prio, common family]
export const FLEETS = ['exu', 'jsn', 'spc', 'nmb', 'uic', 'gfd', 'mma', 'cng'], ARMS = { rail: [2, 'rail'], spine: [3, 'spine'], laser: [2, 'laser'], beam: [3, 'siege'], cells: [2, 'launch'] };
for (const f of FLEETS) for (const [k, [prio, far]] of Object.entries(ARMS)) HEAVY[f + k] = [prio, 0, far];
for (const f of FLEETS) HEAVY[`${f}drive`] = [1, 1, 'drive'];
// a page with other sounds in the place of these (show-sound.js, renew): how many versions each has in the film
export const retake = (takes) => { for (const [k, n] of Object.entries(takes)) if (HEAVY[k]) HEAVY[k][3] = n; };
const last = new Map();
const count = (q, world) => (world === 'A' ? q[4] ?? 2 : q[3] ?? 4);
export const family = (f) => { const m = /^heavy-([a-z0-9]+)\.([AB])\.\d+$/.exec(f), q = m && HEAVY[m[1]]; if (!q) return null; const world = count(q, m[2]) ? m[2] : m[2] === 'A' ? 'B' : 'A'; /* a sound that exists only on the other side of the hull */ return { name: m[1], world, n: count(q, world), prio: q[0], hold: q[1] || 0, far: q[2] === 0 ? '' : `heavy-${q[2] || m[1]}-far.B.1`, key: `${m[1]}.${world}` }; };
// all files of a family, so that nothing has to be fetched or decoded in a fight
export const files = (f) => { const q = family(f); if (!q) return [f]; return [...Array.from({ length: q.n }, (_, i) => `heavy-${q.name}.${q.world}.${i + 1}`), ...(q.far && q.world === 'B' ? [q.far] : []), ...(q.hold ? [`heavy-${q.name}-hold.${q.world}.1`] : [])]; };
// the file for this moment: far, or a near version that is not the one before
export const version = (q, dist = 0, r = Math.random()) => { if (dist >= .7 && q.far && q.world === 'B') return q.far; const was = q.n > 1 ? last.get(q.key) ?? -1 : -1; let i = Math.floor(r * (was < 0 ? q.n : q.n - 1)); if (was >= 0 && i >= was) i++; last.set(q.key, i); return `heavy-${q.name}.${q.world}.${i + 1}`; };
// a cue without a distance: a quiet one is far away
export const away = (level, dist) => dist ?? (level < .3 ? .75 : level < .5 ? .5 : level < .65 ? .25 : 0);

const curve = (f, n = 2049) => Float32Array.from({ length: n }, (_, i) => f(i / (n - 1) * 2 - 1));
const makeup = (T, K, R) => { const at = (x) => (x <= T - K / 2 ? x : x >= T + K / 2 ? T + (x - T) / R : x + (1 / R - 1) * (x - T + K / 2) ** 2 / (2 * K || 1)); return -at(0) * .6; }; // dB that the compressor of the browser adds by itself: 0.6 of what it takes from full level
const near = (x, a, b) => Math.min(b, Math.max(a, x)), DEEP = [.56, .47, .4, .35]; // how far a voice goes down when it is 0, 1, 2, 3 steps less important

export class Bus {
  constructor(c, out = c.destination) {
    this.c = c; this.v = []; this.new = [];
    const g = (x) => { const n = c.createGain(); n.gain.value = x; return n; }, comp = (T, K, R, a, r) => { const n = c.createDynamicsCompressor(); for (const [k, v] of [['threshold', T], ['knee', K], ['ratio', R], ['attack', a], ['release', r]]) n[k].value = v; return n; }, shape = (f) => { const n = c.createWaveShaper(); n.curve = curve(f); return n; }, db = (x) => 10 ** (x / 20);
    this.in = g(.25); // the shaper works from -1 to 1: four voices at full level fit in
    const warm = shape((x) => Math.tanh(x * 4 * .9) / .9 / 4 * 1.12), press = comp(-12, 10, 2.5, .015, .14), wall = comp(-3, 0, 20, .001, .06), roof = shape((x) => { const y = Math.abs(x) * 2; return Math.sign(x) * (y < .7 ? y : .7 + .27 * Math.tanh((y - .7) / .27)); });
    this.chain = [this.in, warm, g(4), press, g(db(2 - makeup(-12, 10, 2.5))), wall, g(db(1 - makeup(-3, 0, 20)) * .5), roof]; this.chain.reduce((a, b) => a.connect(b)); this.chain.at(-1).connect(out);
  }
  // one voice; null when there is no room for it
  play(b, { level = 1, pan = 0, dist = 0, prio = 1, rate = 1, loop = false, until = 0, from = 0, far = false } = {}) {
    const c = this.c, now = c.currentTime, worth = level * (1 - .5 * dist) * (1 + prio); this.new = this.new.filter((t) => now - t < .02 && t <= now);
    if (!loop && this.new.length >= BURST && prio < 3) return null; if (this.v.length >= VOICES) { const l = this.v.filter((v) => !v.loop), o = l.reduce((a, v) => (!a || v.worth * v.left(now) < a.worth * a.left(now) ? v : a), null); if (!o || (!loop && o.worth * o.left(now) > worth)) return null; this.fade(o, .03); } if (!loop) this.new.push(now);
    const s = c.createBufferSource(), g = c.createGain(), d = c.createGain(), p = c.createStereoPanner(), at = now + (loop ? 0 : dist * .22), v = { s, g, d, loop, prio, worth, at, long: b.duration, left: (t) => near(1 - (t - at) / b.duration, .05, 1) };
    s.buffer = b; s.loop = loop; s.playbackRate.value = rate; p.pan.value = near(pan, -.85, .85) * (1 - .4 * dist); const L = level * (1 - .3 * dist);
    if (loop) { g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(L, now + (from ? .004 : .25)); } else g.gain.value = L;
    let x = s; if (dist > .1 && !far) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = 9000 * Math.exp(-3.2 * dist); x = s.connect(f); }
    x.connect(g).connect(d).connect(p).connect(this.in); s.onended = () => { this.v = this.v.filter((q) => q !== v); p.disconnect(); v.end?.(); };
    if (prio >= 2 && level * (1 - dist) > .3) this.room(prio, level * (1 - dist), at);
    s.start(at, from); this.v.push(v); if (until) this.fade(v, .12, until + at - now); return v;
  }
  // the others make room: down in 3 ms, held, back with a slow curve. A bed goes down only a little, so that nothing seems to pump
  room(prio, force, t) { for (const v of this.v) { if (v.prio > prio || t - v.at < .03) continue; const k = v.loop && !v.prio ? .82 : 1 - (1 - DEEP[near(prio - v.prio, 0, 3)]) * Math.min(1, force * 1.15), g = v.d.gain; g.cancelScheduledValues(t); g.setTargetAtTime(k, t, .003); g.setTargetAtTime(1, t + .05 + .04 * prio, .05 + .03 * prio); } }
  fade(v, sec, after = 0) { const t = this.c.currentTime + after, g = v.g.gain; if (!after) { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); this.v = this.v.filter((x) => x !== v); } else g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + sec); try { v.s.stop(t + sec + .01); } catch { /* it has stopped already */ } }
  // a film jumps back or closes: nothing stays pushed down
  calm(sec = .05) { for (const v of [...this.v]) this.fade(v, sec); this.new = []; }
}
