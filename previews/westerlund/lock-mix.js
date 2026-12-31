// Several types of ship in one battle (the Maintainer, 2026-12-30: "enemy ships with a spinal weapon like that can only be dodged by the double right click evade. when are enemy ships using missiles and spinal weapons? the difficulty test needs to add more ship types in battles in anticipation of squadron combat and fleet combat"). Pure rules, no picture, no clock of its own: only for a fight whose ships have a type
// how.learns: he has never evaded such a shot. The first one that is aimed at him waits for the two clicks, in the slow motion that he knows from his own great gun (the Maintainer, 2026-12-30: in seven runs the sign stood there 28 times, and he used the key twice). When he clicks twice in time by himself, nothing waits
// comes: what flies at him or aims at him now, for the ring and for the ear: { what: 'missiles' | 'great', k, left: s, way: 1 … 0, … } or null. The fight ends while missiles fly: ended()
//   mixOf(['gunboat', …]) → the list for new Fight({ list })   f.mix: null in every other fight   f.mix.air: the missiles on their way   f.mix.siege: the great gun that charges   f.mix.pass: its shot goes past him
// One right click for a shot, two quick ones for a spinal gun, and chaff on its own key for missiles: one press draws off the whole salvo, also while he dodges, and there is only so much of it on board
// gunboat, cruiser: one shot at a time, as before. gunship: three lighter shots in a row, never at an even beat. missile: when its lock is complete, a salvo leaves, and no dodge shakes that off. siege: its lock charges the great gun, so it takes as long as he lets it: weaving, his bow and a Pulse missile slow it down
import { add, cross, len, mul, sub, unit } from './duel-law.js';
export const SHOT = { fly: .045 /* s from the mouth of the great gun to his ship */ };
export const TYPES = {
  gunboat: { name: 'Gunboat', kind: 'escort', model: 'gfdRrole1', names: ['Magistrate', 'Lictor', 'Cavalier'], len: 166 },
  gunship: { name: 'Gunship', kind: 'escort', model: 'gfdRrole2', names: ['Bailiff', 'Emissary', 'Legionary'], len: 168, hull: 85, shield: 24, harm: 13 },
  cruiser: { name: 'Cruiser', kind: 'cruiser', model: 'gfdAship2', names: ['Praetorian', 'Lord Justice'], len: 599 },
  missile: { name: 'Missile ship', kind: 'cruiser', model: 'gfdRrole4', names: ['Master of Ordnance', 'Quaestor'], len: 573, hull: 150, harm: 16 },
  siege: { name: 'Siege ship', kind: 'flag', model: 'gfdRrole8', names: ['Ultimatum', 'Strategos'], len: 1394, hull: 260, harm: 20, speed: .16 },
};
export const MIX = {
  burst: { n: 3, beat: [.1, .45], rest: 1.6 },
  // fly: s of the way. last: so long before they arrive the ring counts them down. each: s until the chaff has drawn off the next one. gap: s after the last one until the tubes are full
  salvo: { n: 4, fly: 6, last: 4.5, each: .09, chaff: 4 /* times for a battle: about as many salvos come in the longest one, so he chooses */, first: 2, gap: 3, harm: 11 },
  // solve: how fast its lock charges the gun. full: s that this takes at least, however many of them lean on him. aim: s that the aim stands before the shot. clear: nobody else begins a shot when it is so far. again: s until the evade is ready again in a battle with such a gun, whenever he used it: with the usual minute one early evade kept the gun silent for a whole battle. wasted: the same for an evade that no gun aimed at. most: s that the charge takes at most, whatever he does. back: s until it charges again when he only held it up (dark, held, stunned). after: s until the shot goes past him, and secs of his own clock that this lasts
  // the fight is over while missiles fly. least, most: s until the first of them is there, apart: from one to the next, past: so long one that misses flies on before it explodes
  stray: { least: .8, most: 2.2, apart: .16, past: .1 /* s after it went by it goes off, beside the wreck and in the picture: later is behind the eye */, speed: 1400 /* m/s at least when they are there */ },
  siege: { solve: .085, full: 3.4, aim: 1.4, clear: .7, first: 5, load: 9, again: 25, wasted: 12, most: 7, back: 1.5, after: .4, secs: 1.6, last: .35 },
};
export const mixOf = (l) => { const n = {}; return l.map((t) => { const { kind, names, name, len, model, ...K } = TYPES[t], i = n[t] = (n[t] ?? -1) + 1; return [kind, names[i % names.length], { ...K, model, type: t }]; }); };
// The way of a missile that nobody guides any more, seen from his ship. a, a1: where it is, and where it would be h s later. It goes on from there as fast as it was, and faster: into the wreck, or close past it and straight on. T: s until it is there. strayed: its place after s seconds
export function strays(a, a1, h, { T, j = 0, hit = false, L = 600 }) { const va = mul(sub(a1, a), 1 / h), d = unit(mul(a, -1)), r = unit(Math.hypot(d[0], d[2]) > .01 ? [d[2], 0, -d[0]] : [1, 0, 0]), u = cross(r, d), w = (j < 2 ? Math.PI : 0) + (j % 2 ? .3 : -.4) /* past his sides, never at the eye above him */, b = hit ? [0, 0, 0] : mul(add(mul(r, Math.cos(w)), u, Math.sin(w)), .42 * L + 90 + 30 * j); return { a, va, b, vb: add(mul(d, Math.max(MIX.stray.speed, len(va), 1.3 * len(a) / T)), b, .18), T }; }
export function strayed({ a, va, b, vb, T }, s) { if (s >= T) return add(b, vb, s - T); const y = s / T, y2 = y * y, y3 = y2 * y; return a.map((x, i) => x * (2 * y3 - 3 * y2 + 1) + va[i] * (y3 - 2 * y2 + y) * T + b[i] * (3 * y2 - 2 * y3) + vb[i] * (y3 - y2) * T); }
export class Mix {
  constructor(f) { this.f = f; this.chaff = { left: MIX.salvo.chaff, full: MIX.salvo.chaff }; this.air = this.siege = this.pass = null; for (const s of f.foes) if (s.type === 'missile') s.loads = (s.first ?? MIX.salvo.first) + 2 * f.r(); else if (s.type === 'siege') s.loads = (s.first ?? MIX.siege.first) + 3 * f.r(); /* first: a battle that is there for this weapon brings it sooner (ladder-run.js) */ }
  // its gun is out of action for now: broken, held by a Disruptor, dark or stunned. steady: it charges, so it holds its line and gets out of nobody's way (lock-wings.js)
  steady(s) { return this.siege?.k === s.k; }
  quiet(s) { const { t } = this.f; return s.gone || s.hurt.includes('guns') || s.held0 > t || s.dark > t || s.stun > t; }
  // what no dodge answers, and how far off it is. way: 1 when the time to act begins (missiles come from farther out, so theirs starts above 1), 0 when it is there. A gun that still charges has no way yet
  get comes() { const { t } = this.f, Q = this.siege, A = this.air; if (Q) return { what: 'great', k: Q.k, full: Math.min(1, this.f.s[Q.k].T), left: Q.hit == null ? null : Q.hit - t, way: Q.hit == null ? null : Math.max(0, Math.min(1, (Q.hit - t) / MIX.siege.aim)), acts: Q.hit != null }; const n = MIX.salvo.n, gone = A ? Math.floor(A.pulled + 1e-6) : n; return A && gone < n ? { what: 'missiles', k: A.k, n, gone, left: A.hit - t, way: Math.max(0, (A.hit - t) / MIX.salvo.last), acts: A.hit - t < MIX.salvo.last /* near: the ring counts them down, and they sound faster */ } : null; }
  // now is the time: two quick clicks, or hold
  get aimed() { return this.siege?.hit != null; }
  // the key for chaff: one press, the whole salvo. Without missiles in the air nothing is lost
  get wants() { return !!this.air && !this.air.chaff && this.chaff.left > 0; }
  drops() { const { f, air: A, chaff: C } = this; if (f.over || f.painting || f.paused) return false; if (!this.wants) { if (!A?.chaff) f.say('nochaff', { why: A ? 'none' : 'quiet' }); return false; } C.left--; A.chaff = true; A.at = f.hand - A.open; f.say('paid', { id: 'chaff' }); f.say('chaff', { k: A.k, left: C.left }); return true; }
  // the first aimed shot stands before his ship until he evades it: s that are left to its hit, or null
  get waits() { const Q = this.siege, x = Q?.hit != null && this.f.how.learns && !this.knows ? Q.hit - this.f.t : null; return x != null && x < MIX.siege.last ? x : null; }
  // the dates move on with the clock while the fight itself waits
  drift(dt) { for (const q of [this.air, this.siege]) if (q) { q.from += dt; if (q.hit != null) q.hit += dt; if (q.lost) q.lost = q.lost.map((x) => x + dt); } }
  // the fight goes on after a scene: he sees the whole warning again
  resumes() { const { t } = this.f; if (this.aimed) this.siege.hit = Math.max(this.siege.hit, t + MIX.siege.aim); if (this.air) this.air.hit = Math.max(this.air.hit, t + 1); }
  before(dt) {
    const { f } = this, { t } = f, K = MIX.siege; let Q = this.siege; if (Q) { const s = f.s[Q.k]; if (this.quiet(s)) { this.ends('stopped'); Q = null; } else if (Q.hit == null) s.T = Math.max(Math.min(s.T, (t - Q.from) / K.full), Math.min(1, (t - Q.from) / K.most)); }
    for (const s of f.foes) if (s.loads > 0) s.loads -= dt; else if (s.type === 'siege' && !Q && !this.air && !s.flare && !this.quiet(s) && t - f.burnt >= 60 - 3 /* his evade is ready before the gun is */) { Q = this.siege = { k: s.k, from: t, hit: null, hand: f.hand, speed: s.speed }; s.speed = K.solve; s.T = Math.min(s.T, .05); f.say('charge', { k: s.k }); }
    const flares = f.foes.some((s) => s.flare); if (Q && Q.hit == null && f.s[Q.k].T >= 1 && !flares && !this.air && !f.counter && t >= f.burnRest && (f.free || Q.early /* he spent it himself */)) { Q.hit = t + K.aim; Q.at = f.hand; f.say('aimed', { k: Q.k }); }
    const A = this.air, left = A && A.hit - t, soon = Q && (Q.hit != null || f.s[Q.k].T > K.clear) || A && !A.chaff && left < 1.45 /* the flare of a shot and .6 s: no other shot arrives together with missiles that he let through */; if (soon) for (const s of f.foes) if (!s.flare && s.k !== Q?.k) s.rest = Math.max(s.rest, .12);
  }
  // the lock of ship s is complete. true: it does something else with it than an ordinary shot
  takes(s) { const { f } = this; if (this.siege?.k === s.k) return true; if (s.type !== 'missile' || this.air || this.siege || s.loads > 0 || this.quiet(s)) return false; this.air = { k: s.k, from: f.t, hit: f.t + MIX.salvo.fly, pulled: 0, open: f.hand, at: null, chaff: false, lost: [] }; s.T = 0; s.rest = 1.2; f.say('salvo', { k: s.k, n: MIX.salvo.n }); return true; }
  after(dt) {
    const { f } = this, { t } = f, A = this.air, S = MIX.salvo, B = MIX.burst; for (const s of f.foes) if (s.type === 'gunship') { if (s.flare && !s.was4) s.nb = (s.nb || 0) + 1; if (!s.flare && s.was4 && s.phase !== 'gone') { if (s.nb % B.n && !s.fall) { s.phase = 'line'; s.T = 1; s.rest = B.beat[0] + (B.beat[1] - B.beat[0]) * f.r(); } else { s.nb = 0; s.T = Math.min(s.T, .1); s.rest = Math.max(s.rest, B.rest); } } s.was4 = !!s.flare; }
    if (A) { if (A.chaff && A.pulled < S.n) { const n0 = Math.floor(A.pulled + 1e-6); A.pulled = Math.min(S.n, A.pulled + dt / S.each); for (let j = n0; j < Math.floor(A.pulled + 1e-6); j++) { A.lost[j] = t; f.say('decoy', { k: A.k, j }); } } if (t >= A.hit) this.lands(); }
    const Q = this.siege; if (this.waits != null) { Q.taught = true; Q.hit = Math.max(Q.hit, t + .02); } if (Q?.hit != null && t >= Q.hit) { const s = f.s[Q.k]; s.flare = { from: Q.from, hit: t, great: true, u: null }; f.strikes(s, 1, 'siege'); s.flare = null; this.ends('hit'); }
  }
  lands() { const { f } = this, A = this.air, s = f.s[A.k], left = A.chaff ? 0 : MIX.salvo.n; this.air = null; s.loads = MIX.salvo.gap; f.say('salvoends', { k: A.k, left, n: MIX.salvo.n, react: A.at /* s of his hand from the launch until he pressed the key, null: never */ }); if (left && !f.over) { const { harm, flare, T, rest } = s; s.harm = MIX.salvo.harm * left; s.flare = null; f.strikes(s, 1, 'salvo'); Object.assign(s, { harm, flare, T, rest }); } }
  // The fight is over, and nobody guides the missiles any more: half of them hit his wreck, the others fly past it and explode in space (the Maintainer, 2026-12-30: "if my ship dies with missiles en route, they spin forever and form a weird formation. have them impact my wrecked hull or zip past it to explode in space"). After a win all of them fly past. A gun that charged goes dark
  ended() {
    const { f } = this, { t } = f, A = this.air, Q = this.siege, E = MIX.stray; if (Q) { this.siege = null; f.s[Q.k].speed = Q.speed; f.say('fades', { k: Q.k }); } if (!A) return; this.air = null;
    const from = Math.max(t + E.least, Math.min(A.hit, t + E.most)), l = Array.from({ length: MIX.salvo.n }, (_, j) => j).filter((j) => A.lost[j] == null).map((j, i) => ({ j, hit: !f.over.won && !A.chaff && i % 2 === 0, at: from + i * E.apart })); f.say('strays', { k: A.k, l }); for (const { j, hit, at } of l) f.later.push({ t: at + (hit ? 0 : E.past), do: () => f.say('stray', { k: A.k, j, hit }) });
  }
  ends(how) { const { f } = this, Q = this.siege, s = f.s[Q.k]; this.siege = null; s.speed = Q.speed; s.loads = how === 'stopped' ? MIX.siege.back : MIX.siege.load; s.T = 0; s.rest = Math.max(s.rest, 1); f.say('siegeends', { k: Q.k, how, early: !!Q.early, taught: !!Q.taught, react: how === 'evaded' ? f.hand - Q.at : null }); }
  // the emergency burn. In time: the shot goes past him and the evade is ready again soon. Too early: the gun aims again, and the evade comes back even sooner, so that the gun never waits for long
  burns() { const { f } = this, Q = this.siege, K = MIX.siege; if (f.foes.some((s) => s.type === 'siege' && !s.gone && !s.hurt.includes('guns'))) f.burnt = f.t - 60 + (Q?.hit != null ? K.again : K.wasted); if (!Q) return; if (Q.hit != null) this.knows = true; else { Q.early = true; f.say('siegeearly', { k: Q.k }); return; } this.ends('evaded'); if (f.over) return; const go = f.t + K.after - SHOT.fly; f.say('shot', { k: Q.k, to: 0, gun: 'siege', what: 'slug', j: 0, go, land: go, miss: true, was: f.me.way.off(f.t), held: false }); f.later.push({ t: go + SHOT.fly, do: () => { if (!f.over) { this.pass = { k: Q.k, from: f.hand }; f.say('passes', { k: Q.k }); } } }); }
  // how fast the world runs while the shot goes past: the curve of the twin-stick game again (lock-shot.js)
  get speed() { const P = this.pass, W = this.waits; if (W != null) return Math.max(.001, (W / MIX.siege.last) ** 2); if (!P) return 1; const x = (this.f.hand - P.from) / MIX.siege.secs; if (x >= 1) { this.pass = null; return 1; } return .001 + .999 * (1 - (1 - x ** 8) ** 2); }
}
