// The cost governor of a fleet battle: one place decides what gives way when a picture takes too long. First what nobody can see, last the resolution.
//   const g = new Governor(10, screen); goal and the time between two pictures of this screen, in ms: a 60 Hz screen never gives less than 16.7, and that is no reason to lower anything
//   g.feed({ card, script, frame }) for each picture, in ms (card: null when the browser does not tell); true: g.now has changed
//   const c = new Card(renderer); c.begin(); ...draw...; c.end(); c.ms: how long the graphics card took, some pictures late. null: this browser does not tell
// A screen can be slower than 60 Hz, or a browser can hold the page at 30 pictures a second to save power. The picture then comes just as late on the lowest step as on the first: the screen sets the time, so the governor goes back and remembers it (`proved`).
// enough: ms. At the light level it is good enough when four of five pictures come this fast, and no resolution is given up to be faster. 0: it wants the goal, as the films do. A fleet battle on a weak computer takes 34: 30 pictures a second, sharp, and not 40 blurred ones
// It looks at the middle value of WINDOW pictures, so one slow picture changes nothing. A step back up waits longer each time that it did not hold, so the picture does not jump to and fro.
export const STEPS = [
  { name: 'full', bias: 1, shadow: 3, level: 1, scale: 1 }, { name: 'far ships simpler', bias: 1.6, shadow: 4, level: 1, scale: 1 }, { name: 'edges smoothed after the picture, shadows less often, gas in fewer steps', bias: 2.2, shadow: 6, level: .75, scale: 1, samples: 0 }, // four samples for each point are the largest part of the full picture, because each small triangle is worked out for all of its edges
  { name: 'light hulls, no shadows', bias: 2.2, shadow: 6, level: .5, scale: 1, lite: true },
  ...[.9, .8, .7, .6, .5, .45].map((scale) => ({ name: `light, resolution ${Math.round(scale * 100)} %`, bias: 2.2, shadow: 6, level: .5, scale, lite: true })),
];
export const LIGHT = STEPS.findIndex((s) => s.lite);
const SLOWEST = 34, FILM = 43; // ms: a page that is held at 30 pictures a second; a screen of 24 Hz, which must also be what screenTime() saw. Slower than that is never the screen
const WINDOW = 50, HIGH = 8.6, LOW = 5.6, mid = (l) => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; }; // ms. The goal is 10 ms for one picture
// the time between two pictures of this screen when there is nothing to do, in ms. null: no pictures came, for example in a hidden tab
export const screenTime = (n = 40) => new Promise((r) => { const l = []; let was = 0; const f = (t) => { if (was) l.push(t - was); was = t; if (l.length < n) requestAnimationFrame(f); else r(l.sort((x, y) => x - y)[n >> 1]); }; requestAnimationFrame(f); setTimeout(() => r(null), 4000); });
export class Governor {
  // half: ms after which it decides; 0: after WINDOW pictures
  constructor(goal = 10, screen = 0, half = 0, enough = 0) { this.half = half; this.enough = enough; this.sum = 0; this.low = Infinity; this.goal = goal; this.set(screen); this.at = 0; this.l = []; this.calm = 0; this.hold = 3; this.changes = 0; this.skip = 0; this.slows = 0; this.base = null; this.found = false; this.seen = screen; this.doubt = false; this.still = 0; }
  get now() { return STEPS[this.at]; }
  set(screen, proved = false) { if (!proved) screen = Math.min(screen, 17.5); /* measured while the page was busy, a screen looks slower than it is */ this.proved = proved; if (!proved) this.found = false; this.screen = Math.max(this.goal, screen); this.quick = Math.max(this.goal * .85, screen * 1.05); }
  // the time between two pictures while the page has nothing to do. Only a faster one counts: a busy page looks slower than the screen is
  idle(ms) { if (!ms) return; if (ms < this.screen * .8) { if (this.proved) this.doubt = true; /* the screen is fast after all: such a proof does not count again */ this.set(ms); } if (!this.seen || ms < this.seen) this.seen = ms; }
  // a pause or a new film: what was seen before does not count
  clear(film) { this.l = []; this.sum = 0; this.slows = 0; if (film) { this.skip = this.half * 2; /* the first second of a film is not a measure */ this.base = null; this.hold = 3; this.calm = 0; this.up = false; this.helps = false; } }
  feed(o) {
    if (this.skip > 0) { this.skip -= o.frame; return false; } this.l.push(o); this.sum += o.frame; if (this.half ? this.sum < this.half || this.l.length < 4 : this.l.length < WINDOW) return false; this.sum = 0; const L = this.l, fine = this.enough && L.filter((x) => x.frame > this.enough).length <= L.length * .2 /* not the middle value: a mix of 33 and 50 ms is not steady */, told = L.filter((x) => x.card != null), script = mid(L.map((x) => x.script)), frame = mid(L.map((x) => x.frame)), k = this.goal / 10, card = told.length > L.length / 2 ? mid(told.map((x) => x.card)) : null; this.l = []; this.last = { card, script, frame }; if (frame < this.screen * .95) this.set(frame, this.proved && frame > this.screen * .8);
    // without a card time: a picture that comes late although the script is short is the work of the card
    const slow = card != null ? card > HIGH * k : frame > this.screen * 1.06 && script < frame * .6, busy = script > 7 * k, easy = script < 5 * k && (card != null ? card < LOW * k : frame < this.quick);
    if (this.still) { this.fast = frame > this.still * .8 ? 0 : (this.fast || 0) + 1; if (frame < this.still * 1.3 && this.fast < 6) return false; this.still = this.fast = 0; /* much worse, or fast for some seconds: decide anew. One easy moment of a film is not enough */ }
    this.slows = slow ? this.slows + 1 : 0; const last = STEPS.length - 1, b = this.base, to = (at) => { this.at = at; this.calm = 0; this.changes++; return true; };
    // the light level is on and the picture comes exactly as late as before: is it the screen? The lowest step tells. (A screen shows whole pictures only, so a small gain of the card can stay hidden: one step alone proves nothing.)
    if (b && this.at === last && frame < b.frame * .95) this.helps = true; /* fewer pixels help, so it is not the screen: that question is answered for this film */
    if (slow && card == null && b && !(this.enough && this.helps) && this.at >= LIGHT && Math.abs(frame - b.frame) < b.frame * .05) { if (this.at < last) return to(last); if (this.doubt) { this.base = null; this.up = false; this.still = frame; return to(LIGHT); } /* no step helps: light, with all pixels, and no more changes until it gets much worse */ if (frame < SLOWEST || frame < FILM && Math.abs(frame - this.seen) < frame * .05) { this.set(frame, true); this.found = true; /* the page looks at it one time, and takes the full hulls back */ this.base = null; this.up = false; return to(b.at); } }
    if (slow && this.at < last && !(this.at >= LIGHT && fine) || busy && this.at < 2) {
      const far = slow && this.at < LIGHT && (card ?? frame) > (card != null ? HIGH * k : this.screen) * 1.7, next = far ? Math.max(this.at + 1, LIGHT - 1) : this.at + 1; /* far too slow: a weak computer, so go to the last level with full hulls at once, and then to the light one */ if (next >= LIGHT && this.at < LIGHT && this.slows < 2) return false; /* one slow half second is not enough for that */
      if (this.up) this.hold = Math.min(40, this.hold * 2); this.up = false; if (slow) this.base ??= { at: this.at, frame }; return to(next);
    }
    this.calm = easy || (this.at > LIGHT && fine) /* fast enough with fewer pixels: try more */ ? this.calm + 1 : 0; if (this.calm >= this.hold && this.at) { this.up = true; if (this.base && this.at - 1 <= this.base.at) this.base = null; return to(this.at - 1); } return false;
  }
}
export class Card {
  constructor(renderer) { this.gl = renderer.getContext(); this.x = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.ms = null; this.wait = []; this.free = []; this.on = false; }
  begin() { const { gl, x } = this; if (!x) return; while (this.wait.length && gl.getQueryParameter(this.wait[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.wait.shift(); if (!gl.getParameter(x.GPU_DISJOINT_EXT)) this.ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.free.push(q); } if (this.wait.length > 6) return; const q = this.free.pop() || gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); this.wait.push(q); this.on = true; }
  end() { if (this.on) { this.gl.endQuery(this.x.TIME_ELAPSED_EXT); this.on = false; } }
}
