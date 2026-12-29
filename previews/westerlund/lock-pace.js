// The picture of the firing solution stays sharp: every point of the screen gets its own point of the picture. When the computer is too slow for that, haze, dust, glow, shadows and the smoothing of edges get cheaper, in this order. The sharpness itself goes down only when the player chooses that, or when a picture takes longer than CRAWL. The pause says which it is. (pace.js, of the other fight, lowers the sharpness early)
//   const p = new Sharp({ full, saved, smooth })   p.frame(ms, { slow, still }) → true when something changed   p.now → the step   p.ratio   p.per → pictures in a second   p.heavy: all is cheap, and it is still not smooth   p.save → for the next visit
export const FINE = 17.6 /* ms */, CRAWL = 42, FLOOR = { chosen: .6, forced: .8 }, COUNT = 24, WAIT = 90 /* pictures at the start that count for nothing: a page that loads is slow for a moment */, TWICE = 2 /* slow spells in a row before anything gets cheaper */, EASY = 2 /* the cheapest step that still has every edge smooth */, BACK = 30 /* smooth spells, about 12 s: then one step better is tried */, STEPS = [
  { samples: 4, gas: 1, dust: 120, glow: 1, map: 2048, shade: true, deep: true }, { samples: 4, gas: .75, dust: 70, glow: 1, map: 2048, shade: true, deep: true }, { samples: 4, gas: .5, dust: 40, glow: .5, map: 1024, shade: true, deep: true }, { samples: 2, gas: .5, dust: 30, glow: .5, map: 1024, shade: true, deep: false /* a hole shows its rooms on the wall behind it, and nothing looks for the edge of the hole */ },
  { samples: 0 /* smoothed after the picture */, gas: .5, dust: 24, glow: .5, map: 1024, shade: true, deep: false }, { samples: 0, gas: .5, dust: 24, glow: .5, map: 1024, shade: false, deep: false }];
export class Sharp {
  // full: points of the screen for each point of the page. saved: from the last visit. It starts two steps better than that and learns again
  constructor({ full = 1, saved = null, smooth = false } = {}) { this.full = full; this.smooth = smooth; this.step = Math.max(0, Math.min(STEPS.length - 1, (saved?.step || 0) - 2)); this.ratio = full; this.l = []; this.rest = WAIT; this.ms = 0; this.first = this.was = null; this.fixed = false; this.bad = 0; this.good = 0; this.worst = -1 /* the best step that was tried again and was too slow */; this.try = null; this.best = null; this.halves = 0; this.ease = null; this.stays = false; }
  get now() { return STEPS[this.step]; } get save() { return { step: this.step }; } get last() { return this.step === STEPS.length - 1; }
  get per() { return this.ms ? Math.round(1000 / this.ms) : 0; } get heavy() { return this.ms > FINE * 1.25 && (this.last || this.fixed || this.step === STEPS.length - 2); } get lower() { return this.ratio < this.full - .01; }
  choose(smooth) { this.smooth = smooth; this.fixed = false; this.first = this.was = null; this.l.length = 0; this.rest = 8; this.bad = this.good = 0; this.worst = -1; if (!smooth) this.ratio = this.full; }
  // true: this spell is dealt with. ease: { from: the step before, bad, good: spells since then, won: it brought something }
  halved(m) {
    this.best = Math.min(this.best ?? m, m); const half = m > this.best * 1.6, E = this.ease, to = (s) => { this.step = s; this.rest = 10; this.halves = 0; };
    if (E) { if (!half) { E.won = true; E.bad = 0; if (++E.good >= BACK * 4) { to(E.from); this.ease = null; } } else if (++E.bad >= 3) { to(E.from); this.ease = null; this.stays = true; } return true; }
    if (!half || this.stays || this.step >= EASY) { this.halves = 0; return false; } if (++this.halves < 3) return true; this.ease = { from: this.step, bad: 0, good: 0 }; to(EASY); return true;
  }
  // slow: a moment is open, nothing may change now. still: the fight waits, so a step that stops the picture for an instant may come
  frame(ms, { slow = false, still = false } = {}) {
    if (this.hold || slow || ms > 400 || ms <= 0) { this.l.length = 0; return false; } if (this.rest > 0) { this.rest--; return false; } this.l.push(ms); if (this.l.length < COUNT) return false; const m = this.ms = [...this.l].sort((a, z) => a - z)[Math.floor(COUNT * .6)]; this.l.length = 0;
    // a screen of 144 pictures a second drops to 72 at once when a picture takes a little too long (the Maintainer's second run, 2026-12-29: 72 after 144). best: what this screen shows when all is well. Only haze, dust and glow get cheaper for that, never what makes the picture sharp, and if it brings nothing, the good haze comes back for good
    if (m <= FINE && !this.fixed && this.halved(m)) return this.rest > 0;
    // it runs well for a while: one step better comes back, and stays when that runs well too. So a slow minute never leaves a poor picture for good
    if (m <= FINE) { this.bad = 0; this.try = null; if (this.fixed || !this.step || ++this.good < BACK) return false; this.good = 0; const to = this.step - 1; if (to <= this.worst || STEPS[to].shade !== this.now.shade && !still) return false; this.step = to; this.try = to; this.first = null; this.rest = 10; return true; }
    this.good = 0; if (this.fixed) return false; if (this.try === this.step) { this.worst = this.step; this.try = null; this.step++; this.rest = 10; return true; } if (++this.bad < TWICE) return false; this.bad = 0;
    this.first ??= { m, step: this.step }; const shade = this.step === STEPS.length - 2; if (!this.last && (!shade || still)) { this.step = Math.min(shade ? STEPS.length - 1 : STEPS.length - 2, this.step + (m > 28 ? 2 : 1)); this.rest = 10; return true; }
    // all is cheap now. No faster than at first: then it is not the picture that takes the time (a screen of 30 pictures a second, a busy computer), so the good picture comes back
    const soften = this.smooth || m > CRAWL, floor = this.full * (this.smooth ? FLOOR.chosen : FLOOR.forced); if (!soften && this.first.step < 3 && m > this.first.m * .93 && !this.lower) { this.step = this.first.step; this.fixed = true; this.rest = 10; return true; }
    // fewer points brought nothing: the full sharpness comes back
    if (this.was && m > this.was * .95) { this.ratio = this.full; this.step = Math.min(this.step, this.first.step); this.was = null; this.fixed = true; this.rest = 10; return true; }
    if (soften && this.ratio > floor + .01) { this.was = m; this.ratio = Math.max(floor, this.ratio * Math.max(.7, Math.min(.86, Math.sqrt((this.smooth ? FINE : CRAWL) * .94 / m)))); this.rest = 10; return true; } return false;
  }
}
