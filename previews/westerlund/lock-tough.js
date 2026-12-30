// How much a ship of theirs can take, and how small groups attack. All numbers of the strength stand here, so one of them can change alone
//   how.tough = 'light' | 'middle' | 'strong': more shield and hull, and the hull decides   how.tricks = true: one to three ships are harder to read
//   f.law: the numbers of this fight, from lawOf()   f.tricks: null or new Tricks(f)
// Without them everything is as before: PLAIN holds the old rules
// The hull plan sets these numbers for each class of ship later. A hit on the core counts only when the shield is down and the hull is worn, so armor for each side can stand before it later
export const PLAIN = { hull: 1, shield: 1, holds: 0, worn: 1, weak: .6, bare: false, part: .2, great: 1, narrow: 1, kill: 1 };
// hull, shield: times the usual. holds: so much of its whole shield a perfect volley takes at most (0: all of it). worn: broken parts and hits on the core end a ship only below this share of its hull, with the shield down. weak: below this share both windows open, and bare: only with the shield down
// part: of its hull that goes with a broken part. great: so much of its hull the great gun takes from a ship that is hardly hurt; a worn one it ends, as before. narrow: the perfect strip and the counter window against the usual width. kill: the window of the kill chain against its usual width. It stays narrower than the perfect strip, and that one narrower than the disable
const NARROW = { narrow: .84 /* 81 ms → 68, the counter 84 → 70 */, kill: .81 /* 74 → 60 */, weak: .4, bare: true };
export const TOUGH = {
  light: { ...PLAIN, ...NARROW, hull: 1.3, shield: 1.5, holds: .6, worn: .5, part: .12, great: .6 },
  middle: { ...PLAIN, ...NARROW, hull: 1.7, shield: 2, holds: .55, worn: .45, part: .1, great: .55 },
  strong: { ...PLAIN, ...NARROW, hull: 2.3, shield: 2, holds: .4, worn: .4, part: .07, great: .5 },
};
export const lawOf = (t) => (t && typeof t === 'object' ? { ...PLAIN, ...t } : TOUGH[t] || PLAIN);
// The tricks. Nothing here is luck for the player: each one shows itself in its first moment, to the eye and to the ear
// uneven: the crescent runs faster or slower, and its sound is higher or deeper. Both end with the hit, as always
// double: a second thin crescent stands behind the first from the start. The second shot follows right after the first, whether that one hit or not
// fake: only the outline of a crescent, and a dry click in the place of the sound that every real shot has. It goes away long before the moment to dodge, and a real one follows
export const TRICKS = { most: 3 /* so many ships are left at most: a crowd is hard enough to read */, after: 1 /* so many plain shots come first in a battle */, double: .4, fake: .25, uneven: .5, fast: .68, slow: 1.45 /* times the usual way of a shot */, beat: [.12, .4] /* s until the second of two begins */, gone: .46 /* of the way is left when a fake goes away */, then: [.15, .6] /* s until the real one */ };
export class Tricks {
  constructor(f) { this.f = f; this.n = 0; this.done = { double: 0, fake: 0, fast: 0, slow: 0 }; }
  get on() { return this.f.foes.length <= TRICKS.most; }
  // ship s is about to fire: what kind of shot? It is asked in every step until the shot leaves, so the answer stays
  plan(s) {
    if (s.trick) return s.trick; const { f } = this, K = TRICKS, plain = { warn: 1 }; if (!this.on || this.n < K.after) return plain; const x = f.r(), own = s.type === 'gunship' /* it has a beat of its own */, a = s.next; s.next = null;
    const warn = f.r() < K.uneven ? (f.r() < .5 ? K.fast : K.slow) : 1; return s.trick = a === 'second' ? { warn, second: true } : a === 'real' || own ? { warn } : x < K.double ? { warn, double: true } : x < K.double + K.fake ? { warn: 1, fake: true } : { warn };
  }
  fires(s, q) { this.n++; s.trick = null; s.play = q; if (q.double) this.done.double++; if (q.fake) this.done.fake++; else if (q.warn !== 1) this.done[q.warn < 1 ? 'fast' : 'slow']++; }
  // before the enemies act: a fake goes away, and the second of two gets ready
  step() {
    const { f } = this, { t } = f, K = TRICKS, some = ([a, z]) => a + (z - a) * f.r(); for (const s of f.foes) {
      const q = s.flare; if (q?.fake && (q.hit - t) / q.warn <= K.gone) { s.flare = null; s.play = null; s.phase = 'line'; s.next = 'real'; s.T = 1; s.rest = some(K.then); f.say('feint', { k: s.k }); continue; }
      if (!q && s.play?.double) { s.play = null; if (s.gone || s.fall || s.stun > t || s.held0 > t || s.dark > t || f.t < f.burnt + .1 /* his emergency burn shook it off */) continue; s.phase = 'line'; s.next = 'second'; s.T = 1; s.rest = some(K.beat); }
    }
  }
}
