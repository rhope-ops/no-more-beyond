// The perfect shot: the player picks a place on the hull, the eye rides in with the shots, and all of them land there in the same instant. Pure: the times, the ways and which part a place belongs to. All seconds are seconds of the player; the fight stands still meanwhile (lock.js: aim, land, resume)
//   const t = new Take({ brief, R, L, own, still })   t.step(dt) → what began: 'ride', 'land', 'resume', 'done'   t.choose()   t.skip()   t.phase, t.q (0 … 1 of the ride), t.zoom   t.reach: metres from the place to the eye   chain: one lock after another from the first moment, until t.unlink(dies)   death: the eye only watches a ship die
export const TAKE = { come: .35, pick: 1.23 /* a third of a second more (the Maintainer, 2026-12-29) */, ride: 1, hit: .45, dies: 2.3 /* the ship breaks up: the eye stays longer */, go: .4, watch: 2.4 /* the death of a ship: the way there, and how long the eye stays */, slow: .5 /* so fast its pieces fly then */, chain: { come: .4 /* the eye rides in while the first lock runs already */, wide: 1.55, slow: .3 } /* while one lock follows another: the eye stands so many lengths off */, home: .4, brief: { ride: .8, hit: .3 }, again: 9 /* s after a full one, in which the next is a short one */, hand: .3 /* a click so soon after the last one is still the same click */,
  first: 1.25, near: 1, out: 3.2 /* lengths of the target that the eye stands off: at first, at the hit, at most */, part: .4 /* of the way to the guns, at most */, side: .36, up: .26 };
const sat = (x) => Math.max(0, Math.min(1, x)), S = (x) => ((x = sat(x)), x * x * x * (x * (6 * x - 15) + 10)), mix = (a, b, k) => a + (b - a) * k;
// how much of its way a shot has done. It gets slower over the last stretch, so that the eye can follow it in
export const flown = (q) => 1 - (1 - sat(q)) ** 2.1;
// each place on the hull belongs to one part. y, z: from the middle, 1 = the tip. The middle holds the sensors, the points guns and engines, the radiators lie between
export const partAt = (y, z) => { const far = Math.hypot(y, z); return far < .2 ? 'sensors' : far < .45 ? 'radiators' : Math.abs(y) > Math.abs(z) ? 'guns' : 'engines'; };
export const SITES = [['guns', .74, 0], ['guns', -.74, 0], ['engines', 0, .74], ['engines', 0, -.74], ['sensors', 0, 0], ['radiators', .33, 0]];
export class Take {
  // R: metres from the guns to the place. L: size of the target. own: half of the own ship. still: the player wants no camera that flies
  constructor({ brief = false, R = 3000, L = 600, own = 300, still = false, death = false, chain = false } = {}) { this.brief = brief; this.death = death; this.opens = chain; this.L = L; this.grand = death; this.still = still; this.near = TAKE.near * L; this.first = Math.min(TAKE.first * L, Math.max(this.near, R - own * 1.3 - 60)); this.far = Math.max(this.near, Math.min(TAKE.out * L, TAKE.part * R, R - own * 1.3 - 60)); if (death) { this.near = this.first = Math.min(1.45 * L, Math.max(.8 * L, R - own * 1.3 - 60)); this.far = this.near * 1.35; } this.phase = death ? 'go' : chain ? 'chain' : brief ? 'ride' : 'come'; this.t = this.age = 0; this.said = brief ? ['ride'] : []; this.hitFor = brief ? TAKE.brief.hit : TAKE.hit; this.back = false; }
  get rides() { return this.brief ? TAKE.brief.ride : TAKE.ride; } get q() { return this.phase === 'ride' ? sat(this.t / this.rides) : this.phase === 'come' || this.phase === 'pick' ? 0 : 1; } get picks() { return this.phase === 'come' || this.phase === 'pick'; }
  get left() { return this.phase === 'pick' ? 1 - this.t / TAKE.pick : 1; }
  // 0: the eye of the fight. 1: the eye of the shot
  get zoom() { if (this.still) return this.phase === 'home' ? 0 : 1; if (this.opens && this.phase !== 'home') return S(this.age / TAKE.chain.come); return this.phase === 'go' ? S(this.t / TAKE.go) : this.phase === 'come' ? S(this.t / TAKE.come) : this.phase === 'home' ? 1 - S(this.t / TAKE.home) : this.brief && this.phase === 'ride' ? S(this.q / .5) : 1; }
  // the eye runs back along the line to the guns until the shots come past, and goes in behind them
  get reach() { if (this.death) return mix(this.near, this.far, S((this.phase === 'go' ? this.t : TAKE.go + this.t) / (TAKE.go + TAKE.watch))); if (this.still) return this.first; const { q } = this, wide = Math.min(TAKE.chain.wide * this.L, this.first * 1.24); if (this.phase === 'chain') return mix(this.near, wide, S(this.t / .7)); if (this.linked) return mix(wide, wide * 1.35, S((this.age - this.linked) / 2)); if (this.brief) return mix(this.near, this.far, 1 - S((q - .3) / .7)); return q < .4 ? mix(this.first, this.far, S(q / .4)) : mix(this.near, this.far, 1 - S((q - .4) / .6)); }
  to(phase, t = 0) { this.phase = phase; this.t = t; }
  choose() { if (!this.picks || this.age < TAKE.hand) return false; this.wants = true; return true; }
  skip() { if (['watch', 'hit'].includes(this.phase) && this.grand && this.t > .5) { this.to('home'); return true; } if (this.phase !== 'ride' || this.t < TAKE.hand) return false; this.fast = true; return true; } // the rest of the ride goes by in an instant, without a cut
  // the target breaks up
  dies() { this.hitFor = TAKE.dies; this.grand = true; }
  link() { this.linked = 1e9; if (this.phase !== 'chain') this.to('chain'); }
  unlink(dies) { if (this.phase !== 'chain') return; this.linked = this.age; this.to('hit'); this.hitFor = dies ? TAKE.dies : .3; this.grand = !!dies; }
  // the fight went on without it: home
  leave() { if (this.phase !== 'home') { this.to('home'); this.back = true; } }
  step(dt) {
    const out = this.said; this.said = []; this.t += this.fast && this.phase === 'ride' ? dt * Math.max(1, this.rides / .22) : dt; this.age += dt; for (let i = 0; i < 6; i++) {
      if (this.phase === 'go' && this.t >= TAKE.go) this.to('watch', this.t - TAKE.go); else if (this.phase === 'watch' && this.t >= TAKE.watch) this.to('home', this.t - TAKE.watch); else if (this.phase === 'come' && this.t >= TAKE.come) this.to('pick', this.t - TAKE.come); else if (this.phase === 'pick' && (this.wants || this.t >= TAKE.pick)) { this.to('ride', this.wants ? 0 : this.t - TAKE.pick); out.push('ride'); } else if (this.phase === 'ride' && this.t >= this.rides) { this.to('hit', this.t - this.rides); out.push('land'); break; /* the page tells the rules first: the ship may break up */ } else if (this.phase === 'hit' && this.t >= this.hitFor) this.to('home', this.t - this.hitFor); else break; }
    if (this.phase === 'home') { if (!this.back && this.zoom < .3) { this.back = true; out.push('resume'); } if (this.t >= TAKE.home) out.push('done'); } return out;
  }
}
