// Four strong missiles in the place of many small ones: each turns a fight at its moment, and does nothing at any other one. Pure rules, no picture, no clock of its own. All numbers of it stand here
//   how.few = true: the new kinds, for him and for their missile ships   how.load = ['torpedo', …]: what he took with him, FEW.most at most. Without how.few everything is as before
//   f.few.moment(id, s): is this the moment for that kind on ship s?   f.few.fires(id): one missile at his target   f.few.tip: { id, word, key } the kind whose moment it is now, for the alert, or null
//   f.few.theirs(s): the kind that a missile ship fires at him now, or null   f.few.lands(id, s): it reached him   f.few.held: until then his guns and his thrust are off
// The moment counts when the missile leaves, so what the alert says is true when he presses. A missile at the wrong moment is lost, and nothing happens
import { SPINE, TUBES } from './lock-ships.js'; import { SIDES } from './lock-walls.js'; import { loses } from './lock-holds.js'; import { tech } from './lock-wings.js'; import { alarm } from './lock-alerts.js';
export const FEW = {
  most: 4 /* he takes with him */, up: 1 /* points of a shield: with more it stands, and a Breaker fits. With less it is down, and a Disruptor fits. Both show on the screen, so no alert tells how much of it is left */, half: .5 /* of his own shield: above it they fire a Breaker, below it a Disruptor */, charges: .6 /* so far a ship has solved him when its gun counts as charging */, late: .1 /* s before its shot nothing stops it any more */, grace: .4 /* s of his hand: so long after the moment a press still counts */,
  // what they do to a ship. out: s until its shield comes back. dark: s that the gun is dead after a Pulse. stuns: s without engines and guns. leaves: of the hull of a ship that is larger than his own (own: times his length), as with his railgun. A ship up to his own size is gone, and so is a larger one that has `ends` of its hull or less
  out: 15, dark: 8, stuns: 5, own: SPINE.own, leaves: SPINE.leaves, ends: .6,
  // what each kind is best against, as the screen before the battle shows it. large: points of a shield. A Breaker on such a one takes the engines with it. back: of its hull, what a spinal gun costs its own ship when a Pulse stops it, and keeps: so much it has left at least. A Pulse stops every gun that charges, not only the one of the ship that it flies at. A Disruptor stops the guns of a ship much larger than his (own), but not its engines
  large: 35, back: .4, keeps: .12 /* more than the hull at which a ship ends (Fight.judge) */,
 
  // the alert: s that one kind stands there for the same ship, and s until it comes again. A spinal gun that charges is an exception: there it stands as long as it charges
  shows: 4 /* counted only while the word is really on his screen: a danger can stand there in its place */, again: 12, rests: 6 /* s of quiet after one word before the next one, unless its missile hit. The Torpedo does not wait: engines come back soon */,
  // the alert speaks only when the missile is worth more than his beams. size: with fewer missiles left than ships, a ship that holds less than so much of what the strongest one there holds is none for them: a small ship beside a large one, never one of three equal ones
  // full: of the shield for the word BREAKER: only one that nobody has hit yet
  worth: { size: .6, full: .98 },
  // what a missile ship has on board and what its missiles do to him. No kind takes more than `most` of his whole hull, and only the Torpedo takes hull at all. gap: s after one until it loads the next. solved: the best of his solutions makes a Pulse worth it, and keep: so much of all of them is left. hurry: after a Disruptor each of their ships has solved him at least so far, so their shots come soon, one after another as always. held: s. His dodge, his emergency burn and his chaff work always
  theirs: { load: { breaker: 3, torpedo: 3, pulse: 3, disruptor: 3 }, order: ['torpedo', 'pulse', 'disruptor', 'breaker'], gap: 1.5, most: 1 / 3, solved: .8, keep: .3, hurry: .5, held: 3 },
};
// key: it fires this kind, always the same one. short: what it does, when: its moment, both for the choice before a battle. need: so much of the solution. fly: s to arrive, and s more for each km
export const STRONG = [
  { id: 'breaker', name: 'Breaker', key: '1', short: 'Takes their whole shield. If it is a large one, the engines break too', when: 'While their shield is up', need: .5, load: 0 /* no wait: two presses are two missiles, each judged at its own press */, harm: 0, fly: [.6, .16], reach: 6.5, heat: 3, volley: 1, sound: 'missile-a' },
  { id: 'torpedo', name: 'Torpedo', key: '2', short: 'Destroys the ship, or most of a very large one', when: 'When the engines are out', need: .5, load: 0, harm: 0, fly: [1.1, .3], reach: 6.5, heat: 4, volley: 1, sound: 'missile-exu' },
  { id: 'pulse', name: 'Pulse', key: '3', short: `Stops every gun that is about to fire, for ${FEW.dark} seconds`, when: 'When they are about to fire', need: .3, load: 0, harm: 0, fly: [.45, .1], reach: 6.5, heat: 2, volley: 1, sound: 'missile-c' },
  { id: 'disruptor', name: 'Disruptor', key: '4', short: `Stops guns and engines for ${FEW.stuns} seconds. Very large ships fly on`, when: 'While their shield is down', need: .5, load: 0, harm: 0, fly: [.6, .16], reach: 6.5, heat: 3, volley: 1, sound: 'missile-b' },
];
export const strong = (id) => STRONG.find((m) => m.id === id) || null;
// a load as it may come from an old run: only kinds that exist, FEW.most at most
export const loadOf = (l) => (Array.isArray(l) ? l.filter(strong).slice(0, FEW.most) : []);
// one more press in the choice: the oldest of four makes room, so four presses set any load
export const takes = (l, id) => (strong(id) ? [...loadOf(l), id].slice(-FEW.most) : loadOf(l));
export const countOf = (l) => Object.fromEntries(STRONG.map((m) => [m.id, loadOf(l).filter((id) => id === m.id).length]));
const share = (s) => (s.top > 0 ? s.sh / s.top : 0);
export class Few {
  constructor(f, load) { this.f = f; f.tubes.left = countOf(load); f.tubes.id = STRONG.find((m) => f.tubes.left[m.id])?.id || STRONG[0].id; this.air = []; /* his missiles on their way: { id, k, good, land } */ this.was = {}; this.stood = {}; this.held = -9; this.tip = null; this.seen = null; /* the kind that his screen shows him now */ for (const s of f.foes) if (s.type === 'missile') s.stock = { ...FEW.theirs.load }; }
  get left() { return Object.values(this.f.tubes.left).reduce((a, b) => a + b, 0); }
  // ---------- when each kind is worth it
  moment(id, s) {
    const { f } = this, { t } = f; if (!s || s.gone || s.mate) return false; const off = s.held0 > t || s.stun > t; if (id === 'breaker') return s.sh > FEW.up; if (id === 'torpedo') return s.hurt.includes('engines') || off;
    if (id === 'disruptor') return s.sh <= FEW.up && !off && !(s.proof > t) && !(s.hurt.includes('engines') && s.hurt.includes('guns'));
    return f.foes.some((e) => this.charges(e)); /* on whatever ship his cursor is */
  }
  // a spinal gun charges, and no Pulse is on its way to it yet
  get spine() { const Q = this.f.mix?.siege; return !!Q && this.charges(this.f.s[Q.k]); }
  // does the gun of this ship charge, and does nothing stop it yet?
  charges(s) {
    const { f } = this, { t } = f; if (s.gone || this.stops(s)) return false; return f.mix?.siege?.k === s.k || !(s.dark > t) && !(s.held0 > t) && !(s.stun > t) && s.phase !== 'off' && (s.flare ? !s.flare.fake && !s.flare.lost && s.flare.hit - t > FEW.late : s.T >= FEW.charges && !s.fall);
  }
  // is it worth one of four missiles? Only the alert asks: the moment counts without it
  worth(id, s) { if (id === 'torpedo' && s.stun > this.f.t) return true; /* his own Disruptor holds it: the second half of one plan */ const W = FEW.worth, holds = (q) => q.full + q.top; if (id === 'pulse') return this.spine || this.f.foes.length < 3 || this.f.foes.filter((e) => this.charges(e)).length > 1; if (id === 'disruptor' && s.len > this.f.me.len * FEW.own || id === 'breaker' && s.top < FEW.large) return false; if (this.f.mix?.siege?.k !== s.k && this.left < this.f.foes.length && holds(s) < W.size * Math.max(...this.f.foes.map(holds))) return false; return id !== 'breaker' || share(s) >= W.full; }
  // why it can't leave at all: nothing is lost then. null: it goes
  bars(m, s) { const Q = this.f.tubes; return this.f.how.realModules && this.f.me.modOut && this.f.me.modOut.missiles <= 0 ? 'offline' : !Q.left[m.id] ? (this.left ? 'none' : 'all') : this.f.wings?.beyond(s) ? 'range' : s.L < m.need ? 'lock' : this.air.some((a) => a.k === s.k) ? 'way' : null; }
  fires(id) {
    const { f } = this, m = strong(id), s = f.s[f.cur], Q = f.tubes; if (!m || f.over || f.painting || f.paused || s.gone) return false; const why = this.bars(m, s); if (why) { f.say('nomissiles', { why, id }); return false; }
    const w = this.was[id], good = this.moment(id, s) || !!w && w.k === s.k && f.hand - w.t < FEW.grace; Q.id = id; Q.left[id]--; const mLoad = f.how.realModules && f.me.modOut ? Math.max(.35, f.me.modOut.missileLoadMult) : 1; Q.ready = f.t + m.load / mLoad; Q.last = f.t; f.me.heat += m.heat; const land = f.t + m.fly[0] + m.fly[1] * s.far, on = good && id === 'pulse' ? f.foes.filter((e) => this.charges(e)) : [], ks = on.length ? on.map((e) => e.k) : good && id === 'pulse' ? [s.k] : [] /* every ship that this Pulse stops */, a = { id, k: s.k, good, land, ks }, miss = !good && id === 'torpedo'; this.air.push(a);
    f.say('shot', { k: 0, to: s.k, gun: 'tubes', what: 'missile', type: id, sound: m.sound, j: 0, n: f.n0 = (f.n0 || 0) + 1, go: f.t, land, miss, off: miss ? [2.2, 1.4] : [0, 0], part: 'engines' }); f.say('missiles', { k: s.k, part: 'engines', id, few: true }); f.say('strong', { k: s.k, id, good, left: Q.left[id], told: this.seen === id || !!w && w.told && good });
    f.later.push({ t: land, do: () => { this.air = this.air.filter((x) => x !== a); if (!f.over) { if (id === 'pulse' && good) { for (const k of a.ks) if (!f.s[k].gone) this.does(id, f.s[k], good); } else if (!s.gone) this.does(id, s, good); } } }); return true;
  }
  // what it does to a ship of theirs
  does(id, s, good) {
    const { f } = this, { t } = f, taps = () => { const was = f.spare; f.spare = s.k; /* it ends no ship, however torn it is */ f.hurt(s.k, 0, 'pulse'); f.spare = was; }; if (!good) { f.say('nofit', { k: s.k, id, ...(id === 'disruptor' && s.sh <= FEW.up && { again: true }) }); if (id !== 'torpedo') taps(); return; } this.last = null; /* it hit: the next word can follow at once, a Breaker, a Disruptor and a Torpedo are one plan */ const dark = (secs) => { loses(f, s, 'dark'); s.T = 0; s.flare = null; s.rest = Math.max(s.rest || 0, secs); s.dark = Math.max(s.dark || 0, t + secs); if (s.steps) { s.steps = 0; f.say('step', { k: s.k, n: 0 }); } };
    if (id === 'breaker') { const till = t + FEW.out; if (s.walls) for (const q of SIDES) { s.walls[q] = 0; s.downs[q] = till; if (s.outerWalls) { s.outerWalls[q] = 0; s.outerDowns[q] = till; } } else { s.sh = 0; s.down = till; if (s.layers === 2) { s.outer = 0; s.outerDown = till; } if (s.ace) s.gap = till; } s.bared = t; f.say('broke', { k: s.k, side: s.walls && s.facing }); f.hurt(s.k, 0, 'pulse'); if (s.top >= FEW.large && !s.hurt.includes('engines')) f.wreck(s, 'engines'); return; }
    if (id === 'torpedo') { const larger = s.len > f.me.len * FEW.own && s.hull > s.full * FEW.ends; f.hurt(s.k, s.sh + (larger ? Math.max(0, s.hull - s.full * FEW.leaves) : s.hull + 1), 'torpedo'); return; }
    if (id === 'pulse') { if (f.mix?.siege?.k === s.k) { const h0 = s.hull; s.hull = Math.max(Math.min(h0, s.full * FEW.keeps), h0 - s.full * FEW.back); f.did.me += h0 - s.hull; } dark(FEW.dark); f.say('dark', { k: s.k }); taps(); return; }
    const secs = FEW.stuns * (s.ace?.numb || 1) / tech(s); s.sh = 0; s.down = Math.max(s.down || 0, t + 8); dark(secs); if (s.len > f.me.len * FEW.own) { s.proof = t + secs + TUBES.again; f.say('dark', { k: s.k }); f.hurt(s.k, 0, 'pulse'); return; } s.stun = s.held0 = t + secs; s.stun1 = secs; s.proof = s.stun + TUBES.again; s.P = 0; f.say('stunned', { k: s.k, secs }); f.hurt(s.k, 0, 'pulse');
  }
  // before the enemies act: a gun that a Pulse flies at does not fire until it is there
  step() {
    const { f } = this, { t } = f; for (const a of this.air) for (const k of a.ks) { const s = f.s[k]; if (s.gone) continue; const late = a.land + .05; if (s.flare) s.flare.hit = Math.max(s.flare.hit, late); else if (f.mix?.siege?.k === s.k) { if (f.mix.siege.hit != null) f.mix.siege.hit = Math.max(f.mix.siege.hit, late); else s.T = Math.min(s.T, .97); } else { s.T = Math.min(s.T, .97); s.rest = Math.max(s.rest || 0, late - t); /* no new red line that a dodge would be wasted on */ } }
  }
  // a good Pulse is on its way to this ship: its shot is cancelled, so it can't cost him anything any more
  stops(s) { return this.air.some((a) => a.ks.includes(s.k)); }
  // the kind that the alert asks for, also in the moment after it: R fires it
  get asks() { const { f } = this; return this.seen || STRONG.find((m) => { const w = this.was[m.id]; return w?.told && w.k === f.cur && f.hand - w.t < FEW.grace && f.tubes.left[m.id] > 0; })?.id || null; }
  // which kind counts now, for his target
  tells() {
    const { f } = this, { t } = f, s = f.s[f.cur], dt = Math.min(.1, t - (this.t0 ?? t)); this.t0 = t; this.tip = this.seen = null; if (!s || s.gone || f.over || f.painting) return; const many = f.foes.length > f.mates.length + 1;
    const spine = this.spine; for (const id of spine ? ['pulse', 'torpedo', 'disruptor', 'breaker'] /* nothing counts more than a spinal gun that charges */ : ['torpedo', 'pulse', 'disruptor', 'breaker']) {
      if (!f.tubes.left[id] || !this.moment(id, s)) continue; this.was[id] = { k: s.k, t: f.hand, told: this.was[id]?.k === s.k && this.was[id].told && f.hand - this.was[id].t < .1 }; if (this.tip || this.bars(strong(id), s) || id === 'breaker' && !many /* at equal numbers his beams are enough */ || !this.worth(id, s)) continue;
      const key = `${id}${s.k}`, great = spine && id === 'pulse'; let q = this.stood[key]; if (!q || q.from != null && t - q.from > FEW.again && id !== 'breaker' /* its moment is there from the start: once for each ship */) q = this.stood[key] = { from: null, shown: 0 }; if (!great && (q.shown > FEW.shows || id !== 'torpedo' && this.last && !(this.last.key === key && t - this.last.t < FEW.grace) && t - this.last.t < FEW.rests)) continue; this.now = key; this.q = q; this.tip = { id, word: strong(id).name.toUpperCase(), key: strong(id).key, great };
    }
    if (this.tip && alarm(f)?.own) { this.seen = this.tip.id; this.was[this.tip.id].told = true; this.q.from ??= t; this.q.shown += dt; this.last = { key: this.now, t }; }
  }
  // ---------- what comes at him
  theirs(s) {
    const { f } = this, M = f.me, K = FEW.theirs; if (f.mix && !(f.mix.chaff.left > 0)) return null; /* never one that he has no answer to */ const sh = share(M.walls ? { sh: M.walls[M.facing || 'bow'], top: M.top } : M), fits = { torpedo: M.hurt.includes('engines'), pulse: f.primed || f.foes.some((e) => e.L >= K.solved), disruptor: sh < FEW.half && !(this.held > f.t), breaker: sh >= FEW.half }; return K.order.find((id) => s.stock?.[id] > 0 && fits[id]) || null;
  }
  // it reached him. The Torpedo hits as a shot does (Fight.strikes), so the limit of one moment holds for it too
  lands(id, s) {
    const { f } = this, M = f.me, K = FEW.theirs, bare = () => { if (M.walls) { for (const q of SIDES) { M.walls[q] = 0; M.hits4[q] = f.t; } } else M.sh = 0; M.hit = f.t; }; if (id === 'torpedo') { const { harm, flare, T, rest } = s; s.harm = 1e6; s.flare = null; f.strikes(s, 1, 'torpedo'); Object.assign(s, { harm, flare, T, rest }); return; }
    if (id === 'breaker') bare(); if (id === 'pulse') { for (const e of f.foes) { e.L *= K.keep; e.solid = 0; e.open = false; } if (f.spine) { f.spine.g.ready = Math.max(f.spine.g.ready, f.u + f.spine.g.load); f.spine.up = f.spine.wants = false; } }
    if (id === 'disruptor') { bare(); this.held = f.t + K.held; f.empty = Math.max(f.empty, this.held); /* an open window of a kill chain stays: Fight.locked */ if (f.wings) f.wings.orders(null); for (const e of f.foes) if (!e.flare && e.phase !== 'off' && !e.fall && !(e.dark > f.t)) e.T = Math.max(e.T, K.hurry); } f.say('struckby', { by: s.k, id });
  }
}
