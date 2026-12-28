// The picture of the firing solution stays sharp: every point of the screen gets its own point of the picture. When the computer is too slow for that, haze, dust, glow, shadows and the smoothing of edges get cheaper, in this order. The sharpness itself goes down only when the player chooses that, or when a picture takes longer than CRAWL. The pause says which it is. (pace.js, of the other fight, lowers the sharpness early)
//   const p = new Sharp({ full, saved, smooth })   p.frame(ms, { slow, still }) → true when something changed   p.now → the step   p.ratio   p.per → pictures in a second   p.heavy: all is cheap, and it is still not smooth   p.save → for the next visit
export const FINE = 17.6 /* ms */, CRAWL = 42, FLOOR = .6, COUNT = 24, STEPS = [
  { samples: 4, gas: 1, dust: 120, glow: 1, map: 2048, shade: true }, { samples: 4, gas: .75, dust: 70, glow: 1, map: 2048, shade: true }, { samples: 4, gas: .5, dust: 40, glow: .5, map: 1024, shade: true }, { samples: 2, gas: .5, dust: 30, glow: .5, map: 1024, shade: true },
  { samples: 0 /* smoothed after the picture */, gas: .5, dust: 24, glow: .5, map: 1024, shade: true }, { samples: 0, gas: .5, dust: 24, glow: .5, map: 1024, shade: false }];
export class Sharp {
  // full: points of the screen for each point of the page. saved: from the last visit. Then one step better is tried once
  constructor({ full = 1, saved = null, smooth = false } = {}) { this.full = full; this.smooth = smooth; this.step = Math.max(0, Math.min(STEPS.length - 1, (saved?.step || 0) - 1)); this.ratio = full; this.l = []; this.rest = 20; this.ms = 0; this.first = this.was = null; this.fixed = false; }
  get now() { return STEPS[this.step]; } get save() { return { step: this.step }; } get last() { return this.step === STEPS.length - 1; }
  get per() { return this.ms ? Math.round(1000 / this.ms) : 0; } get heavy() { return this.ms > FINE * 1.25 && (this.last || this.fixed || this.step === STEPS.length - 2); } get lower() { return this.ratio < this.full - .01; }
  choose(smooth) { this.smooth = smooth; this.fixed = false; this.first = this.was = null; this.l.length = 0; this.rest = 8; if (!smooth) this.ratio = this.full; }
  // slow: a moment is open, nothing may change now. still: the fight waits, so a step that stops the picture for an instant may come
  frame(ms, { slow = false, still = false } = {}) {
    if (this.hold || slow || ms > 400 || ms <= 0) { this.l.length = 0; return false; } if (this.rest > 0) { this.rest--; return false; } this.l.push(ms); if (this.l.length < COUNT) return false; const m = this.ms = [...this.l].sort((a, z) => a - z)[Math.floor(COUNT * .6)]; this.l.length = 0; if (m <= FINE || this.fixed) return false;
    this.first ??= { m, step: this.step }; const shade = this.step === STEPS.length - 2; if (!this.last && (!shade || still)) { this.step = Math.min(shade ? STEPS.length - 1 : STEPS.length - 2, this.step + (m > 28 ? 2 : 1)); this.rest = 10; return true; }
    // all is cheap now. No faster than at first: then it is not the picture that takes the time (a screen of 30 pictures a second, a busy computer), so the good picture comes back
    const soften = this.smooth || m > CRAWL; if (!soften && this.first.step < 3 && m > this.first.m * .93 && !this.lower) { this.step = this.first.step; this.fixed = true; this.rest = 10; return true; }
    // fewer points brought nothing: the full sharpness comes back
    if (this.was && m > this.was * .95) { this.ratio = this.full; this.step = Math.min(this.step, this.first.step); this.was = null; this.fixed = true; this.rest = 10; return true; }
    if (soften && this.ratio > FLOOR + .01) { this.was = m; this.ratio = Math.max(FLOOR, this.ratio * Math.max(.7, Math.min(.86, Math.sqrt((this.smooth ? FINE : CRAWL) * .94 / m)))); this.rest = 10; return true; } return false;
  }
}
