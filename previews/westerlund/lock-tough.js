// How much a ship of theirs can take, and how small groups attack. All numbers of the strength stand here, so one of them can change alone
//   how.tough = 'swift' | 'crowd': what their ships hold, how they attack, and what his wingmen do   how.tricks = true: one to three ships are harder to read
//   f.law: the numbers of this fight, from lawOf()   f.tricks: null or new Tricks(f)
// Without them everything is as before: PLAIN holds the old rules
// The hull plan sets these numbers for each class of ship later. A hit on the core counts only when the shield is down and the hull is worn, so armor for each side can stand before it later
export const PLAIN = { hull: 1, shield: 1, holds: 0, worn: 1, weak: .6, bare: false, part: .2, great: 1, narrow: 1, kill: 1 /* their ships and the rules of a kill */, press: 1, back: 1, joins: 0, gap: 1, harm: 1, full: 1, most: 0, lines: false, alive: 0, bow: 0, morale: false, three: null /* how they attack */, cover: 0, wing: 1, guard: 1 /* what his wingmen do */ };
// hull, shield: times the usual. holds: so much of its whole shield a perfect volley takes at most (0: all of it). worn: broken parts and hits on the core end a ship only below this share of its hull, with the shield down. weak: below this share both windows open, and bare: only with the shield down
// press: so much sooner they aim at him. back: times the usual pause after a shot. joins: so often a second ship fires right behind the first. gap: times the usual time between two shots from two sides. harm: what a close dodge costs, and full: what a full hit costs at most, as a share of the usual limit. most: so much of his whole hull goes at most in one moment, whatever hits him: a shot, a salvo, a spinal gun, or two shots that come together (0: no such limit). three: what changes when they are two or more ships more than his side
// cover: so much of press, back, joins, gap and harm goes when each of the others has a wingman to watch. wing: times the harm of a wingman's shot. guard: so much of a hit a wingman takes
// part: of its hull that goes with a broken part. great: so much of its hull the great gun takes from a ship that is hardly hurt; a worn one it ends, as before. More than 1: it is harm and no share, the same for every ship, first on the shield, the rest on the hull, and nothing else breaks (the Maintainer, 2026-12-31).
// morale: his crew work faster for a while after a kill by the chain or a disabled ship (MORALE in lock-crew.js).
// lines: each weapon has a line of its own on the ring (lock-ring.js). alive: a kill chain that fails leaves at least this share of its hull, whatever its hits have done, so only a full chain kills. bow: a gun along the spine of theirs fires only when its bow is on him within so many degrees, 0: always.
// narrow: the perfect strip and the counter window against the usual width. kill: the window of the kill chain against its usual width. It stays narrower than the perfect strip, and that one narrower than the disable
const NARROW = { narrow: .84 /* 81 ms → 68, the counter 84 → 70 */, kill: 1 /* it stays 74 ms: only the way there is harder */, weak: .3, bare: true };
// swift: a little more shield and hull, and no hit that costs more than a third of his. They attack as often and as hard as they do without these numbers: twice as many attacks and shots that took half of his hull left him nothing to do (run of 2026-12-30, 3 of 12 won). crowd: four ships or more, where only the kill rules and the windows change
const RULES = { ...NARROW, holds: .55, worn: .45, part: .1, great: 170, most: 1 / 3, lines: true, alive: .1, bow: 6, morale: true };
export const TOUGH = {
  swift: { ...PLAIN, ...RULES, hull: 1.2, shield: 1.3, wing: 3, guard: .25 },
  crowd: { ...PLAIN, ...RULES, hull: .7, wing: 3, guard: .25 },
};
// the numbers of this moment. A wingman draws their attention: with as many own ships as theirs, they attack him less (cover). Two or more ships more than his own side work together, and three changes
export function lawNow(f, law) {
  if (!law.cover && !law.three) return law; const m = f.mates.length, n = f.foes.length, key = n * 10 + m, was = law.moment; if (was?.key === key) return was;
  const x = n - m > 2 && law.three ? { ...law, ...law.three } : { ...law }, c = 1 - law.cover * Math.min(1, m / Math.max(1, n - 1)); x.joins *= c; x.press = 1 + (x.press - 1) * c; x.back = 1 - (1 - x.back) * c; x.harm = 1 + (x.harm - 1) * c; x.gap = 1 - (1 - x.gap) * c; x.key = key; x.moment = null; return law.moment = x;
}
export const lawOf = (t) => (t && typeof t === 'object' ? { ...PLAIN, ...t } : TOUGH[t] ? { ...TOUGH[t] } : PLAIN);
// The tricks. Nothing here is luck for the player: each one shows itself in its first moment, to the eye and to the ear
// uneven: the crescent runs faster or slower, and its sound is higher or deeper. Both end with the hit, as always
// double: a second thin crescent stands behind the first from the start. The second shot follows right after the first, whether that one hit or not
// fake: only the outline of a crescent, and a dry click in the place of the sound that every real shot has. It goes away long before the moment to dodge, and a real one follows
export const TRICKS = { most: 3 /* so many ships are left at most: a crowd is hard enough to read */, after: 1 /* so many plain shots come first in a battle */, double: .4, fake: .25, uneven: .5, fast: .68, slow: 1.45 /* times the usual way of a shot */, beat: [.12, .4] /* s until the second of two begins */, gone: .46 /* of the way is left when a fake goes away */, then: [.15, .6] /* s until the real one */, near: .45 };
export class Tricks {
  constructor(f, k) { this.f = f; this.K = { ...TRICKS, ...(typeof k === 'object' && k) }; this.n = 0; this.done = { double: 0, fake: 0, fast: 0, slow: 0, joins: 0 }; }
  get on() { return this.f.foes.length <= this.K.most; }
  // ship s is about to fire: what kind of shot? It is asked in every step until the shot leaves, so the answer stays
  plan(s) {
    if (s.trick) return s.trick; const { f, K } = this, plain = { warn: 1 }; if (!this.on || this.n < K.after) return plain; const x = f.r(), own = s.type === 'gunship' /* it has a beat of its own */, a = s.next; s.next = null;
    const warn = f.r() < K.uneven ? (f.r() < .5 ? K.fast : K.slow) : 1; return s.trick = a === 'second' ? { warn, second: true } : a === 'real' || own ? { warn } : x < K.double ? { warn, double: true } : x < K.double + K.fake ? { warn: 1, fake: true } : { warn };
  }
  fires(s, q) { const { f, K } = this; if (f.law.joins && this.on && !q.fake && !q.second && f.r() < f.law.joins) { const o = f.foes.filter((e) => e !== s && !e.flare && !e.rest && !(e.phase === 'off' && f.t < e.until) && e.T > K.near && !(e.held0 > f.t) && !(e.dark > f.t) && f.mix?.siege?.k !== e.k).sort((a, b) => b.T - a.T)[0]; if (o) { o.T = 1; this.done.joins++; } } this.n++; s.trick = null; s.play = q; if (q.double) this.done.double++; if (q.fake) this.done.fake++; else if (q.warn !== 1) this.done[q.warn < 1 ? 'fast' : 'slow']++; }
  // before the enemies act: a fake goes away, and the second of two gets ready
  step() {
    const { f, K } = this, { t } = f, some = ([a, z]) => a + (z - a) * f.r(); for (const s of f.foes) {
      const q = s.flare; if (q?.fake && (q.hit - t) / q.warn <= K.gone) { s.flare = null; s.play = null; s.phase = 'line'; s.next = 'real'; s.T = 1; s.rest = some(K.then); f.say('feint', { k: s.k }); continue; }
      if (!q && s.play?.double) { s.play = null; if (s.gone || s.fall || s.stun > t || s.held0 > t || s.dark > t || f.t < f.burnt + .1 /* his emergency burn shook it off */) continue; s.phase = 'line'; s.next = 'second'; s.T = 1; s.rest = some(K.beat); }
    }
  }
}
