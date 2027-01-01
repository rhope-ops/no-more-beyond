// How long the graphics card needs, in a browser that hides its timer (that of the Maintainer does). Two ways, both only for the numbers of a run: a fence after a picture says when the card is through with it, and two seconds with half as many points in each line, on the screen after a fight, say how much of that time hangs on the number of points
//   const f = new Fence(gl)   f.ask() right after a picture   f.ms: the middle of the last ones, or null   const h = new Halves(stage, fence)   h.step(ms) for each picture → true while it runs   h.data → { full: [ms, pictures a second], half: […] }
const mid = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? +s[s.length >> 1].toFixed(2) : null; };
export class Fence {
  constructor(gl, later = (fn) => setTimeout(fn, 1), now = () => performance.now()) { this.gl = gl; this.later = later; this.now = now; this.l = []; this.busy = false; this.can = !!gl?.fenceSync; }
  ask() { const { gl } = this; if (!this.can || this.busy) return; const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush(); this.busy = true; const t0 = this.now(), look = () => { const q = gl.clientWaitSync(s, 0, 0), ms = this.now() - t0; if (q === gl.TIMEOUT_EXPIRED && ms < 120) return void this.later(look); gl.deleteSync(s); this.busy = false; if (q === gl.ALREADY_SIGNALED || q === gl.CONDITION_SATISFIED) { this.l.push(ms); if (this.l.length > 60) this.l.shift(); } else if (q === gl.WAIT_FAILED) this.can = false; }; this.later(look); }
  get ms() { return mid(this.l); } clear() { this.l.length = 0; }
}
export const PART = { rest: .3 /* s of each half that count for nothing */, each: 2 };
export class Halves {
  constructor(stage, fence) { this.stage = stage; this.fence = fence; this.t = 0; this.i = 0; this.l = [[], []]; this.data = null; const P = stage.pace; this.was = P && { ratio: P.ratio, hold: P.hold }; if (!P) this.over = true; else P.hold = true; fence.clear(); }
  step(ms) {
    if (this.over) return false; this.t += ms / 1000; if (this.t > PART.rest) { if (ms < 200) this.l[this.i].push(ms); this.fence.ask(); } else this.fence.clear(); if (this.t < PART.each) return true; const got = [this.fence.ms, this.l[this.i].length ? Math.round(1000 / mid(this.l[this.i])) : null]; this.got = [...(this.got || []), got]; this.fence.clear(); this.t = 0;
    if (++this.i > 1) { this.data = { full: this.got[0], half: this.got[1] }; this.stop(); return false; } this.stage.pace.ratio = this.was.ratio * .5; this.stage.apply(); return true;
  }
  // back to the picture as it was, also when he goes on before it is through
  stop() { if (this.over) return; this.over = true; const P = this.stage.pace; P.ratio = this.was.ratio; P.hold = this.was.hold; this.stage.apply(); }
}
