// In which way do the enemies attack? Four styles for the difficulty test (the Maintainer, 2026-12-30: "make the diff test have multiple styles, like the firing in turns/groups. it needs to actually test"). Pure rules, no picture, and no clock: who shoots next follows from the fight
//   const w = new Style(f, 'turns')   w.step(): who attacks now   w.may(s): may it fire in this instant   w.most(s): so far it solves the player while it waits, 1 = to the end   w.pace(s): how fast it solves him, against the usual   w.back(s): its distance, 1 = the usual   w.comes(s): so soon it is back when he shook it off
// free: every ship attacks as soon as it has solved you
// turns: one attacks. When its shot is through, or you shook it off, the one that sees you best goes next, never the same twice while another is left
// groups: three (two when four or fewer are left) solve you together and fire together. Only when all their shots are through, the next three begin, and until then the others know little
// pressure: two attack as hard as they can. The others stand back, and one of them comes in when one of the two is hurt, broken or gone
export const STYLES = {
  free: { name: 'Free fire', says: 'Each ship fires as soon as its lock on you is complete.' },
  turns: { name: 'In turns', says: 'One ship attacks at a time. The next one starts when that shot is over or you broke its lock.', of: () => 1, most: .82, pace: 2.8 },
  groups: { name: 'In groups', says: 'Up to three ships lock on and fire together. Then the next group starts.', of: (n) => (n > 4 ? 3 : 2), most: .5, pace: 1.5 },
  pressure: { name: 'Pressure', says: 'Two ships come close and attack. The others stay back and replace one that is damaged.', of: () => 2, most: .3, pace: 1.6, hurt: .3 /* of its hull and shield: so much lost since it came in, and it is relieved */, back: 1.45, near: .82 /* of the usual distance */, comes: .45 /* so soon the two are back when he shook one off, against the usual */ },
};
export class Style {
  constructor(f, name = 'free') { this.f = f; this.name = name; this.now = STYLES[name]; this.l = []; /* who attacks: { k, shot: it has fired, full: hull and shield when it came in } */ this.last = []; this.go = false; }
  get on() { return !!this.now.of; }
  has(s) { return this.l.find((q) => q.k === s.k); }
  most(s) { return !this.on || this.has(s) ? 1 : this.now.most; }
  pace() { return this.now.pace || 1; }
  back(s) { return this.now.back ? (this.has(s) ? this.now.near : this.now.back) : 1; }
  comes(s) { return this.now.comes && this.has(s) ? this.now.comes : 1; }
  may(s) { if (!this.on) return true; const q = this.has(s); return !!q && (this.name !== 'groups' || this.go && !q.shot); }
  fired(s) { const q = this.has(s); if (q) q.shot = true; }
  // it can attack: it flies, has engines enough to matter, and is not on its way to somewhere else
  able(s) { const { t } = this.f; return !s.gone && !s.absent && !s.fall && !(s.phase === 'off' && t < s.until - .4) && !(s.held0 > t) && !(s.dark > t); }
  // how well it sees him now, and how much it knows
  sees(s) { return s.T + .35 * (s.seen || 1) + (s.grasp ? .25 : 0); }
  whole(s) { return Math.max(0, s.hull) + Math.max(0, s.sh); }
  pick(n, not = []) { const l = this.f.foes.filter((s) => (this.able(s) || this.name === 'pressure' && !s.gone && !s.absent && !s.fall) && !this.has(s)), old = (s) => +not.includes(s.k), good = (s) => (this.name === 'pressure' ? 2 * this.whole(s) / (s.full + s.top) : 0) + this.sees(s); return l.sort((a, b) => old(a) - old(b) || good(b) - good(a)).slice(0, n).map((s) => { s.rest = Math.min(s.rest, .6); /* its turn: it begins now */ return { k: s.k, shot: false, full: this.whole(s) }; }); }
  step() {
    if (!this.on) return; const { f } = this, s = (q) => f.s[q.k], n = this.now.of(f.foes.length);
    if (this.name === 'pressure') { const tired = (q) => { const x = s(q); return x.gone || x.absent || x.fall || x.held0 > f.t || !x.flare && this.f.foes.length > n && this.whole(x) < q.full - this.now.hurt * (x.full + x.top); }; for (const q of this.l.filter(tired)) { this.last = [q.k]; this.l = this.l.filter((x) => x !== q); } if (this.l.length < n) this.l.push(...this.pick(n - this.l.length, this.last)); return; }
    if (this.name === 'turns') { const q = this.l[0]; if (q && (q.shot ? !s(q).flare : !this.able(s(q)))) { this.last = [q.k]; this.l = []; } if (!this.l.length) this.l = this.pick(1, this.last); return; }
    // groups: whoever is shaken off or lost before the shot is out of this group. The shots go when all who are left have solved him
    this.l = this.l.filter((q) => (q.shot ? !s(q).gone : this.able(s(q)))); if (this.l.length && this.l.every((q) => q.shot && !s(q).flare) || !this.l.length) { if (this.l.length) this.last = this.l.map((q) => q.k); this.l = this.pick(n, this.last); this.go = false; } if (!this.go && this.l.length < n) this.l.push(...this.pick(n - this.l.length, this.last)); if (this.l.length && this.l.every((q) => q.shot || s(q).T >= 1)) this.go = true;
  }
}
