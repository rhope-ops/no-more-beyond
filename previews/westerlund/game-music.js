// The music of the game page. Each role (map, plan, fight, …) has a list of pieces. A piece streams from an <audio> element, so it takes a few MB and not the 55 MB of a decoded one.
//   const s = new Score(ctx, out);  s.to('fight');  s.to('map', 'last-beacon')  go on with this piece;  s.to(null)  silence;  s.tick()  some times a second;  s.hold(true)  the page is hidden
// The levels of all players together are never over 1: a change moves all of them in a straight line for the same seconds. A role that comes back goes on where it was, because a turn of a fight lasts only some seconds.
// Only pieces of the second edition (tools/music/westerlund_score.py): own instruments and melodies, nothing from the first game, none refused.
export const ROLES = { map: ['exploration.2', 'last-beacon', 'no-carrier'], plan: ['turn-planning.2'], fight: ['knife-range.2', 'every-engine-lit', 'knife-range', 'fleet-battle.2'], asi: ['battle-asi'], uic: ['battle-uic'], xeno: ['xenoform.3', 'theme-xenoform.2'], menu: ['song-the-long-way-down'], demi: ['song-the-long-way-down'] }; // menu: before a game starts; demi: a ruin of the Demiurges is found, and as long as the ship is there
export const PIECES = [...new Set(Object.values(ROLES).flat())];
export const LEVEL = { map: .5, plan: .36, fight: .4, asi: .4, uic: .4, xeno: .55, menu: .55, demi: .55 }, FADE = { map: 4, plan: 1.5, fight: 1.5, asi: 1.5, uic: 1.5, xeno: 3, menu: 3, demi: 4, off: 1.5 }, REST = 25, TAIL = 3; // seconds: a fade into the role, a pause after a piece on the map, how long before the end the next piece starts
const dead = (d) => { d.dead = true; d.el.onerror = null; d.el.pause(); d.el.removeAttribute('src'); d.el.load(); d.src.disconnect(); d.g.disconnect(); };

export class Score {
  constructor(c, out, { make = (src) => { const e = new Audio(); e.preload = 'auto'; e.src = src; return e; }, dir = 'audio/music/', turn = Math.random } = {}) { Object.assign(this, { c, out, make, dir, role: null, decks: [], bad: new Map(), next: {}, wait: 0, held: false }); for (const r in ROLES) this.next[r] = Math.floor(turn() * ROLES[r].length); }
  // the browser may not tell the level inside a fade, so it is worked out here
  level(d, t = this.c.currentTime) { return t >= d.t1 ? d.to : t <= d.t0 ? d.from : d.from + (d.to - d.from) * (t - d.t0) / (d.t1 - d.t0); }
  ramp(d, to, sec) { const t = this.c.currentTime, g = d.g.gain; d.from = this.level(d, t); d.to = to; d.t0 = t; d.t1 = t + sec; g.cancelScheduledValues(t); g.setValueAtTime(d.from, t); g.linearRampToValueAtTime(to, t + sec); }
  to(role, first) {
    if (role === this.role) return; const was = this.role, sec = FADE[role ?? 'off']; this.role = role; this.wait = 0; for (const d of this.decks) if (d.on) { d.on = false; this.ramp(d, 0, sec); } if (!role || role === 'map') for (const q of this.decks) q.ready = false; if (!role) return;
    if (first) { for (const d of this.decks) if (d.role === role) d.old = true; } let d = this.decks.find((q) => q.role === role && !q.old && !q.over); if (d) { d.on = true; d.ready = false; this.ramp(d, LEVEL[role], sec); this.play(d); } else this.start(role, was ? sec : 1.5, first);
  }
  // the player of a role before it is needed, silent: to make one costs some ms
  ready(role) { if (role === this.role || this.held || this.decks.some((d) => d.role === role && !d.old && !d.over)) return; this.start(role, 0, null, true); }
  // a piece that failed gets one more try, after a pause
  start(role, sec, first, wait = false) {
    const all = ROLES[role], good = all.filter((p) => !this.bad.has(p)), l = good.length ? good : all.filter((p) => this.bad.get(p) < 2); if (!l.length) return; const piece = l.includes(first) ? first : l[this.next[role]++ % l.length], el = this.make(`${this.dir}${piece}.mp3`), g = this.c.createGain(), src = this.c.createMediaElementSource(el), d = { role, piece, el, g, src, on: !wait, ready: wait, from: 0, to: 0, t0: 0, t1: 0, tries: 0 }; g.gain.value = 0; src.connect(g).connect(this.out); this.decks.push(d);
    el.onerror = () => { if (d.dead) return; this.bad.set(piece, (this.bad.get(piece) || 0) + 1); this.drop(d); if (!d.on || this.role !== role) return; if (ROLES[role].some((p) => !this.bad.has(p))) this.start(role, sec); else this.wait = this.c.currentTime + REST; }; if (wait) return; this.ramp(d, LEVEL[role], sec); this.play(d);
  }
  play(d) { if (this.held || d.dead) return; d.late = false; const p = d.el.play(); p?.catch((e) => { if (e.name === 'NotAllowedError' && ++d.tries < 5) d.late = true; }); }
  again() { for (const d of this.decks) if (d.on && d.el.paused && !d.el.ended) { d.tries = 0; this.play(d); } } // after a click: the browser may have refused before
  drop(d) { this.decks = this.decks.filter((q) => q !== d); dead(d); }
  tick() {
    if (this.held) return; const t = this.c.currentTime; if (this.wait && t > this.wait && this.role) { this.wait = 0; this.start(this.role, FADE[this.role]); }
    for (const d of [...this.decks]) {
      if (!d.on) { if (!d.ready && t > d.t1 + .05) { if (d.old || d.over || (d.role !== 'map' && this.role === 'map') || !this.role) this.drop(d); else if (!d.el.paused) d.el.pause(); } continue; } // a fight that is over keeps no piece
      if (d.late) this.play(d); const left = d.el.duration - d.el.currentTime; if (d.role === 'map') { if (d.el.ended) { this.drop(d); this.wait = t + REST; } } else if (left < TAIL) { d.on = false; d.over = true; const sec = Math.max(.2, left); this.ramp(d, 0, sec); this.start(d.role, sec); }
    }
  }
  hold(h) { if (h === this.held) return; this.held = h; for (const d of this.decks) if (h) { d.ran = !d.el.paused; d.el.pause(); } else if (d.ran || d.on) this.play(d); }
  state() { return { role: this.role, decks: this.decks.map((d) => ({ role: d.role, piece: d.piece, level: Math.round(this.level(d) * 1000) / 1000, at: Math.round(d.el.currentTime * 10) / 10, runs: !d.el.paused })), bad: [...this.bad.keys()] }; }
}
