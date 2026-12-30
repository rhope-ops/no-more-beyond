// The picture adapts to the computer: it measures how long pictures take and makes them cheaper until the fight runs smoothly. First the edges are smoothed after the picture and not with four samples for each point, which saves most; then fewer pixels, in small steps that nobody sees; then fewer effects, and those only while the ships wait for orders. Never while time is slow. Pure: duel-stage.js does what it says
//   const p = new Pace({ most: 1.6, saved })   p.frame(ms, { still, slow }) → null, or { ratio, plain, soft } to use from now on   p.save → what to keep for the next visit
export const FINE = 17.6 /* ms: 60 pictures a second, with a little room */, LOW = .55, STEP = .86, COUNT = 24;
export class Pace {
  constructor({ most = 1.6, saved = null } = {}) { this.most = most; this.plain = !!saved?.plain; this.soft = this.plain || !!saved?.soft; this.firm = !!saved?.firm; /* four samples were tried again and are too slow here */ this.back = false; this.ratio = Math.max(LOW, Math.min(most, saved?.ratio || most)); this.l = []; this.rest = 12; this.tried = saved ? 0 : 1; this.good = 0; }
  get save() { return { ratio: +this.ratio.toFixed(2), plain: this.plain, soft: this.soft, firm: this.firm }; }
  // ms: since the last picture. still: the ships wait for orders, so an effect may go. slow: the moment is open, nothing changes
  frame(ms, { still = false, slow = false } = {}) {
    if (slow || ms > 400 || ms <= 0) { this.l.length = 0; return null; } if (this.rest > 0) { this.rest--; return null; } this.l.push(ms); const n = this.l.length, m = [...this.l].sort((a, z) => a - z)[Math.floor(n * .6)]; if (n < (n >= 9 && m > 28 ? 9 : COUNT)) /* very slow: no need to wait for more */ return null; this.l.length = 0;
    if (m <= FINE) { this.good++; if (this.good > 3) this.back = false; /* the samples hold */ /* a second visit: once, look whether there is room for more */ if (still && !this.tried && this.good > 2 && this.ratio < this.most) { this.tried = 1; return this.to(Math.min(this.most, this.ratio / STEP), this.plain); }
      if (still && !this.tried && this.good > 2 && this.soft && !this.plain && !this.firm) { this.tried = 1; this.back = true; this.soft = false; return this.to(this.ratio, false); } return null; } /* one busy second long ago must not take the samples away for ever */
    if (this.back) { this.back = false; this.soft = this.firm = true; return this.to(this.ratio, this.plain); } /* the samples are too slow here: exactly the picture of before, no pixel less */ const first = !this.soft; this.good = 0; this.tried = 1; if (first) { this.soft = true; if (m < FINE * 2.2) return this.to(this.ratio, this.plain); /* much too slow: that and fewer pixels at once */ }
    // pixels cost most: so many fewer would do. In the middle of a turn one small step, before it all of them at once
    const want = this.ratio * Math.sqrt(FINE * .94 / m); if (this.ratio > LOW + .01 && (!still || this.plain || want >= LOW * .92)) return this.to(Math.max(LOW, still ? Math.min(this.ratio * STEP, want) : this.ratio * STEP), this.plain);
    if (still && !this.plain) return this.to(Math.min(this.most, 1), true); return first ? this.to(this.ratio, this.plain) : null;
  }
  to(ratio, plain) { this.ratio = ratio; this.plain = plain; this.rest = plain && !this.was ? 30 : 6; this.was = plain; return { ratio, plain, soft: this.soft ||= plain }; }
}
